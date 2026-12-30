"""Chick'n Out, 37 Charlotte Street: a one-storey stucco shop painted black with a red edge, stepped parapet and a patio of red umbrellas on the sidewalk.

Outline: OSM way 380300568 (ODbL). Height: USGS LiDAR; white roof from the State's aerial photograph. The front is read by eye off one photograph of 2024 or later that shows the middle and the west end;
the east end mirrors it and is an estimate, like the sides and the back. The restaurant's chicken is left out: plain lettering only. No photo pixels are used.
Building frame: origin at the east end of the front, x west along Charlotte Street, y into the building, z from the sidewalk."""
import math
import scene as sc
import streetlife as sl
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut, door

P = [(-158.684, 553.882), (-172.56, 560.171), (-184.882, 530.505), (-171.261, 524.913)]; O = local(P, P[0], P[1]); BASE = 7.85
ST, RD, FR, DK, UM, SG = ('chicknout_'+n for n in ('stucco', 'red', 'frame', 'dark', 'umbrella', 'sconce'))
TINT = {'chicknout_pot': '9a5a3c', ST: '33363d', RD: '9c2420', FR: '1b1c1f', DK: '131416', UM: 'a5301f', SG: 'c9c8c0'}
PAINT = {ST: ('pale', [.118, .124, .145], .9, .45)}
ROUGH = {RD: .5, FR: .45, SG: .4, UM: .85}
L = O[1][0]; G = -.7; Z0, Z1, ZP = 4.75, 5.15, 5.5; M = L/2; S0 = 3.25


def front(s):
    w = edge(s, O[0], O[1], 1); f = .12; dr = (M-1.05, M+1.05, f, 2.75); wn = [(M-4.6, M-2.55, 1.25, 2.75), (M+2.9, M+4.3, 1.25, 2.75)]; cut(w, 0, L, G, Z0, [dr]+wn, ST, .3)
    for a, b, lo, hi in wn:
        lights(w, a, b, lo, hi, -.18, FR, FR, 1, .62, 2., .07); [w.box(*q, 0, .07, ST, 'flrtb', **K) for q in ((a-.24, a, lo-.24, hi+.1), (b, b+.24, lo-.24, hi+.1), (a, b, lo-.24, lo))]
        [w.box(a+.09, b-.09, lo+.12+i*.085, lo+.15+i*.085, -.2, -.17, SG, 'f', dens=.2) for i in range(9)]                       # blinds in the lower light
    for a, b in ((.75, wn[0][0]-.24), (wn[0][1]+.24, dr[0]), (dr[1], wn[1][0]-.24), (wn[1][1]+.24, L-.75)): w.box(a, b, 1.55, 1.72, 0, .06, ST, 'flrtb', **K)
    # doorway: recess with a dark pair of doors
    w.box(M-1.2, M-1.05, f, 2.9, 0, .06, ST, 'flrt', **K); w.box(M+1.05, M+1.2, f, 2.9, 0, .06, ST, 'flrt', **K); w.face(M-1.05, M+1.05, f, 2.75, -.9, DK, **K); [w.side(M+g*1.05, f, 2.75, -.9, -.3, ST, g < 0, **K) for g in (-1, 1)]; w.flat(M-1.05, M+1.05, 2.75, -.9, -.3, ST, False, **K); w.flat(M-1.05, M+1.05, f, -.9, .0, 'concrete', True, **K)
    [door(w, a, b, f, 2.3, FR, -.82, .4) for a, b in ((M-.95, M-.02), (M+.02, M+.95))]; w.box(M-1.2, M+1.2, G, f, 0, .35, 'concrete', 'flrt', **K); w.box(M-.98, M-.86, 1.5, 2.35, -.28, -.2, RD, 'flrtb', **K); w.sign('open', M-.92, 1.92, -.18, .11, .7)
    w.sign('name', M-.1, 3.62, .1, 3.7, .52); w.box(M-2.05, M+1.85, 3.32, 3.36, 0, .08, FR, 'ftb', **K)
    for u in (M-1.75, M+1.75): sl.lantern(w, u, 2.05, FR, SG, .42)
    # parapet: a level middle, curved shoulders, end piers
    w.box(S0, L-S0, Z0, Z0+.07, -.3, .06, RD, 'flrtb', **K)
    for g in (0, 1):
        X = lambda u: u if g == 0 else L-u; n = 6; c = [(S0-.55+.55*i/n, Z1-(Z1-Z0)*(1-math.cos(math.pi/2*i/n))) for i in range(n+1)]
        a, b = sorted((X(.55), X(S0-.55))); w.box(a, b, Z0, Z1, -.3, 0, ST, 'flr', **K); w.box(a, b, Z1, Z1+.07, -.3, .06, RD, 'flrtb', **K)
        for (u0, z0), (u1, z1) in zip(c, c[1:]): a, b = sorted((X(u0), X(u1))); w.box(a, b, Z0, (z0+z1)/2, -.3, 0, ST, 'flr', **K); w.box(a, b, (z0+z1)/2, (z0+z1)/2+.07, -.3, .06, RD, 'flrtb', **K)
        a, b = sorted((X(0), X(.55))); w.box(a, b, G, ZP, -.35, .12, ST, 'flrt', **K); w.box(a-.03, b+.03, ZP, ZP+.08, -.38, .15, FR, 'flrtb', **K); w.box(a+.12, b-.12, .6, ZP-.3, .12, .16, ST, 'flrtb', **K)
    p, q = w.pt(L, 0, -.3), w.pt(0, 0, -.3); e = edge(s, tuple(p[:2]), tuple(q[:2])); e.face(0, L, 4.1, Z0+.07, 0, ST, **K); [e.face(a, b, Z0, Z1+.07, 0, ST, **K) for a, b in ((0, S0-.3), (L-S0+.3, L))]
    # patio
    for i, u in enumerate((M-5.2, M-2.2, M+2.5, M+5.1)):
        p = w.pt(u, 0, 2.15); sl.table(s, *p[:2], .0, 1.15, .8, 'black', 4); sl.umbrella(s, *p[:2], .0, 1.45, UM)
    for u, k in ((M-1.55, 5), (M+1.55, 8)): p = w.pt(u, 0, .75); sl.conifer(s, *p[:2], 0, 'chicknout_pot', sl.GREEN, k)
    U = [M-6.9+i*2.3 for i in range(3)]+[M+1.6+i*2.3 for i in range(3)]
    for i, u in enumerate(U):
        lathe(s, (*w.pt(u, 0, 3.45)[:2], 0), [(.17, 0), (.17, .03), (.035, .05), (.035, .95), (.045, 1.02), (0, 1.03)], 'black', 10, .2)
        if i not in (2, 5): w.box(u, U[i+1], .86, .92, 3.44, 3.46, FR, 'fb', **K); edge(s, tuple(w.pt(U[i+1], 0, 3.44)[:2]), tuple(w.pt(u, 0, 3.44)[:2])).face(0, U[i+1]-u, .86, .92, 0, FR, **K)


