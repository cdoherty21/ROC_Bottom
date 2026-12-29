"""Gateway Apartments, 150 to 168 East Main Street: two old commercial buildings behind one 1970s glass skin that came off in 2026.

This is the finished design, due to open in 2027, not today's building site. The four brick arches, the bays and the storey heights are real: they were measured off
June 2026 photographs of the stripped front. Colours, windows, the dark lower front and the street doors follow the architects' drawings (SWBR). The wall painting planned
for the plaza side is left out. Outline: OpenStreetMap; height: LiDAR. The rear, the west wall and the roof are estimates.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from towers import edge
from deco import prism
from civic import Q
from fitzhugh import flat_roof
from village import frame_of, walk, cut, arched, lights, sash

P0, P1 = (-978.97, 461.266), (-932.325, 474.176); BASE = 8.96; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE); _r = math.radians(DEG)
loc = lambda p: ((p[0]-P0[0])*math.cos(_r)+(p[1]-P0[1])*math.sin(_r), -(p[0]-P0[0])*math.sin(_r)+(p[1]-P0[1])*math.cos(_r))
BR, TR, WH, CH, CO, GY, GN, PB = ('gateway_'+n for n in ('brick', 'trim', 'white', 'charcoal', 'copper', 'grey', 'green', 'paintedbrick'))
L = 48.4; M = 29.2; O = [(0, 0), (L, 0), loc((-945.853, 523.989)), loc((-992.037, 511.765))]; z = lambda v: 1.0+v; TOP = z(27.45); DK = z(12.55); g = lambda u: G(u, -.6)+.02
ARCH = [31.25, 35.85, 40.45, 45.05]; HW = 1.6
FL = [(z(5.6), z(8.45)), (z(9.1), z(11.95)), (z(12.85), z(15.55)), (z(16.25), z(18.95)), (z(19.65), z(22.35)), (z(23.05), z(25.75))]


def doors(w, l, r, lo, hi, d, frame, leaf=.95, over=.72):
    """Shop entrance: a pair of glazed doors in the middle, a fixed light each side, a strip of glass above."""
    c = (l+r)/2; h = hi-over; lights(w, l, r, h, hi, d, frame, n=3, split=None); [lights(w, a, b, lo-.03, h, d, frame, n=1, split=None) for a, b in ((l, c-leaf), (c+leaf, r)) if b-a > .15]
    for a, b in ((c-leaf, c), (c, c+leaf)): sc.sash(w, a, b, lo-.03, h, d, (l-1, lo), False, 0., .6, .1, frame, 2); w.box(b-.2 if a < c-.1 else a+.17, b-.17 if a < c-.1 else a+.2, lo+.85, lo+1.35, d, d+.07, 'steel', 'flrtb', dens=.2)


def east(s, w):
    """The brick building with the arches, dark panels round its lower floors."""
    ops = [(c-HW, c+HW, FL[0][0], FL[1][1]) for c in ARCH]; low = [(c-HW, c+HW, g(c), z(3.75)) for c in ARCH[1:]]; dr = (30.0, 31.3, g(30.6), z(2.35)); sw = (31.75, 32.85, z(.45), z(3.75))
    e = .18; cut(w, M, L+e, 0, z(4.4), low+[sw, (dr[0], dr[1], dr[2], z(3.05))], CH, .5, e); cut(w, M, L+e, z(4.4), DK, ops, CH, .45, e); w.flat(M, L+e, DK, 0, e, CH, True, **K); w.side(M, 0, DK, 0, e, CH, False, **K)
    for y in (z(4.4), z(5.35), z(12.2)): w.face(M, L, y-.012, y+.012, e+.003, 'black', dens=.4)
    for c in [M+.5]+[(p+q)/2 for p, q in zip(ARCH, ARCH[1:])]+[L-.6]: w.face(c-.01, c+.01, z(4.4), DK, e+.003, 'black', dens=.4)
    for c in ARCH:
        l, r = c-HW, c+HW
        for lo, hi in FL[:2]: lights(w, l, r, lo, hi, -.1, GY, CO)
        w.box(l, r, FL[0][1], FL[1][0], -.3, .02, CO, 'ftb', **K); [w.face(x-.008, x+.008, FL[0][1], FL[1][0], .024, 'black', dens=.4) for x in (c-.55, c+.55)]
    for (l, r, lo, hi), c in zip(low, ARCH[1:]): doors(w, l, r, lo, hi, -.2, GY); w.box(l-.35, r+.35, z(2.98), z(3.22), e, e+1.5, CO, 'flrtb', **K); [w.box(l-.62, l-.5, z(2.0), z(2.35), e, e+.12, 'steel', 'flrtb', dens=.2)]
    sc.sash(w, dr[0], dr[1], dr[2], dr[3], -.2, (29, 0), False, 0., .5, .11, GY, 0); m = 10; c, r = (dr[0]+dr[1])/2, (dr[1]-dr[0])/2; hi = z(3.05)   # the old arched doorway
    w.box(dr[0], dr[1], z(2.35), z(2.43), -.3, -.12, GY, 'fb', **K); sc.glass(w, dr[0], dr[1], z(2.43), hi, -.25, 0, (29, 0), None, False); sp = hi-r
    for i in range(m): t0, t1 = math.pi*i/m, math.pi*(i+1)/m; q = [(c-r*math.cos(t), sp+r*math.sin(t)) for t in (t0, t1)]; s.quad([w.pt(*q[0], e), w.pt(*q[1], e), w.pt(q[1][0], hi, e), w.pt(q[0][0], hi, e)], CH, dens=.15); s.quad([w.pt(*q[0], -.25), w.pt(*q[1], -.25), w.pt(*q[1], e), w.pt(*q[0], e)], CH, dens=.15)
    sc.ring(w, c, sp, r+.0, r+.2, e+.06, e, TR, 0, math.pi, 14); lights(w, *sw, -.2, GY, n=1); w.box(sw[0]-.1, sw[1]+.1, z(2.98), z(3.22), e, e+.3, CO, 'flrtb', **K)
    arched(w, M, L, DK, TOP, [(c, HW, z(12.85), z(24.15)) for c in ARCH], BR, .5, 16, TR)
    for c in ARCH:
        l, r = c-HW, c+HW
        for i in (2, 3, 4): lights(w, l, r, *FL[i], -.3, GY)
        lights(w, l, r, z(23.05), z(25.8), -.3, GY, split=.42)
        for i in (2, 3, 4): w.box(l, r, FL[i][1], FL[i+1][0], -.42, -.22, CH, 'ftb', **K)
    w.box(M, L, z(26.2), z(26.28), 0, .07, TR, 'flrtb', **K); w.box(M, L, z(26.72), z(26.8), 0, .07, TR, 'flrtb', **K); n = 38
    for i in range(n): u = M+.25+(L-M-.5)*i/(n-1); w.box(u-.16, u+.05, z(26.34), z(26.66), 0, .045, TR, 'flrtb', dens=.2); w.box(u+.05, u+.16, z(26.34), z(26.45), 0, .045, TR, 'frtb', dens=.2)


def west(s, w):
    """The white-painted frame building: five bays, dark panels on the middle floors."""
    p = M/5; hw = 2.22; C = [p*(i+.5) for i in range(5)]; ops = [(c-hw, c+hw, FL[0][0]-.25, FL[5][1]) for c in C]; e = 0; base = z(4.55)
    cut(w, 0, M, base, z(26.35), ops, WH, .4, e)
    for c in C:
        l, r = c-hw, c+hw
        for lo, hi in FL: lights(w, l, r, lo, hi, -.2, GY, CO)
        w.box(l, r, FL[0][0]-.25, FL[0][0], -.35, -.02, WH, 'ftb', **K)
        for i in range(5): q = i in (0, 1); w.box(l, r, FL[i][1], FL[i+1][0], -.35, -.1 if q else -.02, CH if q else WH, 'ftb', **K); q or [w.face(x-.008, x+.008, FL[i][1], FL[i+1][0], -.016, 'stucco', dens=.4) for x in (c-.74, c+.74)]
    for y in (z(8.8), z(12.4), z(15.9), z(19.3), z(22.7)): [w.face(c+hw, c+p-hw, y-.01, y+.01, .003, 'stucco', dens=.4) for c in C[:-1]]
    # street floor: dark frame with shop glass, a white entrance in the middle bay
    low = [(c-2.45, c+2.45, g(c), z(3.75)) for i, c in enumerate(C) if i != 2]; cut(w, 0, M, 0, base, low+[(C[2]-1.7, C[2]+1.7, g(C[2]), z(3.0))], CH, .5, .06)
    for l, r, lo, hi in low: k = lo+.45; w.box(l, r, lo, k, -.3, -.12, CH, 'ft', **K); lights(w, l, r, k, hi, -.18, GY, n=4, split=.76)
    c = C[2]; doors(w, c-1.7, c+1.7, g(c), z(3.0), -.3, GY); [w.box(a, b, 0, z(4.75), .06, .7, WH, 'flrt', **K) for a, b in ((c-2.75, c-1.75), (c+1.75, c+2.75))]; w.box(c-1.75, c+1.75, z(3.1), z(4.75), .06, .7, WH, 'ftb', **K); w.sign('name', c, z(3.95), .715, 4.6, .8)
    w.box(0, M, z(26.35), TOP, 0, .12, CH, 'flrb', **K); w.extrude(0, M, [(.12, z(26.9)), (.35, z(27.05)), (.4, z(27.3)), (.0, TOP+.02)], CH, 0, 0, **K); w.side(0, z(26.9), TOP, 0, .36, CH, False, **K); w.box(M-.12, M+.12, z(12.6), TOP, 0, .14, TR, 'flr', **K)


def build(s):
    w = edge(s, O[0], O[1], 0); west(s, w); east(s, w); wt = TOP+.02
    w.extrude(M, L, [(.0, z(26.95)), (.16, z(27.0)), (.2, z(27.2)), (.42, z(27.4)), (.45, z(27.75)), (.0, z(27.8))], WH, 0, 1, **K); w.side(M, z(26.95), z(27.8), 0, .42, WH, False, **K)
    # plaza side: dark panels round the corner, then brick, with narrow windows
    D = math.dist(O[1], O[2]); v = edge(s, O[1], O[2], 60); X = [(8.2, .42), (11.9, .42), (15.4, .42), (20.6, .42), (22.0, .42), (27.0, .5), (31.4, .42), (32.8, .42), (37.5, .5), (42.2, .42), (46.6, .5)]; N = 20.; e = .18
    slot = [(x-.36, x+.36, z(5.7), z(11.8)) for x, _ in X[:3]]; cut(v, -e, N, 0, DK, slot, CH, .3, e); v.flat(0, N, DK, 0, e, CH, True, **K); v.side(N, 0, DK, 0, e, CH, True, **K)
    for a, b, lo, hi in slot: lights(v, a, b, lo, z(8.3), -.08, GY, n=1, split=None); lights(v, a, b, z(9.4), hi, -.08, GY, n=1, split=None); v.box(a, b, z(8.3), z(9.4), -.2, .03, CO, 'ftb', **K)
    for y in (z(4.4), z(12.2)): v.face(0, N, y-.012, y+.012, e+.003, 'black', dens=.4)
    for x in (2.4, 6.2, 10., 13.7, 17.4): v.face(x-.01, x+.01, 0, DK, e+.003, 'black', dens=.4)
    for a, b in ((2.0, 6.0), (12.6, 16.2)):                                        # planted walls
        v.box(a, b, z(.35), z(3.7), e, e+.1, GN, 'flrtb', **K); rg = np.random.default_rng(int(a*10))
        for _ in range(170):
            x, y = rg.uniform(a+.1, b-.1), rg.uniform(z(.45), z(3.6)); r, t, q = rg.uniform(.08, .2), rg.uniform(0, 6.28), rg.uniform(.01, .05); c_, s_ = math.cos(t)*r, math.sin(t)*r; s.quad([v.pt(x-c_, y-s_, e+.1), v.pt(x+s_, y-c_, e+.1+q), v.pt(x+c_, y+s_, e+.13+q), v.pt(x-s_, y+c_, e+.11)], GN, extra=(int(rg.integers(60, 220)), 0, 0, 0), dens=.3)
    hi = [(x-h, x+h, lo+.5, up-.2) for x, h in X for lo, up in FL[2:]]; lo_ = [(x-h, x+h, lo+.5, up-.2) for x, h in X[3:] for lo, up in FL[:2]]+[(23.5, 25.3, g(L)+.0, z(2.5)), (34, 36.2, z(.8), z(2.9)), (40, 42.2, z(.8), z(2.9))]
    cut(v, 0, D, DK, TOP, hi, BR, .2); cut(v, N, D, 0, DK, lo_, BR, .2)
    for a, b, lo, up in hi+lo_:
        if up-lo < 2 and b-a > 1.5: lights(v, a, b, lo, up, -.1, GY, n=2, split=None)
        elif lo < z(1): v.box(a, b, lo, up, -.15, -.1, GY, 'f', **K)
        else: lights(v, a, b, lo, up, -.1, CO, n=1, split=.5); v.box(a-.06, b+.06, lo-.12, lo, -.02, .05, TR, 'flrtb', **K)
    v.extrude(0, D, [(.0, z(26.95)), (.16, z(27.0)), (.2, z(27.2)), (.42, z(27.4)), (.45, z(27.75)), (.0, z(27.8))], WH, 1, 0, **K)
    # rear and west walls
    for i, (a, b, mat) in enumerate(((O[2], O[3], BR), (O[3], O[0], PB))):
        v = edge(s, a, b, 120+60*i); l = math.dist(a, b); ops = [(x-.75, x+.75, lo+.4, up) for x in np.arange(3., l-2, 4.7) for lo, up in FL] if i == 0 else []; cut(v, 0, l, 0, TOP, ops, mat, .2); v.box(0, l, TOP, TOP+.12, -.3, .05, 'steel', 'flrtb', **K)
        for a_, b_, lo, up in ops: lights(v, a_, b_, lo, up, -.1, GY, n=2, split=.5)
        if i == 0: [(v.box(x-1.3, x+1.3, 0, z(3.2), 0, .04, 'steel', 'flrt', **K)) for x in (9., 20.)]
    rf = TOP-.55; flat_roof(s, O, rf)
    for i in range(4): a, b = O[i], O[(i+1) % 4]; v = edge(s, b, a, 300); v.face(0, math.dist(a, b), rf, TOP+(.33 if i < 2 else .1), .3, 'stucco', **K)
    for k in ((0, L, z(27.45), z(27.8)),): v = edge(s, O[0], O[1]); v.flat(M, L, z(27.79), -.3, .02, WH, True, **K); v.flat(0, M, TOP+.02, -.3, .02, CH, True, **K)
    for x0, y0, x1, y1, h, m in ((3.5, 36, 27, 44.5, 3.4, BR), (40.5, 42.5, 46.8, 49.5, 3.6, BR), (9, 14, 15, 18.5, 1.9, 'panel'), (21, 12, 26, 17, 1.7, 'panel'), (34, 20, 40, 24, 1.9, 'panel'), (33, 30, 38, 33.5, 1.6, 'panel')): prism(s, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], rf, rf+h, m, .15, 'steel')
    for y in (18, 26.5, 35): s.quad([(M*.2, y, rf+.01), (L-1, y, rf+.01), (L-1, y+.18, rf+.01), (M*.2, y+.18, rf+.01)], 'steel', dens=.4)


PAVE = 1
TINT = {BR: 'b09f80', TR: 'c4b697', WH: 'd8d7d2', CH: '3b3c3f', CO: '9a6440', GY: '3f4144', GN: '4a6b33', PB: 'bdb8ab'}
PAINT = {BR: ('common', [2.35, 1.86, 1.22], .9, .45), PB: ('common', [2.9, 2.75, 2.35], .85, .7)}
ROUGH = {CH: .5, CO: .45, GY: .4, WH: .6}
SITE = dict(id='osm-way-508444510', name='Gateway Apartments', origin=P0, deg=DEG, base=BASE, build=build, seed=1905, solids=[(TOP, O)], clear=[[(28, -6), (L, -6), (L, 0), (28, 0)]])
