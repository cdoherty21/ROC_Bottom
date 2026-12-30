"""Legacy Tower, the former Bausch & Lomb Place (1995, Fox & Fowle): twenty storeys of reddish granite stepping up to a folded silver roof with a lantern and spire.

Outline: OSM way 108356306 (ODbL). Steps in plan and height: USGS LiDAR. Fronts, corners, roof and the glass hall read by eye off two photographs on Wikimedia Commons and an aerial photograph on the
owner's site (Buckingham Properties); no photo pixels are used. Heights of the four shoulders are read from the photographs to about one storey. The walls of the low wings toward Stone Street, the
back and the inside of the curved arcade are estimates.
Building frame: origin at the west corner, x and y along the tower's own sides, z from the sidewalk on the west.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof, up
from deco import prism
from village import lights
import terrain

ORG = (-849.238, 231.123); DEG = 15.38
MAP = [(-849.238, 231.123), (-840.407, 198.988), (-829.49, 201.961), (-815.331, 201.087), (-807.934, 196.61), (-801.921, 190.008), (-796.949, 181.372), (-789.031, 152.566), (-759.809, 160.528), (-771.982, 204.818), (-768.173, 205.855), (-778.978, 245.178), (-785.208, 243.482), (-786.773, 249.178), (-792.453, 247.631), (-793.469, 251.331), (-830.013, 241.364), (-828.733, 236.71)]
_c, _s = math.cos(math.radians(DEG)), math.sin(math.radians(DEG)); O = [((x-ORG[0])*_c+(y-ORG[1])*_s, -(x-ORG[0])*_s+(y-ORG[1])*_c) for x, y in MAP]; BASE = 11.7
G, GD, DK, FR, RF, WH, GH = ('legacy_'+n for n in ('granite', 'band', 'dark', 'frame', 'roof', 'white', 'mullion'))
TINT = {G: '7b5447', GD: '69453a', DK: '1f2326', FR: '3a3e41', RF: 'aeb4b8', WH: 'c6c9ca', GH: '8fa39a'}
PAINT = {G: ('pale', [.86, .55, .45], .75, .7), GD: ('pale', [.7, .44, .36], .75, .7)}
ROUGH = {DK: .3, FR: .45, RF: .35, WH: .5, GH: .5}
F, T = 4.0, 90.0; Z = lambda k: T-F*k                                  # floors counted down from the top of the walls
SH = (29.5, 68.5, -43., -3.)                                           # the shaft: x0, x1, y0, y1
STEP = {'w': ((23.6, 29.5, -38., -1.), 52.), 's': ((35.6, 71.4, -48., -43.), 66.), 'e': ((68.5, 71.5, -45.4, -4.6), 64.), 'n': ((24., 64.9, -3., 4.9), 64.)}


def bays(L, edge_=1.9):
    """Windows in pairs across a granite face: centres."""
    n = max(1, round((L-2*edge_)/7.8)); e = (L-2*edge_)/n; return [edge_+(i+.5)*e+g*min(1.75, e*.225) for i in range(n) for g in (-1, 1)]


def granite(w, a, b, z0, z1, d=0.):
    """Granite face from z0 up to z1 with windows on every whole floor."""
    L = b-a; X = [a+c for c in bays(L)]; h = min(1.3, L/len(X)/2-.35); k = 0; top = z1
    w.face(a, b, z1-1.3, z1, d, G, **Q); z = z1-1.3
    while z-F > z0: cells(w, a, b, z-F, z, G, [(c, h, z-F+.95, z-.45, 0) for c in X], d, .22); [pane(w, c, h, z-F+.95, z-.45, d) for c in X]; z -= F
    if z > z0+.01: w.face(a, b, z0, z, d, G, **Q)


def pane(w, c, h, lo, hi, d):
    e = w.s.lite; sc.glass(w, c-h, c+h, lo, hi, d-.18, 0, (c-h-1., lo-.95), float(sc.rng.choice([0, 0, .2, .4])), None); w.box(c-h, c+h, lo+(hi-lo)*.68-.04, lo+(hi-lo)*.68+.04, d-.18, d-.1, FR, 'ftb', dens=.25); w.box(c-.035, c+.035, lo, hi, d-.18, d-.11, FR, 'flr', dens=.25)


def ribbon(w, a, b, z0, z1, d):
    """Glass corner: dark bands of window between granite bands."""
    z = z1; w.face(a, b, z1-1.1, z1, d, G, **Q); z -= 1.1
    while z-F > z0: sc.glass(w, a, b, z-2.75, z, d-.06, 0, (a-1, z-3.7), .15, None); w.box(a, b, z-1.02, z-.94, d-.06, d+.02, WH, 'ftb', dens=.25); w.face(a, b, z-F, z-2.75, d, G, **Q); w.box(a, b, z-2.8, z-2.7, d-.06, d+.05, FR, 'ftb', dens=.25); z -= F
    if z > z0: w.face(a, b, z0, z, d, G, **Q)


def cap(w, L, z, d=0.): w.box(0, L, z-.05, z+.25, -.5+d, d+.18, GD, 'flrtb', **K); w.box(0, L, z-1.35, z-1.2, d, d+.08, GD, 'flrtb', **K)


def shaft(s):
    """Square shaft: granite in the middle of each side, glass corners set in."""
    x0, x1, y0, y1 = SH; c = 5.2; q = 1.3; low = dict(w=52., s=66., e=64., n=64.)
    for key, a, b in (('s', (x0, y0), (x1, y0)), ('e', (x1, y0), (x1, y1)), ('n', (x1, y1), (x0, y1)), ('w', (x0, y1), (x0, y0))):
        w = edge(s, a, b, ord(key)); L = math.dist(a, b); z = low[key]-6; granite(w, c, L-c, z, T); w.face(c, L-c, 11.5, z, 0, G, **Q); w.box(c, L-c, T-.05, T+.25, -.5, .18, GD, 'flrtb', **K); w.box(c, L-c, T-1.35, T-1.2, 0, .08, GD, 'flrtb', **K)
        for u, r in ((c, False), (L-c, True)): w.side(u, 12., T, -q, 0, G, r, **K)
        for u0, u1 in ((q, c), (L-c, L-q)): ribbon(w, u0, u1, 12.4, T-4., -q); w.box(u0-(q if u0 < c else 0), u1+(q if u1 > L-c else 0), T-4.05, T-3.8, -q-.4, -q+.15, GD, 'flrtb', **K)
    for X, Y in (((x0+q, x0+c), (y0+q, y0+c)), ((x1-c, x1-q), (y0+q, y0+c)), ((x1-c, x1-q), (y1-c, y1-q)), ((x0+q, x0+c), (y1-c, y1-q))): s.quad([(X[0], Y[0], T-3.9), (X[1], Y[0], T-3.9), (X[1], Y[1], T-3.9), (X[0], Y[1], T-3.9)], 'roof', dens=.4)
    i = [(x0+c, y0+c), (x1-c, y0+c), (x1-c, y1-c), (x0+c, y1-c)]
    for X, Y, sx, sy in ((x0+c, y0+c, -1, -1), (x1-c, y0+c, 1, -1), (x1-c, y1-c, 1, 1), (x0+c, y1-c, -1, 1)):
        for a, b in (((X, Y), (X+sx*c, Y)), ((X, Y), (X, Y+sy*c))):
            p, r = (a, b) if (b[0]-a[0])*(-sy if a[1] == b[1] else 0)+(b[1]-a[1])*(sx if a[0] == b[0] else 0) > 0 else (b, a); w = edge(s, p, r, 1); w.face(0, c, T-4., T+.6, 0, G, **Q)
        a, b = sorted((X, X+sx*c)); e, f = sorted((Y, Y+sy*c)); s.quad([(a, f, T+.55), (b, f, T+.55), (b, e, T+.55), (a, e, T+.55)], GD, **K)
    flat_roof(s, i, T, 'roof')


def folded(s, cx, cy, h, zk, zg, zc, roof, wall, trim, grid=0):
    """Roof of four diamond panels over a square: low at the corners, gables in the middle of each side, highest in the centre."""
    Cc = (cx, cy, zc); S4 = [(1, 0), (0, 1), (-1, 0), (0, -1)]
    for i, (ux, uy) in enumerate(S4):
        vx, vy = S4[(i+1) % 4]; g1, g2, k = (cx+ux*h, cy+uy*h, zg), (cx+vx*h, cy+vy*h, zg), (cx+(ux+vx)*h, cy+(uy+vy)*h, zk); up(s, [Cc, g1, k, g2], roof, dens=.12)
        M = np.array([Cc, g1, k, g2], float)
        for j in range(1, grid):
            t = j/grid
            for a, b, c, d in ((M[0], M[1], M[3], M[2]), (M[0], M[3], M[1], M[2])): p, q = a+(b-a)*t, c+(d-c)*t; tube(s, [p+[0, 0, .06], q+[0, 0, .06]], .09, trim, 4)
        o = np.array(S4[i]); t = np.array([-o[1], o[0]]); a, b = np.array([cx, cy])+o*h-t*h, np.array([cx, cy])+o*h+t*h; w = edge(s, tuple(a), tuple(b), i); l = 2*h                         # gable wall and its silver edge
        s.quad([w.pt(0, zk, -.4), w.pt(l, zk, -.4), w.pt(h, zg-.3, -.4), w.pt(h, zg-.3, -.4)], wall, **K); w.face(0, l, zk-.7, zk, -.4, wall, **K)
        for g in (0, 1):
            e = lambda z, d: [w.pt(g*l, zk+z, d), w.pt(h, zg+z, d)]; (p0, p1), (r0, r1) = e(.15, .25), e(-1.0, .25); q = [r0, r1, p1, p0]; s.quad(q if g == 0 else q[::-1], trim, **K); (m0, m1) = e(.15, -.5); up(s, [p0, p1, m1, m0], trim, **K); (n0, n1) = e(-1.0, -.4); q = [n0, n1, r1, r0]; s.quad(q if g == 0 else q[::-1], trim, **K)


def lantern(s, cx, cy, z, h, r=2.9):
    """White lattice box with a pyramid cap and a spire."""
    o = [(cx-r, cy-r), (cx+r, cy-r), (cx+r, cy+r), (cx-r, cy+r)]
    for i in range(4):
        w = edge(s, o[i], o[(i+1) % 4], i); l = 2*r; w.face(0, l, z-2.6, z, 0, WH, **K); sc.glass(w, 0, l, z, z+h, -.3, 0, (-1, z-1), 0, 1); [w.box(j*l/5-.13, j*l/5+.13, z, z+h, -.2, .02, WH, 'flr', dens=.2) for j in range(6)]; [w.box(0, l, z+j*h/3-.12, z+j*h/3+.12, -.2, .02, WH, 'ftb', dens=.2) for j in range(4)]; s.quad([w.pt(-.3, z+h, .3), w.pt(l+.3, z+h, .3), (cx, cy, z+h+r*.75), (cx, cy, z+h+r*.75)], RF, **K)
    tube(s, [(cx, cy, z+h+r*.7), (cx, cy, z+h+r*.7+6.5)], .22, WH, 6, .04)


def podium(s):
    """Low granite wings with the curved arcade toward South Avenue."""
    z = 12.7; n = 8
    for i in list(range(0, 6))+[17, 16]:
        a, b = O[i], O[(i+1) % 18]; w = edge(s, a, b, i*3); L = math.dist(a, b); g = -1.6
        if i in (3, 4):                                                   # the curve: one wide opening in a plain granite wall
            it = [(L/2, L/2-.35, .1, 8.2, 0)]; cells(w, 0, L, g, z, G, it, 0, .9); [lights(w, c-h, c+h, lo, hi, -.75, FR, None, 4, .55, 3., .1) for c, h, lo, hi, _ in it]
        elif i in (2, 5): w.face(0, L, g, z, 0, G, **Q); [w.box(0, L, y, y+.12, 0, .06, GD, 'flrtb', **K) for y in (2.4, 7.8)]
        elif L > 4: X = bays(L, 1.2); cells(w, 0, L, g, 5.2, G, [(c, 1.25, .8, 3.9, 0) for c in X], 0, .3); [lights(w, c-1.25, c+1.25, .8, 3.9, -.2, FR, None, 2, .7, 2., .07) for c in X]; cells(w, 0, L, 5.2, z, G, [(c, 1.25, 6.6, 9.4, 0) for c in X], 0, .25); [pane(w, c, 1.25, 6.6, 9.4, 0) for c in X]
        else: w.face(0, L, g, z, 0, G, **Q)
        for y in (5.0, 10.6): w.box(0, L, y, y+.22, 0, .1, GD, 'flrtb', **K)
        cap(w, L, z)
    flat_roof(s, [O[0], O[1], O[2], O[3], O[4], O[5], O[6], (38., -44.), (30., -20.), (24., 0.1), O[17]], z, 'roof'); flat_roof(s, [O[6], (O[6][0], -45.2), (38., -44.)], z, 'roof')


def hall(s):
    """Glass winter garden south of the tower: a gabled passage and a square hall under a small copy of the tower's roof."""
    x0, x1 = O[7][0], O[8][0]; y0, y1 = O[7][1], -48.; z = 7.6; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in (3, 0, 1):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, i*3); L = math.dist(a, b); n = round(L/1.9); w.box(-.1, L+.1, -1.6, .5, -.3, .1, G, 'ft', **K); lights(w, 0, L, .5, z, 0, GH, WH, n, .55, 5., .08); w.box(0, L, z, z+.35, -.3, .15, WH, 'flrtb', **K); [w.box(0, L, y-.05, y+.05, -.06, .04, WH, 'ftb', dens=.2) for y in (2.8, 6.1)]
    cx, cy, h = (x0+x1)/2, y0+15.1, 15.; folded(s, cx, cy, h, z+.3, z+6.6, z+12.6, RF, GH, WH, 6); lantern(s, cx, cy, z+12.2, 2., 1.5)
    ya = cy+h; zr = z+5.; m = (x0+x1)/2
    for g, x in ((1, x0), (-1, x1)): up(s, [(x, ya, z+.35), (x, y1, z+.35), (m, y1, zr), (m, ya, zr)], RF, dens=.15); [tube(s, [(x, y, z+.4), (m, y, zr+.06)], .08, WH, 4) for y in np.linspace(ya+.3, y1-.3, 8)]