def build(s):
    front(s); H = 4.55
    for i in (1, 2, 3):
        w = edge(s, O[i], O[(i+1) % 4], 20*i); l = math.dist(O[i], O[(i+1) % 4])
        if i == 1: o = [(u-.6, u+.6, 2.2, 3.1) for u in (8., 15., 22.)]; cut(w, 0, l, G, H, o, ST, .2); [lights(w, *q, -.12, FR, FR, 2, None, 2., .06) for q in o]
        elif i == 2: o = [(5.2, 6.2, 0, 2.15), (8.5, 11.2, 0, 2.7)]; cut(w, 0, l, G, H, o, ST, .2); door(w, 5.25, 6.15, 0, 2.12, FR, -.12, .9); w.face(8.5, 11.2, 0, 2.7, -.15, FR, **K); [w.box(8.5, 11.2, z, z+.03, -.15, -.12, ST, 'fb', **K) for z in (.55, 1.1, 1.65, 2.2)]; p = w.pt(2.4, 0, .9); sl.bin_(s, *p[:2], 0, 'dkgreen', 1.5, 1.3, 'black')
        else: w.face(0, l, G, H, 0, ST, **Q)
        w.box(-.02, l+.02, H, H+.08, -.3, .05, FR, 'flrtb', **K); p, q = w.pt(l, 0, -.3), w.pt(0, 0, -.3); edge(s, tuple(p[:2]), tuple(q[:2])).face(0, l, 4.1, H+.08, 0, ST, **K)
    flat_roof(s, O, 4.2)


SITE = dict(id='osm-way-380300568', name="Chick'n Out, 37 Charlotte Street", origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=37, solids=[(4.75, O)])
