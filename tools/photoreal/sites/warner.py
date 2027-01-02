"""H. H. Warner Building (Warner Lofts), 72-82 St. Paul Street: cream iron and stone front of 1883 between red brick piers.

Outline: OSM way 290746124 (ODbL). Height: USGS LiDAR. The St. Paul Street front and the Pleasant Street corner read by eye off one photograph (Wikimedia Commons, 2012); no photo pixels are used.
The roof follows the aerial photograph, looked at only. The south and east walls are estimates; the gable carving is simplified.
Building frame: origin at the Pleasant Street corner, x south along St. Paul Street, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q, curve, fill, hood
from village import frame_of
import lofts as F

P = [(-1078.3, 649.1), (-1067.8, 608.3), (-1034.1, 617.2), (-1047.1, 659.2)]; O = local(P, P[0], P[1]); BASE = 9.7
B, C, CS, FR, DK, GY, RD = ('warner_'+n for n in ('brick', 'cream', 'shade', 'frame', 'dark', 'iron', 'banner'))
TINT = {B: '7c2f26', C: 'dccfae', CS: 'b9aa86', FR: 'cfc2a2', DK: '2a2c2c', GY: '5f655f', RD: 'b3261e'}
PAINT = {B: ('common', [1.0, .45, .34], .88, 1), C: ('pale', [1.42, 1.31, 1.06], .75, 1), CS: ('pale', [1.15, 1.04, .8], .8, 1)}
ROUGH = {FR: .5, DK: .45, GY: .55, RD: .8}
L, D, TOP, G = O[1][0], O[2][1], 28.6, -1.8
FL = [(5.0, 5.9, 8.3, 9.1), (9.1, 10.0, 12.4, 13.2), (13.2, 14.0, 16.3, 17.0), (17.0, 17.8, 20.1, 20.9), (20.9, 21.7, 23.9, 24.7), (24.7, 25.4, 27.2, 28.0)]


def gable(w, a, b, z, h):
    """Small stone gable with a band of arched lights under it."""
    c = (a+b)/2; w.s.quad([w.pt(a, z, .12), w.pt(b, z, .12), w.pt(c, z+h, .12), w.pt(c, z+h, .12)], C, **K); r = [w.pt(a, z, -2.4), w.pt(b, z, -2.4), w.pt(c, z+h, -2.4)]; f = [w.pt(a, z, .12), w.pt(b, z, .12), w.pt(c, z+h, .12)]
    w.s.quad([f[2], f[1], r[1], r[2]], CS, **K); w.s.quad([f[0], f[2], r[2], r[0]], CS, **K); w.s.quad([r[1], r[0], r[2], r[2]], B, **K)
    for p, q in ((f[0], f[2]), (f[2], f[1])): u = (q-p); n = w.n*.3; t = [0, 0, .34]; w.s.quad([p+n, q+n, q+n+t, p+n+t], C, **K); w.s.quad([p+t, p+n+t, q+n+t, q+t], C, **K); w.s.quad([p, q, q+n, p+n], CS, **K)
    sc.ring(w, c, z+h*.4, .28, .5, .2, .12, CS, 0, 2*math.pi, 12)


def bay(w, a, b, n=3, rich=False, door=None):
    """Seven storeys of the iron front: arched lights twice, square lights, a great arch, small arches, an attic row."""
    c = (a+b)/2; m = b-a; e = m/n; T = [a+(i+.5)*e for i in range(n)]; h = e/2-.2; N = n if rich else n+1; U = [a+(i+.5)*m/N for i in range(N)]; u = m/N/2-.2; R = m/2-.35
    F.shop(w, a, b, G, 4.9, GY, GY, door, None, CS, .55, .4); F.belt(w, a, b, 4.85, .35, .28, C)
    for z in (5.2, 9.2): F.row(w, a, b, z, z+4, C, T, h, z+.7, z+2.75, 1, 1, FR, 0, .3, CS, CS, aw=.16); F.belt(w, a, b, z+3.75, .28, .18, C); F.piers(w, [a+i*e for i in range(1, n)], .09, z+.5, z+2.8, .1, C, 0, C)
    F.row(w, a, b, 13.2, 16.7, C, U, u, 13.8, 16.2, 0, 1, FR, 0, .3, CS); F.belt(w, a, b, 16.7, .2, .12, CS)
    F.cells(w, a, b, 16.9, 20.9, C, [(c, R, 17.2, 17.3 if R > 2.9 else 17.7, 1)] if R < 3.5 else [(c, 3.4, 17.2, 17.3, 1)], 0, .4); R = min(R, 3.4); z = 17.3 if R > 2.9 else 17.7; p = curve(c, z, R, 1, 7); r = int(sc.rng.integers(0, 256)); fill(w, p, 17.2, -.36, 'glass')
    for i in range(1, len(p)): w.s.X[-i][:] = (r, 0, 0, 0)
    w.face(c-R, c+R, 17.2, z+R, -.5, DK, dens=.05)
    hood(w, curve(c, z, R-.14, 1, 7), p, -.24, -.36, FR); hood(w, curve(c, z, R+.02, 1, 7), curve(c, z, R+.36, 1, 7), .14, 0, CS)
    for i in range(1, n+1): x = c-R+2*R*i/(n+1); w.box(x-.07, x+.07, 17.2, z+math.sqrt(max(0, R*R-(x-c)**2)), -.36, -.22, FR, 'flr', dens=.1)
    w.box(c-R, c+R, z+.55, z+.68, -.36, -.24, FR, 'ftb', dens=.1)
    F.row(w, a, b, 20.9, 24.6, C, U, u, 21.5, 23.3, 1, 1, FR, 0, .3, CS, CS, aw=.13); F.dentils(w, a, b, 24.25, C, .5, .3, .2); F.belt(w, a, b, 24.55, .35, .42, C)
    A = [a+(i+.5)*m/(2*N) for i in range(2*N)]; F.row(w, a, b, 24.9, 27.4, B if not rich else C, A, m/(4*N)-.12, 25.3, 26.4, 1, 1, FR, 0, .25, CS, C, aw=.1); w.face(a, b, 27.4, TOP, 0, B if not rich else C, **Q); F.dentils(w, a, b, 27.5, C, .45, .25, .16); F.belt(w, a, b, 27.75, .35, .4, C)


def pier(w, u, h=.5, top=TOP+.9):
    w.box(u-h, u+h, G, top, 0, .3, B, 'flrt', **K); w.box(u-h-.05, u+h+.05, G, 1.2, 0, .36, CS, 'flrt', **K)
    for z in (4.85, 9.0, 13.0, 16.7, 20.8, 24.55, top-.3): w.box(u-h-.06, u+h+.06, z, z+.32, 0, .4, CS, 'flrtb', **K)


def build(s):
    w = edge(s, O[0], O[1], 1); k = .5; pav = 6.1; mid = (L-10*k-2*pav)/2; x = [k]; B0 = []
    for m in (pav, mid, mid, pav): B0.append((x[-1]+k, x[-1]+k+m)); x.append(x[-1]+2*k+m)
    for u in x: w.face(u-k, u+k, G, TOP, 0, B, **Q); pier(w, u)
    bay(w, *B0[0], 3, True, B0[0][0]+3); bay(w, *B0[3], 3, True, B0[3][0]+3)
    for i in (1, 2): a, b = B0[i]; q = (b-a)/2; bay(w, a, a+q, 3, False, a+q*.5 if i == 1 else None); bay(w, a+q, b, 3, False, None if i == 1 else a+q*1.5); w.box(a+q-.16, a+q+.16, 5.0, 27.6, 0, .24, C, 'flr', **K); w.box(a+q-.2, a+q+.2, G, 5.0, -.4, .2, GY, 'flr', **K)
    for a, b in (B0[0], B0[3]): gable(w, a, b, TOP-.1, 2.5)
    y = B0[2][0]-k; w.box(y-.03, y+.03, 9.5, 17.5, .3, 1.15, RD, 'flrtb', **K)
    w = edge(s, O[3], O[0], 2); l = math.dist(O[3], O[0]); a = l-2*k-5.6; [(w.face(u-k, u+k, G, TOP, 0, B, **Q), pier(w, u)) for u in (l-k, a)]; bay(w, a+k, l-2*k, 3, True); gable(w, a+k, l-2*k, TOP-.1, 2.3)
    a -= k; pier(w, k); m = 7; q = (a-2*k)/m; T = [2*k+(i+.5)*q for i in range(m)]; w.face(0, a, G, .9, 0, CS, **Q); F.row(w, 0, a, .9, 5., B, T, .8, 1.5, 4.1, 0, 1, DK, sill=CS, head=CS)
    for f in FL: F.row(w, 0, a, f[0], f[3], B, T, .78, f[1], f[2], 0, 1, DK, sill=CS, head=CS)
    for z in (5.0, 13.1, 20.8): F.belt(w, 0, a, z, .3, .08, CS)
    w.face(0, a, 28.0, TOP, 0, B, **Q); F.coping(w, a, TOP, C)
    for i in (1, 2): w = edge(s, O[i], O[i+1], 2+i); l = math.dist(O[i], O[i+1]); F.plain(w, l, G, TOP, B, [(0, 1.3, 3.9, 5.)]+FL, DK, CS, 3.6, .7); F.coping(w, l, TOP, CS)
    zr = TOP-.8; x0, x1, y0, y1 = 10, 31, 17, 21.5
    for R in ([(0, 0), (L, 0), (L, y0), (0, y0)], [(0, y0), (x0, y0), (x0, y1), (0, y1)], [(x1, y0), (L, y0), (L, y1), (x1, y1)], [(0, y1), (L, y1), O[2], O[3]]): F.flat_roof(s, R, zr, 'roof')
    Z = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; F.flat_roof(s, Z, 9., 'roof')
    for i in range(4): a, b = Z[(i+1) % 4], Z[i]; v = edge(s, a, b, 50+i); q = math.dist(a, b); F.plain(v, q, 9., zr+.5, B, FL[1:], DK, CS, 3.6, .6); F.coping(v, q, zr+.5, CS)
    for i in range(4): a, b = O[i], O[(i+1) % 4]; edge(s, b, a, 90+i).face(0, math.dist(a, b), zr, TOP+.05, .4, B, **K)
    F.box(s, 22, 27, 7, 12, zr, zr+3.6, B); F.units(s, [(8, 8, 2.4, 2, 1.2), (34, 10, 2, 2, 1.2), (36, 26, 3, 2, 1.4), (14, 26, 2, 2, 1.1)], zr)


SITE = dict(id='osm-way-290746124', name='H. H. Warner Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1883, solids=[(TOP, O)])
