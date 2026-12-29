"""707 North Street: the restaurant-supply warehouse of the story (RSF Restaurant Supply).

The building is not in OpenStreetMap. Outline: New York State building footprints (object 6580751). The North Street front follows one photograph of
the real shop at this address (looked at only); its scale comes from counting the 20 cm wall blocks. The loading doors on Merrimac Street, needed by the
story's box truck, the other sides, the roof and the marks on the parking lot are estimates. The name on the sign is the script's fictional company.
"""
import math
import numpy as np
import scene as sc
from scene import tube, skirt
from downtown import K, fixed
from midtown import local
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up

P = [(-90.31, 1996.07), (-74.36, 2029.69), (-69.95, 2027.6), (-67.45, 2032.87), (-62.96, 2030.74), (-57.9, 2042.39), (-93.45, 2044.61), (-93.68, 2042.75), (-98.37, 2043.03), (-98.22, 2044.7), (-105.55, 2045.09), (-106.64, 2015.13), (-103.23, 2014.81), (-108.12, 2004.52)]
O = local(P, P[0], P[1]); L = math.dist(P[0], P[1]); BASE, H, LIFT = 2.75, 4.4, .6; B, C, M, J = 'rsf_block', 'rsf_cream', 'rsf_metal', 'rsf_joint'
BAYS = [7.6, 12.0, 16.4, 21.4, 25.8, 30.2]; F0, F1 = 2.75, 3.42            # the brown metal eave runs from the first to the last; its cream board carries the lettering
# game ground in front, cm above 2.5 m: rows every 4 m outward from the wall, columns every 4 m along it from x = -4 (sampled December 29, 2026)
LOT = [[16, 20, 20, 21, 25, 30, 32, 31, 30, 25, 21, 18], [10, 16, 16, 15, 16, 19, 20, 20, 17, 13, 11, 8], [4, 9, 10, 7, 5, 5, 6, 6, 4, 2, -1, -4], [-2, 2, 2, 0, -2, -3, -2, -1, -2, -5, -8, -10], [-9, -7, -6, -7, -7, -6, -4, -3, -4, -7, -10, -11]]

U = np.subtract(O[6], O[5])/math.dist(O[5], O[6]); V = (U[1], -U[0])                       # along Merrimac Street and out toward it


def ground(x, y):
    """Height of the game's ground in front of the wall, from the base."""
    a, b = min(max((x+4)/4, 0), 10.999), min(max(-y/4, 0), 3.999); i, j = int(b), int(a); u, v = a-j, b-i
    return ((LOT[i][j]*(1-u)+LOT[i][j+1]*u)*(1-v)+(LOT[i+1][j]*(1-u)+LOT[i+1][j+1]*u)*v)/100+2.5-BASE


def sheet(s, x0, x1, y0, y1, mat, lift, step=4.):
    n, m = max(1, math.ceil((x1-x0)/step)), max(1, math.ceil((y1-y0)/step)); g = lambda x, y: (x, y, ground(x, y)+lift)
    for i in range(n):
        for j in range(m): a, b, c, d = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n, y0+(y1-y0)*j/m, y0+(y1-y0)*(j+1)/m; s.quad([g(a, c), g(b, c), g(b, d), g(a, d)], mat, uv=[(a, c), (b, c), (b, d), (a, d)], dens=.25)


def blocks(w, a, b, z0, z1, d=0., cross=.4, holes=()):
    """Painted concrete block: the wall and its joints. holes = (left, right, bottom, top)."""
    X = sorted({a, b, *[v for h in holes for v in h[:2]]})
    for u, v in zip(X, X[1:]):
        gaps = sorted((h[2], h[3]) for h in holes if h[0] <= u and h[1] >= v); z = z0
        for lo, hi in gaps+[(z1, z1)]: w.face(u, v, z, lo, d, B, **Q); z = hi
        for i in range(math.ceil(z0/.2), int(z1/.2)+1):
            if not any(lo-.01 < i*.2 < hi+.01 for lo, hi in gaps): w.face(u, v, i*.2-.006, i*.2+.006, d+.004, J, dens=.5)
        if cross:
            for i in range(math.ceil((u+.05)/cross), int((v-.05)/cross)+1):
                z = z0
                for lo, hi in gaps+[(z1, z1)]: w.face(i*cross-.005, i*cross+.005, z, lo, d+.004, J, dens=.5); z = hi