def build(s):
    shaft(s); podium(s); hall(s)
    for key, ((x0, x1, y0, y1), z) in STEP.items():                       # the four shoulders
        o = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; out = dict(s=0, e=1, n=2, w=3)[key]
        for i in range(4):
            w = edge(s, o[i], o[(i+1) % 4], i+ord(key)); L = math.dist(o[i], o[(i+1) % 4]); g = 11.5 if key == 'w' else -1.6
            if i == out: granite(w, 0, L, g, z)
            else: w.face(0, L, g, z, 0, G, **Q)
            cap(w, L, z)
        s.quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], 'roof', dens=.4)
    cx, cy = (SH[0]+SH[1])/2, (SH[2]+SH[3])/2; folded(s, cx, cy, 18.6, T+.6, T+8.6, T+16.6, RF, G, WH, 7); lantern(s, cx, cy, T+16.2, 4.)


x0, x1, y0, y1 = SH
PAVE = 8
SITE = dict(id='osm-way-108356306', name='Legacy Tower', origin=ORG, deg=DEG, base=BASE, build=build, seed=1995,
            solids=[(T, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)])]+[(z, [(a, c), (b, c), (b, d), (a, d)]) for (a, b, c, d), z in STEP.values()]+[(12.7, [O[0], O[1], O[2], O[3], O[4], O[5], O[6], (38., -44.), (30., -20.), (24., .1), O[17]]), (14., [(O[7][0], O[7][1]), (O[8][0], O[8][1]), (O[8][0], -48.), (O[7][0], -48.)])])
