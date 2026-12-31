"""Shorts Bar & Grill, 35 North Main Street, Fairport: a low blue tavern with a stone front behind a railed porch.

The porch (stone wall, blue posts edged in white, wavy iron bars, brick curb) follows a photograph sent by the owner of this project; the oval sign one on MapQuest; roofs, the side addition and the shrubs the State aerial (all
looked at only). Outline: OpenStreetMap; height: LiDAR. Which bay holds the door, the gable over the porch roof, and the side and back walls are estimates.
"""
import math
import numpy as np
import streetlife as sl
import terrain
from scene import tube
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, out, flat_roof
from flats import lap
from village import frame_of, pane, door, cut, framed

P0, P1 = (12353.828, -5962.349), (12354.324, -5949.226); BASE = -9.7; DEG, AT = frame_of(P0, P1); L, Y, G = 13.13, 1.95, -.8; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
NV, LN, W, MO, BR, CP, RF, IR, GO, RB = ('shorts_'+n for n in ('navy', 'line', 'white', 'mortar', 'brick', 'cap', 'shingle', 'iron', 'tan', 'roof')); ST = ['shorts_st%d' % i for i in range(5)]
RX = 6.9; H = lambda x: 5.6-.25*abs(x-RX); F = .32


def panel(w, a, b, lo, hi, d=.03, t=.07):
    """Blue board edged in white."""
    w.box(a, b, lo, hi, 0, d, NV, 'flrtb', **K); [w.box(*q, 0, d+.03, W, 'flrtb', dens=.15) for q in ((a, b, lo, lo+t), (a, b, hi-t, hi), (a, a+t, lo+t, hi-t), (b-t, b, lo+t, hi-t))]


def fieldstone(w, a, b, lo, hi, holes, seed):
    """Round field stones set in mortar, each its own shape."""
    q = np.random.default_rng(seed); P = []; w.face(a, b, lo, hi, 0, MO, **K)
    for r0, tries in ((.25, 500), (.18, 1500), (.125, 3500), (.085, 6000), (.055, 5000)):
        for _ in range(tries):
            u, z, r = q.uniform(a+r0, b-r0), q.uniform(lo+r0*.8, hi-r0*.8), r0*q.uniform(.85, 1.15)
            if any(l-r < u < k+r and m-r < z < n+r for l, k, m, n in holes) or any((u-x)**2+(z-y)**2 < (.93*(r+s))**2 for x, y, s in P): continue
            P.append((u, z, r))
    for u, z, r in P:
        n = 7 if r > .11 else 5; t = np.sort(q.uniform(-.25, .25, n)+np.arange(n))*2*math.pi/n; k = r*q.uniform(.9, 1.12, n); sx, h = q.uniform(1., 1.18), min(.07, r*.38); m = ST[int(q.choice(5, p=[.3, .22, .22, .14, .12]))]
        R = [(u+sx*c*math.cos(x), z+c*.93*math.sin(x)) for c, x in zip(k, t)]; I = [(u+(x-u)*.62, z+(y-z)*.62) for x, y in R]
        for i in range(n): j = (i+1) % n; out(w, [w.pt(*R[i], .0), w.pt(*R[j], .0), w.pt(*I[j], h), w.pt(*I[i], h)], m, dens=.12); out(w, [w.pt(*I[i], h), w.pt(*I[j], h), w.pt(u, z, h*1.15), w.pt(u, z, h*1.15)], m, dens=.12)


def oval(w, c, z, rx, rz, d, mat):
    n = 36; P = [(c+rx*math.cos(2*math.pi*i/n), z+rz*math.sin(2*math.pi*i/n)) for i in range(n+1)]
    for a, b in zip(P, P[1:]): out(w, [w.pt(*a, d), w.pt(*b, d), w.pt(c, z, d), w.pt(c, z, d)], mat, dens=.15); f = [w.pt(*a, 0), w.pt(*b, 0), w.pt(*b, d), w.pt(*a, d)]; w.s.quad(f, mat, dens=.2)


