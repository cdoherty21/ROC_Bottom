"""Farash Place, 255 East Avenue (1986): red-brown brick with a rounded corner and long window bands over sloping brick sills, a dark glass entrance pavilion on round columns, and the white concrete wing to the west.

Outline: OSM ways 108356305 and 127291701 (ODbL). Heights: USGS LiDAR. Fronts read by eye off a 2026 press photograph and three listing photographs; no photo pixels are used. The south side and the back of the white wing are estimates.
Building frame: origin at the north-east end of the white wing's front, x WEST along East Avenue, y south into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of

E = [(-157.672, 311.153), (-169.094, 280.626), (-126.252, 264.367), (-115.329, 294.042), (-116.49, 299.637), (-121.478, 303.093), (-136.816, 307.893), (-143.017, 305.04)]
W = [(-220.612, 290.84), (-180.759, 275.563), (-169.094, 280.626), (-157.672, 311.153), (-205.81, 327.999)]
o, a = W[3], W[4]; OE, OW = local(E, o, a), local(W, o, a); BASE = 8.35
B, SL, FR, SV, GL, BZ, WC, WD, GR, ST = ('farash_'+n for n in ('brick', 'slope', 'frame', 'silver', 'soffit', 'bronze', 'concrete', 'reveal', 'grey', 'stone'))
TINT = {B: '6b4030', SL: '8a5a45', FR: '1c1a19', SV: '8f8f8d', GL: '161413', BZ: '3a2f2c', WC: 'b9b7af', WD: '8c8a83', GR: '4b4b4c', ST: '8b8880'}
PAINT = {B: ('common', 4.3, .88, .7), SL: ('common', 4.3, .8, .7), WC: ('pale', [1.02, 1.05, 1.06], .85, 1), WD: ('pale', [.74, .75, .75], .9, 1), ST: ('pale', [.8, .8, .77], .95, 1)}
ROUGH = {FR: .4, SV: .4, GL: .7, BZ: .3, GR: .6}
G = -.9; H = 17.4; HW = 15.0; FL = [1.45, 5.45, 9.45, 13.45]; WH = 1.5


def strip(w, a, b, lo, n, first=True):
    """One window band: glass set back under a sharp soffit, over a long sloping brick sill."""
    d = -.62; hi = lo+WH; foot = max(lo-1.0, G); w.s.quad([w.pt(a, foot, 0), w.pt(b, foot, 0), w.pt(b, lo, d), w.pt(a, lo, d)], SL, uv=[(a+w.uo, 0), (b+w.uo, 0), (b+w.uo, 1.2), (a+w.uo, 1.2)], **Q)
    w.flat(a, b, hi, d, 0, B, False, **K); lights(w, a, b, lo, hi, d+.03, FR, SV, n, None, 2., .06)
    for u, g in ((a, True), (b, False)): w.side(u, lo, hi, d, 0, B, g, **K); w.s.quad([w.pt(u, foot, 0), w.pt(u, lo, d), w.pt(u, lo, 0), w.pt(u, lo, 0)][::1 if g else -1], B, **K)


def bands(w, L, bays, floors=FL, top=H, joint=True):
    """Brick wall with rows of bands; bays = [(from, to, lights)]."""
    z = G
    for lo in floors:
        f = max(lo-1.0, G); w.face(0, L, z, f, 0, B, **Q); u = 0
        for a, b, n in bays: w.face(u, a, f, lo+WH, 0, B, **Q); strip(w, a, b, lo, n); u = b
        w.face(u, L, f, lo+WH, 0, B, **Q); z = lo+WH
    w.face(0, L, z, top, 0, B, **Q); cap(w, L, top)


def cap(w, L, z, mat=GR): w.box(0, L, z-.04, z+.12, -.35, .05, mat, 'ftb', **K)


def rounded(s, p, q, r, bend, n=10):
    """Curve from p to q that starts along direction r (unit) and turns by bend; returns the points."""
    c = math.dist(p, q); R = c/2/math.sin(bend/2); x, y = p; h = math.atan2(r[1], r[0]); P = [p]; e = 2*R*math.sin(bend/n/2)
    for i in range(n): t = h+bend*(i+.5)/n; x += e*math.cos(t); y += e*math.sin(t); P.append((x, y))
    f = lambda i: ((q[0]-P[-1][0])*i/n, (q[1]-P[-1][1])*i/n); return [(P[i][0]+f(i)[0], P[i][1]+f(i)[1]) for i in range(n+1)]


def brick(s):
    p2, p3, p5, p6, p7 = OE[2], OE[3], OE[5], OE[6], OE[7]
    # east side: two bays, a louvred slot, two bays; then the round corner; then two bays on East Avenue
    u = ((p3[0]-p2[0])/math.dist(p2, p3), (p3[1]-p2[1])/math.dist(p2, p3)); w = edge(s, p2, p3, 1); L = math.dist(p2, p3)
    bands(w, L, [(1.0, 6.6, 4), (7.5, 13.1, 4), (15.6, 22.2, 5), (23.1, L-.5, 5)]); w.box(14.0, 14.75, 1.0, H-1.2, -.02, .1, FR, 'flrtb', **K); [w.box(14.0, 14.75, 1.1+.3*i, 1.16+.3*i, .1, .14, GR, 'f', dens=.15) for i in range(50)]
    v = ((p6[0]-p5[0])/math.dist(p5, p6), (p6[1]-p5[1])/math.dist(p5, p6)); bend = (math.atan2(v[1], v[0])-math.atan2(u[1], u[0])) % (2*math.pi); C = rounded(s, p3, p5, u, bend, 10); n = 10; x = L
    for i in range(n):
        w = edge(s, C[i], C[i+1], x); k = math.dist(C[i], C[i+1]); x += k; z = G
        for lo in FL:
            f = max(lo-1.0, G); w.face(0, k, z, f, 0, B, **Q); d = -.62
            e0, e1 = w.pt(0, 0, 0), w.pt(k, 0, 0); m0, m1 = inward(C, i, d), inward(C, i+1, d); s.quad([(C[i][0], C[i][1], f), (C[i+1][0], C[i+1][1], f), (*m1, lo), (*m0, lo)], SL, uv=[(w.uo, 0), (w.uo+k, 0), (w.uo+k, 1.2), (w.uo, 1.2)], **Q); s.quad([(*m0, lo+WH), (*m1, lo+WH), (C[i+1][0], C[i+1][1], lo+WH), (C[i][0], C[i][1], lo+WH)], B, **K)
            g = edge(s, m0, m1, x); y = math.dist(m0, m1); sc.glass(g, 0, y, lo, lo+WH, 0, 0, (-1., lo-.9), None, None); g.box(-.04, .04, lo, lo+WH, -.03, .05, SV, 'flr', dens=.12); g.box(0, y, lo, lo+.06, -.03, .04, FR, 'ft', dens=.12); g.box(0, y, lo+WH-.06, lo+WH, -.03, .04, FR, 'fb', dens=.12); z = lo+WH
            for end, pt, m, right in ((i == 0, C[0], m0, True), (i == n-1, C[-1], m1, False)):
                if end: r = [(*pt, lo), (*m, lo), (*m, lo+WH), (*pt, lo+WH)]; s.quad(r if right else r[::-1], B, **K); t = [(*pt, f), (*m, lo), (*pt, lo), (*pt, lo)]; s.quad(t if right else t[::-1], B, **K)
        w.face(0, k, z, H, 0, B, **Q); cap(w, k, H)
    # the name follows the curve
    for i, ch in enumerate('FARASH'): t = 2.6+i*.98; j = min(9, int(t)); w = edge(s, C[j], C[j+1], 9); w.sign('f'+str(i), (t-j)*math.dist(C[j], C[j+1]), 16.35, .12, .86, 1.15)
    w = edge(s, p5, p6, x); k = math.dist(p5, p6); bands(w, k, [(.5, 7.2, 5), (8.1, k-1.0, 5)])
    w = edge(s, p6, p7, 5); k = math.dist(p6, p7); bands(w, k, [(.8, k-.6, 5)], FL[1:]); return C


def inward(C, i, d):
    a, b = C[max(0, i-1)], C[min(len(C)-1, i+1)]; l = math.dist(a, b); ux, uy = (b[0]-a[0])/l, (b[1]-a[1])/l; return (C[i][0]+uy*d, C[i][1]-ux*d)


def pavilion(s):
    """Dark glass box over the entrance, held up by round brown columns."""
    p, q = OE[7], OE[0]; w = edge(s, p, q, 20); L = math.dist(p, q); z0, z1 = 5.6, 15.6; rows = [(5.6, 7.0), (7.0, 9.1), (9.1, 10.4), (10.4, 12.6), (12.6, 13.9), (13.9, 15.6)]; n = 11; e = L/n
    for lo, hi in rows: [sc.glass(w, i*e, (i+1)*e, lo, hi, 0, 0, (i*e-2, lo), None, None) for i in range(n)]
    [w.box(i*e-.035, i*e+.035, z0, z1, -.05, .06, BZ, 'flr', dens=.12) for i in range(n+1)]; [w.box(0, L, z-.09, z+.09, -.05, .08, BZ, 'ftb', **K) for z in (5.65, 7.0, 9.1, 10.4, 12.6, 13.9, 15.55)]; w.flat(0, L, z0, -6., .06, GL, False, **K)
    w.face(0, L, z1, H, -3., BZ, **K); w.flat(0, L, z1+.06, -3., 0, GR, True, **K); w.side(0, z1, H, -3., 0, B, True, **K); w.face(0, L, 5.45, 5.65, -5.95, FR, **K)
    # lobby set back
    lights(w, 5.2, L, .1, 5.5, -6., FR, BZ, 7, .5, 4., .1); w.face(0, 5.2, G, 5.6, -6., B, **Q); w.box(2.2, 4.6, 0, 2.6, -6., -5.9, GL, 'flrt', **K); lights(w, 2.3, 4.5, .05, 2.5, -5.85, FR, BZ, 2, None, 3., .09); w.flat(0, L, .02, -6., 1.6, ST, True, **K); w.face(0, L, G, .1, -5.98, ST, **K); w.face(0, L, G, .02, 1.6, ST, **K); w.side(0, 0, z0, -6., 0, B, True, **K); w.side(L, 0, z0, -6., 0, WC, False, **K); [w.side(u, G, .02, 0, 1.6, ST, g, **K) for u, g in ((0, False), (L, True))]
    for u in (5.4, L-1.0): P = w.pt(u, 0, -1.); lathe(s, (P[0], P[1], -.1), [(.5, 0), (.5, z0+.1)], B, 16)


def white(s):
    """Three storeys of plain cast concrete with two long strips of windows on each face."""
    P = OW; order = [(3, 4), (4, 0), (0, 1), (1, 2)]
    for m, (i, j) in enumerate(order):
        w = edge(s, P[i], P[j], 30+m); L = math.dist(P[i], P[j]); fr = {0: [(2.0, L-3.0)], 1: [(4.0, L/2-1.6), (L/2+1.6, L-4.0)], 2: [(3.0, L-3.0)], 3: []}[m]; z = G
        for lo, hi in ((2.7, 4.75), (9.0, 11.0)):
            w.face(0, L, z, lo, 0, WC, **Q); u = 0
            for a, b in fr:
                w.face(u, a, lo, hi, 0, WC, **Q); u = b; w.flat(a, b, lo, -.55, 0, WD, True, **K); w.flat(a, b, hi, -.55, 0, WD, False, **K); [w.side(x, lo, hi, -.55, 0, WD, g, **K) for x, g in ((a, True), (b, False))]; lights(w, a, b, lo, hi, -.5, FR, SV, max(2, round((b-a)/1.7)), None, 2., .07)
            w.face(u, L, lo, hi, 0, WC, **Q); z = hi
        w.face(0, L, z, HW, 0, WC, **Q); w.box(0, L, HW-.05, HW+.1, -.4, .04, WD, 'ftb', **K); n = max(1, round(L/6)); [w.box(L*k/n-.012, L*k/n+.012, G, HW-.05, -.01, .006, WD, 'f', dens=.12) for k in range(1, n) if not any(a < L*k/n < b for a, b in fr)]; [w.box(0, L, z-.012, z+.012, -.01, .006, WD, 'f', dens=.12) for z in (6.9, 12.9)]
        if m == 1: w.box(L/2-.9, L/2+.9, 0, HW-1.5, -.02, .05, GR, 'f', **K)
    flat_roof(s, P, HW-.02); c = [sum(p[k] for p in P)/len(P) for k in (0, 1)]; block(s, c[0]-4.5, c[0]+4.5, c[1]-3, c[1]+3, HW-.05, HW+2.3, WC)


def block(s, x0, x1, y0, y1, z0, z1, mat):
    R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4): w = edge(s, R[i], R[(i+1) % 4], 60+i); k = math.dist(R[i], R[(i+1) % 4]); w.face(0, k, z0, z1, 0, mat, **Q); cap(w, k, z1)
    flat_roof(s, R, z1-.02)


def build(s):
    C = brick(s); pavilion(s); white(s)
    w = edge(s, OE[1], OE[2], 50); L = math.dist(OE[1], OE[2]); n = 6; e = L/n; bands(w, L, [(i*e+.6, (i+1)*e-.6, 4) for i in range(n)])
    i, j = OE[0], OE[1]; k0 = math.dist(i, j); i = (i[0]+(j[0]-i[0])*3/k0, i[1]+(j[1]-i[1])*3/k0); w = edge(s, i, j, 55); k = math.dist(i, j); w.face(0, k, HW-.1, H, 0, B, **Q); cap(w, k, H)                      # above the white wing
    v = edge(s, OE[7], OE[0], 0); flat_roof(s, [OE[1], OE[2]]+C+[OE[6], OE[7], tuple(v.pt(0, 0, -3.)[:2]), i], H-.02); P = local([(-164.5, 290.0), (-150.0, 296.5)], o, a); x = sorted(p[0] for p in P); y = sorted(p[1] for p in P); block(s, x[0], x[1], y[0], y[1], H-.05, 21.6, B)
    # stone marker in the planting at the corner: a real one stands here, its text is left out
    m = C[5]; d = inward(C, 5, 3.6); q = [(d[0]-1.1, d[1]-.3), (d[0]+1.1, d[1]-.3), (d[0]+1.1, d[1]+.3), (d[0]-1.1, d[1]+.3)]
    for i in range(4): w = edge(s, q[i], q[(i+1) % 4], 70+i); w.face(0, math.dist(q[i], q[(i+1) % 4]), G, 1.35, 0, ST, **K)
    s.quad([(*p, 1.35) for p in q], ST, **K)


SITE = dict(id='osm-way-108356305', also=['osm-way-127291701'], name='Farash Place', origin=o, deg=frame_of(o, a)[0], base=BASE, build=build, seed=1986, solids=[(H, OE), (HW, OW)])
