"""Temple Building, 14 Franklin Street (1925, Gordon & Kaelber with Carl Traver): fourteen storeys of brick and stone with a Gothic crown, behind the Liberty Pole.

Outline: OSM way 555364131 (ODbL). Heights: USGS LiDAR. Fronts read by eye off two photographs on the building's own site, one on Apartments.com and one on Wikimedia Commons; no photo
pixels are used. The number of bays on the long side was read at a steep angle. The wall over the old church hall and most of the street floor on the long side are estimates.
Building frame: origin at the west corner of the plaza front, x along the front (toward the old savings bank), y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof, up
from deco import prism
from village import lights, frame_of, gothic
import terrain

P = [(-691.791, 596.096), (-673.448, 568.345), (-661.678, 594.825), (-667.344, 597.358), (-652.649, 630.496), (-672.697, 639.301)]; O = local(P, P[0], P[1]); BASE = 12.2
B, ST, FR, SH, TL, GV, WD = ('temple_'+n for n in ('brick', 'stone', 'frame', 'shop', 'tile', 'groove', 'door'))
TINT = {B: '64392f', ST: 'b0a68f', FR: 'c4c1b6', SH: '3b5a54', TL: '7a3b2e', GV: '6d665a', WD: '3a2a20'}
PAINT = {B: ('common', 4.2, .9, 1), ST: ('pale', [1.42, 1.32, 1.1], .85, 1)}
ROUGH = {FR: .6, SH: .5, TL: .85, GV: .95, WD: .55}
G0, F, TOP = 4.6, 3.4, 49.4                                             # street floor, storey height, parapet
fl = lambda k: G0+F*(k-1)                                               # floor level of storey k above the shops (1 to 13)


def win(w, c, h, lo, hi, d=-.18): sc.sash(w, c-h, c+h, lo, hi, d, (c-h-1., lo-.85), True, float(sc.rng.choice([0, 0, .25, .4, .5])), None, .08, FR)


def grid(w, L, n, first=3, only=None, h=.98, gap=None):
    """Brick storeys: pairs of windows between flat brick piers; the top two storeys are framed in stone."""
    e = L/n; gap = gap or .2*e; C = [(i+.5)*e+g*gap for i in range(n) for g in (-1, 1)] if only is None else only
    for k in range(first, 14):
        z = fl(k); cells(w, 0, L, z if k > first else max(z, G0), z+F, B, [(c, h, z+.95, z+2.95, 0) for c in C], 0, .22)
        w.s.lite = k > 5; [win(w, c, h, z+.95, z+2.95) for c in C]; w.s.lite = False; [w.box(c-h-.08, c+h+.08, z+.8, z+.95, -.03, .07, ST, 'flrtb', **K) for c in C]
    return e


def crown(w, L, n):
    """Stone piers, belt and coping of the top storeys."""
    e = L/n; w.box(0, L, 41.55, 42.05, 0, .16, ST, 'flrtb', **K); w.box(0, L, 41.9, 42.05, .16, .24, ST, 'flrtb', **K); w.box(0, L, 48.35, TOP-.05, 0, .14, ST, 'flrtb', **K); w.box(0, L, TOP-.05, TOP+.12, -.45, .22, ST, 'flrtb', **K)
    for i in range(n+1):
        c = min(L-.42, max(.42, i*e)); w.box(c-.42, c+.42, 41.4, TOP+.35, 0, .3, ST, 'flrtb', **K); w.box(c-.2, c+.2, 42.3, 48.1, .3, .38, ST, 'flrtb', **K); w.box(c-.26, c+.26, 40.6, 41.4, 0, .22, ST, 'flrb', **K)
    for i in range(n): c = (i+.5)*e; w.box(c-.2, c+.2, 42.05, 48.35, 0, .1, ST, 'flr', **K)


def pinnacle(w, c, z0, z, r=.36, d=.42):
    """Buttress head: shaft, two little gables and a point."""
    w.box(c-r, c+r, z0, z, 0, d, ST, 'flr', **K); w.box(c-r-.08, c+r+.08, z, z+.18, -.05, d+.08, ST, 'flrtb', **K); q = [w.pt(c-r, z+.18, d), w.pt(c+r, z+.18, d), w.pt(c, z+1.5, d*.5), w.pt(c, z+1.5, d*.5)]; w.s.quad(q, ST, **K); a = [w.pt(c-r, z+.18, 0), w.pt(c-r, z+.18, d), w.pt(c, z+1.5, d*.5), w.pt(c, z+1.5, d*.5)]; w.s.quad(a, ST, **K); a = [w.pt(c+r, z+.18, d), w.pt(c+r, z+.18, 0), w.pt(c, z+1.5, d*.5), w.pt(c, z+1.5, d*.5)]; w.s.quad(a, ST, **K)
    w.box(c-.12, c+.12, z-1.4, z-.2, d, d+.05, ST, 'flrtb', dens=.2)


def foot(w, L, n, shops, entry=None):
    """Two stone storeys with grouped windows over the shops, buttresses between the bays."""
    e = L/n; H = e/2-1.05
    for k in (1, 2):
        z = fl(k); cells(w, 0, L, z, z+F, ST, [((i+.5)*e, H, z+.75, z+2.95, 0) for i in range(n)], 0, .3)
        for i in range(n):
            c = (i+.5)*e; m = 4 if H > 2.4 else 3; lights(w, c-H, c+H, z+.75, z+2.95, -.12, FR, ST, m, .5, 1.4, .08); w.box(c-H-.1, c+H+.1, z+2.95, z+3.1, 0, .1, ST, 'flrtb', **K)
            for j in range(m): x = c-H+(j+.5)*2*H/m; w.box(x-H/m+.12, x+H/m-.12, z+.1, z+.62, 0, .04, ST, 'flrtb', **K)
    w.box(0, L, G0-.35, G0+.02, 0, .24, ST, 'flrtb', **K); w.box(0, L, fl(3)-.1, fl(3)+.25, 0, .14, ST, 'flrtb', **K)
    ops = [((i+.5)*e, H, .5 if i != entry else .05, 3.75 if i != entry else 2.6, 1 if i == entry else 0) for i in range(n)]
    flat = [o for o in ops if o[4] == 0]; xs = [i*e for i in range(n+1)]
    for i in range(n):
        c, h, lo, hi, a = ops[i]; h = 1.5 if a else h
        if a:
            cells(w, xs[i], xs[i+1], 0, G0, ST, [(c, h, .05, 2.6, 1)], 0, .7); lights(w, c-h, c+h, .05, 2.5, -.6, WD, None, 2, None, 1.2, .12); sc.glass(w, c-h, c+h, 2.5, 4.1, -.62, 0, (c-1.5, .05), None, 1); hood(w, curve(c, 2.6, h), curve(c, 2.6, h+.32), .14, 0, ST); w.box(c-h, c+h, 2.46, 2.62, -.62, -.5, WD, 'flrtb', **K)
        else: cells(w, xs[i], xs[i+1], 0, G0, ST, [(c, h, .5, 3.75, 0)], 0, .35); lights(w, c-h, c+h, .5, 3.75, -.22, SH, None, 3, .76, 1.8, .09); w.box(c-h, c+h, .08, .5, -.3, -.12, SH, 'ft', **K)
    w.box(0, L, -1.6, .35, -.3, .06, GV, 'ft', **K)
    for i in range(n+1): pinnacle(w, min(L-.4, max(.4, i*e)), 0, 12.4)


def spire(s):
    """The tower on the roof at the corner by the old bank: two brick stages with stone corners, and a tiled gable roof with a tall window at each end."""
    L = O[1][0]; k = (O[2][0]-L)/O[2][1]; x1, x0, y0, y1 = L-.6, L-12., .5, 11.; box4 = lambda i: [(x+k*y, y) for x, y in ((x0+i, y0+i), (x1-i, y0+i), (x1-i, y1-i), (x0+i, y1-i))]      # its sides run with the slanting side wall
    for i, z0, z1 in ((0., TOP-.5, 57.4), (.9, 57.4, 61.6)):
        o = box4(i)
        for j in range(4):
            w = edge(s, o[j], o[(j+1) % 4], j*5); l = math.dist(o[j], o[(j+1) % 4]); c = l/2
            if i == 0: cells(w, 0, l, z0, z1, B, [(c, .8, 52.2, 54.9, 0)], 0, .25); win(w, c, .8, 52.2, 54.9); w.box(c-1., c+1., 51.95, 52.2, -.03, .1, ST, 'flrtb', **K)
            else: w.face(0, l, z0, z1, 0, B, **Q)
            for a, b in ((0, 1.15), (l-1.15, l)): w.box(a, b, z0, z1+.5, 0, .28, ST, 'flrt', **K)
            w.box(0, l, z1-.45, z1, 0, .2, ST, 'flrtb', **K); w.box(0, l, z1, z1+.16, -.5, .28, ST, 'flrtb', **K)
            i or w.box(0, l, 50.6, 50.9, 0, .12, ST, 'flrtb', **K)
            for u in (.55, l-.55): pinnacle(w, u, z1, z1+(1.1 if i == 0 else 2.2), .3, .36)
        flat_roof(s, box4(.05), 57.45, 'roof') if i == 0 else None
    o = box4(.9); a, b, y = o[0][0], o[1][0], (o[0][1]+o[2][1])/2; ze, zr = 61.7, 66.; q = lambda p, m: up(s, p, m, dens=.12)
    q([(a+.5, o[0][1], ze), (b-.5, o[0][1], ze), (b-.5, y, zr), (a+.5, y, zr)], TL); q([(a+.5, o[2][1], ze), (b-.5, o[2][1], ze), (b-.5, y, zr), (a+.5, y, zr)], TL)
    for (p, r) in (((o[1][0], o[1][1]), (o[2][0], o[2][1])), ((o[3][0], o[3][1]), (o[0][0], o[0][1]))):       # gables toward the bank and toward Franklin Street
        w = edge(s, p, r); l = math.dist(p, r); top = lambda u: ze+.4+(zr+.6-ze)*(1-abs(u-l/2)/(l/2)); gothic(w, 0, l, ze, top, [('p', l/2, 1.7, ze+.1, ze+1.3)], ST, .3, ST, (l/2,), .22, ST); v = [w.pt(0, ze, -.5), w.pt(l/2, zr+1., -.5), w.pt(l, ze, -.5)]; s.quad([v[0], v[1], v[2], v[2]], ST, **K)
        for g in (0, 1): d = [w.pt(g*l, ze+.4, .06), w.pt(l/2, zr+1., .06), w.pt(l/2, zr+1., -.5), w.pt(g*l, ze+.4, -.5)]; up(s, d, ST, dens=.12)
        w.box(l/2-.22, l/2+.22, zr+.7, zr+1.9, -.45, -.02, ST, 'flrt', **K)


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], i*7) for i in range(n)]; L = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]
    for i, b, sh, en in ((0, 4, True, 3), (5, 6, True, 5), (4, 3, True, None)): w = E[i]; foot(w, L[i], b, sh, en); e = grid(w, L[i], b); crown(w, L[i], b); [w.box(c-.3, c+.3, 11.4, 41.4, 0, .12, B, 'flr', **K) for c in [min(L[i]-.3, max(.3, j*e)) for j in range(b+1)]]
    # toward the bank: brick with one stair window to a floor, stone panels at the crown (photograph of April 2024); the other two walls stand over the old church hall
    w = E[1]; a = L[1]; w.face(0, a, -1.6, 4.6, 0, B, **Q); w.face(0, a, 4.6, 11.4, 0, B, **Q); grid(w, a, 1, 3, [7.7], .62); [w.box(c-.36, c+.36, 42.05, TOP-.3, 0, .2, ST, 'flr', **K) for c in (4.6, 9.4, 14., 18.4, a-.36)]; w.box(0, 1.1, -1.6, 12.9, 0, .14, ST, 'flrt', **K); w.box(1.1, 1.9, -1.6, 10.6, 0, .14, ST, 'flrt', **K); w.box(0, a, 41.55, 42.05, 0, .16, ST, 'flrtb', **K); w.box(0, a, 48.7, TOP+.12, -.45, .16, ST, 'flrtb', **K); w.box(0, .84, 41.4, TOP+.35, 0, .3, ST, 'flrtb', **K)
    w = E[2]; w.face(0, L[2], -1.6, TOP, 0, B, **Q); w.box(0, L[2], 48.7, TOP+.12, -.45, .16, ST, 'flrtb', **K)
    w = E[3]; w.face(0, L[3], -1.6, 18.2, 0, B, **Q); grid(w, L[3], 5, 5, None, .62, 1.35); w.box(0, L[3], 41.55, 42.05, 0, .16, ST, 'flrtb', **K); w.box(0, L[3], 48.7, TOP+.12, -.45, .16, ST, 'flrtb', **K)
    flat_roof(s, O, TOP-.4, 'roof'); spire(s); L0 = O[1][0]; prism(s, [(-6., 22.), (0., 22.), (0., 29.), (-6., 29.)], TOP-.5, 53., B, .3, 'roof')


SITE = dict(id='osm-way-555364131', name='Temple Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1925, solids=[(TOP, O)])
