"""The Millstone Block, 1-13 North Main Street, Fairport: an 1827 tavern, later the Fairport Hotel, behind a long one-storey row of shopfronts.

The Main Street and Lift Bridge Lane sides follow one photograph (a property listing, looked at only). Outline: OpenStreetMap; height: LiDAR.
The brown brick building at number 1 is part of the block. The canal side, the back and the rear wing are estimates.
"""
import math
import numpy as np
from scene import tube
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up
from village import frame_of, walk, cut, clap, sash, pane, door, hip

P0, P1 = (12353.009, -6035.43), (12354.014, -6012.684); BASE = -9.3; Z = lambda v: v-BASE; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
MN, SH, W, TN, TS, BR, FR = 'millstone_mint', 'millstone_shade', 'millstone_white', 'millstone_tan', 'millstone_tanshade', 'millstone_brick', 'millstone_frame'
LOW = [(0, 0), (22.77, 0), (22.77, 27.54), (15.32, 32.64), (12.33, 28.25), (10.57, 24.09), (10.59, 14.3), (-2.24, 14.3), (-2.23, 9.53), (0, 9.53)]; ONE = box(-11.49, 0., .56, 9.53)
F0, F1, TOP, T1 = Z(-4.75), Z(-3.72), Z(1.35), Z(-1.55); UP = [(4.4, 1.5), (18., 1.5), (18., 6.6), (18.55, 6.6), (18.55, 13.4), (4.4, 13.4)]


def octagon(w, l, r, lo, hi):
    """Shop window with clipped corners: the frame boards cover them."""
    pane(w, l, r, lo, hi, W, -.12); c = .32
    for x, z, a, b in ((l, lo, 1, 1), (r, lo, -1, 1), (r, hi, -1, -1), (l, hi, 1, -1)): q = [w.pt(x, z, -.05), w.pt(x+a*c, z, -.05), w.pt(x, z+b*c, -.05)]; q = q if a*b > 0 else q[::-1]; w.s.quad([*q, q[2]], TN, **K)


