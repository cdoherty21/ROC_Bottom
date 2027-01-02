"""Church of the Assumption, 20 East Avenue, Fairport: tan brick fan of 1981 to 1983 under one great brown roof, with a brick bell arch over the doors; the hall and parish house stand behind it in the same outline.

Outline: OSM way 785229476 (ODbL). No height survey covers the village; heights are read off one photograph of the entrance (Diocese of Rochester). The shape of the roofs follows the State aerial photograph, looked at only.
Everything but the entrance side is an estimate.
Building frame: map directions, x east, y north, z from the doorstep; origin in the middle of the church.
"""
import math
from scene import tube, lathe
from downtown import K
from towers import edge
from civic import Q, cells
from village import lights
from fitzhugh import up
import lofts as F

OX, OY = 12494., -5708.; BASE = -4.75
P = [(12466.4, -5680.8), (12467.4, -5680.8), (12467.5, -5686.6), (12475.6, -5686.8), (12475.6, -5688.5), (12478.1, -5688.5), (12477.9, -5692.6), (12495.8, -5693.5), (12494.0, -5696.6), (12491.4, -5694.8), (12488.3, -5699.4), (12487.5, -5698.8), (12478.0, -5712.9), (12478.7, -5715.2), (12482.9, -5728.9), (12484.0, -5728.6), (12485.5, -5733.9), (12488.1, -5733.2), (12489.7, -5737.3), (12494.4, -5735.3), (12498.2, -5733.2), (12502.2, -5730.0), (12505.3, -5727.1), (12507.8, -5723.6), (12511.0, -5725.7), (12512.8, -5722.1), (12514.1, -5722.7), (12514.3, -5721.1), (12515.2, -5715.7), (12515.4, -5713.4), (12514.2, -5713.7), (12513.5, -5710.6), (12513.9, -5710.2), (12511.6, -5705.0), (12509.0, -5700.8), (12506.4, -5697.1), (12504.5, -5695.3), (12505.6, -5694.1), (12505.9, -5689.2), (12503.8, -5689.1), (12504.0, -5685.1), (12500.5, -5685.0), (12500.7, -5678.2), (12505.3, -5678.5), (12505.2, -5683.6), (12510.1, -5683.8), (12510.0, -5688.5), (12518.5, -5688.9), (12518.9, -5678.7), (12514.1, -5678.6), (12514.5, -5665.4), (12509.8, -5665.1), (12509.7, -5666.3), (12505.1, -5666.1), (12504.9, -5671.0), (12501.1, -5670.9), (12501.3, -5663.4), (12500.4, -5660.0), (12497.6, -5657.0), (12494.2, -5655.8), (12494.2, -5653.8), (12468.3, -5652.9), (12468.1, -5665.8), (12467.0, -5665.8)]
O = [(round(x-OX, 2), round(y-OY, 2)) for x, y in P]
BR, MT, RF, GL, ST, BZ, DK, TR = ('assumption_'+n for n in ('brick', 'metal', 'shingle', 'bar', 'step', 'bell', 'door', 'gutter'))
TINT = {BR: 'a8815a', MT: '3a2a22', RF: '5a4438', GL: '2b211c', ST: 'aaa598', BZ: '5b4a30', DK: '231a16', TR: '4a382e'}
PAINT = {BR: ('common', [1.5, 1.08, .74], .9, 1), ST: ('pale', [1.05, 1.02, .95], .9, 1)}
ROUGH = {MT: .5, RF: .93, GL: .5, BZ: .4, DK: .5, TR: .6}
G, EV, PK = -4.2, 4.0, 10.6; PEAK = (-13.0, -5.0)


