"""Bake active OSM tracks in game metres. Offline only, using the system GDAL bindings."""
import argparse
import base64
import collections
import functools
import gzip
import hashlib
import heapq
import json
import math
from pathlib import Path
import re
import struct

from osgeo import gdal, ogr, osr

gdal.UseExceptions()


def extract(source, folder):
    wgs = osr.SpatialReference()
    wgs.ImportFromEPSG(4326)
    wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    utm = osr.SpatialReference()
    utm.ImportFromEPSG(32618)
    project = osr.CoordinateTransformation(wgs, utm)
    x, y, _ = project.TransformPoint(-77.596, 43.153)
    with gzip.open(folder / 'regions.json.gz') as stream:
        outline = json.load(stream)['outline']
    bounds = [[[[a+x, b+y] for a, b in ring] for ring in poly] for poly in outline]
    clip = ogr.CreateGeometryFromJson(json.dumps(dict(type='MultiPolygon', coordinates=bounds)))
    for layer, condition in [('lines', "railway = 'rail'"), ('points', """other_tags LIKE '%"railway"=>%'""")]:
        data = ogr.Open(str(source))
        features = data.ExecuteSQL(f'SELECT * FROM {layer} WHERE {condition}')
        for feature in features:
            tags = dict(re.findall('"([^"]+)"=>"([^"]+)"', feature['other_tags'] or ''))
            if layer == 'points' and tags.get('railway') not in ('station', 'level_crossing'):
                continue
            shape = feature.geometry().Clone()
            shape.Transform(project)
            if not shape.Intersects(clip):
                continue
            cut = shape.Intersection(clip)
            for j in range(max(1, cut.GetGeometryCount())):
                part = cut.GetGeometryRef(j) if cut.GetGeometryCount() else cut
                points = [(round(a-x, 2), round(b-y, 2)) for a, b, *_ in part.GetPoints()]
                if points:
                    yield int(feature['osm_id']), feature['name'], tags, points
        data.ReleaseResultSet(features)


def route(ways, start, end, match):
    """Signed way IDs retain the survey direction. Never bridge gaps with a straight line."""
    graph = collections.defaultdict(list)
    for key, name, tags, points in ways:
        if not match(key, name, tags):
            continue
        a, b = points[0], points[-1]
        length = sum(map(math.dist, points, points[1:]))
        graph[a].append((length, b, key))
        graph[b].append((length, a, -key))
    queue, seen = [(0, start, [])], set()
    while queue:
        cost, a, path = heapq.heappop(queue)
        if a in seen:
            continue
        if a == end:
            return path
        seen.add(a)
        for length, b, key in graph[a]:
            heapq.heappush(queue, (cost + length, b, path + [key]))
    raise ValueError(f'Check rail topology from {start} to {end}')


def services(ways):
    def main(tags, name, number):
        return (name in ('CSX Rochester Subdivision', 'Rochester Subdivision')
                and tags.get('usage') == 'main' and tags.get('railway:track_ref', number) == number)

    return [
        # The station siding passes the island platform, bypassing through track 2.
        route(ways, (-9000, -1132.62), (17000, -8438.28),
              lambda i, n, t: i == 605760896 or (i != 48732003 and main(t, n, '2'))),
        route(ways, (17000, -8433.75), (-9000, -1128.47), lambda i, n, t: main(t, n, '1')),
        route(ways, (-9000, -5635.7), (15121.36, -7428.52),
              lambda i, n, t: n == 'CSX West Shore Subdivision' or i == 71496018),
        route(ways, (-3909.33, 134.45), (-861.91, 11296.06), lambda i, n, t: n == 'Charlotte Running Track'),
        route(ways, (-6368.84, -10800), (-6802.82, -5944.45),
              lambda i, n, t: n == 'Livonia, Avon & Lakeville Railroad'),
        route(ways, (-5606.22, -1156.02), (-3391.6, 6791.51), lambda i, n, t: n == 'Belt Line'),
        route(ways, (-9000, -6122.42), (-5604.76, -1167.56),
              lambda i, n, t: n == 'Rochester & Southern Railroad' or (not n and t.get('usage') == 'branch')),
    ]


def grade_tracks(tracks):
    # Upper envelope of the surveyed bed and bridge decks. A shared node has a
    # single elevation even where the bridge and terrain tiles disagree.
    graph, heights = collections.defaultdict(list), {}
    for track in tracks:
        last = None
        for x, y, z in track['points']:
            pt = (x, y)
            heights[pt] = max(z, heights.get(pt, z))
            if last:
                rise = .04 * math.dist(pt, last)
                graph[pt].append((last, rise))
                graph[last].append((pt, rise))
            last = pt
    queue = [(-z, pt) for pt, z in heights.items()]
    heapq.heapify(queue)
    while queue:
        z, pt = heapq.heappop(queue)
        if -z < heights[pt]:
            continue
        for other, rise in graph[pt]:
            if -z-rise > heights[other]:
                heights[other] = -z-rise
                heapq.heappush(queue, (z+rise, other))
    for track in tracks:
        for pt in track['points']:
            pt[2] = round(heights[tuple(pt[:2])], 2)


