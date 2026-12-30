"""Riedman Tower, 45 East Avenue: white panelled office tower with ribbon windows, turned on a low wedge-shaped base, with a tall brown brick slab and a glass wall between them.

Outline: OSM way 287656387 (ODbL). Heights and the turned plan of the tower: USGS LiDAR (base 10.3 m, tower 35.4 m, slab 39.8 m). Fronts read by eye off three photographs on the owner's site (Riedman, 2025 and 2026); no
photo pixels are used. The east side is an estimate and the skyway over East Avenue is not part of this model.
Building frame: origin at the south-west corner, x along the south side, y toward East Avenue, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-617.127, 453.058), (-578.323, 438.912), (-563.538, 480.195), (-576.735, 484.24), (-575.514, 481.612), (-582.562, 479.53), (-604.253, 487.32)]; O = local(P, P[0], P[1]); BASE = 12.5
W, B, FR, IR = ('riedman_'+n for n in ('panel', 'brick', 'frame', 'iron'))
TINT = {W: 'aaa7a1', B: '54342f', FR: '33373a', IR: '4a4038'}
PAINT = {W: ('pale', [1.12, 1.1, 1.05], .75, .7), B: ('common', 4.0, .7, .7)}
ROUGH = {FR: .45, IR: .45}
ZB, ZT, ZS = 10.3, 35.4, 39.8; F = 4.02; A, Bb, C, D = (25.2, 38.2), (2.3, 21.), (16.7, 1.8), (39.6, 19.); G = -.6; SL = [(28.3, 29.5), (41.1, 29.5), (41.1, 43.6), (28.3, 43.1)]


def ribbon(w, a, b, z0, z1, d=0.):
    n = max(1, round((b-a)/1.55)); e = (b-a)/n
    for i in range(0, n, 2): j = min(n, i+2); sc.glass(w, a+i*e, a+j*e, z0, z1, d-.1, 0, (a+i*e-1, z0-.9), float(sc.rng.choice([0, 0, .2, .5])), None)
    [w.box(a+i*e-.035, a+i*e+.035, z0, z1, d-.1, d-.03, FR, 'flr', dens=.2) for i in range(1, n)]; w.flat(a, b, z0, d-.1, d, W, True, **K); w.flat(a, b, z1, d-.1, d, W, False, **K)


def tower(s):
    for i, (p, q) in enumerate(((A, Bb), (Bb, C), (C, D), (D, A))):
        w = edge(s, p, q, 3+i*4); L = math.dist(p, q); z = ZB-.4; w.face(0, L, z, ZB+.95, 0, W, **Q)
        for k in range(6): lo = ZB+.95+k*F; ribbon(w, 0, L, lo, lo+1.75); w.face(0, L, lo+1.75, (ZB+.95+(k+1)*F) if k < 5 else ZT, 0, W, **Q); w.box(0, L, lo+2.9, lo+2.94, -.01, .012, FR, 'f', dens=.2)
        [w.box(L*t-.02, L*t+.02, ZB, ZT, -.01, .012, W, 'f', dens=.2) for t in (1/3, 2/3)]; w.box(-.02, L+.02, ZT, ZT+.12, -.4, .05, FR, 'flrt', **K)
    flat_roof(s, [A, Bb, C, D], ZT-.2, 'roof')
    w = edge(s, Bb, C, 60); a, b = 9.2, 14.6; w.box(a, b, ZB-.2, ZT+1.6, 0, 2.6, B, 'flr', **Q); q = [w.pt(a, ZT+1.6, 2.6), w.pt(b, ZT+1.6, 2.6), w.pt(b, ZT+3.4, -2.5), w.pt(a, ZT+3.4, -2.5)]; s.quad(q, 'roof', dens=.4); [w.side(u, ZT-.2, ZT+1.6, -2.5, 0, B, r, **K) for u, r in ((a, False), (b, True))]
    prism(s, [(13, 13), (24, 13), (24, 25), (13, 25)], ZT-.2, ZT+3.4, B, .2, 'roof')


def slab(s):
    for i in range(4):
        p, q = SL[i], SL[(i+1) % 4]; w = edge(s, p, q, 70+i); L = math.dist(p, q)
        if i == 2:                                                        # front toward East Avenue with one thin glass slot
            m = L*.47; w.face(0, m-.55, G, ZS, 0, B, **Q); w.face(m+.55, L, G, ZS, 0, B, **Q); w.face(m-.55, m+.55, G, 5., 0, B, **Q); sc.glass(w, m-.55, m+.55, 5., ZS, -.12, 0, (m-1.5, 4.), 0, None); [w.side(m+g*.55, 5., ZS, -.13, 0, B, g < 0, **K) for g in (-1, 1)]; [w.box(m-.55, m+.55, 5+k*4.35-.04, 5+k*4.35+.04, -.12, -.04, FR, 'ftb', dens=.2) for k in range(9)]
        else: w.face(0, L, G, ZS, 0, B, **Q)
        [w.box(0, L, z, z+.05, -.01, .012, FR, 'f', dens=.2) for z in (9.8, 14.1, 18.5, 22.8, 27.2, 31.5, 35.9)]; w.box(-.04, L+.04, ZS, ZS+.14, -.4, .06, FR, 'flrt', **K)
    flat_roof(s, SL, ZS-.2, 'roof')
    # glass wall between tower and slab, with the entrance under a white band
    p, q = (28.3, 39.6), (24.4, 37.2); w = edge(s, p, q, 81); L = math.dist(p, q); n = 5; e = L/n; z = 5.6
    while z < 33.: t = min(33.4, z+2.); [sc.glass(w, i*e, (i+1)*e, z, t, 0, 0, (i*e-1, z-1), .1, None) for i in range(n)]; w.box(0, L, z-.05, z+.05, 0, .08, FR, 'ftb', dens=.2); z = t
    [w.box(i*e-.04, i*e+.04, 5.6, 33.4, 0, .08, FR, 'flr', dens=.2) for i in range(n+1)]; w.box(0, L, 33.4, 33.7, -.3, .1, FR, 'flrtb', **K); s.quad([(*p, 33.5), (*q, 33.5), (*D, 33.5), (41., 29.6, 33.5)], 'roof', dens=.4)
    lights(w, 0, L, 0, 3.4, 0, IR, None, 4, .72, 3., .1); w.box(-.2, L+1.6, 3.4, 5.7, -.2, 2.3, W, 'flrtb', **K); w.sign('name', L/2+.5, 4.45, 2.32, 3.9, .42)
    w = edge(s, D, (41.1, 29.5), 83); L = math.dist(D, (41.1, 29.5)); w.face(0, L, G, 33.6, 0, W, **Q)


def base(s):
    P1 = [(0, 0), (O[1][0], 0), (O[1][0], 29.5)]; r = 2.6
    for p, q, k in ((O[5], O[6], 1), (O[6], O[0], 0), (O[0], O[1], 1), (O[1], (O[1][0], 29.5), 0)):
        w = edge(s, p, q, 90+int(p[0]+p[1])); L = math.dist(p, q)
        if not k: w.face(0, L, G, ZB, 0, W, **Q); [w.box(0, L, z, z+.04, -.01, .012, FR, 'f', dens=.2) for z in (3.7, 7.4)]
        else:                                                             # strip window over an open ground floor on brick columns
            w.face(0, L, 3.7, 5.7, 0, W, **Q); ribbon(w, 0, L, 5.7, 7.5); w.face(0, L, 7.5, ZB, 0, W, **Q); w.flat(0, L, 3.7, -r, 0, W, False, **K); n = round(L/5.8); e = L/n
            for i in range(n): lights(w, i*e+.1, (i+1)*e-.1, .8, 3.7, -r, IR, None, 3, None, 3., .09); w.box(i*e, (i+1)*e, G, .8, -r-.2, -r+.05, B, 'ft', **K)
            [tube(s, [w.pt(i*e, G, -.7), w.pt(i*e, 3.7, -.7)], .42, B, 14) for i in range(1, n)]; [w.side(u, G, 3.7, -r, 0, B, g, **K) for u, g in ((0, True), (L, False))]
        w.box(-.02, L+.02, ZB, ZB+.12, -.4, .05, FR, 'flrt', **K)
    flat_roof(s, [O[0], O[1], (41.1, 29.5), (28.3, 29.5), (28.3, 39.6), O[5], O[6]], ZB-.2, 'roof'); w = edge(s, (25.8, 38.7), O[5], 99); l = math.dist((25.8, 38.7), O[5]); w.face(0, l, G, ZB, 0, W, **Q)


def build(s): tower(s); slab(s); base(s)


SITE = dict(id='osm-way-287656387', name='Riedman Tower', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=45, solids=[(ZB, [O[0], O[1], (41.1, 29.5), (28.3, 29.5), (28.3, 39.6), O[5], O[6]]), (ZT, [A, Bb, C, D]), (ZS, SL)])
