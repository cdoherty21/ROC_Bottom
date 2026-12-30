"""Chunk-local streetscape surfaces from canonical OSM geometry."""
import math

from shapely.errors import GEOSException
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import unary_union

from world_trees import road_width

VERSION = 11  # 11: lane paint stops where two streets that are both split at the junction cross; 4: double yellow centre lines, dashed lane lines, stop bars; 5: pedestrian areas (plazas) paved whole;
#              6: downtown core paved kerb to building (gaps up to 8 m closed); parks with mapped lawns paved between them;
#              7: paint ends square at the cross street's kerb (no round cuts; none where a street is merely split into two
#                 ways); bike lanes continue as dashed green through junctions; stop bars sit where the paint ends
# 10: untagged downtown main streets 10 m wide, room for their parked cars (world_trees.road_width).
# 9: Mapillary April 2025, paved approaches at the Triangle, bank and One East.
# Approximate limits. Clip to existing roads, soft ground and surrounding buildings.
FRONTAGES = {
    'osm-way-127291703': [(-657,531),(-581,552),(-582,540),(-594,505),(-656,526)],
    'osm-way-555398506': [(-682,567),(-665,533),(-635,544),(-648,559),(-672,571)],
    'osm-way-608182368': [(-685,516),(-671,478),(-655,485),(-657,523)],
}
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
    ways = []         # main/local roads: {'line', 'surface', 'half', 'name'} for junction cuts
    paint = []        # (way index or None, kind, geometry): lane paint, cut per way at real junctions
    bike_lines = []   # (way index, centre line of a painted bike lane)
    touches = {}      # junction point -> indexes into ways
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
        width = number(tags.get('width'), 2, 20) if path else road_width(tags, points)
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
                own = len(ways) if hw in MAIN | LOCAL else None
                paint.append((own, 'bike', lane.buffer(.75, cap_style=2)))
                if own is not None:
                    bike_lines.append((own, lane))
                inner = line.offset_curve(sign * (half - 1.82))           # white line on the traffic side
                paint.append((own, 'white', inner.buffer(.07, cap_style=2)))
        if hw not in MAIN | LOCAL:
            continue
        for p in set(map(tuple, points)):
            junctions.setdefault((p[0], p[1]), []).append(half)
            touches.setdefault((p[0], p[1]), []).append(len(ways))
        ways.append({'line': line, 'surface': surface, 'half': half, 'name': tags.get('name') or tags.get('ref')})
        interior.update((p[0], p[1]) for p in points[1:-1])
        if hw not in MAIN:
            continue
        oneway = tags.get('oneway') in ('yes', '1', '-1', 'true') or tags.get('junction') == 'roundabout'
        # Two-way main roads: a double solid yellow centre line (two 10 cm lines, 10 cm apart), as on E Broad St.
        if not oneway:
            for off in (-.15, .15):
                centre = line.offset_curve(off)
                paint.append((len(ways) - 1, 'yellow', centre.buffer(.05, cap_style=2)))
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
                        if dash.length > .5 and dash.intersects(cell.buffer(2)):
                            paint.append((len(ways) - 1, 'white', dash.buffer(.06, cap_style=2)))
                        start += 12
        # Ends of main roads: remembered for stop bars where they meet another main road (likely signals).
        stops.append((len(ways) - 1, points, half, oneway))
        for sign in (-1, 1):
            edge = line.offset_curve(sign * max(.15, half - .2))
            paint.append((len(ways) - 1, 'white', edge.buffer(.06, cap_style=2)))
    cuts, cuts_at = junction_cuts(ways, touches, interior)
    from shapely.ops import substring
    # Stop bars: 40 cm white bars across the approach lanes, where that way's lane paint ends before the cross street.
    for i, points, half, oneway in stops:
        if cuts[i] is None:
            continue
        for end, prev in ((points[-1], points[-2]), (points[0], points[1])):
            if oneway and end is points[0]:
                continue  # traffic leaves a one-way road at its start
            if not any(j != i for j in touches.get((end[0], end[1]), [])) or (end[0], end[1]) not in cuts_at[i]:
                continue  # a plain split of one road into two ways is not a junction
            approach = LineString(points[::-1] if end is points[0] else points)
            back = _distance_to(approach, cuts[i])
            if back is None or back < 3:
                continue
            at = approach.interpolate(back - .2)
            before = approach.interpolate(max(0, back - 1.2))
            dx, dy = at.x - before.x, at.y - before.y
            L = math.hypot(dx, dy) or 1
            ux, uy = dx / L, dy / L
            nx, ny = -uy, ux  # left of travel
            lo, hi = (-half + .3, half - .3) if oneway else (-half + .3, -.3)
            bar = LineString([(at.x + nx * lo, at.y + ny * lo), (at.x + nx * hi, at.y + ny * hi)])
            if bar.intersects(cell):
                layers['white'].extend(polygons(bar.buffer(.2, cap_style=2).intersection(cell)))
    # Lane paint: each way's paint stops square at the kerb line of the streets crossing it (set back 1 m), never at
    # a point where the same street is only split into two mapped ways.
    for i, kind, geom in paint:
        if i is not None and cuts[i] is not None:
            geom = geom.difference(cuts[i])
        layers[kind].extend(polygons(geom.intersection(cell)))
    # Bike lanes through junctions: where solid green stops at a junction and the same lane picks up again on the far
    # side (facing it, nearly in line, under 45 m away), 0.6 m green dashes every 1.8 m join the two ends. A lane that
    # simply ends at a junction gets no dashes. Estimated, not surveyed.
    for p, q in _bike_gaps(bike_lines, cuts):
        gap = LineString([p, q])
        start = .6
        while start < gap.length - .6:
            dash = substring(gap, start, min(gap.length - .3, start + .6))
            layers['bike'].extend(polygons(dash.buffer(.75, cap_style=2).intersection(cell)))
            start += 1.8
    layers['sidewalk'].extend(core_fill(features, paved_full, cell, layers['parking'], paved_parks))
    road = unary_union(layers['road'])
    if layers['sidewalk']:
        layers['sidewalk'] = [unary_union(layers['sidewalk']).difference(road)]
    result = []
    for kind, pieces in layers.items():
        if not pieces:
            continue
        geom = unary_union(pieces)
        if kind in ('white', 'yellow', 'bike'):
            geom = geom.intersection(road)
        if kind == 'crosswalk':
            geom = geom.intersection(road)
        if kind == 'parking':
            geom = geom.difference(road)
        for poly in polygons(geom):
            rings = [[[round(x-x0, 4), round(y-y0, 4)] for x,y in list(r.coords)[:-1]]
                     for r in (poly.exterior, *poly.interiors)]
            result.append({'kind': kind, 'rings': rings})
    return result

