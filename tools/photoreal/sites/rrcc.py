"""Joseph A. Floreano Rochester Riverside Convention Center, 123 East Main Street: a big striped metal hall over a glass ground floor, with a long brown masonry galleria along the river that ends in a glass drum (1985).

Outline: OSM way 108282591 (ODbL). Heights: USGS LiDAR (hall 20.4 m, Water Street side 15.5 m). River side and south end read by eye off a photograph on Wikimedia Commons, the bridge end off one in the Rochester Business Journal (2025);
roof off the State aerial photograph; no photo pixels are used. The South Water Street side is an estimate. The addition on Main Street that is being built is not shown.
Building frame: origin at the south-west corner of the hall, x away from the river, y toward East Main Street, z from the sidewalk on Main Street.
"""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from deco import prism
from scene import tube
from slabs import quad
from village import lights

P0 = (-1061.3, 274.); DEG = 16.645; BASE = 5.1; G = -9.
LT, BL, SM, BR, DB, GM, CN, FR, DK, RED = ('rrcc_'+n for n in ('light', 'stripe', 'seam', 'masonry', 'band', 'ridge', 'concrete', 'frame', 'dark', 'red'))
TINT = {LT: 'aeb7c2', BL: '76859b', SM: '5f6b7c', BR: '8d7468', DB: '5d4a45', GM: '7d9a94', CN: '8e8a80', FR: '3f5357', DK: '26282b', RED: '9a8176'}
PAINT = {CN: ('pale', [.95, .92, .86], .85, .7), BR: ('pale', [.98, .85, .76], .8, .7)}; ROUGH = {LT: .45, BL: .45, SM: .5, GM: .5, FR: .4, DK: .5}
X1, XE, YB = 51.6, 61.7, 121.8; HT, HE = 20.4, 15.5; CX, CY, RD = -14., 44.5, 5.15


def stripes(w, a, b, z0, z1, n=9):
    """Metal wall in bands of two greys with fine joints."""
    h = (z1-z0)/n; [w.face(a, b, z0+i*h, z0+(i+1)*h, 0, LT if i % 2 == 0 else BL, **Q) for i in range(n)]; k = max(1, round((b-a)/3.05)); [w.box(a+(b-a)*i/k-.02, a+(b-a)*i/k+.02, z0, z1, -.01, .008, SM, 'f', dens=.08) for i in range(1, k)]
    w.box(a-.03, b+.03, z1, z1+.18, -.5, .06, LT, 'flrtb', **K)


def under(w, a, b, hi, d=-3.2, pitch=7.6):
    """Glass ground floor behind round columns."""
    lights(w, a, b, .1, hi, d, FR, FR, max(2, round((b-a)/1.9)), .62, 6., .08); w.face(a, b, -.4, .1, d, DK, **K); w.flat(a, b, hi, d, 0, LT, False, **K); w.flat(a, b, 0., d, 0, CN, True, **K); n = max(1, round((b-a)/pitch))
    [tube(w.s, [w.pt(a+(b-a)*(i+.5)/n, 0, -.9), w.pt(a+(b-a)*(i+.5)/n, hi, -.9)], .48, BL, 12) for i in range(n)]


