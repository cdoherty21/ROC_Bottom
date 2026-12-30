"""The Whiting Building, 350 East Avenue: three storeys of cream terracotta blocks, a carved doorway, and small columns in the top-floor windows.

Outline: OSM way 127291690 (ODbL). Height: USGS LiDAR. The front was read by eye off three listing photographs taken from the sidewalk; the top storey's right side mirrors the left, which the pictures show. No photo pixels are used.
The carved shield and doorway ornament are simplified. Sides and back are estimates.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(82.421, 255.916), (96.577, 250.763), (117.69, 305.936), (102.592, 311.962)]; O = local(P, P[0], P[1]); BASE = 8.72
T, SM, FR, JT, B, BX, PL, LF = ('whiting_'+n for n in ('terra', 'smooth', 'frame', 'joint', 'brick', 'board', 'planter', 'leaf'))
TINT = {T: 'aaa08c', SM: '9d9281', FR: '17181a', JT: '6d6557', B: '71675c', BX: 'c2c2bd', PL: '6f5341', LF: '2f4a24'}
PAINT = {T: ('pale', [1.07, 1.02, .92], .75, 1), SM: ('pale', [.98, .92, .84], .85, 1), B: ('common', 4.3, .9, 1)}
ROUGH = {FR: .35, JT: .9, BX: .5, PL: .8, LF: .9}
L = O[1][0]; H = 15.0; G = -.6; M = L/2


def windows(z0, z1): return [(1.15, 2.0, z0, z1), (2.45, 4.75, z0, z1), (5.2, 6.0, z0, z1), (M-1.35, M+1.35, z0, z1), (L-6.0, L-5.2, z0, z1), (L-4.75, L-2.45, z0, z1), (L-2.0, L-1.15, z0, z1)]


def front(s, w):
    shop = [(.95, 5.55, .12, 3.55), (L-5.75, L-.75, .12, 3.55)]; door = (M-1.05, M+1.05, .05, 4.05); A, C = windows(6.45, 9.15), windows(10.45, 12.75); C = [(1.15, 6.0, 10.45, 12.75), C[3], (L-6.0, L-1.15, 10.45, 12.75)]
    ops = shop+[door]+A+C; cut(w, 0, L, G, H-.55, ops, T, .32); w.face(0, L, H-.55, H, 0, B, **Q); w.box(-.03, L+.03, H-.05, H+.08, -.35, .08, FR, 'flrtb', **K)
    z, k = .5, 0                                                                     # block joints
    while z < H-.6:
        x = 0; hit = sorted(o for o in ops if o[2]-.02 < z < o[3]+.02)
        for o in hit+[(L, L, 0, 0)]:
            w.box(x, o[0], z-.007, z+.007, -.01, .005, JT, 'f', dens=.12); u = x+(.55 if k % 2 else 1.1)
            while u < o[0]-.2: (not any(q[0]-.05 < u < q[1]+.05 and q[2]-.1 < z+.22 < q[3]+.1 for q in ops)) and w.box(u-.007, u+.007, z, min(z+.44, H-.55), -.01, .005, JT, 'f', dens=.12); u += 1.1
            x = o[1]
        z += .44; k += 1
    for a, b, lo, hi in A+[C[1]]: lights(w, a, b, lo, hi, -.24, FR, None, 2 if b-a > 1.5 else 1, None, 2., .07); w.box(a-.03, b+.03, lo-.12, lo, -.1, .1, T, 'flrtb', **K)
    for a, b, lo, hi in (C[0], C[2]):
        lights(w, a, b, lo, hi, -.62, FR, None, 4, None, 2., .07); w.flat(a, b, lo, -.7, -.3, T, True, **K); w.flat(a, b, hi, -.7, -.3, T, False, **K); [w.side(u, lo, hi, -.7, -.3, T, g, **K) for u, g in ((a, True), (b, False))]
        for c in (a+.16, a+1.35, b-1.35, b-.16): p = w.pt(c, 0, -.16); lathe(s, (p[0], p[1], 0), [(.2, lo), (.2, lo+.12), (.145, lo+.2), (.125, hi-.42), (.15, hi-.4), (.2, hi-.12), (.23, hi-.1), (.23, hi)], T, 12); w.box(c-.24, c+.24, lo-.22, lo, 0, .16, T, 'flrtb', **K)
        m = (a+b)/2; sc.disc(w, m, lo-.75, .3, .12, SM); sc.ring(w, m, lo-.75, .24, .36, .18, 0, SM, n=14)
    w.extrude(0, L, [(0, 6.0), (.08, 6.04), (.12, 6.2), (.2, 6.26), (.2, 6.36), (0, 6.42)], T, 0, 0, **K)
    # shops under smooth lintels
    for i, (a, b, lo, hi) in enumerate(shop):
        w.box(a-.2, b+.2, hi, hi+.72, 0, .05, SM, 'flrtb', **K); w.face(a, b, G, lo, .0, SM, **K)
        if i == 0: lights(w, a, a+1.1, lo, hi, -.26, FR, None, 1, .72, 3., .08); lights(w, a+1.1, b, lo, hi, -.26, FR, None, 2, .72, 3., .08)
        else: lights(w, a, a+1.2, lo, hi, -.26, FR, None, 1, .72, 3., .08); lights(w, a+1.2, b, lo, hi, -.26, FR, None, 3, .72, 3., .08); [w.box(a+1.2, b, z-.03, z+.03, -.3, -.2, FR, 'ftb', dens=.2) for z in (.75, 1.35, 1.95)]
    # carved doorway
    a, b, lo, hi = door; lights(w, a, b, 2.75, hi, -.3, FR, None, 1, None, 3., .1); lights(w, a, b, lo, 2.75, -.3, FR, FR, 2, None, 3., .14); w.face(a, b, G, lo, -.05, SM, **K); w.flat(a, b, lo, -.35, .0, SM, True, **K)
    for p, q, r, t in ((.0, .16, .14, 0), (.16, .5, .07, 1), (.5, .66, .16, 0)):
        for g in (-1, 1): u0, u1 = sorted((M+g*(1.05+p), M+g*(1.05+q))); w.box(u0, u1, G, hi+q, 0, r, T, 'flrtb', **K)
        w.box(a-p, b+p, hi+p, hi+q, 0, r, T, 'ftb', **K)
        if t: [w.box(M+g*1.38-.06, M+g*1.38+.06, z, z+.12, r, r+.04, FR, 'flrtb', dens=.15) for g in (-1, 1) for z in np.arange(.5, 4.1, .55)]; [w.box(u-.06, u+.06, hi+.27, hi+.39, r, r+.04, FR, 'flrtb', dens=.15) for u in np.linspace(a+.2, b-.2, 5)]
    w.extrude(M-1.95, M+1.95, [(0, hi+.66), (.18, hi+.7), (.2, hi+.84), (.42, hi+.92), (.45, hi+1.04), (0, hi+1.08)], T, 0, 0, **K); [w.side(M+g*1.95, hi+.66, hi+1.06, 0, .4, T, g > 0, **K) for g in (-1, 1)]; dentils(w, M-1.8, M+1.8, hi+.7, hi+.82, .18, T, .16, .0); sc.disc(w, M, hi+.55, .2, .2, SM)
    w.box(M-1.5, M+1.5, hi+1.12, hi+1.9, 0, .06, T, 'flrtb', **K); w.box(M-1.32, M+1.32, hi+1.2, hi+1.82, .06, .075, SM, 'f', **K); w.sign('n1', M, hi+1.66, .09, 1.7, .26); w.sign('n2', M, hi+1.36, .09, 1.9, .26)
    [w.box(M+g*2.15-.13, M+g*2.15+.13, 2.4, 3.15, 0, .2, FR, 'flrtb', **K) for g in (-1, 1)]
    for g in (-1, 1): p = w.pt(M+g*1.75, 0, .75); w.box(M+g*1.75-.5, M+g*1.75+.5, G, .85, .35, 1.1, PL, 'flrt', **K); lathe(s, (p[0], p[1], .8), [(.38, 0), (.46, .2), (.4, .5), (.2, .66), (0., .7)], LF, 10)
    # hanging sign
    u, z0, z1, d0, d1 = 5.55, 6.5, 10.2, .35, 1.35; w.box(u-.05, u+.05, z0, z1, d0, d1, BX, 'flrtb', **K); [w.box(u-.03, u+.03, z, z+.07, 0, d1+.1, FR, 'flrtb', **K) for z in (z0-.04, (z0+z1)/2, z1-.02)]
    for g in (-1, 1): p, q = w.pt(u+g*.05, 0, d0)[:2], w.pt(u+g*.05, 0, d1)[:2]; v = edge(s, tuple(p), tuple(q), 7) if g < 0 else edge(s, tuple(q), tuple(p), 8); [v.sign(k, .5, z, .02, .88, .3) for k, z in (('b1', 9.6), ('b2', 9.2), ('b3', 8.2), ('b4', 7.8), ('b5', 7.45))]


def build(s):
    w = edge(s, O[0], O[1], 1); front(s, w)
    for i in (1, 2, 3):
        a, b = O[i], O[(i+1) % 4]; x = edge(s, a, b, 30+i); l = math.dist(a, b); x.face(0, l, G, H, 0, B, **Q); x.box(0, l, H-.05, H+.08, -.35, .05, FR, 'ftb', **K); n = int(l//5)
        for j in range(n): c = (j+.5)*l/n; [lights(x, c-1.1, c+1.1, lo, lo+2, .08, FR, None, 3, .5, 2., .07) for lo in ((10.4,) if i != 2 else (2., 6.4, 10.4))]
    flat_roof(s, O, H-.02)


SITE = dict(id='osm-way-127291690', name='Whiting Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=350, solids=[(H, O)])
