"""Clinton Square, 75 South Clinton Avenue: beige stone office block stepping up from both ends to an arched centre, over a two-storey base with medallion panels.

Outline: OSM way 108356301 (ODbL). Steps: USGS LiDAR (47.2, 50.8, 54.7 and 59.8 m). Fronts read by eye off two photographs on the owner's site (Riedman); no photo pixels are used. South and west sides
follow the photographs; the north and east repeat them. The entrance pavilion on the lawn is not built: its exact place is not known here.
Building frame: origin at the south-west corner, x along the south side, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-859.602, 266.308), (-792.638, 284.022), (-801.676, 317.898), (-868.631, 300.195)]; O = local(P, P[0], P[1]); BASE = 11.8
S, SB, FR, PN, SL = ('clintonsq_'+n for n in ('stone', 'trim', 'frame', 'panel', 'spandrel'))
TINT = {S: 'a89c8c', SB: 'b3a796', FR: '3d4442', PN: '94796a', SL: '6a6c6c'}
PAINT = {S: ('pale', [1.04, .98, .9], .8, .7), SB: ('pale', [1.08, 1.02, .94], .8, .7), PN: ('pale', [.95, .76, .66], .7, .7)}
ROUGH = {FR: .45, SL: .5}
X, Y = O[2]; F, Z0 = 3.9, 7.9; T1 = 47.2; CX = X/2
TIER = ((27.5, 50.9), (18.5, 54.8), (9.8, 59.8))                          # half width along x and top of each step


def win(w, c, h, lo, hi, d=0.):
    sc.glass(w, c-h, c+h, lo, hi, d-.2, 0, (c-h-.9, lo-1.), float(sc.rng.choice([0, .15, .3, .5])), None); [w.box(c+g*h/3-.035, c+g*h/3+.035, lo, hi, d-.2, d-.12, FR, 'flr', dens=.25) for g in (-1, 1)]; w.box(c-h, c+h, lo-.12, lo, d-.04, d+.07, SB, 'flrtb', **K)


def rows(w, a, b, C, z0, n, h=1.25):
    for k in range(n): z = z0+k*F; cells(w, a, b, z, z+F, S, [(c, h, z+1.15, z+2.95, 0) for c in C], 0, .24); [win(w, c, h, z+1.15, z+2.95) for c in C]


def base(w, L, C, e, skip=()):
    """Two storeys: dark glass, a medallion panel, a window above; stone piers between."""
    it = [(c, e/2-.6, .3, 6.9, 0) for c in C if c not in skip]; m = skip[0] if skip else None
    for u0, u1 in (((0, m-4.), (m+4., L)) if skip else ((0, L),)): cells(w, u0, u1, -.8, Z0, S, [i for i in it if u0 < i[0] < u1], 0, .5)
    if skip: cells(w, m-4., m+4., -.8, Z0, S, [(m, 2.6, 0., 4.6, 1)], 0, .7)
    for c, h, *_ in it:
        lights(w, c-h, c+h, .3, 3.1, -.4, FR, None, 2, None, 2., .09); w.face(c-h, c+h, 3.1, 4.85, -.3, PN, **K); lights(w, c-h, c+h, 4.85, 6.9, -.35, FR, None, 3, None, 1.5, .07)
        for r, d, m in ((.62, .1, SB), (.42, .16, PN)): q = [(c+r*math.cos(t*math.pi/6), 3.98+r*math.sin(t*math.pi/6)) for t in range(12)]; [s_quad(w, [(c, 3.98), q[i], q[(i+1) % 12]], -.3+d, m) for i in range(12)]
    for c in skip: w.face(c-2.65, c+2.65, -.8, 7.3, -.68, FR, **K); lights(w, c-2.6, c+2.6, 0., 7.2, -.5, FR, None, 4, .43, 2., .1)
    w.box(-.12, L+.12, Z0-.55, Z0-.05, 0, .22, SB, 'flrtb', **K); w.box(-.08, L+.08, -.8, .55, 0, .08, SB, 'flrt', **K); n = len(C)
    for i in range(n+1):
        u = C[0]-e/2+i*e
        if not any(abs(u-c) < 2.7 for c in skip): w.box(max(0, u-.38), min(L, u+.38), .55, Z0-.55, 0, .1, SB, 'flr', **K)


def s_quad(w, t, d, m): w.s.quad([w.pt(*p, d) for p in (t[0], t[1], t[2], t[2])], m, **K)


def cap(w, a, b, z): w.box(a, b, z-.5, z, -.45, .16, SB, 'flrtb', **K)


def long(s, a, b, seed):
    w = edge(s, a, b, seed); L = X; H = 4.; e = (L/2-H-.5)/7; Cl = [.5+(i+.5)*e for i in range(7)]; C = Cl+[L-c for c in Cl[::-1]]
    base(w, L, Cl+[L/2]+[L-c for c in Cl[::-1]], e, (L/2,))
    rows(w, 0, L/2-H, Cl, Z0, 10); rows(w, L/2+H, L, [L-c for c in Cl[::-1]], Z0, 10); z1 = Z0+10*F
    for u0, u1 in ((0, L/2-H), (L/2+H, L)): w.face(u0, u1, z1, T1, 0, S, **Q)
    for k, (hw, z) in enumerate(TIER):
        z0 = T1 if k == 0 else TIER[k-1][1]; c0 = L/2-hw
        for u0, u1, cc in ((c0, L/2-H, [c for c in Cl if c-1.5 > c0]), (L/2+H, L-c0, [L-c for c in Cl[::-1] if c-1.5 > c0])):
            if k < 2: h = z-z0; cells(w, u0, u1, z0, z, S, [(c, 1.25, z0+.7, z0+2.4, 0) for c in cc], 0, .24); [win(w, c, 1.25, z0+.7, z0+2.4) for c in cc]
            else: w.face(u0, u1, z0, z, 0, S, **Q)
        cap(w, c0, L/2-H, z) if k < 2 else cap(w, c0, L-c0, z); k < 2 and cap(w, L/2+H, L-c0, z)
    cap(w, 0, L/2-TIER[0][0], T1); cap(w, L/2+TIER[0][0], L, T1)
    # centre bay: a tall strip with dark panels between the floors, narrow windows beside it and a round head on top
    m = L/2; zt = 54.4; cells(w, m-2., m+2., Z0, TIER[2][1], S, [(m, 1.55, Z0+.9, zt, 1)], 0, .3); [cells(w, *sorted((m+g*2., m+g*H)), Z0, TIER[2][1], S, [(m+g*2.75, .42, Z0+.9, 50., 0)], 0, .3) for g in (-1, 1)]; sc.glass(w, m-1.55, m+1.55, Z0+.9, zt+1.55, -.28, 0, (m-2.5, Z0), .1, None)
    for g in (-1, 1): sc.glass(w, m+g*2.75-.42, m+g*2.75+.42, Z0+.9, 50., -.28, 0, (m+g*2.75-1, Z0), .1, None); [w.box(m+g*2.75-.42, m+g*2.75+.42, Z0+k*F-.6, Z0+k*F+.9, -.28, -.2, SL, 'ftb', dens=.3) for k in range(1, 11)]
    [w.box(m-1.55, m+1.55, Z0+k*F-.75, Z0+k*F+.95, -.28, -.16, SL, 'ftb', dens=.3) for k in range(1, 11)]; [w.box(m+g*.52-.04, m+g*.52+.04, Z0+.9, zt+1.3, -.28, -.14, FR, 'flr', dens=.25) for g in (-1, 1)]; w.box(m-1.55, m+1.55, zt-.08, zt+.08, -.28, -.12, FR, 'ftb', dens=.25)


def short(s, a, b, seed):
    w = edge(s, a, b, seed); L = Y; e = (L-1.)/8; C = [.5+(i+.5)*e for i in range(8)]; base(w, L, C, e); rows(w, 0, L, C, Z0, 10); w.face(0, L, Z0+10*F, T1, 0, S, **Q); cap(w, 0, L, T1)
    for k, (hw, z) in enumerate(TIER):                                    # the ends of the steps, set back from this side
        z0 = T1 if k == 0 else TIER[k-1][1]; d = -(X/2-hw)
        if k < 2: cells(w, 0, L, z0, z, S, [(c, 1.25, z0+.7, z0+2.4, 0) for c in C], d, .24); [win(w, c, 1.25, z0+.7, z0+2.4, d) for c in C]
        else: w.face(0, L, z0, z, d, S, **Q)
        w.face(0, L, z0-.3, z0, d, S, **K); w.box(0, L, z-.5, z, d-.45, d+.16, SB, 'ftb', **K)


def build(s):
    long(s, O[0], O[1], 1); short(s, O[1], O[2], 2); long(s, O[2], O[3], 3); short(s, O[3], O[0], 4)
    z = T1; half = X/2
    for hw, t in TIER+((0, 0),):                                          # flat roofs of each step
        for g in ((0,) if hw == 0 else (-1, 1)):
            a, b = (CX-half, CX+half) if g == 0 else sorted((CX+g*half, CX+g*hw)); s.quad([(a, 0, z-.25), (b, 0, z-.25), (b, Y, z-.25), (a, Y, z-.25)], 'roof', dens=.4)
        half, z = hw, t


SITE = dict(id='osm-way-108356301', name='Clinton Square', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=75,
            solids=[(T1, O)]+[(z, [(CX-h, 0), (CX+h, 0), (CX+h, Y), (CX-h, Y)]) for h, z in TIER])
