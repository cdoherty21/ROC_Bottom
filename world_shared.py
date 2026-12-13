"""One world, two renderers: the shared world catalog for ROC Bottom.

The browser game (``play3d``) and the Unreal export read the SAME world data:

* geometry from the active ROC Engine snapshot (OSM footprints, roads, sidewalks) and the
  downtown LiDAR detail (heights, terrain, trees, massing tiers);
* hand-authored corrections and content from ``shared_world/<area>.json`` (committed, small,
  editable): building addresses, looks, facade palettes, height corrections, evidence labels,
  landmarks and placed props, each with a stable ID and an asset ID.

``resolve()`` merges the two into one document. ``browser_build`` bakes it into a versioned
browser build; ``world_export``/``unreal_bridge`` attach it to every Unreal export. A correction
in the catalog therefore reaches both renderers on their next build. Models and materials are
named by asset ID only: the browser draws its own lightweight recipe for an asset, Unreal may
map the same ID to a high-detail mesh (``assets[id].unreal.mesh``). Unreal-only fields are
stripped from the browser document so a heavy Unreal asset never reaches the browser.

Coordinates are game metres (x east, y north of the ROC origin, the same frame as the
snapshot); ``z`` is metres above ``world_detail.ELEV_REF`` (the frame of the exported meshes).
Positions marked ``estimate`` are not surveyed.
"""
import copy
import hashlib
import json
import math
import re
import threading
from pathlib import Path

import world_detail as detail
import world_store as store

SCHEMA = 'roc-shared-world/1'
APP = Path(__file__).resolve().parent
CATALOG_DIR = APP / 'shared_world'
AREAS = {
    # The single active development area (see AGENTS.md: Liberty Pole is the main start).
    'liberty-pole': {'label': 'Liberty Pole', 'catalog': 'liberty_pole.json', 'center_lonlat': detail.SPAWN, 'radius_m': 300.0},
    # Village of Fairport, centred on the North Main St lift bridge over the Erie Canal (game metres).
    # A development focus in the same world: it never moves the main spawn.
    'fairport': {'label': 'Fairport (lift bridge)', 'catalog': 'fairport.json', 'center_xy': (12362.0, -6080.0), 'radius_m': 450.0},
}
DEFAULT_AREA = 'liberty-pole'
PROP_KINDS_ON_WALL = ('wall',)
SNAP_MODES = ('walk', 'road', 'wall', 'exact')
ID_RE = re.compile(r'^[a-z0-9][a-z0-9._-]{1,63}$')
OSM_ID_RE = re.compile(r'^osm-(way|relation|node)-\d+$')
_CACHE = {'key': None, 'doc': None}
_LOCK = threading.Lock()

# Address words people type, normalised both ways ("E Main St" == "East Main Street").
ABBREVIATIONS = {'e': 'east', 'w': 'west', 'n': 'north', 's': 'south', 'st': 'street', 'ave': 'avenue',
                 'av': 'avenue', 'blvd': 'boulevard', 'pl': 'place', 'rd': 'road', 'dr': 'drive',
                 'sq': 'square', 'ct': 'court', 'pkwy': 'parkway', 'ln': 'lane', 'hwy': 'highway'}
# Plain-word synonyms for search ("lamp" finds street lights, "oak" finds trees guessed as oaks).
SYNONYMS = {'lamp': ('light', 'streetlight', 'lamppost'), 'light': ('lamp',), 'streetlight': ('lamp',),
            'tree': ('oak', 'maple', 'honeylocust', 'linden'), 'hotdog': ('white', 'hot', 'whitehot'),
            'cat': ('ringo',), 'hydrant': ('fire',), 'sign': ('notice', 'marker'), 'bench': ('seat',),
            'trash': ('bin', 'garbage'), 'pothole': ('hole',), 'mural': ('art', 'painting'), 'clock': ('tower',)}


# ---------------------------------------------------------------------------
# Catalog

def catalog_path(area=DEFAULT_AREA):
    if area not in AREAS:
        raise ValueError(f'Unknown shared-world area: {area}')
    return CATALOG_DIR / AREAS[area]['catalog']


def load_catalog(area=DEFAULT_AREA, path=None):
    file = Path(path) if path else catalog_path(area)
    data = json.loads(file.read_text(encoding='utf-8'))
    errors = validate(data)
    if errors:
        raise ValueError('Shared world catalog is invalid: ' + '; '.join(errors[:8]))
    return data


