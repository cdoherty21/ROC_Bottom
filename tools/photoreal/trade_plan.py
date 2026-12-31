"""Shops, workshops and other ordinary trade buildings that have no model yet, listed for trade.py.

python3 tools/photoreal/trade_plan.py <name> <x> <y> <radius> <blocks>   writes trade/<name>.json: outline, LiDAR height, use from the tax record, and which walls face a street.
Outlines: OpenStreetMap; uses: NYS tax parcel records (class and year only, no owners, no addresses); heights: USGS LiDAR. Looks are made by trade.py and are estimates.
"""
import collections, glob, gzip, json, math, os, sys
from pathlib import Path
import terrain
HERE = Path(__file__).parent; ROOT = HERE.parent.parent; MAP = Path(os.environ.get('ROC_MAP', ROOT/'.cloud/map'))
gz = lambda f: json.load(gzip.open(f))
area = lambda P: sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1]))/2


def seg(p, a, b): d = (b[0]-a[0], b[1]-a[1]); L = d[0]**2+d[1]**2 or 1; t = max(0, min(1, ((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/L)); return math.dist(p, (a[0]+d[0]*t, a[1]+d[1]*t))


def inside(p, P):
    q = False
    for a, b in zip(P, P[1:]+P[:1]):
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: q = not q
    return q


def tidy(P):
    P = [tuple(p) for p in P]; P = P[:-1] if P[0] == P[-1] else P; P = P if area(P) > 0 else P[::-1]; out = []
    for i, p in enumerate(P):
        a, b = P[i-1], P[(i+1) % len(P)]
        if math.dist(a, p) > .3 and seg(p, a, b) > .12: out.append(p)
    return out


def main(name, x, y, r, n):
    done = set(); mine = {b['id'] for f in (HERE/'trade').glob('*.json') if f.stem == name for g in json.load(open(f))['blocks'] for b in g}
    for f in glob.glob(str(ROOT/'photoreal/cells/*.json')):
        for m in json.load(open(f)): done |= {m['id'], *(m.get('also') or [])}
    done -= mine; B, roads, H = {}, [], {}
    for f in glob.glob(str(MAP/'chunks/256_*')):
        i, j = [int(v) for v in Path(f).name[4:].split('.')[0].split('_')]
        if math.dist((i*256+128, j*256+128), (x, y)) > r+400: continue
        for q in gz(f)['features']:
            P = q.get('points') or []; t = q.get('tags') or {}
            if q['kind'] == 'road' and t.get('highway') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'trunk'): roads.append((q.get('name'), t['highway'], P))
            if q['kind'] == 'building' and P and math.dist(P[0], (x, y)) < r and q['id'] not in done and not q['id'].startswith('msft'): B[q['id']] = (P, t, q.get('name'))
        d = gz(MAP/'detail'/Path(f).name); H.update(d.get('heights') or {})
    rows = [q for q in gz(HERE/'records/parcels.json.gz')['rows'] if math.dist(q[:2], (x, y)) < r+150]; out = []
    for i, (P, t, nm) in B.items():
        P = tidy(P); A = area(P); c = [sum(p[k] for p in P)/len(P) for k in (0, 1)]
        if A < 75 or t.get('building') == 'roof' or t.get('amenity') in ('fuel',): continue
        lot = min(rows, key=lambda q: math.dist(q[:2], c)-(8 if q[2] >= 400 or 200 <= q[2] < 300 else 0)); h = H.get(i); fronts = []
        for k, (a, b) in enumerate(zip(P, P[1:]+P[:1])):
            L = math.dist(a, b); m = ((a[0]+b[0])/2, (a[1]+b[1])/2); nrm = ((b[1]-a[1])/L, -(b[0]-a[0])/L); best = None
            for rn, hw, Q in roads:
                for u, v in zip(Q, Q[1:]):
                    d = seg(m, u, v); s = ((u[0]+v[0])/2-m[0])*nrm[0]+((u[1]+v[1])/2-m[1])*nrm[1]; pr = (m[0]+nrm[0]*d, m[1]+nrm[1]*d)
                    if d < 30 and seg(pr, u, v) < d*.45 and (best is None or d < best[0]): best = (round(d, 1), rn, hw)
            if L > 3 and best: fronts.append([k, best[0], best[1], best[2]])
        g = [terrain.height(*p) for p in P]; out.append(dict(id=i, ring=[[round(v, 2) for v in p] for p in P], h=round(float(h[0]), 1) if h else 4.5, lidar=bool(h), base=round(float(min(g)), 2), top_ground=round(float(max(g)), 2), use=lot[2], built=lot[3], lot=round(math.dist(lot[:2], c)), area=round(A), fronts=fronts, name=nm))
    out.sort(key=lambda b: b['ring'][0][0]*.35+b['ring'][0][1]); k = math.ceil(len(out)/n); blocks = [out[i:i+k] for i in range(0, len(out), k)]
    (HERE/'trade').mkdir(exist_ok=True); json.dump(dict(name=name, centre=[x, y], radius=r, blocks=blocks), open(HERE/'trade'/f'{name}.json', 'w'), indent=1); return out


if __name__ == '__main__':
    for b in main(sys.argv[1], *map(float, sys.argv[2:5]), int(sys.argv[5])): print(b['id'][8:], b['area'], b['h'], b['lidar'], round(b['top_ground']-b['base'], 1), b['use'], b['built'], b['lot'], [round(v) for v in b['ring'][0]], b['name'] or '', [(f[0], f[1], f[2]) for f in b['fronts']][:4])
