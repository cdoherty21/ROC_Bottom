"""St. Joseph Garage, between North Clinton Avenue and St. Joseph's Park: five levels of cream concrete panels with blue rails, globe lamps on blue arms and a three-lane entrance with two white booths.

Outline: OSM way 108356295 (ODbL). Heights: USGS LiDAR (roof deck 15.7 m, stair tower 20.2 m). The entrance side facing the park is read by eye off three photographs (13WAM, and a parking listing); no photo pixels are used. Roof walls and lamp posts follow the aerial photograph, looked at only.
The Clinton Avenue, north and south sides repeat the same panels and are estimates.
Building frame: origin at the south end of the park side, x north along it, y into the block, z from the sidewalk.
"""
import math
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import streetlife as sl
import lofts as F

P = [(-798.0, 620.8), (-822.5, 704.2), (-830.7, 707.9), (-878.7, 694.6), (-854.4, 604.7)]; O = local(P, P[0], P[1]); BASE = 12.0
C, CS, DK, BL, BK, IR, YL, WH, GB, GL, LN, CL = ('stjosephgarage_'+n for n in ('concrete', 'deck', 'dark', 'blue', 'brick', 'iron', 'yellow', 'booth', 'globe', 'glassbar', 'line', 'clearance'))
TINT = {C: 'b5a88c', CS: 'a89c84', DK: '151618', BL: '1f4fa8', BK: '8a4536', IR: '1c1e20', YL: 'd0a516', WH: 'dadad6', GB: 'e2dcc6', GL: '3a3d40', LN: 'c9c7bd', CL: '8b8e90'}
PAINT = {C: ('pale', [1.12, 1.04, .88], .9, 1), CS: ('pale', [1.0, .93, .8], .95, .45), BK: ('common', [1.16, .62, .48], .9, 1)}
ROUGH = {DK: .9, BL: .45, IR: .5, YL: .5, WH: .5, GB: .4, CL: .5}
PAVE = 9; Z = (3.9, 6.85, 9.8, 12.75, 15.7); G = -1.8; L = O[1][0]; LQ = dict(dens=.2); DP = 7.


def rail(w, a, b, z, step=.16):
    for y in (z+.55, z+1.05): w.box(a, b, y, y+.07, -.22, -.12, BL, 'fltrb', dens=.06)
    n = max(1, round((b-a)/step)); [w.box(a+(b-a)*i/n-.013, a+(b-a)*i/n+.013, z+.6, z+1.06, -.18, -.15, BL, 'fr', dens=.04) for i in range(1, n)]


def lamp(w, u):
    s = w.s; tube(s, [w.pt(u, 3.35, .02), w.pt(u, 3.05, .35), w.pt(u, 3.15, .6), w.pt(u, 3.55, .62)], .05, BL, 6); w.box(u-.09, u+.09, 3.0, 3.75, 0, .08, BL, 'flrtb', **K); p = w.pt(u, 3.55, .62); lathe(s, p, [(.1, 0), (.24, .12), (.29, .3), (.24, .48), (.1, .6), (0, .62)], GB, 10, .2)


