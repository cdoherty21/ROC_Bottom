"""VIDA, 61 to 91 South Union Street: a row of four-storey brick houses of different colours between Savannah Street and Adventure Place (2020, CJS Architects).

Outline: OSM way 1032484984 (ODbL). The survey is older than the building: the height is four storeys scaled off the photographs. The north half of the Union Street side and the Savannah Street side are read by eye off two photographs
by the mason (Catenary Construction, 2023); no photo pixels are used. The south half follows the far end of the same photograph more loosely, and the sides toward the car park are estimates.
Building frame: origin at the south end of the long Union Street side, x north along it, y into the block, z from the sidewalk.
"""
import math
from loopblock import *

P = [(-224.2, -39.4), (-188.2, 38.8), (-214.4, 50.8), (-220.0, 38.6), (-212.0, 35.0), (-237.2, -19.8), (-242.3, -13.9), (-252.1, -22.3), (-245.9, -29.4)]; O = local(P, P[0], P[1]); BASE = 8.6
M, TINT, PAINT, ROUGH = materials('vidaunion'); F = (.85, 4.05, 7.25, 10.45); T = 13.9; L = O[1][0]


def house(w, a, b, mat, top, door=None, bal=None, n=6, under='metal', arch=None, **k):
    """Brick house: n windows in a row, a pair of them given up for a balcony or a door."""
    u = spread(a, b, n, .95)
    if bal is not None: p, q = u[bal]-.55, u[bal+1]+.55; u = u[:bal]+u[bal+2:]; strip(w, a, b, top, mat, M, F, u, [(p, q)], door=door, under=under, **k)
    else: strip(w, a, b, top, mat, M, F, u, door=door, **k)
    w.box(a+.2, b-.2, top-.75, top-.68, .0, .04, M[mat], 'ftb', **K)


