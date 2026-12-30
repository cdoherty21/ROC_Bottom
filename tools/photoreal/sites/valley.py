"""The Valley Building, 333 to 339 East Avenue: four storeys in nine bays, limestone piers with red brick between threes of small-paned windows, over tall shopfronts.

Outline: OSM way 127291672 (ODbL). Height: USGS LiDAR. The East Avenue and Lawrence Street sides were read by eye off three listing photographs (one from the air) and a photograph of the corner shop at Eat Local New York (2026); no photo pixels are used.
The south and east walls and the rear half of the Lawrence Street side are estimates.
Building frame: origin at the south-east corner, x north toward East Avenue, y west along it, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning, cut

P = [(69.039, 195.467), (83.137, 229.914), (37.251, 248.011), (23.553, 213.875)]; O = local(P, P[0], P[1]); BASE = 8.35
B, ST, GN, WS, FR, AW, RB, SV, CR = ('valley_'+n for n in ('brick', 'stone', 'granite', 'sash', 'frame', 'awning', 'red', 'silver', 'crest'))
TINT = {B: '6c3a2c', ST: 'a39782', GN: '66615b', WS: 'b0ab9a', FR: '181c24', AW: '141416', RB: '6a3226', SV: 'a5a7a8', CR: '1f2632'}
PAINT = {B: ('common', 4.3, .86, .7), RB: ('common', 4.3, .88, 1), ST: ('pale', [1.05, .99, .87], .86, 1), GN: ('pale', [.6, .58, .55], .8, .7)}
ROUGH = {WS: .55, FR: .4, AW: .85, SV: .4, CR: .5}
L = O[1][0]; D = math.dist(P[1], P[2]); W = math.dist(P[2], P[3]); G = -.7; NB = 9; ZS, Z2, ZC, TOP = 5.35, 6.25, 13.0, 17.0
FL = ((7.0, 8.95), (9.95, 11.95), (13.75, 15.6))


def window(w, a, b, lo, hi, d=-.12):
    v = float(sc.rng.choice([0., .2, .4])); sc.sash(w, a, b, lo, hi, d, (a-.8, lo-.8), True, v, None, .055, WS); n = 3
    [w.box(a+(b-a)*i/n-.011, a+(b-a)*i/n+.011, lo+.05, hi-.05, d+.03, d+.045, WS, 'f', dens=.1) for i in range(1, n)]; [w.box(a+.05, b-.05, z-.011, z+.011, d+.03, d+.045, WS, 'f', dens=.1) for z in [lo+(hi-lo)*i/6 for i in (1, 2, 4, 5)]]


def frame(w, l, n, pw, corner, end):
    """Stone piers and belts with brick panels and triple windows set back between them."""
    e = l/n; X = [i*e for i in range(n+1)]
    for i in range(n):
        a, b = X[i]+pw/2, X[i+1]-pw/2; a, b = a+(corner if i == 0 and not end else 0), b-(corner if i == n-1 and end else 0); m = (b-a)/3; ops = [(a+j*m+.14, a+(j+1)*m-.14, lo, hi) for j in range(3) for lo, hi in FL]
        cut(w, a, b, Z2, ZC, [o for o in ops if o[2] < 13], B, .2, -.14); cut(w, a, b, ZC+.6, TOP-.2, [o for o in ops if o[2] > 13], B, .2, -.14)
        for o in ops: window(w, *o, -.28)
        for lo, hi in FL: w.box(a, b, lo-.16, lo, -.16, -.04, ST, 'ftb', dens=.18); w.box(a, b, hi, hi+.14, -.16, -.09, ST, 'ftb', dens=.18)
    for i, x in enumerate(X):
        a, b = max(0, x-pw/2-(corner if end and i == len(X)-1 else 0)), min(l, x+pw/2+(corner if i == 0 and not end else 0)); w.box(a, b, Z2, ZC, -.14, .06, ST, 'flr', **Q); w.box(a, b, ZC+.6, TOP+.12, -.14, .04, ST, 'flrt', **Q); w.box(a-.02, b+.02, ZC-.55, ZC-.3, 0, .12, ST, 'flrtb', dens=.2)
    w.extrude(0, l, [(-.14, ZC), (.12, ZC+.02), (.16, ZC+.25), (.4, ZC+.36), (.44, ZC+.56), (-.14, ZC+.62)], ST, 0 if end else 1, 1 if end else 0, **K); w.box(0, l, TOP-.22, TOP, -.4, .02, ST, 'ftb', **K)
    w.face(0, l, ZS, Z2-.3, 0, ST, **Q); w.extrude(0, l, [(0, Z2-.3), (.12, Z2-.26), (.36, Z2-.16), (.4, Z2-.02), (-.14, Z2+.04)], ST, 0 if end else 1, 1 if end else 0, **K)
    for z0, z1, d in ((ZC+.02, ZC+.3, .14), (ZC+.3, ZC+.6, .42), (Z2-.28, Z2+.02, .36)): w.side(0 if end else l, z0, z1, -.14, d, ST, not end, **K)
    return X


def piers(w, X, l, pw, corner, end):
    for i, x in enumerate(X):
        a, b = max(0, x-pw/2-(corner if end and i == len(X)-1 else 0)), min(l, x+pw/2+(corner if i == 0 and not end else 0)); w.box(a, b, .8, ZS, -.5, 0, ST, 'flr', **Q); w.box(a-.03, b+.03, G, .8, -.5, .06, GN, 'flrt', **K); [w.box(a, b, z-.025, z+.025, -.005, .008, GN, 'f', dens=.12) for z in np.arange(1.4, ZS-.2, .6)]


def shop(w, a, b, kind, sign=None, aw=False):
    """Tall glazing: shop window, a dark band with a row of iron crests, and a long transom."""
    z0, z1, d = 3.4, 4.05, -.42; w.face(a, b, G, .42, d+.05, GN, **K); w.box(a, b, z0, z1, d-.05, d+.12, CR, 'ftb', **K); lights(w, a, b, z1, ZS, d, FR, None, 3, None, 3., .07); w.flat(a, b, ZS, d-.1, 0, ST, False, **K); w.flat(a, b, .42, d-.1, d+.05, GN, True, **K)
    n = int((b-a)/.3); [w.box(a+(i+.5)*(b-a)/n-.05, a+(i+.5)*(b-a)/n+.05, z1, z1+.16, d+.02, d+.08, CR, 'flrt', dens=.12) for i in range(n)]
    if kind == 'left': m = a+(b-a)*.52; lights(w, a, m, .42, z0, d, FR, None, 2, None, 3., .07); lights(w, m, b, .05, z0, d, SV, SV, 3, .7, 3., .08); w.face(m, b, G, .05, d+.06, GN, **K)
    elif kind == 'mid': m, q = a+(b-a)*.36, a+(b-a)*.64; lights(w, a, m, .42, z0, d, FR, None, 1, None, 3., .07); lights(w, q, b, .42, z0, d, FR, None, 1, None, 3., .07); lights(w, m, q, .05, z0, d-.05, FR, FR, 1, .72, 3., .1); w.face(m, q, G, .05, d+.06, GN, **K)
    else: lights(w, a, b, .42, z0, d, FR, None, 3, None, 3., .07)
    if sign: w.sign(sign, (a+b)/2, (z0+z1)/2, d+.14, min(3.9, b-a-.3), .46)
    if aw: awning(w, a+.03, b-.03, 2.75, 3.75, 1.35, [AW], .25)


def build(s):
    f = edge(s, O[1], O[2], 1); v = edge(s, O[2], O[3], 60); pw = 1.0
    X = frame(f, D, NB, pw, .35, True); piers(f, X, D, pw, .35, True); e = D/NB
    K_ = ['full', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'mid', 'left']; SG = [None]*7+['santiago', 'albunn']; A = (2, 3, 6)
    for i in range(NB): shop(f, X[i]+pw/2, X[i+1]-pw/2-(.35 if i == NB-1 else 0), K_[i], SG[i], i in A)
    for i in (3, 4, 5, 6): u = X[i]; sc.disc(f, u, 14.4, .24, .16, ST, n=10); f.box(u-.16, u+.16, 14.55, 15.2, .04, .16, ST, 'flrtb', **K)   # small carved figures on the centre piers
    # Lawrence Street: four stone bays, then plain red brick
    lw = 19.6; X = frame(v, lw, 4, .9, .45, False); piers(v, X, lw, .9, .45, False); [shop(v, X[i]+.45+(.45 if i == 0 else 0), X[i+1]-.45, 'full', None) for i in range(3)]; a, b = X[3]+.45, X[4]-.45; cut(v, a, b, G, ZS, [(a+.5, a+1.6, -.2, 2.3), (a+.4, b-.4, 3.4, 4.8)], ST, .3, -.1); v.face(a+.5, a+1.6, -.2, 2.3, -.35, FR, **K); lights(v, a+.4, b-.4, 3.4, 4.8, -.3, WS, WS, 3, None, 2., .07)
    m = (W-lw)/3; ops = [(lw+j*m+k*1.55+1.0, lw+j*m+k*1.55+2.1, lo, hi) for j in range(3) for k in range(3) for lo, hi in FL]; dr = [(lw+1.2, lw+2.4, -.4, 2.2), (lw+6.6, lw+9.6, -.4, 3.0), (lw+12.2, lw+15.2, -.4, 3.0)]; cut(v, lw, W, G, TOP-.3, ops+dr, RB, .2, -.1); [window(v, *o, -.24) for o in ops]; [v.face(a, b, lo, hi, -.28, FR, **K) for a, b, lo, hi in dr]; v.box(lw, W, TOP-.34, TOP-.1, -.4, 0, ST, 'ftb', **K)
    for a, b in ((O[3], O[0]), (O[0], O[1])): w = edge(s, a, b, 90); l = math.dist(a, b); w.face(0, l, G, TOP-.2, 0, RB, **Q); w.box(0, l, TOP-.24, TOP-.04, -.35, .05, ST, 'ftb', **K); n = int(l//4.6); [lights(w, (j+.5)*l/n-1.2, (j+.5)*l/n+1.2, lo, hi, .08, WS, WS, 3, .5, 2., .06) for j in range(n) for lo, hi in FL[1 if a is O[3] else 0:]]
    flat_roof(s, O, TOP-.25); R = local([(63.5, 226.), (69., 223.8), (71., 228.7), (65.5, 231.)], P[0], P[1]); x0, x1 = sorted((min(p[0] for p in R), max(p[0] for p in R))); y0, y1 = sorted((min(p[1] for p in R), max(p[1] for p in R))); R = [(x0-3, y0), (x1-3, y0), (x1-3, y1), (x0-3, y1)]
    for i in range(4): w = edge(s, R[i], R[(i+1) % 4], 95); w.face(0, math.dist(R[i], R[(i+1) % 4]), TOP-.3, 20.4, 0, RB, **Q); w.box(-.05, math.dist(R[i], R[(i+1) % 4])+.05, 20.3, 20.5, -.2, .06, FR, 'flrtb', **K)
    flat_roof(s, R, 20.42)


SITE = dict(id='osm-way-127291672', name='Valley Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=339, solids=[(TOP, O)])
