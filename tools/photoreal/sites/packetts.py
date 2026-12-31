"""Packett's Landing, 11 South Main Street, Fairport: shops and offices beside the Erie Canal, 1982-83. Grey boards, white galleries and a mansard full of dormers.

South side, corner pavilion, east end and the canal side follow three photographs from the air and one from the walk (looked at only). The ends on South Main Street
were not in any of them: they repeat the east end and are estimates, as are the canal windows of the north wing. Outline: OpenStreetMap; height: LiDAR.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
from scene import Wall, tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, flat_roof
from village import frame_of, walk, clap, cut, pane, door

P0, P1 = (12368.733, -6169.714), (12414.82, -6171.001); BASE = -12.; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
SD, SL, WH, BR, RF, AW, BL, SG, GD, DK = ('packetts_'+n for n in ('siding', 'line', 'white', 'brick', 'roof', 'awning', 'ribbon', 'sign', 'gold', 'dark'))
F = 6.3; z = lambda v: F+v; EV, BK_, RG = z(6.6), z(8.8), z(12.1); L = 60.; D = 14.45; YB = 2.5       # eaves, break of the mansard, ridge; bar length and depth; wall behind the gallery
N0, N1, NX0, NX1 = 22.1, 36.4, .36, 24.8


def boards(w, a, b, z0, z1, ops=(), top=None): clap(w, a, b, z0, z1, SD, SL, ops, 0, .19, top)


def win(w, a, b, lo, hi, n=1, d=0., kind=0):
    pane(w, a, b, lo, hi, WH, d-.06, .06, n, kind, None)
    for q in ((a-.12, a, lo-.12, hi+.14), (b, b+.12, lo-.12, hi+.14), (a, b, hi, hi+.14), (a, b, lo-.12, lo)): w.box(*q, d-.07, d+.045, WH, 'flrtb', **K)


def rail(s, p, q, zz, h=1.05):
    """White railing with square balusters."""
    w = edge(s, p, q); L_ = math.dist(p, q); v = edge(s, q, p)
    for a, b, t in ((h-.09, h, .05), (.1, .17, .03)): w.box(0, L_, zz+a, zz+b, -t, t, WH, 'ftb', dens=.1); v.face(0, L_, zz+a, zz+b, t, WH, dens=.1)
    n = max(1, round(L_/.17))
    for i in range(n): u = (i+.5)*L_/n; w.box(u-.02, u+.02, zz+.17, zz+h-.09, -.02, .02, WH, 'flr', dens=.06); v.face(L_-u-.02, L_-u+.02, zz+.17, zz+h-.09, .02, WH, dens=.06)


def post(s, x, y, z0, z1, h=.21):
    prism(s, box(x-h, x+h, y-h, y+h), z0, z1, WH, .1, WH)
    for a, b, k in ((z0, z0+.3, .05), (z1-.42, z1-.34, .04), (z1-.12, z1, .07)): prism(s, box(x-h-k, x+h+k, y-h-k, y+h+k), a, b, WH, .1, WH)


def dormer(s, w, c, h=.72):
    """White dormer with a two-light window and a small gable, standing in the steep part of the roof. w lies in the plane of the eaves."""
    y0, y1 = EV+.25, EV+1.75; d = -.12; X = Wall(s, w.pt(0, 0, d), w.u); b = h+.13; cut(X, c-b, c+b, y0-.1, y1+.12, [(c-h, c+h, y0+.12, y1)], WH, .08); pane(X, c-h, c+h, y0+.12, y1, WH, -.05, .06, 2, 0, None)
    for g in (-1, 1): X.side(c+g*b, y0-.1, y1+.12, -1.5, 0, WH, g > 0, **K)
    t = y1+.12; r = .5; q = [X.pt(c-b, t, 0), X.pt(c+b, t, 0), X.pt(c, t+r, 0)]; s.quad([*q, q[2]], WH, **K)
    for g in (-1, 1):
        q = [X.pt(c+g*(b+.16), t-.02, .14), X.pt(c, t+r+.1, .14), X.pt(c, t+r+.1, -3.2), X.pt(c+g*(b+.16), t-.02, -1.7)]; up(s, q, RF, dens=.12); u_ = [v-np.array([0, 0, .11]) for v in q]; [s.quad(v, WH, dens=.12) for v in (u_, u_[::-1])]; e = [X.pt(c+g*(b+.16), t-.14, .14), X.pt(c, t+r-.02, .14), X.pt(c, t+r+.1, .14), X.pt(c+g*(b+.16), t-.02, .14)]; s.quad(e if g < 0 else [e[1], e[0], e[3], e[2]], WH, **K)


def roof(s, p, q, inn, m=(0, 0), top=True):
    """Steep lower slope over a wall p-q with the gutter; inn = (steep, upper) runs inward. m pulls the upper edges in at the ends (hips)."""
    w = edge(s, p, q); l = math.dist(p, q); a, b = -.3, .75; o = .35
    P = lambda u, zz, d: w.pt(u, zz, d); s.quad([P(-o*m[0], EV, o), P(l+o*m[1], EV, o), P(l-b*m[1], BK_, -b), P(b*m[0], BK_, -b)], RF, uv=[(0, 0), (l, 0), (l, 2.5), (0, 2.5)], dens=.07)
    w.box(-o*m[0], l+o*m[1], EV-.22, EV+.02, -.05, o, WH, 'flrb', **K); w.box(-o*m[0], l+o*m[1], EV-.02, EV+.1, o-.02, o+.1, WH, 'flrtb', **K); return w


def ridge(s, y0, y1, x0, x1, zr=None):
    """Upper roof of a bar running east-west, from break line to ridge."""
    c = (y0+y1)/2; zr = zr or RG; up(s, [(x0, y0+.75, BK_), (x1, y0+.75, BK_), (x1, c, zr), (x0, c, zr)], RF, uv=[(x0, 0), (x1, 0), (x1, c-y0), (x0, c-y0)], dens=.07); up(s, [(x1, y1-.75, BK_), (x0, y1-.75, BK_), (x0, c, zr), (x1, c, zr)], RF, uv=[(x1, 0), (x0, 0), (x0, c-y0), (x1, c-y0)], dens=.07); return c


def gable(s, p, q, zr, ground, wins, balc=None, u0=60):
    """Gable end: brick ground floor, white band, grey boards, arched vent. The outline follows steep and shallow roof slopes."""
    w = edge(s, p, q, u0); l = math.dist(p, q); c = l/2; bb = z(3.25); lowops = [(a, b, y0, y1) for a, b, y0, y1, _ in ground]; cut(w, 0, l, 0, bb, lowops, BR, .12); [win(w, *g[:4], g[4], 0) for g in ground]
    w.box(0, l, bb, bb+.28, 0, .06, WH, 'flrtb', **K); ops = [g[:4] for g in wins]; boards(w, 0, l, bb+.28, EV, ops); k = lambda y: .75*(y-EV)/(BK_-EV) if y < BK_ else .75+(c-.75)*(y-BK_)/(zr-BK_); boards(w, 0, l, EV, zr, ops, lambda y: (k(y), l-k(y))); [win(w, *g) for g in wins]
    for u in (.08, l-.08): w.box(u-.08, u+.08, bb+.28, EV, 0, .05, WH, 'flr', **K)
    pts = [(-.02, EV-.1), (.73, BK_), (c, zr)]                                       # white rake boards
    for g in (0, 1):
        f = lambda u: l-u if g else u
        for (a, ya), (b, yb) in zip(pts, pts[1:]):
            q4 = [w.pt(f(a), ya-.24, .07), w.pt(f(b), yb-.24, .07), w.pt(f(b), yb+.04, .07), w.pt(f(a), ya+.04, .07)]; s.quad(q4[::-1] if g else q4, WH, **K); q4 = [w.pt(f(a), ya+.04, .3), w.pt(f(b), yb+.04, .3), w.pt(f(b), yb+.04, -.4), w.pt(f(a), ya+.04, -.4)]; up(s, q4, RF, dens=.12); q4 = [w.pt(f(a), ya-.16, .3), w.pt(f(b), yb-.16, .3), w.pt(f(b), yb+.05, .3), w.pt(f(a), ya+.05, .3)]; s.quad(q4[::-1] if g else q4, WH, **K); q4 = [w.pt(f(a), ya-.16, .3), w.pt(f(a), ya-.16, 0), w.pt(f(b), yb-.16, 0), w.pt(f(b), yb-.16, .3)]; [s.quad(v, WH, dens=.12) for v in (q4, q4[::-1])]
    y = zr-1.75; w.box(c-.3, c+.3, y-.45, y+.35, 0, .05, WH, 'flrb', **K); n = 8; P = [(c+.3*math.cos(math.pi*i/n), y+.35+.3*math.sin(math.pi*i/n)) for i in range(n+1)]; [s.quad([w.pt(c, y+.35, .05), w.pt(*a, .05), w.pt(*b, .05), w.pt(*b, .05)], WH, **K) for a, b in zip(P, P[1:])]; [w.box(c-.22, c+.22, y-.36+i*.13, y-.32+i*.13, .05, .07, DK, 'f', dens=.2) for i in range(6)]
    if balc:
        a, b, y = balc; w.box(a, b, y-.32, y, 0, 1.3, WH, 'flrtb', **K); q4 = [tuple(w.pt(u, 0, d)[:2]) for u, d in ((a+.05, 1.25), (b-.05, 1.25), (a+.05, .05), (b-.05, .05))]; rail(s, q4[0], q4[1], y); rail(s, q4[2], q4[0], y); rail(s, q4[1], q4[3], y); [w.box(u-.06, u+.06, y-1.0, y-.32, 0, .5, WH, 'flrb', **K) for u in (a+.3, b-.3)]
    return w


def shops(s):
    """South side: two storeys of shopfronts behind a white gallery, eleven bays with a dormer over each."""
    X = 46.1; n = 11; e = X/n; w = edge(s, (0, YB), (X+6, YB), 0); g2 = z(3.35); LW = X+6
    for k, y0 in enumerate((F, g2)):
        ops = []
        for i in range(n): u = i*e; ops += [(u+.55, u+2.35, y0+.75, y0+2.45), (u+2.75, u+3.7, y0+.02, y0+2.15)] if i % 2 else [(u+.5, u+1.45, y0+.02, y0+2.15), (u+1.85, u+3.65, y0+.75, y0+2.45)]
        lo, hi = (0, g2) if k == 0 else (g2, EV); cut(w, 0, LW, lo, hi, ops, 'packetts_plaster', .1)
        for a, b, p, q in ops:
            if b-a > 1.2: win(w, a, b, p, q, 2, 0, 2)
            else: door(w, a, b, p, q, WH if (int(a) % 3) else DK, -.05, .15); [w.box(*v, -.06, .045, WH, 'flrt', **K) for v in ((a-.12, a, p, q+.14), (b, b+.12, p, q+.14), (a, b, q, q+.14))]
        for i in range(n+1): w.box(i*e-.12, i*e+.12, lo, hi, 0, .06, WH, 'flr', **K)
        w.box(0, LW, hi-.55, hi-.32, 0, .05, WH, 'flrtb', **K)
    f = edge(s, (0, 0), (X, 0)); f.box(0, X, z(2.6), g2+.02, -.25, .12, WH, 'flrtb', **K); b_ = edge(s, (X, .25), (0, .25)); b_.face(0, X, z(2.6), g2, 0, WH, **K); s.quad([(0, .1, g2+.02), (X, .1, g2+.02), (X, YB, g2+.02), (0, YB, g2+.02)], 'concrete', dens=.12); s.quad([(0, YB, z(2.95)), (X, YB, z(2.95)), (X, .1, z(2.95)), (0, .1, z(2.95))], WH, dens=.12)
    s.quad([(0, YB, EV-.25), (X, YB, EV-.25), (X, -.1, EV-.25), (0, -.1, EV-.25)], WH, dens=.12); f.box(0, X, EV-.75, EV-.2, -.2, .1, WH, 'flrb', **K); edge(s, (X, .2), (0, .2)).face(0, X, EV-.75, EV-.2, 0, WH, **K); s.quad([(0, -.3, F+.02), (X, -.3, F+.02), (X, YB, F+.02), (0, YB, F+.02)], 'concrete', dens=.1); f.face(0, X, 0, F+.02, .3, 'concrete', **K)
    for i in range(n+1): post(s, i*e if i else .22, .05, 0, EV-.75)
    for i in range(n): rail(s, (i*e+.22, .05), ((i+1)*e-.22, .05), g2+.02); (i not in (3, 8)) and rail(s, (i*e+.22, .05), ((i+1)*e-.22, .05), F+.02, .95)
    v = edge(s, (.02, 0), (.02, YB)); [v.face(0, YB, a, b, 0, m_, **K) for a, b, m_ in ((0, z(2.95), BR), (g2, EV-.2, SD))]
    for i, id, wd in ((2, 'china', 2.2), (7, 'mccm', 3.2)): u = (i+.5)*e; f.box(u-wd/2, u+wd/2, z(2.68), z(3.27), .12, .17, GD, 'flrtb', **K); f.sign(id, u, z(2.97), .175, wd*.94, .5)
    r = roof(s, (0, 0), (X, 0), .75); [dormer(s, r, (i+.5)*e) for i in range(n)]
    for u0, u1 in ((.3, 4.), (33.8, 37.4)):                                            # two canvas roofs over the ways up
        up(s, [f.pt(u0, EV-.9, 2.2), f.pt(u1, EV-.9, 2.2), f.pt(u1, EV-.1, .4), f.pt(u0, EV-.1, .4)], AW, dens=.12); s.quad([f.pt(u0, EV-.12, .4), f.pt(u1, EV-.12, .4), f.pt(u1, EV-.92, 2.2), f.pt(u0, EV-.92, 2.2)], AW, dens=.12); f.box(u0, u1, EV-1.12, EV-.9, 2.15, 2.2, AW, 'flrb', **K); [post(s, *f.pt(u, 0, 2.1)[:2], 0, EV-1.1, .13) for u in (u0+.15, u1-.15)]


PV = [(46.1, 0), (46.1, -2.3), (48.6, -4.6), (55.2, -4.6), (57.7, -2.05)]


def pavilion(s):
    """Open corner porch two storeys high: white posts, lettered band, a tent of roof with dormers, stairs up to the gallery."""
    n = len(PV); lo = EV-.95; c = (52., 6.2); T = lambda v, k: (c[0]+(v[0]-c[0])*k, c[1]+(v[1]-c[1])*k)
    for i in range(n-1):
        p, q = PV[i], PV[i+1]; w = edge(s, p, q); l = math.dist(p, q); w.box(0, l, lo, EV-.2, -.3, 0, WH, 'fb', **K); edge(s, q, p).face(0, l, lo, EV-.2, .3, WH, **K); w.box(0, l, lo+.02, lo+.12, 0, .06, WH, 'ftb', **K); w.box(0, l, EV-.22, EV+.08, 0, .38, WH, 'fb', **K)
        a, b = T(p, 1.035), T(q, 1.035); a2, b2 = T(p, .92), T(q, .92); s.quad([(*a, EV), (*b, EV), (*b2, BK_), (*a2, BK_)], RF, uv=[(0, 0), (l, 0), (l, 2.4), (0, 2.4)], dens=.08); q3 = [(*a2, BK_), (*b2, BK_), (*c, RG+.03)]; s.quad([*q3, q3[2]], RF, uv=[(0, 0), (l, 0), (l/2, 6), (l/2, 6)], dens=.08)
        if i in (1, 2): dormer(s, w, l/2, .85)
        if i == 2: w.box(l/2-1.7, l/2+1.7, lo+.1, EV-.26, 0, .07, SG, 'flrtb', **K); w.sign('name', l/2, (lo+EV-.16)/2, .075, 3.1, .5)
    for a, b in ((PV[0], PV[-1]),): s.quad([(*PV[1], lo+.3), (*PV[0], lo+.3), (*PV[4], lo+.3), (*PV[3], lo+.3)], WH, dens=.15); s.quad([(*PV[2], lo+.3), (*PV[1], lo+.3), (*PV[3], lo+.3), (*PV[3], lo+.3)], WH, dens=.15); s.quad([(46.1, 0, lo+.3), (46.1, YB, lo+.3), (57.7, YB, lo+.3), (57.7, -2.05, lo+.3)], WH, dens=.15)
    for x, y in PV[1:4]+[(57.5, -1.85), (51.9, -4.4)]: post(s, x+(c[0]-x)*.03, y+(c[1]-y)*.03, 0, lo, .23)
    fl = [*PV[1:], (57.7, YB), (46.1, YB)]; flat_roof(s, fl, F+.02, 'concrete'); [edge(s, p, q).face(0, math.dist(p, q), 0, F+.02, 0, 'concrete', **K) for p, q in zip(PV[1:], PV[2:])]
    w = edge(s, (52.1, YB-.02), (L, YB-.02), 30); w.face(0, 5.6, 0, EV-.6, 0, BR, **Q); v = edge(s, (57.7, -2.05), (57.7, YB)); e = edge(s, (57.7, YB), (57.7, -2.05)); e.face(0, YB+2.05, 0, EV-.2, 0, BR, **Q)
    # stair along the brick wall up to the gallery level
    m = 20; g2 = z(3.35); r = (g2-F)/m; x0, x1 = 55.9, 57.5; y0 = -2.2
    for i in range(m):
        a = 55.6-i*.29; zz = F+(i+1)*r; prism(s, box(a-.29, a, .75, YB-.05), zz-.16, zz+.02, 'concrete', .12, 'concrete')
    for y in (.75, YB-.08): tube(s, [(55.6, y, F+1.0), (49.8, y, g2+1.)], .035, WH, 5); [tube(s, [(55.6-i*.29, y, F+i*r+.1), (55.6-i*.29, y, F+i*r+1.05)], .02, WH, 4) for i in range(0, m+1)]
    s.quad([(46.1, .1, g2+.02), (49.85, .1, g2+.02), (49.85, YB, g2+.02), (46.1, YB, g2+.02)], 'concrete', dens=.12); s.quad([(46.1, YB, g2-.2), (49.85, YB, g2-.2), (49.85, .1, g2-.2), (46.1, .1, g2-.2)], WH, dens=.12); edge(s, (46.1, .1), (49.85, .1)).face(0, 3.75, g2-.2, g2+.02, 0, WH, **K); rail(s, (46.3, .1), (49.8, .1), g2)


def bar(s):
    # east end, measured from the air
    w = gable(s, (L, -2.05), (L, D), RG, [(4.6, 5.9, z(1.1), z(2.1), 2), (11.6, 12.9, z(1.1), z(2.1), 2)], [(7.1, 9.6, z(4.3), z(5.5), 3), (3.6, 4.7, z(7.0), z(8.1), 2), (7.2, 9.4, z(6.75), z(8.75), 2), (11.4, 12.5, z(7.0), z(8.1), 2)], (6.6, 10., z(6.6)))
    f = edge(s, (57.7, -2.05), (L, -2.05)); f.face(0, 2.3, 0, z(3.25), 0, BR, **Q); f.box(0, 2.3, z(3.25), z(3.53), 0, .05, WH, 'flrtb', **K); boards(f, 0, 2.3, z(3.53), EV-.2)
    r = roof(s, (57.0, -2.05), (L, -2.05), .75); c = ridge(s, -2.05, D, 44., L); ridge(s, 0, D, 0, 46.)
    # Main Street end: an estimate after the east end
    gable(s, (0, D), (0, 0), RG, [(1.6, 4.4, z(1.7), z(3.0), 3), (6.2, 9.4, z(1.7), z(3.0), 3)], [(1.8, 4.2, z(4.1), z(5.6), 2), (5.6, 8.8, z(4.1), z(5.6), 3), (10.0, 12., z(4.1), z(5.6), 2), (5.9, 8.5, z(7.0), z(8.5), 2)], None, 120).sign('number', 11.1, z(2.6), .02, .9, .5)
    # canal side of the bar and of the block behind it
    for p, q, us, dm in (((L, D), (46., D), (2.4, 6.6, 10.8), 3), ((46., D), (46., 23.1), (2.6, 6.2), 2), ((46., 23.1), (NX1, 23.1), (3., 8., 13., 18.), 3), ((NX0+4.5, N0), (4.8, D), (2., 5.4), 0)):
        w = edge(s, p, q, 160); l = math.dist(p, q); lows = [(u-.6, u+.6, z(.9), z(2.3)) for u in us]; ups = [(u-.7, u+.7, z(4.2), z(5.5)) for u in us]; boards(w, 0, l, 0, z(3.1), lows); w.box(0, l, z(3.1), z(3.38), 0, .05, WH, 'flrtb', **K); boards(w, 0, l, z(3.38), EV-.2, ups); [win(w, *o, 2) for o in lows+ups]; [w.box(u-.08, u+.08, 0, EV-.2, 0, .05, WH, 'flr', **K) for u in (.08, l-.08)]
        r = roof(s, p, q, .75, {3: (0, -1) if p[0] == L else (1, 0), 2: (-1, 1), 0: (0, 0)}[dm]); [dormer(s, r, l*(i+.5)/dm) for i in range(dm)]
    flat_roof(s, [(4.8, 13.), (45.3, 13.), (45.3, 22.4), (4.8, 22.4)], BK_, 'gravel'); prism(s, box(12, 37, 17.2, 19.2), BK_, z(10.1), BL, .08, BL); [prism(s, box(x-.9, x+.9, 15.4, 16.6), BK_, z(9.9), 'steel', .1, 'steel') for x in (15, 22, 30)]


def north(s):
    """North wing by the lift bridge."""
    zr = z(12.4); g = [(1.4, 3.9, z(.2), z(1.9), 2), (9.6, 12.8, z(.2), z(1.9), 2)]
    w = gable(s, (NX1, N0), (NX1, N1), zr, g, [(4.6, 9.8, z(4.2), z(5.3), 5), (2.4, 3.6, z(7.0), z(8.1), 2), (5.4, 8.9, z(6.8), z(8.7), 3), (10.7, 11.9, z(7.0), z(8.1), 2)], (5.3, 9., z(6.6)), 200); door(w, 6.7, 7.6, z(-.6), z(1.5), WH, .03, .2)
    gable(s, (NX0, N1), (NX0, N0), zr, [(1.8, 4.6, z(1.5), z(2.95), 3), (9.6, 12.4, z(1.5), z(2.95), 3)], [(1.8, 4.2, z(4.1), z(5.6), 2), (5.6, 8.7, z(4.1), z(5.6), 3), (10.1, 12.4, z(4.1), z(5.6), 2), (5.9, 8.4, z(7.0), z(8.5), 2)], None, 240)
    w = edge(s, (NX1, N1), (NX0, N1), 280); l = NX1-NX0; us = [l*(i+.5)/6 for i in range(6)]; lows = [(u-1., u+1., z(.6), z(2.4)) for u in us]; ups = [(u-1., u+1., z(4.1), z(5.6)) for u in us]; cut(w, 0, l, 0, z(3.25), lows, BR, .12); w.box(0, l, z(3.25), z(3.53), 0, .06, WH, 'flrtb', **K); boards(w, 0, l, z(3.53), EV-.2, ups); [win(w, *o, 2) for o in lows+ups]; r = roof(s, (NX1, N1), (NX0, N1), .75); [dormer(s, r, u) for u in us]
    v = edge(s, (NX0, N0), (4.8, N0), 300); v.face(0, 4.44, 0, z(3.25), 0, BR, **Q); boards(v, 0, 4.44, z(3.25), EV-.2); roof(s, (NX0, N0), (NX1, N0), .75); ridge(s, N0, N1, NX0, NX1, zr)


def signpost(s):
    x, y = 44., -4.4; g = G(x, y); [prism(s, box(x+d-.07, x+d+.07, y-.07, y+.07), g-.1, g+1.3, 'packetts_wood', .1, 'packetts_wood') for d in (-.6, .6)]; w = edge(s, (x-1.0, y-.1), (x+1.0, y-.1)); w.box(0, 2., g+.75, g+2.25, -.2, 0, SG, 'flrtb', **K); edge(s, (x+1., y+.1), (x-1., y+.1)).face(0, 2., g+.75, g+2.25, 0, SG, **K); w.sign('board', 1., g+1.5, .006, 1.8, 1.2)
    for i in range(9): x = 3.+i*4.19; y = -2.3; [sl.bush(s, x+k, y+o, G(x+k, y+o)-.1, r, h, sl.GREEN, 5100+i*3+n, 150) for n, (k, o, r, h) in enumerate(((-.8, 0, .62, 1.05), (.5, -.25, .5, .8)))]


def build(s): shops(s); pavilion(s); bar(s); north(s); signpost(s)


PAVE = 1
TINT = {SD: '6b665d', SL: '4e4a43', WH: 'd6d5cf', BR: '7a4535', RF: '4a443c', AW: 'a89c82', BL: '4d7f93', SG: '3b1e1a', GD: 'c9b586', DK: '3a3a3c', 'packetts_plaster': '736c61', 'packetts_wood': '8a6a45', 'packetts_hedge': '2f3c1d'}
PAINT = {BR: ('common', 4.2, .9, .7)}
ROUGH = {RF: .95, WH: .6, SG: .6, GD: .6, 'packetts_hedge': .95}
SITE = dict(id='osm-way-256176986', name="Packett's Landing", origin=P0, deg=DEG, base=BASE, build=build, seed=1983,
            solids=[(RG, box(0, 57.7, YB, D)), (RG, [(57.7, -2.05), (L, -2.05), (L, D), (57.7, D)]), (z(10), box(4.8, 46., D, 23.1)), (z(12), box(NX0, NX1, N0, N1))]+[(EV, box(x-.25, x+.25, -.2, .3)) for x in [46.1/11*i+(0 if i else .22) for i in range(12)]]+[(EV, box(x-.27, x+.27, y-.27, y+.27)) for x, y in PV[1:4]+[(51.9, -4.4)]]+[(G(44, -4.4)+2.2, box(43, 45, -4.5, -4.2))],
            forecourt=[(-6, -1.6), (37.5, -1.6), (43, -7), (58, -9), (64, -4), (64, 13), (60, 14), (60, -2), (57.7, -2), (57.7, 2.4), (0, 2.4), (0, 14.4), (4.7, 14.5), (4.7, 22), (.3, 22), (.3, 36.4), (-6, 36.4)], clear=[box(-3, 62, -6, 3)])
