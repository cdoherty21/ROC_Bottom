"""Frederick Douglass-Susan B. Anthony Memorial Bridge: Interstate 490 over the Genesee, hung from three white steel arches (opened 2007).

The curve of the arches is fitted to the County LiDAR points that lie on the steel (apex 30.5 m above the river, 141 m between the feet). Place and spacing of the arches and their six rows of cross beams from the State aerial.
Boxed ribs, flared beams, paired cables, round brown beam ends and white edge rail read by eye off photographs (Erdman Anthony, High Steel, UDI, Wikimedia Commons; looked at only). Member sizes, the foundations and what is under the deck are estimates.
The game draws the two road decks itself (water3d.js). Frame: x along the bridge from the west feet to the east feet, y toward downtown, heights above the river.
"""
import math
import numpy as np
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box

BASE = 5.7; W, S, B, C, Y = ('dsbridge_'+n for n in ('white', 'shade', 'brown', 'concrete', 'cable'))
O = np.array([-1031., -181.]); _d = np.array([.99521, -.09774]); HALF = 70.8; P0 = tuple(O-_d*(39+HALF)); DEG = math.degrees(math.atan2(_d[1], _d[0])); SPAN = 2*HALF
RIBS = (-20., .05, 20.); RW = 1.1; top = lambda x: 30.5-.005887*(x-HALF)**2; slope = lambda x: -.011774*(x-HALF); dep = lambda x: 1.85+.5*abs(x/HALF-1)**1.5
# road level (LiDAR deck profile, west to east) on the river side of each carriageway
deck = lambda x: float(np.interp(x, [0, 30, 60, 100, 118, 142, 175], [6.55, 6.45, 6.3, 5.95, 5.6, 5.05, 4.5]))
BEAMS = [HALF+5.8*(i-9) for i in range(19)]; CROSS = [HALF+o for o in (-47.5, -29.5, -10, 10, 29.5, 47.5)]


def bar(s, p, q, w, h, mat, faces='lrtb', dens=.07, h1=None, m1=None):
    """Straight member from p to q in a plane across y: w wide (y), h deep (h1 at q)."""
    p, q = np.array(p, float), np.array(q, float); t = q-p; L = np.linalg.norm(t); t /= L; y = np.array([0, 1., 0]); n = np.cross(t, y); n = n if n[2] > 0 or (abs(n[2]) < 1e-6 and n[0] > 0) else -n; a = y*w/2; b, e = n*h/2, n*(h1 or h)/2
    def f(c0, c1, d0, d1, o):
        k = [p+c0, q+d0, q+d1, p+c1]; k = k if np.dot(np.cross(k[1]-k[0], k[3]-k[0]), o) > 0 else [k[1], k[0], k[3], k[2]]; s.quad(k, m1 if o is n_ and m1 else mat, uv=[(0, 0), (L, 0), (L, .4), (0, .4)], dens=dens)
    n_ = -b
    for c, v in dict(l=(a-b, a+b, a-e, a+e, a), r=(-a-b, -a+b, -a-e, -a+e, -a), t=(-a+b, a+b, -a+e, a+e, b), b=(-a-b, a-b, -a-e, a-e, n_)).items():
        if c in faces: f(*v)


