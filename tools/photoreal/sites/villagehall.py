"""Fairport Village Hall, 31 South Main Street: Perinton's town hall of 1906, sold to the village in 1931, when the clock tower was replaced.

Front, tower and south side follow three photographs (Wikimedia Commons, HMdb, City-Data; looked at only), scaled to the mapped width. The police wing beside it
follows the edge of two of them; its back, the link and the north side's lower windows are estimates. Outlines: OpenStreetMap; heights: LiDAR and photographs.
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
from village import frame_of, walk, cut, pane, door, hip, arched

P0, P1 = (12377.08, -6183.751), (12376.23, -6200.066); BASE = -6.; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
BR, ST, TN, GR, EA, SL, WH, DM, TE, BL, GO, WO, FR = ('villagehall_'+n for n in ('brick', 'stone', 'tan', 'granite', 'eave', 'slate', 'white', 'dome', 'rail', 'blue', 'gold', 'oak', 'frame'))
W, D = 16.34, 19.4; C = W/2; F = G(C, -1.)+.02; z = lambda v: F+v; FL = z(1.2); EV = z(9.9); PV = .25; PH = 3.65                # porch floor, eaves, projection and half width of the middle part
LOC = lambda p: tuple(np.array([[math.cos(math.radians(DEG)), math.sin(math.radians(DEG))], [-math.sin(math.radians(DEG)), math.cos(math.radians(DEG))]])@(np.array(p)-P0))
WING = [LOC(p) for p in ((12390.223, -6202.029), (12389.654, -6214.273), (12407.769, -6215.112), (12408.337, -6202.868))]
LINK = [LOC(p) for p in ((12395.7, -6201.078), (12395.64, -6202.287), (12408.337, -6202.868), (12408.951, -6191.571), (12398.159, -6191.012), (12397.741, -6198.936), (12395.814, -6198.836))]


def win(w, a, b, lo, hi, d=0., n=2, sill=True, kind=0):
    """Tall lights in a brown frame with a stone sill; blinds half down in some."""
    e = d-.2; m = (b-a)/n; sh = float(sc.rng.choice([0, .3, .55]))
    for i in range(n): sc.sash(w, a+i*m, a+(i+1)*m, lo, hi, e, (a-1, lo-.9), False, sh, None, .08, FR, kind)
    for i in range(1, n): w.box(a+i*m-.14, a+i*m+.14, lo, hi, e-.05, e+.06, FR, 'flr', **K)
    if sill: w.box(a-.12, b+.12, lo-.2, lo, d-.05, d+.08, ST, 'flrtb', **K)


def eaves(w, a, b, d=0., m=(1, 1)):
    """Dark metal cornice: deep board, stepped mouldings, gutter."""
    w.extrude(a, b, [(d, EV-.95), (d+.08, EV-.95), (d+.08, EV-.45), (d+.16, EV-.4), (d+.16, EV-.3), (d+.5, EV-.24), (d+.55, EV-.1), (d+.62, EV+.02), (d, EV+.05)], EA, *m, **K)


def rail(s, P, posts=1.1):
    """Teal railing along a line of floor points."""
    for h in (.12, .55, .98): tube(s, [(x, y, v+h) for x, y, v in P], .024, TE, 5)
    for (x0, y0, v0), (x1, y1, v1) in zip(P, P[1:]):
        L = math.dist((x0, y0), (x1, y1)); n = max(1, round(L/posts))
        for i in range(n+1): t = i/n; x, y, v = x0+(x1-x0)*t, y0+(y1-y0)*t, v0+(v1-v0)*t; tube(s, [(x, y, v-.05), (x, y, v+1.04)], .035, TE, 6)
        for i in range(n):
            q = [(x0+(x1-x0)*(i+k)/n, y0+(y1-y0)*(i+k)/n, v0+(v1-v0)*(i+k)/n) for k in (.12, .88)]; tube(s, [(q[0][0], q[0][1], q[0][2]+.14), (q[1][0], q[1][1], q[1][2]+.53)], .014, TE, 4); tube(s, [(q[0][0], q[0][1], q[0][2]+.53), (q[1][0], q[1][1], q[1][2]+.14)], .014, TE, 4)


def front(s):
    w = edge(s, (0, 0), (W, 0), 0); a, b = C-PH, C+PH; lo, hi = (z(1.95), z(3.95)), (z(5.05), z(7.4))
    for l, r, c in ((0, a, 2.05), (b, W, W-2.05)):
        cut(w, l, r, z(.95), EV, [(c-1.2, c+1.2, *lo), (c-1.2, c+1.2, *hi)], BR, .25); w.box(l, r, 0, z(.95), 0, .06, GR, 'flrt', **K); win(w, c-1.2, c+1.2, *lo); win(w, c-1.2, c+1.2, *hi)
        w.box(l, r, z(3.95), z(4.12), 0, .05, ST, 'flrtb', **K); w.box(l, r, z(7.4), z(7.66), 0, .05, ST, 'flrtb', **K)
        for q in ((c-1.35, c+1.35, z(7.95), z(8.03)), (c-1.35, c+1.35, z(8.78), z(8.86)), (c-1.35, c-1.27, z(8.03), z(8.78)), (c+1.27, c+1.35, z(8.03), z(8.78))): w.box(*q, 0, .035, BR, 'flrtb', **K)
        eaves(w, l, r, 0, (1, 0) if l == 0 else (0, 1))
    X = Wall(s, w.pt(0, 0, PV), w.u); r = 1.2; sp = z(7.45); T = z(9.55)                       # middle part with the arched window
    door_ = (C-1.75, C+1.75, FL, z(3.75)); cut(X, a, b, 0, z(4.6), [door_], BR, .35)
    for l, q in ((a, C-1.6), (C+1.6, b)): X.face(l, q, z(4.6), T, 0, BR, **Q)
    arched(X, C-1.6, C+1.6, z(4.6), T, [(C, r, z(4.75), sp)], BR, .25); sc.ring(X, C, sp, r+.02, r+.34, .06, 0, ST, 0, math.pi, 18); X.box(C-.14, C+.14, sp+r-.05, sp+r+.5, 0, .11, ST, 'flrtb', **K)
    for l, q in ((a, C-r-.3), (C+r+.3, b)): X.box(l, q, z(7.4), z(7.66), 0, .05, ST, 'flrtb', **K)
    for l, q in ((a, C-2.75), (C+2.75, b)): X.box(l, q, z(3.95), z(4.12), 0, .05, ST, 'flrtb', **K)
    win(X, C-r, C+r, z(4.75), sp-.12, 0, 2, False); X.box(C-r, C+r, sp-.12, sp+.06, -.27, -.1, FR, 'ftb', **K); n = 12
    for i in range(n):
        t0, t1 = math.pi*i/n, math.pi*(i+1)/n; p = [(C, sp+.06), (C+r*math.cos(t0), sp+.06+(r-.06)*math.sin(t0)), (C+r*math.cos(t1), sp+.06+(r-.06)*math.sin(t1))]; q = [X.pt(*v, -.2) for v in p]; s.quad([*q, q[2]], 'glass', uv=[(v[0]-C+3, v[1]-sp+2.4) for v in (*p, p[2])], extra=(90, 0, 0, 0), vv=[128]*4, dens=.3)
    for t in (math.pi/4, math.pi/2, 3*math.pi/4): tube(s, [X.pt(C, sp+.06, -.18), X.pt(C+r*math.cos(t), sp+.06+r*math.sin(t), -.18)], .025, FR, 4)
    sc.ring(X, C, sp+.02, r-.09, r, -.12, -.2, FR, 0, math.pi, 16)
    for u, f in ((a, False), (b, True)): w.side(u, 0, T, 0, PV, BR, f, **K)
    X.box(a, b, 0, z(.95), 0, .06, GR, 'flrt', **K); X.box(C-1.75, C+1.75, z(8.98), z(9.75), 0, .05, TN, 'flrtb', **K)
    # gable: brick field, broken cornice at the foot, dark raking cornice
    A = z(11.75); E = PH+.35; k = (A-EV)/E; top = lambda u: A-abs(u-C)*k-.5; n = 10
    for i in range(n): u0, u1 = a+(b-a)*i/n, a+(b-a)*(i+1)/n; y0, y1 = max(T, top(u0)), max(T, top(u1)); s.quad([X.pt(u0, T, 0), X.pt(u1, T, 0), X.pt(u1, y1, 0), X.pt(u0, y0, 0)], BR, uv=[(u0, T), (u1, T), (u1, y1), (u0, y0)], **K)
    for l, q in ((a, a+.95), (b-.95, b)): eaves(X, l, q, 0, (0, 0)); [(X.side(u, EV-.95, EV-.28, 0, .12, EA, f, **K), X.side(u, EV-.28, EV+.03, 0, .57, EA, f, **K)) for u, f in ((q, True), (l, False))]
    P = [(0, -.62), (.1, -.58), (.1, -.35), (.38, -.3), (.45, -.12), (.6, .02), (.6, .115), (0, .12)]
    for u0, u1 in ((C-E, C), (C, C+E)):
        y = lambda u: A-abs(u-C)*k
        for (d0, h0), (d1, h1) in zip(P, P[1:]): s.quad([X.pt(u0, y(u0)+h0, d0), X.pt(u1, y(u1)+h0, d0), X.pt(u1, y(u1)+h1, d1), X.pt(u0, y(u0)+h1, d1)], EA, **K)
        sl = 3.1/C; back = lambda u: -max(.05, (y(u)+.1-EV)/sl+.62); up(s, [X.pt(u0, y(u0)+.1, .6), X.pt(u1, y(u1)+.1, .6), X.pt(u1, y(u1)+.1, back(u1)), X.pt(u0, y(u0)+.1, back(u0))], SL, dens=.12)
    for u in (a-.12, W-.1, .1, b+.12): g = G(u, -.3)-.1; tube(s, [w.pt(u, g, .1), w.pt(u, EV-.3, .1)], .05, EA, 6)
    entrance(s, w, X)


def entrance(s, w, X):
    a, b = C-1.75, C+1.75; e = -.25; X.box(a, b, z(3.45), z(3.75), e-.1, e+.05, WO, 'fb', **K)
    X.face(a, b, FL, z(3.5), e-.12, WO, **K)
    for l, r in ((a, a+.85), (b-.85, b)): X.box(l, r, FL, FL+.6, e-.1, e, WO, 'ft', **K); sc.sash(X, l, r, FL+.6, z(3.45), e, (a-1, FL), False, 0, True, .12, WO, 0)
    for l, r in ((a+.87, C-.01), (C+.01, b-.87)): door(X, l, r, FL, z(3.45), WO, e, .35)
    # porch: paired columns, stone beam, metal cornice, balcony with a teal railing
    h = 2.75; o = PV+2.95; t0, t1 = z(3.85), z(4.4); fl = lambda u, d: w.pt(u, 0, d)[:2]
    w.box(C-h, C+h, 0, FL, 0, o, GR, 'flr', **K); w.flat(C-h-.05, C+h+.05, FL, 0, o+.05, ST, True, **K); w.box(C-h-.05, C+h+.05, FL-.16, FL, o, o+.05, ST, 'flrb', **K)
    for g in (-1, 1):
        for u, d in ((h-.28, o-.3), (h-.82, o-.3), (h-.28, o-.84), (h-.28, PV+.28)):
            c = fl(C+g*u, d); lathe(s, (*c, FL), [(.25, 0), (.25, .1), (.2, .16), (.21, .22), (.19, .26), (.185, 1.2), (.155, t0-FL-.2), (.18, t0-FL-.16), (.21, t0-FL-.08)], ST, 14, dens=.12); q = .21; prism(s, box(c[0]-q, c[0]+q, c[1]-q, c[1]+q), t0-.08, t0, ST, .12, ST)
    w.box(C-h, C+h, t0, t1, PV, o, ST, 'flrb', **K); Wall(s, w.pt(0, 0, o), w.u).extrude(C-h, C+h, [(0, t1), (.1, t1+.03), (.12, t1+.1), (.34, t1+.16), (.4, t1+.32), (0, t1+.36)], EA, 1, 1, **K)
    for u, f in ((C-h, False), (C+h, True)):
        for (d0, y0), (d1, y1) in zip([(0, t1), (.1, t1+.03), (.12, t1+.1), (.34, t1+.16), (.4, t1+.32), (0, t1+.36)], [(.1, t1+.03), (.12, t1+.1), (.34, t1+.16), (.4, t1+.32), (0, t1+.36)]):
            g = 1 if f else -1; q = [w.pt(u+g*d0, y0, PV), w.pt(u+g*d0, y0, o+d0), w.pt(u+g*d1, y1, o+d1), w.pt(u+g*d1, y1, PV)]; s.quad([q[1], q[0], q[3], q[2]] if f else q, EA, **K)
    y = t1+.36; w.flat(C-h-.1, C+h+.1, y, PV, o+.1, 'gravel', True, **K); P = [w.pt(u, y, d) for u, d in ((C-h+.05, PV+.1), (C-h+.05, o-.05), (C+h-.05, o-.05), (C+h-.05, PV+.1))]; rail(s, [tuple(p) for p in P], 1.35)
    w.box(C-1.05, C+1.05, t0+.02, t1+.14, o+.12, o+.18, BL, 'flrtb', **K); w.sign('hall', C, (t0+t1)/2+.08, o+.185, 1.95, .6); w.sign('number', C+2.0, (t0+t1)/2, o+.005, .4, .26)
    # stairs to the street and the ramp along the front on the north side
    g0 = G(C, -o-2.2); n = max(5, round((FL-g0)/.165)); r = (FL-g0)/n; sw = 1.35
    for i in range(n): v = FL-i*r; d = o+.05+i*.31; w.face(C-sw, C+sw, v-r, v, d+(0 if i == 0 else 0), ST, **K); (i < n-1) and w.flat(C-sw, C+sw, v-r, d, d+.31, ST, True, **K); [w.side(u, 0, v-r, d, d+.31, ST, f, **K) for u, f in ((C-sw, False), (C+sw, True))] if i < n-1 else None
    L = o+.05+(n-1)*.31
    for g in (-1, 1): q = lambda d, v: (*fl(C+g*(sw+.06), d), v); rail(s, [q(o-.02, FL), q(L+.15, g0+.05)], 1.0); w.box(min(C+g*sw, C+g*(sw+.16)), max(C+g*sw, C+g*(sw+.16)), 0, g0+.25, o, L+.1, GR, 'flrt', **K)
    for g in (-1, 1): x = C+g*(h-.02); rail(s, [(*fl(x, PV+.45), FL), (*fl(x, o-1.0), FL)], 1.0) if g > 0 else None; rail(s, [(*fl(x, o-.05), FL), (*fl(C+g*(sw+.06), o-.05), FL)], 1.2)
    x1 = .2; m = 8; u = [C-h-(C-h-x1)*i/m for i in range(m+1)]; ge = G(x1, -1.6)+.03; v = lambda q: FL+(ge-FL)*(C-h-q)/(C-h-x1)
    for p, q in zip(u, u[1:]): s.quad([w.pt(q, v(q), 2.2), w.pt(p, v(p), 2.2), w.pt(p, v(p), .85), w.pt(q, v(q), .85)], 'concrete', dens=.1); [s.quad([w.pt(q, 0, d), w.pt(p, 0, d), w.pt(p, v(p), d), w.pt(q, v(q), d)] if d > 1 else [w.pt(p, 0, d), w.pt(q, 0, d), w.pt(q, v(q), d), w.pt(p, v(p), d)], GR, **K) for d in (2.2, .85)]
    rail(s, [(*fl(C-h, 2.15), FL), (*fl(x1, 2.15), ge)], 1.3)


def sides(s):
    for i, (p, q) in enumerate((((W, 0), (W, D)), ((W, D), (0, D)), ((0, D), (0, 0)))):
        w = edge(s, p, q, 60+30*i); L = math.dist(p, q); cs = [1.9+4.0*k for k in range(5)] if i != 1 else [2.2, 14.1]; cs = [L-c for c in cs] if i == 2 else cs
        ops = [(c-.78, c+.78, lo, hi) for c in cs for lo, hi in ((z(1.95), z(3.95)), (z(5.05), z(7.4)))]; cut(w, 0, L, z(.95), EV, ops, BR, .25); w.box(0, L, 0, z(.95), 0, .06, GR, 'flrt', **K)
        for a, b, lo, hi in ops: win(w, a, b, lo, hi)
        for lo, hi in ((3.95, 4.12), (7.4, 7.66)): w.box(0, L, z(lo), z(hi), 0, .05, ST, 'flrtb', **K)
        eaves(w, 0, L)
        for c in cs:
            f = G(*[p[k]+(q[k]-p[k])*c/L+w.n[k]*.6 for k in (0, 1)])
            if z(.95)-f > .75: [sc.glass(w, c+g-.38, c+g+.38, f+.2, f+.62, .066, 0, (c-1, f-1), None, False) for g in (-.45, .45)]
    q = box(3.4, 14., D, 21.5); prism(s, q, 0, z(7.4), BR, .1, 'gravel')
    hip(s, (0, W, 0, D), EV+.05, z(13.0), 'y', SL, EA, .62, EA); c = (W-3.6, 9.5); prism(s, box(c[0]-.75, c[0]+.75, c[1]-.5, c[1]+.5), z(11), z(13.6), ST, .1, ST); prism(s, box(c[0]-.9, c[0]+.9, c[1]-.65, c[1]+.65), z(13.6), z(13.8), ST, .1, ST)


def cube(s, cx, cy, h, z0, z1, mat=WH):
    P = box(cx-h, cx+h, cy-h, cy+h); return [edge(s, P[i], P[(i+1) % 4], 20*i) for i in range(4)]


def tower(s):
    cx, cy = C, 4.3; z0, z1, z2, z3, z4 = z(10.5), z(14.0), z(17.0), z(20.0), z(22.0)
    for h, lo, hi in ((2.3, z0, z1), (1.65, z1, z2)):
        for w in cube(s, cx, cy, h, lo, hi):
            L = 2*h; w.face(0, L, lo, hi, 0, WH, **K); w.extrude(0, L, [(0, hi-.42), (.08, hi-.38), (.1, hi-.24), (.28, hi-.16), (.32, hi), (-.8, hi+.05)], WH, 1, 1, **K)
            for u in (.0, L-.28): w.box(u, u+.28, lo, hi-.42, 0, .06, WH, 'flr', **K)
            if h > 2:
                for l, r in ((.5, L/2-.12), (L/2+.12, L-.5)): [w.box(*q, 0, .04, WH, 'flrtb', **K) for q in ((l, r, hi-1.35, hi-1.29), (l, r, hi-.68, hi-.62), (l, l+.06, hi-1.29, hi-.68), (r-.06, r, hi-1.29, hi-.68))]
            else:
                y = (lo+hi)/2-.12; sc.ring(w, L/2, y, .78, .96, .09, 0, WH, n=28); sc.disc(w, L/2, y, .8, .04, BL, n=28)
                for i in range(12): t = math.pi*i/6; k = .085 if i % 3 == 0 else .05; c = w.pt(L/2+.66*math.sin(t), y+.66*math.cos(t), .055); r = w.u*math.sin(t)+w.z*math.cos(t); p = w.u*math.cos(t)-w.z*math.sin(t); s.quad([c-p*.022-r*k, c-p*.022+r*k, c+p*.022+r*k, c+p*.022-r*k] if np.dot(np.cross(r, p), w.n) < 0 else [c-p*.022-r*k, c+p*.022-r*k, c+p*.022+r*k, c-p*.022+r*k], GO, dens=.3)
                for ang, ln, wd in ((math.radians(305), .36, .035), (math.radians(60), .56, .026)): r = w.u*math.sin(ang)+w.z*math.cos(ang); p = w.u*math.cos(ang)-w.z*math.sin(ang); c = w.pt(L/2, y, .065); q = [c-p*wd-r*.1, c+p*wd-r*.1, c+p*wd*.4+r*ln, c-p*wd*.4+r*ln]; s.quad(q if np.dot(np.cross(q[1]-q[0], q[2]-q[0]), w.n) > 0 else q[::-1], GO, dens=.3)
    # open eight-sided belfry, bell-shaped cap, weather vane
    lathe(s, (cx, cy, z2), [(1.5, .04), (1.5, .3), (1.38, .34)], WH, 8, dens=.1, a0=math.pi/8, a1=math.pi/8+2*math.pi); s8 = [(cx+1.42*math.cos(math.pi/8+math.pi/4*i), cy+1.42*math.sin(math.pi/8+math.pi/4*i)) for i in range(8)]; flat_roof(s, s8, z2+.33, WH); sp = z3-1.15
    for i in range(8):
        p, q = s8[i], s8[(i+1) % 8]; w = edge(s, p, q, 5*i); L = math.dist(p, q); r = L/2-.17; arched(w, 0, L, sp-.02, z3-.42, [(L/2, r, sp-.02, sp)], WH, .22, 10); b = edge(s, q, p); arched(Wall(s, b.pt(0, 0, .22), b.u), .09, L-.09, sp-.02, z3-.38, [(L/2, r, sp-.02, sp)], WH, .01, 10); lathe(s, (*p, z2+.33), [(.17, 0), (.17, .1), (.125, .14), (.11, sp-z2-.45), (.16, sp-z2-.36), (.16, sp-z2-.3)], WH, 10, dens=.12)
        w.extrude(0, L, [(0, z3-.42), (.08, z3-.38), (.1, z3-.22), (.26, z3-.12), (.3, z3), (-.3, z3+.06)], WH, .414, .414, **K)
    lathe(s, (cx, cy, sp-.9), [(0, .01), (.38, 0), (.3, .2), (.2, .5), (.12, .74), (0, .75)], 'bronze', 14, .1); tube(s, [(cx, cy, sp-.2), (cx, cy, z3-.4)], .04, 'black', 5)
    s.quad([(cx+1.3, cy-1.3, z3-.4), (cx-1.3, cy-1.3, z3-.4), (cx-1.3, cy+1.3, z3-.4), (cx+1.3, cy+1.3, z3-.4)], WH, dens=.15)
    lathe(s, (cx, cy, z3+.02), [(1.42, 0), (1.3, .22), (1.18, .6), (1.02, 1.05), (.76, 1.5), (.4, 1.86), (.12, 2.02)], DM, 8, dens=.1, a0=math.pi/8, a1=math.pi/8+2*math.pi); lathe(s, (cx, cy, z4), [(.12, 0), (.16, .1), (.1, .22), (.17, .32), (.1, .46), (.03, .5)], DM, 10, dens=.2)
    t = z4+.45; tube(s, [(cx, cy, t), (cx, cy, t+1.6)], .025, 'black', 6); [tube(s, [(cx-dx*.42, cy-dy*.42, t+.65), (cx+dx*.42, cy+dy*.42, t+.65)], .014, 'black', 4) for dx, dy in ((1, 0), (0, 1))]; tube(s, [(cx-.45, cy-.2, t+1.3), (cx+.45, cy+.2, t+1.3)], .018, 'black', 4); q = [(cx-.5, cy-.22, t+1.12), (cx-.2, cy-.09, t+1.3), (cx-.5, cy-.22, t+1.5)]; [s.quad(k, 'black', dens=.3) for k in ([*q, q[2]], [q[1], q[0], q[2], q[2]])]


def wing(s):
    """Police wing: brick gable to the street over three glazed bays, long roof behind, and the flat link."""
    f = G((WING[0][0]+WING[1][0])/2, WING[0][1]-.8)+.03; ev = f+7.2; rg = f+10.4
    for i in range(4):
        p, q = WING[i], WING[(i+1) % 4]; w = edge(s, p, q, 200+40*i); L = math.dist(p, q)
        if i == 0:
            e = L/3; ops = [(e*(k+.5)-1.45, e*(k+.5)+1.45, f if k == 0 else f+.45, f+2.75) for k in range(3)]+[(e*(k+.5)-.5, e*(k+.5)+.5, f+4.7, f+6.2) for k in range(3)]; cut(w, 0, L, 0, ev, ops, BR, .25); w.box(0, L, 0, f+.35, 0, .05, GR, 'flrt', **K)
            for k in range(3):
                c = e*(k+.5); lo = ops[k][2]; pane(w, c-1.45, c+1.45, lo+.4 if k == 0 else lo, f+2.75, FR, -.15, .08, 3, 0, None); w.box(c-1.45, c+1.45, f+2.75, f+3.3, 0, .04, TN, 'flrtb', **K); sc.ring(w, c, f+1.75, 2.1, 2.35, .05, 0, ST, math.pi*.25, math.pi*.75, 12)
                if k == 0: w.box(c-1.45, c+1.45, f-.1, f+.4, -.25, -.13, FR, 'ft', **K); door(w, c+.05, c+.95, f, f+2.2, FR, -.1, .12); w.box(c-.95, c+.95, f+2.82, f+3.2, .04, .1, BL, 'flrtb', **K); w.sign('police', c, f+3.01, .105, 1.8, .34)
                win(w, c-.5, c+.5, f+4.7, f+6.2, 0, 1); [lathe(s, tuple(w.pt(c+g*1.85, f+2.35, .22)), [(0, 0), (.13, .06), (.17, .17), (.13, .28), (0, .34)], WH, 10, .2) for g in (-1, 1)]
            w.box(0, L, f+3.75, f+3.92, 0, .04, ST, 'flrtb', **K); c = L/2; n = 8; y = lambda u: rg-(rg-ev)*abs(u-c)/c
            for k in range(n): u0, u1 = L*k/n, L*(k+1)/n; s.quad([w.pt(u0, ev, 0), w.pt(u1, ev, 0), w.pt(u1, y(u1), 0), w.pt(u0, y(u0), 0)], BR, uv=[(u0, ev), (u1, ev), (u1, y(u1)), (u0, y(u0))], **K)
            D2 = math.dist(WING[1], WING[2]); pt = lambda u, d, h: w.pt(u, h, -d); h0 = ev-(rg-ev)/c*.5
            for m, k in ((pt(-.5, D2+.3, 0), pt(-.5, -.5, 0)), (pt(L+.5, -.5, 0), pt(L+.5, D2+.3, 0))): edge(s, m[:2], k[:2]).face(0, D2+.8, h0-.21, h0+.13, 0, EA, **K)
            for u0, u1 in ((-.5, c), (c, L+.5)):
                a, b = (y(0)-(rg-ev)/c*.5 if u0 < 0 else rg), (rg if u0 < 0 else y(L)-(rg-ev)/c*.5); up(s, [pt(u0, -.5, a+.12), pt(u1, -.5, b+.12), pt(u1, D2+.3, b+.12), pt(u0, D2+.3, a+.12)], SL, dens=.1); s.quad([w.pt(u0, a-.35, .5), w.pt(u1, b-.35, .5), w.pt(u1, b+.13, .5), w.pt(u0, a+.13, .5)], EA, **K); q = [pt(u0, -.5, a-.2), pt(u1, -.5, b-.2), pt(u1, D2+.3, b-.2), pt(u0, D2+.3, a-.2)]; s.quad(q if np.cross(q[1]-q[0], q[2]-q[0])[2] < 0 else q[::-1], EA, dens=.08)
        else:
            us = np.arange(2.2, L-1, 3.8) if i == 1 else []; ops = [(u-.5, u+.5, f+a, f+a+1.5) for u in us for a in (1.2, 4.7)]; cut(w, 0, L, 0, ev, ops, BR, .25); [win(w, *o, 0, 1) for o in ops]; w.box(0, L, ev-.2, ev+.02, 0, .5, EA, 'fb', **K)
            if i == 2: q = [w.pt(0, ev, 0), w.pt(L, ev, 0), w.pt(L/2, rg, 0)]; s.quad([*q, q[2]], BR, uv=[(0, 0), (L, 0), (L/2, 3.2), (L/2, 3.2)], **K)
    t = f+7.0; P = LINK if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(LINK, LINK[1:]+LINK[:1])) > 0 else LINK[::-1]; flat_roof(s, P, t-.3)
    for p, q in zip(P, P[1:]+P[:1]): L = math.dist(p, q); edge(s, p, q, 400).face(0, L, 0, t, 0, BR, **Q); edge(s, p, q).box(0, L, t, t+.12, -.25, .05, ST, 'flrtb', **K); edge(s, q, p).face(0, L, t-.3, t, .25, BR, **K)


def grounds(s):
    x = C+4.4; y = -4.6; v = G(x, y); tube(s, [(x, y, v), (x, y, v+7.5)], .05, 'steel', 8, .035); lathe(s, (x, y, v+7.5), [(.02, 0), (.09, .06), (.09, .14), (0, .2)], GO, 8)
    x = C+2.4; y = -7.0; v = G(x, y); prism(s, box(x-.8, x+.8, y-.22, y+.2), v+.42, v+.46, 'black', .3, 'black'); [edge(s, (x-.8, y+.2), (x+.8, y+.2)).box(0, 1.6, v+k, v+k+.07, -.05, 0, 'black', 'flrtb', dens=.2) for k in (.52, .64, .76, .88)]
    bk = edge(s, (x+.8, y+.25), (x-.8, y+.25)); [bk.face(0, 1.6, v+k, v+k+.07, 0, 'black', dens=.2) for k in (.52, .64, .76, .88)]; [tube(s, [(x+g*.7, y+d, v), (x+g*.7, y+d, v+(.95 if d > 0 else .44))], .03, 'black', 5) for g in (-1, 1) for d in (-.18, .18)]


def build(s): front(s); sides(s); tower(s); wing(s); grounds(s)


PAVE = 1
TINT = {ST: 'c3b79c', TN: 'c4a878', GR: '6a665f', EA: '3a3431', SL: '6b6d6c', WH: 'dcdcd6', DM: '98917d', TE: '7fa595', BL: '22336e', GO: 'c9a050', WO: '6e3b1e', FR: '6d6252', BR: '85503f'}
PAINT = {BR: ('common', 4.0, .9, .45)}
ROUGH = {WH: .55, EA: .5, TE: .5, BL: .5, GO: .4, WO: .5, FR: .55, SL: .9, DM: .6}
_o = PV+2.95
SITE = dict(id='osm-way-266546793', name='Fairport Village Hall', also=['osm-way-266546802', 'osm-way-266546806'], origin=P0, deg=DEG, base=BASE, build=build, seed=1906,
            solids=[(z(12), box(0, W, 0, D)), (FL, box(C-2.8, C+2.8, -_o, 0)), (z(16.5), box(C-1.7, C+1.7, 2.6, 6.)), (z(7), box(3.4, 14, D, 21.5)), (z(8.5), WING), (z(6.8), LINK), (FL-.45, box(3.4, C-2.8, -2.2, -.85))],
            forecourt=[(16.4, -9), (29.6, -9), (29.6, 13.2), (17.4, 13.2), (16.4, 13)], clear=[box(1, W+3, -19, -8), box(-1, W+14, -8, 0), box(W, W+13, 0, 14)])
