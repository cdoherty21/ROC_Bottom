"""80 North Main Street, Fairport: low tan store with a grey shingled fascia, joined to a wide shallow-gabled hall.

Outline: OSM way 266394086 (ODbL). No height survey covers the village; heights are read off one leasing photograph of the street front; no photo pixels are used. Sides and back are estimates. The market named on the photograph has moved, so there is no lettering.
Building frame: origin at the north end of the street front, x south along it, y into the lot, z from the pavement.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, boards as clap, lights, door, wgable
import lofts as F

P = [(12396.2, -5802.0), (12394.7, -5833.7), (12425.0, -5835.1), (12426.1, -5812.1), (12418.4, -5811.7), (12418.8, -5803.1)]; O = local(P, P[0], P[1]); BASE = -10.8; DEG, AT = frame_of(P[0], P[1])
TN, SH, GR, SL, BR, BK, RF, WH = ('main80_'+n for n in ('boards', 'line', 'posts', 'shingle', 'brown', 'black', 'roof', 'trim'))
TINT = {TN: 'a3967a', SH: '857a62', GR: '6f6a5e', SL: '5f5c56', BR: '3b3029', BK: '24211e', RF: '5b4a42', WH: 'd8cfb8'}
ROUGH = {GR: .7, SL: .92, BR: .6, BK: .6, RF: .92}
L, M, G, EV, RG = 31.7, 14.2, -1.2, 4.9, 7.2


def build(s):
    w = edge(s, (0, 0), (L, 0), 1)
    # store: dark entry between two windows under the shingled fascia
    ops = [(4.6, 6.4, .5, 2.5), (6.6, 9.4, .05, 2.85), (9.6, 10.6, .5, 2.5)]; clap(w, 0, M, G, 3.0, TN, SH, ops, 0, .18); lights(w, *ops[0], -.08, BR, None, 2, None, 3., .09); lights(w, *ops[2], -.08, BR, None, 1, None, 3., .09); w.box(6.5, 9.5, .05, 2.9, 0, .7, BR, 'flrtb', **K); lights(w, 7.3, 8.7, .1, 2.4, .76, BK, None, 2, None, 3., .09)
    q = [w.pt(-.1, 2.95, .55), w.pt(M, 2.95, .55), w.pt(M, 5.1, .12), w.pt(-.1, 5.1, .12)]; s.quad(q, SL, **K); w.box(-.1, M, 2.85, 2.97, 0, .55, WH, 'flrtb', **K); w.box(-.1, M, 5.08, 5.22, -.3, .16, GR, 'flrtb', **K); s.quad([w.pt(-.1, 2.95, 0), w.pt(-.1, 2.95, .55), w.pt(-.1, 5.1, .12), w.pt(-.1, 5.1, 0)], SL, **K); s.quad([w.pt(M, 2.95, .55), w.pt(M, 2.95, 0), w.pt(M, 5.1, 0), w.pt(M, 5.1, .12)], SL, **K)
    # hall: upright boards above, clapboards below, posts, a deep dark bay at the south end
    a, l = M, L-M; c = l/2; H = edge(s, (M, 0), (L, 0), 2); bay = (14.0, 16.9, .05, 3.0); win = (4.2, 8.6, .9, 2.3); clap(H, 0, l, G, 3.1, TN, SH, [bay, win], 0, .18); lights(H, *win, -.08, BR, None, 4, None, 3., .09); H.face(bay[0], bay[1], bay[2], bay[3], -1.6, BK, **K); [H.side(u, bay[2], bay[3], -1.6, 0, BK, g, **K) for u, g in ((bay[0], True), (bay[1], False))]; H.flat(bay[0], bay[1], bay[3], -1.6, 0, BK, False, **K); H.flat(bay[0], bay[1], bay[2], -1.6, 0, GR, True, **K)
    H.face(0, l, 3.1, EV, 0, TN, **Q); s.quad([H.pt(0, EV, 0), H.pt(l, EV, 0), H.pt(c, RG, 0), H.pt(c, RG, 0)], TN, uv=[(0, EV), (l, EV), (c, RG), (c, RG)], **K)
    for i in range(1, int(l/.45)): u = i*.45; t = EV+(RG-EV)*(1-abs(u-c)/c)-.12; H.box(u-.03, u+.03, 3.2, t, 0, .035, SH, 'flr', dens=.05)
    for u in (.12, l/3, 2*l/3, l-.12): H.box(u-.12, u+.12, G, 3.1, 0, .06, GR, 'flrt', **K)
    H.box(0, l, 3.0, 3.22, 0, .08, GR, 'flrtb', **K); s.quad([H.pt(c-2.2, RG-.62, .05), H.pt(c+2.2, RG-.62, .05), H.pt(c, RG-.05, .05), H.pt(c, RG-.05, .05)], SL, **K); [(H.box(u-.05, u+.05, 3.7, 3.85, 0, .5, BK, 'flrtb', **K), H.box(u-.13, u+.13, 3.5, 3.72, .35, .62, BK, 'flrtb', **K)) for u in (1.6, 5.2, 7.6, 10., 12.4, 15.6)]
    wgable(H, 0, l, 0, -30., EV, RG, RF, WH, .3); v = edge(s, (L, 30.3), (M, 30.3), 3); s.quad([v.pt(0, EV, 0), v.pt(l, EV, 0), v.pt(c, RG, 0), v.pt(c, RG, 0)], TN, **K)
    n = len(O)
    for i in range(1, n):
        p, q = O[i], O[(i+1) % n]; v = edge(s, p, q, 10+i); m = math.dist(p, q); t = EV if i < 3 else 4.6; clap(v, 0, m, G, t, TN, SH, [], 0, .18); k = max(1, round(m/4.5)); [v.box((j+.5)*m/k-.1, (j+.5)*m/k+.1, G, t, 0, .05, GR, 'flr', **K) for j in range(k)]; v.box(-.05, m+.05, t-.05, t+.14, -.3, .1, GR, 'flrtb', **K)
    F.flat_roof(s, [(0, 0), (M, 0), (M, O[3][1]), O[3], O[4], O[5]], 4.3, RF); F.units(s, [(6, 8, 2, 1.6, 1.1), (9, 15, 2, 1.6, 1.1)], 4.3)


SITE = dict(id='osm-way-266394086', name='80 North Main Street, Fairport', origin=P[0], deg=DEG, base=BASE, build=build, seed=80, solids=[(5, O)])
