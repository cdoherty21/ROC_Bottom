"""WHEC-TV, 191 East Avenue: a two-storey studio of rough grey concrete, the upper floor carried over the sidewalk side on round columns, with a dark glass entrance at the corner.

Outline: OSM way 127291678 (ODbL). Height: USGS LiDAR. The East Avenue front was read by eye off a listing photograph of the entrance corner and an older photograph along the sidewalk; no photo pixels are used.
The network's bird is left out of the sign. Side and back walls are estimates. The satellite dishes stand in the yard to the east as two photographs show, but their exact places are estimates.
Building frame: origin at the north-east corner (the entrance), x west along East Avenue, y south into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-265.361, 363.087), (-308.507, 379.479), (-317.72, 355.364), (-274.582, 338.972)]; O = local(P, P[0], P[1]); BASE = 9.3
C, CR, GR, GL, BR, FR, RD, WH, DI = ('whec_'+n for n in ('concrete', 'rib', 'groove', 'glass', 'brick', 'frame', 'red', 'white', 'dish'))
TINT = {C: '8d887d', CR: '918c81', GR: '5b5852', GL: '15171a', BR: '6b4433', FR: '1b1c1e', RD: 'a01a22', WH: 'c4c6c8', DI: 'b9bcbe'}
PAINT = {C: ('pale', [.86, .85, .81], .95, 1), CR: ('pale', [.9, .89, .85], .95, 1), BR: ('common', 4.3, .85, .7)}
ROUGH = {GR: .95, GL: .15, FR: .35, RD: .4, WH: .45, DI: .5}
L = O[1][0]; D = math.dist(P[1], P[2]); H = 9.4; Z0, Z1, Z2 = 3.5, 5.3, 8.0; G = -.9; REC = 1.7


def upper(w, l, wins, ribs=True):
    """Deep spandrel, a ribbed band with narrow windows, and a plain parapet."""
    w.face(0, l, Z0, Z1, 0, C, **Q); w.face(0, l, Z2, H, 0, C, **Q); u = 0
    for a, b in wins: w.face(u, a, Z1, Z2, -.06, CR, **Q); [w.side(x, Z1, Z2, -.35, -.06, CR, g, **K) for x, g in ((a, True), (b, False))]; lights(w, a, b, Z1, Z2, -.3, FR, None, 1, None, 2., .07); u = b
    w.face(u, l, Z1, Z2, -.06, CR, **Q); w.flat(0, l, Z1, -.35, 0, C, True, **K); w.flat(0, l, Z2, -.35, 0, C, False, **K); w.box(0, l, Z1+.02, Z1+.06, -.07, -.045, WH, 'f', dens=.15)
    ribs and [w.box(x-.03, x+.03, Z1+.06, Z2, -.08, -.045, GR, 'f', dens=.12) for x in np.arange(.55, l-.2, .55) if not any(a-.1 < x < b+.1 for a, b in wins)]
    [(w.face(p, p+.2, Z1, Z2, 0, CR, **K), w.side(p+.2 if g else p, Z1, Z2, -.06, 0, CR, g, **K)) for p, g in ((0, True), (l-.2, False))]
    n = max(1, round(l/7)); [w.box(l*i/n-.015, l*i/n+.015, z0, z1, -.01, .006, GR, 'f', dens=.12) for i in range(1, n) for z0, z1 in ((Z0, Z1), (Z2, H))]; w.box(-.03, l+.03, H-.03, H+.08, -.4, .04, GR, 'flrtb', **K); w.box(0, l, H-1.0, H-.97, -.01, .006, GR, 'f', dens=.12)


def column(s, w, u, d=-.42): p = w.pt(u, 0, d); lathe(s, (p[0], p[1], 0), [(.3, G), (.3, Z0+.02)], C, 14)


def avenue(s, w):
    upper(w, L, [(a, a+.75) for a in (17.2, 21.0, 22.0, 25.6, 26.6, 30.4, 31.4, 35.2, 36.2, 41.)]); w.flat(0, L, Z0, -REC, 0, C, False, **K)
    lights(w, 0, 11., .05, Z0, -REC, GL, GL, 7, None, 4., .05); w.face(0, 11., G, .05, -REC, GL, **K)
    w.face(11., L, G, .9, -REC, BR, **Q); u = 11.
    for a, b in ((13.4, 15.8), (20.4, 22.8), (27.4, 29.8), (34.4, 36.8), (41.2, 43.6)): w.face(u, a, .9, Z0, -REC, BR, **Q); lights(w, a, b, .9, Z0-.2, -REC-.12, FR, None, 2, None, 3., .08); [w.side(x, .9, Z0, -REC-.2, -REC, BR, g, **K) for x, g in ((a, True), (b, False))]; w.face(a, b, Z0-.2, Z0, -REC, BR, **K); w.flat(a, b, .9, -REC-.2, -REC, C, True, **K); u = b
    w.face(u, L, .9, Z0, -REC, BR, **Q); w.flat(0, L, 0, -REC, .0, C, True, **K); w.side(L, G, Z0, -REC, 0, BR, False, **K); [column(s, w, u) for u in (.45, 11.2, 18.2, 25.2, 32.2, 39.2, L-.45)]
    w.box(3.0, 6.4, 5.45, 7.75, 0, .3, GL, 'flrtb', **K); w.face(3.06, 3.85, 5.5, 7.7, .305, WH, **K); w.face(3.9, 6.34, 5.5, 7.7, .305, RD, **K); w.sign('ten', 5.12, 6.6, .34, 2.1, 1.8); w.sign('news', 3.45, 6.6, .34, .72, .5); w.sign('call', 4.7, 5.12, .06, 3.2, .26); w.sign('city', 4.7, 4.78, .06, 3.2, .2)


def dish(s, x, y, z, r, az, el):
    """Parabolic aerial on a post."""
    ax = np.array([math.cos(el)*math.cos(az), math.cos(el)*math.sin(az), math.sin(el)]); a = np.cross(ax, [0, 0, 1.]); a /= np.linalg.norm(a); b = np.cross(a, ax); c = np.array([x, y, z]); n = 18; R = [0., .45, .8, 1.]
    pt = lambda k, t: c+ax*(.34*r*R[k]**2)+(a*math.cos(t)+b*math.sin(t))*r*R[k]
    for k in range(3):
        for i in range(n):
            t0, t1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; q = [pt(k, t0), pt(k, t1), pt(k+1, t1), pt(k+1, t0)]; m = np.cross(q[2]-q[0], q[3]-q[1]); q = q if np.dot(m, ax) > 0 else q[::-1]; s.quad(q, DI, dens=.12); s.quad([p-ax*.03 for p in q][::-1], DI, dens=.12)
    f = c+ax*r*.85; [tube(s, [pt(3, t), f], .03, FR, 4) for t in (.5, 2.6, 4.7)]; tube(s, [f-ax*.15, f+ax*.15], .12, WH, 6); tube(s, [(x, y, G), (x, y, z-.1)], .16, DI, 8); tube(s, [(x, y, z-.6), tuple(c-ax*.05)], .12, DI, 6)


def build(s):
    avenue(s, front(s))
    for i, (a, b, wins) in enumerate((((O[0]), (O[3]), [(5., 5.8), (11., 11.8), (17., 17.8)]), (O[3], O[2], [(4., 4.8), (9., 9.8), (14., 14.8), (19., 19.8), (24., 24.8), (30., 30.8), (36., 36.8), (41., 41.8)]), (O[2], O[1], [(6., 6.8), (13., 13.8), (20., 20.8)]))):
        w = side(s, a, b, 20+i*5); l = math.dist(a, b); upper(w, l, wins); lo = REC if i == 0 else 0
        if i == 0: w.face(0, l-REC, G, Z0, 0, BR, **Q); w.flat(l-REC, l, Z0, -REC, 0, C, False, **K)
        else: w.face(0, l, G, Z0, 0, BR, **Q)
        if i == 2: w.side(l, G, Z0, -.01, 0, BR, True, **K)
    flat_roof(s, O, H-.02)
    for (x, y, r, az, el) in YARD: q = local([(x, y)], P[0], P[1])[0]; dish(s, q[0], q[1], 3.3, r, az-math.radians(DEG), el)


DEG = frame_of(P[0], P[1])[0]


def ccw(): return sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(O, O[1:]+O[:1])) > 0


def side(s, a, b, k): return edge(s, a, b, k) if not ccw() else edge(s, b, a, k)


def front(s): return side(s, O[1], O[0], 1)


YARD = [(-247.5, 336.5, 2.6, -1.9, .55), (-241., 330., 2.3, -2.2, .6)]
POSTS = [(3.3, [(x-.25, y-.25), (x+.25, y-.25), (x+.25, y+.25), (x-.25, y+.25)]) for x, y in local([d[:2] for d in YARD], P[0], P[1])]

SITE = dict(id='osm-way-127291678', name='WHEC-TV', origin=P[0], deg=DEG, base=BASE, build=build, seed=10, solids=[(H, O)]+POSTS)
