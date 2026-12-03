"""Chunk-local streetscape surfaces from canonical OSM geometry."""
import math

from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import unary_union

VERSION = 3
CLASSES = ('parking', 'sidewalk', 'road', 'yellow', 'white', 'bike', 'crosswalk')
PATHS = {'footway', 'path', 'cycleway', 'pedestrian'}
MAIN = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary'}
LOCAL = {'residential', 'living_street', 'unclassified'}


def number(value, default, maximum):
    try:
        n = float(value)
        return n if 0 < n <= maximum else default
    except (TypeError, ValueError):
        return default


def polygons(geom):
    if geom.geom_type == 'Polygon':
        if geom.area > 0.0001:
            yield geom
    elif hasattr(geom, 'geoms'):
        for part in geom.geoms:
            yield from polygons(part)


def generate(cid, features):
    """Build deterministic clipped polygons, in meters relative to the chunk origin."""
    size, cx, cy = map(int, cid.split(':'))
    x0, y0 = cx * size, cy * size
    cell = box(x0, y0, x0 + size, y0 + size)
    layers = {k: [] for k in CLASSES}
    junctions = {}
    for f in features:
        tags = f.get('tags') or {}
        hw = tags.get('highway')
        points = f.get('points', [])
        if tags.get('bridge') not in (None, 'no') or tags.get('tunnel') not in (None, 'no'):
            continue
        if tags.get('amenity') == 'parking' and tags.get('parking') not in ('underground', 'multi-storey'):
            geom = shape(f['geometry']) if f.get('geometry') else Polygon(points) if len(points) >= 3 else None
            if geom is not None and geom.geom_type in ('Polygon', 'MultiPolygon') and geom.is_valid:
                layers['parking'].extend(polygons(geom.intersection(cell)))
        if f.get('kind') != 'road' or len(points) < 2 or hw in ('steps', 'construction', 'proposed'):
            continue
        line = LineString(points)
        if tags.get('footway') == 'crossing' or tags.get('cycleway') == 'crossing':
            layers['crosswalk'].extend(crosswalk(line, tags, cell))
            continue
        if not line.intersects(cell.buffer(12)):
            continue
        if line.length < .01:
            continue
        path = hw in PATHS
        lanes = number(tags.get('lanes'), 2, 10)
        default = 2 if path else 3 if tags.get('service') in ('driveway', 'parking_aisle') else lanes * 3.3
        width = number(tags.get('width'), default, 20)
        half = width / 2
        surface = line.buffer(half, cap_style=1, join_style=1)
        layers['sidewalk' if path else 'road'].extend(polygons(surface.intersection(cell)))
        if path:
            continue
        sides = tags.get('sidewalk')
        if hw in (MAIN - {'motorway', 'trunk'}) | LOCAL or sides in ('both', 'left', 'right', 'yes'):
            if sides not in ('no', 'none', 'separate'):
                for sign, side in ((1, 'left'), (-1, 'right')):
                    if sides in ('left', 'right') and sides != side:
                        continue
                    if tags.get('sidewalk:' + side) in ('no', 'separate'):
                        continue
                    walk = line.buffer(sign * (half + 1.8), single_sided=True, join_style=1)
                    layers['sidewalk'].extend(polygons(walk.difference(surface).intersection(cell)))
        # Painted bike lanes (OSM cycleway=lane), 1.5 m inside the edge line on each tagged side.
        oneway_road = tags.get('oneway') in ('yes', '1', 'true')
        for sign, side in ((1, 'left'), (-1, 'right')):
            value = tags.get('cycleway:' + side) or tags.get('cycleway:both') or tags.get('cycleway')
            if tags.get('cycleway') == 'lane' and oneway_road and side == 'left' and not tags.get('cycleway:left'):
                value = None
            if value == 'lane' and half > 2.5:
                lane = line.offset_curve(sign * (half - 1.0))
                layers['bike'].extend(polygons(lane.buffer(.75, cap_style=2).intersection(cell)))
                inner = line.offset_curve(sign * (half - 1.82))           # white line on the traffic side
                layers['white'].extend(polygons(inner.buffer(.07, cap_style=2).intersection(cell)))
        if hw not in MAIN | LOCAL:
            continue
        for p in set(map(tuple, points)):
            junctions.setdefault((p[0], p[1]), []).append(half)
        if hw not in MAIN:
            continue
        oneway = tags.get('oneway') in ('yes', '1', '-1', 'true') or tags.get('junction') == 'roundabout'
        # Preserve dash phase along the full source line regardless of chunk.
        if not oneway:
            from shapely.ops import substring
            run = 0.0
            for a, b in zip(points, points[1:]):
                segment = LineString((a, b))
                length = segment.length
                if length and segment.intersects(cell.buffer(.1)):
                    start = math.floor(run / 10) * 10
                    while start < run + length:
                        lo = max(0, start - run)
                        hi = min(length, start + 5 - run)
                        if hi > lo:
                            dash = substring(segment, lo, hi)
                            layers['yellow'].extend(polygons(dash.buffer(.075, cap_style=2).intersection(cell)))
                        start += 10
                run += length
        for sign in (-1, 1):
            edge = line.offset_curve(sign * max(.15, half - .2))
            layers['white'].extend(polygons(edge.buffer(.06, cap_style=2).intersection(cell)))
    road = unary_union(layers['road'])
    if layers['sidewalk']:
        layers['sidewalk'] = [unary_union(layers['sidewalk']).difference(road)]
    # Suppress stripes where independent mapped road ways meet.
    from shapely.geometry import Point
    crossings = unary_union([Point(p).buffer(max(widths) + 1) for p, widths in junctions.items() if len(widths) > 1])
    result = []
    for kind, pieces in layers.items():
        if not pieces:
            continue
        geom = unary_union(pieces)
        if kind in ('white', 'yellow', 'bike'):
            geom = geom.difference(crossings).intersection(road)
        if kind == 'crosswalk':
            geom = geom.intersection(road)
        if kind == 'parking':
            geom = geom.difference(road)
        for poly in polygons(geom):
            rings = [[[round(x-x0, 4), round(y-y0, 4)] for x,y in list(r.coords)[:-1]]
                     for r in (poly.exterior, *poly.interiors)]
            result.append({'kind': kind, 'rings': rings})
    return result

