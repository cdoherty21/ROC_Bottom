"""Crescent Road, Fairport: Connor's house in the story, a 1953 Cape Cod.

Outline and position: New York State building footprints (object 6366922) and address points. The street front follows two old listing photographs of the
outside (looked at only): widths scaled by the mapped 13.2 m front, heights by the door and the four steps. The back, the east end and the depth of the side
porch are estimates. Nothing of the inside is shown.
"""
import math
import numpy as np
import scene as sc
from scene import tube, skirt
from downtown import K
from midtown import local
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, out

P = [(9741.81, -6044.7), (9754.54, -6041.3), (9751.82, -6031.22), (9739.09, -6034.62)]
O = local(P, P[0], P[1]); L, D = O[1][0], O[2][1]; F = .72; BASE, LIFT = -24.52, .5
# game ground west of the house, cm below -24 m: rows every 4 m from y = -24 (the road) to 4, at x = -8, -4 and 0 (sampled December 29, 2026)
LAWN = [[75, 73, 72], [73, 72, 71], [72, 71, 69], [70, 68, 64], [67, 62, 57], [63, 57, 52], [62, 54, 49], [64, 54, 49]]


def ground(x, y):
    a, b = min(max((x+8)/4, 0), 1.999), min(max((y+24)/4, 0), 6.999); i, j = int(b), int(a); u, v = a-j, b-i
    return -24-((LAWN[i][j]*(1-u)+LAWN[i][j+1]*u)*(1-v)+(LAWN[i+1][j]*(1-u)+LAWN[i+1][j+1]*u)*v)/100-BASE


def strip(s, x0, x1, y0, y1, mat, lift):
    n = max(1, round((y1-y0)/2)); g = lambda x, y: (x, y, ground(x, y)+lift)
    for i in range(n): a, b = y0+(y1-y0)*i/n, y0+(y1-y0)*(i+1)/n; s.quad([g(x0, a), g(x1, a), g(x1, b), g(x0, b)], mat, uv=[(x0, a), (x1, a), (x1, b), (x0, b)], dens=.25)

S, W, R, B, SH = 'crescent_siding', 'crescent_trim', 'crescent_roof', 'crescent_black', 'crescent_shade'
RY, RZ, SL = D/2, 6.85, .67; roof = lambda y: RZ-SL*abs(RY-y); XB, IN = 7.94, .95     # ridge; the left part of the front stands back under the roof as far as XB


def down(s, q, mat, **k):
    """An underside, turned to look down whatever the order of its corners."""
    q = [np.array(p, float) for p in q]; s.quad(q if np.cross(q[1]-q[0], q[2]-q[0])[2] < 0 else [q[1], q[0], q[3], q[2]], mat, **(k or K))


def siding(w, a, b, z0, z1, ops=(), d=0., top=None):
    """Clapboards with a dark line under every board. ops = (left, right, bottom, top); top(z) = (left, right) for a gable."""
    h = .115
    for i in range(int((z1-z0)/h+.99)):
        z, y = z0+i*h, min(z1, z0+(i+1)*h); l, r = (a, b) if top is None else top(y); u = l
        if r-l < .05: break
        for p, q in sorted((o[0], o[1]) for o in ops if o[2]-.03 < (z+y)/2 < o[3]+.03)+[(r, r)]:
            if p-u > .01: w.s.quad([w.pt(u, z, d+.014), w.pt(p, z, d+.014), w.pt(p, y, d), w.pt(u, y, d)], S, uv=[(u, z), (p, z), (p, y), (u, y)], **Q); w.face(u, p, z, z+.011, d+.0155, SH, dens=.3)
            u = max(u, q)


def window(w, a, b, lo, hi, double=True, d=0., shutters=(), t=.1):
    w.box(a-t, a, lo-t, hi+t, d-.05, d+.05, W, 'flrtb', **K); w.box(b, b+t, lo-t, hi+t, d-.05, d+.05, W, 'flrtb', **K); w.box(a, b, hi, hi+t, d-.05, d+.05, W, 'ftb', **K); w.box(a, b, lo-t, lo, d-.05, d+.08, W, 'ftb', **K)
    sc.sash(w, a, b, lo, hi, d+.02, (a-1, lo-1.), double, float(sc.rng.choice([.2, .35, .5])), False, .055, W)
    for x in shutters:
        w.box(x-.19, x+.19, lo-.05, hi+.05, d+.01, d+.05, B, 'flrtb', **K); [w.box(x-.14, x+.14, z, z+.022, d+.05, d+.062, B, 'fb', dens=.3) for z in np.arange(lo+.06, hi-.05, .075)]


