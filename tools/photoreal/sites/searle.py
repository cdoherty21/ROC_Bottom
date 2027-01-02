"""Searle Building, 179-189 St. Paul Street: red brick loft with a row of round windows, a painted name on the south wall and a set-back top floor.

Outline: OSM way 290746125 (ODbL). Height: USGS LiDAR. Front and south wall read by eye off one listing photograph; no photo pixels are used. The roof follows the aerial photograph, looked at only.
The street-level shop fronts, the north wall and the back toward the river are estimates.
Building frame: origin at the south end of the St. Paul Street front, x north along it, y into the block, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of
import lofts as F

P = [(-1144.2, 844.9), (-1147.4, 868.7), (-1174.9, 858.0), (-1172.4, 832.6)]; O = local(P, P[0], P[1]); BASE = 6.5
B, SB, ST, DK, IR, WH, CU, GY = ('searle_'+n for n in ('brick', 'side', 'stone', 'dark', 'iron', 'paint', 'copper', 'sign'))
TINT = {B: 'a8492f', SB: '7a5a49', ST: '9c6a52', DK: '24272a', IR: '3a3532', WH: 'd8d5cb', CU: '6fa08c', GY: '6f655c'}
PAINT = {B: ('common', [1.4, .68, .44], .88, 1), SB: ('common', [1.02, .76, .62], .92, 1)}
ROUGH = {DK: .45, IR: .55, CU: .6}
L, G, GB, TOP, PH = O[1][0], -1.6, -5.6, 23.2, 27.0


def build(s):
    w = edge(s, O[0], O[1], 1); n = 3; e = (L-.9)/n; x = .45; w.face(0, x, G, TOP, 0, B, **Q); w.face(L-x, L, G, TOP, 0, B, **Q)
    for i in range(n):
        l, r = x+i*e, x+(i+1)*e; c = (l+r)/2; F.shop(w, l+.3, r-.3, G, 4.3, DK, IR, c if i == 1 else c+1.6, 5, IR, .7); [w.box(u-.3, u+.3, G, 6.9, 0, .15, IR, 'flrt', **K) for u in (l, r)]
        C = [l+.5+(j+.5)*(e-1.)/3 for j in range(3)]; F.row(w, l, r, 4.3, 6.9, IR, C, .98, 4.7, 6.5, 0, 1, DK)
        for k in range(3): z = 7.3+k*3.55; F.row(w, l, r, z, z+3.55, B, C, .86, z+.75, z+2.9, 0, 1, DK, sill=ST, head=ST)
        F.row(w, l, r, 17.95, 21.7, B, C, .84, 18.6, 20.1, 1, 1, DK, sill=ST, arch=B, aw=.3)
    F.belt(w, 0, L, 6.9, .42, .32, IR); F.belt(w, 0, L, 17.75, .3, .12, ST); F.piers(w, [.45]+[x+i*e for i in range(1, n)]+[L-.45], .42, 7.3, 21.4, .14, B, 0, ST); F.dentils(w, 0, L, 21.45, ST, .45, .45, .22); F.belt(w, 0, L, 21.9, .35, .36, ST); w.face(0, L, 21.7, TOP, 0, B, **Q); F.belt(w, 0, L, TOP-.2, .25, .2, ST)
    w = edge(s, O[3], O[0], 2); l = math.dist(O[3], O[0]); F.plain(w, l-7, GB, TOP, SB, [(z, z+.9, z+2.9, z+3.55) for z in (7.3, 10.85, 14.4, 17.95)], DK, ST, 6., .55); w.face(l-7, l, GB, TOP, 0, SB, **Q); F.coping(w, l, TOP, WH)
    a, b, z0, z1 = l-3.5, l-1.5, 5.3, 22.5; w.face(a, b, z0, z1, .015, GY, **K)                                             # the painted name, letter under letter
    for u0, u1, v0, v1 in ((a, a+.12, z0, z1), (b-.12, b, z0, z1), (a, b, z0, z0+.12), (a, b, z1-.12, z1)): w.face(u0, u1, v0, v1, .025, WH, **K)
    T = 'searle building'; h = (z1-z0-.5)/len(T); [w.sign('l'+q, (a+b)/2, z1-.25-(i+.5)*h, .04, 1.3, h*.95) for i, q in enumerate(T) if q != ' ']
    for i, no in ((1, 3), (2, 4)): w = edge(s, O[i], O[i+1], no); l = math.dist(O[i], O[i+1]); F.plain(w, l, GB, TOP, SB, [(-3.2, -2.2, .1, .6), (.6, 1.5, 3.6, 4.4), (4.4, 5.0, 6.7, 7.3)]+[(z, z+.8, z+2.9, z+3.55) for z in (7.3, 10.85, 14.4, 17.95)] if i == 2 else [(z, z+.8, z+2.9, z+3.55) for z in (7.3, 10.85, 14.4, 17.95)], DK, ST, 3.6 if i == 2 else 5.5, .7); F.coping(w, l, TOP, ST)
    F.parapet(s, O, TOP, 'roof', SB); y1 = O[2][1]; R = [(.6, 1.6), (L-.6, 1.6), (L-.2, 16), (.6, 16)]
    for i in range(4):
        v = edge(s, R[i], R[(i+1) % 4], 60+i); l = math.dist(R[i], R[(i+1) % 4]); m = max(2, round(l/2.7)); C = [.5+(j+.5)*(l-1)/m for j in range(m)]; F.row(v, 0, l, TOP-.9, PH, B, C, .6, TOP+1.2, PH-.9, 0, 1, DK, sill=ST); F.belt(v, 0, l, TOP+.15, .75, .2, CU) if i == 0 else None; F.coping(v, l, PH, ST)
    F.flat_roof(s, R, PH-.3, 'roof'); F.box(s, 9, 13, 8, 12, PH-.3, PH+2.0, SB); F.units(s, [(6, 21, 2.4, 2, 1.3), (15, 21, 2, 2, 1.1)], TOP-.9)


SITE = dict(id='osm-way-290746125', name='Searle Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=179, solids=[(TOP, O)])
