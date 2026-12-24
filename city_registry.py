"""City building registry: one row per mapped building, with its family, evidence, checks and review state.

    python city_registry.py build            build or refresh from the active snapshot
    python city_registry.py status           counts, districts and problems

Reads the active world snapshot plus whatever local evidence exists (LiDAR massing and heights, reference catalog, matched
looks). Writes ROOT/city/registry.sqlite. Standard library only and read-only towards the world, so it runs on a laptop while
the game is open. Owner reviews and the work queue live in ROOT/city/reviews.sqlite and survive every rebuild.

Status is about evidence, not hope:
  unprocessed  not read yet, or its outline could not be used       (gray)
  error        a check failed                                       (red)
  basic        placeholder height or almost no evidence             (orange)
  procedural   measured or tagged height, look chosen by family     (yellow)
  matched      hand-matched to reference pictures                   (blue)
  reviewed     approved by the owner in the dashboard, never by code (green)
"""
import json
import math
import re
import sqlite3
import sys
import threading
import time
import zlib
from contextlib import closing
from pathlib import Path

import city_classify as classify
import world_store as store

HERE = Path(__file__).parent
VERSION = 1
STATUSES = ('unprocessed', 'error', 'basic', 'procedural', 'matched', 'reviewed')
TALL_LIMIT = 145  # metres: the tallest mapped building in the county is about 135 m
COLUMNS = ('id', 'asset', 'chunk', 'name', 'address', 'x', 'y', 'x0', 'y0', 'x1', 'y1', 'area', 'height', 'height_source', 'floors',
           'family', 'confidence', 'why', 'look', 'material', 'roof', 'windows', 'storefront', 'refs', 'reference_confidence',
           'detail', 'status', 'problems', 'ring')
STATE = {'state': 'idle', 'done': 0, 'total': 0, 'message': ''}
LOCK = threading.Lock()


def folder():
    path = store.ROOT / 'city'
    path.mkdir(parents=True, exist_ok=True)
    return path


def registry_path():
    return store.ROOT / 'city' / 'registry.sqlite'


def reviews():
    db = sqlite3.connect(folder() / 'reviews.sqlite', timeout=10)
    db.executescript('CREATE TABLE IF NOT EXISTS review(asset TEXT PRIMARY KEY, state TEXT, note TEXT, at TEXT);'
                     'CREATE TABLE IF NOT EXISTS queue(asset TEXT PRIMARY KEY, reason TEXT, at TEXT);')
    return db


# ---- Geometry (plain Python: outlines are small) ---------------------------------------------------------------------------
def ring_of(feature):
    geometry = feature.get('geometry') or {}
    ring = geometry['coordinates'][0] if geometry.get('type') == 'Polygon' else feature.get('points') or []
    ring = [(float(x), float(y)) for x, y, *_ in ring]
    return ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring


