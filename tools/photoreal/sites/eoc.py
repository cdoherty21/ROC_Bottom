"""SUNY Rochester Educational Opportunity Center, 161 Chestnut Street (on the map as One City Centre): a concrete office block with ribbon windows, given a black metal frame at its corner, a curved black wall and a channel-glass front.

Seen side and corner read by eye off two photographs taken by the owner of this game on December 31, 2026, and three more (LiRo and Rochester Business Journal, looked at only). Roof, plan of the curved front and the planter along
Chestnut Street from the State aerial. Outline: OpenStreetMap, heights LiDAR. The south and west sides repeat the same bands and are estimates. The advertising screen by the lot, the college crest and the police memorial plate are left out.
Building frame: origin at the corner of the building nearest Court and Chestnut Streets, x along the lot front toward the river, y into the block.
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
from village import frame_of, cut, door

P0, P1 = (-591.745, 93.18), (-643.468, 84.539); BASE = 13.2; DEG, AT = frame_of(P0, P1); L, D = 52.4, 43.1; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
_a = math.radians(DEG); loc = lambda X, Y: ((X-P0[0])*math.cos(_a)+(Y-P0[1])*math.sin(_a), -(X-P0[0])*math.sin(_a)+(Y-P0[1])*math.cos(_a))
CN, JT, BK, ED, FR, SV, WH, CG, LT, GN = ('eoc_'+n for n in ('concrete', 'joint', 'black', 'edge', 'frame', 'silver', 'white', 'channel', 'letter', 'green'))
G = -4.; TOP, RF, B = 19.5, 18.9, .8; ROWS = [(.6, 1.8), (4.45, 5.65), (8.3, 9.5), (12.15, 13.3), (16., 17.1)]; HD = 8.6


def bands(s, p, q, no, lo=G):
    """Bevelled concrete bands with bronze ribbon windows set back between them, mitred at the corners."""
    w = edge(s, p, q, no); l = math.dist(p, q); R = [r for r in ROWS if r[0] > lo]; z = lo; n = round((l-2*B)/1.9); e = (l-2*B)/n
    for i, (a, b) in enumerate(R+[(TOP, None)]):
        prof = ([(0, z)] if i == 0 else [(-B, z), (-.0, z+.72)])+([(0, a-.1), (-B, a)] if b else [(0, a)]); w.extrude(0, l, prof, CN, 1, 1, **Q)
        for u in np.arange(e*4+B, l-1, e*4): w.box(u-.01, u+.01, z+(.75 if i else 0), a-.12, 0, .004, JT, 'f', dens=.08)
        if not b: break
        for j in range(n): u = B+j*e; sc.glass(w, u, u+e, a, b, -B, 4, (u-j % 3*e-.3, a-.9), None, bool(sc.rng.random() < .1)); w.box(u-.025, u+.025, a, b, -B, -B+.05, FR, 'flr', dens=.15)
        z = b
    w.extrude(0, l, [(.03, TOP-.12), (.03, TOP+.04), (-.45, TOP+.04)], JT, 1, 1, **K); edge(s, q, p).face(.4, l-.4, RF-.1, TOP+.04, .42, CN, **K); return w


def plan():
    """The low front: curved black wall, then the channel-glass pavilion (building frame, from the entrance to the far end)."""
    c, r = (13.2, .8), 9.4; A = [math.radians(a) for a in np.linspace(196, 324, 25)]; drum = [(c[0]+r*math.cos(a), c[1]+r*math.sin(a)) for a in A]; X = [25.2, 29.5, 34.6, 39.5, 44.5, 49., 52.9]; Y = [-5., -4.25, -3.95, -4.1, -4.7, -5.4, -6.2]; return drum, list(zip(X, Y))


def drum(s, P):
    """Black panels with a long window in a pale frame, the school's name and its six words."""
    d = [0.]; [d.append(d[-1]+math.dist(a, b)) for a, b in zip(P, P[1:])]; T = d[-1]; at = lambda u: tuple(np.array([np.interp(u, d, [p[i] for p in P]) for i in (0, 1)])); w0, w1, z0, z1 = 1.0, T*.8, 5.15, 6.2
    for i, (p, q) in enumerate(zip(P, P[1:])):
        w = edge(s, p, q, i*3); l = math.dist(p, q); u = (d[i]+d[i+1])/2; win = w0 < u < w1
        for a, b in (((G, z0), (z1, HD)) if win else ((G, HD),)): w.face(0, l, a, b, 0, BK, **Q)
        if win:
            sc.glass(w, 0, l, z0, z1, -.12, 0, (-(i % 3)*l-.1, z0-.9), None, None); w.box(0, l, z0-.07, z0, -.12, .05, WH, 'ftb', **K); w.box(0, l, z1, z1+.07, -.12, .05, WH, 'ftb', **K)
            if i % 2 == 0: w.box(-.03, .03, z0, z1, -.12, .0, FR, 'flr', **K)
        for e, on in ((0, win and not w0 < (d[i]+d[max(0, i-1)])/2 < w1), (l, win and not w0 < (d[i+1]+d[min(len(d)-1, i+2)])/2 < w1)):
            if on: w.box(e-.05, e+.05, z0-.07, z1+.07, -.12, .05, WH, 'flrtb', **K)
        for z in (1.2, 2.5, 3.8, 7.4): w.box(0, l, z-.012, z+.012, 0, .003, ED, 'f', dens=.1)
        if i % 3 == 0: w.box(-.01, .01, 0, HD, 0, .003, ED, 'f', dens=.1)
        w.box(0, l, HD, HD+.12, -.4, .05, SV, 'flrtb', **K)
    def put(k, u, z, wd, h): p, q = at(max(0, u-.2)), at(min(T, u+.2)); w = edge(s, p, q); w.sign(k, math.dist(p, q)/2, z, .1+wd*wd/8/9.4, wd, h)
    u = 2.6; ch = .385
    for k, n, gap in (('n1', 5, 0), ('n2', 4, 1), ('n3', 5, 0), ('n4', 6, 1), ('n5', 5, 0), ('n6', 6, 1), ('n7', 6, 0)): put(k, u+n*ch/2, 7.95, n*ch, .52); u += (n+gap)*ch
    for k, u, z, wd in (('w1', 2.6, 4.55, 2.7), ('w2', 5.2, 2.8, 1.3), ('w3', 7.4, 3.9, 1.6), ('w4', 10., 3.6, 1.8), ('w5', 14.2, 4.6, 1.8), ('w6', 17.2, 2.9, .9)): put(k, u, z, wd, .27)