def rib(s, y):
    N = 54; X = [SPAN*(.5-.5*math.cos(math.pi*i/N)*(.25)+(i/N-.5)*.75) for i in range(N+1)]; X = [SPAN*i/N for i in range(N+1)]
    def ctr(x): k = slope(x); l = math.hypot(1, k); d = dep(x)/2; return np.array([x+k/l*d, y, top(x)-d/l])        # centre line, half the depth inside the measured top
    P = [ctr(x) for x in X]; T = [np.array([1, 0, slope(x)])/math.hypot(1, slope(x)) for x in X]; M = [np.array([-t[2], 0, t[0]]) for t in T]; a = np.array([0, RW/2, 0]); u = 0
    for i in range(N):
        l = float(np.linalg.norm(P[i+1]-P[i])); d0, d1 = dep(X[i])/2, dep(X[i+1])/2; A, D_ = (P[i]+M[i]*d0, P[i]-M[i]*d0), (P[i+1]+M[i+1]*d1, P[i+1]-M[i+1]*d1); uv = [(u, 0), (u+l, 0), (u+l, 1), (u, 1)]; u += l
        s.quad([A[0]-a, D_[0]-a, D_[0]+a, A[0]+a], W, uv=uv, dens=.09); s.quad([A[1]+a, D_[1]+a, D_[1]-a, A[1]-a], S, uv=uv, dens=.09); s.quad([A[1]-a, D_[1]-a, D_[0]-a, A[0]-a], W, uv=uv, dens=.09); s.quad([D_[1]+a, A[1]+a, A[0]+a, D_[0]+a], W, uv=uv, dens=.09)
        for q, dn in ((A, 1), (A, -1)):                                     # flange lips along both edges
            e = M[i]*dn; f = M[i+1]*dn; v0, v1 = P[i]+e*d0, P[i+1]+f*d1
            for sd in (-1, 1): b = np.array([0, sd*(RW/2+.09), 0]); c = np.array([0, sd*RW/2, 0]); k = [v0+c-e*.09, v1+c-f*.09, v1+b-f*.09, v0+b-e*.09]; m = [v0+b-e*.09, v1+b-f*.09, v1+b, v0+b]; t = [v0+c, v1+c, v1+b, v0+b]; [s.quad(g if np.dot(np.cross(g[1]-g[0], g[3]-g[0]), o) > 0 else [g[1], g[0], g[3], g[2]], W if g is not k or dn < 0 else S, dens=.1) for g, o in ((k, -e), (m, b), (t, e))]
    for x in [v+o for v in BEAMS for o in (-.42, .42)]+[HALF+sd*o for sd in (-1, 1) for o in (56.5, 60, 63.5, 67)]:     # stiffeners: pairs of upright plates at every cable
        c = ctr(x); t = np.array([1, 0, slope(x)])/math.hypot(1, slope(x)); m = np.array([-t[2], 0, t[0]]); d = dep(x)/2-.08
        for sd in (-1, 1): q = np.array([0, sd*RW/2, 0]); o = np.array([0, sd*.085, 0]); g = [c+q+o-m*d-t*.025, c+q+o-m*d+t*.025, c+q+o+m*d+t*.025, c+q+o+m*d-t*.025]; s.quad(g if sd < 0 else g[::-1], W, dens=.1); [s.quad(h_ if np.dot(np.cross(h_[1]-h_[0], h_[3]-h_[0]), t*e) > 0 else h_[::-1], S if e < 0 else W, dens=.1) for e in (-1, 1) for h_ in [[c+q-m*d+t*.025*e, c+q+o-m*d+t*.025*e, c+q+o+m*d+t*.025*e, c+q+m*d+t*.025*e]]]
    for v in BEAMS:                                                      # cables: two by two
        if ctr(v)[2]-dep(v)/2 < deck(v)+2.2: continue
        for e in (-.42, .42):
            zt = ctr(v+e)[2]-dep(v+e)/2+.02
            for g in (-.2, .2): tube(s, [(v+e, y+g, deck(v)-.75), (v+e, y+g, zt)], .038, Y, 5, dens=.3)
            prism(s, box(v+e-.05, v+e+.05, y-.26, y+.26), zt-.34, zt+.05, W, .2, None); s.quad([(v+e-.05, y+.26, zt-.34), (v+e+.05, y+.26, zt-.34), (v+e+.05, y-.26, zt-.34), (v+e-.05, y-.26, zt-.34)], S, dens=.2)
    for x0, sd in ((0, -1), (SPAN, 1)):                                 # feet: steel shoe on a concrete block
        c = ctr(x0); z = .55; prism(s, box(c[0]-1.7, c[0]+1.7, y-1.7, y+1.7), -4., z, C, .12, C); prism(s, box(c[0]-1.25, c[0]+1.25, y-1.05, y+1.05), z, z+.14, W, .12, W)
        for g in (-.95, -.45, .45, .95): [prism(s, box(c[0]+e-.03, c[0]+e+.03, *sorted((y+k*(RW/2), y+k*(RW/2+.42)))), z+.1, z+1.25, W, .2, W) for e in (g,) for k in (-1, 1)]


def cross(s, x):
    """Box beam between the ribs, wider where it meets them."""
    k = slope(x); l = math.hypot(1, k); t, m = np.array([1, 0, k])/l, np.array([-k, 0, 1])/l; c = np.array([x, 0, top(x)])-m*dep(x)/2; h = .62
    for y0, y1 in ((RIBS[0]+RW/2, RIBS[1]-RW/2), (RIBS[1]+RW/2, RIBS[2]-RW/2)):
        L = y1-y0; V = [0, .8, 2.2, 4., L-4., L-2.2, L-.8, L]; F = [1.75, 1.5, 1.0, .72, .72, 1.0, 1.5, 1.75]
        for a, b, f, g in zip(V, V[1:], F, F[1:]):
            p, q = c+np.array([0, y0+a, 0]), c+np.array([0, y0+b, 0]); uv = [(a, 0), (b, 0), (b, 1), (a, 1)]
            s.quad([p-t*f+m*h, p+t*f+m*h, q+t*g+m*h, q-t*g+m*h], W, dens=.09); s.quad([p+t*f-m*h, p-t*f-m*h, q-t*g-m*h, q+t*g-m*h], S, dens=.09); s.quad([p+t*f-m*h, q+t*g-m*h, q+t*g+m*h, p+t*f+m*h], W, uv=uv, dens=.09); s.quad([q-t*g-m*h, p-t*f-m*h, p-t*f+m*h, q-t*g+m*h], W, uv=uv, dens=.09)


