"""Mulconry's Irish Pub, 17 Lift Bridge Lane East, Fairport: green boards, a stepped gable, and a two-level porch on stone-footed posts.

Outline: OSM way 760429054 (ODbL). No height survey covers the village; heights are read off two photographs of the front (Dreamstime 2025, the pub's own site); no photo pixels are used. Sides and back are estimates.
Building frame: origin at the left end of the front seen from the street, x along the front, y into the lot, z from the ground.
"""
import math
from scene import tube
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, boards as clap, pane, door, lights, wgable, framed
import lofts as F

P = [(12465.2, -6043.2), (12476.3, -6050.2), (12486.9, -6025.7), (12473.9, -6020.7)]; O = local(P, P[0], P[1]); BASE = -9.75
GB, SH, CR, TN, ST, BK, DR, RF, SG = ('mulconry_'+n for n in ('boards', 'line', 'cream', 'panel', 'stone', 'black', 'door', 'roof', 'sign'))
TINT = {GB: '616d58', SH: '4d5846', CR: 'd9d0b8', TN: 'a59d8c', ST: '7d7466', BK: '1e2022', DR: '4a1c16', RF: '4a4b4b', SG: '15171a'}
PAINT = {ST: ('rubble', [.95, .86, .72], .92, .7)}
ROUGH = {CR: .7, BK: .45, DR: .4, RF: .9, SG: .4}
L, G, D1, FL, EV = 13.6, -1.2, 4.6, 3.95, 8.2; C = L/2; Y = 27.