def porch(s):
    f = edge(s, (0, 0), (L, 0), 0); w = edge(s, (0, Y), (L, Y), 20); X = [.16, 3.4, 6.6, 9.8, L-.16]; zt = 2.78; b0 = X[1]
    # stone wall with its windows, the door and the oval sign
    wins = [(3.75, 5.55), (8.55, 9.75), (10.9, 12.3)]; dr = (1.2, 2.25); holes = [(a-.12, b+.12, 1.02, 2.72) for a, b in wins]+[(dr[0]-.15, dr[1]+.15, F, 2.72), (7.15-.98, 7.15+.98, 1.28, 2.46)]
    fieldstone(w, -.14, L, F, 2.78, holes, 35); w.face(-.14, L, 2.78, 3.1, 0, NV, **K)
    for a, b in wins: w.box(a-.1, b+.1, 1.05, 2.72, 0, .02, NV, 'flrtb', **K); pane(w, a, b, 1.42, 2.36, NV, .13, .05, 2, 2); [w.box(*q, .02, .09, NV, 'flrtb', dens=.15) for q in ((a-.06, a, 1.42, 2.36), (b, b+.06, 1.42, 2.36))]; panel(w, a-.1, b+.1, 1.08, 1.4, .06); panel(w, a-.1, b+.1, 2.4, 2.7, .06)
    w.box(dr[0]-.15, dr[1]+.15, F, 2.72, 0, .03, NV, 'flrt', **K); door(w, *dr, F, 2.38, NV, .12, .4); panel(w, dr[0]-.12, dr[1]+.12, 2.42, 2.7, .06)
    oval(w, 7.15, 1.87, .96, .56, .09, NV); oval(w, 7.15, 1.87, .9, .5, .115, GO); w.sign('name', 7.15, 2.02, .13, 1.45, .36); w.sign('bar', 7.32, 1.76, .13, .95, .18); w.box(6.72, 7.58, 1.545, 1.655, .11, .125, NV, 'flrtb', dens=.2); w.sign('town', 7.15, 1.6, .13, .8, .085); w.sign('est', 7.15, 1.47, .13, .5, .08)
    # floor, brick curb with its cap, steps in the door bay
    up(s, [(0, .02, F), (L, .02, F), (L, Y, F), (0, Y, F)], CP, dens=.12); f.box(b0-.2, L, G, .4, -.24, 0, BR, 'flr', **Q); f.box(b0-.24, L+.04, .4, .5, -.27, .05, CP, 'flrtb', **K); f.box(0, b0-.2, G, F, -.1, 0, BR, 'flt', **Q); f.box(.4, b0-.35, G, F/2, 0, .36, CP, 'flrt', **K)
    e = edge(s, (L, 0), (L, Y), 30); e.face(0, Y, G, .4, 0, BR, **Q); e.box(0, Y, .4, .5, -.1, .05, CP, 'flrtb', **K); e2 = edge(s, (0, Y), (0, 0), 31); e2.face(0, Y, G, F, 0, BR, **Q)
    def post(x, y, z):                                                   # square blue post with white corners
        h = .16; R = box(x-h, x+h, y-h, y+h)
        for i in range(4): v = edge(s, R[i], R[(i+1) % 4], 500+i); v.face(0, 2*h, z, zt, 0, NV, **K); [v.box(*q, -.01, .025, W, 'flrtb', dens=.15) for q in ((-.025, .06, z, zt), (2*h-.06, 2*h+.025, z, zt), (.06, 2*h-.06, z, z+.08), (.06, 2*h-.06, zt-.09, zt))]
    for i, x in enumerate(X): post(x, .1, F if i == 0 else .5)
    def rail(a, b, m):                                                   # white rails, wavy iron bars between
        a, b = np.array(a), np.array(b); l = np.linalg.norm(b-a); v = edge(s, tuple(a), tuple(b), 520+m); v.box(0, l, .5, .6, -.07, .07, W, 'fltb', **K); v.box(0, l, 1.22, 1.33, -.07, .07, W, 'ftb', **K); r = edge(s, tuple(b), tuple(a), 530+m); r.face(0, l, .5, .6, .07, W, **K); r.face(0, l, 1.22, 1.33, .07, W, **K); n = round(l/.155)
        for i in range(1, n): u = l*i/n; tube(s, [v.pt(u+.032*math.sin(2*math.pi*t), .6+.62*t, .02*math.sin(2*math.pi*t)) for t in np.linspace(0, 1, 7)], .0125, IR, 4, dens=.2)
    for i in (1, 2, 3): rail((X[i]+.17, .1), (X[i+1]-.17, .1), i)
    rail((L-.16, .27), (L-.16, Y-.02), 5)
    # porch roof: shingles, blue fascia and ceiling
    z0, z1, a, b, y = 2.95, 3.72, -.3, L+.35, -.62; up(s, [(a, y, z0), (b, y, z0), (b, Y, z1), (a, Y, z1)], RF, dens=.08); g = edge(s, (a, y), (b, y), 40); g.box(0, b-a, z0-.24, z0+.01, -.05, 0, NV, 'flrb', **K); g.box(0, b-a, z0-.02, z0+.03, -.02, .1, LN, 'ftb', dens=.15); s.quad([(a, y, zt), (a, Y, zt), (b, Y, zt), (b, y, zt)], NV, **K)
    for x, q in ((a, ((a, Y), (a, y))), (b, ((b, y), (b, Y)))): v = edge(s, *q, 44); l = Y-y; k = [v.pt(0, zt, 0), v.pt(l, zt, 0), v.pt(l, z0 if x == a else z1, 0), v.pt(0, z1 if x == a else z0, 0)]; out(v, k, NV, **K)
    # blue gable above the porch roof
    c = RX; P = [(-.14, 3.1), (L, 3.1), (L, H(L)), (c, H(c)), (-.14, H(-.14))]; out(w, [w.pt(*P[0], 0), w.pt(c, 3.1, 0), w.pt(*P[3], 0), w.pt(*P[4], 0)], NV, **K); out(w, [w.pt(c, 3.1, 0), w.pt(*P[1], 0), w.pt(*P[2], 0), w.pt(*P[3], 0)], NV, **K)
    for z in np.arange(3.8, 5.45, .17): h = 4*(5.6-z); w.box(max(0, c-h), min(L, c+h), z-.01, z+.01, 0, .014, LN, 'fb', dens=.1)
    framed(w, c-.7, c+.7, 4.1, 4.95, 'shorts_sky', 2, .06, 0, .09)
    return w


