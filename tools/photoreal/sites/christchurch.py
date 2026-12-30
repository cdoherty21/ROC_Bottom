"""Christ Church (Episcopal), 141 East Avenue: brownstone Gothic church with a tall nave, a transept gable toward the lawn and a corner tower with turrets under a slate pyramid.

Outline: OSM way 127291654 (ODbL). Heights and the place of nave, transept and tower: USGS LiDAR. Tower, transept, aisle and porch read by eye off photographs on Wikimedia Commons, RochesterSubway and Tripadvisor; no photo pixels
are used. The height of the tower's roof, the foot of the tower, the side away from East Avenue and the parish house behind are estimates.
Building frame: origin at the south corner of the parish house, x along the back toward the south-east, y toward East Avenue, z from the lawn.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof, up
from deco import prism
from village import frame_of, gothic, wgable

P = [(-409.781, 336.858), (-363.16, 318.868), (-349.236, 354.742), (-370.386, 362.903), (-371.306, 360.552), (-379.211, 363.599), (-378.22, 366.159), (-386.584, 369.387), (-395.254, 347.056), (-404.446, 350.599)]; O = local(P, P[0], P[1]); BASE = 10.4
S, TR, SL, CU, TC, DK, DO = ('christchurch_'+n for n in ('stone', 'trim', 'slate', 'copper', 'tracery', 'dark', 'door'))
TINT = {S: '6d4f44', TR: '6f5347', SL: '6f7470', CU: '4d8a76', TC: '6a4a3e', DK: '1b1b1c', DO: '3a251c'}
PAINT = {S: ('rockface', [.72, .47, .38], .92, 1), TR: ('pale', [.82, .56, .46], .88, 1), TC: ('pale', [.74, .48, .39], .85, .7)}
ROUGH = {SL: .75, CU: .7, DK: .9, DO: .6}
G = -.9; CY, HN = 24.5, 6.7; EV, RG = 15.5, 24.4; X0, X1 = 10., 50.; ZA = 9.4; YA = 36.; TX, TY = (27.6, 40.4), 38.4; TW = (40.8, 50., 29.1, 38.5); TOP = 29.4


def win(w, c, r, lo, sp, d=-.3, n=3, z=True):
    """Tracery: upright bars and circles in the pointed head."""
    e = 2*r/n; [w.box(c-r+i*e-.07, c-r+i*e+.07, lo, sp+(.3 if i in (0, n) else .75)*r, d, d+.18, TC, 'flr', dens=.2) for i in range(1, n)]
    if z:
        for a, b, q in ((0, 1.06, .34), (-.42, .48, .28), (.42, .48, .28)): sc.ring(w, c+a*r, sp+b*r, q*r-.06, q*r+.06, d+.18, d, TC, n=14)
        w.box(c-r, c+r, (lo+sp)/2-.05, (lo+sp)/2+.05, d, d+.12, TC, 'ftb', dens=.2)


def cop(w, a, b, m, ev, zr, d=.12):
    """Copper edge along a gable."""
    for u0, z0, u1, z1 in ((a, ev, m, zr), (m, zr, b, ev)):
        q = [w.pt(u0, z0-.12, d), w.pt(u1, z1-.12, d), w.pt(u1, z1+.22, d), w.pt(u0, z0+.22, d)]; w.s.quad(q, CU, **K); up(w.s, [w.pt(u0, z0+.22, d), w.pt(u1, z1+.22, d), w.pt(u1, z1+.22, -.35), w.pt(u0, z0+.22, -.35)], CU, **K)
    x = w.pt(m, zr, -.1); tube(w.s, [x, x+[0, 0, 1.3]], .05, CU, 5); w.box(m-.32, m+.32, zr+.85, zr+.95, -.14, -.06, CU, 'flrtb', **K)


def buttress(w, u, z, d=.9, h=.42, pin=False):
    w.box(u-h, u+h, G, z*.55, 0, d, S, 'flr', **Q); w.box(u-h, u+h, z*.55, z, 0, d*.55, S, 'flr', **Q); s = w.s
    for z0, d0, d1, l in ((z*.55, d, d*.55, .8), (z, d*.55, 0, 1.)): s.quad([w.pt(u-h-.03, z0-.05, d0+.04), w.pt(u+h+.03, z0-.05, d0+.04), w.pt(u+h+.03, z0+l, d1), w.pt(u-h-.03, z0+l, d1)], TR, **K); [s.quad(q if g < 0 else q[::-1], TR, **K) for g, v in ((-1, u-h), (1, u+h)) for q in ([w.pt(v, z0-.05, 0), w.pt(v, z0-.05, d0), w.pt(v, z0+l, d1), w.pt(v, z0+l, d1)],)]


def pinnacle(s, x, y, z0, z1, r=.45):
    prism(s, [(x-r, y-r), (x+r, y-r), (x+r, y+r), (x-r, y+r)], z0, z1, S, .1, TR); q = [(x-r-.08, y-r-.08, z1), (x+r+.08, y-r-.08, z1), (x+r+.08, y+r+.08, z1), (x-r-.08, y+r+.08, z1)]; [s.quad([q[i], q[(i+1) % 4], (x, y, z1+1.9), (x, y, z1+1.9)], TR, **K) for i in range(4)]; tube(s, [(x, y, z1+1.8), (x, y, z1+2.3)], .1, TR, 5)


def nave(s):
    for g in (1, -1): y = CY+g*HN; up(s, [(X0-.2, y+g*.45, EV-.3), (X1+.1, y+g*.45, EV-.3), (X1+.1, CY, RG), (X0-.2, CY, RG)], SL, dens=.1)
    tube(s, [(X0, CY, RG+.05), (X1, CY, RG+.05)], .12, CU, 5)
    for p, q, e in (((X1, CY-HN), (X1, CY+HN), 1), ((X0, CY+HN), (X0, CY-HN), 2)):
        w = edge(s, p, q, e*7); L = 2*HN; T = lambda u: RG-.05-(RG-EV)*abs(u-L/2)/(L/2); gothic(w, 0, L, G, T, [('p', L/2, 2.5, 7.4, 12.), ('o', L/2, .9, 0, 19.6)], S, .35, TR, (L/2,), .3, DK); win(w, L/2, 2.5, 7.4, 12., -.35, 5); cop(w, 0, L, L/2, EV, RG)
    w = edge(s, (TX[0], CY+HN), (X0, CY+HN), 21); L = TX[0]-X0; e = L/3; C = [(i+.5)*e for i in range(3)]; gothic(w, 0, L, ZA-.2, EV, [('p', c, 1.45, 11.0, 12.1) for c in C], S, .35, TR, (), .28, DK); [win(w, c, 1.45, 11., 12.1, -.35, 4) for c in C]; w.box(0, L, EV-.35, EV-.1, 0, .3, TR, 'flrtb', **K)
    for i in range(4): x = TX[0]-min(L-.3, max(.5, i*e)); pinnacle(s, x, CY+HN+.35, ZA-.3, EV+1.0); a, b = (x-.35, x+.35); up(s, [(a, YA+.3, ZA-.6), (b, YA+.3, ZA-.6), (b, CY+HN+.7, ZA+4.), (a, CY+HN+.7, ZA+4.)], TR, **K); [s.quad(q, S, **K) for v in (a, b) for t in ([(v, YA+.3, ZA-1.6), (v, YA+.3, ZA-.6), (v, CY+HN+.7, ZA+4.), (v, CY+HN+.7, ZA+2.4)],) for q in (t, t[::-1])]
    w = edge(s, (TX[0], YA), (X0, YA), 25); gothic(w, 0, L, G, ZA, [('p', c+k*e*.24, .5, 3.4, 6.0) for c in C for k in (-1, 1)], S, .3, TR, (), .2, DK); w.box(0, L, 2.5, 2.8, 0, .15, TR, 'flrtb', **K); w.box(0, L, ZA-.25, ZA+.05, -.2, .2, TR, 'flrtb', **K); [buttress(w, max(.5, min(L-.5, i*e)), 6.6) for i in range(1, 3)]
    up(s, [(X0, YA+.15, ZA), (TX[0], YA+.15, ZA), (TX[0], CY+HN, ZA+1.3), (X0, CY+HN, ZA+1.3)], SL, dens=.12); w = edge(s, (X0, YA), (X0, CY-HN), 27); w.face(0, YA-CY-HN, G, ZA, 0, S, **Q)
    # side away from East Avenue, over the parish house
    w = edge(s, (X0, CY-HN), (X1, CY-HN), 29); L = X1-X0; C = [(i+.5)*L/7 for i in range(7)]; gothic(w, 0, L, G, EV, [('p', c, 1.45, 11.0, 12.1) for c in C], S, .35, TR, (), .28, DK); [win(w, c, 1.45, 11., 12.1, -.35, 4) for c in C]


def transept(s):
    a, b = TX; m = (a+b)/2; ev, zr = 12.6, 20.8; w = edge(s, (b, TY), (a, TY), 31); L = b-a; T = lambda u: zr-.05-(zr-ev)*abs(u-L/2)/(L/2)
    gothic(w, 0, L, G, T, [('p', L/2, 2.75, 4.9, 9.2), ('o', L/2, 1.05, 0, 16.3)], S, .4, TR, (L/2,), .34, DK); win(w, L/2, 2.75, 4.9, 9.2, -.4, 4); [w.box(L/2+q-.06, L/2+q+.06, 15.3, 17.3, -.4, -.28, TC, 'flr', dens=.2) for q in (-.35, .35)]; cop(w, 0, L, L/2, ev, zr)
    w.box(0, L, 2.5, 2.85, 0, .16, TR, 'flrtb', **K); w.box(L/2-3.2, L/2+3.2, 4.5, 4.9, 0, .22, TR, 'flrtb', **K); w.box(2.2, L-2.2, 14.55, 14.8, 0, .12, TR, 'flrtb', **K); [buttress(w, u, 8.4, 1.) for u in (.6, L-.6)]
    for x, g in ((a, -1), (b, 1)): up(s, [(x+g*.3, TY+.05, ev-.2), (x+g*.3, CY, ev-.2), (m, CY, zr), (m, TY+.05, zr)], SL, dens=.1); p, q = ((a, TY), (a, CY+HN)) if g < 0 else ((b, CY+HN), (b, TY)); v = edge(s, p, q, 35+g); v.face(0, TY-CY-HN, G, ev, 0, S, **Q)


def porch(s):
    a, b, y = 10., 18.8, 38.7; m = 12.6; w = edge(s, (b, y), (a, y), 41); L = b-a; c = b-m; r = 1.35; h = 3.1; T = lambda u: max(4.4, 8.6-(8.6-4.4)*abs(u-c)/h); gothic(w, 0, L, G, T, [('d', c, r, G+.7, 3.1)], S, 1.1, TR, (c-h, c, c+h), .5); w.face(c-r, c+r, G, 5.8, -1.05, DO, **K); w.box(c-.05, c+.05, G, 5., -1.05, -.98, DK, 'flr', **K); w.face(c-r, c+r, G, G+.7, .1, TR, **K)
    cop(w, c-h, c+h, c, 4.4, 8.6); [up(s, [(m+g*(h+.15), y, 4.4), (m+g*(h+.15), YA, 4.4), (m, YA, 8.6), (m, y, 8.6)], SL, dens=.12) for g in (-1, 1)]; [buttress(w, u, 3.6, .7) for u in (c-h, min(L-.4, c+h))]; w.box(0, c-h, 4.25, 4.5, 0, .2, TR, 'flrtb', **K); s.quad([(m+h, YA, 4.4), (b, YA, 4.4), (b, y, 4.4), (m+h, y, 4.4)], SL, dens=.12)
    for p, q in (((b, YA), (b, y)), ((a, y), (a, YA))): v = edge(s, p, q, 45); v.face(0, y-YA, G, 4.4, 0, S, **Q)


def octa(x, y, r): return [(x+r*math.cos(math.pi/8+i*math.pi/4), y+r*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)]


def turret(s, x, y, r, top, cone, mat, big=False):
    o = octa(x, y, r)
    for i in range(8):
        w = edge(s, o[i], o[(i+1) % 8], 50+i); l = math.dist(o[i], o[(i+1) % 8]); w.face(0, l, G, top, 0, S, **Q); [w.box(-.04, l+.04, z, z+.3, 0, .16, TR, 'flrtb', **K) for z in (14., 20., 25.2, 28.2, top-.35)]
        if big: gothic(w, .001, l-.001, 28.6, top-.4, [('b', l/2, .3, 29.4, 31.2)], S, .25, TR, (), .08); w.face(l/2-.3, l/2+.3, 29.4, 31.8, -.24, DK, **K)
    A = [(*p, top) for p in octa(x, y, r+.2)]; B = [(*p, cone) for p in octa(x, y, .08)]; [s.quad([A[i], A[(i+1) % 8], B[(i+1) % 8], B[i]], mat, **K) for i in range(8)]; tube(s, [(x, y, cone-.1), (x, y, cone+1.1)], .07, CU, 5); tube(s, [(x-.28, y, cone+.65), (x+.28, y, cone+.65)], .07, CU, 5)


def tower(s):
    x0, x1, y0, y1 = TW; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4):
        p, q = R[i], R[(i+1) % 4]; w = edge(s, p, q, 61+i); L = math.dist(p, q); m = L/2; ops = [('p', m, 1.75, 18., 21.4), ('p', m-1., .45, 9.8, 11.8), ('p', m+1., .45, 9.8, 11.8)]
        if i in (1, 2): ops += [('d', m, 1.5, G+.5, 3.6)] if i == 1 else [('p', m, .8, 3.6, 5.8)]
        gothic(w, 0, L, G if i in (1, 2) else 9., TOP-1.4, ops, S, .5, TR, (), .5, DK); w.face(m-1.75, m+1.75, 18., 24.5, -.48, DK, **K); win(w, m, 1.75, 18., 21.4, -.42, 3)
        for z in np.arange(18.3, 21.6, .62): w.s.quad([w.pt(m-1.75, z, -.2), w.pt(m+1.75, z, -.2), w.pt(m+1.75, z+.5, -.44), w.pt(m-1.75, z+.5, -.44)], TC, **K)
        if i == 1: w.face(m-1.5, m+1.5, G, 6.4, -.48, DO, **K)
        [w.box(0, L, z, z+.3, 0, .16, TR, 'flrtb', **K) for z in (2.5, 14., 16.9, 25.2)]; [w.box(u-.13, u+.13, 24.75, 25.2, 0, .2, TR, 'flrb', dens=.3) for u in np.arange(1.4, L-1.2, .6)]
        for a, b, z in ((0, L, TOP-1.4), (m-1.9, m+1.9, TOP-.6), (m-1., m+1., TOP+.1)): w.box(a, b, z-.1 if z > TOP-1.4 else z-.1, z+(.8 if z < TOP else .7), -.45, 0, S, 'flrt', **K); w.box(a, b, z+(.8 if z < TOP else .7), z+(.98 if z < TOP else .88), -.5, .08, TR, 'flrtb', **K)
    k = 1.; I = [(x0+k, y0+k), (x1-k, y0+k), (x1-k, y1-k), (x0+k, y1-k)]; zl = TOP+1.9; flat_roof(s, R, TOP-1.2, 'roof')
    for i in range(4):
        w = edge(s, I[i], I[(i+1) % 4], 71+i); L = math.dist(I[i], I[(i+1) % 4]); w.face(0, L, TOP-1.2, zl, -.3, DK, **K); n = 8; [w.box(j*L/n-.12, j*L/n+.12, TOP-1.2, zl, -.3, 0, TC, 'flr', **K) for j in range(n+1)]; w.box(-.2, L+.2, zl-.3, zl+.05, -.3, .35, TC, 'flrtb', **K)
    cx, cy = (x0+x1)/2, (y0+y1)/2; A = [(x+g*.4, y+h*.4, zl) for (x, y), g, h in zip(I, (-1, 1, 1, -1), (-1, -1, 1, 1))]; ap = 39.; t = .8; M = [(a+(cx-a)*t, b+(cy-b)*t, zl+(ap-zl)*t) for a, b, _ in A]
    for i in range(4): j = (i+1) % 4; s.quad([A[i], A[j], M[j], M[i]], SL, dens=.12); s.quad([M[i], M[j], (cx, cy, ap), (cx, cy, ap)], CU, **K)
    tube(s, [(cx, cy, ap-.2), (cx, cy, ap+2.8)], .1, CU, 6); tube(s, [(cx-.75, cy, ap+1.9), (cx+.75, cy, ap+1.9)], .09, CU, 6); r = [(cx+.45*math.cos(a), cy, ap+1.9+.45*math.sin(a)) for a in np.linspace(0, 2*math.pi, 13)]; tube(s, r, .05, CU, 5)
    turret(s, x1-.3, y1-.3, 1.45, 33.4, 37.4, SL, True); [turret(s, x, y, .95, 32., 33.9, DK) for x, y in ((x1-.2, y0+.2), (x0+.2, y0+.2), (x0+.2, y1-.2))]


def parish(s):
    """Parish house and low rooms at the back: estimates."""
    a, b, y1 = 0., 33., 14.7; ev, zr = 11., 19.4; m = y1/2
    for p, q, g in (((a, y1), (a, 0), 1), ((b, 0), (b, y1), 1), ((a, 0), (b, 0), 0), ((X0, y1), (a, y1), 0)):
        w = edge(s, p, q, 81+int(p[0])); L = math.dist(p, q); C = [(i+.5)*L/max(1, round(L/4.4)) for i in range(max(1, round(L/4.4)))]; ops = [('p', c, .6, lo, lo+1.6) for c in C for lo in (1.8, 6.2)]; T = (lambda u, L=L: zr-.05-(zr-ev)*abs(u-L/2)/(L/2)) if g else ev; gothic(w, 0, L, G, T, ops, S, .3, TR, (L/2,) if g else (), .2, DK); w.box(0, L, 5., 5.25, 0, .12, TR, 'flrtb', **K); g and cop(w, 0, L, L/2, ev, zr)
    up(s, [(a-.1, -.4, ev-.3), (b+.1, -.4, ev-.3), (b+.1, m, zr), (a-.1, m, zr)], SL, dens=.1); up(s, [(a-.1, y1+.4, ev-.3), (b+.1, y1+.4, ev-.3), (b+.1, m, zr), (a-.1, m, zr)], SL, dens=.1); z = 10.4
    for p, q in (((b, 0), O[1]), (O[1], (O[1][0], CY-HN))): w = edge(s, p, q, 91); L = math.dist(p, q); n = round(L/4.2); gothic(w, 0, L, G, z, [('p', (i+.5)*L/n, .6, lo, lo+1.6) for i in range(n) for lo in (1.8, 6.2)], S, .3, TR, (), .2, DK); w.box(0, L, z-.2, z+.1, -.3, .15, TR, 'flrtb', **K)
    s.quad([(b, 0, z-.1), (O[1][0], 0, z-.1), (O[1][0], CY-HN, z-.1), (b, CY-HN, z-.1)], 'roof', dens=.4); s.quad([(X0, y1, ev-.2), (b, y1, ev-.2), (b, CY-HN, ev-.2), (X0, CY-HN, ev-.2)], 'roof', dens=.4); w = edge(s, (X0, CY-HN), (X0, y1), 93); w.face(0, CY-HN-y1, G, ev, 0, S, **Q)


def build(s): nave(s); transept(s); porch(s); tower(s); parish(s)


bx = lambda a, b, c, d: [(a, c), (b, c), (b, d), (a, d)]
SITE = dict(id='osm-way-127291654', name='Christ Church', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1894,
            solids=[(10.4, bx(0, 50, 0, 18.)), (15., bx(X0, X1, 17.8, 31.2)), (ZA, bx(X0, TX[0], 31.2, YA)), (13., bx(*TX, 31.2, TY)), (4.5, bx(10., 18.8, YA, 38.7)), (30., bx(*TW))])
