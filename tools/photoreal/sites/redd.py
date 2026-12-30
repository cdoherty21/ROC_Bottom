"""REDD, 24 Winthrop Street: a one-storey olive-painted brick building with big gridded windows, striped awnings, rust-steel planters along the walk and a brick patio.

Outline: OSM way 127291711 (ODbL). Height: USGS LiDAR; roof, side wing and patio placed off the State's aerial photograph. South and west walls, corner sign, entry pavilion and patio are read by eye off four
pictures the owner sent on December 30, 2026; no photo pixels are used. The number of windows along the south wall, the east wing and the north wall are estimates.
Building frame: origin at the south-west corner, x east along the south walk, y north into the building, z from the walk."""
import math
import numpy as np
import scene as sc
import streetlife as sl
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import frame_of, cut, door, awning
from flats import window

P = [(-106.757, 468.785), (-88.672, 460.953), (-80.576, 479.522), (-93.939, 485.306), (-96.612, 479.164), (-101.342, 481.212)]; O = local(P, P[0], P[1]); BASE = 8.02
GN, FR, FC, CP, SI, RU, A1, A2, BK, MR, PV, WD, SG = ('redd_'+n for n in ('brick', 'frame', 'cream', 'coping', 'sill', 'rust', 'brown', 'tan', 'black', 'maroon', 'paver', 'post', 'sign'))
TINT = {GN: '4a4f34', FR: '6e675c', FC: 'a3977c', CP: '3a3a33', SI: 'a59b86', RU: '7d4322', A1: '3a2d25', A2: '8d7a60', BK: '1c1d20', MR: '46272a', PV: '7c5a4c', WD: '80603c', SG: '57504a'}
PAINT = {GN: ('common', [.20, .225, .135], .8, .45), PV: ('common', [.62, .43, .36], .92, .45)}
ROUGH = {FR: .5, FC: .5, RU: .85, A1: .9, A2: .9, BK: .45, MR: .5, SG: .4}
L, D, XW = O[1][0], O[2][1], O[4][0]; YN = O[5][1]; H = 5.55; G = -.6; LO, HI = .85, 4.05


def grid(w, a, b, n, frame, lo=LO, hi=HI):
    """Tall window: n lights wide, a heavy bar under the taller top row."""
    m = lo+(hi-lo)*.44
    for i in range(n): u, v = a+(b-a)*i/n, a+(b-a)*(i+1)/n; [sc.glass(w, u, v, p, q, -.17, 0, (a-1.2, lo-1.), None, None) for p, q in ((lo, m), (m, hi))]
    for i in range(n+1): u = a+(b-a)*i/n; w.box(max(a, u-.055), min(b, u+.055), lo, hi, -.19, -.08, frame, 'flr', dens=.15)
    [w.box(a, b, z-.05, z+.05, -.19, -.07, frame, 'ftb', dens=.15) for z in (lo+.05, m, hi-.05)]; w.box(a-.12, b+.12, lo-.16, lo, -.1, .1, SI, 'flrtb', **K)


def arms(w, a, b, out, z0):
    """Folding awning: striped cloth, front bar and slanting arms."""
    awning(w, a, b, z0, 4.42, out, [A1, A2, A1, A1], .16, .19); tube(w.s, [w.pt(a-.05, z0, out), w.pt(b+.05, z0, out)], .035, SI, 6); tube(w.s, [w.pt(a-.05, 4.46, .1), w.pt(b+.05, 4.46, .1)], .06, SI, 6)
    for u in (a+.06, b-.06): tube(w.s, [w.pt(u, 2.45, .04), w.pt(u, z0-.02, out-.03)], .026, SI, 5); lathe(w.s, tuple(w.pt(u, 2.42, .05)), [(.05, 0), (.05, .07)], SI, 6, .3)


