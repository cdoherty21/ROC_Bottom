"""The DeLand House on Main, 1 East Church Street, Fairport: Henry DeLand's house of 1874-76 by John Thomas, Second Empire, later the Green Lantern Inn.

The Church Street side was measured off a straight-on photograph and checked against three more (all looked at only): its porch, cut-cornered tower, glazed room
and low wing match the steps of the mapped outline to within half a metre. The west and north sides, the second turret's place and the flat brick rooms behind
are estimates. Outline: OpenStreetMap; heights: photographs, checked against LiDAR.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, flat_roof
from village import frame_of, walk, cut, door, arched

P0, P1 = (12386.121, -6407.407), (12396.835, -6407.574); BASE = -1.4; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
WB, TR, RB, SH, WH, BR, CH, BK, ST, RD, DK, BB = ('deland_'+n for n in ('wall', 'trim', 'rib', 'shingle', 'white', 'brick', 'chimney', 'canopy', 'stone', 'step', 'base', 'backbrick'))
F = G(9, -1.)+.02; z = lambda v: F+v; FB = z(1.0); EV = z(9.55); TOP = z(12.7); X2, AY, BY = 10.7, 2.6, 3.7; BX, CX = 19.8, 24.9
TW = [(6.5, AY), (6.5, 1.7), (8.2, 0), (X2, 0), (X2, BY)]                                 # tower, from its west side round to the east


def hood(w, c, h, lo, hi, d=0., sill=True, lit=None, dark=True):
    """Tall sash under a flat arch: dark casing with ears at the top, feet at the bottom and a keystone."""
    e = d-.16; rise = h*.42; sc.sash(w, c-h, c+h, lo, hi, e, (c-h-1, lo-.8), True, float(sc.rng.choice([0, .2, .45])), lit, .06, TR); n = 8; f = lambda u: hi-rise*(1-math.cos(math.asin(min(1, abs(u-c)/h*.92))))*1.3
    for i in range(n): u0, u1 = c-h+2*h*i/n, c-h+2*h*(i+1)/n; w.s.quad([w.pt(u0, f(u0), d+.02), w.pt(u1, f(u1), d+.02), w.pt(u1, hi+.02, d+.02), w.pt(u0, hi+.02, d+.02)], TR, **K); w.s.quad([w.pt(u0, f(u0), e), w.pt(u1, f(u1), e), w.pt(u1, f(u1), d+.02), w.pt(u0, f(u0), d+.02)], TR, dens=.12)
    k = lambda *q, p=.075: w.box(*q, d-.02, d+p, TR, 'flrtb', **K); t = .17
    for g in (-1, 1): x = c+g*(h+t/2); k(x-t/2, x+t/2, lo, hi-.1); k(min(x-g*t/2, x+g*(t/2+.12)), max(x-g*t/2, x+g*(t/2+.12)), hi-.62, hi-.02, p=.1); k(min(x-g*t/2, x+g*(t/2+.07)), max(x-g*t/2, x+g*(t/2+.07)), lo, lo+.3, p=.09)
    for i in range(n):
        u0, u1 = c-(h+t+.1)+2*(h+t+.1)*i/n, c-(h+t+.1)+2*(h+t+.1)*(i+1)/n; g = lambda u: hi+.24-.2*(abs(u-c)/(h+t+.1))**2; w.s.quad([w.pt(u0, hi-.04, d+.11), w.pt(u1, hi-.04, d+.11), w.pt(u1, g(u1), d+.11), w.pt(u0, g(u0), d+.11)], TR, **K); w.s.quad([w.pt(u0, g(u0), d+.11), w.pt(u1, g(u1), d+.11), w.pt(u1, g(u1), d), w.pt(u0, g(u0), d)], TR, **K); w.s.quad([w.pt(u1, hi-.04, d+.11), w.pt(u0, hi-.04, d+.11), w.pt(u0, hi-.04, d), w.pt(u1, hi-.04, d)], TR, **K)
    k(c-.12, c+.12, hi-.1, hi+.36, p=.16)
    if sill: k(c-h-t-.1, c+h+t+.1, lo-.16, lo, p=.13)


def cornice(w, L, y, m=(1, 1), step=.72, k=1., first=None):
    """White frieze between dark boards, paired dark brackets, deep dark cornice. y = top."""
    w.extrude(0, L, [(0, y-1.12*k), (.07, y-1.1*k), (.07, y-.98*k), (0, y-.96*k)], TR, *m, **K); w.extrude(0, L, [(0, y-.42*k), (.12, y-.4*k), (.5*k, y-.34*k), (.55*k, y-.2*k), (.68*k, y-.08*k), (.7*k, y), (0, y+.03)], TR, *m, **K)
    n = max(1, round(L/step)); e = L/n
    for i in range(n):
        u = (i+.5)*e; w.box(u-.075, u+.075, y-.62*k, y-.38*k, 0, .5*k, TR, 'flrb', dens=.1); w.box(u-.075, u+.075, y-.98*k, y-.62*k, 0, .2*k, TR, 'flrb', dens=.1)


def pilaster(w, a, b, z0, z1): w.box(a, b, z0, z1, 0, .09, TR, 'flr', **K); w.box(a+.09, b-.09, z0+.5, z1-.5, .09, .115, RB, 'flrtb', **K)


def wall(w, L, ops, z0, z1, mat=WB): cut(w, 0, L, z0, z1, ops, mat, .18); w.box(0, L, 0, FB, 0, .07, DK, 'flrt', **K)


def mansard(s, x0, x1, y0, y1, z0, z1, i, flat='gravel'):
    """Steep shingled roof on four sides with dark ribs and a moulded curb."""
    A = box(x0, x1, y0, y1); B = box(x0+i, x1-i, y0+i, y1-i)
    for k in range(4):
        p, q, r, t = A[k], A[(k+1) % 4], B[(k+1) % 4], B[k]; L = math.dist(p, q); h = math.hypot(i, z1-z0); s.quad([(*p, z0), (*q, z0), (*r, z1), (*t, z1)], SH, uv=[(0, 0), (L, 0), (L-i, h), (i, h)], dens=.07)
        tube(s, [(*p, z0+.02), (*t, z1)], .11, RB, 5); w = edge(s, t, r); l = math.dist(t, r); w.extrude(0, l, [(-.02, z1-.2), (.12, z1-.16), (.14, z1), (.2, z1+.1), (-.1, z1+.13)], TR, 1, 1, **K); edge(s, r, t).face(0, l, z1-.1, z1+.13, .1, TR, **K)
    flat_roof(s, B, z1-.02, flat)


def dormer(s, w, c, y, back, h=.52):
    """Arched dormer standing on the eaves: w = wall frame, back = how far the slope runs in."""
    lo, hi = y+.35, y+1.85; b = h+.24; d = -.12; X = Wall(s, w.pt(0, 0, d), w.u)
    X.box(c-b, c+b, y+.02, lo, -back, 0, TR, 'flr', **K); cut(X, c-b, c+b, lo, hi+.2, [(c-h, c+h, lo, hi)], TR, .1); [X.side(c+g*b, lo, hi+.2, -back, 0, TR, g > 0, **K) for g in (-1, 1)]; sc.sash(X, c-h, c+h, lo, hi, -.1, (c-1, lo-.6), True, 0, None, .06, TR); X.box(c-h, c+h, hi-.12, hi, -.1, -.02, TR, 'fb', **K)
    for g in (-1, 1): q = X.pt(c+g*(h+.12), 0, .05)[:2]; lathe(s, (*q, lo), [(.1, 0), (.06, .1), (.08, .6), (.06, 1.2), (.11, 1.4)], RB, 7, dens=.15)
    t = hi+.2; r = .5; X.box(c-b-.14, c+b+.14, t, t+.12, -back, .16, TR, 'flrtb', **K); X.s.quad([X.pt(c-b-.05, t+.12, .06), X.pt(c+b+.05, t+.12, .06), X.pt(c, t+.12+r, .06), X.pt(c, t+.12+r, .06)], TR, **K)
    for g in (-1, 1): q = [X.pt(c+g*(b+.2), t+.1, .2), X.pt(c, t+.2+r, .2), X.pt(c, t+.2+r, -back), X.pt(c+g*(b+.2), t+.1, -back)]; up(s, q, RB, dens=.12); s.quad([v-[0, 0, .1] for v in (q if g > 0 else q[::-1])][::-1], TR, dens=.12); q = [X.pt(c+g*(b+.2), t+.0, .2), X.pt(c, t+.1+r, .2), X.pt(c, t+.21+r, .2), X.pt(c+g*(b+.2), t+.11, .2)]; s.quad(q if g < 0 else [q[1], q[0], q[3], q[2]], TR, **K)


def west_block(s):
    lo, hi = (FB+.25, z(4.1)), (z(5.85), z(8.05)); D = 16.; f = [(2.3, .5), (4.75, .5)]
    for i, (p, q) in enumerate((((0, AY), (6.5, AY)), ((6.5, D), (0, D)), ((0, D), (0, AY)))):
        w = edge(s, p, q, 30*i); L = math.dist(p, q); cs = f if i == 0 else [(1.7, .5), (4.7, .5)] if i == 1 else [(2.4, .5), (6.6, .5), (10.8, .5)]; low = [] if i == 1 else cs; ops = [(c-h, c+h, *lo) for c, h in low]+[(c-h, c+h, *hi) for c, h in cs]
        wall(w, L, ops, FB, EV-.4); [hood(w, c, h, *lo) for c, h in low]; [hood(w, c, h, *hi) for c, h in cs]; cornice(w, L, EV, (1, 0) if i == 0 else (1, 1) if i == 1 else (1, 1))
        if i == 0: pilaster(w, L-.36, L-.06, FB, EV-1.1); pilaster(w, .06, .36, FB, EV-1.1); w.box(0, L, z(5.35), z(5.5), 0, .06, TR, 'ftb', **K)
        [dormer(s, w, c, EV, 1.) for c in ((1.9, 4.7) if i == 0 else (4.4, 9.) if i == 2 else ())]
    mansard(s, 0, 6.9, AY, D, EV, TOP, 1.15)
    # second turret at the back of the west block
    x0, x1, y0, y1 = 1.3, 4.7, 8.4, 11.8; t = TOP; A, B = box(x0, x1, y0, y1), box(x0+.95, x1-.95, y0+.95, y1-.95)
    for k in range(4): p, q, r, u = A[k], A[(k+1) % 4], B[(k+1) % 4], B[k]; s.quad([(*p, t), (*q, t), (*r, t+2.5), (*u, t+2.5)], SH, dens=.08); tube(s, [(*p, t), (*u, t+2.5)], .1, RB, 5); w = edge(s, u, r); w.extrude(0, 1.5, [(0, t+2.4), (.14, t+2.46), (.2, t+2.66), (-.3, t+2.72)], TR, 1, 1, **K)
    flat_roof(s, B, t+2.7, 'gravel')


def tower(s):
    n = len(TW); hi = (z(5.85), z(8.05)); lo = (FB+.2, z(4.05)); wins = [None, (1.2, .46), (1.05, .5), (2.1, .42)]
    for i in range(n-1):
        p, q = TW[i], TW[i+1]; w = edge(s, p, q, 100+20*i); L = math.dist(p, q); ops = []
        if i == 1: ops = [(L/2-.5, L/2+.5, *lo), (L/2-.5, L/2+.5, *hi)]
        if i == 2: ops = [(.5, 1.6, z(.35), z(4.05)), (.55, 1.55, *hi)]
        if i == 3: ops = [(1.75-.45, 1.75+.45, *hi)]
        if i == 0: ops = [(.23, .67, *hi)]
        cut(w, 0, L, 0 if i == 2 else FB, EV-.4, ops, WB, .18); [w.box(a, b, 0, FB, 0, .07, DK, 'flrt', **K) for a, b in (((0, .5), (1.6, L)) if i == 2 else ((0, L),))]
        for a, b, y0, y1 in ops: c, h = (a+b)/2, (b-a)/2; hood(w, c, h, y0, y1, sill=y0 > z(1)) if not (i == 2 and y0 < z(1)) else (door(w, a+.05, b-.05, y0, z(2.6), BK, -.12, .15), sc.sash(w, a, b, z(2.62), y1, -.12, (a-1, z(0)), False, 0, True, .07, TR), w.box(a, b, 0, y0, -.1, .1, ST, 'ft', **K), [w.box(*k, 0, .08, TR, 'flrt', **K) for k in ((a-.16, a, y0, y1+.16), (b, b+.16, y0, y1+.16), (a, b, y1, y1+.16))])
        m = {0: (0, .414), 1: (.414, .414), 2: (.414, 1), 3: (1, 0)}[i]; cornice(w, L, EV+.12, m, .6, 1.05); w.extrude(0, L, [(0, z(5.3)), (.08, z(5.34)), (.1, z(5.5)), (0, z(5.56))], TR, *m, **K)
        if i == 2: pilaster(w, L-.4, L-.04, FB, EV-1.1)
        if i == 3: pilaster(w, .04, .34, FB, EV-1.1)
    # steep pointed roof over the cut-cornered plan
    c = (8.6, 2.1); e = .5; O = [(6.5-e, 4.2), (6.5-e, 1.7-.2), (8.2-.2, -e), (X2+e, -e), (X2+e, 4.2)]; r = .72; y0, y1 = EV+.14, z(14.6); T = [(c[0]-r, c[1]+r), (c[0]-r, c[1]-r*.4), (c[0]-r*.4, c[1]-r), (c[0]+r, c[1]-r), (c[0]+r, c[1]+r)]
    for i in range(5):
        p, q, a, b = O[i], O[(i+1) % 5], T[i], T[(i+1) % 5]; s.quad([(*p, y0), (*q, y0), (*b, y1), (*a, y1)], SH, dens=.08); tube(s, [(*p, y0), (*a, y1)], .1, RB, 5)
        w = edge(s, a, b); L = math.dist(a, b); w.box(0, L, y1-.05, y1+.4, -.1, 0, SH, 'f', **K); w.extrude(0, L, [(0, y1+.3), (.12, y1+.36), (.3, y1+.44), (.34, y1+.62), (0, y1+.68)], TR, .8, .8, **K); u = [(c[0]+(v[0]-c[0])*1.35, c[1]+(v[1]-c[1])*1.35) for v in (a, b)]; q3 = [(*u[0], y1+.62), (*u[1], y1+.62), (*c, y1+1.75)]; s.quad([*q3, q3[2]], SH, dens=.12)
        if i in (0, 1, 2, 3):                                                         # little pointed windows low in the roof, a slit above
            m = lambda f, g: tuple((np.array((*p, y0))*(1-f)+np.array((*q, y0))*f)*(1-g)+(np.array((*a, y1))*(1-f)+np.array((*b, y1))*f)*g); o = np.cross(np.subtract((*q, y0), (*p, y0)), np.subtract((*a, y1), (*p, y0))); o = o/np.linalg.norm(o); hz = o*[1, 1, 0]; hz = hz/np.linalg.norm(hz)
            ln = math.dist(p, q); ww = .52/ln
            if i == 0: continue
            v = [np.array(m(.5-ww, .08))+hz*.28, np.array(m(.5+ww, .08))+hz*.28, np.array(m(.5+ww*.55, .27))+hz*.62, np.array(m(.5-ww*.55, .27))+hz*.62]; s.quad(v, TR, **K); k = [np.mean(v, 0)+(x-np.mean(v, 0))*.74+hz*.02 for x in v]; s.quad(k, 'glass', uv=[(1, 1), (1.8, 1), (1.6, 2), (1.2, 2)], extra=(60+i, 0, 0, 0), vv=[0, 0, 255, 255], dens=.3)
            b_ = [np.array(m(.5-ww, .06)), np.array(m(.5+ww, .06)), np.array(m(.5+ww*.5, .3)), np.array(m(.5-ww*.5, .3))]
            for j in range(4): q4 = [v[j], b_[j], b_[(j+1) % 4], v[(j+1) % 4]]; s.quad(q4, TR, **K); s.quad(q4[::-1], TR, **K)
    tube(s, [(*c, y1+1.7), (*c, y1+2.5)], .03, 'black', 5, .01)
    # round-topped canopy over the way in
    w = edge(s, TW[2], TW[3], 0); a, b, d, zt = .15, 1.95, 2.3, z(2.55); m = (a+b)/2; n = 10; h = (b-a)/2; P = [(m-h*math.cos(math.pi*i/n), zt+.78*math.sin(math.pi*i/n)) for i in range(n+1)]
    for (u0, y0_), (u1, y1_) in zip(P, P[1:]): w.s.quad([w.pt(u0, y0_, .05), w.pt(u0, y0_, d), w.pt(u1, y1_, d), w.pt(u1, y1_, .05)][::-1], BK, dens=.12); w.s.quad([w.pt(u0, y0_, .05), w.pt(u0, y0_, d), w.pt(u1, y1_, d), w.pt(u1, y1_, .05)], BK, dens=.12); w.s.quad([w.pt(u0, zt, d), w.pt(u1, zt, d), w.pt(u1, y1_, d), w.pt(u0, y0_, d)], BK, **K)
    w.box(a, b, zt-.3, zt, .05, d, BK, 'flr', **K); w.sign('vine', m, zt-.13, d+.01, 1.45, .24)
    for u in (a+.04, b-.04):
        for dd in (.15, d-.05): q = w.pt(u, 0, dd); tube(s, [(q[0], q[1], G(q[0], q[1])-.05), (q[0], q[1], zt-.3)], .035, BK, 6)
        for i in range(9): q = w.pt(u, 0, .25+i*(d-.4)/8); tube(s, [(q[0], q[1], G(q[0], q[1])-.05), (q[0], q[1], zt-.3)], .012, BK, 4)


def porch(s):
    """Veranda round the south-west corner on turned posts."""
    y = z(4.45); fl = FB; P = [(6.3, .15), (-1.6, .15), (-1.6, 7.4)]; inner = [(6.3, AY), (0, AY), (0, 7.4)]
    prism(s, [(6.4, 0.05), (6.4, AY), (0, AY), (0, 7.5), (-1.7, 7.5), (-1.7, .05)][::-1] if False else [(-1.7, .05), (6.4, .05), (6.4, AY), (0, AY), (0, 7.5), (-1.7, 7.5)], 0, fl, DK, .1, ST)
    pts = [(6.2, .35), (4.25, .35), (2.3, .35), (.35, .35), (-1.4, .35), (-1.4, 2.7), (-1.4, 5.), (-1.4, 7.2)]
    for x, yy in pts:
        prism(s, box(x-.2, x+.2, yy-.2, yy+.2), fl, fl+.55, RB, .12, RB); lathe(s, (x, yy, fl+.55), [(.2, 0), (.22, .1), (.13, .2), (.12, .32), (.19, .42), (.19, .52), (.1, .62), (.12, 1.1), (.1, 1.9), (.15, 1.98), (.15, 2.08), (.1, 2.16)], TR, 10, dens=.12); prism(s, box(x-.13, x+.13, yy-.13, yy+.13), fl+2.7, y-.1, TR, .12, TR)
    for (p, q, a, b) in (((-1.6, .15), (6.4, .15), (0, AY), (6.4, AY)), ((-1.6, 7.4), (-1.6, .15), (0, 7.4), (0, AY))):
        w = edge(s, p, q); L = math.dist(p, q); w.box(0, L, y-.12, y+.05, -.12, .05, TR, 'fb', **K); cornice(w, L, y+.55, (0, 0), .5, .5); w.face(0, L, y, y+.52, .0, WH, **K); e = edge(s, q, p); e.face(0, L, y-.12, y+.5, .0, WH, **K); [w.s.quad(q_, WH, **K) for u_ in ([L] if p[1] < 1 else [0]) for q_ in ([w.pt(u_, y-.1, 0), w.pt(u_, y-.1, -1.6 if p[1] > 1 else -2.4), w.pt(u_, y+.93, -1.6 if p[1] > 1 else -2.4), w.pt(u_, y+.54, 0)],) for q_ in (q_, q_[::-1])]; up(s, [(*p, y+.56), (*q, y+.56), (*b, y+.95), (*a, y+.95)], WH, dens=.1); [s.quad(v, WH, dens=.15) for v in ([(*q, y), (*p, y), (*a, y), (*b, y)], [(*b, y), (*a, y), (*p, y), (*q, y)])]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):                                       # curved braces under the beam
        for (ax, ay), (bx, by) in (((x0, y0), (x1, y1)), ((x1, y1), (x0, y0))): L = math.dist((ax, ay), (bx, by)); u = ((bx-ax)/L, (by-ay)/L); tube(s, [(ax+u[0]*t, ay+u[1]*t, y-.1-.55*(1-t/.6)**2) for t in (0, .15, .35, .6)], .03, TR, 5)


def range_(s):
    hi = (z(5.85), z(8.05)); lo = (FB+.2, z(4.05)); D = 14.; w = edge(s, (X2, BY), (BX, BY), 220); L = BX-X2; cs = [1.55, 3.6, 5.55]; dr = 7.95
    ops = [(c-.5, c+.5, *hi) for c in cs]+[(5.75-.5, 5.75+.5, *lo), (dr-.55, dr+.55, FB, z(3.75))]; wall(w, L, ops, FB, EV-.4); [hood(w, c, .5, *hi) for c in cs]; hood(w, 5.75, .5, *lo); cornice(w, L, EV, (0, 1)); w.box(0, L, z(5.35), z(5.5), 0, .06, TR, 'ftb', **K)
    # front door, its little gabled roof on carved posts, red steps
    door(w, dr-.55, dr+.55, FB, z(3.35), RB, -.12, .42); sc.sash(w, dr-.55, dr+.55, z(3.37), z(3.75), -.12, (dr-1, FB), False, 0, True, .05, TR); [w.box(*q, 0, .1, TR, 'flrt', **K) for q in ((dr-.75, dr-.55, FB, z(3.95)), (dr+.55, dr+.75, FB, z(3.95)), (dr-.55, dr+.55, z(3.75), z(3.95)))]
    t = z(4.3); w.box(dr-1.15, dr+1.15, 0, FB, 0, 1.15, DK, 'flr', **K); w.flat(dr-1.15, dr+1.15, FB, 0, 1.15, RD, True, **K)
    for g in (-1, 1): u = dr+g*.98; w.box(u-.13, u+.13, FB, t, 0, .3, TR, 'flr', **K); w.box(u-.17, u+.17, FB, FB+.5, 0, .36, RB, 'flrt', **K); w.box(u-.12, u+.12, t-.7, t, .3, .95, TR, 'flrb', **K); w.box(u-.17, u+.17, t-1.7, t-1.45, 0, .36, RB, 'flrtb', **K)
    X = Wall(s, w.pt(dr-1.35, 0, .55), w.u); X.box(0, 2.7, t-.05, t+.3, -.55, .5, WH, 'flrb', **K); X2_ = Wall(s, X.pt(0, 0, .5), w.u); cornice(X2_, 2.7, t+.45, (0, 0), .45, .45)
    for g in (-1, 1): q = [w.pt(dr+g*1.6, t+.45, 1.4), w.pt(dr, t+.95, 1.4), w.pt(dr, t+.95, 0), w.pt(dr+g*1.6, t+.45, 0)]; up(s, q, RB, dens=.12)
    q = [w.pt(dr-1.6, t+.4, 1.38), w.pt(dr+1.6, t+.4, 1.38), w.pt(dr, t+.93, 1.38)]; s.quad([*q, q[2]], TR, **K); q = [w.pt(dr-1.0, t+.48, 1.4), w.pt(dr+1.0, t+.48, 1.4), w.pt(dr, t+.8, 1.4)]; s.quad([*q, q[2]], WH, **K)
    g0 = G(X2+dr, BY-3.)+.02; n = max(4, round((FB-g0)/.17)); r = (FB-g0)/n
    for i in range(n): d = 1.15+.3*i; v = FB-i*r; w.face(dr-.95, dr+.95, v-r, v, d, RD, **K); w.flat(dr-.95, dr+.95, v-r, d, d+.3, RD, True, **K) if i < n-1 else None
    for g in (-1, 1): a, b = sorted((dr+g*.95, dr+g*1.2)); w.box(a, b, 0, FB, 1.15, 1.15+.3*(n-3), ST, 'flrt', **K); w.box(a, b, 0, g0+.55, 1.15, 1.15+.3*n, ST, 'flrt', **K)
    # other sides
    e = edge(s, (BX, BY), (BX, D), 260); L2 = D-BY; ops = [(6.4, 7.3, z(6.7), z(8.3))]; cut(e, 0, L2, FB, EV-.4, ops, WB, .18); hood(e, 6.85, .45, z(6.7), z(8.3)); cornice(e, L2, EV); dormer(s, e, 6.2, EV, 1.); b = edge(s, (BX, D), (6.5, D), 290); cut(b, 0, BX-6.5, 0, EV-.4, [(c-.5, c+.5, *hi) for c in (2.5, 6.5, 10.5)], WB, .18); [hood(b, c, .5, *hi) for c in (2.5, 6.5, 10.5)]; cornice(b, BX-6.5, EV)
    dormer(s, w, 4.55, EV, 1.); mansard(s, 6.3, BX, BY, D, EV, TOP-.2, 1.1)
    c = (11.9, 5.6); prism(s, box(c[0]-.7, c[0]+.7, c[1]-.5, c[1]+.5), EV, z(14.1), CH, .06, CH)
    for k, y in ((.08, 13.3), (.14, 13.6), (.2, 13.9)): prism(s, box(c[0]-.7-k, c[0]+.7+k, c[1]-.5-k, c[1]+.5+k), z(y), z(y+.2), CH, .1, CH); s.quad([(c[0]-.7-k, c[1]+.5+k, z(y)), (c[0]+.7+k, c[1]+.5+k, z(y)), (c[0]+.7+k, c[1]-.5-k, z(y)), (c[0]-.7-k, c[1]-.5-k, z(y))], CH, dens=.2)


def sunroom(s):
    """Glazed room in the corner between tower and range: tall round-headed lights between white posts."""
    x1, y0 = 15.35, 1.9; t = z(4.35)
    for i, (p, q, n) in enumerate((((X2, y0), (x1, y0), 4), ((x1, y0), (x1, BY), 2))):
        w = edge(s, p, q, 320+10*i); L = math.dist(p, q); e = L/n; h = e/2-(.17 if n == 4 else .14); w.box(0, L, 0, FB-.25, 0, .06, DK, 'flrt', **K); w.box(0, L, FB-.25, FB+.25, 0, .05, WH, 'ft', **K)
        arched(w, 0, L, FB+.25, t, [(e*(k+.5), h, FB+.3, t-.32-h) for k in range(n)], WH, .14, 10)
        for k in range(n):
            c = e*(k+.5); sp = t-.32-h; sc.glass(w, c-h, c+h, FB+.3, sp, -.12, 0, (0, FB), None, None); m = 8
            for j in range(m): a0, a1 = math.pi*j/m, math.pi*(j+1)/m; v = [(c, sp), (c+h*math.cos(a0), sp+h*math.sin(a0)), (c+h*math.cos(a1), sp+h*math.sin(a1))]; g = [w.pt(*x, -.12) for x in v]; s.quad([*g, g[2]], 'glass', uv=[(x[0]+1, x[1]-FB) for x in (*v, v[2])], extra=(40, 0, 0, 0), vv=[200]*4, dens=.3)
            sc.ring(w, c, sp, h-.05, h+.01, -.04, -.12, TR, 0, math.pi, 10); [w.box(c+g*h-.05 if g > 0 else c-h, c+h if g > 0 else c-h+.05, FB+.3, sp, -.12, -.04, TR, 'flr', dens=.15) for g in (-1, 1)]; w.box(c-h, c+h, sp-.03, sp+.03, -.12, -.05, TR, 'ftb', dens=.15); w.box(c-h+.05, c+h-.05, FB-.17, FB+.12, .05, .06, RB, 'f', dens=.15)
        for k in range(n+1): u = min(max(e*k, .09), L-.09); w.box(u-.09, u+.09, FB-.2, t, 0, .07, WH, 'flr', **K)
        cornice(w, L, t+.6, (0, 1) if i == 0 else (1, 0), .5, .62)
    up(s, [(X2, y0-.4, t+.62), (x1+.4, y0-.4, t+.62), (x1+.1, BY, t+1.0), (X2, BY, t+1.0)], WH, dens=.12); up(s, [(x1+.4, y0-.4, t+.62), (x1+.4, BY, t+.62), (x1+.1, BY, t+1.0), (x1+.1, BY, t+1.0)], WH, dens=.12)


def wing(s):
    ev = z(5.25); lo = (FB+.35, z(3.95)); y1 = 10.4
    for i, (p, q) in enumerate((((BX, BY), (CX, BY)), ((CX, BY), (CX, y1)))):
        w = edge(s, p, q, 350+20*i); L = math.dist(p, q); cs = [2.5] if i == 0 else [1.5, 3.7, 5.6]; h = .52 if i == 0 else .42; wall(w, L, [(c-h, c+h, *lo) for c in cs], FB, ev-.2); [hood(w, c, h, *lo) for c in cs]; cornice(w, L, ev, (0, 1) if i == 0 else (1, 0), .5, .62)
    A = [(BX, BY), (CX+.3, BY-.3), (CX+.3, y1)]; k = .95; t = ev+1.0
    up(s, [(BX, BY-.3, ev+.02), (CX+.3, BY-.3, ev+.02), (CX-k, BY+k, t), (BX, BY+k, t)], SH, dens=.1); up(s, [(CX+.3, BY-.3, ev+.02), (CX+.3, y1, ev+.02), (CX-k, y1, t), (CX-k, BY+k, t)], SH, dens=.1); w = edge(s, (BX, BY+k), (CX-k, BY+k)); w.box(0, CX-k-BX, t-.05, t+.15, -.2, .1, TR, 'flrtb', **K); w = edge(s, (CX-k, BY+k), (CX-k, y1)); w.box(0, y1-BY-k, t-.05, t+.15, -.2, .1, TR, 'flrtb', **K); flat_roof(s, box(BX, CX-k, BY+k, y1), t); tube(s, [(CX+.0, BY-.3, ev), (CX-k, BY+k, t)], .07, RB, 5)


BACK = [(0.2, 16), (6.5, 16), (6.5, 14), (24.9, 14), (24.9, 10.4), (33.8, 10.4), (33.8, 30.3), (6.9, 30.3), (6.9, 21.1), (2.3, 21.1), (2.3, 16)][1:]


def back(s):
    """Later brick rooms behind, and the one-storey bay on the west."""
    t = z(5.3); n = len(BACK)
    for i in range(n):
        p, q = BACK[i], BACK[(i+1) % n]; L = math.dist(p, q); w = edge(s, p, q, 400+11*i); ops = [(c-.55, c+.55, z(1.4), z(3.2)) for c in np.arange(3., L-1.5, 4.2)] if L > 8.5 and i not in (1, 4) else []; cut(w, 0, L, 0, t, ops, BB, .2); [sc.sash(w, a, b, c, d, -.1, (a-1, c-.9), True, .2, None, .06, TR) for a, b, c, d in ops]; [w.box(a-.1, b+.1, c-.12, c, -.05, .06, ST, 'flrtb', **K) for a, b, c, d in ops]; w.box(0, L, t, t+.14, -.3, .06, ST, 'flrtb', **K); edge(s, q, p).face(0, L, t-.35, t, .3, BB, **K)
    flat_roof(s, BACK, t-.33); prism(s, box(20, 24, 18, 21), t-.3, t+1.2, 'steel', .1, 'steel')
    B = box(-3.7, 0, 7.6, 12.1); t = z(4.6)
    for i in (0, 2, 3): p, q = B[i], B[(i+1) % 4]; w = edge(s, p, q, 480+9*i); L = math.dist(p, q); c = L/2; wall(w, L, [(c-.5, c+.5, FB+.25, z(3.9))], FB, t); hood(w, c, .5, FB+.25, z(3.9)); cornice(w, L, t+.3, (1, 1) if i == 3 else (0, 1) if i == 2 else (1, 0), .5, .55)
    flat_roof(s, B, t+.3)


WALLS = [(-4., 12.4), (15.2, 27.)]; WY = -8.6


def garden(s):
    """Low brick garden wall with piers along Church Street, clipped hedges, two lamps by the path."""
    for a, b in WALLS:
        n = max(1, round((b-a)/2.5)); w = edge(s, (a, WY), (b, WY), 500); v = edge(s, (b, WY+.32), (a, WY+.32), 540)
        for i in range(n):
            u0, u1 = (b-a)*i/n, (b-a)*(i+1)/n; g = min(G(a+u0, WY), G(a+u1, WY)); w.box(u0, u1, g-.5, g+.85, -.32, 0, BR, 'flr', **Q); v.face(b-a-u1, b-a-u0, g-.5, g+.85, 0, BR, **Q); w.box(u0, u1, g+.85, g+.95, -.36, .04, ST, 'flrtb', **K)
        for x in (a, b) if b-a < 13 else (a, (a+b)/2, b): g = G(x, WY); prism(s, box(x-.32, x+.32, WY-.16, WY+.48), g-.4, g+1.2, BR, .08, BR); prism(s, box(x-.38, x+.38, WY-.22, WY+.54), g+1.2, g+1.3, ST, .1, ST)
    for x0, x1, y0, y1 in ((-1.5, 1.6, -1.6, -.4), (2.0, 5.2, -1.6, -.4), (5.6, 8.2, -2.0, -.8), (16.2, 17.2, .9, 1.9), (20.6, 22.6, 1.6, 2.7)): g = min(G(x0, y0), G(x1, y1)); prism(s, box(x0, x1, y0, y1), g-.2, g+.95, 'deland_hedge', .1, 'deland_hedge')
    for x, y in ((12.9, -4.2), (15.7, -4.2)): g = G(x, y); lathe(s, (x, y, g), [(.12, 0), (.05, .15), (.04, 1.6), (.09, 1.65)], 'black', 8, .2); lathe(s, (x, y, g+1.65), [(.1, 0), (.17, .3)], 'cream', 4, .3); lathe(s, (x, y, g+1.95), [(.2, 0), (.02, .22)], 'black', 4, .3)


def build(s): west_block(s); tower(s); porch(s); range_(s); sunroom(s); wing(s); back(s); garden(s)


PAVE = 1
TINT = {WB: 'cfcabd', TR: '43302e', RB: '6a4340', SH: 'a9ab9f', WH: 'd8d4ca', BR: '794637', BB: '6e4a3a', CH: '7d4d3e', BK: '1b1c1f', ST: '9b958a', RD: '6b3634', DK: '5a4a47', 'deland_hedge': '2b381b'}
PAINT = {WB: ('common', 3.6, .85, .45), BR: ('common', 4.2, .9, .7), BB: ('common', 4.2, .9, .7), CH: ('common', 4.2, .9, .7)}
ROUGH = {TR: .6, RB: .6, SH: .85, WH: .6, BK: .6, RD: .7, 'deland_hedge': .95}
SITE = dict(id='osm-way-295996469', name='The DeLand House on Main', origin=P0, deg=DEG, base=BASE, build=build, seed=1874,
            solids=[(z(12), box(0, 6.5, AY, 16)), (z(12), [(6.5, AY), *TW[1:4], (X2, 14), (6.5, 14)]), (z(12), box(X2, BX, BY, 14)), (z(5), box(X2, 15.35, 1.9, BY)), (z(5.5), box(BX, CX, BY, 14)), (z(5.3), BACK), (z(4.8), box(-3.7, 0, 7.6, 12.1)), (FB, [(-1.7, .05), (6.4, .05), (6.4, AY), (0, AY), (0, 7.5), (-1.7, 7.5)]), (FB, box(X2+7.95-1.2, X2+7.95+1.2, BY-2.1, BY))]
            +[(G((a+b)/2, WY)+.95, box(a, b, WY, WY+.32)) for a, b in WALLS],
            forecourt=[(8.6, 0), (8.6, -3), (12.7, -6), (12.7, -12), (15, -12), (15, -5), (19.7, 1.4), (17.7, 1.4), (13.5, -3.2), (10.4, -2.2), (10.4, 0)], clear=[box(-2, 27, -7.5, 4), box(12, 15.6, -12, -7)])
