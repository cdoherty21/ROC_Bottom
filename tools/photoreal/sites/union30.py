"""30 North Union Street, Union Place: a three-storey office building in beige stucco with tall blue-green windows and stepped parapets at both ends of the front.

Outline: OSM way 380301995 (ODbL). Heights: USGS LiDAR. The Union Street front and the near end of the south side were read by eye off one photograph by a tenant and a listing photograph of another side; no photo pixels are used.
The low north wing and the back are estimates.
Building frame: origin at the north end of the Union Street side, x south along it, y away from the street, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(32.844, 457.595), (11.816, 410.691), (62.896, 387.952), (75.74, 416.612), (67.282, 420.454), (56.618, 425.12), (64.714, 443.412)]; O = local(P, P[0], P[1]); BASE = 7.75
ST, RD, CP, FR, BL, GR = ('union30_'+n for n in ('stucco', 'base', 'coping', 'frame', 'letters', 'sign'))
TINT = {ST: 'a69b84', RD: '8c4a38', CP: '4b4c4c', FR: '3f5a5c', BL: '2c4d8e', GR: '20302c'}
PAINT = {ST: ('pale', [1.07, .99, .83], .92, .45), RD: ('pale', [.92, .5, .38], .85, .45)}
ROUGH = {CP: .5, FR: .4, GR: .5}
L = O[1][0]; D = math.dist(P[1], P[2]); G = -.6; X0 = 19.7; H = 14.2; HL = 4.9
T_ = local([(24.78, 439.6), (11.816, 410.691), (62.896, 387.952), (75.74, 416.612), (67.282, 420.454), (56.618, 425.12)], P[0], P[1])


def tall(w, a, b, lo, hi, arch=False, n=2):
    """Two-storey window; the end ones have a flat arch."""
    if arch:
        rise = .55; pts = [(a+(b-a)*i/8, hi-rise+rise*math.sin(math.pi*i/8)) for i in range(9)]; lights(w, a, b, lo, hi, -.16, FR, FR, n, None, 3., .08)
        for (u0, z0), (u1, z1) in zip(pts, pts[1:]): w.s.quad([w.pt(u0, z0, 0), w.pt(u1, z1, 0), w.pt(u1, hi+.01, 0), w.pt(u0, hi+.01, 0)], ST, uv=[(u0, z0), (u1, z1), (u1, hi), (u0, hi)], **K); w.s.quad([w.pt(u0, z0, -.2), w.pt(u1, z1, -.2), w.pt(u1, z1, 0), w.pt(u0, z0, 0)], ST, **K)
    else: lights(w, a, b, lo, hi, -.16, FR, FR, n, None, 3., .08)
    [w.box(a, b, z-.03, z+.03, -.24, -.14, FR, 'ftb', dens=.12) for z in [lo+1.35, lo+2.3, lo+4.1, hi-1.25]+([] if arch else [hi-.45])]


def build(s):
    w = edge(s, O[0], O[1], 1); q = L-X0; pv = 4.6; mw = (q-2*pv)/4; C = [X0+pv/2]+[X0+pv+(i+.5)*mw for i in range(4)]+[L-pv/2]; hw = [1.35]+[1.6]*4+[1.35]
    up_ = [(c-h, c+h, 5.0, 12.1 if i in (0, 5) else 11.9) for i, (c, h) in enumerate(zip(C, hw))]; lo_ = [(c-h, c+h, .95, 3.65) for c, h in zip(C, hw)]; lo_[3] = (C[3]-1.6, C[3]+1.6, .05, 3.65); cut(w, X0, L, G, 12.6, up_+lo_, ST, .22)
    for i, o in enumerate(up_): tall(w, *o, i in (0, 5)); w.box(o[0]-.12, o[1]+.12, 4.86, 5.0, 0, .12, ST, 'flrtb', **K)
    for i, o in enumerate(lo_): lights(w, *o, -.16, FR, FR, 3, .72, 3., .08)
    for a, b in ((X0, lo_[3][0]), (lo_[3][1], L)): w.box(a, b, G, .75, 0, .1, RD, 'flrt', **K); w.box(a, b, .72, .88, 0, .15, RD, 'flrtb', **K)
    for a, b in ((X0, X0+pv), (L-pv, L)): [w.box(p, r, G, 12.6, 0, .22, ST, 'flr', **Q) for p, r in ((a, a+.75), (b-.75, b))]
    for a, b in zip(C[1:4], C[2:5]): m = (a+b)/2; w.box(m-.35, m+.35, G, 12.6, 0, .12, ST, 'flr', **Q)
    w.box(X0, L, 4.1, 4.25, 0, .06, ST, 'ftb', **K); w.box(X0, L, 12.55, H, -.4, .38, ST, 'flrtb', **Q); w.box(X0-.04, L+.04, H, H+.14, -.45, .44, CP, 'flrtb', **K)
    for a, b in ((X0, X0+pv), (L-pv, L)):
        m = (a+b)/2; w.box(a-.1, b+.1, 12.5, H+.15, -.4, .6, ST, 'flrtb', **K)
        for k, (h, z) in enumerate(((2.1, H+.45), (1.45, H+.75), (.8, H+1.05))): w.box(m-h, m+h, H+.1, z, -.35+k*.01, .58, ST, 'flr', **K); w.box(m-h-.04, m+h+.04, z, z+.1, -.4, .64, CP, 'flrtb', **K)
    w.sign('n30', L-.4, 3.1, .26, .62, .4)
    # south side: plain near the street, then the same tall windows
    e = edge(s, O[1], O[2], 20); cs = [10.5+i*5.2 for i in range(9)]; op = [(c-1.6, c+1.6, 5., 11.9) for c in cs]+[(c-1.6, c+1.6, .95, 3.65) for c in cs]; cut(e, 0, D, G, 12.6, op, ST, .22); [tall(e, *o) for o in op[:9]]; [lights(e, *o, -.16, FR, FR, 3, .72, 3., .08) for o in op[9:]]; e.box(0, D, G, .75, 0, .1, RD, 'flrt', **K); e.box(0, D, 12.55, H, -.4, .2, ST, 'flrtb', **Q); e.box(-.04, D+.04, H, H+.14, -.45, .26, CP, 'flrtb', **K); e.sign('nysut', 4.2, 10.4, .06, 4.6, 1.15); e.box(0, .7, G, 12.6, 0, .22, ST, 'flr', **Q)
    # the rest of the tall part, then the low wing
    n = len(T_)
    for i in (2, 3, 4, 5):
        a, b = T_[i], T_[(i+1) % n]; x = edge(s, a, b, 30+i); l = math.dist(a, b); k = int(l//5.4); z0 = HL-.2 if i == 5 else G; o = [((j+.5)*l/k-1.5, (j+.5)*l/k+1.5, 5.3, 11.8) for j in range(k)]; o2 = [] if i == 5 else [(p, r, .95, 3.5) for p, r, *_ in o]; cut(x, 0, l, z0, H, o+o2, ST, .22); [tall(x, *t) for t in o]; [lights(x, *t, -.16, FR, FR, 3, .72, 3., .08) for t in o2]; x.box(0, l, H, H+.14, -.4, .1, CP, 'flrtb', **K)
    for a, b in ((O[5], O[6]), (O[6], O[0]), (O[0], (X0, 0))): x = edge(s, a, b, 50); l = math.dist(a, b); k = max(1, int(l//5.)); o = [((j+.5)*l/k-1.4, (j+.5)*l/k+1.4, .95, 3.5) for j in range(k)]; cut(x, 0, l, G, HL, o, ST, .22); [lights(x, *t, -.16, FR, FR, 3, .72, 3., .08) for t in o]; x.box(0, l, G, .75, 0, .1, RD, 'flrt', **K); x.box(0, l, HL-.1, HL+.08, -.35, .12, CP, 'flrtb', **K)
    flat_roof(s, T_, H-.1); flat_roof(s, [O[0], (X0, 0), T_[5], O[5], O[6]], HL-.1); r = local([(67., 409.), (71., 407.2), (74., 414.), (70., 415.8)], P[0], P[1]); [edge(s, r[i], r[(i+1) % 4], 60).face(0, math.dist(r[i], r[(i+1) % 4]), H-.1, 17.6, 0, ST, **Q) for i in range(4)]; flat_roof(s, r, 17.6)
    # sign stand on the walk
    m = edge(s, (L+1.6, -1.5), (L+4., -1.5), 70); m.box(0, 2.4, G, 3., -.35, 0, GR, 'flrt', **K); m.sign('place', 1.2, 2.55, .02, 2., .26); b_ = edge(s, (L+4., -1.15), (L+1.6, -1.15), 71); b_.face(0, 2.4, G, 3., 0, GR, **K); b_.sign('place', 1.2, 2.55, .02, 2., .26)


SITE = dict(id='osm-way-380301995', name='30 North Union Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=30, solids=[(4.9, O), (H, T_)])
