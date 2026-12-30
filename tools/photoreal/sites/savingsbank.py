"""Rochester Savings Bank, 40 Franklin Street (1927, McKim, Mead & White with J. Foster Warner): a Byzantine banking hall in yellow Kato stone at the point of Franklin Street and Liberty Pole Way.

Outline: OSM way 127291730 (ODbL). Heights: USGS LiDAR. The corner front and both street sides measured off one straight-on photograph on Wikimedia Commons; no photo pixels are used.
Carving, medallions and the bronze scrollwork round the arch are simplified. The far bays, the west side beyond the bend and the back are estimates.
Building frame: origin at the west end of the corner front, x along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import ring, disc, tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-707.403, 615.091), (-696.143, 616.552), (-677.606, 657.796), (-698.589, 667.665), (-698.821, 682.68), (-711.363, 682.147), (-711.034, 666.574), (-719.751, 666.534), (-719.272, 633.291)]; O = local(P, P[0], P[1]); BASE = 11.85
S, GR, BZ, IR, CL, BR = ('savingsbank_'+n for n in ('stone', 'granite', 'bronze', 'iron', 'shaft', 'rear'))
TINT = {S: 'a88f5e', GR: '7a6055', BZ: '4a6a60', IR: '2b2a28', CL: '8d7766', BR: '8c7a58'}
PAINT = {S: ('stone', [1.62, 1.36, .88], .88, 1), BR: ('common', 4.2, .9, 1)}
PAVE = 10                                                               # the photograph shows sidewalk right up to the doors
ROUGH = {GR: .5, BZ: .6, IR: .5, CL: .5}
turn = lambda i: (lambda a, p, b: math.atan2((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]), (p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1])))(O[i-1], O[i % 9], O[(i+1) % 9])


def arcade(w, C, a, b, h=.44):
    """Round-headed windows of the top storey with little columns between them."""
    cells(w, a, b, 13.5, 16.75, S, [(c, h, 13.75, 15.42, 1) for c in C], 0, .3)
    for c in C: sc.glass(w, c-h, c+h, 13.75, 15.42+h, -.26, 0, (c-1.3, 13.), None, None); w.box(c-h, c+h, 13.75, 13.83, -.26, -.18, IR, 'ft', **K); hood(w, curve(c, 15.42, h), curve(c, 15.42, h+.18), .07, 0, S)
    for c, d in zip(C, C[1:]):
        if d-c < 1.7: x = (c+d)/2; tube(w.s, [w.pt(x, 13.9, .0), w.pt(x, 15.12, .0)], .13, CL, 8); w.box(x-.2, x+.2, 15.1, 15.4, -.2, .17, S, 'flrtb', **K); w.box(x-.19, x+.19, 13.74, 13.92, -.2, .16, S, 'flrt', **K)


def belts(w, L, m):
    """Granite foot, the great cornice under the top storey, the upper cornice and the pierced parapet."""
    x = lambda pts, mat: w.extrude(0, L, pts, mat, *m, **K)
    x([(0, 12.2), (.08, 12.22), (.08, 12.34), (0, 12.36)], S); x([(0, 13.0), (.12, 13.04), (.16, 13.16), (.42, 13.22), (.5, 13.4), (.46, 13.48), (0, 13.56)], S); x([(0, 16.75), (.08, 16.78), (.08, 16.98), (.24, 17.04), (.3, 17.2), (0, 17.26)], S)
    n = round(L/.36); [w.box((i+.25)*L/n, (i+.75)*L/n, 16.82, 16.95, .08, .14, S, 'flrb', dens=.2) for i in range(n)]
    w.face(0, L, 17.2, 17.42, 0, S, **K); x([(0, 17.95), (.07, 17.97), (.07, 18.12), (-.35, 18.16)], S); n = max(1, round(L/1.75)); e = L/n
    for i in range(n):
        a, b = i*e, (i+1)*e; [w.box(p, q, 17.4, 17.97, -.22, 0, S, 'flr', **K) for p, q in ((a, a+.22), (b-.22, b))]; w.face(a+.22, b-.22, 17.4, 17.97, -.16, BR, **K); k = 5; f = (b-a-.44)/k
        for j in range(k):
            for z in (17.42, 17.7): q = [w.pt(a+.22+(j+.5)*f, z, -.02), w.pt(a+.22+(j+1)*f, z+.13, -.02), w.pt(a+.22+(j+.5)*f, z+.26, -.02), w.pt(a+.22+j*f, z+.13, -.02)]; w.s.quad([q[0], q[1], q[2], q[3]], S, dens=.2)


def bay(w, a, b, narrow=False):
    """One bay of a street side: tall arched window, pair of small windows, three arched windows under the roof."""
    c = (a+b)/2; W = b-a; m = lambda h: (h, 'x')[0]
    if narrow:
        h = .72; cells(w, a, b, 1.7, 4.9, S, [(c, h, 1.75, 4.3, 0)], 0, .35); lights(w, c-h, c+h, 1.75, 4.3, -.25, IR, None, 2, .5, 1.6, .08); w.face(a, b, 4.9, 6.9, 0, S, **Q); w.box(c-.55, c+.55, 5.2, 6.3, 0, .08, BZ, 'flrtb', **K); w.box(c-.85, c+.85, 4.75, 4.95, 0, .22, S, 'flrtb', **K); cells(w, a, b, 6.9, 12.2, S, [(c, h, 7.05, 8.0, 1)], 0, .35); sc.glass(w, c-h, c+h, 7.05, 8.72, -.3, 0, (c-1.5, 6.), None, None); hood(w, curve(c, 8., h), curve(c, 8., h+.25), .07, 0, S); arcade(w, [c-.55, c+.55], a, b, .38)
    else:
        h = min(1.45, W/2-.95); cells(w, a, b, 1.7, 9.3, S, [(c, h, 1.8, 7.1, 1)], 0, .5); lights(w, c-h, c+h, 1.8, 4.6, -.42, IR, None, 3, .5, 1.8, .09); lights(w, c-h, c+h, 4.95, 7.1, -.42, IR, None, 3, .5, 1.8, .09); w.box(c-h, c+h, 4.6, 4.95, -.5, -.36, IR, 'ftb', **K); sc.glass(w, c-h, c+h, 7.1, 7.1+h, -.46, 0, (c-2., 4.9), None, None); [w.box(c+x-.04, c+x+.04, 7.1, 7.1+math.sqrt(h*h-x*x), -.46, -.36, IR, 'flr', dens=.2) for x in (-h/3, h/3)]; hood(w, curve(c, 7.1, h), curve(c, 7.1, h+.3), .09, 0, S); [w.box(c+g*(h+.15)-.17, c+g*(h+.15)+.17, 6.95, 7.12, 0, .14, S, 'flrtb', **K) for g in (-1, 1)]
        cells(w, a, b, 9.3, 12.2, S, [(c+g*.75, .56, 9.75, 11.35, 0) for g in (-1, 1)], 0, .3); [sc.sash(w, c+g*.75-.56, c+g*.75+.56, 9.75, 11.35, -.18, (c-1.5, 9.), True, 0., None, .07, IR) for g in (-1, 1)]; w.box(c-.17, c+.17, 9.75, 11.35, 0, .06, S, 'flrtb', **K); arcade(w, [c-1.36*min(1, W/5.4), c, c+1.36*min(1, W/5.4)], a, b)
        w.face(c-1.2, c+1.2, 9.5, 9.6, .03, CL, **K)
    w.face(a, b, 12.2, 13.5, 0, S, **Q)
    for u, g in ((a, 1), (b, -1)): p, q = sorted((u, u+g*.32)); w.box(p, q, 1.7, 11.5, 0, .16, S, 'flr', **K); w.box(p, q, 11.5, 12.15, 0, .26, S, 'flrtb', **K)


def side(w, L, n, first=None, m=(0, 0)):
    """first: which end holds the narrow bay beside the corner front."""
    k = 3.5 if first else 0.; e = (L-k)/n; a = k if first == 'left' else 0.
    if first: bay(w, *((0, k) if first == 'left' else (L-k, L)), True)
    for i in range(n): bay(w, a+i*e, a+(i+1)*e)
    w.extrude(0, L, [(.14, -1.5), (.14, 1.5), (.06, 1.68), (0, 1.72)], GR, *m, **K); belts(w, L, m)


def corner(w, L, m):
    """The great arch: bronze scroll band, dark glass hall window and three pairs of doors."""
    c = L/2; r = 2.3; z = 7.9; cells(w, 0, L, -1.5, 12.2, S, [(c, r+.95, -1., z, 1)], 0, .02); w.face(c-r-.95, c+r+.95, -1.5, 0, .1, GR, **K); [w.extrude(*q, [(.14, -1.5), (.14, 1.5), (.06, 1.68), (0, 1.72)], GR, *e, **K) for q, e in (((0, c-r-.95), (m[0], 0)), ((c+r+.95, L), (0, m[1])))]
    hood(w, curve(c, z, r+.2, n=12), curve(c, z, r+.95, n=12), .1, 0, BZ); [w.box(c+g*(r+.575)-.375, c+g*(r+.575)+.375, 1.35, z, 0, .1, BZ, 'flr', **K) for g in (-1, 1)]; [w.box(c+g*(r+.575)-.42, c+g*(r+.575)+.42, 0, 1.35, -.1, .2, IR, 'flrt', **K) for g in (-1, 1)]
    T = [(c-r-.575, y) for y in np.arange(1.75, z, .62)]+[(c-(r+.575)*math.cos(t), z+(r+.575)*math.sin(t)) for t in np.linspace(.0, math.pi, 17)]+[(c+r+.575, y) for y in np.arange(1.75, z, .62)]
    for i, (u, y) in enumerate(T): ring(w, u, y, .1, .25, .16, .1, BZ, n=10); disc(w, u, y, .07, .15, BZ, n=6)                                      # scrollwork, simplified to rings
    hood(w, curve(c, z, r, n=12), curve(c, z, r+.2, n=12), .04, -.55, CL); [w.box(c+g*(r+.1)-.1, c+g*(r+.1)+.1, 0, z, -.55, .04, CL, 'flr', **K) for g in (-1, 1)]
    n = 6
    for lo, hi in ((2.85, 4.5), (4.5, 6.2), (6.2, 7.9)): lights(w, c-r, c+r, lo, hi, -.42, IR, None, n, None, 3.5, .07)
    sc.glass(w, c-r, c+r, z, z+r, -.48, 0, (c-3., 2.8), None, 0); [w.box(c+x-.04, c+x+.04, z, z+math.sqrt(r*r-x*x)-.02, -.5, -.38, IR, 'flr', dens=.2) for x in np.linspace(-r, r, n+1)[1:-1]]; w.box(c-r, c+r, 2.3, 2.85, -.5, -.2, IR, 'flrtb', **K); lights(w, c-r, c+r, .05, 2.3, -.42, IR, None, 4, None, 2., .12); w.box(c-r, c+r, -.2, .05, -.6, .1, GR, 'ft', **K)
    for g in (-1, 1): u = c+g*3.02; ring(w, u, 11.1, .5, .67, .1, 0, BZ, n=24); disc(w, u, 11.1, .5, .05, BZ, n=24); [ring(w, u+.24*math.cos(t), 11.1+.24*math.sin(t), .0, .1, .09, .05, BZ, n=6) for t in np.linspace(0, 6.283, 7)[:-1]]
    w.face(0, L, 12.2, 13.5, 0, S, **Q); w.box(c-4.2, c+4.2, 12.36, 13.0, 0, .05, S, 'flrtb', **K); arcade(w, [c+1.36*(i-2.5) for i in range(6)], 0, L); belts(w, L, m); w.sign('name', c, 12.68, .07, 7.6, .42)


def build(s):
    E = [edge(s, O[i], O[(i+1) % 9], i*5) for i in range(9)]; L = [math.dist(O[i], O[(i+1) % 9]) for i in range(9)]; M = [math.tan(turn(i)/2) for i in range(9)]
    corner(E[0], L[0], (M[0], M[1])); side(E[1], L[1], 8, 'left', (M[1], 0)); side(E[8], L[8], 3, 'right', (M[8], M[0])); side(E[7], L[7], 6, None, (0, M[8]))
    for i in range(2, 7):
        w = E[i]; z = 5.3 if i in (3, 4, 5) else 18.; n = int(L[i]/4.5) if z > 6 else 0
        if n:
            for a, lo in ((-1.5, 1.6), (4.8, 5.8), (9.2, 10.), (13.4, 14.)): b = {-1.5: 4.8, 4.8: 9.2, 9.2: 13.4, 13.4: 18.}[a]; cells(w, 0, L[i], a, b, BR, [(L[i]*(j+.5)/n, .6, lo, lo+1.9, 0) for j in range(n)], 0, .2); [sc.sash(w, L[i]*(j+.5)/n-.6, L[i]*(j+.5)/n+.6, lo, lo+1.9, -.12, (L[i]*(j+.5)/n-1.5, lo-.8), True, .2, None, .07, IR) for j in range(n)]
        else: w.face(0, L[i], -1.5, z, 0, BR, **Q)
        w.box(0, L[i], z, z+.15, -.3, .06, S, 'flrtb', **K)
    main = [O[0], O[1], O[2], O[3], O[6], O[7], O[8]]; w = edge(s, O[3], O[6], 3); w.face(0, math.dist(O[3], O[6]), 5., 18., 0, BR, **Q); flat_roof(s, main, 17.6, 'roof'); flat_roof(s, [O[3], O[4], O[5], O[6]], 5.2, 'roof')
    from deco import prism; prism(s, [(17., 33.), (26., 27.5), (31., 35.5), (22., 41.)], 17.5, 22.6, BR, .3, 'roof')


SITE = dict(id='osm-way-127291730', name='Rochester Savings Bank', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1927, solids=[(18.1, [O[0], O[1], O[2], O[3], O[6], O[7], O[8]]), (5.3, [O[3], O[4], O[5], O[6]])])
