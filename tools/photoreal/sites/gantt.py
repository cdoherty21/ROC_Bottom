"""David F. Gantt Recreation Center, 700 North Street: a low city recreation center with red panels between tan posts, a line of high windows and a deep teal band under the roof.

Panels, band, windows and the name sign on wooden posts read by eye off a photograph (Yelp), a photograph of the entrance sent by the owner of this game and the architect's picture for its renovation (DeWolff Partnership); roofs, gym and roof units from the State aerial (all looked at only).
Outline: OpenStreetMap; heights LiDAR. Which wall the photograph shows is a judgement; north and east sides are estimates. The painted suns on the band are left out.
Frame: origin at the north corner, x along the front that faces the parking lot, y into the building.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof
from village import frame_of, cut

P0, P1 = (-10.394, 1999.684), (-33.612, 1949.468); BASE = 3.25; DEG, AT = frame_of(P0, P1); L, D = 55.3, 55.6; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
_a = math.radians(DEG); loc = lambda X, Y: ((X-P0[0])*math.cos(_a)+(Y-P0[1])*math.sin(_a), -(X-P0[0])*math.sin(_a)+(Y-P0[1])*math.cos(_a))
R, T, TN, BR, WH, FR, GR, SG, WD = ('gantt_'+n for n in ('red', 'teal', 'tan', 'soffit', 'white', 'frame', 'gymwall', 'sign', 'wood')); G = -1.; B = 2.35; ZT, ZP, ZW0, ZW1, ZF, OV = 4.45, 2.6, 2.72, 3.2, 3.32, .95


def wall(s, p, q, no, plan):
    """plan = one letter for each bay: p red panel, g glass over brick, d doors, b blank."""
    w = edge(s, p, q, no); l = math.dist(p, q); n = len(plan); e = l/n; w.face(0, l, G, .16, .05, 'concrete', **Q)
    w.face(0, l, .1, ZF, -.052, FR, **K)
    for i, k in enumerate(plan):
        a, b = i*e+.09, (i+1)*e-.09
        if k in 'pb': w.face(a, b, .16, ZP, -.05, R if k == 'p' else TN, **Q); w.box(a, b, ZP, ZW0, -.05, .03, TN, 'ftb', **K)
        if k in 'pd': sc.glass(w, a, b, ZW0, ZW1, -.05, 2, (a-.4, 1.6), None, True)
        if k == 'b': w.face(a, b, ZW0, ZF, -.05, TN, **Q)
        if k == 'g': w.box(a, b, .16, .85, -.05, .0, 'gantt_brick', 'ft', **Q); m = 3; [sc.glass(w, a+(b-a)*j/m, a+(b-a)*(j+1)/m, z0, z1, -.05, 0, (a-.4, .2), None, True) for j in range(m) for z0, z1 in ((.88, 1.65), (1.65, 2.45), (2.45, ZW1))]; [w.box(a+(b-a)*j/m-.025, a+(b-a)*j/m+.025, .88, ZW1, -.05, .02, FR, 'flr', **K) for j in range(m+1)]; [w.box(a, b, z-.025, z+.025, -.05, .02, FR, 'ftb', **K) for z in (.9, 1.65, 2.45)]
        if k == 'd': c = (a+b)/2; w.box(a, b, ZP, ZW0, -.05, .03, TN, 'ftb', **K); [(w.box(u0, u1, .16, ZP, -.05, 0, FR, 'f', **K), sc.glass(w, u0+.14, u1-.14, 1.2, 2.3, .01, 0, (a, .2), None, True), w.box(u0+.1, u1-.1, 1.05, 1.1, 0, .07, 'steel', 'flrtb', **K)) for u0, u1 in ((a, c-.02), (c+.02, b))]
        w.box(i*e-.09, i*e+.09, .1, ZF, -.05, .08, TN, 'flr', dens=.12)
    w.box(l-.09, l, .1, ZF, -.05, .08, TN, 'flr', dens=.12); w.box(0, l, ZW1, ZF, -.05, .03, TN, 'fb', **K)
    # deep band under the roof, on a dark soffit
    w.flat(-OV, l+OV, ZF, 0, OV, BR, False, **Q); w.box(-OV, l+OV, ZF, ZT-.16, OV-.1, OV, T, 'f', **Q); k = round((l+2*OV)/1.22); [w.box(-OV+j*(l+2*OV)/k-.012, -OV+j*(l+2*OV)/k+.012, ZF, ZT-.16, OV, OV+.004, FR, 'f', dens=.12) for j in range(1, k)]; w.box(-OV-.04, l+OV+.04, ZT-.16, ZT, -.3, OV+.05, WH, 'flrtb', **K)
    for u in np.arange(6, l-3, 13.): w.box(u-.28, u+.28, ZT-.05, ZT+.2, OV-.4, OV+.45, WD, 'flrtb', **K)
    return w


def build(s):
    w = wall(s, (0, 0), (L, 0), 0, 'ppppppppp'+'gd'+'ggg'+'d'+'gggg'+'dpppp'); a, b = 27.6, 43.; w.box(a, b, ZF, ZT-.16, OV, OV+.012, 'gantt_cream', 'f', **K); [w.sign(k, 35.3, z, OV+.02, wd, h) for k, z, wd, h in (('n0', ZF+.8, 3.4, .2), ('n1', ZF+.5, 9.4, .32), ('n2', ZF+.2, 3.2, .18))]
    wall(s, (L, 0), (L, D), 100, 'gggggg'+'d'+'p'*17); wall(s, (L, D), (0, D), 200, 'b'*8+'dp'+'b'*6+'d'+'b'*7); wall(s, (0, D), (0, 0), 300, 'p'*8+'d'+'g'*5+'p'*10); flat_roof(s, box(-.9, L+.9, -.9, D+.9), ZT-.02, 'gravel')
    M = [loc(*p) for p in ((4.7, 1985.2), (22.5, 1977.1), (9.8, 1947.), (-8.6, 1956.))]; M = M if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(M, M[1:]+M[:1])) > 0 else M[::-1]; prism(s, M, ZT-.05, 8.3, GR, .1, 'roofwhite')
    for i, (p, q) in enumerate(zip(M, M[1:]+M[:1])): v = edge(s, p, q, 400+i*30); m = math.dist(p, q); v.box(-.05, m+.05, 8.2, 8.42, -.3, .08, WH, 'flrtb', **K); n = round(m/1.6); [v.box(j*m/n-.012, j*m/n+.012, ZT, 8.2, 0, .004, FR, 'f', dens=.12) for j in range(1, n)]
    for x, y, a, b, h in ((9, 10, 1.6, 1., 1.3), (17, 8, 1.4, 1., 1.2), (46, 14, 1.2, .9, 1.), (50, 25, 1.3, 1.1, 1.2), (32, 46, 1.4, 1.2, 1.6), (22, 48, 1.8, 1.2, 1.3), (12, 46, 1.4, 1.2, 1.4), (40, 48, .9, .9, 1.)): prism(s, box(x-a, x+a, y-b, y+b), ZT-.05, ZT+h, 'steel', .15, 'steel')
    # name sign on wooden posts in a walled bed near the corner, three boulders
    x, y = loc(-46.5, 1950.5); z = HT(x, y); w = edge(s, (x-1.3, y), (x+1.3, y), 500); [lathe(s, (x+g*1.4, y+.03, z), [(.09, -.3), (.09, 2.55), (.13, 2.6), (.1, 2.7), (.05, 2.75), (0, 2.95)], WD, 4, dens=.2) for g in (-1, 1)]; w.box(0, 2.6, z+1.25, z+2.3, -.03, .03, SG, 'flrtb', **K); w.box(.05, 2.55, z+1.3, z+2.25, .03, .034, 'gantt_burgundy', 'f', **K); [w.sign(k, 1.3, z+zz, .04, wd, .24) for k, zz, wd in (('s1', 2.03, 2.1), ('s2', 1.76, 1.9), ('s3', 1.49, 1.25))]; edge(s, (x+1.3, y+.06), (x-1.3, y+.06), 520).face(0, 2.6, z+1.25, z+2.3, 0, 'gantt_burgundy', **K)
    P = [(x+2.6*math.cos(t), y-.2+1.7*math.sin(t)) for t in np.linspace(0, 2*math.pi, 15)[:-1]]; prism(s, P, z-.4, z+.42, 'gantt_block', .15, 'gantt_mulch'); [sl.bush(s, x+dx, y-.9+.3*(i % 2), z+.38, .35, .4, sl.GREEN, 40+i, 60) for i, dx in enumerate((-1.6, -.8, .1, .9, 1.7))]
    for i, (X, Y) in enumerate(((-42.5, 1953.), (-41., 1947.5), (-37.5, 1956.))): x, y = loc(X, Y); z = HT(x, y); lathe(s, (x, y, z), [(.7, -.2), (.78, .15), (.55, .5), (.2, .68), (0, .7)], 'gantt_rock', 7, dens=.15)


TINT = {R: 'a8302c', T: '2a6e78', TN: '978a6e', BR: '6b4a38', WH: 'd3d1ca', FR: '4a4b4c', GR: 'b9b19c', SG: 'd8d3c4', 'gantt_cream': 'a8935a', WD: '7d654a', 'gantt_brick': '7a4c3a', 'gantt_burgundy': '7c2233', 'gantt_block': '94806f', 'gantt_mulch': '4a3527', 'gantt_rock': '8b8f90'}
PAVE = 1
ROUGH = {T: .6, R: .65, FR: .4}
SITE = dict(id='osm-way-888279790', name='David F. Gantt Recreation Center', origin=P0, deg=DEG, base=BASE, build=build, seed=700, solids=[(ZT, box(0, L, 0, D)), (8.4, [loc(4.7, 1985.2), loc(22.5, 1977.1), loc(9.8, 1947.), loc(-8.6, 1956.)])], forecourt=[loc(*p) for p in ((-66.5, 1975.5), (-28.8, 1971.8), (-34.6, 1949.9), (-33.6, 1949.4), (-10.4, 1999.7), (-9.3, 2014.), (-48., 2014.), (-59.5, 1990.))], clear=[box(-2, L+2, -2.5, D+2)])
