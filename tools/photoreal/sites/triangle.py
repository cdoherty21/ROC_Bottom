"""Sibley Triangle Building, 20-30 East Avenue (1897, J. Foster Warner): the wedge between East Main Street and East Avenue.

Outline: OSM way 127291703 (ODbL). Height: USGS LiDAR. Floor heights, bays, arches, medallions, stone base and cornice read by eye off two photographs on Wikimedia Commons
(2012 from the tip, a later one from Riedman Tower) and a WXXI photograph of January 2023; no photo pixels are used. The Main Street rhythm is seen at a steep angle beyond the
first bays, the lower floors of the Stillson Street side are hidden by trees, and the small north-east end was not seen: those are estimates.
Building frame: origin at the tip on East Avenue, x along East Avenue, y toward Main Street, z from the sidewalk at the tip.
"""
import math
import numpy as np
import scene as sc
from scene import tube, ring, disc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof
from village import lights, frame_of
import terrain

P = [(-629.868, 525.924), (-593.541, 511.954), (-581.714, 538.967), (-582.922, 542.773), (-629.733, 530.267)]; A = local(P, P[0], P[1]); BASE = 12.56
B, ST, GR, IR, CO, SI, ME = ('triangle_'+n for n in ('brick', 'stone', 'granite', 'iron', 'cornice', 'sill', 'medal'))
TINT = {B: '7f4434', GR: '6b5048', IR: '2f2723', CO: '43463f', ME: 'a08a62', ST: 'b5a683', SI: 'ab9e7e'}
PAINT = {B: ('common', 4.2, .88, 1), ST: ('pale', [1.42, 1.27, .98], .85, 1), SI: ('pale', [1.35, 1.22, .98], .85, .7)}
ROUGH = {GR: .4, IR: .5, CO: .7, ME: .6}


def soft(P, i, c):
    """Cut the corner i of an outline: the two corners at the tip are rounded in brick."""
    a, p, b = (np.array(P[j % len(P)]) for j in (i-1, i, i+1)); u, v = (a-p)/np.linalg.norm(a-p), (b-p)/np.linalg.norm(b-p); return [tuple(p+u*c), tuple(p+v*c)]


T4, T0 = soft(A, 4, .55), soft(A, 0, .55); O = [T0[1], A[1], A[2], A[3], T4[0], T4[1], T0[0]]                 # walls: East Avenue, Stillson, north-east end, Main Street, corner, tip, corner
turn = lambda i: (lambda a, p, b: math.atan2((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]), (p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1])))(O[i-1], O[i], O[(i+1) % len(O)])
MITRE = [math.tan(turn(i)/2) for i in range(len(O))]
W1, W2, W3 = 2.9, 4.8, 6.2                                             # bays with one, two and three windows


def rhythm(L, bays):
    """Centres and widths of the bays along a wall, spread to fill it."""
    w = {1: W1, 2: W2, 3: W3}; k = (L-1.7)/sum(w[n] for n in bays); x = .85; out = []
    for n in bays: out.append((n, x+w[n]*k/2, w[n]*k)); x += w[n]*k
    return out


def column(w, c, z0, z1, r=.095): tube(w.s, [w.pt(c, z0+.12, -.12), w.pt(c, z1-.2, -.12)], r, SI, 8); w.box(c-.15, c+.15, z0, z0+.13, -.27, .02, SI, 'flrt', **K); w.box(c-.17, c+.17, z1-.22, z1, -.3, .04, SI, 'flrtb', **K)


def medal(w, c, z, r): ring(w, c, z, r, r+.1, .07, 0, B, n=20); disc(w, c, z, r, .02, ME, n=20)


def window(w, c, h, lo, hi, arch=False):
    top = hi+(h if arch else 0); sc.sash(w, c-h, c+h, lo, top, -.2, (c-h-1., lo-.8), True, float(sc.rng.choice([0, 0, .3, .5])), None, .07, IR)