def road_crossings(folder, crossings):
    # Multiple tracks at one road share a pair of warnings. Keep the original
    # nodes separately, including crossings that only serve pedestrian paths.
    groups = []
    for _, x, y, lights, gate in sorted(crossings):
        group = next((g for g in groups if math.dist(g[0][:2], (x, y)) < 17), None)
        if group is None:
            group = []
            groups.append(group)
        group.append((x, y, lights, gate))
    with gzip.open(folder / 'roads.json.gz') as stream:
        roads = json.load(stream)['roads']
    nodes = collections.defaultdict(list)
    for road in roads:
        if road['tags'].get('highway') in ('footway', 'steps', 'cycleway', 'path', 'pedestrian'):
            continue
        for a, b in zip(road['points'], road['points'][1:]):
            for x, y in (a, b):
                nodes[round(x/10), round(y/10)].append((a, b, road['name']))
    for group in groups:
        x, y = group[0][:2]
        nearby = nodes[round(x/10), round(y/10)]
        if not nearby:
            continue
        a, b, name = min(nearby, key=lambda r: min(math.dist(p, (x, y)) for p in r[:2]))
        if min(math.dist(p, (x, y)) for p in (a, b)) > 3:
            continue
        angle = math.atan2(b[1]-a[1], b[0]-a[0])
        cx, cy = (round(sum(v)/len(group), 2) for v in list(zip(*group))[:2])
        margin = max(math.hypot(u-cx, v-cy) for u, v, *_ in group)
        yield dict(x=cx, y=cy, heading=round(angle, 4), reach=round(margin+5, 1),
                   name=name, lights=any(row[2] for row in group), gate=any(row[3] for row in group))


def bake(folder, source):
    @functools.lru_cache(maxsize=80)
    def tile(i, j):
        with gzip.open(folder / 'detail' / f'256_{i}_{j}.json.gz') as stream:
            data = json.load(stream)
        n = data['n']
        heights = struct.unpack(f'<{n*n}h', base64.b64decode(data['terrain_cm']))
        return heights, data['grid'], n, data.get('hydro', {}).get('bridges', [])

    def ground(x, y):
        i, j = math.floor(x/256), math.floor(y/256)
        heights, grid, n, _ = tile(i, j)
        u, v = (x-i*256)/grid, (y-j*256)/grid
        a, b = int(u), int(v)
        k = a+b*n
        u, v = u-a, v-b
        return ((heights[k]*(1-u)+heights[k+1]*u)*(1-v)
                + (heights[k+n]*(1-u)+heights[k+n+1]*u)*v)/100

    ways, crossings, station = [], [], None
    for key, name, tags, points in extract(source, folder):
        if len(points) > 1:
            ways.append((key, name, tags, points))
        elif tags.get('railway') == 'station':
            station = points[0]
        elif tags.get('railway') == 'level_crossing':
            crossings.append([key, *points[0], tags.get('crossing:light') == 'yes',
                              tags.get('crossing:barrier', 'no') != 'no'])
    paths = services(ways)
    tracks = []
    for key, name, tags, points in ways:
        bridge = tags.get('bridge', 'no') != 'no'
        line = [points[0]]
        for (x, y), (u, v) in zip(points, points[1:]):
            count = math.ceil(math.hypot(u-x, v-y)/10)
            line.extend((round(x+(u-x)*i/count, 2), round(y+(v-y)*i/count, 2)) for i in range(1, count+1))
        # Span the cut or river between abutments instead of sampling the lower surface.
        deck = []
        if bridge:
            x, y = line[0]
            deck = next((b['points'] for b in tile(math.floor(x/256), math.floor(y/256))[3]
                         if b['id'] == f'osm-way-{key}'), [])
        heights = [ground(x, y) for x, y in line]
        profile = []
        for i, (x, y) in enumerate(line):
            h = heights[i]
            if bridge:
                if deck:
                    h = min(deck, key=lambda p: math.hypot(x-p[0], y-p[1]))[2]
                else:
                    h = heights[0]+(heights[-1]-heights[0])*i/(len(line)-1)
            profile.append([x, y, round(h, 2)])
        tier = 2 if tags.get('usage') == 'main' or key == 71496018 else 0 if tags.get('service') else 1
        tracks.append(dict(id=key, name=name, tier=tier, bridge=bridge, points=profile))
    grade_tracks(tracks)
    return dict(roads=list(road_crossings(folder, crossings)), source=hashlib.sha256(source.read_bytes()).hexdigest(), tracks=tracks,
                paths=paths, crossings=crossings, station=station)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('map', type=Path)
    args = parser.parse_args()
    result = bake(args.map, args.source)
    with Path('rail_data.mjs').open('w') as out:
        out.write('// Generated by tools/rail_network.py. © OpenStreetMap contributors, ODbL 1.0. See docs/RAIL.md.\n')
        out.write('export const network = '+json.dumps(result, separators=(',', ':')).replace('},{"id"', '},\n{"id"')+';\n')
