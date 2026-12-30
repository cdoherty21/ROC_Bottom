"""The Little Theatre, 240 East Avenue (1929): glossy black tile front with silver relief bands, a chained marquee and the stacked LITTLE sign standing out from the wall.

Outline: OSM way 127291715 (ODbL). Height: USGS LiDAR for the hall; the front's height and layout read by eye off a straight-on photograph on Wikimedia Commons and a photograph of the present sign and marquee at Driving for Deco
(2024); no photo pixels are used. Sides and back are estimates. The lit board on the marquee carries only the theatre's name.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-156.464, 346.922), (-143.178, 342.085), (-133.508, 367.831), (-130.288, 375.858), (-141.435, 380.128), (-142.613, 377.074), (-144.551, 377.812)]; O = local(P, P[0], P[1]); BASE = 8.35
T, JT, SV, FR, WH, B, GR, DO = ('little_'+n for n in ('tile', 'joint', 'silver', 'frame', 'white', 'brick', 'grey', 'door'))
TINT = {T: '0d0d0f', JT: '2c2b2b', SV: '8f8d84', FR: '1a1b1c', WH: 'b9b6ab', B: '6b4438', GR: '3c3d3f', DO: '222325'}
PAINT = {T: ('pale', [.075, .075, .085], .12, .45), SV: ('pale', [.95, .93, .85], .35, .7), B: ('common', 4.3, .9, 1)}
ROUGH = {JT: .7, FR: .3, WH: .5, GR: .4, DO: .4}
L = O[1][0]; TOP = 10.2; H = 8.5; G = -.5


def front(s):
    w = edge(s, O[0], O[1], 1); a, b = 2.05, L-2.05; m = L/2
    # tiled piers and parapet
    for u0, u1, d0, d1 in ((0, a, .55, 1.6), (b, L, L-1.6, L-.55)): cells(w, u0, u1, G, 3.2, T, [((d0+d1)/2, (d1-d0)/2, 0., 2.35, 0)], .12, .9); w.face(d0, d1, 0, 2.35, -.75, DO, **K); w.face(u0, u1, 3.2, TOP, .12, T, **Q)
    [w.side(u, G, 8.7, 0, .12, T, g, **K) for u, g in ((a, True), (b, False))]; w.face(a, b, 8.6, TOP, .12, T, **Q); w.flat(a, b, 8.6, 0, .12, T, False, **K)
    for u0, u1, z in ((1.9, L-1.9, .14), (5.2, L-5.2, .28)): w.box(u0, u1, TOP, TOP+z, -.3, .12, T, 'flrt', **K)
    w.box(-.03, L+.03, TOP-.02, TOP+.03, -.3, .15, GR, 'flrtb', **K); z = G+.42
    while z < TOP:                                                       # tile joints
        for u0, u1 in ((0, a), (b, L)) if z < 8.6 else ((0, L),): (2.35 < z or z < 0) and w.box(u0, u1, z-.008, z+.008, .11, .124, JT, 'f', dens=.2); e = .82; k = round(z/.42) % 2; [w.box(u-.008, u+.008, z, min(z+.42, TOP), .11, .124, JT, 'f', dens=.2) for u in [u0+(.41 if k else .82)+i*e for i in range(int((u1-u0)/e)+1)] if u < u1-.05 and not (z < 2.4 and (.5 < u < 1.65 or L-1.65 < u < L-.5))]
        z += .42
    w.box(a-.05, b+.05, 8.2, 8.6, -.05, .2, SV, 'flrtb', **K); n = 34; e = (b-a)/n
    for i in range(n): u = a+i*e; q = [w.pt(u+.02, 8.25, .21), w.pt(u+e-.02, 8.25, .21), w.pt(u+e/2, 8.55, .27), w.pt(u+e/2, 8.55, .27)]; s.quad(q, SV, dens=.3)
    # upper windows between black strips
    W = [(2.3, 2.95), (3.05, 3.95), (4.1, 4.75), (5.95, 6.55), (L-6.55, L-5.95), (L-4.75, L-4.1), (L-3.95, L-3.05), (L-2.95, L-2.3)]; U = [a]+[v for p in W for v in p]+[b]; [w.face(p, q, 4.5, 8.2, 0, T, **Q) for p, q in zip(U[::2], U[1::2])]
    for p, q in W:
        w.face(p, q, 4.5, 5.3, -.08, T, **K); w.face(p, q, 7.45, 8.2, -.08, FR, **K); sc.sash(w, p, q, 5.3, 7.45, -.12, (p-.8, 4.4), True, .45, None, .05, GR); [w.side(v, 4.5, 8.2, -.14, 0, T, g, **K) for v, g in ((p, True), (q, False))]
    # fluted silver panels, shop windows, entrance
    for p, q in ((a, 4.62), (L-4.62, b)):
        n = 14; e = (q-p)/n
        for i in range(n): u = p+i*e; [s.quad([w.pt(u0, 3.35, d0), w.pt(u1, 3.35, d1), w.pt(u1, 4.45, d1), w.pt(u0, 4.45, d0)], SV, dens=.3) for u0, u1, d0, d1 in ((u, u+e/2, .02, .1), (u+e/2, u+e, .1, .02))]
        w.box(p, q, 4.45, 4.55, 0, .14, SV, 'flrtb', **K); w.box(p-.05, q+.05, 3.1, 3.35, -.1, .55, GR, 'flrtb', **K); lights(w, p, q, .35, 3.1, -.25, FR, None, 3, None, 2.5, .07); w.face(p, q, G, .35, -.2, T, **K)
    w.face(4.62, 5.6, G, 4.5, -.1, T, **Q); w.face(L-5.6, L-4.62, G, 4.5, -.1, T, **Q); w.face(5.6, L-5.6, 3.05, 4.5, -.3, T, **K)
    for c in (5.12, L-5.12): w.box(c-.42, c+.42, .75, 2.35, -.1, .02, SV, 'flrtb', **K); w.face(c-.36, c+.36, .81, 2.29, .025, GR, **K)
    w.face(5.6, 5.95, G, 3.05, -.3, WH, **K); w.face(L-5.95, L-5.6, G, 3.05, -.3, WH, **K); w.face(5.95, L-5.95, 2.85, 3.05, -.3, WH, **K); lights(w, 5.95, L-5.95, 0, 2.85, -.35, DO, None, 2, .8, 3., .13); w.face(5.95, L-5.95, G, 0, -.3, WH, **K)
    for c in (1.05, L-1.05): w.box(c-.09, c+.09, 2.75, 3.35, .12, .2, SV, 'flrtb', **K); [w.box(c+g*.17-.06, c+g*.17+.06, 2.85, 3.2, .12, .18, SV, 'flrtb', **K) for g in (-1, 1)]
    [w.side(u, G, 4.5, -.36, 0, T, g, **K) for u, g in ((a, True), (4.62, False), (L-4.62, True), (b, False), (5.6, True), (L-5.6, False))]; [w.side(u, G, TOP, -.02, .12, T, g, **K) for u, g in ((0, False), (L, True))]
    marquee(s, w, m); blade(s, w, m)


def marquee(s, w, m):
    x0, x1, z0, z1, d = m-2.4, m+2.4, 3.35, 4.55, 3.0; w.box(x0, x1, z0, z1, 0, d, FR, 'flrtb', **K); w.box(x0-.04, x1+.04, z1-.07, z1+.05, 0, d+.05, SV, 'flrtb', **K); w.box(x0-.04, x1+.04, z0-.05, z0+.07, 0, d+.05, SV, 'flrtb', **K)
    for i in range(20): [w.box(u-.03, u+.03, z-.03, z+.03, d+.05, d+.09, 'bulb' if False else WH, 'flrtb', dens=.2) for u in (x0+(i+.5)*(x1-x0)/20,) for z in (z0+.01, z1-.01)]
    w.sign('front', m, (z0+z1)/2, d+.02, 3.6, .8); [w.box(x0+.2, x1-.2, z0-.06, z0-.04, .4+i*.5, .55+i*.5, WH, 'b', dens=.2) for i in range(5)]
    for g, x in ((-1, x0), (1, x1)): p, q = w.pt(x, 0, 0)[:2], w.pt(x, 0, d)[:2]; v = edge(s, tuple(p), tuple(q), 5) if g < 0 else edge(s, tuple(q), tuple(p), 6); v.sign('board', d/2, (z0+z1)/2, .02, 2.5, .75); tube(s, [w.pt(x-g*.5, z1, d-.7), w.pt(x-g*.5, 6.2, .05)], .035, FR, 5)


def blade(s, w, m):
    """The stacked sign: six dark shields, one letter each, on a silver bracket."""
    z0, h, d0, d1, t = 5.45, .92, .75, 1.95, .17
    w.box(m-.24, m+.24, z0-.32, z0-.02, 0, 2.3, SV, 'flrtb', **K)
    for i in range(6):
        z = z0+i*h; a, b = d0+.12, d1-.12                                # narrower at the foot of each shield
        for g in (-1, 1): q = [w.pt(m+g*t, z, b), w.pt(m+g*t, z, a), w.pt(m+g*t, z+h-.03, d0), w.pt(m+g*t, z+h-.03, d1)]; s.quad(q if g > 0 else q[::-1], GR, **K)
        s.quad([w.pt(m-t, z, b), w.pt(m+t, z, b), w.pt(m+t, z+h-.03, d1), w.pt(m-t, z+h-.03, d1)], GR, **K); s.quad([w.pt(m+t, z, a), w.pt(m-t, z, a), w.pt(m-t, z+h-.03, d0), w.pt(m+t, z+h-.03, d0)], GR, **K); w.flat(m-t, m+t, z+h-.03, d0, d1, GR, True, **K); w.flat(m-t, m+t, z, a, b, GR, False, **K)
        for g in (-1, 1): p, q = w.pt(m+g*t, 0, d0)[:2], w.pt(m+g*t, 0, d1)[:2]; v = edge(s, tuple(p), tuple(q), 7) if g < 0 else edge(s, tuple(q), tuple(p), 8); v.sign('LITTLE'[5-i].lower(), (d1-d0)/2, z+h/2-.02, .03, .62, .7)
    zt = z0+6*h; w.box(m-.1, m+.1, zt, zt+.5, 1.2, 1.5, SV, 'flrtb', **K); [w.box(m-.07, m+.07, zt, zt+.34, c-.09, c+.09, SV, 'flrtb', **K) for c in (1.02, 1.68)]; [tube(s, [w.pt(m, z, 0), w.pt(m, z, d0+.05)], .03, FR, 5) for z in (7.7, zt-.1)]


def build(s):
    front(s); n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, 11+i); l = math.dist(a, b); w.face(0, l, G, H+.3, 0, B, **Q); w.box(0, l, H+.3, H+.45, -.3, .06, GR, 'flrtb', **K)
    w = edge(s, O[1], O[0], 31); w.face(0, L, H-.1, TOP, .3, B, **Q); flat_roof(s, O, H, 'roof'); [w.box(u-.001, u, H, TOP, -.12, .3, T, 'lr', **K) for u in (.001, L)]


SITE = dict(id='osm-way-127291715', name='The Little Theatre', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1929, clear=[[(3.2, -9), (L-3.2, -9), (L-3.2, 0), (3.2, 0)]], solids=[(TOP, O)])