def panels(w, a, b, X, hw, lanes=(), ends=(1, 1), step=.3, square=True):
    """Cream panels: X = bay lines, hw = half width of the columns (one number per line)."""
    for k, z in enumerate(Z):
        w.box(a, b, z-1.15, z+.5, -.35, 0, C, 'flrtb', **K); w.box(a, b, z+.44, z+.5, 0, .02, C, 'fb', dens=.08); rail(w, a, b, z, step)
        if k < 4: t = Z[k+1]-1.15; w.flat(a, b, z, -DP, -.3, CS, True, **LQ); w.flat(a, b, t, -DP, -.3, C, False, **LQ); ends[0] or w.side(a, z, t, -DP, -.3, C, True, **LQ); ends[1] or w.side(b, z, t, -DP, -.3, C, False, **LQ)
        if square and k: [[w.box(m-r, m+r, z-.35-r, z-.35+r, 0, d, C, 'flrtb', dens=.06) for r, d in ((.52, .05), (.3, .1))] for m in ((p+q)/2 for i, (p, q) in enumerate(zip(X, X[1:])) if i not in lanes and i+1 not in lanes and i % 2)]
    for u, h in zip(X, hw): l, r = max(a, u-h), min(b, u+h); w.box(l, r, G, Z[4]-.9, -.45, .03, C, 'flr', **K); h > .5 and [w.box(l, r, z+.5, z+.52, .03, .035, GL, 'f', dens=.04) for z in Z[:4]]
    t = Z[0]-1.15; w.flat(a, b, t, -DP, -.3, C, False, **LQ); ends[0] or w.side(a, G, t, -DP, -.3, C, True, **LQ); ends[1] or w.side(b, G, t, -DP, -.3, C, False, **LQ); w.flat(a, b, .03, -DP, .04, CS, True, **LQ); w.face(a, b, G, .03, .04, CS, **LQ)
    for i, (p, q) in enumerate(zip(X, X[1:])):
        p, q = p+hw[i], q-hw[i+1]
        if i in lanes: tube(w.s, [w.pt(p+.05, 2.68, .2), w.pt(q-.05, 2.68, .2)], .11, CL, 8); w.sign('clear', (p+q)/2, 2.68, .33, 2.4, .2); w.box((p+q)/2-.5, (p+q)/2+.5, 2.86, 3.05, 0, .2, GL, 'flrtb', **LQ); continue
        w.box(p, q, G, .7, -.4, -.05, BK, 'ft', **K); k = max(2, int((q-p)/.16)); [w.box(p+(q-p)*j/k-.011, p+(q-p)*j/k+.011, .7, t, -.25, -.22, IR, 'flr', dens=.04) for j in range(1, k)]; [w.box(p, q, y, y+.05, -.26, -.21, IR, 'ftb', dens=.04) for y in (.8, 1.7, 2.6)]


def booth(s, w, u):
    """White ticket booth on its island, yellow posts round it."""
    c = w.pt(u, 0, 3.2); R = [tuple(w.pt(u+x, 0, 3.2+y)[:2]) for x, y in ((-1., 1.5), (1., 1.5), (1., -1.5), (-1., -1.5))]; R = R if sum(R[i][0]*R[(i+1) % 4][1]-R[(i+1) % 4][0]*R[i][1] for i in range(4)) > 0 else R[::-1]; I = [tuple(w.pt(u+x*1.55, 0, 3.2+y*1.75)[:2]) for x, y in ((-1., 1.5), (1., 1.5), (1., -1.5), (-1., -1.5))]; I = I if sum(I[i][0]*I[(i+1) % 4][1]-I[(i+1) % 4][0]*I[i][1] for i in range(4)) > 0 else I[::-1]
    for i in range(4):
        m = math.dist(I[i], I[(i+1) % 4]); edge(s, I[i], I[(i+1) % 4], 200+i).face(0, m, G, .16, 0, CS, **LQ); v = edge(s, R[i], R[(i+1) % 4], 210+i); m = math.dist(R[i], R[(i+1) % 4]); F.cells(v, 0, m, .16, 2.55, WH, [(m/2, m/2-.25, 1.15, 2.1, 0)], 0, .08); lights(v, .25, m-.25, 1.15, 2.1, -.04, WH, None, 1 if m < 2.5 else 2, None, 1., .05); v.box(-.15, m+.15, 2.5, 2.72, -.2, .15, WH, 'flrtb', **K)
    F.flat_roof(s, I, .16, CS); F.flat_roof(s, R, 2.7, WH); [sl.bollard(s, *w.pt(u+x, 0, 3.2+y)[:2], .1, YL, 1.25, .1) for x in (-1.3, 1.3) for y in (2.1, -1.9)]; [sl.bollard(s, *w.pt(u-.7+x, 0, 6.2)[:2], .0, YL, 1.25, .1) for x in (0, .8)]


def low(s, p, q, z, no):
    l = math.dist(p, q); x, y = (q[0]-p[0])/l*.14, (q[1]-p[1])/l*.14; R = [(p[0]+y, p[1]-x), (q[0]+y, q[1]-x), (q[0]-y, q[1]+x), (p[0]-y, p[1]+x)]; [edge(s, R[i], R[(i+1) % 4], no+i).face(0, math.dist(R[i], R[(i+1) % 4]), z, z+1., 0, C, **LQ) for i in range(4)]; F.flat_roof(s, R, z+1., C)


def inset(O, d):
    """The outline moved inward by d."""
    R = []; n = len(O)
    for i in range(n):
        a, b, c = O[i-1], O[i], O[(i+1) % n]; u = ((b[0]-a[0])/math.dist(a, b), (b[1]-a[1])/math.dist(a, b)); v = ((c[0]-b[0])/math.dist(b, c), (c[1]-b[1])/math.dist(b, c)); k = u[0]*v[1]-u[1]*v[0]; t = d*(1-(u[0]*v[0]+u[1]*v[1]))/k
        R.append((b[0]-u[1]*d-u[0]*t, b[1]+u[0]*d-u[1]*t))
    return R


