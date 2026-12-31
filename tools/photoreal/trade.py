"""Ordinary trade buildings without photographs: shop blocks, workshops, mills, apartments, schools and halls.

Outline, height, use and year come from the map, LiDAR and the tax records (trade_plan.py). The pattern of the fronts follows what stands on Hudson Avenue and North Street in photographs (shop floor boarded or glazed under brick upper floors,
painted block workshops with roller doors). Colours, windows and doors are guesses, always the same for the same building. No names are made up: these buildings carry no signs.
"""
import json
import math
import zlib
from pathlib import Path
import numpy as np
import scene as sc
import terrain
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof
from village import cut

HERE = Path(__file__).parent; G = -2.5
BRICKS = {'red': '7b4534', 'brown': '6d4a39', 'tan': '94704c', 'dark': '5a3a31'}; COATS = {'white': '918f88', 'cream': '94876a', 'gray': '6f7271', 'blue': '586873', 'clay': '87503c', 'green': '5f6b59'}


def kind_of(b):
    u, h, y = b['use'], b['h'], b['built'] or 1920
    if u in (612, 615, 641, 642, 652): return 'school'
    if u in (620,) and b['area'] > 300: return 'hall'
    if u in (411, 280, 281) or 200 <= u < 300 or u == 311: return 'newflats' if y >= 1990 else 'flats'
    if 480 <= u < 490 and h >= 6.2: return 'shop'
    if u in (710, 720) or (u in (449, 439) and y < 1935) or b['area'] > 1500: return 'mill'
    return 'low'


def win(w, a, b, lo, hi, M, d=-.18, n=1, bar=True, kind=2, sill=True):
    for i in range(n): sc.glass(w, a+(b-a)*i/n, a+(b-a)*(i+1)/n, lo, hi, d, kind, (a-.4, lo-.6), None, bool(sc.rng.random() < .25))
    t = .06; T = M['trim']; [w.box(*q, d, d+.06, T, f, **K) for q, f in (((a, a+t, lo, hi), 'fr'), ((b-t, b, lo, hi), 'fl'), ((a, b, lo, lo+t), 'ft'), ((a, b, hi-t, hi), 'fb'))]; [w.box(a+(b-a)*i/n-.03, a+(b-a)*i/n+.03, lo, hi, d, d+.06, T, 'flr', **K) for i in range(1, n)]
    if bar: z = (lo+hi)/2; w.box(a, b, z-.03, z+.03, d, d+.06, T, 'ftb', **K)
    if sill: w.box(a-.08, b+.08, lo-.12, lo, 0, .06, M['stone'], 'flrtb', **K)


def even(l, step, m=.9): n = max(1, int((l-2*m)/step+.35)); return [m+(l-2*m)*(i+.5)/n for i in range(n)]


