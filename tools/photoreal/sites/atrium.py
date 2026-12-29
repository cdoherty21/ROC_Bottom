"""Atrium Building, 140 East Main Street: grey stone frame with a tall round-topped glass bay over the door and a big blue mirror beside it.

The front follows two listing photographs (looked at only). Outline: OpenStreetMap; heights: LiDAR. The sloping glass roof is seen only at the edge of one of them,
so its size is an estimate from the LiDAR, like the rear. The small logo in the shop windows is given as plain lettering.
"""
import math
import numpy as np
import scene as sc
from scene import Wall
from downtown import K
from towers import edge, curtain
from deco import prism
from fitzhugh import flat_roof
from village import frame_of, walk, cut, lights, sash

P0, P1 = (-1001.629, 454.958), (-978.97, 461.266); BASE = 8.56; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE); _r = math.radians(DEG)
loc = lambda p: ((p[0]-P0[0])*math.cos(_r)+(p[1]-P0[1])*math.sin(_r), -(p[0]-P0[0])*math.sin(_r)+(p[1]-P0[1])*math.cos(_r))
ST, DK, GY, WH = 'atrium_stone', 'atrium_dark', 'atrium_grey', 'atrium_white'; BLUE = 20
L = 23.52; O = [(0, 0), (L, 0), loc((-992.037, 511.765)), loc((-1016.069, 505.288))]; F = G(6, -.6)+.02; z = lambda v: F+v; TOP = z(20.35)
A0, A1, B0, B1 = 1.62, 6.75, 8.25, 22.6                                             # glass bay over the door; the big mirror


def pane(s, q, uv, kind=BLUE): s.quad(q, 'glass', uv=uv, extra=(int(sc.rng.integers(0, 256)), kind, 0, 0), vv=[0, 0, 255, 255], dens=.3); s.X[-1][:, 2] = (0, 255, 255, 0)


