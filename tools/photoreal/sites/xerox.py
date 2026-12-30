"""Innovation Square, the former Xerox Tower (1968, Welton Becket): thirty storeys of slim concrete ribs that sweep outward at the foot, standing on concrete feet over a plaza.

Outline: OSM way 108356312 (ODbL). Heights: USGS LiDAR (roof 130 m, ledge at the foot 9 m). Ribs, floors, louvred bands and the curve at the foot read by eye off Warren LeMay's photograph of
April 2024 (Wikimedia Commons, CC BY-SA 2.0) and an aerial photograph on the site of Buckingham Properties; no photo pixels are used. The number of ribs is estimated, all four sides are
treated alike, and the glass lobby under the tower and the low east wing are estimates.
Building frame: origin at the south-west corner, x along the south side, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-719.296, 167.527), (-676.259, 180.028), (-679.18, 190.002), (-684.332, 206.47), (-675.794, 209.106), (-664.767, 209.341), (-670.372, 218.064), (-670.311, 228.656), (-676.984, 224.484), (-687.975, 219.912), (-688.634, 222.289), (-698.013, 219.569), (-731.67, 209.788)]
O = local(P, P[0], P[1]); BASE = 14.0
C, SP, LV, IR = ('xerox_'+n for n in ('concrete', 'spandrel', 'louvre', 'iron'))
TINT = {C: '5d574e', SP: '34373a', LV: '1d1e1f', IR: '2c2d2e'}
PAINT = {C: ('pale', [.56, .52, .455], .92, 1)}
ROUGH = {SP: .45, LV: .7, IR: .5}
X0, X1, Y0, Y1 = 1.9, 42.7, 1.9, 42.4; TOP = 130.1; N = 28; Z0 = 12.6; F = (TOP-3.2-Z0)/29
FOOT = [(2.1, 9.0), (1.55, 9.12), (1.05, 9.45), (.62, 10.1), (.3, 11.), (.1, 11.9), (0, Z0)]             # how far the foot sweeps out, from the ledge up


def face(s, a, b, seed):
    w = edge(s, a, b, seed); L = math.dist(a, b); e = L/N; m = dict(m0=1, m1=1)
    w.extrude(0, L, FOOT, C, 1, 1, **K)
    for k in range(29):
        z = Z0+k*F; lv = (k == 4, 0, 13) if k == 4 else (k == 24, 7, 21) if k == 24 else (False, 0, 0); w.face(0, L, z+F-1.05, z+F, -.02, SP, dens=.25)
        for i in range(0, N, 2):
            if lv[0] and lv[1] <= i < lv[2]: w.face(i*e, (i+2)*e, z, z+F-1.05, -.05, LV, dens=.25); [w.box(i*e, (i+2)*e, z+.25+j*.42, z+.36+j*.42, -.05, .05, SP, 'ftb', dens=.4) for j in range(6)]
            else: sc.glass(w, i*e, (i+2)*e, z, z+F-1.05, -.04, 0, (i*e-1, z-.3), float(sc.rng.choice([0, .2, .5, .8])), None)
    for i in range(N+1):
        c = i*e; h = .23; D = .62; l, r = (0 if i == 0 else c-h), (L if i == N else c+h); w.box(l, r, Z0, TOP-1.6, -.05, D, C, 'flr', dens=.35)
        pts = [(d+D, z) for d, z in FOOT]
        for (d0, z0), (d1, z1) in zip(pts, pts[1:]):
            x = lambda u, d, z: w.pt(u, z, d); w.s.quad([x(l, d0, z0), x(r, d0, z0), x(r, d1, z1), x(l, d1, z1)], C, **K)
            for u, f in ((l, 1), (r, -1)): q = [x(u, d0-D, z0), x(u, d0, z0), x(u, d1, z1), x(u, d1-D, z1)]; w.s.quad(q if f > 0 else q[::-1], C, **K)
    w.face(0, L, Z0+29*F, TOP, 0, C, **Q); w.extrude(0, L, [(.62, TOP-1.6), (.78, TOP-1.5), (.78, TOP), (-.6, TOP+.05)], C, 1, 1, **K)
    # the ribbed ledge at the foot
    w.extrude(0, L, [(2.0, 6.4), (2.1, 6.5), (2.1, 9.0)], C, 1, 1, **K); [w.box(i*e-.19, i*e+.19, 6.5, 8.75, 2.1, 2.6, C, 'flrb', **K) for i in range(N+1)]; w.extrude(0, L, [(2.7, 8.75), (2.72, 9.05), (2.1, 9.08)], C, 1, 1, **K); w.extrude(0, L, [(2.1, 8.75), (2.72, 8.75)], C, 1, 1, **K)


def build(s):
    R = [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)]
    for i in range(4): face(s, R[i], R[(i+1) % 4], i*7)
    flat_roof(s, R, TOP-.3, 'roof'); prism(s, [(X0+11, Y0+11), (X1-11, Y0+11), (X1-11, Y1-11), (X0+11, Y1-11)], TOP-.4, 133.8, SP, .3, 'roof')
    a = [(X0-2, Y0-2), (X1+2, Y0-2), (X1+2, Y1+2), (X0-2, Y1+2)]; s.quad([(x, y, 6.42) for x, y in a[::-1]], C, dens=.25)                       # underside
    for x in np.linspace(X0+1.6, X1-1.6, 6):                               # feet: blunt pyramids standing on their points
        for y in np.linspace(Y0+1.6, Y1-1.6, 6):
            if x in (X0+1.6, X1-1.6) or y in (Y0+1.6, Y1-1.6) or min(x-X0, X1-x, y-Y0, Y1-y) < 2:
                b, t = .75, 1.9; q = lambda r, z: [(x-r, y-r, z), (x+r, y-r, z), (x+r, y+r, z), (x-r, y+r, z)]; lo, mi, hi = q(b, -.6), q(b, 3.2), q(t, 6.42)
                for A, B in ((lo, mi), (mi, hi)): [s.quad([A[i], A[(i+1) % 4], B[(i+1) % 4], B[i]], C, **K) for i in range(4)]
    lob = [(8., 8.), (36.5, 8.), (36.5, 36.5), (8., 36.5)]
    for i in range(4): w = edge(s, lob[i], lob[(i+1) % 4], i); l = 28.5; lights(w, 0, l, .05, 6.35, 0, IR, None, 14, .6, 4., .1); w.box(0, l, -.8, .05, -.2, .02, C, 'ft', **K)
    # low east wing: dark glass between concrete edges
    E = [O[1], O[2], O[3], O[4], O[5], O[6], O[7], O[8], O[9], (X1+2.7, O[9][1]), (X1+2.7, O[1][1])]; W = [O[3], O[4], O[5], O[6], O[7], O[8], O[9]]
    for i in range(len(W)): p, q = W[i], W[(i+1) % len(W)]; w = edge(s, p, q, i); l = math.dist(p, q); w.box(0, l, 5., 6.2, -.3, .3, C, 'flrtb', **K); w.box(0, l, -.8, .35, -.3, .1, C, 'ft', **K); l > .5 and lights(w, 0, l, .35, 5., 0, IR, None, max(1, round(l/1.6)), .6, 3., .09)
    flat_roof(s, W, 6.1, 'roof')


PAVE = 12
SITE = dict(id='osm-way-108356312', name='Innovation Square', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1968,
            solids=[(TOP, [(X0-.6, Y0-.6), (X1+.6, Y0-.6), (X1+.6, Y1+.6), (X0-.6, Y1+.6)], 6.4), (6.4, [(8., 8.), (36.5, 8.), (36.5, 36.5), (8., 36.5)]), (6.2, [O[3], O[4], O[5], O[6], O[7], O[8], O[9]])], clear=[O])
