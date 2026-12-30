"""Excellus BlueCross BlueShield, 165 Court Street: brick toward the river with tall windows and a set back top storey under a metal fin, blue glass wall on the other side.

Outline: OSM way 108356308 (ODbL). Heights: USGS LiDAR (28 m, roof house 35.3 m). The river side is read by eye off a photograph on Wikimedia Commons, the glass side and the Court Street end off a photograph on Yelp; no photo
pixels are used. The entrance pavilion with the curved glass is simplified to a canopy because its outline is not on the map; the ground floor on the river, the south end and the skyway are estimates or missing.
Building frame: origin at the Court Street corner on the river side, x south along the river front, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-921.628, 98.533), (-904.163, -2.395), (-857.747, 5.943), (-875.908, 106.48)]; O = local(P, P[0], P[1]); BASE = 10.
B, FR, MT, WH, IR = ('excellus_'+n for n in ('brick', 'frame', 'metal', 'white', 'iron'))
TINT = {B: '5a4039', FR: '7f8a90', MT: '8f979d', WH: 'b4b8ba', IR: '33393d'}
PAINT = {B: ('common', 4.3, .8, 1)}
ROUGH = {FR: .4, MT: .4, WH: .5, IR: .5}
L = O[1][0]; D = O[2][1]; TOP = 28.; X1 = 56.; ZA, ZB = 22.4, 18.5; IN = 3.2; M = L/10; G = -.8
box = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]


def river(s):
    w = edge(s, O[0], O[1], 1); C = lambda a, b: [(i+f)*M for i in range(10) for f in (.27, .73) if a < (i+f)*M < b]; h = 1.6
    A, R = C(0, X1), C(X1, L); cells(w, 0, L, G, 6.4, B, [(c, h, 1.8, 4.9, 0) for c in A+R], 0, .25); [lights(w, c-h, c+h, 1.8, 4.9, -.15, FR, None, 2, .72, 2., .07) for c in A+R]
    cells(w, 0, X1, 6.4, 11.7, B, [(c, h, 7.6, 10.8, 0) for c in A], 0, .25); cells(w, 0, X1, 11.7, ZA, B, [(c, h, 12.3, 20.4, 0) for c in A], 0, .25); cells(w, X1, L, 6.4, 12.2, B, [(c, h, 8.4, 11.5, 0) for c in R], 0, .25); cells(w, X1, L, 12.2, ZB, B, [(c, h, 13.1, 16.3, 0) for c in R], 0, .25)
    for c in A: lights(w, c-h, c+h, 7.6, 10.8, -.15, FR, None, 2, .72, 2., .07); lights(w, c-h, c+h, 12.3, 20.4, -.15, FR, None, 2, None, 2., .07); w.box(c-h, c+h, 15.8, 17.2, -.2, -.12, IR, 'ftb', **K); [w.box(c-h, c+h, z-.04, z+.04, -.15, -.09, FR, 'ftb', dens=.2) for z in (14.9, 19.4)]
    for c in R: [lights(w, c-h, c+h, lo, hi, -.15, FR, None, 2, .72, 2., .07) for lo, hi in ((8.4, 11.5), (13.1, 16.3))]
    [w.box(i*M-.04, i*M+.04, G, ZA if i*M < X1 else ZB, -.01, .01, IR, 'f', dens=.2) for i in range(1, 10)]; w.box(0, X1, ZA, ZA+.14, -.4, .06, IR, 'flrt', **K); w.box(X1, L, ZB, ZB+.14, -.4, .06, IR, 'flrt', **K); (w.side(X1, ZB, ZA, -IN, 0, B, True, **K), w.side(X1-.01, ZB, ZA, -IN, 0, B, False, **K))
    for a, b, z in ((0, X1, ZA), (X1, L, ZB)): [w.box(a, b, z+q, z+q+.05, -.3, -.25, WH, 'ftb', dens=.2) for q in (.5, 1.)]; n = round((b-a)/2); [w.box(a+i*(b-a)/n-.03, a+i*(b-a)/n+.03, z, z+1.05, -.3, -.24, WH, 'flr', dens=.2) for i in range(n+1)]
    s.quad([(0, 0, ZA), (X1, 0, ZA), (X1, IN, ZA), (0, IN, ZA)], 'roof', dens=.4); s.quad([(X1, 0, ZB), (L, 0, ZB), (L, IN, ZB), (X1, IN, ZB)], 'roof', dens=.4)
    # top storey, set back, with a rounded corner toward Court Street
    v = edge(s, (7., IN), (L, IN), 3); l = L-7; n = 17; e = l/n; a = round((X1-7)/e)*e
    for u0, u1, lo in ((0, a, ZA+.6), (a, l, ZB+.5)): X = [(u0+(i+.5)*e) for i in range(round((u1-u0)/e))]; cells(v, u0, u1, lo-.7, TOP, B, [(c, e/2-.35, lo, 25.6, 0) for c in X], 0, .25); [lights(v, c-e/2+.35, c+e/2-.35, lo, 25.6, -.15, FR, None, 3, .6, 2., .07) for c in X]
    r = 7.; K8 = [(7.-r*math.sin(t*math.pi/12), IN+r-r*math.cos(t*math.pi/12)) for t in range(7)][::-1]
    for p, q in zip(K8, K8[1:]): c = edge(s, p, q, 7); d = math.dist(p, q); c.face(0, d, ZA, ZA+.6, 0, B, **K); sc.glass(c, 0, d, ZA+.6, 25.6, -.05, 0, (-1, ZA), 0, None); c.face(0, d, 25.6, TOP, 0, B, **K); c.box(-.05, .05, ZA+.6, 25.6, -.05, .06, FR, 'flr', dens=.2)
    F = [(p, 1.7) for p in K8]+[((L, IN), 1.7)]; o = [(p[0]-1.7*math.sin((6-i)*math.pi/12), p[1]-1.7*math.cos((6-i)*math.pi/12)) for i, p in enumerate(K8)]+[(L, IN-1.7)]; I = K8+[(L, IN)]                             # metal fin over the windows
    for (a0, a1), (b0, b1) in zip(zip(I, I[1:]), zip(o, o[1:])): z = 26.5; s.quad([(*b0, z), (*b1, z), (*a1, z), (*a0, z)], MT, **K); s.quad([(*a0, z-.12), (*a1, z-.12), (*b1, z-.12), (*b0, z-.12)], MT, **K); s.quad([(*b0, z-.12), (*b1, z-.12), (*b1, z), (*b0, z)], MT, **K)
    return K8


def glassside(s):
    """Blue glass wall toward St. Mary's: four storeys over a brick base, brick at both ends."""
    w = edge(s, O[2], O[3], 11); l = math.dist(O[2], O[3]); a, b = 20., l-6.; z0 = 6.2; f = (26.6-z0)/4; w.face(0, a, G, TOP, 0, B, **Q); w.face(b, l, G, TOP, 0, B, **Q); w.face(a, b, 26.6, TOP, 0, MT, **K); n = round((b-a)/1.5); e = (b-a)/n
    cells(w, a, b, G, z0, B, [(a+(i+.5)*(b-a)/9, 2.4, .9, 4.4, 0) for i in range(8)], 0, .25); [lights(w, a+(i+.5)*(b-a)/9-2.4, a+(i+.5)*(b-a)/9+2.4, .9, 4.4, -.15, FR, None, 3, .7, 2., .07) for i in range(8)]
    for k in range(4):
        z = z0+k*f
        for j in range(0, n, 3): u0, u1 = a+j*e, a+min(n, j+3)*e; sc.glass(w, u0, u1, z+.7, z+f, .45, 0, (u0-1, z), float(sc.rng.choice([0, 0, .2, .4])), None)
        w.box(a, b, z, z+.7, .3, .5, FR, 'ftb', **K)
    [w.box(a+j*e-.035, a+j*e+.035, z0, 26.6, .4, .56, WH, 'flr', dens=.2) for j in range(n+1)]; w.side(a, z0, 26.6, 0, .5, FR, False, **K); w.side(b, z0, 26.6, 0, .5, FR, True, **K); w.box(a, b, 26.5, 26.75, 0, .6, WH, 'flrtb', **K)
    c = b-7.; w.box(c-4., c+4., 3.9, 4.35, 0, 3.4, WH, 'flrtb', **K); [w.box(c+q-.15, c+q+.15, G, 3.9, 2.9, 3.2, WH, 'flrb', **K) for q in (-3.6, 3.6)]; lights(w, c-3.4, c+3.4, .05, 3.8, .12, WH, None, 4, .72, 3., .12); w.sign('name', c, 4.12, 3.42, 4.2, .34); w.box(0, l, TOP, TOP+.15, -.4, .08, IR, 'flrt', **K)


