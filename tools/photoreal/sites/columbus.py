"""The Columbus Building, 50 Chestnut Street (1929, Knights of Columbus): thirteen storeys of tan brick over a limestone street floor, with the lower auditorium wing along Lawn Street.

Outline: OSM ways 963818841 and 127291671 (ODbL). Heights: USGS LiDAR. The Lawn Street and Chestnut Street sides were read by eye off photographs in the Rochester Business Journal, WHEC and two listing pages; no photo pixels are used.
The south and east sides repeat the same window pattern and are estimates, as is the back of the wing.
Building frame: origin at the south-west corner, x east, y north along Chestnut Street, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning

P = [(-541.726, 343.082), (-508.591, 330.602), (-498.218, 357.971), (-531.344, 370.451)]; A = [(-508.268, 328.936), (-485.968, 320.828), (-470.627, 316.104), (-467.224, 314.831), (-456.798, 342.61), (-496.417, 357.782)]
O, OA = local(P, P[0], P[1]), local(A, P[0], P[1]); BASE = 12.0
B, LS, CO, FR, CR, AW, SG, DK, RF, GY = ('columbus_'+n for n in ('brick', 'stone', 'cornice', 'sash', 'cream', 'awning', 'board', 'dark', 'cap', 'grey'))
TINT = {B: '85745a', LS: '9b8f7c', CO: '4c5049', FR: '4a4c4c', CR: 'b9b19c', AW: '15171c', SG: '4a4028', DK: '1d1d1f', RF: '8b8272', GY: '6d6b66'}
PAINT = {B: ('common', 4.3, .9, 1), LS: ('pale', [.98, .92, .82], .88, 1), RF: ('pale', [.9, .85, .76], .9, 1)}
ROUGH = {CO: .8, FR: .5, CR: .6, AW: .85, SG: .5, DK: .5, GY: .8}
G = -.9; ZS, ZB, ZC, ZU = 7.4, 8.0, 16.5, 17.6; F4, F, N = 4.4, 3.42, 7; ZT = ZU+F4+N*F; TOP = 50.5; L, D = O[1][0], O[2][1]
PN = [2.2, 5.85, 7.35, 11.25, 12.75, 16.3, 19.1, 22.65, 24.15, 28.05, 29.55, 33.2]; PW = [2.2, 5.2, 6.6, 8.7, 10.1, 12.2, 13.6, 15.7, 17.1, 19.2, 20.6, 24.0, 27.6]


def win(w, c, h, lo, hi, transom=0.):
    v = float(sc.rng.choice([0., .15, .3, .5])); t = hi-transom; sc.sash(w, c-h, c+h, lo, t, -.18, (c-h-.8, lo-.8), True, v, None, .05, FR)
    if transom: sc.sash(w, c-h, c+h, t, hi, -.18, (c-h-.8, lo-.8), False, None, None, .05, FR)
    w.box(c-h-.06, c+h+.06, lo-.12, lo, -.02, .08, LS, 'flrtb', dens=.2)


def shaft(w, l, cols):
    """Upper storeys: a tall floor with transoms, seven alike, a belt, the top floor and the coping."""
    z = ZU; cells(w, 0, l, z, z+F4, B, [(c, .53, z+.55, z+3.75, 0) for c in cols], 0, .26); [win(w, c, .53, z+.55, z+3.75, .85) for c in cols]
    for k in range(N): z = ZU+F4+k*F; cells(w, 0, l, z, z+F, B, [(c, .53, z+.75, z+2.75, 0) for c in cols], 0, .26); [win(w, c, .53, z+.75, z+2.75) for c in cols]
    z = ZT; cells(w, 0, l, z, z+3.4, B, [(c, .53, z+.95, z+2.75, 0) for c in cols], 0, .26); [win(w, c, .53, z+.95, z+2.75) for c in cols]
    w.box(-.08, l+.08, z-.05, z+.3, 0, .2, LS, 'flrtb', **K); w.box(-.05, l+.05, z+.3, z+.5, 0, .1, LS, 'flrtb', **K); w.face(0, l, z+3.4, TOP, 0, RF, **Q); w.box(-.06, l+.06, z+3.3, z+3.6, 0, .16, LS, 'flrtb', **K); w.box(-.06, l+.06, TOP-.2, TOP+.05, -.4, .12, RF, 'flrtb', **K)
    for u0, u1 in ((0, 3.1), (l-3.1, l)): w.box(u0, u1, TOP, TOP+1., -.5, .06, RF, 'flrt', **K); w.s.quad([w.pt(u1, TOP, -.5), w.pt(u0, TOP, -.5), w.pt(u0, TOP+1., -.5), w.pt(u1, TOP+1., -.5)], RF, **K)
    g = [0]+[(a+b)/2 for a, b in zip(cols, cols[1:]) if b-a > 1.9]+[l]                                  # flat piers between the window groups
    for i, c in enumerate(g): a, b = max(0, c-.42), min(l, c+.42); w.box(a, b, ZU+.3, ZT-.05, 0, .1, B, 'flr', **Q)


def middle(w, l, stone, tall, small):
    """Second and third floors: brick with small framed windows, and a stone centre."""
    s0, s1 = stone; R = ((9.0, 11.4), (12.9, 15.3))
    for u0, u1 in ((0, s0), (s1, l)):
        c = [u for u in small if u0 < u < u1]; z = ZB
        for lo, hi in R:
            e = (lo+hi)/2; top = 12.2 if lo < 10 else ZC; cells(w, u0, u1, z, top, B, [(x, .62, lo, hi, 0) for x in c], 0, .22); z = top
            for x in c: win(w, x, .62, lo, hi); [w.box(*q, 0, .08, LS, 'flrtb', dens=.2) for q in ((x-.86, x-.62, lo-.1, hi+.1), (x+.62, x+.86, lo-.1, hi+.1), (x-.86, x+.86, hi, hi+.26), (x-.92, x+.92, lo-.28, lo-.06))]; w.box(x-.95, x+.95, hi+.26, hi+.38, 0, .17, LS, 'flrtb', dens=.2)
    if tall == 'three':
        cs = [(s0+s1)/2+g*1.75 for g in (-1, 0, 1)]; z = ZB
        for lo, hi in R: top = 12.2 if lo < 10 else ZC; cells(w, s0, s1, z, top, LS, [(x, .6, lo, hi, 0) for x in cs], .08, .3); [win(w, x, .6, lo, hi) for x in cs]; z = top
        [w.box(c-.17, c+.17, ZB+.4, ZC-.6, .08, .2, LS, 'flrtb', **K) for c in (cs[0]-.88, (cs[0]+cs[1])/2, (cs[1]+cs[2])/2, cs[2]+.88)]
    else:
        lo, hi = 9.0, 15.2; cells(w, s0, s1, ZB, ZC, LS, [(x, 1.02, lo, hi, 0) for x in tall], .08, .45)
        for x in tall: lights(w, x-1.02, x+1.02, lo, 12.3, -.28, CR, CR, 3, .5, 2., .09); lights(w, x-1.02, x+1.02, 12.35, hi, -.28, CR, CR, 3, .5, 2., .09); awning(w, x-1.12, x+1.12, hi-2.0, hi+.25, 1.45, [AW], .25)
        [w.box(c-.2, c+.2, ZB+.4, ZC-.6, .08, .2, LS, 'flrtb', **K) for c in [s0+.3]+[(a+b)/2 for a, b in zip(tall, tall[1:])]+[s1-.3]]
    for u, g in ((s0, False), (s1, True)): w.side(u, ZB, ZC, 0, .08, LS, g, **K)
    w.box(-.05, l+.05, ZC-.35, ZC, 0, .14, LS, 'flrtb', **K); w.extrude(-.0, l, [(0, ZC), (.2, ZC+.1), (.28, ZC+.45), (.75, ZC+.62), (.8, ZC+.95), (0, ZU)], CO, 1, 1, **K); dentils(w, 0, l, ZC+.3, ZC+.52, .5, CO, .42, .25)


def ground(w, l, tall, small=(), door=None, awn=(), low=None):
    """Banded limestone with tall shop windows in cream frames."""
    ops = sorted([(c, 1.0, 1.5, 6.3) for c in tall]+[(c, h, lo, hi) for c, h, lo, hi in small]+([(door, 1.05, 0., 3.7)] if door else [])+([low] if low else [])); u = 0
    w.box(0, l, G, .9, 0, .08, LS, 'flrt', **K) if not (door or low) else None
    for c, h, lo, hi in ops: w.face(u, c-h, G, ZS, 0, LS, **Q); lo > 0 and w.face(c-h, c+h, G, lo, 0, LS, **Q); w.face(c-h, c+h, hi, ZS, 0, LS, **Q); u = c+h; [w.side(x, lo or G, hi, -.4, 0, LS, g, **K) for x, g in ((c-h, True), (c+h, False))]; w.flat(c-h, c+h, hi, -.4, 0, LS, False, **K); w.flat(c-h, c+h, lo or G, -.4, .05, LS, True, **K)
    w.face(u, l, G, ZS, 0, LS, **Q)
    for z in np.arange(.9, ZS-.3, .78):                                         # joints of the banded stone
        x = 0
        for c, h, lo, hi in ops:
            if lo-.05 < z < hi+.05: w.box(x, c-h, z-.02, z+.02, -.01, .006, GY, 'f', dens=.15); x = c+h
        w.box(x, l, z-.02, z+.02, -.01, .006, GY, 'f', dens=.15)
    for c in tall: lights(w, c-1., c+1., 1.5, 4.3, -.24, CR, CR, 3, .5, 3., .1); lights(w, c-1., c+1., 4.35, 6.3, -.24, CR, CR, 3, .5, 3., .1)
    for c, h, lo, hi in small: win(w, c, h, lo, hi)
    for c in awn: awning(w, c-1.15, c+1.15, 5.3, 6.6, 1.35, [AW], .25)
    if door:
        c = door; w.face(c-1.05, c+1.05, G, 3.7, -.4, DK, **K); lights(w, c-.75, c+.75, .05, 3.5, -.3, CR, CR, 2, .74, 3., .1); [w.box(c+g*1.3-.2, c+g*1.3+.2, 0, 4.0, 0, .16, LS, 'flrt', **K) for g in (-1, 1)]; w.box(c-1.65, c+1.65, 4.0, 4.45, 0, .24, LS, 'flrtb', **K); w.box(c-1.75, c+1.75, 4.45, 4.6, 0, .36, LS, 'flrtb', **K); w.sign('door', c, 4.22, .26, 2.6, .28)
    w.box(-.08, l+.08, ZS, ZB, 0, .16, LS, 'flrtb', **K); w.box(-.1, l+.1, ZB-.14, ZB, 0, .26, LS, 'flrtb', **K)


def lawn(s, w):
    shaft(w, L, PN); middle(w, L, (14.9, 20.5), 'three', [2.7, 7.4, 12.2, 23.2, 28., 32.7])
    ground(w, L, [7.4, 12.2, 23.2, 28., 32.7], [(2.7, .85, 4.2, 6.2), (16.6, .6, 5., 6.4), (18.8, .6, 5., 6.4)], None, (), (17.7, 2.1, 0., 3.6))
    lights(w, 15.6, 19.8, .03, 3.5, -.36, DK, DK, 4, .74, 3., .1); w.face(15.6, 19.8, G, .03, -.36, LS, **K); w.box(15.3, 20.1, 3.75, 4.05, 0, .3, LS, 'flrtb', **K); w.box(.6, 5.4, 3.35, 3.6, 0, 2.4, DK, 'flrtb', **K); [tube(s, [w.pt(u, 3.6, 2.2), w.pt(u, 5.4, .02)], .025, DK, 5) for u in (.9, 5.1)]; w.box(1.4, 4.2, 0, 2.6, 0, .05, DK, 'flrt', **K)


def chestnut(s, w):
    shaft(w, D, PW); T = [5.9, 9.4, 12.9, 16.4, 19.9]; middle(w, D, (4.1, 21.7), T, [2.2, 24., 27.6])
    ground(w, D, [2.2, 5.9, 9.4, 16.4, 19.9, 24.], [(12.9, .75, 5., 6.3)], 12.9, [2.2, 5.9, 9.4, 16.4, 19.9, 24.], (27.6, 1.15, 0., 3.4)); w.face(26.45, 28.75, G, 3.4, -.38, DK, **K); w.box(26.0, 26.12, ZB, ZC-.4, 0, .06, GY, 'flr', **K)
    # upright sign at the corner
    w.box(.28, .52, 8.6, 15.6, .35, 1.15, SG, 'flrtb', **K); [tube(s, [w.pt(.4, z, 0), w.pt(.4, z, .4)], .04, DK, 5) for z in (9.2, 12.1, 15.)]
    for g in (-1, 1):
        p, q = w.pt(.4+g*.12, 0, .35)[:2], w.pt(.4+g*.12, 0, 1.15)[:2]; v = edge(s, tuple(p), tuple(q), 9) if g < 0 else edge(s, tuple(q), tuple(p), 10); [v.sign('p_'+c.lower(), .4, 15.05-i*.46-(.2 if i > 8 else 0)-(.1 if i else 0), .02, .6 if c == '50' else .36, .4) for i, c in enumerate(['50']+list('CHESTNUTPLAZA'))]


def wing(s):
    """The auditorium: stone piers and small arched windows high on a mostly blank wall."""
    H = 17.2; n = len(OA)
    for i in range(n):
        a, b = OA[i], OA[(i+1) % n]; w = edge(s, a, b, 40+i); l = math.dist(a, b)
        if i != 4: w.face(0, l, G, H, 0, B, **Q); w.box(0, l, H-.05, H+.4, -.35, .1, LS, 'flrtb', **K); continue
        X = [18.5, 23.1, 27.7, 32.3, 36.9]; cells(w, 0, l, G, H-1.4, B, [(c, .55, 10.0, 12.6, 1) for c in X], 0, .3)
        for c in X:
            w.box(c-.55, c+.55, 9.86, 10., 0, .12, LS, 'flrtb', **K); sc.sash(w, c-.55, c+.55, 10., 12.6, -.22, (c-1.4, 9.), True, .3, None, .05, FR); sc.ring(w, c, 12.6, .55, .8, .08, 0, LS, 0, math.pi, 10); q = [w.pt(c+.55*math.cos(t), 12.6+.55*math.sin(t), -.2) for t in np.linspace(0, math.pi, 9)]; [s.quad([w.pt(c, 12.6, -.2), p, e, e], DK, dens=.1) for p, e in zip(q, q[1:])]
        for c in [X[0]-2.3]+[x+2.3 for x in X]: [w.box(c+g*.42-.27, c+g*.42+.27, 8.6, H-1.7, 0, .16, LS, 'flrtb', **K) for g in (-1, 1)]
        w.box(-.05, l, 8.1, 8.55, 0, .16, LS, 'flrtb', **K); w.face(0, l, H-1.4, H, 0, LS, **Q); w.box(-.05, l, H-1.55, H-1.3, 0, .2, LS, 'flrtb', **K); w.box(-.05, l, H-.05, H+.4, -.35, .3, CO, 'flrtb', **K)
        w.box(14., 39.2, 5.6, 5.85, 0, 1.25, DK, 'flrtb', **K); [tube(s, [w.pt(u, 5.85, 1.15), w.pt(u, 6.9, 1.15)], .025, DK, 4) for u in np.arange(14.1, 39.3, 1.8)]; tube(s, [w.pt(14.1, 6.9, 1.15), w.pt(39.1, 6.9, 1.15)], .025, DK, 4); [tube(s, [w.pt(39.1, 5.85, d), w.pt(36., 8.6, d)], .06, DK, 4) for d in (.25, 1.05)]
        [(w.face(a, b, G, 2.7, .02, DK, **K), w.box(a-.15, b+.15, 2.7, 2.9, 0, .1, LS, 'flrtb', **K)) for a, b in ((20., 22.4), (30.2, 32.6), (40., 41.2))]
    flat_roof(s, OA, H+.02); T = local([(-476.2, 318.0), (-467.224, 314.831), (-456.798, 342.61), (-465.9, 346.1)], P[0], P[1])
    for i in range(4): w = edge(s, T[i], T[(i+1) % 4], 60+i); l = math.dist(T[i], T[(i+1) % 4]); w.face(0, l, H, 22.4, 0, B, **Q); w.box(-.05, l+.05, 22.3, 22.6, -.3, .1, LS, 'flrtb', **K)
    flat_roof(s, T, 22.42)


def build(s):
    E = [edge(s, O[i], O[(i+1) % 4], 1+i) for i in range(4)]; lawn(s, E[2]); chestnut(s, E[3])
    for w, l, c in ((E[0], L, PN), (E[1], D, [2.2, 5.2, 6.6, 8.7, 10.1, 12.2, 13.6, 15.7, 17.1, 19.2, 20.6, 22.7, 24.1, 27.1])): shaft(w, l, c); w.face(0, l, G, ZC, 0, B, **Q); w.extrude(0, l, [(0, ZC), (.2, ZC+.1), (.28, ZC+.45), (.75, ZC+.62), (.8, ZC+.95), (0, ZU)], CO, 1, 1, **K)
    flat_roof(s, O, TOP-.02); wing(s)
    # stone lantern round the lift machines on the roof
    c = local([(-518., 353.5)], P[0], P[1])[0]; x, y = c; h = 4.4; R = [(x-h, y-h), (x+h, y-h), (x+h, y+h), (x-h, y+h)]
    for i in range(4): w = edge(s, R[i], R[(i+1) % 4], 80+i); cells(w, 0, 2*h, TOP-.05, 55.6, LS, [(u, .55, TOP+.8, 54.3, 0) for u in (2.2, 4.4, 6.6)], 0, .4); w.face(1.6, 7.2, TOP+.8, 54.3, -.4, DK, **K); w.box(-.1, 2*h+.1, 55.3, 55.7, -.3, .2, LS, 'flrtb', **K)
    flat_roof(s, R, 55.62)


SITE = dict(id='osm-way-963818841', also=['osm-way-127291671'], name='Columbus Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1929, solids=[(TOP, O), (17.2, OA)])