def pavilion(s, P, X):
    """Dark recess and doors after the drum, then clear glass under a rising band of upright channel glass."""
    a, b = P[-1], X[0]; w = edge(s, a, b, 90); l = math.dist(a, b); c = l*.42; cut(w, 0, l, G, HD, [(c-1.35, c+1.35, 0, 7.2)], BK, 1.6); w.face(c-1.35, c+1.35, 0, 7.2, -1.6, ED, **K); door(w, c-1.2, c-.02, .05, 2.5, FR, -1.5, .3); door(w, c+.02, c+1.2, .05, 2.5, FR, -1.5, .3); w.flat(c-1.35, c+1.35, .02, -1.6, .3, CN, True, **K); w.flat(c-1.35, c+1.35, 7.2, -1.6, .01, BK, False, **K); w.box(0, l, HD, HD+.12, -.4, .05, SV, 'flrtb', **K)
    H = lambda x: 5.9+.35*max(0, (x-34)/19)**1.6*3.2; TP = lambda x: 7.7+.35*max(0, (x-34)/19)**1.6*5.2
    E = X+[(52.7, -.05)]
    for i, (p, q) in enumerate(zip(E, E[1:])):
        w = edge(s, p, q, 100+i*8); l = math.dist(p, q); h0, h1, t0, t1 = H(p[0]), H(q[0]), TP(p[0]), TP(q[0]); n = max(1, round(l/2.3)); e = l/n; w.face(0, l, G, .12, .03, CN, **K)
        for j in range(n):
            u0, u1 = j*e, (j+1)*e; f = lambda u, v0, v1: v0+(v1-v0)*u/l
            for r in range(5):
                q4 = [(u0, .12+(f(u0, h0, h1)-.12)*r/5), (u1, .12+(f(u1, h0, h1)-.12)*r/5), (u1, .12+(f(u1, h0, h1)-.12)*(r+1)/5), (u0, .12+(f(u0, h0, h1)-.12)*(r+1)/5)]; sc.glass(w, u0, u1, q4[0][1], max(q4[2][1], q4[3][1])+.02, 0, 0, (-.3, .1), None, None)
        for r in range(6): g0, g1 = .12+(h0-.12)*r/5, .12+(h1-.12)*r/5; tube(s, [w.pt(0, g0, .05), w.pt(l, g1, .05)], .055, SV, 5, dens=.2)
        out(w, [w.pt(0, h0, .08), w.pt(l, h1, .08), w.pt(l, h1+.42, .08), w.pt(0, h0+.42, .08)], WH, **K); m = max(2, round(l/.3)); k = l/m
        for j in range(m):
            u0, u1 = j*k, (j+1)*k; g = lambda u, v0, v1: v0+(v1-v0)*u/l; dd = .1+.03*(j % 2); out(w, [w.pt(u0+.012, g(u0, h0, h1)+.42, dd), w.pt(u1-.012, g(u1, h0, h1)+.42, dd), w.pt(u1-.012, g(u1, t0, t1), dd), w.pt(u0+.012, g(u0, t0, t1), dd)], CG, dens=.12)
        out(w, [w.pt(0, h0+.42, .06), w.pt(l, h1+.42, .06), w.pt(l, t1, .06), w.pt(0, t0, .06)], SV, **K); tube(s, [w.pt(0, t0, .06), w.pt(l, t1, .06)], .06, SV, 5, dens=.2); v = edge(s, q, p); up(s, [w.pt(0, t0, .12), w.pt(l, t1, .12), w.pt(l, t1, -.2), w.pt(0, t0, -.2)], SV, **K); out(v, [v.pt(0, 6.6, .2), v.pt(l, 6.6, .2), v.pt(l, t0, .2), v.pt(0, t1, .2)], SV, **K)
        if i == len(E)-2: w.box(-.16, .16, h0, t0, -.16, .16, SV, 'flrtb', **K)
        if i in (0, len(E)-3, len(E)-2): w.box(-.14, .14, .1, h0+.4, -.1, .14, WH, 'flrtb', **K)
    F = P+X+[(52.7, -.05), (4.2, -.05)]; flat_roof(s, F, 6.7, 'roofwhite')


