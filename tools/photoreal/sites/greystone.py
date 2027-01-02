"""Greystone Church, 20 East Church Street, Fairport (the old Raymond Baptist Church): rough grey stone, pointed windows and a square tower with a flat top.

Outline: OSM way 256180879 (ODbL). No height survey covers the village; heights are read off one photograph of the street front (Yelp, before the renaming); no photo pixels are used.
Roof shape follows the State aerial photograph, looked at only. Sides, the hall at the back and the stained glass pattern are estimates.
Building frame: origin at the north-east corner of the street front, x west along it, y into the lot, z from the lawn.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from towers import edge
from civic import Q
from village import frame_of, wgable, gothic, door
import lofts as F

A, B_ = (12452.6, -6446.), (12432.6, -6445.7); BASE = 1.15; DEG, AT = frame_of(A, B_)
ST, TR, RF, SP, DR = ('greystone_'+n for n in ('stone', 'trim', 'shingle', 'frame', 'door'))
TINT = {ST: '9d9a8f', TR: 'b9b2a0', RF: '6a4f42', SP: 'c9c3b2', DR: '5a3a26'}
PAINT = {ST: ('rockface', [1.14, 1.12, 1.04], .93, 1), TR: ('pale', [1.18, 1.12, 1.0], .88, 1)}
ROUGH = {RF: .93, SP: .6, DR: .5}
G, EV, RG = -1.4, 5.6, 12.6; X0, X1 = 5.2, 16.8; C = (X0+X1)/2


def top(u, a=X0, b=X1, e=EV, r=RG): c = (a+b)/2; return r-.05-(r-e)*abs(u-c)/(b-c)


def side(s, p, q, no, ev, n, lo=1.5, hi=3.6, r=.5, z=None):
    w = edge(s, p, q, no); l = math.dist(p, q); gothic(w, 0, l, G, z or ev, [('p', (i+.5)*l/n, r, lo, hi) for i in range(n)], ST, .3, TR, (), .2, SP); w.box(0, l, .5, .68, 0, .1, TR, 'flrtb', **K); return w


def build(s):
    w = edge(s, (X0, 0), (X1, 0), 1); u = lambda x: x-X0; c = C-X0; T = lambda x: top(x+X0)
    gothic(w, 0, X1-X0, G, T, [('p', c-2.0, .68, 1.7, 3.9), ('p', c, .72, 1.5, 4.1), ('p', c+2.0, .68, 1.7, 3.9), ('p', c-1.4, .36, 6.5, 8.0), ('p', c, .36, 6.5, 8.4), ('p', c+1.4, .36, 6.5, 8.0), ('o', c, .5, 0, 10.5)], ST, .32, TR, (c,), .2, SP)
    w.box(0, X1-X0, .5, .7, 0, .12, TR, 'flrtb', **K); w.box(c-2.9, c+2.9, 1.3, 1.5, 0, .1, TR, 'flrtb', **K); w.box(c-1.9, c+1.9, 6.3, 6.5, 0, .1, TR, 'flrtb', **K); wgable(w, 0, X1-X0, 0, -25.5, EV, RG, RF, SP, .35)
    for x in (.35, X1-X0-.35): w.box(x-.35, x+.35, G, EV-.9, 0, .6, ST, 'flrt', **Q); w.box(x-.4, x+.4, EV-1., EV-.7, 0, .5, TR, 'flrt', **K)
    # tower at the left, seen from the street
    t = [(0, 3.4), (5.2, 3.4), (5.2, 8.6), (0, 8.6)]; H = 15.6
    for i in range(4):
        v = edge(s, t[i], t[(i+1) % 4], 10+i); ops = [('p', 2.6, .62, 10.2, 12.3)]+([('d', 2.6, .95, .5, 2.6), ('p', 2.6, .4, 6.3, 7.8)] if i in (0, 3) else [('p', 2.6, .4, 6.3, 7.8)] if i == 2 else [])
        gothic(v, 0, 5.2, G, H, ops, ST, .35, TR, (), .2, SP); [v.box(1.95, 3.25, 10.3+k*.3, 10.42+k*.3, -.3, -.1, DR, 'ftb', dens=.05) for k in range(8)]
        for z, d in ((.5, .1), (5.4, .1), (9.4, .1), (H-.5, .14)): v.box(-d, 5.2+d, z, z+.2, 0, d, TR, 'flrtb', **K)
        v.box(-.1, 5.3, H, H+.25, -.5, .12, TR, 'flrtb', **K)
        if i in (0, 3): sc.glass(v, 1.65, 3.55, 2.6, 4.3, -.3, 0, (.5, .5), None, None); v.box(1.65, 3.55, 2.55, 2.72, -.3, -.2, DR, 'ftb', **K); door(v, 1.65, 2.6, .5, 2.6, DR, -.3, .3); door(v, 2.6, 3.55, .5, 2.6, DR, -.3, .3); [v.box(1.3, 3.9, G, .5-k*.17, 0 if k == 0 else .7+k*.3, 1.+k*.3, TR, 'flrt', **K) for k in range(4)]
    F.flat_roof(s, t, H-.3, 'roof'); tube(s, [(2.6, 6, H-.3), (2.6, 6, H+1.5)], .05, SP, 6)
    # nave sides with a cross gable each way
    for g, x, p, q, no in ((-1, X1, (19.9, 4.), (19.9, 15.), 20), (1, 0, (0, 20.), (0, 9.), 21)):
        w = edge(s, p, q, no); l = 11.; gothic(w, 0, l, G, lambda y: top(y, 0, l, EV, RG-1.2), [('p', l/2-2.1, .6, 1.7, 3.9), ('p', l/2, .68, 1.5, 4.3), ('p', l/2+2.1, .6, 1.7, 3.9), ('p', l/2, .6, 7.0, 8.0)], ST, .32, TR, (l/2,), .2, SP); w.box(0, l, .5, .7, 0, .12, TR, 'flrtb', **K); wgable(w, 0, l, 0, -10.2, EV, RG-1.2, RF, SP, .35)
    side(s, (X1, 0), (X1, 4.), 22, EV, 1, r=.45); side(s, (19.9, 15.), (19.9, 24.), 23, EV, 2); side(s, (X1, 4.), (19.9, 4.), 24, EV, 1, r=.4); side(s, (0, 24.), (0, 20.), 25, EV, 1, r=.45); v = edge(s, (X0, 3.4), (X0, 0), 26); v.face(0, 3.4, G, EV, 0, ST, **Q); v = edge(s, (0, 9.), (0, 8.6), 27); v.face(0, .4, G, EV, 0, ST, **Q)
    w = edge(s, (0, 15.5), (19.9, 15.5), 28)
    up = __import__('fitzhugh').up; up(s, [(19.9+.3, 15, EV-.1), (19.9+.3, 24.3, EV-.1), (X1-2.8, 24.3, EV+4.2), (X1-2.8, 15, EV+4.2)], RF, dens=.07); up(s, [(-.3, 24.3, EV-.1), (-.3, 20, EV-.1), (X0+2.8, 20, EV+4.2), (X0+2.8, 24.3, EV+4.2)], RF, dens=.07)
    v = edge(s, (19.9, 24.), (0, 24.), 29); v.face(0, 19.9, G, EV, 0, ST, **Q); s.quad([v.pt(0, EV, 0), v.pt(19.9, EV, 0), v.pt(9.9, RG-.3, 0), v.pt(9.9, RG-.3, 0)], ST, **K)
    # hall at the back
    h, r = 4.6, 8.6; side(s, (20.2, 24.), (20.2, 44.), 30, h, 5, 1.3, 2.6, .5); side(s, (3.3, 44.), (3.3, 24.), 31, h, 5, 1.3, 2.6, .5); v = edge(s, (20.2, 44.), (3.3, 44.), 32); gothic(v, 0, 16.9, G, lambda y: top(y, 0, 16.9, h, r), [('p', 4, .5, 1.3, 2.6), ('p', 8.45, .6, 1.3, 2.9), ('p', 12.9, .5, 1.3, 2.6)], ST, .3, TR, (8.45,), .2, SP); wgable(v, 0, 16.9, 0, -20., h, r, RF, SP, .3)


SITE = dict(id='osm-way-256180879', name='Greystone Church', origin=A, deg=DEG, base=BASE, build=build, seed=20, solids=[(8, [(0, 8.6), (19.9, 4), (19.9, 24), (0, 24)]), (9, [(X0, 0), (X1, 0), (X1, 8), (X0, 8)]), (15.6, [(0, 3.4), (5.2, 3.4), (5.2, 8.6), (0, 8.6)]), (6, [(3.3, 24), (20.2, 24), (20.2, 44), (3.3, 44)])])
