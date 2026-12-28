"""Two Art Deco buildings beside the Four Corners: Reynolds Arcade (1932-33) and the Times Square Building (1929-30).

Outlines: OSM (ODbL). Heights: USGS LiDAR, counted from the street in front (the LiDAR bases lie lower). Fronts read by eye from Warren LeMay's
photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0); no photo pixels are used. The wings on Times Square follow the published 42 feet and
260 feet overall, their outline the corner photographs. Backs, courts, roofs and the inside of the arcade entrance are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, openings, rear, skirt, sash, blade
from downtown import K, reveal, fixed, loop, mansard_roof, dentils
from midtown import local
from towers import edge

S = 'indiana'                                                             # Indiana limestone, weathered to a warm tan


def lid(s, p, z, mat='roof', dens=.5):
    if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) < 0: p = p[::-1]
    mansard_roof(s, p, z, mat)


def prism(s, p, z0, z1, mat=S, dens=.12, top=S):
    """Block on a counter-clockwise outline."""
    loop(s, p, z0, z1, mat, dens=dens)
    if top: lid(s, p, z1, top, dens)


def bow(w, c, z0, z1, r, mat=S, n=5, d=.0, squash=.55, drop=.0):
    """Shallow curved stone bay with flutes: n facets on a flattened half circle."""
    P = [(c-r*math.cos(math.pi*i/n), d+r*squash*math.sin(math.pi*i/n)) for i in range(n+1)]
    for i, ((u0, d0), (u1, d1)) in enumerate(zip(P, P[1:])):
        lo = z0-drop*math.sin(math.pi*(i+.5)/n); a, b = w.pt(u0, 0, d0), w.pt(u1, 0, d1); q = Wall(w.s, (*a[:2], 0), (*(b-a)[:2], 0), u0); l = math.dist(a, b)
        q.face(0, l, lo, z1, 0, mat, **K); q.box(l*.3, l*.7, lo+.12, z1-.1, -.01, .035, mat, 'flrt', **K)
        m = w.pt(c, 0, d-.05); w.s.quad([(*a[:2], z1), (*b[:2], z1), (*m[:2], z1), (*m[:2], z1)], mat, **K); w.s.quad([(*b[:2], lo), (*a[:2], lo), (*m[:2], lo), (*m[:2], lo)], mat, **K)


# ------------------------------------------------------------------ Reynolds Arcade
RP = [(-1307.757, 367.166), (-1277.92, 375.54), (-1293.509, 432.544), (-1322.328, 417.146)]; RO = local(RP, RP[0], RP[1])
RB, RL, RF, RZ = 1.6, 31.0, 3.13, 5.3                                  # street, length, storey height, first upper floor
RW, RT, RC, RS = 34.8, 38.4, 15.5, -1.4                                # wing and tower tops, middle, how far the tower stands back
RWING = [(0, 0), (RL, 0), (31.1, 19.5), (0, 19.5)]; RREAR = [(12.5, 19.5), (31.1, 19.5), (31.3, 57.), (14., 54.)]
FA, FB = [2.2, 4.3, 6.4, 8.5], [RL-8.5, RL-6.4, RL-4.3, RL-2.2]        # window columns of the two wings


def rwin(w, c, lo, hi, d, hw=.62, mat='frame'):
    """Replacement sash: a transom over two panes."""
    m = hi-.5; w.s.lite = True; r = (c-hw-1.2, lo-.8); lit = bool(sc.rng.random() < .22); fixed(w, c-hw, c+hw, m, hi, d, mat, r, 0, lit, .05); fixed(w, c-hw, c, lo, m, d, mat, r, 0, lit, .05); fixed(w, c, c+hw, lo, m, d, mat, r, 0, lit, .05); w.s.lite = False


def panel(w, c, lo, hi, d, hw=.62):
    """Cast green spandrel: upright ribs beside a stalk of leaves."""
    w.face(c-hw, c+hw, lo, hi, d, 'castgreen', **K); w.box(c-.13, c+.13, lo+.05, hi-.05, d, d+.03, 'castgreen', 'flrt', **K)
    for x in (-.5, -.38, -.26, .22, .34, .46): w.box(c+x, c+x+.045, lo+.06, hi-.06, d, d+.045, 'castgreen', 'flr', dens=.2)
    n = 5; e = (hi-lo-.2)/n
    for i in range(n):
        z = lo+.1+i*e
        for g in (-1, 1): q = [w.pt(c, z, d+.07), w.pt(c+g*.2, z+e*.55, d+.05), w.pt(c+g*.2, z+e*.85, d+.05), w.pt(c, z+e*.4, d+.07)]; w.s.quad(q if g > 0 else q[::-1], 'bronze', dens=.2)


def strips(w, a, b, cols, f0, f1, z0, z1, d=0., hw=.62):
    """Stone piers with unbroken window columns between them from floor f0 up to and including the window of floor f1."""
    lo, hi = RZ+f0*RF, RZ+f1*RF+1.78; openings(w, a, b, z0, z1, [(c-hw-.1, c+hw+.1, lo, hi) for c in cols], S, d, dens=.08)
    for c in cols:
        for u, r in ((c-hw-.1, True), (c+hw+.1, False)): w.side(u, lo, hi, d-.32, d, S, r, **K)
        w.flat(c-hw-.1, c+hw+.1, hi, d-.32, d, S, False, **K); w.box(c-hw-.2, c+hw+.2, lo-.16, lo, d-.3, d+.07, S, 'flrtb', **K)
        for g in (-1, 1): x = c+g*(hw+.05); w.box(x-.05, x+.05, lo, hi, d-.32, d-.1, 'wpaint', 'flr', dens=.12)
        for f in range(f0, f1+1):
            z = RZ+f*RF; rwin(w, c, z, z+1.78, d-.2)
            if f < f1: panel(w, c, z+1.78, z+RF, d-.22)


def stone_window(w, c, lo, hi, d, hw=.62, sunk=None):
    for u, r in ((c-hw, True), (c+hw, False)): w.side(u, lo, hi, d-.25, d, S, r, **K)
    w.flat(c-hw, c+hw, hi, d-.25, d, S, False, **K); w.box(c-hw-.05, c+hw+.05, lo-.1, lo, d-.25, d+.05, S, 'flrtb', **K); rwin(w, c, lo, hi, d-.14, hw)
    if sunk: [w.box(x0, x1, z0, z1, d, d+.05, S, 'flrtb', dens=.12) for x0, x1, z0, z1 in ((c-hw, c+hw, sunk[0], sunk[0]+.09), (c-hw, c+hw, sunk[1]-.09, sunk[1]), (c-hw, c-hw+.09, sunk[0], sunk[1]), (c+hw-.09, c+hw, sunk[0], sunk[1]))]


def scallops(w, a, b, cols, z0, z1, d=0.):
    """Wavy parapet: a wide bow over every window, slim flutes between."""
    w.box(a, b, z0, z1-.25, d-.5, d, S, 'ft', **K)
    for c in cols: bow(w, c, z0+.25, z1, .78, S, 5, d-.02, .32, .12)
    X = [a]+[(p+q)/2 for p, q in zip(cols, cols[1:])]+[b]
    for x in X: x0, x1 = max(a, x-.2), min(b, x+.2); w.box(x0, x1, z0+.1, z1-.08, d-.4, d+.13, S, 'flrt', **K)


def portal(s, w):
    """Cast-metal entrance: four fluted posts, zigzag panels, the name between two winged heads (simplified), black stepped ceiling."""
    P = 'pewter'; c = RC; k = dict(dens=.1)
    def post(x, z0, z1, hw=.27, d=.42):
        w.box(x-hw, x+hw, z0, z1, 0, d-.12, P, 'flr', **k)
        for i in range(3): u = x+(i-1)*hw*.62; w.box(u-.06, u+.06, z0, z1+(.35 if i == 1 else .12), d-.14, d, P, 'flrt', **k)
        w.box(x-hw-.04, x+hw+.04, z1-.45, z1-.28, 0, d+.03, P, 'flrtb', **k)
    for g in (-1, 1): post(c+g*3.5, 0, 9.2, .34, .5); post(c+g*1.08, 5.25, 13.6)
    w.face(c-3.2, c+3.2, 3.35, 5.25, .12, P, **k); w.flat(c-3.2, c+3.2, 3.35, 0, .12, P, False, **k); w.flat(c-3.2, c+3.2, 5.25, 0, .3, P, True, **k)
    for z0, z1, d in ((5.08, 5.25, .3), (3.98, 4.12, .24), (3.35, 3.5, .3)): w.box(c-3.2, c+3.2, z0, z1, .1, d, P, 'flrtb', **k)
    dentils(w, c-3.1, c+3.1, 3.55, 3.92, .2, P, .3, .1); w.face(c-2.9, c+2.9, 4.2, 5.02, .16, 'steel', **k); w.sign('arcade', c, 4.61, .2, 5.3, .62)
    for g in (-1, 1):                                                  # small head with two wings
        x = c+g*1.08; lathe(s, w.pt(x, 5.2, .42), [(.02, -.14), (.15, -.02), (.16, .12), (.1, .24), (.02, .28)], P, 10); [w.box(x+h*.16+(0 if h > 0 else -.42), x+h*.16+(.42 if h > 0 else 0), 5.24+j*.07, 5.3+j*.07, .2, .42-j*.05, P, 'flrtb', **k) for h in (-1, 1) for j in range(3)]
    cols = (c-2.12, c, c+2.12)
    for x in cols:                                                     # first floor behind the posts, then the zigzag panels
        rwin(w, x, RZ, RZ+1.95, -.12, .74); w.box(x-.86, x-.74, RZ, RZ+1.95, -.2, .02, 'wpaint', 'flr', **k); w.box(x+.74, x+.86, RZ, RZ+1.95, -.2, .02, 'wpaint', 'flr', **k)
        z0, z1 = RZ+1.95, RZ+RF; w.face(x-1., x+1., z0, z1, .1, P, **k); w.box(x-.3, x+.3, z0+.12, z1-.1, .1, .19, P, 'flrtb', **k); w.box(x-.17, x+.17, z0+.24, z1-.22, .19, .25, 'steel', 'flrtb', **k)
        for i in range(14): u = x-.95+i*.14; (abs(u-x) > .36) and w.box(u, u+.06, z0+.04, z1-.04, .1, .15, P, 'flr', dens=.2)
    z0 = RZ+RF+1.95; e = [w.pt(c-.72, 0, .05), w.pt(c-.45, 0, .62), w.pt(c+.45, 0, .62), w.pt(c+.72, 0, .05)]          # the eagle's box, eagle left out
    for a, b in zip(e, e[1:]): q = Wall(s, (*a[:2], 0), (*(b-a)[:2], 0)); l = math.dist(a, b); q.face(0, l, z0, z0+1.35, 0, P, **k); q.box(.08, l-.08, z0+.1, z0+1.25, 0, .05, 'steel', 'flrtb', **k)
    s.quad([(*p[:2], z0) for p in e][::-1], P, **k); s.quad([(*p[:2], z0+1.35) for p in e], P, **k)
    # the way in: black walls, stepped lintel, glass doors 2.6 m back
    a, b, D = c-3.16, c+3.16, -2.6; w.side(a, 0, 3.4, D, .1, 'black', True, **k); w.side(b, 0, 3.4, D, .1, 'black', False, **k); w.flat(a, b, 3.36, D, .1, 'white', False, **k); w.flat(a, b, .05, D, .3, 'granite', True, **k)
    for j in range(3): [w.box(x0, x1, 3.36-.13*(3-j), 3.36-.13*(2-j), -.1-.2*j, .12-.0*j, 'black', 'flrb', **k) for x0, x1 in ((a, a+.5+.55*j), (b-.5-.55*j, b))]
    n = 5; q = (b-a)/n
    for i in range(n): fixed(w, a+i*q, a+(i+1)*q, .05, 2.4, D, 'black', (a, .05), 2, True, .1 if i in (2, 3) else .06); fixed(w, a+i*q, a+(i+1)*q, 2.4, 3.36, D, 'black', (a, .05), 2, True)
    w.sign('number', c, 2.95, D+.03, 2.4, .5)


def reynolds(s):
    w = Wall(s, (0, 0, 0), (1, 0, 0)); LO, HI = RC-6.1, RC+6.1; B = 'blackglass'; top = RZ+7*RF+1.78
    for a, b, cols in ((0, LO, FA), (HI, RL, FB)):                     # wings
        strips(w, a, b, cols, 0, 7, 5.1, top+.15); z = RZ+8*RF+.5; openings(w, a, b, top+.15, RW-2.35, [(c-.62, c+.62, z, z+1.62) for c in cols], S, dens=.08)
        for c in cols: stone_window(w, c, z, z+1.62, 0); bow(w, c, top+.05, z-.12, .8, S, 5, 0, .6, .22)
        scallops(w, a, b, cols, RW-2.35, RW)
        g0, g1 = (.95, LO+1.45) if a == 0 else (HI-1.45, RL-.95); [w.box(x0, x1, 0, 5.1, -.4, 0, S, 'flr', **K) for x0, x1 in (((0, .95),) if a == 0 else ((RL-.95, RL),))]; [w.box(x0, x1, 0, 1.9, 0, .03, B, 'flrt', **K) for x0, x1 in (((0, .95),) if a == 0 else ((RL-.95, RL),))]
        w.box(g0, g1, 3.0, 5.1, -.3, .16, B, 'flrtb', **K); [w.box(u-.01, u+.01, 3.02, 5.08, .16, .164, 'black', 'f', dens=.4) for u in np.arange(g0+1.2, g1-.3, 1.2)]; w.box(g0, g1, 0, .42, -.5, .02, B, 'ft', **K)
        P = [(g0, g0+7., 0), (g0+7., g0+8.9, 1), (g0+8.9, g1, 0)] if a == 0 else [(g0, g0+2.3, 0), (g0+2.3, g0+3.3, 2), (g0+3.3, g1, 0)]
        for x0, x1, kind in P:
            if kind == 2: w.box(x0, x1, .42, 3., -.4, -.02, B, 'flr', **K); continue
            if kind == 1: w.side(x0, 0, 3., -1.2, 0, B, True, **K); w.side(x1, 0, 3., -1.2, 0, B, False, **K); w.flat(x0, x1, .05, -1.2, 0, 'granite', True, **K); w.flat(x0, x1, 3., -1.2, 0, 'white', False, **K); fixed(w, x0, (x0+x1)/2, .05, 3., -1.2, 'steel', (x0, .1), 2, None, .08); fixed(w, (x0+x1)/2, x1, .05, 3., -1.2, 'steel', (x0, .1), 2, None, .08); continue
            m = max(1, round((x1-x0)/2.3)); e = (x1-x0)/m; [fixed(w, x0+j*e, x0+(j+1)*e, .42, 3., -.12, 'wpaint', (x0, .1), 2, None, .09) for j in range(m)]
    w.box(1.75, 9., 3.62, 4.42, .16, .34, 'black', 'flrtb', **K); w.sign('recruiting', 5.4, 4.02, .36, 7., .66); w.box(HI-.6, HI+2.6, 3.75, 4.5, .16, .32, 'black', 'flrtb', **K); w.sign('suites', HI+1.7, 4.12, .335, 1.7, .62); blade(w, LO+1.35, 4.35, 1.25, 1.35, 'galleria', .16, 'red')
    # lower block of the tower, flush with the wings, three storeys and a carved crest
    out, mid = (RC-4.55, RC+4.55), (RC-2.12, RC, RC+2.12); Z = 16.7; x0, x1 = RC-3.84, RC+3.84
    for a, b, c in ((LO, x0, out[0]), (x1, HI, out[1])):
        z = 5.1
        for f in range(3): lo = RZ+f*RF; t = RZ+(f+1)*RF-.1 if f < 2 else Z-1.7; openings(w, a, b, z, t, [(c-.62, c+.62, lo, lo+1.75)], S, dens=.08); stone_window(w, c, lo, lo+1.75, 0, sunk=(lo+2.0, lo+2.85) if f < 2 else None); z = t
        w.box(a, b, 0, 5.1, -.3, 0, S, 'f', **K)
    strips(w, x0, x1, mid, 1, 2, RZ+RF-.0, Z-1.7); portal(s, w); scallops(w, LO, HI, [out[0], *mid, out[1]], Z-1.7, Z); [w.box(x-.42, x+.42, Z-1.9, Z+.45, -.4, .24, S, 'flrt', **K) for x in (RC-3.3, RC+3.3)]
    s.quad([w.pt(LO, Z-.25, 0), w.pt(HI, Z-.25, 0), w.pt(HI, Z-.25, RS), w.pt(LO, Z-.25, RS)], 'roof', dens=.2)
    # the tower above, standing back
    d = RS; w.side(LO, Z-.3, RW-.3, d, 0, S, True, **K); w.side(HI, Z-.3, RW-.3, d, 0, S, False, **K)
    for a, b, c in ((LO, x0, out[0]), (x1, HI, out[1])):
        z = Z-.3
        for f in range(4, 10): lo = RZ+f*RF; t = lo+RF-.1 if f < 9 else RT-2.9; openings(w, a, b, z, t, [(c-.62, c+.62, lo, lo+1.7)], S, d, dens=.08); stone_window(w, c, lo, lo+1.7, d, sunk=(lo+2.0, lo+2.8) if f < 9 else None); z = t
    top = RZ+8*RF+1.78; strips(w, x0, x1, mid, 4, 8, Z-.3, top+.15, d); z = RZ+9*RF; openings(w, x0, x1, top+.15, RT-2.9, [(c-.62, c+.62, z+.32, z+1.8) for c in mid], S, d, dens=.08); [(stone_window(w, c, z+.32, z+1.8, d), bow(w, c, top+.05, z+.2, .8, S, 5, d, .6, .22)) for c in mid]
    w.box(LO, HI, RT-2.9, RT-.35, d-.5, d, S, 'flrt', **K); w.box(RC-2.7, RC+2.7, RT-2.6, RT-.1, d-.3, d+.14, S, 'flrtb', **K); w.sign('arcadetop', RC, RT-1.4, d+.16, 4.7, 1.6)
    for x, h in ((LO+.45, .75), (LO+1.35, .2), (LO+2.2, .0), (RC-3.2, .7), (RC+3.2, .7), (HI-2.2, .0), (HI-1.35, .2), (HI-.45, .75)): bow(w, x, RT-2.7, RT+h, .42, S, 3, d-.02, .7, .1)
    TB = [(LO, -d), (HI, -d), (HI, 12.), (LO, 12.)]; loop(s, TB, RW-.4, RT-.4, S, dens=.2); lid(s, TB, RT-.45); prism(s, [(12.2, 11.8), (20.8, 11.8), (20., 20.), (13.2, 20.)], RW-.5, 45.9-.0, 'ybrick', .3, 'roof'); tube(s, [(RC, 4., RT-.5), (RC, 4., RT+9.5)], .07, 'steel', 6, r1=.03)
    # sides and back: buff brick, plain windows
    for (a, b), z in (((RWING[1], RWING[2]), 9.8), ((RWING[3], RWING[0]), 0.)): q = edge(s, a, b); l = math.dist(a, b); q.face(0, l, 0, z, 0, 'ybrick', dens=.3) if z else None; (rear(s, a, b, RW-.3, 'ybrick', 3, z, fh=RF) if z else q.face(0, l, 0, RW-.3, 0, 'ybrick', dens=.3))
    e = edge(s, RWING[1], RWING[2]); e.box(0, 1.8, 0, RW-.4, 0, .06, S, 'flrt', dens=.15)
    rear(s, RWING[2], RWING[3], RW-.3, 'ybrick', 5, 8.2, fh=RF); lid(s, RWING, RW-.4); R = RREAR; [rear(s, R[i], R[(i+1) % 4], 21.7, 'ybrick', 7+i, 8.2, fh=RF) for i in (1, 2, 3)]; lid(s, R, 21.6)
    O = [RWING[2], RO[2], RO[3], RWING[3]]; [edge(s, O[i], O[i+1]).face(0, math.dist(O[i], O[i+1]), 0, 8.2, 0, 'ybrick', dens=.3) for i in range(3)]; lid(s, O, 8.1); skirt(s, [(0, 0), (RL, 0), RO[2]], mat='granite')


# ------------------------------------------------------------------ Times Square Building
QP = [(-1363.459, 209.113), (-1315.437, 220.687), (-1319.5, 236.9), (-1334.905, 233.457), (-1367.73, 224.554)]; QO = local(QP, QP[0], QP[1])
QB, QL, QF, Q0 = 6.1, 49.4, 3.35, 13.0                                 # street, Broad Street side, storey height, sill of the first regular row
QW, QS, QC = 43.95, 49.3, 54.4; TX = 32.4; CX, CY, CH = 41., 8.6, 5.85 # low wing, shoulders, cube; where the tower starts; its centre and half the cube
QT = [(TX, 0), (QL, 0), (49.2, 17.2), (TX, 17.)]


def qwin(w, c, lo, hi, hw=.55, d=0.):
    reveal(w, c-hw, c+hw, lo, hi, .28, S); w.s.lite = True; sash(w, c-hw, c+hw, lo+.02, hi, d-.16, (c-hw-1.3, lo-.8), True, float(sc.rng.choice([0, 0, 0, .3, .5])), None, .06, 'black'); w.s.lite = False


def grid(w, a, b, cols, rows, z0, z1, dens=.09):
    """Stone wall with a window (centre, half width) in every column of every row (lo, hi)."""
    z = z0
    for i, (lo, hi) in enumerate(rows):
        t = z1 if i == len(rows)-1 else (hi+rows[i+1][0])/2; openings(w, a, b, z, t, [(c-h, c+h, lo, hi) for c, h in cols], S, dens=dens); z = t
        for c, h in cols: qwin(w, c, lo, hi, h)


def pilaster(w, u, z0, z1, hw=.62, d=.42, steps=True):
    w.box(u-hw, u+hw, z0, z1-.9, 0, d*.45, S, 'flrtb', **K); w.box(u-hw*.62, u+hw*.62, z0-.25, z1-.35, 0, d*.75, S, 'flrtb', **K); w.box(u-hw*.3, u+hw*.3, z0-.5, z1, 0, d, S, 'flrtb', **K)


def apron(w, c, z, hw=.62):
    """Stepped stone apron under the first regular row."""
    for h, lo, d in ((hw+.18, .75, .06), (hw, 1.15, .12), (hw-.22, 1.35, .17)): w.box(c-h, c+h, z-lo, z-.02, 0, d, S, 'flrtb', **K)


def relief(w, a, b, z0, z1):
    """Low relief of leaves over the bank windows: reduced to upright fans."""
    w.box(a, b, z0, z1, 0, .05, S, 'flrtb', **K); n = max(2, round((b-a)/.42)); e = (b-a)/n
    for i in range(n):
        c = a+(i+.5)*e
        for g in (-1, 1): q = [w.pt(c, z0+.08, .12), w.pt(c+g*e*.42, z1-.35, .07), w.pt(c+g*e*.3, z1-.1, .07), w.pt(c, z1-.45, .14)]; w.s.quad(q if g > 0 else q[::-1], S, dens=.2)
        w.box(c-.09, c+.09, z1-.33, z1-.15, .05, .12, S, 'flrtb', dens=.2)


def flags(w, us, z):
    for u in us:
        a, b = w.pt(u, z, .3), w.pt(u, z+3.1, 3.0); tube(w.s, [a, b], .045, 'steel', 6, r1=.03); tube(w.s, [w.pt(u, z-.7, .1), w.pt(u, z, .32)], .09, 'copper', 6, r1=.05)
        P = [np.array(a)+(np.array(b)-a)*t for t in (.98, .5)]; m = 4                    # hangs from the outer half of the pole
        for i in range(m):
            t0, t1 = i/m, (i+1)/m; q = lambda t, j: P[0]+(P[1]-P[0])*t+np.array([0, 0, -1.])*(1.9 if j else 0)+w.u*(.12*math.sin(t*7+j)); pts = [q(t0, 1), q(t1, 1), q(t1, 0), q(t0, 0)]; uv = [(1-0., 1-t0), (1-0., 1-t1), (0, 1-t1), (0, 1-t0)]
            w.s.quad(pts, 'flag', uv=uv, dens=.2); w.s.quad(pts[::-1], 'flag', uv=uv[::-1], dens=.2)


WING = [(1.75, 66.6), (1.7, 71.5), (1.85, 75.6), (2.45, 77.8), (3.2, 79.), (4.4, 78.4), (5.6, 77.2), (6.6, 75.7), (7.5, 73.8), (8.3, 71.4), (8.75, 69.6), (7.6, 69.2), (6.4, 68.3), (5.5, 66.9), (5.1, 65.4), (4.2, 64.2), (2.6, 64.2)]   # one wing: distance from the axis, height


def wing(s, t):
    """Aluminium wing standing on the diagonal: two ribbed skins that meet in a thin edge."""
    c, k = math.cos(t), math.sin(t); n = np.array([-k, c, 0.]); at = lambda r, z, o: np.array([CX+r*c, CY+r*k, z])+n*o; hub = (3.3, 65.6); m = len(WING); A = 'alum'
    th = lambda r, z: .1+.32*max(0., 1-math.dist((r, z), hub)/9.)
    for i in range(m):
        (r0, z0), (r1, z1) = WING[i], WING[(i+1) % m]; o0, o1 = th(r0, z0), th(r1, z1)
        for g in (1, -1):
            last = None
            for f in (0., .35, .7, 1.):                                # the skin bulges a little between hub and rim
                p = [at(hub[0]+(r-hub[0])*f, hub[1]+(z-hub[1])*f, g*(.42*(1-f)+o*f+.12*math.sin(math.pi*f))) for r, z, o in ((r0, z0, o0), (r1, z1, o1))]
                if last: q = [last[0], p[0], p[1], last[1]]; cr = np.cross(q[2]-q[0], q[3]-q[1]); s.quad(q if np.dot(cr, n)*g > 0 else q[::-1], A, dens=.12)
                last = p
        q = [at(r0, z0, o0), at(r1, z1, o1), at(r1, z1, -o1), at(r0, z0, -o0)]; o = at((r0+r1)/2, (z0+z1)/2, 0)-at(*hub, 0); cr = np.cross(q[2]-q[0], q[3]-q[1]); s.quad(q if np.dot(cr, o) > 0 else q[::-1], A, dens=.12)
        if 1 <= i <= 10:
            for g in (1, -1): tube(s, [at(hub[0]+(r0-hub[0])*f, hub[1]+(z0-hub[1])*f, g*(.42*(1-f)+o0*f+.12*math.sin(math.pi*f)+.02)) for f in (.12, .4, .7, 1.)], .06, 'steel', 4, r1=.035)


def crown(s):
    sq = lambda h, z0, z1, top='roof': prism(s, [(CX-h, CY-h), (CX+h, CY-h), (CX+h, CY+h), (CX-h, CY+h)], z0, z1, S, .1, top)
    sq(CH, 47., QC)
    for i in range(4):
        t = i*math.pi/2; u = np.array([math.cos(t), math.sin(t), 0]); o = np.array([CX, CY, 0])-u*CH+np.cross(u, [0, 0, 1.])*CH; w = Wall(s, o, u, i*13.); L = 2*CH
        w.extrude(0, L, [(0, QC-1.1), (.12, QC-1.), (.12, QC+.1), (-.4, QC+.12)], S, 1, 1, **K); [w.box(x-.11, x+.11, 49., QC-1.1, 0, .1, S, 'flrt', **K) for x in (.6, 1.1, 2.9, 3.4, L-3.4, L-2.9, L-1.1, L-.6)]
        w.box(L/2-.42, L/2+.42, 49.6, 52.9, -.02, .02, 'black', 'f', dens=.2); [w.box(L/2-.42+j*.19, L/2-.36+j*.19, 49.6, 52.9, .02, .07, 'alum', 'flr', dens=.2) for j in range(5)]; w.box(L/2-1.7, L/2+1.7, 47., 51.2, 0, .55, S, 'flrt', **K); w.box(L/2-.42, L/2+.42, 49.4, 50.9, .55, .57, 'black', 'f', dens=.2)
        a = t+math.pi/4; c, k = math.cos(a), math.sin(a)                # stone fin on each corner, stepping in as it climbs
        for r1, hw, z0, z1 in ((7.3, .95, QC-.1, 57.), (6.9, .88, 57., 60.), (6.5, .82, 60., 63.), (6.1, .76, 63., 65.2), (5.7, .6, 65.2, 65.9)):
            q = [(CX+r*c-v*k, CY+r*k+v*c) for r, v in ((2.3, -hw), (r1, -hw), (r1, hw), (2.3, hw))]; prism(s, q, z0, z1, S, .1, S)
        wing(s, a)
    n = 16; R = 2.75                                                   # lattice drum between the fins
    lathe(s, (CX, CY, 0), [(R-.25, QC), (R-.25, 66.4), (.1, 67.)], 'black', n, dens=.2)
    for i in range(n):
        a = 2*math.pi*i/n; p, q = [np.array([CX+R*math.cos(x), CY+R*math.sin(x), 0]) for x in (a, a+2*math.pi/n)]; w = Wall(s, p, q-p); L = math.dist(p, q); w.box(-.07, .07, QC, 66.8 if i % 2 else 67.5, -.05, .14, 'alum', 'flrt', dens=.15)
        for j in range(9):
            z = QC+.2+j*1.34
            for g in (0, 1): m = L/2; b = [(0 if not g else L, z), (.13 if not g else L-.13, z), (m+.05*(1 if not g else -1), z+1.2), (m-.05, z+1.2)]; f = [w.pt(x, y, .0) for x, y in b]; s.quad(f if np.dot(np.cross(f[2]-f[0], f[3]-f[1]), w.n) > 0 else f[::-1], 'alum', dens=.2)
            w.box(m-.05, m+.05, z+.5, z+1.3, -.02, .03, 'alum', 'flr', dens=.2)


def timessq(s):
    A, B, C, D, E = QO; bs, ex = Wall(s, (0, 0, 0), (1, 0, 0)), edge(s, B, C, 60); LE = math.dist(B, C); G = 'granite'; reg = [(Q0+k*QF, Q0+k*QF+1.9) for k in range(10)]; small = (9.6, 11.5)
    # Broad Street, low wing: five tall bank windows under carved panels, slim stepped piers above
    cols = [1.6]+[30.5-2.75*i for i in range(9, -1, -1)]; bank = [29.1-5.5*j for j in range(4, -1, -1)]; bs.face(0, TX, 1.3, 1.9, 0, S, **K); ops = [(1.1, 2.1, 1.9, 7.4)]+[(c-1.45, c+1.45, 1.9, 7.4) for c in bank]; openings(bs, 0, TX, 1.9, 9.2, ops, S, dens=.08)
    for c in bank:
        reveal(bs, c-1.45, c+1.45, 1.9, 7.4, .35, S); X = [-1.45, -.88, -.3, .28, .87, 1.45]
        for i in range(5):
            for j in range(6): z = 1.9+j*5.5/6; sc.glass(bs, c+X[i], c+X[i+1], z, z+5.5/6, -.3, 2, (c-1.6, .2), None, None)
        [bs.box(c+x-(.05 if i in (1, 4) else .025), c+x+(.05 if i in (1, 4) else .025), 1.9, 7.4, -.32, -.2 if i in (1, 4) else -.25, 'slate', 'flr', dens=.12) for i, x in enumerate(X)]; [bs.box(c-1.45, c+1.45, 1.9+j*5.5/6-.025, 1.9+j*5.5/6+.025, -.32, -.25, 'slate', 'ftb', dens=.12) for j in range(7)]; relief(bs, c-1.45, c+1.45, 7.5, 8.85)
    reveal(bs, 1.1, 2.1, 1.9, 7.4, .35, S); fixed(bs, 1.1, 2.1, 1.9, 7.4, -.25, 'black', (0, .2), 0, False)
    grid(bs, 0, TX, [(c, .52) for c in cols], reg[:9], 9.2, QW-.0); [apron(bs, c, Q0) for c in cols]; [pilaster(bs, c, 13.1, QW-.35, .5, .34) for c in [29.1-2.75*i for i in range(10)]]; bs.box(0, TX, QW, QW+.12, -.5, .06, S, 'ftb', **K)
    # tower, Broad Street side and Exchange Boulevard front
    for w, a, b, cs, ps, low in ((bs, TX, QL, [(37., .62), (40.8, .62), (44.6, .62)], (38.9, 42.7), True), (ex, 0, LE, [(3., .78), (5.95, .5), (8.6, .5), (11.25, .5), (14.2, .78)], (7.28, 9.92), False)):
        sh = QS-.0; grid(w, a, b, cs, [small]+reg, 9.2, sh-3.); m0, m1 = cs[0][0], cs[-1][0]; w.face(a, b, sh-3., 47., 0, S, **K)
        for x0, x1 in ((a, m0-.9 if low else m0+1.2), (m1+.9 if low else m1-1.2, b)): w.box(x0, x1, 45.9, sh, -1.8, .0, S, 'flrt', **K); w.box(x0+.25, x1-.25, sh, sh+.45, -1.6, -.3, S, 'flrt', **K); [w.box(u-.09, u+.09, 46.6, sh-.1, 0, .07, S, 'flrtb', **K) for u in np.linspace(x0+.5, x1-.5, 5)]
        for u in ps: pilaster(w, u, 12.9, 47.9, .82, .6)
        for c, h in (cs if low else cs[1:4]): apron(w, c, Q0, h+.1); w.box(c-.3, c+.3, 46.2, 47.6, 0, .03, 'black', 'f', dens=.2); [w.box(c-.3+j*.15, c-.26+j*.15, 46.2, 47.6, .03, .06, 'alum', 'flr', dens=.25) for j in range(5)]
        for u in (a+.35 if not low else a+.2, b-.35): [w.box(u-x, u-x+.12, 9.2, sh-.6, 0, .05, S, 'flrt', dens=.12) for x in (-.05, .2)]
        w.box(a, b, 9.05, 9.2, 0, .03, S, 'ftb', **K)
    tall = [(c-.6, c+.6, 1.9, 8.) for c in (37., 40.8, 44.6)]; bs.face(TX, QL, 1.3, 1.9, 0, S, **K); openings(bs, TX, QL, 1.9, 9.2, tall, S, dens=.08)
    for a, b, lo, hi in tall: reveal(bs, a, b, lo, hi, .3, S); fixed(bs, a, b, lo, 4.4, -.2, 'black', (a-1, .2), 2); bs.box(a, b, 4.4, 5.8, -.3, -.18, 'black', 'f', dens=.1); [bs.box(a+.15+i*.2, a+.21+i*.2, 4.45, 5.75, -.18, -.13, 'slate', 'flr', dens=.2) for i in range(5)]; fixed(bs, a, b, 5.8, hi, -.2, 'black', (a-1, 5.), 0)
    # Exchange Boulevard entrance: a tall doorway between stepped green bronze jambs
    e = 8.6; ex.face(0, LE, 6.6, 9.2, 0, S, **K); side = [(e-5.5, e-4.6, 1.9, 4.7), (e+4.6, e+5.5, 1.9, 4.7)]
    for x0, x1, o in ((0, e-1.5, side[0]), (e+1.5, LE, side[1])): ex.face(x0, x1, 1.3, 1.9, 0, S, **K); openings(ex, x0, x1, 1.9, 6.6, [o], S, dens=.08); reveal(ex, *o, .3, S); fixed(ex, *o, -.18, 'black', (o[0]-1, .2), 2, True); relief(ex, o[0]-.1, o[1]+.1, 4.85, 6.35)
    a, b = e-1.5, e+1.5; ex.side(a, 0, 6.6, -1.6, 0, 'verdi', True, **K); ex.side(b, 0, 6.6, -1.6, 0, 'verdi', False, **K); ex.flat(a, b, 6.6, -1.6, 0, 'verdi', False, **K); ex.flat(a, b, .06, -1.6, .2, G, True, **K)
    for g in (-1, 1):
        for j, (h, d) in enumerate(((6.6, .1), (6.0, .22), (5.2, .34))): x = e+g*(1.45+j*.2); ex.box(x-.1, x+.1, 0, h, -.1, d, 'verdi', 'flrt', **K)
    ex.box(a, b, 6.4, 6.75, -.1, .16, 'verdi', 'flrtb', **K); q = 1.0; [(fixed(ex, a+i*q, a+(i+1)*q, .06, 2.6, -1.5, 'black', (a, .1), 2, True, .1), fixed(ex, a+i*q, a+(i+1)*q, 2.6, 6.6, -1.5, 'black', (a, .1), 2, True, .07)) for i in range(3)]; ex.sign('timessq', e, 7.5, .06, 4.6, .62); ex.sign('cafe', e-5.05, 4.2, -.16, .8, .3)
    [ex.box(e+g*3.0-.35, e+g*3.0+.35, 1.5, 2.2, 0, .04, 'steel', 'flrtb', **K) for g in (-1, 1)]; flags(ex, (7.28, 9.92), 12.2); flags(bs, (38.9, 42.7), 12.2)
    for w, x0, x1 in ((bs, 0, QL), (ex, 0, a), (ex, b, LE)): w.box(x0, x1, 0, 1.3, -.1, .07, G, 'flrt', **K)
    # corner sign: a black box with white stepped caps
    for h, z0, z1, m in ((1.45, 5.95, 8.95, 'blackglass'), (1.55, 8.95, 9.2, 'wpaint'), (1.3, 9.2, 9.45, 'wpaint'), (1.05, 9.45, 9.7, 'wpaint'), (1.55, 5.7, 5.95, 'wpaint'), (1.3, 5.45, 5.7, 'wpaint'), (1.05, 5.2, 5.45, 'wpaint')):
        cx, cy = QL-.35, .35; p = [(cx-h, cy-h), (cx+h-.35, cy-h), (cx+h, cy-h+.35), (cx+h, cy+h), (cx-h, cy+h)]; prism(s, p, z0, z1, m, .1, m); s.quad([(*v, z0) for v in (p[0], p[1], p[3], p[4])][::-1], m, dens=.1)
    bs.sign('corner', QL-.52, 7.45, 1.12, 2.3, 2.5); ex.sign('corner', .52, 7.45, 1.13, 2.3, 2.5)
    # north and west sides, roofs
    nw = edge(s, C, D, 5); l = math.dist(C, D); grid(nw, 0, l, [(l/2-3.8, .55), (l/2, .55), (l/2+3.8, .55)], [small]+reg, 0, QS, .3); no = edge(s, D, E, 7); l = math.dist(D, E); n = 11; grid(no, 0, l, [((i+.5)*l/n, .52) for i in range(n)], [small]+reg[:9], 0, QW, .3); we = edge(s, E, A, 9); l = math.dist(E, A); grid(we, 0, l, [((i+.5)*l/4, .55) for i in range(4)], [small]+reg[:9], 0, QW, .2)
    edge(s, QT[3], QT[0], 3).face(0, 17., QW-.5, QS, 0, S, dens=.2); lid(s, [A, (TX, 0), (TX, 17.), D, E], QW-.3); lid(s, QT, 47.); crown(s); skirt(s, QO+QO[:1], 1.6, G)


if __name__ == '__main__':
    for f in (reynolds, timessq):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
