"""The small four-storey building of VIDA at Savannah Street and Adventure Place, opposite the museum: glass shop under a flat canopy, a screen of printed metal panels above it (about 2021, CJS Architects).

Outline: OSM way 1076159019 (ODbL). The survey is older than the building: the height is four storeys, judged from one photograph by a mason (Catenary Construction, 2023) that shows only its west corner, and from its shadow in the
aerial photograph. The picture printed on the real screen is somebody's artwork and is left out: plain panels here. All other sides are estimates in the materials of its neighbours.
Building frame: origin at the north-west corner, x along the west side, y into the block, z from the sidewalk.
"""
import math
from loopblock import *
from flats import seams

P = [(-278.1, 9.5), (-273.3, -3.0), (-272.3, -2.7), (-259.7, -17.0), (-245.5, -4.6), (-259.1, 11.0), (-261.5, 10.2), (-263.3, 14.9)]; O = local(P, P[0], P[1]); BASE = 7.4
M, TINT, PAINT, ROUGH = materials('vidacube'); M['screen'] = 'vidacube_screen'; TINT[M['screen']] = '8b97a8'; ROUGH[M['screen']] = .5; F = (4.6, 7.8, 11.); T = 14.2


def screen(w, L):
    """Flat metal panels in a grid, with dark windows behind the lower rows."""
    n = max(3, round(L/1.5)); e = L/n; ops = [(i*e+.12, (i+1)*e-.12, z+.5, z+2.5) for z in F for i in range(1, n-1, 2)]
    cut(w, 0, L, 4.1, T+.3, ops, M['screen'], .22); [window(w, *o, M['frame'], -.2, 1, 0) for o in ops]; seams(w, 0, L, 4.1, T+.3, M['metal'], [i*e for i in range(1, n)], [4.1+1.7*k for k in range(1, 6)]); w.box(-.02, L+.02, T+.3, T+.42, -.35, .06, M['cope'], 'flrtb', **K)


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], 1+i) for i in range(n)]; l = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]
    for i in (7, 0, 1, 2): shops(E[i], 0, l[i], 3.35, M, door=1 if i == 0 else None, pier=6.); i in (7, 0) and E[i].box(-.9, l[i]+.9, 3.4, 3.75, 0, 2.1, M['metal'], 'flrtb', **K)
    screen(E[7], l[7]); screen(E[0], l[0]); strip(E[1], 0, l[1], T+.3, 'metal', M, F, [], lo=4.1)
    strip(E[2], 0, 9.6, T, 'tan', M, F, spread(0, 9.6, 3), lo=4.1); strip(E[2], 9.6, l[2], T+.3, 'metal', M, F, [], [(10.6, 14.)], lo=4.1); E[2].face(9.6, l[2], 4.1, F[0]+2.6, .0, M['metal'], **K) if False else None
    strip(E[3], 0, 9.4, T+.3, 'metal', M, (.95,)+F, [1.4, 7.9], [(3., 6.3)]); strip(E[3], 9.4, l[3], T, 'red', M, (.95,)+F, spread(9.4, l[3], 4)); strip(E[4], 0, l[4], T, 'red', M, (.95,)+F, spread(0, l[4], 6), [])
    [strip(E[i], 0, l[i], T, 'slate', M, (.95,)+F, spread(0, l[i], 2, 1.4) if l[i] > 4 else []) for i in (5, 6)]
    r = T-.55; flat_roof(s, O, r); units(s, O, r, M)


SITE = dict(id='osm-way-1076159019', name='VIDA, Savannah Street corner', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=40, solids=[(T, O)])
