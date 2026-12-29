"""Blue Cross Arena at the War Memorial, 1 War Memorial Square: the 1955 hall inside the 1998 glass lobby, brick towers and cream drum.

Exchange Boulevard, Broad Street and the river side follow photographs (looked at only). Outline: OpenStreetMap; heights: LiDAR. The lobby banners carry the names of
the armed services as in the photographs, without their emblems, and the sponsor's logo is left out. The Court Street side and the drum's plan behind the lobby are
estimates; so are the window places on the long brick walls.
"""
import math
import numpy as np
import scene as sc
from scene import Wall
from downtown import K
from towers import edge, curtain
from deco import prism
from fitzhugh import flat_roof
from village import frame_of, walk, cut, lights

P0, P1 = (-1262.712, 188.638), (-1253.753, 155.464); BASE = 4.96; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
BR, CR, CL, DK, ST, CO, WH, RED, SKY, NAVY, BK = ('arena_'+n for n in ('brick', 'cream', 'creamline', 'dark', 'steel', 'column', 'white', 'red', 'sky', 'navy', 'black'))
O = [(0, 0), (34.36, 0), (34.55, -7.15), (128.35, -7.08), (128.28, 25.29), (130.7, 25.31), (130.62, 57.26), (128.21, 57.24), (128.13, 87.26), (34.19, 86.54), (34.29, 80.16), (17.56, 79.45)]
M = [(0, 0), (34.36, 0), (49, 0), (49, -1), (128.3, -1), (128.28, 25.29), (130.7, 25.31), (130.62, 57.26), (128.21, 57.24), (128.13, 87.26), (34.19, 86.54), (34.29, 80.16), (17.56, 79.45)]
F = 1.12; GT = 16.6; TT = 23.5; DR = 23.0
TW, TE = [(34.5, -7.15), (49, -7.15), (49, 7), (34.5, 7)], [(34.2, 73), (48.6, 73), (48.6, 86.7), (34.2, 86.7)]
DRUM = [(27, 1), (20, 9), (15.8, 20), (14.6, 32), (15.6, 46), (18.6, 60), (23, 71), (30, 78), (52, 82), (95, 80), (108, 75), (115, 65), (118, 52), (118, 30), (113, 12), (104, 3), (60, 1.5)]
WORDS = dict(MARINES=('MARINE CORPS', RED), MERCHANT=('MERCHANT MARINE', SKY), COAST=('COAST GUARD', NAVY), AIR=('AIR FORCE', SKY), NAVY=('NAVY', SKY), ARMY=('ARMY', SKY))


def lobby(s, w, l, ground, banners, tag, skip=None):
    """Tall glass wall: rooms behind it, pale columns, banners, and a thin metal bar about every 0.9 m."""
    n = round(l/4.3); e = l/n; Z = [F, 6.3, 11.45, GT-.12]; d = -.14
    for i in range(n):
        a, b = i*e, (i+1)*e; lo = max(F-.3, min(ground(a), ground(b))+.25)
        for z0, z1 in zip(Z, Z[1:]):
            if z1 > lo: sc.glass(w, a, b, max(z0, lo), z1, d, 2, (a, z0), None, bool(sc.rng.random() < .55))
        w.face(a+.35, a+1.05, lo, GT-.5, d+.004, CO, dens=.3)
        if banners[i % len(banners)]:
            k = banners[i % len(banners)]; word, c = WORDS[k]; x = a+2.1; w.face(x-.55, x+.55, 6.1, 14.1, d+.008, c, dens=.3); w.sign(f'b{k.lower()}', x, 10.1, d+.014, .85, 7.2)
        w.box(a-.03, a+.03, lo, GT, d, .02, DK, 'flr', dens=.2)
    y = GT-.12
    while y > F+.2:
        if y > ground(0)+.3 or y > ground(l)+.3:
            a, b = (0, l)
            if min(ground(0), ground(l))+.3 < y < max(ground(0), ground(l))+.3: t = (y-.3-ground(0))/(ground(l)-ground(0)); a, b = (0, l*t) if ground(0) < ground(l) else (l*t, l)
            w.box(a, b, y-.035, y+.035, d, .07, ST, 'ftb', dens=.3)
        y -= .92
    w.box(0, l, GT-.12, GT+.14, -.4, .09, ST, 'flrtb', dens=.2); [w.box(p, q, ground(p)+.3, GT, d-.4, .04, DK, 'flr', dens=.2) for p, q in ((-.02, .2), (l-.2, l+.02))]
    for i in range(n): a, b = i*e, (i+1)*e; g0, g1 = ground(a), ground(b); s.quad([w.pt(a, g0-1, .02), w.pt(b, g1-1, .02), w.pt(b, g1+.42, .02), w.pt(a, g0+.42, .02)], 'stucco', dens=.15); s.quad([w.pt(a, g0+.42, .02), w.pt(b, g1+.42, .02), w.pt(b, g1+.42, d), w.pt(a, g0+.42, d)], 'stucco', dens=.2)


