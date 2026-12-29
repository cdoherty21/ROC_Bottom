"""Build the real Rochester map without the owner's computer (runs on GitHub, .github/workflows/map.yml).

Same pipeline as Studio: OpenStreetMap extract -> world snapshot -> USGS LiDAR heights, terrain, trees, water and
building tiers -> shared world build -> CC0 materials, characters and props. Then it asks the real Studio server for
every answer the game needs and saves each one as a file, which cloud/static_api.js serves back in the browser.

    python tools/cloud_map.py OUT [--area downtown|city|fairport]

Left out on purpose: NYS aerial photos (redistribution rights not reviewed), everything measured from them
(pavement tone), the County street relief, Mapillary photos and anything from the owner's own photos or videos.
"""
import argparse
import gzip
import json
import os
import shutil
import sys
import threading
import time
import zlib
from contextlib import closing
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import urlopen

APP = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(APP))
os.environ.setdefault('ROC_NO_LOGON_RESUME', '1')
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.0f}s]', *a, flush=True)


class Progress:
    control = None

    def __init__(self):
        self.last = None

    def __call__(self, phase='', *a, **k):
        if phase != self.last:
            log(phase)
            self.last = phase


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out', type=Path)
    ap.add_argument('--area', default='fairport', choices=['downtown', 'city', 'fairport'])
    args = ap.parse_args()
    out, progress = args.out.resolve(), Progress()
    import world_store as store
    if os.environ.get('ROC_WORLD_ROOT'):
        store.ROOT = Path(os.environ['ROC_WORLD_ROOT']).resolve()
    store.ROOT.mkdir(parents=True, exist_ok=True)
    import browser_build
    import world_acquire
    import world_detail as detail
    import world_massing
    import world_materials
    log('world root', store.ROOT)
    meta = world_acquire.run(progress=progress)
    log('world', meta['id'], meta.get('feature_count'), 'features')
    import canal_calm
    import world_fill
    filled, changed = world_fill.apply(detail.area_chunks(args.area), log)      # houses OpenStreetMap lacks; heights are measured below
    log('buildings added to the map', filled, 'in', len(changed), 'squares')
    for cid in changed:
        (detail.detail_root() / 'chunks' / f'{detail.chunk_name(cid)}.json').unlink(missing_ok=True)
    detail.fetch_ortho = lambda *a, **k: None                       # see the module text: never downloaded here
    info = detail.acquire(progress, area=args.area)
    log('detail', info['stats'])
    if world_massing.read().get('snapshot') != store.active():
        world_massing.build(progress=progress, chunks=info['chunks'])
    log('building tiers', len(world_massing.read().get('buildings', {})))
    log('materials', world_materials.acquire(progress))
    rec = browser_build.build(progress=progress)
    log('shared world', rec['label'], rec['counts'])

    import studio
    server = ThreadingHTTPServer(('127.0.0.1', 0), studio.Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'

    def get(path):
        try:
            with urlopen(base + path, timeout=900) as r:
                return json.load(r)
        except HTTPError as exc:
            if exc.code == 404:
                return None
            raise

    shutil.rmtree(out, ignore_errors=True)

    def put(name, value):
        p = out / (name + '.json.gz')
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(gzip.compress(json.dumps(value, separators=(',', ':')).encode(), 9, mtime=0))
        return p.stat().st_size

    snap = get('/api/snapshot')
    chunks = set(info['chunks'])
    world = {k: snap['world'][k] for k in ('id', 'size', 'spawn', 'created_at', 'pipeline_version') if k in snap['world']}
    world['chunks'] = [c for c in snap['world']['chunks'] if c['id'] in chunks]
    ids = [c['id'] for c in world['chunks']]
    det = {k: v for k, v in snap['detail'].items() if k not in ('ortho', 'chunks')}
    det.update(chunks=ids, ortho={'credit': 'not included in the web version'})
    put('snapshot', {'world': world, 'spawn3d': snap['spawn3d'], 'detail': det, 'relief': None, 'defects': None})
    size = missing = gone = 0
    shaded = set()
    import roof_heights
    standing = set()
    for n, cid in enumerate(ids):
        name = cid.replace(':', '_')
        data = get(f'/api/chunk?snapshot={world["id"]}&id={quote(cid)}&streets=1')
        if not data:
            raise SystemExit(f'chunk {cid} is missing from the new world')
        d = get('/api/detail/chunk?id=' + quote(cid))
        if d:                                                        # an added outline counts only if the LiDAR saw at least 2 m of building on it
            tall = {k for k, v in (d.get('heights') or {}).items() if (v[0] or 0) >= 2}
            keep = [f for f in data['features'] if not f['id'].startswith('msft-') or f['id'] in tall]
            gone += len(data['features']) - len(keep)
            data['features'] = keep
            shaded.update(roof_heights.tame(d, data['features']))
            canal_calm.calm(d.get('hydro'), data['features'])
            canal_calm.dress(d.get('hydro'), canal_calm.ground_of(d) if d.get('terrain_cm') else None)
            standing.update(f['id'] for f in keep if f['id'].startswith('msft-'))
        size += put('chunks/' + name, data)
        if d:
            size += put('detail/' + name, d)
        else:
            missing += 1
        if n % 50 == 0:
            log('exporting map squares', n, 'of', len(ids), f'{size / 1e6:.1f} MB')
    massing = get('/api/massing?snapshot=' + world['id'])
    for k in shaded:
        ((massing or {}).get('buildings') or {}).pop(k, None)
    log('roofs under trees, height estimated', len(shaded))
    put('massing', massing)
    put('interiors', get('/api/interiors') or [])
    put('regions', get('/api/world-regions'))
    put('props', get('/api/props'))
    put('build', {'latest': {k: rec[k] for k in ('id', 'label', 'built_at')}})
    put('world', get('/api/browser-build/world?id=' + rec['id']))

    # roads for GPS and footprints for the map screen, straight from the snapshot
    roads, houses = [], []
    with closing(store.database(world['id'])) as db:
        db.execute('CREATE TEMP TABLE wanted (id TEXT PRIMARY KEY)')
        db.executemany('INSERT INTO wanted VALUES (?)', [(c,) for c in ids])
        q = 'SELECT DISTINCT f.id, f.payload FROM membership m JOIN wanted w ON w.id = m.chunk JOIN features f ON f.id = m.feature WHERE f.kind = ? ORDER BY f.id'
        keep = ('highway', 'oneway', 'junction', 'motor_vehicle', 'vehicle', 'access', 'ref')
        for _, raw in db.execute(q, ('road',)):
            f = json.loads(zlib.decompress(raw))
            roads.append({'name': f.get('name'), 'points': [[round(v, 3) for v in p[:2]] for p in f.get('points', [])], 'tags': {k: v for k, v in f.get('tags', {}).items() if k in keep}})
        for _, raw in db.execute(q, ('building',)):
            f = json.loads(zlib.decompress(raw))
            if f['id'].startswith('msft-') and f['id'] not in standing:
                continue
            g = f.get('geometry') or {}
            polys = [g['coordinates']] if g.get('type') == 'Polygon' else g.get('coordinates') if g.get('type') == 'MultiPolygon' else [[f.get('points', [])]]
            houses += [[[[round(p[0], 1), round(p[1], 1)] for p in r] for r in poly if len(r) >= 3] for poly in polys if poly and len(poly[0]) >= 3]
    put('roads', {'size': world['size'], 'chunks': ids, 'roads': roads})
    put('footprints', houses)
    (out / 'materials').mkdir()
    for f in (store.ROOT / 'materials').glob('*.*'):
        if f.suffix in ('.jpg', '.hdr'):
            shutil.copy2(f, out / 'materials' / f.name)
    for d in (store.ROOT / 'props').iterdir():
        if d.is_dir() and d.name != 'kenney_car_kit':                # the game draws its own cars
            shutil.copytree(d, out / 'props' / d.name, ignore=shutil.ignore_patterns('*.part*', '.complete'))
    total = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    about = {'what': 'ROC Bottom map for the web version, built by tools/cloud_map.py', 'area': det.get('label'), 'built_at': store.now(), 'commit': os.environ.get('GITHUB_SHA', '')[:7],
             'squares': len(ids), 'without_detail': missing, 'buildings': len(houses), 'added_buildings': len(standing), 'not_standing': gone, 'roads': len(roads), 'mb': round(total / 1e6, 1), 'stats': info['stats'],
             'credits': ['Map data (c) OpenStreetMap contributors, ODbL 1.0', world_fill.CREDIT, 'Heights and terrain: USGS 3DEP LiDAR 2018, public domain', 'Boundaries: U.S. Census, public domain', 'Materials and props: Poly Haven, CC0', 'Characters: Quaternius, CC0'],
             'left_out': ['NYS aerial photos', 'County street relief', 'Mapillary photos', 'owner photos and videos']}
    (out / 'about.json').write_text(json.dumps(about, indent=1), encoding='utf-8')
    server.shutdown()
    log(json.dumps(about, indent=1))


if __name__ == '__main__':
    main()
