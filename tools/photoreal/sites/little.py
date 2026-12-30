"""The Little Theatre, 240 East Avenue (1929): glossy black tile front with silver relief bands, a chained marquee and the stacked LITTLE sign standing out from the wall.

Outline: OSM way 127291715 (ODbL). Height: USGS LiDAR for the hall; the front's height and layout read by eye off a straight-on photograph on Wikimedia Commons and a photograph of the present sign and marquee at Driving for Deco
(2024); no photo pixels are used. Sides and back are estimates. The lit board on the marquee carries only the theatre's name.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-156.464, 346.922), (-143.178, 342.085), (-133.508, 367.831), (-130.288, 375.858), (-141.435, 380.128), (-142.613, 377.074), (-144.551, 377.812)]; O = local(P, P[0], P[1]); BASE = 8.35
T, JT, SV, FR, WH, B, GR, DO = ('little_'+n for n in ('tile', 'joint', 'silver', 'frame', 'white', 'brick', 'grey', 'door'))
WD = 'little_wood'
TINT = {WD: '4f2219', T: '0d0d0f', JT: '2c2b2b', SV: '8f8d84', FR: '1a1b1c', WH: 'b9b6ab', B: '6b4438', GR: '3c3d3f', DO: '222325'}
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
    w.face(5.6, 5.95, G, 3.05, -.3, WD, **K); w.face(L-5.95, L-5.6, G, 3.05, -.3, WD, **K); w.face(5.95, L-5.95, 2.85, 3.05, -.3, WD, **K); lights(w, 5.95, L-5.95, 0, 2.85, -.35, WD, None, 2, .8, 3., .13); w.face(5.95, L-5.95, G, 0, -.3, WH, **K)
    for c in (1.05, L-1.05): w.box(c-.09, c+.09, 2.75, 3.35, .12, .2, SV, 'flrtb', **K); [w.box(c+g*.17-.06, c+g*.17+.06, 2.85, 3.2, .12, .18, SV, 'flrtb', **K) for g in (-1, 1)]
    [w.side(u, G, 4.5, -.36, 0, T, g, **K) for u, g in ((a, True), (4.62, False), (L-4.62, True), (b, False), (5.6, True), (L-5.6, False))]; [w.side(u, G, TOP, -.02, .12, T, g, **K) for u, g in ((0, False), (L, True))]
    marquee(s, w, m); blade(s, w, m); extras(s, w, m)


def marquee(s, w, m):
    x0, x1, z0, z1, d = m-2.4, m+2.4, 3.35, 4.55, 3.0; w.box(x0, x1, z0, z1, 0, d, FR, 'flrtb', **K); w.box(x0-.04, x1+.04, z1-.07, z1+.05, 0, d+.05, SV, 'flrtb', **K); w.box(x0-.04, x1+.04, z0-.05, z0+.07, 0, d+.05, SV, 'flrtb', **K)
    for i in range(20): [w.box(u-.03, u+.03, z-.03, z+.03, d+.05, d+.09, 'bulb' if False else WH, 'flrtb', dens=.2) for u in (x0+(i+.5)*(x1-x0)/20,) for z in (z0+.01, z1-.01)]
    w.sign('front', m, (z0+z1)/2, d+.02, 3.6, .8); [w.box(x0+.2, x1-.2, z0-.06, z0-.04, .4+i*.5, .55+i*.5, WH, 'b', dens=.2) for i in range(5)]
    for g, x in ((-1, x0), (1, x1)): p, q = w.pt(x, 0, 0)[:2], w.pt(x, 0, d)[:2]; v = edge(s, tuple(p), tuple(q), 5) if g < 0 else edge(s, tuple(q), tuple(p), 6); v.sign('board', d/2, (z0+z1)/2, .02, 2.5, .75); tube(s, [w.pt(x-g*.5, z1, d-.7), w.pt(x-g*.5, 6.2, .05)], .035, FR, 5)


def extras(s, w, m):
    """Marquee ceiling, neon, poster cases, silver key pattern, ironwork, racks and posts at the curb: a photograph at Visit Rochester and one by WHEC, 2025 (looked at only). Posters are plain; the films shown are left out."""
    import streetlife as sl
    x0, x1, z0, z1, d = m-2.4, m+2.4, 3.35, 4.55, 3.0; q = dict(dens=.25)
    for k in range(3):                                                     # rings of amber bulbs under the marquee
        a, b, c, e = x0+.55+k*.42, x1-.55-k*.42, .6+k*.34, d-.5-k*.34; n, r = int((b-a)/.17), int((e-c)/.17)
        P = [(a+(b-a)*i/n, v) for i in range(n+1) for v in (c, e)]+[(u, c+(e-c)*i/r) for i in range(1, r) for u in (a, b)]
        for u, v in P: w.box(u-.028, u+.028, z0-.1, z0-.05, v-.028, v+.028, 'bulbamber', 'flrb', **q)
    w.box(x0+.4, x1-.4, z0-.055, z0-.045, .4, d-.3, FR, 'b', **q)
    N = [w.pt(x0+.2, z0-.08, .3), w.pt(x0+.2, z0-.08, d-.15), w.pt(x1-.2, z0-.08, d-.15), w.pt(x1-.2, z0-.08, .3)]
    for a, b in zip(N, N[1:]): t = np.linspace(0, 1, 25); tube(s, [a+(b-a)*v+(N[(1 if a is N[0] else 0)]-a)*0+np.array([0, 0, .03*math.sin(v*50)]) for v in t], .018, 'neonred', 4)
    [tube(s, [w.pt(u, z, d+.07), w.pt(v, y, d+.07)], .018, 'neonred', 5) for u, z, v, y in ((x0+.12, z0+.13, x1-.12, z0+.13), (x0+.12, z1-.13, x1-.12, z1-.13), (x0+.12, z0+.13, x0+.12, z1-.13), (x1-.12, z0+.13, x1-.12, z1-.13))]
    w.box(m-2.0, m+2.0, z1+.05, z1+.6, d-.28, d-.1, FR, 'flrtb', **K); [w.box(m-2.03, m+2.03, z, z+.04, d-.3, d-.07, SV, 'flrtb', **K) for z in (z1+.05, z1+.58)]; w.sign('neon', m, z1+.33, d-.08, 3.7, .4)
    for g in (-1, 1):                                                      # scrolls beside the foot of the tall sign
        for c, r in ((.42, .17), (.95, .12), (1.4, .08)): tube(s, [w.pt(m+g*(c+r*(1-t/9)*math.cos(t)), z1+.78+r*(1-t/9)*math.sin(t), d-.2) for t in np.linspace(0, 7, 16)], .018, FR, 4)
        tube(s, [w.pt(m+g*.2, z1+.66, d-.2), w.pt(m+g*1.6, z1+.66, d-.2)], .018, FR, 4)
        c = m+g*(L/2-5.12); w.face(c-.36, c+.36, .81, 2.29, .032, (sl.GREEN[0] if g < 0 else 'flagred'), **K); w.box(c-.3, c+.3, 1.25, 2.2, .032, .036, WH, 'f', **q); w.sign('poster', c, 1.02, .045, .56, .11)
        p0, p1 = (2.05, 4.62) if g < 0 else (L-4.62, L-2.05); n = 11; e = (p1-p0)/n       # key pattern at the foot of the shop windows
        w.box(p0, p1, .1, .13, -.2, -.185, SV, 'ft', **q); w.box(p0, p1, .3, .33, -.2, -.185, SV, 'fb', **q)
        for i in range(n): u = p0+i*e; [w.box(*b_, -.2, -.185, SV, 'f', **q) for b_ in ((u+.03, u+.06, .13, .27), (u+.06, u+e*.7, .24, .27), (u+e*.7-.03, u+e*.7, .17, .24))]
        w.box((p0+p1)/2-.55, (p0+p1)/2+.55, .9, 2.0, -.24, -.225, WH, 'f', **q); w.sign('soon', (p0+p1)/2, 1.75, -.21, .9, .14)
        for i in range(5): t = math.pi*(.18+.16*i); u = 1.05 if g < 0 else L-1.05; tube(s, [w.pt(u, 2.95, .2), w.pt(u+.3*math.cos(t), 2.95+.34*math.sin(t), .2)], .035, SV, 5)     # shell medallions
    [sl.hoop(s, *w.pt(u, 0, 2.6)[:2], 0, math.degrees(math.atan2(w.n[1], w.n[0])), 'black') for u in (2.6, 5.4, L-2.6)]; sl.parking(s, *w.pt(5.9, 0, 3.6)[:2], 0)
    for u in (4.2, 8.4, 12.2): p = w.pt(u, 0, 3.7); lathe(s, (p[0], p[1], -.05), [(.36, 0), (.17, 1.12), (0, 1.13)], 'concrete', 4, .2, math.pi/4, math.pi/4+2*math.pi)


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
