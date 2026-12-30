"""120 East Avenue, the former Rochester Club: red brick over a pale stone ground storey with arched windows, wide windows on the second floor and pairs above.

Outline: OSM way 127291705 (ODbL). Height: USGS LiDAR. The corner is read by eye off a photograph in the Rochester Business Journal (2025), the entrance stair off a WHEC picture (2026); no photo pixels are used. The far half of the
East Avenue front repeats the photographed bays; the back, the west side and the low side wing are estimates.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, over, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-424.748, 452.091), (-401.186, 443.455), (-395.011, 460.16), (-390.601, 458.544), (-386.651, 468.871), (-414.823, 479.463)]; O = local(P, P[0], P[1]); BASE = 11.1
B, S, FR, AW, GN, DO, IR = ('clubcenter_'+n for n in ('brick', 'stone', 'frame', 'awning', 'granite', 'door', 'iron'))
TINT = {B: '6e3a30', S: 'a9a18f', FR: '77756c', AW: '141518', GN: '7f7b74', DO: '5e2f1c', IR: '202122'}
PAINT = {B: ('common', 4.3, .88, 1), S: ('pale', [1.12, 1.05, .92], .88, 1), GN: ('pale', [.8, .77, .72], .9, 1)}
ROUGH = {FR: .5, AW: .85, DO: .45, IR: .5}
L = O[1][0]; TOP = 14.6; G = -2.4; ZS = 5.7; N = 6; E = (L-1.2)/N


def seg(c, z, h, r, n=10): return [(c-h+2*h*i/n, z+r*(1-(2*i/n-1)**2)) for i in range(n+1)]


def arch(w, u0, u1, c, h=1.6):
    """Stone bay with a flat arched window under a rounded black awning."""
    s = w.s; w.face(u0, c-h, G, 5.2, 0, S, **Q); w.face(c+h, u1, G, 5.2, 0, S, **Q); w.face(c-h, c+h, G, 1.35, 0, S, **Q); over(w, seg(c, 4.1, h, .75), 5.2, S, 0, .35); [w.side(c+g*h, 1.35, 4.1, -.35, 0, S, g < 0, **Q) for g in (-1, 1)]; w.flat(c-h, c+h, 1.35, -.35, .06, S, True, **K)
    lights(w, c-h, c+h, 1.35, 4.1, -.25, FR, None, 5, .8, 3., .08); p = seg(c, 4.05, h-.02, .78); w.face(c-h, c+h, 4.05, 4.15, -.2, AW, **K); d = [.12+.95*math.sqrt(max(0, 1-(2*i/10-1)**2)) for i in range(11)]
    for i in range(10): a, b = p[i], p[i+1]; q = [w.pt(a[0], 3.95, d[i]), w.pt(b[0], 3.95, d[i+1]), w.pt(b[0], b[1], .02), w.pt(a[0], a[1], .02)]; s.quad(q, AW, **K); s.quad(q[::-1], AW, **K); v = [w.pt(a[0], 3.72, d[i]), w.pt(b[0], 3.72, d[i+1]), w.pt(b[0], 3.95, d[i+1]), w.pt(a[0], 3.95, d[i])]; s.quad(v, AW, **K); s.quad(v[::-1], AW, **K)


def lintel(w, c, h, z): w.box(c-h-.18, c+h+.18, z, z+.36, -.02, .05, S, 'flrtb', **K); w.box(c-.12, c+.12, z, z+.48, -.02, .09, S, 'flrtb', **K)


def upper(w, l, wide, two, three):
    """Second and third floors: wide windows, single windows, stone bands."""
    items = [(c, 1.55, 6.65, 9.0, 0) for c in wide]+[(c, .5, 6.65, 9.0, 0) for c in two]; cells(w, 0, l, ZS, 9.9, B, items, 0, .22); [lights(w, c-1.55, c+1.55, 6.65, 9.0, -.14, FR, None, 5, .76, 2., .07) for c in wide]; [sc.sash(w, c-.5, c+.5, 6.65, 9.0, -.12, (c-1.2, 5.8), True, .4, None, .07, FR) for c in two]
    cells(w, 0, l, 9.9, 13.1, B, [(c, .48, 10.6, 12.35, 0) for c in three], 0, .2); [sc.sash(w, c-.48, c+.48, 10.6, 12.35, -.12, (c-1.2, 9.8), True, .4, None, .07, FR) for c in three]
    for c, h, z0, z1 in [(c, 1.55, 6.65, 9.) for c in wide]+[(c, .5, 6.65, 9.) for c in two]+[(c, .48, 10.6, 12.35) for c in three]: lintel(w, c, h, z1); w.box(c-h-.1, c+h+.1, z0-.14, z0, -.02, .09, S, 'flrtb', **K)
    w.box(0, l, 13.1, 13.5, 0, .05, S, 'flrtb', **K); w.face(0, l, 13.1, TOP, 0, B, **Q); w.box(-.05, l+.05, TOP-.02, TOP+.2, -.4, .12, S, 'flrtb', **K)


def quoins(w, u, g):
    z = ZS; k = 0
    while z < 13.0: e = .62 if k % 2 else .36; a, b = sorted((u, u+g*e)); w.box(a, b, z, z+.33, 0, .06, S, 'flrtb', **K); z += .34; k += 1


def build(s):
    w = edge(s, O[0], O[1], 1); C = [.6+(i+.5)*E for i in range(N)]; de = 2                                    # entrance in the third bay from the west: an estimate
    for i, c in enumerate(C):
        u0, u1 = (0 if i == 0 else c-E/2), (L if i == N-1 else c+E/2)
        if i != de: arch(w, u0, u1, c); continue
        cells(w, u0, u1, G, 5.2, S, [(c, 1.15, 1.35, 4.2, 0)], 0, .8); w.face(c-1.15, c+1.15, 1.35, 4.2, -.75, DO, **K); [lights(w, c+g*.5-.28, c+g*.5+.28, 2.2, 3.7, -.68, DO, None, 1, None, 2., .06) for g in (-1, 1)]; w.box(c-1.5, c+1.5, 4.25, 4.6, 0, .25, S, 'flrtb', **K)
        for k in range(8): z = 1.35-k*.17; w.box(c-1.5, c+1.5, G, z, -.7, .9+k*.3, GN, 'flrt', **K)
        for g in (-1, 1): r = [w.pt(c+g*1.55, 2.3, .5), w.pt(c+g*1.55, 2.3, 1.0), w.pt(c+g*1.55, 1.0, 3.1)]; [tube(s, [q-[0, 0, dz] for q in r], .025, IR, 5) for dz in (0, .3, .6)]; [tube(s, [q-[0, 0, 1.0], q], .03, IR, 5) for q in r]
    for v, l in ((w, L),): v.face(0, l, 5.2, ZS, 0, S, **Q); v.box(-.06, l+.06, 5.35, 5.72, 0, .16, S, 'flrtb', **K); v.box(-.03, l+.03, .9, 1.05, 0, .06, S, 'flrtb', **K)
    upper(w, L, C, [], [c+g*.98 for c in C for g in (-1, 1)]); quoins(w, 0, 1); quoins(w, L, -1); w.box(L/2-.5, L/2+.5, 12.9, 14.3, .05, .2, S, 'flrtb', **K); [tube(s, [w.pt(c, 9.6, 0), w.pt(c, 11.6, 3.6)], .04, 'steel', 6) for c in (L/2-1.9, L/2+1.9)]
    # side toward the alley: one stone bay, then brick
    w = edge(s, O[1], O[2], 11); l = math.dist(O[1], O[2]); arch(w, 0, 4.9, 2.5); w.face(0, 4.9, 5.2, ZS, 0, S, **Q); w.box(-.06, 4.95, 5.35, 5.72, 0, .16, S, 'flrtb', **K); cells(w, 4.9, l, G, ZS, B, [(6.7, 1.35, 1.35, 3.9, 0)], 0, .22); lights(w, 5.35, 8.05, 1.35, 3.9, -.14, FR, None, 3, None, 2., .08); upper(w, l, [2.5], [6.1, 8.9, 11.7, 14.5], [1.4, 3.8, 6.6, 9.4, 12.2, 15.]); quoins(w, 0, 1)
    n = len(O)
    for i in range(2, n):
        v = edge(s, O[i], O[(i+1) % n], 21+i); l = math.dist(O[i], O[(i+1) % n]); k = max(1, round(l/3.2)); T = [(j+.5)*l/k for j in range(k)]; v.face(0, l, G, 1.2, 0, B, **Q); z = 1.2
        for lo, hi, t in ((1.8, 3.9, 5.7), (6.65, 8.8, 9.9), (10.6, 12.35, 13.1)): cells(v, 0, l, z, t, B, [(c, .5, lo, hi, 0) for c in T], 0, .2); [sc.sash(v, c-.5, c+.5, lo, hi, -.12, (c-1.2, lo-.8), True, .4, None, .07, FR) for c in T]; [v.box(c-.6, c+.6, lo-.14, lo, -.02, .08, S, 'flrtb', **K) for c in T]; z = t
        v.face(0, l, 13.1, TOP, 0, B, **Q); v.box(-.03, l+.03, TOP-.02, TOP+.2, -.4, .1, S, 'flrtb', **K)
    # low side wing in the angle
    x0, y0 = O[1][0], 9.2; x1, y1 = O[2]; R = [(x0+.02, y0), (x0+4.7, y0), (x0+4.7, y1), (x0+.02, y1)]
    for i in (0, 1): v = edge(s, R[i], R[i+1], 41+i); l = math.dist(R[i], R[i+1]); k = 1 if i == 0 else 2; T = [(j+.5)*l/k for j in range(k)]; cells(v, 0, l, G, 4.4, S, [(c, 1.5, 1.35, 3.4, 0) for c in T], 0, .22); [lights(v, c-1.5, c+1.5, 1.35, 3.4, -.14, FR, None, 3, None, 2., .09) for c in T]; v.box(-.1, l+.1, 4.1, 4.6, -.3, .22, S, 'flrtb', **K)
    flat_roof(s, R, 4.4, 'roof'); flat_roof(s, O, TOP-.5, 'roof')


SITE = dict(id='osm-way-127291705', name='120 East Avenue (former Rochester Club)', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=120, solids=[(TOP, O), (4.4, [(L, 9.2), (L+4.7, 9.2), (L+4.7, O[2][1]), (L, O[2][1])])])
