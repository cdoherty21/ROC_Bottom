"""Street furniture and trees placed from evidence, the way a person mapping the street would.

Sources, best first:

1. **Mapillary map features**: objects Mapillary detected in street-level photos and placed on the map
   (street lights, hydrants, benches, bins, utility poles, traffic lights, ...). ``fetch_mapillary``
   downloads them once for the downtown box with the saved token and caches them in
   ``<world>/mapillary/map_features.json`` (local only; positions, not photos).
2. **OpenStreetMap points**: mapped trees, benches, waste baskets, post boxes, bicycle racks,
   flagpoles, picnic tables, manholes.
3. **LiDAR canopy**: tall porous returns (``world_detail``). Useful for real tree size, but it also
   catches wires, poles, signal arms and signs, so it is only trusted where it agrees with the rest:

   * a LiDAR crown within ``SNAP`` m of a mapped tree becomes that tree (mapped position, LiDAR height);
   * a LiDAR crown within ``POLE_CLEAR`` m of a known pole-like object (light, utility pole, signal,
     flagpole, mast, camera) is that object, not a tree: dropped;
   * an unmatched LiDAR crown is kept only if it looks like a tree: at least ``MIN_HEIGHT`` m tall,
     not in a parking lot, and (on a street) spaced like street trees;
   * mapped trees with no LiDAR crown are added at a typical height.

Output per chunk: ``trees`` [[x, y, height, crown radius, source], ...] and ``furniture``
[{"k": kind, "x", "y", "dir", "src"}]. All positions are approximate; labels say where each came from.
"""
import json
import math
import time

VERSION = 3  # 3: wider downtown main streets (world_trees.road_width)
SNAP = 4.0          # m: LiDAR crown to mapped tree
POLE_CLEAR = 2.5    # m: LiDAR "crown" this close to a pole-like object is the object
MIN_HEIGHT = 6.0    # m: shorter unmatched porous returns are mostly signs, wires, vans and shrubs
STREET_GAP = 7.0    # m: minimum spacing of unmatched street-side trees (typical street-tree pits)
DEFAULT_TREE = 9.0  # m: height for a mapped tree LiDAR did not see (young or newer than 2018)
MIN_CELLS = 4      # tall canopy cells (2 m) around a crown: lamps, signs and poles fill one or two

OSM = {('amenity', 'bench'): 'bench', ('amenity', 'waste_basket'): 'bin', ('amenity', 'post_box'): 'post_box',
       ('amenity', 'bicycle_parking'): 'bike_rack', ('man_made', 'flagpole'): 'flagpole',
       ('emergency', 'fire_hydrant'): 'hydrant', ('leisure', 'picnic_table'): 'picnic_table',
       ('man_made', 'manhole'): 'manhole', ('man_made', 'surveillance'): 'camera', ('man_made', 'mast'): 'mast',
       ('highway', 'street_lamp'): 'lamp', ('highway', 'traffic_signals'): 'signal', ('power', 'pole'): 'power_pole',
       ('amenity', 'telephone'): 'phone', ('amenity', 'vending_machine'): 'vending', ('advertising', 'column'): 'column'}
MAPILLARY = {'object--street-light': 'lamp', 'object--fire-hydrant': 'hydrant', 'object--bench': 'bench',
             'object--trash-can': 'bin', 'object--bike-rack': 'bike_rack', 'object--mailbox': 'post_box',
             'object--support--utility-pole': 'power_pole', 'object--support--pole': 'pole',
             'object--support--traffic-sign-frame': 'pole', 'object--junction-box': 'utility_box',
             'object--manhole': 'manhole', 'object--catch-basin': 'drain', 'object--phone-booth': 'phone',
             'object--parking-meter': 'meter', 'object--cctv-camera': 'camera', 'object--water-valve': None,
             'object--traffic-cone': 'cone', 'object--banner': None, 'object--billboard': None}
POLE_LIKE = {'lamp', 'power_pole', 'pole', 'signal', 'flagpole', 'mast', 'camera', 'meter'}


def mapillary_kind(value):
    if not value:
        return None
    if value.startswith('object--traffic-light'):
        return 'signal'
    return MAPILLARY.get(value)


# ---------------------------------------------------------------- Mapillary map features (cached)

