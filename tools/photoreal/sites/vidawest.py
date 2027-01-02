"""VIDA at the west end of Adventure Place: brown, tan and red brick houses under one roof, with a wooden corner that carries the name (2020-21, CJS Architects).

Outline: OSM way 1095518457 (ODbL). The survey is older than the building: the height is four storeys scaled off the photographs. South side and wooden corner read by eye off one photograph by the architects and one by VIDA;
no photo pixels are used. The west, north and east sides are estimates in the same materials.
Building frame: origin at the south-west corner, x along the first piece of the south side, y into the block, z from the sidewalk.
"""
import math
from loopblock import *

P = [(-412.3, 80.2), (-400.1, 74.8), (-399.3, 76.7), (-393.2, 76.9), (-393.2, 79.0), (-390.7, 79.1), (-390.6, 76.8), (-368.0, 77.5), (-368.1, 79.8), (-363.8, 79.9), (-364.3, 77.8), (-353.3, 75.3), (-348.9, 93.9), (-359.7, 96.4), (-359.9, 95.3), (-368.6, 95.2), (-368.7, 96.7), (-390.7, 96.3), (-388.5, 101.3), (-400.6, 106.7)]; O = local(P, P[0], P[1]); BASE = 8.1
M, TINT, PAINT, ROUGH = materials('vidawest'); F = (.95, 4.15, 7.35, 10.55); T = 13.9


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], 1+i) for i in range(n)]; l = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]
    w = E[0]; strip(w, 0, 3.7, T+.5, 'wood', M, F, [], [(.35, 3.5)]); strip(w, 3.7, l[0], T+.9, 'brown', M, F, spread(4., l[0]-.1, 3, 1.4))
    w.box(0, 4., T+.55, T+.75, -2., 1.2, M['cope'], 'flrtb', **K)
    for i, k in enumerate('ADIV'): w.sign('vida'+k, 3.1, 8.6+i*1.35, .55, 1.25, 1.25)
    w.box(3.02, 3.18, 7.9, 13.3, 0, .5, M['rail'], 'flrtb', **K)
    strip(E[1], 0, l[1], T, 'tan', M, F); L = l[2]; w = E[2]; strip(w, 0, L, T, 'tan', M, F, [], [(2.4, L-.4)], door=(.5, 1.7, 'yellow')); w.box(-.3, 2.6, 3.9, 4.15, 0, 2.2, M['metal'], 'flrtb', **K)
    for i in (3, 4, 5): strip(E[i], 0, l[i], T-.5, 'metal', M, F, [l[i]/2] if i == 4 else [])
    w = E[6]; L = l[6]; c = [0, 6.9, 15.7, L]; strip(w, 0, c[1], T+.45, 'red', M, F, [1.2, c[1]-1.2], [(2.2, 4.9)], d=.2); strip(w, c[2], L, T+.45, 'red', M, F, [c[2]+1.2, L-1.2], [(c[2]+2., L-2.)], d=.2)
    strip(w, c[1], c[2], T, 'metal', M, F, [], [(c[1]+.5, c[1]+4.1), (c[2]-4.1, c[2]-.5)], under='blue')
    for i in (7, 8, 9): strip(E[i], 0, l[i], T-.5, 'metal', M, F, [l[i]/2] if i == 8 else [])
    w = E[10]; L = l[10]; strip(w, 0, L, T+.2, 'tan', M, F[1:], [1.3, 3., L-1.3], [(4.4, 7.6)], lo=F[1]-.5, door=None); arch(w, 0, L, F[1]-.5)
    strip(E[11], 0, l[11], T+.2, 'tan', M, F, spread(0, l[11], 7)); [rear(E[i], l[i], T+.2, M, F, ('red', 'slate', 'tan')) if l[i] > 3 else strip(E[i], 0, l[i], T, 'slate', M, F) for i in range(12, n-1)]
    w = E[n-1]; L = l[n-1]; c = [0, 8.4, 16.6, 25.2, L]; strip(w, 0, c[1], T, 'slate', M, F, [1.3, 7.1], [(2.6, 5.8)]); strip(w, c[1], c[2], T+.5, 'red', M, F, spread(c[1], c[2], 4)); strip(w, c[2], c[3], T, 'dark', M, F, [c[2]+1.2, c[3]-1.2], [(c[2]+2.5, c[3]-2.5)]); strip(w, c[3], L, T+.5, 'wood', M, F, [], [(c[3]+.35, L-.35)])
    r = T-.6; flat_roof(s, O, r); units(s, O, r, M)


def arch(w, a, b, top):
    """Ground floor with a round brick arch over the way in."""
    m, r, z = 6., 1.5, 1.35; N = 14; ops = [(1.3-.52, 1.3+.52, 1.57, 3.37), (3.-.52, 3.+.52, 1.57, 3.37), (b-1.8, b-.8, 1.57, 3.37)]
    x0, x1 = m-r, m+r; w.face(x1, b, G, 1.57, 0, M['tan'], **Q); cut(w, a, x0, G, top, ops[:2], M['tan'], .16); cut(w, x1, b, 1.57, top, ops[2:], M['tan'], .16); [window(w, *o, M['frame'], -.13, 1, .5) for o in ops]
    p = [(m-r*math.cos(math.pi*i/N), z+r*math.sin(math.pi*i/N)) for i in range(N+1)]
    for (u, y), (v, q) in zip(p, p[1:]): w.s.quad([w.pt(u, y), w.pt(v, q), w.pt(v, top), w.pt(u, top)], M['tan'], uv=None, **K); w.s.quad([w.pt(u, y), w.pt(u, y, -1.2), w.pt(v, q, -1.2), w.pt(v, q)], M['tan'], **K)
    w.side(x0, G, z, -1.2, 0, M['tan'], True, **K); w.side(x1, G, z, -1.2, 0, M['tan'], False, **K); w.face(x0, x1, G, top, -1.2, M['metal'], **K); lights(w, m-.9, m+.9, .1, 2.4, -1.08, M['frame'], M['frame'], 2, None, 3., .09); w.box(x0, x1, G, .05, -1.2, .3, M['base'], 'flrt', **K)


SITE = dict(id='osm-way-1095518457', name='VIDA, Adventure Place west', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=30, solids=[(T, O)])
