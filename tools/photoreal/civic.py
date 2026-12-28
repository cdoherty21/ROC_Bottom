"""The civic corner at West Main and Fitzhugh: the Monroe Building (once Rochester Savings Bank), the Monroe County Office Building, Old City Hall
(The Rockford) and the Academy Building.

Outlines: OSM (ODbL). Heights: USGS LiDAR counted from the street. Fronts read by eye from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons,
CC BY-SA 2.0); no photo pixels are used. The Irving Place side of the county building, the backs, roofs and courts are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, openings, rear, skirt, sash, ring
from downtown import K, reveal, fixed, loop, dentils, bracket
from midtown import local, triangles
from towers import edge
from deco import lid, prism, flags

Q = dict(dens=.1)


# ------------------------------------------------------------------ arches: round, or pointed with two arcs of k half widths
def curve(c, z, hw, k=1., n=6):
    if k <= 1: return [(c-hw*math.cos(math.pi*i/(2*n)), z+hw*math.sin(math.pi*i/(2*n))) for i in range(2*n+1)]
    R = k*hw; a = math.acos((R-hw)/R); L = [(c-hw+R-R*math.cos(a*i/n), z+R*math.sin(a*i/n)) for i in range(n+1)]; return L+[(2*c-x, y) for x, y in L[-2::-1]]


def top_of(hw, k): return hw if k <= 1 else math.sqrt((k*hw)**2-((k-1)*hw)**2)


def over(w, p, T, mat, d=0., dep=.24, soffit=None):
    """Wall between an arch and the level T, with the underside of the arch."""
    for a, b in zip(p, p[1:]):
        w.s.quad([w.pt(*a, d), w.pt(*b, d), w.pt(b[0], T, d), w.pt(a[0], T, d)], mat, uv=[a, b, (b[0], T), (a[0], T)], **Q)
        if dep: w.s.quad([w.pt(*b, d), w.pt(*a, d), w.pt(*a, d-dep), w.pt(*b, d-dep)], soffit or mat, **Q)


def hood(w, p, q, d1, d0, mat, sides=True):
    """Moulded band between two arches p (inside) and q (outside), standing out from d0 to d1."""
    for a, b, e, f in zip(p, p[1:], q, q[1:]):
        w.s.quad([w.pt(*a, d1), w.pt(*b, d1), w.pt(*f, d1), w.pt(*e, d1)], mat, uv=[a, b, f, e], **Q)
        if sides: w.s.quad([w.pt(*e, d1), w.pt(*f, d1), w.pt(*f, d0), w.pt(*e, d0)], mat, **Q); w.s.quad([w.pt(*b, d1), w.pt(*a, d1), w.pt(*a, d0), w.pt(*b, d0)], mat, **Q)


def fill(w, p, z, d, mat):
    for a, b in zip(p, p[1:]): w.s.quad([w.pt(a[0], z, d), w.pt(b[0], z, d), w.pt(*b, d), w.pt(*a, d)], mat, uv=[(a[0], z), (b[0], z), b, a], **Q)


def light(w, c, z, hw, k, d, frame):
    """Arched pane standing on z."""
    p = curve(c, z, hw, k, 4); r = int(sc.rng.integers(0, 256)); fill(w, p, z, d-.03, 'glass')
    for i in range(1, len(p)): w.s.X[-i][:] = (r, 0, 0, 0)
    hood(w, curve(c, z, hw-.06, k, 4), p, d, d-.03, frame, False)


def cells(w, a, b, z0, z1, mat, items, d=0., dep=.24, soffit=None):
    """Wall strip round a row of openings (centre, half width, sill, spring, k): k = 0 flat head, 1 round, more pointed."""
    items = sorted(items); lo, zs = items[0][2:4]; w.face(a, b, z0, lo, d, mat, **Q); x = a
    for c, h, _, _, k in items: w.face(x, c-h, lo, zs, d, mat, **Q); x = c+h
    w.face(x, b, lo, zs, d, mat, **Q); x = a
    if all(i[4] == 0 for i in items): w.face(a, b, zs, z1, d, mat, **Q)
    else:
        for c, h, _, _, k in items:
            w.face(x, c-h, zs, z1, d, mat, **Q); x = c+h
            if k: over(w, curve(c, zs, h, k), z1, mat, d, dep, soffit)
            else: w.face(c-h, c+h, zs, z1, d, mat, **Q)
        w.face(x, b, zs, z1, d, mat, **Q)
    for c, h, _, _, k in items:
        w.side(c-h, lo, zs, d-dep, d, soffit or mat, True, **Q); w.side(c+h, lo, zs, d-dep, d, soffit or mat, False, **Q); w.flat(c-h, c+h, lo, d-dep, d, soffit or mat, True, dz=.03, **Q)
        if not k: w.flat(c-h, c+h, zs, d-dep, d, soffit or mat, False, **Q)


def glaze(w, c, h, lo, zs, k, d=0., dep=.24, frame='dark', lite=True, panel=None):
    """Double-hung sash in an opening of cells(); panel = (z0, z1, material) for a boarded band between two storeys."""
    e = d-dep+.1; hi = zs+(top_of(h, k) if k else 0); w.s.lite = lite; sh = float(sc.rng.choice([0, 0, 0, .25, .4, .55])); room = (c-h-.8, lo-.8)
    if panel: a, b, m = panel; sash(w, c-h, c+h, lo+.02, a, e, room, True, sh, None, .06, frame); sash(w, c-h, c+h, b, hi, e, (room[0], b-.6), True, 0., None, .06, frame); w.box(c-h, c+h, a, b, e-.1, e+.02, m, 'f', **K); [w.box(c-h+h*.4*i-.012, c-h+h*.4*i+.012, a, b, e+.02, e+.035, m, 'flr', dens=.3) for i in range(1, 5)]
    else: sash(w, c-h, c+h, lo+.02, hi, e, room, True, sh, None, .06, frame)
    if k: hood(w, curve(c, zs, h-.09, k), curve(c, zs, h, k), e+.012, e, frame, False)
    w.s.lite = False


def balusters(w, a, b, z, d0, d1, mat, step=.3, h=.95):
    w.box(a, b, z, z+.14, d0, d1, mat, 'flrtb', **Q); w.box(a, b, z+h-.16, z+h, d0-.03, d1+.03, mat, 'flrtb', **Q); m = (d0+d1)/2; n = max(1, int((b-a)/step)); e = (b-a)/n
    for i in range(n): lathe(w.s, w.pt(a+(i+.5)*e, z+.14, m), [(.05, 0), (.09, .16), (.05, .42), (.07, h-.3)], mat, 5, dens=.25)


def rosette(w, c, z, r, d, mat):
    ring(w, c, z, r*.72, r, d+.05, d, mat, n=12); [ring(w, c+r*.38*math.cos(t), z+r*.38*math.sin(t), r*.08, r*.28, d+.04, d, mat, n=6) for t in np.arange(6)*math.pi/3]


def hipped(s, P, T, z0, z1, mat, seams=0., seam='hroof'):
    """Steep roof from the outline P at z0 to the smaller outline T at z1, with standing seams."""
    for a, b, c, d in zip(P, P[1:]+P[:1], T, T[1:]+T[:1]):
        A, B, C, D = [np.array([*p, z]) for p, z in ((a, z0), (b, z0), (d, z1), (c, z1))]; s.quad([A, B, C, D], mat, dens=.12); L = np.linalg.norm(B-A)
        if seams:
            n = max(1, round(L/seams)); nn = np.cross(B-A, D-A); nn /= np.linalg.norm(nn); u = (B-A)/L
            for i in range(n+1): t = i/n; p, q = A+(B-A)*t, D+(C-D)*t; s.quad([p-u*.02+nn*.05, p+u*.02+nn*.05, q+u*.02+nn*.05, q-u*.02+nn*.05], seam, dens=.4); s.quad([p-u*.02, p-u*.02+nn*.05, q-u*.02+nn*.05, q-u*.02], seam, dens=.4); s.quad([p+u*.02+nn*.05, p+u*.02, q+u*.02, q+u*.02+nn*.05], seam, dens=.4)
    if len(T) > 2 and abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(T, T[1:]+T[:1]))) > .05: lid(s, list(T), z1, mat)


box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


# ------------------------------------------------------------------ Monroe Building (47 West Main)
_e = [(-1495.684, 283.866), (-1488.193, 256.107), (-1459.32, 263.798), (-1464.295, 286.143), (-1471.396, 290.189)]
EP = [_e[4], _e[0], _e[1], _e[2], _e[3]]; EO = local(EP, EP[0], EP[1]); EB, EH = 2.5, 15.2
PU0, PU1, PZ = 1.3, 14.3, 5.35                                         # the drive-through on Fitzhugh: along the wall from the south corner, and its ceiling


def _pass():
    a, b = np.array(EO[3]), np.array(EO[4]); u = (b-a)/np.linalg.norm(b-a); c, d = np.array(EO[2]), np.array(EO[1]); v = (d-c)/np.linalg.norm(d-c); return a, u, c, v


_a, _u, _c, _v = _pass(); ELOW = [EO[0], EO[1], tuple(_c+_v*PU1), tuple(_a+_u*PU1), EO[4]]
EPOST = [[tuple(p+q*PU0*i+r*1.0*j) for i, j in ((0, 0), (0, 1), (1, 1), (1, 0))][::o] for p, q, r, o in ((_a, _u, (_c-_a)/np.linalg.norm(_c-_a), -1), (_c, _v, (_a-_c)/np.linalg.norm(_a-_c), 1))]


def ribbon(w, a, b, z0, z1, rows, n):
    """Aluminium window band in a frame of dark granite: narrow, three panes, narrow; rows = [(height share, solid)]."""
    F = 'panel'; e = (b-a)/n; k = [.15, .2333, .2333, .2334, .15]; [w.box(p, q, y0, y1, -.3, .1, 'mgran', f, **K) for p, q, y0, y1, f in ((a-.42, a, z0-.42, z1+.42, 'flrtb'), (b, b+.42, z0-.42, z1+.42, 'flrtb'), (a, b, z1, z1+.42, 'ftb'), (a, b, z0-.42, z0, 'ftb'))]; z = z0
    for h, solid in rows:
        y = z+h*(z1-z0)
        for i in range(n):
            x = a+i*e; parts = [(0, .15), (.15, .85), (.85, 1)] if solid else [(sum(k[:j]), sum(k[:j+1])) for j in range(5)]; ko = None if solid else float(sc.rng.choice([0, 0, .3, 1.]))
            for p, q in parts: sc.glass(w, x+p*e, x+q*e, z, y, -.2, 6 if solid else 0, (a-1, z-.8), ko, False if solid else None); w.box(x+p*e-.03, x+p*e+.03, z, y, -.2, -.12, F, 'flr', **K)
            w.box(x-.05, x+.05, z, y, -.2, -.06, F, 'flr', **K)
        w.box(a, b, z-.05, z+.05, -.2, -.08, F, 'ftb', **K); z = y
    w.box(a, b, z1-.1, z1, -.2, -.08, F, 'fb', **K); w.box(b-.05, b, z0, z1, -.2, -.06, F, 'fl', **K)


def hole(w, L, z0, z1, a, b, lo, hi, mat):
    w.face(0, L, z0, lo, 0, mat, **K); w.face(0, L, hi, z1, 0, mat, **K); w.face(0, a, lo, hi, 0, mat, **K); w.face(b, L, lo, hi, 0, mat, **K)


def monroe(s):
    A, B, C, D, E = EO; M, G = 'mmarble', 'mgran'; m, we, so, fz, co = [edge(s, p, q, o) for p, q, o in ((A, B, 0), (B, C, 40), (C, D, 80), (D, E, 120), (E, A, 160))]; LM, LW, LS, LF, LC = [math.dist(p, q) for p, q in ((A, B), (B, C), (C, D), (D, E), (E, A))]; up = [(.3, 0), (.4, 1), (.3, 0)]
    hole(m, LM, 6.1, EH, 1.75, LM-1.35, 7.1, 12.75, M); ribbon(m, 2.17, LM-1.77, 7.52, 12.33, up, 6); hole(m, LM, 0, 6.1, 1.75, LM-1.35, .95, 5.15, M); ribbon(m, 2.17, LM-1.77, 1.37, 4.73, [(.42, 0), (.58, 0)], 6)
    # Fitzhugh Street: the band above, the drive-through, one window and the office door below
    hole(fz, LF, 6.1, EH, 3.6, LF-.55, 7.1, 12.75, M); ribbon(fz, 4.02, LF-.97, 7.52, 12.33, up, 6); fz.face(0, LF, PZ, 6.1, 0, M, **K); fz.face(0, PU0, 0, PZ, 0, M, **K); hole(fz.__class__(s, fz.pt(PU1, 0), fz.u, 120+PU1), LF-PU1, 0, PZ, 1.05, 3.85, .75, 4.9, M)
    a, b = PU1+1.47, PU1+3.43; [fz.box(p, q, y0, y1, -.3, .1, G, f, **K) for p, q, y0, y1, f in ((a-.42, a, .75, 4.9, 'flrtb'), (b, b+.42, .75, 4.9, 'flrtb'), (a, b, 4.48, 4.9, 'ftb'), (a, b, .75, 1.17, 'ftb'))]; [fixed(fz, x, x+(b-a)/2, y0, y1, -.15, 'panel', (a-1, .5)) for x in (a, (a+b)/2) for y0, y1 in ((1.17, 2.7), (2.7, 4.48))]
    a, b = LF-2.35, LF-.65; fz.box(a-.35, b+.35, .7, 4.3, 0, .1, G, 'flrtb', **K); fz.box(a, b, .75, 4.0, .1, .11, 'black', 'f', **K); fixed(fz, a, b, .8, 3.0, .16, 'panel', (a, .8), 2, True, .1); fixed(fz, a, b, 3.0, 3.95, .16, 'panel', (a, .8), 2, True)
    # the passage: ceiling with lamps, yellow brick beside it, posts on the open south side
    P = [tuple(_a), tuple(_a+_u*PU1), tuple(_c+_v*PU1), tuple(_c)]; s.quad([(*q, PZ) for q in P[::-1]], 'wpaint', dens=.15); w = edge(s, P[2], P[1], 200); L = math.dist(P[1], P[2])
    w.face(0, L, 0, PZ, 0, 'ybrick', **Q); w.box(0, L, 0, 1.35, 0, .06, G, 'ft', **Q)
    for c in (L-4.2, L-9.5): w.box(c-.95, c+.95, 2.1, 3.7, 0, .05, 'panel', 'flrtb', **K); fixed(w, c-.85, c+.85, 2.2, 3.6, .09, 'panel')
    for i in range(6):
        for j in range(3): q = _a+_u*(3+j*3.8)+(_c-_a)*(i+.5)/6; lathe(s, (*q, PZ-.14), [(.18, 0), (.2, .14)], 'black', 8); lathe(s, (*q, PZ-.145), [(.01, 0), (.17, .001)][::-1], 'yellow', 8)
    for t in np.linspace(0, 1, 6): q = _c+(_a-_c)*t; z = so; x = t*LS; so.box(max(0, x-.5), min(LS, x+.5), 0, PZ, -.9, 0, M, 'flr', **K); so.box(max(0, x-.5), min(LS, x+.5), 0, PZ, -.92, -.9, M, 'f', **K)
    [Wall(s, (*so.pt(min(LS, max(1., x+.5)), 0, -.9)[:2], 0), -so.u).face(0, 1., 0, PZ, 0, M, **K) for x in np.linspace(0, LS, 6)]; q = Wall(s, (*fz.pt(PU0, 0, -.9)[:2], 0), -fz.u); q.face(0, PU0, 0, PZ, 0, M, **K); fz.side(PU0, 0, PZ, -.9, 0, M, True, **K); so.face(0, LS, PZ, 6.1, 0, M, **K)
    s.quad([(*fz.pt(0, 0, .0)[:2], .98), (*fz.pt(PU1, 0, .0)[:2], .74), (*P[2], .62), (*P[3], .8)], 'aggr', dens=.3)
    cs = [(i+.5)*LS/7 for i in range(7)]
    for z, zt in ((6.1, 10.2), (10.2, EH)): cells(so, 0, LS, z, zt, M, [(c, 1.05, z+1.0, z+2.9, 0) for c in cs]); [glaze(so, c+g*.52, .5, z+1.0, z+2.9, 0, frame='panel') for c in cs for g in (-1, 1)]
    # the cut corner: clock, name over a tall granite doorway
    c = LC/2; DW, DT = 1.75, 6.55; hole(co, LC, 0, EH, c-DW, c+DW, 0, DT, M); [co.box(p, q, y0, y1, -.5, .12, G, f, **K) for p, q, y0, y1, f in ((c-DW, c-DW+.5, 0, DT, 'flrt'), (c+DW-.5, c+DW, 0, DT, 'flrt'), (c-DW+.5, c+DW-.5, DT-.85, DT, 'ftb'))]; co.sign('monroe', c, DT-.42, .135, 2.6, .34)
    a, b = c-DW+.5, c+DW-.5; e = (b-a)/3; [fixed(co, a+i*e, a+(i+1)*e, y0, y1, -.35, 'panel', (a-1, .1), 2, True, .07) for i in range(3) for y0, y1 in ((2.45, 3.55), (3.55, 4.6), (4.6, DT-.85))]; [fixed(co, a+i*(b-a)/4, a+(i+1)*(b-a)/4, .04, 2.45, -.35, 'panel', (a-1, .1), 2, True, .1) for i in range(4)]; co.flat(a, b, .04, -.5, .1, 'granite', True, **K); co.sign('m47', c, 3.05, -.28, 1.0, 1.0)
    for x in (c-DW-.75, c+DW+.75): co.box(x-.42, x+.42, 1.55, 1.9, 0, .04, 'black', 'flrtb', **K)
    z, r = 11.75, 1.05; co.box(c-r-.16, c+r+.16, z-r-.16, z+r+.16, 0, .12, 'wpaint', 'flrtb', **K); co.box(c-r, c+r, z-r, z+r, .12, .13, 'clockg', 'f', **K)
    def hand(t, r0, r1, hw):
        x, y = math.sin(t), math.cos(t); f = lambda q, o: co.pt(c+x*q+y*o, z+y*q-x*o, .15); s.quad([f(r0, -hw), f(r0, hw), f(r1, hw), f(r1, -hw)], 'black', dens=.1)
    [hand(i*math.pi/6, .72, .95, .045 if i % 3 else .07) for i in range(12)]; hand(math.radians(205), -.12, .5, .05); hand(math.radians(210), -.15, .8, .035)
    we.face(0, LW-PU1, 0, PZ, 0, 'ybrick', dens=.25); we.face(LW-PU0, LW, 0, PZ, 0, 'ybrick', dens=.25); we.side(LW-PU0, 0, PZ, -.9, 0, 'ybrick', False, **K); we.face(0, LW, PZ, EH, 0, 'ybrick', dens=.25)
    for w, l in ((m, LM), (so, LS), (fz, LF), (co, LC), (we, LW)): w.extrude(0, l, [(0, EH-.75), (.05, EH-.72), (.05, EH-.12), (0, EH-.1)], M, .3, .3, **K); w.box(-.08, l+.08, EH-.1, EH+.08, -.5, .1, 'black', 'flrtb', **K)
    for w, l, a0 in ((m, LM, 0), (co, c-DW, 0), (Wall(s, co.pt(c+DW, 0), co.u), LC-c-DW, 0), (Wall(s, fz.pt(PU1, 0), fz.u), LF-PU1, 0), (fz, PU0, 0)): w.box(0, l, 0, .95 if w is m or l < 4 else 1.35, 0, .07, G, 'flrt', **K)
    lid(s, EO, EH-.35); prism(s, box(7, 20, 8, 17), EH-.4, 18.2, M, .3, 'roof'); q = np.mean([A, E], 0)+(np.mean([B, D], 0)-np.mean([A, E], 0))*.2; tube(s, [(*q, EH-.4), (*q, EH+11.5)], .08, 'steel', 6, r1=.04); skirt(s, [D, E, A, B], 1.6, G)


# ------------------------------------------------------------------ Monroe County Office Building (39 West Main), with the arcade on Fitzhugh
CP = [(-1404.139, 308.121), (-1447.479, 296.09), (-1433.839, 247.339), (-1390.498, 259.371)]; CO = local(CP, CP[0], CP[1]); XP = [(-1433.839, 247.339), (-1428.392, 227.582), (-1384.777, 239.538), (-1390.498, 259.371)]; XO = local(XP, CP[0], CP[1]); CB, CH = 2.15, 27.2
GP = [(-1428.392, 227.582), (-1425.85, 222.188)]; _g = local([(-1428.392, 227.582), (-1426.9, 222.4)], CP[0], CP[1]); S_ = 'cstone'
_gu = (np.array(_g[1])-_g[0]); GL = float(np.linalg.norm(_gu)); _gu /= GL; _gn = np.array([_gu[1], -_gu[0]]); _r = lambda a, b, d0, d1: [tuple(np.array(_g[0])+_gu*u+_gn*d) for u, d in ((a, d0), (a, d1), (b, d1), (b, d0))][::-1]
CPIER = [_r(0, .8, -1.1, 0), _r(GL-.8, GL, -1.1, 0)]+[box(22.5+x-.35, 22.5+x+.35, -2.75, -2.05) for x in (-6.05, -2.05, 2.05, 6.05)]


def county_side(w, L, groups, porch=False, z0=0.):
    """One front of the courthouse: rusticated ground floor, two storeys tied by round arches, a row of small arches, a deep cornice."""
    S = S_; F = 'dark'; near = z0 == 0; pairs = [(c+g*.94, .64) for G in groups for c in G if c != 22.5 or not porch for g in (-1, 1)]; front = 22.5; al = pairs+([(front-3.95, .66), (front+3.95, .66), (front-.94, .64), (front+.94, .64)] if porch else [])
    if near:
        lowp = [i for i in pairs if not porch or abs(i[0]-front) > 6.6]; cells(w, 0, L, 0, 2.3, S, [(c, h, .35, 1.6, 0) for c, h in lowp]); cells(w, 0, L, 2.3, 7.0, S, [(c, h, 3.1, 6.35, 0) for c, h in lowp], dep=.32)
        for c, h in lowp: glaze(w, c, h, .35, 1.6, 0, frame=F); glaze(w, c, h, 3.1, 6.35, 0, dep=.32, frame=F, lite=False); w.box(c-h-.08, c+h+.08, 2.95, 3.1, 0, .12, S, 'flrtb', **K)
        for G in groups:
            for c in G:
                if not porch or abs(c-front) > 6.6: bracket(w, c, 5.35, 6.35, .3, .13, S); w.box(c-1.75, c+1.75, 6.35, 6.6, 0, .1, S, 'flrtb', **K)
        for z in (2.3,): w.extrude(0, L, [(0, z-.2), (.16, z-.12), (.16, z), (0, z+.1)], S, 1, 1, **K)
        w.box(0, L, 0, .55, 0, .18, S, 'flrt', **K)
        for j in range(8):                                             # deep horizontal joints
            z = 2.62+j*.55; ops = [(c-h, c+h) for c, h in lowp if 2.95 < z < 6.6]; x = 0.
            for a, b in sorted(ops)+[(L, L)]: w.box(x, a, z-.022, z+.022, 0, .004, 'dark', 'f', dens=.2); x = b
        w.face(0, L, 7.0, 8.2, 0, S, **K); w.extrude(0, L, [(0, 6.95), (.1, 7.0), (.1, 7.15), (0, 7.2)], S, 1, 1, **K); w.extrude(0, L, [(.0, 7.85), (.2, 7.95), (.28, 8.12), (.28, 8.25), (0, 8.34)], S, 1, 1, **K); dentils(w, 0, L, 7.45, 7.78, .1, S, .42)
    zb = max(8.2, z0); cells(w, 0, L, zb, 12.6, S, [(c, h, max(8.95, zb+.1), 11.9, 0) for c, h in al]); cells(w, 0, L, 12.6, 19.9, S, [(c, h, 14.0, 16.45, 1) for c, h in al])
    for c, h in al: glaze(w, c, h, max(8.95, zb+.1), 11.9, 0, frame=F); glaze(w, c, h, 14.0, 16.45, 1, frame=F); w.box(c-h-.1, c+h+.1, 13.82, 14.0, 0, .1, S, 'flrtb', **K); hood(w, curve(c, 16.45, h+.02), curve(c, 16.45, h+.16), .06, 0, S)
    def big(c, r, t=.46):
        hood(w, curve(c, 16.75, r, 1, 9), curve(c, 16.75, r+.12, 1, 9), .12, 0, S); hood(w, curve(c, 16.75, r+.12, 1, 9), curve(c, 16.75, r+t, 1, 9), .2, 0, S)
        if r > 1.5: ring(w, c, 18.0, .3, .46, .1, 0, S, n=14); lathe(w.s, w.pt(c, 14.0, .02), [(.14, 0), (.1, .15), (.1, 2.2), (.17, 2.45)], S, 8)
    imp = []
    for G in groups:
        if porch and G == [front]:
            big(front, 2.35, .5); big(front-3.95, 1.05, .4); big(front+3.95, 1.05, .4); P = [front-5.35, front-2.55, front+2.55, front+5.35]
        else: [big(c, 2.12) for c in G]; P = [G[0]-2.6]+[(a+b)/2 for a, b in zip(G, G[1:])]+[G[-1]+2.6]
        for x in P: w.box(x-.36, x+.36, 8.34 if near else zb, 16.3, 0, .13, S, 'flrt', **K); w.box(x-.44, x+.44, 16.3, 16.76, 0, .24, S, 'flrtb', **K)
        imp += [P[0]-.44, P[-1]+.44]
        c0 = (G[0]+G[-1])/2; n = {1: 5, 2: 5, 3: 7}[len(G)]; cs = [c0+(i-(n-1)/2)*1.88 for i in range(n)]; blind = {n//2} if n == 5 else set(); cells(w, *((0 if G is groups[0] else (groups[groups.index(G)-1][-1]+G[0])/2), (L if G is groups[-1] else (G[-1]+groups[groups.index(G)+1][0])/2)), 19.9, 24.5, S, [(c, .64, 20.35, 22.35, 1) for c in cs], dep=.3)
        for i, c in enumerate(cs):
            if i in blind: w.face(c-.64, c+.64, 20.35, 23.0, -.29, S, **K)
            else: glaze(w, c, .64, 20.35, 22.35, 1, dep=.3, frame=F)
            hood(w, curve(c, 22.35, .66), curve(c, 22.35, .9), .13, 0, S)
        for i in range(n+1): x = c0+(i-n/2)*1.88; lathe(w.s, w.pt(x, 20.3, .06), [(.17, 0), (.13, .14), (.12, 1.7), (.2, 1.98)], S, 8); w.box(x-.24, x+.24, 22.24, 22.42, 0, .27, S, 'flrtb', **K)
        w.box(cs[0]-1.1, cs[-1]+1.1, 20.05, 20.3, 0, .22, S, 'flrtb', **K)
    x = 0.
    for a, b in zip(imp[::2], imp[1::2]): w.extrude(x, a, [(0, 16.42), (.1, 16.5), (.14, 16.72), (0, 16.8)], S, 1 if x == 0 else 0, 0, **K); x = b
    w.extrude(x, L, [(0, 16.42), (.1, 16.5), (.14, 16.72), (0, 16.8)], S, 0, 1, **K); w.extrude(0, L, [(0, 19.72), (.12, 19.8), (.12, 19.98), (0, 20.06)], S, 1, 1, **K)
    for z in (23.7, 24.3): w.extrude(0, L, [(0, z), (.05, z+.03), (.05, z+.12), (0, z+.15)], S, 1, 1, **K)
    w.face(0, L, 24.5, CH-.2, 0, S, **K); w.extrude(0, L, [(0, 24.9), (.12, 24.96), (.12, 25.1), (.1, 25.1), (.1, 25.55), (.34, 25.62), (.42, 25.85), (.5, 25.9), (1.25, 26.0), (1.25, 26.5), (1.4, 26.75), (1.42, 26.95)], S, 1, 1, **K); dentils(w, -.1, L+.1, 25.14, 25.5, .3, S, .36)
    w.extrude(0, L, [(1.42, 26.95), (1.47, 26.97), (1.47, 27.12), (-.6, 27.7)], 'copper', 1, 1, **K); n = round((L+2.6)/.78); e = (L+2.6)/n   # copper palmettes along the edge
    for i in range(n+1):
        x = -1.3+i*e; [w.s.quad(q, 'copper', dens=.2) for q in ([w.pt(x-.17, 27.1, 1.4), w.pt(x+.17, 27.1, 1.4), w.pt(x+.22, 27.42, 1.42), w.pt(x-.22, 27.42, 1.42)], [w.pt(x-.22, 27.42, 1.42), w.pt(x+.22, 27.42, 1.42), w.pt(x, 27.72, 1.38), w.pt(x, 27.72, 1.38)], [w.pt(x+.22, 27.42, 1.4), w.pt(x-.22, 27.42, 1.4), w.pt(x, 27.72, 1.36), w.pt(x, 27.72, 1.36)])]


def county_porch(s, w):
    S = S_; c = 22.5; D = 2.75; W = 6.5; zs, r = 3.75, 1.2; X = (-4.05, 0, 4.05)
    w.box(c-W, c+W, 0, .32, 0, D+.55, 'granite', 'flrt', **K); w.box(c-W, c+W, .32, .46, 0, D+.1, 'granite', 'flrt', **K)
    q = Wall(s, w.pt(c-W, 0, D-.75), w.u, 7.); x = 0.                    # the arcade itself
    for i, o in enumerate(X): a, b = (0 if i == 0 else W+o-2.025), (2*W if i == 2 else W+o+2.025); m = W+o; q.face(a, m-r, .46, 6.3, 0, S, **K); q.face(m+r, b, .46, 6.3, 0, S, **K); q.side(m-r, .46, zs, -.6, 0, S, True, **K); q.side(m+r, .46, zs, -.6, 0, S, False, **K); over(q, curve(m, zs, r, 1, 8), 6.3, S, 0, .6); hood(q, curve(m, zs, r, 1, 8), curve(m, zs, r+.26, 1, 8), .1, 0, S); q.box(m-.13, m+.13, zs+r-.05, zs+r+.5, 0, .2, S, 'flrtb', **K); [q.box(a, b, zs-.2, zs+.02, -.02, .09, S, 'flrtb', **K) for a, b in ((m-r-.35, m-r), (m+r, m+r+.35))]
    bk = Wall(s, q.pt(2*W, 0, -.6), -q.u)
    for o in X: m = W-o; bk.face(m-2.025 if o != 4.05 else 0, m-r, .46, 6.3, 0, S, **Q); bk.face(m+r, m+2.025 if o != -4.05 else 2*W, .46, 6.3, 0, S, **Q); over(bk, curve(m, zs, r, 1, 8), 6.3, S, 0, 0)
    for u, rt in ((c-W, False), (c+W, True)): w.side(u, .46, 6.3, 0, D-.75, S, rt, **K)
    for o in (-6.05, -2.05, 2.05, 6.05): w.box(c+o-.36, c+o+.36, .46, 1.35, D-.75, D, S, 'flrt', **K); lathe(s, w.pt(c+o, 1.35, D-.37), [(.33, 0), (.35, .1), (.29, .2), (.28, .3), (.25, 4.3), (.3, 4.38), (.36, 4.62), (.36, 4.75)], S, 16); w.box(c+o-.38, c+o+.38, 6.1, 6.3, D-.75, D+.02, S, 'flrb', **K)
    w.box(c-W-.05, c+W+.05, 6.3, 7.0, 0, D, S, 'flrb', **K); w.extrude(c-W-.05, c+W+.05, [(D, 6.95), (D+.12, 7.0), (D+.12, 7.15), (D+.42, 7.3), (D+.42, 7.5), (D+.5, 7.62), (0, 7.7)], S, 0, 0, **K); dentils(w, c-W, c+W, 7.02, 7.26, D+.25, S, .3, D)
    for u, rt in ((c-W-.05, False), (c+W+.05, True)): w.side(u, 6.95, 7.66, 0, D+.42, S, rt, **K)
    for o in (-6.05, -2.05, 2.05, 6.05): w.box(c+o-.3, c+o+.3, 7.66, 8.75, D-.45, D+.15, S, 'flrtb', **K); tube(s, [w.pt(c+o, 8.75, D-.15), w.pt(c+o, 9.15, D-.15)], .03, 'black', 5); lathe(s, w.pt(c+o, 9.15, D-.15), [(.02, 0), (.17, .1), (.2, .22), (.17, .34), (.02, .44)], 'wpaint', 10)
    [balusters(w, c+a+.3, c+a+3.7+(.0 if a == -2.05 else 0), 7.7, D-.3, D-.02, S) for a in (-6.05, -2.05, 2.05)]
    w.face(c-W, c+W, 0, 7.0, .02, S, **K)                             # wall behind, three dark wooden doorways with the number in the fanlight
    for i, o in enumerate(X):
        m = c+o; h = 1.05; w.box(m-h-.12, m+h+.12, .46, 3.9, .02, .1, 'wood', 'flr', **K); [fixed(w, x, x+h, .5, 2.75, .16, 'trim', (m-h, .5), 2, True, .13) for x in (m-h, m)]; fixed(w, m-h, m+h, 2.75, 3.75, .16, 'trim', (m-h, .5), 2, True, .1); p = curve(m, 3.75, h, 1, 6); fill(w, p, 3.75, .13, 'glass'); [w.s.X[-j].__setitem__(slice(None), (90, 2, 0, 0)) for j in range(1, len(p))]; hood(w, curve(m, 3.75, h-.1, 1, 6), p, .18, .1, 'trim'); w.sign('county' if i == 1 else 'c39', m, 3.28, .19, 1.7 if i == 1 else .7, .5)
    for o in (-2.05, 2.05): tube(s, [w.pt(c+o, 3.7, D+.02), w.pt(c+o, 3.75, D+.5)], .035, 'black', 5); [lathe(s, w.pt(c+o+g*.22, 3.6+(g == 0)*.2, D+.5), [(.02, 0), (.12, .07), (.14, .15), (.12, .23), (.02, .3)], 'wpaint', 8) for g in (-1, 0, 1)]
    # balcony on the third floor, Justice in her niche, two bronze wreaths, flags
    a, b, z = c-2.9, c+2.9, 13.05; w.box(a, b, z, z+.3, 0, 1.1, S, 'flrtb', **K); [bracket(w, x, z-.75, z, .95, .2, S) for x in (a+.4, b-.4)]; balusters(w, a+.2, b-.2, z+.3, .82, 1.06, S); [w.box(x-.2, x+.2, z+.3, z+1.4, .72, 1.1, S, 'flrt', **K) for x in (a+.2, b-.2)]; [w.box(x-.05, x+.05, z+1.08, z+1.25, 0, .9, S, 'flrtb', **K) for x in (a+.1, b-.1)]
    lathe(s, w.pt(c, 20.4, .02), [(.34, 0), (.34, .12), (.27, .2), (.3, .6), (.2, 1.25), (.27, 1.6), (.22, 1.78), (.08, 1.86), (.13, 1.98), (.13, 2.12), (.03, 2.22)], 'bronze', 12); tube(s, [w.pt(c+.22, 22.05, .05), w.pt(c+.48, 22.0, .2), w.pt(c+.5, 22.45, .28)], .06, 'bronze', 6); tube(s, [w.pt(c-.22, 22.05, .05), w.pt(c-.42, 21.7, .22)], .06, 'bronze', 6); tube(s, [w.pt(c-.42, 21.9, .24), w.pt(c-.42, 20.8, .3)], .025, 'bronze', 4, r1=.01)
    for x in (c-6.75, c+6.75): lathe(s, w.pt(x, 20.9, .04), [(.05, 0), (.42, .2), (.5, .6), (.4, 1.0), (.1, 1.2)], 'verdi', 10); ring(w, x, 21.5, .42, .66, .2, 0, 'verdi', n=14); w.box(x-.3, x+.3, 22.05, 22.35, 0, .2, 'verdi', 'flrtb', **K)
    flags(w, (c-7.0, c+7.0), 10.2)


def arcade(w, L, n, m0=0, m1=0, gate=False):
    """Single-storey arcade: paired windows under round arches, medallions, a balustrade."""
    S = S_; e = L/n; zb, zs, r = 2.75, 6.55, 1.42; T = 8.6
    for i in range(n):
        c = (i+.5)*e; a, b = i*e, (i+1)*e
        if gate: w.face(a, c-2.1, 0, T, 0, S, **K); w.face(c+2.1, b, 0, T, 0, S, **K); w.side(c-2.1, 0, 5.9, -1.1, 0, S, True, **K); w.side(c+2.1, 0, 5.9, -1.1, 0, S, False, **K); over(w, curve(c, 5.9, 2.1, 1, 10), T, S, 0, 1.1); hood(w, curve(c, 5.9, 2.1, 1, 10), curve(c, 5.9, 2.42, 1, 10), .12, 0, S)
        else:
            cells(w, a, b, 0, T, S, [(c, r, zb, zs, 1)], dep=.2); o = -.19; w.box(c-.2, c+.2, zb, zs, o-.1, o+.12, S, 'flr', **K); w.box(c-r, c+r, zs-.55, zs, o-.1, o+.1, S, 'fb', **K); fill(w, curve(c, zs, r, 1), zs, o, S); [glaze(w, c+g*.81, .59, zb, zs-.55, 0, d=o, dep=.1, frame='dark', lite=False) for g in (-1, 1)]; hood(w, curve(c, zs, r, 1, 9), curve(c, zs, r+.32, 1, 9), .1, 0, S); hood(w, curve(c, zs, r+.32, 1, 9), curve(c, zs, r+.42, 1, 9), .16, 0, S); rosette(w, c, zs+.62, .42, o, S)
        for x in (a+.27, b-.27) if not gate else (): w.box(x-.24, x+.24, 1.2, 8.0, 0, .14, S, 'flrt', **K); w.box(x-.3, x+.3, 7.75, 8.05, 0, .24, S, 'flrtb', **K); w.box(x-.3, x+.3, 1.2, 1.55, 0, .22, S, 'flrtb', **K)
        for g in (-1, 1): ring(w, c+g*(e/2-.75), 7.55, .07, .2, .07, 0, S, n=10)
    not gate and w.box(0, L, 0, 1.25, 0, .22, S, 'flrt', **K); w.extrude(0, L, [(0, 8.1), (.1, 8.15), (.1, 8.35), (0, 8.4)], S, m0, m1, **K); w.extrude(0, L, [(0, 8.6), (0, 9.0), (.14, 9.06), (.2, 9.25), (.62, 9.35), (.62, 9.6), (.72, 9.72), (-.5, 9.8)], S, m0, m1, **K); z = 9.78
    for i in range(n): a, b = i*e, (i+1)*e; [w.box(x-.28, x+.28, z, z+1.02, -.36, .02, S, 'flrt', **K) for x in (a+.3, b-.3)]; balusters(w, a+.6, b-.6, z, -.3, -.04, S, .32)


def county(s):
    A, B, C, D = CO; LM, LF = math.dist(A, B), math.dist(B, C); m = edge(s, A, B, 0); g3 = [[6.3, 11.5], [22.5], [33.5, 38.7]]; f3 = [[6.5, 11.7], [20.1, 25.3, 30.5], [38.9, 44.1]]
    county_side(m, LM, g3, True); county_porch(s, m); county_side(edge(s, B, C, 50), LF, f3); county_side(edge(s, D, A, 160), LF, [[LF-x for x in G[::-1]] for G in f3[::-1]]); county_side(edge(s, C, D, 100), LM, [[6.3, 11.5], [17.3, 22.5, 27.7], [33.5, 38.7]], z0=9.7)
    hipped(s, [(A[0]+.6, A[1]+.6), (B[0]-.6, B[1]+.6), (C[0]-.6, C[1]-.6), (D[0]+.6, D[1]-.6)], [(18, 18), (27, 18), (27, 32), (18, 32)], 27.68, 29.6, 'roof'); prism(s, box(18.5, 26.5, 18.5, 31.5), 29.5, 31.0, 'pewter', .4, 'pewter'); prism(s, box(30, 38, 30, 36), 27.6, 30.6, 'panel', .4, 'roof')
    a, b, c, d = XO; arcade(edge(s, a, b, 20), math.dist(a, b), 4); arcade(edge(s, c, d, 70), math.dist(c, d), 4); w = edge(s, b, c, 120); L = math.dist(b, c); n = 9; cs = [(i+.5)*L/n for i in range(n)]; cells(w, 0, L, 0, 9.8, S_, [(x, 1.1, 3.0, 6.4, 0) for x in cs]); [glaze(w, x+g*.56, .5, 3.0, 6.4, 0, frame='dark') for x in cs for g in (-1, 1)]; w.extrude(0, L, [(0, 8.9), (.3, 9.1), (.3, 9.7), (-.3, 9.8)], S_, **K); [s.quad([(*t[0], 9.75), (*t[1], 9.75), (*t[2], 9.75), (*t[2], 9.75)], 'roof', dens=.6) for t in triangles([a, b, c, d])]
    q = edge(s, _g[0], _g[1], 300); arcade(q, GL, 1, gate=True); bk = Wall(s, q.pt(GL, 0, -1.1), -q.u); bk.face(0, GL/2-2.1, 0, 8.6, 0, S_, **K); bk.face(GL/2+2.1, GL, 0, 8.6, 0, S_, **K); over(bk, curve(GL/2, 5.9, 2.1, 1, 10), 9.75, S_, 0, 0); bk.face(0, GL/2-2.1, 8.6, 9.75, 0, S_, **K); bk.face(GL/2+2.1, GL, 8.6, 9.75, 0, S_, **K); q.flat(0, GL, 9.76, -1.1, 0, S_, True, **K)
    skirt(s, [D, A, B, C, b], 1.6, S_)


# ------------------------------------------------------------------ Old City Hall, now The Rockford (30 West Broad)
_h = [(-1425.85, 222.188), (-1419.084, 197.254), (-1378.964, 208.052), (-1385.731, 232.986)]; HP = [_h[1], _h[2], _h[3], _h[0]]; HO = local(HP, HP[0], HP[1]); HB, HC, HE = 5.55, 26.55, 28.35
_w = local([(-1411.055, 232.332), (-1409.541, 226.582), (-1401.194, 228.822), (-1402.517, 234.678)], HP[0], HP[1]); HWING = _w
HLV = [(1.9, 5.5), (7.3, 11.1), (12.7, 16.0)]; HT = 9.2; HTOW = [(0, HO[3][1]-HT), (HT, HO[3][1]-HT), (HT, HO[3][1]), (0, HO[3][1])]


def eaves(w, a, b, z, m0=0, m1=0, step=.95, d=0.):
    """Painted wooden cornice on big brackets."""
    M = 'hbrown'; w.extrude(a, b, [(d, z-.12), (d+.1, z-.08), (d+.1, z+.22), (d+.16, z+.3), (d+.16, z+.95), (d+.3, z+1.0), (d+1.0, z+1.12), (d+1.0, z+1.36), (d+1.16, z+1.55), (d+1.2, z+1.78), (d-.6, z+1.86)], M, m0, m1, **K); n = max(1, round((b-a)/step)); e = (b-a)/n; q = Wall(w.s, w.pt(0, 0, d), w.u)
    for i in range(n): c = a+(i+.5)*e; q.box(c-.13, c+.13, z+.62, z+1.1, .1, .9, M, 'flrb', **K); q.box(c-.13, c+.13, z+.2, z+.62, .1, .5, M, 'flrb', **K); q.box(c-.09, c+.09, z-.1, z+.2, .1, .26, M, 'flrb', **K)


def hall_wall(w, a, b, wins, d=0., tall=True, near=True):
    """Coursed rough limestone, dressed below; wins = [(centre, half width)]. Tall round windows with a green panel light the old council floor."""
    R, A, T = 'gstone', 'hstone', 'ochre'; z = 0.; w.box(a, b, -.3, .95, d, d+.12, 'rstone', 'flrt', **K); w.face(a, b, .95, 1.2, d, A, **K); tops = [6.75, 11.95, 17.3]; z = 1.2
    for i, (lo, hi) in enumerate(HLV):
        M = A if i == 0 else R; cells(w, a, b, z, tops[i], M, [(c, h, lo, hi, 0) for c, h in wins], d, .3, T if i else A); z = tops[i]
        for c, h in wins:
            glaze(w, c, h, lo, hi, 0, d, .3, 'hgreen', lite=not (near and i == 0))
            if i:
                for g in (-1, 1): x = c+g*(h+.13); w.box(x-.13, x+.13, lo-.02, hi, d, d+.035, T, 'flrtb', **K)
                p = curve(c, hi+.12, h*.8, 1, 5); w.box(c-h-.26, c+h+.26, hi, hi+.14, d, d+.035, T, 'flrtb', **K); fill(w, p, hi+.12, d+.012, 'ochre'); hood(w, p, curve(c, hi+.12, h*.8+.3, 1, 5), d+.06, d, T)
            w.box(c-h-.3, c+h+.3, lo-.2, lo, d, d+.09, T if i else A, 'flrtb', **K)
    w.extrude(a, b, [(d, 6.55), (d+.12, 6.62), (d+.12, 6.82), (d, 6.92)], A, 0, 0, **K)
    lo, zs = 18.2, 23.75; cells(w, a, b, z, HC, R, [(c, h, lo, zs, 1) for c, h in wins], d, .3, T)
    for c, h in wins:
        glaze(w, c, h, lo, zs, 1, d, .3, 'hgreen', panel=(20.75, 21.95, 'hgreen')); hood(w, curve(c, zs, h), curve(c, zs, h+.26), d+.05, d, T); w.box(c-h-.3, c+h+.3, lo-.2, lo, d, d+.09, T, 'flrtb', **K)
        for g in (-1, 1): x = c+g*(h+.13); w.box(x-.13, x+.13, lo, zs, d, d+.035, T, 'flr', **K)


def chimney(s, x, y, z): prism(s, box(x-1.0, x+1.0, y-.55, y+.55), z, z+3.0, 'gstone', .2, None); prism(s, box(x-1.15, x+1.15, y-.7, y+.7), z+3.0, z+3.3, 'ochre', .2, 'black')


def porch(w, c, d, zt=6.4):
    """Side entrance: a stone porch with one round arch."""
    A = 'hstone'; h = 1.05; D = d+1.7; W = 2.1; q = Wall(w.s, w.pt(c-W, 0, D), w.u); cells(q, 0, 2*W, 0, zt, A, [(W, h, .35, 3.4, 1)], dep=.6); hood(q, curve(W, 3.4, h), curve(W, 3.4, h+.35), .08, 0, 'ochre'); w.box(c-W, c+W, 0, zt, d, D, A, 'lr', **K); w.extrude(c-W, c+W, [(D, zt-.3), (D+.25, zt-.2), (D+.25, zt), (d, zt+.12)], A, 0, 0, **K); [w.side(x, zt-.3, zt, d, D+.25, A, r, **K) for x, r in ((c-W, False), (c+W, True))]
    w.box(c-h, c+h, .35, 4.5, d+.02, d+.06, 'black', 'f', **K); [fixed(w, x, x+h, .38, 2.7, d+.12, 'hgreen', (c-h, .4), 2, True, .13) for x in (c-h, c)]; fixed(w, c-h, c+h, 2.7, 4.4, d+.12, 'hgreen', (c-h, .4), 2, True, .08); w.box(c-h-.2, c+h+.2, 0, .35, d, D+.3, 'granite', 'flrt', **K)


def cityhall(s):
    A, B, C, D = HO; LB, LS = math.dist(A, B), math.dist(B, C); br, ir, no, fz = [edge(s, p, q, o) for p, q, o in ((A, B, 0), (B, C, 50), (C, D, 90), (D, A, 140))]; R, T = 'gstone', 'ochre'; E = -.45; P, M0, M1 = 7.05, 15.95, 25.55
    for a, b, ws, d in ((0, P, (2.15, 4.95), 0), (P, M0, (8.7, 11.5, 14.3), E), (M1, LB-P, (LB-14.3, LB-11.5, LB-8.7), E), (LB-P, LB, (LB-4.95, LB-2.15), 0)): hall_wall(br, a, b, [(c, .55) for c in ws], d); eaves(br, a, b, HC, 1 if a == 0 else 0, 1 if b == LB else 0, d=d)
    for x, r in ((P, True), (M0, False), (M1, True), (LB-P, False)): br.side(x, -.3, HC, E, 0 if x in (P, LB-P) else .15, R, r, **K)
    # the middle of the Broad Street front: carved name over the door, paired windows, a steep gable
    d = .15; c = (M0+M1)/2; W = M1-M0; ws = [(c-2.4, .62), (c+2.4, .62)]; br.box(M0, M1, -.3, .95, d, d+.12, 'rstone', 'flrt', **K); br.face(M0, c-2.3, .95, 6.75, d, 'hstone', **K); br.face(c+2.3, M1, .95, 6.75, d, 'hstone', **K); br.face(c-2.3, c+2.3, 5.6, 6.75, d, 'hstone', **K); br.extrude(M0, M1, [(d, 6.55), (d+.12, 6.62), (d+.12, 6.82), (d, 6.92)], 'hstone', 0, 0, **K); z = 6.75
    br.box(c-2.6, c+2.6, 4.55, 5.75, d, d+.12, 'ochre', 'flrtb', **K); [br.box(x-.32, x+.32, 0, 4.55, d, d+.12, 'ochre', 'flr', **K) for x in (c-2.28, c+2.28)]; br.sign('cityhall', c, 5.15, d+.135, 3.5, .55); [ring(br, x, 5.15, .1, .22, d+.17, d+.12, T, n=12) for x in (c-2.15, c+2.15)]
    a, b = c-1.96, c+1.96; e = (b-a)/4; br.side(a, 0, 4.55, -.7, d, T, True, **K); br.side(b, 0, 4.55, -.7, d, T, False, **K); br.flat(a, b, 4.55, -.7, d, T, False, **K); br.flat(a, b, .05, -.7, d+.1, 'granite', True, **K); [fixed(br, a+i*e, a+(i+1)*e, .06, 2.6, -.55, 'black', (a, .1), 2, True, .1) for i in range(4)]; fixed(br, a, b, 3.15, 4.55, -.55, 'black', (a, .1), 2, True, .08); br.box(a, b, 2.6, 3.15, -.6, -.5, 'black', 'fb', **K); br.sign('rockford', c, 3.8, -.47, 2.0, .7)
    for i, (lo, hi) in list(enumerate(HLV))[1:]:
        t = [0, 11.95, 17.3][i]; cells(br, M0, M1, z, t, R, [(x, h, lo, hi, 0) for x, h in ws], d, .3, T); z = t
        for x, h in ws: glaze(br, x, h, lo, hi, 0, d, .3, 'hgreen'); [br.box(x+g*(h+.13)-.13, x+g*(h+.13)+.13, lo, hi, d, d+.035, T, 'flr', **K) for g in (-1, 1)]; p = curve(x, hi+.12, h*.8, 1, 5); br.box(x-h-.26, x+h+.26, hi, hi+.14, d, d+.035, T, 'flrtb', **K); fill(br, p, hi+.12, d+.012, T); hood(br, p, curve(x, hi+.12, h*.8+.3, 1, 5), d+.06, d, T); br.box(x-h-.3, x+h+.3, lo-.2, lo, d, d+.09, T, 'flrtb', **K)
    w4 = [(x+g*.72, .52) for x, _ in ws for g in (-1, 1)]; cells(br, M0, M1, z, 25.4, R, [(x, h, 18.4, 23.6, 0) for x, h in w4], d, .3, T); [glaze(br, x, h, 18.4, 23.6, 0, d, .3, 'hgreen') for x, h in w4]
    for x, _ in ws: [br.box(x+g-.1, x+g+.1, 18.4, 23.6, d, d+.05, T, 'flr', **K) for g in (-1.34, 0, 1.34)]; p = curve(x, 23.75, 1.0, 1, 7); br.box(x-1.45, x+1.45, 23.6, 23.77, d, d+.05, T, 'flrtb', **K); fill(br, p, 23.75, d+.012, T); hood(br, p, curve(x, 23.75, 1.35, 1, 7), d+.07, d, T); br.box(x-1.5, x+1.5, 18.15, 18.4, d, d+.1, T, 'flrtb', **K)
    br.face(M0, M1, 25.4, 29.9, d, R, **K); zp = 37.2; G = lambda x, y, q: br.pt(x, y, q); s.quad([G(M0, 29.9, d), G(M1, 29.9, d), G(c, zp, d), G(c, zp, d)], R, uv=[(M0, 29.9), (M1, 29.9), (c, zp), (c, zp)], **K)
    for g in (-1, 1):                                                  # coping of the gable, its feet and the roof behind
        x = c+g*(W/2+.35); v = [(x, 29.6), (c, zp+.35), (c, zp-.35), (x-g*.55, 29.6)]; f = [G(*q, d+.3) for q in v]; s.quad(f if g > 0 else f[::-1], 'hbrown', **K); tq = [G(x, 29.6, d+.3), G(c, zp+.35, d+.3), G(c, zp+.35, -11), G(x, 29.6, -11)]; tq = tq if g < 0 else tq[::-1]; s.quad(tq, 'hroof', dens=.12); un = [G(x-g*.55, 29.6, d+.3), G(c, zp-.35, d+.3), G(c, zp-.35, d), G(x-g*.55, 29.6, d)]; s.quad(un if g > 0 else un[::-1], 'hbrown', **K); br.box(min(x, x-g*.95), max(x, x-g*.95), 28.6, 29.65, 0, d+.35, 'hbrown', 'flrtb', **K); br.side(M0 if g < 0 else M1, HC, 29.7, -11, d, R, g > 0, **Q)
        nn = np.cross(tq[1]-tq[0], tq[3]-tq[0]); nn = nn/np.linalg.norm(nn)
        for i in range(20): y = -i*.55; o = np.array([0, 0, 0]); p0, p1 = G(x, 29.6, y), G(c, zp+.35, y); t = br.n*.02; z4 = [p0-t+nn*.05, p1-t+nn*.05, p1+t+nn*.05, p0+t+nn*.05]; s.quad(z4 if np.dot(np.cross(z4[1]-z4[0], z4[3]-z4[0]), nn) > 0 else z4[::-1], 'hroof', dens=.4)
    h = .55; cells(Wall(s, br.pt(c-1.2, 0, d+.01), br.u), 0, 2.4, 29.9, 33.6, R, [(1.2, h+.25, 30.7, 32.1, 1)], dep=.0); br.box(c-.8, c+.8, 30.7, 32.1, d, d+.02, 'dark', 'f', **K); [br.box(c+g*.4-.32, c+g*.4+.32, 30.75+i*.17, 30.85+i*.17, d+.02, d+.09, 'hbrown', 'ftb', **K) for g in (-1, 1) for i in range(8)]; hood(br, curve(c, 32.1, .8), curve(c, 32.1, 1.1), d+.08, d, T); fill(br, curve(c, 32.1, .8), 32.1, d+.03, T)
    for x in (c-2.95, c+2.95): br.box(x-.45, x+.45, 0, .55, d+.6, d+1.5, 'hstone', 'flrtb', **K); tube(s, [br.pt(x, .55, d+1.05), br.pt(x, 3.1, d+1.05)], .07, 'black', 7); lathe(s, br.pt(x, 3.1, d+1.05), [(.08, 0), (.22, .12), (.25, .27), (.2, .42), (.04, .52)], 'wpaint', 10)
    # Fitzhugh Street and Irving Place: corner pavilions, a recessed middle with a porch
    for w, west in ((ir, 0), (fz, 1)):
        L = LS; f = (lambda x: L-x) if west else (lambda x: x); seg = lambda a, b: (min(f(a), f(b)), max(f(a), f(b))); top = L-HT if west else L-P
        for a, b, ws, d in ((0, P, ((2.1, .55), (4.95, .55)), 0), (P, top, ((8.5, .5), (11.65, .42), (12.75, .42), (top-1.1, .42)), E))+(((L-P, L, ((L-4.95, .55), (L-2.1, .55)), 0),) if not west else ()): p, q = seg(a, b); hall_wall(w, p, q, sorted((f(c), h) for c, h in ws), d); eaves(w, p, q, HC, 1 if p == 0 else 0, 1 if q == L else 0, d=d)
        for x, r in ((P, True), (top, False)): w.side(f(x), -.3, HC, E, 0, R, r != bool(west), **K)
        porch(w, f(10.2 if west else 14.8), E)
    hn = [(x, .55) for x in (2.2, 5., 8.5, 11.5, 14.5)]; q = _w; a, b = LB-q[2][0], LB-q[1][0]; hall_wall(no, 0, a-.0, [(c, h) for c, h in hn if c < a-1], 0, near=False); hall_wall(no, b, LB-HT, [(x, .55) for x in np.arange(b+2.0, LB-HT-1., 2.9)], 0, near=False); no.face(a, b, 0, HC, 0, R, **Q); eaves(no, 0, LB-HT, HC, 1, 0); prism(s, q, 0, 22., R, .15, 'roof')
    # bell tower on the Fitzhugh side
    y0 = LS-HT; t = [(0, y0), (HT, y0), (HT, LS), (0, LS)]; TZ = 35.5
    for j, (p, q) in enumerate(zip(t, t[1:]+t[:1])):
        w = edge(s, p, q, 200+j*10); c = HT/2; tri = [(c-1.45, .46), (c, .46), (c+1.45, .46)]
        if j in (2, 3): hall_wall(w, 0, HT, tri)
        else: w.face(0, HT, HC, HC+.1, 0, R, **Q)
        cells(w, 0, HT, HC, 30.4, R, [(c-1.6, .45, 27.6, 28.9, 1.5), (c+1.6, .45, 27.6, 28.9, 1.5)], dep=.3, soffit=T); [(glaze(w, c+g*1.6, .45, 27.6, 28.9, 1.5, 0, .3, 'hgreen'), hood(w, curve(c+g*1.6, 28.9, .45, 1.5), curve(c+g*1.6, 28.9, .72, 1.5), .05, 0, T)) for g in (-1, 1)]; w.extrude(0, HT, [(0, 30.2), (.18, 30.3), (.18, 30.5), (0, 30.62)], T, 1, 1, **K)
        bz = [(c-1.75, .62), (c, .62), (c+1.75, .62)]; cells(w, 0, HT, 30.4, TZ, R, [(x, h, 31.0, 33.5, 1) for x, h in bz], dep=.45, soffit=T)
        for x, h in bz: w.box(x-h, x+h, 31.0, 34.2, -.46, -.44, 'black', 'f', **K); [w.s.quad([w.pt(x-h, 31.05+i*.33, -.12), w.pt(x+h, 31.05+i*.33, -.12), w.pt(x+h, 31.33+i*.33, -.4), w.pt(x-h, 31.33+i*.33, -.4)], 'hbrown', dens=.15) for i in range(8)]; hood(w, curve(x, 33.5, h), curve(x, 33.5, h+.3), .06, 0, T)
        for x in (c-.875, c+.875): w.box(x-.2, x+.2, 33.25, 33.55, 0, .16, T, 'flrtb', **K)
        for x in (.95, HT-.95): w.box(x-.95, x+.95, 30.6, TZ-.4, 0, .12, R, 'flrt', **K)
        eaves(w, 0, HT, TZ, 1, 1, .92)
    I = lambda i: [(i, y0+i), (HT-i, y0+i), (HT-i, LS-i), (i, LS-i)]; hipped(s, I(-.6), I(2.55), TZ+1.8, 43.2, 'hroof', .62); prism(s, I(2.45), 43.1, 43.7, 'hbrown', .2, None); [edge(s, p, q).extrude(0, math.dist(p, q), [(0, 43.6), (.45, 43.8), (.5, 44.2), (-.3, 44.25)], 'hbrown', 1, 1, **K) for p, q in zip(I(2.45), I(2.45)[1:]+I(2.45)[:1])]; lid(s, I(2.3), 44.24)
    for p, q in zip(I(2.3), I(2.3)[1:]+I(2.3)[:1]): w = edge(s, p, q); L = math.dist(p, q); w.box(0, L, 45.1, 45.16, -.03, .03, 'black', 'flrtb', **K); w.box(0, L, 44.5, 44.55, -.02, .02, 'black', 'fb', **K); [w.box(x-.02, x+.02, 44.25, 45.35, -.02, .02, 'black', 'flr', dens=.3) for x in np.linspace(0, L, 10)]
    # roofs: blue-green metal pyramids on the corners, chimneys, a flat deck between
    lid(s, HO, HC+1.6)
    for x, y, a in ((P/2, P/2, 1), (LB-P/2, P/2, 1), (LB-P/2, LS-P/2, 1)): q = lambda i: box(x-P/2+i, x+P/2-i, y-P/2+i, y+P/2-i); hipped(s, q(.2), q(2.75), HC+1.8, HC+7.3, 'hroof', .6)
    [chimney(s, x, y, HC+1.6) for x, y in ((P+.2, 2.0), (M0-1.9, 2.4), (M1+1.9, 2.4), (LB-P-.2, 2.0), (P+2, LS-3.), (LB-P-2, LS-3.))]; flags(br, (3.55, P+4.45, LB-P-4.45, LB-3.55), 6.0); skirt(s, [D, A, B, C], 1.6, 'rstone')


# ------------------------------------------------------------------ Academy Building (13 South Fitzhugh)
_y = [(-1503.923, 248.35), (-1497.013, 223.855), (-1487.988, 226.174), (-1488.565, 228.805), (-1455.308, 237.994), (-1461.455, 260.852)]; YP = [_y[4], _y[5], _y[0], _y[1], _y[2], _y[3]]; YO = local(YP, YP[0], YP[1]); YB, YC, YM = 3.95, 15.95, 21.3
YL = math.dist(YP[0], YP[1]); YTOW = box(17.6, YL, 0, 6.1); BR, CS = 'abrick', 'acream'


def pointed(w, c, h, lo, hi, d=0., lite=True, k=1.45):
    """Flat-headed sash under a pointed stone hood with a carved panel."""
    glaze(w, c, h, lo, hi, 0, d, .28, 'trim', lite); z = hi+.16; w.box(c-h-.3, c+h+.3, hi, z, d, d+.07, CS, 'flrtb', **K); p = curve(c, z, h+.02, k, 4); fill(w, p, z, d+.02, CS); hood(w, p, curve(c, z, h+.32, k, 4), d+.09, d, CS); rosette(w, c, z+h*.52, h*.42, d+.02, CS); w.box(c-h-.12, c+h+.12, lo-.2, lo, d, d+.1, CS, 'flrtb', **K)


def stripes(w, a, b, zs, ops, d=0., h=.3):
    """Cream stone bands let into the brick, stopping at the windows."""
    for z in zs:
        x = a
        for p, q in sorted((c-r, c+r) for c, r, lo, hi in ops if lo < z+h and hi > z)+[(b, b)]:
            if p-x > .05: w.box(x, p, z, z+h, d, d+.035, CS, 'flrtb', **Q)
            x = max(x, q)


def cornice(w, a, b, z, m0=0, m1=0, d=0.):
    w.extrude(a, b, [(d, z-1.05), (d+.1, z-1.0), (d+.1, z-.75), (d+.02, z-.7), (d+.02, z-.38), (d+.5, z-.3), (d+.5, z-.12), (d+.66, z+.02), (d+.66, z+.12), (d-.4, z+.2)], CS, m0, m1, **K); n = max(1, round((b-a)/.62)); e = (b-a)/n; q = Wall(w.s, w.pt(0, 0, d), w.u)
    for i in range(n): c = a+(i+.5)*e; q.box(c-.11, c+.11, z-.72, z-.3, .02, .42, CS, 'flrb', **K); q.box(c-.08, c+.08, z-.95, z-.72, .1, .24, CS, 'flrb', **K)


def end_bay(w, a, b, d=0.):
    """The two tower-like ends of the front: a great pointed arch below, a pair, a pair under one arch, small windows above."""
    c = (a+b)/2; O = []; h = .52; k = 1.35; r = 2.0
    w.face(a, c-r, 0, 6.6, d, BR, **Q); w.face(c+r, b, 0, 6.6, d, BR, **Q); p = curve(c, 3.9, r, k, 7); over(w, p, 6.62, BR, d, .3, CS); w.side(c-r, 0, 3.9, d-.3, d, CS, True, **K); w.side(c+r, 0, 3.9, d-.3, d, CS, False, **K); o = d-.3; w.face(c-r, c+r, 0, .95, o, 'stucco', **K); w.face(c-r, c+r, 3.45, 3.9, o, CS, **K); fill(w, p, 3.9, o, CS); hood(w, p, curve(c, 3.9, r+.42, k, 7), d+.1, d, CS)
    for g in (-1, 1): x = c+g*.92; w.s.lite = False; sash(w, x-.7, x+.7, .95, 3.45, o+.1, (x-1.2, .2), True, float(sc.rng.choice([0, .3])), None, .07, 'trim'); light(w, x, 3.95, .62, 1.5, o+.08, 'trim'); hood(w, curve(x, 3.95, .64, 1.5, 4), curve(x, 3.95, .8, 1.5, 4), o+.12, o, CS); w.face(x-.7, x+.7, 0, .95, o+.06, 'pewter', **K)
    for x in (c-1.75, c, c+1.75): lathe(w.s, w.pt(x, 0, o+.16), [(.17, 0), (.17, .3), (.12, .42), (.12, 3.2), (.2, 3.5), (.2, 3.7)], CS, 9)
    rosette(w, c, 5.35, .36, o, CS); X = (c-1.45, c+1.45); lo, hi = 7.0, 9.3; cells(w, a, b, 6.6, 11., BR, [(x, .55, lo, hi, 0) for x in X], d, .28); [pointed(w, x, .55, lo, hi, d) for x in X]; O += [(x, .9, lo, hi+1.1) for x in X]
    lo, zs = 11.35, 13.1; X = (c-.75, c+.75); cells(w, a, b, 11., 16.1, BR, [(x, .5, lo, zs, 1.5) for x in X], d, .28)
    for x in X: glaze(w, x, .5, lo, zs, 1.5, d, .28, 'trim'); hood(w, curve(x, zs, .5, 1.5), curve(x, zs, .72, 1.5), d+.06, d, CS)
    p = curve(c, 13.3, 1.55, 1.4, 7); hood(w, p, curve(c, 13.3, 1.98, 1.4, 7), d+.12, d, CS); rosette(w, c, 14.45, .4, d+.0, CS); [lathe(w.s, w.pt(x, lo-.1, d+.08), [(.18, 0), (.12, .2), (.12, 1.65), (.2, 1.95)], CS, 8) for x in (c-1.5, c, c+1.5)]; w.box(c-1.8, c+1.8, lo-.3, lo-.1, d, d+.24, CS, 'flrtb', **K); O += [(c, 2.0, 11., 15.6)]
    stripes(w, a, b, (3.55, 5.95), [(c, r+.42, 0, 6.0)], d); stripes(w, a, b, (6.45,), [], d); stripes(w, a, b, (8.6, 10.75, 13.0), O, d); w.extrude(a, b, [(d, 15.75), (d+.12, 15.82), (d+.12, 16.05), (d, 16.12)], CS, 0, 0, **K); w.box(a, b, 0, .5, d, d+.1, CS, 'flrt', **K)


def slate_dormer(w, c, z, d, n=1, H=2.7):
    """Gabled stone dormer with one or two pointed windows and a green metal roof."""
    h = .42; W = .62*n+.18; X = [c+(i-(n-1)/2)*1.12 for i in range(n)]; zs = z+1.75; back = d-1.6; cells(w, c-W, c+W, z, z+H, CS, [(x, h, z+.45, zs, 1.5) for x in X], d, .22); [glaze(w, x, h, z+.45, zs, 1.5, d, .22, 'trim') for x in X]; w.box(c-W, c+W, z, z+H, back, d, CS, 'lr', **K); top = z+H+W*1.25; s = w.s; G = w.pt
    s.quad([G(c-W, z+H, d), G(c+W, z+H, d), G(c, top, d), G(c, top, d)], CS, **K); n > 1 and rosette(w, c, z+H+.32, .3, d, CS)
    for g in (-1, 1): x = c+g*(W+.22); y = z+H-.2; q = [G(x, y, d+.2), G(c, top+.22, d+.2), G(c, top+.22, back-.8), G(x, y, back)]; s.quad(q if g < 0 else q[::-1], 'copper', **K); f = [G(x, y, d+.2), G(c, top+.22, d+.2), G(c, top-.12, d+.2), G(x-g*.28, y, d+.2)]; s.quad(f if g > 0 else f[::-1], CS, **K); u = [G(x-g*.28, y, d+.2), G(c, top-.12, d+.2), G(c, top-.12, d), G(x-g*.28, y, d)]; s.quad(u if g > 0 else u[::-1], CS, **K); w.box(c+g*W-.14, c+g*W+.14, z+1.6, z+1.95, d, d+.22, CS, 'flrtb', **K)


def flank(w, a, b, cs, top=YC, d=0., m0=0, m1=0):
    z = 0.
    for i, (lo, hi, t) in enumerate(((1.0, 4.1, 6.0), (6.9, 9.3, 10.9), (11.7, 13.7, top-.9))): cells(w, a, b, z, t, BR, [(c, .5, lo, hi, 0) for c in cs], d, .28); [pointed(w, c, .5, lo, hi, d, k=1.4) for c in cs]; z = t
    stripes(w, a, b, (3.55, 5.75, 8.6, 10.6), [(c, .85, lo, hi+1.1) for c in cs for lo, hi in ((1.0, 4.1), (6.9, 9.3))], d); cornice(w, a, b, top, m0, m1, d); w.box(a, b, 0, .5, d, d+.1, CS, 'flrt', **K)


def tower_roof(s, P, z, mat='slates'):
    x0, y0, x1, y1 = P[0][0], P[0][1], P[2][0], P[2][1]; cx, cy = (x0+x1)/2, (y0+y1)/2; o = .45; T = box(cx-.35, cx+.35, cy-1.2, cy+1.2); hipped(s, box(x0-o, x1+o, y0-o, y1+o), T, z, z+7.4, mat); [tube(s, [(*a, z), (*b, z+7.4)], .09, 'pewter', 5) for a, b in zip(box(x0-o, x1+o, y0-o, y1+o), T)]; tube(s, [(cx, cy-1.25, z+7.4), (cx, cy+1.25, z+7.4)], .1, 'pewter', 5)


def academy(s):
    A, B, C, D, E, F = YO; L = YL; fr = edge(s, A, B, 0); X0, X1 = 6.3, 17.6; no = edge(s, B, C, 30); so = edge(s, F, A, 90); LN, LS_ = math.dist(B, C), math.dist(F, A); TB, TC = 6.1, 23.6
    end_bay(fr, 0, X0); end_bay(fr, X1, L); d = -.55; c = (X0+X1)/2
    # middle of the front
    g = [(7.35, .5), (9.6, .5), (14.95, .5), (16.75, .5)]; cells(fr, X0, X1, 0, 6.6, BR, [(x, h, 1.0, 4.1, 0) for x, h in g], d, .28); [pointed(fr, x, h, 1.0, 4.1, d, False, 1.4) for x, h in g]
    m = [(x, .5) for x in (7.3, 9.3, 11.2, 12.85, 14.8, 16.65)]; cells(fr, X0, X1, 6.6, 11., BR, [(x, h, 7.0, 9.3, 0) for x, h in m], d, .28); [pointed(fr, x, h, 7.0, 9.3, d, k=1.4) for x, h in m]
    G3 = [(7.15, 8.45, 9.75), (11.35, 12.65), (14.25, 15.5, 16.75)]; q = [x for t in G3 for x in t]; cells(fr, X0, X1, 11., YC-.95, BR, [(x, .44, 11.3, 13.0, 1.4) for x in q], d, .28)
    for x in q: glaze(fr, x, .44, 11.3, 13.0, 1.4, d, .28, 'trim'); hood(fr, curve(x, 13.0, .45, 1.4), curve(x, 13.0, .86, 1.4), d+.1, d, CS)
    for t in G3: [lathe(s, fr.pt(x, 11.2, d+.08), [(.18, 0), (.12, .2), (.12, 1.6), (.2, 1.85)], CS, 8) for x in [t[0]-.65]+[(a+b)/2 for a, b in zip(t, t[1:])]+[t[-1]+.65]]; fr.box(t[0]-.9, t[-1]+.9, 10.98, 11.2, d, d+.24, CS, 'flrtb', **K)
    stripes(fr, X0, X1, (3.55, 6.25), [(x, .85, 1.0, 5.3) for x, h in g]+[(c, 2.4, 0, 7.8)], d); stripes(fr, X0, X1, (8.6, 10.65), [(x, .85, 7.0, 10.4) for x, h in m], d); cornice(fr, X0, X1, YC, 0, 0, d); fr.box(X0, X1, 0, .5, d, d+.1, CS, 'flrt', **K); [fr.side(x, 0, 23. if r is False else 19., d, 0, BR, r, **Q) for x, r in ((X0, True), (X1, False))]
    dz = d-.35; fr.extrude(X0, X1, [(dz+.2, YC+.1), (dz, YC+.5), (dz-.75, YM-.35)], 'slates', 0, 0, **K); fr.extrude(X0, X1, [(dz-.75, YM-.4), (dz-.45, YM-.3), (dz-.4, YM), (dz-1.6, YM+.12)], CS, 0, 0, **K); slate_dormer(fr, 8.5, YC+.35, d+.05); slate_dormer(fr, c, YC+.35, d+.2, 2, 2.9); slate_dormer(fr, 15.4, YC+.35, d+.05)
    # stone porch with a steep gable
    D0 = d+2.1; W = 2.15; w = Wall(s, fr.pt(c-W, 0, D0), fr.u, 3.); cells(w, 0, 2*W, 0, 4.4, CS, [(W, 1.2, .55, 3.7, 0)], dep=.5); w.s.quad([w.pt(-.0, 4.4), w.pt(2*W, 4.4), w.pt(W, 7.7), w.pt(W, 7.7)], CS, uv=[(0, 0), (4.3, 0), (2.15, 3.3), (2.15, 3.3)], **K); ring(w, W, 5.15, .4, .66, .1, 0, CS, n=16); ring(w, W, 5.15, .01, .4, .02, 0, 'dark', n=16); fr.box(c-W, c+W, 0, 4.4, d, D0, CS, 'lr', **K)
    for g_ in (-1, 1): x = W+g_*(W+.3); v = [w.pt(x, 4.0, .2), w.pt(W, 8.05, .2), w.pt(W, 8.05, -2.1), w.pt(x, 4.0, -2.1)]; s.quad(v if g_ < 0 else v[::-1], 'slates', **K); f = [w.pt(x, 4.0, .2), w.pt(W, 8.05, .2), w.pt(W, 7.5, .2), w.pt(x-g_*.4, 4.0, .2)]; s.quad(f if g_ > 0 else f[::-1], CS, **K); u = [w.pt(x-g_*.4, 4.0, .2), w.pt(W, 7.5, .2), w.pt(W, 7.5, 0), w.pt(x-g_*.4, 4.0, 0)]; s.quad(u if g_ > 0 else u[::-1], CS, **K); a = W+g_*1.62; w.box(a-.5, a+.5, 0, .9, 0, .3, CS, 'flrt', **K); lathe(s, w.pt(W+g_*1.32, .9, .12), [(.16, 0), (.12, .15), (.12, 2.2), (.2, 2.55)], CS, 9); w.box(W+g_*1.32-.24, W+g_*1.32+.24, 3.45, 3.7, 0, .3, CS, 'flrtb', **K)
    fr.box(c-1.2, c+1.2, .55, 3.7, d+.02, d+.05, 'black', 'f', **K); [fixed(fr, x, x+1.15, .57, 2.9, d+.12, 'trim', (c-1.2, .5), 2, True, .13) for x in (c-1.15, c)]; fixed(fr, c-1.15, c+1.15, 2.9, 3.68, d+.12, 'trim', (c-1.2, .5), 2, True, .08); fr.box(c-1.2, c+1.2, 0, .55, d, D0+.3, 'granite', 'flrt', **K); fr.box(c-1.4, c+1.4, 0, .27, d, D0+.75, 'granite', 'flrt', **K); tube(s, [fr.pt(c-1.0, .3, D0+1.0), fr.pt(c-1.0, 1.1, D0+1.0), fr.pt(c-1.0, 1.5, D0+.2)], .025, 'steel', 5); tube(s, [fr.pt(c+1.0, .3, D0+1.0), fr.pt(c+1.0, 1.1, D0+1.0), fr.pt(c+1.0, 1.5, D0+.2)], .025, 'steel', 5)
    # south end: gable, three small windows, a roundel, the steep slate roof running back
    c = X0/2; ap = 26.2; sh = 19.4; X = (c-1.25, c, c+1.25); cells(fr, 0, X0, 16.1, sh, BR, [(x, .36, 16.7, 18.5, 0) for x in X], 0, .25); [pointed(fr, x, .36, 16.7, 18.5, 0, k=1.4) for x in X]; n = 6; f = lambda t: (sh+(ap-sh)*t); s.quad([fr.pt(0, sh), fr.pt(X0, sh), fr.pt(c, ap), fr.pt(c, ap)], BR, uv=[(0, sh), (X0, sh), (c, ap), (c, ap)], **K); rosette(fr, c, 21.5, .78, .02, CS); e = X0/2*(1-(20.2-sh)/(ap-sh)); fr.box(c-e, c+e, 20.1, 20.35, 0, .04, CS, 'flrtb', **K); back = -12.0
    for g_ in (-1, 1):
        x = c+g_*(X0/2+.4); y = sh-.55; q = [fr.pt(x, y, .35), fr.pt(c, ap+.45, .35), fr.pt(c, ap+.45, back), fr.pt(x, y, back)]; q = [q[3], q[0], q[1], q[2]]; s.quad(q if g_ < 0 else [q[1], q[0], q[3], q[2]], 'slates', **K); f = [fr.pt(x, y, .35), fr.pt(c, ap+.45, .35), fr.pt(c, ap-.2, .35), fr.pt(x-g_*.5, y, .35)]; s.quad(f if g_ > 0 else f[::-1], CS, **K); u = [fr.pt(x-g_*.5, y, .35), fr.pt(c, ap-.2, .35), fr.pt(c, ap-.2, 0), fr.pt(x-g_*.5, y, 0)]; s.quad(u if g_ > 0 else u[::-1], CS, **K); a = c+g_*(X0/2+.05); fr.box(a-.42, a+.42, sh-1.1, sh-.4, 0, .4, CS, 'flrtb', **K)
    s.quad([fr.pt(X0, sh, back), fr.pt(0, sh, back), fr.pt(c, ap, back), fr.pt(c, ap, back)], BR, **Q); w = Wall(s, fr.pt(X0, 0, back), -fr.u); w.face(0, X0, YC, sh, 0, BR, **Q); fr.side(X0, YC, sh, back, 0, BR, True, **Q)
    # sides: the deep end pavilion, then the lower wing with its slate roof
    a = LS_-12.0; flank(so, a, LS_, [a+2.3, a+6.0, a+9.7], YC+.0, 0, 0, 0); so.face(a, LS_, YC-.05, sh, 0, BR, **Q); cornice(so, a, LS_, sh-.1, 0, 0); so.side(a, YC, sh, -6.3, 0, BR, False, **Q)
    flank(so, 0, a, [1.9+i*(a-3.8)/6 for i in range(7)], YC, -.02, 0, 0); flank(no, TB, LN, [TB+2.2+i*(LN-TB-4.4)/9 for i in range(10)], YC, 0, 0, 1)
    ins = [(X0, .9), (X1, .9), (B[0]-.2, .9), (C[0]-.9, C[1]-.9), (D[0]+.9, D[1]-.9)]
    for w, a0, b0, n0 in ((so, 0, a, 4), (no, TB, LN, 5)): w.extrude(a0, b0, [(-.2, YC+.1), (-.35, YC+.5), (-1.15, YM-.35)], 'slates', 0, 1 if w is no else 0, **K); w.extrude(a0, b0, [(-1.15, YM-.4), (-.9, YM-.3), (-.85, YM), (-2., YM+.12)], CS, 0, 1 if w is no else 0, **K); [slate_dormer(w, a0+(i+.5)*(b0-a0)/n0, YC+.35, -.2) for i in range(n0)]
    [rear(s, p, q, YM-.2, BR, 6+i, fh=4.6) for i, (p, q) in enumerate(((C, D), (D, E), (E, F)))]
    R = [(X0, 1.7), (B[0]-1.6, 1.7), (B[0]-1.6, 6.), (C[0]-1.6, C[1]-.3), (D[0]+.3, D[1]-.3), (E[0]+.3, E[1]), (F[0]+1.6, F[1]+.3), (1.6, 12.), (X0, 12.)]; [s.quad([(*t[0], YM+.1), (*t[1], YM+.1), (*t[2], YM+.1), (*t[2], YM+.1)], 'roof', dens=.6) for t in triangles(R)]
    # north end: the square tower with its tall slate cap; a second one stands at the back
    for j, (p, q) in enumerate((((X1, 0), (L, 0)), ((L, 0), (L, TB)), ((L, TB), (X1, TB)), ((X1, TB), (X1, 0)))):
        w = edge(s, p, q, 140+j*9); l = math.dist(p, q); c = l/2
        if j == 1: flank(w, 0, l, [c-1.3, c+1.3], YC); w.face(0, l, YC-.1, 16.12, 0, BR, **Q)
        cells(w, 0, l, 16.1, TC-1.0, BR, [(x, .42, 17.2, 20.6, 0) for x in (c-1.05, c+1.05)], 0, .3)
        for x in (c-1.05, c+1.05): glaze(w, x, .42, 17.2, 20.6, 0, 0, .3, 'trim'); w.box(x-.55, x+.55, 20.6, 21.5, 0, .07, CS, 'flrtb', **K); rosette(w, x, 21.05, .28, .07, CS); w.box(x-.55, x+.55, 17.0, 17.2, 0, .1, CS, 'flrtb', **K)
        cornice(w, 0, l, TC, 1, 1); d_ = -.25; j in (0, 1) and slate_dormer(w, c, TC+.1, d_, 2, 2.4)
        if j in (1, 3): [s.quad([w.pt(c+o-.75, TC+1.0, -.05), w.pt(c+o+.75, TC+1.0, -.05), w.pt(c+o, TC+3.6, -.9), w.pt(c+o, TC+3.6, -.9)], 'wood', dens=.1) for o in ((-1.6, 1.6) if j == 3 else ())]
    tower_roof(s, YTOW, TC+.12); P = box(14., 19., 36., 41.); prism(s, P, YM, 24.6, BR, .15, None); [cornice(edge(s, p, q), 0, 5., 25.2, 1, 1) for p, q in zip(P, P[1:]+P[:1])]; tower_roof(s, P, 25.3); skirt(s, [F, A, B, C], 1.6, CS)


if __name__ == '__main__':
    print(EO, CO, XO, HO, HWING, YO, sep='\n')
    for f in (monroe, county, cityhall, academy):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
