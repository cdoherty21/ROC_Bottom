"""370 East Avenue at Alexander Street (Murphy's Law): three storeys of red brick with stone corner blocks, over a row of round-arched shop windows with black awnings.

Outline: OSM way 127291634 (ODbL). Height: USGS LiDAR. Both street sides were read by eye off photographs from the pub's own site, 13WHAM (2018) and I Love NY; no photo pixels are used. The pub's lion is left out of its banners.
The northern half of the Alexander Street side repeats the pattern and is an estimate, as are the back and party walls.
Building frame: origin at the west end of the East Avenue front, x east along it, y north along Alexander Street, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, light, Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning

P = [(114.867, 242.959), (131.445, 236.654), (143.675, 268.602), (128.971, 274.193), (119.23, 248.749), (117.356, 249.463)]; O = local(P, P[0], P[1]); BASE = 9.05
B, ST, FR, WS, AW, BN = ('murphys_'+n for n in ('brick', 'stone', 'frame', 'sash', 'awning', 'banner'))
TINT = {B: '6e3a2b', ST: 'a89c86', FR: '1c1b1a', WS: 'b7b2a4', AW: '141416', BN: '18181a'}
PAINT = {B: ('common', 4.3, .85, .7), ST: ('pale', [1.06, 1.0, .88], .85, 1)}
ROUGH = {FR: .4, WS: .55, AW: .85, BN: .8}
L = O[1][0]; D = math.dist(P[1], P[2]); H = 13.0; G = -.7; ZA, ZT = 3.35, 5.15


def window(w, c, lo, hi, cap):
    h = .5; sc.sash(w, c-h, c+h, lo, hi, -.16, (c-1.3, lo-.8), True, float(sc.rng.choice([.1, .3, .5])), None, .055, WS)
    for a, b in ((c-h-.27, c-h), (c+h, c+h+.27)): w.box(a, b, lo-.05, hi, 0, .09, ST, 'flrtb', dens=.2)
    w.box(c-h-.27, c+h+.27, hi, hi+.24, 0, .09, ST, 'flrtb', dens=.2); w.box(c-h-.32, c+h+.32, lo-.2, lo-.05, 0, .14, ST, 'flrtb', dens=.2)
    if cap: w.box(c-h-.4, c+h+.4, hi+.24, hi+.42, 0, .26, ST, 'flrtb', **K)


def quoin(w, u, side):
    n = 26; e = (H-1.05)/n
    for i in range(n): l = .98 if i % 2 else .66; a, b = (u, u+l) if side > 0 else (u-l, u); w.box(a, b, i*e+.02+(G if i == 0 else 0), (i+1)*e-.02, 0, .07, ST, 'flrtb', dens=.2)


def street(w, l, cs, door=None, m0=0, m1=0):
    """Arcade below, two rows of framed windows above."""
    r = 1.06; cells(w, 0, l, G, ZT, B, [(c, r, .55, ZA, 1) for c in cs], 0, .3, ST)
    for c in cs:
        hood(w, curve(c, ZA, r, 1, 8), curve(c, ZA, r+.24, 1, 8), .08, 0, ST); [w.box(c+g*(r+.13)-.15, c+g*(r+.13)+.15, G, ZA, 0, .1, ST, 'flr', **K) for g in (-1, 1)]; w.box(c-.13, c+.13, ZA+r-.02, ZA+r+.36, 0, .16, ST, 'flrtb', dens=.2)
        if c == door: lights(w, c-r, c+r, .55, ZA-.1, -.22, FR, None, 3, None, 3., .08)
        else: lights(w, c-r, c+r, .55, ZA-.1, -.22, FR, WS, 2, None, 3., .07)
        light(w, c, ZA, r, 1, -.2, FR); [tube(w.s, [w.pt(c+.3*math.cos(t), ZA+.3*math.sin(t), -.19), w.pt(c+(r-.05)*math.cos(t), ZA+(r-.05)*math.sin(t), -.19)], .022, WS, 4) for t in [math.pi*i/8 for i in range(1, 8)]]; tube(w.s, [w.pt(c+.6*math.cos(math.pi*i/8), ZA+.6*math.sin(math.pi*i/8), -.19) for i in range(9)], .02, WS, 4)
        awning(w, c-r-.05, c+r+.05, 2.45, 3.42, 1.1, [AW], .24)
    w.box(-.0, l, G, .5, 0, .07, ST, 'flrt', **K); w.box(-.06, l+.06, ZT, ZT+.62, 0, .12, ST, 'flrtb', **K); w.box(-.1, l+.1, ZT+.62, ZT+.8, 0, .2, ST, 'flrtb', **K)
    for lo, hi, z0, z1, cap in ((6.35, 8.25, ZT+.8, 9.2, True), (9.8, 11.4, 9.2, H-1.05, False)): cells(w, 0, l, z0, z1, B, [(c, .5, lo, hi, 0) for c in cs], 0, .22); [window(w, c, lo, hi, cap) for c in cs]
    w.box(0, l, 9.55, 9.66, 0, .06, ST, 'flrtb', **K); w.extrude(0, l, [(0, H-1.05), (.1, H-1.0), (.12, H-.6), (.3, H-.45), (.62, H-.32), (.68, H-.08), (0, H)], ST, m0, m1, **K)


def banner(s, w, u):
    w.box(u-.05, u+.05, 6.5, 10.9, .3, 1.2, BN, 'flrtb', **K); [tube(s, [w.pt(u, z, 0), w.pt(u, z, 1.2)], .03, FR, 4) for z in (6.6, 10.8)]
    for g in (-1, 1): p, q = w.pt(u+g*.05, 0, .3)[:2], w.pt(u+g*.05, 0, 1.2)[:2]; v = edge(s, tuple(p), tuple(q), 7) if g < 0 else edge(s, tuple(q), tuple(p), 8); v.sign('m1', .45, 9.0, .02, .82, .34); v.sign('m2', .45, 7.0, .02, .6, .2)


def build(s):
    w = edge(s, O[0], O[1], 1); e = (L-1.9)/6; cs = [.95+e*(i+.5) for i in range(6)]; street(w, L, cs, cs[5], 0, 1); quoin(w, L, -1); quoin(w, 0, 1); banner(s, w, (cs[2]+cs[3])/2-.2)
    v = edge(s, O[1], O[2], 30); n = 11; e = (D-1.9)/n; cs = [.95+e*(i+.5) for i in range(n)]; street(v, D, cs, None, 1, 0); quoin(v, 0, 1); quoin(v, D, -1); banner(s, v, (cs[2]+cs[3])/2+.2)
    for q, i in ((w, 1), (w, 4), (v, 1), (v, 4), (v, 7)): c = (.95+(L-1.9)/6*(i+.5)) if q is w else .95+e*(i+.5); q.sign('awn', c, 2.33, 1.125, 1.5, .17)
    for i in range(2, len(O)): a, b = O[i], O[(i+1) % len(O)]; x = edge(s, a, b, 60+i); l = math.dist(a, b); x.face(0, l, G, H-.05, 0, B, **Q); x.box(0, l, H-.05, H+.05, -.3, .05, ST, 'ftb', **K)
    flat_roof(s, O, H-.02); R = local([(121.6, 250.6), (131.2, 246.9), (134.2, 254.6), (124.6, 258.3)], P[0], P[1])
    for i in range(4): x = edge(s, R[i], R[(i+1) % 4], 80+i); x.face(0, math.dist(R[i], R[(i+1) % 4]), H-.05, 16.4, 0, B, **Q)
    flat_roof(s, R, 16.4)
    street_life(s, w, v)


def street_life(s, w, v):
    """Flags between the arches, bowl lights under the second floor, sidewalk tables, board and bike rack on East Avenue (listing photographs, looked at only)."""
    import streetlife as sl
    e = (L-1.9)/6; f = (D-1.9)/11; X = [.95+e*i for i in range(7)]; Y = [.95+f*i for i in range(12)]
    for q, U in ((w, X), (v, Y)):
        for i, u in enumerate(U[:7]): u = min(max(u, .5), (L if q is w else D)-.5); sl.flag(q, u, ZT-.35, 'us' if i % 2 == (1 if q is v else 0) else 'ie')
        for u in U[1::2]: sl.floodlight(q, u, ZT+.02)
    for i, u in enumerate((1.9, 4.6, 7.3, 10.)): p = w.pt(u, 0, 2.3); sl.round_table(s, *p[:2], 0, 'black', 3 if i % 2 else 4, 'black', .38, .5+i)
    p = w.pt(L-2.7, 0, 2.6); sl.board(s, *p[:2], 0, math.degrees(math.atan2(w.n[1], w.n[0]))+20, 'dkgreen'); [sl.hoop(s, *w.pt(-.2+.9*i, 0, 3.6)[:2], 0, 90, 'black') for i in range(2)]; a = math.degrees(math.atan2(w.u[1], w.u[0])); sl.news(s, *w.pt(L+.4, 0, 3.4)[:2], 0, a, ['flagblue', 'white'], 2)


SITE = dict(id='osm-way-127291634', name="Fitch Building (Murphy's Law)", origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=370, solids=[(H, O)])