def rollup(w, c, h, top):
    """Steel roll-up door with a dock bumper on each side."""
    w.box(c-h, c+h, .0, top, -.26, -.2, 'rsf_door', 'f', **K); [w.box(c-h, c+h, z, z+.03, -.2, -.17, 'rsf_door', 'fb', dens=.3) for z in np.arange(.3, top-.1, .3)]
    for g in (-1, 1): w.side(c+g*h, 0, top, -.26, 0, C, g < 0, **K); w.box(c+g*(h+.12)-.08, c+g*(h+.12)+.08, 0, top+.12, 0, .05, 'steel', 'flrt', **K); tube(w.s, [w.pt(c+g*(h+.45), -.4, .55), w.pt(c+g*(h+.45), 1.05, .55)], .09, 'yellow', 8)
    w.flat(c-h, c+h, top, -.26, 0, C, False, **K); w.box(c-h-.2, c+h+.2, top+.02, top+.3, 0, .28, 'steel', 'flrtb', **K)


def front(s):
    w = edge(s, O[0], O[1], 0); E0, E1 = BAYS[2], BAYS[3]
    blocks(w, 0, BAYS[0], -.3, H, 0, .4, [(5.6, 6.5, 2.3, 2.9)]); fixed(w, 5.6, 6.5, 2.3, 2.9, -.12, 'steel', None, 0); [w.side(u, 2.3, 2.9, -.2, 0, C, r, **K) for u, r in ((5.6, True), (6.5, False))]; w.flat(5.6, 6.5, 2.3, -.2, 0, C, True, **K); w.flat(5.6, 6.5, 2.9, -.2, 0, C, False, **K); blocks(w, BAYS[5], L, -.3, H)
    for i, (a, b) in enumerate(zip(BAYS, BAYS[1:])):
        if i == 2: continue
        blocks(w, a, b, -.3, H, 0, .2); c = (a+b)/2; w.box(c-.55, c+.55, 2.5, 2.7, 0, .03, 'dark', 'flrtb', **K)                       # a dark vent slot high in every bay
    [w.box(u-.17, u+.17, -.3, F0+.1, 0, .16, C, 'flr', **K) for u in BAYS]
    # entrance: a recess, the dark glass doors in the middle, plain panels beside them
    R = 1.3; w.side(E0, -.3, H, -R, 0, B, True, **Q); w.side(E1, -.3, H, -R, 0, B, False, **Q); m = (E0+E1)/2; blocks(w, E0, m-1.15, -.3, F0+.2, -R, .2); blocks(w, m+1.15, E1, -.3, F0+.2, -R, .2); w.face(m-1.15, m+1.15, 2.5, F0+.2, -R, C, **K); w.flat(E0, E1, .21, -R, .02, 'rsf_walk', True, **K); w.flat(E0, E1, F0+.1, -R, .02, 'wpaint', False, **K)
    [fixed(w, m+g, m+g+1.15, .16, 2.32, -R+.02, 'black', (m-1.15, .16), 2, True, .08) for g in (-1.15, 0)]; w.box(m-1.2, m+1.2, 2.32, 2.5, -R, -R+.06, 'black', 'fb', **K); [tube(s, [w.pt(m+g*.12, .95, -R+.1), w.pt(m+g*.12, 1.35, -R+.1)], .018, 'steel', 6) for g in (-1, 1)]
    # the eave: cream board and brown standing-seam slope, brought forward over the entrance
    def eave(a, b, d0, d1, top):
        w.box(a, b, F0, F1, d0, d1, C, 'flrb', **K); w.box(a-.02, b+.02, F1, F1+.05, d0, d1+.03, M, 'flrt', **K); w.flat(a, b, F0-.004, d0, d1-.03, 'wpaint', False, **Q); p = [w.pt(a, F1+.05, d1), w.pt(b, F1+.05, d1), w.pt(b-.75, top, d0+.05), w.pt(a+.75, top, d0+.05)]; up(s, p, M); n = round((b-a)/.42)
        for i in range(1, n):
            u = a+(b-a)*i/n; t = min(1, (u-a)/.75, (b-u)/.75); lo, hi = np.array(w.pt(u, F1+.05, d1)), np.array(w.pt(u, F1+.05+(top-F1-.05)*t, d1+(d0+.05-d1)*t)); o = np.array([0, 0, .035]); e = w.u*.012; s.quad([lo-e+o, lo+e+o, hi+e+o, hi-e+o], 'rsf_seam', dens=.4); s.quad([lo-e, lo-e+o, hi-e+o, hi-e], 'rsf_seam', dens=.5); s.quad([lo+e+o, lo+e, hi+e, hi+e+o], 'rsf_seam', dens=.5)
        for q in ([w.pt(a, F1+.05, d0), w.pt(a, F1+.05, d1), w.pt(a+.75, top, d0+.05)], [w.pt(b, F1+.05, d1), w.pt(b, F1+.05, d0), w.pt(b-.75, top, d0+.05)]): s.quad([*q, q[2]], M, **K)
    eave(BAYS[0]-.35, BAYS[5]+.35, 0, 1.0, H+.02); eave(E0-.15, E1+.15, .99, 1.95, H-.28); w.box(E0+.6, E1-.6, H-.3, H-.24, .3, 1.06, M, 'flrt', **K)
    w.sign('name', (BAYS[0]+E0)/2-.1, (F0+F1)/2, 1.02, 7.4, .5); w.sign('number', m+.2, (F0+F1)/2, 1.97, 1.7, .56); w.sign('goods', (E1+BAYS[5])/2+.1, (F0+F1)/2, 1.02, 8.2, .5)


