"""Hoyer Building, 24 North Main Street, Fairport: Junction361 cafe, a gift shop on the street and offices upstairs. Red and navy boards, white trim, refitted 2022.

Street front and south side were measured off one listing photograph with its perspective taken out, the cafe front off two close photographs (all looked at only).
The mapped outline is a plain rectangle; the photographs show the rear part standing further south, so its extra width is an estimate. North side and back are
estimates. Outline: OpenStreetMap; the LiDAR is older than the refit.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from fitzhugh import up
from village import frame_of, walk, clap, sash, pane, door

P0, P1 = (12377.587, -5971.522), (12377.422, -5979.698); BASE = -11.4; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
RD, NV, WH, SH, RF, DK, GD, WD, RL, NL = ('hoyer_'+n for n in ('red', 'navy', 'white', 'shutter', 'shingle', 'dark', 'gold', 'maroon', 'redline', 'navyline'))
W, X2, Y1, D = 8.18, 11.8, 10., 28.3; F = max(G(x, -.5) for x in (1, 4, 7))+.04; H = F+6.75; z = lambda v: F+v
O = [(0, 0), (W, 0), (W, Y1), (X2, Y1), (X2, D), (0, D)]


def boards(w, a, b, z0, z1, ops=(), mat=RD, top=None): clap(w, a, b, z0, z1, mat, RL if mat == RD else NL, ops, 0, .16, top)


def win(w, c, h, lo, hi, n=1, shut=True):
    """White-cased sash windows side by side, with dark shutters."""
    e = 2*h/n
    for i in range(n): sash(w, c-h+(i+.5)*e, e/2-.04, lo, hi, WH, 0, .09, 0, 3, 3)
    for q in ((c-h-.14, c-h+.04, lo-.14, hi+.16), (c+h-.04, c+h+.14, lo-.14, hi+.16), (c-h, c+h, hi, hi+.16), (c-h, c+h, lo-.14, lo)): w.box(*q, -.05, .05, WH, 'flrtb', **K)
    for i in range(1, n): w.box(c-h+i*e-.06, c-h+i*e+.06, lo, hi, -.05, .045, WH, 'flr', **K)
    if shut:
        for g in (-1, 1): x = c+g*(h+.36); w.box(x-.19, x+.19, lo-.08, hi+.08, 0, .05, SH, 'flrtb', **K); [w.box(x-.14, x+.14, v, v+.02, .05, .06, DK, 'ft', dens=.2) for v in np.arange(lo+.05, hi, .12)]


def post(w, u, z0, z1, t=.11, d=.05): w.box(u-t, u+t, z0, z1, 0, d, WH, 'flrt', **K)


def canopy(w, a, b, lo, hi, out):
    """Little shingled roof with a white fascia and soffit."""
    s = w.s; up(s, [w.pt(a, lo+.16, out), w.pt(b, lo+.16, out), w.pt(b, hi, .01), w.pt(a, hi, .01)], RF, uv=[(a, 0), (b, 0), (b, out), (a, out)], dens=.12); w.box(a, b, lo, lo+.17, 0, out, WH, 'fb', **K)
    for u, r in ((a, False), (b, True)): w.side(u, lo, lo+.17, 0, out, WH, r, **K); q = [w.pt(u, lo+.17, 0), w.pt(u, lo+.17, out), w.pt(u, hi, .01)]; s.quad([*q, q[2]], WH, **K); s.quad([q[1], q[0], q[2], q[2]], WH, **K)


def front(s):
    w = edge(s, O[0], O[1], 0); C = W/2; ops = [(C+g*1.38-.6, C+g*1.38+.6, z(4.05), z(5.95)) for g in (-1, 1)]
    boards(w, 0, W, z(3.1), H, ops, NV); [win(w, C+g*1.38, .6, z(4.05), z(5.95)) for g in (-1, 1)]
    # shop front: white frame, two display windows, door set back between narrow lights
    a, b = C-1.55, C+1.55; k = z(2.55); w.box(0, W, k, z(3.1), -.05, .06, WH, 'fb', **K)
    for l, r in ((0, .42), (2.25, a), (b, W-2.25), (W-.42, W)): w.box(l, r, F-1.6, k, -.1, .06, WH, 'flr', **K)
    for l, r in ((.42, 2.25), (W-2.25, W-.42)): w.box(l, r, F-1.6, z(.55), -.1, .03, WH, 'ft', **K); w.box(l+.2, r-.2, z(.12), z(.44), .03, .05, WH, 'flrtb', **K); pane(w, l, r, z(.55), k, WH, -.06, .07, 1, 2, True)
    e = -1.0; [w.side(u, F, k, e, -.1, WH, f, **K) for u, f in ((a, True), (b, False))]; w.flat(a, b, F, e, .06, 'concrete', True, **K); w.face(a, b, F-1.6, F, .05, 'concrete', **K); w.flat(a, b, k, e, -.05, WH, False, **K)
    c = C+.35; door(w, c-.48, c+.48, F, z(2.1), WH, e, .12); w.box(c-.48, c+.48, z(2.1), k, e-.1, e, WH, 'f', **K)
    w.face(a, b, F, k, e-.14, WH, **K)
    for l, r in ((a, c-.5), (c+.5, b)): w.box(l, r, F, z(.75), e-.1, e, NV, 'ft', **K); pane(w, l, r, z(.75), k, WH, e, .06, 1, 2, True)
    canopy(w, -.12, W+.12, z(3.0), z(3.32), .5); [w.box(u-.05, u+.05, z(2.82), z(3.0), .06, .3, WH, 'flrb', **K) for u in np.arange(.2, W, .4)]
    w.box(C-2.75, C+2.75, z(3.38), z(4.2)-.32, 0, .05, WH, 'flrtb', **K); w.box(C-2.6, C+2.6, z(3.42), z(3.82), .05, .09, WD, 'flrtb', **K); w.sign('fizzyl', C-1.75, z(3.62), .1, 1.55, .2); w.sign('fizzyr', C+1.75, z(3.62), .1, 1.55, .2); w.box(C-.85, C+.85, z(3.4), z(3.98), .05, .13, DK, 'flrtb', **K); w.sign('fizzy', C, z(3.68), .14, 1.55, .38); w.sign('number', W-.2, z(2.2), .07, .3, .24)
    [post(w, u, z(3.3), H) for u in (.11, W-.11)]; w.box(0, W, H-.32, H, 0, .06, WH, 'flrb', **K)
    # returned eave and the navy gable
    up(s, [w.pt(-.35, H+.2, .45), w.pt(W+.35, H+.2, .45), w.pt(W+.35, H+.34, 0), w.pt(-.35, H+.34, 0)], RF, dens=.12); w.box(-.35, W+.35, H, H+.2, 0, .45, WH, 'flrb', **K); R = z(8.55); t = lambda y: (C-(R-y)/(R-H-.3)*(C+.0), C+(R-y)/(R-H-.3)*(C+.0)); boards(w, 0, W, H+.3, R, (), NV, t)
    return R


def gable(s, x0, x1, y0, y1, eave, ridge, face0=.4, over=.4):
    """Two shingled slopes, ridge along y, white rake boards at both ends."""
    c = (x0+x1)/2; k = (ridge-eave)/((x1-x0)/2); lo = eave-over*k; a, b = y0-face0, y1+.35; L = math.hypot(c-x0+over, ridge-lo)
    for x, g in ((x0-over, 1), (x1+over, -1)):
        up(s, [(x, a, lo+.12), (x, b, lo+.12), (c, b, ridge+.12), (c, a, ridge+.12)], RF, uv=[(a, 0), (b, 0), (b, L), (a, L)], dens=.1); q = [(x, a, lo-.08), (c, a, ridge-.08), (c, b, ridge-.08), (x, b, lo-.08)]; n = np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])); s.quad(q if n[2] < 0 else q[::-1], WH, dens=.08)
        p, q_ = ((x, b), (x, a)) if g > 0 else ((x, a), (x, b)); v = edge(s, p, q_); v.face(0, b-a, lo-.08, lo+.12, 0, WH, **K); v.box(0, b-a, lo+.0, lo+.12, 0, .1, WH, 'flrtb', **K)
        for y, f in ((a, 1), (b, -1)):
            q = [(x, y, lo-.12), (c, y, ridge-.12), (c, y, ridge+.13), (x, y, lo+.13)]; n = np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])); s.quad(q if n[1]*f < 0 else [q[1], q[0], q[3], q[2]], WH, **K)


def lamp(w, u, y): w.box(u-.09, u+.09, y-.2, y+.2, 0, .03, WH, 'flrtb', **K); q = w.pt(u, y-.12, .16); lathe(w.s, tuple(q), [(.03, 0), (.06, .02), (.075, .2), (.1, .22), (.0, .3)], DK, 8, .3)


def side(s):
    """South side of the street part."""
    w = edge(s, O[1], O[2], 20); L = Y1; f = G(W+.6, 7.7)+.03; dr = (7.15, 8.3, f, f+2.35); lw = (1.25, 3.3, z(.5), z(2.6)); up_ = [(1.2, 3.35, z(4.05), z(6.2)), (7.1, 9.1, z(4.05), z(6.2))]
    boards(w, 0, L, F-1.6, H, [dr, lw, *up_]); w.box(0, L, F-1.6, z(.22), 0, .05, WH, 'ft', **K); [post(w, u, F-1.6, H) for u in (.11, L-.11)]; w.box(0, L, H-.3, H, 0, .05, WH, 'fb', **K)
    for a, b, lo, hi in up_: win(w, (a+b)/2, (b-a)/2, lo, hi, 2)
    a, b, lo, hi = lw; pane(w, a, b, lo, hi, WH, -.06, .08, 1, 2, True); [w.box(a+(b-a)*i/5-.012, a+(b-a)*i/5+.012, lo, hi, -.06, -.03, WH, 'f', dens=.2) for i in range(1, 5)]; [w.box(a, b, lo+(hi-lo)*i/5-.012, lo+(hi-lo)*i/5+.012, -.06, -.03, WH, 'f', dens=.2) for i in range(1, 5)]
    for q in ((a-.16, a, lo-.16, hi+.16), (b, b+.16, lo-.16, hi+.16), (a, b, hi, hi+.16), (a, b, lo-.16, lo)): w.box(*q, -.06, .05, WH, 'flrtb', **K)
    a, b, lo, hi = dr; door(w, a, b, lo, hi, WH, -.06, .1); [w.box(*q, -.06, .06, WH, 'flrt', **K) for q in ((a-.16, a, lo-.4, hi+.16), (b, b+.16, lo-.4, hi+.16), (a, b, hi, hi+.16))]; w.box(a, b, lo-.6, lo, -.06, .04, 'concrete', 'ft', **K); canopy(w, 6.8, L, z(2.75), z(3.35), 1.0); lamp(w, 9.0, z(2.1))


def corner(s):
    """White glazed corner of the rear part, navy boards below and in the gable."""
    w = edge(s, O[2], O[3], 40); L = X2-W; boards(w, 0, L, F-1.6, z(2.75), (), NV); w.box(0, L, F-1.6, z(.2), 0, .05, WH, 'ft', **K); w.face(0, L, z(2.75), H, 0, WH, **K); w.box(0, L, z(2.75), z(2.95), 0, .05, WH, 'flrtb', **K)
    for lo, hi in ((z(3.05), z(3.95)), (z(4.25), z(6.2))): a, b = .95, L-.35; pane(w, a, b, lo, hi, WH, .07, .07, 1, 0, False); [w.box(a+(b-a)*i/5-.012, a+(b-a)*i/5+.012, lo, hi, .07, .085, WH, 'f', dens=.2) for i in range(1, 5)]; [w.box(a, b, v-.012, v+.012, .07, .085, WH, 'f', dens=.2) for v in np.arange(lo+.45, hi-.1, .45)]
    [post(w, u, F-1.6, H) for u in (.11, L-.11)]


def rear(s):
    """South side of the rear part: offices, then the cafe under its long roof."""
    w = edge(s, O[3], O[4], 60); L = D-Y1; g = lambda u: G(X2+.7, Y1+u)+.03; sh = [(3.15, 5.2), (6.3, 9.7), (11.6, 15.9)]; top = z(2.45); wn = [(6.8, 8.6, 2), (10.95, 11.9, 1), (14.0, 15.8, 2)]
    ops = [(a, b, F-3, z(3.2)) for a, b in sh]+[(a, b, z(4.05), z(6.2)) for a, b, _ in wn]+[(3.7, 4.65, z(5.0), z(6.2)), (.35, 2.0, z(3.0), H)]
    boards(w, 0, L, F-1.9, H, ops); w.box(0, L, F-1.9, g(17)+.18, 0, .05, WH, 'ft', **K); w.box(0, L, H-.3, H, 0, .05, WH, 'fb', **K); [post(w, u, F-1.9, H) for u in (.11, 2.2, L-.11)]; [post(w, u, z(3.3), H) for u in (9.55, 13.3)]
    a, b, lo, hi = .35, 2.0, z(4.25), z(6.2); w.face(a-.13, b+.1, z(3.0), H, .0, WH, **K); pane(w, a, b, lo, hi, WH, .07, .07, 1, 0, False); [w.box(a+(b-a)*i/4-.012, a+(b-a)*i/4+.012, lo, hi, .07, .085, WH, 'f', dens=.2) for i in range(1, 4)]; [w.box(a, b, v-.012, v+.012, .07, .085, WH, 'f', dens=.2) for v in np.arange(lo+.45, hi-.1, .45)]
    for a, b, n in wn: win(w, (a+b)/2, (b-a)/2, z(4.05), z(6.2), n, n == 2)
    win(w, 4.17, .47, z(5.0), z(6.2), 1, False)
    for i, (a, b) in enumerate(sh):
        f = g((a+b)/2); w.box(a, b, top, z(3.2), -.1, .02, WH, 'f', **K); w.box(a, b, F-1.9, f+.02, -.1, .03, WH, 'ft', **K); [w.box(u-.12, u+.12, F-1.9, z(3.2), -.1, .06, WH, 'flr', **K) for u in (a, b)]
        w.face(a, b, F-1.9, z(3.2), -.13, WH, **K); n, d = ((2, 1), (4, 2), (4, 1))[i]; e = (b-a-.24)/n; k = a+.12
        for j in range(n):
            l, r = k+j*e, k+(j+1)*e
            if j == d: door(w, l+.03, r-.03, f, top, WH, -.06, .1)
            else: w.box(l, r, f, f+.28, -.1, 0, WH, 'ft', **K); pane(w, l, r, f+.28, top, WH, -.06, .055, 1, 2, i > 0)
    canopy(w, 2.75, 5.6, z(3.05), z(3.5), 1.0); canopy(w, 5.95, 16.4, z(3.05), z(3.7), 1.15); w.box(3.45, 4.9, z(2.58), z(2.98), .02, .06, DK, 'flrtb', **K); w.sign('hoyer', 4.17, z(2.78), .07, 1.35, .34)
    for c, id, wd in ((8.0, 'cafe', 2.7), (13.75, 'coffee', 3.5)): w.box(c-wd/2, c+wd/2, z(2.63), z(2.93), .02, .05, GD, 'flrtb', **K); w.sign(id, c, z(2.78), .09, wd*.92, .44)
    lamp(w, 5.75, z(2.15)); lamp(w, 10.65, z(2.15))
    # cross gable over the middle window
    a, b = 9.43, 13.42; c = (a+b)/2; t = lambda y: (a+(y-H)/1.25*(c-a), b-(y-H)/1.25*(b-c)); boards(w, a, b, H, H+1.25, (), RD, t); k = (RR-H)/(X2/2)
    for q, m in ((a-.3, c), (b+.3, c)):
        lo = H-.3*1.25/(c-a)+.12; hi = H+1.25+.12; back = lambda v: -(v-H)/k; up(s, [w.pt(q, lo, .35), w.pt(m, hi, .35), w.pt(m, hi, back(hi)), w.pt(q, lo, back(lo))], RF, dens=.12); r = [w.pt(q, lo-.24, .36), w.pt(m, hi-.24, .36), w.pt(m, hi+.01, .36), w.pt(q, lo+.01, .36)]; s.quad(r if q < m else [r[1], r[0], r[3], r[2]], WH, **K); r = [w.pt(q, lo-.2, .36), w.pt(m, hi-.2, .36), w.pt(m, hi-.2, 0), w.pt(q, lo-.2, 0)]; n = np.cross(r[1]-r[0], r[2]-r[0]); s.quad(r if n[2] < 0 else r[::-1], WH, **K)
    # railing along the walk
    P = [(X2+1.75, Y1+u, g(u)) for u in np.arange(2.4, L+.1, 1.98)]
    for x, y, v in P: tube(s, [(x, y, v-.1), (x, y, v+1.0)], .028, DK, 6)
    for h in (.5, 1.0): tube(s, [(x, y, v+h) for x, y, v in P], .024, DK, 6)


def plain(s):
    for i, (p, q) in enumerate(((O[4], O[5]), (O[5], O[0]))):
        w = edge(s, p, q, 100+40*i); L = math.dist(p, q); us = (2.6, 8.8) if i == 0 else (3.5, 9.5, 15.5, 21., 25.5); ops = [(u-.55, u+.55, z(4.05), z(5.95)) for u in us]; boards(w, 0, L, F-1.9, H, ops, RD); [win(w, u, .55, z(4.05), z(5.95), 1, False) for u in us]; w.box(0, L, H-.3, H, 0, .05, WH, 'fb', **K); [post(w, u, F-1.9, H) for u in (.11, L-.11)]
        if i == 0: c = L/2; t = lambda y: (c-(RR-y)/(RR-H)*c, c+(RR-y)/(RR-H)*c); boards(w, 0, L, H, RR, (), NV, t)
        else: w.box(0, L, F-1.9, z(.2), 0, .05, WH, 'ft', **K)


RR = z(9.05)


def build(s):
    R = front(s); side(s); corner(s); rear(s); plain(s); gable(s, 0, W, 0, Y1+.2, H, R); gable(s, 0, X2, Y1, D, H, RR)
    w = edge(s, (0, Y1), (X2, Y1), 30); c = X2/2; t = lambda y: (c-(RR-y)/(RR-H)*c, c+(RR-y)/(RR-H)*c); boards(w, 0, X2, H, RR, (), NV, t)


PAVE = 1
TINT = {RD: '743228', NV: '2b3444', RL: '4f221b', NL: '1d2431', WH: 'd9dad6', SH: '2b2d31', RF: '6a6f70', DK: '241f20', GD: 'b39a5c', WD: '5e1f26'}
ROUGH = {RF: .95, WH: .6, SH: .6, GD: .5}
SITE = dict(id='osm-way-1176635818', name='Hoyer Building', origin=P0, deg=DEG, base=BASE, build=build, seed=2022, solids=[(z(8.5), [(0, 0), (W, 0), (W, Y1), (0, Y1)]), (RR, [(0, Y1), (X2, Y1), (X2, D), (0, D)])],
            forecourt=[(-.2, -5), (24.5, -5), (24.5, 29), (11.8, 29), (11.8, 10), (8.18, 10), (8.18, 0), (-.2, 0)], clear=[[(8, -1), (24.5, -1), (24.5, 29), (8, 29)], [(0, -3), (8.2, -3), (8.2, 0), (0, 0)]])
