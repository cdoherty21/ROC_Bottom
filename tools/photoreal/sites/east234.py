"""234 East Avenue: a one-storey limestone block, its shop windows turned into walled terraces, with a modern house of blue panels, red boards and stacked stone built on its roof (2010).

Outline: OSM way 127291685 (ODbL). Heights and set-backs: USGS LiDAR. Layout read by eye off one listing photograph from the corner of Winthrop Street; no photo pixels are used. The back, the east side and the parts of the house that the photograph hides are estimates.
Building frame: origin at the Winthrop Street corner, x east along East Avenue, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-171.885, 352.748), (-156.464, 346.922), (-144.551, 377.812), (-159.721, 383.841)]; O = local(P, P[0], P[1]); BASE = 8.5
LS, RK, CP, BP, RD, WB, SK, FR, IN, GB, DO, BR = ('east234_'+n for n in ('lime', 'rock', 'cap', 'blue', 'red', 'white', 'stack', 'frame', 'inner', 'block', 'door', 'steelblue'))
TINT = {LS: 'b3a490', RK: 'a5947e', CP: 'c9c5bb', BP: '1f4a63', RD: '66241f', WB: 'b4b7ba', SK: '75614a', FR: '3c4348', IN: '7a5a3c', GB: '8fa3a3', DO: '4d4a44', BR: '6f93ad'}
PAINT = {LS: ('pale', [1.02, .95, .84], .85, 1), RK: ('rockface', [.98, .93, .84], .92, 1), SK: ('rubble', [.95, .82, .66], .92, 1), CP: ('pale', [1.05, 1.03, .98], .7, .7), WB: ('pale', [1.05, 1.08, 1.12], .55, .7), GB: ('pale', [.72, .84, .85], .3, .45)}
ROUGH = {BP: .45, RD: .6, FR: .4, IN: .85, DO: .5, BR: .4}
L = O[1][0]; D = math.dist(O[3], O[0]); G = -.5; Z1, Z2, Z3 = 6.6, 10.7, 14.8; HD = 4.5


def coursing(w, a, b, ops):
    """Fine joints of the dressed upper stone."""
    for i in range(9):
        z = 1.75+i*.55; x = a
        if z > Z1-.4: break
        for l, r, lo, hi in sorted(o for o in ops if o[2] < z < o[3]): w.box(x, l, z-.008, z+.008, -.01, .005, RK, 'f', dens=.12); x = r
        w.box(x, b, z-.008, z+.008, -.01, .005, RK, 'f', dens=.12)


def opened(w, a, b, lo, terrace, n=4):
    """Old shop window: a deep opening over a long splayed sill; terrace = open to a court behind wavy iron bars."""
    d = -.75; f = 1.15; w.s.quad([w.pt(a, f, 0), w.pt(b, f, 0), w.pt(b, lo, d), w.pt(a, lo, d)], LS, **Q); w.flat(a, b, HD, d, 0, LS, False, **K)
    for u, g in ((a, True), (b, False)): w.side(u, lo, HD, d, 0, LS, g, **K); w.s.quad([w.pt(u, f, 0), w.pt(u, lo, d), w.pt(u, lo, 0), w.pt(u, lo, 0)][::1 if g else -1], LS, **K)
    if terrace:
        w.s.quad([w.pt(b, .6, d), w.pt(a, .6, d), w.pt(a, lo, d), w.pt(b, lo, d)], LS, **K)
        k = max(6, int((b-a)*3)); [tube(w.s, [w.pt(a+(b-a)*i/k, z+.09*math.sin(i*1.9+j*2), -.3) for i in range(k+1)], .022, FR, 4) for j, z in enumerate([lo+.25+.33*q for q in range(int((HD-lo-.2)/.33))])]
    else: lights(w, a, b, lo, HD, d+.03, FR, None, n, None, 3., .1)


def court(s):
    """The corner terrace behind both barred openings."""
    x, y, i = 6.1, 4.86, .75; a = edge(s, (0., y), (x, y), 5); b = edge(s, (x, y), (x, 0.), 6)
    a.face(0, x, .6, HD, 0, SK, **Q); lights(a, 1.6, 4.4, .65, 3.4, .1, FR, None, 2, None, 2., .09); b.face(0, y, .6, HD, 0, SK, **Q)
    a.flat(0, x, .6, 0, y, LS, True, **K); a.flat(0, x, HD, 0, y, LS, False, **K)
    for p, q in (((x, i), (0., i)), ((i, 0.), (i, y))):                       # inner faces of the two street walls
        w = edge(s, p, q, 7); k = math.dist(p, q); lo, hi = (0, k-.9) if p[0] == x else (1.04, k); w.face(0, k, .6, 1.85, 0, LS, **K); (lo > 0 and w.face(0, lo, 1.85, HD, 0, LS, **K)); (hi < k and w.face(hi, k, 1.85, HD, 0, LS, **K))


def base(s):
    court(s)
    w = edge(s, O[0], O[1], 1); ops = [(.9, 6.1, 1.15, HD), (9.05, 14.6, 1.15, HD)]
    w.face(0, L, HD, Z1, 0, LS, **Q); w.face(0, L, G, 1.15, .05, RK, **Q); w.flat(0, L, 1.15, 0, .05, LS, True, **K); u = 0
    for a, b, lo, hi in ops: w.face(u, a, 1.15, HD, 0, LS, **Q); u = b
    w.face(u, L, 1.15, HD, 0, LS, **Q); opened(w, .9, 6.1, 1.85, True); opened(w, 9.05, 14.6, 1.85, False); w.box(7.2, 7.9, 1.15, HD, 0, .03, LS, 'flr', **K); w.box(-.05, .75, G, 1.1, 0, .16, LS, 'flrt', **K); coursing(w, 0, L, ops); w.box(0, L, Z1-.12, Z1+.12, -.5, .08, CP, 'ftb', **K)
    # Winthrop Street: u from the back to the corner
    w = edge(s, O[3], O[0], 40); c = lambda t: D-t; ops = [(c(30.2), c(26.7), 0, 3.3), (c(21.6), c(18.8), 0, 3.5), (c(14.3), c(12.6), 1.3, 3.9), (c(10.2), c(8.4), 1.3, 3.9), (c(4.86), c(1.04), 1.15, HD)]; u = 0
    w.face(0, D, HD, Z1, 0, LS, **Q); z = [G, 1.15]
    for a, b, lo, hi in ops: w.face(u, a, 1.15, HD, 0, LS, **Q); w.box(u, a, G, 1.15, 0, .05, RK, 'flr', **K); w.flat(u, a, 1.15, 0, .05, LS, True, **K); u = b; hi < HD and w.face(a, b, hi, HD, 0, LS, **Q); lo > 0 and (w.face(a, b, G, min(lo, 1.15), .05, RK, **Q), lo > 1.15 and w.face(a, b, 1.15, lo, 0, LS, **Q))
    w.face(u, D, 1.15, HD, 0, LS, **Q); w.box(u, D, G, 1.15, 0, .05, RK, 'flr', **K); w.flat(u, D, 1.15, 0, .05, LS, True, **K); opened(w, *ops[4][:2], 1.85, True); coursing(w, 0, D, ops); w.box(0, D, Z1-.12, Z1+.12, -.5, .08, CP, 'ftb', **K); w.box(D-.75, D+.05, G, 1.1, 0, .16, LS, 'flrt', **K)
    for a, b, lo, hi in ops[:4]: dd = -.35; [w.side(x, lo or G, hi, dd, 0, LS, g, **K) for x, g in ((a, True), (b, False))]; w.flat(a, b, hi, dd, 0, LS, False, **K); lo > 0 and w.flat(a, b, lo, dd, .04, CP, True, **K); w.face(a, b, G if lo == 0 else lo, hi, dd, {0: DO}.get(lo, GB), **K)
    a, b, _, hi = ops[0]; [w.box(a+.05, b-.05, .1+.42*i, .13+.42*i, -.35, -.32, FR, 'f', dens=.12) for i in range(8)]                             # garage door
    a, b, _, hi = ops[1]; w.box(a, a+.7, 0, hi, -.35, -.05, SK, 'fr', **K); w.box(b-.7, b, 0, hi, -.35, -.05, SK, 'fl', **K); lights(w, a+.75, b-.75, .05, 3.2, -.25, DO, DO, 2, .75, 2., .14)
    for a, b, lo, hi in ops[2:4]: [w.box(a, b, lo+.2*i-.008, lo+.2*i+.008, -.36, -.335, FR, 'f', dens=.1) for i in range(1, 13)]; [w.box(a+.2*i-.008, a+.2*i+.008, lo, hi, -.36, -.335, FR, 'f', dens=.1) for i in range(1, int((b-a)/.2)+1)]
    for t in (7.0, 16.5, 24.6): w.box(c(t)-.14, c(t)+.14, 4.95, 5.3, 0, .25, FR, 'flrtb', **K)
    for i in (1, 2): w = edge(s, O[i], O[(i+1) % 4], 70+i); k = math.dist(O[i], O[(i+1) % 4]); w.face(0, k, G, Z1, 0, RK if i == 9 else LS, **Q); w.box(0, k, Z1-.12, Z1+.12, -.5, .06, CP, 'ftb', **K)
    flat_roof(s, O, Z1-.35)


def box(s, x0, x1, y0, y1, z0, z1, mats, wins=(), cap=CP):
    """Rectangular volume; mats and wins run front, east, back, west. A window = (from, to, low, high, lights), measured left to right from outside."""
    R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; mats = mats if isinstance(mats, (list, tuple)) else [mats]*4; wins = dict(wins)
    for i in range(4):
        w = edge(s, R[i], R[(i+1) % 4], 90+i); k = math.dist(R[i], R[(i+1) % 4]); w.face(0, k, z0, z1, 0, mats[i], **Q)
        for a, b, lo, hi, n in wins.get(i, ()): lights(w, a, b, lo, hi, .1, FR, None, n, None, 2., .09); w.box(a-.06, b+.06, hi, hi+.08, 0, .09, FR, 'flrtb', **K); w.box(a-.06, b+.06, lo-.08, lo, 0, .09, FR, 'flrtb', **K); [w.box(x, x+.06, lo, hi, 0, .09, FR, 'flr', **K) for x in (a-.06, b)]
        w.box(-.03, k+.03, z1-.02, z1+.12, -.25, .06, cap, 'flrtb', **K)
    flat_roof(s, R, z1+.02); z0 > Z1 and s.quad([(*R[k], z0) for k in (3, 2, 1, 0)], CP, **K)


def seams(s, x0, x1, y0, y1, zs, mat):
    R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in (0, 3): w = edge(s, R[i], R[(i+1) % 4], 0); k = math.dist(R[i], R[(i+1) % 4]); [w.box(0, k, z-.012, z+.012, 0, .008, mat, 'f', dens=.12) for z in zs]


def house(s):
    y = 7.2; z = Z1-.35
    # front right: stone terrace level, red band, blue room with a corner window
    box(s, 8.9, 16.0, y+1.3, 14.0, z, 9.0, [SK, SK, SK, SK], {0: [(.7, 4.3, z+.4, 8.7, 3)], 3: [(1.0, 4.6, z+.4, 8.7, 2)]}); box(s, 8.6, 16.2, y, 14.0, 8.95, 11.0, RD, cap=BR); seams(s, 8.6, 16.2, y, 14., (9.45, 9.95, 10.45), FR); box(s, 8.6, 16.2, y, 14.0, 11.0, Z3+.1, BR, {0: [(.35, 5.9, 11.25, 13.75, 4)], 3: [(3.3, 6.5, 11.25, 13.75, 3)]}); seams(s, 8.6, 16.2, y, 14., (13.95,), FR)
    # deep blue block behind to the left, with a white band between its floors
    box(s, 4.4, 9.6, 11.6, 19.2, z, Z3+.35, BP, {0: [(1.1, 3.7, 11.5, 13.9, 2), (1.1, 3.7, z+.4, 9.7, 2)], 3: [(4.1, 7.0, 11.5, 13.9, 2), (4.1, 7.0, z+.4, 9.7, 2)]})
    w = edge(s, (4.4, 19.2), (4.4, 11.6), 0); w.box(3.9, 7.62, 9.9, 11.35, 0, .1, WB, 'flrtb', **K); w = edge(s, (4.4, 11.6), (9.6, 11.6), 0); w.box(1.0, 3.8, 9.9, 11.35, 0, .1, WB, 'flrtb', **K)
    # stacked-stone chimney wall, low white wing, stone end
    box(s, 3.7, 6.4, 19.2, 22.2, z, Z3+.1, SK); box(s, 9.6, 16.0, 14.0, 23.5, z, Z3-.2, BP); box(s, 6.4, 16.0, 19.2, 32.4, z, Z2-.2, WB)
    box(s, 2.6, 6.4, 22.2, 28.6, z, Z2-1.0, RD, {3: [(2.0, 6.2, z+.35, 9.4, 3)]}); box(s, 2.2, 6.4, 22.2, 28.6, Z2-1.05, Z2+.15, WB); box(s, 1.7, 6.4, 28.6, 32.4, z, Z2+.35, SK, {3: [(1.3, 2.0, z+1.2, 9.2, 1)]})
    # rails of the roof terraces, wavy like the bars below
    for p, q, h in (((.35, .35), (L-.35, .35), Z1), ((.35, D-1.4), (.35, .35), Z1), ((4.6, 11.8), (9.4, 11.8), Z3+.35)):
        n = max(4, int(math.dist(p, q)/1.1)); X = [(p[0]+(q[0]-p[0])*i/n, p[1]+(q[1]-p[1])*i/n) for i in range(n+1)]; [tube(s, [(*u, h-.1), (*u, h+.75)], .02, FR, 4) for u in X[::2]]; [tube(s, [(*u, h+t+.07*math.sin(i*2.2+t*9)) for i, u in enumerate(X)], .016, FR, 4) for t in (.32, .7)]


def build(s): base(s); house(s)


SITE = dict(id='osm-way-127291685', name='234 East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=234, solids=[(Z1, O), (Z3, [(4.4, 7.2), (16.2, 7.2), (16.2, 23.5), (4.4, 23.5)]), (Z2, [(2, 22), (16, 22), (16, 32.4), (2, 32.4)])])