def brickwork(w, L, bays, low=None):
    """Three brick storeys: square windows on two, round heads under big arches on the third. Bays with a big arch over two windows are marked -2."""
    pos = [(n, c, [c+(i-(abs(n)-1)/2)*(1.5 if n != -2 else 1.75) for i in range(abs(n))]) for n, c, _ in bays]; it = [x for _, _, q in pos for x in q]; h = .5
    if it:
        for z0, z1, lo, hi in ((10.5, 14.0, 10.62, 13.08), (14.0, 17.4, 14.32, 16.88)): cells(w, 0, L, z0, z1, B, [(x, h, lo, hi, 0) for x in it], 0, .3); [window(w, x, h, lo, hi) for x in it]
        cells(w, 0, L, 17.4, 23.3, B, [(x, h, 17.98, 19.72, 1) for x in it], 0, .3); [window(w, x, h, 17.98, 19.72, True) for x in it]
    else: w.face(0, L, 10.5, 23.3, 0, B, **Q)
    for n, c, q in pos:
        a, b = q[0]-h-.16, q[-1]+h+.16; m = abs(n)
        for z in (14.32, 17.98): w.box(a, b, z-.2, z, -.05, .14, SI, 'flrtb', **K); k = max(2, round((b-a)/.24)); [w.box(a+(i+.25)*(b-a)/k, a+(i+.75)*(b-a)/k, z-.34, z-.2, 0, .08, B, 'flrb', **K) for i in range(k)]
        for x in q: hood(w, curve(x, 19.72, h), curve(x, 19.72, h+.17), .05, 0, B)
        for x, y in zip(q, q[1:]): column(w, (x+y)/2, 17.98, 19.72) if m == 3 or n == 2 else None
        if n in (3, -2): R = q[-1]-c+h+.12; hood(w, curve(c, 19.86, R, n=9), curve(c, 19.86, R+.3, n=9), .1, 0, B); medal(w, c, 21.25 if n == 3 else 21.1, .3)
        elif n in (1, 2): medal(w, c, 21.75, .4)
    ends = [0]+[v for _, _, q in pos for v in (q[0]-h-.02, q[-1]+h+.02)]+[L]                                 # moulded brick course where the arches start
    for a, b in zip(ends[::2], ends[1::2]):
        if b-a > .1: w.box(a, b, 19.62, 19.86, 0, .09, B, 'flrtb', **K); w.box(a, b, 19.7, 19.78, .09, .13, B, 'flrtb', **K)


def capital(w, a, b):
    """Leafy capital on a stone pier, simplified to bell, scrolls and slab."""
    c = (a+b)/2; w.box(a-.03, b+.03, 8.38, 8.47, 0, .3, ST, 'flrtb', **K); w.box(a+.03, b-.03, 8.47, 9.18, 0, .26, ST, 'flr', **K); w.box(a-.08, b+.08, 9.18, 9.35, 0, .36, ST, 'flrtb', **K); n = max(3, round((b-a)/.2)); e = (b-a)/n
    for j in range(2): [w.box(a+(i+.14)*e, a+(i+.86)*e, 8.5+j*.27, 8.74+j*.27, .26, .3+j*.03, ST, 'flrtb', dens=.15) for i in range(n)]
    for x in (a+.1, b-.1): ring(w, x, 9.05, .03, .13, .34, .2, ST, n=10)


