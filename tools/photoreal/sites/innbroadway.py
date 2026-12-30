"""The Inn on Broadway, 26 Broadway (1929, Leon Stern): the former University Club, Georgian brick with stone pilasters over a stone ground floor.

Outline: OSM way 127291684 (ODbL). Height: USGS LiDAR. Front and north side read by eye off a photograph on Wikimedia Commons and a night photograph at Visit Rochester; no photo pixels are used.
The south and east walls are estimates.
Building frame: origin at the north end of the front, x south along Broadway, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K, dentils
from midtown import local
from towers import edge
from civic import cells, curve, hood, light, Q
from fitzhugh import flat_roof
from village import lights, frame_of

P = [(-309.018, 344.666), (-319.691, 320.197), (-295.792, 309.838), (-285.119, 334.319)]; O = local(P, P[0], P[1]); BASE = 9.45
B, ST, WH, IR, DR, GY = ('innbroadway_'+n for n in ('brick', 'stone', 'white', 'iron', 'door', 'pier'))
TINT = {B: '7d4436', ST: 'a99c86', WH: 'cfcdc4', IR: '17181a', DR: '1c1d20', GY: '9a9890'}
PAINT = {B: ('common', 4.3, .92, .7), ST: ('pale', [1.09, 1.0, .85], .88, 1), GY: ('pale', [.98, .98, .94], .85, .7)}
ROUGH = {WH: .5, IR: .5, DR: .35}
L = O[1][0]; D = math.dist(P[1], P[2]); G = -.6; FL, Z2, ZE, ZA, ZP, TOP = 1.35, 6.6, 15.6, 17.1, 19.05, 20.4
PX = [.42]; [PX.append(PX[-1]+v) for v in (4.3, 4.3, 2.35, 4., 2.35, 4.3, 4.3)]; CS = [(a+b)/2 for a, b in zip(PX, PX[1:])]; ARC, REC, M = (0, 1, 3, 5, 6), (2, 4), CS[3]


def sash(w, c, h, lo, hi, cols=3, d=-.2):
    sc.sash(w, c-h, c+h, lo, hi, d, (c-1.4, lo-.8), True, float(sc.rng.choice([0., .2, .4])), None, .06, WH); [w.box(c-h+2*h*i/cols-.011, c-h+2*h*i/cols+.011, lo+.05, hi-.05, d+.03, d+.045, WH, 'f', dens=.1) for i in range(1, cols)]; [w.box(c-h+.05, c+h-.05, z-.011, z+.011, d+.03, d+.045, WH, 'f', dens=.1) for z in [lo+(hi-lo)*i/4 for i in (1, 3)]]
    w.box(c-h-.1, c+h+.1, lo-.14, lo, 0, .1, ST, 'flrtb', dens=.15)


def tall(w, c, h, lo, zs, d=-.24):
    """Round-headed window: many small panes and a fan above, with an iron guard at the foot."""
    sc.glass(w, c-h, c+h, lo, zs+h, d, 0, (c-h-.8, lo-.5), .25, None); hood(w, curve(c, zs, h-.09), curve(c, zs, h), d+.08, d, WH, False); [w.box(a, b, lo, zs, d, d+.08, WH, 'flr', dens=.12) for a, b in ((c-h, c-h+.09), (c+h-.09, c+h))]
    [w.box(c-h, c+h, z-.02, z+.02, d, d+.05, WH, 'ftb', dens=.12) for z in np.linspace(lo, zs, 7)]; [w.box(u-.014, u+.014, lo, zs, d, d+.045, WH, 'flr', dens=.12) for u in np.linspace(c-h, c+h, 6)[1:-1]]; [tube(w.s, [w.pt(c+.3*h*math.cos(t), zs+.3*h*math.sin(t), d+.03), w.pt(c+h*.95*math.cos(t), zs+h*.95*math.sin(t), d+.03)], .014, WH, 4) for t in [math.pi*k/6 for k in range(1, 6)]]
    hood(w, curve(c, zs, h), curve(c, zs, h+.2), .04, 0, B); w.box(c-.14, c+.14, zs+h+.02, zs+h+.5, 0, .12, ST, 'flrtb', **K); [w.box(c+g*(h+.24)-.2, c+g*(h+.24)+.2, zs-.1, zs+.16, 0, .06, ST, 'flrtb', dens=.15) for g in (-1, 1)]
    guard(w, c-h, c+h, lo, .02)


def guard(w, a, b, z, d, h=.95):
    [w.box(a, b, y, y+.04, d, d+.035, IR, 'flrtb', dens=.12) for y in (z+.05, z+h)]; n = int((b-a)/.13); [w.box(a+(b-a)*i/n-.008, a+(b-a)*i/n+.008, z, z+h, d+.005, d+.025, IR, 'flr', dens=.12) for i in range(n+1)]


def pilaster(w, u, h=.42):
    w.box(u-h-.06, u+h+.06, Z2, Z2+.4, 0, .24, ST, 'flrt', **K); w.box(u-h, u+h, Z2+.4, ZE-.55, 0, .17, ST, 'flr', **Q); w.box(u-h-.04, u+h+.04, ZE-.6, ZE-.5, 0, .22, ST, 'flrtb', **K); w.box(u-h-.12, u+h+.12, ZE-.14, ZE, 0, .3, ST, 'flrtb', **K); w.box(u-h, u+h, ZE-.5, ZE-.14, 0, .2, ST, 'flr', **K)
    for g in (-1, 1): sc.disc(w, u+g*(h+.02), ZE-.32, .19, .27, ST, n=12); sc.ring(w, u+g*(h+.02), ZE-.32, .11, .19, .3, .2, ST, n=12)


def entablature(w, l, m0, m1):
    w.box(-.0, l, ZE, ZE+.62, 0, .14, ST, 'fb', **K); w.extrude(0, l, [(.14, ZE+.62), (.22, ZE+.66), (.26, ZE+.9), (.74, ZE+1.02), (.8, ZE+1.36), (0, ZA)], ST, m0, m1, **K); dentils(w, 0, l, ZE+.68, ZE+.88, .26, ST, .3)


def attic(w, l, cs, solid=()):
    cells(w, 0, l, ZA, ZP, B, [(c, .56, ZA+.42, ZA+1.78, 0) for c in cs], 0, .24); [sash(w, c, .56, ZA+.42, ZA+1.78) for c in cs]; w.box(-.02, l+.02, ZP, ZP+.2, -.3, .14, ST, 'flrtb', **K); w.box(-.02, l+.02, TOP-.2, TOP, -.4, .1, ST, 'flrtb', **K)


def parapet(w, l, runs):
    u = 0
    for a, b in runs+[(l, l)]:
        if a > u: w.box(u, a, ZP+.2, TOP-.2, -.36, .04, ST, 'flr', **K)
        n = int((b-a)/.32); [lathe(w.s, (*w.pt(a+(i+.5)*(b-a)/n, 0, -.16)[:2], ZP+.2), [(.06, 0), (.11, .25), (.045, .65), (.08, TOP-ZP-.4)], ST, 6) for i in range(n)]; u = b


def front(s):
    w = edge(s, O[0], O[1], 1); lo, hi = 2.75, 5.35; ops = [(c, .82 if i in ARC else .68, lo, hi, 0) for i, c in enumerate(CS) if i != 3]
    a, b = PX[3]+.15, PX[4]-.15; cells(w, 0, a, .5, Z2, ST, [o for o in ops if o[0] < M], 0, .3); cells(w, b, L, .5, Z2, ST, [o for o in ops if o[0] > M], 0, .3); cells(w, a, b, FL, Z2, ST, [(M, 1.15, FL+.02, 4.15, 1)], 0, .5); w.face(a, b, G, FL, 0, ST, **K); [w.box(p, q, G, .5, 0, .1, ST, 'flrt', **K) for p, q in ((0, a), (b, L))]; [sash(w, o[0], o[1], lo, hi, 4) for o in ops]; w.box(-.02, L+.02, Z2-.36, Z2, 0, .2, ST, 'flrtb', **K)
    # door, side lights and fan
    light(w, M, 4.15, 1.15, 1, -.4, WH); [tube(s, [w.pt(M+.3*math.cos(t), 4.15+.3*math.sin(t), -.38), w.pt(M+1.1*math.cos(t), 4.15+1.1*math.sin(t), -.38)], .018, WH, 4) for t in [math.pi*k/8 for k in range(1, 8)]]; w.box(M-1.15, M+1.15, 4.0, 4.2, -.5, -.3, WH, 'ftb', **K); w.face(M-.72, M+.72, FL, 4.0, -.42, DR, **K); [w.box(M+g*.36-.26, M+g*.36+.26, z0, z1, -.42, -.39, DR, 'flrtb', dens=.15) for g in (-1, 1) for z0, z1 in ((FL+.25, 2.4), (2.6, 3.7))]; w.box(M-.012, M+.012, FL, 4., -.42, -.4, IR, 'f', **K)
    [w.box(M+g*.79-.08, M+g*.79+.08, FL, 4.0, -.46, -.3, WH, 'flr', **K) for g in (-1, 1)]; [lights(w, p, q, FL+.5, 4.0, -.38, WH, WH, 1, None, 1., .05) for p, q in ((M-1.15, M-.87), (M+.87, M+1.15))]; [w.face(p, q, FL, FL+.5, -.4, WH, **K) for p, q in ((M-1.15, M-.87), (M+.87, M+1.15))]; hood(w, curve(M, 4.15, 1.17), curve(M, 4.15, 1.45), .1, 0, ST); [w.box(M+g*1.31-.14, M+g*1.31+.14, FL, 4.15, 0, .1, ST, 'flr', **K) for g in (-1, 1)]; [w.box(M+g*1.8-.1, M+g*1.8+.1, 3.3, 3.75, .08, .3, IR, 'flrtb', **K) for g in (-1, 1)]
    # brick floors between the pilasters
    f3 = (12.9, 14.75)
    for i, c in enumerate(CS):
        a, b = PX[i]+(0 if i else -.42), PX[i+1]+(0 if i < 6 else .42); a = max(a, 0); b = min(b, L)
        if i in ARC: cells(w, a, b, Z2, 12.2, B, [(c, .98, Z2+.1, 10.3, 1)], 0, .3); tall(w, c, .98, Z2+.1, 10.3)
        else: cells(w, a, b, Z2, 12.2, B, [(c, .62, Z2+.5, 9.8, 0)], 0, .24); sash(w, c, .62, Z2+.5, 9.8); w.box(c-.14, c+.14, 9.82, 10.25, 0, .1, ST, 'flrtb', dens=.15)
        h = .72 if i in ARC else .62; cells(w, a, b, 12.2, ZE, B, [(c, h, *f3, 0)], 0, .24); sash(w, c, h, *f3); w.box(c-.13, c+.13, f3[1]+.02, f3[1]+.38, 0, .08, ST, 'flrtb', dens=.15)
    [pilaster(w, u) for u in PX]; entablature(w, L, 1, 1); attic(w, L, CS); parapet(w, L, [(.8, 4.3), (5.4, 8.3), (9., 10.9), (L-10.9, L-9.), (L-8.3, L-5.4), (L-4.3, L-.8)])
    # balcony over the door
    a, b = PX[2]-.1, PX[5]+.1; w.box(a, b, Z2-.12, Z2+.1, 0, 1.15, ST, 'flrtb', **K); [w.box(u-.16, u+.16, Z2-.62, Z2-.12, 0, .8, ST, 'flrb', **K) for u in (a+.35, PX[3], PX[4], b-.35)]; guard(w, a+.04, b-.04, Z2+.1, 1.08, 1.0); [edge(s, *(p if g else p[::-1])).box(0, 1.08, z, z+.04, -.03, 0, IR, 'flrtb', **K) for g, p in ((0, (w.pt(a+.04, 0, 0)[:2], w.pt(a+.04, 0, 1.08)[:2])), (1, (w.pt(b-.04, 0, 0)[:2], w.pt(b-.04, 0, 1.08)[:2]))) for z in (Z2+.15, Z2+1.1)]
    for u, g in ((PX[3]-.2, -1), (PX[5]-.4, 1)): tube(s, [w.pt(u, 11.2, .25), w.pt(u+1.1, 15.4, 2.6)], .045, WH, 6)
    # raised terraces with brick walls either side of the steps
    for a, b, k in ((1.6, M-2.1, 'prime'), (M+2.1, L-.3, 'inn')):
        q = [w.pt(a, 0, 3.6)[:2], w.pt(b, 0, 3.6)[:2]]; f = edge(s, q[0], q[1], 30); l = b-a; f.face(0, l, G, 1.45, 0, B, **Q); n = 4; [f.box(i*l/n-.25+(.25 if i == 0 else 0)-(.25 if i == n else 0), i*l/n+.25+(.25 if i == 0 else 0)-(.25 if i == n else 0), G, 1.5, 0, .1, GY, 'flr', **K) for i in range(n+1)]; f.box(-.05, l+.05, 1.45, 1.6, -.35, .14, GY, 'flrtb', **K)
        e0, e1 = edge(s, w.pt(a, 0, 0)[:2], q[0], 31), edge(s, q[1], w.pt(b, 0, 0)[:2], 32); [(e.face(0, 3.6, G, 1.45, 0, B, **Q), e.box(0, 3.6, 1.45, 1.6, -.35, .04, GY, 'ftb', **K)) for e in (e0, e1)]; w.flat(a, b, .95, 0, 3.3, GY, True, **K)
        c = l*(.625 if k == 'prime' else .375); [f.s.quad([f.pt(c, .72, .13), f.pt(c+1.0*math.cos(p), .72+.5*math.sin(p), .13), f.pt(c+1.0*math.cos(q_), .72+.5*math.sin(q_), .13), f.pt(c+1.0*math.cos(q_), .72+.5*math.sin(q_), .13)], IR, **K) for p, q_ in [(2*math.pi*j/20, 2*math.pi*(j+1)/20) for j in range(20)]]; f.sign(k, c, .72, .15, 1.45, .26)
    [w.box(M-2.1, M+2.1, G, FL-.225*j, 0, 1.5+.34*j, GY, 'ft', dens=.2) for j in range(7, -1, -1)]


def side(s, a, b, seed, escape):
    w = edge(s, a, b, seed); l = math.dist(a, b); n = 5; cs = [2.7+i*(l-5.4)/(n-1) for i in range(n)]
    cells(w, 0, l, .5, Z2, ST, [(c, .7, 2.75, 5.2, 0) for c in cs], 0, .3); w.box(0, l, G, .5, 0, .1, ST, 'flrt', **K); [sash(w, c, .7, 2.75, 5.2, 4) for c in cs]; w.box(0, l, Z2-.36, Z2, 0, .2, ST, 'flrtb', **K); ar = [cs[0], cs[-1]]
    for c, p, q in zip(cs, [0]+[(x+y)/2 for x, y in zip(cs, cs[1:])], [(x+y)/2 for x, y in zip(cs, cs[1:])]+[l]):
        if c in ar: cells(w, p, q, Z2, 12.2, B, [(c, .9, Z2+.1, 10.2, 1)], 0, .3); tall(w, c, .9, Z2+.1, 10.2)
        else: cells(w, p, q, Z2, 12.2, B, [(c, .62, Z2+.8, 9.6, 0)], 0, .24); sash(w, c, .62, Z2+.8, 9.6)
        cells(w, p, q, 12.2, ZE, B, [(c, .62, 12.9, 14.75, 0)], 0, .24); sash(w, c, .62, 12.9, 14.75)
    [pilaster(w, u) for u in (.42, l-.42)]; entablature(w, l, 1, 1); attic(w, l, cs); parapet(w, l, [(1., 5.), (l-5., l-1.)])
    if escape:                                                       # iron fire escape
        x0, x1 = cs[1]-1.6, cs[2]+1.; zz = (Z2+.4, 12.4, ZA+.1)
        for i, z in enumerate(zz):
            w.box(x0, x1, z, z+.07, .1, 1.35, IR, 'flrtb', **K); guard(w, x0, x1, z+.07, 1.3, 1.0); [tube(s, [w.pt(u, z, .1), w.pt(u, z-1., .05)], .03, IR, 4) for u in (x0+.2, x1-.2)]; z1 = zz[i-1] if i else 2.6
            for k in range(int((z-z1)/.28)): t = (k+.5)*.28; u = x0+.6+t*.62; w.box(u-.14, u+.14, z1+t, z1+t+.03, .45, 1.1, IR, 'ftb', dens=.12)
            [tube(s, [w.pt(x0+.6, z1, d), w.pt(x0+.6+(z-z1)*.62, z, d)], .035, IR, 4) for d in (.45, 1.1)]; [tube(s, [w.pt(x0+.6, z1+.95, d), w.pt(x0+.6+(z-z1)*.62, z+.95, d)], .02, IR, 4) for d in (1.1,)]


def build(s):
    front(s); side(s, O[1], O[2], 40, False); side(s, O[3], O[0], 50, True); w = edge(s, O[2], O[3], 60); l = math.dist(O[2], O[3]); w.face(0, l, G, TOP-.1, 0, B, **Q); w.box(0, l, TOP-.3, TOP, -.3, .05, ST, 'flrtb', **K); [lights(w, c-.6, c+.6, z, z+1.8, .08, WH, None, 1, .5, 2., .06) for c in (3.4, 7.4, 11.4, 15.4, 19.4, 23.4) for z in (2.8, 8., 12.9, 17.4)]
    flat_roof(s, O, ZP+.1)
    for x in (6.2, L-6.2):
        r = [(x-1.0, .5), (x+1.0, .5), (x+1.0, 1.8), (x-1.0, 1.8)]
        for i in range(4): e = edge(s, r[i], r[(i+1) % 4], 70+i); d = math.dist(r[i], r[(i+1) % 4]); e.face(0, d, ZP, 23.2, 0, B, **Q); e.box(-.08, d+.08, 22.5, 22.75, 0, .08, ST, 'flrtb', **K); e.box(-.14, d+.14, 23.1, 23.45, -.3, .14, B, 'flrtb', **K)
        flat_roof(s, r, 23.3)


SITE = dict(id='osm-way-127291684', name='Inn on Broadway', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1929, solids=[(TOP, O), (1.9, [(1.6, -3.6), (M-2.1, -3.6), (M-2.1, 0), (1.6, 0)]), (1.9, [(M+2.1, -3.6), (L-.3, -3.6), (L-.3, 0), (M+2.1, 0)])])