def build(s):
    K8 = river(s); glassside(s); w = edge(s, O[3], O[0], 13); l = D; d0 = D-IN-7.
    X = [6., 15., 24.]; z = G                                                # Court Street end: brick with a few windows
    for lo, hi in ((1.4, 3.8), (8., 10.4), (12.6, 15.), (17.2, 19.6)): t = hi+1.8 if hi < 19 else ZA; cells(w, 0, l, z, t, B, [(c, .95, lo, hi, 0) for c in X], 0, .22); [lights(w, c-.95, c+.95, lo, hi, -.14, FR, None, 1, None, 1.5, .07) for c in X]; z = t
    w.face(0, d0, ZA, TOP, 0, B, **Q); w.box(0, d0, TOP, TOP+.15, -.4, .08, IR, 'flrt', **K); w.box(d0, l, ZA, ZA+.14, -.4, .06, IR, 'flrt', **K)
    w = edge(s, O[1], O[2], 15); C = [(i+.5)*D/6 for i in range(6)]; z = G
    for lo, hi in ((1.8, 4.9), (8.4, 11.5), (13.1, 16.3)): t = hi+1.4 if hi < 16 else ZB; cells(w, 0, D, z, t, B, [(c, 1.6, lo, hi, 0) for c in C], 0, .25); [lights(w, c-1.6, c+1.6, lo, hi, -.15, FR, None, 2, .72, 2., .07) for c in C]; z = t
    cells(w, IN, D, ZB, TOP, B, [(c, 1.6, 19.6, 24.6, 0) for c in C[1:]], 0, .25); [lights(w, c-1.6, c+1.6, 19.6, 24.6, -.15, FR, None, 2, .5, 2., .07) for c in C[1:]]; w.box(IN, D, TOP, TOP+.15, -.4, .08, IR, 'flrt', **K)
    s.quad([(0, IN, ZA), (7, IN, ZA), (7, IN+7, ZA), (0, IN+7, ZA)], 'roof', dens=.4); flat_roof(s, K8+[(L, IN), O[2], O[3]], TOP-.1, 'roof'); prism(s, box(11., 82., 17., 31.), TOP-.1, 35.3, MT, .4, 'roof'); [edge(s, (11., 17.), (82., 17.), 19).box(i*71/9-.05, i*71/9+.05, TOP, 35.2, 0, .05, IR, 'flr', dens=.2) for i in range(1, 9)]


SITE = dict(id='osm-way-108356308', name='Excellus BlueCross BlueShield', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=165, solids=[(ZB, O), (ZA, box(0, X1, 0, D)), (TOP, box(2., L, IN, D)), (35.3, box(11., 82., 17., 31.))])
