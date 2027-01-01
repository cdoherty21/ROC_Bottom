"""Make shared_world/airport_roc.json: the airfield of the Rochester airport (ROC), from open map data.

    python tools/airport/build.py OVERTURE.json      (OVERTURE.json comes from tools/airport/fetch.py)
    needs `node tools/cloud.mjs map` first (terrain and building outlines)

Sources: OpenStreetMap through Overture Maps 2026-12-16 (runways, taxiways, aprons, gates; ODbL), the game's own map
(building outlines ODbL, USGS 3DEP ground, public domain), FAA airport record for threshold elevation, displaced
thresholds and lighting (public domain). Building heights other than the control tower are estimates.
"""
import base64, gzip, json, math, sys
from pathlib import Path
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box, shape
from shapely.ops import unary_union
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from world_store import project
EXT, MAP = ROOT / '.cloud/region-extension', ROOT / '.cloud/map'
CELLS = (-30, -20, -18, -9)          # airfield cells (256 m squares), last ones included
GRID = 32
FAA = {                              # nfdc.faa.gov airport record: elevation in feet, displaced threshold in feet
    '04': (527.4, 0), '22': (558.9, 212), '07': (545.0, 0), '25': (536.0, 0), '10': (554.9, 298), '28': (541.4, 600)}
dms = lambda d, m, s: d + m / 60 + s / 3600
ENDS = {                             # runway end positions, FAA airport record
    '04': (dms(43, 6, 24.768), -dms(77, 41, 15.7534)), '22': (dms(43, 7, 32.0402), -dms(77, 40, 19.1601)),
    '07': (dms(43, 6, 58.2078), -dms(77, 40, 21.318)), '25': (dms(43, 7, 15.6329), -dms(77, 39, 32.9125)),
    '10': (dms(43, 7, 22.0052), -dms(77, 40, 39.443)), '28': (dms(43, 7, 24.5873), -dms(77, 39, 13.1957))}
LIGHTS = {'04': 'MALSR', '28': 'MALSR', '22': 'REIL', '10': 'REIL'}


def gz(name):
    for base in (EXT, MAP):
        if (base / name).exists():
            return json.loads(gzip.open(base / name).read())
    return None


