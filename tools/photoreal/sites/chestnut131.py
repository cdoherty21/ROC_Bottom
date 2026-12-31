"""131 Chestnut Street, at the corner of East Broad Street: a windowless-looking box of pale panels with tall slits, on a dark granite foot.

South and east fronts read by eye off a photograph taken by the owner of this game on December 31, 2026; roof from the State aerial. Outline: OpenStreetMap, height LiDAR. North and west sides repeat the same pattern and are estimates.
Building frame: origin at the west end of the Broad Street front, x toward Chestnut Street, y into the block.
"""
import math
import numpy as np
import scene as sc
import terrain
from downtown import K
from towers import edge
from civic import Q, box
from fitzhugh import flat_roof
from village import frame_of, cut

P0, P1 = (-651.99, 170.602), (-600.326, 185.192); BASE = 10.05; DEG, AT = frame_of(P0, P1); L, D = 53.7, 28.7
W, J, F, T, GR, DK, FR = ('chestnut131_'+n for n in ('panel', 'joint', 'fascia', 'trim', 'granite', 'dark', 'frame')); G = -2.; Z0, Z1, Z2, Z3, Z4 = 2.75, 3.85, 11.0, 12.15, 13.35; N = 1.5; O = .45


def front(s, p, q, no, slits, dark, panel=None, ground=()):
    """One side: overhanging box with cut corners, slits (dark ones have a window in the upper part) and the foot set back under it."""
    w = edge(s, p, q, no); l = math.dist(p, q); H = .38; ops = [(c-H, c+H, Z1, Z2-.75) for c in slits]+([(panel-1.35, panel+1.35, Z1, Z2-.75)] if panel else [])
    cut(w, N, l-N, Z1, Z2, ops, W, .55); w.face(-O, l+O, Z0, Z1, O, W, **Q); w.face(-O, l+O, Z2, Z3, O, W, **Q); w.flat(N, l-N, Z1, 0, O, W, True, **K); w.flat(N, l-N, Z2, 0, O, W, False, **K); w.flat(-O, N, Z1, -N, O, W, True, **K); w.flat(-O, N, Z2, -N, O, W, False, **K); w.flat(-O, l+O, Z0, -1.4, O, W, False, **K)
    for a, b in ((N, l-N),): w.side(a, Z1, Z2, -N, 0, W, False, **K); w.side(b, Z1, Z2, -N, 0, W, True, **K)
    for a, b, c, d in ops:
        w.face(a, b, c, d, -.55, W, **K)
        if (a+b)/2 in dark: w.box(a+.04, b-.04, d-2.3, d-.05, -.55, -.5, FR, 'flrtb', **K); sc.glass(w, a+.1, b-.1, d-2.2, d-.12, -.49, 4, (a-.4, d-3), None, None)
    if panel: a, b = panel-1.35, panel+1.35; w.box(a+.15, b-.15, Z1+2.3, Z2-.95, -.55, -.42, W, 'flrtb', **Q); w.box(a+.15, a+1.0, Z1+.1, Z1+2.1, -.55, -.48, T, 'flrtb', **K); w.box(a+1.12, b-.15, Z1+.1, Z1+2.1, -.55, -.48, W, 'flrtb', **K)
    hit = lambda u, z: any(a-.05 < u < b+.05 and c < z < d for a, b, c, d in ops)
    n = round((l-2*N)/1.35); e = (l-2*N)/n
    for i in range(1, n):
        u = N+i*e; bz = [(Z1, Z2)] if not hit(u, 6) else []
        for a, b in bz: w.box(u-.012, u+.012, a, b, 0, .004, J, 'f', dens=.08)
    m = round(l/1.35)
    for i in range(1, m): u = i*l/m; [w.box(u-.012, u+.012, a, b, O, O+.004, J, 'f', dens=.08) for a, b in ((Z0, Z1), (Z2, Z3))]
    X = [N]+[v for a, b, *_ in sorted(ops) for v in (a, b)]+[l-N]
    for i in range(1, 6): z = Z1+(Z2-Z1)*i/6; [w.box(a, b, z-.012, z+.012, 0, .004, J, 'f', dens=.08) for a, b in zip(X[::2], X[1::2])]
    # dark metal fascia with standing ribs under a pale edge
    w.box(-O-.12, l+O+.12, Z3, Z4, 0, O+.12, F, 'fb', **Q); w.box(-O-.2, l+O+.2, Z4-.12, Z4+.12, -.5, O+.24, T, 'flrtb', **K); k = round(l/1.35); [w.box(i*l/k-.02, i*l/k+.02, Z3, Z4-.12, O+.12, O+.16, F, 'flr', dens=.12) for i in range(1, k)]; edge(s, q, p).face(.4, l-.4, Z4-.5, Z4, .4, T, **K)
    # foot
    d = -1.4; cut(w, 1.4, l-1.4, G, Z0, [(a, b, -.05, Z0-.35) for a, b, t in ground], GR, .25, d)
    for a, b, t in ground:
        if t == 'door': w.box(a, b, -.05, Z0-.35, d-1.6, d-1.55, DK, 'f', **K); w.side(a, -.05, Z0-.35, d-1.6, d, DK, True, **K); w.side(b, -.05, Z0-.35, d-1.6, d, DK, False, **K); w.flat(a, b, 0, d-1.6, d, 'concrete', True, **K); w.flat(a, b, Z0-.36, d-1.6, d, DK, False, **K); m = (a+b)/2; [sc.glass(w, u0, u1, .1, 2.15, d-1.52, 0, (a, 0), None, None) for u0, u1 in ((m-1., m-.03), (m+.03, m+1.))]; w.box(m-1.08, m+1.08, 2.15, 2.25, d-1.55, d-1.48, FR, 'flrtb', **K)
        else:
            n = max(1, round((b-a)/1.35)); e = (b-a)/n; [sc.glass(w, a+i*e, a+(i+1)*e, -.05, Z0-.35, d-.25, 4, (a-.5, -.5), None, bool(sc.rng.random() < .4)) for i in range(n)]; [w.box(a+i*e-.035, a+i*e+.035, -.05, Z0-.35, d-.25, d-.17, FR, 'flr', **K) for i in range(n+1)]
    k = round((l-2.8)/1.35); [w.box(1.4+i*(l-2.8)/k-.01, 1.4+i*(l-2.8)/k+.01, G, Z0, d, d+.004, DK, 'f', dens=.1) for i in range(1, k) if not any(a-.1 < 1.4+i*(l-2.8)/k < b+.1 for a, b, t in ground)]
    return w


