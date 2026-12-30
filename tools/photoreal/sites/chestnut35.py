"""Gibbs Place, 35 Chestnut Street (1916): an eight-storey former doctors' building only four windows wide, covered in rough pale stucco in the 1980s.

Outline: OSM way 1567217453 (ODbL). Height: USGS LiDAR. Front and north side read by eye off a listing photograph from the air (LoopNet) and the historic district nomination; no photo pixels are used.
South and west walls are estimates.
Building frame: origin at the south end of the front, x north along Chestnut Street, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut
from scene import tube

P = [(-549.908, 379.355), (-546.008, 389.105), (-577.235, 401.148), (-581.212, 391.578)]; O = local(P, P[0], P[1]); BASE = 12.45
SU, SD, SI, WD, PN, WH, BK, MT = ('chestnut35_'+n for n in ('stucco', 'stain', 'sill', 'frame', 'panel', 'white', 'side', 'rail'))
TINT = {SU: 'aaa594', SD: '7b776c', SI: 'c3bfb0', WD: '8a5a2b', PN: '5f3c26', WH: 'd8d7d1', BK: 'a99b87', MT: '3b3d3f'}
PAINT = {SU: ('pale', [1.08, 1.06, .98], .95, 1), SD: ('pale', [.8, .78, .71], .95, 1), BK: ('pale', [1.08, .97, .83], .95, 1)}
ROUGH = {WD: .6, PN: .7, WH: .5, SI: .8, MT: .5}
L = O[1][0]; D = math.dist(P[1], P[2]); G = -.6; H = 31.; FL = [(4.7, 7.0)]+[(8.45+i*3.77, 10.7+i*3.77) for i in range(5)]; XS = (1.95, 4.15, 6.35, 8.55)


def window(w, a, b, lo, hi, d=-.22, sill=True):
    m = hi-(hi-lo)*.27; w.box(a, b, m, hi, d-.06, d, PN, 'f', **K); lights(w, a, b, lo, m, d, WD, WD, 2, None, 2.2, .06); w.box(a, b, m-.04, m+.04, d-.05, d+.03, WD, 'ftb', dens=.12)
    if sill: w.box(a-.08, b+.08, lo-.12, lo, 0, .09, SI, 'flrtb', dens=.15)


def build(s):
    w = edge(s, O[0], O[1], 1); ops = [(x-.54, x+.54, lo, hi) for x in XS for lo, hi in FL]; top = [(1.+i*(L-2.)/6+.42, 1.+(i+1)*(L-2.)/6-.42, 27.55, 29.75) for i in range(6)]
    cut(w, 0, L, 3.7, 27., ops, SU, .3); cut(w, 0, L, 27., H, top, SU, .3, .1); w.flat(0, L, 27., 0, .1, SD, False, **K); w.box(0, L, 26.82, 27., 0, .05, SD, 'fb', **K); [window(w, *o) for o in ops]; [window(w, *o, -.14, False) for o in top]; [w.box(0, L, z-.015, z+.015, 0, .006, SD, 'f', dens=.12) for z in [hi+.95 for _, hi in FL[:-1]]]
    # street floor: recessed door under a round hood, white shopfront
    a, b = .55, 2.35; cut(w, 0, L, G, 3.7, [(a, b, G+.02, 2.75), (3.0, L-.45, .3, 2.75)], SU, .5); w.face(a, b, G+.02, 2.75, -1.2, SD, **K); [w.side(u, G, 2.75, -1.2, -.5, SU, g, **K) for u, g in ((a, True), (b, False))]; w.flat(a, b, 2.75, -1.2, -.5, SU, False, **K); w.flat(a, b, G+.03, -1.2, 0, SD, True, **K); lights(w, a+.35, b-.35, .02, 2.3, -1.1, WH, WH, 1, .75, 2., .1)
    c = (a+b)/2; n = 10; [w.s.quad([w.pt(c+1.1*math.cos(p), z0, .75*math.sin(p)), w.pt(c+1.1*math.cos(q), z0, .75*math.sin(q)), w.pt(c+1.1*math.cos(q), z1, .75*math.sin(q)), w.pt(c+1.1*math.cos(p), z1, .75*math.sin(p))][::-1], WH, **K) for p, q in [(math.pi*i/n, math.pi*(i+1)/n) for i in range(n)] for z0, z1 in ((2.85, 3.15),)]
    for z, u in ((3.15, True), (2.85, False)):
        for i in range(n): p, q = math.pi*i/n, math.pi*(i+1)/n; t = [w.pt(c, z, 0), w.pt(c+1.1*math.cos(p), z, .75*math.sin(p)), w.pt(c+1.1*math.cos(q), z, .75*math.sin(q))]; t = t if (t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]) > 0 else [t[0], t[2], t[1]]; t = t if u else [t[0], t[2], t[1]]; s.quad([*t, t[2]], WH, **K)
    l, r = 3.0, L-.45; e = (r-l)/3; [w.box(l+i*e-.12 if i else l, l+i*e+.12 if i < 3 else r, .3, 2.75, -.5, -.1, WH, 'flr', **K) for i in range(4)]; w.box(l, r, 2.5, 2.75, -.5, -.08, WH, 'fb', **K); [lights(w, l+i*e+.12, l+(i+1)*e-.12, .3 if i != 1 else .05, 2.5, -.35, WH, WH, 2, None, 3., .06) for i in range(3)]; w.box(l+e, l+2*e, .02, .3, -.4, -.3, WH, 'f', **K)
    w.box(0, L, H-.02, H+.1, -.35, .14, SI, 'flrtb', **K); [w.box(u-.02, u+.02, H+.1, H+1.05, -.2, -.16, MT, 'flrb', dens=.12) for u in [i*L/9+.02 for i in range(10)]]; [w.box(0, L, z, z+.04, -.2, -.16, MT, 'flrtb', dens=.12) for z in (H+.55, H+1.02)]
    # north side: blank front part, a light well, the back part
    x = edge(s, O[1], O[2], 20); k0, k1, dp = 11., 24., -1.8; x.face(0, k0, G, H, 0, BK, **Q); x.face(k1, D, G, H, 0, BK, **Q); x.side(k0, 10.5, H, dp, 0, BK, True, **Q); x.side(k1, 10.5, H, dp, 0, BK, False, **Q); x.face(k0, k1, G, 10.5, 0, BK, **Q); x.flat(k0, k1, 10.5, dp, 0, SD, True, **K); wl = [(u, u+1.5, 12.2+j*3.77-.0, 14.3+j*3.77) for u in (12.2, 15.2, 18.2, 21.2) for j in range(5)]; q = [x.pt(k0, 0, dp)[:2], x.pt(k1, 0, dp)[:2]]; y = edge(s, q[0], q[1], 25); cut(y, 0, k1-k0, 10.5, H, [(p-k0, r-k0, lo, hi) for p, r, lo, hi in wl], SU, .2); [window(y, p-k0, r-k0, lo, hi, -.12) for p, r, lo, hi in wl]
    for a, b in ((O[2], O[3]), (O[3], O[0])): x = edge(s, a, b, 40); l = math.dist(a, b); x.face(0, l, G, H, 0, BK, **Q); a is O[2] and [lights(x, c-.55, c+.55, lo, hi, .08, WD, WD, 2, .7, 2., .06) for c in (2.3, 5.2, 8.2) for lo, hi in FL]
    [edge(s, a, b, 45).box(0, math.dist(a, b), H-.05, H+.08, -.3, .05, SI, 'ftb', **K) for a, b in ((O[1], O[2]), (O[2], O[3]), (O[3], O[0]))]; flat_roof(s, O, H-.1); r = [(2.5, 14.), (7.5, 14.), (7.5, 20.), (2.5, 20.)]; [edge(s, r[i], r[(i+1) % 4], 50).face(0, math.dist(r[i], r[(i+1) % 4]), H-.1, H+2.6, 0, BK, **Q) for i in range(4)]; flat_roof(s, r, H+2.6)


SITE = dict(id='osm-way-1567217453', name='Gibbs Place, 35 Chestnut Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=35, solids=[(H, O)])