def cache_path():
    import world_store as store
    return store.ROOT / 'mapillary' / 'map_features.json'


def load_mapillary():
    try:
        return json.loads(cache_path().read_text(encoding='utf-8')).get('items', [])
    except (FileNotFoundError, ValueError):
        return []


def fetch_mapillary(bbox, progress=None, step=0.004):
    """Download Mapillary map features for ``bbox`` [w, s, e, n] in small tiles; cache projected points."""
    import world_store as store
    from tools import asset_sources
    token = asset_sources.mapillary_token()
    if not token:
        raise ValueError('Save a Mapillary token in Studio first (Settings → Mapillary).')
    w, s, e, n = bbox
    tiles = [(x, y) for x in _frange(w, e, step) for y in _frange(s, n, step)]
    items, seen = [], set()
    for i, (x, y) in enumerate(tiles):
        if progress:
            progress('mapping street furniture from Mapillary', i, len(tiles))
        box = [round(x, 6), round(y, 6), round(min(e, x + step), 6), round(min(n, y + step), 6)]
        data = asset_sources.request_json('https://graph.mapillary.com/map_features', {
            'bbox': ','.join(map(str, box)), 'fields': 'id,object_value,geometry,aligned_direction', 'limit': 2000}, token=token)
        for f in data.get('data', []):
            kind = mapillary_kind(f.get('object_value'))
            if not kind or f.get('id') in seen:
                continue
            seen.add(f['id'])
            lon, lat = f['geometry']['coordinates'][:2]
            px, py = store.project(lon, lat)
            items.append({'id': f['id'], 'k': kind, 'v': f['object_value'], 'x': px, 'y': py, 'dir': f.get('aligned_direction')})
    out = cache_path()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({'fetched_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'bbox': bbox,
                               'source': 'Mapillary map features (CC BY-SA 4.0 data, positions only)', 'items': items}), encoding='utf-8')
    if progress:
        progress('mapping street furniture from Mapillary', len(tiles), len(tiles))
    return len(items)


def _frange(a, b, step):
    v = a
    while v < b - 1e-9:
        yield v
        v += step


# ---------------------------------------------------------------- per-chunk placement

def osm_points(features):
    """(trees, items) from single-point OSM features: trees [[x, y]], items [{'k','x','y','src'}]."""
    trees, items = [], []
    for f in features:
        pts = f.get('points') or []
        if len(pts) != 1:
            continue
        tags = f.get('tags') or {}
        x, y = pts[0]
        if tags.get('natural') == 'tree':
            h = _height(tags.get('height'))
            trees.append([x, y, h])
            continue
        for (key, value), kind in OSM.items():
            if tags.get(key) == value:
                items.append({'k': kind, 'x': round(x, 2), 'y': round(y, 2), 'src': 'osm'})
                break
    return trees, items


def _height(v):
    try:
        h = float(str(v).replace('m', '').strip())
        return h if 2 <= h <= 40 else None
    except (TypeError, ValueError):
        return None


def parking_areas(features):
    from shapely.geometry import shape
    out = []
    for f in features:
        tags = f.get('tags') or {}
        if tags.get('amenity') == 'parking' and f.get('geometry', {}).get('type') == 'Polygon':
            try:
                p = shape(f['geometry'])
                if p.is_valid and not p.is_empty:
                    out.append(p)
            except Exception:  # noqa: BLE001
                pass
    return out


