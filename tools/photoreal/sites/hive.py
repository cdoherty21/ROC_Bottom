"""151-169 St. Paul Street, the Hive lofts: red brick clothing works, three painted fronts in grey, yellow and blue, and a Romanesque block with great stone arches.

Outline: OSM way 136629778 (ODbL), which holds all of them. Heights: USGS LiDAR. The street front read by eye off two listing photographs; no photo pixels are used.
Where one front ends and the next begins follows the roofs on the aerial photograph, looked at only. The upper storeys of the red south part, the back toward the river and both end walls are estimates.
Building frame: origin at the south end of the St. Paul Street front, x north along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q, curve, hood
from village import frame_of, lights
import lofts as F

P = [(-1133.6, 767.8), (-1140.6, 836.8), (-1167.3, 828.0), (-1161.0, 759.5)]; O = local(P, P[0], P[1]); BASE = 7.3
B, GR, YE, BU, RS, TR, DK, CO, RB, SB, OR = ('hive_'+n for n in ('brick', 'grey', 'yellow', 'blue', 'rock', 'terra', 'dark', 'cornice', 'roman', 'side', 'orange'))
TINT = {B: '8a3f30', GR: '8b979b', YE: 'e3c23a', BU: '3f78c8', RS: '8d6658', TR: '7c4535', DK: '1f2123', CO: 'b0905a', RB: '8e4433', SB: '7c5244', OR: '8a4a30'}
PAINT = {B: ('common', [1.14, .58, .44], .88, 1), GR: ('common', [1.02, 1.22, 1.28], .75, 1), YE: ('common', [2.0, 1.38, .34], .75, 1), BU: ('common', [.44, .92, 1.72], .75, 1), RS: ('rockface', [.92, .66, .56], .92, 1), RB: ('common', [1.18, .58, .42], .88, 1), SB: ('common', [1.0, .66, .54], .9, 1)}
ROUGH = {DK: .45, CO: .7, OR: .6}
L, D, G, GB = O[1][0], O[2][1], -2., -6.5; U1, U2 = 27., 48.3; TR_, TT, TA = 24.5, 21.8, 22.4


def red(w, a, b):
    n = 4; e = (b-a)/n
    for i in range(n):
        l, r = a+i*e, a+(i+1)*e; F.shop(w, l+.35, r-.35, G, 4.5, DK, RS, (l+r)/2+1.3 if i % 2 else None, 4, TR, .55); w.face(l, l+.35, G, 4.5, 0, B, **Q); w.face(r-.35, r, G, 4.5, 0, B, **Q)
        C = [l+.45+(j+.5)*(e-.9)/4 for j in range(4)]
        for k in range(5): z = 4.5+k*3.75; F.row(w, l, r, z, z+3.75, B, C, .5, z+.85, z+3.05, 0, 1, DK, sill=RS, head=RS)
    for k in range(5): F.belt(w, a, b, 4.5+k*3.75, .28, .1, RS if k == 0 else TR)
    F.piers(w, [a+.35]+[a+i*e for i in range(1, n)]+[b-.35], .33, G, 23.2, .16, B, 0, TR); w.face(a, b, 23.25, TR_, 0, B, **Q); F.dentils(w, a, b, 23.1, TR, .5, .4, .2); F.cornice(w, a, b, 23.5, TR, .55, .9, .7)


def painted(w, a, b, m, no):
    c = (a+b)/2; e = (b-a)/3; C = [a+(i+.5)*e for i in range(3)]; F.shop(w, a+.3, b-.3, G, 4.6, DK, m, c, None, DK, .8); w.face(a, a+.3, G, 4.6, 0, m, **Q); w.face(b-.3, b, G, 4.6, 0, m, **Q); F.belt(w, a, b, 4.55, .3, .25, TR)
    for k in range(4): z = 4.6+k*3.85; F.row(w, a, b, z, z+3.85, m, C, .62, z+.8, z+3.2, 0, 1, DK, sill=m, head=m); [w.box(x-.5, x+.5, z+.2, z+.5, 0, .05, TR if no == 2 and k else m, 'flrtb', **K) for x in C]
    w.face(a, b, 20.0, TT, 0, m, **Q); F.dentils(w, a, b, 20.05, TR, .55, .55, .24); F.cornice(w, a, b, 20.5, TR, .6, 1.2, .7); [w.box(u-.18, u+.18, 4.7, 20.4, 0, .12, m, 'flrt', **K) for u in (a+.2, b-.2)]


def roman(w, a, b):
    n = 3; e = (b-a)/n; R = e/2-.85; zs = 5.6
    for i in range(n):
        l, r = a+i*e, a+(i+1)*e; c = (l+r)/2; w.face(l, c-R, G, zs, 0, RS, **Q); w.face(c+R, r, G, zs, 0, RS, **Q); F.cells(w, l, r, zs-.01, 9.5, RB, [(c, R, zs, zs+.01, 1)], 0, .55); [w.side(c+g*R, G, zs, -.55, 0, RS, g < 0, **Q) for g in (-1, 1)]
        hood(w, curve(c, zs, R), curve(c, zs, R+.5), .12, 0, RS); hood(w, curve(c, zs, R+.5), curve(c, zs, R+.68), .18, 0, TR); d = c+.9 if i == 2 else (c-R+1.2 if i == 0 else None); F.shop(w, c-R, c+R, G, 4.7, DK, RS, d, 4, None, dep=.5)
        w.box(c-R, c+R, 4.7, 5.52, -.56, -.25, OR, 'ftb', **K); F.win(w, c, R, 5.5, zs, 1, 3, DK, -.1, .45); w.box(c-R, c+R, 7.0, 7.14, -.5, -.3, DK, 'ftb', **K); w.box(l, c-R-.0, zs-.4, zs, 0, .14, TR, 'flrtb', **K); w.box(c+R, r, zs-.4, zs, 0, .14, TR, 'flrtb', **K)
        C = [l+.75+(j+.5)*(e-1.5)/3 for j in range(3)]
        for k in range(3): z = 9.9+k*3.5; F.row(w, l, r, z, z+3.5, RB, C, .72, z+.65, z+2.8, 0, 1, DK, sill=RS, head=None); w.box(l+.7, r-.7, z+2.85, z+3.35, 0, .05, TR, 'flrtb', **K) if k < 2 else None
        if i == 2: w.sign('hive', d, 3.25, -.3, 2.0, .5)
    F.belt(w, a, b, 9.5, .4, .2, TR); F.dentils(w, a, b, 9.3, TR, .5, .25, .12); F.piers(w, [a+.3]+[a+i*e for i in range(1, n)]+[b-.3], .3, 9.9, 20.3, .12, RB); w.face(a, b, 20.4, TA, 0, RB, **Q); F.cornice(w, a, b, 20.3, CO, .55, .9, .6); F.dentils(w, a, b, 21.35, RB, .8, .75, .1); F.belt(w, a, b, 22.15, .25, .2, TR)


def build(s):
    w = edge(s, O[0], O[1], 1); red(w, 0, U1); e = (U2-U1)/3; [painted(w, U1+i*e, U1+(i+1)*e, m, i) for i, m in enumerate((GR, YE, BU))]; roman(w, U2, L)
    at = lambda u: tuple(O[3][j]+(O[2][j]-O[3][j])*u/L for j in (0, 1)); cutp = [(0, U1, TR_), (U1, U2, TT), (U2, L, TA)]
    for i, (a, b, t) in enumerate(cutp):
        v = edge(s, at(b), at(a), 20+i); l = math.dist(at(a), at(b)); F.plain(v, l, GB, t, SB, [(-3.4, -2.3, .2, 1.0), (1.0, 1.9, 3.9, 4.7)]+[(4.7+k*3.75, 5.6+k*3.75, 7.7+k*3.75, 8.45+k*3.75) for k in range(5 if i == 0 else 4)], DK, RS, 3.5, .75); F.coping(v, l, t, RS)
        R = [(a, 0), (b, 0), at(b), at(a)]; F.flat_roof(s, R, t-.8, 'roof'); [edge(s, R[(j+1) % 4], R[j], 90+j).face(0, math.dist(R[j], R[(j+1) % 4]), t-.8, t+.05, .35, SB, **K) for j in range(4)]
    for p, q, t, no in ((O[3], O[0], TR_, 30), (O[1], O[2], TA, 31)): v = edge(s, p, q, no); l = math.dist(p, q); F.plain(v, l, GB, t, SB, [(4.7+k*3.75, 5.6+k*3.75, 7.6+k*3.75, 8.45+k*3.75) for k in range(4)], DK, RS, 6.5, .6); F.coping(v, l, t, RS)
    v = edge(s, (U1, 0), at(U1), 32); v.face(0, D, TT-.9, TR_, 0, SB, **Q); v = edge(s, at(U2), (U2, 0), 33); v.face(0, math.dist(at(U2), (U2, 0)), TT-.9, TA, 0, SB, **Q)
    F.box(s, 9, 15, 9, 15, TR_-.8, TR_+3.6, 'steel'); [F.box(s, x, x+1.2, y, y+3.4, z-.8, z+.5, 'steel', 'steel', 100+10*i) for i, (x, y, z) in enumerate([(31, 6, TT), (37, 6, TT), (43, 6, TT), (31, 17, TT), (37, 17, TT), (43, 17, TT), (52, 6, TA), (58, 6, TA), (64, 6, TA), (52, 17, TA), (58, 17, TA)])]; F.box(s, 36, 40, 11, 15, TT-.8, TT+1.6, SB, 'roof', 240)


SITE = dict(id='osm-way-136629778', name='Hive lofts, 151-169 St. Paul Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=155, solids=[(TT, O)])
