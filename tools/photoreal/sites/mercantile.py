"""62 North Main Street, Fairport: cream gable over a navy shop floor with two stores, and a wide wooden stair across the whole front.

Outline: OSM way 266394081 (ODbL). No height survey covers the village; heights are read off two visitor photographs; no photo pixels are used. Sides and back are estimates; the red roof follows the State aerial photograph, looked at only.
Building frame: origin at the north end of the street front, x south along it, y into the lot, z from the sidewalk.
"""
import math
from downtown import K
from towers import edge
from civic import Q
from village import frame_of, boards as clap, framed, door, pane, wgable
from fitzhugh import up
import lofts as F

P0, P1 = (12387.2, -5852.4), (12386.5, -5867.2); BASE = -10.9; DEG, AT = frame_of(P0, P1)
CR, SH, NV, NL, WH, RF, WD, SG = ('mercantile_'+n for n in ('boards', 'line', 'navy', 'navyline', 'white', 'roof', 'deck', 'sign'))
TINT = {CR: 'b0a992', SH: '948d77', NV: '141d33', NL: '151f36', WH: 'dedbd0', RF: '4f2b28', WD: '8a5638', SG: '2a3340'}
ROUGH = {WH: .6, RF: .92, WD: .75, SG: .5, NV: .7}
L, D, G, FL, EV, RG = 14.8, 22.5, -1.2, .85, 7.0, 10.4; C = L/2


def build(s):
    w = edge(s, (0, 0), (L, 0), 1); z = 4.35
    # shop floor: two navy bays either side of a recess with three doors
    a, b = 4.5, 9.3
    for l, r, win in ((.0, a, (.9, 3.9)), (b, L, (10.1, 13.9))):
        clap(w, l, r, G, z-.75, NV, NL, [(win[0], win[1], FL+.5, 3.25)], 0, .17); framed(w, win[0], win[1], FL+.5, 3.25, WH, 1 if l == 0 else 4, 0., 2, .13)
    B = edge(s, (a, 1.5), (b, 1.5), 2); B.face(0, b-a, FL, z-.75, 0, NV, **K); [door(B, c-.5, c+.5, FL, 3.1, WH, .02, .35) for c in (.75, 2.4, 4.05)]; [B.box(c-.62, c+.62, 3.1, 3.25, 0, .05, WH, 'flrtb', **K) for c in (.75, 2.4, 4.05)]; w.side(a, FL, z-.75, -1.5, 0, NV, True, **K); w.side(b, FL, z-.75, -1.5, 0, NV, False, **K); w.flat(a, b, z-.75, -1.5, 0, WH, False, **K); w.flat(a, b, FL, -1.5, 0, WD, True, **K)
    w.box(-.1, L+.1, z-.75, z-.2, 0, .9, WH, 'flrb', **K); q = [w.pt(-.25, z-.2, 1.1), w.pt(L+.25, z-.2, 1.1), w.pt(L+.1, z+.25, 0), w.pt(-.1, z+.25, 0)]; up(s, q, RF, dens=.1); w.box(-.25, L+.25, z-.28, z-.18, 0, 1.1, WH, 'flrb', **K); w.sign('no', C, z-.48, .92, 4.0, .3)
    for x0, x1, k in ((1.0, 3.8, 'canal'), (10.3, 13.7, 'merc')): w.box(x0, x1, 3.0, 3.55, .0, .12, SG, 'flrtb', **K); w.sign(k, (x0+x1)/2, 3.28, .13, x1-x0-.3, .36)
    # gable with four windows
    W = [(2.5, 3.3), (5.3, 6.15), (6.75, 7.6), (10.3, 11.3)]; ops = [(l, r, 5.0, 6.75) for l, r in W]; clap(w, 0, L, z+.2, EV, CR, SH, ops, 0, .16); clap(w, 0, L, EV, RG-.05, CR, SH, (), 0, .16, lambda y: (C*(y-EV)/(RG-EV), L-C*(y-EV)/(RG-EV))); [(framed(w, *o, WH, 1, 0., 0, .09), w.box(o[0], o[1], 5.85, 5.91, -.05, .0, WH, 'f', dens=.1)) for o in ops]
    wgable(w, 0, L, 0, -D, EV, RG, RF, WH, .35)
    # stair across the front, white posts and navy rails
    for k in range(5): h = FL-k*.17; w.box(-.2 if k else -.2, L+.2, G, h, 0 if k == 0 else 1.9+(k-1)*.42, 1.9+k*.42, NV, 'flr', **K); w.flat(-.2, L+.2, h+.005, 0 if k == 0 else 1.9+(k-1)*.42, 1.95+k*.42, WD, True, **K)
    for u in (.0, 5.0, 6.2, L): w.box(u-.09, u+.09, FL, FL+1.0, 1.7, 1.88, WH, 'flrt', **K); w.box(u-.09, u+.09, G, 1.1, 3.4, 3.58, WH, 'flrt', **K); p = [w.pt(u-.07, FL+.95, 1.8), w.pt(u+.07, FL+.95, 1.8), w.pt(u+.07, 1.05, 3.5), w.pt(u-.07, 1.05, 3.5)]; s.quad(p[::-1], NV, **K); s.quad([x-[0, 0, .1] for x in p], NV, **K); [s.quad([w.pt(u+g*.07, FL+.85, 1.8), w.pt(u+g*.07, FL+.95, 1.8), w.pt(u+g*.07, 1.05, 3.5), w.pt(u+g*.07, .95, 3.5)][::g], NV, **K) for g in (-1, 1)]
    for x in [9.95+i*.2 for i in range(20)]: w.box(x, x+.09, FL+.1, FL+.95, .25, .29, WH, 'flrt', dens=.1)
    w.box(9.9, 13.9, FL+.3, FL+.38, .22, .26, WH, 'ftb', **K); F.box(s, 10.4, 13.4, -.95, -.6, FL+.42, FL+.48, WD, WD, 80)
    # sides and back
    for p, q, no in (((L, 0), (L, D), 4), ((L, D), (0, D), 5), ((0, D), (0, 0), 6)):
        v = edge(s, p, q, no); l = math.dist(p, q); n = round(l/4.3); ops = [((i+.5)*l/n-.42, (i+.5)*l/n+.42, z0, z0+1.5) for i in range(n) for z0 in ((5.0,) if no != 5 else (1.8, 5.0))]; clap(v, 0, l, G, EV, CR, SH, ops, 0, .16); [framed(v, *o, WH, 1, 0., 0, .09) for o in ops]
        if no == 5: clap(v, 0, l, EV, RG-.05, CR, SH, (), 0, .16, lambda y: (C*(y-EV)/(RG-EV), L-C*(y-EV)/(RG-EV)))


SITE = dict(id='osm-way-266394081', name='62 North Main Street, Fairport', origin=P0, deg=DEG, base=BASE, build=build, seed=62, solids=[(8.5, [(0, 0), (L, 0), (L, D), (0, D)])], clear=[[(-.3, -3.8), (L+.3, -3.8), (L+.3, 0), (-.3, 0)]])
