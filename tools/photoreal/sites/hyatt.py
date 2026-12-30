"""Hyatt Regency Rochester, 125 East Main Street (1992): white panelled hotel tower on a buff stone base, with a covered drive, a glass stair and a ballroom over it.

Outline: OSM way 108359923 (ODbL). Heights: USGS LiDAR (base 17.5 m, tower 71.4 m, core 74.5 m, penthouse 81.3 m). Fronts read by eye off a photograph on Wikimedia Commons and a photograph on
the state tourism site; no photo pixels are used. The west side repeats the east side; the back of the base, the inside of the drive and exact panel sizes are estimates. The skyway is not part of this model.
Building frame: origin at the east end of the Main Street front, x west along it, y into the block, z from the sidewalk.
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
from deco import prism
from village import lights, frame_of

P = [(-961.769, 440.253), (-1017.174, 424.627), (-1004.447, 379.674), (-948.504, 396.063)]; O = local(P, P[0], P[1]); BASE = 8.5
W, TP, B, FR, WH, IR, CL = ('hyatt_'+n for n in ('panel', 'taupe', 'stone', 'frame', 'white', 'iron', 'column'))
TINT = {W: 'a9adae', TP: '7d756f', B: '8f7a62', FR: '55585a', WH: 'c2c4c4', IR: '26282a', CL: '9a9c9c'}
PAINT = {W: ('pale', [1.1, 1.09, 1.05], .6, .7), TP: ('pale', [.74, .69, .655], .6, .7), B: ('pale', [1.2, 1.02, .82], .85, 1)}
ROUGH = {FR: .4, WH: .5, IR: .5, CL: .6}
L = O[1][0]; Y = O[2][1]; ZB = 17.5; F = 2.98; NF = 18
TX0, TX1, TY0, TY1 = 29.2, L-.2, .3, 33.; CY0, CY1 = 5.2, 27.4; TA, TC = 71.4, 74.6; SX0, SX1 = 41.2, 44.2           # tower, taller core, dark slot in the front


def grid(w, a, b, C, z0, z1, h=.8, mat=W, d=0.):
    """Panelled wall with one window for each room."""
    z = z0
    while z+F <= z1+.01: cells(w, a, b, z, z+F, mat, [(c, h, z+.85, z+2.35, 0) for c in C], d, .14); [room(w, c, h, z+.85, z+2.35, d) for c in C]; w.box(a, b, z-.03, z+.03, d, d+.02, FR, 'f', dens=.2); z += F
    if z < z1-.01: w.face(a, b, z, z1, d, mat, **Q)


def room(w, c, h, lo, hi, d):
    v = float(sc.rng.choice([.2, .4, .5, .6, .8])); sc.glass(w, c-h, c+h, lo, hi, d-.12, 0, (c-h-.8, lo-.8), v, None); w.box(c-.04, c+.04, lo, hi, d-.12, d-.05, FR, 'flr', dens=.25)


def blank(w, a, b, z0, z1, d=0., low=0):
    """Panelled wall without windows: taupe strips near the ends, taupe squares up the middle on every other floor."""
    w.face(a, b, z0, z1, d, W, **Q); m = (a+b)/2; l = b-a; [w.box(a, b, z-.03, z+.03, d, d+.02, FR, 'f', dens=.2) for z in np.arange(z0+F, z1-.3, F)]
    for g in (-1, 1): w.face(m+g*l*.36-.45, m+g*l*.36+.45, z0+F, z1-F-1.5, d+.015, TP, **K)
    for k in range(1+low, int((z1-z0)/F)-1, 2): w.face(m-.85, m+.85, z0+k*F, z0+(k+1)*F-.1, d+.015, TP, **K)


def tower(s):
    n = edge(s, (TX0, TY0), (TX1, TY0), 1); f = lambda x: x-TX0; a, b, c = f(SX0), f(SX1), TX1-TX0; z = ZB
    grid(n, 0, 2.6, [1.5], z, TA); blank(n, 2.6, a, z, TA); blank(n, b, c, z, TA-2.4, 0, 1)
    n.side(a, z, TA, -4.9, 0, W, True, **K); n.side(b, z, TA-2.4, -4.9, 0, W, False, **K); grid(n, a, b, [(a+b)/2], z, TA, .8, TP, -4.9)
    for u0, u1, t in ((0, a, TA), (b, c, TA-2.4)): n.box(u0, u1, t, t+.12, -.4, .06, WH, 'flrt', **K)
    s.quad([(TX0, TY0, TA), (SX0, TY0, TA), (SX0, CY0, TA), (TX0, CY0, TA)], 'roof', dens=.4); s.quad([(SX1, TY0, TA-2.4), (TX1, TY0, TA-2.4), (TX1, CY0, TA-2.4), (SX1, CY0, TA-2.4)], 'roof', dens=.4)
    for x, fl in ((TX0, 0), (TX1, 1)):                                    # sides with the rooms
        p, q = ((x, TY1), (x, TY0)) if not fl else ((x, TY0), (x, TY1)); w = edge(s, p, q, 5+fl); D = TY1-TY0; y = (lambda v: TY1-v) if not fl else (lambda v: v-TY0)
        t = TA if not fl else TA-2.4; u = sorted((y(TY0), y(CY0))); grid(w, *u, [sum(u)/2], z, t); u = sorted((y(CY1), y(TY1))); grid(w, *u, [sum(u)/2], z, TA)
        u = sorted((y(CY0), y(CY1))); e = (u[1]-u[0])/7; grid(w, *u, [u[0]+(i+.5)*e for i in range(7)], z, TC); w.box(*u, TC, TC+.12, -.4, .06, WH, 'flrt', **K)
    q = edge(s, (TX1, TY1), (TX0, TY1), 9); D = TX1-TX0; m = D/2; blank(q, 0, m-4., z, TA); blank(q, m+4., D, z, TA)
    r = edge(s, (TX0+m+4., TY1+1.3), (TX0+m-4., TY1+1.3), 11); grid(r, 0, 8., [2.1, 5.9], z, TC, .95, TP); r.side(0, z, TC, -1.3, 0, TP, False, **K); r.side(8., z, TC, -1.3, 0, TP, True, **K); s.quad([(TX0+m-4, CY1, TC), (TX0+m+4, CY1, TC), (TX0+m+4, TY1+1.3, TC), (TX0+m-4, TY1+1.3, TC)], 'roof', dens=.4)
    s.quad([(TX0, CY1, TA), (TX1, CY1, TA), (TX1, TY1, TA), (TX0, TY1, TA)], 'roof', dens=.4); [r.side(u, TA, TC, -7., -1.3, TP, g, **K) for u, g in ((0, False), (8., True))]
    for p, g in (((TX0, CY0), (TX1, CY0)), ((TX1, CY1), (TX0, CY1))): w = edge(s, p, g, 13); w.face(0, TX1-TX0, TA-2.4, TC, 0, W, **Q)
    flat_roof(s, [(TX0, CY0), (TX1, CY0), (TX1, CY1), (TX0, CY1)], TC, 'roof'); H = [(36., 9.5), (50., 9.5), (50., 24.5), (36., 24.5)]; prism(s, H, TC-.1, 81.3, W, .3, 'roof')
    for i in (0, 2): w = edge(s, H[i], H[i+1], 17); w.sign('roof', 7., 78.6, .1, 11.5, 2.7)


def base(s):
    w = edge(s, O[0], O[1], 21); g = -.5; D0, D1 = 3.2, 21.6; dep = 15.; zo = 6.6
    # ballroom front over the open drive
    w.face(0, D0, g, zo, 0, B, **Q); w.face(D1, 24.2, g, zo, 0, B, **Q); it = [(6.6+i*3.75, 1.62, 8.6, 15.2, 0) for i in range(4)]; cells(w, 0, 24.2, zo, ZB, B, it, 0, .35)
    for c, h, lo, hi, _ in it: lights(w, c-h, c+h, lo, hi, -.25, FR, None, 2, .72, 2., .09)
    [w.box(8.475+i*3.75-.2, 8.475+i*3.75+.2, 8.4, 15.4, 0, .22, CL, 'flrt', **K) for i in range(3)]; w.box(0, 24.2, ZB, ZB+.18, -.5, .1, IR, 'flrt', **K); w.box(D0, D1, zo-.02, zo+.45, -.1, .12, IR, 'flrtb', **K); w.sign('name', 21.35, 12.3, .12, 4.6, 1.15); w.sign('sub', 21.35, 11.2, .12, 4.6, .8)
    s.quad([(D0, dep, zo), (D1, dep, zo), (D1, .0, zo), (D0, .0, zo)], WH, **K); w.side(D0, g, zo, -dep, 0, B, True, **K); w.side(D1, g, zo, -dep, 0, B, False, **K)
    k = edge(s, (D0, dep), (D1, dep), 23); k.face(0, D1-D0, g, 3.2, 0, CL, **K); lights(k, 0, D1-D0, 3.2, 5.6, .02, FR, None, 9, None, 2.4, .08); k.face(0, D1-D0, 5.6, zo, 0, CL, **K)
    for x in np.linspace(D0+2.2, D1-2.2, 4): [tube(s, [(x, y, g), (x, y, zo)], .42, CL, 14) for y in (2.2, 9.)]
    # white frame with the glass stair
    p = edge(s, (24.2, -.6), (29.2, -.6), 25); t = 20.2; p.face(0, .95, g, t, 0, WH, **K); p.face(4.05, 5., g, t, 0, WH, **K); p.face(.95, 4.05, t-1.1, t, 0, WH, **K); p.face(.95, 4.05, g, 0., 0, WH, **K); p.box(.95, 4.05, t-1.1, t, -.35, 0, WH, 'b', **K); lights(p, .95, 4.05, 0., t-1.1, -.3, FR, None, 2, None, 1.5, .08); p.side(0, g, t, -6., 0, WH, False, **K); p.side(5., g, t, -6., 0, WH, True, **K); p.side(.95, 0, t-1.1, -.3, 0, WH, True, **K); p.side(4.05, 0, t-1.1, -.3, 0, WH, False, **K); s.quad([(24.2, -.6, t), (29.2, -.6, t), (29.2, 5.4, t), (24.2, 5.4, t)], WH, **K)
    # stone base of the tower with tall windows and the dark entry in the slot
    a, b = SX0, SX1; J = [((29.2+a)/2, 3.6, .7, 9.4, 0)]; cells(w, 29.2, a, g, ZB, B, J, 0, .4); cells(w, b, L, g, ZB, B, [((b+L)/2, 3.8, .7, 9.4, 0)], 0, .4)
    for c, h in ((J[0][0], 3.6), ((b+L)/2, 3.8)): lights(w, c-h, c+h, .7, 9.4, -.3, IR, None, 4, .4, 2., .1)
    w.side(a, g, ZB, -4.9, 0, B, True, **K); w.side(b, g, ZB, -4.9, 0, B, False, **K); lights(w, a, b, 0., 12., -3., IR, None, 2, .3, 2., .1); w.face(a, b, 12., ZB, -3., B, **K); w.box(a, b, 3.6, 4.5, -3., .9, IR, 'flrtb', **K); w.box(a, b, ZB-.05, ZB+.1, -4.9, 0, B, 'ftb', **K); w.box(29.2, a, ZB-.1, ZB+.15, -.5, .12, B, 'flrt', **K); w.box(b, L, ZB-.1, ZB+.15, -.5, .12, B, 'flrt', **K)
    for i in (1, 2, 3):
        p, q = O[i], O[(i+1) % 4]; v = edge(s, p, q, 30+i); l = math.dist(p, q); n = round(l/6.4); C = [(j+.5)*l/n for j in range(n)]; cells(v, 0, l, g, ZB, B, [(c, 1.5, 9., 14., 0) for c in C], 0, .3); [lights(v, c-1.5, c+1.5, 9., 14., -.2, FR, None, 2, .7, 2., .08) for c in C]; v.box(0, l, ZB, ZB+.18, -.5, .1, IR, 'flrt', **K)
    flat_roof(s, O, ZB, 'roof'); prism(s, [(19.5, 6.), (29.2, 6.), (29.2, 38.), (19.5, 38.)], ZB, 23.5, W, .3, 'roof')


def build(s): tower(s); base(s)


box = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
SITE = dict(id='osm-way-108359923', name='Hyatt Regency Rochester', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1992,
            solids=[(ZB, O, 6.6), (6.6, box(0, 3.2, 0, 15.)), (6.6, box(21.6, L, 0, 15.)), (6.6, [(0, 15.), (L, 15.), O[2], O[3]]), (20.2, box(24.2, 29.2, -.6, 5.4)), (TA, box(TX0, TX1, TY0, TY1)), (TC, box(TX0, TX1, CY0, CY1)), (23.5, box(19.5, 29.2, 6., 38.))])
