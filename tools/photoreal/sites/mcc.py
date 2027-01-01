"""MCC Downtown Campus, 321 State Street: a former Kodak building in cream brick with tall dark slits, reopened as a college in 2017.

Outline: OSM way 531180966 (ODbL). Heights: USGS LiDAR. Morrie Silver Way and State Street sides read by eye off photographs by Crosby-Brownlie, MCC, LaBella and a broker's drone photograph (looked at only, no pixels used).
Spacing of the slits, the back toward Kodak, Plymouth Avenue side and the roof are estimates. The college shield is left out.
Building frame: origin at the west corner, x along Morrie Silver Way to State Street, y toward Kodak Tower.
"""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q, box
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P0, P1 = (-1895.7, 806.6), (-1831.5, 865.1); DEG = frame_of(P0, P1)[0]; BASE = .5; W, D = 86.9, 74.; G = -1.2; T, TH = 28.6, 33.2
CR, YL, SL, GR, CP, TE, ML, DK, GN, BN = ('mcc_'+n for n in ('cream', 'yellow', 'slit', 'granite', 'coping', 'teal', 'mullion', 'dark', 'sedum', 'banner'))
TINT = {CR: 'cdbd97', YL: 'cfae78', SL: '2a211d', GR: '3c3d3f', CP: '2b2c2e', TE: '3f97a5', ML: 'a9c8cc', DK: '232528', GN: '66702f', BN: '1d2228'}
PAINT = {CR: ('pale', [1.52, 1.36, 1.04], .85, .45), YL: ('buff', [1.3, 1.16, .9], .85, .45)}
ROUGH = {SL: .35, GR: .5, TE: .15, ML: .4}


def slit(w, u, z0, z1):
    w.box(u-.24, u+.24, z0, z1, 0, .03, SL, 'f', **K); [w.box(u+g*.27-.04, u+g*.27+.04, z0, z1, 0, .12, CP, 'flr', dens=.15) for g in (-1, 1)]


def coping(w, a, b, z): w.box(a-.08, b+.08, z-.25, z+.1, -.4, .12, CP, 'flrtb', **K); w.s.quad([w.pt(b, z-.6, -.4), w.pt(a, z-.6, -.4), w.pt(a, z+.1, -.4), w.pt(b, z+.1, -.4)], CP, **K)


def long_side(s):
    """Morrie Silver Way: brick panels between groups of full-height slits, a taller block two thirds of the way along."""
    w = edge(s, (0, 0), (W, 0), 1); U = lambda c: W-c                      # positions counted from the State Street corner
    for a, b, z in ((0, U(53), T), (U(53), U(35), TH), (U(35), W, T)): w.face(a, b, 1.2, z, 0, CR, **Q); coping(w, a, b, z)
    w.side(U(53), T, TH, -9., 0, CR, False, **Q); w.side(U(35), T, TH, -9., 0, CR, True, **Q)
    groups = [(4.2, 2, 1.1), (12.6, 4, 1.55), (21.6, 4, 1.55), (30.4, 3, 1.3), (51.2, 3, 1.1)]+[(56.5+3.9*i, 2, 1.2) for i in range(8)]
    for c, n, e in groups: [slit(w, U(c+(i-(n-1)/2)*e), 3.6 if c > 8 else 7.2, (TH if 35 < c < 53 else T)-.3) for i in range(n)]
    w.box(0, W, G, 1.2, 0, .12, GR, 'flrt', **K); w.box(U(6.2), U(2.6), G, 5.6, 0, .05, DK, 'f', **K); w.box(U(6.5), U(2.3), 5.6, 6.1, 0, .5, CP, 'flrtb', **K)
    for c in (12.6, 15.8, 19.): lights(w, U(c+1.1), U(c-1.1), 1.2, 3.4, .04, DK, None, 2, None, 3., .08); w.box(U(c+1.5), U(c-1.5), 3.45, 3.65, 0, 1.2, CP, 'flrtb', **K)
    lights(w, U(50), U(44), G+1.25, 3.5, .04, DK, None, 5, .75, 4., .08); w.box(U(51), U(43), 3.55, 3.9, 0, 2.2, CP, 'flrtb', **K)
    for c in (7.9, 33.4, 38., 42.4, 54.4): w.box(U(c)-.08, U(c)+.08, 7.4, 13.2, .1, 1.35, BN, 'flrtb', **K); [w.box(U(c)-.05, U(c)+.05, z, z+.1, 0, .2, CP, 'flrtb', dens=.2) for z in (7.3, 13.2)]
    w.sign('name', U(41), TH-7.5, .1, 7.6, 4.4)


