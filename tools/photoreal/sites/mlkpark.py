"""Chestnut Street edge of Dr. Martin Luther King Jr. Memorial Park: the concrete entrance wall with its lettering, barrel-vault skylights, white railings, retaining walls of the sunken plaza, red benches.

Read by eye off three photographs sent by the owner of this game on December 31, 2026 and the State aerial (all looked at only). Left out on purpose, because they are other people's artworks: the painted murals (the wall is plain concrete
here) and the steel space frame "Tribute to Man" (Kerro Bruegging). Frame: x south along Chestnut Street, y east into the park. Ground heights follow LiDAR.
"""
import math
import scene as sc
import terrain
from scene import tube
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up
from village import frame_of, cut

P0, P1 = (-557.7, 103.7), (-556.3, 91.0); DEG, AT = frame_of(P0, P1); L, D, H = 12.8, 3.1, 5.5; BASE = round(float(terrain.height(*AT(6, -1)))+.28, 2); G = -1.2
CO, DC, ST, BL, RD, WH, DO, LT = ('mlkpark_'+n for n in ('concrete', 'shade', 'steel', 'black', 'bench', 'rail', 'door', 'letter'))
A = math.radians(DEG)
loc = lambda X, Y: ((X-P0[0])*math.cos(A)+(Y-P0[1])*math.sin(A), -(X-P0[0])*math.sin(A)+(Y-P0[1])*math.cos(A))
Z = lambda X, Y, r=1.6: max(float(terrain.height(X+a, Y+b)) for a in (-r, 0, r) for b in (-r, 0, r))-BASE


def wall(s):
    w = edge(s, (0, 0), (L, 0), 1); d = (7.1, 8.95, .05, 2.65); cut(w, 2.0, 3.4, G, 4.15, [], CO); cut(w, 0, 2.0, G, H, [], CO); cut(w, 3.4, L, G, H, [d], CO, .5); w.face(*d, -.5, DO, **K); w.box((d[0]+d[1])/2-.015, (d[0]+d[1])/2+.015, d[2], d[3], -.5, -.48, BL, 'f', dens=.3); [w.box(u, u+.05, 1., 1.25, -.5, -.42, ST, 'flrtb', dens=.3) for u in (7.85, 8.15)]
    b = edge(s, (L, D), (0, D), 2); b.face(0, L-3.4, G, H, 0, CO, **Q); b.face(L-3.4, L-2., G, 4.15, 0, CO, **Q); b.face(L-2., L, G, H, 0, CO, **Q); edge(s, (0, D), (0, 0), 3).face(0, D, G, H, 0, CO, **Q); edge(s, (L, 0), (L, D), 4).face(0, D, G, H, 0, CO, **Q); edge(s, (2., 0), (2., D), 5).face(0, D, 4.15, H, 0, CO, **K); edge(s, (3.4, D), (3.4, 0), 6).face(0, D, 4.15, H, 0, CO, **K)
    [up(s, [(x0, 0, z), (x1, 0, z), (x1, D, z), (x0, D, z)], DC, dens=.1) for x0, x1, z in ((0, 2., H), (2., 3.4, 4.15), (3.4, L, H))]; [w.box(a_, b_, 2.74, 2.76, 0, .004, DC, 'f', dens=.2) for a_, b_ in ((0, 7.1), (8.95, L))]
    w.sign('l1', 6.15, 4.3, .07, 3.0, .3); w.sign('l2', 7.9, 3.92, .07, 6.5, .34); w.box(5.9, 6.45, 1.85, 2.3, 0, .06, DC, 'flrtb', **K); [w.box(5.94, 6.41, 1.9+.1*i, 1.95+.1*i, .06, .09, BL, 'flrtb', dens=.2) for i in range(4)]
    for x, h in ((1.2, 1.5), (1.65, .8)): tube(s, [(x, 1.5, H), (x, 1.5, H+h)], .13, ST, 10, dens=.2)


