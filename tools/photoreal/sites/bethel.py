"""Bethel Christian Fellowship, 321 East Avenue at Union Street: the church's newer hall, two shades of tan stucco with pale columns, green lattice windows and a tiled corner tower.

Outline: OSM way 127291658 (ODbL). Height: USGS LiDAR. Union Street front read by eye off a photograph from the air and a street panorama, the garden side off a third (all on Yelp); no photo pixels are used.
The East Avenue side is only seen at an angle, and the south and east walls are estimates.
Building frame: origin at the north end of the main front, x south along Union Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof, up
from village import lights, frame_of, cut, arched, hip

P = [(-54.513, 261.385), (-63.846, 238.107), (-59.92, 235.573), (-60.859, 232.579), (-53.322, 229.199), (-54.498, 226.2), (-56.221, 221.796), (-50.833, 219.695), (-49.105, 223.999), (-47.809, 227.216), (-39.3, 223.928), (-40.483, 220.952), (-30.734, 216.437), (-20.977, 240.035), (-17.316, 248.903), (-16.645, 254.53), (-18.689, 258.94), (-22.496, 261.359), (-20.865, 266.989), (-32.603, 275.568), (-42.335, 278.527), (-45.414, 273.186), (-47.955, 273.387)]; O = local(P, P[0], P[1]); BASE = 7.6
T, C_, BR, GR, GF, FR, TL, MT, RD = ('bethel_'+n for n in ('tan', 'pale', 'brick', 'green', 'lattice', 'frame', 'tile', 'metal', 'red'))
TINT = {T: 'a98549', C_: 'b7aa8c', BR: '74382b', GR: '2f6152', GF: '86a89b', FR: '23272a', TL: '7f5636', MT: '24262a', RD: '7d1f20'}
PAINT = {T: ('pale', [1.09, .85, .46], .92, .7), C_: ('pale', [1.12, 1.04, .84], .9, .7), BR: ('common', 4.3, .85, .7)}
ROUGH = {GR: .5, GF: .45, FR: .4, TL: .9, MT: .45}
L = O[1][0]; G = -.6; H, HT, HL = 10.1, 13.5, 5.6; E0, E1 = 4.6, L-4.6


def cap(w, a, b, z, d=0., out=.32, h=.5, m=1): w.extrude(a, b, [(d, z), (d+.08, z+.03), (d+.1, z+h*.4), (d+out, z+h*.7), (d+out, z+h), (d-.3, z+h)], C_, m, m, **K)


def knob(w, u, z): w.box(u-.24, u+.24, z-.24, z+.24, 0, .09, GR, 'flrtb', dens=.2); w.box(u-.13, u+.13, z-.13, z+.13, .09, .15, GR, 'flrtb', dens=.2)


def column(w, a, b, top, d=.45):
    w.box(a, b, G, .95, 0, d+.08, BR, 'flrt', **K); w.box(a, b, .95, top, 0, d, C_, 'flr', **Q); [w.box(a-.0, b+.0, z-.025, z+.025, d, d+.004, T, 'f', dens=.15) for z in np.arange(2.2, top-1.6, 1.2)]
    w.box(a-.06, b+.06, top-1.45, top-1.3, 0, d+.08, C_, 'flrtb', **K); w.box(a-.08, b+.08, top-.2, top, 0, d+.12, C_, 'flrtb', **K); w.box(a-.2, b+.2, top, top+.22, 0, d+.26, C_, 'flrtb', **K)


def pylon(w, a, b):
    column(w, a, a+1.2, 11.9); column(w, b-1.2, b, 11.9); l, r = a+1.2, b-1.2; w.face(l, r, 3.2, HT-.4, 0, T, **Q); [w.side(u, G, 3.2, -1.1, 0, C_, g, **K) for u, g in ((l, True), (r, False))]; w.flat(l, r, 3.2, -1.1, 0, T, False, **K); lights(w, l, r, .32, 3.2, -1.1, FR, FR, 2, .72, 3., .1); w.face(l, r, G, .32, 0, C_, **K); w.flat(l, r, .32, -1.2, 0, C_, True, **K); w.box(l, r, G, .1, 0, .75, C_, 'flrt', **K); w.box(l, r, G, -.1, 0, 1.1, C_, 'flrt', **K)
    [w.face(p, q, 11.9, HT-.4, 0, T, **Q) for p, q in ((a, l), (r, b))]; [knob(w, (a+b)/2, z) for z in (6.1, 8.4)]; w.box((a+b)/2-.16, (a+b)/2+.16, 4.2, 4.6, 0, .3, FR, 'flrtb', **K); cap(w, a, b, HT-.45)


def front(s):
    w = edge(s, O[0], O[1], 1); pylon(w, 0, E0); pylon(w, E1, L); m = L/2; W_ = [(5.2, 8.0), (m-2.2, m+2.2), (L-8.0, L-5.2)]
    cut(w, E0, E1, 4.6, 11.4, [(a, b, 5., 9.3) for a, b in W_], C_, .3); w.face(E0, E1, .9, 4.6, -.1, C_, **Q); w.box(E0, E1, G, .95, -.1, .1, BR, 'ft', **K); w.box(E0, E1, 4.62, 4.86, -.1, .2, C_, 'ftb', **K); w.box(E0, E1, 9.75, 9.85, 0, .05, C_, 'ftb', **K); cap(w, E0, E1, 11.35, 0, .3, .4, 0)
    for a, b in W_:
        n = 2 if b-a < 3 else 4; lights(w, a, b, 5., 9.3, -.18, GF, GF, n, .5, 3., .09); e = (b-a)/n
        for i in range(n):
            for z0, z1 in ((5., 7.15), (7.15, 9.3)): u0, u1 = a+i*e, a+(i+1)*e; q = lambda u, z: w.pt(u, z, -.14); tube(s, [q(u0, z0), q(u1, z1)], .022, GF, 4); tube(s, [q(u0, z1), q(u1, z0)], .022, GF, 4); w.box(u0, u1, (z0+z1)/2-.02, (z0+z1)/2+.02, -.17, -.12, GF, 'ftb', dens=.12); w.box((u0+u1)/2-.02, (u0+u1)/2+.02, z0, z1, -.17, -.12, GF, 'flr', dens=.12)
        w.box(a, b, .95, 4.05, -.1, -.05, T, 'flrtb', **K); [w.box(u-.42, u+.42, 1., 3.4, -.05, .0, T, 'flrt', **K) for u in (((a+b)/2,) if n == 2 else ((a+b)/2-1.05, (a+b)/2+1.05))]
    w.sign('name', m, 10.6, .06, 10.4, .72)
    # set-back parapet of the hall
    p = edge(s, (E0, 1.2), (E1, 1.2), 3); l = E1-E0; p.face(0, l, 11.5, HT-.35, 0, T, **Q); [p.box(u, u+1.7, 11.5, HT-.35, 0, .05, C_, 'flr', **K) for u in (2.7, l/2-.85, l-4.4)]; cap(p, 0, l, HT-.4, 0, .25, .4, 0)
    flat_roof(s, [(E0, 0), (E1, 0), (E1, 1.2), (E0, 1.2)], 11.5)


def build(s):
    front(s); A = O[-1]; n_ = lambda p, q, d: (p[0]-(q[1]-p[1])/math.dist(p, q)*d, p[1]+(q[0]-p[0])/math.dist(p, q)*d); A2, B2 = n_(A, O[0], 4.), n_(O[0], A, -4.)
    # hall: sides and back, over the lower roofs
    for a, b, z0 in (((L, 0), (L, 36), G), ((L, 36), (0, 36), 9.5), ((0, 36), (0, 0), 5.)):
        w = edge(s, a, b, 5); l = math.dist(a, b); w.face(0, l, z0, 11., 0, T, **Q); w.face(0, l, 11., HT-.4, 0, C_, **Q); cap(w, 0, l, HT-.45, 0, .25, .45, 0); [w.box(u-.4, u+.4, 10., HT-.4, 0, .1, C_, 'flr', **K) for u in np.arange(3, l-1, 4.2)]
        if a == (L, 0): [knob(w, 1.7, z) for z in (5.6, 8.2, 10.6)]
    flat_roof(s, [(0, 0), (L, 0), (L, 36), (0, 36)], HT-.1)
    # wings round it
    RG = [O[1], O[2], O[3], O[4], O[9], O[10], O[11], O[12], O[13], O[14], O[15], O[16], O[17], O[18], O[19], O[20], O[21], A, A2, B2]
    for i in range(len(RG)-1):
        a, b = RG[i], RG[i+1]; w = edge(s, a, b, 20+i); l = math.dist(a, b); k = i in (12, 13, 14); z0 = .95; w.box(0, l, G, .95, -.05, .1, BR, 'flrt', **K)
        if i in (11, 13, 14) and l > 5: n = int(l//3.3); e = l/n; op = [((j+.5)*e, .85, 1.1, 5.3) for j in range(n)]; arched(w, 0, l, z0, 7.6, op, T, .35, 10); [lights(w, c-.85, c+.85, 1.1, 6.15, -.3, FR, FR, 2, .8, 3., .08) for c, *_ in op]; [w.box(j*e-.14, j*e+.14, 4.5, 5.1, 0, .32, FR, 'flrtb', **K) for j in range(1, n)]
        else: w.face(0, l, z0, 7.6, 0, T, **Q)
        w.face(0, l, 7.6, H-.4, 0, C_, **Q); w.box(0, l, 7.55, 7.68, 0, .06, C_, 'ftb', **K); cap(w, 0, l, H-.45, 0, .28, .45, 0); [knob(w, u, 8.6) for u in np.arange(l/2-3*int(l/6.5), l/2+3*int(l/6.5)+.1, 3)]
    flat_roof(s, RG+[(0, .5)], H-.1)
    w = edge(s, A, O[0], 45); l = math.dist(A, O[0]); X = [1.9+i*(l-3.8)/3 for i in range(4)]; w.box(0, l, G, .95, 0, .1, BR, 'flrt', **K); cut(w, 0, l, .95, 3.9, [(u-.24, u+.24, 1.3, 3.7) for u in X], T, .25); [sc.glass(w, u-.24, u+.24, 1.3, 3.7, -.2, 0, (u-1, .4), None, None) for u in X]; w.face(0, l, 3.9, HL-.4, 0, C_, **Q); cap(w, 0, l, HL-.45, 0, .28, .45, 0); [knob(w, u, 4.5) for u in X]; flat_roof(s, [A, O[0], B2, A2], HL-.1)
    # corner tower with a tiled roof
    c0, c1 = O[20], O[19+2]; q = [c0, c1, n_(c1, c0, -6.), n_(c0, c1, 6.)]; l = math.dist(c0, c1); top = 11.7; m = (sum(p[0] for p in q)/4, sum(p[1] for p in q)/4)
    for i in range(4):
        w = edge(s, q[i], q[(i+1) % 4], 50+i); d = math.dist(q[i], q[(i+1) % 4]); z0 = G if i in (0, 3) else 5; w.face(0, d, z0, top-.4, .02, T, **Q); [column(w, a, b, 10.4, .3) for a, b in ((0, 1.1), (d-1.1, d))] if i in (0, 3) else None; cap(w, 0, d, top-.45, 0, .35, .5)
        o = 1.05; e = [(m[0]+(p[0]-m[0])*o, m[1]+(p[1]-m[1])*o) for p in (q[i], q[(i+1) % 4])]; up(s, [(*e[0], top), (*e[1], top), (*m, 15.8), (*m, 15.8)], TL, dens=.08)
        if i == 3: lights(w, d/2-.9, d/2+.9, 1.2, 4.6, .1, FR, FR, 2, .7, 2., .08); knob(w, d/2, 8.6)
    # round bay with a metal cone
    t = n_(c1, c0, -.6); ps = [(t[0]+2.3*math.cos(a), t[1]+2.3*math.sin(a)) for a in np.linspace(0, 2*math.pi, 13)]
    for a, b in zip(ps, ps[1:]): w = edge(s, a, b, 70); d = math.dist(a, b); w.face(0, d, G, .9, .05, BR, **K); w.face(0, d, .9, 4.2, 0, T, **K); w.face(0, d, 4.2, 4.6, .06, C_, **K); up(s, [(t[0]+(a[0]-t[0])*1.12, t[1]+(a[1]-t[1])*1.12, 4.6), (t[0]+(b[0]-t[0])*1.12, t[1]+(b[1]-t[1])*1.12, 4.6), (*t, 7.2), (*t, 7.2)], MT, dens=.1)
    # covered drive on the parking side
    q = [O[5], O[6], O[7], O[8]]; cx = [min(p[0] for p in q), max(p[0] for p in q), min(p[1] for p in q), max(p[1] for p in q)]; x0, x1, y0, y1 = cx; r = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4): w = edge(s, r[i], r[(i+1) % 4], 80+i); d = math.dist(r[i], r[(i+1) % 4]); w.box(0, d, 3.7, 4.7, -.4, 0, C_, 'fb', **K); cap(w, 0, d, 4.65, 0, .2, .35)
    flat_roof(s, r, 4.9); s.quad([(x0, y0, 3.72), (x0, y1, 3.72), (x1, y1, 3.72), (x1, y0, 3.72)], C_, dens=.3)
    for u in (x1-.4, (x0+x1)/2):
        for v in (y0+.4, y1-.4): w = edge(s, (u-.35, v-.35), (u+.35, v-.35)); w.box(0, .7, G, 3.7, -.7, 0, C_, 'flr', **K); w.box(-.12, .82, 3.35, 3.7, -.82, .12, C_, 'flrb', **K); b_ = edge(s, (u+.35, v+.35), (u-.35, v+.35)); b_.face(0, .7, G, 3.7, 0, C_, **K)


SITE = dict(id='osm-way-127291658', name='Bethel Christian Fellowship', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=321, solids=[(H, [p for i, p in enumerate(O) if i not in (5, 6, 7, 8)]), (HT, [(0, 0), (L, 0), (L, 36), (0, 36)]), (4.9, [O[5], O[6], O[7], O[8]], 3.7)])
