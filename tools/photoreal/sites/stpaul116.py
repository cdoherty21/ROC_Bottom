"""114-144 St. Paul Street: three joined brick fronts between the parking lot and Andrews Street: the 116 lofts, a low front with filled windows and the five-storey corner building.

Outline: OSM way 290746781 (ODbL). Heights: USGS LiDAR (13.4 m, 13.4 m and 21.6 m, back wing 5.9 m). The fronts are read by eye off one street photograph of 116 and two slanted aerial listing photographs; no photo pixels are used.
Roofs follow the aerial photograph, looked at only. The Andrews Street side, the back and the corner building's shop fronts are estimates. The large mural on the south wall is somebody's artwork and is left out: that wall is plain dark paint.
Building frame: origin at the Andrews Street corner, x south along St. Paul Street, y into the block, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import lofts as F

P = [(-1106.3, 754.3), (-1091.3, 698.5), (-1062.0, 706.3), (-1048.0, 710.1), (-1045.6, 710.7), (-1048.3, 720.5), (-1051.7, 733.0), (-1060.7, 766.5)]; O = local(P, P[0], P[1]); BASE = 8.9
B, CR, PN, FR, GM, CB, AW, GN, YD, BR, PK, TR, SW, NB, NS, DK = ('stpaul116_'+n for n in ('brick', 'stone', 'panel', 'frame', 'parapet', 'band', 'valance', 'green', 'yellow', 'boards', 'pink', 'trim', 'south', 'corner', 'cornerstone', 'dark'))
TINT = {B: '76624a', CR: 'b9b09a', PN: '6b5138', FR: '55504a', GM: 'a9a89f', CB: 'd3c9a4', AW: '6a4436', GN: '7c8a35', YD: 'b88a1c', BR: '3a2a24', PK: 'a9877b', TR: '8c7468', SW: '34353a', NB: '9a6a58', NS: 'a8988a', DK: '161719'}
PAINT = {B: ('common', [.98, .82, .62], .88, 1), CR: ('pale', [1.16, 1.1, .96], .8, 1), PN: ('common', [.9, .68, .46], .9, 1), GM: ('pale', [1.06, 1.05, 1.], .8, 1), PK: ('common', [1.4, 1.1, 1.0], .88, 1), SW: ('common', [.42, .43, .47], .9, 1), NB: ('common', [1.28, .86, .7], .88, 1), NS: ('pale', [1.05, .95, .86], .85, 1)}
ROUGH = {FR: .5, AW: .85, GN: .55, YD: .5, CB: .7, BR: .75, DK: .9}
L = O[1][0]; X1, X2 = 18.4, 37.; D1, D2, D3 = 34., 34.7, 27.4; G, H1, H2, LOW = -1.2, 21.6, 13.4, 5.9


def st116(w, a, b):
    """The 116 front: a narrow bay over the drive and three wide ones, everything framed in cream stone."""
    e = (b-a)/20.8; U = [(1.05, 3.05), (4.3, 8.75), (9.65, 14.05), (15., 19.3)]; U = [(a+p*e, a+q*e) for p, q in U]; X = [a]+[v for u in U for v in u]+[b]; T = 11.65
    for p, q in zip(X[::2], X[1::2]): w.face(p, q, G, T, 0, B, **Q); w.box(p+.06, q-.06, T-.95, T-.3, 0, .14, CR, 'flrtb', **K); w.box(p+.16, q-.16, T-.3, T+.1, 0, .1, CR, 'flr', **K)
    for i, (p, q) in enumerate(U):
        c = (p+q)/2; w.side(p, 3.8, T, -.12, 0, B, True, **K); w.side(q, 3.8, T, -.12, 0, B, False, **K); w.flat(p, q, 3.8, -.12, 0, CR, False, **K); d = -.12; l, r = p+.16, q-.16; W = ((5.0, 7.1), (8.2, 10.1))
        z = 3.8
        for lo, hi in W: w.face(p, q, z, lo, d, B, **Q); w.face(p, l, lo, hi, d, CR, **K); w.face(r, q, lo, hi, d, CR, **K); z = hi
        w.face(p, q, z, T, d, B, **Q)
        for lo, hi in W:                                                                                                         # sash, wide pane, sash
            m = [(l, r)] if i == 0 else [(l, l+(r-l)*.255), (l+(r-l)*.255, l+(r-l)*.745), (l+(r-l)*.745, r)]; w.side(l, lo, hi, d-.2, d, CR, True, **K); w.side(r, lo, hi, d-.2, d, CR, False, **K); w.flat(l, r, hi, d-.2, d, CR, False, **K); w.flat(l, r, lo, d-.2, d, CR, True, **K)
            if i == 0: F.win(w, c, (r-l)/2, lo, hi, 0, 2, FR, d, .2)
            else: [F.win(w, (x+y)/2, (y-x)/2, lo, hi, 0, 1, FR, d, .2) for x, y in (m[0], m[2])]; lights(w, *m[1], lo, hi, d-.1, FR, None, 1, None, 2., .1)
            w.box(p, q, lo-.2, lo, d, .07, CR, 'flrt', **K); w.box(p, q, hi, hi+.18, d, .04, CR, 'flrb', **K)
        for lo, hi in ((4.1, 4.68), (7.42, 7.9), (10.42, 10.72)):
            n = 1 if lo > 4.2 else (2 if i == 0 else 3); k = (q-p)/n
            for j in range(n): x, y = p+j*k+.14, p+(j+1)*k-.14; w.face(x, y, lo, hi, d+.02, PN, **K); [w.box(*s, d, d+.07, CR, 'flrtb', dens=.05) for s in ((x-.09, x, lo-.09, hi+.09), (y, y+.09, lo-.09, hi+.09), (x, y, hi, hi+.09), (x, y, lo-.09, lo))]
        n = 3 if i == 0 else 4; k = (q-p)/n; w.flat(p, q, T, d, 0, CR, False, **K); w.box(p, q, 10.95, 11.1, d, .06, CR, 'flrtb', **K); [w.box(p+j*k-.07, p+j*k+.07, 11.1, T, d, .03, CR, 'flr', dens=.05) for j in range(1, n)]
    F.belt(w, a, b, T, .2, .12, CR); m = round((b-a)/.62); [w.box(a+(j+.3)*(b-a)/m, a+(j+.7)*(b-a)/m, T+.2, T+.52, 0, .34, CR, 'flrb', dens=.05) for j in range(m)]
    w.extrude(a-.05, b+.05, [(.02, T+.2), (.1, T+.5), (.42, T+.56), (.62, T+.8), (.66, T+.95), (0, T+.95)], CR, 0, 0, **K); w.side(a-.05, T+.5, T+.95, 0, .66, CR, False, **K); w.side(b+.05, T+.5, T+.95, 0, .66, CR, True, **K); w.face(a, b, T+.9, H2+.2, .12, GM, **Q); w.box(a-.03, b+.03, H2+.1, H2+.28, -.4, .22, GM, 'flrtb', **K)
    # street level: the drive into the hidden garage, then three shops
    p, q = U[0]; w.face(p, q, G, 3.8, -6., DK, **K); w.side(p, G, 3.8, -6., 0, B, True, **K); w.side(q, G, 3.8, -6., 0, B, False, **K); w.flat(p, q, 3.79, -6., 0, DK, False, **K); w.flat(p, q, .32, -6., .05, GM, True, **K); w.face(p, q, G, .32, .05, GM, **K); [w.box(p+.08, p+.13, z, z+.05, -2.2, -.3, GM, 'flrtb', dens=.05) for z in (.3, .8, 1.3, 1.8, 2.3)]
    for i, (p, q) in enumerate(U[1:]):
        w.side(p, G, 3.8, -.45, 0, GN, True, **K); w.side(q, G, 3.8, -.45, 0, GN, False, **K); w.box(p-.1, q+.1, 2.85, 3.85, -.45, .12, CB, 'flrtb', **K); o = (p, q) if i == 0 else (p, q-1.25); w.face(*o, G, .5, -.3, GN, **K); w.box(*o, .5, .6, -.35, -.2, GN, 'ft', **K)
        if i == 0: D = p+(q-p)*.33; lights(w, p, D, .6, 2.85, -.3, DK, None, 1, None, 3., .08); lights(w, D, D+1.9, .05, 2.85, -.5, DK, None, 2, .76, 3., .09); lights(w, D+1.9, q, .6, 2.85, -.3, DK, None, 1, None, 3., .08); w.face(D, D+1.9, G, .05, -.28, GN, **K); [w.side(u, .05, 2.85, -.55, -.28, DK, g, **K) for u, g in ((D, True), (D+1.9, False))]
        else: lights(w, *o, .6, 2.85, -.3, DK, None, 2, None, 3., .08); w.face(q-1.25, q-1.05, G, 2.85, -.3, GN, **K); lights(w, q-1.05, q-.05, .05, 2.85, -.4, YD, None, 1, .78, 2., .11); w.face(q-1.05, q, G, .05, -.3, GN, **K)
        n = round((q-p)/.36); k = (q-p)/n; w.s.quad([w.pt(p, 2.72, .5), w.pt(q, 2.72, .5), w.pt(q, 2.95, .12), w.pt(p, 2.95, .12)], AW, **K); w.s.quad([w.pt(q, 2.7, .5), w.pt(p, 2.7, .5), w.pt(p, 2.9, .12), w.pt(q, 2.9, .12)], AW, **K)
        [w.box(p+j*k, p+(j+1)*k, 2.5, 2.74, .48, .5, CB if j % 2 else AW, 'fb', dens=.05) for j in range(n)]
        for t in (.3, .7): u = p+(q-p)*t; w.box(u-.02, u+.02, 3.85, 4.5, .02, .07, YD, 'flr', dens=.05); w.box(u-.02, u+.02, 4.45, 4.5, .05, .5, YD, 'flrtb', dens=.05); w.box(u-.13, u+.13, 4.12, 4.42, .4, .66, YD, 'flrtb', dens=.05)
        if i == 1: w.sign('num', (p+q)/2, 3.36, .14, 2.9, .74)


def blank(w, a, b):
    """Painted front with filled windows over a boarded shop."""
    n = 5; e = (b-a)/n; C = [a+(i+.5)*e for i in range(n)]; w.face(a, b, G, 3.9, 0, BR, **Q); [w.box(a+i*e-.09, a+i*e+.09, G, 3.8, 0, .08, BR, 'flr', **K) for i in range(n+1)]; w.box(a, b, 3.7, 4.15, 0, .2, TR, 'flrtb', **K); w.box(C[2]-.95, C[2]+.95, G, 2.3, 0, .05, DK, 'flrt', **K); w.box(C[2]-.02, C[2]+.02, .05, 2.2, .05, .07, TR, 'flr', dens=.1)
    for z0, lo, hi, z1 in ((4.15, 5.0, 7.3, 8.0), (8.0, 8.6, 10.7, 11.5)): F.cells(w, a, b, z0, z1, PK, [(c, 1.15, lo, hi, 0) for c in C], 0, .16); [(w.face(c-1.15, c+1.15, lo, hi, -.16, PK, **K), w.box(c-1.25, c+1.25, lo-.16, lo, 0, .1, TR, 'flrt', **K)) for c in C]
    F.belt(w, a, b, 11.5, .25, .14, TR); F.dentils(w, a, b, 11.78, TR, .5, .34, .24); w.face(a, b, 11.5, H2, 0, PK, **Q); w.extrude(a, b, [(.02, 12.1), (.34, 12.15), (.46, 12.4), (.46, 12.5), (0, 12.5)], TR, 0, 0, **K); F.belt(w, a, b, H2-.2, .3, .14, TR)


def corner(w, a, b, n, door=None):
    """Five-storey building at Andrews Street: arched shops, pairs of windows."""
    e = (b-a)/n; C = [a+(i+.5)*e for i in range(n)]; h = e/2-.62; zs = 4.35-h*.62; w.face(a, b, G, .05, 0, NB, **Q)
    F.cells(w, a, b, .05, 5.1, NB, [(c, h, .55 if i != door else .06, zs, 0) for i, c in enumerate(C)], 0, .35) if 0 else None
    for i, c in enumerate(C):
        l, r = a+i*e, a+(i+1)*e; lo = .06 if i == door else .6; z2 = 2.75; F.cells(w, l, r, .05, 5.25, NB, [(c, h, lo, z2, 1)], 0, .35)
        lights(w, c-h, c+h, lo, z2, -.25, DK, None, 2 if i == door else 3, None, 3., .09); F.win(w, c, h, z2, z2, 1, 3, DK, 0, .33); w.box(c-h, c+h, z2-.07, z2+.09, -.3, -.12, DK, 'ftb', **K)
        F.hood(w, F.curve(c, z2, h+.03), F.curve(c, z2, h+.36), .09, 0, NS)
        if i != door: w.box(c-h-.05, c+h+.05, .46, .6, 0, .1, NS, 'flrt', **K)
    F.belt(w, a, b, 5.25, .35, .2, NS); W = [c+g*e*.23 for c in C for g in (-1, 1)]
    for k in range(4): z = 5.6+k*3.55; F.row(w, a, b, z, z+3.55, NB, W, .62, z+.75, z+2.85, 0, 1, FR, sill=NS, head=NS)
    F.belt(w, a, b, 19.8, .3, .14, NS); w.face(a, b, 19.8, H1, 0, NB, **Q); F.cornice(w, a, b, 20.2, NS, .6, .8, .8, 0, 0); F.belt(w, a, b, H1-.2, .3, .12, NS); F.piers(w, [a+i*e for i in range(1, n)], .3, 5.6, 19.8, .1, NB)


def wall(s, p, q, z0, z1, mat, no, floors=(), cap=CR):
    v = edge(s, p, q, no); l = math.dist(p, q)
    if floors: F.plain(v, l, z0, z1, mat, floors, FR, NS, 3.9, .6)
    else: v.face(0, l, z0, z1, 0, mat, **Q)
    F.coping(v, l, z1, cap); return v


def build(s):
    w = edge(s, O[0], O[1], 1); corner(w, 0, X1, 4, 1); blank(w, X1, X2); st116(w, X2, L); w.side(X1, H2, H1, -.5, 0, NB, True, **K)
    n = edge(s, (0, D1), (0, 0), 2); corner(n, 0, D1, 7)
    up = [(z, z+.8, z+2.8, z+3.4) for z in (6.6, )]; hi = [(z, z+.75, z+2.85, z+3.55) for z in (5.6, 9.15, 12.7, 16.25)]
    wall(s, (L, 0), (L, D3), G, H2+.1, SW, 3); wall(s, (X1, 0), (X1, D1), LOW, H1, NB, 4, [(z, z+.75, z+2.85, z+3.55) for z in (13.6, )]+[(17.15, 17.6, 19.6, 20.2)], NS)
    wall(s, (X1, D1), (0, D1), LOW-.7, H1, NB, 5, hi, NS); wall(s, (X2, D2), (X1, D2), LOW-.7, H2, PK, 6, up, TR); wall(s, (L, D3), (X2, D3), LOW-.7, H2, B, 7, up); wall(s, (X2, D3), (X2, D2), LOW-.7, H2, PK, 8, (), TR)
    R = [(L, D3)]+O[2:]+[(0, D1)]
    for i in range(len(R)-1): wall(s, R[i], R[i+1], G, LOW, SW if i == 0 else B, 20+i, () if math.dist(R[i], R[i+1]) < 8 else [(0, 1.2, 3.2, 4.2)], GM)
    F.flat_roof(s, [(0, D1), (X1, D1), (X1, D2), (X2, D2), (X2, D3), (L, D3)]+O[2:], LOW-.5, 'roof')
    for a, b, d, h, m in ((0, X1, D1, H1, NB), (X1, X2, D2, H2, PK), (X2, L, D3, H2, B)):
        Z = [(a, 0), (b, 0), (b, d), (a, d)]; F.flat_roof(s, Z, h-.7, GM if a == X2 else 'roof'); [edge(s, Z[(i+1) % 4], Z[i], 90+i).face(0, math.dist(Z[i], Z[(i+1) % 4]), h-.7, h+.12, .35, m, **K) for i in range(4)]
    F.box(s, 45, 50, 19.5, 25.5, H2-.7, H2+2.1, GM); F.units(s, [(41, 9, 2.2, 1.8, 1.2), (47, 7, 2, 2, 1.1), (53, 10, 2.4, 1.8, 1.3), (41, 20, 1.6, 1.6, 1.)], H2-.7); F.box(s, 20.5, 23, 27, 30, H2-.7, H2+1.6, PK); F.units(s, [(29, 20, 1.6, 1.6, 1.), (33, 29, 2.2, 2, 1.1)], H2-.7); F.box(s, 2, 5.6, 22, 27, H1-.7, H1+2.2, NB); F.units(s, [(12, 24, 2.4, 2, 1.2)], H1-.7); F.units(s, [(26, 40, 2.4, 2, 1.2), (10, 40, 2, 2, 1.1)], LOW-.5)


SITE = dict(id='osm-way-290746781', name='116 St. Paul Street block', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=116, solids=[(LOW, O), (H1, [(0, 0), (X1, 0), (X1, D1), (0, D1)]), (H2, [(X1, 0), (L, 0), (L, D3), (X2, D3), (X2, D2), (X1, D2)])])
