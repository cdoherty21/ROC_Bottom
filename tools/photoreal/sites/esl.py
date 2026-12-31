"""ESL Federal Credit Union headquarters, 225 Chestnut Street: a gently curved granite screen toward the avenue, a brick block behind it and a glass top floor with slanted white fins.

The curved front and the Woodbury end were read by eye off two photographs taken by the owner of this game on December 31, 2026, and the entrance slot off one more (iStock, looked at only). Roofs, fins and planting beds
from the State aerial. Outline: OpenStreetMap, heights LiDAR. The south, west and roof-terrace walls repeat the brick bays seen on the north and are estimates; the covered bridge to the garage is left out.
The name is in plain letters; the blue arc of the company's emblem is not copied.
Building frame: metres east and north of the middle of the block.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import cut, door

C0 = (-590., -25.); BASE = 8.6; HT = lambda x, y: float(terrain.height(x+C0[0], y+C0[1]))+.28-BASE; p_ = lambda *P: [(x-C0[0], y-C0[1]) for x, y in P]
GN, GL, JT, BR, FR, PN, FN, CO, LT, WH = ('esl_'+n for n in ('granite', 'light', 'joint', 'brick', 'frame', 'panel', 'fin', 'coping', 'letter', 'door'))
G = -1.; HB, HG, HT5, RT = 19.6, 20.1, 24.1, 18.7
ROWS = [(.75, 4.25), (4.75, 9.5), (10.6, 13.9), (15.2, 18.2)]
FACE = p_((-560.648, -58.695), (-563.693, -51.419), (-567.539, -39.761), (-570.377, -30.268), (-572.1, -22.2), (-572.865, -15.539), (-573.047, -8.819), (-572.981, -3.285), (-572.965, 2.184), (-572.647, 7.455), (-571.858, 15.29))
NE, NW, SW, SE = p_((-580.656, 13.996), (-615.375, 8.305), (-600.733, -66.03), (-568.186, -61.118)); T0, T1 = p_((-578.6, 9.6), (-568.9, -52.6))          # east wall of the glass floor, north to south


class Curve:
    """The screen wall as one long wall: u runs from the south end to the north end along a smooth line."""
    def __init__(self, P, n=90):
        P = np.array(P, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, d[-1], n); k = np.polyfit(d, P, 4); Q_ = np.stack([np.polyval(k[:, i], u) for i in (0, 1)], 1); self.d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q_, axis=0), axis=1))]; self.P = Q_; self.L = self.d[-1]
    def at(self, u): return np.array([np.interp(u, self.d, self.P[:, i]) for i in (0, 1)])
    def wall(self, s, a, b, n=0): return edge(s, tuple(self.at(a)), tuple(self.at(b)), n)


def grid(w, a, b, z0, z1, ops, step=1.3, h=.92):
    """Joints of the stone panels, kept off the openings, and a scatter of lighter panels."""
    n = max(1, round((b-a)/step)); m = max(1, round((z1-z0)/h)); e, f = (b-a)/n, (z1-z0)/m; hit = lambda x0, x1, y0, y1: any(x0 < o[1] and x1 > o[0] and y0 < o[3] and y1 > o[2] for o in ops)
    for i in range(n):
        for j in range(m):
            x, y = a+i*e, z0+j*f
            if not hit(x-.02, x+.02, y, y+f): w.box(x-.008, x+.008, y, y+f, 0, .004, JT, 'f', dens=.08)
            if not hit(x, x+e, y-.02, y+.02): w.box(x, x+e, y-.008, y+.008, 0, .004, JT, 'f', dens=.08)
            if sc.rng.random() < .14 and not hit(x, x+e, y, y+f): w.box(x+.01, x+e-.01, y+.01, y+f-.01, 0, .003, GL, 'f', dens=.15)


def win(w, a, b, lo, hi, d, n=3, head=True, foot=False):
    """Steel-framed window: a light panel strip at the head, another at the foot of the tall ones."""
    e = (b-a)/n; z = [lo]+([lo+.75] if foot else [])+([hi-.72] if head else [])+[hi]
    for i in range(n):
        for j, (p, q) in enumerate(zip(z, z[1:])):
            if (foot and j == 0): w.box(a+i*e, a+(i+1)*e, p, q, d-.03, d, PN, 'f', **K)
            else: sc.glass(w, a+i*e, a+(i+1)*e, p, q, d, 0, (a-1, lo-.9), None, None)
    for i in range(n+1): u = a+i*e; w.box(max(a, u-.035), min(b, u+.035), lo, hi, d, d+.07, FR, 'flr', dens=.2)
    for y in z: w.box(a, b, max(lo, y-.035), min(hi, y+.035), d, d+.06, FR, 'ftb', dens=.2)


def fixture(w, u, z):
    """Up-and-down wall lamp: two dark cylinders joined by a bar."""
    for g in (-1, 1): lathe(w.s, tuple(w.pt(u+g*.13, z, .16)), [(0, -.42), (.09, -.42), (.09, .42), (0, .42)], 'black', 10, dens=.2)
    w.box(u-.1, u+.1, z-.08, z+.08, 0, .16, 'black', 'flrtb', **K)


def screen(s):
    C = Curve(FACE); m = C.L/2; SL = 3.2; bays = []; n = 8; e = (m-SL-3.1-.6)/n
    S = [.6+(i+.5)*e for i in range(n)]; N = [C.L-x for x in S][::-1]; cuts = [0, .6]+[.6+i*e for i in range(1, n+1)]
    segs = [(0, .6, None)]+[(.6+i*e, .6+(i+1)*e, S[i]) for i in range(n)]+[(.6+n*e, m-SL, None)]; segs += [(C.L-b, C.L-a, None if c is None else C.L-c) for a, b, c in segs[::-1]]
    for i, (a, b, c) in enumerate(segs):
        w = C.wall(s, a, b, i*9); l = b-a; k = l/2; o = [] if c is None else [(k-1.3, k+1.3, *r) for r in ROWS[:3]]+[(k-1.05, k-.3, *ROWS[3]), (k+.3, k+1.05, *ROWS[3])]; ov = .003
        cut(w, -ov, l+ov, G, HG, o, GN, .75); grid(w, 0, l, .1, HG, o)
        if c is not None:
            win(w, *o[0], -.7, 2, False); win(w, *o[1], -.7, 3, True, True); win(w, *o[2], -.7, 3); [win(w, *q, -.7, 1, False) for q in o[3:]]
            w.box(-.0, .14, 4.35, 14.6, 0, .16, GN, 'flrt', **K)                    # slim rib between the bays
        w.box(-ov, l+ov, HG, HG+.12, -.75, .06, CO, 'flrtb', **K); r = edge(s, *(lambda p, q: (tuple(np.array(q)-.72*w.n[:2]), tuple(np.array(p)-.72*w.n[:2])))(w.pt(0, 0, 0)[:2], w.pt(l, 0, 0)[:2]), 300+i); r.face(-.02, l+.02, RT-.2, HG+.12, 0, GN, **Q)
    # stainless pipe over the ground floor, wall lamps, stone posts with lights and the beds
    for a, b in ((.6, m-SL-2.6), (m+SL+2.6, C.L-.6)):
        U = np.linspace(a, b, 15); q = [C.at(u) for u in U]; nn = [C.wall(s, max(0, u-.3), min(C.L, u+.3)).n[:2] for u in U]; tube(s, [(*(p+v*.55), 4.52) for p, v in zip(q, nn)], .07, FR, 7, dens=.2); [tube(s, [(*p, 4.62), (*(p+v*.55), 4.52)], .03, FR, 5, dens=.2) for p, v in zip(q, nn)]
        for i in range(0, 15, 1): pass
    for x in [.6+j*e for j in (0, 2, 4, 6)]+[m-SL-1.4]:
        for u in (x, C.L-x): w = C.wall(s, max(0, u-.4), min(C.L, u+.4)); fixture(w, .4 if u > .4 else .3, 8.0)
    for j, x in enumerate([.6+j*e for j in (0, 2, 4, 6, 8)]):
        for g, u in enumerate((x, C.L-x)):
            v = C.wall(s, max(0, u-.4), min(C.L, u+.4)); p = C.at(u)+v.n[:2]*4.3; z = HT(*p); h = .62; t = v.u[:2]; o_ = v.n[:2]; ring = [tuple(p+t*a*h+o_*b*h) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; ring = ring if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(ring, ring[1:]+ring[:1])) > 0 else ring[::-1]
            prism(s, ring, z-.4, z+4.15, GN, .15, CO); [prism(s, [tuple(p+(np.array(r)-p)*1.012) for r in ring], z+y, z+y+.02, JT, .1, JT) for y in (1.0, 2.05, 3.1)]
            lathe(s, (*p, z+4.15), [(.2, 0), (.12, .06), (.1, .2), (.16, .26)], FR, 10, dens=.2); k = .52; q = [(p+t*a*k+o_*b*k) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; b0 = [(p+t*a*.17+o_*b*.17) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for i in range(4):
                f = [(*b0[i], z+4.42), (*b0[(i+1) % 4], z+4.42), (*q[(i+1) % 4], z+4.85), (*q[i], z+4.85)]; kk = np.cross(np.array(f[1])-f[0], np.array(f[3])-f[0]); mid = (np.array(f[2])+f[3])/2; f = f if np.dot(kk[:2], mid[:2]-p) > 0 else [f[1], f[0], f[3], f[2]]; s.quad(f, 'cream', dens=.3); s.quad(f[::-1], 'cream', dens=.3); tube(s, [(*b0[i], z+4.42), (*q[i], z+4.85)], .018, FR, 5, dens=.2)
            up(s, [(*r, z+4.86) for r in q], FR, dens=.3); s.quad([(*q[0], z+4.84), (*q[1], z+4.84), (*q[2], z+4.84), (*q[3], z+4.84)][::1 if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(q, q[1:]+q[:1])) < 0 else -1], FR, dens=.3)
    rr = np.random.default_rng(225)
    for a, b in ((3., m-6.5), (m+6.5, C.L-3.)):
        U = np.linspace(a, b, 12); I, O = [], []
        for u in U: v = C.wall(s, u-.3, u+.3).n[:2]; I.append(tuple(C.at(u)+v*.9)); O.append(tuple(C.at(u)+v*3.3))
        z = max(HT(*q) for q in O)+.38; P = O+I[::-1]; P = P if sum(a_[0]*b_[1]-b_[0]*a_[1] for a_, b_ in zip(P, P[1:]+P[:1])) > 0 else P[::-1]
        for u0, u1 in zip(range(11), range(1, 12)): c = [O[u0], O[u1], I[u1], I[u0]]; c = c if sum(a_[0]*b_[1]-b_[0]*a_[1] for a_, b_ in zip(c, c[1:]+c[:1])) > 0 else c[::-1]; prism(s, c, z-1.1, z, 'esl_curb', .15, 'esl_soil')
        for i in range(17): u = a+.7+(b-a-1.4)*i/16; v = C.wall(s, u-.3, u+.3).n[:2]; p = C.at(u)+v*(1.7 if i % 2 else 2.6); r = rr.uniform(.5, .8); sl.bush(s, *p, z-.05, r, r*1.25, sl.GREEN, 700+i+int(a), 150)
        for u in (a+2.5, b-1.5): v = C.wall(s, u-.3, u+.3).n[:2]; p = C.at(u)+v*1.6; sl.bush(s, *p, z-.05, .8, 3., sl.GREEN, 760+int(u), 260)
    slot(s, C, m, SL)
    # the two free ends of the screen
    for p, q in ((C.at(0), C.at(.4)), (C.at(C.L), C.at(C.L-.4))): v = C.wall(s, 0, .4).n[:2] if p is not None and np.allclose(p, C.at(0)) else C.wall(s, C.L-.4, C.L).n[:2]; b = p-v*.75; A = (tuple(b), tuple(p)) if np.allclose(p, C.at(0)) else (tuple(p), tuple(b)); w = edge(s, *A, 390); w.face(0, .75, G, HG+.12, 0, GN, **Q); grid(w, 0, .75, .1, HG, [], .8)
    return C


def slot(s, C, m, SL):
    """Glass slot over the entrance, wider at the top, with the name and a flat curved canopy."""
    w = C.wall(s, m-SL, m+SL, 400); l = 2*SL; c = l/2; z0, top = 4.4, HG; i0, i1 = .85, 0.; D = -.55
    for g in (-1, 1):
        x = lambda k: c+g*(SL-k); q = [(x(0), z0), (x(i0), z0), (x(i1), top)]; out(w, [w.pt(*q[0], 0), w.pt(*q[1], 0), w.pt(*q[2], 0), w.pt(*q[2], 0)], GN, **Q); r = [w.pt(*q[1], 0), w.pt(*q[1], D), w.pt(*q[2], D), w.pt(*q[2], 0)]; kk = np.cross(r[1]-r[0], r[3]-r[0]); s.quad(r if np.dot(kk, w.u)*-g > 0 else [r[1], r[0], r[3], r[2]], GN, **K)
        w.box(*sorted((x(0), x(i0+.02))), G, z0, D, 0, GN, 'flr', **Q)
    Z = [5.4, 8.1, 9.2, 10.3, 13.1, 14.3, 15.4, 18.1, 19.2, top]; n = 3; e = l/n
    w.box(0, l, z0, Z[0], D-.05, D, PN, 'f', **K)
    for a, b in zip(Z, Z[1:]):
        for i in range(n): sc.glass(w, i*e, (i+1)*e, a, b, D, 4 if b-a < 1.3 else 0, (i*e-.4, a-.8), None, None)
    for i in range(1, n): w.box(i*e-.05, i*e+.05, z0, top, D, D+.1, FR, 'flr', **K)
    for z in Z: w.box(0, l, z-.045, z+.045, D, D+.09, FR, 'ftb', **K)
    w.box(0, l, top, top+.12, D-.2, .06, CO, 'flrtb', **K); w.flat(0, l, top, D-.1, .02, CO, False, **K); w.sign('esl', c, 11.75, .1, 3.3, 2.3); w.box(c-1.75, c+1.75, 10.32, 10.4, -.05, .06, LT, 'flrtb', **K); w.sign('fcu', c, 9.95, .1, 3.5, .5); [w.box(c+g*1.5-.03, c+g*1.5+.03, z-.03, z+.03, D, .05, FR, 'flrtb', **K) for g in (-1, 1) for z in (10.36, 12.4)]
    # canopy: a shallow lens
    N = 20; R = [(c-6.2*math.cos(math.pi*i/N), 3.7*math.sin(math.pi*i/N)**.8) for i in range(N+1)]
    for (a, d0), (b, d1) in zip(R, R[1:]): s.quad([w.pt(a, 4.22, d0), w.pt(b, 4.22, d1), w.pt(b, 4.5, d1), w.pt(a, 4.5, d0)], 'esl_canopy', dens=.2); up(s, [w.pt(a, 4.5, 0), w.pt(b, 4.5, 0), w.pt(b, 4.5, d1), w.pt(a, 4.5, d0)], 'esl_canopy', dens=.2); q = [w.pt(a, 4.22, 0), w.pt(b, 4.22, 0), w.pt(b, 4.22, d1), w.pt(a, 4.22, d0)]; s.quad(q if np.cross(q[1]-q[0], q[2]-q[0])[2] < 0 else [q[1], q[0], q[3], q[2]], PN, dens=.2)
    # white-framed porch with two pairs of doors
    a, b = c-2.35, c+2.35; o = 1.3; w.flat(a-.3, b+.3, .05, -.6, 2.4, 'esl_curb', True, **K); v = [(a, a+.95), (a+.95, a+1.9), (b-1.9, b-.95), (b-.95, b)]
    for x0, x1 in v: door(w, x0+.04, x1-.04, .08, 2.45, WH, o, .15); sc.glass(w, x0, x1, 2.55, 4.2, o, 0, (a, .1), None, True)
    sc.glass(w, a+1.9, b-1.9, .1, 4.2, o, 0, (a, .1), None, True); [w.box(x-.06, x+.06, .05, 4.22, o-.08, o+.09, WH, 'flr', **K) for x in (a, a+.95, a+1.9, b-1.9, b-.95, b)]; w.box(a, b, 2.45, 2.57, o-.05, o+.07, WH, 'ftb', **K)
    for x, g in ((a, 0), (b, 1)): p, q = w.pt(x, 0, -.55)[:2], w.pt(x, 0, o)[:2]; f = edge(s, *((tuple(p), tuple(q)) if not g else (tuple(q), tuple(p))), 430); sc.glass(f, 0, o+.55, .1, 4.2, 0, 0, (-.5, .1), None, True); f.box(0, o+.55, .05, .15, -.02, .05, WH, 'ftb', **K)


def brick(s, p, q, n, lead0, lead1, no, rows=True):
    """Red-brick wall with the bays seen on the north end: pairs of small windows on top, wide steel windows below."""
    w = edge(s, p, q, no); l = math.dist(p, q); e = (l-lead0-lead1)/n; o = []; big = []
    for i in range(n): c = lead0+(i+.5)*e; h = min(1.35, e/2-.45); big += [(c-h, c+h, .75, 3.95), (c-h, c+h, 4.55, 9.1), (c-h, c+h, 10.5, 13.8)]; o += [(c-h, c-.32, 15.3, 17.5), (c+.32, c+h, 15.3, 17.5)]
    cut(w, 0, l, G, HB, big+o, BR, .22); [win(w, *k, -.2, 3, True, 4 < k[2] < 5) for k in big]; [win(w, *k, -.2, 1, False) for k in o]; w.box(0, l, HB, HB+.35, -.4, .1, 'esl_stone', 'flrtb', **K); w.box(0, l, G, .35, 0, .05, 'esl_stone', 'ft', **K); [w.box(k[0]-.05, k[1]+.05, k[2]-.12, k[2], 0, .06, 'esl_stone', 'flrtb', **K) for k in big+o]; edge(s, q, p).face(0, l, RT-.2, HB+.35, .4, BR, **K); return w


def glasswall(s, p, q, z0, z1, no, n=None):
    """Curtain wall in the pattern of the north end: clear glass with pale bands at the floors."""
    w = edge(s, p, q, no); l = math.dist(p, q); n = n or max(1, round(l/1.5)); e = l/n; Z = [z for z in (.1, 3.6, 4.7, 8.4, 9.6, 13.2, 14.4, 17.6, 18.6, 19.7) if z0 <= z < z1-.3]+[z1]
    if z0 > .2 and Z[0] > z0: Z = [z0]+Z
    if z0 < .2: w.face(0, l, G, .12, .02, 'esl_curb', **K)
    for a, b in zip(Z, Z[1:]):
        for i in range(n): sc.glass(w, i*e, (i+1)*e, a, b, 0, 4 if b-a < 1.3 else 0, (i//3*3*e-.3, a-.8), None, None)
    [w.box(i*e-.035, i*e+.035, z0, z1, 0, .08, FR, 'flr', dens=.2) for i in range(n+1)]; [w.box(0, l, z-.035, z+.035, 0, .07, FR, 'ftb', dens=.2) for z in Z]; return w


def block(s, C):
    brick(s, NE, NW, 8, 1.6, 1.0, 500); brick(s, NW, SW, 18, 1.2, 1.2, 560); brick(s, SW, SE, 8, 1.0, 1.0, 640)
    # recessed glass bay with the second sign, between the north end of the screen and the brick
    A, B = p_((-573.9, 11.0), (-580.05, 10.1)); w = glasswall(s, A, B, .1, 18.9, 700, 4); l = math.dist(A, B); w.box(0, l, 18.9, 19.6, 0, .12, PN, 'flrtb', **K); w.sign('esl', l/2, 11.9, .42, 3.2, 2.2); w.box(l/2-1.7, l/2+1.7, 10.52, 10.6, .3, .4, LT, 'flrtb', **K); w.sign('fcu', l/2, 10.15, .42, 3.4, .48); [w.box(l/2+g*1.4-.03, l/2+g*1.4+.03, z-.03, z+.03, 0, .36, FR, 'flrtb', **K) for g in (-1, 1) for z in (10.56, 12.4)]; [door(w, l/2+a, l/2+a+.95, .05, 2.5, WH, .09, .2) for a in (-.97, .02)]; w.face(0, l, G, .1, .02, 'esl_curb', **K)
    q = NE; r = edge(s, B, q, 720); r.face(0, math.dist(B, q), G, HB, 0, BR, **Q); r.box(0, math.dist(B, q), HB, HB+.35, -.4, .1, 'esl_stone', 'flrtb', **K); n_ = tuple(np.array(C.at(C.L))-C.wall(s, C.L-.4, C.L).n[:2]*.75); glasswall(s, n_, A, .1, 18.9, 730, 3)
    # south end the same way
    A, B = p_((-568.9, -57.1), (-563.0, -56.2)); glasswall(s, A, B, .1, 18.9, 750, 4); r = edge(s, SE, A, 760); r.face(0, math.dist(SE, A), G, HB, 0, BR, **Q); r.box(0, math.dist(SE, A), HB, HB+.35, -.4, .1, 'esl_stone', 'flrtb', **K); glasswall(s, B, tuple(np.array(C.at(0))-C.wall(s, 0, .4).n[:2]*.75), .1, 18.9, 770, 1)
    P = [NW, SW, SE, A, B]+[tuple(C.at(u)) for u in np.linspace(.2, C.L-.2, 14)]+p_((-573.9, 11.0), (-580.05, 10.1))+[NE]; flat_roof(s, P, RT, 'esl_terrace')
    # glass top floor: outer band of roof higher than the middle
    u = np.array(NW)-SW; u = u/np.linalg.norm(u); v = np.array(NE)-NW; v = v/np.linalg.norm(v); a, b, c, d = tuple(np.array(T0)+[0, 0]), tuple(np.array(NW)+v*.7-u*.9), tuple(np.array(SW)+v*.7+u*4.6), tuple(np.array(T1))
    TP = [a, b, c, d]
    for i, (p, q) in enumerate(zip(TP, TP[1:]+TP[:1])):
        w = edge(s, p, q, 800+i*30); l = math.dist(p, q); n = max(1, round(l/1.5)); e = l/n; Z = [RT, 19.9, 21.6, 22.9, HT5-.25]
        for z0, z1 in zip(Z, Z[1:]):
            for j in range(n): sc.glass(w, j*e, (j+1)*e, z0, z1, 0, 4 if z0 in (RT, 22.9) else 0, (j//4*4*e-.3, 19.), None, None)
        [w.box(j*e-.03, j*e+.03, RT, HT5-.25, 0, .07, FR, 'flr', dens=.15) for j in range(n+1)]; [w.box(0, l, z-.03, z+.03, 0, .06, FR, 'ftb', dens=.15) for z in Z[1:]]; w.box(0, l, HT5-.25, HT5+.12, -.35, .15, WH, 'flrtb', **K)
    M = [np.array(k) for k in TP]; ce = sum(M)/4; inn = [tuple(k+(ce-k)*f) for k, f in zip(M, (.34, .2, .2, .34))]; low = HT5-2.4
    for i in range(4): j = (i+1) % 4; up(s, [(*M[i], HT5), (*M[j], HT5), (*inn[j], HT5), (*inn[i], HT5)], 'roofwhite', dens=.25); w = edge(s, inn[j], inn[i], 920+i); w.face(0, math.dist(inn[i], inn[j]), low, HT5, 0, 'roofwhite', **Q)
    flat_roof(s, inn, low, 'roofwhite')
    # eight white fins that lean out over the terrace
    for x, y in ((805, 118), (815, 187), (826, 257), (838, 328), (850, 410), (862, 482), (875, 551), (887, 621)):
        gx, gy = -594+(x-675)/8.82-C0[0], -31-(y-446)/8.82-C0[1]; t = np.clip(((np.array([gx, gy])-T0) @ (np.array(T1)-T0))/np.dot(np.array(T1)-T0, np.array(T1)-T0), .01, .99); p = np.array(T0)+(np.array(T1)-T0)*t; o = np.array([math.cos(math.radians(12)), math.sin(math.radians(12))]); k = np.array([-o[1], o[0]])*.13; prof = [(-.4, RT), (1.35, RT), (3.7, HT5+1.9), (-.4, HT5+1.1)]
        F = [[(*(p+o*d+g*k), z) for d, z in prof] for g in (-1, 1)]
        for f, g in zip(F, (-1, 1)): kk = np.cross(np.array(f[1])-f[0], np.array(f[3])-f[0]); s.quad(f if np.dot(kk[:2], k)*g > 0 else [f[1], f[0], f[3], f[2]], FN, dens=.25)
        mid = np.mean(F[0]+F[1], 0)
        for i in range(4): j = (i+1) % 4; f = [F[0][i], F[0][j], F[1][j], F[1][i]]; kk = np.cross(np.array(f[1])-f[0], np.array(f[2])-f[0]); s.quad(f if np.dot(kk, np.mean(f, 0)-mid) > 0 else f[::-1], FN, dens=.25)
        [tube(s, [(*(p+o*-.3+g*k*1.03), z), (*(p+o*(1.35+(z-RT)*2.35/(HT5+1.9-RT))+g*k*1.03), z)], .012, JT, 4, dens=.2) for g in (-1, 1) for z in (20.4, 22.1, 23.8)]
    w = edge(s, *p_((-576.9, 8.6), (-566.9, -52.8))[::-1], 960)
    # loading dock wing on the garage side
    W = p_((-611.6, -15.4), (-616.0, -15.8), (-616.5, -23.2), (-616.3, -25.8), (-609.1, -24.6)); prism(s, W, G, 9.4, BR, .15, 'esl_stone')


def build(s): C = screen(s); block(s, C)


TINT = {GN: '9d8d7d', GL: 'b8a78e', JT: '5f564d', BR: '7c4437', FR: '9a9fa2', PN: 'b9c6c6', FN: 'c3c7ca', CO: '6d655c', LT: '8f9598', WH: 'd3d6d6', 'esl_stone': 'b3a998', 'esl_canopy': '8d9398', 'esl_curb': 'a39c90', 'esl_soil': '3f3026', 'esl_terrace': '8a8a86'}
PAINT = {GN: ('pale', [1.0, .9, .79], .7, .7), GL: ('pale', [1.18, 1.07, .92], .8, .45), BR: ('common', 3.4, .87, .7)}
ROUGH = {FR: .35, FN: .5, LT: .35, WH: .5, PN: .4, 'esl_canopy': .4}
_f = [tuple(p) for p in FACE]
SITE = dict(id='osm-way-108356313', name='ESL Federal Credit Union', origin=C0, deg=0., base=BASE, build=build, seed=225, solids=[(HB, [NW, SW, SE]+p_((-568.9, -57.1), (-563., -56.2))+_f+p_((-573.9, 11.), (-580.05, 10.1))+[NE])], clear=[p_((-619, 10), (-604, -68), (-565, -63), (-556, -61), (-566, -24), (-568, 18), (-582, 17))])