def shops(s):
    w = edge(s, LOW[0], LOW[1], 0); g = lambda x: G(x, -1.); f = g(11)
    # openings: (left, right, height of the sill over the sidewalk, kind)
    tan = [(.35, .85, .7, 'n'), (1.0, 1.5, .7, 'n'), (2.0, 3.3, .45, 'n'), (3.6, 5.7, .55, 'n'), (6.2, 7.1, .1, 'd'), (7.5, 9.0, .75, 'n'), (11.5, 13.0, .55, 'o'), (13.4, 14.3, .1, 'd'), (14.6, 16.1, .55, 'o')]; white = [(16.75, 18.3, .8, 'n'), (18.9, 20.2, .7, 'n'), (20.45, 21.35, .1, 'd'), (21.55, 22.5, 1.15, 'n')]
    hi = Z(-5.2); cells = [(l, r, g((l+r)/2)+e, hi if k != 'd' else min(hi, g((l+r)/2)+2.35)) for l, r, e, k in tan+white]
    cut(w, 0, 9.3, 0, F0, cells[:6], TN, .2, side=W); cut(w, 11.2, 16.4, 0, F0, cells[6:9], TN, .2, side=W); cut(w, 16.4, 22.77, 0, F0, cells[9:], W, .2, side=W)
    for (l, r, e, k), (_, _, lo, h) in zip(tan+white, cells):
        dark = l > 16.4; m = FR if dark else W
        if k == 'd': door(w, l, r, lo, h, 'black' if dark else W); w.flat(l, r, lo-.0, -.2, 0, 'dconc', True, **K)
        elif k == 'o': octagon(w, l, r, lo, h)
        else: pane(w, l, r, lo, h, m, -.12, n=2 if r-l > 2 else 1)
    w.side(9.3, 0, F0, -1.6, 0, TN, True, **K); w.side(11.2, 0, F0, -1.6, 0, TN, False, **K); w.face(9.3, 11.2, 0, F0, -1.6, TS, **K); w.flat(9.3, 11.2, g(10.2)+.06, -1.6, 0, 'dconc', True, **K); w.flat(9.3, 11.2, F0, -1.6, 0, TN, False, **K); door(w, 9.8, 10.7, g(10.2)+.08, g(10.2)+2.2, W, -1.52)
    w.box(-.03, 22.85, F0, F1, -.3, .1, TN, 'flrb', **Q); w.box(-.08, 22.92, F1, F1+.12, -.3, .17, 'millstone_edge', 'flrtb', **K); [w.box(x-.01, x+.01, F0+.02, F1, .1, .106, TS, 'f', dens=.3) for x in np.arange(3, 22.5, 3)]
    w.box(16.38, 16.5, g(16.4), F0, 0, .03, W, 'flr', **K); w.sign('craft', 5.1, (F0+F1)/2, .115, 3.6, .62); w.sign('block', 13.6, (F0+F1)/2, .115, 5.2, .5)
    # Lift Bridge Lane: a panel of brown slats, then a long tan wall with small windows
    w = edge(s, LOW[1], LOW[2], 60); L = 27.54; wins = [(6.2, .42, Z(-7.1), Z(-6.05)), (8.8, .42, Z(-7.1), Z(-6.05)), (11.3, .42, Z(-7.1), Z(-6.05)), (16.6, .42, Z(-7.1), Z(-6.05)), (21., .5, Z(-7.1), Z(-6.05))]; dr = (12.3, 13.25, Z(-8.45), Z(-6.3)); ops = [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in wins]+[dr]
    w.face(0, 4.2, 0, F1, 0, W, **Q); [w.box(.25, 3.95, z, z+.095, 0, .03, 'millstone_slat', 'ftb', dens=.2) for z in np.arange(Z(-8.0), F1-.3, .12)]; clap(w, 4.2, L, 0, F1, TN, TS, ops, h=.2); [sash(w, *q, W) for q in wins]; door(w, *dr, W, -.02); w.box(-.05, L, F1, F1+.12, -.3, .14, 'millstone_edge', 'flrt', **K); tube(s, [w.pt(12.1, Z(-8.6), .9), w.pt(12.1, Z(-7.5), .9), w.pt(13.5, Z(-7.5), .9), w.pt(13.5, Z(-8.6), .9)], .03, 'black', 6)
    for i in range(2, 9):
        a, b = LOW[i], LOW[i+1]; w = edge(s, a, b, 70+i); l = math.dist(a, b); clap(w, 0, l, 0, F1, TN, TS, (), h=.2); w.box(0, l, F1, F1+.12, -.3, .06, 'millstone_edge', 'flrt', **K)
    flat_roof(s, LOW, F1-.02)


