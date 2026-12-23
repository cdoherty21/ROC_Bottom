"""Keep LiDAR-detected trees off the roadway.

``world_detail`` finds trees as the highest porous LiDAR return in each 6 m block. A street
tree's crown overhangs the curb, and signal arms, wires and lamp heads can also look porous,
so some detected "trees" land in the travel lanes. Real downtown street trees stand in
sidewalk pits behind the curb, so this step:

* moves a tree that stands on or near a mapped carriageway out to ``SETBACK`` metres beyond
  the carriageway edge (the nearest sidewalk tree pit), when that move is at most
  ``MAX_SHIFT`` metres;
* drops trees that would have to move further (the detection is most likely a crown
  far over the lanes, or not a tree at all), and trees inside or against a building;
* merges a moved tree with any tree closer than ``MIN_SPACING`` metres, and any two
  detections closer than ``SAME_CROWN`` metres (keeps the taller one); woodland density
  away from roads is otherwise unchanged.

Carriageway widths are the same OSM-derived estimates the street surfaces use
(``width`` tag, else lanes x 3.3 m, else 10 m on downtown main streets: ``road_width``). Positions stay approximate; species remain unknown.
"""
import json
import math

VERSION = 2
SETBACK = 1.3      # m from the carriageway edge to the trunk (tree pit just behind the curb)
NEAR = 0.6         # m: trunks closer than this to the carriageway edge are moved
MAX_SHIFT = 4.5    # m: a larger correction means the detection is not a curbside tree
BUILDING_GAP = 1.2 # m: minimum distance from a trunk to a building wall
MIN_SPACING = 4.0  # m between a moved tree and any other (several crowns pushed to one pit)
SAME_CROWN = 2.0   # m between any two detections: one crown split across 6 m blocks
PATHS = {'footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway', 'corridor'}


def _number(value, default, maximum):
    try:
        n = float(value)
        return n if 0 < n <= maximum else default
    except (TypeError, ValueError):
        return default


# Downtown main streets without a width or lane tag are drawn 10 m kerb to kerb (two lanes and two parking lanes).
# Evidence: on the cached NYS aerial photo, cars on Chestnut and Franklin Streets stand 4-6 m from the mapped centre
# line, outside the 6.6 m that two bare lanes give (checked December 23, 2026). An estimate, not a survey; outside
# the core the two-lane default stays. street_detail.js (parkedCars) follows the same rule.
CORE_CENTER, CORE_RADIUS, CORE_MAIN_WIDTH = (-692.5, 499.5), 900.0, 10.0