def dormer(s, c):
    y0, h, e, p = 1.52, .88, 5.72, 6.46; w = edge(s, (c-h, y0), (c+h, y0), c*7); z0 = roof(y0)-.05; o = .12
    siding(w, 0, 2*h, z0, e, [(h-.5, h+.5, z0+.16, z0+1.22)]); window(w, h-.41, h+.41, z0+.25, z0+1.13, True, 0, (), .09); siding(w, 0, 2*h, e, p, (), 0, lambda z: (h*(z-e)/(p-e), 2*h-h*(z-e)/(p-e)))
    [w.box(x-.05, x+.05, z0, e, 0, .03, W, 'flr', **K) for x in (.05, 2*h-.05)]; w.box(-.02, 2*h+.02, z0-.02, z0+.09, 0, .05, W, 'ft', **K); ye = RY-(RZ-e)/SL; yp = RY-(RZ-p-.05)/SL
    for g in (-1, 1):
        q = [(c+g*h, y0, z0), (c+g*h, y0, e), (c+g*h, ye, e)]; q = q if g < 0 else q[::-1]; n = np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])); q = q if n[0]*g > 0 else q[::-1]; s.quad([*q, q[2]], S, **Q)
        x = c+g*(h+o); z = e-o*(p-e)/h; up(s, [(x, y0-.16, z+.05), (c, y0-.16, p+.05), (c, yp, p+.05), (x, ye-.1, z+.05)], R, dens=.08); out(w, [w.pt(h+g*(h+o), z-.09, .16), w.pt(h, p-.09, .16), w.pt(h, p+.05, .16), w.pt(h+g*(h+o), z+.05, .16)], W); down(s, [w.pt(h+g*(h+o), z-.09, .16), w.pt(h, p-.09, .16), w.pt(h, p-.09, 0), w.pt(h+g*(h+o), z-.09, 0)], W); down(s, [(x, y0-.16, z+.03), (c+g*(h-.02), y0-.16, e+.03), (c+g*(h-.02), ye, e+.03), (x, ye-.1, z+.03)], W)


def step(w, a, b, n, d0, run=.3, top=F):
    for i in range(n): z = top*(n-i)/(n+0.); w.box(a, b, z-.045, z, d0+i*run-.03, d0+(i+1)*run+.02, 'crescent_deck', 'flrtb', **K); w.box(a+.03, b-.03, z-top/n-.02, z-.045, d0+i*run, d0+(i+1)*run-.01, 'crescent_riser', 'flr', **K)


