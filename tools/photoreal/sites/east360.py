"""360 East Avenue: three storeys of dark red brick piers with cream metal window walls between them, and black awnings on the street floor.

Outline: OSM way 127291696 (ODbL). Height: USGS LiDAR. The front was read by eye off one straight-on photograph taken from the building across the street (a Crexi listing); no photo pixels are used. Its western edge is cut off there and mirrors the eastern one. Sides and back are estimates.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning

P = [(96.577, 250.763), (114.867, 242.959), (117.356, 249.463), (135.302, 299.109), (117.69, 305.936)]; O = local(P, P[0], P[1]); BASE = 8.95
B, CR, CP, FR, AW, BK, ST = ('east360_'+n for n in ('brick', 'cream', 'coping', 'frame', 'awning', 'band', 'stone'))
TINT = {B: '4e2620', CR: 'b9b29c', CP: 'a59c88', FR: '17181a', AW: '141416', BK: '1a1b1d', ST: 'a09784'}
PAINT = {B: ('common', 4.3, .72, .7), CR: ('pale', [1.13, 1.1, .98], .7, .7), CP: ('pale', [1.02, .97, .87], .85, 1), ST: ('pale', [.98, .94, .85], .88, 1)}
ROUGH = {FR: .35, AW: .85, BK: .6}
L = O[1][0]; H = 13.6; G = -.5; Z2, ZC = 4.55, 11.4
BAYS = [(1.2, 7.35, 6), (8.5, 10.95, 3), (12.05, 18.65, 6)]


def wall(w, a, b, n):
    """Cream window wall: slim fins, a window and two pressed panels to each storey."""
    e = (b-a)/n; w.face(a, b, Z2, ZC, -.22, CR, **Q); [w.side(u, Z2, ZC, -.22, 0, B, g, **K) for u, g in ((a, True), (b, False))]
    for i in range(n+1): u = a+i*e; w.box(max(a, u-.075), min(b, u+.075), Z2, ZC, -.22, -.02, CR, 'flr', **K)
    for lo, hi in ((4.7, 6.25), (8.75, 10.2)):
        for i in range(n): p, q = a+i*e+.13, a+(i+1)*e-.13; sc.glass(w, p, q, lo, hi, -.2, 0, (p-.8, lo-.8), None, None); [w.box(*k, -.21, -.17, FR, 'f', dens=.12) for k in ((p, p+.04, lo, hi), (q-.04, q, lo, hi), (p, q, hi-.04, hi), (p, q, lo, lo+.04))]
        w.box(a, b, lo-.1, lo, -.22, -.06, CR, 'ftb', **K); w.box(a, b, hi, hi+.08, -.22, -.08, CR, 'ftb', **K)
    w.box(a, b, 7.18, 7.28, -.22, -.06, CR, 'ftb', **K)
    for i in range(n): p, q = a+i*e+.2, a+(i+1)*e-.2; w.box(p, q, 7.5, 8.4, -.22, -.19, CR, 'flrtb', dens=.12)


def build(s):
    w = edge(s, O[0], O[1], 1); u = 0
    for a, b, n in BAYS: w.face(u, a, G, ZC, 0, B, **Q); wall(w, a, b, n); u = b; w.box(a, b, 3.2, Z2, -.2, .02, BK, 'fltb', **K)
    w.face(u, L, G, ZC, 0, B, **Q); u = 0
    for a, b in ((0, 1.2), (7.35, 8.5), (10.95, 12.05), (18.65, L)): w.box(a, b, G, .42, 0, .06, ST, 'flrt', **K)
    w.face(0, L, ZC, H-.3, 0, B, **Q); w.extrude(0, L, [(0, ZC), (.08, ZC+.02), (.12, ZC+.2), (.34, ZC+.32), (.36, ZC+.5), (0, ZC+.54)], CR, 0, 0, **K); dentils(w, 0, L, ZC+.05, ZC+.16, .16, CR, .22); w.box(-.02, L+.02, H-.3, H+.04, -.35, .1, CP, 'flrtb', **K)
    # street floor
    a, b, _ = BAYS[0]; d = -.3; w.face(a, b, G, .42, -.05, ST, **K); w.flat(a, b, .42, -.4, -.05, ST, True, **K); lights(w, a, b, .42, 3.2, d, FR, FR, 5, None, 3., .09); awning(w, a-.05, b+.05, 2.25, 3.35, 1.3, [AW], .25)
    a, b, _ = BAYS[1]; w.face(a, b, G, .42, -.05, ST, **K); w.flat(a, b, .42, -.4, -.05, ST, True, **K); lights(w, a, b, .42, 3.2, d, FR, FR, 2, None, 3., .09); [w.sign(k, (a+b)/2, z, .05, x, .3) for k, z, x in (('n1', 4.25, .85), ('n2', 3.88, 1.15), ('n3', 3.5, 1.0))]
    a, b, _ = BAYS[2]; e = -1.8; w.face(a, a+.7, G, 3.2, -.02, B, **K); lights(w, a+.7, a+3.0, .05, 3.2, d, FR, FR, 2, .76, 3., .12); w.face(a+.7, a+3., G, .05, -.02, ST, **K); w.flat(a+.7, a+3., .05, d-.1, -.02, ST, True, **K); w.box(a+3.0, a+4.2, G, 3.2, d, -.02, B, 'flr', **K)
    w.flat(a+4.2, b, .05, e, 0, ST, True, **K); w.face(a+4.2, b, G, .05, 0, ST, **K); w.side(a+4.2, 0, 3.2, e, d, B, True, **K); w.side(b, 0, 3.2, e, 0, B, False, **K); lights(w, a+4.2, b, .05, 3.2, e, FR, FR, 2, .74, 3., .12); w.flat(a+4.2, b, 3.2, e, -.2, BK, False, **K); awning(w, a-.05, b+.05, 2.25, 3.35, 1.3, [AW], .25)
    for k, c in (('huther', (BAYS[0][0]+BAYS[0][1])/2), ('huther', (BAYS[2][0]+BAYS[2][1])/2)): w.sign(k, c, 2.125, 1.325, 2.3, .22)
    n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; x = edge(s, a, b, 40+i); l = math.dist(a, b); x.face(0, l, G, H-.05, 0, B, **Q); x.box(0, l, H-.1, H+.04, -.3, .05, CP, 'ftb', **K); i == 3 and [lights(x, c-1.1, c+1.1, lo, lo+1.7, .08, FR, None, 3, .5, 2., .07) for c in (3.2, 7.3, 11.4, 15.5) for lo in (1.4, 5., 9.)]
    flat_roof(s, O, H-.03); R = local([(120.5, 286.), (128., 283.2), (131., 291.), (123.5, 293.8)], P[0], P[1])
    for i in range(4): x = edge(s, R[i], R[(i+1) % 4], 60+i); x.face(0, math.dist(R[i], R[(i+1) % 4]), H-.05, 16., 0, B, **Q)
    flat_roof(s, R, 16.)


SITE = dict(id='osm-way-127291696', name='360 East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=360, solids=[(H, O)])
