"""The Hiram Sibley Building, 311 Alexander Street at East Avenue (1925): red brick with limestone corner blocks over an arcade of round arches, a columned centre on both streets and a pediment on Alexander Street.

Outline: OSM way 127291632 (ODbL). Height: USGS LiDAR. Both street sides were read by eye off a photograph on Wikimedia Commons, one in the NY Daily Record (2024) and a customer photograph of the arcade; no photo pixels are used.
Carving (capitals, consoles, the pediment's relief) is simplified. The south and west walls are estimates.
Building frame: origin at the south end of the Alexander Street side, x north along it, y west along East Avenue, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import cells, curve, hood, light, balusters, Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning

P = [(107.81, 186.228), (120.606, 217.269), (89.528, 229.994), (81.186, 209.765), (96.544, 203.475), (94.246, 197.887), (100.603, 195.289), (98.448, 190.065)]; O = local(P, P[0], P[1]); BASE = 9.1
B, ST, GN, FR, AW, NV, CV = ('hiramsibley_'+n for n in ('brick', 'stone', 'granite', 'frame', 'awning', 'navy', 'carved'))
TINT = {B: '6a3427', ST: '9d907a', GN: '6e6a64', FR: '1b1d21', AW: '141416', NV: '1b2432', CV: '8d806b'}
PAINT = {B: ('common', 4.3, .86, .7), ST: ('pale', [1.02, .95, .82], .88, 1), GN: ('pale', [.62, .61, .6], .8, .7), CV: ('pale', [.9, .82, .7], .92, 1)}
ROUGH = {FR: .4, AW: .85, NV: .45}
L = O[1][0]; D = math.dist(P[1], P[2]); G = -.6; N = 11; ZI, ZB, ZF, Z4, ZC, TOP = 3.25, 5.25, 6.15, 13.75, 16.9, 19.2
E_ = lambda l: (l-1.9)/N
bays = lambda l: [.95+E_(l)*(i+.5) for i in range(N)]


def window(w, c, lo, hi, cap=None, d=0., bal=False):
    h = .56; v = float(sc.rng.choice([0., .15, .35])); sc.sash(w, c-h, c+h, lo, hi, d-.2, (c-1.4, lo-.8), True, v, None, .05, FR)
    n = 3                                                            # small panes
    [w.box(c-h+2*h*i/n-.012, c-h+2*h*i/n+.012, lo+.05, hi-.05, d-.17, d-.155, FR, 'f', dens=.1) for i in range(1, n)]; m = 6; [w.box(c-h+.05, c+h-.05, z-.012, z+.012, d-.17, d-.155, FR, 'f', dens=.1) for z in [lo+(hi-lo)*i/m for i in range(1, m) if i != m//2]]
    for a, b in ((c-h-.24, c-h), (c+h, c+h+.24)): w.box(a, b, lo-.05, hi, d, d+.09, ST, 'flrtb', dens=.18)
    w.box(c-h-.24, c+h+.24, hi, hi+.24, d, d+.09, ST, 'flrtb', dens=.18); bal or w.box(c-h-.3, c+h+.3, lo-.2, lo-.05, d, d+.15, ST, 'flrtb', dens=.18)
    if cap: w.box(c-h-.26, c+h+.26, hi+.24, hi+.5, d, d+.12, ST, 'flrtb', dens=.18); w.box(c-h-.38, c+h+.38, hi+.5, hi+.64, d, d+.28, ST, 'flrtb', **K)


def arcade(w, l, doors, plain=()):
    """Street floor: arches on square piers, a fan light in each, awnings over the shop windows, consoles and balcony fronts above."""
    cs = bays(l); r = .98; cells(w, 0, l, .75, ZB-.35, ST, [(c, r, .76, ZI, 1) for c in cs], 0, .55); u = 0
    for c in cs: w.box(u, c-r, G, .75, 0, .06, GN, 'flrt', **K); u = c+r
    w.box(u, l, G, .75, 0, .06, GN, 'flrt', **K)
    for i, c in enumerate(cs):
        hood(w, curve(c, ZI, r, 1, 8), curve(c, ZI, r+.22, 1, 8), .08, 0, ST); [w.box(a, b, ZI-.2, ZI, -.3, .1, ST, 'flrtb', dens=.18) for a, b in ((c-r-.34, c-r+.03), (c+r-.03, c+r+.34))]; light(w, c, ZI, r, 1, -.45, FR); [tube(w.s, [w.pt(c+.34*math.cos(t), ZI+.34*math.sin(t), -.43), w.pt(c+(r-.05)*math.cos(t), ZI+(r-.05)*math.sin(t), -.43)], .02, FR, 4) for t in [math.pi*k/8 for k in range(1, 8)]]
        w.box(c-r, c+r, ZI-.1, ZI+.06, -.5, -.36, FR, 'ftb', **K)
        if i not in doors: w.face(c-r, c+r, G, .76, 0, GN, **K)
        if i in doors:
            w.face(c-r, c+r, G, .76, -.5, GN, **K); [w.side(c+g*r, G, .76, -.5, 0, GN, g < 0, **K) for g in (-1, 1)]; lights(w, c-.62, c+.62, .05, 2.45, -.44, NV, NV, 2, None, 3., .13); [w.box(c+g*.8-.18, c+g*.8+.18, .0, 2.6, -.5, -.34, NV, 'flr', **K) for g in (-1, 1)]; w.box(c-r, c+r, 2.45, ZI-.1, -.5, -.36, NV, 'fb', **K); t = [w.pt(c-r, 2.75, -.3), w.pt(c+r, 2.75, -.3), w.pt(c, 3.2, -.3)]; w.s.quad([t[0], t[1], t[2], t[2]], NV, **K); w.box(c-r, c+r, 2.66, 2.76, -.4, -.26, NV, 'ftb', **K)
        elif i in plain: w.face(c-r, c+r, .76, ZI-.1, -1.6, NV, **K); [w.side(c+g*r, .76, ZI, -1.6, -.5, ST, g < 0, **K) for g in (-1, 1)]; w.flat(c-r, c+r, .76, -1.6, -.5, GN, True, **K)
        else: lights(w, c-r, c+r, .8, ZI-.1, -.45, FR, None, 1, None, 3., .08); w.box(c-.36, c+.36, .22, .45, .06, .075, FR, 'f', **K); awning(w, c-r-.02, c+r+.02, 2.2, ZI+.05, 1.1, [AW], .22)
        for g, z in ((-.62, 0), (0, .02), (.62, 0)): a = c+g; w.box(a-.11, a+.11, 4.42+z*3, ZB-.35, 0, .3, CV, 'flrtb', **K); w.box(a-.13, a+.13, ZB-.52, ZB-.35, 0, .42, CV, 'flrb', **K)
        a, b, d = c-.86, c+.86, .5; w.box(a-.08, b+.08, ZB-.35, ZB-.1, 0, d+.1, ST, 'flrtb', **K); w.box(a, b, ZF-.16, ZF, d-.24, d, ST, 'flrtb', **K); [w.box(p, q, ZB-.1, ZF-.16, 0, d, ST, 'flr', **K) for p, q in ((a, a+.2), (b-.2, b))]
        for k in range(5): p = w.pt(a+.34+k*(b-a-.68)/4, 0, d-.12); lathe(w.s, (p[0], p[1], ZB-.1), [(.06, 0), (.1, .22), (.045, .5), (.07, .74)], ST, 6)
    w.face(0, l, ZB-.35, ZF, 0, ST, **Q); w.box(-.06, l+.06, ZB-.35, ZB-.12, 0, .16, ST, 'flrtb', **K); w.box(-.04, l+.04, ZF-.14, ZF, 0, .1, ST, 'flrtb', **K)


def upper(w, l, pediment):
    cs = bays(l); e = E_(l); a, b = cs[3]-e/2, cs[7]+e/2; D0 = .22
    for u0, u1, m, d, idx in ((0, a, B, 0, range(3)), (a, b, ST, D0, range(3, 8)), (b, l, B, 0, range(8, 11))):
        for lo, hi, z0, z1, cap in ((6.3, 8.7, ZF, 9.45, 1), (10.15, 12.4, 9.45, 13.0 if m == ST else Z4-.4, None)): cells(w, u0, u1, z0, z1, m, [(cs[i], .56, lo, hi, 0) for i in idx], d, .26); [window(w, cs[i], lo, hi, cap, d, cap) for i in idx]
        skip = [4, 5, 6] if pediment and m == ST else []; it = [i for i in idx if i not in skip]; z0 = 14.1 if m == ST else Z4-.4; cells(w, u0, u1, z0, ZC, m, [(cs[i], .56, 14.35, 16.0, 0) for i in it], d, .26); [window(w, cs[i], 14.35, 16.0, None, d) for i in it]
        if m == B: w.box(u0, u1, Z4-.4, Z4-.05, 0, .1, ST, 'flrtb', **K)
    [w.side(u, ZF, ZC, 0, D0, ST, g, **K) for u, g in ((a, False), (b, True))]
    # giant order: flat piers at the ends, four round columns between
    X = [a+.3]+[(cs[i]+cs[i+1])/2 for i in range(3, 7)]+[b-.3]
    for i, u in enumerate(X):
        if i in (0, 5): w.box(u-.32, u+.32, ZF, 12.95, D0, D0+.16, ST, 'flrtb', **K); w.box(u-.4, u+.4, 12.1, 12.95, D0, D0+.3, CV, 'flrtb', **K)
        else:
            w.box(u-.46, u+.46, ZB-.1, ZF, 0, D0+.76, ST, 'flrtb', **K); p = w.pt(u, 0, D0+.3); lathe(w.s, (p[0], p[1], 0), [(.44, ZF), (.44, ZF+.16), (.36, ZF+.3), (.345, 9.), (.3, 12.05), (.33, 12.1), (.31, 12.2), (.42, 12.62), (.36, 12.64), (.46, 12.9), (.46, 12.95)], ST, 16)
            for k in range(8): t = 2*math.pi*k/8; c = (p[0]+.36*math.cos(t), p[1]+.36*math.sin(t)); lathe(w.s, (*c, 12.2), [(.05, 0), (.1, .25), (.02, .42)], CV, 5)
        w.box(u-.24, u+.24, 14.15, 16.55, D0, D0+.12, ST, 'flrtb', **K); w.box(u-.13, u+.13, 14.4, 16.3, D0+.12, D0+.15, CV, 'flrtb', **K)
    d = D0+.62; w.box(a, b, 12.95, 13.65, 0, d, ST, 'flrb', **K); w.box(a-.02, b+.02, 13.16, 13.22, d, d+.04, ST, 'ftb', **K); pediment or w.sign('name', (a+b)/2, 13.43, d+.02, 6.2, .34); w.extrude(a, b, [(d, 13.65), (d+.1, 13.7), (d+.12, 13.85), (d+.38, 13.92), (d+.42, 14.1), (D0, 14.14)], ST, 0, 0, **K); [w.side(u, 13.65, 14.12, 0, d+.38, ST, g, **K) for u, g in ((a, False), (b, True))]; dentils(w, a, b, 13.72, 13.84, d+.1, ST, .24, d)
    if pediment:
        for u, g in ((X[2], -1), (X[3], 1)): tube(w.s, [w.pt(u, 11.3, .9), w.pt(u+g*1.3, 13.6, 3.6)], .045, ST, 6)   # slanted flagpoles, bare
        p, q = X[1]-.6, X[4]+.6; m = (p+q)/2; z0, z1 = 14.12, 16.85; f = d+.1; s = w.s; s.quad([w.pt(p, z0, f-.1), w.pt(q, z0, f-.1), w.pt(m, z1-.2, f-.1), w.pt(m, z1-.2, f-.1)], CV, uv=[(p, z0), (q, z0), (m, z1), (m, z1)], **Q)
        for u, g in ((p, 1), (q, -1)):
            h = .3; A, C = (u-g*.12, z0), (m, z1); fr = [w.pt(A[0], A[1], f+.3), w.pt(C[0], C[1]-.0, f+.3), w.pt(C[0], C[1]+h, f+.3), w.pt(A[0]-g*.1, A[1]+h*.6, f+.3)]; s.quad(fr if g > 0 else fr[::-1], ST, **K); tp = [w.pt(A[0]-g*.1, A[1]+h*.6, f+.3), w.pt(C[0], C[1]+h, f+.3), w.pt(C[0], C[1]+h, 0), w.pt(A[0]-g*.1, A[1]+h*.6, 0)]; s.quad(tp if g > 0 else tp[::-1], ST, **K); bt = [w.pt(A[0], A[1], f+.3), w.pt(A[0], A[1], f-.1), w.pt(C[0], C[1], f-.1), w.pt(C[0], C[1], f+.3)]; s.quad(bt if g > 0 else bt[::-1], ST, **K)
        for k in range(9): t = (k-4)/4; u = m+t*(q-p)*.33; z = z0+.45+(1-abs(t))*.75; sc.disc(w, u, z, .3-.1*abs(t), f-.02, CV, n=8); sc.disc(w, u+.25, z-.2, .2, f, CV, n=8)
    # corner blocks, cornice and roof balustrade
    n = 25; h = (ZC-ZF)/n
    for i in range(0, n, 2): z = ZF+i*h; [w.box(p, q, z, z+h, 0, .05, ST, 'flrtb', dens=.18) for p, q in ((0, .8), (l-.8, l))]
    w.extrude(0, l, [(0, ZC), (.14, ZC+.05), (.18, ZC+.35), (.5, ZC+.5), (.56, ZC+.8), (.1, ZC+.9)], ST, 1, 1, **K); w.box(a, b, ZC-.1, ZC+.88, 0, D0+.34, ST, 'flrb', **K); w.box(a-.1, b+.1, ZC+.5, ZC+.86, 0, D0+.7, ST, 'flrtb', **K)
    zb = ZC+.9; w.box(0, l, zb, zb+.3, -.45, .02, ST, 'ft', **K); w.box(0, l, TOP-.18, TOP, -.45, .04, ST, 'fltrb', **K); g = [0.]+[(p+q)/2 for p, q in zip(cs, cs[1:])]+[l]
    for i, u in enumerate(g): k = .42; p, q = max(0, u-k), min(l, u+k); w.box(p, q, zb, TOP+.06, -.45, .1, ST, 'flrt', **K)
    for i, c in enumerate(cs):
        for j in range(5): p = w.pt(c+(j-2)*.36, 0, -.2); lathe(w.s, (p[0], p[1], zb+.3), [(.06, 0), (.11, .28), (.05, .7), (.08, TOP-.18-zb-.3)], ST, 6)


def build(s):
    al = edge(s, O[0], O[1], 1); ea = edge(s, O[1], O[2], 40); arcade(al, L, (1, 3), (5,)); upper(al, L, True); arcade(ea, D, (1, 3, 7, 9), (5,)); upper(ea, D, False)
    [al.box(bays(L)[5]+g*1.55-.12, bays(L)[5]+g*1.55+.12, 3.0, 3.55, .1, .35, FR, 'flrtb', **K) for g in (-1, 1)]
    n = len(O)
    for i in range(2, n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, 80+i); l = math.dist(a, b); w.face(0, l, G, ZC+.9, 0, B, **Q); w.box(0, l, ZC+.85, ZC+1.15, -.35, .08, ST, 'flrtb', **K); k = int(l//3.2)
        for j in range(k): c = (j+.5)*l/k; [lights(w, c-.55, c+.55, lo, lo+2.1, .08, FR, None, 1, .5, 2., .07) for lo in (6.3, 10.15, 14.0)]
    flat_roof(s, O, ZC+.9)
    R = local([(97., 206.5), (106.5, 209.), (104., 199.), (97.5, 200.)], P[0], P[1]); x0, x1 = min(p[0] for p in R), max(p[0] for p in R); y0, y1 = min(p[1] for p in R)+1, max(p[1] for p in R)-1; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4): w = edge(s, R[i], R[(i+1) % 4], 95); w.face(0, math.dist(R[i], R[(i+1) % 4]), ZC+.85, 21.3, 0, B, **Q)
    flat_roof(s, R, 21.3)


SITE = dict(id='osm-way-127291632', name='Hiram Sibley Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1925, solids=[(ZC, O)])