def build(s):
    S = [f*L for f in (.14, .24, .348, .453, .562, .661, .765, .87)]; P = [(0, 0), (L, 0), (L, D), (0, D)]
    g = [(.17*L, .25*L, ''), (.28*L, .36*L, ''), (.39*L, .46*L, ''), (.49*L, .565*L, ''), (.6*L, .665*L, ''), (.685*L, .765*L, 'door')]
    w = front(s, P[0], P[1], 0, S, (S[1], S[6], S[7]), .508*L, g); w.sign('name', L-7.4, 3.28, O+.02, 9.6, .62)
    E = [D*f for f in (.2, .4, .6, .8)]; front(s, P[1], P[2], 100, E, (E[0], E[1]), None, [(.3*D, .42*D, ''), (.47*D, .6*D, ''), (.65*D, .78*D, '')])
    front(s, P[2], P[3], 200, [L-v for v in S], (L-S[2],), None, [(L-b, L-a, '') for a, b, t in g[:4]]); front(s, P[3], P[0], 300, E, (E[2],))
    for (x, y) in P: pass
    flat_roof(s, box(.4, L-.4, .4, D-.4), Z4-.45, F); s.quad([(1.4, D-1.4, Z0), (L-1.4, D-1.4, Z0), (L-1.4, 1.4, Z0), (1.4, 1.4, Z0)], DK, dens=.1) if False else None
    for x, y, a, b in ((30, 15, 1.6, 1.2), (12, 20, 1., 1.)):
        from deco import prism
        prism(s, box(x-a, x+a, y-b, y+b), Z4-.45, Z4+.5, T, .2, T)


TINT = {W: 'c3c2ba', J: '8f8e86', F: '4c5052', T: 'cfcec6', GR: '6b6153', DK: '1b1c1e', FR: '55595b'}
PAINT = {W: ('pale', [1.02, 1.01, .95], .85, .45), GR: ('pale', [.55, .48, .39], .7, .45)}
ROUGH = {F: .5, FR: .4, T: .6}
SITE = dict(id='osm-way-108356309', name='131 Chestnut Street', origin=P0, deg=DEG, base=BASE, build=build, seed=131, solids=[(Z4, box(0, L, 0, D))], clear=[box(-1, L+1.5, -1.5, D+1)])