def area_of(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def inside(x, y, ring):
    hit, j = False, len(ring) - 1
    for i, (xi, yi) in enumerate(ring):
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def edge_distance(x, y, ring):
    best = math.inf
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        dx, dy = bx - ax, by - ay
        t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
        best = min(best, math.hypot(x - ax - t * dx, y - ay - t * dy))
    return best


def crosses(a, b, c, d):
    side = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return side(a, b, c) * side(a, b, d) < -1e-9 and side(c, d, a) * side(c, d, b) < -1e-9


def self_crossing(ring):
    n = len(ring)
    if n > 160:  # huge outlines are already validated by the snapshot builder
        return False
    edges = [(ring[i], ring[(i + 1) % n]) for i in range(n)]
    return any(crosses(*edges[i], *edges[j]) for i in range(n) for j in range(i + 2, n) if (j + 1) % n != i)


# ---- Evidence --------------------------------------------------------------------------------------------------------------
def matched_ids():
    """Buildings with a hand-matched look, kit specification or own model, read from the files the game itself uses."""
    looks = (HERE / 'reference_looks.js').read_text(encoding='utf-8')
    table = looks[looks.index('export const BUILDINGS'):looks.index('export const CROWNS')] if 'export const CROWNS' in looks else looks[looks.index('export const BUILDINGS'):]
    found = set(re.findall(r"'(osm-(?:way|relation)-\d+)':\s*'", table))
    kit = (HERE / 'kit_specs.mjs').read_text(encoding='utf-8')
    found |= set(re.findall(r"^  '(osm-(?:way|relation)-\d+)': [\[{]", kit, re.M))
    for item in landmarks():
        if item.get('osm_id') and item.get('model') not in (None, 'none'):
            found.add(item['osm_id'])
    return found


def landmarks():
    try:
        return json.loads((HERE / 'LANDMARK_REGISTRY.json').read_text(encoding='utf-8'))['landmarks']
    except (OSError, ValueError, KeyError):
        return []


def _json(path):
    try:
        return json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def local_evidence():
    detail = store.ROOT / 'detail'
    heights = {}
    for file in (detail / 'chunks').glob('*.json') if (detail / 'chunks').is_dir() else ():
        heights.update(_json(file).get('heights') or {})
    catalog = _json(store.ROOT / 'building-assets' / 'downtown' / 'catalog.json').get('buildings') or {}
    return {'heights': heights, 'massing': _json(detail / 'massing.json').get('buildings') or {},
            'refs': {k: len(v.get('references') or ()) for k, v in catalog.items()}, 'matched': matched_ids()}


def height_of(feature, asset, evidence):
    """Same order of trust as the game: LiDAR tiers, LiDAR height, survey table, then map tags."""
    mass = evidence['massing'].get(asset)
    if mass and mass.get('tiers'):
        return round(mass['tiers'][-1]['top'] - mass['base'], 1), 'lidar'
    local = evidence['heights'].get(feature['id'])
    if local and local[0] is not None:
        return float(local[0]), 'lidar' if local[2] == 'lidar' else 'map'
    survey = store.world_survey.fallback(feature)
    if survey is not None:
        return float(survey), 'survey'
    placeholder = feature.get('height_status') == 'placeholder estimate'
    return float(feature.get('height_m') or 6), 'placeholder' if placeholder else 'map'


def describe(feature, evidence):
    """One registry row (as a dict) for one mapped building."""
    asset = feature.get('asset_key') or re.sub(r'-part-\d+$', '', feature['id'])
    tags = feature.get('tags') or {}
    ring = ring_of(feature)
    row = dict.fromkeys(COLUMNS)
    row.update(id=feature['id'], asset=asset, name=feature.get('name') or tags.get('name'), refs=evidence['refs'].get(feature['id'], 0),
               address=' '.join(filter(None, (tags.get('addr:housenumber'), tags.get('addr:street')))) or None)
    if len(ring) < 3 or not all(math.isfinite(v) for p in ring for v in p):
        return {**row, 'status': 'unprocessed', 'problems': 'outline unusable'}
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    x, y, area = sum(xs) / len(xs), sum(ys) / len(ys), area_of(ring)
    height, source = height_of(feature, asset, evidence)
    kind = classify.classify(tags=tags, name=row['name'], height=height, area=area, x=x, y=y)
    family = classify.FAMILIES[kind['family']]
    levels = str(tags.get('building:levels') or '')
    floors = int(levels) if levels.isdigit() and 0 < int(levels) < 60 else max(1, round(height / family['floor_m']))
    matched = asset in evidence['matched']
    problems = []
    if not 1.8 <= height <= TALL_LIMIT:
        problems.append(f'height {height:g} m is not believable')
    if self_crossing(ring):
        problems.append('outline crosses itself')
    weak = source == 'placeholder' or kind['confidence'] < .2
    row.update(chunk=store.chunk_id(x, y), x=round(x, 2), y=round(y, 2), x0=min(xs), y0=min(ys), x1=max(xs), y1=max(ys), area=round(area, 1),
               height=height, height_source=source, floors=floors, family=kind['family'], confidence=kind['confidence'], why=kind['why'],
               look='matched' if matched else classify.look_of(asset, kind['family']), material=tags.get('building:material') or family['material'],
               roof=tags.get('roof:shape') or family['roof'], windows=family['windows'],
               storefront='mapped' if tags.get('shop') else 'estimated' if family['shops'] else 'none',
               # 0 = none, .3 = nearby street photos not yet checked, .6 = matched by eye. Nothing here is ever "verified".
               reference_confidence=.6 if matched else .3 if row['refs'] else 0, detail='matched' if matched else family['form'] or 'facade',
               status='matched' if matched else 'basic' if weak else 'procedural', problems='; '.join(problems),
               ring=json.dumps([[round(px, 2), round(py, 2)] for px, py in ring], separators=(',', ':')))
    return row


# ---- Checks between neighbours ---------------------------------------------------------------------------------------------
def neighbour_problems(rows, roads):
    """Overlaps, duplicates, buildings standing on a street and streets that almost meet. rows: {id: row}. Returns {id: [text]}, [road gaps]."""
    out, cell, grid, seen = {}, 64.0, {}, {}
    note = lambda ident, text: out.setdefault(ident, []).append(text)
    rings = {k: json.loads(r['ring']) for k, r in rows.items() if r['ring']}
    for k, r in rows.items():
        if k not in rings:
            continue
        signature = tuple(sorted(map(tuple, rings[k])))
        if signature in seen:
            note(k, f'same outline as {seen[signature]}')
        else:
            seen[signature] = k
        for i in range(int(r['x0'] // cell), int(r['x1'] // cell) + 1):
            for j in range(int(r['y0'] // cell), int(r['y1'] // cell) + 1):
                grid.setdefault((i, j), []).append(k)
    done = set()
    for members in grid.values():
        for n, a in enumerate(members):
            for b in members[n + 1:]:
                pair = (a, b) if a < b else (b, a)
                p, q = rows[a], rows[b]
                if pair in done or p['x0'] > q['x1'] or q['x0'] > p['x1'] or p['y0'] > q['y1'] or q['y0'] > p['y1'] or p['asset'] == q['asset']:
                    continue
                done.add(pair)
                if 'canopy' in (p['family'], q['family']):
                    continue  # a mapped roof may legitimately cover part of another outline
                small, big = (a, b) if (p['area'] or 0) <= (q['area'] or 0) else (b, a)
                probe = rings[small] + [((u[0] + v[0]) / 2, (u[1] + v[1]) / 2) for u, v in zip(rings[small], rings[small][1:] + rings[small][:1])] + [[rows[small]['x'], rows[small]['y']]]
                depth = max((edge_distance(x, y, rings[big]) for x, y in probe if inside(x, y, rings[big])), default=0)
                if depth > 1.5:  # shared walls and small drawing errors stay below this
                    note(small, f'overlaps {big} by about {depth:.1f} m')
    ends, nodes = [], {}
    for road in roads:
        tags, pts = road.get('tags') or {}, road.get('points') or []
        if len(pts) < 2 or tags.get('highway') in ('footway', 'path', 'steps', 'cycleway', 'corridor', 'proposed', 'construction'):
            continue
        for p in pts:
            nodes.setdefault((round(p[0], 1), round(p[1], 1)), set()).add(road['id'])
        ends += [(road['id'], tuple(p), tags) for p in (pts[0], pts[-1])]
        if any(tags.get(k) not in (None, 'no') for k in ('tunnel', 'bridge', 'covered')) or tags.get('highway') == 'service':
            continue
        for u, v in zip(pts, pts[1:]):
            steps = max(1, int(math.hypot(v[0] - u[0], v[1] - u[1]) / 3))
            for s in range(steps):
                x, y = u[0] + (v[0] - u[0]) * (s + .5) / steps, u[1] + (v[1] - u[1]) * (s + .5) / steps
                for k in grid.get((int(x // cell), int(y // cell)), ()):
                    r = rows[k]
                    if r['family'] != 'canopy' and r['x0'] < x < r['x1'] and r['y0'] < y < r['y1'] and inside(x, y, rings[k]) and edge_distance(x, y, rings[k]) > 1:
                        text = f"stands on {road.get('name') or road['id']}"
                        if text not in out.get(k, ()):
                            note(k, text)
    # A dead end within 3 m of another street, but not joined to it: a drawing gap that cars cannot cross.
    lookup = {}
    for (x, y), ids in nodes.items():
        lookup.setdefault((int(x // 8), int(y // 8)), []).append((x, y, ids))
    gaps = []
    for ident, (x, y), tags in ends:
        if len(nodes[(round(x, 1), round(y, 1))]) > 1:
            continue
        near = [(math.hypot(px - x, py - y), ids) for i in (-1, 0, 1) for j in (-1, 0, 1) for px, py, ids in lookup.get((int(x // 8) + i, int(y // 8) + j), ()) if ident not in ids]
        if near and .2 < min(near, key=lambda n: n[0])[0] < 3:
            gap, ids = min(near, key=lambda n: n[0])
            gaps.append({'road': ident, 'other': sorted(ids)[0], 'x': round(x, 1), 'y': round(y, 1), 'gap_m': round(gap, 2)})
    return out, gaps


# ---- Build -----------------------------------------------------------------------------------------------------------------
def build(progress=lambda done, total, message: None):
    snapshot = store.active()
    if not snapshot:
        raise ValueError('Build the world first (Jobs > Build / update world).')
    evidence, rows, roads, seen_roads = local_evidence(), {}, [], 0
    with closing(store.database(snapshot)) as world:
        total = world.execute("SELECT count(*) FROM features WHERE kind='building'").fetchone()[0]
        for n, (payload,) in enumerate(world.execute("SELECT payload FROM features WHERE kind='building'"), 1):
            row = describe(json.loads(zlib.decompress(payload)), evidence)
            rows[row['id']] = row
            if n % 1000 == 0:
                progress(n, total, 'reading buildings')
        for (payload,) in world.execute("SELECT payload FROM features WHERE kind='road'"):
            roads.append(json.loads(zlib.decompress(payload)))
    progress(total, total, 'checking neighbours and streets')
    problems, gaps = neighbour_problems(rows, roads)
    for ident, texts in problems.items():
        rows[ident]['problems'] = '; '.join(filter(None, [rows[ident]['problems'], *texts]))
    for row in rows.values():
        if row['problems'] and row['status'] != 'unprocessed':
            row['status'] = 'error'
    named = {}
    for row in rows.values():
        if row['name']:
            named.setdefault(row['name'].casefold().strip(), row['asset'])
    found = {item['id']: item.get('osm_id') if any(r['asset'] == item.get('osm_id') for r in rows.values()) else next((named[n] for n in item.get('map_names') or () if n in named), None) for item in landmarks()}
    crossings = {}
    for road in roads:
        if (road.get('tags') or {}).get('highway') not in ('footway', 'path', 'steps', 'cycleway', 'service', None):
            for p in road.get('points') or ():
                crossings.setdefault((round(p[0], 1), round(p[1], 1)), set()).add(road['id'])
    meta = {'version': VERSION, 'rules': classify.DATA['version'], 'snapshot': snapshot, 'built_at': store.now(), 'buildings': len(rows), 'roads': len(roads),
            'intersections': sum(len(v) > 1 for v in crossings.values()), 'road_gaps': gaps[:2000], 'road_gap_count': len(gaps), 'landmarks_on_map': found}
    stage = folder() / 'registry.tmp'
    stage.unlink(missing_ok=True)
    with closing(sqlite3.connect(stage)) as db:
        db.execute(f"CREATE TABLE building({', '.join(COLUMNS)}, PRIMARY KEY(id))")
        db.execute('CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT)')
        db.executemany(f"INSERT INTO building VALUES ({','.join('?' * len(COLUMNS))})", ([r[c] for c in COLUMNS] for r in rows.values()))
        db.execute('CREATE INDEX place ON building(x, y)')
        db.execute('CREATE INDEX asset ON building(asset)')
        db.executemany('INSERT INTO meta VALUES (?,?)', [(k, json.dumps(v)) for k, v in meta.items()])
        db.commit()
    store._replace(stage, registry_path())
    progress(total, total, 'done')
    return meta


def start():
    """Build in the background (Studio)."""
    if not store.active():
        raise ValueError('Build the world first (Jobs > Build / update world).')
    with LOCK:
        if STATE['state'] == 'running':
            return dict(STATE)
        STATE.update(state='running', done=0, total=0, message='starting')

    def work():
        try:
            build(lambda done, total, message: STATE.update(done=done, total=total, message=message))
            STATE.update(state='idle', message='Finished')
        except Exception as exc:  # shown in the dashboard; the previous registry stays in place
            STATE.update(state='failed', message=str(exc))
    threading.Thread(target=work, daemon=True, name='city-registry').start()
    return dict(STATE)


# ---- Reading ---------------------------------------------------------------------------------------------------------------
def _open():
    path = registry_path()
    if not path.is_file():
        return None
    db = sqlite3.connect(path.as_uri() + '?mode=ro', uri=True, timeout=10)
    db.row_factory = sqlite3.Row
    return db


def _reviewed():
    if not (store.ROOT / 'city' / 'reviews.sqlite').is_file():
        return {}, {}
    with closing(reviews()) as db:
        return ({a: {'state': s, 'note': n, 'at': t} for a, s, n, t in db.execute('SELECT * FROM review')},
                {a: {'reason': r, 'at': t} for a, r, t in db.execute('SELECT * FROM queue')})


def _status(row, seen):
    """The owner's approval is shown only while every automatic check still passes."""
    return 'reviewed' if row['status'] != 'error' and seen.get(row['asset'], {}).get('state') == 'approved' else row['status']


def utm(lon, lat):
    """WGS84 to the game's local metres (UTM 18N minus the origin); agrees with pyproj to a millimetre here."""
    def absolute(lon, lat):
        a, f, k0 = 6378137.0, 1 / 298.257223563, .9996
        e2 = f * (2 - f)
        ep, p, l = e2 / (1 - e2), math.radians(lat), math.radians(lon + 75)
        n = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
        t, c, A = math.tan(p) ** 2, ep * math.cos(p) ** 2, l * math.cos(p)
        m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * p)
                 + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * p) - 35 * e2 ** 3 / 3072 * math.sin(6 * p))
        x = k0 * n * (A + (1 - t + c) * A ** 3 / 6 + (5 - 18 * t + t * t + 72 * c - 58 * ep) * A ** 5 / 120)
        y = k0 * (m + n * math.tan(p) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24 + (61 - 58 * t + t * t + 600 * c - 330 * ep) * A ** 6 / 720))
        return x, y
    (x, y), (ox, oy) = absolute(lon, lat), absolute(*store.ORIGIN)
    return x - ox, y - oy


def districts():
    return _json(HERE / 'CITY_BUILD_QUEUE.json').get('districts') or []


def summary():
    seen, queue = _reviewed()
    empty = {'ready': False, 'job': dict(STATE), 'statuses': dict.fromkeys(STATUSES, 0), 'districts': [], 'queue': len(queue), 'landmarks': landmark_progress()}
    db = _open()
    if db is None:
        return empty
    with closing(db):
        meta = {r['key']: json.loads(r['value']) for r in db.execute('SELECT * FROM meta')}
        counts, families, blocks, sources = dict.fromkeys(STATUSES, 0), {}, {}, {}
        zones = [{**d, 'at': utm(d['lon'], d['lat']), 'total': 0, 'points': 0.0, 'errors': 0} for d in districts() if d.get('radius_m')]
        worth = {'unprocessed': 0, 'error': 0, 'basic': .15, 'procedural': .45, 'matched': .85, 'reviewed': 1}
        no_reference = matched_facades = 0
        for r in db.execute('SELECT id, asset, chunk, x, y, family, status, height_source, refs, reference_confidence FROM building'):
            status = _status(r, seen)
            counts[status] += 1
            families[r['family']] = families.get(r['family'], 0) + 1
            sources[r['height_source']] = sources.get(r['height_source'], 0) + 1
            no_reference += not r['reference_confidence']
            matched_facades += (r['reference_confidence'] or 0) >= .6
            if r['chunk']:
                blocks.setdefault(r['chunk'], dict.fromkeys(STATUSES, 0))[status] += 1
            for z in zones if r['x'] is not None else ():
                if math.hypot(r['x'] - z['at'][0], r['y'] - z['at'][1]) <= z['radius_m']:
                    z['total'] += 1
                    z['points'] += worth[status]
                    z['errors'] += status == 'error'
        return {**empty, 'ready': True, 'stale': meta['snapshot'] != store.active() or meta['version'] != VERSION or meta['rules'] != classify.DATA['version'],
                'meta': {k: v for k, v in meta.items() if k != 'road_gaps'}, 'gaps': meta['road_gaps'][:200], 'statuses': counts, 'families': families, 'heights': sources,
                'no_reference': no_reference, 'matched_facades': matched_facades, 'labels': {k: v['label'] for k, v in classify.FAMILIES.items()},
                'blocks': [[*map(int, cid.split(':')), *(c[s] for s in STATUSES)] for cid, c in blocks.items()],
                'districts': [{'id': z['id'], 'name': z['name'], 'phase': z['phase'], 'x': round(z['at'][0]), 'y': round(z['at'][1]), 'radius': z['radius_m'], 'buildings': z['total'], 'errors': z['errors'],
                               'percent': round(100 * z['points'] / z['total'], 1) if z['total'] else None} for z in zones]}


def landmark_progress():
    out = {}
    for item in landmarks():
        out[item.get('model') or 'none'] = out.get(item.get('model') or 'none', 0) + 1
    return out


def window(x0, y0, x1, y1, limit=6000):
    db = _open()
    if db is None:
        return []
    seen, _ = _reviewed()
    with closing(db):
        return [[r['id'], _status(r, seen), json.loads(r['ring'])] for r in db.execute('SELECT id, asset, status, ring FROM building WHERE x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND ring IS NOT NULL LIMIT ?', (x0, x1, y0, y1, limit))]


def building(ident):
    db = _open()
    if db is None:
        return None
    with closing(db):
        r = db.execute('SELECT * FROM building WHERE id=?', (ident,)).fetchone()
    if r is None:
        return None
    seen, queue = _reviewed()
    out = {k: r[k] for k in r.keys() if k != 'ring'}
    references = (_json(store.ROOT / 'building-assets' / 'downtown' / 'catalog.json').get('buildings') or {}).get(ident, {}).get('references') or []
    return {**out, 'status': _status(r, seen), 'label': classify.FAMILIES[r['family']]['label'] if r['family'] else None, 'review': seen.get(r['asset']), 'queued': queue.get(r['asset']),
            'references': [{'image': str(i['image_id']), 'url': 'https://www.mapillary.com/app/?pKey=' + str(i['image_id']), 'taken': i.get('captured_at'), 'note': i.get('status')} for i in references if str(i.get('image_id', '')).isdigit()][:12]}


def act(ident, action, note=''):
    """Owner decisions: approve, reject (back to work), clear, regenerate (put in the queue)."""
    row = building(ident)
    if row is None:
        raise ValueError('Unknown building')
    if action == 'approve' and row['status'] == 'error':
        raise ValueError('Fix the listed problem first; a building with a failed check cannot be approved.')
    with closing(reviews()) as db:
        if action in ('approve', 'reject'):
            db.execute('INSERT OR REPLACE INTO review VALUES (?,?,?,?)', (row['asset'], 'approved' if action == 'approve' else 'rejected', str(note)[:400], store.now()))
        elif action == 'clear':
            db.execute('DELETE FROM review WHERE asset=?', (row['asset'],))
        elif action == 'regenerate':  # an approval cannot stand while a new version is wanted
            db.execute("DELETE FROM review WHERE asset=? AND state='approved'", (row['asset'],))
        else:
            raise ValueError('Unknown action')
        if action in ('reject', 'regenerate'):
            db.execute('INSERT OR REPLACE INTO queue VALUES (?,?,?)', (row['asset'], str(note)[:400] or ('rejected' if action == 'reject' else 'owner asked for a new version'), store.now()))
        elif action == 'approve':
            db.execute('DELETE FROM queue WHERE asset=?', (row['asset'],))
        db.commit()
    return building(ident)


def queue_items():
    _, queue = _reviewed()
    return [{'asset': k, **v} for k, v in sorted(queue.items(), key=lambda i: i[1]['at'])]


if __name__ == '__main__':
    command = sys.argv[1] if len(sys.argv) > 1 else 'status'
    if command == 'build':
        began = time.time()
        last = [0]

        def show(done, total, message):
            if time.time() - last[0] > 2:
                last[0] = time.time()
                print(f'{message}: {done}/{total}', flush=True)
        try:
            meta = build(show)
        except ValueError as exc:
            sys.exit(str(exc))
        print(f"{meta['buildings']} buildings, {meta['roads']} roads, {meta['road_gap_count']} road gaps in {time.time() - began:.1f} s")
    s = summary()
    if not s['ready']:
        sys.exit('No registry yet. Run: python city_registry.py build')
    print('Status    ', ', '.join(f'{k} {v}' for k, v in s['statuses'].items()))
    print('Heights   ', s['heights'])
    print('Families  ', dict(sorted(s['families'].items(), key=lambda i: -i[1])))
    for d in s['districts']:
        if d['buildings']:
            print(f"  phase {d['phase']}  {d['name']:<28} {d['buildings']:>6} buildings  {d['percent']:>5}%  {d['errors']} errors")