def build(s):
    w = edge(s, O[0], O[1], 0); g = lambda u: G(u, -.6)+.02; shop = [(8.55, 12.55, z(1.0), z(3.15)), (13.85, 17.75, z(1.1), z(3.15)), (19.0, 22.45, z(1.2), z(3.15))]
    cut(w, 0, L, 0, TOP, [(A0, A1, F, z(18.9)), *shop], ST, .5)
    for u in (0, A1): e = A0 if u == 0 else B0; w.box(u, e, 0, z(20.65), 0, .32, ST, 'flrt', **K); w.box(u-.05 if u else u, e+.05, z(20.65), z(20.95), -.5, .4, DK, 'flrtb', **K); [w.face(u, e, y-.012, y+.012, .324, DK, dens=.4) for y in (z(4.1), z(7.6), z(11.1), z(14.6), z(18.1))]
    w.box(B1, L, 0, z(19.9), 0, .32, ST, 'flrt', **K); w.box(B0, B1, z(3.55), z(4.2), 0, .22, ST, 'flrtb', **K)
    # the round-topped bay
    lo, hi = z(4.15), z(18.8); curtain(w, A0, A1, [(lo+(hi-lo)*i/7, lo+(hi-lo)*(i+1)/7, BLUE) for i in range(7)], 4, -.12, .07, DK, 0); c, r = (A0+A1)/2, (A1-A0)/2; sp = z(19.35); w.box(A0, A1, hi, sp, -.3, .1, DK, 'ftb', **K); n = 6
    P = lambda t, k: (c-r*k*math.cos(t), sp+r*k*math.sin(t))
    for i in range(n):
        t0, t1 = math.pi*i/n, math.pi*(i+1)/n
        for k0, k1 in ((.001, .45), (.45, .97)): q = [P(t0, k0), P(t1, k0), P(t1, k1), P(t0, k1)]; pane(s, [w.pt(*x, 0.) for x in q], q)
        (u0, y0), (u1, y1) = P(t0, 1.), P(t1, 1.); back = -9.; s.quad([w.pt(u0, y0, .16), w.pt(u0, y0, back), w.pt(u1, y1, back), w.pt(u1, y1, .16)][::-1], DK, dens=.2)       # the vault runs back over the hall
        for a, b in (((c, sp), P(t0, 1.)),): d = np.array([b[1]-a[1], a[0]-b[0]]); d = d/max(1e-6, np.linalg.norm(d))*.035; s.quad([w.pt(a[0]-d[0], a[1]-d[1], .03), w.pt(a[0]+d[0], a[1]+d[1], .03), w.pt(b[0]+d[0], b[1]+d[1], .03), w.pt(b[0]-d[0], b[1]-d[1], .03)], DK, dens=.3)
    for k0, k1 in ((.95, 1.05), (.42, .48)):
        for i in range(n): t0, t1 = math.pi*i/n, math.pi*(i+1)/n; q = [P(t0, k0), P(t1, k0), P(t1, k1), P(t0, k1)]; s.quad([w.pt(*x, .17 if k1 > 1 else .035) for x in q], DK, dens=.2)
    bk = Wall(s, w.pt(L, 0, -9.), -w.u)
    for i in range(n): t0, t1 = math.pi*i/n, math.pi*(i+1)/n; s.quad([w.pt(*P(t1, 1.), -9.), w.pt(*P(t0, 1.), -9.), w.pt(c, sp, -9.), w.pt(c, sp, -9.)], DK, dens=.3)
    # entrance and its canopy
    e = -1.5; h = z(3.05); w.side(A0, F, h, e, -.5, ST, True, **K); w.side(A1, F, h, e, -.5, ST, False, **K); w.flat(A0, A1, h, e, 0, DK, False, **K); w.flat(A0, A1, F+.012, e, 0, 'granite', True, **K); w.box(A0, A1, h, lo, -.4, -.08, GY, 'fb', **K)
    m = [A0, A0+1.7, A0+2.62, A0+3.54, A1]; lights(w, A0, A1, z(2.4), h, e, DK, n=3, split=None); lights(w, m[0], m[1], F, z(2.4), e, DK, n=1, split=None); lights(w, m[3], m[4], F, z(2.4), e, DK, n=1, split=None)
    for a, b in ((m[1], m[2]), (m[2], m[3])): sc.sash(w, a, b, F-.02, z(2.4), e, (a-1, F), False, 0., .8, .07, 'steel', 2); x = b-.17 if a < m[2]-.1 else a+.14; w.box(x, x+.03, z(.8), z(1.5), e, e+.07, 'steel', 'flrtb', dens=.2)
    a, b = A0-.1, A1+.1; w.box(a, b, z(3.1), z(3.85), -.05, 2.1, DK, 'flrb', **K); s.quad([w.pt(a, z(3.85), 2.1), w.pt(b, z(3.85), 2.1), w.pt(b, z(4.3), 0), w.pt(a, z(4.3), 0)], 'steel', **K); w.sign('name', (a+b)/2, z(3.47), 2.112, 4.5, .5)
    for q in (0, 1): u = b if q else a; k = [w.pt(u, z(3.85), 0), w.pt(u, z(3.85), 2.1), w.pt(u, z(4.3), 0), w.pt(u, z(4.3), 0)]; s.quad(k if not q else [k[1], k[0], k[2], k[2]], 'steel', dens=.15)
    s.signs.append(dict(id='number', at=w.pt(a-.012, z(3.47), 1.5), n=-w.u, w=.8, h=.42))
    for u in (c-1.4, c+1.4):
        for d in (.6, 1.5): w.flat(u-.12, u+.12, z(3.098), d-.12, d+.12, 'yellow', False, dens=.3)
    # the big blue mirror
    lo, hi, d = z(4.2), z(19.95), .45; w.box(B0, B1, lo, hi, 0, d-.03, DK, 'lrtb', **K); curtain(w, B0+.1, B1-.1, [(lo+.1+(hi-lo-.2)*i/8, lo+.1+(hi-lo-.2)*(i+1)/8, BLUE) for i in range(8)], 8, d, .06, DK, 0)
    for q in ((B0, B0+.1, lo, hi), (B1-.1, B1, lo, hi), (B0, B1, lo, lo+.1), (B0, B1, hi-.1, hi)): w.box(*q, d-.05, d+.05, DK, 'flrtb', dens=.12)
    # shop windows with a ribbed panel under each
    for i, (l, r, y0, y1) in enumerate(shop):
        lights(w, l, r, y0, y1, -.3, DK, n=3, split=.68); w.face(l, r, g((l+r)/2)+.1, y0, .012, GY, **K); k = round((r-l)/.11)
        for j in range(k): x = l+(r-l)*(j+.5)/k; w.box(x-.022, x+.022, g((l+r)/2)+.12, y0-.03, .012, .035, GY, 'flr', dens=.3)
    w.sign('fdfi', 15.8, z(2.0), -.262, 1.7, .62)
    # other walls and roof
    rf = TOP-.4; flat_roof(s, O, rf)
    for i, (a, b) in enumerate(((O[1], O[2]), (O[2], O[3]), (O[3], O[0]))):
        v = edge(s, a, b, 60+60*i); l = math.dist(a, b); ops = [(x-1., x+1., q+1., q+2.7) for x in np.arange(3., l-2, 4.) for q in (z(4.2), z(8.1), z(12.), z(15.9))]+[(4., 6.4, F, z(2.6)), (10., 11.1, F, z(2.2))] if i == 1 else []; cut(v, 0, l, 0, TOP, ops, 'cobrick' if i == 1 else WH, .2); v.box(0, l, TOP, TOP+.1, -.3, .05, 'steel', 'flrtb', **K); u = edge(s, b, a, 300); u.face(0, l, rf, TOP, .3, 'stucco', **K)
        for a_, b_, y0, y1 in ops: lights(v, a_, b_, y0, y1, -.1, DK, n=2, split=.5) if y0 > z(3) else v.box(a_, b_, y0, y1, -.15, -.1, DK, 'f', **K)
    u = edge(s, O[1], O[0], 350); u.face(0, L, rf, TOP, .3, 'stucco', **K); w.flat(0, L, TOP, -.3, 0, DK, True, **K)
    # high part along the east side, with the sloping glass towards the west
    x0, x1, x2, y0, y1 = 10.2, 14.2, L-.35, 8., 47.; zt = z(25.6); lo = rf+.5; f = edge(s, (x1, y0), (x2, y0), 400); f.face(0, x2-x1, rf, zt, 0, WH, **K); f.box(1.2, x2-x1-.4, z(22.6), z(23.8), -.1, .03, DK, 'flrtb', **K); prism(s, [(x1, y0), (x2, y0), (x2, y1), (x1, y1)], zt-.01, zt+.12, 'steel', .2, 'roof')
    v = edge(s, (x2, y0), (x2, y1), 420); v.face(0, y1-y0, rf, zt, 0, WH, **K); v = edge(s, (x2, y1), (x1, y1), 440); v.face(0, x2-x1, rf, zt, 0, WH, **K); v = edge(s, (x0, y1), (x0, y0), 460); v.face(0, y1-y0, rf, lo, 0, DK, **K); n, m = 13, 3; H = math.hypot(x1-x0, zt-lo)
    for i in range(n):
        for j in range(m): p = lambda a, b: (x0+(x1-x0)*b/m, y1+(y0-y1)*a/n, lo+(zt-lo)*b/m); pane(s, [p(i, j), p(i+1, j), p(i+1, j+1), p(i, j+1)], [(i*3, j*2), (i*3+3, j*2), (i*3+3, j*2+2), (i*3, j*2+2)], 6)
    for y, k in ((y0, 1), (y1, 0)): q = [(x0, y, lo), (x1, y, lo), (x1, y, zt), (x1, y, zt)]; s.quad(q if k else [q[1], q[0], q[2], q[2]], DK, dens=.15); q = [(x0, y, rf), (x1, y, rf), (x1, y, lo), (x0, y, lo)]; s.quad(q if k else [q[1], q[0], q[3], q[2]], DK, dens=.15)
    for a, b, d_, h_ in ((2, 24, 3.6, 1.7), (3, 33, 4.5, 2.), (3.5, 14, 2.4, 1.3)): prism(s, [(a, b), (a+d_, b), (a+d_, b+d_*.8), (a, b+d_*.8)], rf, rf+h_, 'panel', .2, 'steel')


PAVE = 1
TINT = {ST: '77736f', DK: '2c2c2f', GY: '6a6865', WH: 'cfccc2'}
ROUGH = {DK: .5, ST: .85}
SITE = dict(id='osm-way-508444508', name='Atrium Building', origin=P0, deg=DEG, base=BASE, build=build, seed=1975, solids=[(TOP, [(0, -.3), (A0, -.3), (A0, 1.5), (A1, 1.5), (A1, -.3), (L, -.3), O[2], O[3]]), (TOP, [(A0, -.1), (A1, -.1), (A1, 1.5), (A0, 1.5)], z(3.05)), (z(25.6), [(10.2, 8.), (L-.35, 8.), (L-.35, 47.), (10.2, 47.)], z(20))])