def ground():
    i0, j0, i1, j1 = CELLS
    n, m = (i1 - i0 + 1) * 256 // GRID + 1, (j1 - j0 + 1) * 256 // GRID + 1
    H = np.full((m, n), np.nan)
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            d = gz(f'detail/256_{i}_{j}.json.gz')
            if not d:
                continue
            h = np.frombuffer(base64.b64decode(d['terrain_cm']), '<i2').reshape(d['n'], d['n']) / 100
            s = int(GRID // d['grid'])
            k = 256 // GRID
            H[(j - j0) * k:(j - j0 + 1) * k + 1, (i - i0) * k:(i - i0 + 1) * k + 1] = h[::s, ::s]
    assert not np.isnan(H).any(), 'terrain is missing under the airfield'
    return H


def line(f):
    return [project(*p) for p in f['geometry']['coordinates']]


def main(src):
    data = json.load(open(src))
    inf = [x for x in data['theme=base/type=infrastructure'] if x['subtype'] == 'airport']
    H = ground()
    raw = H.copy()
    i0, j0, i1, j1 = CELLS
    X0, Y0 = i0 * 256, j0 * 256
    X1, Y1 = (i1 + 1) * 256, (j1 + 1) * 256

    # runways: join the mapped pieces, then a straight line between the outermost points
    parts, widths = {}, {'04/22': 46, '10/28': 46, '07/25': 30}
    for f in inf:
        if f['class'] == 'runway':
            parts.setdefault(dict(f['source_tags'])['ref'], []).extend(line(f))
    runways = []
    for ref, pts in sorted(parts.items()):
        a, b = max(((p, q) for p in pts for q in pts), key=lambda s: math.dist(*s))
        lo, hi = ref.split('/')
        if a[0] > b[0]:
            a, b = b, a                                     # 04, 07 and 10 start at the west end
        mapped = (a, b)
        a, b = (project(ENDS[k][1], ENDS[k][0]) for k in (lo, hi))
        print(ref, 'mapped line is', [round(math.dist(p, q), 1) for p, q in zip(mapped, (a, b))], 'm from the FAA ends')
        L = math.dist(a, b)
        runways.append({'id': ref, 'width': widths[ref], 'length': round(L, 1), 'mapped': [[round(v, 1) for v in p] for p in mapped], 'ends': [
            {'name': n, 'p': [round(v, 2) for v in p], 'z': round(FAA[n][0] * .3048 - 150, 2), 'displaced': round(FAA[n][1] * .3048, 1), 'lights': LIGHTS.get(n)}
            for n, p in ((lo, a), (hi, b))]})

    # taxi graph: shared vertices are the junctions
    nodes, index, edges = [], {}, []

    def node(p):
        k = (round(p[0], 1), round(p[1], 1))
        if k not in index:
            index[k] = len(nodes)
            nodes.append([k[0], k[1]])
        return index[k]
    strips = []
    for f in inf:
        if f['class'] not in ('taxiway', 'taxilane') or f['geometry']['type'] != 'LineString':
            continue
        pts = line(f)
        ref = dict(f['source_tags'] or []).get('ref', '').replace('Taxiway ', '')
        lane = f['class'] == 'taxilane'
        half = 7.5 if lane else 11.5
        ids = [node(p) for p in pts]
        for a, b in zip(ids, ids[1:]):
            if a != b:
                edges.append([a, b, ref, 1 if lane else 0])
        strips.append(LineString(pts).buffer(half, join_style=1, cap_style=2 if lane else 1, resolution=5))
    for r in runways:                                        # fillet the joins to the runway
        r['_box'] = LineString([e['p'] for e in r['ends']]).buffer(r['width'] / 2, cap_style=2)
        r['_over'] = LineString(r['mapped']).buffer(r['width'] / 2, cap_style=2)
    rw = unary_union([r['_box'] for r in runways])
    taxi = unary_union(strips).buffer(9, join_style=1).buffer(-9, join_style=1)
    aprons = [Polygon([project(*p) for p in f['geometry']['coordinates'][0]]).buffer(0) for f in inf if f['class'] == 'apron']
    apron = unary_union(aprons)
    helipad = next(Polygon([project(*p) for p in f['geometry']['coordinates'][0]]) for f in inf if f['class'] == 'helipad')

    # buildings on the field, once each
    seen, buildings = set(), []
    area = box(X0, Y0, X1, Y1)
    perimeter = Polygon([project(*p) for p in next(f for f in inf if f['class'] == 'international_airport')['geometry']['coordinates'][0]]).buffer(0)
    KIND = {'osm-way-290605855': ('terminal', 13.5), 'osm-way-623539504': ('concourse', 9.5), 'osm-way-623182839': ('concourse', 9.5), 'osm-way-108528901': ('fire', 8.5), 'osm-way-558435808': ('atc', 7), 'osm-way-625372445': ('tower', 52)}  # tower: about 170 ft (123atc.com, looked up 2026-12-30)
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            for f in gz(f'chunks/256_{i}_{j}.json.gz')['features']:
                if f['kind'] != 'building' or f['id'] in seen:
                    continue
                seen.add(f['id'])
                p = Polygon(f['points']).buffer(0)
                t = f['tags']
                if p.is_empty or p.area < 60 and f['id'] not in KIND or not p.representative_point().within(perimeter.union(apron.buffer(60))):
                    continue
                if f['id'] in KIND:
                    kind, h = KIND[f['id']]
                elif 'Garage' in (f.get('name') or ''):
                    continue                                # the ordinary garage form already does this one
                elif t.get('aeroway') == 'hangar' or p.distance(apron) < 25:
                    kind, h = 'hangar', (13 if p.area > 2500 else 11 if p.area > 1200 else 8)
                else:
                    continue
                g = p if p.geom_type == 'Polygon' else max(p.geoms, key=lambda q: q.area)
                buildings.append({'id': f['id'], 'name': f.get('name'), 'kind': kind, 'h': h, 'ring': [[round(x, 2), round(y, 2)] for x, y in list(g.simplify(.25).exterior.coords)[:-1]]})
    solid = unary_union([Polygon(b['ring']) for b in buildings])
    pave = lambda g: [[[round(x, 1), round(y, 1)] for x, y in list(r.coords)[:-1]] for r in [g.exterior, *g.interiors]]
    polys = lambda g: [pave(q) for q in (g.geoms if hasattr(g, 'geoms') else [g]) if q.geom_type == 'Polygon' and q.area > 12]
    shoulder = unary_union([rw.buffer(7.5, join_style=2), *[r['_over'] for r in runways]]).difference(rw)  # paved overruns: EMAS west of runway 28
    taxi = taxi.difference(rw).simplify(.25)
    apron = apron.difference(rw).difference(taxi).simplify(.3)

    # Gently grade the field: LiDAR heights on a 32 m grid, averaged where aircraft roll. The border stays as measured.
    m, n = H.shape
    roll = unary_union([rw, taxi, apron]).buffer(30)
    mask = np.array([[Point(X0 + i * GRID, Y0 + j * GRID).within(roll) for i in range(n)] for j in range(m)])
    for _ in range(10):
        S = H.copy()
        S[1:-1, 1:-1] = (H[1:-1, 1:-1] * 4 + H[:-2, 1:-1] + H[2:, 1:-1] + H[1:-1, :-2] + H[1:-1, 2:]) / 8
        H[2:-2, 2:-2] = np.where(mask[2:-2, 2:-2], S[2:-2, 2:-2], H[2:-2, 2:-2])

    gates = []
    halls = {'A': 'osm-way-623539504', 'B': 'osm-way-623182839'}
    for f in inf:
        if f['class'] != 'airport_gate':
            continue
        ref = dict(f['source_tags'])['ref']
        p = Point(project(*f['geometry']['coordinates']))
        ring = Polygon(next(b['ring'] for b in buildings if b['id'] == halls[ref[0]]))
        q = ring.exterior.interpolate(ring.exterior.project(p))
        s = ring.exterior.project(q)
        a, b = ring.exterior.interpolate(max(0, s - 2)), ring.exterior.interpolate(s + 2)
        d = math.hypot(b.x - a.x, b.y - a.y) or 1
        nx, ny = (b.y - a.y) / d, -(b.x - a.x) / d
        if ring.contains(Point(q.x + nx, q.y + ny)):
            nx, ny = -nx, -ny
        # A6's short jetway footprint gives an oblique normal that clips large game airframes into Concourse A.
        # Use the reviewed stand heading, keeping the measured wall point and apron geometry unchanged.
        if ref == 'A6':
            nx, ny = 0.899, 0.438
        gates.append({'ref': ref, 'wall': [round(q.x, 1), round(q.y, 1)], 'out': [round(nx, 3), round(ny, 3)]})
    gates.sort(key=lambda g: (g['ref'][0], int(g['ref'][1:])))

    out = {'schema': 'roc-airport/1', 'id': 'KROC', 'name': 'Rochester International Airport', 'checked': '2026-12-30',
           'sources': ['OpenStreetMap contributors via Overture Maps 2026-12-16 (ODbL 1.0)', 'USGS 3DEP (public domain)', 'FAA airport record for ROC (public domain)'],
           'estimated': ['taxiway width (23 m) and taxilane width (15 m)', 'building heights except the control tower', 'stand positions'],
           'bounds': [X0, Y0, X1, Y1], 'cells': list(CELLS),
           'ground': {'x0': X0, 'y0': Y0, 'grid': GRID, 'nx': n, 'ny': m, 'cm': base64.b64encode((H * 100).round().astype('<i2').tobytes()).decode()},
           'runways': [{k: v for k, v in r.items() if k[0] != '_'} for r in runways],
           'taxi': {'nodes': nodes, 'edges': edges}, 'gates': gates, 'buildings': buildings,
           'paving': {'taxi': polys(taxi), 'apron': polys(apron), 'shoulder': polys(shoulder)},
           'helipad': pave(helipad)[0], 'perimeter': pave(perimeter if perimeter.geom_type == 'Polygon' else max(perimeter.geoms, key=lambda g: g.area))[0]}
    to = ROOT / 'shared_world/airport_roc.json'
    to.write_text(json.dumps(out, separators=(',', ':')))
    print(to, to.stat().st_size, 'bytes;', len(nodes), 'taxi nodes', len(edges), 'edges', len(buildings), 'buildings', len(gates), 'gates')
    for r in runways:
        for e in r['ends']:
            i, j = round((e['p'][0] - X0) / GRID), round((e['p'][1] - Y0) / GRID)
            print(r['id'], r['length'], e['name'], e['p'], 'FAA', e['z'], 'ground', round(H[j, i], 2), 'raw', round(raw[j, i], 2))


if __name__ == '__main__':
    main(sys.argv[1])
