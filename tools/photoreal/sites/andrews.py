"""Andrews Terrace, 125 St. Paul Street: two stepped brown brick towers at a right angle, hung all over with slanted concrete balconies (1975).

Outline: OSM way 136783138 (ODbL). Heights of the steps: USGS LiDAR (50, 53, 59 and 66 m above the river side). Walls, windows and balconies read by eye off four photographs (Conifer Realty, two; Wikimedia Commons 2020; WXXI);
no photo pixels are used. Which floor has a balcony where is an estimate in the pattern of the photographs, and the steps are drawn as seven plain blocks.
Building frame: origin at the south-west corner of the north tower, x along it, y toward Andrews Street, z from the St. Paul Street side.
"""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from slabs import grid, even, ledge
from village import lights

P0 = (-1202.2, 690.8); DEG = 14.8; BASE = 9.1; G = -4.2; FH = 2.77
B, C, R, FR, DK = ('andrews_'+n for n in ('brick', 'concrete', 'slats', 'frame', 'dark'))
TINT = {B: '574739', C: '857c70', R: '6a6259', FR: '8f9294', DK: '2e2b29'}; PAINT = {B: ('common', 4.4, .7, .7), C: ('pale', [1.02, .97, .9], .85, .7)}; ROUGH = {FR: .45, DK: .5}
H0, H1, H2, H3 = 47., 50., 55.6, 62.9
BLOCKS = [((0, 9.6, 0, 18.9), H0, (G, None, G, G)), ((9.6, 22.7, 0, 18.9), H1, (G, None, G, H0)), ((22.7, 47.8, -3.1, 18.8), H3, (G, H2, G, H1)), ((47.8, 71.7, -3.1, 18.8), H2, (G, G, G, None)),
          ((58.7, 77., -20, -3.1), H0, (None, G, None, G)), ((58.7, 77., -46.1, -20), H2, (H0, G, H0, G)), ((62.3, 77., -68.3, -46.1), H1-1.5, (G, G, None, G))]


def wall(s, p, q, lo, top, k):
    w = edge(s, p, q, k); L = math.dist(p, q); z0 = 0.
    if lo > 0: w.face(0, L, lo, top, 0, B, **Q); return
    n = int((top-.6)/FH); w.face(0, L, G, 0., 0, C, **Q); cols = even(0, L, 2.9, .62, .7); grid(w, 0, L, 0., FH, n, B, cols, .95, 2.3, .14, FR, 1, top)
    w.box(-.02, L+.02, top-.45, top+.15, -.45, .06, C, 'flrtb', **K)
    for i in range(0, len(cols), 2):                                    # stacks of balconies with gaps, slanting one way or the other
        c = sum(cols[i])/2+float(sc.rng.choice([-.5, .4, .8])); hw = 1.75; a, b = c-hw, c+hw
        if a < .1: a, b = .1, .1+2*hw
        if b > L+.9: continue
        run = int(sc.rng.integers(1, 4)); on = bool(sc.rng.random() < .6); sk = float(sc.rng.choice([-1., 1.]))
        for f in range(1, n):
            if on: ledge(w, a, b, f*FH+.05, 1.75, sk*.9, C, R, C)
            run -= 1
            if run <= 0: on = not on; run = int(sc.rng.integers(2, 6)) if on else int(sc.rng.integers(1, 3)); sk = -sk if on and sc.rng.random() < .5 else sk


def build(s):
    for i, ((x0, x1, y0, y1), h, lows) in enumerate(BLOCKS):
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for j in range(4):
            if lows[j] is not None: wall(s, c[j], c[(j+1) % 4], lows[j], h, i*8+j)
        flat_roof(s, c, h-.1, 'roof')
    for p, q, h in (((22.7, 0), (22.7, -3.1), H1), ((77., -3.1), (71.7, -3.1), H0), ((58.7, -46.1), (62.3, -46.1), H0)): w = edge(s, p, q, 80); w.face(0, math.dist(p, q), G, h, 0, B, **Q)      # returns where the steps are wider than their neighbours
    for x0, x1, y0, y1, a, b in ((30, 36, 6, 13, H3, 3.2), (55, 60, 5, 10, H2, 2.6), (66, 71, -38, -32, H2, 3.), (67, 71, -58, -54, H1-1.5, 2.4)):
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; [edge(s, c[j], c[(j+1) % 4], 90+j).face(0, math.dist(c[j], c[(j+1) % 4]), a-.2, a+b, 0, B, **K) for j in range(4)]; flat_roof(s, c, a+b, 'roof')
    # way in from St. Paul Street under a concrete canopy
    w = edge(s, (77., -46.1), (77., -20), 70); w.box(8, 20, 3.1, 3.7, 0, 4.2, C, 'flrtb', **Q); [w.box(u, u+.5, G, 3.1, 3.4, 3.9, C, 'flrb', **K) for u in (8.3, 19.2)]; lights(w, 9.5, 18.5, .05, 3., .05, DK, DK, 6, .76, 4., .09); w.sign('name', 14, 3.4, 4.24, 7., .36)


SITE = dict(id='osm-way-136783138', name='Andrews Terrace', origin=P0, deg=DEG, base=BASE, build=build, seed=1975, solids=[(H0, [(0, 0), (22.7, 0), (47.8, -3.1), (58.7, -3.1), (58.7, -46.1), (62.3, -46.1), (62.3, -68.3), (77, -68.3), (77, -3.1), (71.7, -3.1), (71.7, 18.8), (0, 18.9)])])
