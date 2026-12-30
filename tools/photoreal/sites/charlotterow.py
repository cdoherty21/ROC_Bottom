"""Charlotte Square row houses, Charlotte Street from the plaza to Pitkin Street (about 2017, SWBR): two-storey homes in pale clapboard, wood, grey brick and stucco.

Outline: OSM way 461995712 (ODbL). Height: USGS LiDAR. The Charlotte Street front and both corners were read by eye off photographs by the architects and the New York Housing Conference, one from the air; no photo pixels are used.
The order of the middle houses is approximate; the court side is an estimate.
Building frame: origin at the plaza corner, x east along Charlotte Street, y north, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof, up, out
from village import lights, frame_of, cut
from flats import window, seams, lap, canopy, porch

P = [(-93.526, 541.099), (-41.216, 519.233), (-29.912, 557.012), (-43.133, 562.369), (-52.219, 539.428), (-77.723, 549.457), (-68.107, 573.749), (-78.261, 577.743)]; O = local(P, P[0], P[1]); BASE = 7.7
WH, LN, WD, SE, BK, ST, SH, TR, FR, DR, MT, SL, RL, HR = ('charlotterow_'+n for n in ('white', 'line', 'wood', 'seam', 'brick', 'stucco', 'shingle', 'trim', 'frame', 'door', 'metal', 'slab', 'rail', 'handrail'))
TINT = {WH: 'a6a292', LN: '8f8c7e', WD: '7c4a2e', SE: '6a3c22', BK: '88847f', ST: 'a5a19a', SH: '3d4247', TR: '26292c', FR: '2b2f33', DR: '5e211c', MT: '2b2f33', SL: '8f8d87', RL: '3f3a37', HR: '85735e'}
PAINT = {BK: ('common', 4.3, .85, .45), ST: ('pale', [1.03, 1.01, .96], .88, .45)}
ROUGH = {WH: .7, WD: .65, SH: .95, TR: .5, FR: .4, DR: .5, MT: .5, SL: .8, RL: .5, HR: .7}
L = O[1][0]; G = -.6; Z1, Z2, EV, HB, HS = .6, 3.85, 6.9, 7.5, 8.2; DP = 13.6


def wood(w, a, b, z0, z1, ops, d): cut(w, a, b, z0, z1, ops, WD, .1, d); [w.box(a, b, z-.008, z+.008, d, d+.003, SE, 'f', dens=.1) for z in np.arange(z0+.18, z1, .18) if not any(lo-.02 < z < hi+.02 for _, _, lo, hi in ops)]


def ops_(cs, h=.95): return [(c-h/2, c+h/2, lo, hi) for c in cs for lo, hi in ((Z1+.45, 3.05), (Z2+.55, 6.15))]


def panes(w, ops, d=0.): [window(w, *o, FR, d-.08, 1 if o[1]-o[0] < 1.3 else 2, .68) for o in ops]


def entry(w, c, d=0., left=1.4, right=1.0):
    w.face(c-.5, c+.5, Z1, 2.75, d-.16, DR, **K); w.box(c-.5, c+.5, 2.75, 3.05, d-.16, d-.08, FR, 'fb', **K); canopy(w, c-.95, c+.95, 3.15, 1.25+d, MT, .16); porch(w, c-left, c+right, Z1, 2.+d, SL, RL, HR, (c-.55, c+.55))


def bay(w, a, b, kind, door=None):
    """One stretch of the front. siding | wood | brick | frame (stucco box with a wood inset)."""
    m = (a+b)/2; dr = [(door-.5, door+.5, Z1, 3.05)] if door else []
    if kind == 'siding': cs = [c for c in ((a+1.1, b-1.1) if b-a > 3.6 else (m,)) if not door or abs(c-door) > 1.1]; o = ops_(cs)+([(door-.48, door+.48, Z2+.55, 6.15)] if door else []); lap(w, a, b, Z1-.1, EV, o+dr, WH, LN); panes(w, o); w.box(a, b, G, Z1-.1, 0, .04, SL, 'ft', **K)
    elif kind == 'wood': o = ops_([a+(b-a)*.27, a+(b-a)*.73], 1.); wood(w, a, b, Z1-.1, EV, o, 0); panes(w, o); w.box(a, b, G, Z1-.1, 0, .04, SL, 'ft', **K)
    elif kind == 'brick': d = .35; o = [k for k in ops_([m], .95) if not (door and k[2] < 3)]; cut(w, a, b, G, HB, o+dr, BK, .12, d); panes(w, o, d); [w.side(u, G, HB, -.3, d, BK, g, **K) for u, g in ((a, False), (b, True))]; w.box(a-.04, b+.04, HB, HB+.12, -.4, d+.06, TR, 'flrtb', **K)
    else: d = .55; p, q = a+.95, b-.65; [w.box(x, y, G, HS, -.3, d, ST, 'flr', **Q) for x, y in ((a, p), (q, b))]; w.box(p, q, 6.45, HS, -.3, d, ST, 'fb', **Q); w.box(p, q, G, Z1, -.3, d, ST, 'ft', **K); o = ops_([p+(q-p)*.27, p+(q-p)*.73], 1.); wood(w, p, q, Z1, 6.45, o, .12); panes(w, o, .12); w.box(a-.05, b+.05, HS, HS+.12, -.5, d+.07, TR, 'flrtb', **K)
    if door: entry(w, door, .35 if kind == 'brick' else 0)
    if kind in ('siding', 'wood'): w.box(a-.05, b+.05, EV-.02, EV+.22, 0, .4, TR, 'flrtb', **K)


def roof(s, x0, x1, y0, y1, ax, zr=9.2):
    """Low gable: ridge along x or y."""
    o = .4
    if ax == 'x': m = (y0+y1)/2; up(s, [(x0-o, y0-o, EV+.2), (x1+o, y0-o, EV+.2), (x1+o, m, zr), (x0-o, m, zr)], SH, dens=.08); up(s, [(x0-o, y1+o, EV+.2), (x1+o, y1+o, EV+.2), (x1+o, m, zr), (x0-o, m, zr)], SH, dens=.08); G_ = [((x0, y1), (x0, y0)), ((x1, y0), (x1, y1))]
    else: m = (x0+x1)/2; up(s, [(x0-o, y0-o, EV+.2), (x0-o, y1+o, EV+.2), (m, y1+o, zr), (m, y0-o, zr)], SH, dens=.08); up(s, [(x1+o, y0-o, EV+.2), (x1+o, y1+o, EV+.2), (m, y1+o, zr), (m, y0-o, zr)], SH, dens=.08); G_ = [((x0, y0), (x1, y0)), ((x1, y1), (x0, y1))]
    for a, b in G_: w = edge(s, a, b, 70); l = math.dist(a, b); out(w, [w.pt(0, EV, 0), w.pt(l, EV, 0), w.pt(l/2, zr-.1, 0), w.pt(l/2, zr-.1, 0)], WH, **Q)


def build(s):
    w = edge(s, O[0], O[1], 1)
    B_ = [(0, 6.2, 'corner', 4.9), (6.2, 11.4, 'frame'), (11.4, 14.4, 'brick'), (14.4, 18.2, 'siding', 16.9), (18.2, 21.2, 'brick', 19.7), (21.2, 26., 'wood'), (26., 29., 'brick', 27.5), (29., 34.4, 'siding', 32.9), (34.4, 37.4, 'brick'), (37.4, 42.2, 'siding', 38.8), (42.2, 45.2, 'brick'), (45.2, 50.5, 'frame'), (50.5, L, 'siding')]
    for a, b, k, *d in B_:
        if k != 'corner': bay(w, a, b, k, *d); continue
        o = [(1., 3.1, Z1+.35, 3.05), (1.35, 2.75, Z2+.5, 6.1), (4.4, 5.4, Z2+.5, 6.1)]; dr = (d[0]-.5, d[0]+.5, Z1, 3.05); lap(w, 0, b, Z1-.1, EV, o+[dr], WH, LN); panes(w, o); w.box(0, b, G, Z1-.1, 0, .04, SL, 'ft', **K); entry(w, d[0], 0, 2.6, .95); w.box(-.05, b+.05, EV-.02, EV+.22, 0, .4, TR, 'flrtb', **K)
        [w.box(p, q, z0, z1, 0, .06, WD, 'flrtb', **K) for p, q, z0, z1 in ((0, 1.35, Z2+.15, EV-.1), (2.75, 3.75, Z2+.15, EV-.1), (1.35, 2.75, Z2+.15, Z2+.5), (1.35, 2.75, 6.1, EV-.1))]
    # plaza side and Pitkin Street side
    v = edge(s, O[7], O[0], 20); l = math.dist(O[7], O[0]); u = lambda y: l-y
    for a, b, k, *d in ((0, 5.2, 'siding'), (5.2, 10.4, 'frame'), (10.4, 13.4, 'brick', 11.9), (13.4, 19., 'siding', 17.4), (19., 22.2, 'brick'), (22.2, l-13.2, 'siding', 24.), (l-13.2, l-9.4, 'siding'), (l-9.4, l-5., 'brick')): bay(v, a, b, k, *d)
    a, b = l-5., l; o = [(b-1.3, b-.55, Z1+.35, 3.05), (a+.7, a+1.5, Z1+.35, 3.05), (b-1.5, b-.75, Z2+.5, 6.1), (a+.8, a+1.55, Z2+.5, 6.1)]; lap(v, a, b, Z1-.1, EV, o, WH, LN); panes(v, o); v.box(a, b, G, Z1-.1, 0, .04, SL, 'ft', **K); v.box(a-.05, b+.4, EV-.02, EV+.22, 0, .4, TR, 'flrtb', **K); [v.box(p, q, z0, z1, 0, .06, WD, 'flrtb', **K) for p, q, z0, z1 in ((a, o[3][0], Z2+.15, EV-.1), (o[3][1], o[2][0], Z2+.15, EV-.1), (o[2][1], b, Z2+.15, EV-.1), (o[3][0], o[3][1], Z2+.15, Z2+.5), (o[2][0], o[2][1], Z2+.15, Z2+.5), (o[3][0], o[3][1], 6.1, EV-.1), (o[2][0], o[2][1], 6.1, EV-.1))]
    e = edge(s, O[1], O[2], 30); le = math.dist(O[1], O[2])
    for a, b, k, *d in ((0, 5.6, 'siding', 4.2), (5.6, 9.6, 'brick'), (9.6, 14., 'siding'), (18.4, 23.4, 'siding', 21.9), (23.4, 27., 'brick'), (27., 32.2, 'frame'), (32.2, le, 'siding', 33.8)): bay(e, a, b, k, *d)
    lap(e, 14., 18.4, G, 2., [], WD, SE); e.box(14., 18.4, 1.95, 2.05, -.1, .05, HR, 'flrtb', **K)
    # court side
    for i in range(2, 7):
        a, b = O[i], O[i+1]; c = edge(s, a, b, 40+i); q = math.dist(a, b); k = max(1, int(q//4.2)); o = [((j+.5)*q/k-.6, (j+.5)*q/k+.6, lo, hi) for j in range(k) for lo, hi in ((Z1+.5, 2.9), (Z2+.6, 6.))]; lap(c, 0, q, G, EV, o, WH, LN, .12, .33); panes(c, o); c.box(0, q, EV-.02, EV+.22, 0, .3, TR, 'flrtb', **K)
    roof(s, .2, L-.2, .2, DP, 'x'); ys = O[7][1]; roof(s, .2, 10.8, DP-3., ys-.2, 'y'); xq = O[3][0]; roof(s, xq+.2, L+1.6, 19., O[2][1]-.2, 'y'); flat_roof(s, O, EV-.1)


SITE = dict(id='osm-way-461995712', name='Charlotte Square row houses', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=2017, solids=[(HB, O)])