def place(lidar, features, mapillary, bounds, roads=None):
    """Return (trees, furniture, stats) for one chunk. ``bounds`` = (x0, y0, x1, y1) keeps chunk ownership."""
    from shapely.geometry import Point
    x0, y0, x1, y1 = bounds
    inside = lambda x, y: x0 <= x < x1 and y0 <= y < y1  # noqa: E731
    osm_trees, osm_items = osm_points(features)
    mp = [dict(m, src='mapillary') for m in mapillary if x0 - 30 <= m['x'] < x1 + 30 and y0 - 30 <= m['y'] < y1 + 30]
    # Mapillary wins where both sources saw the same kind of object within 3 m.
    items = list(mp)
    for o in osm_items:
        if not any(m['k'] == o['k'] and math.hypot(m['x'] - o['x'], m['y'] - o['y']) < 3 for m in mp):
            items.append(o)
    poles = [(i['x'], i['y']) for i in items if i['k'] in POLE_LIKE]
    parks = parking_areas(features)
    stats = {'lidar': len(lidar), 'osm_trees': len(osm_trees), 'snapped': 0, 'pole': 0, 'short': 0, 'narrow': 0, 'parking': 0, 'spacing': 0}
    trees, used = [], set()
    for t in sorted(lidar, key=lambda t: -t[2]):
        x, y, h = t[0], t[1], t[2]
        best = min(((math.hypot(x - ox, y - oy), k) for k, (ox, oy, _) in enumerate(osm_trees) if k not in used), default=None)
        if best and best[0] < SNAP:
            used.add(best[1])
            ox, oy, oh = osm_trees[best[1]]
            trees.append([round(ox, 1), round(oy, 1), round(h, 1), _crown(h), 'osm+lidar'])
            stats['snapped'] += 1
            continue
        if any(math.hypot(x - px, y - py) < POLE_CLEAR for px, py in poles):
            stats['pole'] += 1
            continue
        if h < MIN_HEIGHT:
            stats['short'] += 1
            continue
        if len(t) > 4 and isinstance(t[4], (int, float)) and t[4] < MIN_CELLS:
            stats['narrow'] += 1  # one or two cells wide: a pole, lamp, sign or wire, not a crown
            continue
        if parks and any(p.contains(Point(x, y)) for p in parks):
            stats['parking'] += 1
            continue
        if roads and _near_road(x, y, roads) and any(math.hypot(x - a[0], y - a[1]) < STREET_GAP for a in trees):
            stats['spacing'] += 1
            continue
        trees.append([round(x, 1), round(y, 1), round(h, 1), round(t[3], 1) if len(t) > 4 else _crown(h), 'lidar'])
    for k, (ox, oy, oh) in enumerate(osm_trees):
        if k not in used and inside(ox, oy):
            h = oh or DEFAULT_TREE
            trees.append([round(ox, 1), round(oy, 1), h, _crown(h), 'osm'])
    furniture = [{'k': i['k'], 'x': round(i['x'], 2), 'y': round(i['y'], 2), 'dir': i.get('dir'), 'src': i['src']}
                 for i in items if inside(i['x'], i['y'])]
    stats['trees'] = len(trees)
    stats['furniture'] = len(furniture)
    return trees, furniture, stats


def _crown(h):
    return round(min(5.5, 1.6 + h * 0.2), 1)


def _near_road(x, y, roads, gap=4.0):
    from shapely.geometry import Point
    p = Point(x, y)
    return any(line.distance(p) - half < gap for line, half in roads)


def apply_payload(payload, features, cid, mapillary=None):
    """Place trees and furniture in a detail chunk payload (idempotent per VERSION and Mapillary cache)."""
    mp = load_mapillary() if mapillary is None else mapillary
    stamp = [VERSION, len(mp)]
    if payload.get('furniture_version') == stamp:
        return False
    import world_trees
    size, cx, cy = map(int, cid.split(':'))
    bounds = (cx * size, cy * size, (cx + 1) * size, (cy + 1) * size)
    lidar = payload.get('trees_settled_lidar')
    if lidar is None:
        lidar = payload.get('trees') or []
        payload['trees_settled_lidar'] = lidar
    roads = world_trees.carriageways(features)
    payload['trees'], payload['furniture'], payload['furniture_stats'] = place(lidar, features, mp, bounds, roads)
    payload['furniture_version'] = stamp
    return True


def apply_bytes(raw, cid):
    """Detail chunk bytes with evidence-placed trees and furniture (after world_trees settling)."""
    import world_store as store
    import world_trees
    if raw is None:
        return raw, False
    mp = load_mapillary()
    if f'"furniture_version":[{VERSION},{len(mp)}]'.encode() in raw:
        return raw, False
    snapshot = store.active()
    if not snapshot:
        return raw, False
    payload = json.loads(raw)
    if not apply_payload(payload, world_trees.neighbourhood_features(snapshot, cid), cid, mp):
        return raw, False
    return json.dumps(payload, separators=(',', ':')).encode(), True