def body(s, w):
    S = [(3.71, 23.9), (1.63, 9.46), (-.25, 9.5), (-.14, Y)]; N = 13.13; o = .35
    for i in range(3): a, b = S[i], S[i+1]; v = edge(s, a, b, 100+20*i); l = math.dist(a, b); out(v, [v.pt(0, G, 0), v.pt(l, G, 0), v.pt(l, H(b[0]), 0), v.pt(0, H(a[0]), 0)], NV, **K)
    v = edge(s, (N, Y), (N, 23.9), 160); l = 23.9-Y; zt = H(N); ops = [(13.2, 14.2, 1.3, 2.4), (16., 17., 1.3, 2.4), (19.2, 20.1, 0, 2.1)]; lap(v, 0, l, G, zt, ops, NV, LN, .1, .17); [framed(v, *q, W, 1, -.02) for q in ops[:2]]; door(v, *ops[2], NV, -.05, .5); sl.lantern(v, 20.5, 2.0)
    v = edge(s, (N, 23.9), S[0], 190); l = N-S[0][0]; out(v, [v.pt(0, G, 0), v.pt(l, G, 0), v.pt(l, H(S[0][0]), 0), v.pt(0, H(N), 0)], NV, **K); out(v, [v.pt(0, H(N), 0), v.pt(l, H(S[0][0]), 0), v.pt(N-RX, 5.6, 0), v.pt(N-RX, 5.6, 0)], NV, **K); door(v, 3., 3.95, 0, 2.1, 'shorts_sky', .05, 2)
    # roof: two slopes from the ridge, in two lengths as the State aerial shows
    y0, ym, y1 = Y-.35, 10.6, 24.2; q = dict(dens=.06)
    for a, b, dz, x0, x1 in ((y0, ym, 0., -.6, -.6), (ym, y1, -.12, 1.25, 3.45)): up(s, [(RX, a, 5.6+dz), (RX, b, 5.6+dz), (N+o, b, H(N+o)+dz), (N+o, a, H(N+o)+dz)], RB, **q); up(s, [(x0, a, H(x0)+dz), (x1, b, H(x1)+dz), (RX, b, 5.6+dz), (RX, a, 5.6+dz)], RB, **q)
    v = edge(s, (N+o, ym), (-.6, ym)); v.s.quad([v.pt(0, H(N+o)-.12, 0), v.pt(N+o-RX, 5.48, 0), v.pt(N+o-RX, 5.6, 0), v.pt(0, H(N+o), 0)], LN, **K); s.quad([(RX, ym, 5.48), (-.6, ym, H(-.6)-.12), (-.6, ym, H(-.6)), (RX, ym, 5.6)], LN, **K)
    for x0, x1, y in ((-.6, RX, y0), (RX, N+o, y0)): r = edge(s, (x0, y), (x1, y), 60); l = x1-x0; out(r, [r.pt(0, H(x0)-.22, 0), r.pt(l, H(x1)-.22, 0), r.pt(l, H(x1)+.02, 0), r.pt(0, H(x0)+.02, 0)], W, **K); s.quad([(x0, y, H(x0)-.2), (x0, Y, H(x0)-.2), (x1, Y, H(x1)-.2), (x1, y, H(x1)-.2)], NV, **K)
    r = edge(s, (N+o, y0), (N+o, y1), 62); r.face(0, y1-y0, H(N+o)-.2, H(N+o), 0, W, **K); s.quad([(N, y0, H(N+o)-.2), (N, y1, H(N+o)-.2), (N+o, y1, H(N+o)-.2), (N+o, y0, H(N+o)-.2)], NV, **K)
    r = edge(s, (N+o, y1), (3.45, y1), 63); k = N+o-RX; out(r, [r.pt(0, H(N+o)-.34, 0), r.pt(k, 5.26, 0), r.pt(k, 5.48, 0), r.pt(0, H(N+o)-.12, 0)], W, **K); out(r, [r.pt(k, 5.26, 0), r.pt(N+o-3.45, H(3.45)-.34, 0), r.pt(N+o-3.45, H(3.45)-.12, 0), r.pt(k, 5.48, 0)], W, **K)
    for (xa, a), (xb, b), dz in (((-.6, y0), (-.6, ym), 0), ((1.25, ym), (3.45, y1), -.12)):   # south eaves
        r = edge(s, (xb, b), (xa, a), 64); l = math.dist((xa, a), (xb, b)); out(r, [r.pt(0, H(xb)-.2+dz, 0), r.pt(l, H(xa)-.2+dz, 0), r.pt(l, H(xa)+dz, 0), r.pt(0, H(xb)+dz, 0)], W, **K); s.quad([(xa, a, H(xa)-.2+dz), (xb, b, H(xb)-.2+dz), (xb+.7, b, H(xb)-.2+dz), (xa+.7, a, H(xa)-.2+dz)], NV, **K)
    # low addition on the north side, with the unit on its roof
    B = [(N, 3.15), (15.36, 3.12), (15.39, 13.4), (N, 13.44)]; za, zb = 2.75, 3.25
    for i in (0, 1, 2):
        v = edge(s, B[i], B[i+1], 220+i*12); l = math.dist(B[i], B[i+1]); o_ = [(2., 3.1, 1.2, 2.1), (6.6, 7.7, 1.2, 2.1)] if i == 1 else []; lap(v, 0, l, G, za, o_, NV, LN, .1, .17); [framed(v, *q, W, 1, -.02) for q in o_]
        if i != 1: p, q = ((0, zb), (l, za)) if i == 0 else ((0, za), (l, zb)); t = zb; out(v, [v.pt(0, za, 0), v.pt(l, za, 0), v.pt(p[0] if i == 0 else q[0], t, 0), v.pt(p[0] if i == 0 else q[0], t, 0)], NV, **K)
        if i == 1: sl.meter(v, 9.2, HT(16, 12))
    up(s, [(N, 2.95, zb), (N, 13.6, zb), (15.65, 13.6, za-.02), (15.65, 2.95, za-.02)], RB, dens=.08); r = edge(s, (15.65, 2.95), (15.65, 13.6)); r.face(0, 10.65, za-.18, za, 0, W, **K); s.quad([(N, 2.95, za-.18), (N, 13.6, za-.18), (15.65, 13.6, za-.18), (15.65, 2.95, za-.18)], NV, **K); [out(r, [r.pt(0, za-.18, 0), r.pt(2.52, za-.18, 0), r.pt(u, zb, 0), r.pt(v_, za, 0)] if u else [r.pt(0, za-.18, 0), r.pt(2.52, za-.18, 0), r.pt(2.52, za, 0), r.pt(0, zb, 0)], W, **K) for r, u, v_ in ((edge(s, (N, 2.95), (15.65, 2.95)), 0, 0), (edge(s, (15.65, 13.6), (N, 13.6)), 2.52, 0))]; prism(s, box(13.3, 14.9, 5.6, 8.4), 2.95, 3.95, 'panel', .3, 'steel')
    for x, y in ((RX+.6, 13.8), (RX-1.2, 20.)): tube(s, [(x, y, 5.3), (x, y, 5.95)], .06, 'steel', 8)