def crosswalk(line, tags, cell, width=3.0):
    """Painted crosswalk from an OSM footway=crossing way, following crossing:markings.

    lines: two parallel edge lines; zebra (and anything else marked): bars parallel to traffic;
    zebra:paired: bars in pairs. Unmarked crossings (no / unmarked) draw nothing."""
    marks = tags.get('crossing:markings') or ('zebra' if tags.get('crossing') in ('zebra', 'marked', 'traffic_signals') else None)
    if not marks or marks in ('no', 'unmarked', 'surface', 'dots') or line.length < .5:
        return []
    out = []
    if marks in ('lines', 'lines:paired', 'dashes'):
        for sign in (-1, 1):
            edge = line.offset_curve(sign * width / 2)
            out.extend(polygons(edge.buffer(.15, cap_style=2).intersection(cell)))
        return out
    from shapely.ops import substring
    period, bars = (1.6, ((.0, .4), (.7, 1.1))) if marks.endswith(':paired') else (1.2, ((.0, .6),))
    start = 0.0
    while start < line.length:
        for lo, hi in bars:
            a, b = start + lo, min(line.length, start + hi)
            if b > a:
                out.extend(polygons(substring(line, a, b).buffer(width / 2, cap_style=2).intersection(cell)))
        start += period
    return out


def cached(snapshot, data):
    """Cache geometry against the immutable feature hash; play stays offline."""
    import json
    import world_store as store
    import downloader
    folder = store.ROOT / 'streets' / str(VERSION) / snapshot
    path = folder / (data['id'].replace(':', '_') + '-' + data['hash'] + '.json')
    try:
        return json.loads(path.read_bytes())
    except (OSError, ValueError):
        pass
    result = generate(data['id'], data['features'])
    payload = json.dumps(result, separators=(',', ':')).encode()
    try:
        store.ensure_space(len(payload))
        folder.mkdir(parents=True, exist_ok=True)
        downloader.atomic_write(path, payload)
    except (OSError, ValueError):
        pass  # an exhausted cache budget must not prevent offline play
    return result