def entrance(s):
    """Two-storey glass box in the corner under a black canopy, on a silver column; the doors stand back beneath it."""
    x0, x1, y0, y1, z0, z1 = -1.1, 4.3, -1.6, 7.4, 3.3, 7.7
    for p, q, n in (((x0, y1), (x0, y0), 5), ((x0, y0), (x1, y0), 3)):
        w = edge(s, p, q, 150+n); l = math.dist(p, q); e = l/n; Z = [z0, 5.0, 6.3, z1]
        for a, b in zip(Z, Z[1:]):
            for i in range(n): sc.glass(w, i*e, (i+1)*e, a, b, 0, 0, (i*e-.3, 3.), None, None)
        [w.box(0, l, z-.05, z+.05, -.02, .08, SV, 'flrtb', **K) for z in Z]; [w.box(u-.05, u+.05, z0, z1, -.02, .08, SV, 'flr', **K) for u in (.05, l-.05)]; w.box(0, l, z0-.32, z0-.05, -.3, .02, BK, 'flrtb', **K)
    w = edge(s, (x1, y0), (x1, 0), 170); w.face(0, -y0, z0-.3, z1, 0, BK, **K); w = edge(s, (0, y1), (x0, y1), 172); w.face(0, -x0, z0-.3, z1, 0, BK, **K)
    s.quad([(x0, y1, z0-.3), (x1, y1, z0-.3), (x1, y0, z0-.3), (x0, y0, z0-.3)], BK, dens=.2)
    prism(s, [(-2.7, -3.1), (5.4, -3.1), (5.4, 0), (0, 0), (0, 8.9), (-2.7, 8.9)], z1+.02, z1+.75, BK, .2, ED); q = [(-2.7, 8.9, z1+.02), (0, 8.9, z1+.02), (0, -3.1, z1+.02), (-2.7, -3.1, z1+.02)]; s.quad(q, BK, dens=.2); s.quad([(0, 0, z1+.02), (5.4, 0, z1+.02), (5.4, -3.1, z1+.02), (0, -3.1, z1+.02)], BK, dens=.2)
    for x, y in ((-2.1, -2.3), (-2.1, 1.5), (-2.1, 5), (2., -2.5)): lathe(s, (x, y, z1), [(.09, 0), (0, .001)][::-1], 'cream', 10, dens=.3)
    lathe(s, (-1.75, -2.2, 0), [(.58, -1.2), (.58, z1+.02)], SV, 28, dens=.15); [lathe(s, (-1.75, -2.2, z), [(.59, -.012), (.59, .012)], FR, 28, dens=.1) for z in (2.6, 5.2)]
    w = edge(s, (-.06, 7.4), (-.06, 0.), 176); w.box(0, 7.4, G, z0-.3, -.02, 0, BK, 'f', **K); [door(w, a, a+1., .05, 2.35, WH, .06, .18) for a in (1.6, 2.65, 3.7, 4.75)]; w.box(1.5, 5.85, 2.35, 2.5, 0, .1, WH, 'flrtb', **K); sl.slab(s, x0-3.4, 4.3, y0-2.6, y1+1, -1.6, .03, CN)