def build(s):
    f = edge(s, O[0], O[1], 0); T = roof(0)-.02
    # right part of the front, under the higher eave
    WR = (9.2, 11.35, 1.45, 2.72); siding(f, XB, L, .12, T, [WR]); m = (WR[0]+WR[1])/2; [window(f, a, b, 1.5, 2.66, True, 0, (sh,)) for a, b, sh in ((WR[0]+.06, m-.05, WR[0]-.28), (m+.05, WR[1]-.06, WR[1]+.28))]
    # left part, set back: the three-part window with its panel, two shutters, the door between its sidelights
    d = -IN; Z = roof(-.3)-.24; A, C = 1.95, 4.45; siding(f, 0, XB, .12, Z, [(A-.1, C+.1, 1.35, 2.85), (5.72, 7.68, F, 2.88)], d); f.side(XB, .1, Z, d, 0, S, False, **Q); siding(edge(s, (.03, 0), (.03, IN)), 0, IN, .12, Z)
    for a, b, dbl, sh in ((A, A+.5, True, (A-.36,)), (A+.62, C-.62, False, ()), (C-.5, C, True, (C+.36,))): window(f, a, b, 1.5, 2.72, dbl, d+.12, (), .06)
    [f.box(x-.19, x+.19, 1.4, 2.78, d+.01, d+.05, B, 'flrtb', **K) for x in (A-.4, C+.4)]; [f.box(x-.14, x+.14, z, z+.022, d+.05, d+.062, B, 'fb', dens=.3) for x in (A-.4, C+.4) for z in np.arange(1.48, 2.7, .075)]; f.box(A-.12, C+.12, 1.3, 1.45, d, d+.2, W, 'flrtb', **K); f.box(A-.12, C+.12, 2.78, 2.9, d, d+.2, W, 'flrb', **K); f.box(A-.1, C+.1, .6, 1.3, d, d+.1, W, 'flr', **K); [f.box(x-.03, x+.03, .66, 1.26, d+.1, d+.115, S, 'flr', dens=.2) for x in np.arange(A+.2, C, .42)]
    for i in (1, 2, 3): x = A+.62+(C-A-1.24)*i/4; f.box(x-.012, x+.012, 1.55, 2.68, d+.1, d+.13, W, 'flr', dens=.2)
    for i in (1, 2): z = 1.5+1.22*i/3; f.box(A+.66, C-.66, z-.012, z+.012, d+.1, d+.13, W, 'ftb', dens=.2)
    c = 6.7; f.box(c-1.0, c+1.0, 2.8, 2.98, d, d+.1, W, 'flrb', **K); f.box(c-.44, c+.44, F, 2.8, d, d+.03, W, 'f', **K); sc.sash(f, c-.4, c+.4, F+.04, 2.76, d+.1, (c-1, F), False, 0, False, .075, W, 2); f.box(c+.27, c+.31, F+.95, F+1.2, d+.1, d+.14, B, 'flrtb', **K)
    for g in (-1, 1):
        a, b = sorted((c+g*.52, c+g*.9)); f.box(a-.05, b+.05, F, 2.8, d, d+.05, W, 'flr', **K); f.box(a, b, F+.02, F+.3, d+.05, d+.07, W, 'flrt', **K); sc.glass(f, a+.04, b-.04, F+.32, 2.74, d+.06, 0, (c-1, F), None, False); [f.box(a+.02, b-.02, z-.015, z+.015, d+.055, d+.085, W, 'ftb', dens=.2) for z in np.linspace(F+.32, 2.74, 6)]; [f.box(x-.02, x+.02, F+.3, 2.76, d+.055, d+.085, W, 'flr', dens=.2) for x in (a+.03, b-.03)]
    for x in (.14, 5.55, XB-.13): f.box(x-.13, x+.13, .1 if x < 1 else F, Z+.02, -.2, .06, W, 'flrtb', **K); q = edge(s, f.pt(x+.13, 0, -.2)[:2], f.pt(x-.13, 0, -.2)[:2]); q.face(0, .26, .1 if x < 1 else F, Z, 0, W, **K)
    f.flat(-.3, XB+.02, Z, d, .62, W, False, **K); [f.box(i*.3, i*.3+.012, Z-.004, Z, d, .6, SH, 'b', dens=.4) for i in range(0, 27)]; f.box(c-.2, c+.2, Z-.07, Z-.01, -.55, -.43, 'crescent_riser', 'flrb', **K)
    f.box(5.3, XB+.25, F-.05, F, d, .25, 'crescent_deck', 'flrt', **K); f.box(5.35, XB+.2, .0, F-.05, d, .2, 'crescent_riser', 'flr', **K); step(f, 5.75, 7.75, 3, .25, .32, F*.75)
    # ends with their gables, back wall
    for i, (a, b) in ((1, (O[1], O[2])), (3, (O[3], O[0]))):
        w = edge(s, a, b, 30*i); n = math.dist(a, b); ops = [(1.6, 2.6, 1.4, 2.7), (6.6, 7.6, 1.4, 2.7)] if i == 1 else [(2.2, 3.2, 1.4, 2.7)]; siding(w, 0, n, .12, T, ops); [window(w, o[0]+.06, o[1]-.06, 1.5, 2.62) for o in ops]
        t = lambda z, n=n: ((z-T)/SL, n-(z-T)/SL); g = (n/2-.9, n/2+.9, 4.0, 5.25); siding(w, 0, n, T, RZ-.05, [g], 0, t); [window(w, x, y, 4.08, 5.17) for x, y in ((g[0]+.06, n/2-.05), (n/2+.05, g[1]-.06))]; [w.box(x-.06, x+.06, .1, T, 0, .03, W, 'flr', **K) for x in (.06, n-.06)]
        for g in (-1, 1): q = [w.pt(n/2+g*(n/2+.3), roof(-.3)-.16, .22), w.pt(n/2, RZ-.16, .22), w.pt(n/2, RZ+.02, .22), w.pt(n/2+g*(n/2+.3), roof(-.3)+.02, .22)]; out(w, q, W); down(s, [q[0], q[1], w.pt(n/2, RZ-.16, 0), w.pt(n/2+g*(n/2+.3), roof(-.3)-.16, 0)], W)
    r = edge(s, O[2], O[3], 60); ops = [(1.2, 2.2, 1.6, 2.7), (3.6, 5.4, 1.4, 2.7), (7.1, 8.1, F, 2.82), (9.6, 11.4, 1.6, 2.7)]; siding(r, 0, L, .12, T, ops); window(r, 1.26, 2.14, 1.7, 2.6); [window(r, a, b, 1.5, 2.6) for a, b in ((3.68, 4.45), (4.55, 5.32))]; [window(r, a, b, 1.7, 2.6) for a, b in ((9.68, 10.45), (10.55, 11.32))]
    r.box(7.1, 7.2, F, 2.82, 0, .06, W, 'flr', **K); r.box(8.0, 8.1, F, 2.82, 0, .06, W, 'flr', **K); r.box(7.2, 8.0, 2.74, 2.82, 0, .06, W, 'fb', **K); sc.sash(r, 7.2, 8.0, F, 2.74, .02, (6, F), False, 0, False, .11, W, 2); step(r, 6.8, 8.4, 4, .0, .3)
    # roof: the front slope comes lower over the set-back part; black gutters
    for a, b, y in ((-.25, XB+.08, -.65), (XB+.08, L+.25, -.3)): up(s, [(a, y, roof(y)), (b, y, roof(y)), (b, RY, RZ), (a, RY, RZ)], R, dens=.08); g = edge(s, (a, y), (b, y)); z = roof(y); g.box(0, b-a, z-.13, z+.005, -.02, .11, B, 'flrtb', **K); g.box(0, b-a, z-.24, z-.05, -.1, -.02, W, 'flrb', **K)
    q = edge(s, (XB+.08, -.65), (XB+.08, -.3)); out(q, [(XB+.08, -.65, roof(-.65)-.2), (XB+.08, -.3, roof(-.3)-.2), (XB+.08, -.3, roof(-.3)), (XB+.08, -.65, roof(-.65))], W); f.flat(XB, L+.2, roof(-.3)-.24, 0, .3, W, False, **K)
    y = D+.3; up(s, [(-.25, y, roof(y)), (L+.25, y, roof(y)), (L+.25, RY, RZ), (-.25, RY, RZ)], R, dens=.08); g = edge(s, (L+.25, y), (-.25, y)); z = roof(y); g.box(0, L+.5, z-.13, z+.005, -.02, .11, B, 'flrtb', **K); g.flat(0, L+.5, z-.2, -.3, 0, W, False, **K); tube(s, [(-.2, RY, RZ+.02), (L+.2, RY, RZ+.02)], .06, R, 6)
    [tube(s, [f.pt(x, .1, e), f.pt(x, roof(-.3)-.2, e)], .035, B, 6) for x, e in ((L-.08, .07), (.02, .12))]
    dormer(s, 3.3); dormer(s, 9.9)
    c = box(.12, 1.22, 3.35, 4.15); prism(s, c, 4.2, 7.55, 'crescent_brick', .08, 'crescent_brick'); prism(s, box(.05, 1.29, 3.28, 4.22), 7.35, 7.62, 'crescent_brick', .08, 'dconc'); prism(s, box(.4, .94, 3.55, 3.95), 7.62, 7.85, 'terra', .2, 'dark')
    # open side porch on the west end, low roof on white posts
    a, b, y0, y1 = -3.3, 0, 2.7, 7.0; w = edge(s, (a, y0), (b, y0), 90); prism(s, box(a, b, y0, y1), .0, .42, 'crescent_riser', .12, 'crescent_deck'); zr = 2.92
    for q in (w, edge(s, (a, y1), (a, y0), 95), edge(s, (b, y1), (a, y1), 97)): l = 3.3 if q is not edge and abs(q.u[0]) > .5 else y1-y0; q.box(-.2, l+.2 if q is not w else l, zr-.2, zr+.02, -.05, .2, W, 'flrb', **K); q.box(-.2, l+.2 if q is not w else l, zr+.02, zr+.09, -.05, .24, B, 'flrtb', **K)
    up(s, [(a-.2, y0-.2, zr+.08), (b, y0-.2, zr+.3), (b, y1+.2, zr+.3), (a-.2, y1+.2, zr+.08)], R, dens=.1); out(w, [w.pt(-.2, zr+.05, .2), w.pt(3.3, zr+.05, .2), w.pt(3.3, zr+.3, .2), w.pt(3.3, zr+.3, .2)], W); n_ = edge(s, (b, y1), (a, y1)); out(n_, [n_.pt(0, zr+.05, .2), n_.pt(3.5, zr+.05, .2), n_.pt(0, zr+.3, .2), n_.pt(0, zr+.3, .2)], W); w.flat(-.2, 3.3, zr-.15, -4.5, .2, W, False, **Q)
    [prism(s, box(x-.1, x+.1, y-.1, y+.1), .42, zr-.15, W, .1, None) for x, y in ((a+.12, y0+.12), (a+.12, y1-.12), (-1.65, y0+.12))]; step(w, 1.9, 3.2, 2, .0, .3, .28)
    # planting bed behind a low block wall, brick path to the steps
    for a, b in ((-.6, 5.55), (7.95, L+.3)): w = edge(s, (a, -1.75), (b, -1.75)); w.box(0, b-a, -.3, .3, -.24, 0, 'crescent_wall', 'flrt', **K); w.box(0, b-a, .3, .36, -.28, .04, 'crescent_wall', 'flrtb', **K); up(s, [(a, -1.5, .24), (b, -1.5, .24), (b, .0, .26), (a, 0., .26)], 'crescent_mulch', dens=.15); [w.box(x, x+.012, -.05, .3, 0, .003, SH, 'f', dens=.4) for x in np.arange(.4, b-a, .4)]; w.box(0, b-a, .14, .152, 0, .003, SH, 'f', dens=.4)
    for x, y, r_ in [(.5, -.9, .3), (1.5, -.8, .34), (2.6, -.95, .3), (3.6, -.8, .33), (4.7, -.9, .38), (9.0, -.9, .36), (10.1, -.8, .4), (11.3, -.9, .36), (12.4, -.8, .42)]: sc.lathe(s, (x, y, .22), [(r_*.5, 0), (r_, r_*.5), (r_*.85, r_*1.0), (r_*.35, r_*1.35), (.02, r_*1.4)], 'crescent_leaf', 9, dens=.2)
    strip(s, -7.4, -3.7, -25.5, 5.5, 'crescent_drive', .06); strip(s, -3.7, 0., -3.3, -2.2, 'crescent_path', .07); up(s, [(0, -3.3, .1), (7.9, -3.3, .1), (7.9, -2.2, .1), (0, -2.2, .1)], 'crescent_path'); up(s, [(5.65, -2.2, .1), (7.85, -2.2, .1), (7.85, -.9, .1), (5.65, -.9, .1)], 'crescent_path')
    skirt(s, O+O[:1], 1.0, 'dconc')
    for w, l in ((f, L), (edge(s, O[1], O[2]), D), (r, L), (edge(s, O[3], O[0]), D)): w.box(0, l, -.6, .13, -.1, -.02 if w is not f else -.02, 'dconc', 'ft', **Q)
    for q in s.P: q[:, 2] += LIFT                                       # the light bake puts its ground at zero; the driveway lies a little lower than the house
    for q in s.signs: q['at'][2] += LIFT


TINT = {'crescent_drive': '434241', 'crescent_path': '94705c', 'crescent_siding': '868b95', 'crescent_shade': '4d5058', 'crescent_trim': 'e3e4e4', 'crescent_roof': '474240', 'crescent_black': '1d1f27', 'crescent_deck': '77726f', 'crescent_riser': '4b494b', 'crescent_brick': '74473c', 'crescent_wall': 'a59782', 'crescent_mulch': '35291f', 'crescent_leaf': '3a5026'}
PAINT = {'crescent_path': ('common', 4.6, .9, 1), 'crescent_roof': ('common', 4.6, .92, 1), 'crescent_brick': ('common', 4.6, .9, 1)}
SITE = dict(id='osm-way-296192847', name="Connor's House", origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=BASE-LIFT, build=build, seed=1953,
            solids=[(3.2+LIFT, O), (RZ-.6+LIFT, box(0, L, RY-2.4, RY+2.4))], clear=[box(-8, L+1, -22, 0), box(-8, 0, 0, 8)])
