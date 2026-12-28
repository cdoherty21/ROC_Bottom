"""Three more at the Four Corners: the Talman Building, the Union Trust Building and the Telesca Center for Justice.

Outlines: OSM (ODbL). Heights: USGS LiDAR counted from the street. Fronts read by eye, no photo pixels used: Talman from two street photographs sent by the
owner (2022 and later), Union Trust from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0), Telesca from the edge of those and a
WXXI News photograph of 2023. Backs, roofs, courts and the exact spacing of windows along Irving Place are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, openings, rear, skirt, sash, ring
from downtown import K, reveal, fixed, loop, dentils, bracket
from midtown import local, triangles
from towers import edge, turn, SMOKE
from deco import lid, prism


def window(w, c, lo, hi, hw, mat, d=0., dep=.24, frame='wpaint', dbl=True, shade=None):
    a, b = c-hw, c+hw
    for u, r in ((a, True), (b, False)): w.side(u, lo, hi, d-dep, d, mat, r, **K)
    w.flat(a, b, hi, d-dep, d, mat, False, **K); w.flat(a, b, lo, d-dep, d, mat, True, dz=.03, **K); w.s.lite = True
    sash(w, a, b, lo+.02, hi, d-dep+.1, (a-1.2, lo-.8), dbl, float(sc.rng.choice([0, 0, 0, .3, .55])) if shade is None else shade, None, .06, frame); w.s.lite = False


def pair(w, c, lo, hi, hw, mat, d=0., frame='wpaint'):
    """Two sashes with a white post between them."""
    m = .07; window(w, c-hw/2-m/2, lo, hi, hw/2-m/2, mat, d, frame=frame); window(w, c+hw/2+m/2, lo, hi, hw/2-m/2, mat, d, frame=frame); w.box(c-m, c+m, lo, hi, d-.24, d-.06, frame, 'flr', **K)


# ------------------------------------------------------------------ Talman Building
AP = [(-1268.109, 344.607), (-1287.939, 338.745), (-1280.214, 311.646), (-1260.622, 317.215), (-1263.617, 327.647), (-1274.381, 324.637), (-1275.51, 328.619), (-1264.466, 331.72)]; AO = local(AP, AP[0], AP[1])
AB, AG, AF, AH = 1.5, 5.15, 3.62, 21.1


def talman(s):
    P = AO; A, B = P[0], P[1]; L = B[0]; m = edge(s, A, B, 0); e = edge(s, P[7], A, 30); LE = math.dist(P[7], A); C, S, G = 'talcream', 'indiana', 'talgreen'; bay = (L-.7)/3
    # upper storeys: three bays of narrow, wide, wide, narrow
    H = [2.65, 2.5, 2.45, 2.35]; W = (.38, .64, .64, .38); gap = (bay-2*sum(W))/5; cols = []
    for b in range(3):
        x = .35+b*bay
        for hw in W: x += gap; cols.append((x+hw, hw)); x += 2*hw
    mid = [(.35+bay*1.5+(i-1.5)*1.32, .55) for i in range(4)]
    for f in range(4):
        z = AG+f*AF; lo, hi = z+.42, z+.42+H[f]; cs = [c for i, c in enumerate(cols) if f or not 4 <= i < 8]+(mid if not f else []); cs.sort(); openings(m, 0, L, z, z+AF, [(c-h, c+h, lo, hi) for c, h in cs], C, dens=.08)
        for c, h in cs: window(m, c, lo, hi, h, C, frame='dark' if h > .5 else 'frame', dbl=h < .5); m.box(c-h-.06, c+h+.06, lo-.12, lo, 0, .09, C, 'flrtb', **K); (f == 3) and m.extrude(c-h-.1, c+h+.1, [(0, hi+.02), (.1, hi+.08), (.12, hi+.2), (0, hi+.26)], C, 0, 0, **K)
        if f: m.extrude(0, L, [(0, z-.12), (.1, z-.08), (.14, z+.1), (0, z+.16)], C, 1, 0, **K)
        q = [LE-x for x in (1.25, 3.0, 5.3, 8.0, 10.0, 11.9)]; ws = [(c, .6 if i < 2 else .45) for i, c in enumerate(q)][::-1]; openings(e, 0, LE, z, z+AF, [(c-h, c+h, lo, hi-.1) for c, h in ws], C, dens=.1)
        for c, h in ws: window(e, c, lo, hi-.1, h, C, frame='dark'); e.box(c-h-.07, c+h+.07, lo-.13, lo, 0, .08, C, 'flrtb', **K)
    for i in range(4): x = .35+i*bay; [m.box(max(0, x-.3), min(L, x+.3), AG+f*AF+.2, AG+(f+1)*AF-.2, 0, .1, C, 'flrtb', **K) for f in range(4) if not (f == 0 and i in (1, 2))]
    e.box(LE-.34, LE, AG+.2, AH-1.2, 0, .1, C, 'flrtb', **K)
    # carved limestone frame round the four middle windows of the second floor
    a, b, z = .35+bay+.12, .35+2*bay-.12, AG+.1
    for x in (a, b): m.box(x-.34, x+.34, z, z+3.25, 0, .3, S, 'flrtb', **K); m.box(x-.2, x+.2, z+.3, z+2.9, .3, .37, S, 'flrtb', **K); bracket(m, x, z+2.55, z+3.25, .5, .18, S)
    m.extrude(a-.45, b+.45, [(0, z+3.2), (.42, z+3.25), (.46, z+3.4), (.62, z+3.5), (.62, z+3.62), (0, z+3.74)], S, 0, 0, **K); c = (a+b)/2
    for i, (h, t) in enumerate(((1.15, .22), (.8, .42), (.4, .62))): m.box(c-h, c+h, z+3.72, z+3.72+t, .06, .3-.06*i, S, 'flrt', **K)
    # limestone ground floor: shop windows either side of a rusticated arch
    U = [(1.0, 3.3), (4.55, 6.65), (L-6.65, L-4.55), (L-3.3, L-1.0)]; RA, RB = 7.05, L-7.05; big = [(p, q, .95, 4.0) for p, q in U]
    openings(m, 0, RA, 0, AG-.5, big[:2], S, dens=.07); openings(m, RB, L, 0, AG-.5, big[2:], S, dens=.07)
    for p, q, lo, hi in big: reveal(m, p, q, lo, hi, .35, S); n = 1; fixed(m, p, q, lo, hi, -.25, 'black', (p-.5, .1), 2, None, .08); m.box(p-.1, q+.1, lo-.14, lo, 0, .1, S, 'flrtb', **K)
    for x in ((U[0][1]+U[1][0])/2, (U[2][1]+U[3][0])/2): m.box(x-.42, x+.42, .5, 3.1, 0, .07, S, 'flrtb', **K); m.box(x-.28, x+.28, .8, 2.7, .07, .12, S, 'flrtb', **K); m.extrude(x-.5, x+.5, [(0, 3.1), (.22, 3.16), (.24, 3.3), (0, 3.36)], S, 0, 0, **K); m.box(x-.34, x+.34, 3.45, 4.15, 0, .16, S, 'flrtb', **K)
    c = L/2; r, zs = .95, 2.75; n = 10                                 # the arch, solid wall cut into strips round it
    m.face(RA, c-r, 0, zs, 0, S, **K); m.face(c+r, RB, 0, zs, 0, S, **K); m.face(RA, c-r-.02, zs, AG-.5, 0, S, **K); m.face(c+r+.02, RB, zs, AG-.5, 0, S, **K)
    for i in range(n):
        t0, t1 = math.pi*i/n, math.pi*(i+1)/n; x0, z0, x1, z1 = c-r*math.cos(t0), zs+r*math.sin(t0), c-r*math.cos(t1), zs+r*math.sin(t1); s.quad([m.pt(x0, z0), m.pt(x1, z1), m.pt(x1, AG-.5), m.pt(x0, AG-.5)], S, uv=[(x0, z0), (x1, z1), (x1, AG-.5), (x0, AG-.5)], **K)
        s.quad([m.pt(x1, z1), m.pt(x0, z0), m.pt(x0, z0, -.9), m.pt(x1, z1, -.9)], S, **K)
    m.side(c-r, 0, zs, -.9, 0, S, True, **K); m.side(c+r, 0, zs, -.9, 0, S, False, **K); m.flat(c-r, c+r, .05, -.9, 0, 'granite', True, **K); fixed(m, c-r, c, .05, 2.45, -.88, 'black', (c-r, .1), 2, True, .12); fixed(m, c, c+r, .05, 2.45, -.88, 'black', (c-r, .1), 2, True, .12); m.box(c-r, c+r, 2.45, 2.6, -.9, -.8, 'black', 'ftb', **K); sc.glass(m, c-r, c+r, 2.6, zs+r, -.89, 2, (c-r, .1), None, True)
    ring(m, c, zs, r+.02, r+.5, .16, 0, S, 0, math.pi, 13); m.box(c-.2, c+.2, zs+r-.1, zs+r+.65, 0, .32, S, 'flrtb', **K)
    for j in range(7):                                                 # rusticated courses beside it
        z0 = .55+j*.56
        for p, q in ((RA, c-r-.55 if z0 > 2.4 else c-r-.02), (c+r+.55 if z0 > 2.4 else c+r+.02, RB)): m.box(p, q, z0+.03, z0+.53, 0, .09, S, 'flrtb', **K)
    for x in (RA+.95, RB-.95): m.box(x-.22, x+.22, 1.75, 2.9, .09, .1, 'black', 'f', **K); m.box(x-.3, x+.3, 1.6, 1.75, .05, .2, S, 'flrtb', **K); m.box(x-.3, x+.3, 2.9, 3.1, .05, .2, S, 'flrtb', **K); ring(m, x, 4.05, .12, .34, .2, .09, S, n=14)
    ge = [(LE-4.0, LE-1.2), (LE-7.8, LE-5.0), (LE-11.6, LE-8.8)][::-1]; openings(e, 0, LE, 0, AG-.5, [(p, q, 1.35, 3.9) for p, q in ge], S, dens=.1); [(reveal(e, p, q, 1.35, 3.9, .3, S), fixed(e, p, q, 1.35, 3.9, -.2, 'black', (p-.5, .1), 2, False, .08)) for p, q in ge]
    for w, l, a0, a1 in ((m, L, 1, 0), (e, LE, 0, 1)):
        w.extrude(0, l, [(0, AG-.52), (.08, AG-.48), (.1, AG-.25), (.24, AG-.12), (.26, AG), (0, AG+.06)], S, a0, a1, **K); w.box(0, l, 0, .5, 0, .1, 'granite', 'flrt', **K)
        w.face(0, l, AG+4*AF, AH-.55, 0, C, **K); z = AH-1.45                  # green bracketed roof edge
        w.extrude(0, l, [(0, z-.05), (.1, z), (.1, z+.3), (.3, z+.42), (.3, z+.8), (1.15, z+.92), (1.15, z+1.12), (1.28, z+1.3), (1.28, z+1.42), (-.5, z+1.5)], G, a0, a1, **K); dentils(w, 0, l, z+.45, z+.75, .42, G, .34, .3); k = round(l/2.15); [bracket(w, min(l-.2, max(.2, i*l/k)), z-.55, z+.86, 1.0, .1, G) for i in range(k+1)]
    rear(s, P[1], P[2], AH-.4, 'ybrick', 3, fh=AF); [rear(s, P[i], P[(i+1) % 8], AH-.4, 'ybrick', 5+i, fh=AF) for i in (2, 3, 5, 6)]; edge(s, P[4], P[5]).face(0, math.dist(P[4], P[5]), 0, AH-.4, 0, 'ybrick', dens=.3)
    [s.quad([(*t[0], AH-.45), (*t[1], AH-.45), (*t[2], AH-.45), (*t[2], AH-.45)], 'roof', dens=.6) for t in triangles(P)]; skirt(s, [P[7], A, B], 1.6, 'granite')


# ------------------------------------------------------------------ Union Trust Building
VP = [(-1373.711, 325.491), (-1396.307, 319.149), (-1385.661, 280.853), (-1371.934, 284.649), (-1375.858, 298.689), (-1380.44, 297.398), (-1381.566, 301.469), (-1367.964, 305.213)]; VO = local(VP, VP[0], VP[1])
VB, VZ, VF, VH = 2.0, 11.4, 3.3, 40.8                                  # street, top of the sandstone base, storey, roof edge
OR = [8.1, 15.3, 30.6]                                                 # copper bay windows on Irving Place


def courses(w, L, z0, z1, ops, h=.58, mat='ustone', d=.09):
    """Deep-jointed sandstone: blocks standing out from the wall, cut round the openings (a, b, lo, hi)."""
    n = max(1, round((z1-z0)/h)); e = (z1-z0)/n
    for i in range(n):
        lo, hi = z0+i*e+.03, z0+(i+1)*e-.03; x = 0.
        for a, b in sorted((a, b) for a, b, p, q in ops if p < hi and q > lo)+[(L, L)]:
            if a-x > .08: w.box(x, a, lo, hi, 0, d, mat, 'flrtb', dens=.1)
            x = max(x, b)


def arch_top(w, c, z, hw, mat, trim, d=0., n=10):
    """Half-round head with rough stone voussoirs; the pane behind is blocked with a buff panel, as it is today."""
    for i in range(n):
        t0, t1 = math.pi*i/n, math.pi*(i+1)/n; p = [(c-hw*math.cos(t), z+hw*math.sin(t)) for t in (t0, t1)]; T = z+hw+.02
        w.s.quad([w.pt(*p[0], d), w.pt(*p[1], d), w.pt(p[1][0], T, d), w.pt(p[0][0], T, d)], mat, uv=[p[0], p[1], (p[1][0], T), (p[0][0], T)], **K); w.s.quad([w.pt(*p[1], d), w.pt(*p[0], d), w.pt(*p[0], d-.2), w.pt(*p[1], d-.2)], mat, **K)
        w.s.quad([w.pt(p[0][0], z, d-.17), w.pt(p[1][0], z, d-.17), w.pt(*p[1], d-.17), w.pt(*p[0], d-.17)], 'blush', **K)
    ring(w, c, z, hw+.02, hw+.42, d+.12, d, trim, 0, math.pi, 13)


def shaft(w, L, cols, mid=()):
    """Red brick above the base: cols = [(centre, half width, paired)], mid = columns whose floors are joined by terracotta panels."""
    M, T = 'ubrick', 'ustone'; z7, z8 = VZ+6*VF, VZ+7*VF
    for f in range(7):
        z = VZ+f*VF; lo, hi = z+.62, z+2.62; openings(w, 0, L, z, z+VF, [(c-h, c+h, lo, hi) for c, h, p in cols], M, dens=.09)
        for c, h, p in cols: (pair if p else window)(w, c, lo, hi, h, M); w.box(c-h-.08, c+h+.08, lo-.14, lo, 0, .08, T, 'flrtb', **K)
        x = 0.
        for c in [c for c, h, p in cols if c in mid]:                  # roundel panels between the joined windows
            if 1 <= f <= 4: h = next(q for u, q, p in cols if u == c); w.box(c-h, c+h, hi+.12, z+VF+.42, -.02, .02, 'blush', 'f', **K); w.box(c-h, c+h, hi+.12, hi+.24, 0, .1, T, 'flrtb', **K); w.box(c-h, c+h, z+VF+.32, z+VF+.44, 0, .1, T, 'flrtb', **K); ring(w, c, (hi+z+VF+.5)/2, .12, .26, .1, .02, T, n=12)
    lo = z8+.5; hi = lo+.95; openings(w, 0, L, z8, hi, [(c-h, c+h, lo, hi) for c, h, p in cols], M, dens=.09); hmax = max(h for c, h, p in cols); T1 = hi+hmax+.02; x = 0.
    for c, h, p in cols:
        for u, r in ((c-h, True), (c+h, False)): w.side(u, lo, hi, -.24, 0, M, r, **K)
        w.s.lite = True; (fixed(w, c-h, c, lo, hi, -.14, 'wpaint'), fixed(w, c, c+h, lo, hi, -.14, 'wpaint')) if p else fixed(w, c-h, c+h, lo, hi, -.14, 'wpaint'); w.s.lite = False; w.flat(c-h, c+h, lo, -.24, 0, T, True, **K); w.face(x, c-h, hi, T1, 0, M, **K); arch_top(w, c, hi, h, M, 'rstone'); h < hmax and w.face(c-h, c+h, hi+h+.02, T1, 0, M, **K); x = c+h
        w.box(c-h, c+h, z7+2.75, lo-.12, 0, .05, M, 'flrtb', **K); [w.box(u, u+.1, z7+2.85, lo-.25, .05, .1, M, 'flrtb', dens=.2) for u in np.arange(c-h+.1, c+h-.1, .24)]
    w.face(x, L, hi, T1, 0, M, **K); w.face(0, L, T1, VH-.3, 0, M, **K); w.box(0, L, VH-.3, VH, -.4, .05, M, 'flrtb', **K); w.box(0, L, VH-1.35, VH-1.25, 0, .04, M, 'ftb', **K); y = 0.
    for c, h, p in cols+[(L+.45, .05, 0)]:                             # fluted brick and a carved band between the arches
        a, b = y, min(L, c-h-.45); y = c+h+.45
        if b-a > .5: w.box(a, b, hi-.12, hi+.16, 0, .14, 'rstone', 'flrtb', **K); k = int((b-a-.2)/.34); [w.box(a+.15+i*.34, a+.32+i*.34, z7+.8, hi-.2, 0, .07, M, 'flrt', dens=.15) for i in range(k)]


def oriel(s, w, c, z0, z1, floors):
    """Three-sided copper bay window."""
    d, h, k = 1.05, 1.75, 1.0; P = [(c-h, 0), (c-h+k, d), (c+h-k, d), (c+h, 0)]; W = []
    for (u0, d0), (u1, d1) in zip(P, P[1:]): a, b = w.pt(u0, 0, d0), w.pt(u1, 0, d1); W.append((Wall(s, (*a[:2], 0), (*(b-a)[:2], 0), u0), math.dist(a, b)))
    for q, l in W:
        for f in range(floors):
            z = z0+f*VF; lo, hi = z+.75, z+2.7; q.face(0, l, z, lo, 0, 'copper', **K); q.face(0, l, hi, z+VF, 0, 'copper', **K); q.face(0, .12, lo, hi, 0, 'copper', **K); q.face(l-.12, l, lo, hi, 0, 'copper', **K); s.lite = True; sash(q, .12, l-.12, lo, hi, -.04, (-1, z), True, float(sc.rng.choice([0, 0, .3])), None, .07, 'copper'); s.lite = False
            q.box(.15, l-.15, z+.12, z+.6, 0, .05, 'copper', 'flrtb', **K); q.extrude(0, l, [(0, hi+.12), (.1, hi+.16), (.14, hi+.3), (0, hi+.36)], 'copper', .4, .4, **K)
        q.extrude(0, l, [(0, z1-.1), (.16, z1), (.2, z1+.2), (-.1, z1+.26)], 'copper', .4, .4, **K); q.extrude(0, l, [(-.35, z0-.5), (0, z0)], 'copper', .3, .3, **K)
    for z, up in ((z1+.25, True), (z0-.45, False)): p = [w.pt(u, z, e) for u, e in P]; s.quad(p if up else p[::-1], 'copper', **K)


def uniontrust(s):
    P = VO; A, B, C = P[0], P[1], P[2]; L = B[0]; m = edge(s, A, B, 0); iv = edge(s, B, C, 30); LI = math.dist(B, C); T = 'ustone'; M5 = [1.95, 7.2, L/2, L-7.2, L-1.95]; mid = M5[1:4]
    shaft(m, L, [(c, .95, True) for c in M5], mid)
    for x in (4.55, L-4.55): m.box(x-.09, x+.09, VZ, VH-.3, 0, .16, 'ubrick', 'flr', **K)
    for c in (M5[0], M5[4]):                                           # sandstone bands across the end bays
        for f in range(1, 7): z = VZ+f*VF; a, b = (0, 4.45) if c < 5 else (L-4.45, L); m.box(a, b, z-.42, z+.02, 0, .05, 'rstone', 'flrtb', **K)
    # long balcony over the third floor
    a, b, z = mid[0]-1.9, mid[2]+1.9, VZ+VF-.35; m.box(a, b, z, z+.3, 0, 1.25, T, 'flrtb', **K); m.extrude(a, b, [(0, z-.25), (.9, z-.2), (1.0, z), (0, z)], T, 0, 0, **K); m.box(a, b, z+.95, z+1.12, .95, 1.25, T, 'flrtb', **K); [bracket(m, c+g*1.45, z-1.15, z-.05, 1.0, .16, T) for c in mid for g in (-1, 1)]
    for i in range(7): x = a+.3+i*(b-a-.6)/6; m.box(x-.3, x+.3, z+.3, z+1.18, .92, 1.28, T, 'flrt', **K)
    [m.box(x, x+.1, z+.3, z+.95, 1.04, 1.14, T, 'flr', dens=.2) for x in np.arange(a+.75, b-.7, .24)]
    # base: five bays on Main, round balconies over the shop windows, a porch of two columns
    hw = 1.3; low = [(c-hw, c+hw, 1.75, 5.5) for c in M5 if c != L/2]; mez = [(c-1.15, c+1.15, 7.15, 9.1) for c in M5]; door = (L/2-1.75, L/2+1.75, 0, 5.1); allo = low+mez+[door]
    z = 0; openings(m, 0, L, 0, 1.75, [door[:2]+(0, 1.75)], T, dens=.09); openings(m, 0, L, 1.75, 5.5, sorted(low+[door[:2]+(1.75, 5.5)]), T, dens=.09); m.face(door[0], door[1], 5.1, 5.5, 0, T, **K); m.face(0, L, 5.5, 7.15, 0, T, **K); openings(m, 0, L, 7.15, 9.4, mez, T, dens=.09); courses(m, L, 1.25, 9.3, allo)
    for a, b, lo, hi in low: reveal(m, a, b, lo, hi, .35, T); m.box(a, b, hi-.75, hi, -.3, -.12, 'rstone', 'fb', **K); fixed(m, a, b, lo, hi-.75, -.2, 'wpaint', (a-.5, .1), 2, None, .08)
    def trio(w, a, b, lo, hi):
        reveal(w, a, b, lo, hi, .35, T); e = (b-a)/4; [fixed(w, x0, x1, lo, hi, -.22, 'trim', (a-1, lo-.8), 0, None, .09) for x0, x1 in ((a, a+e), (a+e, b-e), (b-e, b))]
    for (a, b, lo, hi), c in zip(mez, M5):
        trio(m, a, b, lo, hi)
        if c == L/2: continue
        N = 9; Q = [(c-1.4*math.cos(math.pi*i/N), .95*math.sin(math.pi*i/N)) for i in range(N+1)]
        for (u0, d0), (u1, d1) in zip(Q, Q[1:]):
            p, q = m.pt(u0, 0, d0), m.pt(u1, 0, d1); w = Wall(s, (*p[:2], 0), (*(q-p)[:2], 0)); l = math.dist(p, q); w.face(0, l, 6.7, 7.02, 0, T, **K); w.box(0, l, 7.78, 7.9, -.06, .04, T, 'ftb', **K); [w.box(l*(j+.5)/2-.04, l*(j+.5)/2+.04, 7.02, 7.78, -.05, .03, T, 'flr', dens=.25) for j in range(2)]
            k = m.pt(c, 0, 0); s.quad([(*p[:2], 7.02), (*q[:2], 7.02), (*k[:2], 7.02), (*k[:2], 7.02)], T, **K); s.quad([(*q[:2], 6.7), (*p[:2], 6.7), (*k[:2], 6.4), (*k[:2], 6.4)], T, **K)
        bracket(m, c, 5.55, 6.75, .6, .22, T)
    a, b = door[:2]; D = -1.3; m.side(a, 0, 5.1, D, 0, T, True, **K); m.side(b, 0, 5.1, D, 0, T, False, **K); m.flat(a, b, 5.1, D, 0, T, False, **K); m.flat(a, b, .3, D, 0, 'granite', True, **K); c = L/2
    m.face(a, c-1.05, 0, 5.1, D, T, **K); m.face(c+1.05, b, 0, 5.1, D, T, **K); fixed(m, c-1.05, c, .3, 2.5, D+.05, 'black', (a, .1), 2, True, .1); fixed(m, c, c+1.05, .3, 2.5, D+.05, 'black', (a, .1), 2, True, .1); m.box(c-1.05, c+1.05, 2.5, 5.1, D, D+.06, 'cream', 'f', **K); m.sign('ut19', c, 3.1, D+.08, 1.6, .85); [m.box(x-.12, x+.12, .3, 5.1, D, D+.16, 'rstone', 'flr', **K) for x in (c-1.17, c+1.17)]
    for x in (c-1.95, c+1.95):
        m.box(x-.55, x+.55, 0, .75, 0, 1.4, T, 'flrt', **K); lathe(s, m.pt(x, 0, .8), [(.5, .75), (.52, .95), (.42, 1.05), (.4, 1.15), (.36, 4.7), (.45, 4.8), (.5, 5.05)], 'gmarble', 20); m.box(x-.55, x+.55, 5.05, 5.25, 0, 1.4, T, 'flrb', **K)
    m.box(c-2.65, c+2.65, 5.25, 6.1, 0, 1.4, T, 'flrb', **K); m.box(c-2.2, c+2.2, 5.42, 5.92, 1.4, 1.44, T, 'flrtb', **K); m.extrude(c-2.65, c+2.65, [(1.4, 6.1), (1.55, 6.15), (1.55, 6.3), (1.85, 6.4), (1.85, 6.58), (0, 6.7)], T, 1, 1, **K); dentils(m, c-2.6, c+2.6, 6.12, 6.3, 1.68, T, .22, .28); m.box(c-2.65, c+2.65, 6.1, 6.62, 0, 1.4, T, 'lr', **K)
    # Irving Place
    cs = [(1.75, .62, True), (4.4, .42, False)]+[(x, .45, False) for x in (11.6, 18.7, 21.6, 24.2, 27.1, 34.1, 37.6)]; tops = cs+[(x+g*1.0, .55, False) for x in OR for g in (-1, 1)]; shaft(iv, LI, sorted(cs)); [oriel(s, iv, x, VZ+.35, VZ+.35+n*VF, n) for x, n in zip(OR, (6, 5, 5))]
    n = 14; e = LI/n; bw = [((i+.5)*e-.62, (i+.5)*e+.62, 1.75, 5.2) for i in range(n)]; bm = [((i+.5)*e-.55, (i+.5)*e+.55, 7.0, 9.1) for i in range(n)]; iv.face(0, LI, 0, 1.75, 0, T, **K); openings(iv, 0, LI, 1.75, 5.6, bw, T, dens=.12); openings(iv, 0, LI, 5.6, 9.4, bm, T, dens=.12); courses(iv, LI, 1.25, 9.3, bw+bm)
    for a, b, lo, hi in bw: reveal(iv, a, b, lo, hi, .3, T); fixed(iv, a, b, lo, hi, -.2, 'wpaint', (a-.5, .1), 2)
    for a, b, lo, hi in bm: reveal(iv, a, b, lo, hi, .3, T); fixed(iv, a, b, lo, hi, -.2, 'trim', (a-.5, lo-.8), 0); iv.box(a, b, lo, lo+.7, -.05, .05, 'rust', 'flrtb', **K)
    for w, l, a0, a1 in ((m, L, 0, 1), (iv, LI, 1, 0)):                # frieze with the name, dentils, cornice
        w.box(0, l, 0, 1.25, 0, .2, T, 'flrt', **K); w.face(0, l, 9.4, VZ-.0, 0, T, **K); w.extrude(0, l, [(0, 9.3), (.12, 9.36), (.12, 9.52), (0, 9.56)], T, a0, a1, **K); dentils(w, 0, l, 10.5, 10.7, .2, T, .26, .16)
        w.extrude(0, l, [(0, 10.72), (.24, 10.78), (.5, 11.0), (.5, 11.18), (.42, 11.3), (0, 11.42)], T, a0, a1, **K)
    for a, b in ((.3, 4.2), (L-4.2, L-.3)): [ring(m, x, 10.02, .1, .23, .1, 0, T, n=10) for x in np.arange(a+.25, b, .56)]
    m.sign('ut', L/2, 10.02, .04, 10.5, .56)
    rear(s, P[2], P[3], VH-.3, 'cobrick', 3, fh=VF); [rear(s, P[i], P[(i+1) % 8], VH-.3, 'cobrick', 4+i, fh=VF) for i in (3, 4, 5, 6)]; edge(s, P[7], P[0]).face(0, math.dist(P[7], P[0]), 0, VH-.3, 0, 'cobrick', dens=.3)
    [s.quad([(*t[0], VH-.6), (*t[1], VH-.6), (*t[2], VH-.6), (*t[2], VH-.6)], 'roof', dens=.6) for t in triangles(P)]; tube(s, [(L*.45, 4., VH-.6), (L*.45, 4., VH+11)], .07, 'steel', 6, r1=.03); skirt(s, [A, B, C], 1.6, T)


# ------------------------------------------------------------------ Telesca Center for Justice
JP = [(-1345.122, 333.526), (-1373.711, 325.491), (-1364.115, 291.631), (-1335.533, 299.676)]; JO = local(JP, JP[0], JP[1])
JB, JG, JF, JH = 2.0, 4.75, 3.72, 39.9


def fins(w, L, n, m0, m1):
    """Pale concrete piers, three panes between a wide and a thin one, bronze fins the whole height, a canopy over a recessed ground floor."""
    A, P = 'tconc', 'tpanel'; W, T = 1.35, .5; mod = (L-W)/n; e = (mod-W-T)/6; top = JG+9*JF
    for i in range(n+1):
        x = i*mod; w.box(x, x+W, JG-.2, JH, -.25, .12, A, 'flrt', **K); w.box(x, x+W, 0, JG-.2, -.9, .0, A, 'flr', **K); [w.box(x, x+W, JG+f*JF-.03, JG+f*JF+.03, .12, .124, 'black', 'f', dens=.3) for f in range(1, 10)]
        if i == n: break
        w.box(x+W+3*e, x+W+3*e+T, JG-.2, JH, -.25, .08, A, 'flrt', **K); [w.box(x+W+3*e, x+W+3*e+T, JG+f*JF-.03, JG+f*JF+.03, .08, .084, 'black', 'f', dens=.3) for f in range(1, 10)]
        for g in (0, 1):
            a = x+W+g*(3*e+T)
            for f in range(9):
                z = JG+f*JF; w.face(a, a+3*e, z-.2 if f == 0 else z, z+1.25, -.12, P, dens=.12); w.face(a, a+3*e, z+3.15, z+JF, -.12, P, dens=.12); w.box(a, a+3*e, z+.02, z+.07, -.12, -.09, 'tfin', 'ftb', dens=.3)
                for k in range(3): sc.glass(w, a+k*e, a+(k+1)*e, z+1.25, z+3.15, -.16, SMOKE, (a-1, z+.1), None, bool(sc.rng.random() < .12)); s = w.s; s.X[-1][:, 2] = (0, 255, 255, 0)
            w.face(a, a+3*e, top, JH, -.12, P, **K); [w.box(a+k*e-.045, a+k*e+.045, JG+.15, JH-.15, -.14, .3, 'tfin', 'flrtb', dens=.15) for k in range(4)]
    w.extrude(0, L, [(-.2, JG-.62), (1.55, JG-.55), (1.55, JG-.32), (1.62, JG-.3), (1.62, JG-.12), (-.2, JG-.08)], 'tconc', m0, m1, **K); w.extrude(0, L, [(1.63, JG-.3), (1.63, JG-.12)], 'dark', m0, m1, **K)
    return mod, W, e, T


def telesca(s):
    A, B, C, D = JO; mn, ex = edge(s, A, B, 0), edge(s, D, A, 40); LM, LE = math.dist(A, B), math.dist(D, A); G = 'dgranite'
    for w, L, n, m0, m1, door in ((mn, LM, 3, 1, 0, 0), (ex, LE, 4, 0, 1, None)):
        mod, W, e, T = fins(w, L, n, m0, m1); R = -1.5
        for i in range(n):
            a, b = i*mod+W, (i+1)*mod; k = max(1, round((b-a)/1.75)); q = (b-a)/k; w.side(a, 0, JG-.6, R, -.9, 'tconc', True, **K); w.side(b, 0, JG-.6, R, -.9, 'tconc', False, **K); w.flat(a, b, JG-.6, R, 0, 'stucco', False, **K); w.flat(a, b, .06, R, 0, 'granite', True, **K)
            for j in range(k):
                x = a+j*q
                if i == door and j < 2: fixed(w, x, x+q, .06, 2.5, R, 'black', (a, .1), 2, True, .12); fixed(w, x, x+q, 2.5, JG-.6, R, 'black', (a, .1), 2, True, .07); continue
                w.box(x, x+q, 0, .5, R-.05, R+.08, 'tconc', 'ft', **K); fixed(w, x, x+q, .5, JG-.6, R, 'black', (a, .1), 2, None, .07)
        w.face(0, L, 0, .06, 0, 'granite', **K)
    ex.box(LE-5.2, LE+1.45, JG+.02, JG+.86, 1.38, 1.47, 'black', 'flrtb', **K); mn.box(-1.45, 4.35, JG+.02, JG+.86, 1.38, 1.47, 'black', 'flrtb', **K); ex.sign('telesca', LE-1.85, JG+.44, 1.49, 6.3, .7); mn.sign('justice', 1.4, JG+.44, 1.49, 5.4, .7); mn.box(.35, 1.05, 1.7, 2.6, 0, .03, 'black', 'flrtb', **K); mn.sign('plaque', .7, 2.15, .04, .62, .8)
    we = edge(s, B, C, 9); we.face(0, math.dist(B, C), 0, JH, 0, 'tconc', dens=.3); rear(s, C, D, JH, 'ybrick', 5, fh=JF); lid(s, JO, JH-.5); prism(s, [(3, 11), (24, 11), (24, 24), (3, 24)], JH-.6, 46.4, 'tpanel', .3, 'roof'); skirt(s, [D, A, B], 1.6, 'granite')


if __name__ == '__main__':
    for f in (talman, uniontrust, telesca):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