def build(s):
    w = edge(s, (0, D1), (L, D1), 1); U = [.28, 4.95, 8.65, L-.28]                                                       # the house wall, set back behind the porch
    clap(w, 0, L, G, FL, GB, SH, [(.9, 4.3, .8, 3.0), (5.5, 8.1, .1, 3.0), (9.3, 12.7, .8, 3.0)], 0, .17); lights(w, .9, 4.3, .8, 3., -.08, BK, None, 4, .7, 2., .07); lights(w, 9.3, 12.7, .8, 3., -.08, BK, None, 4, .7, 2., .07); door(w, 5.9, 6.75, .1, 2.35, DR, -.08, .55); door(w, 6.8, 7.65, .1, 2.35, DR, -.08, .55); lights(w, 5.5, 8.1, 2.4, 3., -.08, CR, None, 3, None, 2., .08); [lights(w, a, a+.38, .1, 2.35, -.08, CR, None, 1, None, 2., .06) for a in (5.5, 7.7)]
    clap(w, 0, L, FL, FL+3.1, GB, SH, [(1.4, L-1.4, FL+.1, FL+2.35)], 0, .17); lights(w, 1.4, L-1.4, FL+.1, FL+2.35, -.08, CR, BK, 9, None, 3., .09); w.box(1., L-1., FL+2.35, FL+2.6, 0, .12, CR, 'flrtb', **K)
    q = [w.pt(.9, FL+2.65, 1.3), w.pt(L-.9, FL+2.65, 1.3), w.pt(L-.9, FL+3.15, 0), w.pt(.9, FL+3.15, 0)]; s.quad(q, BK, **K); s.quad([p-[0, 0, .08] for p in q[::-1]], BK, **K); w.box(.9, L-.9, FL+2.5, FL+2.68, 1.24, 1.3, BK, 'flrtb', **K)
    # stepped gable: shoulders, slopes and a raised block in the middle
    z = FL+3.1; W = [(0, 8.35), (3.4, 8.35), (5.2, 9.5), (5.2, 11.0), (8.4, 11.0), (8.4, 9.5), (10.2, 8.35), (L, 8.35)]
    clap(w, 0, L, z, 8.35, GB, SH, (), 0, .17); clap(w, 3.4, 10.2, 8.35, 9.5, GB, SH, (), 0, .17, lambda y: (3.4+(y-8.35)*1.565, 10.2-(y-8.35)*1.565)); clap(w, 5.2, 8.4, 9.5, 11.0, GB, SH, (), 0, .17)
    for (a, b), (c, d) in zip(W, W[1:]): tube(s, [w.pt(a, b+.04, .03), w.pt(c, d+.04, .03)], .09, CR, 6)
    framed(w, C-.5, C+.5, 7.25, 8.05, CR, 2, 0., 0); w.box(C-.5, C+.5, 9.1, 9.9, 0, .04, CR, 'flrtb', **K); w.sign('no', C, 9.5, .05, .7, .5)
    v = edge(s, (L, D1+.3), (0, D1+.3), 2); v.face(0, L, 7., 8.35, 0, RF, **K); v.face(L-8.4, L-5.2, 8.3, 11.0, 0, RF, **K); [w.side(u, 9.4, 11.0, -.3, 0, GB, g, **K) for u, g in ((5.2, False), (8.4, True))]; w.flat(5.2, 8.4, 11.0, -.3, 0, CR, True, **K)
    # porch: four posts on stone feet, deck, rail, five boards with the name
    p = edge(s, (0, 0), (L, 0), 3)
    for u in U: p.box(u-.38, u+.38, G, .55, -.76, 0, ST, 'flrtb', **K); p.box(u-.3, u+.3, .55, FL-1.0, -.68, -.08, CR, 'flrb', **K); p.box(u-.2, u+.2, .75, FL-1.2, -.08, -.05, TN, 'f', **K); p.box(u-.42, u+.42, FL, FL+1.25, -.8, .04, CR, 'flrtb', **K); p.box(u-.26, u+.26, FL+.15, FL+1.1, .04, .06, TN, 'f', **K); p.box(u-.5, u+.5, FL+1.25, FL+1.35, -.88, .12, CR, 'flrtb', **K)
    F.box(s, 0, L, 0, D1, FL-1.0, FL, CR, TN, 60); flat = [(0, 0), (L, 0), (L, D1), (0, D1)]; s.quad([(x, y, FL-1.0) for x, y in flat[::-1]], CR, **K); F.box(s, 0, L, 0, D1, G, .1, TN, TN, 64)
    for i, (a, b, k) in enumerate(((.75, 2.45, 'est'), (2.65, 4.5, 'irish'), (5.4, 8.2, 'name'), (9.1, 11.0, 'rest'), (11.2, 12.85, 'est'))): p.box(a, b, FL-.86, FL-.12, 0, .05, SG, 'flrtb', **K); p.sign(k, (a+b)/2, FL-.49, .06, b-a-.2, .42)
    R = [((0, .1), (L, .1)), ((L-.1, 0), (L-.1, D1)), ((.1, D1), (.1, 0))]
    for a, b in R: [tube(s, [(*a, FL+h), (*b, FL+h)], .035 if h == 1.05 else .012, BK, 5) for h in (.2, .37, .54, .71, .88, 1.05)]
    for a, b in ((.7, 4.55), (9.05, L-.7)): [tube(s, [p.pt(a, h, -.3), p.pt(b, h, -.3)], .03, BK, 5) for h in (.35, .55, .75, .95)]; p.box(a+.2, b-.2, .1, .55, -.95, -.45, BK, 'flrtb', **K)
    for u in U: p.box(u-.1, u+.1, 2.15, 2.6, -.05, .12, 'frame', 'flrtb', **K)
    # sides, back, roof
    for a, b, no in (((L, D1), (L, Y), 4), ((0, Y), (0, D1), 5), ((L, Y), (0, Y), 6)):
        v = edge(s, a, b, no); l = math.dist(a, b); n = round(l/4.2); ops = [((i+.5)*l/n-.5, (i+.5)*l/n+.5, z0, z0+1.5) for i in range(n) for z0 in (1.1, 4.9)]; clap(v, 0, l, G, EV-.6, GB, SH, ops, 0, .17); [framed(v, *o, CR, 2, 0., 0) for o in ops]
    w = edge(s, (0, D1+.3), (L, D1+.3), 7); wgable(w, 0, L, 0, -(Y-D1-.3), EV-.6, EV+1.2, RF, CR, .3); v = edge(s, (L, Y), (0, Y), 8); s.quad([v.pt(0, EV-.6, 0), v.pt(L, EV-.6, 0), v.pt(C, EV+1.2, 0), v.pt(C, EV+1.2, 0)], GB, **K); F.units(s, [(C, 20, 2, 2, 1.)], EV+1.)


SITE = dict(id='osm-way-760429054', name="Mulconry's Irish Pub", origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=17, solids=[(8.3, [(0, D1), (L, D1), (L, Y), (0, Y)]), (4, [(0, 0), (L, 0), (L, D1), (0, D1)])])
