"""Michaels-Stern Building, 87 North Clinton Avenue at Pleasant Street: red brick clothing works of 1893 with great arches, and the black and white office wing beside it.

Outline: OSM way 290746121 (ODbL). Height: USGS LiDAR. Both street fronts read by eye off three listing photographs; no photo pixels are used. Roof and light court follow the aerial photograph, looked at only.
The back and the south side are estimates. The mapped outline holds the office wing too, so they are built together.
Building frame: origin at the south end of the Clinton Avenue front, x north along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q, curve, hood
from village import frame_of, lights
import lofts as F

P = [(-888.9, 662.0), (-899.4, 701.1), (-958.3, 685.4), (-950.7, 657.0), (-946.1, 658.2), (-943.3, 647.9), (-931.4, 651.0), (-934.3, 661.6), (-924.0, 664.4), (-925.3, 669.1), (-914.1, 672.1), (-909.9, 656.4)]; O = local(P, P[0], P[1]); BASE = 11.4
B, S, SD, FR, GN, WH, BK, DG, AR, BL, SB = ('stern_'+n for n in ('brick', 'stone', 'shade', 'frame', 'awning', 'panel', 'black', 'glassbar', 'redawn', 'blue', 'side'))
TINT = {B: '9a3a28', S: 'c9b9a0', SD: '9f8f79', FR: '23433c', GN: '14564a', WH: 'd9d7cf', BK: '2b2c2e', DG: '1f2224', AR: '8a1f22', BL: '1f2f86', SB: '84503f'}
PAINT = {B: ('common', [1.28, .56, .38], .88, 1), S: ('pale', [1.26, 1.13, .92], .8, 1), SD: ('pale', [.98, .86, .7], .85, 1), WH: ('pale', [1.5, 1.47, 1.38], .6, 1), SB: ('common', [1.05, .66, .5], .9, 1)}
ROUGH = {FR: .5, GN: .85, BK: .5, DG: .4, AR: .85, BL: .85}
L, TOP, M, G = O[1][0], 29.2, 19.6, -1.8
UP = [(8.9, 9.6, 12.0, 12.6), (12.6, 13.2, 15.6, 16.2), (16.2, 16.8, 19.0, 19.6)]


def grand(w, a, n, e, portal=None, green=True):
    """n bays of the 1893 building: wide lights below, three storeys of triple windows, lunettes, an attic row, a tall parapet."""
    b = a+n*e; C = [a+(i+.5)*e for i in range(n)]; h = e/2-.95
    for i, c in enumerate(C):
        l, r = a+i*e, a+(i+1)*e
        if i == portal: gate(w, l, r, c, h); continue
        F.cells(w, l, r, G, 4.7, B, [(c, h, .7, 4.0, 0)], 0, .35); lights(w, c-h, c+h, .7, 4.0, -.25, FR, None, 3, .72, 3., .08); F.cells(w, l, r, 4.7, 8.3, B, [(c, h, 5.4, 7.7, 0)], 0, .3); lights(w, c-h, c+h, 5.4, 7.7, -.2, FR, None, 3, .68, 2., .08); w.box(c-h-.1, c+h+.1, 5.24, 5.4, 0, .1, S, 'flrt', **K); w.box(c-h-.1, c+h+.1, 7.7, 8.0, 0, .06, S, 'flrb', **K)
        if green: F.awning(w, c-h-.1, c+h+.1, 2.7, 4.15, 1.3, GN)
    F.belt(w, a, b, 8.3, .6, .3, S); p = h*2/3; T = [c+g*p for c in C for g in (-1, 0, 1)]
    for z0, lo, hi, z1 in UP: F.row(w, a, b, z0, z1, B, T, p/2-.13, lo, hi, 0, 1, FR, sill=S, head=S if z1 > 19 else None)
    F.belt(w, a, b, 19.6, .7, .12, S); F.dentils(w, a, b, 19.75, SD, .7, .36, .16); R = h-.05
    F.row(w, a, b, 20.3, 23.6, B, C, R, 20.5, 20.75, 1, 3, FR, arch=B, aw=.5); [hood(w, curve(c, 20.75, R+.52), curve(c, 20.75, R+.68), .12, 0, SD) for c in C]; F.belt(w, a, b, 23.6, .3, .16, S)
    A = [c+g*e*q for c in C for g in (-1, 1) for q in ((.25,) if e < 5.2 else (.25,))]; F.row(w, a, b, 23.9, 26.9, B, A, e*.15, 24.4, 26.4, 0, 1, FR, sill=S); F.belt(w, a, b, 26.9, .25, .14, S); w.face(a, b, 27.15, TOP, 0, B, **Q); F.belt(w, a, b, TOP-.2, .3, .16, S)
    F.piers(w, [a+i*e for i in range(1, n)], .42, 8.95, 19.4, .14, B, 0, S)


def quoin(w, a, b, z0, z1):
    for i in range(int((z1-z0)/.62)): w.box(a, b, z0+i*.62, z0+i*.62+.54, 0, .12, B, 'flrtb', dens=.05)


def gate(w, l, r, c, h):
    """Stone portal, two storeys high."""
    R = 1.75; z = 5.2; w.face(l, c-R-1.15, G, 8.3, 0, B, **Q); w.face(c+R+1.15, r, G, 8.3, 0, B, **Q); F.cells(w, c-R-1.15, c+R+1.15, G, 8.3, S, [(c, R, .05, z, 1)], .18, .9); [w.side(c+g*(R+1.15), G, 8.3, 0, .18, S, g > 0, **K) for g in (-1, 1)]
    hood(w, curve(c, z, R+.05), curve(c, z, R+.6), .42, .18, S); hood(w, curve(c, z, R+.6), curve(c, z, R+.78), .5, .18, SD); [w.box(c+g*(R+.45)-.42, c+g*(R+.45)+.42, G, z-.3, .18, .5, S, 'flrt', **K) for g in (-1, 1)]; [w.box(c+g*(R+.45)-.52, c+g*(R+.45)+.52, z-.3, z+.15, .18, .6, SD, 'flrtb', **K) for g in (-1, 1)]
    [sc.ring(w, c+g*(R+.62), 7.5, .18, .5, .36, .18, SD, 0, 2*math.pi, 14) for g in (-1, 1)]
    lights(w, c-R, c+R, .05, 3.0, -.7, FR, None, 4, .78, 3., .1); w.box(c-R, c+R, 3.0, 3.9, -.72, -.55, BK, 'ftb', **K); F.win(w, c, R, 3.9, z, 1, 4, FR, -.5, .28); w.flat(c-R, c+R, .05, -.8, .5, SD, True, **K); w.sign('name', c, 3.45, -.53, 2.9, .5)


def office(w, a, b, n):
    """Wing of about 1960: white panels between black strips."""
    e = (b-a)/n; F.shop(w, a+.3, b-.3, G, 4.4, DG, BK, a+e*2.5, round((b-a)/1.7), BK, .5, .5); w.face(a, a+.3, G, 4.4, 0, BK, **K); w.face(b-.3, b, G, 4.4, 0, BK, **K)
    for i in range(n):
        l, r = a+i*e, a+(i+1)*e; w.face(l, l+.95, 4.4, 26.6, .0, BK, **K); z = 4.4
        for k in range(6):
            q = z+k*3.7; w.face(l+.95, r, q, q+1.35, .06, WH, **Q); w.face(l+.95, r, q+3.3, q+3.7, .06, WH, **Q); lights(w, l+.95, r, q+1.35, q+3.3, -.02, DG, BK, 2, None, 2., .06); w.flat(l+.95, r, q+1.35, -.1, .06, WH, True, **K); w.flat(l+.95, r, q+3.3, -.1, .06, WH, False, **K)
        w.side(l+.95, 4.4, 26.6, 0, .06, WH, False, **K); w.side(r, 4.4, 26.6, 0, .06, WH, True, **K)
    w.box(a, b, 26.6, 27.4, 0, .12, WH, 'flrtb', **K); w.box(a, b, 4.3, 4.5, 0, .12, WH, 'fb', **K)


def build(s):
    w = edge(s, O[0], O[1], 1); office(w, 0, M, 5); F.awning(w, 8.1, 11.5, 2.7, 3.7, 1.9, AR); e = (L-M-1.6)/3
    for a, b in ((M, M+.8), (L-.8, L)): w.face(a, b, G, TOP, 0, B, **Q); quoin(w, a, b, 8.95, 23.5)
    grand(w, M+.8, 3, e, 1); w.side(M, 27.3, TOP, -.5, 0, B, False, **K)
    w = edge(s, O[1], O[2], 2); l = math.dist(O[1], O[2]); q = 41.6; w.face(0, .8, G, TOP, 0, B, **Q); quoin(w, 0, .8, 8.95, 23.5); grand(w, .8, 7, (q-.8)/7); a = q; n = 5; e = (l-a)/n
    for i in range(n):                                                                                                     # plainer west part with big loft windows
        x, y = a+i*e, a+(i+1)*e; c = (x+y)/2; h = e/2-.55
        if i == n-1: F.cells(w, x, y, G, 4.7, B, [(c, h, .05, 3.0, 0)], 0, .9); w.face(c-h, c+h, .05, 3., -.85, FR, **K); F.awning(w, x+.1, y-.1, 3.1, 5.2, 1.6, BL); w.sign('lofts', c, 2.98, 1.62, e-.5, .24)
        else: F.cells(w, x, y, G, 4.7, B, [(c, h, .7, 4.0, 0)], 0, .3); lights(w, c-h, c+h, .7, 4.0, -.2, FR, None, 3, .7, 3., .08)
        for k in range(6): z = 4.7+k*3.7; o = i == n-1; j = [(c-h*.55, h*.4), (c+h*.55, h*.4)] if o else [(c, h)]; F.cells(w, x, y, z, z+3.7, B, [(u, v, z+.75, z+3.1, 0) for u, v in j], 0, .25); [(lights(w, u-v, u+v, z+.75, z+3.1, -.16, FR, None, 1 if o else 3, .6, 2., .07), w.box(u-v-.08, u+v+.08, z+.62, z+.75, 0, .08, SD, 'flrt', **K)) for u, v in j]
    w.face(a, l, 26.9, TOP, 0, B, **Q); F.coping(w, l, TOP, S); F.piers(w, [a+i*e for i in range(1, n)], .35, G, 26.9, .1, B)
    N = len(O); T = [TOP]*N
    for i in range(2, N):
        v = edge(s, O[i], O[(i+1) % N], 10+i); l = math.dist(O[i], O[(i+1) % N]); wing = i == N-1; t = 27.4 if wing else TOP
        if l < 6: v.face(0, l, G, t, 0, SB, **Q)
        else: F.plain(v, l, G, t, SB, [(0, 1.0, 3.6, 4.7)]+[(4.7+k*3.7, 5.5+k*3.7, 7.8+k*3.7, 8.4+k*3.7) for k in range(6)], FR, SD, 4.0, .85)
        F.coping(v, l, t, SD)
    wx = O[9:]+[(0, 0)]
    zr = TOP-.8; flat = lambda p, z: F.flat_roof(s, p, z, 'roof'); y1 = O[10][1]; flat([(0, 0), (M, 0), (M, O[11][1]), O[11]], 26.7); main = [(M, 0), (L, 0), O[2], O[3], O[4], O[5], O[6], O[7], O[8], O[9], (M, O[9][1]), (M, O[11][1])]; flat(main, zr)
    v = edge(s, (M, O[11][1]), (M, 0), 60); v.face(0, O[11][1], 26.7, TOP+.05, 0, SB, **K)
    F.box(s, 5, 14, 5, 15, 26.7, 29.0, WH); F.box(s, 7, 12, 7, 13, 29.0, 31.0, 'steel', 'roof', 74); F.box(s, M+2, M+7, 9, 15, zr, zr+3.0, SB, 'roof', 78); F.units(s, [(30, 40, 3, 2, 1.4), (33, 38, 2, 2, 1.1), (30, 24, 2, 2, 1.1)], zr)


SITE = dict(id='osm-way-290746121', name='Michaels-Stern Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=87, solids=[(TOP, O)])
