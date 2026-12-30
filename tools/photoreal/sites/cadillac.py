"""Hotel Cadillac, 45-51 Chestnut Street at Elm Street (1915, first the Fine Arts Building): tan brick over a white brick second floor and a cream tile street floor, closed and boarded.

Outline: OSM way 1567217455 (ODbL). Height: USGS LiDAR (32 m). Street floors read by eye off photographs in WXXI News (2024) and the Rochester Business Journal (2026); the upper floors off the same and the architect's picture of the
planned restoration (Passero Associates), used only for the window pattern and cornice; no photo pixels are used. It is drawn closed, as photographed. The two back walls are estimates.
Building frame: origin at the west end of the Elm Street side, x east to the corner, y north along Chestnut Street, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-584.832, 361.264), (-560.696, 351.754), (-553.688, 369.556), (-577.803, 378.977)]; O = local(P, P[0], P[1]); BASE = 12.55
B, WB, TL, RD, GN, FR, BD, SV, TC, AW, SG = ('cadillac_'+n for n in ('brick', 'whitebrick', 'tile', 'redtile', 'green', 'sash', 'board', 'steel', 'terracotta', 'awning', 'signboard'))
TINT = {B: '76634b', WB: '9d988c', TL: '9c9179', RD: '5c2a22', GN: '1a2b2a', FR: '6f7472', BD: '8a6c48', SV: '7e8182', TC: 'a19a89', AW: '6a1d27', SG: 'b0aa8c'}
PAINT = {B: ('common', 4.3, .9, 1), WB: ('common', 4.3, .75, 1), TL: ('pale', [1.1, 1.0, .82], .5, 1), TC: ('pale', [1.08, 1.03, .9], .85, 1)}
ROUGH = {RD: .4, GN: .6, FR: .6, BD: .9, SV: .35, AW: .8, SG: .5}
G = -.5; Z1, Z2, Z3 = 4.7, 8.2, 9.2; F = 3.36; ZT = Z3+5*F; TOP = 31.6                                                # street floor, second floor, cornice, brick floors, white top floor


def win(w, c, h, lo, hi, board=False):
    if h > .8 and hi-lo > 1: n = 2
    else: n = 1
    w.face(c-h, c+h, hi-.5, hi, -.14, GN, **K); w.box(c-h-.02, c+h+.02, lo-.14, lo, -.03, .1, GN, 'flrtb', **K); v = float(sc.rng.choice([.2, .4, .6]))
    for i in range(n): a, b = c-h+i*2*h/n, c-h+(i+1)*2*h/n; sc.sash(w, a, b, lo, hi-.5, -.18, (a-.8, lo-.9), True, v, None, .06, FR)


def upper(w, L, pat, seed):
    """pat: (centre, half width) of the windows across a street side."""
    for k in range(5):
        z = Z3+k*F; cells(w, 0, L, z, z+F, B, [(c, h, z+.8, z+2.75, 0) for c, h in pat], 0, .3)
        for c, h in pat: win(w, c, h, z+.8, z+2.75); (k == 0 and h > .8) and w.box(c-.16, c+.16, z+.8, z+2.75, -.2, 0, B, 'flr', **K)
        if k == 0: [w.box(*q, 0, .07, B, 'flrtb', **K) for c, h in pat for q in ((c-h-.28, c-h-.14, z+.5, z+3.0), (c+h+.14, c+h+.28, z+.5, z+3.0), (c-h-.28, c+h+.28, z+3.0, z+3.14))]
    z = ZT; w.box(-.05, L+.05, z, z+.5, 0, .14, TC, 'flrtb', **K); cells(w, 0, L, z+.5, z+3.6, WB, [(c, h, z+.95, z+2.95, 0) for c, h in pat], 0, .3); [win(w, c, h, z+.95, z+2.95) for c, h in pat]; [w.box(0, L, q, q+.05, 0, .04, TC, 'flrtb', **K) for q in np.arange(z+.8, z+3.5, .45)]
    w.extrude(0, L, [(0, z+3.55), (.16, z+3.6), (.2, z+4.1), (.35, z+4.2), (.35, z+4.55), (1.05, z+4.75), (1.15, z+5.3), (1.2, z+5.45), (-.4, z+5.55)], GN, 1 if seed == 2 else 0, 1 if seed == 1 else 0, **K); n = int(L/.8); [w.box((i+.5)*L/n-.1, (i+.5)*L/n+.1, z+4.4, z+4.75, .3, .9, GN, 'flrb', dens=.3) for i in range(n)]
    # second floor in white brick between flat piers, dark cornice over it
    P2 = [(c+g*.62, .48) for c, h in pat if h > .8 for g in (-1, 1)]+[(c, h) for c, h in pat if h <= .8]; cells(w, 0, L, Z1, Z2, WB, [(c, h, 5.35, 7.55, 0) for c, h in P2], 0, .3); [win(w, c, h, 5.35, 7.55) for c, h in P2]; w.box(0, L, 5.05, 5.22, 0, .1, GN, 'flrtb', **K)
    m = [0]+[(a[0]+b[0])/2 for a, b in zip(pat, pat[1:])]+[L]; [(w.box(max(0, c-.45), min(L, c+.45), Z1+.1, Z2, 0, .1, WB, 'flr', **K), w.box(max(0, c-.5), min(L, c+.5), 7.55, 7.95, 0, .16, TC, 'flrtb', **K)) for c in m]
    w.extrude(0, L, [(0, Z2), (.15, Z2+.05), (.2, Z2+.35), (.7, Z2+.6), (.75, Z2+.9), (0, Z3)], GN, 1 if seed == 2 else 0, 1 if seed == 1 else 0, **K); n = int(L/.42); [w.box((i+.5)*L/n-.07, (i+.5)*L/n+.07, Z2+.35, Z2+.55, .15, .45, GN, 'flrb', dens=.3) for i in range(n)]


def street(w, L, open_, doors):
    """Cream tile floor: rounded boarded windows, red bands."""
    items = [(c, h, 1.3, 3.3, 0) for c, h in open_]; X = sorted([(c-h, c+h, 'w') for c, h in open_]+[(c-h, c+h, 'd') for c, h in doors]); u = 0
    for a, b, t in X+[(L, L, '')]:
        a > u and w.face(u, a, G, Z1, 0, TL, **Q)
        if t == 'w': w.face(a, b, G, 1.3, 0, TL, **Q); w.face(a, b, 3.3, Z1, 0, TL, **Q); w.face(a, b, 1.3, 3.3, -.12, BD, **K); [w.box(p, p+.06, 1.3, 3.3, -.12, -.03, RD, 'flr', dens=.2) for p in (a, (a+b)/2-.03, b-.06)]; w.box(a, b, 2.65, 2.71, -.12, -.03, RD, 'ftb', dens=.2); [w.side(p, 1.3, 3.3, -.12, 0, TL, g, **K) for p, g in ((a, True), (b, False))]; w.flat(a, b, 1.3, -.12, .06, TL, True, **K); w.flat(a, b, 3.3, -.12, 0, TL, False, **K)
        elif t == 'd': w.face(a, b, 3.1, Z1, 0, TL, **Q); w.face(a, b, G, 3.1, -.7, BD, **K); [w.side(p, G, 3.1, -.7, 0, GN, g, **K) for p, g in ((a, True), (b, False))]; w.flat(a, b, 3.1, -.7, 0, GN, False, **K); w.box(a, b, 2.35, 2.47, -.7, -.6, FR, 'ftb', **K)
        u = b
    for p, q in zip([0]+[x[1] for x in X if x[2] == 'd'], [x[0] for x in X if x[2] == 'd']+[L]): w.box(p, q, G, .55, 0, .06, RD, 'flrt', **K)
    w.box(-.04, L+.04, 4.05, 4.2, 0, .07, RD, 'flrtb', **K); w.box(-.04, L+.04, Z1-.18, Z1+.02, 0, .12, TL, 'flrtb', **K); n = round(L/.9); [w.box(i*L/n, i*L/n+.45, 4.42, 4.5, 0, .05, RD, 'flrtb', dens=.3) for i in range(n)]; [w.box(0, L, z, z+.012, 0, .004, FR, 'f', dens=.2) for z in (1.0, 1.7, 2.4, 3.1, 3.8)]


def build(s):
    L, D = O[1][0], O[2][1]; w = edge(s, O[0], O[1], 1); v = edge(s, O[1], O[2], 2)
    A = [(1.6, .55), (4.9, .95), (8.6, .55), (12.2, .95), (16., .55), (20., 1.), (24., .7)]; C = [(1.9, .7), (5.4, 1.), (9.3, .6), (12.9, 1.), (17., .6)]
    upper(w, L, A, 1); upper(v, D, C, 2); street(w, L, [(3.2, .8), (9.4, .8), (12., .8), (16.6, 1.9), (20.6, .1)][:4], [(6.4, .6), (24.3, .65)]); street(v, D, [(5.1, 1.9), (13.8, 1.1), (17.1, 1.2)], [(1.65, .65), (9.2, 1.25), (11.6, .5)])
    # red awning round the corner, steel canopy over the hotel door, the old sign
    for q, a, b in ((w, L-3., L), (v, 0, 3.)):
        e0, e1 = (0, 1.3) if q is w else (1.3, 0); t = [q.pt(a-e1, 3.25, 1.3), q.pt(b+e0, 3.25, 1.3), q.pt(b, 4.6, .05), q.pt(a, 4.6, .05)]; s.quad(t, AW, **K); s.quad(t[::-1], AW, **K); t = [q.pt(a-e1, 3.0, 1.3), q.pt(b+e0, 3.0, 1.3), q.pt(b+e0, 3.25, 1.3), q.pt(a-e1, 3.25, 1.3)]; s.quad(t, AW, **K); s.quad(t[::-1], AW, **K); u = a if q is w else b; t = [q.pt(u, 3.0, .05), q.pt(u, 3.0, 1.3), q.pt(u, 3.25, 1.3), q.pt(u, 4.6, .05)]; s.quad(t, AW, **K); s.quad(t[::-1], AW, **K)
    m = 9.2; v.box(m-1.9, m+1.9, 3.45, 4.15, 0, 2.6, SV, 'flrtb', **K); [v.box(m-1.95, m+1.95, z, z+.06, 0, 2.66, FR, 'flrtb', **K) for z in (3.6, 3.78, 3.96)]; [tube(s, [v.pt(m+g*1.7, 4.15, 2.3), v.pt(m+g*1.7, 6.4, .05)], .03, GN, 5) for g in (-1, 1)]
    c = m+1.; a, b, z0, z1 = .7, 3.6, 5.6, 7.6; v.box(c-.18, c+.18, z0, z1, a, b, SV, 'flrtb', **K); [tube(s, [v.pt(c, z, 0), v.pt(c, z, a)], .05, GN, 5) for z in (z0+.3, z1-.3)]
    for g in (-1, 1):
        p, q = v.pt(c+g*.18, 0, a)[:2], v.pt(c+g*.18, 0, b)[:2]; x = edge(s, tuple(p), tuple(q), 9) if g < 0 else edge(s, tuple(q), tuple(p), 10); l = b-a; x.face(.12, l-.12, z0+.12, z1-.12, .015, SG, **K); x.sign('hotel', l/2, z1-.58, .03, 1.7, .62); x.sign('cadillac', l/2, z0+.55, .03, 2.4, .62)
    for i in (2, 3): q = edge(s, O[i], O[(i+1) % 4], 11+i); l = math.dist(O[i], O[(i+1) % 4]); q.face(0, l, G, TOP-.3, 0, B, **Q); q.box(0, l, TOP-.3, TOP, -.4, .06, TC, 'flrtb', **K)
    flat_roof(s, O, TOP-.6, 'roof')


SITE = dict(id='osm-way-1567217455', name='Hotel Cadillac', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1915, solids=[(TOP, O)])
