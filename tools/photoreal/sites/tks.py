"""TK's Pizzeria, 27 Lift Bridge Lane East, Fairport: small cream shop with a big window, a cut corner for the door, and a boarded house joined to it.

Outline: OSM way 1058022202 (ODbL). No height survey covers the village; heights are read off one older visitor photograph of the front; no photo pixels are used. The team pictures on the upper wall are left out. Sides and back are estimates.
Building frame: origin at the left end of the joined house, x along the street, y into the lot, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, boards as clap, framed, door, lights, wgable
import lofts as F

P = [(12517.9, -6073.3), (12524.3, -6076.9), (12523.9, -6077.7), (12527.8, -6079.6), (12530.0, -6078.5), (12536.3, -6067.1), (12540.6, -6057.2), (12536.4, -6055.4), (12538.9, -6050.8), (12530.2, -6046.0), (12525.6, -6055.0), (12527.7, -6056.0)]; O = local(P, P[0], P[1]); BASE = -10.2
CR, SD, SH, ST, AW, BR, BK, RF = ('tks_'+n for n in ('cream', 'boards', 'line', 'stone', 'awning', 'brown', 'side', 'roof'))
TINT = {CR: 'd8cfb6', SD: 'd3ccba', SH: 'b3ab98', ST: 'a3875e', AW: 'bcb5a4', BR: '3a241f', BK: '8f9797', RF: '55524e'}
PAINT = {ST: ('rubble', [1.3, 1.05, .72], .92, .7), BK: ('pale', [.98, 1.03, 1.03], .9, 1)}
ROUGH = {CR: .8, AW: .85, BR: .5, RF: .92}
G, TOP = -1.2, 5.6


def build(s):
    w = edge(s, O[2], O[3], 1); l = math.dist(O[2], O[3]); w.face(0, l, G, .75, 0, ST, **Q); w.face(0, .25, .75, 2.9, 0, ST, **Q); w.face(l-.15, l, .75, 2.9, 0, CR, **K); lights(w, .25, l-.15, .75, 2.9, -.1, CR, None, 4, None, 3., .05); w.sign('glass', l/2, 2.05, -.02, l-.9, .5); w.face(0, l, 2.9, TOP, 0, CR, **K); w.box(.2, l-.2, 3.75, TOP-.35, 0, .05, BK, 'flrtb', **K)
    q = [w.pt(0, 2.95, .85), w.pt(l-.1, 2.95, .85), w.pt(l-.1, 3.5, .02), w.pt(0, 3.5, .02)]; s.quad(q, AW, **K); s.quad([p-[0, 0, .04] for p in q[::-1]], AW, **K); w.box(0, l-.1, 2.68, 2.97, .8, .85, AW, 'flrb', **K); w.sign('awning', l/2, 2.83, .87, l-.6, .2); w.box(-.05, l+.05, TOP-.1, TOP+.1, -.3, .1, CR, 'flrtb', **K)
    w = edge(s, O[3], O[4], 2); l = math.dist(O[3], O[4]); w.face(0, l, G, .1, 0, ST, **Q); w.face(0, .2, .1, 2.9, 0, CR, **K); w.face(l-.55, l, .1, 2.9, 0, ST, **Q); w.face(.2, l-.55, .1, 2.9, -.5, CR, **K); [w.side(u, .1, 2.9, -.5, 0, CR, g, **K) for u, g in ((.2, True), (l-.55, False))]; w.flat(.2, l-.55, .1, -.5, 0, CR, True, **K); door(w, .5, 1.4, .1, 2.15, CR, -.44, .7); lights(w, .35, l-.7, 2.2, 2.85, -.44, CR, None, 2, None, 2., .05); w.face(0, l, 2.9, TOP, 0, CR, **K); w.box(.2, l-.2, 3.75, TOP-.35, 0, .05, BK, 'flrtb', **K); w.box(-.1, l+.3, 2.9, 3.15, -.3, .9, BR, 'flrtb', **K); w.box(-.05, l+.05, TOP-.1, TOP+.1, -.3, .1, CR, 'flrtb', **K)
    n = len(O)
    for i in range(4, n):
        v = edge(s, O[i], O[(i+1) % n], 10+i); l = math.dist(O[i], O[(i+1) % n]); t = TOP-.5 if i < 6 or i == 11 else 3.9; F.cells(v, 0, l, G, t, BK, [((j+.5)*l/max(1, round(l/4)), .45, 1.2, 2.3, 0) for j in range(max(1, round(l/4)))], 0, .15); [framed(v, (j+.5)*l/max(1, round(l/4))-.45, (j+.5)*l/max(1, round(l/4))+.45, 1.2, 2.3, CR, 1, -.1, 0) for j in range(max(1, round(l/4)))]; v.box(0, l, t-.1, t+.05, -.2, .06, CR, 'flrtb', **K)
    F.flat_roof(s, [O[2], O[3], O[4], O[5], O[11], O[1]], TOP-.55, RF); F.flat_roof(s, [O[5], O[6], O[7], O[8], O[9], O[10], O[11]], 3.85, RF); v = edge(s, O[11], O[5], 40); v.face(0, math.dist(O[5], O[11]), 3.8, TOP-.5, 0, BK, **K)
    # the joined two-storey house with its porch
    w = edge(s, O[0], O[1], 3); l = math.dist(O[0], O[1]); ops = [(1., 1.9, 3.5, 4.9), (4.6, 5.5, 3.5, 4.9), (4.4, 5.9, .9, 2.3)]; clap(w, 0, l, G, 5.9, SD, SH, ops, 0, .16); [framed(w, *o, CR, 1, 0., 0) for o in ops]; door(w, 1.3, 2.2, .1, 2.2, CR, .02, .5); w.box(-.1, l, 2.75, 2.95, 0, 1.5, CR, 'flrtb', **K); [w.box(a-.07, a+.07, G, 2.75, 1.3, 1.44, CR, 'flr', **K) for a in (.15, 3.4, l-.15)]; w.box(-.1, l, G, .05, 0, 1.5, ST, 'flrt', **K)
    a, b = O[0], (O[0][0], O[0][1]+9.5); v = edge(s, b, a, 4); clap(v, 0, 9.5, G, 5.9, SD, SH, [(2, 2.9, 1, 2.4), (6, 6.9, 1, 2.4), (2, 2.9, 3.6, 5.), (6, 6.9, 3.6, 5.)], 0, .16); [framed(v, *o, CR, 1, 0., 0) for o in ((2, 2.9, 1, 2.4), (6, 6.9, 1, 2.4), (2, 2.9, 3.6, 5.), (6, 6.9, 3.6, 5.))]; v = edge(s, (l, 0), (l, 9.5), 5); v.face(0, 9.5, TOP-.6, 5.9, 0, SD, **K); v = edge(s, (l, 9.5), (0, 9.5), 6); v.face(0, l, G, 5.9, 0, SD, **K)
    wgable(w, 0, l, 0, -9.5, 5.9, 8.6, RF, CR, .3); s.quad([w.pt(0, 5.9, 0), w.pt(l, 5.9, 0), w.pt(l/2, 8.55, 0), w.pt(l/2, 8.55, 0)], SD, **K); s.quad([v.pt(0, 5.9, 0), v.pt(l, 5.9, 0), v.pt(l/2, 8.55, 0), v.pt(l/2, 8.55, 0)], SD, **K)


SITE = dict(id='osm-way-1058022202', name="TK's Pizzeria", origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=27, solids=[(5.6, O)])
