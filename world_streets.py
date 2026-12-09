"""Chunk-local streetscape surfaces from canonical OSM geometry."""
import math

from shapely.geometry import LineString, Polygon, box, shape
from shapely.ops import unary_union

VERSION = 6  # 4: double yellow centre lines, dashed lane lines, stop bars; 5: pedestrian areas (plazas) paved whole;
#              6: downtown core paved kerb to building (gaps up to 8 m closed); parks with mapped lawns paved between them
# Downtown core (game metres): around the Liberty Pole spawn, ground between kerbs, mapped sidewalks, plazas and building
# fronts is paved in reality. OSM maps sidewalks there as separate 2 m lines, which left bare aerial-photo ground (drawn
# 28 cm below the sidewalks, so it read as ditches). Inside this circle, gaps up to 2 * CORE_CLOSE metres wide between those
# surfaces are paved at sidewalk level; mapped lawns, parks, water and parking are left alone. Estimate, not survey.
CORE_CENTER, CORE_RADIUS, CORE_CLOSE = (-692.5, 499.5), 900.0, 4.0
SOFT = {'landuse', 'leisure', 'natural', 'water', 'waterway'}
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
    stops = []
    interior = set()  # points where a road passes through (not one of its ends)
    paved_full = []   # unclipped road, sidewalk and square shapes (for closing downtown gaps)
    # Parks whose lawns are mapped separately (e.g. Parcel 5) are paved between the lawns, at sidewalk level, so the
    # walk surface, kerbs and the browser's walking height all agree (the browser used to draw them 24 cm lower).
    lawn_polys = [p for p in (_closed(f) for f in features if _is_lawn(f)) if p is not None]
    paved_parks = set()
    if lawn_polys:
        lawns_all = unary_union(lawn_polys)
        for f in features:
            if (f.get('tags') or {}).get('leisure') != 'park':
                continue
            park = _closed(f)
            if park is None or not park.intersects(cell.buffer(60)) or not any(park.contains(l.representative_point()) for l in lawn_polys):
                continue
            paved_parks.add(f.get('id'))
            layers['sidewalk'].extend(polygons(park.difference(lawns_all).intersection(cell)))
            paved_full.append(park)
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
        # Pedestrian areas (highway=pedestrian/footway + area=yes, e.g. Liberty Pole Plaza) are paved squares: fill the
        # whole ring at sidewalk level instead of drawing a 2 m path along its outline, which left the inside bare.
        if hw in ('pedestrian', 'footway') and tags.get('area') == 'yes' and len(points) >= 4 and tuple(points[0]) == tuple(points[-1]):
            square = Polygon(points).buffer(0)
            if square.geom_type in ('Polygon', 'MultiPolygon'):
                layers['sidewalk'].extend(polygons(square.intersection(cell)))
                paved_full.append(square)
            continue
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
        paved_full.append(surface)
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
                    paved_full.append(walk)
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
        interior.update((p[0], p[1]) for p in points[1:-1])
        if hw not in MAIN:
            continue
        oneway = tags.get('oneway') in ('yes', '1', '-1', 'true') or tags.get('junction') == 'roundabout'
        # Two-way main roads: a double solid yellow centre line (two 10 cm lines, 10 cm apart), as on E Broad St.
        if not oneway:
            for off in (-.15, .15):
                centre = line.offset_curve(off)
                layers['yellow'].extend(polygons(centre.buffer(.05, cap_style=2).intersection(cell)))
        # Dashed white lines between lanes going the same way: 3 m dashes every 12 m. The dash phase runs
        # along the whole source line, so it continues across chunk borders.
        lanes_n = int(number(tags.get('lanes'), 2, 10))
        per_dir = lanes_n if oneway else lanes_n // 2
        if per_dir >= 2:
            width_dir = (2 * half if oneway else half) / per_dir
            offsets = ([-half + k * width_dir for k in range(1, per_dir)] if oneway else
                       [sg * k * width_dir for k in range(1, per_dir) for sg in (-1, 1)])
            from shapely.ops import substring
            for off in offsets:
                guide = line.offset_curve(off)
                if guide.is_empty or not guide.intersects(cell.buffer(1)):
                    continue
                parts = list(guide.geoms) if hasattr(guide, 'geoms') else [guide]
                for part in parts:
                    start = 0.0
                    while start < part.length:
                        dash = substring(part, start, min(part.length, start + 3))
                        if dash.length > .5 and dash.intersects(cell):
                            layers['white'].extend(polygons(dash.buffer(.06, cap_style=2).intersection(cell)))
                        start += 12
        # Ends of main roads: remembered for stop bars where they meet another main road (likely signals).
        stops.append((points, half, oneway))
        for sign in (-1, 1):
            edge = line.offset_curve(sign * max(.15, half - .2))
            layers['white'].extend(polygons(edge.buffer(.06, cap_style=2).intersection(cell)))
    # Stop bars: 40 cm white bars across the approach lanes, 1.5 m back from the junction box.
    for points, half, oneway in stops:
        for end, prev in ((points[-1], points[-2]), (points[0], points[1])):
            if oneway and end is points[0]:
                continue  # traffic leaves a one-way road at its start
            widths = junctions.get((end[0], end[1]), [])
            if len(widths) < 3 and not (len(widths) == 2 and (end[0], end[1]) in interior):
                continue  # a plain split of one road into two ways is not a junction
            dx, dy = end[0] - prev[0], end[1] - prev[1]
            L = math.hypot(dx, dy)
            back = max(widths) + 1.5
            if L < back + 3:
                continue
            ux, uy = dx / L, dy / L
            cx, cy = end[0] - ux * back, end[1] - uy * back
            nx, ny = -uy, ux  # left of travel
            lo, hi = (-half + .3, half - .3) if oneway else (-half + .3, -.3)
            bar = LineString([(cx + nx * lo, cy + ny * lo), (cx + nx * hi, cy + ny * hi)])
            if bar.intersects(cell):
                layers['white'].extend(polygons(bar.buffer(.2, cap_style=2).intersection(cell)))
    layers['sidewalk'].extend(core_fill(features, paved_full, cell, layers['parking'], paved_parks))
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

