"""VIDA, 30 to 50 Adventure Place: four storeys on the inside of the curve, with the black metal corner over the shops at Savannah Street (2020, CJS Architects).

Outline: OSM ways 1095518455 and 1095518456 (ODbL). The survey is older than the building: the height is four storeys scaled off the photographs. The two street sides and the corner are read by eye off two photographs by the mason
(Catenary Construction, 2023) and one by the architects; no photo pixels are used. The two sides toward the car park are estimates.
Building frame: origin at the west corner, x along the street side, y into the block, z from the sidewalk.
"""
import math
from loopblock import *

P = [(-350.5, 73.5), (-323.3, 54.4), (-321.8, 56.2), (-318.6, 51.6), (-319.4, 50.9), (-297.3, 23.6), (-278.1, 38.9), (-274.7, 47.6), (-286.0, 53.2), (-289.9, 45.0), (-305.3, 63.4), (-307.3, 61.6), (-313.0, 68.5), (-312.3, 70.0), (-339.5, 89.1)]; O = local(P, P[0], P[1]); BASE = 7.55
M, TINT, PAINT, ROUGH = materials('vidaloop'); F = (.95, 4.15, 7.35, 10.55); S = (.95, 4.75, 7.95, 11.15); TOP = 13.9; ST = 14.5


def build(s):
    E = [edge(s, O[i], O[(i+1) % len(O)], 1+i) for i in range(len(O))]; l = [math.dist(O[i], O[(i+1) % len(O)]) for i in range(len(O))]
    # the long side west of the step: homes with wooden door frames
    w = E[0]; L = l[0]; c = [0, 8.2, 15.4, 24.4, L]
    strip(w, c[0], c[1], TOP, 'metal', M, F, [1.3, 6.9], [(2.6, 5.7)], door=(3.2, 4.4, 'yellow')); wood_frame(w, 2.5, 5.2, F[1]+2.5, M)
    strip(w, c[1], c[2], TOP+.45, 'red', M, F, spread(c[1], c[2], 3), d=.3)
    strip(w, c[2], c[3], TOP, 'metal', M, F, [c[2]+1.2, c[2]+3., c[3]-3., c[3]-1.2], door=(c[2]+3.9, c[2]+5.1, 'green')); wood_frame(w, c[2]+3.3, c[2]+5.7, F[1]+2.5, M)
    strip(w, c[3], c[4], TOP+.45, 'red', M, F, [c[3]+1.3, c[4]-1.3], [(c[3]+2.5, c[4]-2.4)], d=.3)
    strip(E[1], 0, l[1], TOP+.45, 'red', M, F); strip(E[2], 0, l[2], TOP+.45, 'red', M, F, [l[2]/2]); strip(E[3], 0, l[3], TOP, 'metal', M, F)
    # shops under four strips, up to the corner
    w = E[4]; L = l[4]; shops(w, 0, L, 3.35, M, door=3, head=.9); z = 4.25; c = [0, 7., 15.5, 22.3, 29.2, L]; U = (S[1],)+S[1:]
    def over(a, b, *k, **q): strip(w, a, b, *k, lo=z, **q)
    Z = S[1:]
    over(c[0], c[1], ST, 'red', M, Z, [1.3, c[1]-1.3]); over(c[1], c[2], ST-.5, 'slate', M, Z, [c[1]+1.2, c[2]-1.2]); two(w, c[1]+2.7, c[2]-2.6, Z, M, 'blue')
    over(c[2], c[3], ST, 'red', M, Z, [c[2]+1.2, c[3]-1.3]); two(w, c[2]+2.3, c[2]+5., Z, M); over(c[3], c[4], ST-.5, 'metal', M, Z, [c[4]-1.1, c[4]-2.6])
    a, b = c[3]+.4, c[3]+4.1; w.box(a, b, Z[0]-.15, Z[1]+2.75, 0, .85, M['wood'], 'lrt', **Q); w.box(a, a+.3, Z[0]-.15, Z[1]+2.75, 0, .85, M['wood'], 'fr', **Q); w.box(b-.3, b, Z[0]-.15, Z[1]+2.75, 0, .85, M['wood'], 'fl', **Q); w.box(a, b, Z[1]+2.45, Z[1]+2.75, 0, .85, M['wood'], 'fb', **Q)
    two(w, a+.35, b-.35, Z[:2], M, 'wood'); over(c[4], L, ST+.4, 'metal', M, Z, []); w.sign('nerdvana', L-9., 3.85, .05, 5.4, .62)
    # the corner balconies turn round the edge
    v = E[5]; t = 3.9
    for w_, p, q in ((w, L-t, L), (v, 0, t)):
        for k in Z: cutout(w_, p+(.5 if w_ is w else .12), q-(.12 if w_ is w else .5), k, M)
    for k in Z: corner_slab(s, w, v, L, t, k, 1.5, M, 'green' if k == Z[2] else 'wood' if k == Z[1] else 'metal')
    slats(w, L-t-.2, L+1.7, Z[2]+2.9, M, 1.85); slats(v, -1.7, t+.2, Z[2]+2.9, M, 1.85)
    # the side toward the museum garage: black metal, a glass stair, tan brick, wooden balconies
    L = l[5]; shops(v, 0, L, 3.35, M, head=.9); q = [0, 9.6, 12., 20.4, L]; strip(v, q[0], q[1], ST+.4, 'metal', M, Z, [], lo=z); strip(v, q[2], q[3], ST, 'tan', M, Z, [q[2]+1.2], lo=z, d=.25); [lights(v, q[2]+3.3, q[2]+6.1, k+.5, k+2.35, .34, M['frame'], M['frame'], 3, None, 3., .07) for k in Z]
    v.face(q[1], q[2], z, ST-.6, -.1, M['slate'], **K); lights(v, q[1]+.1, q[2]-.1, z+.1, ST-.9, -.02, M['frame'], M['frame'], 1, None, 3., .08); [v.box(q[1], q[2], k-.35, k, -.1, .03, M['slate'], 'ftb', **K) for k in Z]; v.box(q[1], q[2], ST-.7, ST-.6, -.4, .05, M['cope'], 'ftb', **K)
    strip(v, q[3], L, ST-.2, 'wood', M, Z, [], [(q[3]+.3, L-.3)], lo=z, screen=True)
    for i in (6, 7): L = l[i]; shops(E[i], 0, L, 3.35, M, head=.9); strip(E[i], 0, L, ST-.2, 'tan' if i == 6 else 'slate', M, Z, spread(0, L, 3 if i == 6 else 4), lo=z)
    for i in range(8, len(O)): rear(E[i], l[i], TOP+(.5 if i < 11 else 0), M, S if i < 11 else F)
    r = TOP-.55; flat_roof(s, O, r); units(s, O, r, M)


