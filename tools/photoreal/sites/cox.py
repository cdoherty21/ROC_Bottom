"""Cox Building and Edwards Building, 26-48 St. Paul Street: red brick and brownstone beside cream terracotta, mapped as one building.

Outline: OSM way 298002689 (ODbL). Height: USGS LiDAR. Both street fronts read by eye off photographs (WXXI; Wikimedia Commons, Andre Carrotflower and others; Flickr); no photo pixels are used.
The light court follows the aerial photograph, looked at only. The long Mortimer Street side past the corner, the east end and the court are estimates.
Building frame: origin at the Mortimer Street corner, x south along St. Paul Street, y into the block, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of
import lofts as F

P = [(-1055.3, 557.4), (-1041.6, 508.4), (-973.4, 527.3), (-987.1, 576.4)]; O = local(P, P[0], P[1]); BASE = 9.1
B, BS, CR, TC, TS, FR, DK, BD, SB = ('cox_'+n for n in ('brick', 'brownstone', 'cream', 'terra', 'terras', 'frame', 'dark', 'board', 'side'))
TINT = {B: '8c3323', BS: '6f4134', CR: 'cfc7b2', TC: 'd6c9a6', TS: 'bfb08a', FR: 'b9b2a2', DK: '1d1e20', BD: '6d2620', SB: '8a4a38'}
PAINT = {B: ('common', [1.15, .50, .36], .88, 1), BS: ('pale', [.62, .36, .29], .9, 1), TC: ('pale', [1.36, 1.27, 1.03], .7, 1), TS: ('pale', [1.2, 1.1, .86], .75, 1), SB: ('common', [1.05, .58, .44], .9, 1)}
ROUGH = {FR: .5, DK: .45, CR: .7, BD: .8}
L, D, M, TOP, G = O[1][0], O[2][1], 27.2, 29.6, -1.6
FL = [(9.3, 10.1, 12.6, 13.3), (13.3, 14.1, 16.6, 17.2), (17.2, 18.0, 20.5, 21.3), (21.3, 22.1, 24.3, 25.0), (25.0, 25.8, 27.6, 28.3)]


def romanesque(w, a, n, e):
    """n bays of the Cox front, each e wide, starting at a."""
    b = a+n*e; C = [a+(i+.5)*e for i in range(n)]; h = e/2-.42; T = [c+g*e*.235 for c in C for g in (-1, 1)]
    F.row(w, a, b, 5.0, 9.2, BS, C, h, 5.9, 8.6, 0, 2, FR, sill=BS); F.belt(w, a, b, 9.2, .32, .2, BS)
    F.row(w, a, b, 9.5, 13.2, B, C, h, 10.1, 12.7, 0, 2, FR, sill=BS); F.belt(w, a, b, 13.2, .36, .16, BS); F.dentils(w, a, b, 12.98, BS, .42, .22, .1)
    F.row(w, a, b, 13.5, 17.1, B, C, h, 14.0, 16.6, 0, 2, FR, sill=BS)
    F.row(w, a, b, 17.1, 21.3, B, C, h, 17.5, 18.9, 1, 2, FR, arch=B, aw=.42, sill=BS); F.piers(w, [a+i*e for i in range(1, n)], .36, 9.55, 18.9, .12, B, 0, BS)
    F.row(w, a, b, 21.3, 24.8, B, T, e*.155, 21.9, 24.2, 0, 1, FR, sill=BS, head=BS); F.belt(w, a, b, 24.8, .3, .16, CR)
    F.row(w, a, b, 25.1, 28.6, B, T, e*.15, 25.6, 27.2, 1, 1, FR, arch=B, aw=.22); F.dentils(w, a, b, 28.3, B, .5, .3, .14); w.face(a, b, 28.6, TOP, 0, B, **Q); F.belt(w, a, b, TOP-.2, .25, .2, CR)


def terracotta(w, a, n, e, shops):
    """n bays of the Edwards front."""
    b = a+n*e; h = e/2-.72
    for i in range(n):
        l, r = a+i*e, a+(i+1)*e; c = (l+r)/2; S = (h-.55)/3.1*1.0; cs = [(c-h+.5*(h*.58), h*.29), (c, h*.38), (c+h-.5*(h*.58), h*.29)]
        for z0, lo, hi, z1 in [(5.0, 5.7, 8.5, 9.2)]+[(9.9+k*3.42, 10.55+k*3.42, 12.75+k*3.42, 13.32+k*3.42) for k in range(5)]:
            F.cells(w, l, r, z0, z1, TC, [(x, q, lo, hi, 0) for x, q in cs], 0, .2); [F.win(w, x, q, lo, hi, 0, 1, DK, 0, .2) for x, q in cs]; w.box(c-h, c+h, lo-.13, lo, 0, .09, TC, 'flrt', **K); w.box(c-h, c+h, z0+.02, lo-.2, 0, .035, TS, 'f', **K)
        F.shop(w, l+.72, r-.72, G, 5.0, DK, TS, c if shops == 1 and i == 1 else None, 4, DK if shops == 1 else None, .9) if shops == 1 else (w.face(l+.72, r-.72, G, 3.2, -.12, TS, **K), F.lights(w, l+.72, r-.72, 3.2, 4.8, -.2, DK, None, 3, None, 3., .07), w.face(l+.72, r-.72, 4.8, 5., 0, TC, **K), w.flat(l+.72, r-.72, 4.8, -.3, 0, TC, False, **K), w.side(l+.72, G, 4.8, -.3, 0, TC, True, **K), w.side(r-.72, G, 4.8, -.3, 0, TC, False, **K))
    for i in range(n+1):
        u = a+i*e; l, r = max(a, u-.72), min(b, u+.72); w.face(l, r, G, 5.0, 0, TC, **Q); w.box(l, r, G, .8, 0, .12, TS, 'flrt', **K)
        for k in range(9): w.box(l, r, 1.0+k*.9, 1.0+k*.9+.78, 0, .1, TC, 'flrtb', dens=.05)
        for k in range(28): w.box(l, r, 9.95+k*.61, 9.95+k*.61+.54, 0, .1, TC, 'flrtb', dens=.05)
    F.belt(w, a, b, 9.2, .42, .2, TC); F.belt(w, a, b, 9.62, .28, .38, TC); w.face(a, b, 27.0, TOP, 0, TC, **Q); F.belt(w, a, b, 27.1, .22, .14, TC); F.dentils(w, a, b, 27.5, TC, .62, .42, .2); F.cornice(w, a, b, 28.1, TC, 1.15, 1.5, .78, 0 if a else 1, 1)


def build(s):
    w = edge(s, O[0], O[1], 1); n = 8; e = (M-.5)/n
    for i in range(4):
        a, b = .5+i*2*e, .5+(i+1)*2*e; F.shop(w, a+.45, b-.35, G, 5.0, DK, BS, None, 4, CR, .7, .4, BD)
    w.face(0, .5, 5.0, TOP, 0, B, **Q); w.face(0, .95, G, 5.0, 0, BS, **Q); [w.face(.5+i*2*e-.35, min(M, .5+i*2*e+.45), G, 5.0, 0, BS, **Q) for i in range(1, 5)]; F.piers(w, [.5+i*2*e+.05 for i in range(5)], .5, G, 9.2, .14, BS, 0, BS, BS)
    romanesque(w, .5, n, e); terracotta(w, M, 3, (L-M)/3, 1)
    w = edge(s, O[1], O[2], 2); l = math.dist(O[1], O[2]); terracotta(w, 0, 9, l/9, 0)
    w = edge(s, O[3], O[0], 3); l = math.dist(O[3], O[0]); a = l-.5-2*e; w.face(l-.5, l, 5.0, TOP, 0, B, **Q); w.face(a-.5, a+.45, G, 5., 0, BS, **Q); w.face(l-.95, l, G, 5., 0, BS, **Q); F.shop(w, a+.45, l-.95, G, 5., DK, BS, None, 4, CR, .7, .4, BD); F.piers(w, [a, l-.5], .5, G, 9.2, .14, BS, 0, BS, BS); romanesque(w, a, 2, e)
    a -= .5; w.face(a, a+.5, 5., TOP, 0, B, **Q); m = 18; q = a/m; C = [(i+.5)*q for i in range(m)]; w.face(0, a, G, 1.2, 0, BS, **Q)
    F.row(w, 0, a, 1.2, 5.0, SB, C, .8, 1.7, 4.2, 0, 1, FR, sill=BS); F.row(w, 0, a, 5.0, 9.3, SB, C, .8, 5.9, 8.5, 0, 1, FR, sill=BS, head=BS)
    for z0, lo, hi, z1 in FL: F.row(w, 0, a, z0, z1, SB, C, .8, lo, hi, 0, 1, FR, sill=BS, head=BS)
    w.face(0, a, 28.3, TOP, 0, SB, **Q); F.piers(w, [i*q for i in range(2, m, 2)], .3, 1.2, 28.0, .12, SB); F.cornice(w, 0, l, 28.5, CR, .8, 1.2, .9, 0, 1)
    w = edge(s, O[2], O[3], 4); l = math.dist(O[2], O[3]); F.plain(w, l, G, TOP, SB, [(0, 1.2, 3.8, 5.), (5., 5.9, 8.3, 9.3)]+FL, FR, BS, 3.3, .7); F.coping(w, l, TOP, CR)
    # roof with its light court
    x0, x1, y0, y1 = 5.5, 27, 33.5, 53.5; zr = TOP-.9
    for R in ([(0, 0), (L, 0), (L, y0), (0, y0)], [(x1, y0), (L, y0), (L, y1), (x1, y1)], [(0, y0), (x0, y0), (x0, y1), (0, y1)], [(0, y1), (L, y1), (L, D), (0, D)]): F.flat_roof(s, R, zr, 'roof')
    C = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; F.flat_roof(s, C, 5.5, 'roof')
    for i in range(4): a, b = C[(i+1) % 4], C[i]; v = edge(s, a, b, 50+i); l = math.dist(a, b); F.plain(v, l, 5.5, zr+.5, SB, FL, FR, BS, 3.4, .6); F.coping(v, l, zr+.5, BS)
    for i in range(4): a, b = O[i], O[(i+1) % 4]; v = edge(s, b, a, 90+i); v.face(0, math.dist(a, b), zr, TOP+.05, .4, SB, **K)
    F.box(s, 9.5, 14.5, 17, 24, zr, zr+3.4, SB); F.box(s, 35, 41, 26, 33, zr, zr+4.2, TS, 'roof', 74); F.box(s, 12, 17, 60, 66, zr, zr+3.2, SB, 'roof', 78); F.units(s, [(42, 50, 3, 2, 1.5), (24, 62, 2.4, 2, 1.3), (20, 12, 2, 2, 1.1)], zr)


SITE = dict(id='osm-way-298002689', name='Cox and Edwards Buildings', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1888, solids=[(TOP, O)])