def floor(s):
    """Brown cross girders and stringers under the roads, with the round beam ends and the white edge outside."""
    for x in BEAMS: z = deck(x)-1.0; bar_y(s, x, -20.5, 20.5, z-.95, z, .42, B)
    for x in BEAMS:
        z = deck(x)-1.1
        for sd in (-1, 1):
            n = 14; y0, y1 = sd*20.3, sd*21.; R = [(x+.46*math.cos(2*math.pi*i/n), z+.46*math.sin(2*math.pi*i/n)) for i in range(n)]
            for (a, b), (c, d) in zip(R, R[1:]+R[:1]):
                g = [(a, y0, b), (c, y0, d), (c, y1, d), (a, y1, b)]; s.quad(g if sd < 0 else g[::-1], B, dens=.2); f = [(x, y1, z), (a, y1, b), (c, y1, d), (c, y1, d)]; s.quad(f if sd < 0 else [f[0], f[2], f[1], f[1]], B, dens=.2)
            w = edge(s, (x-.55, y1-sd*.12), (x+.55, y1-sd*.12), x) if sd < 0 else edge(s, (x+.55, y1-sd*.12), (x-.55, y1-sd*.12), x); w.box(-.0, .12, z-.5, z+.72, -.7, .0, W, 'flrtb', **K); w.box(.98, 1.1, z-.5, z+.72, -.7, .0, W, 'flrtb', **K)
    X = [HALF-60+5*i for i in range(25)]
    for a, b in zip(X, X[1:]):
        for y in (-16, -12.5, -9, -5.5, -2, 2, 5.5, 9, 12.5, 16): bar(s, (a, y, deck(a)-1.3), (b, y, deck(b)-1.3), .3, .6, B, 'lrb', .1)
        for sd in (-1, 1):
            y = sd*18.75; bar(s, (a, y, deck(a)-.42), (b, y, deck(b)-.42), .5, .84, W, 'lrtb', .09); bar(s, (a, sd*18.35, deck(a)-.1), (b, sd*18.35, deck(b)-.1), .7, .16, C, 'lrtb', .1)
            for h in (.55, .92): bar(s, (a, y, deck(a)+h), (b, y, deck(b)+h), .11, .11, W, 'lrtb', .15)
            [prism(s, box(u-.06, u+.06, y-.07, y+.07), deck(u)-.02, deck(u)+.94, W, .2, W) for u in (a, (a+b)/2)]
        bar(s, (a, .05, deck(a)-.55), (b, .05, deck(b)-.55), 2.3, .5, C, 'lrtb', .1)
    for x in (-1.8, SPAN+2.4): prism(s, box(x-1., x+1., -20., 20.), -4., deck(x)-.92, C, .1, C)


def bar_y(s, x, y0, y1, z0, z1, w, mat):
    for a, b in ((x-w/2, x+w/2),): e = edge(s, (a, y1), (a, y0), x); e.face(0, y1-y0, z0, z1, 0, mat, **Q); e = edge(s, (b, y0), (b, y1), x); e.face(0, y1-y0, z0, z1, 0, mat, **Q); s.quad([(a, y1, z0), (b, y1, z0), (b, y0, z0), (a, y0, z0)], mat, dens=.1); s.quad([(a, y0, z1), (b, y0, z1), (b, y1, z1), (a, y1, z1)], mat, dens=.1)


def build(s): [rib(s, y) for y in RIBS]; [cross(s, x) for x in CROSS]; floor(s)


TINT = {W: 'd6dcdf', S: 'b3babf', B: '6b3f33', C: '8f8b80', Y: 'a4aaae'}
ROUGH = {W: .45, S: .5, B: .75, C: .9, Y: .4}
_seg = [SPAN*i/12 for i in range(13)]
SITE = dict(id='roc-douglass-anthony-bridge', unmapped=True, landmark=True, name='Frederick Douglass-Susan B. Anthony Memorial Bridge', origin=P0, deg=DEG, base=BASE, build=build, seed=2007,
            solids=[(max(top(a), top(b)), box(a, b, y-.65, y+.65), min(top(a), top(b))-2.6) for y in RIBS for a, b in zip(_seg[1:], _seg[2:-1])]+[(max(top(a), top(b)), box(a, b, y-.65, y+.65)) for y in RIBS for a, b in ((0, 5), (SPAN-5, SPAN))])
