"""First Baptist Church of Fairport, 94 South Main Street at Church Street, 1876-77, J. R. Thomas.

Front, tower and north side follow three photographs (looked at only); the plan is the mapped outline and the spire height the published 184 feet.
South side beyond the first bays, transept ends and the back are estimates in the same pattern. The ridge is drawn 0.6 m north of the plan's middle so that
the front bays fit beside the tower as they do in the photographs.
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
from village import frame_of, walk, wgable, gothic, Wall_at, door

P0, P1 = (12328.441, -6403.625), (12329.004, -6387.658); BASE = -4.; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
BR, WH, ST, SL, SP, DO, GN, BD = ('firstbaptist_'+n for n in ('brick', 'white', 'stone', 'slate', 'spire', 'door', 'steps', 'board'))
GM, FL = 3.3, 4.3; EV, RG = 13.1, 23.4; C, X0, X1, YB = 8.6, 1.22, 15.98, 34.62; TX, TY, TW = -1.0, -.9, 5.2; TOP, TIP = 29.3, GM+56.1


def stringc(w, a, b, z, h=.2, d=.08): w.box(a, b, z, z+h, 0, d, WH, 'flrtb', **K)


def plinth(w, a, b, z=4.25): w.face(a, b, 0, z, .12, ST, **Q); w.box(a, b, z, z+.12, 0, .16, WH, 'ftb', **K)


def cap(w, u0, u1, z0, z1, d0, d1):
    """Sloping white stone on a buttress, in three laps."""
    n = 3
    for i in range(n):
        a, b = z0+(z1-z0)*i/n, z0+(z1-z0)*(i+1)/n; e, f = d0+(d1-d0)*i/n+.07, d0+(d1-d0)*(i+1)/n+.07; w.s.quad([w.pt(u0, a+.12, e), w.pt(u1, a+.12, e), w.pt(u1, b, f), w.pt(u0, b, f)], WH, dens=.1); w.box(u0, u1, a, a+.12, 0, e, WH, 'fb', **K)
        for u, g in ((u0, -1), (u1, 1)): q = [w.pt(u, a, 0), w.pt(u, a, e), w.pt(u, b, f), w.pt(u, b, 0)]; w.s.quad(q[::-1] if g > 0 else q, WH, dens=.08)


def rose(w, c, z, r, d):
    """Tracery of the round window: hub, twelve spokes, a ring of small arches."""
    sc.ring(w, c, z, .16, .32, d+.1, d, WH, n=14); sc.ring(w, c, z, r*.93, r, d+.1, d, WH, n=28)
    for i in range(12):
        t = i*math.pi/6; e = lambda x, y: w.pt(c+math.cos(t)*x-math.sin(t)*y, z+math.sin(t)*x+math.cos(t)*y, d+.08); w.s.quad([e(.3, -.035), e(r*.95, -.035), e(r*.95, .035), e(.3, .035)], WH, dens=.12)
        m = t+math.pi/12; k = r*.76; w.s.quad([e(k, .035), e(k+.06, .035), w.pt(c+(k+.2)*math.cos(m), z+(k+.2)*math.sin(m), d+.08), w.pt(c+(k+.14)*math.cos(m), z+(k+.14)*math.sin(m), d+.08)], WH, dens=.1); m2 = t-math.pi/12; w.s.quad([e(k+.06, -.035), e(k, -.035), w.pt(c+(k+.14)*math.cos(m2), z+(k+.14)*math.sin(m2), d+.08), w.pt(c+(k+.2)*math.cos(m2), z+(k+.2)*math.sin(m2), d+.08)], WH, dens=.1)


def front(s):
    w = edge(s, (0, 0), (X1, 0)); T = lambda u: RG-.05-(RG-EV)*abs(u-C)/(X1-C); B = Wall_at(w, -.16); a = TX+TW; l, r = 5.1, 12.9; z = FL
    gothic(w, a, X1, 0, T, [('b', C, 2.55, 3.9, 14.6), ('b', l, .72, 3.9, 14.6), ('b', r, 1.35, 3.9, 13.4)], BR, .16, None, (C,))
    ops = [('d', C, 1.15, z, 6.9), ('d', C-2.02, .5, z, 6.9), ('d', C+2.02, .5, z, 6.9), ('p', C-1.95, .27, 10.0, 11.2), ('p', C+1.95, .27, 10.0, 11.2), ('o', C, 2.0, 0, 15.6)]
    for c, k in ((l, .3), (r, .36)): ops += [('p', c-k, .22+.04*(c == r), 4.9, 6.4), ('p', c+k, .22+.04*(c == r), 4.9, 6.4), ('p', c, .42, 9.1, 11.1), ('p', c, .4, 13.6, 13.68)]
    gothic(B, a, X1, 0, lambda u: T(u)-.4, ops, BR, .3, WH, (C,), .22); rose(B, C, 15.6, 2.0, -.3)
    # doors under a white gable
    for c, h, n in ((C, 1.15, 2), (C-2.02, .5, 1), (C+2.02, .5, 1)): door(B, c-h, c+h, z, 6.75, DO, -.3, .5) if n == 1 else (door(B, c-h, c, z, 6.75, DO, -.3, .5), door(B, c, c+h, z, 6.75, DO, -.3, .5)); B.box(c-h, c+h, 6.75, 6.9, -.3, -.2, WH, 'fb', **K); sc.glass(B, c-h, c+h, 6.9, 6.9+1.75*h, -.28, 0, (c-1.4, 5.), None, None)
    for g in (-1, 1):
        q = [(C+g*1.85, 8.2), (C+g*1.5, 8.2), (C, 10.85), (C, 11.6)]; P = [w.pt(u, y, .3) for u, y in q]; P = P if g < 0 else P[::-1]; s.quad(P, WH, dens=.12); k = [w.pt(q[0][0], q[0][1], .3), w.pt(C, 11.6, .3), w.pt(C, 11.6, -.16), w.pt(q[0][0], q[0][1], -.16)]; up(s, k, WH, dens=.12); m = [w.pt(q[1][0], q[1][1], .3), w.pt(C, 10.85, .3), w.pt(C, 10.85, -.16), w.pt(q[1][0], q[1][1], -.16)]; n = np.cross(m[1]-m[0], m[3]-m[0])[2]; s.quad(m if n < 0 else [m[1], m[0], m[3], m[2]], WH, dens=.12)
        x0, x1 = sorted((C+g*1.75, C+g*2.7)); w.box(x0, x1, 8.2, 8.8, -.16, .22, WH, 'flrtb', **K); tube(s, [w.pt(C+g*1.32, z, .02), w.pt(C+g*1.32, 6.9, .02)], .09, 'firstbaptist_granite', 10); w.box(C+g*1.32-.14, C+g*1.32+.14, 6.75, 6.95, -.1, .14, WH, 'flrtb', **K)
    s.quad([w.pt(C-1.5, 8.2, .1), w.pt(C+1.5, 8.2, .1), w.pt(C, 10.85, .1), w.pt(C, 10.85, .1)], BR, uv=[(0, 0), (3, 0), (1.5, 2.6), (1.5, 2.6)], **K); sc.ring(w, C, 9.35, 0, .28, .14, .1, WH, n=14)
    # piers, bands, coping
    for u in (C-2.85, C+2.85): w.box(u-.16, u+.16, 0, T(u)-1.0, 0, .2, BR, 'flr', **Q); w.box(u-.2, u+.2, T(u)-1.5, T(u)-.8, 0, .26, WH, 'flrtb', **K); w.box(u-.5, u+.5, 12.6, 13.1, 0, .24, WH, 'flrtb', **K)
    plinth(w, a, C-2.6); plinth(w, C+2.6, X1); wgable(w, X0, X1, 0, -YB, EV, RG, SL, WH, .32)
    # corner pinnacle on the right
    x0, x1, y0, y1 = 14.75, 16.2, -.3, 1.1; cx, cy = (x0+x1)/2, (y0+y1)/2
    for h, k, m in (((0, 11.6), .14, BR), ((11.6, 18.0), 0, BR)): prism(s, box(x0-k, x1+k, y0-k, y1+k), *h, m, .06, m)
    q = lambda k, z: [(x0-k, y0-k, z), (x1+k, y0-k, z), (x1+k, y1+k, z), (x0-k, y1+k, z)]
    for k0, z0, k1, z1 in ((.24, 11.6, 0, 12.6), (.12, 18.1, -.72, 22.2)): a_, b_ = q(k0, z0), q(k1, z1); [up(s, [a_[i], a_[(i+1) % 4], b_[(i+1) % 4], b_[i]], WH if z0 < 15 else ST, dens=.12) for i in range(4)]
    [prism(s, box(x0-.07, x1+.07, y0-.07, y1+.07), h, h+.18, WH, .1, WH) for h in (13.6, 14.7, 16.2, 17.92)]; [sc.ring(e, .72, 14.25, 0, .24, .06, 0, WH, n=12) for e in (edge(s, (x0, y0), (x1, y0)), edge(s, (x1, y0), (x1, y1)))]
    # steps
    for i in range(4): prism(s, box(C-3.1, C+3.1, -.5-.4*(4-i), .1), 0, FL-.02-.24*(3-i), GN, .1, GN)
    for u in (C-3.0, C, C+3.0): P = [(u, -.45, FL+.92), (u, -2., FL+.05)]; tube(s, P, .03, 'black', 5); [tube(s, [(u, y, FL-.8), (u, y, h)], .025, 'black', 4) for _, y, h in P]


def tower(s):
    O = box(TX, TX+TW, TY, TY+TW); c = TW/2
    for i in range(4):
        w = edge(s, O[i], O[(i+1) % 4], 9*i); full = i in (0, 3); lo = 9. if i == 2 else 0; ops = []
        if i == 0: ops = [('p', c+k*.74, .25, 4.9, 6.5) for k in (-1, 0, 1)]+[('p', c, .4, 9.4, 11.1)]
        if i == 3: ops = [('d', c, .85, FL, 6.5), ('p', c-.55, .3, 9.8, 11.2), ('p', c+.55, .3, 9.8, 11.2)]
        gothic(w, 0, TW, lo, 28., ops+[('p', c, .42, 15.6, 15.7), ('d', c, 1.0, 21.0, 24.0)], BR, .3, WH, (), .26); L = -.22
        n = 13
        for j in range(n): z = 21.05+j*.34; hw = 1.0 if z < 24 else max(.05, 1.0*(2*math.sqrt(max(0, 1-((z-24)/2)**2))-1)); w.s.quad([w.pt(c-hw, z, L+.1), w.pt(c+hw, z, L+.1), w.pt(c+hw, z+.3, L-.1), w.pt(c-hw, z+.3, L-.1)], ST, dens=.12)
        w.face(c-1., c+1., 21., 25.75, -.34, 'black', dens=.06); w.box(c-.05, c+.05, 21., 25.6, L, L+.16, WH, 'flr', **K); w.box(.95, TW-.95, 20.55, 20.75, 0, .1, WH, 'ftb', **K)
        for u0, u1 in ((-.36, .95), (TW-.95, TW+.36)):
            if full: w.box(u0, u1, 0, 12.6, 0, .36, BR, 'flr', **Q); cap(w, u0, u1, 12.6, 14.1, .36, .16)
            v0, v1 = max(u0, -.16), min(u1, TW+.16); w.box(v0, v1, max(lo, 0), 19.6, 0, .16, BR, 'flr', **Q); cap(w, v0, v1, 19.6, 21.1, .16, -.05)
        if full: plinth(Wall_at(w, .36), -.36, .95); plinth(Wall_at(w, .36), TW-.95, TW+.36); (plinth(w, .95, TW-.95) if i == 0 else (plinth(w, .95, c-.9), plinth(w, c+.9, TW-.95)))
        if i == 3: door(w, c-.85, c+.85, FL, 6.4, DO, -.28, .4); sc.glass(w, c-.85, c+.85, 6.4, 8., -.27, 0, (c-1.4, 5.), None, None); [prism(s, box(TX-.4-.35*(3-k), TX, TY+c-1.3, TY+c+1.3), 0, FL-.02-.25*(2-k), GN, .1, GN) for k in range(3)]
        w.box(-.12, TW+.12, 27.0, 27.15, 0, .12, WH, 'fb', **K); [w.box(u-.1, u+.1, 27.15, 27.95, 0, .2, WH, 'flrb', **K) for u in np.linspace(.1, TW-.1, 13)]; w.box(-.3, TW+.3, 27.95, 28.5, 0, .3, WH, 'fb', **K); w.box(-.48, TW+.48, 28.5, 28.85, 0, .48, WH, 'fbt', **K); w.box(-.3, TW+.3, 28.85, TOP, 0, .3, WH, 'ft', **K)
        # white gablet with trefoil at the spire's foot
        X = Wall_at(w, .18); X.s.quad([X.pt(.55, TOP, 0), X.pt(TW-.55, TOP, 0), X.pt(c, 35., 0), X.pt(c, 35., 0)], WH, uv=[(0, 0), (4, 0), (2, 5), (2, 5)], dens=.15); wgable(X, .55, TW-.55, 0, -2.8, TOP, 35.05, SP, WH, .16)
        [sc.ring(X, c+a, 30.8+b, 0, .2, .03, .0, 'black', n=10) for a, b in ((-.2, 0), (.2, 0), (0, .34))]; sc.ring(X, c, 30.92, .5, .62, .07, 0, WH, n=18); X.s.quad([X.pt(c-.22, 32., .02), X.pt(c+.22, 32., .02), X.pt(c, 33., .02), X.pt(c, 33., .02)], 'black', dens=.1)
    # spire: eight sides, spread at the foot
    cx, cy = TX+c, TY+c; ring_ = lambda r, z: [(cx+r/math.cos(math.pi/8)*math.cos(math.pi/8+i*math.pi/4), cy+r/math.cos(math.pi/8)*math.sin(math.pi/8+i*math.pi/4), z) for i in range(8)]; L = [(2.75, TOP-.05), (2.05, 32.2), (1.62, 36.2), (1.1, 44.), (.55, 52.), (.05, TIP-.6)]
    for (r0, z0), (r1, z1) in zip(L, L[1:]): A, B = ring_(r0, z0), ring_(r1, z1); [s.quad([A[i], A[(i+1) % 8], B[(i+1) % 8], B[i]], SP, uv=[(i*2, z0), (i*2+2*r0/2.75, z0), (i*2+2*r1/2.75, z1), (i*2, z1)], dens=.05) for i in range(8)]
    lathe(s, (cx, cy, TIP-.9), [(.06, 0), (.16, .2), (.06, .4), (.03, .5), (.02, .9), (0, .92)], SP, 8)


def bays(w, a, b, n, extra=()):
    """Side wall: small arched windows below, tall ones in blind arches above, white string between."""
    e = (b-a)/n; cs = [a+(i+.5)*e for i in range(n)]; r = min(1.15, e*.36); gothic(w, a, b, 0, EV, [('b', c, r, 8.45, 10.9) for c in cs], BR, .15); B = Wall_at(w, -.15); gothic(B, a, b, 8.3, EV-.1, [('p', c, .52, 8.75, 10.75) for c in cs], BR, .28, WH, (), .2)
    F = Wall_at(w, .0); [(F.box(c-.62, c+.62, 4.9, 5.0, 0, .1, WH, 'flrtb', **K), low(F, c)) for c in cs]; plinth(w, a, b); stringc(w, a, b, 8.25); [w.box(u-.22, u+.22, 0, 11.2, 0, .16, BR, 'flr', **Q) or w.box(u-.24, u+.24, 11.2, 11.6, 0, .2, WH, 'flrtb', **K) for u in [a+i*e for i in range(1, n)]]


def low(w, c, r=.46, lo=5.0, sp=6.1):
    """Ground-floor window set on the wall face: white pointed frame round dark glass."""
    P = [(c-r+2*r*math.cos(x), sp+2*r*math.sin(x)) for x in np.linspace(0, math.pi/3, 6)]; P = P+[(2*c-u, z) for u, z in P[-2::-1]]; v = lambda u, z: w.pt(u, z, .03); w.s.quad([v(c-r, lo), v(c+r, lo), v(c+r, sp), v(c-r, sp)], 'glass', uv=[(1, 1), (1.9, 1), (1.9, 2.1), (1, 2.1)], extra=(40, 0, 0, 0), vv=[0, 0, 200, 200], dens=.2)
    [w.s.quad([v(c, sp), v(*a), v(*b), v(*b)], 'glass', uv=[(1.4, 2.1), (1.8, 2.2), (1.5, 2.6), (1.5, 2.6)], extra=(40, 0, 0, 0), vv=[200, 220, 255, 255], dens=.2) for a, b in zip(P, P[1:])]; X = [(c-r+(2*r+.2)*math.cos(x), sp+(2*r+.2)*math.sin(x)) for x in np.linspace(0, math.acos(r/(2*r+.2)), 6)]; X = X+[(2*c-u, z) for u, z in X[-2::-1]]; q = lambda u, z: w.pt(u, z, .1); [w.s.quad([q(*P[i]), q(*X[i]), q(*X[i+1]), q(*P[i+1])], WH, dens=.12) for i in range(len(P)-1)]; w.box(c-.025, c+.025, lo, sp+r*1.5, .03, .07, WH, 'flr', dens=.15); w.box(c-r, c+r, sp-.02, sp+.03, .03, .07, WH, 'ftb', dens=.15)


def nave(s):
    w = edge(s, (X0, 19.9), (X0, TY+TW), 40); bays(w, 0, 19.9-TY-TW, 4)
    w = edge(s, (X1, 0), (X1, 21.53), 70); u0, u1 = 1.1, 5.1; c = (u0+u1)/2+.05; gothic(w, u0, u1, 0, lambda u: 17.1-4.*abs(u-(u0+u1)/2)/2.-.05, [('b', c, 1.25, 8.45, 11.1)], BR, .15, None, ((u0+u1)/2,)); gothic(Wall_at(w, -.15), u0, u1, 8.3, 14., [('p', c, .62, 8.75, 11.0)], BR, .28, WH); low(w, c); plinth(w, u0, u1); stringc(w, u0, u1, 8.25); wgable(w, u0, u1, .02, -5., EV, 17.1, SL, WH, .25); sc.ring(w, (u0+u1)/2, 15.2, 0, .32, .08, 0, WH, n=16); w.box(u1-.1, u1+.25, 11.8, 13., 0, .3, WH, 'flrtb', **K); bays(w, u1, 21.53, 4)
    w.face(0, u0, 0, EV, 0, BR, **Q); lathe(s, (12.4, 12.5, 16.5), [(.3, 0), (.3, 2.2), (.5, 2.25), (.5, 2.9), (0, 3.)], 'steel', 12)


def transept(s):
    for w, L, back in ((edge(s, (-4.03, 30.6), (-4.03, 19.74), 90), 10.86, 12.), (edge(s, (19.89, 21.53), (19.89, 32.26), 110), 10.73, 11.)):
        c = L/2; zr = 20.2; T = lambda u: zr-.05-(zr-EV)*abs(u-c)/c; gothic(w, 0, L, 0, T, [('b', c, 2.7, 8.45, 11.6)], BR, .16, None, (c,)); B = Wall_at(w, -.16); gothic(B, 0, L, 8.3, lambda u: T(u)-.4, [('p', c, .85, 8.75, 12.), ('p', c-1.75, .45, 8.75, 11.2), ('p', c+1.75, .45, 8.75, 11.2)], BR, .3, WH, (c,)); [low(w, u) for u in (c-2.7, c, c+2.7)]; plinth(w, 0, L); stringc(w, 0, L, 8.25); sc.ring(w, c, 17.7, 0, .38, .08, 0, WH, n=16); wgable(w, 0, L, 0, -back, EV, zr, SL, WH, .3)
        for u0, u1 in ((0, .75), (L-.75, L)): w.box(u0, u1, 0, 10.2, 0, .35, BR, 'flr', **Q); cap(w, u0, u1, 10.2, 11.3, .35, .02); plinth(Wall_at(w, .35), u0, u1)
    for a, b, one in (((-4.03, 19.74), (X0, 19.74), 1), ((X0, 30.6), (-4.03, 30.6), 0), ((X1, 21.53), (19.89, 21.53), 1), ((19.89, 32.26), (X1, 32.26), 0)): w = edge(s, a, b, 130); L = math.dist(a, b); bays(w, 0, L, 1)


def rear(s):
    w = edge(s, (X1, YB), (X0, YB), 160); L = X1-X0; c = L/2; T = lambda u: RG-.05-(RG-EV)*abs(u-c)/c; gothic(w, 0, L, 0, T, [('o', c, 1.2, 0, 16.)], BR, .3, WH, (c,)); plinth(w, 0, L); stringc(w, 0, L, 8.25); [low(w, u) for u in (3.5, L-3.5)]
    for P, z in (([(-1.27, 30.6), (X0, 30.6), (X0, YB), (-1.27, YB)], 8.4), ([(X1, 32.26), (16.86, 32.26), (16.86, YB), (X1, YB)], 8.4)): flat_roof(s, P, z, SL); [edge(s, P[i], P[(i+1) % 4]).face(0, math.dist(P[i], P[(i+1) % 4]), 0, z+.1, 0, BR, **Q) for i in range(4)]


def signboard(s):
    a, b = np.array([-3.9, -2.4]), np.array([-2.5, -3.9]); g = min(G(*a), G(*b))-.28; w = edge(s, tuple(a), tuple(b)); L = math.dist(a, b)
    if np.dot(np.array(w.pt(0, 0, 1)[:2])-a, a-np.array([5, 5])) < 0: w = edge(s, tuple(b), tuple(a))
    w.box(0, L, g+.5, g+2.1, -.16, .16, BD, 'flrtb', **K); v = Wall(s, w.pt(L, 0, -.16), -w.u); v.face(0, L, g+.5, g+2.1, 0, BD, **K); prism(s, [tuple(w.pt(u, 0, d)[:2]) for u, d in ((.05, .2), (L-.05, .2), (L-.05, -.2), (.05, -.2))], g-.2, g+.5, BR, .1, ST)
    for x in (w, v): d = .17 if x is w else .01; x.face(.1, L-.1, g+.6, g+2.0, d, WH, **K); x.sign('board', L/2, g+1.35, d+.01, L-.4, 1.15)


def build(s): front(s); tower(s); nave(s); transept(s); rear(s); signboard(s)


PAVE = 1
TINT = {BR: '5c2a2a', WH: 'cfccc0', ST: '8c8577', SL: '7b7f80', SP: '3b3c40', DO: '3f2a20', GN: '6f7a70', BD: '4b3a2a', 'firstbaptist_granite': '7a5a52'}
PAINT = {BR: ('common', 4.0, .8, .45), ST: ('rockface', [.95, .8, .68], .92, .7)}
ROUGH = {SL: .8, SP: .75, WH: .8, DO: .6, GN: .9}
OUT = [(0, 4.3), (TX, 4.3), (TX, TY), (TX+TW, TY), (TX+TW, 0), (14.6, 0), (14.6, -.4), (16.3, -.4), (15.98, 1.2), (15.98, 21.53), (19.88, 21.53), (19.89, 32.26), (16.86, 32.26), (16.85, 34.62), (-1.27, 34.62), (-1.28, 30.59), (-4.03, 30.6), (-4.03, 19.74), (.01, 19.74)]
SITE = dict(id='osm-way-256180874', name='First Baptist Church of Fairport', origin=P0, deg=DEG, base=BASE, build=build, seed=1876, solids=[(RG, OUT), (TIP, box(TX, TX+TW, TY, TY+TW))],
            forecourt=[(4.3, 0), (4.3, -4.), (15., -4.), (15., 0)], clear=[box(-5, 17, -5, 0), box(-3.5, 0, -1, 6)])