def planter(w, a, b, d0, seed):
    """Rust-steel trough with clipped green spires and grass."""
    s = w.s; w.box(a, b, G, .62, d0, d0+.62, RU, 'flrt', **K); w.box(a+.04, b-.04, .6, .64, d0+.05, d0+.57, 'dark', 't', **K); n = max(2, int((b-a)/.36)); r = np.random.default_rng(seed)
    for i in range(n):
        p = w.pt(a+.22+(b-a-.44)*i/(n-1), 0, d0+.31+r.uniform(-.1, .1)); h = r.uniform(.62, .98)
        if i % 5 == 0: sl.grass(s, p[0], p[1], .6, .75, seed*31+i, 22)
        else: lathe(s, (p[0], p[1], .6), [(.09, 0), (.13, h*.4), (.07, h*.85), (0, h)], sl.GREEN[0], 7, .3); t = r.uniform(0, 1, 34); q = r.uniform(0, 2*math.pi, 34); R = .16*(1.08-t*.75); sl.leaves(s, np.c_[p[0]+R*np.cos(q), p[1]+R*np.sin(q), .66+t*h], sl.GREEN, seed*17+i, .11)


def stool(s, x, y, z, a):
    """High chair with a curved black shell."""
    c, k = math.cos(a), math.sin(a); W = lambda u, v, h: (x+u*c-v*k, y+u*k+v*c, z+h)
    for u in (-.19, .19):
        for v in (-.18, .18): tube(s, [W(u*1.15, v*1.15, 0), W(u*.8, v*.8, .72)], .016, WD, 4)
    [tube(s, [W(-.2, v, .28), W(.2, v, .28)], .012, BK, 4) for v in (-.19, .19)]; lathe(s, W(0, 0, .72), [(.16, 0), (.22, .04), (.22, .07), (0, .06)], BK, 10, .2)
    for i in range(6):
        t0, t1 = -math.pi*.92+math.pi*.84*i/6, -math.pi*.92+math.pi*.84*(i+1)/6; q = [W(.22*math.cos(t0), .22*math.sin(t0), .76), W(.22*math.cos(t1), .22*math.sin(t1), .76), W(.25*math.cos(t1), .25*math.sin(t1), 1.04), W(.25*math.cos(t0), .25*math.sin(t0), 1.04)]; s.quad(q, BK, **K); s.quad(q[::-1], BK, **K)


def high(s, x, y, z, top, n, turn): lathe(s, (x, y, z), [(.27, 0), (.27, .03), (.04, .06), (.04, 1.03)], BK, 10, .2); lathe(s, (x, y, z+1.03), [(0, 0), (.4, 0), (.4, .045), (0, .045)], top, 18, .2); [stool(s, x+.72*math.cos(turn+2*math.pi*i/n), y+.72*math.sin(turn+2*math.pi*i/n), z, turn+2*math.pi*i/n+math.pi/2) for i in range(n)]


def parapet(w, a, b, z):
    w.box(a, b, z-.02, z+.1, -.3, .07, CP, 'flrtb', **K); p, q = w.pt(b, 0, -.3), w.pt(a, 0, -.3); edge(w.s, tuple(p[:2]), tuple(q[:2])).face(0, b-a, 5.0, z, 0, GN, **K)


def south(s):
    w = edge(s, O[0], O[1], 1); W_ = [(2.1, 6.3, 5), (7.9, 12.1, 5), (13.7, 17.9, 5)]; cut(w, 0, L, G, 5.15, [(a, b, LO, HI) for a, b, _ in W_], GN, .22)
    for i, (a, b, n) in enumerate(W_): grid(w, a, b, n, FR); arms(w, a-.15, b+.15, 1.35, 3.35)
    X = [0, 7.1, 12.9, L]
    for i in range(3): z = 5.62-.2*i; w.face(X[i], X[i+1], 5.15, z, 0, GN, **Q); parapet(w, X[i]-(.05 if i == 0 else 0), X[i+1]+(.05 if i == 2 else 0), z); w.box(X[i+1]-.16, X[i+1]+.16, z-.25, z+.22, -.32, .1, CP, 'flrtb', **K) if i < 2 else None
    for i, (a, b) in enumerate(((1.7, 6.6), (7.6, 10.1), (10.9, 13.2), (14.0, 17.6))): planter(w, a, b, .28, 11+i)
    # sign blade by the corner
    w.box(.5, .56, 4.02, 4.72, .05, 1.35, SG, 'flrtb', **K); w.box(.46, .6, 4.0, 4.74, 0, .07, SG, 'flr', **K)
    for g, u in ((-1, .5), (1, .56)): p, q = w.pt(u, 0, .05)[:2], w.pt(u, 0, 1.35)[:2]; v = edge(s, tuple(p), tuple(q), 7) if g < 0 else edge(s, tuple(q), tuple(p), 8); v.sign('blade', .66, 4.37, .015, .95, .27)