def _ends_at(w, at):
    c = w['line'].coords
    return Point(c[0]).distance(Point(at)) < .01 or Point(c[-1]).distance(Point(at)) < .01


def _same_street(a, b, at):
    """True when way b carries way a on through point `at`: the same name, or nearly straight on (E Main St becomes
    East Ave), as opposed to a cross or side street."""
    if a['name'] and a['name'] == b['name']:
        return True
    def heading(w):
        line = w['line']
        d0 = Point(line.coords[0]).distance(Point(at))
        if not _ends_at(w, at):
            return None
        near = line.interpolate(min(line.length, 6) if d0 < .01 else max(0, line.length - 6))
        return math.atan2(near.y - at[1], near.x - at[0])
    ha, hb = heading(a), heading(b)
    if ha is None or hb is None:
        return False
    turn = abs((ha - hb + math.pi) % (2 * math.pi) - math.pi)
    return turn > math.radians(150)


def junction_cuts(ways, touches, interior):
    """For each way, the area where its lane paint must stop at real junctions (never where a street is just split
    into two mapped ways). A street that carries on through the junction loses paint only across the mouth of a side
    street (edge line, bike lane and its line, 2 m in from the kerb); a street that meets a cross street ends 1 m
    before the cross street's kerb, square to it."""
    cuts, cuts_at = [None] * len(ways), [set() for _ in ways]
    for at, idx in touches.items():
        idx = sorted(set(idx))
        if len(idx) < 2:
            continue
        reach = Point(at).buffer(max(ways[i]['half'] for i in idx) * 2 + 8)
        for i in idx:
            others = [j for j in idx if j != i]
            through = not _ends_at(ways[i], at) or any(_same_street(ways[i], ways[j], at) for j in others)
            own = unary_union([ways[i]['surface']] + [ways[j]['surface'] for j in others if _same_street(ways[i], ways[j], at)])
            parts = []
            for j in others:
                if _same_street(ways[i], ways[j], at):
                    continue
                carried = any(k != j and _same_street(ways[j], ways[k], at) for k in others)   # split at the junction, but it crosses
                if through and _ends_at(ways[j], at) and not carried:
                    parts.append(ways[j]['surface'].difference(own).buffer(2.0, join_style=2))   # side-street mouth
                else:
                    parts.append(ways[j]['surface'].buffer(1.0, join_style=2))                   # cross street
            if not parts:
                continue
            area = unary_union(parts).intersection(reach)
            if area.is_empty:
                continue
            cuts[i] = area if cuts[i] is None else cuts[i].union(area)
            cuts_at[i].add(at)
    return cuts, cuts_at


