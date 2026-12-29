"""The Metropolitan, 1 South Clinton Avenue (Lincoln First Tower, 1973, by John Graham & Company): 27 floors between white fins that sweep outward at the foot.

Counted and measured off 2025 photographs on Wikimedia Commons and the building's own site (looked at only): thirteen fins a side including the corners, two panes
between them, tips standing free above the roof, the 2017 steel arch and glass entrance. Outline: OpenStreetMap (the foot); shaft and heights: LiDAR. How fast the
curve opens is fitted by eye, all four sides are treated alike, and the terrace edges are estimates. The teal light at night follows the owner's photographs.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from towers import edge
from deco import prism
from fitzhugh import flat_roof
from village import frame_of, walk, lights

P0, P1 = (-821.57, 350.989), (-835.291, 400.674); BASE = 11.82; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
WH, JO, GR, LG, FR, WHB = ('metropolitan_'+n for n in ('fin', 'joint', 'granite', 'palegranite', 'frame', 'banner'))
L, D = 51.55, 52.3; C = (L/2, D/2); ZT = 1.78; ROOF = 114.2; TIP = 118.3; HS, HB = 22.75, 25.75; W, DP, N = 1.6, 1.35, 12; Z0 = 48.
h = lambda z: HS+(HB-HS)*max(0., (Z0-z)/(Z0-ZT))**2.4                                 # half width at the fin tips
DIR = [((1, 0), (0, -1)), ((0, 1), (1, 0)), ((-1, 0), (0, 1)), ((0, -1), (-1, 0))]     # along, outward: east front, north, west, south
P = lambda k, a, d, z: (C[0]+DIR[k][0][0]*a+DIR[k][1][0]*d, C[1]+DIR[k][0][1]*a+DIR[k][1][1]*d, z)


def coated(s, q, uv, kind): s.quad(q, 'glass', uv=uv, extra=(int(sc.rng.integers(0, 256)), kind+(1 if kind == 6 and sc.rng.random() < .05 else 0), 0, 0), vv=[0, 0, 255, 255], dens=.6); s.X[-1][:, 2] = (0, 255, 255, 0)


def fins(s):
    Z = [ZT-.1]+[ZT+(Z0-ZT)*(i/14)**1.25 for i in range(1, 15)]+[70., 92., ROOF]
    def fin(at, dens=.3, DP=DP):                                                            # at(across, back, z)
        w = W/2
        for a, b in zip(Z, Z[1:]):
            for q in (((-w, 0), (w, 0)), ((w, 0), (w, DP)), ((-w, DP), (-w, 0))): (x0, y0), (x1, y1) = q; s.quad([at(x0, y0, a), at(x1, y1, a), at(x1, y1, b), at(x0, y0, b)], WH, uv=[(x0+y0, a), (x1+y1, a), (x1+y1, b), (x0+y0, b)], dens=dens)
        t, u = TIP, TIP-.55; T = [(-w, 0, t), (w, 0, t), (w, DP+.5, u), (-w, DP+.5, u)]
        for i in range(4): p, q = T[i], T[(i+1) % 4]; s.quad([at(p[0], p[1], ROOF), at(q[0], q[1], ROOF), at(q[0], q[1], q[2]), at(p[0], p[1], p[2])], WH, dens=dens)
        s.quad([at(*p) for p in T], WH, dens=dens); y = ZT+2.1
        while y < TIP-1: s.quad([at(-w, -.006, y), at(w, -.006, y), at(w, -.006, y+.035), at(-w, -.006, y+.035)], JO, dens=.8); y += 2.1
    r = math.sqrt(.5)
    for k in range(4):
        for j in range(1, N): t = -1+2*j/N; fin(lambda x, b, z, k=k, t=t: P(k, t*h(z)+x, h(z)-b, z))
        fin(lambda x, b, z, k=k: P(k, h(z)-.3-b*r+x*r, h(z)-.3-b*r-x*r, z), .3, DP+.6)            # the corner fin looks out along the diagonal


def glazing(s):
    n = 26; f = (ROOF-ZT)/n; V = f*.62
    for k in range(4):
        for j in range(N):
            t0, t1 = -1+2*j/N, -1+2*(j+1)/N; e0 = lambda z: t0*h(z)+(W/2 if j else -DP*.55); e1 = lambda z: t1*h(z)-(W/2 if j < N-1 else -DP*.55); g = lambda z: h(z)-DP; at = lambda u, z: P(k, max(-g(z), min(g(z), e0(z)+(e1(z)-e0(z))*u)), g(z), z)
            for i in range(n):
                z0 = ZT+i*f; z1, z2 = z0+V, z0+f; m = 4.5*j
                for u0, u1 in ((0, .5), (.5, 1)): coated(s, [at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)], [(m+u0*2.3, 0), (m+u1*2.3, 0), (m+u1*2.3, V), (m+u0*2.3, V)], 6)
                coated(s, [at(0, z1), at(1, z1), at(1, z2), at(0, z2)], [(0, 0), (2.3, 0), (2.3, f-V), (0, f-V)], 8)
    q = HS-DP; O = [(C[0]-q, C[1]-q), (C[0]+q, C[1]-q), (C[0]+q, C[1]+q), (C[0]-q, C[1]+q)]
    for i in range(4): a, b = O[i], O[(i+1) % 4]; v = edge(s, a, b); v.box(0, 2*q, ROOF, ROOF+1.4, -.35, 0, FR, 'ft', dens=.5); edge(s, b, a).face(0, 2*q, ROOF, ROOF+1.4, .35, FR, dens=.5)
    flat_roof(s, O, ROOF+.05)
    for x, y, a, b, c in ((17, 18, 17, 15, 3.1), (9, 12, 5, 7, 2.2), (37, 30, 5, 9, 2.4), (12, 38, 8, 5, 1.8)): prism(s, [(x, y), (x+a, y), (x+a, y+b), (x, y+b)], ROOF, ROOF+c, 'panel', .4, 'steel')


def sweep(s, pts, sec, mat, dens=.12):
    """Box section along a flat curve: pts = [(x, y, z, height, depth)]; the section stays square to the curve."""
    R = []
    for i, (x, y, z, a, b) in enumerate(pts):
        p, q = pts[max(0, i-1)], pts[min(len(pts)-1, i+1)]; t = np.array([q[0]-p[0], q[2]-p[2]]); t = t/np.linalg.norm(t); n = np.array([-t[1], t[0]]); R.append([(x+n[0]*a/2*g, y+b/2*o, z+n[1]*a/2*g) for g, o in ((1, -1), (1, 1), (-1, 1), (-1, -1))])
    for A, B in zip(R, R[1:]):
        for i in range(4): j = (i+1) % 4; s.quad([A[j], A[i], B[i], B[j]], mat, dens=dens)


def entrance(s):
    curve = lambda a, b, lo, hi, u: (a+(b-a)*u, lo+(hi-lo)*(1-abs(2*u-1)**2.15)); m = 30
    front = [(*curve(2.2, L-2.2, 1.5, 10.1, i/m), .85+.75*abs(2*i/m-1)**2) for i in range(m+1)]; rear = [(*curve(4.4, L-4.4, 1.7, 8.7, i/m), .8) for i in range(m+1)]; YF, YR = -8.4, -4.3
    sweep(s, [(x, YF, z, a, .95) for x, z, a in front], None, 'metropolitan_steel'); sweep(s, [(x, YR, z, a, .5) for x, z, a in rear], None, 'metropolitan_steel')
    for x in (2.2, L-2.2):                                                          # granite blocks the arch springs from
        g = G(x, YF)-.4; o = -1 if x < 9 else 1; q = [(x-1.5, YF-1.1), (x+1.5, YF-1.1), (x+1.5, YF+1.1), (x-1.5, YF+1.1)]; w = [edge(s, q[i], q[(i+1) % 4]) for i in range(4)]; hi, lo = 2.7, 1.15; H = [hi if (p[0] < x) == (o < 0) else lo for p in q]
        for i in range(4): a, b = q[i], q[(i+1) % 4]; s.quad([(*a, g), (*b, g), (*b, H[(i+1) % 4]), (*a, H[i])], LG, **K)
        s.quad([(*p, z) for p, z in zip(q, H)], LG, **K)
    X = [15.5+20.55*i/9 for i in range(10)]; at = lambda x, f: (lambda u: curve(2.2, L-2.2, 1.5, 10.1, (x-2.2)/(L-4.4))[1]-.35 if f else curve(4.4, L-4.4, 1.7, 8.7, (x-4.4)/(L-8.8))[1]+.2)(0)
    for a, b in zip(X, X[1:]):                                                      # glass canopy between the arches
        q = [(a, YF+.45, at(a, 1)), (b, YF+.45, at(b, 1)), (b, YR-.2, at(b, 0)), (a, YR-.2, at(a, 0))]; coated(s, q, [(0, 0), (2, 0), (2, 4), (0, 4)], 6)
        sc.tube(s, [(a, YF+.4, at(a, 1)-.12), (b, YR-.1, at(b, 0)-.12)], .055, 'metropolitan_steel', 5)
    for x in X: sc.tube(s, [(x, YF+.4, at(x, 1)-.12), (x, YR-.1, at(x, 0)-.12)], .1, 'metropolitan_steel', 6)
    for u in (.12, .2, .28, .72, .8, .88): x, z = curve(2.2, L-2.2, 1.5, 10.1, u); sc.tube(s, [(x, YF+.3, z-.2), (x, YR-.1, max(1.9, curve(4.4, L-4.4, 1.7, 8.7, (x-4.4)/(L-8.8))[1]))], .07, 'metropolitan_steel', 6)
    # glass entrance hall, bowed towards the street
    q = [(19.7, .8), (19.7, -2.6), (21.9, -3.6), (25.78, -4.0), (29.65, -3.6), (31.85, -2.6), (31.85, .8)]; hi = 7.2
    for i, (a, b) in enumerate(zip(q, q[1:])):
        w = edge(s, a, b, i*5); l = math.dist(a, b); w.face(0, l, -.5, ZT, 0, GR, **K); n = 3 if i in (0, 5) else 2
        if i in (2, 3):
            lights(w, 0, l, 4.0, hi, 0, 'steel', n=3, split=.5, t=.045); r = .55 if i == 2 else l-2.75; [sc.sash(w, x, x+1.1, ZT+.01, 4., 0, (0, ZT), False, 0., 1, .06, 'steel', 2) for x in (r, r+1.1)]; [lights(w, x, y, ZT, 4., 0, 'steel', n=1, split=None, t=.045) for x, y in ((0, r), (r+2.2, l)) if y-x > .1]; w.box(r-.05, r+2.25, 3.9, 4.12, 0, .12, 'steel', 'flrtb', **K)
        else: lights(w, 0, l, ZT, hi, 0, 'steel', n=n, split=.5, t=.045)
        w.box(0, l, hi, hi+.16, -.3, .04, 'steel', 'ftb', **K)
    flat_roof(s, q, hi+.1); s.quad([(20, -3, ZT+.02), (31.5, -3, ZT+.02), (31.5, .8, ZT+.02), (20, .8, ZT+.02)], LG, **K)
    # terrace edge with a steel railing, left and right of the way in
    for a, b in ((-.4, 17.2), (34.4, L+.4)):
        prism(s, [(a, -5.6), (b, -5.6), (b, -5.25), (a, -5.25)], -.3, ZT+.12, GR, .15, GR); n = round((b-a)/1.7)
        for i in range(n+1): x = a+.1+(b-a-.2)*i/n; sc.tube(s, [(x, -5.42, ZT+.1), (x, -5.42, ZT+1.12)], .025, 'steel', 5)
        for z in (.45, .78, 1.12): sc.tube(s, [(a+.1, -5.42, ZT+z), (b-.1, -5.42, ZT+z)], .022 if z < 1 else .03, 'steel', 5)
    w = edge(s, (11.2, -5.64), (16.6, -5.64)); w.box(0, 5.4, ZT+.2, ZT+1.08, -.04, 0, WHB, 'flrtb', **K); w.sign('bantam', 2.7, ZT+.64, .012, 5.1, .72)      # the restaurant's banner on the railing
    g = G(13.5, -15.6); prism(s, [(11.6, -15.9), (15.4, -15.9), (15.4, -15.4), (11.6, -15.4)], g-.5, g+1.45, GR, .1, GR); w = edge(s, (11.6, -15.9), (15.4, -15.9)); w.sign('name', 1.9, g+.85, .012, 3.1, .62)


def build(s):
    fins(s); glazing(s); entrance(s); q = HB+.35; O = [(C[0]-q, C[1]-q), (C[0]+q, C[1]-q), (C[0]+q, C[1]+q), (C[0]-q, C[1]+q)]
    for i in range(4): v = edge(s, O[i], O[(i+1) % 4], 60*i); v.box(0, 2*q, -4., ZT, -1., 0, GR, 'f', **K)
    i_ = HB-DP-.6; I = [(C[0]-i_, C[1]-i_), (C[0]+i_, C[1]-i_), (C[0]+i_, C[1]+i_), (C[0]-i_, C[1]+i_)]
    for i in range(4): j = (i+1) % 4; s.quad([(*O[i], ZT), (*O[j], ZT), (*I[j], ZT), (*I[i], ZT)], GR, **K)


PAVE = 1                                                                             # also: a satellite outline on the plaza that was drawn as a small house; nothing like it stands there in the photographs
TINT = {WH: 'dedfdc', JO: '8f9190', GR: '3d3d3f', LG: '8d8d8c', WHB: 'd9d8d3', FR: '232322', 'metropolitan_steel': 'd3d5d4'}
ROUGH = {WH: 0., GR: .7, FR: .5, 'metropolitan_steel': .45}
_sq = lambda q: [(C[0]-q, C[1]-q), (C[0]+q, C[1]-q), (C[0]+q, C[1]+q), (C[0]-q, C[1]+q)]
SITE = dict(id='osm-way-108280728', also=['msft-308055-0'], name='The Metropolitan', origin=P0, deg=DEG, base=BASE, build=build, seed=1973,
            solids=[(ROOF, _sq(HB)), (7.2, [(19.7, -2.6), (21.9, -3.6), (25.78, -4.), (29.65, -3.6), (31.85, -2.6), (31.85, .5), (19.7, .5)])]+[(2.6, [(x-1.5, -9.5), (x+1.5, -9.5), (x+1.5, -7.3), (x-1.5, -7.3)]) for x in (2.2, L-2.2)]
            +[(ZT+1.1, [(a, -5.6), (b, -5.6), (b, -5.25), (a, -5.25)]) for a, b in ((-.4, 17.2), (34.4, L+.4))]+[(G(13.5, -15.6)+2.1, [(11.6, -15.9), (15.4, -15.9), (15.4, -15.4), (11.6, -15.4)])],
            forecourt=[(-.5, -7.3), (L+.5, -7.3), (L+.5, .2), (-.5, .2)], clear=[[(-2, -11), (L+2, -11), (L+2, 0), (-2, 0)]])