def base(w, L, bays, portal=None):
    """Two storeys of Indiana limestone: piers with capitals, big metal windows, show windows below."""
    cut = [(c, wd/2-.42) for _, c, wd in bays]
    if not cut: w.face(0, L, .55, 9.35, 0, ST, **Q)
    else:
        cells(w, 0, L, .55, 5.35, ST, [(c, h-.05, .95, 4.4, 0) for c, h in cut], 0, .35); cells(w, 0, L, 5.35, 9.35, ST, [(c, h, 5.85, 9.2, 0) for c, h in cut], 0, .3)
        for i, (n, _, _) in enumerate(bays):
            c, h = cut[i]; n = abs(n); lights(w, c-h, c+h, 5.85, 9.2, -.12, IR, None, max(1, n), .68 if n > 1 else .3, 1.6, .1); w.box(c-h, c+h, 5.85, 6.05, -.12, .08, IR, 'flrtb', **K); w.box(c-h, c+h, 9.0, 9.2, -.12, .1, IR, 'flrtb', **K)
            if i != portal: w.box(c-h+.05, c+h-.05, 3.75, 4.4, -.35, -.2, GR, 'fb', **K); lights(w, c-h+.05, c+h-.05, .95, 3.75, -.25, IR, None, max(1, n), None, 1.6, .08)
            w.box(c-h-.05, c+h+.05, 5.62, 5.85, 0, .12, ST, 'flrtb', **K)
        E = [0]+[v for c, h in cut for v in (c-h, c+h)]+[L]
        for a, b in zip(E[::2], E[1::2]): a, b = a+.07 if a else 0, b-.07 if b < L else L; w.box(a, b, .55, 8.38, 0, .22, ST, 'flr', **K); capital(w, a, b)
        if portal is not None:                                           # the East Avenue doorway: stone frame, shelf on two brackets
            c, h = cut[portal]; [w.box(c+g*1.35-.3, c+g*1.35+.3, 0, 4.55, -.3, .3, ST, 'flr', **K) for g in (-1, 1)]; [w.box(c+g*1.35-.2, c+g*1.35+.2, 3.9, 4.55, .3, .55, ST, 'flrb', **K) for g in (-1, 1)]; w.box(c-1.9, c+1.9, 4.55, 4.85, -.05, .7, ST, 'flrtb', **K); w.box(c-1.05, c+1.05, 3.9, 4.55, -.3, .12, ST, 'flrb', **K); doors(w, c, 1.02, 3.9)
            for g in (-1, 1): a, b = sorted((c+g*1.65, c+g*(h-.05))); lights(w, a, b, .95, 4.4, -.25, IR, None, 1, None, 1.2, .08)


def doors(w, c, h, top):
    """Pair of glazed doors with a light above."""
    lights(w, c-h, c+h, 2.45, top, -.28, IR, None, 1, None, 1.2, .08); lights(w, c-h, c+h, .06, 2.4, -.28, IR, None, 2, None, 1.2, .11); [w.box(c+g*.13-.02, c+g*.13+.02, .9, 1.35, -.28, -.2, 'steel', 'flrtb', dens=.2) for g in (-1, 1)]; w.box(c-h, c+h, 0, .05, -.4, .1, GR, 'ft', **K)


def tip(w, L):
    """The narrow end: big window and polished granite doorway, one window to a floor above."""
    c = L/2; h = 1.12; w.face(0, c-1.45, .55, 9.35, 0, ST, **Q); w.face(c+1.45, L, .55, 9.35, 0, ST, **Q); cells(w, c-1.45, c+1.45, 5.0, 9.35, ST, [(c, h, 5.85, 9.2, 0)], 0, .3); lights(w, c-h, c+h, 5.85, 9.2, -.12, IR, None, 1, .3, 1.6, .1); w.box(c-h-.05, c+h+.05, 5.62, 5.85, 0, .12, ST, 'flrtb', **K); w.box(c-h, c+h, 9.0, 9.2, -.12, .1, IR, 'flrtb', **K)
    for g in (-1, 1): a, b = sorted((c+g*1.0, c+g*1.5)); w.box(a, b, 0, 4.5, -.35, .3, GR, 'flr', **K)
    w.box(c-1.5, c+1.5, 4.5, 5.05, -.35, .3, GR, 'flrtb', **K); w.box(c-1.62, c+1.62, 5.05, 5.2, -.05, .42, GR, 'flrtb', **K); w.box(c-1., c+1., 4.2, 4.5, -.35, .12, GR, 'fb', **K); doors(w, c, 1., 4.2)
    for a, b in ((0, c-1.5), (c+1.5, L)): b-a > .25 and capital(w, a+(.02 if a else 0), b-(.02 if b < L else 0))
    brickwork(w, L, [(1, c, L)])


def bands(w, L, i):
    """Belts, brick dentils and the deep dark cornice, mitred at every corner."""
    a, b = MITRE[i], MITRE[(i+1) % len(O)]; x = lambda pts, mat: w.extrude(0, L, pts, mat, a, b, **K)
    x([(0, 9.35), (.12, 9.36), (.12, 10.1), (.2, 10.16), (.34, 10.3), (.34, 10.44), (0, 10.52)], ST)
    x([(0, 22.62), (.07, 22.64), (.07, 22.74), (0, 22.76)], B); x([(0, 23.0), (.1, 23.04), (.14, 23.2), (.14, 23.52), (.3, 23.58), (.34, 23.72), (.34, 23.78), (.86, 23.82), (.9, 24.1), (.98, 24.28), (1.02, 24.5), (.9, 24.56), (0, 24.62)], CO)
    n = max(1, round(L/.24)); e = L/n; [w.box((j+.22)*e, (j+.78)*e, 22.8, 22.98, 0, .1, B, 'flrb', **K) for j in range(n)]
    n = max(1, round(L/.62)); e = L/n; [w.box((j+.28)*e, (j+.72)*e, 23.5, 23.8, .14, .8, CO, 'flrb', **K) for j in range(n)]


