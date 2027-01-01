"""392 Lyell Avenue, corner of Sherman Street: an old gabled frame building used as a bar, white shingles over a fieldstone base, with a black barrel canopy at the side door.

Front read by eye off a real-estate photograph (LoopNet) and the east side off a photograph sent by the owner of this game on December 31, 2026 (both looked at only). Sign boxes are blank, as in the newer photograph. The rear parts follow
the mapped outline and the State aerial and are estimates. Frame: x east along Lyell Avenue, y into the lot.
"""
import math
import scene as sc
import terrain
from scene import tube
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up
from village import frame_of, cut, clap, sash, wgable

P0, P1 = (-3211.1, 1403.5), (-3201.8, 1404.2); DEG, AT = frame_of(P0, P1); L, F, D = 9.3, 11., 26.4; BASE = 6.55; G = -.8; EV, ZR = 7.7, 10.7
WT, LN, SC, TR, GN, BK, RF, SF, RD, SG, CO = ('lyell392_'+n for n in ('shingle', 'line', 'scale', 'trim', 'green', 'canvas', 'roof', 'fieldstone', 'redband', 'panel', 'concrete'))


def front(s):
    w = edge(s, (0, 0), (L, 0), 1); C = (2.05, 4.7, 7.3); o = [(c-.57, c+.57, 1.75, 2.8) for c in C]; zs = 1.5; w.box(0, L, G, zs, 0, .16, SF, 'flr', **Q); w.box(-.05, L+.05, zs, zs+.12, 0, .24, CO, 'flrtb', **K)
    k = (ZR-EV)/(L/2); cut(w, 0, L, zs, EV, o+[(3.1, 6.2, 5.7, 7.55)], LN, .1, -.012); clap(w, 0, L, zs+.1, EV, WT, LN, o, 0, .2); top = lambda z: ((z-EV)/k, L-(z-EV)/k); clap(w, 0, L, EV, ZR-.05, SC, LN, (), 0, .16, top)
    for c in C:                                                              # half-round dark canvas hoods over the small windows
        sc.glass(w, c-.57, c+.57, 1.75, 2.8, -.1, 0, (c-1, 1.), None, None); n = 8; P = [(c-.72*math.cos(math.pi*i/n), 2.55+.72*math.sin(math.pi*i/n)) for i in range(n+1)]
        for (a, y), (b, z) in zip(P, P[1:]): s.quad([w.pt(a, y-.0, .5), w.pt(b, z, .5), w.pt(b, z, 0), w.pt(a, y, 0)], BK, dens=.2); s.quad([w.pt(a, 2.55, .5), w.pt(b, 2.55, .5), w.pt(b, z, .5), w.pt(a, y, .5)], BK, dens=.2)
        w.box(c-.72, c+.72, 2.42, 2.56, 0, .5, GN, 'flrb', dens=.2)
    w.box(1.5, 4.1, 4.15, 5.35, 0, .3, TR, 'flrtb', **K); w.box(1.6, 4., 4.25, 5.25, .3, .31, SG, 'f', **K); w.box(4.2, 8., 4.15, 5.35, 0, .3, TR, 'flrtb', **K); w.box(4.3, 7.9, 4.25, 5.25, .3, .31, SG, 'f', **K); w.box(4.15, 5.1, 3.15, 4.0, 0, .35, CO, 'flrtb', **K)
    a, b, d = 2.9, 6.4, .55; Z = (5.65, 7.55); P = [w.pt(u, 0, v)[:2] for u, v in ((a, 0), (a+.55, d), (b-.55, d), (b, 0))]
    for i, (p, q) in enumerate(zip(P, P[1:])):
        e = edge(s, tuple(p), tuple(q)); l = math.dist(p, q); cut(e, 0, l, Z[0]-.25, Z[1]+.1, [(.09, l-.09, Z[0], Z[1])], TR, .08); sc.glass(e, .09, l-.09, *Z, -.08, 0, (-.5, 5.), None, None); m = 7 if i == 1 else 2; [e.box(.09+(l-.18)*j/m-.02, .09+(l-.18)*j/m+.02, *Z, -.08, -.04, TR, 'f', dens=.3) for j in range(1, m)]; [e.box(.09, l-.09, Z[0]+(Z[1]-Z[0])*j/4-.02, Z[0]+(Z[1]-Z[0])*j/4+.02, -.08, -.04, TR, 'f', dens=.3) for j in (1, 2, 3)]
    up(s, [w.pt(a-.15, Z[1]+.1, d+.25), w.pt(b+.15, Z[1]+.1, d+.25), w.pt(b+.15, Z[1]+.55, 0), w.pt(a-.15, Z[1]+.55, 0)], RF, dens=.15); w.box(a-.15, b+.15, Z[1]-.02, Z[1]+.12, 0, d+.25, RF, 'flrb', **K); s.quad([(*P[3], 5.4), (*P[2], 5.4), (*P[1], 5.4), (*P[0], 5.4)], TR, dens=.2)
    wgable(w, 0, L, 0, -F, EV, ZR, RF, TR, .45); [w.box(u-.08, u+.08, zs+.1, EV, 0, .05, TR, 'flr', **K) for u in (.08, L-.08)]


