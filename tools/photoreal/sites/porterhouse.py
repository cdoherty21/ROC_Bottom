"""400 Packett's Landing, Fairport: restaurant, boat office and salon behind Packett's Landing, with a deck over the Erie Canal walk.

South front and canal side follow two photographs, the roofs a third from the air (looked at only). West and east walls are estimates. Outline: OpenStreetMap; height: LiDAR.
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
from village import frame_of, walk, clap, cut, pane, door, framed, wgable, gfront, vent, Wall_at

P0, P1 = (12437.455, -6193.646), (12470.028, -6194.739); BASE = -12.; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
SD, SL, WH, BR, RF, MR, DK, DR, LT, SG, HG = ('porterhouse_'+n for n in ('siding', 'line', 'white', 'brick', 'roof', 'maroon', 'dark', 'deck', 'lattice', 'sign', 'hedge'))
F, N = 6.95, 3.9; EV, RG = F+2.8, 14.1; X1, D = 32.59, 11.88                            # floor on the car park, canal level; eaves, ridge
A1, B0, B1 = 11.4, 14.3, 21.8                                                             # west gable, middle gable


def side(w, a, b, z0, ops=(), z1=EV-.05): clap(w, a, b, z0+.3, z1, SD, SL, [o[:4] for o in ops], 0, .16); w.box(a, b, z0, z0+.3, 0, .05, WH, 'flrt', **K); w.face(a, b, 0, z0, 0, BR, **Q); [framed(w, *o[:4], WH, o[4]) for o in ops]; [w.box(u-.08, u+.08, z0+.3, z1, 0, .045, WH, 'flr', **K) for u in (a+.08, b-.08)]


def oval(w, c, z, wd, h, id):
    """Cream sign board with rounded ends."""
    r = h/2; pts = [(c+g*(wd/2-r)+g*r*math.sin(t), z+r*math.cos(t)*g) for g in (1, -1) for t in np.linspace(0, math.pi, 9)]; m = len(pts)
    for i in range(m): a, b = pts[i], pts[(i+1) % m]; w.s.quad([w.pt(c, z, .08), w.pt(*b, .08), w.pt(*a, .08), w.pt(*a, .08)], SG, **K); w.s.quad([w.pt(*b, 0), w.pt(*a, 0), w.pt(*a, .08), w.pt(*b, .08)][::-1], SG, dens=.12)
    w.sign(id, c, z, .09, wd*.86, h*.72)


def front(s):
    f = edge(s, (0, 0), (X1, 0)); g = F
    for u0, u1, zr, ops in ((0, A1, RG, [(3.4, 7.4, g+.75, g+2.0, 4)]), (B0, B1, g+2.8+3.75*.9, [(B0+.8, B0+2.7, g+.75, g+2.25, 2), (B1-2.9, B1-.6, g+.6, g+2.4, 2)])):
        w = f if u0 == 0 else Wall_at(f, .9); c = (u0+u1)/2; k = lambda y: (c-u0)*(y-EV)/(zr-EV); door_ = u0 > 0; o = [q[:4] for q in ops]+([(c-.55, c+.45, g, g+2.2)] if door_ else []); clap(w, u0, u1, g+.25, EV, SD, SL, o, 0, .16); clap(w, u0, u1, EV, zr-.05, SD, SL, (), 0, .16, lambda y: (u0+k(y), u1-k(y))); w.box(u0, u1, g, g+.25, 0, .05, WH, 'flrt', **K); w.face(u0, u1, 0, g, 0, BR, **Q); [framed(w, *q[:4], WH, q[4]) for q in ops]
        [w.box(u-.08, u+.08, g+.25, EV, 0, .045, WH, 'flr', **K) for u in (u0+.08, u1-.08)]; vent(w, c, zr-1.7, .34, WH, SL); wgable(w, u0, u1, 0, -D+1 if u0 == 0 else -7, EV, zr, RF, WH, .3)
        if door_: pane(w, c-.55, c+.45, g, g+2.2, WH, -.05, .1, 1, 2, True); w.side(u0, 0, EV, -.9, 0, SD, False, **K); w.side(u1, 0, EV, -.9, 0, SD, True, **K); oval(w, c-1.35, EV+.45, 2.4, .62, 'porter'); oval(w, c+1.55, EV+.55, 2.8, .72, 'belle'); [(w.box(u-.05, u+.05, g+1.75, g+2.0, 0, .12, DK, 'flrtb', **K), w.box(u-.08, u+.08, g+1.55, g+1.95, .1, .24, 'glass' if 0 else DK, 'flrtb', **K)) for u in (c-.85, c+.75)]
        else: w.box(3.2, 7.6, g+2.0, g+2.25, 0, .2, WH, 'flrtb', **K); w.box(3.2, 7.6, g+.55, g+.75, 0, .2, WH, 'flrtb', **K); oval(w, c, EV+.1, 3.2, .55, 'salon')
    side(f, B1, X1, g, [(26., 28.6, g+.95, g+2.3, 2)]); f.face(A1, B0, 0, g, 0, BR, **Q); clap(f, A1, B0, g+.1, EV, SD, SL, [(12.7, 14.1, g, g+2.2)], 0, .16); pane(f, 12.7, 14.1, g, g+2.2, WH, -.06, .09, 2, 2, True); f.box(11.7, 12.35, g+1.05, g+1.75, 0, .06, DK, 'flrtb', **K)
    # maroon barrel canopy
    u0, u1, r = 11.75, 14.2, 1.22; c = (u0+u1)/2; out = 3.4; n = 10; zt = g+2.3; P = [(c-r*math.cos(math.pi*i/n), zt+.78*r*math.sin(math.pi*i/n)) for i in range(n+1)]
    for (a, za), (b, zb) in zip(P, P[1:]): q = [f.pt(a, za, out), f.pt(b, zb, out), f.pt(b, zb, 0), f.pt(a, za, 0)]; up(s, q, MR, dens=.12); s.quad([f.pt(b, zb-.02, out), f.pt(a, za-.02, out), f.pt(a, za-.02, 0), f.pt(b, zb-.02, 0)], MR, dens=.12); s.quad([f.pt(c, zt, out), f.pt(b, zb, out), f.pt(a, za, out), f.pt(a, za, out)], SG, dens=.12)
    f.box(c-r, c+r, zt-.24, zt, out-.05, out, SG, 'fb', **K); [s.quad([f.pt(c+k*r, zt-.24, d0), f.pt(c+k*r, zt-.24, d1), f.pt(c+k*r, zt, d1), f.pt(c+k*r, zt, d0)], MR, dens=.12) for k, d0, d1 in ((-1, 0, out), (1, out, 0), (-1, out, 0), (1, 0, out))]; f.sign('number', c, zt+.35, out+.02, .95, .42)
    [prism(s, [tuple(f.pt(c+k*(r-.08)+a, 0, out-.1+b)[:2]) for a, b in ((-.08, .08), (.08, .08), (.08, -.08), (-.08, -.08))], g-.4, zt-.24, WH, .1, WH) for k in (-1, 1)]
    for x0, x1, y in ((.4, 10.8, -.8), (22.6, 24.2, -.8), (25., 31.4, -.9)):
        n = max(1, round((x1-x0)/1.25)); [lathe(s, (x0+(i+.5)*(x1-x0)/n, y, G(x0+(i+.5)*(x1-x0)/n, y)-.35), [(.5, 0), (.62, .22), (.56, .55), (.3, .72), (0, .76)], HG, 9, dens=.1) for i in range(n)]


def body(s):
    g = F; e = edge(s, (X1, 0), (X1, D), 40); c = D/2; ops = [(3., 4.4, g+.9, g+2.2, 2)]; k = lambda y: c*(y-EV)/(RG-EV); side(e, 0, D, g, ops); clap(e, 0, D, EV-.05, RG-.05, SD, SL, (), 0, .16, lambda y: (max(0, k(y)), D-max(0, k(y)))); vent(e, c, RG-1.8, .34, WH, SL); wgable(e, 0, D, 0, -(X1-5.7), EV, RG, RF, WH, .3)
    w = edge(s, (0, 15.37), (0, 0), 60); side(w, 0, 15.37, g, [(u, u+1.6, g+.9, g+2.2, 2) for u in (3., 8., 11.5)]); w = edge(s, (X1, D), (28.18, D)); side(w, 0, 4.41, g); w = edge(s, (1.98, 15.36), (0, 15.37)); side(w, 0, 1.98, g)
    # north-east block, its gable to the east
    w = edge(s, (28.18, 9.1), (28.18, 17.12), 80); c = 4.01; zr = EV+c*.76; k = lambda y: c*(y-EV)/(zr-EV); side(w, 0, 8.02, g-.1); clap(w, 0, 8.02, EV-.05, zr-.05, SD, SL, (), 0, .16, lambda y: (max(0, k(y)), 8.02-max(0, k(y)))); vent(w, c, zr-1.3, .3, WH, SL); wgable(w, 0, 8.02, 0, -13., EV, zr, RF, WH, .3); w = edge(s, (28.18, 17.12), (20.12, 17.12)); side(w, 0, 8.06, g-.1); [edge(s, a, b).face(0, math.dist(a, b), 0, EV, 0, SD, **K) for a, b in (((20.12, 17.12), (20.12, 18.38)), ((20.12, 18.38), (16.06, 18.38)))]; flat_roof(s, box(15.9, 20.2, 11., 18.45), EV, RF)
    # canal wing: white sun room over an open lower floor
    x0, x1, y = 1.98, 16.05, 21.28; w = edge(s, (x1, y), (x0, y), 100); L = x1-x0; c = L/2; zr = RG; lo = g-.35; cl = [(u, u+3.3, g+.65, g+2.35) for u in (1.2, 5.38, 9.57)]; k = lambda q: c*(q-EV)/(zr-EV); cut(w, 0, L, lo, EV, cl, WH, .1); [pane(w, *o, WH, -.06, .06, 5, 0, None) for o in cl]; [framed(w, *o, WH, 1, 0, 0, .12) if 0 else w.box(o[0]-.1, o[1]+.1, o[3], o[3]+.12, 0, .06, WH, 'flrtb', **K) for o in cl]
    clap(w, 0, L, EV, zr-.05, SD, SL, (), 0, .16, lambda q: (k(q), L-k(q))); w.box(0, L, EV-.05, EV+.2, 0, .06, WH, 'flrtb', **K); vent(w, c, zr-1.7, .36, WH, SL); wgable(w, 0, L, 0, -14., EV, zr, RF, WH, .3); s.quad([w.pt(L, lo, 0), w.pt(0, lo, 0), w.pt(0, lo, -2.9), w.pt(L, lo, -2.9)][::-1], WH, dens=.12); s.quad([w.pt(0, lo, 0), w.pt(L, lo, 0), w.pt(L, lo, -2.9), w.pt(0, lo, -2.9)][::-1], WH, dens=.12)
    B = Wall_at(w, -2.9); o = [(u, u+3.3, N+.1, N+2.45) for u in (1.2, 5.38, 9.57)]; cut(B, 0, L, 0, lo, o, WH, .1); [pane(B, *q, WH, -.06, .07, 4, 2, None) for q in o]; [prism(s, [tuple(w.pt(u+a, 0, -.3+b)[:2]) for a, b in ((-.17, .17), (.17, .17), (.17, -.17), (-.17, -.17))], 0, lo, WH, .1, WH) for u in (.25, 4.75, 9.3, L-.25)]
    for p, q in (((x0, y), (x0, 15.36)), ((x1, 18.38), (x1, y))): v = edge(s, p, q); m = math.dist(p, q); o = [(.5, m-.4, g+.65, g+2.35)]; cut(v, 0, m, lo, EV, o, WH, .1); pane(v, *o[0], WH, -.06, .06, max(1, round(m/.7)), 0, None); a, b = (2.9, m) if p[0] == x0 else (0, m-2.9); b > a and v.face(a, b, 0, lo, 0, BR, **Q)
    # cupola on its flared base, kitchen vents
    cx, cy = 9.0, 10.2; T = lambda r, z: [(cx-r, cy-r, z), (cx+r, cy-r, z), (cx+r, cy+r, z), (cx-r, cy+r, z)]
    for (r0, z0), (r1, z1), m in (((3.4, 12.5), (1.25, 15.), RF), ((1.45, 16.45), (0.01, 17.4), RF)): a, b = T(r0, z0), T(r1, z1); [up(s, [a[i], a[(i+1) % 4], b[(i+1) % 4], b[i]], m, dens=.1) for i in range(4)]
    prism(s, box(cx-1.12, cx+1.12, cy-1.12, cy+1.12), 14.7, 16.4, WH, .1, WH); prism(s, box(cx-1.4, cx+1.4, cy-1.4, cy+1.4), 16.3, 16.46, WH, .1, WH)
    for v in (edge(s, (cx-1.12, cy-1.12), (cx+1.12, cy-1.12)), edge(s, (cx+1.12, cy+1.12), (cx-1.12, cy+1.12))): [v.box(.4, 1.84, 15.25+i*.13, 15.3+i*.13, 0, .03, SL, 'fb', **K) for i in range(7)]
    [lathe(s, (x, 9.6, EV+.6), [(.42, 0), (.42, 2.4), (.5, 2.45), (.5, 2.75), (0, 2.8)], 'steel', 14, dens=.1) for x in (18.6, 21.4)]; prism(s, box(20.4, 21.6, 7.6, 8.7), EV+2., RG+.5, 'steel', .1, 'steel')


DECK = [(16.05, 18.38), (20.12, 18.38), (20.12, 17.12), (28.18, 17.12), (28.18, 13.4), (31.6, 13.4), (31.6, 16.6), (26.6, 20.), (20.8, 23.3), (16.05, 24.4)]
def deck(s):
    """Raised dining deck: lattice skirt, tan railing with the long sign, bare awning frame, tables."""
    z = F-.05; flat_roof(s, DECK, z, 'porterhouse_floor'); E_ = DECK[5:]+DECK[:1]
    for i in range(len(E_)-1):
        a, b = E_[i], E_[i+1]; L = math.dist(a, b); w = edge(s, a, b, 10*i); w.box(0, L, z-.4, z+.03, -.1, .06, DR, 'ftb', **K); w.face(0, L, 0, z-.4, -.08, DK, **K); g = min(G(*a), G(*b))-.4; n = max(1, round(L/2.4))
        for j in range(n+1): u = min(max(L*j/n, .1), L-.1); w.box(u-.1, u+.1, 0, z+1.05, -.12, .1, DR, 'flrt', **K)
        m = int((L+z-g)/.3)
        for j in range(m):                                                     # lattice
            for sg in (1, -1):
                u = j*.3-(z-g)*.0; p0, p1 = (u, g), (u-(z-.4-g), z-.4); t0 = max(0, (p0[0]-L)/(p0[0]-p1[0])); t1 = min(1, p0[0]/(p0[0]-p1[0])) if p1[0] < 0 else 1
                if t1 <= t0: continue
                q = [(p0[0]+(p1[0]-p0[0])*t, g+(z-.4-g)*t) for t in (t0, t1)]; q = q if sg > 0 else [(L-v[0], v[1]) for v in q]; (ua, za), (ub, zb) = q; k = [w.pt(ua-.035, za, .01), w.pt(ua+.035, za, .01), w.pt(ub+.035, zb, .01), w.pt(ub-.035, zb, .01)]; s.quad(k, LT, dens=.05)
        w.box(0, L, z+.95, z+1.05, -.08, .08, DR, 'flrtb', **K); v = edge(s, b, a); v.face(0, L, z+.95, z+1.05, .08, DR, **K); q = round(L/.2); [prism(s, [tuple(w.pt((j+.5)*L/q+c, 0, d)[:2]) for c, d in ((-.045, .03), (.045, .03), (.045, -.03), (-.045, -.03))], z+.03, z+.95, DR, .06, DR) for j in range(q)]
        if i == 2: w.box(L/2-2.3, L/2+2.3, z+.2, z+.98, .1, .16, SG, 'flrtb', **K); w.sign('deck', L/2, z+.59, .17, 4.3, .62)
    zt = z+2.5; P = [(16.6, 23.9), (20.9, 22.8), (26.5, 19.6), (31.1, 16.4)]; I = [(16.6, 18.6), (20.4, 17.3), (27.6, 17.3), (31.1, 13.6)]
    for A in (P, I): [tube(s, [(*a, zt+(.9 if A is I else 0)), (*b, zt+(.9 if A is I else 0))], .04, WH, 5) for a, b in zip(A, A[1:])]
    for i in range(16):
        t = i/15*3; j = min(2, int(t)); f = t-j; a, b = [np.array(A[j])*(1-f)+np.array(A[j+1])*f for A in (P, I)]; tube(s, [(*a, zt), (*b, zt+.9)], .03, WH, 4)
    [tube(s, [(*a, z), (*a, zt)], .045, WH, 5) for a in P]; r = np.random.default_rng(4)
    for x, y in ((18., 20.6), (18.3, 22.6), (21.4, 20.), (23.6, 19.), (22., 21.7), (26.4, 18.2), (29.7, 15.2)):
        lathe(s, (x, y, z), [(.05, 0), (.05, .72), (.45, .73), (.45, .77), (0, .78)], WH, 12, dens=.1)
        for t in (0, 2.1, 4.2): cx, cy = x+.75*math.cos(t), y+.75*math.sin(t); prism(s, box(cx-.2, cx+.2, cy-.2, cy+.2), z+.42, z+.46, DK, .1, DK); [tube(s, [(cx+a, cy+b, z), (cx+a, cy+b, z+.42)], .015, DK, 3) for a in (-.17, .17) for b in (-.17, .17)]


def build(s): front(s); body(s); deck(s)


PAVE = 1
TINT = {SD: '756b5a', SL: '4e473c', WH: 'd8d7d1', BR: '6b4a3a', RF: '5a5142', MR: '4f1020', DK: '29282a', DR: '8c6a52', LT: '7d5f4a', SG: 'cfc3a0', HG: '4a5222', 'porterhouse_floor': '5c5046'}
PAINT = {BR: ('common', 4.2, .9, .45)}
ROUGH = {RF: .95, WH: .6, MR: .7, HG: .95, DR: .85, LT: .85}
SITE = dict(id='osm-way-256176985', name="400 Packett's Landing", origin=P0, deg=DEG, base=BASE, build=build, seed=400,
            solids=[(RG, [(0, 0), (B0, 0), (B0, -.9), (B1, -.9), (B1, 0), (X1, 0), (X1, D), (28.18, D), (28.18, 17.12), (20.12, 17.12), (20.12, 18.38), (1.98, 18.38), (1.98, 15.36), (0, 15.36)]), (RG, box(1.98, 16.05, 18.3, 21.28), F-.35), (F+1., DECK)]+[(F-.4, box(x-.2, x+.2, 20.78, 21.18)) for x in (15.8, 11.3, 6.75, 2.23)]+[(F+2.2, box(x-.1, x+.1, -3.4, -3.2)) for x in (11.83, 14.12)],
            forecourt=[(0, 0), (0, -2.), (9., -2.), (11., -3.8), (24., -3.8), (33., -2.4), (33., 0)], clear=[box(-1, 34, -4., 0), [(0, 15), (16, 18), (33, 12), (34, 16), (22, 25), (14, 27), (0, 24)]])
