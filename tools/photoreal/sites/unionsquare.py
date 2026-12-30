"""Union Square, 275 East Avenue at South Union Street (2021, SWBR): four storeys of apartments over shops, on land that was the Inner Loop.

Outline: OSM way 1559859330 (ODbL). Height: four storeys (OSM), scaled off the photographs. Both street sides read by eye off three listing photographs and one by the architects; no photo pixels are used.
The south and west walls are estimates.
Building frame: origin at the south end of the long Union Street wall, x north along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut
from flats import window, balcony, seams, eave, rail

P = [(-113.103, 205.252), (-78.814, 291.32), (-100.031, 299.715), (-102.485, 293.566), (-101.632, 293.239), (-102.577, 290.856), (-99.506, 289.638), (-115.875, 248.126), (-131.413, 208.721), (-136.45, 210.59), (-139.35, 203.432), (-131.118, 200.419), (-130.842, 201.178), (-127.261, 199.855), (-127.526, 199.185), (-116.54, 194.687), (-112.291, 204.927)]; O = local(P, P[0], P[1]); BASE = 7.75
BK, GP, WP, BP, SM, WD, SL, RL, OR, FR, CB, RD, RF, SC = ('unionsquare_'+n for n in ('brick', 'panel', 'white', 'blue', 'seam', 'wood', 'slab', 'rail', 'handrail', 'frame', 'block', 'red', 'edge', 'screen'))
TINT = {BK: '4d5156', GP: '8b8f94', WP: 'b9b9b4', BP: '7f8a96', SM: '63676c', WD: '74452b', SL: '8d9196', RL: '85898d', OR: '8a4c2e', FR: '24282b', CB: 'b3b1a9', RD: 'a3232a', RF: '6d747a', SC: '85878a'}
PAINT = {BK: ('common', 4.3, .75, .45), CB: ('pale', [1.12, 1.12, 1.07], .85, .45)}
ROUGH = {GP: .6, WP: .6, BP: .6, WD: .7, SL: .6, FR: .4, RL: .5, RF: .5, SC: .7}
L = O[1][0]; W = math.dist(P[1], P[2]); G = -.5; F = (4.35, 7.5, 10.65); ZG = 4.1; HB, HG, HL = 15.3, 14.5, 14.1


def flat_wall(w, a, b, z0, z1, mat, wins, bals, seam=True, frame=FR):
    """Upper floors: wins = (centre, width) on every floor, bals = (from, to) recessed balconies."""
    ops = [(c-h/2, c+h/2, z+.85, z+2.4) for c, h in wins for z in F]; rec = [(p, q, z, z+2.7) for p, q in bals for z in F]
    if seam: seams(w, a, b, z0, z1, SM, (), [z+k for z in F for k in (.4, 2.75)])
    cut(w, a, b, z0, z1, ops+rec, mat, .12); [window(w, *o, frame, -.1, 2 if o[1]-o[0] > 1 else 1, .5 if o[1]-o[0] > 1 else 0) for o in ops]; [balcony(w, p, q, z, WD, SL, RL, OR, FR, WP) for p, q, z, _ in rec]
    [w.box(c+h/2+.35, c+h/2+.55, z+2.62, z+2.7, 0, .14, RL, 'flrtb', dens=.12) for c, h in wins[:1] for z in F]


def shopfront(w, a, b, lo=.45, hi=3.5, door=None, n=None):
    n = n or max(2, round((b-a)/1.35)); d = -.2
    if door: p, q = door; [lights(w, x, y, lo, hi, d, FR, FR, max(1, round((y-x)/1.35)), .74, 3., .08) for x, y in ((a, p), (q, b)) if y-x > .3]; lights(w, p, q, .05, hi, d-.05, FR, FR, 2, .72, 3., .1)
    else: lights(w, a, b, lo, hi, d, FR, FR, n, .74, 3., .08)


def build(s):
    u = edge(s, O[0], O[1], 1); r = lambda v: L-v                                   # v is counted from the street corner
    # brick corner block
    x0 = r(10.4); cw = 1.55; w3 = [(r(9.3), .62), (r(7.6), 1.4), (r(5.95), .62)]; ops = [(c-h/2, c+h/2, z+.75, z+2.35) for c, h in w3 for z in F]; rec = [(r(5.05), r(2.6), z, z+2.7) for z in F]; cor = [(r(cw), L, z+.5, z+2.45) for z in F]
    def sill(w, os): [w.box(p-.05, q+.05, lo-.1, lo, 0, .06, CB, 'flrtb', dens=.15) for p, q, lo, _ in os]
    cut(u, x0, L, ZG, HB, ops+rec+cor, BK, .14); [window(u, *o, FR, -.12, 2 if o[1]-o[0] > 1 else 1, .5 if o[1]-o[0] > 1 else 0) for o in ops]; [balcony(u, p, q, z, WD, SL, RL, OR, FR, WP) for p, q, z, _ in rec]; sill(u, ops)
    e = edge(s, O[1], O[2], 20); XB, XR = 11.2, 13.7; e3 = [(4.2, 1.35), (6.6, .6), (9.4, .6)]; eo = [(c-h/2, c+h/2, z+.75, z+2.35) for c, h in e3 for z in F]; ec = [(0, cw, z+.5, z+2.45) for z in F]; cut(e, 0, XB, ZG, HB, eo+ec, BK, .14); [window(e, *o, FR, -.12, 2 if o[1]-o[0] > 1 else 1) for o in eo]; sill(e, eo)
    for z in F:                                                                       # glass corners
        lights(u, r(cw), L-.12, z+.5, z+2.45, -.1, FR, FR, 1, .7, 2., .08); lights(e, .12, cw, z+.5, z+2.45, -.1, FR, FR, 1, .7, 2., .08); [w.box(p, q, z+.4, z+.5, 0, .06, CB, 'flrtb', dens=.15) for w, p, q in ((u, r(cw), L), (e, 0, cw))]; u.box(L-.13, L, z+.5, z+2.45, -.13, 0, FR, 'fl', **K); e.box(0, .13, z+.5, z+2.45, -.13, 0, FR, 'fr', **K)
    e.sign('n275', 1.5, 4.72, .06, 1.35, .5); u.sign('n275', r(1.2), 4.72, .06, 1.35, .5)
    # shops under it
    cut(u, x0, L, G, ZG, [(r(7.2), r(3.6), .02, 3.5), (r(2.7), r(.5), .55, 3.5)], CB, .2); shopfront(u, r(7.2), r(3.6), .5, 3.5, (r(5.9), r(4.3))); u.box(r(7.2), r(5.9), .02, .5, -.3, -.1, CB, 'ft', **K); u.box(r(4.3), r(3.6), .02, .5, -.3, -.1, CB, 'ft', **K); shopfront(u, r(2.7), r(.5), .55)
    cut(e, 0, XB, G, ZG, [(1.4, 8.6, .55, 3.35)], CB, .2); shopfront(e, 1.4, 8.6, .55, 3.35); e.sign('deli', 5., 3.72, .06, 4.2, .5)
    # recess with balconies, then the pale end on East Avenue
    dp = -1.5; e.face(XB, XR, G, HG, dp, WD, **Q); e.side(XB, G, HB, dp, 0, BK, True, **Q); e.side(XR, G, HG, dp, 0, WP, False, **Q); e.flat(XB, XR, HG-.22, dp, 0, WD, False, **K); lights(e, XB+.4, XR-.4, .05, 3.2, dp+.12, FR, FR, 2, .72, 3., .1)
    for z in F: lights(e, XB+.5, XB+1.5, z+.05, z+2.2, dp+.1, FR, FR, 1, None, 2., .08); e.box(XB+.03, XR-.03, z-.28, z+.02, dp, .5, SL, 'fltrb', **K); rail(e, XB+.05, XR-.05, z+.02, 0, .47, RL, OR)
    flat_wall(e, XR, W, ZG, HG-.2, WP, [(XR+2.4, 1.5), (XR+6.6, 1.5)], []); cut(e, XR, W, G, ZG, [(XR+.9, W-.9, .55, 3.3)], CB, .2); shopfront(e, XR+.9, W-.9, .55, 3.3); e.box(XR, W, ZG-.05, ZG+.05, 0, .1, SL, 'flrtb', **K)
    # wood strip and the grey block
    xs = r(11.6); u.face(xs, x0, ZG, HG-.2, -.05, WD, **Q); u.side(x0, ZG, HB, -.05, 0, BK, False, **K); u.face(xs, x0, G, ZG, 0, CB, **Q); xg = r(35.2); v = lambda k: xs-k; f = 1.09
    flat_wall(u, xg, xs, ZG, HG-.2, GP, [(v(.8*f), 1.4), (v(6.6*f), 1.4), (v(8.3*f), .6), (v(14.4*f), 1.4), (v(16.2*f), .6)], [(v(5.2*f), v(2.8*f)), (v(12.7*f), v(10.3*f)), (v(20.8*f), v(18.4*f))])
    sh = [(v(3.6), v(.8)), (v(8.3), v(5.4)), (v(13.6), v(9.6)), (v(16.), v(15.1)), (v(21.6), v(17.6))]; cut(u, xg, xs, G, ZG, [(p, q, .45 if i > 1 else .03, 3.4) for i, (p, q) in enumerate(sh)], CB, .2); [shopfront(u, p, q, .45, 3.4, ((p+.5, p+2.2) if i < 2 else None)) for i, (p, q) in enumerate(sh)]; [u.box(p, q, .03, .45, -.3, -.12, CB, 'ft', **K) for p0, q0 in sh[:2] for p, q in ((p0, p0+.5), (p0+2.2, q0))]; [u.box(p-.1, q+.1, 3.42, 3.52, 0, .75, FR, 'flrtb', **K) for p, q in sh]
    # recessed link
    xl = r(39.6); dq = -2.2; u.face(xl, xg, G, HL-1., dq, WD, **Q); u.side(xl, G, HL, dq, 0, BP, True, **Q); u.side(xg, G, HG-.2, dq, 0, GP, False, **Q); u.flat(xl, xg, HL-.3, dq, 0, WD, False, **K); u.face(xl, xg, HL-1., HL-.3, dq, WD, **K); [window(u, xl+c-.55, xl+c+.55, z+.85, z+2.4, FR, dq+.06) for c in (1.2, 3.2) for z in F]; lights(u, xl+.6, xg-.6, .05, 3.2, dq+.1, FR, FR, 3, .72, 3., .1)
    # long blue block, parking under it
    n = 7; e_ = xl/n; wi, ba = [], []
    for i in range(n): k = xl-i*e_; wi += [(k-.95, 1.35), (k-2.35, .6)]; ba.append((k-5.6, k-3.3))
    flat_wall(u, 0, xl, ZG-.2, HL-.15, BP, wi, ba); u.box(0, xl, HL-.2, HL, -.3, .05, RF, 'flrtb', **K); u.flat(0, xl, ZG-.2, -8., 0, SL, False, **K); u.face(0, xl, G, ZG-.2, -8., CB, **K); [u.side(q, G, ZG-.2, -8., 0, CB, g, **K) for q, g in ((0, True), (xl, False))]; u.flat(0, xl, .03, -8, 0, SM, True, **K)
    for i in range(n): k = xl-i*e_; u.box(k-.35, k, G, ZG-.2, -.5, -.05, CB, 'flr', **K); i < n-1 and [u.box(k-e_, k-.35, .1+j*.24, .16+j*.24, -.25, -.2, SC, 'ftb', dens=.12) for j in range(5 if i else 12)]
    # white south end and the walls behind
    m = len(O)
    for i in range(2, m):
        a, b = O[i], O[(i+1) % m]; w = edge(s, a, b, 40+i); l = math.dist(a, b); mat = WP if i in (2, 8, 9, 10, 11, 12, 13, 14, 15, 16) else GP; h = HG if i < 8 else HL+.5
        if l > 6: k = int(l//5); flat_wall(w, 0, l, ZG, h-.2, mat, [((j+.5)*l/k, 1.35) for j in range(k)], []); w.face(0, l, G, ZG, 0, CB, **Q); i in (6, 7) and [w.box(c-1.6, c+1.6, .9, 3., 0, .05, SM, 'flrtb', **K) for c in np.arange(4, l-3, 7.5)]
        else: w.face(0, l, G, ZG, 0, CB, **K); w.face(0, l, ZG, h-.2, 0, mat, **K)
    # roofs
    yb = 17.2; eave(s, [(x0, 0), (L, 0), (L, XB), (x0, XB)], HB, .32, .75, RF); [edge(s, a, b, 90).face(0, math.dist(a, b), HG-.2, HB, 0, BK, **K) for a, b in (((L, XB), (x0, XB)), ((x0, XB), (x0, 0)))]
    eave(s, [(xg, 0), (x0, 0), (x0, XB), (L, XB), (L, W), (O[3][0]+.2, W), (O[6][0], yb), (xg, yb)], HG-.2, .25, .35, RF); flat_roof(s, O, HL-.25); [edge(s, a, b, 95).face(0, math.dist(a, b), HL-.4, HG-.2, 0, GP, **K) for a, b in (((xg, yb), (xg, 0)),)]


SITE = dict(id='osm-way-1559859330', name='Union Square, 275 East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=275, solids=[(HL, O)])
