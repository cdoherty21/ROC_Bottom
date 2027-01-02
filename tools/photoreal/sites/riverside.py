"""The closed Rochester Riverside Hotel, 120 East Main Street: pink and white fourteen-storey slab over a wide concrete podium (1971).

Outlines: OSM ways 108356307 (tower) and 1474405750 (podium) (ODbL). Height: USGS LiDAR (41.5 m, lift house 47.4 m). The podium's width was checked on the State aerial photograph. South and west sides read by eye off three
photographs (Rochester Business Journal 2024, Spectrum News 2024, SWBR's drawing of the river side); no photo pixels are used. East and north sides are estimates. It has been empty since 2020 and is shown as it stood in those
photographs, before the rebuilding planned for 2027.
Building frame: origin at the south-west corner of the tower, x along East Main Street, y along the river, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from deco import prism
from scene import tube
from slabs import grid
from village import lights

P0 = (-1120.4, 426.6); DEG = 14.84; BASE = 4.75; G = -1.5; W, L = 20.4, 89.3; ZP = 10.2; T = 41.5; FH = (T-1.3-ZP)/11
PK, WH, CN, FR, DK, GL = ('riverside_'+n for n in ('pink', 'white', 'concrete', 'frame', 'dark', 'board'))
TINT = {PK: '8f5550', WH: 'c9beb2', CN: 'aaa79f', FR: '4a4b4d', DK: '2b2a29', GL: '1f2a44'}; PAINT = {CN: ('pale', [1.08, 1.06, 1.], .85, .7)}; ROUGH = {FR: .5, DK: .7, PK: .8, WH: .8}


def bays(w, a, b, n, mat, top=T, shallow=.45):
    """n window bays with deep frames; the frames stand in front of the glass."""
    e = (b-a)/n; grid(w, a, b, ZP, FH, 11, mat, [(a+i*e+.28, a+(i+1)*e-.28) for i in range(n)], .55, 2.55, shallow, FR, 1, top)


def build(s):
    S = edge(s, (0, 0), (W, 0), 1); E = edge(s, (W, 0), (W-1.4, L), 2); N = edge(s, (W-1.4, L), (0, L), 3); V = edge(s, (0, L), (0, 0), 4)
    # south end: nine bays in a pink frame
    bays(S, 1.1, W-.5, 7, WH); [S.face(a, b, ZP, T, .0, PK, **Q) for a, b in ((0, 1.1), (W-.5, W))]; S.box(-.15, W+.15, T-.1, T+.9, -.6, .25, PK, 'flrtb', **Q)
    # river side: pink ends, white middle
    r = lambda y: L-y; bays(V, r(2.8), r(0), 1, PK); V.face(r(10.6), r(2.8), ZP, T+.4, .12, PK, **Q); V.side(r(10.6), ZP, T+.4, 0, .12, PK, False, **K); V.side(r(2.8), ZP, T+.4, 0, .12, PK, True, **K); bays(V, r(17.6), r(10.6), 2, PK); x = 17.6
    for k, mat in ((8, WH), (1, PK), (8, WH), (1, PK)): d = k*3.15 if k > 1 else 3.4; bays(V, r(x+d), r(x), k, mat); x += d
    V.face(0, r(x), ZP, T, .05, PK, **Q); [V.box(r(a), r(b), T-.1, T+h, -.6, .2, m, 'flrtb', **Q) for a, b, h, m in ((17.6, 0, .9, PK), (42.8, 17.6, .2, WH), (46.2, 42.8, .9, PK), (71.4, 46.2, .2, WH), (L, 71.4, .9, PK))]
    bays(E, 0, 6.3, 2, PK); bays(E, 6.3, L-6.3, 24, WH); bays(E, L-6.3, L, 2, PK); E.box(0, L, T-.1, T+.4, -.6, .15, WH, 'flrtb', **Q); N.face(0, W-1.4, ZP, T, 0, PK, **Q); N.box(0, W-1.4, T-.1, T+.9, -.6, .2, PK, 'flrtb', **Q)
    flat_roof(s, [(0, 0), (W, 0), (W-1.4, L), (0, L)], T-.1, 'roof'); prism(s, [(9.8, 40), (19.4, 40), (19.4, 54.8), (9.8, 54.8)], T-.2, 47.2, CN, .2, 'roof')
    # podium: a concrete band over an open ground floor, 15 m out toward the river
    X0 = -14.8; Y1 = L+9.5; R = [(X0, -1.2), (W, -1.2), (W, 0), (W-1.4, L), (W-1.4, Y1), (X0, Y1)]; z0, z1 = 4.5, 9.6
    for i in range(len(R)):
        a, b = R[i], R[(i+1) % len(R)]; w = edge(s, a, b, 20+i); l = math.dist(a, b); w.face(0, l, z0, z1, 0, CN, **Q); w.box(0, l, z1, z1+.12, -.4, .04, CN, 'flrtb', **K); [w.box(k*3.05-.02, k*3.05+.02, z0, z1, -.01, .006, FR, 'f', dens=.1) for k in range(1, int(l/3.05)+1)]
    flat_roof(s, R, z1-.05, 'roof'); from slabs import quad; quad(s, [(X0, -1.2, z0), (W, -1.2, z0), (W-1.4, Y1, z0), (X0, Y1, z0)], DK, False)
    [tube(s, [(x, y, G), (x, y, z0)], .42, CN, 10) for y in range(3, int(Y1), 9) for x in (X0+1.6, X0+8.5)]
    for a, b, k in (((0, 3.), (W, 3.), 40), ((-1.5, L+6), (-1.5, 3.), 41), ((W-.6, 3.), (W-2, L+6), 42), ((W-2, L+6), (-1.5, L+6), 43)):
        w = edge(s, a, b, k); l = math.dist(a, b); w.face(0, l, G, z0, 0, DK, **Q); [w.box(j*3.-1.35, j*3.+1.35, .1, 3.2, 0, .05, CN if j % 3 else FR, 'flrtb', **K) for j in range(1, int((l-1)/3)+1)]      # boarded-up fronts
    # dark name board on the corner toward the bridge
    w = edge(s, (X0, 9), (X0, -1.2), 60); w.box(2.4, 9.8, 5., 10.4, 0, .25, GL, 'flrtb', **K); w.sign('hotel', 6.1, 8.1, .28, 6., .8); w.sign('hotel2', 6.1, 6.9, .28, 6., .7)


SITE = dict(id='osm-way-108356307', also=['osm-way-1474405750'], name='Rochester Riverside Hotel (closed)', origin=P0, deg=DEG, base=BASE, build=build, seed=120, solids=[(T, [(0, 0), (W, 0), (W-1.4, L), (0, L)])])
