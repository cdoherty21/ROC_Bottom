"""75 North Main Street, Fairport: long metal warehouse turned into taverns and offices, part of the Cannery.

Outline: OSM way 717599073 (ODbL). An estimate: the wood-framed front toward Main Street and the grey metal walls follow the leasing firm's drawing of the finished building, not a photograph; the back is plain by guess.
Building frame: origin at the south end of the Main Street end wall... x runs from the bend toward Main Street along the railroad side, y toward the parking lot, z from the ground.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, cut, lights
from fitzhugh import up
import lofts as F

P = [(12267.7, -5808.6), (12357.9, -5820.9), (12360.1, -5790.7), (12272.2, -5778.0), (12237.6, -5748.4), (12220.5, -5768.5)]; P = [(12267.7, -5808.6), (12349.0, -5820.9), (12357.9, -5807.0), (12360.1, -5790.7), (12272.2, -5778.0), (12237.6, -5748.4), (12220.5, -5768.5)]
O = local(P, P[0], P[1]); BASE = -10.75; DEG, AT = frame_of(P[0], P[1])
GM, WD, BK, RF = ('cannery75_'+n for n in ('metal', 'wood', 'black', 'roof'))
TINT = {GM: '747b80', WD: '7d5630', BK: '1d1f21', RF: 'c6c8c6'}
ROUGH = {GM: .5, WD: .75, BK: .5, RF: .5}
G, EV = -2.2, 5.2


def ribs(w, a, b, z0, z1, step=.45, d=0.): [w.box(a+i*step-.03, a+i*step+.03, z0, z1, d, d+.05, GM, 'flr', dens=.04) for i in range(1, int((b-a)/step))]


def build(s):
    n = len(O)
    for i in range(n):
        p, q = O[i], O[(i+1) % n]; w = edge(s, p, q, i); l = math.dist(p, q); north = i in (3, 4); ops = []
        if north: m = round(l/7.5); e = l/m; ops = [(j*e+1.2, (j+1)*e-1.2, .1 if j % 2 == 0 else .7, 3.2) for j in range(m)]
        cut(w, 0, l, G, EV, ops, GM, .2); ribs(w, 0, l, 3.4 if north else G, EV-.1)
        for o in ops: lights(w, *o, -.1, BK, None, 4, .74, 3., .09); w.box(o[0]-.5, o[1]+.5, 3.45, 3.62, 0, 1.2, BK, 'flrtb', **K)
        w.box(-.05, l+.05, EV-.2, EV+.06, -.1, .16, BK, 'flrtb', **K)
    # low pitched roof in two arms
    A, B, C, D = O[0], O[1], O[3], O[4]; m0, m1 = ((A[0]+D[0])/2, (A[1]+D[1])/2), ((B[0]+C[0])/2+3, (B[1]+C[1])/2); E5, E6 = O[5], O[6]; m2 = ((E5[0]+E6[0])/2, (E5[1]+E6[1])/2); R = 7.3; v = lambda p, z: (p[0], p[1], z)
    for q in ([v(A, EV), v(B, EV), v(m1, R), v(m0, R)], [v(C, EV), v(D, EV), v(m0, R), v(m1, R)], [v(E6, EV), v(A, EV), v(m0, R), v(m2, R)], [v(D, EV), v(E5, EV), v(m2, R), v(m0, R)], [v(B, EV), v(O[2], EV), v(m1, R), v(m1, R)], [v(O[2], EV), v(C, EV), v(m1, R), v(m1, R)]): up(s, q, RF, dens=.06)
    w = edge(s, E5, E6, 9); s.quad([v(E5, EV), v(E6, EV), v(m2, R), v(m2, R)], GM, **K)
    # wooden frame wrapped round the Main Street end, with glazed lift doors
    for i, (p, q) in enumerate(((O[1], O[2]), (O[2], O[3]))):
        w = edge(s, p, q, 20+i); l = math.dist(p, q); w.box(-1.6 if i == 0 else 0, l+1.6, 3.5, 5.4, .1, 2.4, WD, 'flrtb', **K); m = max(2, round(l/4.2)); e = l/m; [w.box(j*e-.2, j*e+.2, G, 3.5, 2., 2.35, BK, 'flr', **K) for j in range(m+1)]; [w.box(0, l, 3.5+k*.24-.01, 3.5+k*.24+.01, 2.4, 2.41, BK, 'f', dens=.05) for k in range(1, 8)]
        for j in range(m): a, b = j*e+.35, (j+1)*e-.35; w.face(a, b, .1, 3.3, .1, BK, **K); lights(w, a, b, .15, 3.25, .22, BK, None, 4, None, 3., .06); [w.box(a, b, .15+k*.78-.03, .15+k*.78+.03, .1, .24, BK, 'f', dens=.1) for k in range(1, 4)]
    w = edge(s, O[3], O[4], 22); w.box(0, 13, 3.5, 5.4, .1, 2., WD, 'flrtb', **K); w.box(15, 23, G, 7.2, -.5, .5, BK, 'flrtb', **K); lights(w, 17, 21, .1, 3., .56, BK, None, 4, .75, 3., .09); w.sign('preserve', 6.5, 4.45, 2.05, 7., .7)


SITE = dict(id='osm-way-717599073', name='75 North Main Street, The Cannery', origin=P[0], deg=DEG, base=BASE, build=build, seed=75, solids=[(6.5, O)])