def lot(s):
    """Concrete walk along the wall, asphalt with worn yellow stalls, and the public sidewalk."""
    sheet(s, 0, L-.1, -1.5, 0, 'rsf_walk', .15); x0, x1 = 0., L-.1; n = 10; g = lambda x, y, z=0: (x, y, ground(x, y)+z)
    for i in range(n): a, b = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n; s.quad([g(a, -1.5, -.1), g(b, -1.5, -.1), g(b, -1.5, .13), g(a, -1.5, .15)], 'rsf_walk', dens=.3)
    s.quad([g(0, 0, -.1), g(0, -1.5, -.1), g(0, -1.5, .13), g(0, 0, .15)], 'rsf_walk', **K); sheet(s, 0, L+4.4, -14.2, -1.5, 'rsf_lot', .07); sheet(s, 0, L+4.4, -16.4, -14.2, 'rsf_walk', .08)
    for i in range(12): x = 1.2+i*2.8; sheet(s, x-.05, x+.05, -6.6, -1.7, 'rsf_line', .08, 5.)
    sheet(s, 1.2, 32., -6.65, -6.55, 'rsf_line', .08)
    for i in range(6): x = 3.8+i*5.6; w = edge(s, (x-.9, -2.0), (x+.9, -2.0)); z = ground(x, -2.)+.06; w.box(0, 1.8, z, z+.13, -.15, 0, 'dconc', 'flrt', **K)


def build(s):
    front(s); lot(s); n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; w = edge(s, a, b, 40*i); l = math.dist(a, b)
        if i == 5:                                                      # Merrimac Street: two loading doors and a staff door
            D = [(13.5, 1.8, 3.7), (19.0, 1.8, 3.7)]; blocks(w, 0, l, -.6, H, 0, .4, [(c-h, c+h, -.6, t) for c, h, t in D]+[(23.6, 24.6, -.6, 2.15)]); [rollup(w, *d) for d in D]; [w.box(c-h, c+h, -.6, .0, -.26, 0, 'dconc', 'ft', **K) for c, h, _ in D]
            w.box(23.6, 24.6, 0, 2.15, -.12, -.08, 'rsf_metal', 'f', **K); w.box(23.6, 24.6, -.6, 0, -.12, 0, 'dconc', 'ft', **K); [w.side(u, 0, 2.15, -.12, 0, C, r, **K) for u, r in ((23.6, True), (24.6, False))]; w.box(23.45, 24.75, 2.2, 2.35, 0, .6, M, 'flrtb', **K); w.sign('dock', 16.25, 4.05, .02, 3.6, .3)
            [tube(s, [w.pt(c, 4.1, .02), w.pt(c, 4.2, .3), w.pt(c, 4.05, .42)], .025, 'black', 6) for c in (10.8, 21.8)]
        else: blocks(w, 0, l, -.6, H, 0, .4 if l < 14 and i < 5 else 0)
        w.box(0, l, H-.02, H+.1, -.3, .04, M, 'flrt', **K)
    w = edge(s, O[0], O[1], 0); [w.box(a, b, H-.02, H+.1, -.3, .04, M, 'flrt', **K) for a, b in ((0, BAYS[0]-.35), (BAYS[5]+.35, L))]
    flat_roof(s, O, H-.05); [prism(s, box(x, x+2.2, y, y+1.7), H-.1, H+1.1, 'panel', .2, 'steel') for x, y in ((10, 6), (22, 8), (30, 6))]; skirt(s, O+O[:1], 1.2, 'dconc')
    for q in s.P: q[:, 2] += LIFT                                       # the light bake puts its ground at zero, and part of the lot lies lower than the floor
    for q in s.signs: q['at'][2] += LIFT


PAVE = 0
TINT = {'rsf_block': 'c3ab80', 'rsf_joint': '85765a', 'rsf_cream': 'cbbd97', 'rsf_metal': '50453f', 'rsf_seam': '443a35', 'rsf_door': '9d9b94', 'rsf_lot': '3f3e3e', 'rsf_line': 'a8842f', 'rsf_walk': '86827a'}
SITE = dict(id='nys-building-6580751', unmapped=True, name='RSF Restaurant Supply', origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=BASE-LIFT, build=build, seed=1938, solids=[(H+LIFT, O)], clear=[[(0, -17), (L+4, -17), (L+4, -6), (L, 0), (0, 0)], [tuple(np.add(O[5], np.multiply(U, u))+np.multiply(V, v)) for u, v in ((10, 0), (10, 6), (22, 6), (22, 0))]])