def sides(s):
    w = edge(s, (L, 0), (L, D), 10); o = [(3.6, 4.5, 4.4, 6.2)]; cut(w, 0, F, G, EV, o, LN, .1, -.012); clap(w, 0, F, .2, EV, WT, LN, o, 0, .2); sash(w, 4.05, .45, 4.4, 6.2, TR, 0., .1, .1); w.box(0, 1.2, G, 1.5, 0, .1, SF, 'flrt', **Q); w.box(-.4, F, EV-.2, EV-.02, 0, .42, TR, 'flrtb', **K); w.face(0, F, G, .2, .0, CO, **Q)
    v = edge(s, (0, D), (0, 0), 14); v.face(D-F, D, G, EV, 0, GN, **Q); v.box(D-F, D+.4, EV-.2, EV-.02, 0, .42, TR, 'flrtb', **K); v.box(D-6.8, D-3.4, 2.4, 5.8, .1, .35, TR, 'flrtb', **K); v.box(D-6.7, D-3.5, 2.5, 5.7, .35, .36, SG, 'f', **K); [v.box(D-u-.06, D-u+.06, G, 2.4, .15, .3, RF, 'flr', **K) for u in (4., 6.2)]; prism(s, box(-.75, -.05, 7.6, 8.5), G, 9.4, GN, .15, CO)
    b = edge(s, (L, F), (0, F), 15); k = (ZR-EV)/(L/2); clap(b, 0, L, EV, ZR-.05, WT, LN, (), 0, .2, lambda z: ((z-EV)/k, L-(z-EV)/k)); b.face(0, L, 5., EV, 0, WT, **Q)
    for p, q, m in (((L, F), (L, D), WT), ((L, D), (0, D), WT), ((0, D), (0, F), GN)): e = edge(s, p, q, 20); l = math.dist(p, q); e.face(0, l, G, 5.3, 0, m, **Q); e.box(0, l, 5.1, 5.35, 0, .12, TR, 'flrtb', **K); [e.box(c*l-.45, c*l+.45, 2.2, 3.3, 0, .05, TR, 'flrtb', **K) for c in (.3, .7)]
    flat_roof(s, box(0, L, F, D), 5.25, SG); prism(s, box(3., 4.2, 15., 16.1), 5.2, 6.1, CO, .15, CO); prism(s, box(6., 6.8, 20., 20.8), 5.2, 6., CO, .15, CO)


