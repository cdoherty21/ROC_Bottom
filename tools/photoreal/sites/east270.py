"""270 on East, East Avenue at North Union Street (2022, built by Christa): five storeys and 112 apartments in cream, charcoal, pale grey and yellow, on land that was the Inner Loop.

Outline: OSM way 1559859328 (ODbL). Height: five storeys, scaled off the photographs. The Union Street side, the corner and most of the East Avenue end were read by eye off three of the builder's photographs, one from the air; no photo pixels are used.
Window positions along the far half are approximate; the north and west walls are estimates.
Building frame: origin at the street corner, x north along Union Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut
from flats import window, rail, seams, eave

P = [(-67.084, 317.369), (-20.616, 420.39), (-39.123, 428.501), (-77.138, 345.872), (-75.878, 345.3), (-84.544, 325.681)]; O = local(P, P[0], P[1]); BASE = 8.05
CR, CH, LG, YE, BK, TB, SM, FR, WF, RL, VT, RF, MT = ('east270_'+n for n in ('cream', 'charcoal', 'grey', 'yellow', 'brick', 'tanbrick', 'seam', 'frame', 'light', 'rail', 'vent', 'edge', 'metal'))
TINT = {CR: 'aa9b76', CH: '34383f', LG: 'a5a9ae', YE: 'd9a916', BK: '4a4c50', TB: '8f7560', SM: '8d8163', FR: '24272b', WF: 'b4b7b9', RL: '202226', VT: '93855f', RF: 'a9acaf', MT: '8f9396'}
PAINT = {BK: ('common', 4.3, .8, .45), TB: ('common', 4.3, .85, .45)}
ROUGH = {CR: .65, CH: .6, LG: .55, YE: .5, FR: .4, WF: .45, RL: .5, RF: .5, MT: .45, VT: .7}
L = O[1][0]; W = math.dist(P[5], P[0]); G = -.5; F = (4.3, 7.35, 10.4, 13.45); ZG, Z5, H, HC = 4.3, 13.45, 16.5, 17.1


def apart(w, a, b, z0, z1, mat, cols, fl, yell=YE):
    """Panel wall with columns of openings: (centre, width, kind) — w window, t twin with a dark panel, j glazed door behind a railing with a yellow strip."""
    ops = []
    for c, h, k in cols:
        for z in fl: ops.append((c-h/2, c+h/2, z+(.12 if k == 'j' else .55), z+2.45, k, z))
    cut(w, a, b, z0, z1, [o[:4] for o in ops], mat, .12); sm = SM if mat == CR else FR; seams(w, a, b, z0, z1, sm, [a+(b-a)*i/max(1, round((b-a)/3.1)) for i in range(1, round((b-a)/3.1))], [z for z in fl[1:]])
    for p, q, lo, hi, k, z in ops:
        if k == 't': m = (p+q)/2; e = (q-p)*.12; window(w, p, m-e, lo, hi, WF, -.1, 1, .25); window(w, m+e, q, lo, hi, WF, -.1, 1, .25); w.box(m-e, m+e, lo, hi, -.12, -.02, CH, 'flr', **K)
        elif k == 'j': y = (q-p)*.3; w.face(p, p+y, lo, hi, -.1, yell, **K); lights(w, p+y, q, lo, hi, -.06, WF, WF, 2, None, 2., .06); w.box(p-.05, q+.05, z-.02, z+.06, 0, .32, RL, 'flrtb', **K); rail(w, p-.03, q+.03, z+.05, 0, .3, RL, RL, 1.0, .13)
        else: window(w, p, q, lo, hi, WF, -.1, 1 if q-p < 1.1 else 2, .25)


def glaze(w, a, b, lo, hi, n, mat, fr=MT, bars=(.33, .66)):
    lights(w, a, b, lo, hi, -.22, fr, fr, n, None, 3., .06); [w.box(a, b, z-.025, z+.025, -.3, -.2, fr, 'ftb', dens=.12) for z in [lo+(hi-lo)*k for k in bars]]


def union(s):
    w = edge(s, O[0], O[1], 1); U3 = F[:3]
    # street floor: dark brick piers and tall glass, tan brick further on
    big = [(.8, 4.6), (5.6, 10.4), (11.4, 16.)]; cut(w, 0, 16.7, G, ZG, [(a, b, .4, 3.75) for a, b in big], BK, .3); [glaze(w, a, b, .4, 3.75, max(3, round((b-a)/1.1)), BK) for a, b in big]
    dn = -1.6; w.face(16.7, 21.4, G, H, dn, YE, **Q); w.side(16.7, G, H, dn, 0, BK, True, **Q); w.side(21.4, G, H, dn, 0, LG, False, **Q); w.flat(16.7, 21.4, .02, dn, 0, MT, True, **K); lights(w, 17.6, 19.4, .03, 2.5, dn+.12, MT, MT, 2, None, 3., .12); w.box(17.3, 19.7, 2.95, 3.12, dn, dn+1.2, CH, 'flrtb', **K); w.sign('n270', 20.35, 2.2, dn+.06, 1.5, .55); w.sign('oneast', 20.35, 1.7, dn+.06, 1.5, .24); [w.box(u-.02, u+.02, G, H, dn, dn+.03, VT, 'flr', dens=.12) for u in np.arange(17.3, 21.3, .75)]
    for z in F: lights(w, 17.9, 20.2, z+.1, z+2.35, dn+.1, FR, FR, 2, None, 2., .08); w.box(16.8, 21.3, z-.16, z+.04, dn, .75, RL, 'flrtb', **K); rail(w, 16.85, 21.25, z+.04, 0, .72, RL, RL, 1.05, .14)
    # pale link beside the entrance
    cut(w, 21.4, 25.5, G, ZG, [(21.9, 25., .4, 3.75)], LG, .3); glaze(w, 21.9, 25., .4, 3.75, 3, LG); apart(w, 21.4, 25.5, ZG, H, LG, [(22.35, .8, 'w'), (23.45, .8, 'w'), (24.55, .8, 'w')], F)
    def base(a, b, mat, us): cut(w, a, b, G, ZG, [(u-h/2, u+h/2, .7, 3.5) for u, h in us], mat, .25); [window(w, u-h/2, u+h/2, .7, 3.5, FR, -.2, 1 if h < 1.3 else 2, .7) for u, h in us]; w.box(a, b, .45, .55, 0, .04, mat, 'ftb', **K)
    base(25.5, 55.6, BK, [(27.4, 1.), (30.6, 2.), (33.7, 1.), (36.6, 2.), (40.2, 2.), (43.7, 1.), (46.2, 2.), (49.2, 2.), (52., 1.)])
    # corner: big windows between dark bands
    for z in U3: cut(w, 0, 4.2, z, z+3.05, [(.45, 3.9, z+.42, z+2.75)], LG, .15); lights(w, .45, 3.9, z+.42, z+2.75, -.1, FR, FR, 4, .72, 3., .07); w.box(-.1, 4.25, z-.22, z+.3, 0, .28, CH, 'flrtb', **K)
    cut(w, 0, 4.2, Z5, HC, [(1.4, 3.8, Z5+.6, Z5+2.7)], LG, .15); lights(w, 1.4, 3.8, Z5+.6, Z5+2.7, -.1, FR, FR, 3, .72, 2., .07); w.box(-.1, 4.25, Z5-.22, Z5+.3, 0, .28, CH, 'flrtb', **K)
    # cream field with a charcoal top floor
    c1 = [(6.9, .85, 'w'), (10.3, 3., 't'), (14.9, .85, 'w')]; apart(w, 4.2, 16.7, ZG, Z5, CR, c1, U3); apart(w, 4.2, 16.7, Z5, HC, CH, [(8.2, 1.5, 'w'), (10.6, .9, 'w'), (14.2, .9, 'w')], F[3:]); [w.box(u-.35, u+.35, z+.9, z+1.7, 0, .05, VT, 'flrtb', **K) for u in (5.2, 12.8) for z in U3]
    c2 = [(27.2, .8, 'w'), (30.3, 2., 'j'), (33., .8, 'w'), (35.3, 1.5, 'w'), (38.4, 1.5, 'w'), (42.2, 1.6, 'w'), (46., 2., 'j'), (48.8, 2., 'j'), (51.8, .8, 'w')]
    apart(w, 25.5, 53.3, ZG, Z5+.25, CR, c2, U3); w.box(25.5, 53.3, Z5+.15, Z5+.3, -.4, .1, WF, 'flrtb', **K); apart(w, 25.5, 55.6, Z5+.25, H, CH, [(26.8, .8, 'w'), (30.3, 2., 'j'), (32.8, .8, 'w'), (35.3, 1.5, 'w'), (38.4, 1.5, 'w'), (42.2, 1.6, 'w'), (46., 2., 'j'), (48.8, 2., 'j'), (51.8, .8, 'w'), (54.3, .8, 'w')], [Z5+.25]); apart(w, 53.3, 55.6, ZG, Z5+.25, CH, [(54.4, .8, 'w')], U3); w.side(53.3, ZG, Z5+.25, 0, .02, CR, True, **K)
    cut(w, 55.6, 59.9, G, ZG, [(56., 59.5, .4, 3.75)], LG, .3); glaze(w, 56., 59.5, .4, 3.75, 4, LG); apart(w, 55.6, 59.9, ZG, H, LG, [(56.6, .8, 'w'), (57.75, .8, 'w'), (58.9, .8, 'w')], F)
    w.face(59.9, 63.6, G, ZG, 0, YE, **Q); w.face(63.6, 68.9, G, ZG, 0, BK, **Q); base(68.9, 86.5, TB, [(71., .9), (74.6, 2.), (78., .9), (81.2, 2.), (84.4, 1.4)]); cut(w, 86.5, 93.3, G, ZG, [(87., 92.8, .4, 3.75)], CH, .3); glaze(w, 87., 92.8, .4, 3.75, 6, CH); base(93.3, 107.4, TB, [(95.2, 1.6), (97.8, 1.6), (100.6, 1.6), (103., 1.6), (105.6, 1.4)]); base(107.4, L, CH, [(110.2, 1.4)])
    ch = [(61.6, 2.1, 'j'), (65.4, 1.5, 'w'), (67.7, 1.2, 'w')]; apart(w, 59.9, 68.9, ZG, H, CH, ch, F); apart(w, 86.5, 93.3, ZG, H, CH, [(87.7, .9, 'w'), (89.2, .9, 'w'), (91.8, 2., 'j')], F); apart(w, 107.4, L, ZG, H, CH, [(109., 1.3, 'w'), (111.4, 1.3, 'w')], F)
    zt = F[2]+.3
    for a, b, cs in ((68.9, 86.5, [(70.9, 1.2, 'w'), (72.8, 1.2, 'w'), (76.6, 2., 'j'), (79.2, 2., 'j'), (82.6, 1.4, 'w'), (84.9, 1.4, 'w')]), (93.3, 107.4, [(95., 1.4, 'w'), (97.2, 1.4, 'w'), (100., 2., 'j'), (102.5, 2., 'j'), (105.6, 1.6, 'w')])): apart(w, a, b, ZG, zt, CR, cs, F[:2]); w.box(a, b, zt-.1, zt+.05, -.4, .1, WF, 'flrtb', **K); apart(w, a, b, zt, H, CH, cs, [F[2]+.3, F[3]])


def avenue(s):
    e = edge(s, O[5], O[0], 20); l = W; q = lambda v: l-v; U3 = F[:3]                 # v is counted from the street corner
    cut(e, 0, l, G, ZG, [(q(4.2), q(.9), .1, 3.75), (q(8.4), q(5.1), .1, 3.75), (q(12.6), q(9.6), .4, 3.75), (1.2, 3.4, .4, 3.4)], BK, .3); [glaze(e, q(b), q(a), .1, 3.75, 4, BK, WF, (.17, .34, .5, .67, .84)) for a, b in ((.9, 4.2), (5.1, 8.4))]; glaze(e, q(12.6), q(9.6), .4, 3.75, 3, BK); glaze(e, 1.2, 3.4, .4, 3.4, 2, BK)
    # balconies on the corner, open above
    a, b, dp = q(5.), q(1.1), -2.2
    for z in U3: cut(e, a, l, z, z+3.05, [(a+.1, b, z+.3, z+2.95)], LG, .1); e.face(a+.1, b, z+.3, z+2.95, dp, CR, **Q); e.side(a+.1, z+.3, z+2.95, dp, -.1, CR, True, **K); e.side(b, z+.3, z+2.95, dp, -.1, LG, False, **K); e.flat(a+.1, b, z+2.95, dp, -.1, CH, False, **K); e.flat(a+.1, b, z+.31, dp, 0, MT, True, **K); lights(e, a+1., b-.6, z+.35, z+2.5, dp+.1, FR, FR, 2, None, 2., .08)
    for z in F: e.box(a-.1, l+.1, z-.22, z+.3, 0, .55 if z < Z5 else .9, CH, 'flrtb', **K); rail(e, a, l+.05 if z == Z5 else b+.1, z+.3, 0, .5 if z < Z5 else .85, WF, WF, 1.05, .14)
    e.face(a, l, Z5, HC, dp, CH, **Q); e.side(a, Z5, HC, dp, 0, CH, True, **K); lights(e, a+.8, a+3.4, Z5+.35, Z5+2.6, dp+.1, FR, FR, 3, .75, 2., .08); e.flat(a, l, Z5+.31, dp, 0, MT, True, **K)
    apart(e, 3.2, a, ZG, Z5, CR, [(5., .8, 'w'), (8., 2.2, 'j'), (11.6, .9, 'w')], U3); apart(e, 0, 3.2, ZG, Z5, CH, [(1.7, 1.6, 'j')], U3); apart(e, 0, a, Z5, HC, CH, [(2.2, .9, 'w'), (6.4, 1.5, 'w'), (10.6, 1.5, 'w')], F[3:])


def build(s):
    union(s); avenue(s)
    for i in (1, 2, 3, 4):
        a, b = O[i], O[i+1]; w = edge(s, a, b, 40+i); l = math.dist(a, b); w.face(0, l, G, ZG, 0, BK, **Q)
        if l > 6: n = int(l//6.5); e = l/n; cs = [((j+.5)*e+g*1.5, 1.4, 'w') for j in range(n) for g in (-1, 1)]; apart(w, 0, l, ZG, Z5, CR if i == 2 else CH, cs, F[:3]); apart(w, 0, l, Z5, H, CH, cs, F[3:]); [window(w, c-.7, c+.7, 1., 3., FR, .06, 2) for c, *_ in cs[::3]]
        else: w.face(0, l, ZG, H, 0, CH, **Q)
    flat_roof(s, O, H-.2); w = edge(s, O[0], O[1], 60); w.box(21.4, L, H-.1, H+.15, -.4, .25, CH, 'flrtb', **K); [edge(s, O[i], O[(i+1) % 6], 61).box(0, math.dist(O[i], O[(i+1) % 6]), H-.1, H+.1, -.3, .06, CH, 'ftb', **K) for i in (1, 2, 3)]
    r = [(0, 0), (21.4, 0), (21.4, W-1.), (0, W-1.)]; eave(s, r, HC, .4, 1.5, RF, WF); [edge(s, p, q, 70).face(0, math.dist(p, q), H-.3, HC, 0, CH, **K) for p, q in ((r[1], r[2]), (r[2], r[3]))]; x = [(6., 6.), (13., 6.), (13., 10.), (6., 10.)]; [edge(s, x[i], x[(i+1) % 4], 75).face(0, math.dist(x[i], x[(i+1) % 4]), HC+.3, HC+2.2, 0, MT, **K) for i in range(4)]; flat_roof(s, x, HC+2.2)


SITE = dict(id='osm-way-1559859328', name='270 on East', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=270, solids=[(H, O)])