def louvers(w, a, b, z0, z1, d=-.12):
    w.box(a, b, z0, z1, d-.1, d, BK, 'f', **K); y = z0+.12
    while y < z1: w.box(a, b, y, y+.07, d, d+.1, DK, 'ftb', dens=.35); y += .24


def tower(s, T, z1, street, sign, west):
    """Brick tower with the name on the side towards Broad Street."""
    for i in range(4):
        a, b = T[i], T[(i+1) % 4]; w = edge(s, a, b, 90+20*i); l = math.dist(a, b); ops = []
        if i == street:
            c = l/2; ops = [(c-1.7, c+1.7, 15.2, 18.6), (l-5.2 if west else 1.5, l-1.5 if west else 5.2, 5.9, 9.6)]+[(x, x+1.5, F-.05, 4.3) for x in ((.9, l-4.2, l-2.2) if west else (1.6, 3.7, l-3.2))]
        cut(w, 0, l, -2, z1, ops, BR, .35)
        if ops:
            lights(w, *ops[0], -.25, DK, n=3, split=None); a_, b_, lo, hi = ops[1]                    # upper window, glass box, doors
            w.box(a_-.1, b_+.1, lo-.15, lo, 0, 1.15, DK, 'flrtb', **K); w.box(a_-.1, b_+.1, hi, hi+.15, 0, 1.15, DK, 'flrtb', **K); lights(w, a_, b_, lo, hi, 1.1, DK, n=3, split=.5)
            for u, r in ((a_, False), (b_, True)):
                q = [w.pt(u, lo, 0), w.pt(u, lo, 1.1), w.pt(u, hi, 1.1), w.pt(u, hi, 0)]; q = q if r is False else [q[1], q[0], q[3], q[2]]; q = q[::-1] if False else q; v = Wall(s, q[0], q[1]-q[0]); v = Wall(s, w.pt(u, 0, 1.1) if r else w.pt(u, 0, 0), -w.n if r else w.n); lights(v, 0, 1.1, lo, hi, 0, DK, n=1, split=.5)
            for q in ops[2:]: w.box(q[0], q[1], q[2], q[3], -.4, -.3, DK, 'f', **K); lights(w, q[0], q[1], q[2], q[3], -.2, DK, n=1, split=.7)
        w.box(0, l, z1, z1+.16, -.35, .06, DK, 'flrtb', **K)
    flat_roof(s, T, z1-.2); a, b = T[3 if west else 3], T[0]; w = edge(s, a, b, 70); l = math.dist(a, b)
    if west: u = l-3.6; louvers(w, l-7.9, l-7.1, F, TT-.6, .0); w.sign(sign, u, 19.4, .16, 5.2, 2.7); bars = u
    else: u = 3.7; louvers(w, 7.2, 8.0, F, TT-.6, .0); w.sign(sign, u, 19.4, .16, 5.2, 2.7)
    for z in (17.7, 21.1): w.box(u-2.4, u+2.4, z, z+.12, .06, .16, WH, 'flrtb', dens=.2)


def long_wall(s, a, b, ops, uo, low=8.4):
    """Brick below, dark louvres, a ribbon of glass, metal edge."""
    w = edge(s, a, b, uo); l = math.dist(a, b); cut(w, 0, l, -7 if uo == 600 else -2, low, ops, BR, .3)
    for q in ops: lights(w, *q, -.2, DK, n=max(1, round((q[1]-q[0])/1.3)), split=.7)
    louvers(w, 0, l, low, 11.5); n = round(l/2.3); curtain(w, 0, l, [(11.5, 13.4, 6), (13.4, 15.3, 6)], n, -.1, .05, DK, .1); w.box(0, l, 15.3, GT, -.2, .05, ST, 'flrtb', **K); w.box(0, l, 11.42, 11.55, -.1, .1, ST, 'ftb', **K); return w