def validate(cat):
    """Return a list of problems (empty when the catalog is usable)."""
    errors = []
    if cat.get('schema') != SCHEMA:
        errors.append(f'schema must be {SCHEMA}')
    assets = cat.get('assets') or {}
    for aid, a in assets.items():
        if not ID_RE.match(aid):
            errors.append(f'bad asset id {aid!r}')
        if not isinstance(a, dict) or not a.get('label'):
            errors.append(f'asset {aid} needs a label')
    seen = set()
    for p in cat.get('props') or []:
        pid = p.get('id')
        if not pid or not ID_RE.match(pid):
            errors.append(f'bad prop id {pid!r}')
        elif pid in seen:
            errors.append(f'duplicate prop id {pid}')
        seen.add(pid)
        if p.get('asset') not in assets:
            errors.append(f'prop {pid} uses unknown asset {p.get("asset")!r}')
        if not all(isinstance(p.get(k), (int, float)) for k in ('x', 'y')):
            errors.append(f'prop {pid} needs numeric x and y (game metres)')
        if p.get('snap', 'walk') not in SNAP_MODES:
            errors.append(f'prop {pid} snap must be one of {SNAP_MODES}')
        if p.get('snap') == 'wall' and not OSM_ID_RE.match(str(p.get('building', ''))):
            errors.append(f'wall prop {pid} needs a building id')
    for bid, b in (cat.get('buildings') or {}).items():
        if not OSM_ID_RE.match(bid):
            errors.append(f'bad building id {bid!r}')
        h = b.get('height_m')
        if h is not None and not (isinstance(h, (int, float)) and 2 <= h <= 400):
            errors.append(f'building {bid} height_m out of range')
        for lm in b.get('landmarks') or []:
            if lm.get('asset') not in assets:
                errors.append(f'landmark on {bid} uses unknown asset {lm.get("asset")!r}')
            if lm.get('id') in seen:
                errors.append(f'duplicate id {lm.get("id")}')
            seen.add(lm.get('id'))
    return errors


