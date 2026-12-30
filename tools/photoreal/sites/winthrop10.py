"""The Winthrop, 10 Winthrop Street: a two-storey brick garage-like block from Winthrop to Pitkin Street, once Hart's Local Grocers, now offices.

Outline: OSM ways 127291699 and 127291674 (ODbL), two halves of one building. Height: USGS LiDAR. The Winthrop front read by eye off three photographs (540 West Main, WXXI, a brokerage film still) and the Pitkin Street end off a Crexi listing photograph from the air; no photo pixels are used.
Windows on the long sides are estimates.
Building frame: origin at the north end of the Winthrop Street front, x south along it, y toward Pitkin Street, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof, out
from village import lights, frame_of, cut, awning

P = [(-140.827, 435.392), (-150.235, 409.704), (-111.801, 395.16), (-104.798, 392.375), (-76.026, 380.922), (-68.325, 403.294), (-95.955, 415.879)]; O = local(P, P[0], P[1]); BASE = 9.1
B, RP, ST, SU, WF, AW, FR, DO = ('winthrop10_'+n for n in ('brick', 'painted', 'stone', 'stucco', 'white', 'awning', 'frame', 'dock'))
TINT = {B: '6b3d31', RP: '7a2624', ST: 'b3ab99', SU: 'b0a897', WF: 'c9cac6', AW: '9c1f2c', FR: '8f9294', DO: '8d8a5c'}
PAINT = {B: ('common', 4.3, .82, .7), RP: ('common', 4.3, .85, .7), ST: ('pale', [1.1, 1.06, .96], .88, .7), SU: ('pale', [1.1, 1.04, .92], .92, .7)}
ROUGH = {WF: .5, AW: .8, FR: .4, DO: .6}
L = O[1][0]; G = -.6; H = 10.3; k = L/27.4


def multi(w, a, b, lo, hi, cols, rows, d=-.18, fr=WF):
    """Factory window: a grid of small panes."""
    v = float(sc.rng.choice([0, .15, .3])); sc.glass(w, a, b, lo, hi, d, 0, (a-.8, lo-.8), v or None, None); q = dict(dens=.12); [w.box(a+(b-a)*i/cols-(.045 if i in (0, cols) else .02), a+(b-a)*i/cols+(.045 if i in (0, cols) else .02), lo, hi, d, d+.05, fr, 'flr', **q) for i in range(cols+1)]; [w.box(a, b, lo+(hi-lo)*i/rows-(.045 if i in (0, rows) else .02), lo+(hi-lo)*i/rows+(.045 if i in (0, rows) else .02), d, d+.045, fr, 'ftb', **q) for i in range(rows+1)]


def build(s):
    w = edge(s, O[0], O[1], 1); u2 = [(5.9, 10.1), (11.1, 15.4), (16.4, 20.75)]; sm = [(1.0, 2.2), (3.35, 4.45), (22.2, 23.4), (24.9, 26.05)]; up = [(a*k, b*k, 6.2, 9.05) for a, b in u2+sm]
    lo = [(.55*k, 2.3*k, .03, 3.7), (2.75*k, 4.5*k, 1.25, 3.7), (5.9*k, 20.7*k, 1.15, 3.95), (22.05*k, 26.2*k, .03, 3.75)]; cut(w, 0, L, G, 10.2, up+lo, B, .3, 0); w.box(-.02, L+.02, 10.1, 10.32, -.35, .06, ST, 'flrtb', **K)
    for i, o in enumerate(up): multi(w, *o, 6 if i < 3 else 2, 4 if i < 3 else 3); w.box(o[0]-.08, o[1]+.08, 6.04, 6.2, 0, .1, ST, 'flrtb', dens=.15)
    for u in (4.9, 21.35): a, b = u*k-.42, u*k+.42; w.box(a, b, G, 9.6, 0, .16, B, 'flr', **Q); w.box(a-.03, b+.03, 9.6, 9.85, 0, .2, ST, 'flrtb', **K); w.box(a-.03, b+.03, G, .45, 0, .2, ST, 'flrt', **K)
    [w.box(a, b, G, .45, 0, .08, ST, 'flrt', **K) for a, b in ((4.5*k+.8, 21.*k-.3), (0, .5*k), (26.3*k, L))]; [w.box(u-.06, u+.06, 9.72, 9.84, 0, .03, ST, 'flrtb', dens=.2) for u in np.arange(5.9*k, 21.*k, .72)]
    # stepped gable with a stone tablet
    a, b, m = 10.25*k, 16.45*k, 13.35*k; w.box(a, b, 10.3, 10.95, -.35, .03, B, 'flr', **Q); w.box(m-.6, m+.6, 10.95, 11.95, -.35, .03, B, 'flr', **Q)
    for g in (-1, 1): p, q = (a if g < 0 else b), m+g*.6; t = [w.pt(p, 10.95, .03), w.pt(q, 10.95, .03), w.pt(q, 11.75, .03), w.pt(p, 10.98, .03)]; out(w, t, B, **Q); bk = np.array(w.n)*-.38; r = [np.array(t[3]), np.array(t[2]), np.array(t[2])+bk, np.array(t[3])+bk]; r = r if g < 0 else r[::-1]; s.quad(r, ST, **K); out(edge(s, w.pt(b, 0, -.35)[:2], w.pt(a, 0, -.35)[:2]), [np.array(x)+bk for x in t], B, **K)
    w.box(m-.66, m+.66, 11.93, 12.08, -.4, .08, ST, 'flrtb', **K); w.box(a-.04, a+.5, 10.93, 11.0, -.4, .07, ST, 'flrtb', **K); w.box(b-.5, b+.04, 10.93, 11.0, -.4, .07, ST, 'flrtb', **K); w.box(m-.68, m+.68, 10.0, 10.72, 0, .06, ST, 'flrtb', **K)
    # street floor
    o = lo[2]; lights(w, o[0], o[1], o[2], o[3], -.2, FR, FR, 11, None, 4., .06); w.box(o[0]-.05, o[1]+.05, 1.0, 1.15, 0, .12, ST, 'flrtb', **K); awning(w, o[0]-.25, o[1]+.25, 3.75, 5.0, 1.25, [AW], .28)
    o = lo[3]; lights(w, o[0], o[0]+1.9, .03, 3.3, -.8, FR, FR, 2, .7, 3., .1); lights(w, o[0]+1.9, o[1], .3, 3.3, -.2, WF, WF, 2, .62, 3., .1); w.box(o[0], o[1], 3.3, 3.75, -.3, -.05, WF, 'fb', **K); w.side(o[0], 0, 3.3, -.8, -.3, B, True, **K); w.side(o[0]+1.9, 0, 3.3, -.8, -.2, WF, False, **K); w.flat(o[0], o[0]+1.9, 3.3, -.8, -.3, WF, False, **K); w.flat(o[0], o[1], .03, -.9, 0, ST, True, **K); w.box(o[0]+1.9, o[1], .03, .3, -.3, -.15, WF, 'f', **K)
    o = lo[0]; lights(w, *o[:2], .03, 3.7, -.2, WF, WF, 2, .68, 2., .1); o = lo[1]; multi(w, *o, 3, 3, -.2); w.box(o[0]-.06, o[1]+.06, 1.1, 1.25, 0, .1, ST, 'flrtb', **K)
    # long walls, then the Pitkin Street end in red paint
    n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; x = edge(s, a, b, 20+i); l = math.dist(a, b)
        if i == 4:
            e = l/5; op = [((j+.5)*e-1.5, (j+.5)*e+1.5, 5.9, 8.4) for j in range(5)]; gl = [(.5*e-1.4, .5*e+1.4, .9, 3.3), (1.5*e-1., 1.5*e+1., .03, 3.1), (2.5*e-1.8, 2.5*e+1.8, G+.05, 3.4), (3.5*e-1., 3.5*e+1., .03, 3.1), (4.5*e-1.4, 4.5*e+1.4, .9, 3.3)]; cut(x, 0, l, G, H-.1, op+gl, RP, .25); [multi(x, *t, 5, 3) for t in op]; [multi(x, *gl[j], 4, 3) for j in (0, 4)]; [lights(x, *gl[j][:2], .03, 3.1, -.2, FR, FR, 2, .7, 3., .1) for j in (1, 3)]; x.face(*gl[2], -.2, DO, **K); [x.box(gl[2][0], gl[2][1], z, z+.03, -.2, -.17, FR, 'ftb', dens=.12) for z in np.arange(0, 3.3, .5)]; [x.box(j*e-.3, j*e+.3, G, H-.4, 0, .14, RP, 'flr', **Q) for j in range(1, 5)]
        else:
            mat = SU if i in (1, 2, 3) else B; c = int(l//6.); op = [((j+.5)*l/c-1., (j+.5)*l/c+1., 6., 8.4) for j in range(c)]+[((j+.5)*l/c-1., (j+.5)*l/c+1., 1.6, 3.4) for j in range(c)] if c else []; cut(x, 0, l, G, H-.1, op, mat, .2); [multi(x, *t, 3, 3, -.14) for t in op]
        x.box(0, l, H-.15, H+.02, -.35, .05, ST, 'flrtb', **K)
    flat_roof(s, O, H-.4); c = edge(s, O[0], O[1], 60); [c.box(u, u+2.2, H-.4, H+1., -y-2., -y, FR, 'flrt', **K) for u, y in ((6., 14.), (16., 22.), (9., 40.), (18., 58.))]


SITE = dict(id='osm-way-127291699', name='The Winthrop, 10 Winthrop Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=10, also=['osm-way-127291674'], solids=[(H, O)])
