"""The stone church of Bethel Christian Fellowship, East Avenue at Anson Place: built in 1885 for Asbury Methodist Church, architect A. J. Warner.

Outline: OSM way 127291655 (ODbL). Roof heights: USGS LiDAR; both towers were scaled from the photographs against the LiDAR ridge.
Read by eye off three photographs (Monroe County genealogy site; two on Yelp, one of them from the air); no photo pixels are used.
A tree hides the middle of the front there: the three tall windows over the porch, the east side and the plain additions behind are estimates.
Building frame: origin at the front's east corner, x west along East Avenue, y south into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe, ring
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof, up, out
from village import lights, frame_of, hip

P = [(24.976, 250.849), (2.169, 260.216), (-4.659, 243.697), (-17.316, 248.903), (-20.977, 240.035), (-30.734, 216.437), (-32.274, 212.716), (-15.88, 205.982), (-22.268, 190.539), (-19.502, 177.881), (-7.255, 172.854)]; O = local(P, P[0], P[1]); BASE = 8.25
R, S, SH, CU, FR, LV, DR, ST2, TR, BD = ('asbury_'+n for n in ('rock', 'smooth', 'shingle', 'copper', 'frame', 'louver', 'door', 'stucco', 'trim', 'board'))
TINT = {R: '94805a', S: '8f7d5d', SH: '7d5f49', CU: '6fa08c', FR: '2b2723', LV: '4a3029', DR: '3a241b', ST2: 'a98852', TR: 'b5a688', BD: '1b1916'}
PAINT = {R: ('rockface', [1.12, .84, .52], .92, .7), S: ('pale', [.92, .8, .58], .9, 1), ST2: ('pale', [1.08, .87, .5], .9, .7), TR: ('pale', [1.12, 1.03, .82], .88, .7)}
ROUGH = {SH: .95, CU: .7, FR: .5, LV: .8, DR: .6, BD: .6}
G = -.7; C = 12.1; NX = (.5, 24.0); EV, RZ = 10., 20.1; EX, EY = (0., 6.7), (.9, 7.6); WX = (17.7, 24.5)


def rows(w, a, b, z0, R_, mat=R):
    """Wall built up in strips: (top, openings) from the bottom."""
    for top, it in R_: cells(w, a, b, z0, top, mat, it, 0, .3) if it else w.face(a, b, z0, top, 0, mat, **Q); z0 = top


def win(w, c, h, lo, zs, k=1, mat='glass', fr=FR, bars=0):
    e = -.24; top = zs+(h if k else 0); e_ = float(sc.rng.integers(0, 200)); sc.glass(w, c-h, c+h, lo, top, e, 0, (c-h-.8, lo-.9), None, None) if mat == 'glass' else w.face(c-h, c+h, lo, top, e, mat, **K)
    if mat == LV: [w.box(c-h, c+h, z, z+.07, e, e+.13, LV, 'ftb', dens=.12) for z in np.arange(lo+.1, top-.1, .27)]
    else:
        for g in (-1, 1): w.box(c+g*(h-.035)-.035, c+g*(h-.035)+.035, lo, zs, e, e+.07, fr, 'flr', dens=.12)
        [w.box(c-h, c+h, z-.02, z+.02, e, e+.05, fr, 'ftb', dens=.12) for z in np.linspace(lo, zs, bars+2)[1:]]
        if bars > 1: w.box(c-.02, c+.02, lo, top, e, e+.05, fr, 'flr', dens=.12)
    w.box(c-h-.1, c+h+.1, lo-.16, lo, 0, .08, S, 'flrtb', dens=.15)


def spire(s, x0, x1, y0, y1, z, top, octo):
    """Shingled roof with copper hips: a plain pyramid, or eight sides rising out of a square."""
    o = .35; x0, x1, y0, y1 = x0-o, x1+o, y0-o, y1+o; m = np.array([(x0+x1)/2, (y0+y1)/2]); A = np.array([*m, top]); Cn = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4):
        w = edge(s, Cn[i], Cn[(i+1) % 4]); l = math.dist(Cn[i], Cn[(i+1) % 4]); w.box(0, l, z-.28, z, -.3, 0, S, 'fb', **K); w.box(.1, l-.1, z-.6, z-.28, -.3, -.18, S, 'fb', **K)
    if not octo:
        for i in range(4): up(s, [(*Cn[i], z), (*Cn[(i+1) % 4], z), A, A], SH, dens=.08); tube(s, [(*Cn[i], z+.03), tuple(A)], .06, CU, 5)
    else:
        r = (x1-x0)/2; k = math.tan(math.pi/8)*r; V = [m+np.array(v) for v in ((-k, -r), (k, -r), (r, -k), (r, k), (k, r), (-k, r), (-r, k), (-r, -k))]
        for i in range(8): p, q = V[i], V[(i+1) % 8]; up(s, [(*p, z), (*q, z), A, A], SH, dens=.08); tube(s, [(*p, z+.03), tuple(A)], .05, CU, 5)
        for i, j in ((1, 1), (3, 2), (5, 3), (7, 0)):
            p, q = V[i], V[(i+1) % 8]; f = .3; h = (p+q)/2*(1-f)+m*f; H = np.array([*h, z+(top-z)*f]); c = (*Cn[j], z); up(s, [(*p, z), c, H, H], SH, dens=.08); up(s, [c, (*q, z), H, H], SH, dens=.08); tube(s, [c, tuple(H)], .05, CU, 5)
    lathe(s, (*m, top-.15), [(.1, 0), (.1, .25), (.2, .4), (.22, .55), (.12, .72), (.0, .8)], CU, 10)


def towers(s):
    (x0, x1), (y0, y1) = EX, EY; F = [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]     # spire tower
    for i, (a, b) in enumerate(F):
        w = edge(s, a, b, i); l = 6.7; c = l/2; it = [(c-1.05, .58), (c+1.05, .58)]; street = i in (0, 3)
        rows(w, 0, l, G if street else 8, ([(5., [(c, .5, 1.9, 3.6, 0)]), (9.5, [(c, .4, 6.3, 8.2, 1)])] if street else [])+[(14.2, [(c+.9, .3, 12.3, 13.5, 1)]), (16., [(c-1.05, .27, 14.6, 15.4, 1), (c+1.05, .27, 14.6, 15.4, 1)]), (22.4, [(*j, 16.5, 20.1, 1) for j in it])]); [win(w, *j, 16.5, 20.1, 1, LV) for j in it]; [win(w, c+g*1.05, .27, 14.6, 15.4) for g in (-1, 1)]; win(w, c+.9, .3, 12.3, 13.5)
        if street: win(w, c, .5, 1.9, 3.6, 0); win(w, c, .4, 6.3, 8.2)
        [hood(w, curve(j[0], 20.1, .6), curve(j[0], 20.1, .82), .07, 0, S) for j in it]; w.box(-.05, l+.05, 19.9, 20.08, 0, .05, S, 'ftb', **K); [w.box((k+.3)*l/10, (k+.7)*l/10, 21.4, 21.8, 0, .14, S, 'flrb', dens=.15) for k in range(10)]; w.box(-.1, l+.1, 21.8, 22.3, 0, .16, S, 'flrb', **K)
        if street: w.box(-.12, l+.12, G, .9, 0, .15, R, 'flrt', **Q)
    spire(s, x0, x1, y0, y1, 22.5, 38.4, True)
    x0, x1 = WX; F = [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]                           # square tower
    for i, (a, b) in enumerate(F):
        w = edge(s, a, b, 10+i); l = math.dist(a, b); c = l/2; it = [(c-1.15, .3, 13.7, 14.8, 1), (c+1.15, .3, 13.7, 14.8, 1)]
        if i == 0: rows(w, 0, l, G, [(5.2, [(c-1.6, .42, 1.8, 3.9, 0), (c-.1, .42, 1.8, 3.9, 0)]), (12.8, [(c+.1, .32, 10.6, 11.6, 1)])]); [win(w, c+u, .42, 1.8, 3.9, 0) for u in (-1.6, -.1)]; win(w, c+.1, .32, 10.6, 11.6)
        elif i == 1: rows(w, 0, l, G, [(5., [(c+1.9, .42, 1.8, 3.4, 0)]), (12.8, [(c, .24, 6.6, 11.9, 0)])]); win(w, c+1.9, .42, 1.8, 3.4, 0); win(w, c, .24, 6.6, 11.9, 0, bars=4)
        else: w.face(0, l, 8, 12.8, 0, R, **Q)
        rows(w, 0, l, 12.8, [(16.2, it)]); [win(w, *k) for k in it]; w.box(-.06, l+.06, 15.85, 16.05, 0, .1, S, 'flrb', **K)
        if i < 2: w.box(-.12, l+.12, G, .9, 0, .15, R, 'flrt', **Q)
    spire(s, x0, x1, y0, y1, 16.2, 25., False)
    # little chapel with a copper roof at its foot
    q = [(24.5, 2.6), (26.3, 3.1), (27.2, 4.6), (27.2, 6.2), (26.3, 7.6), (24.5, 8.1)]
    for a, b in zip(q, q[1:]): w = edge(s, a, b, 20); l = math.dist(a, b); w.face(0, l, G, 5., 0, R, **Q); lights(w, l/2-.35, l/2+.35, 2., 3.7, .08, FR, None, 1, None, 1., .06); w.box(-.1, l+.1, 4.8, 5.05, -.1, .2, S, 'flrb', **K); up(s, [(*a, 5.05), (*b, 5.05), (24.5, 5.35, 8.), (24.5, 5.35, 8.)], CU, dens=.08)


def front(s):
    a, b = 6.2, 18.; w = edge(s, (0, 0), (24.7, 0), 30); ar = [(C-2.95, 1.12, .7, 3.2, 1), (C, 1.12, .7, 3.2, 1), (C+2.95, 1.12, .7, 3.2, 1)]; tl = [(C+u, .62, 7., 9.4, 1) for u in (-2.95, 0, 2.95)]; sm = [(C+u, .32, 11.9, 12.9, 1) for u in (-3.2, 0, 3.2)]
    w.face(a, b, G, .65, 0, R, **Q); cells(w, a, b, .65, 6.2, R, ar, 0, .7); rows(w, a, b, 6.2, [(11.2, tl), (14.6, sm)]); [win(w, *t, bars=3) for t in tl]; [win(w, *t) for t in sm]; [hood(w, curve(c, 3.2, 1.14), curve(c, 3.2, 1.5), .06, 0, S) for c, *_ in ar]; [hood(w, curve(c, 9.4, .64), curve(c, 9.4, .9), .06, 0, S) for c, *_ in tl]
    w.face(C-4.4, C+4.4, .5, 5., -2.6, R, **Q); w.flat(C-4.4, C+4.4, .7, -2.6, 0, S, True, **K); w.flat(C-4.4, C+4.4, 4.6, -2.6, -.7, S, False, **K); [w.side(C+g*4.4, .5, 5., -2.6, 0, R, g < 0, **K) for g in (-1, 1)]
    for c, *_ in ar: w.box(c-.85, c+.85, .7, 3.4, -2.6, -2.5, DR, 'flrt', **K); w.box(c-.02, c+.02, .7, 3.3, -2.5, -2.48, BD, 'f', **K); [w.box(c+g*.42-.25, c+g*.42+.25, 1., 3., -2.5, -2.46, DR, 'flrtb', dens=.15) for g in (-1, 1)]
    for c in (C-1.475, C+1.475): p = w.pt(c, 0, .02); lathe(s, (p[0], p[1], .7), [(.2, 0), (.2, .15), (.14, .2), (.13, 2.1), (.24, 2.45), (.26, 2.5)], S, 10)
    [w.box(C-4.4, C+4.4, G, .7-.17*k, 0, .35*k, S, 'flrt', dens=.2) for k in range(4, 0, -1)]
    w.box(C-3.1, C+3.1, 4.95, 5.6, 0, .08, BD, 'flrtb', **K); w.sign('name', C, 5.27, .1, 5.8, .36)
    w.box(a-.1, b+.1, 14.5, 14.85, 0, .2, S, 'flrtb', **K); RT = 20.35; out(w, [w.pt(a, 14.6, 0), w.pt(b, 14.6, 0), w.pt(C, RT-.1, 0), w.pt(C, RT-.1, 0)], R, **Q)
    for g in (-1, 1): e = (a-.35 if g < 0 else b+.35); p0 = np.array(w.pt(e, 14.55, .32)); p1 = np.array(w.pt(C, RT+.05, .32)); dn = np.array([0, 0, -.42]); bk = np.array(w.pt(0, 0, -7.))-np.array(w.pt(0, 0, .32)); out(w, [p0+dn, p1+dn, p1, p0], S, **K); up(s, [p0, p1, p1+bk, p0+bk], SH, dens=.08); s.quad([p0+dn, p0+dn-np.array(w.n)*.32, p1+dn-np.array(w.n)*.32, p1+dn] if g < 0 else [p1+dn, p1+dn-np.array(w.n)*.32, p0+dn-np.array(w.n)*.32, p0+dn], S, **K)
    for u, g in ((a, False), (b, True)): w.side(u, G, 14.6, -.95, 0, R, g, **Q)
    ring(w, C, 16.9, .98, 1.32, .1, 0, S, n=24); sc.disc(w, C, 16.9, .98, .03, LV, n=24); ring(w, C, 16.9, .55, .62, .07, .03, FR, n=20); [w.box(C-.95, C+.95, 16.87, 16.93, .03, .07, FR, 'ftb', **K), w.box(C-.03, C+.03, 15.95, 17.85, .03, .07, FR, 'flr', **K)]


def body(s):
    x0, x1 = NX; y0, y1 = 1.2, 44.; o = .4; xm = C; ye = y1-10.5; rz = RZ; ez = EV
    up(s, [(x1+o, y0, ez), (x1+o, y1+o, ez), (xm, ye, rz), (xm, y0, rz)], SH, dens=.08); up(s, [(x0-o, y1+o, ez), (x0-o, y0, ez), (xm, y0, rz), (xm, ye, rz)], SH, dens=.08); up(s, [(x1+o, y1+o, ez), (x0-o, y1+o, ez), (xm, ye, rz), (xm, ye, rz)], SH, dens=.08)
    hip(s, (12., 36., 26., 44.), ez, 19.5, 'x', SH, S, .4); flat_roof(s, [(x0, 7), (x1, 7), (x1, 43.5), (x0, 43.5)], ez-.2, 'roof')
    e = edge(s, (x0, y1), (x0, EY[1]), 40); l = y1-EY[1]; e0 = [(3.+i*4.1, .8, 4.2, 7.2, 1) for i in range(8)]; rows(e, 0, l, G, [(3.2, None), (ez, e0)]); [win(e, *k, bars=3) for k in e0]; [lights(e, k[0]-.5, k[0]+.5, .6, 2.1, .08, FR, None, 1, None, 1.5, .06) for k in e0]; e.box(0, l, ez-.35, ez, 0, .3, S, 'flrb', **K); [e.box(k[0]+1.75, k[0]+2.35, G, 7.6, 0, .4, R, 'flrt', **Q) for k in e0[:-1]]
    w = edge(s, (x1, EY[1]), (x1, 18.), 45); l = 18-EY[1]; k0 = [(2.4, .8, 4.6, 7.4, 1), (5.4, .8, 4.6, 7.4, 1), (8.4, .8, 4.6, 7.4, 1)]; rows(w, 0, l, G, [(4., None), (ez, k0)]); [win(w, *k, bars=3) for k in k0]; w.box(0, l, ez-.35, ez, 0, .3, S, 'flrb', **K); edge(s, (x1, 18.), (x1, 26.), 46).face(0, 8, 7.5, ez, 0, R, **Q)
    for a, b in (((24., 26.), (36., 26.)), ((36., 26.), (36., 44.)), ((36., 44.), (0.5, 44.))): w = edge(s, a, b, 50); w.face(0, math.dist(a, b), 7.5, ez, 0, R, **Q)
    w = edge(s, (36.2, 26.), (36.2, 44.), 55); out(w, [w.pt(6.2, 9.9, 0), w.pt(11.8, 9.9, 0), w.pt(9, 13.4, 0), w.pt(9, 13.4, 0)], R, **Q); lights(w, 8.5, 9.5, 10.4, 11.6, .08, FR, None, 1, None, 1., .06)
    for g in (-1, 1): p = [(36.5, 35+g*3.1, 9.8), (36.5, 35, 13.65), (31., 35, 13.65), (34.5, 35+g*3.1, 9.8)]; up(s, p, SH, dens=.08)
    # plain additions behind: tan stucco, flat roofs
    L_ = [(24., 17.9), (38.4, 17.9), (38.4, 27.5), (38.5, 57.), (20.8, 57.), (20.8, 73.7), (13.4, 84.4), (.2, 84.4), (.3, 44.), (.6, 44.)]
    for i in range(len(L_)-1):
        a, b = L_[i], L_[i+1]; w = edge(s, a, b, 60+i); l = math.dist(a, b); w.face(0, l, G, 8.2, 0, ST2, **Q); w.box(-.03, l+.03, 7.7, 8.25, -.3, .12, TR, 'flrtb', **K); n = max(int(l//4.2), 1) if l > 2 else 0
        if i == 0: lights(w, 5.4, 8.6, .9, 3.6, .1, FR, FR, 4, .75, 3., .08); w.box(5.0, 9.0, 3.7, 4., 0, 1.6, TR, 'flrtb', **K); [w.box(5.0, 9.0, G, .9-.2*k, 0, 1.2+.35*k, TR, 'flrt', dens=.2) for k in range(5, -1, -1)]; [w.box(u-.18, u+.18, .9, 3.7, 1.1, 1.45, TR, 'flrb', **K) for u in (5.3, 8.7)]; [lights(w, u-.7, u+.7, 4.8, 6.8, .08, FR, None, 2, None, 2., .06) for u in (2.5, 7., 11.5)]
        else: [lights(w, (j+.5)*l/n-.7, (j+.5)*l/n+.7, lo, lo+1.6, .08, FR, None, 2, None, 2., .06) for j in range(n) for lo in (1.2, 5.)]
    flat_roof(s, L_+[(24., 44.)], 7.9)


def build(s): towers(s); front(s); body(s)


SITE = dict(id='osm-way-127291655', name='Bethel Christian Fellowship, stone church', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1885, solids=[(8.2, O), (16., [(0, 0), (24.5, 0), (24.5, 44), (0, 44)]), (30., [(0, .9), (6.7, .9), (6.7, 7.6), (0, 7.6)]), (17., [(26., 26.), (36., 26.), (36., 44.), (26., 44.)])])
