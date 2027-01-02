"""VIDA, the long three-storey row on South Union Street north of Savannah Street: brick piers, dark boards and tan brick in turn (2020, CJS Architects).

Outline: OSM way 1032484985 (ODbL). The survey is older than the building: the height is three storeys scaled off the photograph. The street side is read by eye off one photograph by the builder (Pike); no photo pixels are used.
The photograph shows the south end clearly and the rest in perspective, so the rhythm of the north part, and the back, are estimates.
Building frame: origin at the south end of the street side, x north along it, y into the block, z from the sidewalk.
"""
import math
from loopblock import *
from flats import lap

P = [(-180.2, 55.8), (-128.4, 170.0), (-142.3, 176.3), (-152.4, 153.9), (-149.0, 152.4), (-153.8, 141.9), (-157.1, 143.4), (-165.7, 124.4), (-162.4, 122.8), (-167.1, 112.4), (-170.5, 114.0), (-179.1, 94.9), (-175.7, 93.4), (-180.4, 83.0), (-183.7, 84.5), (-194.0, 62.0)]; O = local(P, P[0], P[1]); BASE = 8.15
M, TINT, PAINT, ROUGH = materials('vidaeast'); TINT[M['metal']] = '4a4542'; TINT[M['tan']] = 'ab8a63'; TINT[M['red']] = '6f3d30'; F = (.9, 4.0, 7.1); T = 10.7; L = O[1][0]; BB = .85


def brick(w, a, b, mat='red', top=T, n=1, d=.45):
    strip(w, a, b, top, mat, M, F, spread(a, b, n, 1.4), d=d, base=BB, h=(.5, 2.35), width=2.1 if n == 1 else 1.7)


def boards(w, a, b, top=T-.45, balc=True, door=None):
    m = (a+b)/2; z = [(m-1.55, m+1.55, k+.05, k+2.4) for k in F[1:]] if balc else []; lo = [(m-1.1, m+1.1, F[0]+.5, F[0]+2.35)] if balc else [(m-.9, m+.9, k+.5, k+2.35) for k in F[1:]]
    if door: lo = [o for o in lo if o[2] > 3]+[(m-1., m+1., -.05, 2.5)]
    lap(w, a, b, BB if not door else G, top, z+lo, M['metal'], M['seam'], .14, .24); door or w.face(a, b, G, BB, .03, M['base'], **Q); w.box(a, b, top, top+.1, -.38, .05, M['cope'], 'flrtb', **K)
    for p, q, x, y in lo: lights(w, p, q, x, y, -.05, M['frame'], M['frame'], 2, .5 if x > 0 else .76, 3., .08)
    for p, q, x, y in z: lights(w, p, q, x, y, -.05, M['frame'], M['frame'], 3, None, 3., .08); hang(w, p-.2, q+.2, x-.05, M, 'metal', 1.3, 0., False)
    if door: w.box(m-1.5, m+1.5, 2.85, 3.1, 0, 1.7, M['metal'], 'flrtb', **K); [w.box(u, u+.16, G, 2.85, 1.45, 1.6, M['metal'], 'flr', **K) for u in (m-1.45, m+1.3)]


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], 1+i) for i in range(n)]; l = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]; w = E[0]; x = 0.
    A, B = 34.6, (L-3*34.6)/2
    for g in range(3):
        for kind, v in (('b', 5.6), ('p', 5.4), ('b', 4.6), ('d', 3.4), ('b', 4.6), ('p', 5.4), ('b', 5.6)):
            (brick(w, x, x+v) if kind == 'b' else boards(w, x, x+v, door=kind == 'd', balc=kind == 'p')); x += v
        if g < 2: e = B/3; brick(w, x, x+e, 'tan', T-.5, 1, .1); boards(w, x+e, x+2*e, T-.1, False, True); brick(w, x+2*e, x+B, 'tan', T-.5, 1, .1); x += B
    brick(E[1], 0, l[1], 'red', T, 3, .0)
    for i in range(2, n): R = l[i]; (lap(E[i], 0, R, G, T-.45, [o for u in spread(0, R, max(1, int(R/3.4)), 1.6) for o in [(u-.85, u+.85, k+.5, k+2.3) for k in F]], M['metal'] if i % 4 else M['slate'], M['seam'], .14, .24), [window(E[i], u-.85, u+.85, k+.5, k+2.3, M['frame'], -.11, 2, 0) for u in spread(0, R, max(1, int(R/3.4)), 1.6) for k in F], E[i].box(0, R, T-.45, T-.35, -.38, .05, M['cope'], 'flrtb', **K)) if R > 6 and i < n-1 else brick(E[i], 0, R, 'red', T, 3 if R > 9 else 1, 0.)
    r = T-.9; flat_roof(s, O, r); units(s, O, r, M)


SITE = dict(id='osm-way-1032484985', name='VIDA, South Union Street north', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=62, solids=[(T-.45, O)])