def wing(s):
    """Low east wing with the side door, and the barrel canopy that leads to it."""
    x0, x1, y0, y1, ev, zr = L, 17.6, 5.2, 11.6, 3.5, 5.3; c = (y0+y1)/2; w = edge(s, (x0, y0), (x1, y0), 30); o = [(1.0, 2.1, .2, 2.4), (5.2, 6., 1.8, 2.7)]; cut(w, 0, x1-x0, G, ev, o, LN, .15, -.012); clap(w, 0, x1-x0, .2, ev, WT, LN, o, 0, .2); w.face(0, x1-x0, G, .2, 0, CO, **Q); w.face(1., 2.1, .2, 2.4, -.15, TR, **K); sc.glass(w, 1.14, 1.96, .9, 2.25, -.14, 0, (.5, .2), None, None); sash(w, 5.6, .4, 1.8, 2.7, TR, 0., .1, .1); w.box(2.3, 2.75, 2.35, 3.3, 0, .12, RD, 'flrtb', **K)
    e = edge(s, (x1, y0), (x1, y1), 31); n = y1-y0; k = (zr-ev)/(n/2); clap(e, 0, n, .2, ev, WT, LN, (), 0, .2); e.face(0, n, G, .2, 0, CO, **Q); clap(e, 0, n, ev, zr-.05, WT, LN, (), 0, .2, lambda z: ((z-ev)/k, n-(z-ev)/k)); e.face(0, n, .2, ev, -.012, LN, **Q); wgable(e, 0, n, 0, -(x1-x0), ev, zr, RF, TR, .3); b = edge(s, (x1, y1), (x0, y1), 32); b.face(0, x1-x0, G, ev, 0, WT, **Q)
    a, r, f, z = 11.1, 1.65, -.2, 2.45; n = 12; P = [(a-r*math.cos(math.pi*i/n), z+.3+1.3*math.sin(math.pi*i/n)) for i in range(n+1)]
    for (u, p), (v, q) in zip(P, P[1:]): up(s, [(u, f, p), (v, f, q), (v, y0, q), (u, y0, p)], BK, dens=.15); s.quad([(u, f, z), (v, f, z), (v, f, q), (u, f, p)], BK, dens=.2); s.quad([(u, y0, p-.02), (v, y0, q-.02), (v, f, q-.02), (u, f, p-.02)], BK, dens=.2)
    g = edge(s, (a-r, f), (a+r, f), 33); g.box(0, 2*r, z-.15, z+.3, -.03, .02, BK, 'flrtb', **K); g.sign('no', r, z+1.1, .03, .7, .34); g.box(.5, 2*r-.5, z+.32, z+.72, 0, .02, SG, 'f', **K); g.box(0, 2*r, z-.25, z-.12, -.02, .03, GN, 'flrtb', dens=.2)
    for u, d in ((a-r, 1), (a+r, -1)): q = [(u, f, z-.15), (u, y0, z-.15), (u, y0, z+.3), (u, f, z+.3)]; s.quad(q, BK, dens=.15); s.quad(q[::-1], BK, dens=.15)
    [tube(s, [(u, .1, G), (u, .1, z)], .06, RD, 6, dens=.3) for u in (a-r+.1, a+r-.1)]; tube(s, [(a+r+1.1, .6, G), (a+r+1.1, .6, .95)], .08, RD, 6, dens=.3); prism(s, box(a-r, a+r, .2, y0), G, .05, CO, .12, CO)


def build(s): front(s); sides(s); wing(s)


TINT = {WT: 'a9a79f', LN: '66645e', SC: '8b897f', TR: 'bdbcb5', GN: '23332c', BK: '1a1b1d', RF: '4b4a48', SF: '9a875f', RD: '94343a', SG: 'c9c8c2', CO: '85827a'}
PAINT = {SF: ('rubble', 2.4, .8, .7)}
ROUGH = {BK: .7}
SITE = dict(id='msft-global-b09216d2823857d9c723', also=['msft-global-26eee056025a1966049b'], unmapped=True, name='392 Lyell Avenue', origin=P0, deg=DEG, base=BASE, build=build, seed=392, solids=[(EV, box(0, L, 0, F)), (5.3, box(0, L, F, D)), (3.5, box(L, 17.6, 5.2, 11.6))], clear=[box(-2, 18, -4, 5)])
