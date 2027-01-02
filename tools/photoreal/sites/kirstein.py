"""Kirstein Building, 25 Bittner Street at Andrews Street: wedge-shaped orange brick factory of 1906 with a cut corner, flat piers, a toothed cornice and two roof stacks.

Outline: OSM way 127291720 (ODbL). Height: USGS LiDAR (24.8 m, stair head 28.6 m). Both street fronts and the corner are read by eye off three photographs (Wikimedia Commons and the owner's listing); no photo pixels are used.
Roof follows the aerial photograph, looked at only. The parking-lot side is an estimate.
Building frame: origin at the cut corner, x north-west along Bittner Street, y into the block, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import lofts as F

P = [(-969.2, 813.9), (-1007.2, 843.4), (-1011.4, 838.3), (-1001.9, 812.9), (-1006.6, 811.9), (-1004.9, 801.5), (-969.8, 810.9)]; O = local(P, P[0], P[1]); BASE = 9.6
B, ST, DK, PL, CO, GN, SB, NM = ('kirstein_'+n for n in ('brick', 'stone', 'frame', 'plinth', 'cornice', 'awning', 'back', 'nameplate'))
TINT = {B: 'b0683f', ST: '86705c', DK: '26282a', PL: '7a4a3c', CO: 'b3ad9e', GN: '17564a', SB: '96583c', NM: 'a8917a'}
PAINT = {B: ('common', [1.44, .88, .56], .88, 1), SB: ('common', [1.24, .78, .56], .9, 1), PL: ('pale', [.74, .44, .36], .9, 1), ST: ('pale', [.86, .74, .62], .9, 1)}
ROUGH = {DK: .45, GN: .85, CO: .6}
PAVE = 4; G, TOP = -1.4, 24.8; UP = [(9.0+k*3.5, 9.7+k*3.5, 11.9+k*3.5, 12.5+k*3.5) for k in range(3)]


def front(w, l, bays, pil, doors=(), glass=(), m=(1, 1)):
    """bays = (centre, half width, lights) on every upper floor; pil = flat piers; doors, glass = street level openings."""
    hs = sorted({h for _, h, _ in bays})
    def floor(z0, lo, hi, z1, mat=B):
        F.cells(w, 0, l, z0, z1, mat, [(c, h, lo, hi, 0) for c, h, _ in bays], 0, .3)
        for c, h, n in bays: F.win(w, c, h, lo, hi, 0, n, DK, 0, .3); w.box(c-h-.1, c+h+.1, lo-.18, lo, 0, .09, ST, 'flrt', **K); w.box(c-h, c+h, hi, hi+.22, -.05, .03, DK, 'fb', **K)
    O_ = sorted([(c, h, .1 if k else .35, 3.7) for c, h, k in glass]+[(c, h, .06, 3.7) for c, h in doors]); w.face(0, l, G, .06, 0, PL, **Q); x = 0
    for c, h, lo, hi in O_:
        w.face(x, c-h, .06, 5.0, 0, B, **Q); w.face(c-h, c+h, hi, 5.0, 0, B, **Q); w.face(c-h, c+h, .06, lo, 0, PL, **K); x = c+h; w.side(c-h, lo, hi, -.35, 0, B, True, **K); w.side(c+h, lo, hi, -.35, 0, B, False, **K); w.flat(c-h, c+h, hi, -.35, 0, B, False, **K); w.flat(c-h, c+h, lo, -.35, 0, PL, True, **K)
        lights(w, c-h, c+h, lo, hi, -.24, DK, None, max(1, round(2*h/1.2)), .74, 3., .08)
    w.face(x, l, .06, 5.0, 0, B, **Q); edges = [0]+[v for c, h, _, _ in O_ for v in (c-h, c+h)]+[l]
    for a, b in zip(edges[::2], edges[1::2]):                                                                                  # banded brick piers on a red stone foot
        if b-a < .5: continue
        w.box(a+.04, b-.04, G, 1.05, 0, .12, PL, 'flrt', **K); [w.box(a+.04, b-.04, 1.1+i*.54, 1.1+i*.54+.46, 0, .07, B, 'flrtb', dens=.06) for i in range(7)]
    F.belt(w, 0, l, 5.0, .22, .14, ST); floor(5.2, 5.7, 8.0, 8.35); [w.box(u-h, u+h, 5.3+i*.5, 5.3+i*.5+.42, 0, .07, B, 'flrtb', dens=.06) for u, h in pil for i in range(6)]
    F.dentils(w, 0, l, 8.3, B, .36, .2, .12); F.belt(w, 0, l, 8.5, .3, .24, ST); w.face(0, l, 8.35, 9.0, 0, B, **Q)
    for f in UP: floor(*f)
    for u, h in pil: w.box(u-h, u+h, 8.8, 19.1, 0, .14, B, 'flrt', **K); w.box(u-h-.08, u+h+.08, 18.5, 18.72, 0, .2, B, 'flrtb', **K); w.box(u-h-.14, u+h+.14, 18.95, 19.3, 0, .24, B, 'flrtb', **K); w.box(u-h-.06, u+h+.06, 8.8, 9.15, 0, .2, ST, 'flrt', **K); [w.box(u+g*h*.5-.11, u+g*h*.5+.11, 20.7, 22.6, 0, .09, B, 'flrtb', dens=.06) for g in (-1, 1)]
    F.belt(w, 0, l, 19.35, .3, .2, ST); w.face(0, l, 19.5, 19.9, 0, B, **Q); floor(19.9, 20.0, 22.1, 22.6); n = max(1, round(l/.95)); e = l/n
    F.belt(w, 0, l, 22.75, .14, .1, B); [w.box((i+.28)*e, (i+.72)*e, 22.95, 23.5, 0, .2, B, 'flrb', dens=.06) for i in range(n)]; w.box(0, l, 23.5, 23.75, 0, .26, B, 'flrtb', **K); w.face(0, l, 22.6, TOP-.6, 0, B, **Q); w.extrude(0, l, [(.02, 23.95), (.3, 24.0), (.42, 24.3), (.62, 24.45), (.62, TOP), (-.4, TOP)], CO, *m, **K); m[0] or w.side(0, 23.95, TOP, 0, .62, CO, False, **K); m[1] or w.side(l, 23.95, TOP, 0, .62, CO, True, **K)


def build(s):
    w = edge(s, O[0], O[1], 1); l = O[1][0]; b = [(2.7, 1.25, 2), (8.3, 2.25, 3), (14.6, 2.25, 3), (19.5, .5, 1), (21.8, .5, 1), (25.4, .5, 1), (31.4, 1.5, 2), (37.5, 1.5, 2), (43.7, 1.5, 2)]
    front(w, l, b, [(5.45, .5), (11.45, .5), (17.7, .5), (28.1, .8), (34.4, .5), (40.6, .5), (47.2, .5)], [(14.6, 2.1), (25.4, .6)], [(2.7, 1.25, 1), (8.3, 2.3, 0), (19.5, .5, 0), (21.8, .5, 0), (31.4, 1.4, 1), (37.5, 1.4, 1), (43.7, 1.4, 0)], (1, 0)); F.awning(w, 12.3, 16.9, 2.8, 4.4, 1.5, GN)
    w = edge(s, O[6], O[0], 2); l = math.dist(O[6], O[0]); c = l/2; front(w, l, [(c, .62, 1)], [], [(c, .8)]); w.box(c-.95, c+.95, 4.05, 4.85, 0, .1, NM, 'flrtb', **K); w.sign('name', c, 4.45, .12, 1.7, .66)
    w = edge(s, O[5], O[6], 3); l = math.dist(O[5], O[6]); n = 8; e = (l-1.2)/n; C = [.6+(i+.5)*e for i in range(n)]; front(w, l, [(c, 1.15, 2) for c in C], [(.6+i*e, .42) for i in range(1, n)], [(C[4], .9)], [(c, 1.15 if i not in (3, 6) else .6, i % 2) for i, c in enumerate(C) if i != 4], (0, 1))
    for i in (1, 2, 3, 4):
        v = edge(s, O[i], O[i+1], 10+i); l = math.dist(O[i], O[i+1]); fl = [(0, 1.2, 3.4, 5.2), (5.2, 5.8, 8., 9.)]+[(z0, a, b, z1) for z0, a, b, z1 in UP]+[(19.5, 20., 22.1, 22.7)]
        if l > 6: F.plain(v, l, G, TOP, SB, fl, DK, ST, 3.9, .8)
        else: v.face(0, l, G, TOP, 0, SB, **Q)
        F.coping(v, l, TOP, CO)
    F.parapet(s, O, TOP, 'roof', SB, .6); A = lambda x, y: local([(x, y)], P[0], P[1])[0]; z = TOP-.6
    for i, (x, y, m) in enumerate(((-993.3, 829.2, B), (-991.6, 824.2, SB))): x, y = A(x, y); F.box(s, x-.9, x+.9, y-2.3, y+2.3, z, TOP+4., m, DK, 60+10*i); F.box(s, x-.95, x+.95, y-2.35, y+2.35, TOP+4., TOP+4.2, ST, DK, 64+10*i)
    R = [A(*p) for p in ((-1004.6, 801.9), (-998.4, 803.6), (-1000., 808.9), (-1005.8, 808.4))]; [edge(s, R[i], R[(i+1) % 4], 90+i).face(0, math.dist(R[i], R[(i+1) % 4]), z, 28.6, 0, SB, **K) for i in range(4)]; F.flat_roof(s, R, 28.6); F.units(s, [(*A(-998, 822), 2., 1.6, 1.1), (*A(-999, 815), 2.4, 2., 1.2), (*A(-984, 816), 2., 1.6, 1.1), (*A(-981, 814), 1.6, 1.6, 1.)], z)


SITE = dict(id='osm-way-127291720', name='Kirstein Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1906, solids=[(TOP, O)])
