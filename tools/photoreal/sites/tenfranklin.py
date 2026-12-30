"""Former Monroe County Savings Bank, 10 Franklin Street (about 1954, Roland Yaeger): red-brick Colonial Revival with a gabled corner entrance, dormers and a white cupola.

Outline: OSM way 555398506 (ODbL). Heights: USGS LiDAR. The corner and the East Main Street side read by eye off Warren LeMay's photograph of April 9, 2024 (Wikimedia Commons, CC BY-SA 2.0,
looked at only), the Franklin Street side and roof off aerial photographs on the Temple Building's site; no photo pixels are used. The two backs are estimates.
Building frame: origin at the west corner, x along Franklin Street, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import ring, disc, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of, sash, cut, skirt, wgable, dormer, door

P = [(-673.448, 568.345), (-661.351, 550.126), (-647.678, 554.603), (-639.514, 575.315), (-642.139, 579.332), (-664.493, 588.576)]; A = local(P, P[0], P[1]); BASE = 12.55; CUT = 3.7                       # the gabled entrance stands across the corner, which the map draws sharp
u, v = ((np.array(q)-np.array(A[1]))/math.dist(q, A[1]) for q in (A[0], A[2])); O = [A[0], tuple(A[1]+u*CUT), tuple(A[1]+v*CUT), *A[2:]]
B, W, ST, SH, SL, DR, IR = ('tenfranklin_'+n for n in ('brick', 'white', 'stone', 'shutter', 'slate', 'door', 'iron'))
TINT = {B: '7d4938', W: 'c9c7be', ST: 'aba28d', SH: '23262a', SL: '3d4043', DR: '2c2622', IR: '26282a'}
PAINT = {B: ('common', 4.3, .9, 1), ST: ('pale', [1.4, 1.3, 1.1], .85, 1)}
PAVE = 5
ROUGH = {W: .6, SH: .6, SL: .85, DR: .5, IR: .5}
EV, TOP, IN = 7.2, 10.2, 3.3


def side(w, L, n, flip=False):
    """Street side: big shop windows, a row of shuttered windows, eaves with small brackets."""
    e = L/n; C = [(i+.5)*e for i in range(n)]; h = min(1.55, e/2-.28); sw = min(.3, e/2-.85); low = [(c-(h if 0 < i < n-1 else .8), c+(h if 0 < i < n-1 else .8), .75, 3.35) for i, c in enumerate(C)]
    cut(w, 0, L, -1.4, 3.75, low, B, .2); [lights(w, a, b, lo, hi, -.1, W, None, round((b-a)/.62), None, 1.8, .06) for a, b, lo, hi in low]
    for a, b, lo, hi in low: w.box(a, b, (lo+hi)/2-.02, (lo+hi)/2+.02, -.12, -.06, W, 'ftb', dens=.2); w.box(a, b, lo+.62, lo+.65, -.12, -.07, W, 'ftb', dens=.2); w.box(a-.1, b+.1, lo-.14, lo, -.05, .09, ST, 'flrtb', **K)
    w.box(0, L, 3.4, 3.8, 0, .07, ST, 'flrtb', **K); w.box(0, L, 3.8, 3.92, 0, .14, ST, 'flrtb', **K); w.box(0, L, -1.4, .5, 0, .05, ST, 'ft', **K)
    cut(w, 0, L, 3.75, EV, [(c-.55, c+.55, 4.55, 6.35) for c in C], B, .14)
    for c in C: sash(w, c, .55, 4.55, 6.35, W, 0., .11, 0, 4, 3, ST); [w.box(c+g*(.62+sw)-sw, c+g*(.62+sw)+sw, 4.5, 6.4, 0, .05, SH, 'flrtb', dens=.15) for g in (-1, 1)]
    w.box(0, L, 6.78, EV, 0, .1, W, 'flrb', **K); k = round(L/.5); [w.box((i+.3)*L/k, (i+.7)*L/k, 6.95, EV-.05, .1, .34, W, 'flrb', dens=.15) for i in range(k)]
    for c in C: dormer(w.s, w, c, 7.75, .48, 1.35, 2.4, W, W, SL, -.75, .75, 2)


def entrance(w, L):
    """Gabled corner: doorway with an iron balcony, a three-part arched window above and a clock in the gable."""
    c = L/2; g = L/2-.05; w.box(0, L, -1.4, .5, 0, .05, ST, 'ft', **K)
    cut(w, 0, L, -1.4, 4.3, [(c-1.15, c+1.15, 0, 3.0)], B, .3); w.face(0, c-1.9, 4.3, EV, 0, B, **Q); w.face(c+1.9, L, 4.3, EV, 0, B, **Q)
    cells(w, c-1.9, c+1.9, 4.3, EV+.5, B, [(c-1.2, .34, 4.4, 6.35, 0), (c, .62, 4.4, 6.35, 1), (c+1.2, .34, 4.4, 6.35, 0)], 0, .14); sc.glass(w, c-.62, c+.62, 4.4, 6.97, -.1, 0, (c-1.4, 3.9), None, None); hood(w, curve(c, 6.35, .62), curve(c, 6.35, .82), .09, -.05, W); [w.box(c+x-.03, c+x+.03, 4.4, 6.9, -.1, -.05, W, 'flr', dens=.2) for x in (-.2, .2)]; [w.box(c-.6, c+.6, z-.02, z+.02, -.1, -.05, W, 'ftb', dens=.2) for z in (4.95, 5.45, 5.95, 6.4)]
    for k in (-1, 1): x = c+k*1.2; w.box(x-.34, x+.34, 6.35, 6.5, 0, .08, W, 'flrtb', **K); lights(w, x-.34, x+.34, 4.4, 6.35, -.05, W, None, 2, .5, 1.2, .04); w.box(c+k*.75-.12, c+k*.75+.12, 4.35, 6.35, 0, .1, W, 'flrt', **K)
    w.box(c-1.75, c+1.75, 6.25, 6.4, 0, .12, W, 'flrtb', **K) if False else None
    for k in (-1, 1): w.box(c+k*1.45-.3, c+k*1.45+.3, 0, 3.05, -.1, .2, ST, 'flr', **K)
    w.box(c-1.75, c+1.75, 3.05, 3.65, -.1, .22, ST, 'flrtb', **K); w.box(c-1.9, c+1.9, 3.65, 3.82, 0, .85, ST, 'flrtb', **K); lights(w, c-1.15, c+1.15, 0, 3., -.42, DR, None, 2, .74, 1.4, .13); w.box(c-1.8, c+1.8, 4.6, 4.66, .74, .8, IR, 'flrtb', dens=.2); [w.box(c+x-.015, c+x+.015, 3.82, 4.62, .755, .785, IR, 'flr', dens=.3) for x in np.linspace(-1.78, 1.78, 25)]; [w.box(c+k*1.8-.03, c+k*1.8+.03, 4.6, 4.66, 0, .8, IR, 'lrtb', dens=.3) for k in (-1, 1)]
    for k in (-1, 1): w.box(c+k*2.25-.12, c+k*2.25+.12, 2.2, 2.75, .12, .36, IR, 'flrtb', **K)                                 # lanterns
    # gable with its clock
    zr = 10.7; q = [w.pt(c-g, EV, .02), w.pt(c+g, EV, .02), w.pt(c, zr, .02), w.pt(c, zr, .02)]; w.s.quad(q, B, uv=[(c-g, EV), (c+g, EV), (c, zr), (c, zr)], **Q); wgable(w, c-g, c+g, 0, -5.5, EV, zr, SL, W, .32); ring(w, c, 8.75, .42, .6, .1, 0, ST, n=20); disc(w, c, 8.75, .42, .05, W, n=20); [w.box(c-.02, c+.02, 8.75, 9.06, .05, .07, IR, 'f', dens=.3), w.box(c, c+.22, 8.73, 8.77, .05, .07, IR, 'f', dens=.3)]


def cupola(s, c):
    """White cupola: square foot, eight sides with clock faces, eight sides with louvres, pointed roof."""
    a = np.array(O[1]); u = np.array([1., 0]); x, y = c; prism(s, [(x-1.9, y-1.9), (x+1.9, y-1.9), (x+1.9, y+1.9), (x-1.9, y+1.9)], 9.6, 12., W, .15, W); o8 = lambda r: [(x+r*math.cos(t), y+r*math.sin(t)) for t in (math.pi/8+i*math.pi/4 for i in range(8))]
    for r, z0, z1 in ((1.62, 12., 13.6), (1.22, 13.75, 15.8)):
        o = o8(r); prism(s, o, z0, z1, W, .12, W); prism(s, o8(r+.16), z1, z1+.15, W, .12, W); u, v = o8(r+.16), o; [s.quad([(*v[i], z1), (*v[(i+1) % 8], z1), (*u[(i+1) % 8], z1), (*u[i], z1)], W, dens=.2) for i in range(8)]
        for i in range(8):
            w = edge(s, o[i], o[(i+1) % 8], i); l = math.dist(o[i], o[(i+1) % 8])
            if z0 < 13: ring(w, l/2, 12.85, .3, .38, .05, 0, W, n=12); disc(w, l/2, 12.85, .3, .02, SH if i % 2 else ST, n=12)
            else: w.face(l/2-.27, l/2+.27, 14.05, 15.45, .01, SH, dens=.15); [w.box(l/2-.27, l/2+.27, 14.1+j*.17, 14.17+j*.17, .01, .05, W, 'ftb', dens=.2) for j in range(8)]
    lathe(s, (x, y, 0), [(1.34, 15.95), (.95, 16.35), (.35, 17.1), (.06, 17.7), (.04, 18.5), (0, 18.55)], SL, 8)


def build(s):
    E = [edge(s, O[i], O[(i+1) % 7], i*5) for i in range(7)]; L = [math.dist(O[i], O[(i+1) % 7]) for i in range(7)]
    side(E[0], L[0], 5); entrance(E[1], L[1]); side(E[2], L[2], 4)
    for i in (3, 4, 5, 6): w = E[i]; w.face(0, L[i], -1.4, TOP, 0, B, **Q); w.box(0, L[i], TOP, TOP+.15, -.3, .06, ST, 'flrtb', **K)
    I = skirt(s, O, [IN, IN, IN, 0, 0, 0, 0], EV, TOP, SL, W, .38); flat_roof(s, I, TOP, 'roof')
    for i in (0, 1, 2):                                                    # white railing round the flat top
        a, b = I[i], I[(i+1) % 7]; w = edge(s, a, b, i); l = math.dist(a, b); w.box(0, l, TOP+.85, TOP+.97, -.1, .06, W, 'flrtb', **K); w.box(0, l, TOP+.05, TOP+.17, -.08, .04, W, 'flrtb', **K); n = round(l/.3); [w.box(j*l/n-.04, j*l/n+.04, TOP+.15, TOP+.87, -.06, .02, W, 'flr', dens=.25) for j in range(1, n)]; m = max(1, round(l/3.6)); [w.box(j*l/m-.13, j*l/m+.13, TOP, TOP+1.1, -.16, .1, W, 'flrt', **K) for j in range(m+1)]
    m = (np.array(I[1])+np.array(I[2]))/2; v = np.array(O[2])-np.array(O[1]); v = np.array([-v[1], v[0]])/np.linalg.norm(v); cupola(s, tuple(m+v*1.2))


SITE = dict(id='osm-way-555398506', name='10 Franklin Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1954, solids=[(TOP, O)])