def hall(s):
    w = edge(s, (-4.2, YB), (-4.2, 0), 1); L = YB; stripes(w, 0, L, 5.6, HT); under(w, L-44., L, 5.6); w.face(0, L-44, G, 5.6, 0, BR, **Q); w.face(L-44, L, G, 0., 0, CN, **Q)
    w = edge(s, (-4.2, 0), (X1, 0), 2); L = X1+4.2; stripes(w, 0, L, 5.6, HT); under(w, 0, 16, 5.6); w.face(0, 16, G, 0, 0, CN, **Q); w.face(16, L, G, 5.6, 0, RED, **Q); [w.box(u, u+4.2, -2.5, 2.4, 0, .05, DK, 'flrtb', **K) for u in (20, 27, 34, 41)]
    w = edge(s, (X1, 0), (X1, YB), 3); stripes(w, 0, 11.8, 5.6, HT); w.face(0, 11.8, G, 5.6, 0, RED, **Q); w.face(11.8, YB, HE-.3, HT, 0, LT, **Q); w.box(0, YB, HT, HT+.18, -.5, .06, LT, 'ftb', **K)
    w = edge(s, (X1, YB), (-4.2, YB), 4); L = X1+4.2; stripes(w, 0, L, 7.2, HT, 8); lights(w, 1, L-1, .1, 6.6, -2.4, FR, FR, round(L/1.9), .5, 7., .09); w.flat(0, L, 7.2, -2.4, 0, LT, False, **K); w.face(0, L, 6.6, 7.2, -2.4, DK, **K); w.face(0, L, -.5, .1, -2.4, DK, **K); [tube(s, [w.pt(u, 0, -.8), w.pt(u, 7.2, -.8)], .5, CN, 12) for u in range(4, int(L), 8)]; w.sign('name', L/2, 8.2, .05, 30., .95); [w.side(u, -.5, 7.2, -2.4, 0, BR, r, **K) for u, r in ((0, True), (L, False))]
    flat_roof(s, [(-4.2, 0), (X1, 0), (X1, YB), (-4.2, YB)], HT-.25, 'roof')
    for i in range(6): y = 14+i*19.; prism(s, [(3, y), (10.5, y), (10.5, y+4.4), (3, y+4.4)], HT-.3, HT+2.1, LT, .2, BL)
    # lower block on South Water Street
    R = [(X1, 11.8), (XE, 11.8), (XE, 117.7), (56.7, 117.7), (56.7, YB), (X1, YB)]
    for i in range(5):
        a, b = R[i], R[i+1]; w = edge(s, a, b, 10+i); l = math.dist(a, b); w.face(0, l, G, 7.4, 0, BR, **Q); stripes(w, 0, l, 7.4, HE, 5); [w.box(0, l, z, z+.35, 0, .03, DB, 'ftb', **K) for z in (2.2, 4.6)]
        if l > 50: [w.box(u, u+5.2, 3.4, 7.2, 0, .06, DK if k % 3 else LT, 'flrtb', **K) for k, u in enumerate(range(6, int(l)-6, 12))]
    flat_roof(s, R, HE-.1, 'roof')