def entrance(s, w):
    """Six pairs of doors in a low glass box under a white folded canopy."""
    a, b, d, z0, z1 = 12.4, 32.2, 3.2, F, 4.85; g = lambda u: F; n = 6; e = (b-2.4-a-1.2)/n; w.box(a, b, z1, z1+.55, 0, d+.15, DK, 'flrtb', **K); s.quad([w.pt(a, F+.02, d), w.pt(b, F+.02, d), w.pt(b, F+.02, 0), w.pt(a, F+.02, 0)], 'stucco', **K)
    v = Wall(s, w.pt(a, 0, 0), w.n); lights(v, 0, d, z0-.05, z1, 0, DK, n=2, split=.65); v = Wall(s, w.pt(b, 0, d), -w.n); lights(v, 0, d, z0-.05, z1, 0, DK, n=2, split=.65)
    f = Wall(s, w.pt(0, 0, d), w.u); lights(f, a, a+1.2, z0-.05, z1, 0, DK, n=1, split=.65); lights(f, b-2.4, b, z0-.05, z1, 0, DK, n=2, split=.65)
    for i in range(n):
        l = a+1.2+i*e; r = l+e; h = 3.55; lights(f, l, r, h, z1, 0, DK, n=2, split=None); f.box(l, l+.18, z0-.1, z1, -.1, .1, DK, 'flr', dens=.15); f.box(r-.18, r, z0-.1, z1, -.1, .1, DK, 'flr', dens=.15); c = (l+r)/2; f.box(l+.18, c-.95, z0-.1, h, -.05, .02, DK, 'f', dens=.2); f.box(c+.95, r-.18, z0-.1, h, -.05, .02, DK, 'f', dens=.2)
        for p, q in ((c-.95, c), (c, c+.95)): sc.sash(f, p, q, z0-.04, h, .0, (p-1, z0), False, 0., True, .12, DK, 2); x = q-.2 if p < c-.1 else p+.16; f.box(x, x+.04, 2.0, 2.5, 0, .07, 'steel', 'flrtb', dens=.2)
    p, q = a+2.2, b-.2; m = 7; D = 7.2; zo, zi = 5.75, 4.75                           # canopy rises towards the street, ribs taper to a point
    s.quad([w.pt(p, zo+.14, D), w.pt(q, zo+.14, D), w.pt(q, zi+.7, d), w.pt(p, zi+.7, d)], WH, **K); s.quad([w.pt(p, zi, d), w.pt(q, zi, d), w.pt(q, zo, D), w.pt(p, zo, D)], WH, dens=.1); w.box(p, q, zo, zo+.16, D-.02, D, WH, 'f', **K)
    for i in range(m):
        u = p+.1+(q-p-.2)*i/(m-1)
        for g_ in (-1, 1): x = u+g_*.09; t = [w.pt(x, zi-1.15, d+.1), w.pt(x, zo, D-.1), w.pt(x, zi+.02, d+.1)]; s.quad([t[1], t[0], t[2], t[2]] if g_ > 0 else [t[0], t[1], t[2], t[2]], WH, dens=.15)
        s.quad([w.pt(u-.09, zi-1.15, d+.1), w.pt(u+.09, zi-1.15, d+.1), w.pt(u+.09, zo, D-.1), w.pt(u-.09, zo, D-.1)], WH, dens=.15)
    for u, r in ((p, False), (q, True)): t = [w.pt(u, zi, d), w.pt(u, zo, D), w.pt(u, zo+.14, D), w.pt(u, zi+.7, d)]; s.quad(t if r is False else [t[1], t[0], t[3], t[2]], WH, dens=.15)
    w.sign('address', (p+q)/2, zo+.52, D-.05, 15.5, .62)