def skylights(s):
    """Two clear barrel vaults side by side on a black base, ends toward the street."""
    q = [loc(*p) for p in ((-549.3, 111.), (-549.3, 105.), (-540., 105.), (-540., 111.))]; x0, x1 = min(p[0] for p in q), max(p[0] for p in q); y0, y1 = min(p[1] for p in q), max(p[1] for p in q); g = Z(-547., 108., 2.5); t = g+1.45; prism(s, box(x0, x1, y0, y1), g-3., t, BL, .12, BL); m = (x0+x1)/2; n = 10
    for a, b in ((x0, m), (m, x1)):
        c, r = (a+b)/2, (b-a)/2-.06; P = [(c-r*math.cos(math.pi*i/n), t+r*.92*math.sin(math.pi*i/n)) for i in range(n+1)]
        for (u, p), (v, k) in zip(P, P[1:]): up(s, [(u, y0+.1, p), (v, y0+.1, k), (v, y1-.1, k), (u, y1-.1, p)], 'glass', dens=.15); [s.quad(f, 'glass', dens=.15) for f in ([(u, y0+.1, t), (v, y0+.1, t), (v, y0+.1, k), (u, y0+.1, p)], [(v, y1-.1, t), (u, y1-.1, t), (u, y1-.1, p), (v, y1-.1, k)])]
        for j in range(7): y = y0+.1+(y1-y0-.2)*j/6; tube(s, [(u, y, p+.01) for u, p in P], .035, ST, 4, dens=.15)


def rail(s, pts, drop=True):
    """White railing on a low curb; below it, where the plaza is sunken, the concrete retaining wall. pts = map metres."""
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        l = math.dist((ax, ay), (bx, by)); n = max(1, round(l/3.)); P = [(ax+(bx-ax)*i/n, ay+(by-ay)*i/n) for i in range(n+1)]
        for p, q in zip(P, P[1:]):
            z = max(Z(*p), Z(*q))+.08; a, b = loc(*p), loc(*q); e = edge(s, a, b, 11); f = edge(s, b, a, 12); k = math.dist(a, b); [v.face(0, k, (z-6.5 if drop else z-1.), z+.25, .16, CO, **K) for v in (e, f)]; up(s, [e.pt(0, z+.25, .16), e.pt(k, z+.25, .16), e.pt(k, z+.25, -.16), e.pt(0, z+.25, -.16)], DC, dens=.15)
            for h, t in ((.38, .05), (1.22, .07)): e.box(0, k, z+h, z+h+t, -.03, .03, WH, 'flrtb', dens=.12); f.box(0, k, z+h, z+h+t, -.03, .03, WH, 'f', dens=.12)
            e.box(-.04, .04, z+.25, z+1.3, -.04, .04, WH, 'flrt', dens=.15); f.box(k-.04, k+.04, z+.25, z+1.3, -.04, .04, WH, 'f', dens=.15); m = max(2, round(k/.34)); [v.box(u-.013, u+.013, z+.43, z+1.22, -.013, .013, WH, 'flr', dens=.1) for i in range(1, m) for v, u in ((e, k*i/m), (f, k*i/m))]


def bench(s, X, Y, deg):
    """Double-sided bench of red slats."""
    z = Z(X, Y, .6)+.02; a = math.radians(deg); u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a)); T = lambda x, y: loc(X+u[0]*x+v[0]*y, Y+u[1]*x+v[1]*y)
    bar = lambda y, h, t=.045, d=.05: prism(s, [T(-.95, y-d), T(.95, y-d), T(.95, y+d), T(-.95, y+d)], z+h, z+h+t, RD, .12, RD)
    for g in (-1, 1): [bar(g*(.2+.13*i), .44-.008*i) for i in range(4)]; [bar(g*(.13-.03*i), .56+.12*i, .09, .02) for i in range(3)]
    for x in (-.7, .7): [prism(s, [T(x-.03, y-.03), T(x+.03, y-.03), T(x+.03, y+.03), T(x-.03, y+.03)], z-.3, z+.44, BL, .15, BL) for y in (-.45, .45)]


def build(s):
    wall(s); skylights(s); rail(s, [(-559., 145.), (-556.3, 124.1), (-538.6, 116.9), (-535.4, 94.2)]); rail(s, [(-535.4, 94.2), (-550.4, 92.4)], False)
    for t in (.1, .28, .46, .64, .86): bench(s, -557.2+17.7*t, 122.6-7.2*t, -22)
    bench(s, -540.3, 113.4, 82)


TINT = {CO: '8f8c84', DC: '75726b', ST: '9ea1a3', BL: '222426', RD: '7c2f28', WH: 'd5d6d3', DO: '6d7476', LT: '5b4a36'}
PAINT = {CO: ('pale', 2.6, .8, .7)}
ROUGH = {ST: .4}
PAVE = 1
_y = [loc(*p) for p in ((-564., 150.), (-557.9, 90.), (-536.5, 92.), (-539.5, 116.3), (-557.5, 123.4), (-560., 145.))]
SITE = dict(id='roc-mlk-park-wall', also=['msft-global-8c573fbb8df11041ff6b'], unmapped=True, name='Martin Luther King Jr. Memorial Park entrance', origin=P0, deg=DEG, base=BASE, build=build, seed=353, solids=[(H, box(0, L, 0, D))], clear=[_y], forecourt=_y)
