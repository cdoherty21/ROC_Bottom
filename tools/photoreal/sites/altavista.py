"""Alta Vista at St. Joseph's Park, 101 Franklin Street (opened February 2026): six storeys of tan stone, red brick and dark metal panels with a tan corner tower, tall arches and upright names.

Outline: OSM way 729366645 (ODbL). The LiDAR survey is older than the building: height is counted from the storeys. Both street fronts, the ends and the back are read by eye off six photographs (news, and Rochester Construction Watch while it was being built); no photo pixels are used.
Exact window counts on Pleasant Street are an estimate; the one-storey brick wing in the yard is left out.
Building frame: origin at the west end of the Pleasant Street front, x east along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q, curve, hood
from village import frame_of, lights
import lofts as F

P = [(-791.1, 734.4), (-742.7, 749.8), (-741.8, 751.1), (-741.9, 792.4), (-762.9, 792.5), (-763.1, 765.0), (-796.1, 754.8)]; O = local(P, P[0], P[1]); BASE = 12.5
B, TN, DP, SD, LI, DK, RL, CO, WH, LT, PV = ('altavista_'+n for n in ('brick', 'stone', 'panel', 'siding', 'lintel', 'frame', 'rail', 'cornice', 'white', 'letters', 'paving'))
TINT = {B: '8c4433', TN: 'b3a586', DP: '4a4745', SD: '5d5b58', LI: 'b9ad93', DK: '232527', RL: '1b1c1e', CO: '3a3836', WH: 'd6d6d2', LT: '3b3a38', PV: '9a968c'}
PAINT = {B: ('common', [1.2, .6, .46], .88, 1), TN: ('pale', [1.1, 1.02, .84], .88, 1)}
ROUGH = {DP: .55, SD: .6, DK: .4, RL: .45, CO: .5}
G, Z1, FH, TOP, TT = -1.5, 4.3, 3.15, 21.0, 21.9; PAVE = 3; T = 9.4


def rail(w, c, h, z):
    w.box(c-h, c+h, z+1.0, z+1.06, .1, .15, RL, 'flrtb', dens=.05); w.box(c-h, c+h, z+.06, z+.1, .1, .15, RL, 'flrtb', dens=.05); n = round(2*h/.13); [w.box(c-h+2*h*i/n-.008, c-h+2*h*i/n+.008, z+.1, z+1., .115, .13, RL, 'flr', dens=.04) for i in range(n+1)]; [w.box(c+g*h-.02, c+g*h+.02, z+.06, z+1.06, 0, .15, RL, 'flrtb', dens=.04) for g in (-1, 1)]


def wall(w, a, b, cols, mats, cuts=(), frame=DK, trim=True, base=True):
    """Storey by storey: cols = 'w' window or 'B' balcony door at even spacing; cuts = places of the flat piers."""
    e = (b-a)/len(cols); C = [(a+(i+.5)*e, k) for i, k in enumerate(cols)]; w.face(a, b, G, 0, 0, TN, **Q)
    F.cells(w, a, b, 0, Z1, TN, [(c, .62, .55, 3.05, 0) for c, _ in C], 0, .22); [lights(w, c-.62, c+.62, .55, 3.05, -.14, frame, None, 1, None, 2., .07) for c, _ in C]; F.belt(w, a, b, Z1-.12, .24, .07, TN)
    for k in range(5):
        z = Z1+k*FH; m = mats[k]; q = [(c, .56 if t == 'w' else .86, z+.75 if t == 'w' else z+.14, z+2.45, 0) for c, t in C]
        x = a                                                                                                               # different sills: cut the strip bay by bay
        for c, h, lo, hi, _ in q: F.cells(w, x, x+e, z, z+FH, m, [(c, h, lo, hi, 0)], 0, .18); x += e
        for (c, t), (_, h, lo, hi, _) in zip(C, q):
            lights(w, c-h, c+h, lo, hi, -.1, frame if k < 3 or not trim else DK, None, 1 if t == 'w' else 2, None if t == 'w' else .22, 2., .07)
            if t == 'B': rail(w, c, h+.1, lo)
            if trim and k < 3: w.box(c-h-.12, c+h+.12, hi, hi+.24, 0, .05, LI, 'flrtb', **K); t == 'w' and w.box(c-h-.1, c+h+.1, lo-.14, lo, 0, .07, LI, 'flrt', **K)
    z = Z1+5*FH; w.face(a, b, z, TOP, 0, mats[4], **Q)
    if mats[3] == DP: F.belt(w, a, b, Z1+3*FH-.06, .14, .07, CO); [w.box(u-.012, u+.012, Z1+3*FH+.1, z, 0, .015, CO, 'flr', dens=.04) for u in [a+i*e for i in range(1, len(cols))]]
    for u in cuts: w.box(u-.32, u+.32, 0, Z1, 0, .1, TN, 'flrt', **K); [w.box(u-.32, u+.32, y0, y1, 0, .1, m, 'flrt', **K) for y0, y1, m in ((Z1, Z1+3*FH, mats[0]), (Z1+3*FH, TOP-.8, mats[3]))]; w.box(u-.42, u+.42, TOP-.8, TOP+.04, 0, .5, CO, 'flrtb', **K)
    w.extrude(a, b, [(.02, TOP-.75), (.14, TOP-.7), (.14, TOP-.45), (.3, TOP-.38), (.3, TOP-.15), (.42, TOP-.1), (.42, TOP), (-.3, TOP)], CO, 0, 0, **K)


def tower(w, a, b, door, sign):
    """Tan corner: two tall arches with a balcony inside, four floors of paired square windows, the name in upright letters."""
    m = (a+b)/2+(-.9 if sign > 0 else .9); C = [m-1.35, m+1.35]; h = .82; zs = 6.5; w.face(a, b, G, .05, 0, TN, **Q); F.cells(w, a, b, .05, 8.0, TN, [(c, h, .06, zs, 1) for c in C], 0, .9)
    for i, c in enumerate(C): w.face(c-h, c+h, .06, zs+h, -.9, DK, **K); lights(w, c-h, c+h, .1, 3.5, -.72, DK, None, 2 if i == door else 1, .7, 3., .08); w.box(c-h, c+h, 3.5, 4.5, -.88, -.3, DP, 'ftb', **K); lights(w, c-h, c+h, 4.5, 6.9, -.8, DK, None, 1, None, 2., .07); rail(w, c, h-.02, 4.45); hood(w, curve(c, zs, h+.02), curve(c, zs, h+.16), .05, 0, TN)
    for k in range(4):
        z = 8.0+k*3.12; F.cells(w, a, b, z, z+3.12, TN, [(c, 1.08, z+.55, z+2.35, 0) for c in C], 0, .2)
        for c in C: lights(w, c-1.08, c+1.08, z+.55, z+2.35, -.12, DK, None, 2, .5, 2., .07)
        w.box(C[0]-1.25, C[1]+1.25, z+.36, z+.55, 0, .1, TN, 'flrtb', **K)
    w.face(a, b, 20.48, TT, 0, TN, **Q); w.box(a, b, TT-.5, TT, -.3, .22, TN, 'flrtb', **K); c = b-1.25 if sign > 0 else a+1.25; s = 'ALTA VISTA'; e = .86
    [w.sign(('a' if q == 'A' else q.lower()), c, 15.6-i*e, .07, .78, .78) for i, q in enumerate(s) if q != ' ']


def build(s):
    w = edge(s, O[0], O[1], 1); L = O[1][0]; a = L-T; M = [B, B, B, DP, DP]; e = a/14; wall(w, 0, a, 'wwBBwwwwBBwwww', M, [.34, 2*e, 4*e, 8*e, 10*e]); tower(w, a, L, 0, -1)
    w = edge(s, O[1], O[2], 2); l = math.dist(O[1], O[2]); w.face(0, l, G, TT, 0, TN, **Q); w.box(0, l, TT-.5, TT, -.3, .22, TN, 'flrtb', **K)
    w = edge(s, O[2], O[3], 3); l = math.dist(O[2], O[3]); tower(w, 0, T, 0, 1); e = (l-T)/11; wall(w, T, l, 'wwwBBwwwwBB', M, [T+3*e, T+5*e, T+9*e, l-.34])
    w = edge(s, O[3], O[4], 4); l = math.dist(O[3], O[4]); wall(w, 0, l, 'wwwwww', M, [.34, l/3, 2*l/3, l-.34])
    w = edge(s, O[4], O[5], 5); l = math.dist(O[4], O[5]); wall(w, 0, l, 'wwwBwwwBw', [SD]*5, [.34, l/3, 2*l/3], WH, False)
    w = edge(s, O[5], O[6], 6); l = math.dist(O[5], O[6]); wall(w, 0, l, 'wwBwwwwBwwB', [SD]*5, [l/3, 2*l/3, l-.34], WH, False)
    w = edge(s, O[6], O[0], 7); l = math.dist(O[6], O[0]); wall(w, 0, l, 'wwwwww', M, [.34, l/3, 2*l/3, l-.34])
    A = lambda x, y: local([(x, y)], P[0], P[1])[0]; F.parapet(s, O, TOP, 'roof', CO, .5)
    u, v = A(-741.8, 751.1); X = [O[1], O[2], A(-741.85, 751.1+T), A(-750.6, 751.1+T), A(-752.1, 746.85)]
    for i in (2, 3, 4): p, q = X[i], X[(i+1) % 5]; edge(s, p, q, 40+i).face(0, math.dist(p, q), TOP-.5, TT, 0, TN, **K)
    F.flat_roof(s, X, TT-.1); z = TOP-.5; F.box(s, *[f(A(-757, 757)[i], A(-752, 762)[i]) for i in (0, 1) for f in (min, max)], z, TOP+2., DK, 'roof', 80)
    R = [(-748, 768), (-756, 770), (-748, 774), (-756, 778), (-748, 783), (-755, 786), (-764, 757), (-770, 754), (-776, 752), (-782, 749), (-768, 750), (-775, 747), (-785, 745), (-759, 766)]; F.units(s, [(*A(*p), 1.7, 1.5, 1.2+.3*(i % 3)) for i, p in enumerate(R)], z)


_x = math.hypot(48.4, 15.4)
SITE = dict(id='osm-way-729366645', name='Alta Vista', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=101, solids=[(TOP, O)])