def _bike_gaps(bike_lines, cuts):
    """Pairs of points where solid bike-lane paint stops at a junction and resumes across it."""
    stubs = []  # (point, unit direction pointing into the junction, line id)
    parts = [(i, g) for i, ln in bike_lines for g in (getattr(ln, 'geoms', None) or [ln]) if g.geom_type == 'LineString']
    for n, (i, line) in enumerate(parts):
        if cuts[i] is None or line.is_empty:
            continue
        solid = line.difference(cuts[i])
        ends = {tuple(line.coords[0]), tuple(line.coords[-1])}
        for seg in (getattr(solid, 'geoms', None) or [solid]):
            if seg.geom_type != 'LineString' or seg.length < 1:
                continue
            c = list(seg.coords)
            for tip, back in ((c[-1], seg.interpolate(max(0, seg.length - 3))), (c[0], seg.interpolate(min(seg.length, 3)))):
                if Point(tip).distance(Point(*min(ends, key=lambda e: Point(e).distance(Point(tip))))) < .01:
                    continue  # the real end of the mapped lane, not a cut
                dx, dy = tip[0] - back.x, tip[1] - back.y
                L = math.hypot(dx, dy) or 1
                stubs.append(((tip[0], tip[1]), (dx / L, dy / L), n))
    pairs, used = [], set()
    cands = []
    for a in range(len(stubs)):
        for b in range(a + 1, len(stubs)):
            (p, dp, _), (q, dq, _) = stubs[a], stubs[b]
            vx, vy = q[0] - p[0], q[1] - p[1]
            dist = math.hypot(vx, vy)
            if not 1 < dist < 45:
                continue
            ux, uy = vx / dist, vy / dist
            if dp[0] * dq[0] + dp[1] * dq[1] > -math.cos(math.radians(30)):
                continue  # the two ends must face each other
            if dp[0] * ux + dp[1] * uy < math.cos(math.radians(20)) or -(dq[0] * ux + dq[1] * uy) < math.cos(math.radians(20)):
                continue  # and lie in line with both lanes
            cands.append((dist, a, b))
    for dist, a, b in sorted(cands):
        if a in used or b in used:
            continue
        used.update((a, b))
        pairs.append((stubs[a][0], stubs[b][0]))
    return pairs


def _distance_to(line, area):
    """Distance along `line` (from its start) to where it first enters `area`, or None."""
    hit = line.intersection(area)
    if hit.is_empty:
        return None
    return min(line.project(Point(c)) for g in (getattr(hit, 'geoms', None) or [hit]) for c in g.coords)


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


def sidewalk_gap(closed, base):
    # Nearly coincident edges in downtown block 256:-4:2 can defeat floating precision.
    try:
        return closed.difference(base)
    except GEOSException:
        return closed.buffer(0).difference(base.buffer(0), grid_size=.001)


def core_fill(features, paved_full, cell, parking=(), paved_parks=()):
    """Downtown only: pave the narrow ground left between paved surfaces and building fronts (see CORE_*)."""
    from shapely.geometry import Point
    core = Point(CORE_CENTER).buffer(CORE_RADIUS, 64)
    if not paved_full or not core.intersects(cell):
        return []
    region = cell.buffer(CORE_CLOSE * 5)
    blocks, soft, approaches = [], list(parking), []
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
            key = f.get('asset_key') or f.get('id')
            if key in FRONTAGES:
                approach = Polygon(FRONTAGES[key])
                if approach.intersects(poly):
                    approaches.append(approach)
        elif f.get('id') in paved_parks:
            continue
        elif SOFT & set(tags) or tags.get('amenity') == 'parking':
            soft.append(poly)
    base = unary_union([g.intersection(region) for g in paved_full + blocks])
    closed = base.buffer(CORE_CLOSE, join_style=2).buffer(-CORE_CLOSE, join_style=2)
    if approaches:
        closed = unary_union([closed, *approaches])
    fill = sidewalk_gap(closed, base)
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