def two(w, a, b, floors, m, under='metal'):
    for k in floors: lights(w, a+.3, b-.3, k+.04, k+2.3, .05, m['frame'], m['frame'], 3, None, 3., .07); hang(w, a, b, k, m, under, 1.25, .0, False)


def cutout(w, a, b, k, m): lights(w, a, b, k+.04, k+2.35, .06, m['frame'], m['frame'], max(2, round((b-a)/.9)), None, 3., .08)


def corner_slab(s, w, v, L, t, k, out, m, under):
    """Balcony round the corner between wall w (ending at L) and wall v (starting at 0)."""
    a, b = w.pt(L-t, 0, 0)[:2], w.pt(L-t, 0, out)[:2]; d, e = v.pt(t, 0, 0)[:2], v.pt(t, 0, out)[:2]; c = w.pt(L, 0, 0)[:2]; n1, n2 = w.pt(L, 0, out)[:2]-c, v.pt(0, 0, out)[:2]-c; f = c+(n1+n2)/(1+float(n1@n2)/out**2)
    for q, z, flip in (((a, b, f, c), k, 0), ((c, f, e, d), k, 0), ((a, b, f, c), k-.26, 1), ((c, f, e, d), k-.26, 1)):
        p = [(*x, z) for x in q]; import numpy as np; n = np.cross(np.subtract(p[1], p[0]), np.subtract(p[3], p[0]))[2]; p = p if (n > 0) != bool(flip) else p[::-1]; s.quad(p, m['metal'] if not flip else m[under], **K)
    for p, q in ((b, f), (f, e), (a, b), (e, d)):
        g = edge(s, tuple(p), tuple(q), 200+int(k)); n = math.dist(p, q)
        if p is a or q is d: g = edge(s, tuple(p), tuple(q), 210+int(k))
        g.box(0, n, k-.26, k, -.02, 0, m['metal'], 'f', **K); rail(g, 0, n, k, 0, .04, m['rail'], m['rail'], 1.05, .15, False)


SITE = dict(id='osm-way-1095518455', also=['osm-way-1095518456'], name='VIDA, 30 to 50 Adventure Place', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=50, solids=[(TOP, O)])
