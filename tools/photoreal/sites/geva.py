"""Geva Theatre Center, 75 Woodbury Boulevard: the 1868 armory by Andrew J. Warner, red brick with grey stone corner blocks and hooded triple windows, and the 1907 two-storey front along Clinton Avenue.

Woodbury front, Clinton side and back read by eye off six photographs (Visit Rochester, TheatreROCS, Wikimedia Commons, WHEC and Alamy, looked at only), scaled to the mapped width; the back is as it was in April 2026, when the old round
stage-door sign had been painted over. Roof equipment from the State aerial. Outline: OpenStreetMap, height LiDAR. The west wall by the car park is an estimate. Show banners are plain cloth and the street display shows only the theatre's name.
Building frame: origin at the Clinton corner of the main front, x along Woodbury toward the river, y into the block.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K, dentils
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import frame_of, cut, lights, door, arched

P0, P1 = (-729.889, -7.597), (-753.438, -11.089); BASE = 11.3; DEG, AT = frame_of(P0, P1); L, D, W2 = 23.8, 53.2, 30.2; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
BR, ST, SM, SF, CR, MA, BU, GO, DK, DR, CO, RD, ML, SR = ('geva_'+n for n in ('brick', 'stone', 'smooth', 'sash', 'cream', 'maroon', 'bulb', 'gold', 'dark', 'stage', 'coping', 'red', 'cloth', 'leafred'))
G = -1.6; BT, STR, TOP, RF, WT = .9, 11.83, 13.66, 12.85, 11.6; A, B = 7.1, 16.7; Y0, Y1, XA = 9.73, 42.4, -6.1
LO, UP = (2.17, 4.47), (7.14, 10.38)


def trio(c, z): return [(c+g*.86, .23, *z) for g in (-1, 0, 1)]


def dress(w, c, z):
    """Sashes, joined stone hoods and sill of one group of three."""
    for u, r, lo, sp in trio(c, z):
        sc.sash(w, u-r, u+r, lo, sp+r, -.2, (u-1, lo-.9), True, 0., bool(sc.rng.random() < .3), .05, SF); sc.ring(w, u, sp, r+.04, .43, .1, 0, SM, 0, math.pi, 12); w.box(u-r-.04, u-r, lo, sp, 0, .015, SF, 'fl', **K); w.box(u+r, u+r+.04, lo, sp, 0, .015, SF, 'fr', **K)
    for g in (-1, 1): e = c+g*(.86+.33); w.box(e-.1, e+.1, z[1]-.28, z[1], 0, .1, SM, 'flrb', **K)
    w.box(c-1.38, c+1.38, z[0]-.16, z[0], 0, .1, SM, 'flrtb', **K)


def blocks(w, u, side, z0=BT, z1=STR-.1, h=.42):
    n = round((z1-z0)/h); e = (z1-z0)/n
    for i in range(n): l = .78 if i % 2 else .5; a, b = (u, u+l) if side > 0 else (u-l, u); w.box(a, b, z0+i*e+.012, z0+(i+1)*e-.012, 0, .05, SM, 'flrtb', **Q)


def crest(w, a, b, m0=0, m1=0):
    w.box(a, b, STR, STR+.07, 0, .05, BR, 'ftb', **K); dentils(w, a, b, 12.38, 12.74, .17, BR, .34); w.box(a, b, 12.3, 12.38, 0, .06, BR, 'ftb', **K); w.extrude(a, b, [(0, 12.74), (.2, 12.74), (.2, 12.88), (.33, 12.95), (.33, 13.05), (0, 13.1)], SM, m0, m1, **K); w.box(a, b, TOP, TOP+.12, -.35, .07, CO, 'flrtb', **K); w.face(a, b, TOP-.0, TOP, 0, BR, **Q)


def wall(w, a, b, lo=(), hi=(), z0=G, base=True, zlo=None):
    """Brick wall with rows of round-headed openings, stone base and crest."""
    if base: w.box(a, b, G, BT, 0, .1, ST, 'flrt', **Q)
    z = max(z0, BT if base else z0)
    if zlo is None: arched(w, a, b, z, 6., [o for c in lo for o in trio(c, LO)], BR, .3); z = 6.
    arched(w, a, b, z, TOP, [o for c in hi for o in trio(c, UP if zlo is None else (zlo, UP[1]))], BR, .3); [dress(w, c, LO) for c in lo]; [dress(w, c, UP if zlo is None else (zlo, UP[1])) for c in hi]


def canopy(w, c):
    """Maroon half-dome over the doors: bulbs along both edges of the band, red posts on stone blocks."""
    a, z0, z1, z2 = 3.15, 3.35, 4.95, 6.9; n = 22; R = [(-a, 0.)]+[(-a*math.cos(math.pi*i/n), 1.1+2.6*math.sin(math.pi*i/n)) for i in range(n+1)]+[(a, 0.)]; P = lambda u, d, z: w.pt(c+u, z, d); s = w.s; m = 6; sh = [(math.cos(j/m*math.pi/2), z1+(z2-z1)*math.sin(j/m*math.pi/2)) for j in range(m+1)]
    for i, ((u0, d0), (u1, d1)) in enumerate(zip(R, R[1:])):
        q = [P(u0, d0, z0), P(u1, d1, z0), P(u1, d1, z1), P(u0, d0, z1)]; s.quad(q, ML, dens=.12); k = .985; v = [P(u1*k, d1*k, z0), P(u0*k, d0*k, z0), P(u0*k, d0*k, z1), P(u1*k, d1*k, z1)]; s.quad(v, ML, dens=.12)
        for (k0, h0), (k1, h1) in zip(sh, sh[1:]):
            q = [P(u0*k0, d0*k0, h0), P(u1*k0, d1*k0, h0), P(u1*k1, d1*k1, h1), P(u0*k1, d0*k1, h1)]
            if k1 < 1e-6: q[3] = q[2]
            s.quad(q, ML, dens=.12); f = np.array([0, 0, .03]); v = [q[1]-f, q[0]-f, q[3]-f, q[2]-f]; s.quad(v, ML, dens=.12)
        if i % 2 == 0: tube(s, [P(u0*k, d0*k, h+.012) for k, h in sh], .018, MA, 4, dens=.2)
        l = math.hypot(u1-u0, d1-d0); t = np.array([(u1-u0)/l, (d1-d0)/l]); k = max(1, round(l/.21))
        for j in range(k):
            u, d = u0+(u1-u0)*(j+.5)/k, d0+(d1-d0)*(j+.5)/k; o = (t[1]*-1, t[0]); nx, nd = -t[1], t[0]
            if nx*u+nd*(d-.8) < 0: nx, nd = -nx, -nd
            for z in (z0+.13, z1-.13): e = .05; s.quad([P(u-t[0]*e+nx*.015, d-t[1]*e+nd*.015, z-e), P(u+t[0]*e+nx*.015, d+t[1]*e+nd*.015, z-e), P(u+t[0]*e+nx*.015, d+t[1]*e+nd*.015, z+e), P(u-t[0]*e+nx*.015, d-t[1]*e+nd*.015, z+e)], BU, dens=.3)
    for z in (z0+.02, z1-.02): tube(s, [P(u*.985, d*.985, z) for u, d in R], .03, DK, 5, dens=.2)
    for i in range(3, len(R)-3, 4): tube(s, [P(R[i][0]*.985, R[i][1]*.985, z0+.02), P(R[i][0]*.5, R[i][1]*.5, z0+.02)], .02, DK, 4, dens=.2)
    w.sign('geva', c, (z0+z1)/2, 3.76, 1.95, .95)
    for g in (-1, 1):
        t = math.radians(33); u, d = g*a*math.cos(t), 1.1+2.6*math.sin(t); nn = w.u*(g*math.cos(t)/a)+w.n*(math.sin(t)/2.6); s.signs.append(dict(id='full', at=P(u, d, (z0+z1)/2)+nn/np.linalg.norm(nn)*.1, n=nn/np.linalg.norm(nn), w=1.5, h=.85))
        x = c+g*2.35; w.box(x-.5, x+.5, G, .82, 2.35, 3.35, ST, 'flrtb', **K); lathe(s, tuple(w.pt(x, .82, 2.85)), [(.42, 0), (.24, .2), (.11, .2), (.11, z0-.8)], SM, 14, dens=.15); lathe(s, tuple(w.pt(x, 1.03, 2.85)), [(.115, 0), (.115, z0-1.)], RD, 14, dens=.15); w.box(x-.2, x+.2, z0-.05, z0, 2.65, 3.05, RD, 'flrtb', **K)


def front(s):
    F = [((0, 0), (A, 0)), ((A, 0), (A, .9)), ((A, .9), (B, .9)), ((B, .9), (B, 0)), ((B, 0), (L, 0))]
    for i in (0, 4):
        w = edge(s, *F[i], i*20); l = 7.1; c = 3.36 if i == 0 else 3.6; wall(w, 0, l, [c], [c]); blocks(w, 0, 1); blocks(w, l, -1); crest(w, 0, l, 1, 1)
    for i in (1, 3): w = edge(s, *F[i], i*20); w.box(0, .9, G, BT, 0, .1, ST, 'ft', **K); w.face(0, .9, BT, TOP, 0, BR, **Q); crest(w, 0, .9)
    w = edge(s, *F[2], 40); l = B-A; c = 4.8; e = (c-1.85, c+1.85); [w.box(*k, G, BT, 0, .1, ST, 'ft', **Q) for k in ((0, e[0]-.5), (e[1]+.5, l))]; cut(w, 0, l, BT, 6., [(*e, BT, 4.25)], BR, 1.); arched(w, 0, l, 6., TOP, trio(c, UP), BR, .3); dress(w, c, UP); crest(w, 0, l, -1, -1)
    for u, g in ((e[0], -1), (e[1], 1)): x0, x1 = sorted((u, u+g*.5)); w.box(x0, x1, G, 4.25, 0, .14, SM, 'flrt', **K); q = u-g*.42; out(w, [w.pt(u, 3.75, .1), w.pt(u, 4.25, .1), w.pt(q, 4.25, .1), w.pt(q, 4.25, .1)], SM, **K)
    w.box(e[0]-.5, e[1]+.5, 4.25, 4.7, 0, .14, SM, 'flrtb', **K); d = -.75; k = (e[1]-e[0])/4; [door(w, e[0]+i*k+.02, e[0]+(i+1)*k-.02, .8, 3.05, DK, d, .16) for i in range(4)]; w.box(*e, 3.05, 3.4, d-.1, d+.05, DK, 'ftb', **K); w.sign('pine', c, 3.22, d+.065, 2.9, .2); lights(w, *e, 3.4, 4.25, d, DK, None, 4, None, 1., .05)
    canopy(w, c); w.box(c-2.9, c+2.9, G, .78, -1., 1.9, ST, 'flrt', **K)
    for i in range(3): w.box(c-1.85, c+1.85, G, .78-.19*(i+1), 1.9+i*.32, 1.9+(i+1)*.32, SM, 'flrt', **K)
    for u in (c-1.7, c-.57, c+.57, c+1.7): p = lambda d_, z: w.pt(u, z, d_); tube(s, [p(1.55, .78), p(1.55, 1.6), p(1.65, 1.68), p(2.75, 1.12), p(2.9, 1.0), p(2.9, .2)], .028, RD, 7, dens=.2)
    for u, g in ((c-3.5, 1), (c+3.6, -1)): z = .75; lathe(s, tuple(w.pt(u, z, .75)), [(.28, 0), (.42, .8), (.45, .85), (.36, .85), (0, .8)], DK, 14, dens=.2); x, y = w.pt(u, 0, .75)[:2]; sl.bush(s, x, y, z+.8, .42, .5, [SR], 71+int(u*9), 90, 'flagred')
    # planting beds with a low curved wall
    for x0, x1, k in ((.4, A+2.0, 0), (B-1.9, L-.4, 1)):
        yb = lambda x: -.0 if not A < x < B else .85; n = 8; F_ = [(x0+(x1-x0)*i/n, -1.7+(.5 if i in (0, n) else 0)) for i in range(n+1)]; zt = .62
        P = F_+[(x1, yb(x1))]+([(B, .85), (B, -.05)] if k else [(A, .85), (A, -.05)][::1] if False else [])+([(x0, yb(x0))] if not k else []); P = F_+([(x1, .85), (A, .85), (A, -.05), (x0, -.05)] if not k else [(x1, -.05), (B, -.05), (B, .85), (x0, .85)]); prism(s, P, G, zt, SM, .2, 'geva_soil'); q = np.random.default_rng(5+k); m = int((x1-x0)/.95)
        for i in range(m):
            x = x0+.6+(x1-x0-1.2)*i/(m-1); y = -1.0+.25*(i % 2); r = q.uniform(.42, .68); b = [None, 'yellow', None, 'flagred', None, 'white'][i % 6]; sl.bush(s, x, y, zt-.05, r, r*1.45, sl.GREEN, 200+k*40+i, 130, b)


def back(s):
    F = [((L, D), (B, D)), ((B, D), (B, D-.9)), ((B, D-.9), (A, D-.9)), ((A, D-.9), (A, D)), ((A, D), (0, D))]
    for i in (0, 4): w = edge(s, *F[i], 100+i*20); l = 7.1; wall(w, 0, l, [3.55], [3.55]); blocks(w, 0, 1); blocks(w, l, -1); crest(w, 0, l, 0 if i == 0 else 1, 1)
    for i in (1, 3): w = edge(s, *F[i], 100+i*20); w.box(0, .9, G, BT, 0, .1, ST, 'ft', **K); w.face(0, .9, BT, TOP, 0, BR, **Q); crest(w, 0, .9)
    w = edge(s, *F[2], 140); l = B-A; c = l/2; r = 2.05; [w.box(*k, G, BT, 0, .1, ST, 'ft', **Q) for k in ((0, c-r), (c+r, l))]; w.face(c-r, c+r, G, 0, .02, ST, **Q); w.flat(c-r, c+r, 0, -.4, .02, ST, True, **K); [w.side(u, 0, BT, -.4, .1, ST, g, **K) for u, g in ((c-r, True), (c+r, False))]
    arched(w, 0, l, BT, 6., [(c, r, BT, 1.75)], BR, .4, 20); arched(w, 0, l, 6., TOP, trio(c, UP), BR, .3); dress(w, c, UP); crest(w, 0, l, -1, -1); sc.ring(w, c, 1.75, r+.01, r+.46, .09, 0, SM, 0, math.pi, 22); [w.box(*sorted((c+g*(r+.01), c+g*(r+.46))), BT, 1.75, 0, .09, SM, 'flr', **K) for g in (-1, 1)]
    w.face(c-r, c+r, 0, 1.75+r, -.35, DR, **K); sc.ring(w, c+.35, 1.75, 1.5, 1.53, -.335, -.35, DK, 0, 2*math.pi, 30); [w.box(*k, -.35, -.335, DK, 'f', **K) for k in ((c-1.8, c-1.77, .05, 2.2), (c-.9, c-.87, .05, 2.2), (c-1.8, c-.87, 2.2, 2.23), (c-r, c+r, 1.9, 1.92))]; w.box(c-1.15, c-1.05, 1.05, 1.1, -.35, -.28, 'steel', 'flrtb', **K); w.box(c-1.5, c-1.2, 2.5, 2.75, -.35, -.2, CR, 'flrtb', **K)
    # steel landing and stair at the stage door
    g0 = HT(12, D+2); u0, u1 = .7, 3.6; w.box(u0, u1, -.12, 0, .3, 1.75, 'steel', 'flrtb', **K); [w.box(u-.04, u+.04, g0-.3, -.1, e-.04, e+.04, 'steel', 'flr', **K) for u in (u0+.05, u1-.05) for e in (.35, 1.7)]; n = 5
    for i in range(n): w.box(u1+i*.3, u1+(i+1)*.3, -.06-(i+1)*(-g0)/(n+1)-.04, -(i+1)*(-g0)/(n+1), .4, 1.6, 'steel', 'flrtb', **K)
    for e in (.33, 1.72):
        for h in (.5, 1.): tube(s, [w.pt(u0, h, e), w.pt(u1, h, e), w.pt(u1+1.5, g0+h, e)], .022, 'steel', 5, dens=.2)
        [tube(s, [w.pt(u, 0, e), w.pt(u, 1., e)], .022, 'steel', 5, dens=.2) for u in (u0, (u0+u1)/2, u1)]
    # bins and the shed by the wing
    for i, x in enumerate((5.6, 3.1)):
        z = HT(x, D+1.6); P = box(x-1., x+1., D+1.1, D+2.5); prism(s, P, z+.12, z+1.25, 'dkgreen', .15, 'black'); [prism(s, box(x-1.02+k, x-.0+k, D+1.05, D+2.55), z+1.25, z+1.33, 'black', .2, 'black') for k in (0, 1.02)]; [prism(s, box(x+g-.06, x+g+.06, D+1.0, D+2.6), z+.75, z+.9, 'dkgreen', .2, 'dkgreen') for g in (-1.03, 1.03)]
    z = HT(27, D+1.5); prism(s, box(25.2, 28.8, D+.02, D+2.4), z-.2, z+2.3, 'cream', .12, 'rooftin'); v = edge(s, (28.8, D+2.4), (25.2, D+2.4), 190); v.box(2.3, 3.2, z, z+2.05, 0, .03, RD, 'flrt', **K); tube(s, [(24.4, D+.12, G), (24.4, D+.12, 11.)], .06, 'rooftin', 6)


def sides(s):
    w = edge(s, (0, D), (0, 0), 200); a, b = D-Y1, D-Y0; wall(w, 0, a, [5.4], [5.4]); wall(w, b, D, [b+4.86], [b+4.86]); blocks(w, 0, 1); blocks(w, a, -1); blocks(w, b, 1); blocks(w, D, -1); e = (b-a)/6; wall(w, a, b, (), [a+(i+.5)*e for i in range(6)], 8.4, False, 9.15); crest(w, 0, D, 1, 1); w.box(a-1.7, a-.7, BT-.9, 2.3, 0, .06, MA, 'flrt', **K)
    w = edge(s, (L, 0), (L, 8.5), 300); wall(w, 0, 8.5, [4.25], [4.25]); blocks(w, 0, 1); blocks(w, 8.5, -1); w = edge(s, (L, 0), (L, D), 320); w.face(8.5, D, WT-.6, TOP, 0, BR, **Q); crest(w, 0, D, 1, 1)
    # plain west wing, an estimate but for its two ends
    for p, q, n in (((L, 8.5), (W2, 8.5), 1), ((W2, 8.5), (W2, D), 8), ((W2, D), (L, D), 1)):
        w = edge(s, p, q, 340+n*7); l = math.dist(p, q); w.box(0, l, G, BT-.1, 0, .08, ST, 'ft', **Q); e = l/n; o = [(i*e+.75, (i+1)*e-.75, BT+.3, WT-1.7) for i in range(n)]; cut(w, 0, l, BT-.1, WT, o, BR, .1); [w.face(*k, -.1, BR, **Q) for k in o]; w.box(0, l, WT-.95, WT-.85, 0, .05, BR, 'ftb', **K); w.box(0, l, WT, WT+.12, -.35, .07, CO, 'flrtb', **K); edge(s, q, p).face(0, l, WT-.5, WT+.12, .35, BR, **K)
        if n > 1: tube(s, [w.pt(e*3, G, .1), w.pt(e*3, WT-1., .1)], .06, 'rooftin', 6); w.box(e*5+1.2, e*5+2.3, -.4, 1.8, -.1, -.04, MA, 'flrt', **K)


def annex(s):
    """Two-storey front of 1907 along Clinton Avenue with rounded ends."""
    r = 3.1; arc = lambda yc, d0, d1: [(XA+r+r*math.cos(math.radians(d0+(d1-d0)*i/3)), yc+r*math.sin(math.radians(d0+(d1-d0)*i/3))) for i in range(4)]; S, N = Y1-r, Y0+r
    P = [(0, Y1), (XA+r, Y1)]+arc(S, 90, 113)[1:]+arc(S, 157, 180)+arc(N, 180, 203)[0:]+arc(N, 247, 270)+[(0, Y0)]; H = 9.6
    for i, (p, q) in enumerate(zip(P, P[1:])):
        l = math.dist(p, q); w = edge(s, p, q, 500+i*31)
        if l < .02: continue
        big = 1.8 < l < 2.7; street = l > 20; ret = p[0] == 0 or q[0] == 0; dr, wn = [], []
        if big: dr = [l/2]; wn = [(l/2-.72, l/2+.72)]
        if street: e = (l-1.)/5; X = [.5+(j+.5)*e for j in range(5)]; dr = X; wn = [(x-.72, x+.72) for x in X]
        if ret: wn = [(l/2-.42, l/2+.42)]
        top = lambda: None; w.box(0, l, G, .75, 0, .12, SM, 'ft', **Q); arched(w, 0, l, .75, 4.6, [(x, .82, .75, 2.75) for x in dr], BR, .35, 16); cut(w, 0, l, 4.6, H, [(a, b, 4.95, 6.25) for a, b in wn], BR, .25)
        for x in dr:
            m = .82; door(w, x-m+.05, x, .78, 2.62, MA, -.28, .3); door(w, x, x+m-.05, .78, 2.62, MA, -.28, .3); w.box(x-m, x+m, 2.62, 2.8, -.34, -.22, MA, 'ftb', **K); sc.glass(w, x-m, x+m, 2.8, 2.75+m, -.33, 0, (x-2, 0), None, True); [tube(s, [w.pt(x, 2.8, -.3), w.pt(x+m*math.cos(t), 2.75+m*math.sin(t), -.3)], .025, MA, 4, dens=.2) for t in (math.pi/4, math.pi/2, 3*math.pi/4)]
            sc.ring(w, x, 2.75, m+.0, m+.3, .05, 0, BR, 0, math.pi, 16); w.box(x-.13, x+.13, 2.75+m-.02, 2.75+m+.42, 0, .12, SM, 'flrtb', **K); [w.box(*sorted((x+g*m, x+g*(m+.36))), 2.6, 2.85, 0, .09, SM, 'flrtb', **K) for g in (-1, 1)]
        for a, b in wn:
            sc.sash(w, a+.1, (a+b)/2, 5.02, 6.2, -.14, (a-1, 4.2), False, 0., None, .07, CR) if b-a > 1 else sc.sash(w, a, b, 4.95, 6.25, -.14, (a-1, 4.2), False, 0., None, .07, CR)
            if b-a > 1:
                sc.sash(w, (a+b)/2, b-.1, 5.02, 6.2, -.14, (a-1, 4.2), False, 0., None, .07, CR); [w.box(*k, -.2, .03, CR, 'flrtb', **K) for k in ((a, a+.1, 4.95, 6.25), (b-.1, b, 4.95, 6.25), (a, b, 6.17, 6.25))]
                for u0, u1 in ((a+.17, (a+b)/2-.07), ((a+b)/2+.07, b-.17)): tube(s, [w.pt(u0, 5.1, -.12), w.pt(u1, 6.13, -.12)], .014, CR, 4, dens=.25); tube(s, [w.pt(u0, 6.13, -.12), w.pt(u1, 5.1, -.12)], .014, CR, 4, dens=.25)
            w.box(a-.12, b+.12, 4.8, 4.95, 0, .1, SM, 'flrtb', **K)
        if street:
            for j in range(6):
                u = .5+j*e; hw = .3 if 0 < j < 5 else .25; w.box(u-hw, u+hw, .75, 6.35, 0, .16, BR, 'flr', **Q); w.box(u-hw-.05, u+hw+.05, 6.35, 6.6, 0, .22, SM, 'flrtb', **K)
                if 0 < j < 5: m = ['navyb', MA][j % 2]; w.box(u-.02, u+.02, 6.2, 6.24, .16, .62, 'black', 'flrtb', **K); w.box(u-.012, u+.012, 4.3, 6.2, .22, .62, m if m == MA else 'geva_navy', 'flrtb', **K)
            w.sign('pine', l*.62, 8.85, .02, 6.2, .34); [w.box(0, l, G, .52-.17*k, .12+k*.32, .44+k*.32, SM, 'flrt', **K) for k in range(2)]
        elif not ret: w.box(0, l, 4.62, 4.78, 0, .06, SM, 'ftb', **K)
        if big: [w.box(l/2-.95-k*.2, l/2+.95+k*.2, G, .52-.17*k, .12+k*.32, .44+k*.32, SM, 'flrt', **K) for k in range(2)]
        w.box(0, l, 6.75, 6.88, 0, .2, SM, 'ftb', **K); w.box(0, l, 6.88, 7.5, 0, .1, MA, 'f', **K); w.extrude(0, l, [(.1, 7.5), (.2, 7.55), (.24, 7.8), (.5, 8.0), (.54, 8.22), (0, 8.34)], MA, 0, 0, **K); w.box(0, l, H, H+.13, -.32, .07, CO, 'flrtb', **K); edge(s, q, p).face(0, l, 8.9, H+.13, .32, BR, **K)
        if ret and q[0] == 0: w.box(.7, 1.7, 0, 2.35, 0, .05, MA, 'flrt', **K); n = 5; R = [(1.2+.85*math.cos(math.pi*j/n), 2.6+.55*math.sin(math.pi*j/n)) for j in range(n+1)]; [(s.quad([w.pt(a, z, 0), w.pt(b, z_, 0), w.pt(b, z_-.15, .95), w.pt(a, z-.15, .95)], ML, **K), s.quad([w.pt(b, z_-.02, 0), w.pt(a, z-.02, 0), w.pt(a, z-.17, .94), w.pt(b, z_-.17, .94)], ML, **K)) for (a, z), (b, z_) in zip(R, R[1:])]; [out(w, [w.pt(a, 2.5, .95), w.pt(b, 2.5, .95), w.pt(b, max(2.5, z_-.15), .95), w.pt(a, max(2.5, z-.15), .95)], ML, **K) for (a, z), (b, z_) in zip(R, R[1:])]; w.box(.35, 2.05, 2.2, 2.5, .93, .96, ML, 'flrtb', **K); w.sign('box', 1.2, 2.35, .975, 1.3, .2)
    flat_roof(s, P, 8.9)


def roofs(s):
    M = [(0, 0), (A, 0), (A, .9), (B, .9), (B, 0), (L, 0), (L, D), (B, D), (B, D-.9), (A, D-.9), (A, D), (0, D)]; flat_roof(s, M, RF); flat_roof(s, box(L, W2, 8.5, D), WT-.5)
    for i, p in enumerate(M): q = M[(i+1) % len(M)]; edge(s, q, p).face(0, math.dist(p, q), RF, TOP+.12, .35 if i % 6 != 1 and i % 6 != 3 else .3, BR, **K)
    # the roof sign, seen from the expressway side
    y = D-3.4; w = edge(s, (16.3, y), (6.5, y), 700); z0 = TOP+.75; e = [(0, .35), (.35, 0), (9.3, 0), (9.8, .45), (9.8, 1.9), (9.4, 2.35), (6.9, 2.35), (6.6, 2.1), (4.2, 2.1), (3.9, 2.35), (3.4, 2.35), (3., 1.95), (.5, 1.95), (0, 1.5)]
    sc_ = [(u, z0+h) for u, h in e]; c = (4.9, z0+1.1)
    for p, q in zip(sc_, sc_[1:]+sc_[:1]):
        out(w, [w.pt(*p, .12), w.pt(*q, .12), w.pt(*c, .12), w.pt(*c, .12)], DK, **K); v = [w.pt(*p, -.12), w.pt(*q, -.12), w.pt(*c, -.12), w.pt(*c, -.12)]; s.quad([v[1], v[0], v[2], v[2]], DK, **K); s.quad([w.pt(*p, .12), w.pt(*p, -.12), w.pt(*q, -.12), w.pt(*q, .12)], DK, **K)
    w.sign('roof', 4.9, z0+1.08, .135, 9., 1.75)
    for u in (.9, 2.9, 4.9, 6.9, 8.9): tube(s, [w.pt(u, RF, 0), w.pt(u, z0+.2, 0)], .05, 'black', 5, dens=.2); tube(s, [w.pt(u, RF, -2.), w.pt(u, z0+1.6, -.12)], .035, 'black', 5, dens=.2)


def street(s):
    """The tall display at the corner."""
    x, y = -5.4, 1.6; z = HT(x, y); lathe(s, (x, y, z), [(.28, 0), (.28, .12), (.13, .16), (.13, 2.3)], 'black', 14, dens=.2); a = math.radians(45-DEG); c, q = math.cos(a), math.sin(a); f = lambda t: (x+c*t, y+q*t)
    for g in (-1, 1):
        w = edge(s, f(-.78*g), f(.78*g), 750); w.box(0, 1.56, z+2.75, z+5.75, 0, .16, CR, 'flrtb', **K); w.box(.12, 1.44, z+3.5, z+5.55, .16, .18, 'white', 'flrtb', **K); w.box(-.05, 1.61, z+2.3, z+2.75, 0, .2, 'geva_navy', 'flrtb', **K); w.box(.12, 1.44, z+2.85, z+3.4, .16, .19, DK, 'flrtb', **K); w.sign('display', .78, z+4.55, .2, 1.15, .7); n = 7; R = [(-.08+1.72*i/n, z+5.75+.38*math.sin(math.pi*(.12+.8*i/n))) for i in range(n+1)]
        for (u0, z0), (u1, z1) in zip(R, R[1:]): out(w, [w.pt(u0, z+5.75, .2), w.pt(u1, z+5.75, .2), w.pt(u1, z1, .2), w.pt(u0, z0, .2)], RD, **K); up(s, [w.pt(u0, z0, .2), w.pt(u1, z1, .2), w.pt(u1, z1, 0), w.pt(u0, z0, 0)], RD, **K)
    for x, y in ((-7.6, 14.), (-7.8, 27.), (-8., 39.)): sl.lamp(s, x, y, HT(x, y), 3.9)
    x, y = 23.2, -2.6; sl.bin_(s, x, y, HT(x, y), 'black', .55, 1.)


def build(s): front(s); back(s); sides(s); annex(s); roofs(s); street(s)


TINT = {BR: '8d5140', ST: 'a6a297', SM: 'b3aea1', SF: '6b3d35', CR: 'cfc7b2', MA: '5b1b1f', BU: 'ffe9b0', GO: 'c9a24a', DK: '1c1f24', DR: '232c38', CO: 'b7b6b0', RD: '8f2a22', ML: '8a1531', SR: '7d2531', 'geva_navy': '1f2c4d', 'geva_soil': '3f3026'}
PAINT = {BR: ('common', 3.9, .87, .7), ST: ('pale', [1.02, .99, .9], .9, .7), SM: ('pale', [1.14, 1.1, 1.], .88, .45)}
ROUGH = {ML: .75, DK: .5, DR: .55, MA: .55, BU: .5}
_an = [(0, Y1), (-3, Y1), (XA, Y1-3.), (XA, Y0+3.), (-3, Y0), (0, Y0)]
SITE = dict(id='osm-way-108280719', name='Geva Theatre Center', origin=P0, deg=DEG, base=BASE, build=build, seed=1868, solids=[(TOP, box(0, L, 0, D)), (WT, box(L, W2, 8.5, D)), (9.6, _an[::-1])], clear=[box(-8.5, W2+.5, -2.5, D+3.2)])
