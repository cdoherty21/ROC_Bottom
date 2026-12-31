"""R Pizzeria, 695 North Street: a two-storey frame shop with a wooden storefront, at the south end of the restaurant-supply building.

Storefront read by eye off a photograph of September 2009 (The Rochester NY Pizza Blog, looked at only), when it was blue. The lime green is what the owner of this game knows it by today; which parts are painted, the upper
floor, the sides and the roof are estimates. Place and size from the State aerial (the building is not in OpenStreetMap). Plain lettering, without the shop's round emblem.
Frame: origin at the south corner on North Street, x along the front, y into the lot.
"""
import math
import numpy as np
import scene as sc
import terrain
from scene import tube, lathe
from downtown import K, bracket
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof
from village import frame_of, cut, clap, sash

P0, P1 = (-82.1, 1981.6), (-78.75, 1990.35); DEG, AT = frame_of(P0, P1); L, D, H = math.dist(P0, P1), 16.6, 8.0; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE; BASE = 2.95
LI, LS, LB, WH, MR, GY, DK, RD, SG, BK = ('rpizza_'+n for n in ('lime', 'shade', 'brick', 'white', 'maroon', 'panel', 'dark', 'red', 'sign', 'black')); G = -1.2


def front(s):
    w = edge(s, (0, 0), (L, 0), 0); U = lambda f: f*L; z0, z1, zb, zc = 1.05, 2.8, 3.95, 4.4
    bays = [(.03, .14, 1, 1), (.155, .30, 0, 1), (.325, .435, 1, 1), (.61, .80, 0, 1), (.835, .97, 1, 2)]; d0, d1 = .48, .60
    cut(w, 0, L, G, z1, [(U(a), U(b), z0 if pier else .75, z1-.06) for a, b, pier, _ in bays]+[(U(d0), U(d1), .3, 2.62)], WH, .1)
    for a, b, pier, kind in bays:                                         # brick stands under the outer windows, gray boards under the wide ones
        l, r = U(a), U(b)
        if pier: w.box(max(0, l-.28), min(L, r+.1), G, 1., 0, .34, LB, 'flrt', dens=.12); w.box(max(0, l-.32), min(L, r+.14), .92, 1.02, 0, .4, LB, 'flrtb', dens=.12)
        else: w.box(l, r, .12, .74, 0, .02, GY, 'flrtb', **K)
        lo = z0 if pier else .75
        if kind == 1: sc.glass(w, l+.05, r-.05, lo+.05, z1-.12, -.08, 2, (l-.5, .2), None, True)
        else: m = 1.95; sc.glass(w, l+.05, r-.05, m+.55, z1-.12, -.08, 2, (l-.5, .2), None, True); w.box(l, r, lo, m-.42, -.1, -.03, GY, 'ftb', **K); w.box(l, r, m-.42, m+.5, -.1, .02, WH, 'flrtb', **K); [sc.glass(w, a_, b_, m-.33, m+.41, .025, 2, (l-.5, .2), None, True) for a_, b_ in ((l+.1, (l+r)/2-.03), ((l+r)/2+.03, r-.1))]
        for q, f in (((l, l+.06, lo, z1-.06), 'fr'), ((r-.06, r, lo, z1-.06), 'fl'), ((l, r, lo, lo+.06), 'ft'), ((l, r, z1-.13, z1-.06), 'fb')): w.box(*q, -.1, -.02, WH, f, **K)
    a, b = U(d0), U(d1); w.box(a, b, .3, .31, -1., 0, 'concrete', 't', **K); w.face(a, b, .3, 2.62, -.1, DK, **K); sc.glass(w, a+.12, b-.12, .55, 2.3, -.07, 0, (a-.6, .3), None, True); [w.box(*q, -.1, -.03, 'steel', 'flrtb', **K) for q in ((a, a+.12, .3, 2.45), (b-.12, b, .3, 2.45), (a, b, 2.3, 2.45), (a, b, .3, .52), (a, b, 1.2, 1.26))]
    prism(s, box(U(.44), U(.64), -1.0, -.0), G, .28, 'concrete', .12, 'concrete'); prism(s, box(U(.13), U(.42), -.95, -.34), G, .14, 'concrete', .12, 'concrete')
    # upright boards, cornice on brackets, light-box sign
    w.face(0, L, z1, zb, .02, LI, **Q); n = round(L/.24); [w.box(i*L/n-.012, i*L/n+.012, z1, zb, .02, .032, LS, 'flr', dens=.1) for i in range(1, n)]; w.box(0, L, z1-.03, z1+.06, 0, .06, WH, 'ftb', **K)
    w.box(-.15, L+.15, zb, zb+.12, 0, .12, MR, 'flrb', **K); w.box(-.2, L+.2, zb+.3, zc, 0, .62, MR, 'flrtb', **K); w.box(-.15, L+.15, zb+.12, zb+.3, 0, .2, MR, 'flr', **K); k = round(L/.33); [w.box((i+.5)*L/k-.07, (i+.5)*L/k+.07, zb+.12, zb+.3, .2, .55, MR, 'flrb', **K) for i in range(k)]
    for u in (0., L-.2): w.box(u, u+.2, zb-.35, zb+.3, 0, .32, MR, 'flrb', **K); w.box(u, u+.2, zb+.1, zb+.3, .32, .55, MR, 'flrb', **K)
    a, b = U(.25), U(.655); w.box(a, b, 2.92, 3.82, .05, .34, BK, 'flrtb', **K); w.box(a+.03, b-.03, 2.95, 3.79, .34, .35, SG, 'f', **K); w.sign('name', (a+b)/2, 3.47, .356, 3.2, .42); w.sign('sub', (a+b)/2, 3.1, .356, 2.5, .17)
    w.sign('open', U(.227), 1.95, -.06, .7, .22); tube(s, [w.pt(U(.1), 4.9, .05), w.pt(U(.1), 4.62, .12), w.pt(U(.1), 4.6, .3)], .02, WH, 5, dens=.3); q = w.pt(U(.1), 0, .34); lathe(s, (q[0], q[1], 0), [(0, 4.5), (.07, 4.53), (.07, 4.63), (0, 4.66)], WH, 8, dens=.3)
    ops = [(c*L-.5, c*L+.5, 5.15, 6.75) for c in (.2, .5, .8)]; clap(w, 0, L, zc, H-.35, LI, LS, ops); [sash(w, (a+b)/2, .5, lo, hi, WH) for a, b, lo, hi in ops]; w.box(-.25, L+.25, H-.35, H, 0, .35, WH, 'flrtb', **K)


