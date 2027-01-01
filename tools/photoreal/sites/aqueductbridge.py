"""Broad Street Aqueduct (Second Genesee Aqueduct, 1836-1842): the stone bridge that carried the Erie Canal, later the subway, and since the 1920s Broad Street on a second tier of arches.

Seven arches of 52 feet on six piers of ten feet (eriecanal.org; National Register 76001228). Place and direction: OSM way 594354996 (ODbL). Water and deck levels: USGS LiDAR as the game draws them.
Upper arches (three to a span), pilasters, string courses and the concrete deck beam read by eye off photographs on Wikimedia Commons, HistoricBridges.org and in the Rochester Business Journal (looked at only, no pixels used).
The stone faces stand a little further apart than the real 21 m so that they carry the game's road and sidewalks, which the game draws itself (water3d.js). Inside of the old canal bed simplified; graffiti left out.
Frame: x along the bridge from the west abutment, y toward Main Street, z from the river.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from towers import edge
from civic import over, Q, box
from deco import prism

W0, E0 = np.array([-1171.6, 210.8]), np.array([-1037.4, 217.0]); _d = (E0-W0)/np.hypot(*(E0-W0)); DEG = math.degrees(math.atan2(_d[1], _d[0])); BASE = -2.55
L = 7*15.85+6*3.05; X0 = (np.hypot(*(E0-W0))-L)/2; YS, YN = -12.3, 12.9; SPR, CR, ZS, ZF, ZA, ZT, ZD = .7, 4.8, 7.2, 7.75, 8.75, 10.75, 12.45
S, V, D, C, I = ('aqueductbridge_'+n for n in ('stone', 'ring', 'vault', 'concrete', 'inside')); SP = [X0+i*18.9 for i in range(7)]                # left springing of every arch
ell = lambda c, h, z, r, n=14: [(c-h*math.cos(math.pi*i/n), z+r*math.sin(math.pi*i/n)) for i in range(n+1)]


def rings(w, p, q, d, mat):
    """Voussoirs: flat stones between two arches, every second one a hair further out."""
    for i, (a, b, e, f) in enumerate(zip(p, p[1:], q, q[1:])): w.s.quad([w.pt(*a, d), w.pt(*b, d), w.pt(*f, d), w.pt(*e, d)], mat, uv=[a, b, f, e], **Q); w.s.quad([w.pt(*e, d), w.pt(*f, d), w.pt(*f, 0), w.pt(*e, 0)], mat, **Q)


def face(s, south):
    y = YS if south else YN; a, b = ((-9., y), (X0*2+L+11., y)) if south else ((X0*2+L+11., y), (-9., y)); w = edge(s, a, b, 3 if south else 8); N = b[0]-a[0] if south else a[0]-b[0]; u = (lambda x: x+9.) if south else (lambda x: X0*2+L+11.-x); wid = YN-YS
    A = sorted((u(x), u(x+15.85)) if south else (u(x+15.85), u(x)) for x in SP); z0 = -3.2; x = 0
    for a0, a1 in A:                                                      # river arches
        w.face(x, a0, z0, ZS, 0, S, **Q); c, h = (a0+a1)/2, (a1-a0)/2; p = ell(c, h, SPR, CR-SPR); over(w, p, ZS, S, 0., wid if south else 0, V); rings(w, p, ell(c, h+.72, SPR, CR-SPR+.72), .07, D)
        if south: w.side(a0, z0, SPR, -wid, 0, V, True, **Q); w.side(a1, z0, SPR, -wid, 0, V, False, **Q)
        x = a1
    w.face(x, N, z0, ZS, 0, S, **Q); w.box(0, N, ZS, ZS+.28, 0, .22, D, 'flrtb', **K); w.box(0, N, ZS+.28, ZF, 0, .1, S, 'flrt', **Q)
    x = 0
    for a0, a1 in A:                                                      # the tier of the 1920s: three to a span
        for k in range(3):
            c = a0+(k+.5)*(a1-a0)/3; h = 1.62; w.face(x, c-h, ZF, ZT, 0, S, **Q); p = [(c-h, ZA)]+ell(c, h, ZA, 1.25, 10)[1:-1]+[(c+h, ZA)]; over(w, p, ZT, S, 0., .75, D); rings(w, p, ell(c, h+.42, ZA, 1.67, 10), .06, D); w.side(c-h, ZF, ZA, -.75, 0, D, True, **K); w.side(c+h, ZF, ZA, -.75, 0, D, False, **K); x = c+h
    w.face(x, N, ZF, ZT, 0, S, **Q); w.s.quad([w.pt(N, ZF, -.75), w.pt(0, ZF, -.75), w.pt(0, ZF+.01, -.75), w.pt(N, ZF+.01, -.75)], S, **Q)
    for (_, p0), (p1, _) in zip([(0, A[0][0]-3.05)]+A, A+[(A[-1][1]+3.05, 0)]):   # pilasters on the piers, stepped feet in the water
        c = (p0+p1)/2; w.box(c-.95, c+.95, -3.2, ZT, 0, .38, S, 'flr', dens=.12); w.box(c-1.5, c+1.5, -3.2, .75, 0, .95, S, 'flrt', dens=.12); w.box(c-1.25, c+1.25, .75, 1.35, 0, .68, D, 'flrt', dens=.12); w.box(c-1.1, c+1.1, ZS, ZS+.3, 0, .6, D, 'flrtb', dens=.14); w.box(c-.75, c+.75, ZD, ZD+1.25, -.3, .5, C, 'flrt', dens=.14); w.s.quad([w.pt(c+.75, ZD, -.3), w.pt(c-.75, ZD, -.3), w.pt(c-.75, ZD+1.25, -.3), w.pt(c+.75, ZD+1.25, -.3)], C, dens=.14)
    w.box(0, N, ZT, ZT+.35, -.4, .3, C, 'flrtb', **K); w.box(0, N, ZT+.35, ZD-.02, -.4, .62, C, 'flrtb', **K); w.box(0, N, ZD-.5, ZD-.4, .62, .68, C, 'ftb', **K)


def inside(s):
    a, b = -9., X0*2+L+11.; y0, y1 = YS+.1, YN-.1; s.quad([(a, y0, ZF), (b, y0, ZF), (b, y1, ZF), (a, y1, ZF)], I, dens=.06); s.quad([(a, y1, ZT+.3), (b, y1, ZT+.3), (b, y0, ZT+.3), (a, y0, ZT+.3)], I, dens=.06)
    for x, g in ((a, 1), (b, -1)):                                        # ends of the old canal bed
        for k in (1, -1): w = edge(s, (x, y1 if k*g > 0 else y0), (x, y0 if k*g > 0 else y1), 9); w.face(0, y1-y0, ZF if k > 0 else -3.2, ZT+.3, 0, I if k > 0 else S, dens=.08)
    for y, g in ((YS+.75, -1), (YN-.75, 1)):                              # back of the outer walls: piers between the openings
        for x in SP:
            for k in range(3):
                c = x+(k+.5)*15.85/3; q = [(c+1.62, y), (c+15.85/3-1.62 if k < 2 else c+1.62+3.05+2*1.02, y)]; w = edge(s, q[1], q[0], 5) if g < 0 else edge(s, q[0], q[1], 5); w.face(0, abs(q[1][0]-q[0][0]), ZF, ZT, 0, I, dens=.1)
    for x in np.arange(SP[0], SP[-1]+17, 15.85/3):
        for y in (-4., 4.5): prism(s, box(x-.3, x+.3, y-.3, y+.3), ZF, ZT+.3, C, .12, None)


def build(s): face(s, True); face(s, False); inside(s)


TINT = {S: 'a5a6a3', V: '8a8880', D: 'b4b2a8', C: 'aaa595', I: '77746b'}
PAINT = {S: ('rockface', [1.12, 1.17, 1.2], .9, .45)}
ROUGH = {V: .9, D: .85, C: .9, I: .95}
_p = [(SP[i]+15.85, SP[i+1]) for i in range(6)]+[(-9., SP[0]), (SP[-1]+15.85, 2*X0+L+11.)]
SITE = dict(id='roc-broad-street-aqueduct', unmapped=True, landmark=True, name='Broad Street Aqueduct', origin=tuple(W0), deg=DEG, base=BASE, build=build, seed=1842, solids=[(ZF, box(a, b, YS, YN)) for a, b in _p]+[(ZF, box(a, a+15.85, YS, YN), 5.2) for a in SP])
