"""27 to 33 Chestnut Street: a two-storey club house of the 1910s, refaced about 1940 in ochre stucco scored like stone, with round-headed windows.

Outline: OSM way 1567217451 (ODbL). Height: USGS LiDAR. Front and Euclid Street side read by eye off a listing photograph from the air (LoopNet) and the East Main Street Downtown Historic District nomination; no photo pixels are used.
South and west walls are estimates.
Building frame: origin at the south end of the front, x north along Chestnut Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, light, Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(-546.008, 389.105), (-539.55, 405.735), (-570.785, 417.778), (-577.235, 401.148)]; O = local(P, P[0], P[1]); BASE = 12.4
OC, OD, PK, FR, DR, WH, MT = ('chestnut33_'+n for n in ('ochre', 'scored', 'painted', 'frame', 'door', 'board', 'metal'))
TINT = {OC: 'aa8240', OD: '80602f', PK: 'b7a68c', FR: '1b1d20', DR: '7c6a45', WH: 'd9d8d2', MT: '8d8f91'}
PAINT = {OC: ('pale', [1.12, .84, .42], .9, .7), OD: ('pale', [.84, .63, .33], .92, .7), PK: ('pale', [1.12, .98, .8], .92, 1)}
ROUGH = {FR: .4, DR: .7, WH: .5, MT: .5}
L, D = O[1][0], math.dist(P[1], P[2]); G = -.6; H, ZB, ZC = 11.4, 5.7, 9.8; UP = (6.25, 7.95)


def score(w, a, b, z0, z1, skip=()):
    for i, z in enumerate(np.arange(z0+.62, z1-.1, .62)):
        X = [a]+[v for l, r, lo, hi in sorted(skip) if lo < z < hi for v in (l, r)]+[b]; [w.box(X[j], X[j+1], z-.012, z+.012, .0, .004, OD, 'f', dens=.12) for j in range(0, len(X), 2) if X[j+1] > X[j]]


def arch_win(w, c, h, lo, zs, t=.38):
    sc.glass(w, c-h, c+h, lo, zs+h, -.2, 0, (c-h-.8, lo-.9), None, None); [w.box(a, b, lo, zs+(h if a < c < b else 0), -.2, -.12, FR, 'flr', dens=.12) for a, b in ((c-h, c-h+.06), (c-.03, c+.03), (c+h-.06, c+h))]; w.box(c-h, c+h, zs-.03, zs+.03, -.2, -.12, FR, 'ftb', dens=.12); w.box(c-h, c+h, lo, lo+.06, -.2, -.12, FR, 'ft', dens=.12); hood(w, curve(c, zs, h-.06), curve(c, zs, h), -.12, -.2, FR, False)
    hood(w, curve(c, zs, h+t-.05), curve(c, zs, h+t), .03, 0, OD); [w.box(c+g*(h+t-.025)-.025, c+g*(h+t-.025)+.025, lo, zs, 0, .03, OD, 'flr', dens=.12) for g in (-1, 1)]; w.box(c-h-.1, c+h+.1, lo-.12, lo, 0, .08, OC, 'flrtb', dens=.15)


def trims(w, a, b, m0, m1):
    w.box(a, b, ZB-.08, ZB+.1, 0, .09, OC, 'flrtb', **K); w.extrude(a, b, [(0, ZC), (.06, ZC+.02), (.1, ZC+.16), (.3, ZC+.26), (.32, ZC+.4), (0, ZC+.46)], OC, m0, m1, **K); [w.box(u-.07, u+.07, ZC-.22, ZC+.02, 0, .12, OC, 'flrb', dens=.15) for u in np.arange(a+.4, b, .8)]; w.box(a, b, H-.16, H, -.35, .05, MT, 'flrtb', **K)


def build(s):
    w = edge(s, O[0], O[1], 1); U = [(1.65, .62), (5., .62), (12.8, .62), (L-1.65, .62)]; EN = L/2-.1; R = 1.3
    cells(w, 0, L, ZB, H-.1, OC, [(c, h, *UP, 1) for c, h in U], 0, .25); [arch_win(w, c, h, *UP) for c, h in U]
    a, b = EN-R-.7, EN+R+.7; rc = [(5.-.85, 5.+.85, .8, 4.2), (12.8-.85, 12.8+.85, .8, 4.2)]; cut(w, 0, a, G, ZB, [(.55, 2.75, G+.02, 2.9), rc[0]], OC, .25); cells(w, a, b, .02, ZB, OC, [(EN, R, .03, 3., 1)], 0, .7); w.face(a, b, G, .02, 0, OC, **K); cut(w, b, 14.8, G, ZB, [rc[1]], OC, .25); cells(w, 14.8, L, G, ZB, OC, [(L-1.65, .55, .55, 1.6, 1)], 0, .25)
    for l, r, lo, hi in rc: lights(w, l, r, lo, hi, -.15, FR, FR, 2, .33, 2.5, .06); w.box(l, r, lo+(hi-lo)*.66-.025, lo+(hi-lo)*.66+.025, -.2, -.12, FR, 'ftb', dens=.12); w.box(l-.1, r+.1, lo-.12, lo, 0, .08, OC, 'flrtb', dens=.15)
    arch_win(w, L-1.65, .55, .55, 1.6, .5); w.face(.55, 2.75, G+.02, 2.9, -.24, DR, **K); w.box(1.62, 1.68, G, 2.9, -.24, -.2, OD, 'flr', **K); hood(w, curve(1.65, 2.9, 1.1), curve(1.65, 2.9, 1.18), .03, 0, OD)
    light(w, EN, 3., R, 1, -.55, FR); [tube(s, [w.pt(EN+.4*math.cos(t), 3.+.4*math.sin(t), -.53), w.pt(EN+R*.95*math.cos(t), 3.+R*.95*math.sin(t), -.53)], .022, FR, 4) for t in [math.pi*k/6 for k in range(1, 6)]]
    w.box(EN-R, EN+R, 2.45, 3.05, -.7, -.4, WH, 'fb', **K); w.sign('abc', EN, 2.83, -.385, 2.3, .2); w.sign('num', EN, 2.58, -.385, 1.5, .13); w.face(EN-R, EN-R+.32, .03, 2.45, -.5, WH, **K); lights(w, EN-R+.32, EN+R, .05, 2.45, -.5, FR, FR, 2, None, 3., .09)
    for r0, r1, d in ((R, R+.28, .06), (R+.28, R+.5, .13)): hood(w, curve(EN, 3., r0), curve(EN, 3., r1), d, 0, OC); [w.box(EN+g*(r0+r1)/2-(r1-r0)/2, EN+g*(r0+r1)/2+(r1-r0)/2, G, 3., 0, d, OC, 'flr', **K) for g in (-1, 1)]
    ops = [(l-.3, r+.3, 0, 4.3) for l, r, *_ in rc]+[(EN-1.9, EN+1.9, 0, 4.9), (.3, 3., 0, 4.1), (L-2.9, L-.5, 0, 2.8)]; score(w, 0, L, 0, ZB, ops); score(w, 0, L, ZC+.5, H-.2); score(w, 0, L, ZB+.1, ZC-.3, [(c-1.1, c+1.1, 0, 9.2) for c, _ in U])
    [w.box(u-.02, u+.02, 0, ZC, 0, .005, OD, 'f', dens=.12) for u in (3.3, L-3.3)]; trims(w, 0, L, 0, 1)
    # Euclid Street: the scored front turns the corner, then painted brick, higher at the back
    e = edge(s, O[1], O[2], 30); k = 4.; cells(e, 0, k, ZB, H-.1, OC, [(2., .55, *UP, 1)], 0, .25); arch_win(e, 2., .55, *UP); cells(e, 0, k, G, ZB, OC, [(1.1, .42, .7, 2.1, 1), (2.7, .42, .7, 2.1, 1)], 0, .25); [arch_win(e, c, .42, .7, 2.1, .25) for c in (1.1, 2.7)]; score(e, 0, k, 2.9, ZB); trims(e, 0, k, 1, 0)
    h2 = 12.9; up_ = [(u, u+.75, 6.5, 8.3) for u in (5.2, 6.5, 9.6, 10.9, 14.2, 15.5, 19., 20.3, 24., 25.3, 29.)]; lo_ = [(u, u+.8, 3.4, 5.) for u in (13., 18.5, 23.6)]+[(20.6, 21.9, G+.05, 2.5), (27.5, 28.8, G+.05, 2.5)]; cut(e, k, D, G, H-.2, up_+lo_, PK, .2); cut(e, 10., D, H-.2, h2, [], PK, .2); [sc.glass(e, *o, -.16, 0, (o[0]-.8, o[2]-.9), None, None) if o[2] > 0 else e.face(*o, -.16, DR, **K) for o in up_+lo_]; [e.box(k, D, z, z+.18, 0, .08, PK, 'ftb', **K) for z in (ZB-.05, ZC)]; e.box(k, 10., H-.25, H-.05, -.3, .05, MT, 'flrtb', **K); e.box(10., D, h2-.1, h2+.05, -.3, .05, MT, 'flrtb', **K); e.side(10., H-.3, h2, -9., 0, PK, False, **K)
    for a, b in ((O[2], O[3]), (O[3], O[0])): x = edge(s, a, b, 60); l = math.dist(a, b); x.face(0, l, G, H-.1, 0, PK, **Q); x.box(0, l, H-.2, H-.05, -.3, .04, MT, 'ftb', **K); a is O[2] and [lights(x, c-.6, c+.6, lo, lo+1.5, .08, FR, None, 2, None, 2., .06) for c in (3., 7., 11., 15.) for lo in (1.3, 6.4)]
    flat_roof(s, O, H-.35); r = [(L-9., 10.), (L, 10.), (L, D), (L-9., D)]; [edge(s, r[i], r[(i+1) % 4], 70).face(0, math.dist(r[i], r[(i+1) % 4]), H-.4, h2, 0, PK, **Q) for i in (0, 2, 3)]; flat_roof(s, r, h2-.1)


SITE = dict(id='osm-way-1567217451', name='27 to 33 Chestnut Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=33, solids=[(H, O)])