def west(s):
    w = edge(s, O[5], O[0], 30); l = math.dist(O[5], O[0]); W_ = [(1.0, 3.6, 3, BK), (5.2, 7.9, 3, FC), (9.3, 12.0, 3, FC)]; cut(w, 0, l, G, 5.62, [(a, b, LO, HI) for a, b, *_ in W_], GN, .22); parapet(w, 0, l, 5.62)
    for i, (a, b, n, f) in enumerate(W_): grid(w, a, b, n, f); arms(w, a-.15, b+.15, 1.35, 3.35) if i else None
    w.box(1.15, 2.15, 1.55, 2.6, -.06, .02, SI, 'flrtb', **K); w.sign('board', 1.65, 2.15, .035, .74, .22)
    # flood lamp, cable and junction box high up near the corner
    w.box(l-1.55, l-1.05, 4.55, 4.85, .12, .42, BK, 'flrtb', **K); w.box(l-.98, l-.8, 4.62, 4.88, 0, .12, SI, 'flrtb', **K); tube(s, [w.pt(l-.9, 4.88, .06), w.pt(l-.9, 5.6, .06)], .02, SI, 5); tube(s, [w.pt(l-1., 4.75, .05), w.pt(l-3.6, 4.68, .05), w.pt(l-6.5, 4.75, .05)], .012, BK, 4)


def pavilion(s):
    """Dark timber entry in the north-west corner under a low rounded metal roof."""
    x0, x1, y0, y1 = 1.55, XW, YN, YN+3.5; q = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; w = edge(s, q[3], q[0], 50); l = y1-y0; ops = [(.35, 1.15, 1.1, 2.25), (1.25, 2.25, .06, 2.25), (2.35, 3.15, 1.1, 2.25)]; cut(w, 0, l, G, 2.75, ops, BK, .1); door(w, 1.25, 2.25, .06, 2.25, BK, -.08, .4); [window(w, *o, BK, -.08, 1) for o in (ops[0], ops[2])]; [w.box(u-.04, u+.04, .1, 1.05, 0, .025, BK, 'flr', **K) for u in (.35, .75, 1.15, 2.35, 2.75, 3.15)]
    n = edge(s, q[2], q[3], 52); o = [(.5, 1.6, 1.1, 2.25), (1.9, 3.1, 1.1, 2.25)]; cut(n, 0, x1-x0, G, 2.75, o, BK, .1); [window(n, *t, BK, -.08, 2) for t in o]; e = edge(s, q[0], q[1], 54); e.face(0, x1-x0, G, 2.75, 0, BK, **K) if 0 else None
    a, b = -.05, XW; c, d = y0-.02, y1+.45; k = 8; Z = lambda t: 2.78+.5*math.sin(math.pi*(.12+.88*t)/1.76*1.0)          # curved from the eaves up to the wall
    for i in range(k):
        t0, t1 = i/k, (i+1)/k; xa, xb = a+(b-a)*t0, a+(b-a)*t1; za, zb = Z(t0), Z(t1); s.quad([(xa, c, za), (xb, c, zb), (xb, d, zb), (xa, d, za)], MR, **K); s.quad([(xa, d, za-.12), (xb, d, zb-.12), (xb, c, zb-.12), (xa, c, za-.12)], BK, **K); s.quad([(xb, d, zb-.12), (xa, d, za-.12), (xa, d, za), (xb, d, zb)], MR, **K); s.quad([(xa, c, za-.12), (xb, c, zb-.12), (xb, c, zb), (xa, c, za)], MR, **K)
        if xb > x0: s.quad([(max(xa, x0), y1, 2.7), (xb, y1, 2.7), (xb, y1, zb), (max(xa, x0), y1, za)][::-1], BK, **K)
    s.quad([(a, d, Z(0)-.12), (a, c, Z(0)-.12), (a, c, Z(0)), (a, d, Z(0))], MR, **K); w.face(0, l, 2.7, 3.05, 0, BK, **K); [sl.slab(s, a+.12, a+.26, y-.07, y+.07, G, 2.72, BK) for y in (c+.2, d-.2)]


