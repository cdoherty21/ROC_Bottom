"""Rochester Contemporary Art Center, 137 East Avenue: plain white stone front with one large window two storeys tall and small windows under carved panels.

Outline: OSM way 220617060 (ODbL). Height: USGS LiDAR. The front is read by eye off an edited photograph on the Current Seen site and a night picture on the center's own site; no photo pixels are used. The side toward Christ Church's lawn
follows the night picture for its first two windows; the rest and the back are estimates.
Building frame: origin at the lawn end of the East Avenue front, x north-west along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, fill, hood, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-368.903, 405.922), (-380.568, 410.32), (-393.835, 375.704), (-382.058, 371.258)]; O = local(P, P[0], P[1]); BASE = 10.7
S, TR, FR, CV, DO, B = ('roco_'+n for n in ('stone', 'trim', 'frame', 'carving', 'door', 'side'))
TINT = {S: 'b8b6b0', TR: 'aaa8a1', FR: '1c1d1e', CV: '9b978c', DO: '8a8884', B: 'aba89f'}
PAINT = {S: ('pale', [1.08, 1.09, 1.08], .75, .7), TR: ('pale', [.98, .98, .95], .8, .7), CV: ('pale', [.86, .84, .78], .85, 1), B: ('pale', [1.0, .99, .95], .85, 1)}
ROUGH = {FR: .35, DO: .6}
L = O[1][0]; Y = O[2][1]; TOP = 10.9; G = -.6


def build(s):
    w = edge(s, O[0], O[1], 1); a, b = 2.55, L-2.75; z0, z1 = .85, 9.15
    w.face(0, a, 9.15, TOP, 0, S, **Q); w.face(b, L, 9.15, TOP, 0, S, **Q); w.face(a, b, z1, TOP, 0, S, **Q); w.face(a, b, G, z0, 0, S, **Q)
    for u0, u1, c, h, dc, dh, dz in ((0, a, 1.25, .5, 1.3, .46, 3.5), (b, L, L-1.2, .55, L-1.2, .5, 2.8)):
        cells(w, u0, u1, G, 4.4, S, [(dc, dh, .02, dz, 0)], 0, .3); cells(w, u0, u1, 4.4, 9.15, S, [(c, h, 6.45, 8.5, 0)], 0, .2); sc.glass(w, c-h, c+h, 6.45, 8.5, -.15, 0, (c-1.2, 5.6), .85, None); w.box(c-h-.05, c+h+.05, 6.2, 6.45, 0, .06, TR, 'flrtb', **K)
        q = curve(c, 8.6, h+.02, 1); fill(w, q, 8.55, .03, CV); hood(w, q, curve(c, 8.6, h+.09, 1), .06, 0, TR); [w.box(c+g*.22-.1, c+g*.22+.1, 8.68, 8.82, .03, .07, CV, 'flrtb', dens=.3) for g in (-1, 0, 1)]
    lights(w, .84, 1.76, .02, 3.5, -.25, FR, None, 1, None, 2., .16); w.face(L-1.7, L-.7, .02, 2.8, -.25, DO, **K)
    # the big window
    for g, u in ((True, a), (False, b)): w.side(u, z0, z1, -.35, 0, S, g, **K)
    w.flat(a, b, z0, -.35, 0, TR, True, **K); w.flat(a, b, z1, -.35, 0, S, False, **K); e = (b-a)/4
    for lo, hi in ((z0, 3.55), (3.55, 5.75), (6.4, 8.6)): [sc.glass(w, a+i*e, a+(i+1)*e, lo, hi, -.3, 0, (a+i*e-1, .1), .05, None) for i in range(4)]
    w.face(a, b, 5.75, 6.4, -.29, 'roco_frame', **K); w.face(a, b, 8.6, z1, -.29, FR, **K); [w.box(a+i*e-.05, a+i*e+.05, z0, z1, -.3, -.18, FR, 'flr', dens=.2) for i in range(1, 4)]; [w.box(a, b, z-.05, z+.05, -.3, -.18, FR, 'ftb', dens=.2) for z in (z0+.05, 3.55, 5.75, 6.4, 8.6, z1-.05)]; [w.box(u, u+.08, z0, z1, -.3, -.18, FR, 'flr', dens=.2) for u in (a, b-.08)]
    for g, q in ((-1, 0), (1, 0)): pass
    w.box(a-.32, b+.32, z1+.12, z1+.3, 0, .1, TR, 'flrtb', **K); [w.box(u, u+.14, z0-.1, z1+.12, 0, .05, TR, 'flr', **K) for u in (a-.3, b+.16)]
    w.sign('one', (a+b)/2, 5.32, -.16, 4.2, .62); w.sign('two', (a+b)/2, 4.68, -.16, 6., .66); w.sign('three', (a+b)/2, 4.05, -.16, 3.6, .5)
    # stepped parapet with small scrolls
    w.box(2.3, L-2.5, TOP, TOP+.42, -.35, 0, S, 'flr', **Q); w.box(2.25, L-2.45, TOP+.42, TOP+.52, -.4, .06, TR, 'flrtb', **K); [w.box(p, q, TOP-.02, TOP+.08, -.4, .06, TR, 'flrtb', **K) for p, q in ((-.05, 2.3), (L-2.5, L+.05))]
    for c, g in ((2.3, -1), (L-2.5, 1)): t = [(c+g*x, TOP+.08+y) for x, y in ((0, .36), (.4, .3), (.8, .14), (1.2, 0))]; [s.quad([w.pt(p[0], TOP+.06, .02), w.pt(q[0], TOP+.06, .02), w.pt(q[0], q[1], .02), w.pt(p[0], p[1], .02)][:: (1 if g > 0 else -1)], CV, **K) for p, q in zip(t, t[1:])]
    for i in (1, 2, 3):
        v = edge(s, O[i], O[(i+1) % 4], 5+i); l = math.dist(O[i], O[(i+1) % 4]); n = round(l/4.6); C = [(j+.5)*l/n for j in range(n)]
        if i == 1: v.face(0, l, G, TOP-.2, 0, B, **Q)
        else:
            for lo, hi, a0, a1 in ((.5, 4.1, G, 5.), (6.1, 8.7, 5., TOP-.2)): cells(v, 0, l, a0, a1, B, [(c, .85, lo, hi, 0) for c in C], 0, .22); [lights(v, c-.85, c+.85, lo, hi, -.14, FR, None, 2, .62, 1.5, .07) for c in C]
        v.box(0, l, TOP-.2, TOP, -.35, .05, TR, 'flrtb', **K)
    flat_roof(s, O, TOP-.5, 'roof')


SITE = dict(id='osm-way-220617060', name='Rochester Contemporary Art Center', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=137, solids=[(TOP, O)])