def wall(s, p, q, no, kind, st, h, z, M, r, door):
    """One wall. st: faces a street. z: ground level at its middle, so doors and shop windows stand on the sidewalk."""
    w = edge(s, p, q, no); l = math.dist(p, q); body = M['body']; top = h; F = lambda n0: z+n0
    if l < 1.6: w.face(0, l, G, top, 0, body, **Q); return
    ops, todo = [], []; add = lambda a, b, lo, hi, *k: (ops.append((a, b, lo, hi)), todo.append((a, b, lo, hi, *k)))
    if kind in ('shop', 'flats', 'newflats', 'school', 'hall', 'mill'):
        first = {'shop': 3.9, 'flats': 3.1, 'newflats': 3.2, 'school': 3.9, 'hall': 0, 'mill': 4.2}[kind]; n = max(1, round((h-z-.7-first)/(3.15 if kind != 'mill' else 3.9))) if h-z > first+2.2 else 0; e = (h-z-.7-first)/max(1, n)
    if kind == 'shop':
        if st:
            c = even(l, 3.4, .7); g = l/len(c)
            dr = len(c)//2
            for i, u in enumerate(c):
                hw = min(1.45, (l-1.4)/len(c)/2-.18)
                if i == dr and door: add(u-.5, u+.5, F(.12), F(2.45), 'door')
                else: add(u-hw, u+hw, F(.62), F(2.75), 'shop')
        else: [add(u-.45, u+.45, F(1.5), F(2.8), 'w') for u in even(l, 5.5)]
        for k in range(n): [add(u-.5, u+.5, F(first+k*e+.75), F(first+k*e+min(2.45, e-.45)), 'w') for u in even(l, 2.7 if st else 4.2)]
    elif kind in ('flats', 'newflats'):
        for k in range(n+1):
            lo = .9 if k == 0 else first+(k-1)*e+.8; hi = lo+1.55
            if F(hi) > h-.4: continue
            for i, u in enumerate(even(l, (2.6 if kind == 'flats' else 3.1) if st else 3.8)):
                if k == 0 and st and door and i == len(even(l, 2.6 if kind == 'flats' else 3.1))//2: add(u-.5, u+.5, F(.15), F(2.4), 'door')
                else: x = .5 if kind == 'flats' else .85; add(u-x, u+x, F(lo), F(hi), 'w' if kind == 'flats' else 'w2')
    elif kind in ('school', 'mill'):
        for k in range(n+1):
            lo = (1.1 if kind == 'school' else 1.2) if k == 0 else first+(k-1)*e+(.9 if kind == 'school' else 1.); hi = lo+(1.9 if kind == 'school' else 2.3)
            if F(hi) > h-.4: continue
            for i, u in enumerate(even(l, 4.2 if kind == 'school' else 3.9)):
                if k == 0 and st and door and i == len(even(l, 4.2))//2: add(u-.95, u+.95, F(.1), F(2.7), 'door2')
                else: x = 1.6 if kind == 'school' else 1.35; x = min(x, l/2-.4); add(u-x, u+x, F(lo), F(hi), 'w4')
    elif kind == 'hall':
        for i, u in enumerate(even(l, 4.)):
            if st and door and i == len(even(l, 4.))//2: add(u-.95, u+.95, F(.1), F(2.9), 'door2')
            else: add(u-.55, u+.55, F(1.6), min(F(5.2), h-1.2), 'w')
    else:                                                                  # low workshop or store
        c = even(l, 4.4, .6)
        for i, u in enumerate(c):
            x = r.random()
            if st and door and i == len(c)//2: add(u-.5, u+.5, F(.1), F(2.3), 'door')
            elif st and x < .38 and h-z > 3.9: add(u-1.5, u+1.5, F(.05), F(3.05), 'roll')
            elif st and x < .75: add(u-1.2, u+1.2, F(.95), F(2.55), 'shop')
            elif x > .55: add(u-.6, u+.6, F(1.9), F(2.75), 'w')
    ops = [o for o in ops if o[0] > .15 and o[1] < l-.15 and o[3] < h-.25]; todo = [t for t in todo if t[0] > .15 and t[1] < l-.15 and t[3] < h-.25]
    split = F(3.35) if kind == 'shop' and st and h-z > 5.5 else None     # shop floor in painted boards or its own colour
    if split: cut(w, 0, l, G, split, [o for o in ops if o[3] <= split], M['shopfloor'], .2); cut(w, 0, l, split, h, [o for o in ops if o[2] >= split], body, .2); w.box(0, l, split-.02, split+.34, 0, .16, M['trim2'], 'flrtb', **K)
    else: cut(w, 0, l, G, h, ops, body, .2)
    for a, b, lo, hi, k in todo:
        if k == 'w': win(w, a, b, lo, hi, M)
        elif k == 'w2': win(w, a, b, lo, hi, M, n=2, bar=False)
        elif k == 'w4': win(w, a, b, lo, hi, M, n=4 if b-a > 2.4 else 3)
        elif k == 'shop': win(w, a, b, lo, hi, M, d=-.16, n=max(1, round((b-a)/1.3)), bar=False)
        elif k == 'roll': w.face(a, b, lo, hi, -.18, M['door'], **K); [w.box(a, b, zz-.012, zz+.012, -.18, -.165, M['trim2'], 'f', dens=.1) for zz in np.arange(lo+.5, hi-.1, .5)]; w.box(a-.12, b+.12, hi, hi+.16, 0, .05, M['stone'], 'flrtb', **K)
        else:
            w.box(a, b, lo, hi, -.18, -.12, M['door'], 'f', **K); m = (a+b)/2; hs = ((a, b),) if k == 'door' else ((a, m-.02), (m+.02, b)); [sc.glass(w, x0+.18, x1-.18, lo+1.05, hi-.25, -.115, 0, (a, lo), None, None) for x0, x1 in hs]; w.box(a-.2, b+.2, lo-.6, lo, 0, .9, 'concrete', 'flrt', **K); w.box(a-.12, b+.12, hi, hi+.16, 0, .07, M['stone'], 'flrtb', **K)
    if kind in ('shop', 'flats', 'mill', 'hall', 'school') and h-z > 5:
        w.box(0, l, h-.55, h-.38, 0, .08, M['stone'] if st else body, 'flrtb', **K)
        if st: k = max(2, round(l/.62)); [w.box((i+.5)*l/k-.12, (i+.5)*l/k+.12, h-.86, h-.55, 0, .07, body, 'flrb', dens=.1) for i in range(k)]
    if kind == 'low' and l > 6: k = round(l/4.4); [w.box(i*l/k-.18, i*l/k+.18, G, h-.1, 0, .1, body, 'flr', dens=.1) for i in range(1, k)]
    w.box(0, l, h-.02, h+.12, -.35, .1, M['cap'], 'flrtb', **K); edge(s, q, p).face(0, l, h-.7, h+.1, .3, body, **K)