def build(s):
    from sites.vidaloop import corner_slab, cutout
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], 1+i) for i in range(n)]; l = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]; w = E[0]
    # south half: dark corner with a shop, then four houses and the glass way in
    c = [0, 9.2, 17.4, 25.2, 33.4, 37.6, 41.2]; U = (4.6,)+F[1:]
    shops(w, 0, c[1], 3.2, M, door=0, mat='dark'); strip(w, 0, c[1], T+.5, 'dark', M, F[1:], [c[1]-1.2, c[1]-2.9], [(1., 4.4)], lo=3.95)
    house(w, c[1], c[2], 'red', T+.2, bal=0, n=5); house(w, c[2], c[3], 'tan', T-.1, door=(c[2]+3.3, c[2]+4.5, 'green'), n=5); house(w, c[3], c[4], 'dark', T+.3, bal=2, n=5, door=None)
    strip(w, c[4], c[5], T+.1, 'wood', M, F, [(c[4]+c[5])/2], width=1.6)
    a, b = c[5], c[6]; w.face(a, b, G, T-.9, -1.6, M['metal'], **K); w.side(a, G, T, -1.6, 0, M['wood'], True, **K); w.side(b, G, T, -1.6, 0, M['dark'], False, **K); lights(w, a+.1, b-.1, 3.5, T-1.2, -1.45, M['frame'], M['frame'], 2, None, 3., .09); [w.box(a, b, z-.3, z, -1.6, -1.4, M['metal'], 'ftb', **K) for z in F[1:]]
    lights(w, a+.5, b-.5, .9, 3.2, -1.4, M['frame'], M['frame'], 2, None, 4., .1); w.box(a-.2, b+.2, 3.25, 3.55, -1.6, .9, M['metal'], 'flrtb', **K); [w.box(a+.15, b-.15, G, .85-i*.17, -1.6, -.2+.32*i, M['base'], 'ft', **K) for i in range(6)]; w.box(a, b, T-1., T-.66, -1.7, .05, M['cope'], 'fb', **K); w.s.quad([w.pt(a, T-.9, -1.6), w.pt(b, T-.9, -1.6), w.pt(b, T-.9, -3), w.pt(a, T-.9, -3)], 'roof', **K)
    # north half, as in the photographs
    c = [c[6], 55.4, 66.4, 75.4, L]
    house(w, c[0], c[1], 'dark', T+.45, bal=1, n=8, door=(c[0]+6.1, c[0]+8.1, 'yellow'), sill=True); brow(w, c[0]+1.15, c[0]+5.5, F[2]+2.7, M['dark'])
    house(w, c[1], c[2], 'red', T+.3, n=6, door=(c[1]+4.9, c[1]+6.1, 'yellow')); house(w, c[2], c[3], 'tan', T-.1, n=5, bal=3)
    k = 3.3; strip(w, c[3], L-k, T+.2, 'red', M, F, [c[3]+1.4, L-k-1.5], width=1.5, door=None); w.box(c[3]-.2, c[3]+4.2, 3.35, 3.6, 0, 1.5, M['metal'], 'flrtb', **K)
    # wooden corner with balconies round it
    v = E[1]; strip(w, L-k, L, T-.2, 'wood', M, F[:1], [L-k/2], width=2.5); strip(v, 0, k, T-.2, 'wood', M, F[:1], [k/2], width=2.5)
    for z in F[1:]: cutout(w, L-k+.4, L-.25, z, M); cutout(v, .25, k-.4, z, M); corner_slab(s, w, v, L, k, z, 1.45, M, 'green' if z == F[2] else 'wood')
    slats(w, L-k-.2, L+1.7, F[3]+2.9, M, 1.85); slats(v, -1.7, k+.2, F[3]+2.9, M, 1.85)
    # Savannah Street
    R = l[1]; q = [k, 11.2, 17.2, R]; strip(v, q[0], q[1], T+.2, 'red', M, F, spread(q[0], q[1], 3, 1.3)); strip(v, q[1], q[2], T-.2, 'wood', M, F, [], [(q[1]+.5, q[2]-.5)], screen=True); strip(v, q[2], R, T+.1, 'dark', M, F, [q[2]+1.3, q[2]+3.1, q[2]+4.9], [(R-3.9, R-.3)], screen=True)
    # car park side and the low south wing on Adventure Place
    for i in (2, 3): strip(E[i], 0, l[i], T, 'slate', M, F, spread(0, l[i], 3, 1.5))
    rear(E[4], l[4], T+.2, M, F, ('slate', 'red', 'tan', 'dark')); [strip(E[i], 0, l[i], T, 'metal', M, F, spread(0, l[i], max(1, int(l[i]/2.6)), 1.4)) for i in (5, 6)]
    shops(E[7], 0, l[7], 3.2, M); strip(E[7], 0, l[7], T+.1, 'metal', M, F[1:], spread(0, l[7], 3, 1.5), lo=3.95); R = l[8]; shops(E[8], 0, R, 3.2, M, door=2); strip(E[8], 0, 12., T+.1, 'metal', M, F[1:], [1.4, 10.6], [(3., 6.2)], lo=3.95, under='green'); strip(E[8], 12., R, T+.5, 'dark', M, F[1:], spread(12., R, 5, 1.3), lo=3.95)
    r = T-.65; flat_roof(s, O, r); units(s, O, r, M)


def brow(w, a, b, z, mat):
    """Raised round brick band over the top balconies."""
    m, r = (a+b)/2, (b-a)/2; N = 16; p = [(m-r*math.cos(math.pi*i/N), z+1.7*math.sin(math.pi*i/N)) for i in range(N+1)]; f = lambda x, y: (m+(x-m)*.9, z+(y-z)*.88)
    for (u, y), (v, q) in zip(p, p[1:]): i, j = f(u, y), f(v, q); w.s.quad([w.pt(*i, .07), w.pt(*j, .07), w.pt(v, q, .07), w.pt(u, y, .07)], mat, **K); w.s.quad([w.pt(*i, 0), w.pt(*j, 0), w.pt(*j, .07), w.pt(*i, .07)], M['metal'], **K)
    [w.box(x, x+.2, F[1]-.3, z, 0, .07, mat, 'flr', **K) for x in (a, b-.2)]


SITE = dict(id='osm-way-1032484984', name='VIDA, South Union Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=61, solids=[(T, O)])