def frame(s):
    """The black frame: an upright fin on the street side that folds over the corner as a roof."""
    z0, z1 = 20.05, 20.95; prism(s, box(-3.4, 9.2, -2.2, 9.6), z0, z1, ED, .2, 'roofwhite'); s.quad([(-3.4, 9.6, z0), (9.2, 9.6, z0), (9.2, -2.2, z0), (-3.4, -2.2, z0)], BK, dens=.15)
    prism(s, box(-3.4, .02, 9.1, 9.6), G, z0+.02, BK, .15, BK); w = edge(s, (-3.41, 9.6), (-3.41, 9.1), 195); w.box(0, .5, G, z1, 0, .02, ED, 'flr', **K); [w.box(0, .5, z-.01, z+.01, .02, .024, JT, 'f', dens=.1) for z in np.arange(-1, 20, 2.6)]
    v = edge(s, (0, 9.1), (-3.4, 9.1), 196); [v.box(0, 3.4, z-.01, z+.01, 0, .004, ED, 'f', dens=.1) for z in np.arange(-1, 20, 2.6)]; prism(s, box(.6, 8.6, .6, 9.), RF, z0, ED, .15, None)


def grounds(s):
    # flagpole, pole signs along the lot, planter with fluted concrete walls on Chestnut Street
    x, y = 10.5, -13.; z = HT(x, y); lathe(s, (x, y, z), [(.3, -.3), (.3, .35), (.09, .37), (.05, 9.6), (.1, 9.62), (.1, 9.75), (0, 9.8)], 'white', 14, dens=.2); w = edge(s, (x, y), (x+1.9, y+.3), 210)
    n = 7; cloth = lambda u: .08*math.sin(u*3.4); hh = 1.2; z0 = z+8.1
    for i in range(n):
        a, b = .06+1.8*i/n, .06+1.8*(i+1)/n
        for j in range(7):
            m = 'flagred' if j % 2 == 0 else 'white'; m = 'eoc_blue' if (j >= 3 and b < .85) else m; q = [w.pt(a, z0+hh*j/7, cloth(a)), w.pt(b, z0+hh*j/7, cloth(b)), w.pt(b, z0+hh*(j+1)/7, cloth(b)), w.pt(a, z0+hh*(j+1)/7, cloth(a))]; s.quad(q, m, dens=.3); s.quad(q[::-1], m, dens=.3)
    for i in range(13):
        x, y = loc(-598.2-.35*i*.2, 143.5-i*2.65); z = HT(x, y); lathe(s, (x, y, z), [(.05, 0), (.05, 2.05), (0, 2.08)], 'yellow', 8, dens=.2); w = edge(s, (x+.15, y+.06), (x-.15, y+.06), 220+i); w.box(0, .3, z+1.5, z+1.95, 0, .012, 'white', 'flrtb', **K); v = edge(s, (x-.15, y+.045), (x+.15, y+.045), 240+i); v.box(0, .3, z+1.5, z+1.95, 0, .012, 'white', 'flrtb', **K)
    O = [loc(*p) for p in ((-591.6, 150.8), (-589.2, 150.6), (-588.2, 146), (-587.4, 138), (-586.9, 130), (-586.6, 124.5), (-588.6, 124.3))]; I = [loc(*p) for p in ((-589.6, 138), (-590.9, 146))]; P = O+I; P = P if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])) > 0 else P[::-1]; z = max(HT(*p) for p in P)+.72; prism(s, P, z-2.2, z, CN, .15, 'eoc_grass')
    for i, (p, q) in enumerate(zip(P, P[1:]+P[:1])):
        w = edge(s, p, q, 260+i*9); l = math.dist(p, q); m = max(1, round(l/.42)); [w.box((j+.5)*l/m-.05*(1+j % 3), (j+.5)*l/m+.05*(1+j % 3), z-2, z-.02, 0, .035, JT if j % 4 == 0 else CN, 'flrt', dens=.08) for j in range(m)]
    r = np.random.default_rng(161)
    for i in range(26): t = r.random(); a = np.array(loc(-588.2-.6*r.random()-.9*(t < .3), 126+23*t)); sl.grass(s, a[0], a[1], z, r.uniform(.4, .7), 900+i, 18)
    for i in range(9): x = -4.6-1.2*(i % 2); y = -1.5+i*1.25+(3 if i > 4 else 0); sl.bush(s, x, y, HT(x, y)-.05, .55, .7, sl.GREEN, 930+i, 130, 'yellow' if i % 3 == 0 else None)
    for i in range(6): x = 14+i*1.5; y = -10.4-.4*(i % 2); sl.bush(s, x, y, HT(x, y)-.05, .5, .6, sl.GREEN, 950+i, 110)


