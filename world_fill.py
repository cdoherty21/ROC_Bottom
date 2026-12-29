"""Buildings that OpenStreetMap does not have, added to a finished world snapshot from Microsoft's open footprints.

Source: New York State Building Footprints, Monroe County file (world_reference.py), but only the outlines the state took from Microsoft Building
Footprints, which carry the same licence as OpenStreetMap (ODbL). The outlines of the City of Rochester are left out: no licence is stated.
An outline is used when no mapped building stands there and no road runs through it. Height comes later from the LiDAR like for any other building;
one that the LiDAR does not find standing is dropped again (cloud_map.py). Uses are guesses from size and street, and marked so.
"""
import hashlib
import json
import sqlite3
import zlib
from contextlib import closing

import world_reference as reference
import world_store as store

VERSION = 1
CREDIT = 'Building outlines missing from OpenStreetMap: Microsoft Building Footprints via NYS ITS Geospatial Services, ODbL 1.0'
HOME_STREETS = {'residential', 'living_street', 'tertiary', 'secondary', 'primary', 'unclassified'}


def usable(source):
    return 'microsoft' in (source or '').lower()


def guess(area, home_near, on_home_street):
    """OSM building tag for an outline of this size (m2): a small one beside a house is a garage or shed, house-sized ones on streets are houses."""
    if area < 55:
        return 'garage' if home_near else 'shed'
    return 'house' if area < 420 and on_home_street else 'yes'


def choose(outlines, buildings, roads):
    """outlines {id: polygon}, buildings [polygon], roads [(line, highway)] -> {id: (polygon, tag)}; pure, tested in tests/test_fill.py"""
    from shapely.strtree import STRtree
    known, ways = STRtree(buildings), STRtree([r[0] for r in roads])
    keep = {}
    for key, p in outlines.items():
        if p.area < 14 or not p.is_valid:
            continue
        if any(buildings[i].intersection(p).area > .08 * min(p.area, buildings[i].area) for i in known.query(p)):
            continue
        core = p.buffer(-1)
        if any(roads[i][1] != 'service' and roads[i][0].intersects(core) for i in ways.query(p)):
            continue
        keep[key] = p
    taken = STRtree(list(keep.values())) if keep else None
    order, out = list(keep.values()), {}
    for n, (key, p) in enumerate(keep.items()):
        if any(order[i].area > p.area and order[i].intersection(p).area > .3 * p.area for i in taken.query(p) if i != n):
            continue
        near = p.buffer(28)
        home = any(55 <= b.area < 420 for b in [buildings[i] for i in known.query(near)] + [order[i] for i in taken.query(near) if i != n])
        street = any(roads[i][1] in HOME_STREETS and roads[i][0].distance(p) < 75 for i in ways.query(p.buffer(75)))
        out[key] = (p, guess(p.area, home, street))
    return out


def apply(chunks, progress=print):
    """Add the missing buildings to the active snapshot, once. Returns how many it holds and the squares that changed."""
    from shapely.geometry import LineString, Polygon, box, mapping
    sid = store.active()
    path = store.ROOT / 'snapshots' / sid / 'world.sqlite'
    with closing(sqlite3.connect(path)) as db:
        done = db.execute("SELECT value FROM metadata WHERE key='filled'").fetchone()
        done = json.loads(done[0]) if done else {'version': VERSION, 'chunks': [], 'count': 0}
        todo = [c for c in chunks if c not in set(done['chunks'])]
        if not todo:
            return done['count'], []
        reference.acquire(lambda *a: None)
        outlines, buildings, roads, seen = {}, [], [], set()
        wanted = set(todo)
        for n, cid in enumerate(todo):
            if n % 100 == 0:
                progress('reading outlines', n, len(todo))
            for f in (reference.query_chunk(cid) or {'features': []})['features']:
                if usable(f['source'].get('Source')) and f['id'] not in outlines:
                    outlines[f['id']] = Polygon(f['rings'][0]).simplify(.15)
            for fid, raw in db.execute('SELECT f.id, f.payload FROM membership m JOIN features f ON f.id = m.feature WHERE m.chunk = ? AND f.kind IN (?, ?)', (cid, 'building', 'road')):
                if fid in seen:
                    continue
                seen.add(fid)
                f = json.loads(zlib.decompress(raw))
                if f['kind'] == 'road' and len(f['points']) > 1:
                    roads.append((LineString([p[:2] for p in f['points']]), (f.get('tags') or {}).get('highway')))
                elif f['kind'] == 'building' and len(f['points']) > 3:
                    q = Polygon([p[:2] for p in f['points']])
                    buildings.append(q if q.is_valid else q.buffer(0))
        size, changed, count = store.SIZE, set(), 0
        existing = {r[0] for r in db.execute("SELECT id FROM features WHERE id LIKE 'msft-%'")}
        for key, (p, tag) in choose(outlines, buildings, roads).items():
            fid = 'msft-' + key.split('-', 1)[1]
            if fid in existing:
                continue
            ring = [[round(x, 3), round(y, 3)] for x, y in p.exterior.coords]
            if Polygon(ring).exterior.is_ccw is False:
                ring = ring[::-1]
            f = {'id': fid, 'asset_key': fid, 'kind': 'building', 'name': None, 'points': ring, 'geometry': mapping(Polygon(ring)), 'color': None,
                 'height_m': 3.2 if tag in ('garage', 'shed') else 6.0, 'height_status': 'placeholder estimate', 'tags': {'building': tag},
                 'accuracy': {'footprint': 'Microsoft Building Footprints (aerial, automatic)', 'use': 'guessed from size and street', 'height': 'placeholder estimate',
                              'facade': 'unknown', 'roof': 'unknown', 'terrain': 'unknown', 'texture': 'unknown'}}
            raw = store.encode(f)
            a, b, c, d = p.bounds
            cells = [f'{size}:{x}:{y}' for x in range(int((a - 12) // size), int((c + 12) // size) + 1) for y in range(int((b - 12) // size), int((d + 12) // size) + 1)
                     if p.intersects(box(x * size - 12, y * size - 12, (x + 1) * size + 12, (y + 1) * size + 12))]
            cells = [q for q in cells if q in wanted]
            if not cells:
                continue
            db.execute('INSERT INTO features VALUES (?,?,?,?)', (fid, zlib.compress(raw), hashlib.sha256(raw).hexdigest(), 'building'))
            db.executemany('INSERT INTO membership VALUES (?,?)', [(q, fid) for q in cells])
            changed.update(cells)
            count += 1
        for cid in changed:
            hashes = [r[0] for r in db.execute('SELECT f.hash FROM membership m JOIN features f ON f.id=m.feature WHERE m.chunk=? ORDER BY f.id', (cid,))]
            db.execute('UPDATE chunks SET count=?, hash=? WHERE id=?', (len(hashes), hashlib.sha256(store.encode(hashes)).hexdigest(), cid))
        done = {'version': VERSION, 'chunks': sorted({*done['chunks'], *todo}), 'count': done['count'] + count}
        db.execute("INSERT OR REPLACE INTO metadata VALUES ('filled', ?)", (json.dumps(done),))
        db.commit()
    progress('missing buildings added', count)
    return done['count'], sorted(changed)