def galleria(s):
    zb, zg, zr = 10.6, 14.8, 17.2; x0, x1 = -19.1, -9.1; top = lambda x: zr
    w = edge(s, (x0, 124.5), (x0, CY), 20); L = 124.5-CY; w.face(0, L, G, 0, .02, CN, **Q); w.face(0, L, 3.3, zb, 0, BR, **Q); [w.box(0, L, z, z+.42, 0, .03, DB, 'ftb', **K) for z in (3.9, 5.6, 7.3, 9.)]; n = 13; e = L/n                                        # brown wall with dark bands
    for i in range(n): a, b = i*e+.5, (i+1)*e-.5; lights(w, a, b, .1, 3.3, -.5, FR, FR, 3, .7, 5., .08); w.box(i*e-.5, i*e+.5, 0, 3.3, -.5, 0, BR, 'flr', **Q); w.flat(a, b, 3.3, -.5, 0, BR, False, **K)
    w.face(0, L, 0, .1, -.5, DK, **K); w.box(L-.5, L, 0, 3.3, -.5, 0, BR, 'fl', **Q)
    for u in (20, 31.5, 43, 54.5, 66): w.box(u-1.9, u+1.9, 6.6, 7., 0, .5, DB, 'flrtb', **K); w.box(u-1.9, u+1.9, 9.6, 10., 0, .5, DB, 'flrtb', **K); [w.box(u+g*1.75-.2, u+g*1.75+.2, 7., 9.6, 0, .4, DB, 'flr', **K) for g in (-1, 1)]; lights(w, u-1.5, u+1.5, 7., 9.6, .08, FR, FR, 2, .5, 4., .09)
    # glass above it, leaning in to a green metal ridge
    def lean(w, L, z0, z1, d0, d1, n):
        for i in range(n):
            a, b = L*i/n, L*(i+1)/n; p = [w.pt(a, z0, d0), w.pt(b, z0, d0), w.pt(b, z1, d1), w.pt(a, z1, d1)]; s.quad(p, GLA, **K)
        [s.quad([w.pt(L*i/n-.05, z0, d0+.04), w.pt(L*i/n+.05, z0, d0+.04), w.pt(L*i/n+.05, z1, d1+.04), w.pt(L*i/n-.05, z1, d1+.04)], GM, **K) for i in range(n+1)]
    v = edge(s, (x1, CY), (x1, 124.5), 21); v.face(0, L, G, zb, 0, BR, **Q)
    for q in (w, v): lights(q, 0, L, zb, zg, -.25, GM, GM, 40, .5, 6., .07); q.box(0, L, zb-.12, zb+.1, -.3, .12, GM, 'ftb', **K); q.box(0, L, zg, zg+.25, -.4, .2, GM, 'ftb', **K); m = 5.; s.quad([q.pt(0, zg+.25, .1), q.pt(L, zg+.25, .1), q.pt(L, zr-.7, -3.2), q.pt(0, zr-.7, -3.2)], GM, **K); lights(q, 0, L, zr-.7, zr, -3.2, GM, GM, 40, None, 3., .05); s.quad([q.pt(0, zr, -3.), q.pt(L, zr, -3.), q.pt(L, zr+.5, -5.), q.pt(0, zr+.5, -5.)], GM, **K)
    # glass drum at the south end
    N = 14; pts = [(CX+RD*math.cos(math.pi+math.pi*i/N), CY+RD*math.sin(math.pi+math.pi*i/N)) for i in range(N+1)]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = edge(s, a, b, 40+i); l = math.dist(a, b); d.face(0, l, G, 0, 0, CN, **K); [lights(d, 0, l, z, z+2.45, 0, GM, GM, 1, None, 6., .07) for z in (.1, 2.55, 5., 7.45, 9.9, 12.35)]; d.box(0, l, 14.8, 15.1, -.3, .25, GM, 'ftb', **K); s.quad([d.pt(0, 15.1, .2), d.pt(l, 15.1, .2), (CX, CY, zr+.5), (CX, CY, zr+.5)], GM, **K)
    # link to the hall and the raised glass hall at the bridge
    quad(s, [(x1, 48.3, 10.), (-4.2, 48.3, 10.), (-4.2, YB, 10.), (x1, YB, 10.)], 'roof', True); w = edge(s, (x1, 48.3), (-4.2, 48.3), 60); w.face(0, 4.9, G, 10., 0, BR, **Q); w = edge(s, (-4.2, YB), (x1, YB), 61); lights(w, 0, 4.9, .1, 10., 0, FR, FR, 3, .5, 5., .08)
    R = [(x0-.7, 119.8), (x1-.9, 119.8), (x1-.9, 128.1), (x0-.7, 128.1)]
    for i in range(4): a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, 62+i); l = math.dist(a, b); [lights(w, 0, l, z, z+2.5, .06, FR, FR, round(l/1.6), None, 6., .09) for z in (6., 8.5, 11., 13.5)]; w.box(0, l, 5.5, 6., -.3, .12, FR, 'ftb', **K); w.box(0, l, 16., 16.4, -.3, .16, FR, 'ftb', **K)
    quad(s, [(*p, 5.5) for p in R], LT, False); quad(s, [(*p, 16.35) for p in R], 'roof', True); [tube(s, [(x, 126.9, -.5), (x, 126.9, 5.5)], .6, LT, 14) for x in (x0+.6, x1-2.2)]


GLA = FR
def build(s): hall(s); galleria(s)


SITE = dict(id='osm-way-108282591', name='Rochester Riverside Convention Center', origin=P0, deg=DEG, base=BASE, build=build, seed=1985, floor=-9., solids=[(HT, [(-4.2, 0), (X1, 0), (X1, YB), (-4.2, YB)]), (HE, [(X1, 11.8), (XE, 11.8), (XE, 117.7), (X1, YB)]), (17., [(-19.1, 44.5), (-17.6, 40.8), (-14, 39.4), (-10.4, 40.8), (-8.9, 44.5), (-4.2, 48.3), (-4.2, YB), (-19.1, YB)])])