def build(s):
    w = bands(s, (0, 0), (L, 0), 0, 6.2); w.sign('eoc', 7.2, 18.35, .07, 9.6, 1.0); w.sign('port', 27.5, 14.75, .07, 5.2, .75); edge(s, (0, 0), (L, 0), 5).face(0, L, G, 6.2, -.02, BK, **K)
    bands(s, (L, 0), (L, D), 300); bands(s, (L, D), (0, D), 360); bands(s, (0, D), (0, 0), 420); P, X = plan(); drum(s, P); pavilion(s, P, X); entrance(s); frame(s); flat_roof(s, box(.4, L-.4, .4, D-.4), RF, 'roofwhite')
    a, b = loc(-617., 75.), loc(-604.6, 61.); x0, x1, y0, y1 = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1]); prism(s, box(x0, x1, y0, y1), RF-.1, 23.6, CN, .15, 'roofwhite'); grounds(s)


TINT = {CN: '93897b', JT: '4d4840', BK: '1f2227', ED: '30343b', FR: '3b3a38', SV: '9fa4a7', WH: 'c9cccb', CG: '9fb3b1', LT: 'e4e4e0', GN: '2c5a41', 'eoc_blue': '243a6b', 'eoc_grass': '8d7f55'}
PAINT = {CN: ('pale', [.8, .745, .665], .88, .7)}
ROUGH = {BK: .5, ED: .45, SV: .35, CG: .3, WH: .5}
_d, _x = plan()
SITE = dict(id='osm-way-108356296', name='SUNY Rochester Educational Opportunity Center', origin=P0, deg=DEG, base=BASE, build=build, seed=161, solids=[(TOP, box(0, L, 0, D)), (HD, (_d+_x+[(52.7, 0), (4.2, 0)])), (HD, [(-1.75+.6*math.cos(math.pi*i/4), -2.2+.6*math.sin(math.pi*i/4)) for i in range(8)]), (HD, box(-3.4, 0, 9.1, 9.6))], clear=[box(-7, L+2, -13.5, D+.5)])