def road_width(tags, points):
    """Kerb-to-kerb width in metres of a road that carries traffic."""
    if tags.get('service') in ('driveway', 'parking_aisle'):
        default = 3
    elif tags.get('highway') in ('secondary', 'tertiary') and not _number(tags.get('lanes'), 0, 10) and tags.get('oneway') not in ('yes', '1', '-1', 'true') \
            and math.dist(points[len(points) // 2][:2], CORE_CENTER) < CORE_RADIUS:
        default = CORE_MAIN_WIDTH
    else:
        default = _number(tags.get('lanes'), 2, 10) * 3.3
    return _number(tags.get('width'), default, 20)


def carriageways(features):
    """[(LineString, half width)] for mapped roads that carry traffic (not paths or tunnels)."""
    from shapely.geometry import LineString
    out = []
    for f in features:
        tags = f.get('tags') or {}
        hw = tags.get('highway')
        points = f.get('points') or []
        if f.get('kind') != 'road' or len(points) < 2 or hw in PATHS or hw in ('construction', 'proposed'):
            continue
        if tags.get('tunnel') not in (None, 'no') or tags.get('footway') == 'crossing':
            continue
        line = LineString(points)
        if line.length > .01:
            out.append((line, road_width(tags, points) / 2))
    return out


def footprints(features):
    from shapely.geometry import Polygon, shape
    out = []
    for f in features:
        if f.get('kind') != 'building':
            continue
        try:
            poly = shape(f['geometry']) if f.get('geometry') else Polygon(f.get('points') or [])
        except Exception:  # noqa: BLE001
            continue
        if not poly.is_empty and poly.is_valid:
            out.append(poly)
    return out


def _clearance(x, y, roads, tree):
    """Worst (smallest) distance from the carriageway edge and the road that sets it."""
    from shapely.geometry import Point
    p = Point(x, y)
    worst = None
    for k in tree.query(p.buffer(25)):
        line, half = roads[k]
        gap = line.distance(p) - half
        if worst is None or gap < worst[0]:
            worst = (gap, line, half)
    return worst


def settle(trees, roads, buildings):
    """Return (trees, stats). trees: [[x, y, height, crown radius], ...] in world metres."""
    from shapely.geometry import Point
    from shapely.strtree import STRtree
    road_tree = STRtree([r[0] for r in roads]) if roads else None
    build_tree = STRtree(buildings) if buildings else None
    kept, stats = [], {'input': len(trees), 'moved': 0, 'dropped_road': 0, 'dropped_building': 0, 'merged': 0}
    for t in trees:
        x, y = float(t[0]), float(t[1])
        ok, moved = True, False
        for _ in range(3):  # a move away from one road can approach another at a corner
            worst = _clearance(x, y, roads, road_tree) if road_tree is not None else None
            if not worst or worst[0] >= NEAR:
                break
            gap, line, half = worst
            near = line.interpolate(line.project(Point(x, y)))
            dx, dy = x - near.x, y - near.y
            d = math.hypot(dx, dy)
            shift = half + SETBACK - d
            if d < .3 or shift > MAX_SHIFT:  # on the centreline or deep in the lanes
                ok = False
                break
            x, y = near.x + dx / d * (half + SETBACK), near.y + dy / d * (half + SETBACK)
            moved = True
        else:
            worst = _clearance(x, y, roads, road_tree)
            ok = not worst or worst[0] >= NEAR
        if not ok:
            stats['dropped_road'] += 1
            continue
        if build_tree is not None:
            p = Point(x, y)
            if any(buildings[k].distance(p) < BUILDING_GAP for k in build_tree.query(p.buffer(BUILDING_GAP))):
                stats['dropped_building'] += 1
                continue
        stats['moved'] += moved
        kept.append(([round(x, 1), round(y, 1), *t[2:]], moved))
    kept.sort(key=lambda k: -k[0][2])
    out = []
    for t, moved in kept:
        if any(math.hypot(t[0] - o[0], t[1] - o[1]) < (MIN_SPACING if moved or m else SAME_CROWN) for o, m in out):
            stats['merged'] += 1
            continue
        out.append((t, moved))
    out = [t for t, _ in out]
    stats['output'] = len(out)
    return out, stats


def settle_payload(payload, features):
    """Settle a detail chunk payload in place (idempotent; keeps the raw detections)."""
    if payload.get('trees_settled') == VERSION:
        return False
    raw = payload.get('trees_raw', payload.get('trees') or [])
    payload['trees_raw'] = raw
    payload['trees'], payload['trees_stats'] = settle(raw, carriageways(features), footprints(features))
    payload['trees_settled'] = VERSION
    return True


def neighbourhood_features(snapshot, cid):
    """Features of a chunk and its eight neighbours (roads near a chunk edge still count)."""
    import world_store as store
    size, cx, cy = map(int, cid.split(':'))
    seen, out = set(), []
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for f in (store.read_chunk(snapshot, f'{size}:{cx + i}:{cy + j}') or {}).get('features', []):
                if f.get('id') not in seen:
                    seen.add(f.get('id'))
                    out.append(f)
    return out


def settle_bytes(raw, cid):
    """Detail chunk bytes with settled trees; unchanged when already settled or no snapshot."""
    import world_store as store
    if raw is None or f'"trees_settled":{VERSION}'.encode() in raw:
        return raw, False
    snapshot = store.active()
    if not snapshot:
        return raw, False
    payload = json.loads(raw)
    if not settle_payload(payload, neighbourhood_features(snapshot, cid)):
        return raw, False
    return json.dumps(payload, separators=(',', ':')).encode(), True