def build(s):
    n = len(O); church = lambda i: 9 <= i <= 36
    for i in range(n):
        p, q = O[i], O[(i+1) % n]; v = edge(s, p, q, i); l = math.dist(p, q); m = ((p[0]+q[0])/2, (p[1]+q[1])/2)
        if 25 <= i <= 30: continue                                                                                        # the entrance stands here
        if 24 <= i <= 31: v.face(0, l, G, EV+.02, 0, BR, **Q); continue                                                     # behind the entrance
        t = EV if church(i) else 6.2 if m[0] < 7.5 and m[1] > 20 else 5.2 if m[0] > 7.5 and m[1] > 18 else 3.6; k = max(1, round(l/3.2)) if l > 2.4 else 0; e = l/max(1, k)
        if church(i): F.cells(v, 0, l, G, 2.9, BR, [((j+.5)*e, .28, .3, 2.5, 0) for j in range(k)], 0, .25) if k else v.face(0, l, G, 2.9, 0, BR, **Q); [lights(v, (j+.5)*e-.28, (j+.5)*e+.28, .3, 2.5, -.18, GL, None, 1, None, 2., .05) for j in range(k)]; v.box(0, l, 2.9, EV, -.1, .12, MT, 'flrb', **K); [v.box(j*.42-.02, j*.42+.02, 2.95, EV-.05, .12, .16, MT, 'flr', dens=.05) for j in range(1, int(l/.42))]
        else: F.row(v, 0, l, G, t, BR, [(j+.5)*e for j in range(k)], .6, .9, 2.3, 0, 1, GL, sill=ST) if k else v.face(0, l, G, t, 0, BR, **Q); v.box(-.05, l+.05, t-.35, t+.08, -.3, .15, TR, 'flrtb', **K)
    # one fan of roof from a peak over the altar down to the curved wall
    A = O[9:37]; pk = (*PEAK, PK)
    for p, q in zip(A, A[1:]): up(s, [(*p, EV+.03), (*q, EV+.03), pk, pk], RF, dens=.06)
    up(s, [(*A[-1], EV+.03), (*A[0], EV+.03), pk, pk], RF, dens=.06); c = pk; r = [(-14.3, -6.4, 9.6), (-11.5, -6.6, 9.4), (-11.2, -3.8, 9.5)]; lathe(s, (PEAK[0]+.4, PEAK[1], 0), [(1.9, 9.2), (1.7, 10.4), (.03, 12.3)], GL, 4, a0=math.pi/4, a1=math.pi/4+2*math.pi); tube(s, [(PEAK[0]+.4, PEAK[1], 12.2), (PEAK[0]+.4, PEAK[1], 14.2)], .06, GL, 6); tube(s, [(PEAK[0]+.4, PEAK[1]-.6, 13.5), (PEAK[0]+.4, PEAK[1]+.6, 13.5)], .06, GL, 6)
    # roofs of the hall and the parish house
    F.flat_roof(s, [O[i] for i in (0, 1, 2, 3, 41, 42, 55, 56, 57, 58, 59, 60, 61, 62, 63)], 5.9, 'roof'); F.flat_roof(s, [O[3], O[4], O[5], O[6], O[7], O[8], O[9], O[36], O[37], O[38], O[39], O[40], O[41]], 3.4, 'roof'); F.flat_roof(s, [O[i] for i in (42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55)], 5.0, 'roof')
    for a, b, z0, z1 in ((O[3], O[41], 3.3, 6.2), (O[36], O[9], 3.3, EV+.1), (O[42], O[55], 4.9, 6.2), (O[41], O[42], 4.9, 6.2)): edge(s, a, b, 80).face(0, math.dist(a, b), z0, z1, 0, BR, **Q)
    x0, x1, y0, y1 = -26., -2.5, 23., 43.; H = [(x0+(x1-x0)*i/8, 6.2+1.5*math.sin(math.pi*i/8)) for i in range(9)]
    Yb = [(y0+(y1-y0)*i/8, 6.2+1.6*math.sin(math.pi*i/8)) for i in range(9)]
    for (ya, za), (yb, zb) in zip(Yb, Yb[1:]): up(s, [(x0, ya, za), (x1, ya, za), (x1, yb, zb), (x0, yb, zb)], RF, dens=.06); s.quad([(x1, ya, 5.9), (x1, yb, 5.9), (x1, yb, zb), (x1, ya, za)], BR, **K); s.quad([(x0, yb, 5.9), (x0, ya, 5.9), (x0, ya, za), (x0, yb, zb)], BR, **K)
    for a, b, c_, d in ((11.3, 15.8, 30., 42.3), (16.3, 24.2, 19.4, 29.2)): m = (a+b)/2; [up(s, q, RF, dens=.07) for q in ([(a, c_, 5.2), (a, d, 5.2), (m, d, 7.2), (m, c_, 7.2)], [(b, d, 5.2), (b, c_, 5.2), (m, c_, 7.2), (m, d, 7.2)])]; s.quad([(a, c_, 5.0), (b, c_, 5.0), (m, c_, 7.15), (m, c_, 7.15)], BR, **K); s.quad([(b, d, 5.0), (a, d, 5.0), (m, d, 7.15), (m, d, 7.15)], BR, **K)
    # entrance, facing the parking lot: slanting brick wings, dark doors, hipped roof, bell arch
    u = (math.cos(math.radians(78)), math.sin(math.radians(78))); E0 = (20.2, -15.6); at = lambda a, d: (E0[0]+u[0]*a-u[1]*d, E0[1]+u[1]*a+u[0]*d); W = 12.2; w = edge(s, at(0, 0), at(W, 0), 60)
    for a in (0, W-.5): w.box(a, a+.5, G, 4.2, -4., 1.6, BR, 'flr', **Q); q = [w.pt(a, 4.2, 1.6), w.pt(a+.5, 4.2, 1.6), w.pt(a+.5, 6.3, -4.), w.pt(a, 6.3, -4.)]; up(s, q, ST, **K); [s.quad([w.pt(a+g*.5, 4.2, -4.), w.pt(a+g*.5, 4.2, 1.6), w.pt(a+g*.5, 6.3, -4.), w.pt(a+g*.5, 6.3, -4.)][::1 if not g else -1], BR, **K) for g in (0, 1)]
    w.face(.5, W-.5, 0, 3.0, -1.0, DK, **K); lights(w, 2.6, W-2.6, .05, 2.5, -.9, GL, None, 6, None, 4., .1); w.box(.5, W-.5, 2.9, 4.2, -1., .9, MT, 'fb', **K); [w.box(.5+j*.45-.02, .5+j*.45+.02, 2.95, 4.15, .9, .94, MT, 'flr', dens=.05) for j in range(1, 25)]; w.flat(.5, W-.5, .02, -1., 1.5, ST, True, **K)
    up(s, [w.pt(.5, 4.2, .95), w.pt(W-.5, 4.2, .95), w.pt(W/2+2., 6.9, -3.6), w.pt(W/2-2., 6.9, -3.6)], RF, dens=.07); [up(s, q, RF, dens=.07) for q in ([w.pt(.5, 4.2, .95), w.pt(W/2-2., 6.9, -3.6), w.pt(W/2-2., 6.9, -9.), w.pt(.5, 4.2, -9.)], [w.pt(W-.5, 4.2, -9.), w.pt(W/2+2., 6.9, -9.), w.pt(W/2+2., 6.9, -3.6), w.pt(W-.5, 4.2, .95)], [w.pt(W/2-2, 6.9, -3.6), w.pt(W/2+2, 6.9, -3.6), w.pt(W/2+2, 6.9, -11.), w.pt(W/2-2, 6.9, -11.)])]
    m = W/2; a, b = m-1.75, m+1.75; top = 12.2
    for v, sg in ((edge(s, at(a, 4.3), at(b, 4.3), 70), 1), (edge(s, at(b, 5.5), at(a, 5.5), 71), -1)): cells(v, 0, 3.5, 4.5, top, BR, [(1.75, .95, 7.2, 10.4, 1)], 0, .61)
    for p, q in ((at(b, 4.3), at(b, 5.5)), (at(a, 5.5), at(a, 4.3))): v = edge(s, p, q, 72); v.face(0, 1.2, 4.5, top, 0, BR, **Q)
    v = edge(s, at(a, 4.3), at(b, 4.3), 73); v.box(-.06, 3.56, top, top+.14, -1.26, .06, ST, 'flrtb', **K)
    for z in (10.6, 9.0): bx, by = at(m, 4.9); tube(s, [(*at(m-.95, 4.9), z), (*at(m+.95, 4.9), z)], .06, GL, 6); lathe(s, (bx, by, 0), [(.46, z-1.0), (.36, z-.8), (.26, z-.3), (.1, z-.08), (.02, z-.05)], BZ, 16); lathe(s, (bx, by, 0), [(.02, z-.98), (.46, z-1.0)], BZ, 16)
    for k in range(7): w.box(2.2, W-1.0, G, -.0-k*.16, 1.5+k*.34, 1.84+k*.34, ST, 'flrt', **K)
    w.box(.5, W-.5, G, 0, -1, 1.5, ST, 'flrt', **K); [tube(s, [w.pt(x, .95, 1.5), w.pt(x, 0., 3.8)], .03, GL, 5) or [tube(s, [w.pt(x, z-.95, d), w.pt(x, z, d)], .025, GL, 5) for z, d in ((.95, 1.5), (.0, 3.8))] for x in (4.2, 8.2)]


SITE = dict(id='osm-way-785229476', name='Church of the Assumption', origin=(OX, OY), deg=0., base=BASE, build=build, seed=1983, floor=-2.7, solids=[(4, O[9:37]), (6, [O[i] for i in (0, 1, 2, 3, 41, 42, 55, 56, 57, 58, 59, 60, 61, 62, 63)]), (5, [O[i] for i in (42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55)]), (3.6, [O[i] for i in (3, 4, 5, 6, 7, 8, 9, 36, 37, 38, 39, 40, 41)])])