def outside(s):
    """Three shrubs in line past the north end, as the State aerial shows; their planters are estimates."""
    for i, (x, y) in enumerate(((15.6, -.1), (17.4, -.1), (19.2, -.1))): z = HT(x, y); prism(s, box(x-.62, x+.62, y-.55, y+.55), z-.3, z+.22, BR, .2, 'shorts_soil'); sl.bush(s, x, y, z+.15, .62, 1.25, sl.GREEN, 3500+i*7, 190)


def build(s): w = porch(s); body(s, w); outside(s)


PAVE = 1
TINT = {NV: '1c2740', LN: '121a2c', W: 'd8d7d0', MO: '9a9184', BR: '7e4636', CP: 'a29a8d', RF: '6e5a4c', IR: '77797c', GO: 'a5793f', RB: '55585a', 'shorts_soil': '3f3026', 'shorts_sky': '35507a', 'shorts_st0': '9c8263', 'shorts_st1': '84796d', 'shorts_st2': '93705e', 'shorts_st3': '5b5652', 'shorts_st4': 'b09a72'}
PAINT = {BR: ('common', 4., .9, .7)}
ROUGH = {NV: .5, W: .5, IR: .45, GO: .4, RF: .95, RB: .95}
SITE = dict(forecourt=[(-.3, -5.), (20.6, -5.), (20.6, .8), (13.4, .8), (13.4, 0.), (-.3, 0.)], id='osm-way-1058403154', name='Shorts Bar & Grill', origin=P0, deg=DEG, base=BASE, build=build, seed=1976,
            solids=[(4.7, [(0, Y), (L, Y), (L, 23.9), (3.71, 23.9), (1.63, 9.46), (-.25, 9.5)]), (3., [(L, 3.15), (15.4, 3.15), (15.4, 13.4), (L, 13.4)]), (1.9, box(3.2, L, -.02, .22)), (3.6, box(-.3, L+.35, -.6, Y), 2.75)], clear=[box(-.6, 13.5, -2., 1.9), box(14.8, 20., -.8, .7)])