def rest(s):
    for i, (p, q, us, ds) in enumerate((((L, 0), (L, D), (), ()), ((L, D), (0, D), (.25, .75), (.5,)), ((0, D), (0, 0), (.14, .36, .62, .86), (.2,)))):
        w = edge(s, p, q, 40+i*30); l = math.dist(p, q); up = [(c*l-.45, c*l+.45, 5.15, 6.7) for c in us]; lo = [(c*l-.45, c*l+.45, 1.5, 2.9) for c in us if min([abs(c-d) for d in ds] or [1]) > .1]; dr = [(c*l-.48, c*l+.48, .3, 2.4) for c in ds]
        w.face(0, l, G, .3, .03, 'concrete', **Q); clap(w, 0, l, .3, H-.35, LI, LS, up+lo+dr); [sash(w, (a+b)/2, .45, c, d, WH) for a, b, c, d in up+lo]; [(w.box(a, b, c, d, -.1, -.05, WH, 'f', **K), w.box(a+.15, b-.15, d-.8, d-.25, -.05, -.03, GY, 'f', **K), w.box(a-.1, b+.1, c-1., c, 0, .9, 'concrete', 'flrt', **K)) for a, b, c, d in dr]
        w.box(-.0, l, H-.35, H, 0, .18, WH, 'flrtb', **K); w.box(-.02, .12, .3, H-.35, 0, .04, WH, 'flr', **K); w.box(l-.12, l+.02, .3, H-.35, 0, .04, WH, 'flr', **K)
        if i == 2: [w.box(u, u+.45, .5, 1.3, 0, .25, 'steel', 'flrtb', **K) for u in (9.5, 10.2)]; tube(s, [w.pt(11.5, .4, .12), w.pt(11.5, H-.5, .12)], .05, WH, 6, dens=.2)
    flat_roof(s, box(.0, L, .0, D), H-.02, 'roof'); prism(s, box(2., 2.7, 9., 9.7), H-.05, H+1.1, LB, .15, LB); prism(s, box(5.4, 6.6, 11., 12.1), H-.05, H+.9, 'steel', .15, 'steel')


def build(s): front(s); rest(s)


TINT = {LI: '75a525', LS: '55801a', LB: '729f27', WH: 'd9dad4', MR: '5a1f22', GY: '9a9d9d', DK: '2a1012', RD: '8b1f22', SG: 'e9e4d2', BK: '1b1b1d'}
PAINT = {LB: ('common', 4.3, .75, .7)}
ROUGH = {MR: .5, SG: .4, LI: .7}
SITE = dict(id='roc-r-pizzeria', also=['msft-global-6e9cb6fd651bb594971a'], unmapped=True, name='R Pizzeria', origin=P0, deg=DEG, base=BASE, build=build, seed=695, solids=[(H, box(0, L, 0, D))], clear=[box(-6, L+1, -5, D+1)])