def _closed(f):
    pts = f.get('points') or []
    if len(pts) < 4 or tuple(pts[0]) != tuple(pts[-1]):
        return None
    try:
        poly = Polygon(pts).buffer(0)
    except (ValueError, TypeError):
        return None
    return poly if poly.geom_type in ('Polygon', 'MultiPolygon') and not poly.is_empty else None


def _is_lawn(f):
    t = f.get('tags') or {}
    return t.get('landuse') == 'grass' or t.get('natural') == 'grass' or (t.get('leisure') == 'pitch' and t.get('surface') == 'grass')


def core_fill(features, paved_full, cell, parking=(), paved_parks=()):
    """Downtown only: pave the narrow ground left between paved surfaces and building fronts (see CORE_*)."""
    from shapely.geometry import Point
    core = Point(CORE_CENTER).buffer(CORE_RADIUS, 64)
    if not paved_full or not core.intersects(cell):
        return []
    region = cell.buffer(CORE_CLOSE * 5)
    blocks, soft = [], list(parking)
    for f in features:
        tags = f.get('tags') or {}
        pts = f.get('points') or []
        if len(pts) < 3 or tuple(pts[0]) != tuple(pts[-1]) and f.get('kind') != 'building':
            continue
        try:
            poly = Polygon(pts).buffer(0)
        except (ValueError, TypeError):
            continue
        if not poly.intersects(region):
            continue
        if f.get('kind') == 'building' or tags.get('building'):
            blocks.append(poly)
        elif f.get('id') in paved_parks:
            continue
        elif SOFT & set(tags) or tags.get('amenity') == 'parking':
            soft.append(poly)
    base = unary_union([g.intersection(region) for g in paved_full + blocks])
    closed = base.buffer(CORE_CLOSE, join_style=2).buffer(-CORE_CLOSE, join_style=2)
    fill = closed.difference(base)
    if soft:
        fill = fill.difference(unary_union(soft))
    return list(polygons(fill.intersection(core).intersection(cell)))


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