def patio(s):
    """Brick paving to Winthrop Street, high tables, timber posts with a string of lamps, a hedge."""
    z = .03; R = [(-12.6, .4), (-.02, .4), (-.02, YN+.0), (1.5, YN), (1.5, YN+6.2), (-9.4, YN+6.2), (-12.6, YN+3.)]; flat_roof(s, R, z, PV)
    for i, (x, y, n, t) in enumerate(((-3.2, 4.0, 4, .3), (-3.4, 8.0, 3, 1.), (-6.4, 5.6, 4, .8), (-6.8, 10.2, 4, .1), (-3.6, 12.2, 3, .6), (-9.6, 7.6, 4, .5))): high(s, x, y, z, WD if i % 2 else BK, n, t)
    B = [(-4.9, 2.2), (-10.9, 2.6), (-10.9, 13.2), (-4.9, 13.4)]
    for x, y in B: sl.slab(s, x-.09, x+.09, y-.09, y+.09, G, 3.1, WD)
    for (x0, y0), (x1, y1) in zip(B, B[1:]+B[:1]):
        Pn = [(x0+(x1-x0)*t, y0+(y1-y0)*t, 3.02-1.6*t*(1-t)) for t in np.linspace(0, 1, 11)]; tube(s, Pn, .01, BK, 4)
        for p in Pn[1:-1]: lathe(s, (p[0], p[1], p[2]-.14), [(0, 0), (.035, .03), (.03, .08), (.012, .13)], 'cream', 6, .3)
    r = np.random.default_rng(5)
    for a, b in (((-12.4, .9), (-12.4, YN+2.6)), ((-12.2, YN+3.1), (-9.4, YN+5.9)), ((-9., YN+6.), (.6, YN+6.))):
        l = math.dist(a, b); n = int(l/.85)
        for i in range(n): t = (i+.5)/n; sl.bush(s, a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, 0, .55, 1.05, sl.GREEN, 400+int(r.integers(9999)), 62)


def build(s):
    south(s); west(s); pavilion(s); patio(s)
    for i in (1, 2, 3, 4):
        w = edge(s, O[i], O[i+1], 60+i); l = math.dist(O[i], O[i+1]); o = [(l*.3, l*.3+1.1, 0, 2.2)] if i == 2 else []; cut(w, 0, l, G, 5.3, o, GN, .15); [door(w, *q, BK, -.1, .85) for q in o]; parapet(w, 0, l, 5.3)
        if i == 2: sl.meter(w, l*.62, 0); p = w.pt(l*.8, 0, .9); sl.bin_(s, *p[:2], 0, 'dkgreen', 1.5, 1.3, 'black')
    flat_roof(s, O, 5.05)
    # low wing along the east side, as it shows from the air
    q = [(L, .4), (L+4., .4), (L+4., D-.6), (L, D-.6)]
    for i in (0, 1, 2): w = edge(s, q[i], q[i+1], 80+i); l = math.dist(q[i], q[i+1]); o = [(1.+k*3., 2.6+k*3., 1.1, 2.3) for k in range(int((l-1)/3))]; cut(w, 0, l, G, 2.9, o, GN, .12); [window(w, *t, BK, -.09, 2) for t in o]
    s.quad([(L, .2, 3.5), (L+4.2, .2, 2.9), (L+4.2, D-.4, 2.9), (L, D-.4, 3.5)], 'roofsand', **K); w = edge(s, (L+4.2, .2), (L+4.2, D-.4), 85); w.face(0, D-.6, 2.76, 2.9, 0, CP, **K); [s.quad(t, GN, **K) for t in ([(L, .4, 2.85), (L+4., .4, 2.85), (L+4., .4, 2.93), (L, .4, 3.5)], [(L+4., D-.6, 2.85), (L, D-.6, 2.85), (L, D-.6, 3.5), (L+4., D-.6, 2.93)])]


SITE = dict(id='osm-way-127291711', name='REDD, 24 Winthrop Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=24, solids=[(5.4, O), (3., [(L, .4), (L+4., .4), (L+4., D-.6), (L, D-.6)]), (3., [(1.55, YN), (XW, YN), (XW, YN+3.5), (1.55, YN+3.5)])], clear=[[(-13., .3), (0., .3), (0., YN+7.), (-13., YN+7.)]])
