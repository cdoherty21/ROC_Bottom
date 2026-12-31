"""Riki's Family Restaurant, 25 North Main Street, Fairport: the Fairport Hotel of 1930, two storeys of red brick.

The front follows one older photograph, the south side the edge of another (both looked at only). Outline: OpenStreetMap; height: LiDAR. The restaurant was
refitted in 2021, so today's shopfront may differ. The wording on the stone tablet cannot be read; it follows the village's 2014 survey. The back is an estimate.
"""
import math
import numpy as np
from downtown import K
from towers import edge
from deco import prism
from civic import Q
from fitzhugh import flat_roof
from village import frame_of, walk, cut, sash, pane, door

P0, P1 = (12353.383, -5972.862), (12353.828, -5962.349); BASE = -10.2; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
BR, W, GY, ST = 'rikis_brick', 'rikis_white', 'rikis_grey', 'rikis_stone'
O = [(0, 0), (10.52, 0), (10.36, 4.66), (10.19, 9.52), (12.11, 9.47), (14.13, 24.01), (14.54, 27.), (8.19, 27.17), (-1.23, 1.91)]; F = G(5, -.6)+.04; TOP = F+7.2; C0, C1 = F+5.55, F+6.3


def crown(s):
    """White cornice and the brick parapet above it, all the way round the street sides."""
    n = len(O)
    for i in range(n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, 300+i); l = math.dist(a, b)
        if i in (0, 7, 8): m0, m1 = {0: (.545, 0), 7: (0, .5), 8: (.5, .545)}[i]; w.box(0, l, C0, C0+.42, 0, .07, W, 'fb', **K); w.extrude(0, l, [(.07, C0+.42), (.2, C0+.5), (.34, C0+.66), (.34, C1-.02), (.0, C1+.02)], W, m0, m1, **K)
        w.box(-.02, l+.02, TOP, TOP+.09, -.3, .05, ST, 'flrtb', **K)


def build(s):
    n = len(O); u0, u1 = F+4.0, F+5.42; V = [(c, .41, u0, u1) for c in (1.9, 3.7, 5.5, 7.3, 9.25)]; w = edge(s, O[0], O[1], 0); L = 10.52; a, b, z = 5.0, 10.1, F+3.05
    low = [(.75, 2.1, F+1.25, F+2.75), (2.9, 4.25, F+1.25, F+2.75)]; cut(w, 0, L, 0, TOP, [(c-h, c+h, lo, hi) for c, h, lo, hi in V]+low+[(a, b, F, z)], BR, .2)
    for q in V: sash(w, *q, W, 0, .2, 0); [w.box(*k, 0, .035, W, 'flrtb', **K) for k in ((q[0]-.53, q[0]-.41, u0-.12, u1+.1), (q[0]+.41, q[0]+.53, u0-.12, u1+.1), (q[0]-.41, q[0]+.41, u1, u1+.1), (q[0]-.41, q[0]+.41, u0-.12, u0))]
    for l, r, lo, hi in low: pane(w, l, r, lo, hi, GY, -.1); w.box(l-.1, r+.1, hi, hi+.2, 0, .03, ST, 'flrtb', **K); w.box(l-.06, r+.06, lo-.1, lo, 0, .05, ST, 'flrtb', **K)
    k = z-.62; w.box(a, b, k, z, -.2, -.08, GY, 'fb', **K); [w.box(x-.05, x+.05, F, z, -.2, -.04, GY, 'flr', **K) for x in (a+.05, 5.95, 6.82, 7.7, 8.95, b-.05)]; door(w, 5.1, 5.9, F, k, GY, -.12, .3); door(w, 6.87, 7.65, F, k, 'black', -.12, .15); w.box(6., 6.77, F, F+.95, -.2, -.1, GY, 'ft', **K); pane(w, 6., 6.77, F+.95, k, GY, -.12); w.box(7.75, b, F, F+1.0, -.2, -.08, GY, 'ft', **K); pane(w, 7.75, b-.1, F+1., k, GY, -.12, n=2)
    w.box(a-.02, 7.72, z+.02, z+.92, 0, .16, W, 'flrtb', **K); w.sign('name', 6.35, z+.47, .17, 2.55, .78); w.box(3.95, 6.55, F+6.42, F+7.05, 0, .05, ST, 'flrtb', **K); w.sign('tablet', 5.25, F+6.73, .055, 2.2, .46)
    for i in range(1, n):
        p, q = O[i], O[(i+1) % n]; w = edge(s, p, q, 40*i); l = math.dist(p, q)
        if i == 8: dr = (.55, 1.5, F, F+2.6); cut(w, 0, l, 0, TOP, [dr, (.6, 1.4, u0, u1)], BR, .2); door(w, .55, 1.5, F, F+2.1, GY, -.12, .4); w.box(.55, 1.5, F+2.1, F+2.6, -.2, -.1, GY, 'f', **K); sash(w, 1., .4, u0, u1, W, 0, .2, 0); continue
        hi = [(c, .42, u0, u1) for c in np.arange(1.7, l-1., 2.75)] if i in (4, 6, 7) else []; lo = [(c-.6, c+.6, F+1.2, F+2.6) for c in np.arange(2.2, l-1., 2.75)] if i == 7 else []; cut(w, 0, l, 0, TOP, [(c-h, c+h, x, y) for c, h, x, y in hi]+lo, BR, .2); [sash(w, *k, W, 0, .2, 0, sill=ST) for k in hi]
        for a_, b_, x, y in lo: sash(w, (a_+b_)/2, .6, x, y, GY, 0, .2, 0); w.box(a_-.15, b_+.15, y, y+.2, 0, .03, ST, 'flrtb', **K); w.box(a_-.05, b_+.05, x-.1, x, 0, .04, BR, 'flrtb', **K)
    crown(s); flat_roof(s, O, TOP-.4); prism(s, [(3, 8), (5, 8), (5, 10), (3, 10)], TOP-.5, TOP+.7, 'panel', .3, 'steel')

    street(s)


def street(s):
    """News boxes, bike racks and the sandwich board on the sidewalk, as in the older photograph (the lettering is ours)."""
    import streetlife as sl
    for i, m in enumerate(('flagred', 'dkgreen', 'rikis_boxgreen', 'rikis_boxblue', 'rikis_boxblue', 'black', 'yellow')): x = .75+(0 if i == 0 else .55+i*.52); sl.news(s, x, -.55, G(x, -.8), 0, [m], 1)
    for x in (1.15, 8.3, 9.4): sl.hoop(s, x, -.75, G(x, -.8), 90, 'steel', .6, .85)
    sl.board(s, 7.2, -1.7, G(7.2, -1.7), 250, 'white', 'open'); sl.bin_(s, 10.0, -2.6, G(10., -2.6), 'black', .5, .95)


PAVE = 1
TINT = {'rikis_brick': '8a4334', 'rikis_white': 'd3d1c9', 'rikis_grey': '4d4a48', 'rikis_stone': 'b3a98f', 'rikis_boxgreen': '2f8a62', 'rikis_boxblue': '2b5aa0'}
PAINT = {'rikis_brick': ('common', 4.3, .9, .7)}
SITE = dict(id='osm-way-285527126', name="Riki's Family Restaurant", origin=P0, deg=DEG, base=BASE, build=build, seed=1930, solids=[(TOP, O)], forecourt=[(-6, -6), (11, -6), (11, .1), (-.0, .1), (8.2, 27.3), (4, 27.3), (-6, 2)])