def build(s):
    I = inset(O, DP-.01); [edge(s, I[i], I[(i+1) % 5], 400+i).face(0, math.dist(I[i], I[(i+1) % 5]), G, Z[4]-.2, 0, DK, **LQ) for i in range(5)]                # dark core behind the decks
    w = edge(s, O[0], O[1], 1); E0, E1 = 56., 74.; a = [i*E0/10 for i in range(10)]; X = a+[E0, E0+6., E0+12., E1]+[E1+(L-E1)*i/2 for i in (1, 2)]; hw = [.3]*9+[.75]+[.85]*4+[.5, .3]
    panels(w, 0, L, X, hw, (10, 11, 12)); [lamp(w, u) for u in X[1:-1]]; [booth(s, w, u) for u in X[11:13]]
    for u in X[11:13]: w.box(u-.95, u-.6, .03, 1.2, .3, .7, WH, 'flrt', **K); tube(s, [w.pt(u-.8, 1.0, .5), w.pt(u-4.4, 1.05, .5)], .05, LN, 5)
    w.box(E1-.5, E1+.35, 1.3, 2.3, .03, .06, WH, 'flrtb', **K); w.sign('rates', E1-.07, 1.8, .08, .75, .7)
    for i, n in ((1, 2), (2, 8), (3, 16), (4, 10)):
        v = edge(s, O[i], O[(i+1) % 5], 10+i); l = math.dist(O[i], O[(i+1) % 5]); a = 12.9 if i == 3 else 0; b = l-9.6 if i == 2 else l; X = [a+(b-a)*j/n for j in range(n+1)]; panels(v, a, b, X, [.35]*(n+1), (), (0 if i == 3 else 1, 0 if i == 2 else 1), .6 if i != 3 else .4)
        if i == 3: [lamp(v, u) for u in X[1:-1]]
    # stair tower at the north-west corner
    v = edge(s, O[2], O[3], 30); l = math.dist(O[2], O[3]); n = edge(s, O[3], O[4], 31); H = [tuple(v.pt(l-9.6, 0, 0)[:2]), O[3], tuple(n.pt(12.9, 0, 0)[:2])]; c, d = H[0], H[2]; H.append((c[0]+d[0]-O[3][0], c[1]+d[1]-O[3][1]))
    for i in range(4):
        p, q = H[i], H[(i+1) % 4]; t = edge(s, p, q, 40+i); m = math.dist(p, q); lo = G if i < 2 else Z[4]; 
        if i == 1: F.cells(t, 0, m, G, 20.2, C, [(m/2, 1.5, .1, 18.6, 0)], 0, .3); lights(t, m/2-1.5, m/2+1.5, .1, 18.6, -.2, BL, None, 2, None, 3., .09); [t.box(m/2-1.5, m/2+1.5, z-.5, z+.1, -.25, -.05, C, 'ftb', **K) for z in Z]
        else: t.face(0, m, lo, 20.2, 0, C, **Q)
        t.box(-.05, m+.05, 19.9, 20.35, -.3, .12, C, 'flrtb', **K)
    F.flat_roof(s, H, 20.1); z = Z[4]; F.flat_roof(s, O, z, CS); A = lambda px, py: local([(-895-1.4+(px-79)/4.9, 813+1.2-(py-6)/4.9)], P[0], P[1])[0]
    for i, (p, q) in enumerate((((280, 642), (362, 940)), ((368, 620), (452, 930)), ((362, 940), (436, 922)))): low(s, A(*p), A(*q), z, 300)
    for p in ((300, 715), (332, 850), (390, 705), (425, 840), (480, 740), (255, 820)): x, y = A(*p); tube(s, [(x, y, z), (x, y, z+6.)], .08, GL, 6); sl.slab(s, x-.5, x+.5, y-.2, y+.2, z+5.9, z+6.05, GL)
    [s.quad([(x-.05, y, z+.015), (x+.05, y, z+.015), (x+.05, y+5, z+.015), (x-.05, y+5, z+.015)], LN, **LQ) for x in [6+i*2.7 for i in range(28)] for y in (.8, 12.)]


SITE = dict(id='osm-way-108356295', name='St. Joseph Garage', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=72, solids=[(Z[4]+1., O)], light='2')