def site(key, name, i, title):
    """SITE, TINT, PAINT and ROUGH for block i of trade/<name>.json. Frame: map directions, origin at the first corner."""
    B = json.load(open(HERE/'trade'/f'{name}.json'))['blocks'][i]; O = B[0]['ring'][0]; BASE = round(min(b['base'] for b in B)+.25, 2); T, P = {}, {}; jobs = []; solids = []; feet = []
    for n, b in enumerate(B):
        r = np.random.default_rng(zlib.crc32(b['id'].encode())); kind = kind_of(b); ring = [(x-O[0], y-O[1]) for x, y in b['ring']]; h = round(b['base']+max(3.4, b['h'])-BASE, 2)
        brick = kind in ('shop', 'flats', 'mill', 'hall', 'school') and (r.random() < .86 or kind != 'shop'); bk = str(r.choice(list(BRICKS))); ct = str(r.choice(list(COATS))); c2 = str(r.choice(list(COATS)))
        nb, nc, ns = f'{key}_b{bk}', f'{key}_c{ct}', f'{key}_c{c2}'
        if brick: T[nb] = BRICKS[bk]; P[nb] = ('common', 4.3, .85, .7)
        T[nc] = COATS[ct]; T[ns] = COATS[c2]; body = nb if brick else nc; tr = f'{key}_trimw' if r.random() < .7 else f'{key}_trimd'
        if kind == 'newflats': body = nc
        M = dict(body=body, shopfloor=ns if r.random() < .6 else body, trim=tr, trim2=f'{key}_trimd', stone=f'{key}_stone', door=f'{key}_door{int(r.integers(3))}', cap=f'{key}_cap'); jobs.append((b, kind, ring, h, M, r, n)); solids.append((h, ring)); feet.append(round(b['base'], 2))
    T.update({f'{key}_trimw': 'a3a39c', f'{key}_trimd': '43403d', f'{key}_stone': '98917f', f'{key}_cap': '6a6c6b', f'{key}_door0': '5d2b28', f'{key}_door1': '3c4a45', f'{key}_door2': '8a8a85'})

    def build(s):
        for b, kind, ring, h, M, r, n in jobs:
            st = {f[0]: f[1] for f in b['fronts']}; main = min(st, key=lambda k: st[k]-math.dist(ring[k], ring[(k+1) % len(ring)])*.4) if st else 0
            for k, (p, q) in enumerate(zip(ring, ring[1:]+ring[:1])):
                m = ((p[0]+q[0])/2+O[0], (p[1]+q[1])/2+O[1]); wall(s, p, q, n*60+k*7, kind, k in st, h, float(terrain.height(*m))+.28-BASE, M, r, k == main)
            flat_roof(s, ring, h-.3, 'roof' if r.random() < .6 else 'gravel'); c = [sum(p[j] for p in ring)/len(ring) for j in (0, 1)]
            if b['area'] > 140:
                for t in range(min(5, int(b['area']//220)+1)):
                    u = c[0]+(ring[t % len(ring)][0]-c[0])*.4, c[1]+(ring[t % len(ring)][1]-c[1])*.4; a = .5+.5*r.random(); prism(s, box(u[0]-a, u[0]+a, u[1]-a*.8, u[1]+a*.8), h-.32, h+.35+.5*r.random(), 'steel', .2, 'steel')
    return dict(id=B[0]['id'], also=[b['id'] for b in B[1:]], name=title, origin=tuple(O), deg=0., base=BASE, build=build, seed=zlib.crc32(key.encode()) % 9999, solids=solids, feet=feet), T, P, {}
