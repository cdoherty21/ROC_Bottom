"""Charlotte Square on the Loop, Charlotte Street at North Union Street (2019, SWBR): fifty apartments round an orange corner, on land that was the Inner Loop.

Outline: OSM way 975966254 (ODbL). Height: USGS LiDAR. Both street sides read by eye off photographs by the owners and the architects, one from the air; no photo pixels are used.
The two back walls are estimates.
Building frame: origin at the west end of the Charlotte Street front, x east along it, y north along Union Street, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut
from flats import window, rail, seams, lap, canopy, porch

P = [(-23.562, 512.993), (16.381, 494.101), (33.482, 529.622), (25.18, 533.503), (21.175, 535.584), (18.401, 530.112), (12.716, 532.589), (6.813, 519.399), (.213, 522.272), (-19.31, 532.793)]; O = local(P, P[0], P[1]); BASE = 7.3
CM, BK, GY, OR, WH, LN, SE, FR, RL, TR, SL, MT, BD = ('charlotteloop_'+n for n in ('block', 'brick', 'grey', 'orange', 'white', 'line', 'seam', 'frame', 'rail', 'handrail', 'slab', 'metal', 'board'))
TINT = {CM: 'a39d92', BK: '4b4a4d', GY: '8f8f90', OR: 'a55f24', WH: 'a7a498', LN: '918e84', SE: '64656a', FR: '24292d', RL: 'a9aba9', TR: '8d5a3a', SL: '91908b', MT: '32363a', BD: '2f3338'}
PAINT = {CM: ('pale', [1.02, .98, .9], .9, .45), BK: ('common', 4.3, .85, .45)}
ROUGH = {GY: .6, OR: .55, WH: .7, FR: .4, RL: .45, TR: .6, SL: .7, MT: .5, BD: .5}
L = O[1][0]; U = math.dist(P[1], P[2]); G = -.6; F = (4.1, 7.2, 10.3); H, HO = 13.9, 14.5; OV = .9


def win(w, c, h, z, d=0., shade=False, sm=False):
    o = (c-h/2, c+h/2, z+.85, z+2.45); return o


def put(w, ops, d=0., shades=False):
    for a, b, lo, hi in ops:
        window(w, a, b, lo, hi, FR, d-.1, 2 if b-a > 1 else 1, .5)
        if shades: canopy(w, a-.2, b+.2, hi+.12, .55+d, MT, .07, False)


def loggia(w, a, b, zs, d, dp, mid=False, top=OR):
    """Recessed balconies one over the other in a projecting wall, with an orange band at the upper slab."""
    for i, z in enumerate(zs):
        w.face(a, b, z, z+2.85, dp, GY, **Q); w.side(a, z, z+2.85, dp, d, GY, True, **Q); w.side(b, z, z+2.85, dp, d, GY, False, **Q); w.flat(a, b, z+2.85, dp, d, GY, False, **K); w.flat(a, b, z+.01, dp, d, SL, True, **K); m = (a+b)/2
        if mid: w.box(m-.08, m+.08, z, z+2.85, dp, d-.1, GY, 'flr', **K)
        for p, q in ((a, m), (m, b)) if mid else ((a, b),): lights(w, p+.35, min(q-.3, p+2.3), z+.08, z+2.3, dp+.08, FR, FR, 2, None, 2., .08)
        rail(w, a+.02, b-.02, z+.02, 0, d-.03, RL, TR, 1.05, .14, False); i and w.box(a, b, z-.42, z+.02, d-.04, d+.01, top, 'ftb', **K)


def upper(w, items, a, b, z0, z1, d, base):
    """Projecting two-storey box: items = (from, to, kind, ...) left to right."""
    fl = [z for z in F if z > z0-.1]
    for p, q, kind, *r in items:
        zt = z1-(.75 if kind == 'lap' else 0)
        if kind == 'log': loggia(w, p, q, fl, d, d-1.7, r[0]); w.face(p, q, fl[-1]+2.85, z1, d, GY, **K); w.face(p, q, z0, fl[0], d, GY, **K); [w.face(p, q, z+2.85, z+3.1, d, GY, **K) for z in fl[:-1]]; continue
        ops = [win(w, c, 1.25, z) for c in r[0] for z in fl]
        if kind == 'lap': w.face(p, q, z0, fl[0]+.35, d, GY, **K); lap(w, p, q, fl[0]+.35, zt, ops, WH, LN, .12, .2, d-.05); w.face(p, q, zt, z1, d, GY, **K); w.flat(p, q, zt, d-.05, d, GY, False, **K); put(w, ops, d-.05, base)
        else: cut(w, p, q, z0, z1, ops, GY, .12, d); seams2(w, p, q, z0, z1, d); put(w, ops, d, base)
    w.flat(a, b, z0, 0, d, GY, False, **K); w.box(a, b, z1, z1+.12, -.3, d+.05, SE, 'flrtb', **K)


def seams2(w, a, b, z0, z1, d): [w.box(a, b, z-.012, z+.012, d, d+.004, SE, 'f', dens=.1) for z in np.arange(z0+.8, z1, .8)]


def ground(w, us, fl2, a, b, doors, wins):
    """Concrete-block lower floors with dark brick round the house doors."""
    ops = [win(w, c, .85, F[0]) for c in fl2]+[(c-.5, c+.5, .55, 2.75) for c in doors]+[(c-.55, c+.55, 1.3, 2.8) for c in wins]; cut(w, a, b, G, us, ops, CM, .2); put(w, [o for o in ops if o[2] > 3]+[o for o in ops if 1.2 < o[2] < 3]); seams2(w, a, b, 0, us, 0)
    for c in doors:
        w.face(c-.5, c+.5, .55, 2.75, -.16, FR, **K); lights(w, c-.32, c+.32, 1.5, 2.6, -.1, FR, None, 1, None, 1., .05)
        for p, q, z0, z1 in ((c-1.5, c-.5, .55, 3.5), (c+.5, c+1.5, .55, 3.5), (c-.5, c+.5, 2.75, 3.5)): w.box(p, q, z0, z1, 0, .08, BK, 'flrtb', **Q)
        canopy(w, c-1.1, c+1.1, 2.85, 1.2, MT, .12); porch(w, c-1.6, c+1.7, .52, 1.8, SL, RL, TR, (c-.6, c+.6))


def build(s):
    w = edge(s, O[0], O[1], 1); xo = L-12.6
    # Charlotte Street
    ground(w, 6.95, [1.8, 4.3, 7., 10., 13., 16., 19.6], 0, 22.6, [2.4, 8., 13.6, 19.2], [4.9, 10.8, 16.4]); cut(w, 22.6, xo, G, 3.6, [(23.9, 25.3, 1.1, 2.8), (27.2, 30.2, .3, 3.)], CM, .2); window(w, 23.9, 25.3, 1.1, 2.8, FR, -.1, 2); lights(w, 27.2, 30.2, .3, 3., -.12, FR, FR, 2, None, 3., .08)
    upper(w, [(0, 4.2, 'lap', [2.3]), (4.2, 5.9, 'log', False), (5.9, 11.4, 'lap', [7.3, 9.9]), (11.4, 17.2, 'log', True), (17.2, 22.6, 'pan', [19.9])], 0, 22.6, 6.95, H, OV, True)
    upper(w, [(22.6, 26.2, 'log', False), (26.2, xo, 'pan', [28.9])], 22.6, xo, 3.6, H, OV, True); w.side(22.6, 3.6, 6.95, 0, OV, GY, False, **K); w.side(0, 6.95, H, 0, OV, GY, False, **K)
    # orange corner: Charlotte face, open corner balconies, Union face
    e = edge(s, O[1], O[2], 20); xb = L-4.3; yb = 2.9; yo = 11.; zb = 3.7
    w.face(xo, xb, zb, HO, OV, OR, **Q); w.side(xo, zb, HO, 0, OV, OR, False, **Q); e.face(yb, yo, zb, HO, .5, OR, **Q); e.side(yo, zb, HO, 0, .5, OR, True, **Q); [w.box(x-.012, x+.012, zb, HO, OV, OV+.004, SE, 'f', dens=.1) for x in np.arange(xo+1., xb, 1.05)]; [e.box(y-.012, y+.012, zb, HO, .5, .504, SE, 'f', dens=.1) for y in np.arange(yb+.9, yo, 1.05)]; [w.box(xo, xb, z-.012, z+.012, OV, OV+.004, SE, 'f', dens=.1) for z in F[1:]]
    for q, a, b, d, sh in ((w, xo+1.3, xo+5., OV, True), (e, yb+.5, yb+3.6, .5, False)):
        ops = [((a+b)/2-.75, (a+b)/2+.75, z+.75, z+2.55) for z in F]; cut(q, a, b, zb+.5, HO-.7, ops, GY, .12, d+.22); [q.side(k, zb+.5, HO-.7, d, d+.22, GY, g, **K) for k, g in ((a, False), (b, True))]; q.flat(a, b, zb+.5, d, d+.22, GY, False, **K); q.flat(a, b, HO-.7, d, d+.22, GY, True, **K); put(q, ops, d+.22, sh)
    for y in (yb+4.9, yb+6.9): [(e.box(y-.42, y+.42, z+.45, z+2.65, .5, .56, FR, 'flrtb', **K), window(e, y-.36, y+.36, z+.5, z+2.6, FR, .57, 1)) for z in F]
    dp = -2.2
    for i, z in enumerate(F):
        z1 = z+3.1 if i < 2 else HO-1.1; w.face(xb, L, z, z1, dp, OR, **Q); w.side(xb, z, z1, dp, OV, OR, True, **Q); e.face(0, yb, z, z1, dp, OR, **Q); e.side(yb, z, z1, dp, .5, OR, False, **Q); lights(w, xb+.4, L-2.6, z+.1, z+2.3, dp+.1, FR, FR, 2, None, 2., .08); q = [(xb, -OV), (L+.5, -OV), (L+.5, yb), (xb, yb)]
        t = .95 if i else .45
        for a, b in ((q[0], q[1]), (q[1], q[2])): v = edge(s, a, b, 30); l = math.dist(a, b); v.face(0, l, z-.35, z+t-.35, 0, GY if i else OR, **K); rail(v, .02, l-.02, z+t-.35, 0, 0, RL, TR, .62 if i else .85, .14, False)
        s.quad([(*q[0], z+.02), (*q[1], z+.02), (*q[2], z+.02), (*q[3], z+.02)], SL, dens=.3); s.quad([(*q[0], z-.35), (*q[3], z-.35), (*q[2], z-.35), (*q[1], z-.35)], GY if i else OR, dens=.3)
    q = [(xb, -OV), (L+.5, -OV), (L+.5, yb), (xb, yb)]
    for i, (a, b) in enumerate(((q[0], q[1]), (q[1], q[2]))): v = edge(s, a, b, 31); l = math.dist(a, b); v.face(0, l, HO-1.3, HO, 0, OR, **K); v.face(0, l, zb, F[0]-.35, 0, OR, **K); i == 0 and (v.box(.1, l-.1, HO-1.35, HO+.05, 0, .1, BD, 'flrtb', **K), v.sign('name', l/2, HO-.42, .12, 4., .36), v.sign('loop', l/2, HO-.95, .12, 2.8, .26))
    s.quad([(*q[0], HO-1.3), (*q[3], HO-1.3), (*q[2], HO-1.3), (*q[1], HO-1.3)], OR, dens=.3); s.quad([(xo, -OV, zb), (xo, 6., zb), (L+.5, 6., zb), (L+.5, -OV, zb)], GY, dens=.3); s.quad([(L, 0, zb), (L, yo, zb), (L+.5, yo, zb), (L+.5, 0, zb)], GY, dens=.3)
    # shop glass under the corner
    cut(w, xo, L, G, zb, [(xo+.7, xo+3., .05, 3.2), (xo+4., L-1., .35, 3.2)], CM, .2); lights(w, xo+.7, xo+3., .05, 3.2, -.12, FR, FR, 2, .74, 3., .1); lights(w, xo+4., L-1., .35, 3.2, -.12, FR, FR, 5, .75, 3., .08); cut(e, 0, yo, G, zb, [(1., 9.8, .35, 3.2)], CM, .2); lights(e, 1., 9.8, .35, 3.2, -.12, FR, FR, 6, .75, 3., .08)
    # Union Street beyond the corner
    y1 = 17.6; ops = [(c-h/2, c+h/2, z+.8, z+2.5) for c, h in ((12.4, .7), (14.3, .7), (16.2, 1.)) for z in F]; cut(e, yo, y1, 3.6, H, ops, CM, .2); put(e, ops); seams2(e, yo, y1, 3.6, H, 0); cut(e, yo, y1, G, 3.6, [(11.5, 12.5, .3, 3.1), (13.6, 14.6, .3, 3.1), (15.4, 17.2, .05, 3.)], CM, .2); [lights(e, a, b, lo, hi, -.12, FR, FR, 1 if b-a < 1.5 else 2, .75, 3., .08) for a, b, lo, hi in ((11.5, 12.5, .3, 3.1), (13.6, 14.6, .3, 3.1), (15.4, 17.2, .05, 3.))]; e.box(14.9, 17.7, 3.1, 3.6, 0, 2.2, MT, 'flrtb', **K); e.box(yo, y1, H, H+.12, -.3, .05, SE, 'flrtb', **K)
    ground(e, 6.95, [18.6, 20.6, 23.4, 25.6, 28.6, 31., 34., 36.6], y1, U, [20.4, 26.2, 32., 36.8], [23.2, 29.2, 34.6]); upper(e, [(y1, 23.6, 'pan', [21.3]), (23.6, 29., 'log', True), (29., 36.4, 'lap', [31., 34.4]), (36.4, U, 'log', False)], y1, U, 6.95, H, OV, False); e.side(y1, 6.95, H, 0, OV, GY, False, **K)
    # backs
    n = len(O)
    for i in range(2, n):
        a, b = O[i], O[(i+1) % n]; v = edge(s, a, b, 40+i); l = math.dist(a, b); k = int(l//4.6); op = [((j+.5)*l/k-.6, (j+.5)*l/k+.6, z+.85, z+2.45) for j in range(k) for z in (.4,)+F] if k else []; cut(v, 0, l, G, H, op, CM if i % 2 else GY, .12); put(v, op); v.box(0, l, H, H+.12, -.3, .05, SE, 'flrtb', **K)
    flat_roof(s, O, H-.05); r = [(xo, -OV), (L+.5, -OV), (L+.5, yo), (xo, yo)]; flat_roof(s, r, HO); [edge(s, a, b, 60).face(0, math.dist(a, b), H-.1, HO, 0, OR, **K) for a, b in ((r[2], r[3]), (r[3], r[0]))]; r = [(L-10., 14.), (L-4., 14.), (L-4., 19.), (L-10., 19.)]; [edge(s, r[i], r[(i+1) % 4], 62).face(0, math.dist(r[i], r[(i+1) % 4]), H-.1, H+2.6, 0, BK, **Q) for i in range(4)]; flat_roof(s, r, H+2.6)
    green(s)


def green(s):
    """Picnic tables on their pads and benches on the lawn across Charlotte Street, as in a news photograph of June 2026 (Rochester Beacon, looked at only); exact spots are estimates."""
    import streetlife as sl, terrain
    for x, y, a in ((6., 463.5, 20), (-2.5, 467., 20)): (u, v), = local([(x, y)], P[0], P[1]); z = terrain.height(x, y)-BASE; sl.slab(s, u-1.9, u+1.9, v-1.5, v+1.5, z-.2, z+.07, 'concrete'); sl.picnic(s, u, v, z+.07, a, 'black')
    for x, y, a in ((-24., 476.5, 70), (-26., 471.8, 70), (-28., 467.1, 70), (-20., 477.5, -20)): (u, v), = local([(x, y)], P[0], P[1]); z = terrain.height(x, y)-BASE; sl.slab(s, u-1.1, u+1.1, v-.7, v+.7, z-.2, z+.05, 'concrete'); sl.bench(s, u, v, z+.05, a, 'woodslat', 'black')


SITE = dict(id='osm-way-975966254', name='Charlotte Square on the Loop', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=2019, solids=[(H, O)])
