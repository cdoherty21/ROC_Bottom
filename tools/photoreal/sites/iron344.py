"""344 East Avenue: two storeys of grey panels held in a green cast-iron frame, with a blue awning over the door.

Outline: OSM way 127291683 (ODbL). Height: USGS LiDAR. Read by eye off the edge of a listing photograph of the building next door, which shows the eastern bay and part of the middle one; the western bay repeats them. No photo pixels are used.
The cast ornament is simplified. Sides and back are estimates, and no tenant was confirmed.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, awning, cut

P = [(67.427, 261.094), (82.421, 255.916), (102.592, 311.962), (88.844, 317.124), (78.227, 289.684)]; O = local(P, P[0], P[1]); BASE = 8.6
W, GR, GD, FR, B, AW, CP = ('iron344_'+n for n in ('panel', 'green', 'relief', 'frame', 'brick', 'awning', 'cap'))
TINT = {W: '5b554f', GR: '1f6b45', GD: '35302c', FR: '1b1c1e', B: '6a5a4e', AW: '1c2c66', CP: '3b3a39'}
PAINT = {W: ('pale', [.56, .53, .5], .85, .7), B: ('common', 4.3, .9, 1), GR: ('pale', [.16, .6, .36], .5, .45)}
ROUGH = {GD: .8, FR: .4, AW: .85, CP: .5}
L = O[1][0]; H = 8.9; G = -.6; E = L/3


def lattice(w, u0, u1, z0, z1, vert):
    """Green strip with a pierced pattern: a frame, and small crosses inside it."""
    w.box(u0, u1, z0, z1, 0, .1, GR, 'flrtb', **K); n = max(1, round(((z1-z0) if vert else (u1-u0))/.22))
    for i in range(n):
        if vert: z = z0+(z1-z0)*(i+.5)/n; m = (u0+u1)/2; w.box(m-.055, m+.055, z-.055, z+.055, .1, .104, GD, 'f', dens=.1)
        else: u = u0+(u1-u0)*(i+.5)/n; m = (z0+z1)/2; w.box(u-.055, u+.055, m-.055, m+.055, .1, .104, GD, 'f', dens=.1)


def front(s, w):
    ops = []
    for i in range(3): a = i*E+.55; b = (i+1)*E-.55; ops += [(a, b, 4.55, 6.75)]
    shop = [(.55, E-.55, .4, 3.15), (E+.55, 2*E-.55, .4, 3.15), (2*E+.55, L-1.75, .4, 3.15), (L-1.6, L-.55, .0, 2.85)]
    cut(w, 0, L, G, H-.35, ops+shop, W, .3); w.extrude(0, L, [(0, H-.35), (.1, H-.32), (.14, H-.12), (.3, H-.05), (.3, H+.05), (0, H+.08)], CP, 0, 0, **K)
    for i in range(3):
        a, b = i*E, (i+1)*E; [lattice(w, u, u+.2, .2, 8.2, True) for u in (a+.2, b-.4)]; [lattice(w, a+.4, b-.4, z, z+.2, False) for z in (3.5, 4.2, 6.85, 8.0)]; o = ops[i]; e = (o[1]-o[0])/3
        for j in range(3): lights(w, o[0]+j*e, o[0]+(j+1)*e, o[2], o[3], -.2, FR, None, 1, .66, 2., .09)
        [w.box(o[0]+j*e-.08, o[0]+j*e+.08, o[2], o[3], -.24, .02, W, 'flr', **K) for j in (1, 2)]
        for j in range(3):                                                  # hanging ornament in the frieze
            for q in range(5): u = o[0]+(j+.5)*e+(q-2)*.24; d = .5-.09*abs(q-2); w.box(u-.05, u+.05, 7.85-d, 7.85, 0, .05, GD, 'flrb', dens=.15)
    for a, b, lo, hi in shop[:3]: lights(w, a, b, lo, hi, -.2, FR, None, 3, .76, 3., .08)
    a, b, lo, hi = shop[3]; [w.side(u, 0, hi, -1.1, -.3, W, g, **K) for u, g in ((a, True), (b, False))]; w.flat(a, b, hi, -1.1, -.3, W, False, **K); w.flat(a, b, .0, -1.1, 0, CP, True, **K); lights(w, a, b, .02, hi, -1.05, FR, None, 1, .78, 3., .12); awning(w, 2*E+1.9, L-.45, 2.95, 3.75, 1.2, [AW], .2)


def build(s):
    w = edge(s, O[0], O[1], 1); front(s, w)
    for i in range(1, 5): a, b = O[i], O[(i+1) % 5]; x = edge(s, a, b, 20+i); l = math.dist(a, b); x.face(0, l, G, H-.05, 0, B, **Q); x.box(0, l, H-.1, H+.05, -.3, .05, CP, 'ftb', **K); i == 2 and [lights(x, c-1, c+1, lo, lo+1.8, .08, FR, None, 3, .5, 2., .07) for c in (3.4, 7.3, 11.2) for lo in (1.4, 5.2)]
    flat_roof(s, O, H-.04)


SITE = dict(id='osm-way-127291683', name='344 East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=344, solids=[(H, O)])