def upper(s):
    n = len(UP); f2, h2, f3, h3 = Z(-3.05), Z(-1.5), Z(-.55), Z(.9)
    W2 = {0: [(1.5, .36), (2.3, .36), (9.9, .4), (12., .4)], 1: [(2.6, .4)], 3: [(1.9, .4), (5.1, .4)], 4: [(2.5, .4), (6., .4), (9.5, .4), (12.4, .4)], 5: [(3., .4), (8., .4)]}; W3 = {0: [(1.6, .4), (3.7, .4), (5.5, .4), (8.2, .4), (9.9, .4), (12., .4)], **{k: v for k, v in W2.items() if k}}
    for i in range(n):
        a, b = UP[i], UP[(i+1) % n]; w = edge(s, a, b, 200+i*9); l = math.dist(a, b); q = [(c, h, f2, h2) for c, h in W2.get(i, [])]+[(c, h, f3, h3) for c, h in W3.get(i, [])]+([(6.9, .2, Z(.0), Z(.85))] if i == 0 else []); ops = [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in q]
        if i == 0: ops.append((5.05, 5.95, F1, h2+.05)); door(w, 5.05, 5.95, F1+.05, h2+.05, 'millstone_edge', -.02)
        clap(w, 0, l, F1-.1, TOP, MN, SH, ops); [sash(w, *k, W) for k in q]; [w.box(x-.09, x+.09, F1, TOP, 0, .05, W, 'flr', **K) for x in (.09, l-.09)]
        m0, m1 = (1 if i not in (2, 3) else 0), (1 if i not in (1, 2) else 0); w.box(0, l, TOP-.5, TOP, 0, .06, W, 'fb', **K); w.extrude(0, l, [(.06, TOP-.02), (.42, TOP+.1), (.5, TOP+.34), (.46, TOP+.4), (-.2, TOP+.46)], W, m0, m1, **K)
        for x in ([.2, l-.2] if l < 4 else [.2, *np.linspace(0, l, round(l/3.4)+1)[1:-1], l-.2]): w.box(x-.07, x+.07, TOP-.42, TOP+.06, .06, .34, W, 'flrb', **K)
    flat_roof(s, UP, TOP+.42)
    w = edge(s, UP[0], UP[1], 300); a, b, d = 2.9, 8.4, 1.45; z = F1+.14                                    # the porch over the shops
    [w.box(x-.07, x+.07, z, Z(-1.3), d-.14, d, W, 'flrb', **K) for x in (a+.1, 4.7, 6.6, b-.1)]; w.box(a, b, Z(-1.35), Z(-1.1), .0, d+.06, W, 'flrb', **K); up(s, [w.pt(a-.2, Z(-1.1), d+.3), w.pt(b+.2, Z(-1.1), d+.3), w.pt(b+.2, Z(-.75), 0), w.pt(a-.2, Z(-.75), 0)], 'millstone_roof', **K); w.box(a-.2, b+.2, Z(-1.2), Z(-1.08), d+.1, d+.3, W, 'flrb', **K)
    w.box(a, b, z+.85, z+.93, d-.1, d-.02, W, 'fbt', **K); w.box(a, b, z+.08, z+.14, d-.1, d-.02, W, 'fbt', **K); [w.box(x-.018, x+.018, z+.14, z+.85, d-.08, d-.04, W, 'flrb'.replace('b', ''), dens=.2) for x in np.arange(a+.2, b-.1, .16)]; [w.side(x, z+.1, z+.9, 0, d-.06, W, r, dens=.2) for x, r in ((a+.02, False), (b-.02, True))]


def wing(s):
    """Two-storey hotel wing behind, half hidden from the street."""
    b4 = (11.2, 18.2, 14., 24.5); e = Z(-1.9); P = box(*b4)
    for i in range(4):
        a, b = P[i], P[(i+1) % 4]; w = edge(s, a, b, 400+i*7); l = math.dist(a, b); q = [] if i == 0 else [(c, .4, Z(-3.2), Z(-2.35)) for c in np.arange(1.6, l-.8, 2.4)]; clap(w, 0, l, F1-.1, e, MN, SH, [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in q]); [sash(w, *k, W) for k in q]
    hip(s, b4, e, e+1.9, 'y', 'millstone_roof', W, .45, W); prism(s, box(15.6, 16.3, 17, 17.7), e+.8, e+2.9, 'millstone_chimney', .2, 'dark')


