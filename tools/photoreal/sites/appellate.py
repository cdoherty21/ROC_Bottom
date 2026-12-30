"""M. Dolores Denman Courthouse, 50 East Avenue (Appellate Division, Fourth Department), with the Cutler Building of 1896 joined to it on the west.

Outline: OSM way 108356302, both buildings together (ODbL). Heights: USGS LiDAR (wings 12.9 m, corner 16.1 m, Cutler Building 26.8 m, its tower 37 m and more). Courthouse corner and both wings read by eye off photographs on
Wikimedia Commons (2024) and courthouses.co; the Cutler Building off the same photographs, where its front is seen at a steep angle, so its window spacing is an estimate; no photo pixels are used. The rear is an estimate.
Building frame: origin at the west end of the East Avenue front, x along it toward Chestnut Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-579.411, 507.835), (-521.603, 485.594), (-510.956, 490.922), (-499.614, 518.839), (-499.262, 530.144), (-507.897, 561.295), (-562.912, 546.909)]; O = local(P, P[0], P[1]); BASE = 12.4
B, ST, FR, OB, RB, TR, CU, TL, IR = ('appellate_'+n for n in ('brick', 'stone', 'frame', 'oldbrick', 'sidebrick', 'oldtrim', 'copper', 'tile', 'iron'))
TINT = {B: '7c5f49', ST: 'b0a898', FR: '2f3335', OB: '5a4436', RB: '7a4433', TR: '7a7262', CU: '3f7a66', TL: '5e3028', IR: '232527'}
PAINT = {B: ('common', 4.3, .85, .7), ST: ('pale', [1.16, 1.1, .99], .8, .7), OB: ('common', 4.0, .88, 1), RB: ('common', 4.3, .9, 1), TR: ('pale', [.84, .78, .66], .85, 1)}
ROUGH = {FR: .4, CU: .7, TL: .8, IR: .5}
G = -.7; ZW, ZC, ZO = 12.9, 16.3, 26.8; X = 34.6


def bay(w, c, h, solid=False):
    """Wide window below, stone lintel, round-headed window above."""
    r = h-.35; cells(w, c-h-.5, c+h+.5, 7.1, ZW, B, [(c, r, 7.35, 8.0, 1)], 0, .35); sc.glass(w, c-r, c+r, 7.35, 8.+r, -.3, 0, (c-r-1, 6.4), .1, None); hood(w, curve(c, 8., r, 1), curve(c, 8., r+.28, 1), .06, 0, B)
    [w.box(c+g*r/3-.04, c+g*r/3+.04, 7.35, 8.+r*.94, -.3, -.2, FR, 'flr', dens=.2) for g in (-1, 1)]; w.box(c-r, c+r, 8.2, 8.3, -.3, -.2, FR, 'ftb', dens=.2); w.box(c-.16, c+.16, 8.+r+.1, 8.+r+.75, 0, .16, ST, 'flrtb', **K)
    if solid: w.face(c-h, c+h, .9, 4.6, -.35, B, **Q); lights(w, c-h, c+h, 4.6, 5.9, -.3, FR, None, 4, None, 2., .08); lights(w, c-h, c-h+.9, .9, 4.6, -.3, FR, None, 1, .5, 2., .08)
    else: lights(w, c-h, c+h, .9, 5.9, -.3, FR, None, 4, .72, 3., .09)
    w.side(c-h, .9, 5.9, -.35, 0, ST, True, **K); w.side(c+h, .9, 5.9, -.35, 0, ST, False, **K)


def wing(w, L, n, solid, text=None, m0=.4, m1=.4):
    e = (L-m0-m1)/n; h = min(2.7, e/2-.55); C = [m0+(i+.5)*e for i in range(n)]
    w.face(0, L, G, .9, .06, ST, **K); w.box(0, L, .85, .95, 0, .1, ST, 'flrt', **K); w.box(0, L, 5.9, 7.1, -.36, .1, ST, 'flrtb', **K); w.box(-.02, L+.02, 7.0, 7.2, 0, .18, ST, 'flrtb', **K); U = [0]+[v for c in C for v in (c-h, c+h)]+[L]
    for a, b in zip(U[::2], U[1::2]): w.face(a, b, .9, 5.9, .05, ST, **K); [w.side(u, .9, 5.9, 0, .05, ST, g, **K) for u, g in ((a, False), (b, True))]
    V = [0]+[v for c in C for v in (c-h-.5, c+h+.5)]+[L]; [w.face(a, b, 7.1, ZW, 0, B, **Q) for a, b in zip(V[::2], V[1::2]) if b-a > .02]; [bay(w, c, h, solid) for c in C]
    w.box(-.05, L+.05, ZW-.75, ZW-.55, 0, .08, B, 'flrtb', **K); w.box(-.08, L+.08, ZW-.25, ZW+.1, -.4, .16, ST, 'flrtb', **K); text is not None and w.sign('court', C[text], 6.5, .12, 5.2, .42)


def corner(s):
    """Entrance across the corner under one great arch."""
    p, q = O[1], O[2]; w = edge(s, p, q, 5); L = math.dist(p, q); m = L/2; r = 4.55; zs = 9.6; j = r+.62
    w.face(0, m-j, G, 9.6, .15, B, **Q); w.face(m+j, L, G, 9.6, .15, B, **Q); cells(w, 0, L, 9.55, ZC, B, [(m, j, 9.56, 9.6, 1)], .15, .3); [w.box(a, b, 6.3, 7.5, .15, .3, ST, 'flrtb', **K) for a, b in ((0, m-j), (m+j, L))]
    [w.box(m+g*(r+.31)-.31, m+g*(r+.31)+.31, G, zs, -.96, .28, ST, 'flr', **K) for g in (-1, 1)]; hood(w, curve(m, zs, r, 1, 10), curve(m, zs, j, 1, 10), .28, -.5, ST); w.box(m-.3, m+.3, zs+j-.35, zs+j+.75, .15, .5, ST, 'flrtb', **K)
    w.box(m-r, m+r, 8., 9.6, -.96, -.1, ST, 'ftb', **K); sc.glass(w, m-r, m+r, 9.6, zs+r, -.42, 0, (m-r-1, 8), .1, None); [w.box(m+x-.045, m+x+.045, 9.6, zs+math.sqrt(max(0, r*r-x*x)), -.42, -.3, FR, 'flr', dens=.2) for x in (-2.3, 0, 2.3)]
    for k in (.45,): c = curve(m, zs, r*k, 1); [tube(s, [w.pt(a[0], a[1], -.36), w.pt(b[0], b[1], -.36)], .05, FR, 4) for a, b in zip(c, c[1:])]
    lights(w, m-r, m+r, .5, 8., -.95, FR, None, 6, .5, 4., .1); w.face(m-r, m+r, G, .5, -.95, ST, **K); w.box(m-1.7, m+1.7, 3.4, 4.3, -.95, .15, 'steel', 'flrtb', **K); lights(w, m-1.6, m+1.6, .5, 3.4, -.7, IR, None, 4, None, 2., .1)
    for g in (-1, 1): x, y, _ = w.pt(m+g*3.35, 0, -.35); lathe(s, (x, y, .5), [(.52, 0), (.52, .25), (.42, .4), (.36, .6), (.33, 6.8), (.42, 7.0), (.5, 7.2), (.5, 7.5)], ST, 16); w.box(m+g*(j+.55)-.12, m+g*(j+.55)+.12, 7.8, 9.2, .15, .35, 'steel', 'flrtb', **K)
    for k in range(3): w.box(m-r-.9, m+r+.9, G, .5-.17*k, -.9, .5+.36*k, ST, 'flrt', **K)
    [tube(s, [w.pt(m+g*1.75, G, 1.9), w.pt(m+g*1.75, 12.8, 1.9)], .06, 'steel', 8) for g in (-1, 1)]
    w.sign('state', m, 9.15, -.08, 5.6, .42); w.sign('name', m, 8.5, -.08, 7.6, .5); w.box(-.1, L+.1, ZC-.75, ZC-.55, .15, .24, B, 'flrtb', **K); w.box(-.1, L+.1, ZC-.2, ZC+.1, -.4, .32, ST, 'flrtb', **K)
    u = np.array(q)-np.array(p); u = u/np.linalg.norm(u); n = np.array([-u[1], u[0]]); a, b = np.array(p), np.array(q); D = 9.; R = [tuple(a), tuple(b), tuple(b+n*D), tuple(a+n*D)]
    for i in (1, 2, 3): v = edge(s, R[i], R[(i+1) % 4], 8+i); l = math.dist(R[i], R[(i+1) % 4]); v.face(0, l, ZW-.3, ZC, 0, B, **Q); v.box(0, l, ZC-.2, ZC+.1, -.4, .1, ST, 'flrtb', **K)
    flat_roof(s, R, ZC-.15, 'roof'); return R


def cutler(s):
    w = edge(s, (0, 0), (X, 0), 21); n = 9; e = X/n; C = [(i+.5)*e for i in range(n)]; f = 3.75
    cells(w, 0, X, G, 4.6, OB, [(c, 1.5, .5, 3.7, 0) for c in C], 0, .4); [lights(w, c-1.5, c+1.5, .5, 3.7, -.3, IR, None, 3, .75, 2., .09) for c in C]; w.box(0, X, 4.4, 4.75, 0, .25, TR, 'flrtb', **K)
    for k in range(5):
        z = 4.75+k*f; W = [c+g*.72 for c in C for g in (-1, 1)]; cells(w, 0, X, z, z+f, OB, [(c, .52, z+.95, z+2.95, 0) for c in W], 0, .28)
        for c in W: sc.sash(w, c-.52, c+.52, z+.95, z+2.95, -.16, (c-1.3, z+.1), True, float(sc.rng.choice([0, .3, .5])), None, .06, FR)
        [w.box(c-1.4, c+1.4, z+.78, z+.95, 0, .12, TR, 'flrtb', **K) for c in C]
    z = 4.75+5*f; w.face(0, X, z, 25.2, 0, OB, **Q); w.extrude(0, X, [(0, 25.0), (.2, 25.1), (.25, 25.7), (.7, 26.1), (.95, 26.2), (1., 26.7), (-.3, 26.85)], CU, 0, 0, **K); [w.box(u-.12, u+.12, 25.5, 26.15, 0, .7, CU, 'flrb', dens=.3) for u in np.arange(.5, X, .95)]
    # red brick side over the courthouse roof, stepped parapet
    v = edge(s, (X, 0), (X, 42.), 25); l = 42.; W = [(9., 21.), (13., 21.), (9., 17.2)]; v.face(0, l, ZW-.4, 16.8, 0, RB, **Q); cells(v, 0, l, 16.8, 20.6, RB, [(9., .6, 17.2, 19.1, 0)], 0, .25); cells(v, 0, l, 20.6, 26., RB, [(9., .6, 21., 22.9, 0), (13., .6, 21., 22.9, 0)], 0, .25); [sc.sash(v, c-.6, c+.6, lo, lo+1.9, -.15, (c-1.3, lo-.8), True, .3, None, .06, FR) for c, lo in W]
    for a, b, t in ((0, 3., 27.4), (3., 9., 26.6), (9., 12., 27.2), (12., 30., 26.4), (30., 33., 27.), (33., l, 26.4)): v.box(a, b, 26., t, -.35, 0, RB, 'flrt', **K); v.box(a, b, t, t+.1, -.4, .06, TR, 'flrtb', **K)
    v = edge(s, (X, 42.), O[6], 27); v.face(0, math.dist((X, 42.), O[6]), G, 26., 0, RB, **Q); v = edge(s, O[6], O[0], 29); v.face(0, math.dist(O[6], O[0]), G, 26.4, 0, RB, **Q); flat_roof(s, [(0, 0), (X, 0), (X, 42.), O[6]], 25.9, 'roof')
    # tower with a wide eave and a green eight-sided lantern
    x0, x1, y0, y1 = 11.8, 20.2, 2.2, 10.6; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; T = 35.2
    for i in range(4):
        q = edge(s, R[i], R[(i+1) % 4], 31+i); L = 8.4; cells(q, 0, L, 25.8, T, OB, [(2.4, .95, 29.4, 32.2, 1), (6., .95, 29.4, 32.2, 1)], 0, .5); [q.face(c-1., c+1., 29.3, 33.3, -.5, IR, **K) for c in (2.4, 6.)]; [hood(q, curve(c, 32.2, .95, 1), curve(c, 32.2, 1.25, 1), .1, 0, TR) for c in (2.4, 6.)]; q.box(-.1, L+.1, 28.9, 29.15, 0, .15, TR, 'flrtb', **K); q.extrude(0, L, [(0, T-.5), (.25, T-.4), (1.5, T-.05)], CU, 1, 1, **K); q.extrude(0, L, [(1.5, T-.05), (1.55, T+.1), (-2., T+1.5)], TL, 1, 1, **K); [q.box(c-.1, c+.1, T-.35, T-.05, 0, 1.3, CU, 'flrb', dens=.3) for c in np.arange(.4, L, .95)]
    cx, cy = (x0+x1)/2, (y0+y1)/2; ring = lambda r, z: [(cx+r*math.cos(math.pi/8+i*math.pi/4), cy+r*math.sin(math.pi/8+i*math.pi/4), z) for i in range(8)]; o = ring(2.3, 0); s.quad([(cx-2.3, cy-2.3, T+1.5), (cx+2.3, cy-2.3, T+1.5), (cx+2.3, cy+2.3, T+1.5), (cx-2.3, cy+2.3, T+1.5)], TL, **K)
    for i in range(8):
        a, b = o[i][:2], o[(i+1) % 8][:2]; q = edge(s, a, b, 41+i); L = math.dist(a, b); cells(q, 0, L, T+1.3, 40.9, CU, [(L/2, .5, T+2.4, T+4.2, 1)], 0, .3); q.face(L/2-.55, L/2+.55, T+2.3, T+4.8, -.3, IR, **K); q.box(-.06, L+.06, 40.6, 40.95, 0, .3, CU, 'flrtb', **K)
    A, Z = ring(2.75, 40.9), ring(.12, 42.9); [s.quad([A[i], A[(i+1) % 8], Z[(i+1) % 8], Z[i]], TL, **K) for i in range(8)]; tube(s, [(cx, cy, 42.8), (cx, cy, 50.)], .07, 'steel', 6, .03)


def build(s):
    cutler(s); corner(s); w = edge(s, (X, 0), O[1], 51); wing(w, math.dist((X, 0), O[1]), 3, False, 2)
    for i, n in ((2, 5), (3, 2), (4, 5)): w = edge(s, O[i], O[i+1], 53+i); wing(w, math.dist(O[i], O[i+1]), n, True, 0 if i == 2 else None)
    w = edge(s, O[5], O[6], 61); w.face(0, math.dist(O[5], O[6]), G, ZW, 0, B, **Q); w.box(0, math.dist(O[5], O[6]), ZW-.2, ZW+.1, -.4, .1, ST, 'flrt', **K); flat_roof(s, [(X, 0), O[1], O[2], O[3], O[4], O[5], O[6], (X-.1, 42.)], ZW-.2, 'roof')


SITE = dict(id='osm-way-108356302', name='M. Dolores Denman Courthouse', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=50, solids=[(ZW, O), (26.6, [(0, 0), (X, 0), (X, 42.), O[6]]), (37., [(11.8, 2.2), (20.2, 2.2), (20.2, 10.6), (11.8, 10.6)])])
