"""Tower 280 at Midtown, 280 East Broad Street: the old Midtown Tower reclad in light metal panels, four new glass storeys on top, and a new stone and glass podium.

Outline: OSM way 608174740 (ODbL). Heights: USGS LiDAR (podium 9.8 and 14.6 m, slab 52.3 m, top 67.8 m). Fronts read by eye off photographs on the sites of EC4B and Buckingham Properties and one by Warren LeMay on
Wikimedia Commons (CC BY-SA 2.0); no photo pixels are used. North, west and the south side of the tower follow the photographs; the podium toward Broad Street and Chestnut Street and the window rhythm of the podium are estimates.
Building frame: origin near the middle of the Broad Street side, x east, y north, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-655.29, 274.856), (-626.085, 283.064), (-626.689, 302.136), (-629.542, 311.663), (-626.008, 312.765), (-623.925, 318.503), (-631.592, 321.376), (-629.496, 327.003), (-634.019, 328.366), (-644.485, 365.01), (-684.184, 354.061), (-686.663, 362.542), (-721.808, 353.042), (-699.565, 274.311), (-681.098, 274.07), (-684.448, 285.924), (-675.641, 288.852), (-674.187, 284.038), (-669.362, 285.588), (-665.145, 286.936), (-666.17, 291.136), (-660.335, 292.689)]
O = local(P, P[0], P[1]); BASE = 12.8
M, ST, FR, RU, GT, IR = ('tower280_'+n for n in ('panel', 'stone', 'frame', 'rust', 'mullion', 'iron'))
TINT = {M: 'a6a8a8', ST: 'a09584', FR: '8d9091', RU: '7a4128', GT: '56635f', IR: '2c2e30'}
PAINT = {M: ('pale', [.99, 1.03, 1.06], .6, .7), ST: ('pale', [1.06, .98, .86], .8, 1)}
ROUGH = {FR: .45, RU: .6, GT: .4, IR: .5}
Z1, Z2, TS, TG = 9.8, 14.6, 52.3, 67.8; SX, SY = (-42.7, 20.6), (15., 48.); GX, GY = (-42.2, 19.8), (17., 41.5); F = (TS-Z2)/10; RH = (1, .45, 1.4, .9, 1.4, .45, 1)          # podium windows: a rhythm of narrow and wide


def slab(s):
    R = [(SX[0], SY[0]), (SX[1], SY[0]), (SX[1], SY[1]), (SX[0], SY[1])]
    for i in range(4):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, i*3); L = math.dist(a, b); n = round((L-1.2)/1.92); e = (L-1.2)/n; C = [.6+(j+.5)*e for j in range(n)]
        for k in range(10):
            z = Z2+k*F; cells(w, 0, L, z, z+F, M, [(c, .46, z+1.0, z+2.95, 0) for c in C], 0, .16)
            for c in C: sc.glass(w, c-.46, c+.46, z+1., z+2.95, -.13, 0, (c-1.2, z+.1), float(sc.rng.choice([0, .3, .5, .6, .9])), None)
        for j in range(0, n+1): c = .6+j*e; w.box(c-.05, c+.05, Z2, TS-.9, 0, .1, M, 'flr', dens=.3)
        w.box(-.12, L+.12, TS-.5, TS+.25, -.4, .16, FR, 'flrtb', **K); lights(w, .4, L-.4, Z1, Z2-.5, -.5, IR, None, round(L/2.2), None, 3., .08); w.box(-.05, L+.05, Z2-.5, Z2+.05, -.6, .08, FR, 'ftb', **K)
    flat_roof(s, R, TS-.05, 'roof')


def top(s):
    """Four storeys of green glass, some of the panes solid."""
    R = [(GX[0], GY[0]), (GX[1], GY[0]), (GX[1], GY[1]), (GX[0], GY[1])]; f = (TG-TS-.5)/4
    for i in range(4):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, 20+i); L = math.dist(a, b); n = round(L/1.55); e = L/n
        for k in range(4):
            z = TS+k*f; w.face(0, L, z, z+.85, 0, GT, dens=.25)
            for j in range(0, n, 2):
                u0, u1 = j*e, min(n, j+2)*e
                if sc.rng.random() < .28: w.face(u0, u1, z+.85, z+f, -.01, GT, dens=.25)
                else: sc.glass(w, u0, u1, z+.85, z+f, -.02, 0, (u0-1, z+.1), float(sc.rng.choice([0, 0, .3])), None)
            w.box(0, L, z+.82, z+.9, -.02, .05, FR, 'ftb', dens=.2); w.box(0, L, z-.04, z+.04, -.02, .05, FR, 'ftb', dens=.2)
        for j in range(n+1): w.box(max(0, j*e-.035), min(L, j*e+.035), TS, TG-.4, -.02, .07, FR, 'flr', dens=.2)
        w.box(-.08, L+.08, TG-.5, TG, -.4, .1, FR, 'flrtb', **K)
    flat_roof(s, R, TG-.2, 'roof'); prism(s, [(-23.4, 25), (-15., 25), (-15., 32.5), (-23.4, 32.5)], TG-.2, 72., M, .2, 'roof'); prism(s, [(-3.3, 27.5), (3., 27.5), (3., 36.8), (-3.3, 36.8)], TG-.2, 72., M, .2, 'roof')
    # white framed box on the south side at the foot of the glass
    a, b = -6., 20.4; w = edge(s, (a, 13.4), (b, 13.4), 31); L = b-a; z0, z1 = TS-.9, TS+3.6; n = 11; e = L/n; cells(w, 0, L, z0, z1, FR, [((j+.5)*e, e/2-.22, z0+1., z1-.7, 0) for j in range(n)], 0, .3)
    for j in range(n): sc.glass(w, j*e+.22, (j+1)*e-.22, z0+1., z1-.7, -.25, 0, (j*e-1, z0), .3, None)
    for u, r in ((0, False), (L, True)): w.side(u, z0, z1, -3.7, 0, FR, r, **K)
    w.flat(0, L, z0, -1.7, 0, FR, False, **K); s.quad([(a, 13.4, z1), (b, 13.4, z1), (b, 17., z1), (a, 17., z1)], FR, **K)


def stone(w, L, z1, rows, g=-.6, shops=True):
    """Stone front: framed shop openings below, rows of narrow and wide windows above."""
    n = max(1, round(L/13.)); e = L/n; S = [((i+.5)*e, 3.1, .15, 3.7, 0) for i in range(n)] if shops else []
    cells(w, 0, L, g, 5., ST, S, 0, .35) if S else w.face(0, L, g, 5., 0, ST, **Q)
    for c, h, lo, hi, _ in S: lights(w, c-h, c+h, lo, hi, -.3, IR, None, 4, None, 3., .08); [w.box(*q, -.3, .22, IR, 'flrtb', **K) for q in ((c-h-.3, c-h, g, hi+.35), (c+h, c+h+.3, g, hi+.35), (c-h, c+h, hi, hi+.35))]
    W, u, i = [], 1.6, 0
    while u < L-2.2: h = RH[i % 7]*.95; W += [(u+h, h)] if u+2*h < L-1. else []; u += 2*h+1.25; i += 1
    z = 5.
    for lo, hi in rows: t = (z1 if (lo, hi) == rows[-1] else hi+1.6); cells(w, 0, L, z, t, ST, [(c, h, lo, hi, 0) for c, h in W], 0, .28); [lights(w, c-h, c+h, lo, hi, -.2, IR, None, 1 if h < 1 else 2, None, 2., .07) for c, h in W]; z = t


def frame_box(w, a, b, z0, z1, out, n, bars):
    """Glass wall in a thick metal picture frame standing out from the front."""
    t = .75
    for u0, u1, lo, hi in ((a, b, z0, z0+t), (a, b, z1-t, z1), (a, a+t, z0+t, z1-t), (b-t, b, z0+t, z1-t)): w.face(u0, u1, lo, hi, out, FR, **K)
    w.side(a, z0, z1, 0, out, FR, False, **K); w.side(b, z0, z1, 0, out, FR, True, **K); w.flat(a, b, z0, 0, out, FR, False, **K); w.flat(a, b, z1, -.4, out, FR, True, **K)
    d = out-1.; w.side(a+t, z0+t, z1-t, d, out, FR, True, **K); w.side(b-t, z0+t, z1-t, d, out, FR, False, **K); w.flat(a+t, b-t, z1-t, d, out, FR, False, **K); w.flat(a+t, b-t, z0+t, d, out, FR, True, **K); lights(w, a+t, b-t, z0+t, z1-t, d+.05, IR, GT, n, .5, 4., .1); [w.box(a+t, b-t, z-.2, z+.2, d-.02, d+.1, GT, 'ftb', **K) for z in bars]


def podium(s):
    n = len(O)
    for i in range(n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, 40+i); L = math.dist(a, b)
        if i == 11:                                                       # north end: the big glass picture frame over a stone and glass ground floor
            cells(w, 0, L, -.6, 4.4, ST, [(L*.3, 5.2, .1, 3.7, 0), (L*.72, 6.2, .1, 3.7, 0)], 0, .35); [lights(w, c-h, c+h, .1, 3.7, -.3, IR, None, 6, None, 3., .08) for c, h in ((L*.3, 5.2), (L*.72, 6.2))]; w.face(0, L, 4.4, Z2, 0, ST, **Q); frame_box(w, 0, L, 4.3, Z2+.35, 1.1, 14, (9.1,)); continue
        if i == 12:                                                       # west side: three storeys, a framed entrance bay, then two storeys
            m = 40.; stone(w, m, Z2, [(5.6, 7.7), (10.2, 12.4)]); w.box(0, m, Z2, Z2+.2, -.5, .08, IR, 'flrt', **K)
            v = edge(s, (a[0]+(b[0]-a[0])*m/L, a[1]+(b[1]-a[1])*m/L), b, 70); stone(v, L-m, Z1, [(5.6, 7.7)]); v.box(12., L-m, Z1, Z1+.7, -1., -.3, RU, 'ft', **K); v.box(0, L-m, Z1, Z1+.12, -.6, .06, IR, 'flrt', **K); frame_box(v, .2, 13.5, 4.1, 10.6, 1.6, 9, ()); w.side(m, Z1, Z2, -14., 0, RU, True, **K); continue
        if L > 9: stone(w, L, Z1, [(5.6, 7.7)]); w.box(0, L, Z1, Z1+.7, -1., -.3, RU, 'ft', **K)
        else: w.face(0, L, -.6, Z1, 0, ST, **Q)
        w.box(0, L, Z1, Z1+.12, -.6, .06, IR, 'flrt', **K)
    a, b = O[11], O[10]; e = edge(s, (a[0], 53.3), (a[0], a[1]), 81); e.face(0, a[1]-53.3, Z1, Z2, 0, FR, **Q); q = edge(s, (O[12][0], 53.3), (a[0], 53.3), 82); q.face(0, a[0]-O[12][0], Z1, Z2, 0, FR, **Q)
    flat_roof(s, O, Z1, 'roof'); s.quad([(O[12][0], 53.3, Z2), (a[0], 53.3, Z2), (a[0], a[1], Z2), (O[12][0], O[12][1], Z2)], 'roof', dens=.4)


def build(s): slab(s); top(s); podium(s)


bx = lambda X, Y: [(X[0], Y[0]), (X[1], Y[0]), (X[1], Y[1]), (X[0], Y[1])]
SITE = dict(id='osm-way-608174740', name='Tower 280 at Midtown', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=280, solids=[(Z1, O), (Z2, bx((-42.9, -6.5), (53.3, 92.9))), (TS, bx(SX, SY)), (TG, bx(GX, GY))])