def number_one(s):
    n = 4; g = lambda x: G(x, -.6)
    for i in range(n):
        a, b = ONE[i], ONE[(i+1) % 4]; w = edge(s, a, b, 500+i*11); l = math.dist(a, b); u0, u1 = Z(-4.0), Z(-2.45)
        if i == 0:
            x = lambda u: u-11.49; B = [(.35, 3.75), (4.05, 7.35), (7.65, 11.1)]; h0 = Z(-5.35); ups = [(1.4, .42), (3.9, .42), (7.2, .42), (9.9, .42)]; cut(w, 0, l, 0, T1, [(p, q, g(x((p+q)/2))+.02, h0+.75) for p, q in B]+[(c-h, c+h, u0, u1) for c, h in ups], BR, .22); [sash(w, c, h, u0, u1, FR, 0, .2, 0, sill='millstone_stone') for c, h in ups]
            for j, (p, q) in enumerate(B):
                f = g(x((p+q)/2))+.02; w.box(p, q, h0, h0+.75, -.2, -.02, 'millstone_stone', 'fb', **K)
                if j == 1: pane(w, p, p+1.1, f+.4, h0, FR, -.14); door(w, p+1.15, p+2.1, f, h0-.0, FR, -.5, .12); w.box(p+1.1, p+1.15, f, h0, -.5, -.1, FR, 'flr', **K); w.side(p+2.15, f, h0, -.5, -.1, FR, False, **K); pane(w, p+2.15, q, f+.4, h0, FR, -.14); w.box(p, p+1.1, f, f+.4, -.2, -.12, FR, 'ft', **K); w.box(p+2.15, q, f, f+.4, -.2, -.12, FR, 'ft', **K)
                elif j == 0: pane(w, p, q, f+.45, h0, FR, -.14, n=2); w.box(p, q, f, f+.45, -.2, -.12, FR, 'ft', **K)
                else:
                    k = f+1.05; w.box(p, q, f, k, -.2, -.1, W, 'ft', **K); pane(w, p, q, k, h0, FR, -.14, n=2); m = (p+q)/2
                    for t0, t1 in ((p+.15, m), (q-.15, m)): v = [w.pt(t0-.09, k-.06, -.09), w.pt(t0+.09, k-.06, -.09), w.pt(t1+.09, f+.08, -.09), w.pt(t1-.09, f+.08, -.09)]; s.quad(v if np.dot(np.cross(v[1]-v[0], v[2]-v[0]), w.n) > 0 else v[::-1], 'millstone_slat', **K)
        else:
            m = 'millstone_paint' if i == 1 else BR; q = [] if i == 1 else [(c, .42) for c in np.arange(1.6, l-1, 2.6)]; cut(w, 0, l, 0, T1, [(c-h, c+h, u0, u1) for c, h in q]+([(c-h, c+h, Z(-7.2), Z(-5.7)) for c, h in q] if i == 3 else []), m, .2); [sash(w, c, h, u0, u1, FR, 0, .2, 0, sill='millstone_stone') for c, h in q]; i == 3 and [sash(w, c, h, Z(-7.2), Z(-5.7), FR, 0, .2, 0, sill='millstone_stone') for c, h in q]
        w.box(-.03, l+.03, T1, T1+.1, -.3, .06, 'millstone_edge', 'flrtb', **K)
    flat_roof(s, ONE, T1-.02)


def build(s): shops(s); upper(s); wing(s); number_one(s)


PAVE = 1
TINT = {'millstone_mint': '9fb7a9', 'millstone_shade': '84998d', 'millstone_white': 'd2d3cd', 'millstone_tan': 'a3957b', 'millstone_tanshade': '85795f', 'millstone_brick': '6f5038', 'millstone_frame': '2a2524', 'millstone_edge': '4a3427', 'millstone_slat': '7a5636', 'millstone_stone': '8f8a80', 'millstone_paint': '9a8a5c', 'millstone_roof': '5c6a62', 'millstone_chimney': '84503f'}
PAINT = {'millstone_brick': ('common', 4.0, .9, .7), 'millstone_chimney': ('common', 4.0, .9, .7)}
SITE = dict(id='osm-way-1058403152', also=['osm-way-1058403153'], name='The Millstone Block', origin=P0, deg=DEG, base=BASE, build=build, seed=1827, solids=[(F1, LOW), (T1, ONE), (TOP+.4, UP), (Z(-1.), box(11.2, 18.2, 14., 24.5))], forecourt=[(-12, -5.5), (24.5, -5.5), (24.5, 27), (22.7, 27), (22.7, .1), (-12, .6)])