def catalog_hash(cat):
    return hashlib.sha256(json.dumps(cat, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


# ---------------------------------------------------------------------------
# Search helpers (pure)

def words(text):
    out = []
    for w in re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)?", str(text or '').lower().replace("'", '')):
        out.append(ABBREVIATIONS.get(w, w))
    return out


def address_of(tags):
    tags = tags or {}
    number, street = tags.get('addr:housenumber'), tags.get('addr:street')
    if not number or not street:
        return None
    # OSM sometimes writes "Main Street East"; people write "East Main Street".
    m = re.match(r'^(.*) (East|West|North|South)$', street)
    if m:
        street = f'{m.group(2)} {m.group(1)}'
    return f'{number} {street}'


def _match_score(entry_words, query_words):
    if not query_words:
        return 0
    score = 0
    have = set(entry_words)
    for q in query_words:
        if q in have:
            score += 3
        elif any(w.startswith(q) for w in have if len(q) >= 2):
            score += 2
        elif any(s in have for s in SYNONYMS.get(q, ())):
            score += 1
        else:
            return 0  # every typed word must match something
    return score


def search(doc, query, limit=12):
    """Find buildings by address/name and props by plain words. Pure; used by Studio and tests
    (the browser game has the same logic in shared3d.js)."""
    q = words(query)
    hits = []
    for e in doc.get('search', []):
        s = _match_score(e['words'], q)
        if s:
            # Exact house number match first, then landmarks, then nearest to the spawn.
            bonus = 4 if e['type'] == 'building' and q and q[0] in e['words'][:1] else 0
            hits.append((-(s + bonus + (1 if e.get('landmark') else 0)), e.get('dist', 0), e['label'], e))
    hits.sort(key=lambda t: t[:3])
    return [h[3] for h in hits[:limit]]


# ---------------------------------------------------------------------------
# Geometry helpers

def _area_chunks(cx, cy, radius, size):
    out = []
    for i in range(math.floor((cx - radius) / size), math.floor((cx + radius) / size) + 1):
        for j in range(math.floor((cy - radius) / size), math.floor((cy + radius) / size) + 1):
            out.append(f'{size}:{i}:{j}')
    return out


def _ground_sampler(detail_chunks, size):
    """z (m above ELEV_REF) from the cached LiDAR terrain grids; None outside them."""
    import base64
    import numpy as np
    grids = {}
    for cid, d in detail_chunks.items():
        if d and d.get('terrain_cm'):
            grids[cid] = (d['n'], d['grid'], np.frombuffer(base64.b64decode(d['terrain_cm']), dtype='<i2'))

    def at(x, y):
        cx, cy = math.floor(x / size), math.floor(y / size)
        g = grids.get(f'{size}:{cx}:{cy}')
        if not g:
            return None
        n, step, h = g
        u, v = (x - cx * size) / step, (y - cy * size) / step
        i, j = min(n - 2, max(0, int(u))), min(n - 2, max(0, int(v)))
        fu, fv = min(1, max(0, u - i)), min(1, max(0, v - j))
        a, b, c, e = (float(h[j * n + i]), float(h[j * n + i + 1]), float(h[(j + 1) * n + i]), float(h[(j + 1) * n + i + 1]))
        return round((a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + e * fu * fv) / 100, 2)
    return at


def _stable_id(prefix, x, y):
    return f'{prefix}.e{round(x):d}.n{round(y):d}'.replace('-', 'm')


# ---------------------------------------------------------------------------
# Resolution against the active snapshot

def _gather(area, snapshot):
    from shapely.geometry import Polygon, shape
    import world_streets as streets
    spec = AREAS[area]
    meta = store.manifest(snapshot)
    size = meta['size']
    cx, cy = spec['center_xy'] if 'center_xy' in spec else store.project(*spec['center_lonlat'])
    radius = spec['radius_m']
    have = {c['id'] for c in meta['chunks']}
    chunk_ids = [c for c in _area_chunks(cx, cy, radius, size) if c in have]
    det = detail.manifest()
    detail_ids = set(det['chunks']) if det else set()
    features, surfaces, detail_chunks = {}, {}, {}
    for cid in chunk_ids:
        data = store.read_chunk(snapshot, cid) or {'features': []}
        for f in data['features']:
            features.setdefault(f['id'], f)
        _, i, j = map(int, cid.split(':'))
        if data.get('hash'):
            try:
                surfaces[cid] = [dict(s, rings=[[[x + i * size, y + j * size] for x, y in r] for r in s['rings']])
                                 for s in streets.cached(snapshot, data)]
            except Exception:  # noqa: BLE001 - streets are optional; props then keep their authored spot
                surfaces[cid] = []
        raw = detail.read_chunk(cid) if cid in detail_ids else None
        detail_chunks[cid] = json.loads(raw) if raw else None
    polys = {}
    for fid, f in features.items():
        if f.get('kind') != 'building':
            continue
        try:
            p = shape(f['geometry']) if f.get('geometry') else Polygon(f['points'])
        except Exception:  # noqa: BLE001
            continue
        if p.is_valid and not p.is_empty and p.geom_type == 'Polygon':
            polys[fid] = p
    return {'size': size, 'center': (cx, cy), 'radius': radius, 'chunks': chunk_ids, 'features': features,
            'surfaces': surfaces, 'detail': detail_chunks, 'detail_manifest': det, 'polys': polys}


def _union(surfaces, kinds):
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    parts = []
    for chunk in surfaces.values():
        for s in chunk:
            if s.get('kind') in kinds and s.get('rings'):
                p = Polygon(s['rings'][0], s['rings'][1:])
                if p.is_valid and not p.is_empty:
                    parts.append(p)
    return unary_union(parts) if parts else None


def _snap(p, road, walk, buildings):
    """Move a prop off carriageways and out of buildings, onto the nearest sidewalk if one is close."""
    from shapely.geometry import Point
    from shapely.ops import nearest_points
    pt = Point(p['x'], p['y'])
    blocked = lambda q: (road is not None and road.contains(q)) or any(b.contains(q) for b in buildings)  # noqa: E731
    if not blocked(pt):
        return p['x'], p['y'], False
    if walk is not None and not walk.is_empty:
        inner = walk.buffer(-0.6)
        target = inner if not inner.is_empty else walk
        q = nearest_points(target, pt)[0]
        if q.distance(pt) <= 25 and not blocked(q):
            return round(q.x, 2), round(q.y, 2), True
    return p['x'], p['y'], False


def _wall(poly, x, y):
    """Nearest footprint edge to (x, y): [ax, ay, bx, by] ordered so the outward normal is
    (dy, -dx)/L (outer ring is counter-clockwise)."""
    from shapely.geometry.polygon import orient
    ring = list(orient(poly, 1.0).exterior.coords)
    best = None
    for a, b in zip(ring, ring[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy
        if L2 < 1:
            continue
        t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2))
        d = math.hypot(a[0] + dx * t - x, a[1] + dy * t - y)
        if best is None or d < best[0]:
            best = (d, [round(a[0], 3), round(a[1], 3), round(b[0], 3), round(b[1], 3)], t)
    return best


def resolve(area=DEFAULT_AREA, snapshot=None, catalog=None, progress=lambda *a: None):
    """The shared world document for ``area`` on ``snapshot`` (default: active)."""
    import world_massing
    import world_streetscape
    snapshot = snapshot or store.active()
    if not snapshot:
        raise ValueError('Build the world first (Jobs > Build / update world).')
    cat = catalog if catalog is not None else load_catalog(area)
    progress('reading shared world area')
    g = _gather(area, snapshot)
    size, (cx, cy), radius = g['size'], g['center'], g['radius']
    heights = {}
    for d in g['detail'].values():
        if d:
            heights.update(d.get('heights') or {})
    massing = world_massing.read()
    massing = massing.get('buildings', {}) if massing.get('snapshot') == snapshot else {}
    ground = _ground_sampler(g['detail'], size)
    det = g['detail_manifest']
    fallback_z = round(det['stats']['ground_median'] - det['elev_ref'], 2) if det and det.get('stats', {}).get('ground_median') is not None else 0.0
    z_at = lambda x, y: (ground(x, y) if ground(x, y) is not None else fallback_z)  # noqa: E731
    cat_buildings = cat.get('buildings') or {}

    # Buildings in the area: address, name, measured height, catalog looks/corrections.
    buildings = {}
    for fid, poly in g['polys'].items():
        c = poly.centroid
        dist = math.hypot(c.x - cx, c.y - cy)
        if dist > radius and fid not in cat_buildings:
            continue
        f = g['features'][fid]
        tags = f.get('tags') or {}
        m = heights.get(fid)
        mass = massing.get(fid)
        rec = {'id': fid, 'name': f.get('name') or tags.get('name'), 'address': address_of(tags),
               'centroid': [round(c.x, 2), round(c.y, 2)], 'dist': round(dist, 1),
               'height_m': round(float(m[0]), 2) if m and m[0] is not None else float(f.get('height_m') or 6),
               'height_source': 'lidar' if m and m[2] == 'lidar' else 'osm',
               'tiers': [round(t['top'] - mass['base'], 2) for t in mass['tiers']] if mass else None}
        extra = copy.deepcopy(cat_buildings.get(fid) or {})
        if extra.get('height_m') is not None:
            rec['height_source'] = 'catalog correction'
        rec.update({k: v for k, v in extra.items() if k != 'landmarks'})
        landmarks = []
        for lm in extra.get('landmarks') or []:
            item = dict(lm)
            if lm.get('anchor') == 'massing-peak' and mass:
                # Highest LiDAR tier of this footprint near the authored spot (e.g. the clock tower over the store block).
                from shapely.geometry import Point, Polygon
                pieces = [Polygon(q[0], q[1:]) for t in mass['tiers'][1:] for q in t['polygons'] if len(q[0]) >= 3]
                here = Point(lm['x'], lm['y'])
                near = [q for q in pieces if q.centroid.distance(here) <= lm.get('anchor_radius', 0) and q.area <= lm.get('anchor_max_area', 400)]
                if near:
                    best = min(near, key=lambda q: q.centroid.distance(here))
                    item.update(x=round(best.centroid.x, 2), y=round(best.centroid.y, 2), position_source='LiDAR massing tier (estimate)')
            item.setdefault('position_source', 'estimate (catalog)')
            item['z'] = z_at(item['x'], item['y'])
            if lm.get('on_roof'):
                k = lm.get('roof_tier', 0)
                item['roof_z'] = round(mass['tiers'][min(k, len(mass['tiers']) - 1)]['top'] if mass else (m[1] + m[0]) if m else item['z'] + rec['height_m'], 2)
            else:
                item['roof_z'] = None
            item['building'] = fid
            landmarks.append(item)
        rec['landmarks'] = landmarks
        rec['words'] = sorted(set(words(rec.get('address')) + words(rec.get('name')) + words(' '.join(extra.get('words', [])))))
        buildings[fid] = rec

    # Props: authored positions, snapped off carriageways onto sidewalks, wall props on their wall.
    progress('placing props')
    from shapely.geometry import Point
    road = _union(g['surfaces'], ('road',))
    walk = _union(g['surfaces'], ('sidewalk',))
    props = []
    for p in cat.get('props') or []:
        item = {k: v for k, v in p.items()}
        mode = p.get('snap', 'walk')
        if mode == 'wall':
            poly = g['polys'].get(p['building'])
            hit = _wall(poly, p['x'], p['y']) if poly is not None else None
            if hit:
                d, wall, t = hit
                ax, ay, bx, by = wall
                L = math.hypot(bx - ax, by - ay)
                item['wall'] = wall
                item['x'], item['y'] = round(ax + (bx - ax) * t + (by - ay) / L * .12, 2), round(ay + (by - ay) * t - (bx - ax) / L * .12, 2)
                item['heading'] = round(math.atan2(by - ay, bx - ax), 4)  # reads along the wall, front faces outward
                item['placement'] = 'on wall'
            else:
                item['placement'] = 'authored (building not in snapshot)'
        elif mode == 'walk':
            here = Point(p['x'], p['y'])
            x, y, moved = _snap(p, road, walk, [b for b in g['polys'].values() if b.distance(here) < 30])
            item['x'], item['y'] = x, y
            item['placement'] = 'snapped to sidewalk' if moved else 'authored'
        else:
            item['placement'] = 'authored'
        item.setdefault('heading', 0.0)
        item['z'] = z_at(item['x'], item['y'])
        item['authored'] = [p['x'], p['y']]
        props.append(item)

    # Repeated street furniture from the same street surfaces the Unreal export uses.
    lamps = []
    seen = set()
    for cid in g['chunks']:
        _, i, j = map(int, cid.split(':'))
        x0, y0 = i * size, j * size
        local = [dict(s, rings=[[[x - x0, y - y0] for x, y in r] for r in s['rings']]) for s in g['surfaces'].get(cid, [])]
        if not local:
            continue
        try:
            curbs = world_streetscape.curbs(local, size)
            spots = world_streetscape.lamps(local, curbs)
        except Exception:  # noqa: BLE001
            continue
        for lx, ly, heading in spots:
            x, y = lx + x0, ly + y0
            if math.hypot(x - cx, y - cy) > radius:
                continue
            lid = _stable_id('lamp', x, y)
            if lid in seen:
                continue
            seen.add(lid)
            lamps.append({'id': lid, 'asset': 'roc.prop.lamp.downtown', 'x': x, 'y': y, 'z': z_at(x, y),
                          'heading': round(math.radians(heading), 4), 'placement': 'street pattern (estimate)'})
    trees, tree_at = [], {}
    species = [t for t in cat.get('trees') or []]
    for cid, d in g['detail'].items():
        if not d:
            continue
        for t in d.get('trees') or []:
            x, y, h, r = t[:4]
            if math.hypot(x - cx, y - cy) > radius:
                continue
            tid = _stable_id('tree', x, y)
            if tid in tree_at:
                # LiDAR can find one crown twice (0.6 m apart near Fairport): ids are whole metres, so
                # keep one tree per id, the taller detection, wherever it was listed first.
                if h > tree_at[tid]['height_m']:
                    tree_at[tid].update(x=round(x, 2), y=round(y, 2), z=z_at(x, y), height_m=h, crown_m=r)
                continue
            item = {'id': tid, 'asset': 'roc.prop.tree.street', 'x': round(x, 2), 'y': round(y, 2),
                    'z': z_at(x, y), 'height_m': h, 'crown_m': r, 'species': None}
            tree_at[tid] = item
            guess = min(species, key=lambda s: math.hypot(s['x'] - x, s['y'] - y), default=None)
            if guess and math.hypot(guess['x'] - x, guess['y'] - y) <= guess.get('radius', 6):
                item.update(species=guess['species'], species_source=guess.get('source', 'guess'), asset=guess.get('asset', item['asset']),
                            label=guess.get('label'))
            trees.append(item)

    # Search index: buildings by address/name, props by words, landmarks, lamps and trees.
    assets = cat.get('assets') or {}
    index = []
    for b in buildings.values():
        if b.get('address') or b.get('name'):
            index.append({'type': 'building', 'id': b['id'], 'label': ' · '.join(filter(None, [b.get('name'), b.get('address')])),
                          'words': words(b.get('address')) + [w for w in b['words'] if w not in words(b.get('address'))],
                          'x': b['centroid'][0], 'y': b['centroid'][1], 'dist': b['dist'], 'landmark': bool(b.get('landmark'))})
        for lm in b['landmarks']:
            a = assets.get(lm['asset'], {})
            index.append({'type': 'landmark', 'id': lm['id'], 'label': lm.get('label') or a.get('label'),
                          'words': words(' '.join([lm.get('label', ''), a.get('label', ''), *a.get('words', []), *lm.get('words', [])])),
                          'x': lm['x'], 'y': lm['y'], 'dist': round(math.hypot(lm['x'] - cx, lm['y'] - cy), 1), 'landmark': True})
    for p in props:
        a = assets.get(p['asset'], {})
        index.append({'type': 'prop', 'id': p['id'], 'label': p.get('label') or a.get('label'),
                      'words': words(' '.join([p.get('label', ''), a.get('label', ''), *a.get('words', []), *p.get('words', [])])),
                      'x': p['x'], 'y': p['y'], 'dist': round(math.hypot(p['x'] - cx, p['y'] - cy), 1), 'interactive': bool(p.get('interact'))})
    for lamp in lamps:
        index.append({'type': 'prop', 'id': lamp['id'], 'label': 'Street lamp', 'words': ['lamp', 'light', 'streetlight', 'street'],
                      'x': lamp['x'], 'y': lamp['y'], 'dist': round(math.hypot(lamp['x'] - cx, lamp['y'] - cy), 1)})
    for t in trees:
        label = t.get('label') or ('Street tree (' + t['species'] + ', species guessed)' if t.get('species') else 'Street tree (LiDAR, species unknown)')
        index.append({'type': 'prop', 'id': t['id'], 'label': label, 'words': ['tree'] + words(t.get('species') or ''),
                      'x': t['x'], 'y': t['y'], 'dist': round(math.hypot(t['x'] - cx, t['y'] - cy), 1)})

    doc = {'schema': SCHEMA, 'area': {'id': area, 'label': AREAS[area]['label'], 'center': [round(cx, 2), round(cy, 2)],
                                      'radius_m': radius, 'chunks': g['chunks'], 'size': size},
           'snapshot': snapshot, 'catalog_hash': catalog_hash(cat), 'detail': bool(det), 'massing': bool(massing),
           'notes': cat.get('notes', []), 'assets': assets, 'buildings': buildings, 'props': props,
           'lamps': lamps, 'trees': trees, 'search': index,
           'counts': {'buildings': len(buildings), 'catalog_buildings': sum(1 for b in buildings if b in cat_buildings),
                      'props': len(props), 'interactive': sum(1 for p in props if p.get('interact')),
                      'landmarks': sum(len(b['landmarks']) for b in buildings.values()), 'lamps': len(lamps), 'trees': len(trees),
                      'guessed_sides': sum(1 for b in buildings.values() for e in (b.get('evidence') or {}).values() if 'guess' in str(e).lower())}}
    doc['hash'] = world_hash(doc)
    return doc


def resolve_all(focus=DEFAULT_AREA, snapshot=None, progress=lambda *a: None):
    """One document for every development area (one continuous world): the focus area's record first, the
    others merged in by stable ID. Search gets one entry per area so the game can start there (?goto=area-ID)."""
    if focus not in AREAS:
        raise ValueError(f'Unknown shared-world area: {focus}')
    docs = []
    for area in [focus] + [a for a in AREAS if a != focus]:
        try:
            docs.append(resolve(area, snapshot, progress=progress))
        except Exception as exc:  # noqa: BLE001 - a broken side area must not take the focus area down
            if area == focus:
                raise
            progress(f'skipped area {area}: {exc}')
    out = copy.deepcopy(docs[0])
    chunks = list(out['area']['chunks'])
    out['areas'] = []
    for d in docs:
        a = d['area']
        out['areas'].append({'id': a['id'], 'label': a['label'], 'center': a['center'], 'radius_m': a['radius_m'],
                             'counts': d['counts']})
        out['search'].append({'type': 'area', 'id': 'area-' + a['id'], 'label': a['label'], 'words': words(a['label'] + ' ' + a['id']),
                              'x': a['center'][0], 'y': a['center'][1], 'dist': 0})
        if d is docs[0]:
            continue
        chunks += [c for c in a['chunks'] if c not in chunks]
        for key in ('assets', 'buildings'):
            for k, v in d[key].items():
                out[key].setdefault(k, v)
        for key in ('props', 'lamps', 'trees', 'search'):
            seen = {e['id'] for e in out[key]}
            out[key] += [e for e in d[key] if e['id'] not in seen]
        out['notes'] = out['notes'] + d['notes']
        out['detail'] = out['detail'] or d['detail']; out['massing'] = out['massing'] or d['massing']
        for k, v in d['counts'].items():
            out['counts'][k] = out['counts'].get(k, 0) + v
    out['area']['chunks'] = chunks
    out['catalog_hash'] = hashlib.sha256(''.join(d['catalog_hash'] for d in docs).encode()).hexdigest()
    out['hash'] = world_hash(out)
    return out


def world_hash(doc):
    body = {k: v for k, v in doc.items() if k not in ('hash', 'built_at')}
    return hashlib.sha256(json.dumps(body, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def current(area=DEFAULT_AREA):
    """Cached resolve() for Studio status calls; invalidated by snapshot, catalog, detail or massing changes."""
    import world_massing
    files = [catalog_path(a) for a in AREAS] + [world_massing.path(), detail.detail_root() / 'manifest.json']
    key = (area, store.active(), tuple(f.stat().st_mtime_ns if f.is_file() else 0 for f in files))
    with _LOCK:
        if _CACHE['key'] != key:
            _CACHE['doc'] = resolve_all(area)
            _CACHE['key'] = key
        return _CACHE['doc']


def for_browser(doc):
    """The browser copy: Unreal-only asset data removed (high-detail meshes never reach the browser)."""
    out = copy.deepcopy(doc)
    for a in out['assets'].values():
        a.pop('unreal', None)
    return out


def for_unreal(doc):
    """The Unreal copy keeps every asset ID with its optional Unreal mesh and primitive fallback."""
    out = copy.deepcopy(doc)
    out.pop('search', None)
    for a in out['assets'].values():
        a.pop('browser', None)
    return out


# ---------------------------------------------------------------------------
# Export integration (Unreal / Blender)

def apply_to_package(pkg, doc):
    """Apply catalog corrections to an export package from world_export.collect():
    height corrections and export styles on the solids, plus the shared record per building."""
    for fid, solid in pkg.get('solids', {}).items():
        b = doc['buildings'].get(fid)
        if not b:
            continue
        if b.get('height_source') == 'catalog correction':
            solid['height'] = float(b['height_m'])
            solid['src'] = 'catalog'
        if b.get('export_style') in ('glass', 'concrete', 'stone', 'brick', 'house'):
            solid['style'] = b['export_style']
        solid['shared'] = {k: b[k] for k in ('address', 'name', 'look', 'facade', 'evidence', 'export_style', 'landmarks', 'height_source') if b.get(k) is not None}
    pkg['shared_world'] = doc
    return pkg


def chunk_props(doc, cid, size):
    """Shared props/landmarks owned by one chunk, chunk-local metres (for the Blender input)."""
    _, i, j = map(int, cid.split(':'))
    x0, y0 = i * size, j * size
    out = []
    items = list(doc.get('props', [])) + [lm for b in doc.get('buildings', {}).values() for lm in b.get('landmarks', [])]
    for p in items:
        if math.floor(p['x'] / size) == i and math.floor(p['y'] / size) == j:
            out.append({'id': p['id'], 'asset': p['asset'], 'local': [round(p['x'] - x0, 3), round(p['y'] - y0, 3)],
                        'z': p.get('roof_z') if p.get('roof_z') is not None else p.get('z'), 'heading': p.get('heading', 0.0)})
    return out
