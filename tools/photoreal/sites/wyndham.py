"""Wyndham Rochester Downtown, 70 State Street: five floors of rooms in a white concrete grid, lifted on columns round a glazed court (1970s).

Outline: OSM way 108280724 (ODbL). Heights: USGS LiDAR (rooms 21.5 m, court 11.2 m). The State Street front is read by eye off one photograph on the convention center's site; roof and court off the State aerial photograph; no photo
pixels are used. The other three sides are estimates in the same grid.
Building frame: origin at the north end of the State Street front, x south along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from deco import prism
from slabs import grid, quad
from village import lights, frame_of

P = [(-1375., 495.9), (-1342.2, 440.9), (-1284., 476.4), (-1280.8, 478.3), (-1310.7, 535.)]; O = local(P, P[0], P[1]); BASE = .6; G = -1.5
WH, FR, CN, DK, BZ, BLU = ('wyndham_'+n for n in ('white', 'frame', 'base', 'dark', 'bronze', 'blue')); TINT = {WH: 'd0cfca', FR: '5f6a70', CN: '9a958b', DK: '302d2a', BZ: '5b4a3a', BLU: '1f6fa8'}; PAINT = {WH: ('pale', [1.5, 1.48, 1.42], .7, .7)}; ROUGH = {FR: .4, BZ: .45, DK: .5}
Z0, FH, T = 5.9, 3.08, 21.5; L = O[1][0]


def rooms(w, a, b, n, top=T):
    e = (b-a)/n; grid(w, a, b, Z0, FH, 5, WH, [(a+i*e+.18, a+(i+1)*e-.18) for i in range(n)], .42, 2.9, .5, FR, 1, top)


def build(s):
    w = edge(s, O[0], O[1], 1); a, b = 23.2, 39.6; rooms(w, 0, a, 6); rooms(w, b, L, 6)
    v = edge(s, *(tuple(float(q) for q in w.pt(u, 0, 1.)[:2]) for u in (a, b)), 2); rooms(v, 0, b-a, 6, 25.); [w.side(u, Z0, 25., -.6, 1., WH, r, **Q) for u, r in ((a, False), (b, True))]; w.box(a, b, 25., 25.2, -.7, 1.05, WH, 'flrtb', **K); w.face(a, b, T-.2, 25., -.6, WH, **K) if False else None
    u = edge(s, tuple(float(q) for q in w.pt(b, 0, -.6)[:2]), tuple(float(q) for q in w.pt(a, 0, -.6)[:2]), 3); u.face(0, b-a, T-.3, 25., 0, WH, **Q); v.sign('name', (b-a)/2+.9, 23.3, .06, 10.6, 1.5); v.box(2., 3.7, 22.5, 24.1, 0, .06, BLU, 'flrtb', **K)
    # open ground floor: columns in front of a bronze glass lobby
    w.flat(0, L, Z0, -5., 0, WH, False, **Q); d = -5.; lights(w, 6, L-6, .1, 4.8, d, BZ, BZ, 34, .7, 7., .08); w.face(0, L, 4.8, Z0, d, BZ, **K); [w.face(p, q, G, Z0, d, CN, **Q) for p, q in ((0, 6), (L-6, L))]; w.face(6, L-6, G, .1, d, CN, **K); [w.box(x-.35, x+.35, G, Z0, -.9, -.1, WH, 'flrb', **Q) for x in (.5, 7.9, 15.6, a, a+5.5, b-5.5, b, L-15.6, L-7.9, L-.5)]
    w.box(a+2, b-2, 3.9, 4.9, -5., 4.5, BZ, 'flrtb', **Q); [w.box(x, x+.5, G, 3.9, 3.7, 4.2, WH, 'flrb', **K) for x in (a+2.4, b-2.9)]; [w.side(x, G, Z0, d, 0, CN, r, **Q) for x, r in ((0, True), (L, False))]
    for i in range(1, 5):
        p, q = O[i], O[(i+1) % 5]; w = edge(s, p, q, 10+i); l = math.dist(p, q)
        if l < 6: w.face(0, l, G, T, 0, WH, **Q); continue
        rooms(w, 0, l, round(l/3.9)); w.face(0, l, G, Z0, 0, CN, **Q); [w.box(x, x+2.6, .9, 3.6, 0, .05, DK, 'flrtb', **K) for x in range(4, int(l)-4, 7)]
    for i in range(5): p, q = O[i], O[(i+1) % 5]; w = edge(s, p, q, 20+i); w.box(0, math.dist(p, q), T, T+.25, -.5, .05, WH, 'flrtb', **K)
    # roof as a frame round the court
    C = [O[0], O[1], O[3], O[4]]; cx, cy = (sum(p[k] for p in C)/4 for k in (0, 1)); I = [(p[0]+(cx-p[0])*.52, p[1]+(cy-p[1])*.52) for p in C]; ccw = [C, I]
    for i in range(4): j = (i+1) % 4; quad(s, [(*C[i], T-.05), (*C[j], T-.05), (*I[j], T-.05), (*I[i], T-.05)], 'roof', True); w = edge(s, I[j], I[i], 30+i); l = math.dist(I[i], I[j]); n = round(l/3.9); e = l/n; grid(w, 0, l, 11.8, FH, 3, WH, [(k*e+.25, (k+1)*e-.25) for k in range(n)], .42, 2.6, .3, FR, 1, T+.3)
    w = edge(s, I[0], I[1], 40); l = math.dist(I[0], I[1]); d = math.dist(I[1], I[2]); quad(s, [(*p, 11.6) for p in I], FR, True); n = 12
    for k in range(1, n): p, q = ((I[0][m]+(I[1][m]-I[0][m])*k/n for m in (0, 1)), (I[3][m]+(I[2][m]-I[3][m])*k/n for m in (0, 1))); g = edge(s, tuple(p), tuple(q), 41+k); g.box(0, g_len(I, k, n), 11.6, 11.85, -.08, .08, WH, 'ft', **K)
    for x, y in ((9, 9), (L-11, 10), (12, 58), (L-14, 60)): prism(s, [(x, y), (x+3, y), (x+3, y+3), (x, y+3)], T-.1, T+2.4, CN, .2, 'roof')


def g_len(I, k, n): return math.dist([I[0][m]+(I[1][m]-I[0][m])*k/n for m in (0, 1)], [I[3][m]+(I[2][m]-I[3][m])*k/n for m in (0, 1)])


SITE = dict(id='osm-way-108280724', name='Wyndham Rochester Downtown', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=70, solids=[(T, O)])