def drum(s):
    h = lambda p: DR if p[0] < 55 else 20.2; n = len(DRUM)
    for i in range(n):
        a, b = DRUM[i][:2], DRUM[(i+1) % n][:2]; a, b = (a, b); l = math.dist(a, b); w = edge(s, b, a, 700+i*9); ha, hb = h(b), h(a); w.s.quad([w.pt(0, GT-2, 0), w.pt(l, GT-2, 0), w.pt(l, hb, 0), w.pt(0, ha, 0)], CR, uv=[(0, 0), (l, 0), (l, hb-GT), (0, ha-GT)], dens=.12); y = GT-1.
        while y < min(ha, hb)-.1: w.box(0, l, y, y+.09, 0, .045, CL, 'fb', dens=.4); y += .42
        s.quad([w.pt(0, ha, .1), w.pt(l, hb, .1), w.pt(l, hb, -.5), w.pt(0, ha, -.5)], CR, dens=.3); s.quad([w.pt(0, ha-.25, .1), w.pt(l, hb-.25, .1), w.pt(l, hb, .1), w.pt(0, ha, .1)], CR, dens=.3); w.box(-.05, .05, GT-1, min(ha, hb), 0, .07, CL, 'flr', dens=.3)
        s.quad([w.pt(l, hb-1.6, -.5), w.pt(0, ha-1.6, -.5), w.pt(0, ha, -.5), w.pt(l, hb, -.5)], 'stucco', dens=.4)
    north = [p for p in DRUM if p[0] < 55]; i = DRUM.index((52, 82)); A = DRUM[:i+1]+[(56, 81.6), (56, 1.6)]; B = [(56, 1.6), (56, 81.6)]+DRUM[i+1:]; flat_roof(s, A[::-1], DR-.5); flat_roof(s, B[::-1], 19.7); w = edge(s, (56, 81.6), (56, 1.6)); u = edge(s, (56, 1.6), (56, 81.6)); u.face(0, 80, 19.7, DR-.5, 0, CR, **K)
    for x, y, a, b, c in ((66, 20, 6, 4, 2.2), (66, 56, 6, 4, 2.2), (88, 36, 9, 6, 2.6), (30, 34, 5, 5, 1.6)): prism(s, [(x, y), (x+a, y), (x+a, y+b), (x, y+b)], 19.6 if x > 56 else DR-.6, (19.7 if x > 56 else DR-.5)+c, 'panel', .3, 'steel')


def build(s):
    w = edge(s, O[0], O[1], 0); lobby(s, w, 34.36, lambda u: F-.35, ['MARINES', None, 'MERCHANT', 'COAST', 'AIR', 'NAVY', 'MARINES', 'ARMY'], 'w'); entrance(s, w)
    a, b = O[-1], O[0]; l = math.dist(a, b); gn = lambda u: 4.35+(1.45-4.35)*max(0., (u-12)/(l-12))**1.1; w = edge(s, a, b, 200); lobby(s, w, l, gn, [None, 'COAST', None, 'ARMY', 'MARINES', 'AIR', None, 'NAVY', 'MERCHANT', None, 'COAST', 'AIR', 'NAVY', 'MARINES'], 'n')
    a, b = O[9], O[10]; w = edge(s, O[10], O[11], 300); lobby(s, w, math.dist(O[10], O[11]), lambda u: .9, [None, 'ARMY', None, 'NAVY'], 'e')
    tower(s, TW, TT, 0, 'name', True); tower(s, TE, TT, 2, 'river', False); drum(s); flat_roof(s, M, GT-.15)
    # Exchange Boulevard south of the tower, with the lower dark-roofed addition
    long_wall(s, (49, -1), (128.3, -1), [(x, x+2.6, F-.2, 4.4) for x in (1.2, 4.6)], 400); A = [(58.5, -7.1), (128.3, -7.08), (128.3, -1), (58.5, -1)]; w = edge(s, A[0], A[1], 500); l = math.dist(A[0], A[1]); ops = [(x, x+2.4, 1.15, 4.0) for x in np.arange(12.5, l-3, 4.25)]
    cut(w, 0, l, -2, 4.6, ops+[(1.2, 9.8, .75, 4.0)], BR, .3); [lights(w, *q, -.2, DK, n=2, split=.72) for q in ops]; lights(w, 1.2, 9.8, 3.1, 4.0, -.3, DK, n=6, split=None); [lights(w, x, x+2.15, .72, 3.1, -.3, DK, n=2, split=None) for x in (1.2, 3.35, 5.5, 7.65)]
    w.box(-1.5, 12, 4.6, 5.2, -.2, 2.6, BK, 'flrtb', **K); curtain(w, 0, l, [(4.95, 6.6, 6)], round(l/2.2), -.05, .05, DK, .3); w.box(0, l, 4.6, 4.95, -.2, .06, DK, 'fb', **K); w.box(0, l, 6.6, 7.7, -.2, .08, ST, 'flrtb', **K); [w.face(0, l, y, y+.02, .084, DK, dens=.4) for y in (6.95, 7.3)]; flat_roof(s, A, 7.5); v = edge(s, A[3], A[0], 560); v.face(0, 6.1, -2, 4.6, 0, BR, **K); v.box(0, 6.1, 4.6, 7.7, -.2, .06, ST, 'f', **K)
    for i, x in enumerate((55., 57.2, 59.4)): g = G(x, -10.5); sc.tube(s, [(x, -10.5, g-.3), (x, -10.5, g+8.5)], .07, WH, 7, .045)       # flagpoles
    # river side
    long_wall(s, (128.13, 87.26), (48.6, 86.66), [(x, x+1.5, .95, 3.6) for x in (6, 9.4, 12.8, 20, 23.4, 26.8, 40, 43.4, 50.2, 53.6, 64, 67.4)]+[(33., 38., .8, 3.7), (57., 60.2, .8, 3.7)], 600); w = edge(s, (128.13, 87.26), (48.6, 86.66), 640)
    for a_, b_ in ((44.8, 51.5),): w.box(a_, b_, 4.5, 4.65, 0, 1.3, DK, 'flrtb', **K); w.box(a_, b_, 7.2, 7.35, 0, 1.3, DK, 'flrtb', **K); lights(w, a_, b_, 4.65, 7.2, 1.25, DK, n=5, split=.5); [w.side(u, 4.65, 7.2, 0, 1.25, DK, r, **K) for u, r in ((a_, False), (b_, True))]
    # Court Street end: brick, with the old stage block above
    for i in (4, 5, 6, 7): a, b = M[i], M[i+1]; w = edge(s, a, b, 800+40*i); l = math.dist(a, b); tall = i in (5, 6); ops = [(x, x+3.4, .35, 4.2) for x in ((5, 13, 21) if i == 4 else (6, 14, 22))] if i in (4, 7) and l > 20 else []; cut(w, 0, l, -2, GT, ops, BR, .3); [w.box(q[0], q[1], q[2], q[3], -.25, -.15, ST, 'f', **K) for q in ops]; w.box(0, l, GT, GT+.12, -.3, .06, DK, 'flrtb', **K)
    S = [(118.5, 25.3), (130.7, 25.31), (130.62, 57.26), (118.5, 57.2)]
    for i in range(4): a, b = S[i], S[(i+1) % 4]; w = edge(s, a, b, 1000+30*i); l = math.dist(a, b); w.face(0, l, GT-.2, 28., 0, CR, **K); [w.box(0, l, y, y+.09, 0, .045, CL, 'fb', dens=.5) for y in np.arange(GT+.4, 27.8, .84)]; w.box(0, l, 28., 28.15, -.3, .06, DK, 'flrtb', **K)
    flat_roof(s, S, 27.8)
    # screen on the plaza corner
    c = np.array([4.6, -11.6]); u = np.array([.74, -.67]); g = G(*c); w = Wall(s, (*(c-u*1.9), 0), (*u, 0)); w.box(-.6, 4.4, g-.4, g+.75, -.6, .6, BR, 'flrtb', **K); [w.box(x, x+.3, g+.7, g+2.7, -.15, .15, BK, 'flrb', **K) for x in (.7, 2.8)]
    w.box(0, 3.8, g+2.6, g+7.2, -.35, .35, BK, 'flrtb', **K); v = Wall(s, w.pt(3.8, 0, 0), -w.u); v.box(0, 3.8, g+2.6, g+7.2, -.35, .35, BK, 'f', **K); w.sign('screen', 1.9, g+4.9, .365, 3.4, 4.2)


