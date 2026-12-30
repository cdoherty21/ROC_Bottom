"""Loft building on East Avenue east of the Little Theatre: two storeys of tan painted brick in three bays, steel balconies, a glass garage door, and a set-back top floor under a wide sloping roof with a wooden underside.

Outline: OSM way 108283664 (ODbL). Heights: USGS LiDAR. The front and part of the east side were read by eye off one listing photograph from across the street; no photo pixels are used. The west side, back and the rest of the top floor are estimates.
Building frame: origin at the west end of the East Avenue front, x east along it, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(-132.031, 337.27), (-120.663, 333.027), (-109.735, 362.047), (-121.103, 366.29)]; O = local(P, P[0], P[1]); BASE = 8.33
B, SB, ST, FR, RB, WD, SD, MT = ('eastlofts_'+n for n in ('brick', 'side', 'stone', 'steel', 'band', 'wood', 'siding', 'metal'))
TINT = {B: '7f7060', SB: '8d6a58', ST: 'a79c88', FR: '1c1e20', RB: '86796a', WD: '8a4f26', SD: '2f353a', MT: '2c3b42'}
PAINT = {B: ('common', 4.3, .8, .7), SB: ('common', 4.3, .88, 1), ST: ('pale', [1.04, .98, .86], .85, 1), RB: ('pale', [.8, .73, .63], .85, .7), WD: ('pale', [.74, .4, .18], .6, .45)}
ROUGH = {FR: .4, SD: .7, MT: .45}
L = O[1][0]; D = math.dist(P[1], P[2]); H = 8.55; G = -.5; E = (L-1.05*2-.8*2)/3; BAY = [(1.05+i*(E+.8), 1.05+i*(E+.8)+E) for i in range(3)]


def front(s, w):
    lo, hi = 4.15, 6.55; ops = [(a, b, .05, 3.5) for a, b in BAY]+[(a, b, lo, hi) for a, b in BAY]; cut(w, 0, L, G, 6.95, ops, B, .35); w.face(0, L, 6.95, H, 0, RB, **Q)
    w.box(-.06, L+.06, 6.85, 7.1, 0, .14, ST, 'flrtb', **K); w.extrude(0, L, [(0, 8.0), (.1, 8.03), (.14, 8.2), (.26, 8.3), (.26, 8.5), (0, 8.58)], ST, 0, 0, **K)
    [w.side(u, 8.0, 8.55, 0, .26, ST, g, **K) for u, g in ((0, False), (L, True))]
    for u in [0]+[b+.4 for a, b in BAY[:2]]+[L]: a, b = (0, 1.05) if u == 0 else (L-1.05, L) if u == L else (u-.4, u+.4); w.box(a-.0, b, G, 1.2, 0, .1, ST, 'flrt', **K); w.box(a, b, 1.2, 1.32, 0, .16, ST, 'flrtb', **K)
    for i, (a, b) in enumerate(BAY):
        w.face(a, b, 3.5, lo, -.1, FR, **K); w.face(a, b, G, .05, -.05, ST, **K); w.flat(a, b, .05, -.35, 0, ST, True, **K)
        if i < 2: lights(w, a, b, .05, 3.45, -.25, FR, FR, 3, .78, 3., .1); m = (a+b)/2; w.box(m-.42, m+.42, .05, 2.2, -.24, -.18, FR, 'flrt', **K); w.box(m-.3, m+.3, .3, 2.05, -.18, -.17, SD, 'f', **K)
        else: lights(w, a, b, .05, 3.45, -.25, FR, FR, 3, None, 3., .1); [w.box(a, b, z-.05, z+.05, -.3, -.2, FR, 'ftb', dens=.2) for z in (.7, 1.3, 1.9, 2.55)]
        lights(w, a, b, lo, hi, -.25, FR, FR, 3, .62, 2., .1)
        p, q, z, d = a-.12, b+.12, 4.0, .95; w.box(p, q, z-.14, z, 0, d, FR, 'flrtb', **K); n = 14; [w.box(p+(q-p)*k/n-.012, p+(q-p)*k/n+.012, z, z+1.05, d-.05, d-.025, FR, 'flr', dens=.12) for k in range(0, n+1, 7)]
        for h in np.arange(.15, 1.1, .15): w.box(p, q, z+h-.012, z+h+.012, d-.05, d-.02, FR, 'ftb', dens=.12); [w.box(u-.012, u+.012, z+h-.012, z+h+.012, 0, d-.03, FR, 'lrt', dens=.12) for u in (p+.02, q-.02)]
        [tube(s, [w.pt(u, z-.1, d-.1), w.pt(u, z-.6, .02)], .035, FR, 4) for u in (p+.3, (p+q)/2, q-.3)]
    for u in [b+.4 for a, b in BAY[:2]]: w.box(u-.07, u+.07, 2.5, 3.1, 0, .2, FR, 'flrtb', **K); w.box(u-.38, u+.38, 3.2, 3.25, 0, .75, ST, 'flrtb', **K)


def top(s):
    """Set-back top floor and the roof that sails out over the parapet, rising toward the street."""
    x0, x1, y0, y1 = 1.2, L-1.0, 2.6, 18.; z = H-.1; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; ze = lambda y: 11.7-.075*(y+.6)
    for i in range(4):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, 60+i); l = math.dist(a, b); s.quad([w.pt(0, z, 0), w.pt(l, z, 0), w.pt(l, ze(b[1]), 0), w.pt(0, ze(a[1]), 0)], SD, uv=[(0, z), (l, z), (l, 11.5), (0, 11.5)], **Q); [w.box(0, l, q, q+.015, -.01, .008, FR, 'f', dens=.12) for q in np.arange(z+.2, 10.2, .2)]
        if i in (0, 1, 3): n = 3 if i == 0 else 4; [lights(w, l*(j+.2)/n, l*(j+.8)/n, H+.1, 10.55, .1, FR, FR, 2, .7, 2., .08) for j in range(n)]
    a0, a1, b0, b1 = -.5, L+.9, -.6, 19.5; q = lambda x, y, d: (x, y, ze(y)+d); s.quad([q(a0, b0, 0), q(a0, b1, 0), q(a1, b1, 0), q(a1, b0, 0)], WD, **K); s.quad([q(a0, b0, .28), q(a1, b0, .28), q(a1, b1, .28), q(a0, b1, .28)], MT, **K)
    c = [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]
    for i in range(4): m, n = c[i], c[(i+1) % 4]; s.quad([q(*m, 0), q(*n, 0), q(*n, .28), q(*m, .28)], MT, **K)
    for y in np.arange(b0+.3, b1, .3): s.quad([q(a0, y, -.004), q(a0, y+.012, -.004), q(a1, y+.012, -.004), q(a1, y, -.004)], FR, dens=.1)
    n = 12; [tube(s, [(.3+(L-.6)*i/n, .35, H), (.3+(L-.6)*i/n, .35, H+.95)], .018, FR, 4) for i in range(n+1)]; [tube(s, [(.3, .35, H+h), (L-.3, .35, H+h)], .014, FR, 4) for h in (.25, .5, .75, .95)]


def build(s):
    front(s, edge(s, O[0], O[1], 1)); top(s); w = edge(s, O[1], O[2], 20); ops = [(2.6, 3.5, 5.0, 6.6), (12.5, 13.5, 1.2, 6.2), (15.2, 16.2, 1.2, 6.2), (17.9, 18.9, 1.2, 6.2)]; cut(w, 0, D, G, H, ops, SB, .25); [lights(w, a, b, lo, hi, -.18, FR, None, 1, .5, 2., .07) for a, b, lo, hi in ops]; w.box(0, D, H-.1, H+.06, -.3, .08, ST, 'flrtb', **K); w.box(0, 1.1, G, 1.2, 0, .1, ST, 'flrt', **K)
    for i in (2, 3): a, b = O[i], O[(i+1) % 4]; x = edge(s, a, b, 40+i); l = math.dist(a, b); x.face(0, l, G, H, 0, SB, **Q); x.box(0, l, H-.1, H+.06, -.3, .06, ST, 'ftb', **K)
    flat_roof(s, O, H-.03)


SITE = dict(id='osm-way-108283664', name='Loft building on East Avenue', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=2012, solids=[(H, O)])