def street(s):
    """State Street side: the wall with the name, a tall brick pier, six floors of teal glass, another pier, then yellow brick."""
    w = edge(s, (W, 0), (86.7, 13.5), 10); w.face(0, 13.5, 1.2, T, 0, YL, **Q); coping(w, 0, 13.5, T); w.box(0, 13.5, G, 1.2, 0, .1, GR, 'ft', **K); w.sign('name', 7.6, T-5.6, .1, 9., 5.2); w.box(.9, 1.06, 7.4, 13.2, .1, 1.35, BN, 'flrtb', **K); w.box(2., 13., 3.3, 3.55, 0, 3., CP, 'flrtb', **K); [w.box(u-.06, u+.06, G, 3.3, 2.8, 2.92, CP, 'flrb', dens=.2) for u in (2.2, 5.6, 9., 12.8)]; lights(w, 8.5, 12.6, .1, 3.1, .03, DK, None, 4, .75, 3., .08)
    x = 91.; zt = 31.; w = edge(s, (86.7, 13.5), (x, 13.5), 11); w.face(0, x-86.7, G, zt, 0, CR, **Q); coping(w, 0, x-86.7, zt)
    w = edge(s, (x, 13.5), (x, 57.5), 12); L = 44.; a, b, c = 9., 25.5, 39.
    w.face(0, a, G, zt, 0, CR, **Q); coping(w, 0, a, zt); w.sign('number', 4.4, 7.2, .08, 4.6, 2.3)
    top = 27.2; f = (top-.6)/6; w.side(a, G, zt, -1.2, 0, CR, True, **Q); w.side(b, G, zt, -1.2, 0, CR, False, **Q)
    for k in range(6): z = .6+k*f; lights(w, a, b, z, z+f-.9, -.8, ML, ML, 11, .5, 5., .05); w.face(a, b, z+f-.9, z+f, -.76, TE, **K); [w.box(a, b, y-.04, y+.04, -.78, -.7, ML, 'ftb', dens=.2) for y in (z, z+f-.9)]
    w.face(a, b, G, .6, -.7, GR, **K); w.box(a, b, top, top+.5, -1.2, -.5, CP, 'ftb', **K); [w.box(u-.04, u+.04, .6, top, -.8, -.68, ML, 'flr', dens=.15) for u in [a+(b-a)*i/11 for i in range(12)]]
    w.face(b, c, G, 29.4, 0, CR, **Q); coping(w, b, c, 29.4); w.face(c, L, G, 27., -.0, YL, **Q); coping(w, c, L, 27.); w.side(c, 27., 29.4, -6., 0, CR, True, **Q)
    pts = [(91., 57.5), (89.2, 57.5), (89.1, 63.5), (86.2, 63.5), (86.2, 73.9), (0, 73.9), (0, 0)]
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        w = edge(s, p, q, 20+i); l = math.dist(p, q); w.face(0, l, G, 27. if i < 4 else T, 0, YL if i < 4 else CR, **Q); coping(w, 0, l, 27. if i < 4 else T)
        if i == 5: [slit(w, 5+4.9*j, 3.6, T-.3) for j in range(14)]; w.box(0, l, G, 1.2, 0, .1, GR, 'ft', **K)


def roof(s):
    flat_roof(s, [(0, 0), (W, 0), (86.7, 13.5), (91., 13.5), (91., 57.5), (86.2, 73.9), (0, 73.9)], 26.8, 'mcc_white'); flat_roof(s, box(0, W, 0, 13.5), T-.3, 'mcc_white'); flat_roof(s, box(0, 82, 40, 73.9), T-.4, 'mcc_white')
    for (x0, x1, y0, y1), z, m in (((33.9, 51.9, 0, 9.), TH, CR), ((68, 84, 2, 11), 30.6, DK), ((58, 66, 16, 22), 33., CR), ((30, 48, 18, 34), 31.2, CR), ((52, 64, 30, 44), 31.8, CR), ((68, 78, 44, 56), 30.8, CR), ((10, 30, 30, 50), 32.5, DK), ((82, 90, 15, 22), 30.8, CR)):
        q = box(x0, x1, y0, y1) if y0 else box(x0, x1, .45, y1); prism(s, q, 26.7, z-.05, m, .15, 'mcc_white')
    for x0, x1, y0, y1 in ((56, 66, 3, 10), (76, 88, 46, 55)): s.quad([(x0, y0, T-.1 if y0 < 12 else 27.02), (x1, y0, T-.1 if y0 < 12 else 27.02), (x1, y1, T-.1 if y0 < 12 else 27.02), (x0, y1, T-.1 if y0 < 12 else 27.02)], GN, dens=.3)
    [prism(s, box(x-1.4, x+1.4, y-1, y+1), 26.7, 28.6+d, 'mcc_grey', .2, 'mcc_grey') for x, y, d in ((54, 24, .2), (72, 30, .6), (45, 46, 1.2), (36, 56, 1.), (20, 60, 1.), (80, 30, .1), (62, 60, 1.2))]


TINT.update({'mcc_white': 'd9dbda', 'mcc_grey': '8d9193'})
def build(s): long_side(s); street(s); roof(s)


SITE = dict(id='osm-way-531180966', name='MCC Downtown Campus', origin=P0, deg=DEG, base=BASE, build=build, seed=2017, solids=[(T, [(0, 0), (W, 0), (86.7, 13.5), (91., 13.5), (91., 57.5), (89.2, 57.5), (89.1, 63.5), (86.2, 63.5), (86.2, 73.9), (0, 73.9)]), (TH, box(33.9, 51.9, 0, 9))])
