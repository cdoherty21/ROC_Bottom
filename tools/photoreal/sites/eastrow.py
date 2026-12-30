"""318 to 328 East Avenue at Lawrence Street: three two-storey shops under one long metal canopy, cream stucco to the west, then two fronts of painted tan brick.

Outline: OSM way 127291679 (ODbL). Heights: USGS LiDAR. Read by eye off one photograph from the corner in the Rochester Business Journal (2025), a News 8 photograph of the middle shop and a customer photograph of the west one; no photo pixels are used.
The party walls are placed by proportion. The back and most of the Lawrence Street side are estimates.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(13.456, 281.421), (41.671, 269.818), (57.656, 308.442), (29.433, 320.045)]; O = local(P, P[0], P[1]); BASE = 8.12
B, ST, DK, SV, CN, SE, CP, BK, BN, BW, GN = ('eastrow_'+n for n in ('brick', 'stucco', 'frame', 'post', 'canopy', 'seam', 'cap', 'plinth', 'navy', 'bannerwhite', 'grey'))
TINT = {B: '96816a', ST: 'aeaaa0', DK: '1a1b1d', SV: '8f8e8a', CN: 'a3abb0', SE: '7f878c', CP: '4e5154', BK: '222327', BN: '1b2246', BW: 'c6c6c2', GN: '77766f'}
PAINT = {B: ('common', 4.3, .85, .7), ST: ('pale', [1.02, 1.02, .98], .85, 1), CN: ('pale', [.93, .99, 1.05], .45, .7)}
ROUGH = {DK: .4, SV: .5, SE: .5, CP: .5, BK: .8, BN: .7, BW: .7, GN: .8}
L = O[1][0]; D = O[2][1]; G = -.6; HB, HA, HV = 8.45, 8.35, 7.75; A, C = 9., 16.9; YE = 17.5; ZC0, ZC1, OUT = 3.45, 4.6, 1.55


def window(w, a, b, lo, hi, n=1): lights(w, a, b, lo, hi, -.16, DK, None, n, None, 2., .07); w.box(a-.05, b+.05, lo-.09, lo, -.05, .06, GN, 'flrtb', dens=.2)


def bays(w, u0, u1, z0, z1, mat, ops, d=0.):
    """Wall strip with flat openings (left, right, low, high) that share sill and head."""
    cells(w, u0, u1, z0, z1, mat, [((a+b)/2, (b-a)/2, lo, hi, 0) for a, b, lo, hi in ops], d, .24) if ops else w.face(u0, u1, z0, z1, d, mat, **Q)


def shop(w, a, b, n, lo=.55, top=3.3):
    lights(w, a, b, lo, top, -.14, SV, SV, n, None, 3., .06); w.face(a, b, G, lo-.1, .04, BK, **K); w.box(a, b, lo-.1, lo, -.2, .08, SV, 'ft', **K)


def entry(w, a, b, d=-.14): lights(w, a, b, .04, 2.75, d, SV, SV, 1, .42, 3., .11); lights(w, a, b, 2.75, 3.3, d, SV, None, 1, None, 3., .06); w.face(a, b, G, .04, d, GN, **K); w.flat(a, b, .04, d-.1, .05, GN, True, **K)


def street(w):
    # west shop (Veneto)
    shop(w, .25, 4.6, 3); entry(w, 4.8, 5.75); shop(w, 5.95, 8.75, 2); posts(w, [(0, .25), (4.6, 4.8), (5.75, 5.95), (8.75, 9.25)])
    # middle shop (320)
    shop(w, 9.25, 12., 3); entry(w, 12.2, 13.15); shop(w, 13.35, 16.65, 3); posts(w, [(12., 12.2), (13.15, 13.35), (16.65, 17.1)])
    # corner shop: windows either side of a deep recess with its door
    shop(w, 17.1, 21.2, 3); shop(w, 24.8, L-.35, 4); posts(w, [(21.2, 21.45), (24.55, 24.8), (L-.35, L)]); d = -1.9; w.flat(21.45, 24.55, .04, d, .05, GN, True, **K); w.side(21.45, 0, 3.3, d, 0, SV, True, **K); w.side(24.55, 0, 3.3, d, 0, SV, False, **K); lights(w, 21.45, 23.3, .04, 3.3, d, SV, SV, 2, None, 3., .08); entry(w, 23.4, 24.45, d); w.face(23.3, 23.4, 0, 3.3, d, SV, **K); w.face(24.45, 24.55, 0, 3.3, d, SV, **K); w.flat(21.45, 24.55, 3.3, d, 0, SV, False, **K); w.face(21.45, 24.55, G, .04, .04, GN, **K)
    w.face(0, L, 3.3, ZC1, 0, SV, **K)
    # upstairs, west: cream stucco with a dark coping
    ops = [(1.0, 3.3, 5.15, 6.75), (3.75, 4.75, 5.15, 6.75), (5.2, 7.5, 5.15, 6.75)]; bays(w, 0, A, ZC1, HV, ST, ops); [window(w, *o, n) for o, n in zip(ops, (2, 1, 2))]; w.box(-.05, A, HV-.22, HV+.05, -.35, .12, CP, 'flrtb', **K)
    # middle: brick piers with corbelled heads round two wide windows
    ops = [(10., 12.1, 5.1, 6.7), (13.6, 15.9, 5.1, 6.7)]; bays(w, A, C, ZC1, HA, B, ops); [window(w, *o, 2) for o in ops]
    for c in (A+.35, 12.9, C-.35): w.box(c-.3, c+.3, ZC1, HA-.15, 0, .14, B, 'flrt', **Q); [w.box(c-.3+.06*i, c+.3-.06*i, HA-.75-.16*i, HA-.6-.16*i, .14, .3-.04*i, B, 'flrtb', dens=.2) for i in range(4)]
    for a, b in ((9.8, 12.4), (13.4, 16.1)): dentils(w, a, b, 7.32, 7.55, .1, B, .26); w.box(a, b, 7.55, 7.68, 0, .12, B, 'flrtb', **K); w.box(a, b, 6.95, 7.03, 0, .05, B, 'flrtb', **K)
    w.box(A, C, HA-.12, HA+.06, -.35, .2, CP, 'flrtb', **K)
    ops = [(c-.52, c+.52, 4.95, 7.0) for c in (18.4, 20.7, 23.3, 26.0, 28.9)]; tan(w, C, L, ops)


def posts(w, X): [w.box(a, b, G, 3.3, -.16, .03, SV, 'flr', **K) for a, b in X]


def tan(w, a, b, ops):
    """Corner building upstairs: tall single windows, a dentilled brick cornice."""
    bays(w, a, b, ZC1, HB, B, ops); [window(w, *o) for o in ops]; w.box(a, b, 7.28, 7.38, 0, .05, B, 'flrtb', **K); dentils(w, a, b, 7.72, 7.95, .12, B, .3); w.box(a, b, 7.95, 8.12, 0, .16, B, 'flrtb', **K); w.box(a, b, HB-.12, HB+.06, -.35, .18, CP, 'flrtb', **K)


def canopy(s, w, v, l2):
    """Sheet-metal pent roof along the avenue and round the corner, with small gables over the doors."""
    o = OUT
    s.quad([w.pt(-.0, ZC0+.28, o), w.pt(L+o, ZC0+.28, o), w.pt(L, ZC1, 0), w.pt(0, ZC1, 0)], CN, **K); s.quad([v.pt(-o, ZC0+.28, o), v.pt(l2, ZC0+.28, o), v.pt(l2, ZC1, 0), v.pt(0, ZC1, 0)], CN, **K)
    w.face(0, L+o, ZC0, ZC0+.28, o, CN, **K); v.face(-o, l2, ZC0, ZC0+.28, o, CN, **K); s.quad([w.pt(0, ZC0, 0), w.pt(L, ZC0, 0), w.pt(L+o, ZC0, o), w.pt(0, ZC0, o)], BW, **K); s.quad([v.pt(0, ZC0, 0), v.pt(l2, ZC0, 0), v.pt(l2, ZC0, o), v.pt(-o, ZC0, o)], BW, **K)
    for W, u, r in ((w, 0, False), (v, l2, True)): t = [W.pt(u, ZC0, 0), W.pt(u, ZC0, o), W.pt(u, ZC0+.28, o), W.pt(u, ZC1, 0)]; s.quad(t, CN, **K); s.quad(t[::-1], CN, **K)
    for W, a, b in ((w, .3, L), (v, .3, l2)):
        for u in np.arange(a, b, .42): s.quad([W.pt(u-.015, ZC0+.3, o+.0), W.pt(u+.015, ZC0+.3, o+.0), W.pt(u+.015, ZC1+.02, 0), W.pt(u-.015, ZC1+.02, 0)], SE, dens=.12)
    for c in (5.3, 22.9):
        g, z = 1.25, ZC1-.02;
        for e in (-1, 1): f = [w.pt(c+e*g, ZC0+.3, o+.03), w.pt(c, z, o+.03), w.pt(c, z, .02), w.pt(c+e*g, ZC0+.3, o-.02)]; s.quad(f, CN, **K); s.quad(f[::-1], CN, **K)
        s.quad([w.pt(c-g, ZC0+.28, o+.03), w.pt(c+g, ZC0+.28, o+.03), w.pt(c, z, o+.03), w.pt(c, z, o+.03)], BW, **K)


def build(s):
    w = edge(s, O[0], O[1], 1); v = edge(s, O[1], O[2], 40); street(w); tan(v, 0, YE, [(3.0, 4.1, 4.95, 7.0), (7.6, 8.7, 4.95, 7.0), (12.2, 13.3, 4.95, 7.0)])
    shop(v, .35, 3.1, 2); posts(v, [(0, .35), (3.1, 3.4)]); v.face(0, 3.4, 3.3, ZC1, 0, SV, **K); v.face(3.4, YE, G, ZC1, 0, B, **Q); v.face(YE, D, G, 5.1, 0, B, **Q); v.box(YE, D, 5.05, 5.2, -.3, .06, CP, 'ftb', **K); [(v.face(a, b, .0, 2.5, .02, DK, **K), v.box(a-.1, b+.1, 2.5, 2.62, 0, .08, GN, 'flrtb', **K)) for a, b in ((13.2, 14.3), (24., 27.), (33., 34.1))]; canopy(s, w, v, 9.4)
    # hanging signs, letters one above another
    for u, t, mat, z0, z1 in ((.55, 'VENETO', BW, 4.9, 7.4), (12.75, 'AQUA VITAE', BN, 4.85, 7.75)):
        a, b = .4, 1.25; w.box(u-.05, u+.05, z0, z1, a, b, mat, 'flrtb', **K); [w.box(u-.02, u+.02, z, z+.05, 0, b, DK, 'flrtb', **K) for z in (z0+.04, z1-.1)]; n = len(t); h = (z1-z0-.3)/n
        for g in (-1, 1): p, q = w.pt(u+g*.05, 0, a)[:2], w.pt(u+g*.05, 0, b)[:2]; x = edge(s, tuple(p), tuple(q), 7) if g < 0 else edge(s, tuple(q), tuple(p), 8); [x.sign(t[0].lower()+'_'+c.lower(), (b-a)/2, z1-.15-(i+.5)*h, .02, .45, h*.95) for i, c in enumerate(t) if c != ' ']
    w.sign('n320', 12.68, 3.02, -.02, .7, .22)
    y0 = 20.
    for a, b, h0, h1, m in (((A, 0.), (A, y0), HV, HA, B), ((C, 0.), (C, YE), HA-.0, HB, B)): x = edge(s, b, a, 60); l = math.dist(a, b); x.face(0, l, h0, h1, 0, m, **Q)
    pts = [((L, YE), (C, YE), HB), ((C, y0), (A, y0), HA), ((A, y0), (0., y0), HV)]
    for a, b, h in pts: x = edge(s, a, b, 70); x.face(0, math.dist(a, b), 5.0, h, 0, B, **Q)
    x = edge(s, (C, YE), (C, y0), 72); x.face(0, y0-YE, 5.0, HA, 0, B, **Q)
    x = edge(s, O[2], O[3], 80); k = math.dist(O[2], O[3]); x.face(0, k, G, 5.1, 0, B, **Q); x.box(0, k, 5.05, 5.2, -.3, .06, CP, 'ftb', **K); x = edge(s, O[3], O[0], 85); k = math.dist(O[3], O[0]); x.face(0, k-y0, G, 5.1, 0, B, **Q); x.face(k-y0, k, G, HV, 0, ST, **Q); x.box(0, k-y0, 5.05, 5.2, -.3, .06, CP, 'ftb', **K)
    flat_roof(s, [(0., 0.), (A, 0.), (A, y0), (0., y0)], HV-.02); flat_roof(s, [(A, 0.), (C, 0.), (C, y0), (A, y0)], HA-.02); flat_roof(s, [(C, 0.), O[1], (L, YE), (C, YE)], HB-.02); flat_roof(s, [(0., y0), (C, y0), (C, YE), (L, YE), O[2], O[3]], 5.08)
    import streetlife as sl                                             # sidewalk board and meters, seen from inside the wine bar (its own post, looked at only)
    sl.board(s, 13.4, -2.5, 0, -70, 'black', 'open'); [sl.parking(s, x, -3.5, 0) for x in (4.5, 11.2, 17.6)]


SITE = dict(id='osm-way-127291679', name='318 to 328 East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=320, solids=[(HB, [(0., 0.), O[1], (L, YE), (0., 20.)]), (5.1, O)])
