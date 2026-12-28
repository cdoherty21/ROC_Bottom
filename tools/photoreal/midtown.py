"""245 East Main Street (the newspaper's office of 2016, vacant since August 2026) and the Seneca Building behind it (2013).

Outlines: OSM (ODbL). Heights: USGS LiDAR. The fronts are read by eye from the leasing photographs of the building; no photo pixels are used.
The Elm Street side, the backs and the roofs are estimates. Local metres: 245 has +X along Main (from its east end), the Seneca +X along Clinton (southward).
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, openings, rear, skirt
from downtown import K, reveal, fixed, loop, mansard_roof

def local(pts, o, a):
    """Mapped points in the frame of the edge o -> a."""
    t = math.atan2(a[1]-o[1], a[0]-o[0]); c, k = math.cos(t), math.sin(t); return [(round((x-o[0])*c+(y-o[1])*k, 2), round(-(x-o[0])*k+(y-o[1])*c, 2)) for x, y in pts]

DC = [(-761.277, 492.761), (-818.768, 476.286), (-808.13, 439.459), (-781.155, 447.157), (-783.5, 456.524), (-753.226, 464.875)]; DO = local(DC, DC[0], DC[1])
SB = [(-808.13, 439.459), (-794.367, 391.374), (-753.594, 402.822), (-750.566, 392.122), (-733.735, 396.857), (-753.226, 464.875), (-783.5, 456.524), (-781.155, 447.157)]; SO = local(SB, SB[0], SB[1])


def curtain(w, a, b, lo, hi, rows, d=-.12, pane=1.6, lit=None):
    """Aluminium window wall: slim silver bars, rows of different heights as on the real one."""
    n = max(1, round((b-a)/pane)); e = (b-a)/n; z = lo; t = sum(rows); w.s.lite = True
    for r in rows:
        h = (hi-lo)*r/t; [fixed(w, a+i*e, a+(i+1)*e, z, z+h, d, 'panel', (a-1, lo), 0, lit, .035) for i in range(n)]; z += h
    w.s.lite = False


def sheet(w, a, b, z0, z1, d=0.):
    """Flat metal panels with fine joints."""
    w.face(a, b, z0, z1, d, 'panel', dens=.1); n = max(1, round((b-a)/2.1)); [w.box(a+i*(b-a)/n-.012, a+i*(b-a)/n+.012, z0, z1, d, d+.002, 'granite', 'f', dens=.3) for i in range(1, n)]; w.box(a, b, (z0+z1)/2-.01, (z0+z1)/2+.01, d, d+.002, 'granite', 'f', dens=.3) if z1-z0 > 1.3 else None


def pair(w, a, b, floors, mat, top, pitch=6.4, cap=True, m0=0, m1=0, ground=True):
    """Tan-brown brick with windows in pairs, limestone sills, lintels and a stepped limestone cornice."""
    L = b-a; n = max(1, int(L/pitch)); p = L/n; hw = .95
    for f, (z0, z1, lo, hi) in enumerate(floors):
        ops = [(a+(i+.5)*p+s*1.55-hw, a+(i+.5)*p+s*1.55+hw, lo, hi) for i in range(n) for s in (-1, 1)]; openings(w, a, b, z0, z1, ops, mat, dens=.09)
        for x0, x1, lo, hi in ops:
            reveal(w, x0, x1, lo, hi, .16, mat); w.box(x0-.12, x1+.12, lo-.2, lo, 0, .06, 'terra', 'flrtb', **K); w.box(x0-.12, x1+.12, hi, hi+.26, 0, .05, 'terra', 'flrtb', **K); w.s.lite = True; m = x0+(x1-x0)*.5
            for p0, p1 in ((x0, m), (m, x1)): fixed(w, p0, p1, lo, hi-.62, -.07, 'panel', (x0-1, lo-.9)); fixed(w, p0, p1, hi-.62, hi, -.07, 'panel', (x0-1, lo-.9))
            w.s.lite = False
    zt = floors[-1][1]; w.face(a, b, zt, top, 0, mat, dens=.12)
    w.extrude(a, b, [(0, top-1.0), (.08, top-.97), (.08, top-.72), (.16, top-.66), (.16, top-.4), (.3, top-.24), (.32, top), (-.3, top+.03)], 'terra', m0, m1, **K); w.extrude(a, b, [(0, 5.0), (.09, 5.04), (.09, 5.42), (0, 5.48)], 'terra', m0, m1, **K)


FL = [(0, 5.2, .9, 3.9), (5.4, 9.8, 6.5, 8.9), (9.8, 13.6, 10.7, 13.0)]


def roof_edge(s, pts, z, out=1.25):
    """Flat metal roof sailing past the glass, its underside sloping back to the wall."""
    n = len(pts)-1; w = [Wall(s, (*a, 0), (b[0]-a[0], b[1]-a[1], 0), i*7.) for i, (a, b) in enumerate(zip(pts, pts[1:]))]
    for i, (q, a, b) in enumerate(zip(w, pts, pts[1:])): L = math.dist(a, b); m0, m1 = (0 if i == 0 else 1), (0 if i == n-1 else 1); q.extrude(0, L, [(-.6, z), (.0, z), (out*.55, z+.18), (out, z+.42), (out, z+.62), (out-.08, z+.64), (out-.08, z+.78), (-.6, z+.86)], 'panel', m0, m1, **K); (q.side(0, z, z+.8, -.3, out, 'panel', False, **K) if i == 0 else None); (q.side(L, z, z+.8, -.3, out, 'panel', True, **K) if i == n-1 else None)


def main245(s):
    L = DO[1][0]; D1 = math.dist(DO[1], DO[2]); m = Wall(s, (0, 0, 0), (1, 0, 0), 0); c = Wall(s, (*DO[1], 0), (DO[2][0]-DO[1][0], DO[2][1]-DO[1][1], 0), 63.); k = K; T = 15.55; W0 = 9.4; g = 4.15; b1 = 5.65; gt = 14.15
    pair(m, 0, W0, FL, 'tbrick', 14.6, 9.4)                                                     # the plain brick end next to the old Midtown entrance
    n = 7; C0 = L-3.6; p = (C0-W0)/n; pw = 1.15
    def glassbay(w, a, b, door=False):
        w.box(a, b, 0, .32, -.3, -.02, 'granite', 'ft', **k); curtain(w, a, b, .32, g, [2.4, 1.1, .55], -.14); sheet(w, a, b, g, b1, -.05); w.flat(a, b, g, -.3, -.05, 'panel', False, **k); w.flat(a, b, b1, -.3, -.05, 'panel', True, **k); curtain(w, a, b, b1, gt, [.8, 1.1, .65, 1.1, 1.1, .8, .95, .9], -.14); sheet(w, a, b, gt, T, -.05); w.flat(a, b, gt, -.3, -.05, 'panel', False, **k)
    for i in range(n+1):
        x = W0+i*p; a = max(W0, x-pw/2) if i else W0; b = a+pw; m.box(a, b, 0, T-.1, -.35, .42, 'pbrick', 'flrt', dens=.08); [m.box(a-.002, b+.002, z, z+.05, .42, .424, 'granite', 'f', dens=.2) for z in (g, b1, 9.9)]
        if i < n: glassbay(m, b, W0+(i+1)*p-pw/2)
    x = W0+n*p+pw/2; glassbay(m, x, L); s.quad([m.pt(L-.09, 0, .02), m.pt(L, 0, .02), m.pt(L, T, .02), m.pt(L-.09, T, .02)], 'panel', dens=.1)
    CG = 9.2; glassbay(c, 0, CG); c.box(0, .09, 0, T, -.1, .02, 'panel', 'f', dens=.1); c.box(CG, CG+.9, 0, T-.1, -.3, .1, 'tbrick', 'flrt', dens=.08); pair(c, CG+.9, D1, FL, 'tbrick', 14.6, 6.2)
    i = 5; a = W0+i*p+pw/2; b = a+p-pw; mm = (a+b)/2                                             # way in under a short steel canopy (place estimated)
    m.box(mm-1.6, mm+1.6, 2.75, 2.95, -.1, 1.5, 'panel', 'flrtb', **k); [fixed(m, mm-1.0+j*1.0, mm+j*1.0, .05, 2.6, -.05, 'steel', (a, .1), 2, True, .1) for j in (0, 1)]; m.sign('245', mm, 4.9, -.03, 3.4, .62); m.sign('245-lease', W0+2*p+p/2, 11.3, -.1, 1.5, 1.7); m.sign('245-lease', x+1.4, 2.2, -.1, 1.2, 1.4)
    u = c.u; q1 = c.pt(CG+.5, 0)[:2]; roof_edge(s, [(W0-.3, -.25), (L+.25, -.25), (q1[0]+.25*c.n[0], q1[1]+.25*c.n[1])], T-.05)
    P = DO; mansard_roof(s, P, T-.2); loop(s, [(W0, .3), (L-.3, .3), (P[2][0]-.3, P[2][1]), P[3], P[4], (W0, P[5][1])], 13.8, T-.1, 'panel', dens=.3)
    for i in range(2, 6): rear(s, P[i], P[(i+1) % 6], 14.4, 'tbrick', 3+i, 0., 4.4, 6.) if i in (5,) else Wall(s, (*P[i], 0), (P[(i+1) % 6][0]-P[i][0], P[(i+1) % 6][1]-P[i][1], 0)).face(0, math.dist(P[i], P[(i+1) % 6]), 12.8, 14.6, 0, 'tbrick', dens=.3)
    for x, y, a, b, h in ((24, 14, 9, 5, 2.4), (40, 16, 6, 4, 1.9)): o = [(x, y), (x+a, y), (x+a, y+b), (x, y+b)]; loop(s, o, T-.4, T+h, 'panel', dens=.4); mansard_roof(s, o, T+h)
    skirt(s, [(0, 0), (L, 0), P[2]], mat='granite')


def seneca(s):
    P = SO; L = P[1][0]; k = K; w = Wall(s, (0, 0, 0), (1, 0, 0), 0); T = 14.6
    pair(w, 0, L-9, FL, 'tbrick', T, 6.6, m1=0); a, b = L-9, L                                    # Clinton side, glazed entry at its south end
    w.box(a, a+1.1, 0, T, -.3, .25, 'pbrick', 'flrt', dens=.08); w.box(b-1.1, b, 0, T, -.3, .25, 'pbrick', 'flrt', dens=.08); curtain(w, a+1.1, b-1.1, .2, 13.2, [2.2, .9, 1.2, .8, 1.2, 1.2, .8, 1.2, 1.2], -.1); sheet(w, a+1.1, b-1.1, 13.2, T, 0); w.box(a+1.0, b-1.0, 3.3, 3.55, -.1, 1.8, 'panel', 'flrtb', **k); c = (a+b)/2; [fixed(w, c-1.9+j*.95, c-.95+j*.95, .05, 2.7, .0, 'steel', (a, .1), 2, True, .09) for j in range(4)]; w.sign('seneca-num', c, 3.43, 1.82, 1.6, .2); w.sign('seneca', c, 13.9, .02, 5.2, .75); w.sign('windstream', (L-9)/2, 5.24, .1, 3.2, .3)
    for i in (1, 2, 3, 4):
        p, q = P[i], P[i+1]; l = math.dist(p, q); v = Wall(s, (*p, 0), (q[0]-p[0], q[1]-p[1], 0), i*11.); s.lite = True; pair(v, 0, l, FL, 'tbrick', T, 6.8, m0=1 if i != 2 else 0, m1=1 if i in (1, 3) else 0); s.lite = False
    for i in (5, 6, 7): p, q = P[i], P[(i+1) % 8]; Wall(s, (*p, 0), (q[0]-p[0], q[1]-p[1], 0)).face(0, math.dist(p, q), 0, T, 0, 'tbrick', dens=.4)
    n = len(P); cx = (30., 30.)
    # roof as strips, since the outline is not convex
    from itertools import pairwise
    for t in triangles(P): s.quad([(*t[0], T-.5), (*t[1], T-.5), (*t[2], T-.5), (*t[2], T-.5)], 'roof', dens=.7)
    o = [(12, 14), (44, 14), (44, 41), (12, 41)]; loop(s, o, T-.6, 20.0, 'panel', dens=.3); mansard_roof(s, o, 19.9)
    for p, q in zip(o, o[1:]+o[:1]): v = Wall(s, (*p, 0), (q[0]-p[0], q[1]-p[1], 0)); l = math.dist(p, q); [v.box(i*.5+.1, i*.5+.32, 15.2, 19.4, 0, .06, 'granite', 'flr', dens=.4) for i in range(int(l/.5))]; v.box(0, l, 19.75, 20.05, -.2, .12, 'panel', 'flrtb', **k)
    skirt(s, [P[i] for i in (0, 1, 2, 3, 4, 5)], mat='granite')


def triangles(p):
    """Ear clipping for a counter-clockwise outline."""
    p = list(p); out = []; cr = lambda a, b, c: (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(p) > 3:
        for i in range(len(p)):
            a, b, c = p[i-1], p[i], p[(i+1) % len(p)]
            if cr(a, b, c) > 1e-6 and not any(q not in (a, b, c) and cr(a, b, q) >= 0 and cr(b, c, q) >= 0 and cr(c, a, q) >= 0 for q in p): out.append((a, b, c)); p.pop(i); break
        else: break
    return out+[tuple(p[:3])]


if __name__ == '__main__':
    print(DO); print(SO)
    for f in (main245, seneca):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
