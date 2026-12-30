"""University Place, 328 East Main Street: long red-brick front over two storeys of polished granite, beside the old savings bank.

Outline: OSM way 290746863 (ODbL). Heights: USGS LiDAR (front 22 m, rear 11 m). The west third of the Main Street front read by eye off Warren LeMay's photograph of April 2024 (Wikimedia Commons,
CC BY-SA 2.0), the entrance and awnings off a listing photograph; no photo pixels are used. The rest of the front repeats the same bays; the east end, the rear and the shop fronts are estimates.
Building frame: origin at the west end of the Main Street front, x along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning

P = [(-647.678, 554.603), (-567.897, 576.856), (-561.433, 592.885), (-616.357, 614.904), (-619.329, 607.537), (-617, 598.171), (-621.896, 596.967), (-620.276, 590.436), (-626.886, 588.807), (-625.882, 584.741), (-630.72, 583.557), (-629.303, 577.832), (-639.514, 575.315)]; O = local(P, P[0], P[1]); BASE = 12.55
B, GR, ST, FR, AW, IR = ('unplace_'+n for n in ('brick', 'granite', 'stone', 'frame', 'awning', 'iron'))
TINT = {B: '6b443a', GR: '5f3d37', ST: 'b0a68e', FR: '3a3a3a', AW: '161c40', IR: '1f2022'}
PAINT = {B: ('common', 4.3, .9, 1), ST: ('pale', [1.4, 1.3, 1.06], .85, 1), GR: ('pale', [.68, .42, .37], .35, .45)}
ROUGH = {FR: .5, AW: .85, IR: .5}
ROW = ((9.6, 12.2), (13.1, 15.8), (16.8, 19.35)); TOP = 21.9; D = 17.5; X2 = 88.4


def front(w, L, n, shops=True):
    e = L/n; C = [(i+.5)*e for i in range(n)]; W = [c+k*1.95 for c in C for k in (-1, 0, 1)]
    for z0, z1, (lo, hi) in ((9.25, 12.65, ROW[0]), (12.65, 16.3, ROW[1]), (16.3, 19.6, ROW[2])):
        cells(w, 0, L, z0, z1, B, [(x, .74, lo, hi, 0) for x in W], 0, .28)
        for x in W: sc.sash(w, x-.74, x+.74, lo, hi, -.16, (x-1.6, lo-.8), True, float(sc.rng.choice([0, .3, .5, .7])), None, .07, FR)
        for c in C: w.box(c-2.75, c+2.75, lo-.16, lo, -.04, .09, ST, 'flrtb', **K)
    for i in range(n+1):
        for g in (-1, 1):
            c = i*e+g*.28
            if .2 < c < L-.2: w.box(c-.2, c+.2, 9.25, 19.6, 0, .12, B, 'flr', **K)
    for c in C: [w.box(c+g*.975-.12, c+g*.975+.12, 9.25, 19.6, 0, .07, B, 'flr', **K) for g in (-1, 1)]
    w.box(0, L, 9.0, 9.25, -.02, .2, ST, 'flrtb', **K); w.box(0, L, 19.6, 20.5, 0, .12, ST, 'flrb', **K); w.box(0, L, 20.5, 20.75, 0, .42, ST, 'flrtb', **K); w.face(0, L, 20.75, TOP, -.25, B, **Q); w.box(0, L, TOP, TOP+.14, -.6, -.15, ST, 'flrtb', **K)
    cells(w, 0, L, 4.6, 9.0, GR, [(c, 1.15, 5.3, 8.1, 0) for c in C], 0, .3); [lights(w, c-1.15, c+1.15, 5.3, 8.1, -.2, FR, None, 2, .45, 1.6, .07) for c in C]
    it = [(c, e/2-.75, .7, 3.7, 0) for c in C]; cells(w, 0, L, -1.4, 4.6, GR, it, 0, .35)
    for i, (c, h, lo, hi, _) in enumerate(it): lights(w, c-h, c+h, lo, hi, -.25, IR, None, 3, None, 2., .09)
    w.box(0, L, 4.45, 4.62, 0, .08, GR, 'flrtb', **K)


def build(s):
    n = len(O); L = O[1][0]; w = edge(s, O[0], O[1], 0); front(w, L, 13)
    e = L/13; c = 3.5*e; w.box(c-1.5, c+1.5, 0, 3.6, -.1, .06, IR, 'flrt', **K); lights(w, c-1.35, c+1.35, .05, 3.5, .08, IR, None, 2, .72, 1.5, .1); awning(w, c-2., c+2., 3.1, 4.9, 2.6, [AW], .6); w.sign('name', c, 2.83, 2.615, 3.6, .42)
    for i in (4, 5, 6, 8, 9): awning(w, (i+.5)*e-2.2, (i+.5)*e+2.2, 3.2, 4.3, 1.1, [AW], .25)
    w = edge(s, O[1], O[2], 3); l = math.dist(O[1], O[2]); front(w, l, 3)
    w = edge(s, O[2], (X2, D), 6); w.face(0, math.dist(O[2], (X2, D)), -1.4, TOP, 0, B, **Q); w = edge(s, (X2, D), (O[12][0], D), 5); m = X2-O[12][0]; cells(w, 0, m, 10.5, 14.2, B, [((i+.5)*m/12, .8, 11.4, 13.4, 0) for i in range(12)], 0, .2); cells(w, 0, m, 14.2, TOP, B, [((i+.5)*m/12, .8, 15.4, 17.4, 0) for i in range(12)], 0, .2); [sc.sash(w, (i+.5)*m/12-.8, (i+.5)*m/12+.8, z, z+2., -.12, ((i+.5)*m/12-1.6, z-.8), True, .3, None, .07, FR) for i in range(12) for z in (11.4, 15.4)]
    for i in range(2, n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, i); l = math.dist(a, b); z = TOP if i == n-1 else 10.8
        k = int(l/5)
        if k and i in (2,): cells(w, 0, l, -1.4, z, B, [((j+.5)*l/k, .9, 5.6, 7.8, 0) for j in range(k)], 0, .2); [lights(w, (j+.5)*l/k-.9, (j+.5)*l/k+.9, 5.6, 7.8, -.12, FR, None, 2, .5, 1.5, .07) for j in range(k)]
        else: w.face(0, l, -1.4, z, 0, B, **Q)
        w.box(0, l, z, z+.16, -.35, .06, ST, 'flrtb', **K)
    flat_roof(s, [O[0], O[1], O[2], (X2, D), (O[12][0], D)], TOP-.3, 'roof'); flat_roof(s, [(O[12][0], D-.2), (X2, D-.2), *O[3:13]], 10.8, 'roof')


SITE = dict(id='osm-way-290746863', name='University Place', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=328, solids=[(TOP, [O[0], O[1], O[2], (X2, D), (O[12][0], D)]), (10.8, O)])
if __name__ == '__main__': print(O)
