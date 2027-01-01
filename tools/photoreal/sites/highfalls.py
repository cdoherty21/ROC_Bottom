"""The west rim of High Falls: the six-storey red brick mill beside the crest, the roofless stone mill with its green pavilion, and across the falls the brick pier of a vanished power station.

Mill: OSM way 108352121 (ODbL), height from USGS LiDAR. Ruin and pier placed from the State aerial. Fronts read by eye off two photographs by Matt Conheady (NYFalls.com), one on Alamy and drone photographs (looked at only, no pixels used).
Window counts of the mill's river side and the ruin's gorge side follow the pictures; their west sides, all depths and the height of the pier are estimates. The mill's present use is not known.
Building frame: x east, y north, z from the plaza.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from towers import edge
from civic import cells, curve, over, Q, box
from fitzhugh import flat_roof, up
from deco import prism

P0 = (-1420., 906.); DEG = 0.; BASE = -2.9; G = -2.
BR, RD, ST, SD, GN, CO, PB, PR, WN, IR, RK = ('highfalls_'+n for n in ('brick', 'redwall', 'stone', 'sill', 'green', 'coping', 'pier', 'pierred', 'sash', 'iron', 'ledge'))
TINT = {BR: '8a4634', RD: '9c3f2c', ST: '8d8271', SD: 'a89f8e', GN: '1a4339', CO: '55504a', PB: '9a7358', PR: '6f3b32', WN: '2b2d2c', IR: '222524', RK: '77716a'}
PAINT = {BR: ('common', [1.18, .66, .5], .85, .7), RD: ('common', [1.5, .62, .42], .85, .45), ST: ('rubble', [1.0, .94, .82], .9, .7), PB: ('common', [1.35, .98, .76], .95, 1), PR: ('common', [.92, .5, .42], .95, 1), RK: ('rockface', [.72, .68, .62], .95, 1)}
loc = lambda *q: [(x-P0[0], y-P0[1]) for x, y in q]
MO = loc((-1434.8, 899.7), (-1417.0, 909.6), (-1425.9, 937.5), (-1442.5, 935.6))            # set below to the mapped long sides
H = 27.5; A, B, C, D = loc((-1426.3, 903.0), (-1417.0, 909.8), (-1425.9, 937.5), (-1442.0, 932.4)); D0 = loc((-1434.2, 903.4))[0]
MILL = [D0, B, C, D]


def win(w, c, h, lo, hi, arch=.0):
    sc.glass(w, c-h, c+h, lo, hi+arch, -.22, 0, (c-h-1.2, lo-.9), float(sc.rng.choice([0, .2, .5, .8])), None); w.box(c-h, c+h, (lo+hi)/2-.05, (lo+hi)/2+.05, -.22, -.16, WN, 'ftb', dens=.2); w.box(c-h-.1, c+h+.1, lo-.17, lo, 0, .09, SD, 'flrtb', dens=.2); w.box(c-h-.08, c+h+.08, hi, hi+.25, 0, .03, SD, 'f', dens=.2)


def mill(s):
    f = 3.95
    for i, n, m in ((0, 3, RD), (1, 10, BR), (2, 4, RD), (3, 9, BR)):
        a, b = MILL[i], MILL[(i+1) % 4]; w = edge(s, a, b, i*7); L = math.dist(a, b); w.face(0, L, G-6, 0, 0, ST, **Q); X = [(j+.5)*L/n for j in range(n)] if i != 2 else [3.2]
        for k in range(7):
            z = k*f; z1 = z+f if k < 6 else H; mat = ST if k == 0 else m; cells(w, 0, L, z, z1, mat, [(c, .62, z+1.05, z+3.0, 0) for c in X], 0, .22); [win(w, c, .62, z+1.05, z+3.) for c in X]
        w.box(-.08, L+.08, H-.3, H+.15, -.4, .3, CO, 'flrtb', **K); w.s.quad([w.pt(L, H-.7, -.4), w.pt(0, H-.7, -.4), w.pt(0, H+.15, -.4), w.pt(L, H+.15, -.4)], CO, **K)
        if i in (1, 3): w.box(0, L, H-1.35, H-1.1, 0, .12, m, 'flrtb', **K); q = round(L/.8); [w.box((j+.25)*L/q, (j+.75)*L/q, H-1.1, H-.6, 0, .1, m, 'flrb', dens=.16) for j in range(q)]; w.box(-.02, L+.02, f-.12, f+.1, 0, .1, SD, 'flrtb', **K)
        if i == 2:                                                       # stair shaft, its slot of glass, the big studio window on top
            w.box(L*.52, L-.6, G-6, H-.6, 0, 1.6, RD, 'flrt', **Q); w.box(L*.52+1.1, L*.52+1.9, 2., H-1.2, 1.6, 1.64, IR, 'f', **K); sc.glass(w, 1.6, 4.9, H-4.2, H-1.2, .03, 0, (0, H-5), 0, None); [w.box(u-.05, u+.05, H-4.2, H-1.2, .03, .1, WN, 'flr', dens=.2) for u in (1.6, 2.7, 3.8, 4.9)]; w.box(1.6, 4.9, H-2.75, H-2.65, .03, .1, WN, 'ftb', dens=.2)
    flat_roof(s, MILL, H-.4, 'roof'); x, y = loc((-1436, 926))[0]; prism(s, box(x-2, x+2, y-2.4, y+2.4), H-.5, H+2.4, RD, .15, 'roof')


RUIN = loc((-1452.5, 957.5), (-1478.0, 945.5), (-1475.5, 940.0), (-1450.5, 951.5)); PAV = loc((-1448.5, 953.), (-1434.5, 955.5), (-1436.8, 969.5), (-1450.8, 967.))


def shell(w, L, n, z0, z1, d, rows, mat=ST, back=True):
    """Stone wall with empty openings: the sky shows through."""
    e = L/n; X = [((j+.5)*e, .58) for j in range(n)]; z = z0
    for lo, hi in rows: cells(w, 0, L, z, hi+.6, mat, [(c, h, lo, hi, 0) for c, h in X], 0, d); [w.box(c-h-.12, c+h+.12, lo-.18, lo, 0, .1, SD, 'flrtb', dens=.2) for c, h in X]; [w.box(c-h-.15, c+h+.15, hi, hi+.28, 0, .04, SD, 'f', dens=.2) for c, h in X]; z = hi+.6
    w.face(0, L, z, z1, 0, mat, **Q); w.box(-.05, L+.05, z1, z1+.14, -d, .08, CO, 'flrt', **K)
    a, b = w.pt(0, 0, 0)[:2], w.pt(L, 0, 0)[:2]; v = edge(w.s, tuple(b), tuple(a), 9); z = z0                  # the inner face of the same wall
    for lo, hi in rows: cells(v, 0, L, z, hi+.6, mat, [(L-c, h, lo, hi, 0) for c, h in X], d, 0); z = hi+.6
    v.face(0, L, z, z1, d, mat, **Q)


def ruin(s):
    rows = [(-9.2, -7.2), (-5.6, -3.6), (-2., .0)]; a, b, c, d = RUIN; top = 1.1
    w = edge(s, a, b, 40); L = math.dist(a, b); shell(w, L, 9, -11., top, .55, rows); w.face(0, L, -26., -11., .0, RK, **Q)
    w = edge(s, b, c, 41); shell(w, math.dist(b, c), 2, -11., top, .5, rows); w.face(0, math.dist(b, c), -26, -11, 0, RK, **Q)
    # pavilion at the corner: three storeys of stone toward the gorge, an open belvedere on top under a pyramid of green metal
    for i in range(4):
        a, b = PAV[i], PAV[(i+1) % 4]; w = edge(s, a, b, 50+i); L = math.dist(a, b)
        if i in (1, 2, 3): shell(w, L, 6 if i == 2 else 5, -11., -.1, .55, rows[:2]); w.face(0, L, -28., -11., 0, RK, **Q)
        else: w.face(0, L, -3., .0, 0, ST, **Q)
        for u in (.55, L/2, L-.55): w.box(u-.5, u+.5, 0, 3.5, -1., 0, ST, 'flr', **Q); w.s.quad([w.pt(u+.5, 0, -1.), w.pt(u-.5, 0, -1.), w.pt(u-.5, 3.5, -1.), w.pt(u+.5, 3.5, -1.)], ST, **Q)
        w.box(0, L, 3.5, 4.0, -.9, .05, GN, 'flrtb', **K)
        if i: w.box(1.05, L/2-.5, .95, 1.03, -.5, -.42, IR, 'ftb', dens=.2); w.box(L/2+.5, L-1.05, .95, 1.03, -.5, -.42, IR, 'ftb', dens=.2); [w.box(u-.02, u+.02, 0, 1., -.48, -.44, IR, 'f', dens=.2) for u in np.arange(1.2, L-1, .35) if abs(u-L/2) > .5]
        if i == 2: w.box(L*.5-2, L*.5+2, -1.9, -1.7, 0, 1.3, GN, 'flrtb', **K); w.box(L*.5-2, L*.5+2, -.9, -.8, 1.2, 1.3, GN, 'flrtb', **K); [w.box(u-.04, u+.04, -1.7, -.8, 1.22, 1.28, GN, 'flr', dens=.2) for u in np.linspace(L*.5-1.95, L*.5+1.95, 9)]
    c = np.mean(PAV, 0); E = [tuple(c+(np.array(p)-c)*1.13) for p in PAV]; s.quad([(*p, .0) for p in PAV], RK, dens=.2)
    for i in range(4): a, b = E[i], E[(i+1) % 4]; s.quad([(*a, 3.9), (*b, 3.9), (*c, 8.1), (*c, 8.1)], GN, dens=.2); tube(s, [(*a, 3.95), (*c, 8.12)], .09, GN, 4); s.quad([(*b, 3.9), (*a, 3.9), (*c, 3.9), (*c, 3.9)], GN, dens=.2); w = edge(s, a, b, 60); w.box(0, math.dist(a, b), 3.7, 3.95, -.1, .04, GN, 'ftb', **K); n = round(math.dist(a, b)/1.1); [tube(s, [w.pt(math.dist(a, b)*j/n, 3.95, 0), tuple(np.array([*c, 8.1])+(np.array(w.pt(math.dist(a, b)*j/n, 3.95, 0))-np.array([*c, 8.1]))*abs(j/n-.5)*2)], .03, GN, 3) for j in range(1, n) if abs(j/n-.5) > .04]
    # stone wall along the crest
    for a, b in (loc((-1417.0, 909.8), (-1411.5, 925.)), loc((-1411.5, 925.), (-1417.5, 950.)), loc((-1417.5, 950.), (-1434.5, 956.))): w = edge(s, a, b, 70); L = math.dist(a, b); w.box(0, L, -8., .7, -.6, 0, CO if 0 else ST, 'flrt', **Q); w.s.quad([w.pt(L, -3, -.6), w.pt(0, -3, -.6), w.pt(0, .7, -.6), w.pt(L, .7, -.6)], ST, **Q); w.box(0, L, .7, .9, -.7, .1, CO, 'flrtb', **K)


def pier(s):
    """East side: dark red brick with a paler tower standing forward, tunnels at the water."""
    z0, z1 = -28.5, -3.4; q = loc((-1343.5, 975.), (-1338.5, 975.), (-1338.5, 988.5), (-1343.5, 988.5)); t = loc((-1339.5, 971.), (-1328., 971.), (-1328., 992.5), (-1339.5, 992.5))
    for o, m, top in ((loc((-1349., 972.), (-1322., 972.), (-1322., 984.), (-1349., 984.)), PR, z1-.3), (t, PB, z1)):
        for i in range(4): a, b = o[i], o[(i+1) % 4]; w = edge(s, a, b, 80+i); L = math.dist(a, b); w.face(0, L, z0, top, 0, m, **Q); w.box(-.1, L+.1, top, top+.3, -.5, .12, CO, 'flrtb', **K); [w.box(0, L, z, z+.25, 0, .08, m, 'flrtb', **K) for z in (-20., -12.)]; (w.box(0, L, z0, z0+2.2, 0, .5, RK, 'flrt', **Q), [w.box(c-1.1, c+1.1, z0+.0, z0+2., .5, .54, IR, 'f', **K) for c in (L*.3, L*.68)]) if m == PB and i == 2 else None
        flat_roof(s, o, top+.1, RK)


def build(s): mill(s); ruin(s); pier(s)


_o = loc((-1349., 972.), (-1322., 972.), (-1322., 984.), (-1349., 984.)); _t = loc((-1339.5, 971.), (-1328., 971.), (-1328., 992.5), (-1339.5, 992.5))
SITE = dict(id='osm-way-108352121', name='High Falls: the brick mill and the stone ruin', origin=P0, deg=DEG, base=BASE, build=build, seed=1835, floor=-3.,
            solids=[(H, MILL), (1.1, RUIN), (3.5, [tuple(c) for c in PAV], 3.4), (-.05, [tuple(c) for c in PAV]), (-3.7, _o), (-3.4, _t)], clear=[PAV, RUIN])