def stillson(w, L):
    """East side: the stone base turns the corner for one bay, then brick runs down to the ground."""
    k = 3.7; up = [(1, 2.0, W1)]+[(-2, 5.9+4.35*i, 4.35) for i in range(5)]+[(1, L-1.7, W1)]; brickwork(w, L, up); base_part(w, k); q = [x for n, c, _ in up[1:] for x in ([c] if n == 1 else [c-.875, c+.875])]
    for z0, z1, lo, hi in ((.55, 5.2, 1.5, 3.9), (5.2, 9.35, 5.95, 8.4)):
        cells(w, k, L, z0, z1, B, [(x, .5, lo, hi, 0) for x in q], 0, .3)
        for x in q: window(w, x, .5, lo, hi); w.box(x-.62, x+.62, lo-.2, lo, -.05, .12, SI, 'flrtb', **K)
    


def base_part(w, k):
    c, h = 2.0, 1.05; cells(w, 0, k, .55, 5.35, ST, [(c, h, .95, 4.4, 0)], 0, .35); cells(w, 0, k, 5.35, 9.35, ST, [(c, h, 5.85, 9.2, 0)], 0, .3); lights(w, c-h, c+h, 5.85, 9.2, -.12, IR, None, 1, .3, 1.6, .1); lights(w, c-h, c+h, .95, 4.4, -.25, IR, None, 1, .8, 1.6, .08); w.box(c-h-.05, c+h+.05, 5.62, 5.85, 0, .12, ST, 'flrtb', **K)
    for a, b in ((0, c-h-.07), (c+h+.07, k)): w.box(a, b, .55, 8.38, 0, .22, ST, 'flr', **K); capital(w, a, b)


def build(s):
    E = [edge(s, O[i], O[(i+1) % len(O)], i*7) for i in range(len(O))]; L = [math.dist(O[i], O[(i+1) % len(O)]) for i in range(len(O))]
    ave = rhythm(L[0], [1, 3, 1, 3, 3, 3, 2]); main = rhythm(L[3], [2, 1, 3, 3, 3, 3, 1, 3, 1])                # Main Street runs toward the tip
    base(E[0], L[0], ave, 4); brickwork(E[0], L[0], ave); base(E[3], L[3], main); brickwork(E[3], L[3], main); stillson(E[1], L[1]); base(E[2], L[2], [(1, L[2]/2, 2.9)]); brickwork(E[2], L[2], [(1, L[2]/2, 2.9)]); tip(E[5], L[5])
    for i in (4, 6): w = E[i]; w.face(0, L[i], .55, 9.35, 0, ST, **Q); w.extrude(0, L[i], [(0, .55), (.22, .56), (.22, 8.38), (.3, 8.4), (.26, 8.5), (.26, 9.18), (.36, 9.2), (.36, 9.35), (0, 9.35)], ST, math.tan(turn(i)), math.tan(turn((i+1) % len(O))), **K); w.face(0, L[i], 10.5, 23.3, 0, B, **Q); w.box(0, L[i], 19.62, 19.86, 0, .09, B, 'ftb', **K)
    for i, w in enumerate(E):
        bands(w, L[i], i); c = ave[4][1]; gap = {0: (c-1.05, c+1.05), 5: (L[5]/2-1.0, L[5]/2+1.0)}.get(i); X = [0, *(gap or ()), L[i]]; ends = [MITRE[i], *([0]*(len(X)-2)), MITRE[(i+1) % len(O)]]
        for j in range(0, len(X), 2): w.extrude(X[j], X[j+1], [(.27, 0), (.27, .5), (.22, .55), (-.3, .56)], GR, ends[j], ends[j+1], **K)
    flat_roof(s, O, 24.6, 'roof')


SITE = dict(id='osm-way-127291703', name='Sibley Triangle Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1897, solids=[(24.6, O)])
