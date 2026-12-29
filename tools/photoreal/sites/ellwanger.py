"""Ellwanger & Barry Building, 39 State Street (1888, Warner & Brockett). The front faces north-east, to State Street.

Outline: OSM way 136719310 (ODbL). Roof heights: USGS LiDAR. The front, its corner tower and the north side were measured by eye on the builder's photographs of 2024
(hb1872.build), checked against a Wikimedia Commons photograph and an older leasing sheet; no photo pixels are used. Back, roof plant and most of the south side are estimates.
Building frame: origin at the south end of the State Street front, x along the front (northward), y into the block, z from the lowest sidewalk level.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, rear, skirt, ring, sash
from downtown import K, fixed, loop
from midtown import local
from towers import edge, curtain, SMOKE
from deco import lid, prism
from civic import Q, box, curve, cells, hood
from fitzhugh import flat_roof

P = [(-1394.55, 415.331), (-1407.015, 435.508), (-1444.67, 412.116), (-1431.183, 390.518)]; O = local(P, P[0], P[1])
L = O[1][0]; BASE = 1.73; ROOF = 33.9
S, R, B, G, YEL = 'ellwanger_stone', 'ellwanger_rock', 'abrick', 'ellwanger_orange', 'ellwanger_yellow'
PAINT = {S: ('pale', [1.04, .54, .355], .9, .7), R: ('rockface', [.98, .53, .38], .92, .7)}
TINT = {S: '96543f', R: '8d5140', G: 'bd6a28', YEL: 'c99f58'}

SILL = [5.94, 9.92, 13.70, 17.33, 20.92, 24.60, 28.13]                 # floors 2 to 8, from the straight-on photograph
HEAD = [8.47, 12.35, 15.95, 19.48, 23.02, 25.77, 29.90]                # floor 7: where the arches spring; floor 8: under the stone transom
BAND = [5.62, 9.35, 13.13, 16.76, 20.35, 24.02, 27.55, 31.45]          # middle of the belts between the floors
WIN = [(5.83, .93), (8.57, .93), (12.23, .93), (14.95, .93), (18.65, .93), (21.42, .93)]
PIL = [(3.68, 4.55), (9.78, 11.06), (16.25, 17.50), (22.65, L)]        # wide pilasters: left edge, two between the bays, right edge
POST = [7.18, 13.60, 20.05]                                           # slim shafts between paired windows
TOWER = 3.62
PIERS = [(0, .8), (2.92, 3.66), (10.05, 11.0), (16.35, 17.27), (22.92, L)]
DEEP = .95                                                             # how far the shop fronts stand back


def prof(w, a, b, pts, mat, caps=True, **k):
    """Moulding with closed ends."""
    k = k or K; w.extrude(a, b, pts, mat, 0, 0, **k); d = min(p[0] for p in pts)
    if caps:
        for (d0, z0), (d1, z1) in zip(pts, pts[1:]):
            if abs(z1-z0) < 1e-4 or max(d0, d1)-d < 1e-4: continue
            for u, f in ((a, 1), (b, -1)): q = [w.pt(u, z0, d), w.pt(u, z0, d0), w.pt(u, z1, d1), w.pt(u, z1, d)]; w.s.quad(q if f > 0 else [q[1], q[0], q[3], q[2]], mat, **k)


def belt(w, a, b, z, d=0., o=.12, h=.17, mat=S): prof(w, a, b, [(d, z-h*.6), (d+o*.55, z-h*.5), (d+o, z-h*.05), (d+o, z+h*.3), (d, z+h*.5)], mat)


def courses(w, a, b, z0, z1, h=.42, d=0., mat=S, t=.035):
    """Long blocks standing a little out from thin joints."""
    if b-a < .06: return
    n = max(1, round((z1-z0)/h)); e = (z1-z0)/n
    for i in range(n): w.box(a, b, z0+i*e+.022, z0+(i+1)*e-.022, d, d+t, mat, 'flrtb', dens=.1)


def carved(w, a, b, z, h, d, mat=S):
    """Narrow band of carved scrolls in a plain frame."""
    w.box(a, b, z, z+h, d, d+.03, mat, 'flrtb', **K); n = max(2, round((b-a-.1)/(h*1.02))); e = (b-a-.1)/n
    w.box(a, b, z+h-.03, z+h, d+.03, d+.06, mat, 'flrtb', **K); w.box(a, b, z, z+.03, d+.03, d+.06, mat, 'flrtb', **K)
    for i in range(n): ring(w, a+.05+(i+.5)*e, z+h/2, h*.14, h*.33, d+.055, d+.03, mat, n=8)


def console(w, a, b, z0, z1, d, mat=S):
    """Big stepped scroll bracket, three rolls one over the other."""
    n = 3; H = (z1-z0)/n; pts = [(0, z0)]
    for i in range(n): o = d*(i+1)/n; pts += [(o*.75, z0+i*H+.03), (o, z0+(i+.35)*H), (o, z0+(i+.75)*H), (o*.88, z0+(i+1)*H-.03)]
    prof(w, a, b, pts+[(0, z1)], mat)


def win(w, c, h, lo, hi, dep=.3, arch=False, shade=None):
    """Brown double-hung sash; an arched head keeps its shape in front of the glass."""
    top = hi+(h if arch else 0); e = w.s.lite; w.s.lite = lo > 13; sh = float(sc.rng.choice([0, 0, 0, .3, .5])) if shade is None else shade
    sash(w, c-h, c+h, lo+.02, top, -dep+.1, (c-h-.9, lo-.8), True, sh, None, .075, 'frame'); w.s.lite = e
    if arch: hood(w, curve(c, hi, h-.09), curve(c, hi, h), -dep+.112, -dep+.1, 'frame', False)


def front(s):
    w = edge(s, O[0], O[1], 0)
    # ---- walls with their openings, floor by floor
    for f in range(7):
        z0, z1, lo, hi = BAND[f], BAND[f+1], SILL[f], HEAD[f]
        tl, th = (24.75, 26.92) if f == 5 else (28.38, 30.07) if f == 6 else (lo, hi)
        if f < 6: cells(w, 0, TOWER, z0, z1, S, [(1.78, .78, tl, th, 0)], dep=.3)
        else: cells(w, 0, TOWER, z0, 30.2, S, [(1.78, .78, tl, th, 0)], dep=.3); cells(w, 0, TOWER, 30.2, z1, S, [(c, .27, 30.36, 30.75, 1) for c in (1.32, 2.24)], dep=.3); [win(w, c, .27, 30.36, 30.75, arch=True, shade=0) for c in (1.32, 2.24)]
        win(w, 1.78, .78, tl, th)
        if f < 5: cells(w, TOWER, L, z0, z1, S, [(c, h, lo, hi, 0) for c, h in WIN], dep=.3); [win(w, c, h, lo, hi) for c, h in WIN]
        elif f == 5: cells(w, TOWER, L, z0, z1, S, [(c, h, lo, hi, 1) for c, h in WIN], dep=.3); [win(w, c, h, lo, hi, arch=True) for c, h in WIN]
        else:
            tri = [(c, .64) for c in (5.55, 7.19, 8.84, 12.0, 13.63, 15.26, 18.3, 19.94, 21.58)]; cells(w, TOWER, L, z0, 29.98, S, [(c, h, lo, hi, 0) for c, h in tri], dep=.3); [win(w, c, h, lo, hi) for c, h in tri]
            for a, b, cs, h in ((TOWER, 10.4, tri[:3], .64), (10.4, 16.85, [(11.58+.822*i, .22) for i in range(6)], .22), (16.85, L, tri[6:], .64)):
                zs = 30.02 if h > .5 else 30.34; cells(w, a, b, 29.98, z1, S, [(c, h, 30.0, zs, 1) for c, _ in cs], dep=.3)
                for c, _ in cs: sc.glass(w, c-h, c+h, 30.0, zs+h, -.24, 0, (c-1.4, 27.4), 0., None); hood(w, curve(c, zs, h-.07), curve(c, zs, h), -.18, -.24, 'frame', False); w.box(c-h, c+h, 30.0, 30.07, -.24, -.18, 'frame', 'ft', **K)
    # ---- wide pilasters
    D = .16
    for i, (a, b) in enumerate(PIL):
        w.box(a, b, 5.9, 31.4, 0, D, S, 'flr', **K)
        for f in range(7):
            z0, z1 = BAND[f]+.42, BAND[f+1]-.42
            if f == 0 or (i in (0, 3) and f < 6): courses(w, a, b, SILL[f]+.02, z1, .41, D); continue
            top = {5: 26.45, 6: 30.33}.get(f, HEAD[f]-.28); carved(w, a, b, top, .29, D); n = 4 if b-a > 1 else 3; e = (b-a)/n; low = top-(1.55 if f == 6 else 1.18)
            for j in range(n): w.box(a+j*e+.03, a+(j+1)*e-.03, low, top-.03, D, D+.04, S, 'flrtb', **K)
    # ---- slim shafts
    for c in POST:
        h = .19; w.box(c-h, c+h, 5.9, 27.1, 0, .13, S, 'flr', **K); w.box(c-h-.05, c+h+.05, 5.92, 6.2, 0, .2, S, 'flrt', **K)
        for z, t in ((8.52, .33), (26.28, .4)): w.box(c-h-.02, c+h+.02, z, z+t, .13, .17, S, 'flrtb', **K); [w.box(c-h+.02+.115*j, c-h+.09+.115*j, z+.05+q*.12, z+.12+q*.12, .17, .2, S, 'flrtb', dens=.2) for j in range(3) for q in range(2)]
        w.box(c-h-.08, c+h+.08, 27.0, 27.16, 0, .24, S, 'flrtb', **K)
    # ---- belts: one under the sills, one over the window heads, stepping round every shaft
    brk = sorted([(a, b, .16) for a, b in PIL]+[(c-.19, c+.19, .13) for c in POST])
    for f in range(1, 7):
        for z in (SILL[f]-.13, BAND[f]-.4 if f < 6 else 27.2):
            belt(w, 0, TOWER, z, .0, .1); x = TOWER
            for a, b, d in brk: belt(w, x, a, z); belt(w, a-.02, b+.02 if b < L else b, z, d); x = b
        for a, b in zip([TOWER]+[q[1] for q in brk], [q[0] for q in brk]): m = (BAND[f]-.4+SILL[f]-.13)/2; b-a > .5 and w.box(a+.02, b-.02, m-.13, m+.17, 0, .025, S, 'flrtb', dens=.1)
    for f in range(7):                                                 # banded stone either side of the tower windows
        lo, hi = (24.75, 26.92) if f == 5 else (28.38, 30.07) if f == 6 else (SILL[f], HEAD[f]); courses(w, 0, 1.0, lo, hi+.05); courses(w, 2.56, TOWER, lo, hi+.05); f and courses(w, 0, TOWER, BAND[f]-.25 if f < 6 else 27.32, SILL[f]-.27, .3)
    w.box(-.04, TOWER, 9.62, 9.86, 0, .42, S, 'flrtb', **K); prof(w, -.04, TOWER, [(0, 9.36), (.34, 9.42), (.34, 9.62), (0, 9.62)], S); [prof(w, x-.14, x+.14, [(0, 8.98), (.16, 9.04), (.2, 9.2), (.3, 9.26), (.3, 9.38), (0, 9.38)], S) for x in np.linspace(.12, TOWER-.18, 6)]
    # ---- frieze, corbel tables and the rock-faced cornice
    x = TOWER
    for a, b in PIL: belt(w, x, a, 31.45, 0, .16, .26); belt(w, a-.03, min(L, b+.03), 31.45, .16, .14, .26); x = b
    w.face(TOWER, L, 31.45, 34.05, 0, S, **Q); belt(w, TOWER, L, 32.3, 0, .1, .15); w.box(TOWER, L, 31.75, 32.1, 0, .02, S, 'ftb', **Q)
    for a, b, n in ((TOWER, 11.05, 14), (16.25, 22.85, 12)):
        e = (b-a)/n; cells(w, a, b, 32.62, 33.42, S, [(a+(i+.5)*e, .125, 32.62, 33.0, 1) for i in range(n)], .36, .36); [prof(w, max(a, a+i*e-e/2+.125), min(b, a+i*e+e/2-.125), [(0, 32.4), (.2, 32.45), (.36, 32.62)], S) for i in range(n+1)]
        for u, r in ((a, False), (b, True)): w.side(u, 32.62, 33.42, 0, .36, S, r, **K)
        prof(w, a-.02, b+.12 if b < 12 else b, [(.36, 33.4), (.42, 33.46), (.42, 33.52), (.5, 33.56), (.62, 33.72), (.6, 33.95), (.52, 34.05), (0, 34.1)], R); w.extrude(a, b, [(.55, 34.03), (.55, 34.06), (0, 34.13)], 'copper', 0, 0, **K)
        w.side(b if b < 12 else a, 33.4, 34.05, 0, .5, R, b < 12, **K)
    prof(w, 11.05, 16.25, [(0, 33.2), (.2, 33.26), (.36, 33.4), (.36, 33.65), (.28, 33.78), (0, 33.84)], R); w.face(11.17, 16.13, 32.42, 33.2, .02, R, **Q)
    # ---- parapet, raised in the middle, pale rough courses let into it; metal on top
    for a, b, z in ((TOWER, 9.7, 34.82), (9.7, 17.4, 35.62), (17.4, L, 34.82)):
        w.box(a, b, 34.0, z, -.5, -.02, S, 'flrb', **Q); Wall(s, w.pt(b, 0, -.5), -w.u).face(0, b-a, ROOF-.3, z, 0, B, dens=.3); q = .22 if z < 35 else .75; c0, c1 = (a+1.05 if a < 5 else a+.35, b-.3) if b < L else (a+.35, b-1.3)
        for j in range(1 if z < 35 else 3): w.box(c0, c1, z-q+j*.2-.14, z-q+j*.2+.04, -.02, .03, 'rstone' if j != 1 else R, 'flrtb', **K)
        z > 35 and [w.box(a+.3+i*1.78, a+.3+(i+1)*1.78-.03, 34.1, 34.66, -.02, .02, S, 'flrtb', **K) for i in range(4)]; w.box(a, b, z, z+.08, -.55, .06, 'dark', 'flrtb', **K)
    for a, g in ((9.7, -1), (17.4, 1)):                                # small curved feet of the raised part
        c = [(a+g*.45*(1-math.sin(t)), 34.82+.35*(1-math.cos(t))) for t in np.linspace(0, math.pi/2, 5)]
        for (x0, y0), (x1, y1) in zip(c, c[1:]): q = [w.pt(x0, 34.8, -.02), w.pt(x1, 34.8, -.02), w.pt(x1, y1, -.02), w.pt(x0, y0, -.02)]; s.quad(q if x1 > x0 else [q[1], q[0], q[3], q[2]], S, **K)
    w.box(TOWER, 4.6, 34.0, 35.25, -.6, .06, S, 'flrt', **K); w.box(22.62, L+.03, 34.0, 35.35, -.6, .06, S, 'flrt', **K); w.box(22.55, L+.05, 35.35, 35.45, -.65, .12, 'dark', 'flrtb', **K)


def turret(s):
    """The south corner carried up as a small square tower with an arched window between two big scroll brackets."""
    w = edge(s, O[0], O[1], 0); T = TOWER; D = 3.7; Z = 37.0; o = box(0, T, 0, D); c = 1.8
    cells(w, 0, T, 31.45, 35.5, S, [(c, .7, 33.4, 34.15, 1)], dep=.45); win(w, c, .7, 33.4, 34.15, .45, True, 0); hood(w, curve(c, 34.15, .72), curve(c, 34.15, .98), .06, 0, S)
    for i in range(6):
        for j in range(4): w.box(1.08+i*.235, 1.29+i*.235, 31.72+j*.34, 32.03+j*.34, 0, .02, S, 'flrtb', dens=.15)
    w.box(.95, 2.6, 33.16, 33.36, 0, .62, S, 'flrtb', **K); prof(w, .98, 2.55, [(0, 32.98), (.3, 33.03), (.45, 33.16), (0, 33.16)], S)
    for a, b in ((-.05, 1.0), (2.52, 3.6), (22.78, L+.05)):
        m = (a+b)/2; [console(w, p, q, 31.62, 33.75, .62) for p, q in ((a+.04, m-.11), (m+.11, b-.04))]; w.box(a, b, 33.75, 34.45, 0, .72, S, 'flrtb', **K); prof(w, a-.03, b+.03, [(0, 34.4), (.8, 34.45), (.82, 34.62), (.6, 34.74), (0, 34.8)], R)
    for i, (p, q) in enumerate(zip(o, o[1:]+o[:1])):                   # moulded top goes round all four sides
        v = edge(s, p, q, i*9); l = math.dist(p, q)
        if i: v.face(0, l, 34.36 if i == 3 else ROOF-.3, 35.5, 0, B if i == 3 else S, **Q)
        v.face(0, l, 35.5, Z, 0, S, **K); v.extrude(0, l, [(0, 35.42), (.1, 35.46), (.18, 35.56), (.18, 35.66), (0, 35.72)], S, 1, 1, **K); v.extrude(0, l, [(0, 36.28), (.08, 36.3), (.16, 36.38), (.16, 36.48), (0, 36.54)], S, 1, 1, **K)
        n = 6; e = l/n; [v.box((k+.18)*e, (k+.82)*e, 35.78, 36.22, 0, .07, S, 'flrtb', **K) for k in range(n)]; v.extrude(0, l, [(0, Z-.02), (.08, Z), (.08, Z+.1), (-.2, Z+.12)], 'dark', 1, 1, **K)
    lid(s, o, Z+.12)


def ground(s):
    """1985 street floor as painted in 2024: riveted girder and piers in orange, glass set well back."""
    w = edge(s, O[0], O[1], 0); d = -DEEP; zb, zt = 4.84, 5.6
    w.box(-.02, L+.02, zt, 5.9, 0, .14, 'bstone', 'flrtb', **K); w.face(0, L, 4.94, 5.5, .02, G, **K); w.box(0, L, zb, 4.94, -.3, .14, G, 'flrtb', **K); w.box(0, L, 5.5, zt, 0, .14, G, 'flrb', **K)
    for x in (.03, 3.28, 10.4, 16.9, L-.03): w.box(max(0, x-.13), min(L, x+.13), 4.94, 5.5, .02, .05, G, 'flr', **K); w.box(max(0, x-.02), min(L, x+.02), 4.94, 5.5, .05, .12, G, 'flr', **K); [w.box(x+g*.08-.015, x+g*.08+.015, 5.0+j*.11, 5.03+j*.11, .05, .065, G, 'flrtb', dens=.4) for g in (-1, 1) for j in range(5) if 0 < x+g*.08 < L]
    for x in np.arange(.2, L-.1, .17): w.box(x-.015, x+.015, 4.99, 5.02, .02, .035, G, 'flt', dens=.4); w.box(x-.015, x+.015, 5.42, 5.45, .02, .035, G, 'flt', dens=.4)
    w.sign('ellwanger', 13.65, 5.21, .035, 4.9, .3); w.flat(0, L, zb+.02, d-.1, -.3, 'brown', False, **K); w.box(0, L, 4.36, zb+.02, d-.1, d+.14, 'brown', 'fb', **K)
    s.quad([w.pt(0, .15, .02), w.pt(L, .02, .02), w.pt(L, .02, d-.1), w.pt(0, .15, d-.1)], 'granite', dens=.12); s.quad([w.pt(0, -.05, .02), w.pt(L, -.05, .02), w.pt(L, .02, .02), w.pt(0, .15, .02)], 'granite', dens=.2)
    for i, (a, b) in enumerate(PIERS):
        w.box(a-.025*(i == 0), b+.025*(i == 4), 0, zb, d-.1, -.02, G, 'flr', **K)
        for z in (.42, 1.12, 1.85, 2.6, 3.35, 4.1):                    # doubled ridges round the piers
            for q in (0, .1): w.box(a-(.037 if i == 0 else .012), b+(.037 if i == 4 else .012), z+q, z+q+.045, -.6, 0, G, 'flrtb', dens=.1)
        w.box(a-(.04 if i == 0 else .015), b+(.04 if i == 4 else .015), 0, .3, -.7, 0, G, 'flrt', **K)
    pane = lambda a, b, lo, hi, mat, fr=.05, lit=None: fixed(w, a, b, lo, hi, d+.1, mat, (a-.5, .1), 2, lit, fr)
    # office door with the number over it
    a, b = PIERS[0][1], PIERS[1][0]; w.box(a, a+.18, 0, 4.36, d, d+.12, 'brown', 'fr', **K); a += .18; m = a+.95; pane(a, m, .1, 2.42, 'black', .1, True); pane(m, b, .1, 2.42, 'black', .07); w.box(a, b, 2.42, 2.52, d, d+.12, 'black', 'ftb', **K); pane(a, b, 2.52, 4.36, 'black', .07); w.sign('ellwanger-39', (a+b)/2, 3.42, d+.13, 1.35, 1.15); tube(s, [w.pt(m-.17, .95, d+.17), w.pt(m-.17, 1.5, d+.17)], .017, 'steel')
    # two shops: tall butted glass, greenish glass fins behind the joints
    for a, b, n in ((PIERS[1][1], PIERS[2][0], 5), (PIERS[3][1], PIERS[4][0], 5)):
        e = (b-a)/n; w.box(a, b, 0, .2, d-.05, d+.12, 'granite', 'ft', **K)
        for i in range(n): sc.glass(w, a+i*e, a+(i+1)*e, .2, 4.36, d+.05, 2, (a-.5, .1), None, None)
        for i in range(1, n): x = a+i*e; w.box(x-.011, x+.011, .2, 4.36, d+.05, d+.16, 'gblock', 'flr', **K)
        w.box(a, b, 4.31, 4.36, d+.03, d+.1, 'steel', 'fb', **K); w.box(a, b, .2, .25, d+.03, d+.1, 'steel', 'ft', **K)
    # main entrance: three wide panes, double doors in the middle one
    a, b = PIERS[2][1], PIERS[3][0]; p, q = 12.82, 14.58; f = 'dark'
    for x0, x1 in ((a, p), (q, b)): pane(x0, x1, .1, 2.85, f, .06); pane(x0, x1, 2.85, 4.36, f, .06)
    pane(p, q, 2.85, 4.36, f, .06); m = (p+q)/2; [pane(x0, x1, .08, 2.42, f, .11, True) for x0, x1 in ((p, m), (m, q))]; w.box(p, q, 2.42, 2.85, d, d+.13, f, 'fb', **K); [w.box(x-.04, x+.04, .08, 2.85, d, d+.17, f, 'flr', **K) for x in (p, q)]
    for x in (m-.16, m+.16): tube(s, [w.pt(x, .8, d+.17), w.pt(x, .85, d+.23), w.pt(x, 1.6, d+.23), w.pt(x, 1.65, d+.17)], .017, 'steel')
    for x in (12.2, 13.7, 15.2): lathe(s, w.pt(x, zb-.0, -.6), [(.01, 0), (.09, .001)][::-1], 'white', 8, dens=.3)


NORTH = [(6.3, .52, 6), (9.5, .3, 60), (13.5, .5, 61), (8.1, .52, 5), (11.3, .52, 5), (6.3, .52, 4), (11.3, .52, 4), (6.3, .52, 3), (11.3, .52, 3), (11.3, .52, 2)]      # metres from the corner, half width, floor; from the photograph
GL0, GL1 = 19.2, 34.8                                                  # the light court, closed with dark glass


def pierced(w, a, b, z0, z1, wins, mat=B):
    """Brick with single windows at any height: wins = [(centre, half width, sill, head)]."""
    xs = sorted({a, b}|{v for c, h, _, _ in wins for v in (c-h, c+h)})
    for x0, x1 in zip(xs, xs[1:]):
        m = (x0+x1)/2; z = z0
        for lo, hi in sorted((lo, hi) for c, h, lo, hi in wins if c-h < m < c+h): w.face(x0, x1, z, lo, 0, mat, **Q); z = hi
        w.face(x0, x1, z, z1, 0, mat, **Q)
    for c, h, lo, hi in wins:
        for u, r in ((c-h, True), (c+h, False)): w.side(u, lo, hi, -.25, 0, mat, r, **K)
        w.flat(c-h, c+h, hi, -.25, 0, mat, False, **K); w.flat(c-h, c+h, lo, -.25, 0, mat, True, **K); w.box(c-h-.1, c+h+.1, lo-.16, lo, -.02, .07, S, 'flrtb', **K); w.s.lite = True; sash(w, c-h, c+h, lo+.01, hi, -.14, (c-1.5, lo-.8), True, float(sc.rng.choice([0, 0, .35])), None, .06, 'frame'); w.s.lite = False


def sides(s):
    n = edge(s, O[1], O[2], 40); LN = math.dist(O[1], O[2]); top = 34.35; z = {6: (28.95, 31.1), 60: (29.7, 31.0), 61: (28.95, 31.1), 5: (25.2, 27.6), 4: (21.4, 23.85), 3: (17.8, 20.15), 2: (13.9, 16.2)}
    pierced(n, 0, GL0, 0, top, [(c, h, *z[f]) for c, h, f in NORTH]); pierced(n, GL1, LN, 0, top, [])
    n.face(GL0, GL1, 0, 7.4, 0, B, dens=.2); rows = [(7.4+i*1.78, 7.4+(i+1)*1.78, SMOKE) for i in range(15)]; e = -.28; curtain(n, GL0, GL1, rows, 10, e, .055, 'black', .06, 2); zg = rows[-1][1]
    n.flat(GL0, GL1, 7.4, e, 0, 'dark', True, **K); n.side(GL0, 7.4, top, e, 0, B, True, **K); n.side(GL1, 7.4, top, e, 0, B, False, **K); n.box(GL0, GL1, zg, top, e-.2, e+.08, 'dark', 'fb', **K)
    for a, b in ((0, GL0), (GL0, GL1), (GL1, LN)): d = e+.12 if a == GL0 else .06; n.box(a, b, top, top+.1, -.45, d, 'dark', 'flrtb', **K)
    v = edge(s, O[3], O[0], 90); LS = math.dist(O[3], O[0])            # south side: blank brick above the bank next door, one small window near the front
    pierced(v, 0, LS, 0, top, [(LS-8.6, .4, 30.5, 31.9)]); v.box(0, LS-3.7, top, top+.1, -.45, .05, 'dark', 'flrtb', **K)
    rear(s, O[2], O[3], top, B, 11, fh=3.72, pitch=3.65)


def roof(s):
    p = [(.35, 3.72), (TOWER+.02, 3.72), (TOWER+.02, .52), (L-.4, .52), (O[2][0]-.4, 43.9), (O[3][0]+.4, 43.8)]; flat_roof(s, p, ROOF); loop(s, p, ROOF, 34.4, B, True, dens=.4)
    # lift and stair house: yellow render, brick toward the south, a chimney at the back of it
    x = lambda y: (O[3][0]-O[0][0])*y/O[3][1]; p = [(x(4.4), 4.4), (6.6, 4.4), (6.6, 12.6), (x(12.6), 12.6)]; Z = 40.3; w = edge(s, p[0], p[1], 5); l = math.dist(p[0], p[1])
    pierced(w, 0, l, ROOF, Z, [(3.1, .45, 36.9, 38.7), (5.3, .3, 38.2, 38.75), (5.05, .45, 34.4, 35.2)], YEL); [Wall(s, w.pt(0, 0), w.u).box(0, .24 if j % 2 else .4, ROOF+j*.32, ROOF+(j+1)*.32, 0, .02, B, 'frtb', dens=.2) for j in range(20)]; tube(s, [w.pt(l-.45, ROOF, .09), w.pt(l-.45, Z, .09)], .05, 'dark')
    for i in (1, 2): a, b = p[i], p[i+1]; edge(s, a, b, i*7).face(0, math.dist(a, b), ROOF, Z, 0, YEL, **Q)
    edge(s, p[3], p[0], 70).face(0, math.dist(p[3], p[0]), 34.3, Z, 0, B, **Q); lid(s, p, Z)
    for a, b in zip(p, p[1:]+p[:1]): v = edge(s, a, b); v.extrude(0, math.dist(a, b), [(0, Z-.16), (.16, Z-.12), (.16, Z+.02), (-.3, Z+.1)], 'dark', 1, 1, **K)
    q = box(x(13)+.02, 1.6, 12.6, 14.9); prism(s, q, ROOF, 41.4, B, .15); prism(s, box(x(15), .9, 14.9, 16.2), ROOF, 36.5, B, .2, 'roof')
    # ribbed metal plant room with cooling units, skylights of the atrium behind it (places from LiDAR, look partly guessed)
    m = box(8.2, 16.2, 13.6, 20.6); lid(s, m, 36.6, 'steel')
    for i, (a, b) in enumerate(zip(m, m[1:]+m[:1])): v = edge(s, a, b, i*11); l = math.dist(a, b); v.face(0, l, ROOF, 36.6, 0, 'pewter', **Q); [v.box(t, t+.14, ROOF, 36.5, 0, .06, 'pewter', 'flr', dens=.25) for t in np.arange(.1, l-.15, .4)]; v.extrude(0, l, [(0, 36.45), (.1, 36.5), (.1, 36.62), (-.1, 36.64)], 'dark', 1, 1, **K)
    v = edge(s, m[0], m[1]); v.box(4.4, 5.6, 35.0, 36.2, .06, .12, 'bronze', 'flrtb', **K); [v.box(4.45, 5.55, 35.08+j*.14, 35.13+j*.14, .12, .15, 'dbronze', 'ftb', dens=.3) for j in range(8)]
    lathe(s, (10.7, 16.5, 36.6), [(.85, 0), (.85, 1.7), (.7, 1.85), (.05, 1.95)], 'steel', 16); prism(s, box(12.2, 13.8, 15.8, 17.4), 36.6, 38.7, 'steel', .2, 'steel')
    prism(s, box(9., 15.2, 21.5, 27.4), ROOF, 35.9, 'dark', .3, None); lid(s, box(9., 15.2, 21.5, 27.4), 35.9, 'gblock')
    for i in range(1, 6): Wall(s, (9+i*1.03, 21.5, 0), (1, 0, 0)).box(-.04, .04, 35.88, 35.96, -5.9, 0, 'dark', 'flrt', dens=.3)
    for a, b in ((18.6, 9.), (19.2, 30.), (4.6, 33.)): prism(s, box(a, a+1.5, b, b+1.2), ROOF, 35.1, 'panel', .3, 'steel')


def build(s):
    front(s); turret(s); ground(s); sides(s); roof(s); skirt(s, O[:2], 1.2, 'granite'); skirt(s, [O[1], O[2], O[3], O[0]], 1.4, B)


W = [O[0], O[1], O[2], O[3]]; _in = [(0., DEEP), (L, DEEP), O[2], O[3]]
SITE = dict(id='osm-way-136719310', name='Ellwanger & Barry Building', origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=BASE, build=build, seed=1888, clear=[W],
            solids=[(34.4, _in), (37., box(0, TOWER, DEEP, 3.7)), (40.3, box(-.3, 6.6, 4.4, 12.6)), (36.6, box(8.2, 16.2, 13.6, 20.6))]+[(4.8, box(a, b, 0, DEEP)) for a, b in PIERS])
