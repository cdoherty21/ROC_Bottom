"""41 Chestnut Street (1928, Thompson, Holmes and Converse): the Yawman and Erbe office furniture showroom, three storeys of red brick with stone corners over three limestone arches.

Outline: OSM way 1567217454 (ODbL). Height: USGS LiDAR. Front read by eye off a listing photograph from the air (LoopNet) and the East Main Street Downtown Historic District nomination; no photo pixels are used.
Sides and back are estimates.
Building frame: origin at the south end of the front, x north along Chestnut Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import cells, curve, hood, light, Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(-553.688, 369.556), (-549.908, 379.355), (-581.212, 391.578), (-595.788, 397.334), (-599.279, 387.393), (-577.803, 378.977)]; O = local(P, P[0], P[1]); BASE = 12.5
B, ST, FR, GF, IR, BK = ('chestnut41_'+n for n in ('brick', 'stone', 'sash', 'green', 'iron', 'side'))
TINT = {B: '5d2b24', ST: 'a8a08c', FR: 'a9aaa6', GF: '20493c', IR: '1b1b1d', BK: '7c5240'}
PAINT = {B: ('common', 4.4, .76, .7), ST: ('pale', [1.08, 1.03, .92], .88, 1), BK: ('common', 4.3, .88, 1)}
ROUGH = {FR: .45, GF: .5, IR: .5}
L = O[1][0]; G = -.6; XS = (2.05, L/2, L-2.05); H, ZG, ZC = 16., 5.5, 13.6


def window(w, c, lo, hi, h=.62):
    sc.sash(w, c-h, c+h, lo, hi, -.2, (c-1.4, lo-.8), True, float(sc.rng.choice([0., .2, .4])), None, .06, FR); [w.box(a, b, lo, hi, 0, .08, ST, 'flr', dens=.15) for a, b in ((c-h-.2, c-h), (c+h, c+h+.2))]; w.box(c-h-.2, c+h+.2, hi, hi+.22, 0, .09, ST, 'flrtb', dens=.15); w.box(c-h-.28, c+h+.28, lo-.16, lo, 0, .14, ST, 'flrtb', dens=.15)


def build(s):
    w = edge(s, O[0], O[1], 1); r = 1.18; sp = 3.45
    cells(w, 0, L, .45, ZG, ST, [(c, r, .46, sp, 1) for c in XS[:2]]+[(XS[2], r, .46, sp, 1)], 0, .5); u = 0
    for c in XS: w.face(u, c-r, G, .45, .05, ST, **K); u = c+r
    w.face(u, L, G, .45, .05, ST, **K)
    for i, c in enumerate(XS):
        hood(w, curve(c, sp, r), curve(c, sp, r+.24), .07, 0, ST); [w.box(c+g*(r+.12)-.12, c+g*(r+.12)+.12, .45, sp, 0, .07, ST, 'flr', dens=.15) for g in (-1, 1)]; w.box(c-.16, c+.16, sp+r-.02, sp+r+.52, 0, .16, ST, 'flrtb', **K)
        light(w, c, sp, r, 1, -.36, GF); [tube(s, [w.pt(c+.35*math.cos(t), sp+.35*math.sin(t), -.34), w.pt(c+r*.95*math.cos(t), sp+r*.95*math.sin(t), -.34)], .02, GF, 4) for t in [math.pi*k/6 for k in range(1, 6)]]; w.box(c-r, c+r, sp-.12, sp+.04, -.42, -.28, GF, 'ftb', **K)
        if i < 2: w.face(c-r, c+r, G, .46, 0, ST, **K); w.box(c-r, c+r, .46, .8, -.5, -.3, GF, 'ft', **K); lights(w, c-r, c+r, .8, sp-.12, -.36, GF, GF, 1, None, 3., .08)
        else: w.face(c-r, c+r, G, .02, 0, ST, **K); w.flat(c-r, c+r, .02, -1.5, 0, ST, True, **K); [w.side(c+g*r, 0, sp, -1.5, -.4, GF, g < 0, **K) for g in (-1, 1)]; w.flat(c-r, c+r, sp-.12, -1.5, -.4, GF, False, **K); [w.side(c+g*r, 0, .46, -.4, 0, ST, g < 0, **K) for g in (-1, 1)]; lights(w, c-r, c+r, .02, sp-.12, -1.45, GF, GF, 2, .72, 3., .1)
    w.sign('mp', XS[0], 2.95, -.25, 1.9, .3); w.sign('mp', XS[1], 2.95, -.25, 1.9, .3)
    w.box(-.03, L+.03, ZG-.2, ZG, 0, .14, ST, 'flrtb', **K)
    # brick floors
    f2, f3 = (6.45, 8.75), (10.5, 12.6); cells(w, 0, L, ZG, 9.6, B, [(c, .62, *f2, 0) for c in XS], 0, .24); cells(w, 0, L, 9.6, ZC-.45, B, [(c, .62, *f3, 0) for c in XS], 0, .24); [window(w, c, *f) for c in XS for f in (f2, f3)]
    for i, c in enumerate(XS):
        z = 9.0; w.box(c-1.0, c+1.0, z, z+.14, 0, .28, ST, 'flrtb', **K); a = 1.0; n = 1 if i == 1 else 8; T = [(c-a, z+.14), (c, z+.72), (c+a, z+.14)] if i == 1 else [(c-a+2*a*k/n, z+.14+.5*math.sin(math.pi*k/n)) for k in range(n+1)]
        for (u0, y0), (u1, y1) in zip(T, T[1:]):
            s.quad([w.pt(u0, z+.1, .06), w.pt(u1, z+.1, .06), w.pt(u1, y1, .06), w.pt(u0, y0, .06)], ST, **K); s.quad([w.pt(u0, y0, .28), w.pt(u1, y1, .28), w.pt(u1, y1+.14, .28), w.pt(u0, y0+.14, .28)], ST, **K); s.quad([w.pt(u0, y0+.14, .28), w.pt(u1, y1+.14, .28), w.pt(u1, y1+.14, 0), w.pt(u0, y0+.14, 0)], ST, **K); s.quad([w.pt(u0, y0, 0), w.pt(u1, y1, 0), w.pt(u1, y1, .28), w.pt(u0, y0, .28)], ST, **K)
    c = XS[1]; w.box(c-1., c+1., 6.1, 6.25, 0, .62, ST, 'flrtb', **K); [w.box(p, q, 7.1, 7.15, .55, .6, IR, 'flrtb', dens=.12) for p, q in ((c-1., c+1.),)]; [w.box(u-.012, u+.012, 6.25, 7.1, .56, .585, IR, 'flr', dens=.12) for u in np.linspace(c-.98, c+.98, 15)]
    for g in (-1, 1): p, q = w.pt(c+g*.99, 7.12, .57), w.pt(c+g*.99, 7.12, 0); tube(s, [p, q], .025, IR, 4); [tube(s, [w.pt(c+g*.99, 6.25, d), w.pt(c+g*.99, 7.1, d)], .012, IR, 4) for d in (.15, .3, .45)]
    n = 18; h = (ZC-.45-ZG)/n
    for i in range(n): l = .72 if i % 2 else .48; z = ZG+i*h; [w.box(a, b, z+.012, z+h-.012, 0, .05, ST, 'flrtb', dens=.18) for a, b in ((0, l), (L-l, L))]
    w.face(0, L, ZC-.45, ZC, .05, ST, **K); w.extrude(0, L, [(.05, ZC), (.12, ZC+.03), (.16, ZC+.22), (.46, ZC+.36), (.5, ZC+.58), (0, ZC+.66)], ST, 0, 0, **K); dentils(w, 0, L, ZC+.05, ZC+.2, .16, ST, .3); [w.side(u, ZC-.45, ZC+.6, 0, .42, ST, g, **K) for u, g in ((0, False), (L, True))]
    z = ZC+.66; w.box(0, L, z, z+.3, -.4, .02, ST, 'flrt', **K); w.box(0, L, H-.22, H, -.4, .06, ST, 'flrtb', **K); PR = [0, 3.35, L-3.35-.6, L-.6]; [w.box(p, p+.6, z+.3, H-.22, -.4, .04, ST, 'flr', **K) for p in PR]
    for a, b in zip(PR, PR[1:]):
        m = int((b-a-.6)/.34); [lathe(s, (*w.pt(a+.6+(j+.5)*(b-a-.6)/m, 0, -.18)[:2], z+.3), [(.06, 0), (.11, .3), (.045, .75), (.08, H-.22-z-.3)], ST, 6) for j in range(m)]
    k = len(O)
    for i in range(1, k): a, b = O[i], O[(i+1) % k]; x = edge(s, a, b, 20+i); l = math.dist(a, b); x.face(0, l, G, H-.8, 0, BK, **Q); x.box(0, l, H-.85, H-.7, -.3, .05, ST, 'ftb', **K); i == 3 and [lights(x, c-.7, c+.7, lo, lo+1.8, .08, FR, None, 2, .5, 2., .06) for c in (2.4, 5.3, 8.2) for lo in (1.4, 6.5, 10.5)]
    flat_roof(s, O, H-.9)


SITE = dict(id='osm-way-1567217454', name='41 Chestnut Street (Yawman and Erbe)', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=41, solids=[(H-.8, O)])