PAVE = 1
TINT = {BR: '9a4f38', CR: 'c6b690', CL: 'a99a76', DK: '35383a', ST: '6f7674', CO: 'a9bbb2', WH: 'd8d8d2', RED: '9d2f35', SKY: '5f93ab', NAVY: '27335f', BK: '19191b'}
PAINT = {BR: ('pale', [.98, .30, .17], .85, .45)}
ROUGH = {CR: .55, DK: .5, ST: .5, CO: .6, WH: .5, BK: .5}
_c = np.array([4.6, -11.6])
SITE = dict(id='osm-way-108282606', name='Blue Cross Arena at the War Memorial', origin=P0, deg=DEG, base=BASE, build=build, seed=1955,
            solids=[(GT, M), (TT, TW), (7.6, [(58.5, -7.1), (128.3, -7.08), (128.3, -1), (58.5, -1)]), (5.3, [(12.4, -3.2), (32.2, -3.2), (32.2, 0), (12.4, 0)]), (g_top := G(*_c)+7.2, [(3., -10.9), (3.6, -11.7), (6.2, -12.9), (6.4, -12.2), (3.7, -10.3)])],
            forecourt=[(-7, -1.5), (-19, -10), (-14, -17), (10, -21.5), (30, -17), (58, -16), (128, -16), (128, -7), (58.4, -7), (58.4, -.9), (49, -.9), (49, -7.1), (34.5, -7.1), (34.4, .1), (0, .1)], clear=[[(-6, -13), (4, -20), (33, -17), (33, 0), (0, 0)]])
