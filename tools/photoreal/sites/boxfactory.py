"""The Box Factory, 6 North Main Street, Fairport: the brick works beside the lift bridge, now cafes, shops and offices.

The canal side follows one photograph (a property listing) and the end wall a second one from the bridge side (both looked at only): the brick end with its
tall white windows, two roof towers, the clapboard block with a dark mansard edge, the brick lift tower, the low restaurant with a striped awning and porch.
Outline: OpenStreetMap; overall height: LiDAR. The Main Street front, the north side, all depths behind the brick wing and where the signs hang are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from deco import prism
from civic import Q, box, cells
from fitzhugh import flat_roof, up, out
from fourcorners import inset

C0, C1 = (12373.638, -6061.773), (12402.597, -6080.068); BASE = -10.; Z = lambda v: v-BASE
BR, SD, SH, W, R, M, TB_ = 'boxfactory_brick', 'boxfactory_siding', 'boxfactory_shade', 'boxfactory_trim', 'boxfactory_roof', 'boxfactory_metal', 'boxfactory_tower'
BRICK = [(0, 0), (13, 0), (13, 20), (-4, 42.23), (-18.71, 40.2), (-18.16, 36.98), (-22.65, 36.28), (-8.85, 12.45), (-2.25, 13.25), (-2.01, 9.8), (.02, 9.84)]
BLOCK = [(13, 9), (30.3, 9), (30.3, 39.9), (4.58, 36.), (3.38, 43.26), (-4, 42.23), (13, 20)]
LOWS = [(13, 0), (34.25, 0), (34.05, 21.5), (30.3, 21.5), (30.3, 9), (13, 9)]
TOWER = box(29.6, 33.6, 21.5, 25.6); T1, T2 = box(6.6, 12.2, .5, 5.7), box(1.4, 5.7, 3.6, 7.8)
CORN, EAVE, PORCH = Z(3.6), Z(5.5), Z(-5.2)


def window(w, c, h, lo, hi, d=0., dep=.2, rows=4, cols=2, trim=False):
    """White window with fine glazing bars; the opening is cut by cells() on brick, or sits on the boards with a casing."""
    e = d-dep+.09; sc.sash(w, c-h, c+h, lo, hi, e, (c-h-.8, lo-.8), hi-lo > 1.3, float(sc.rng.choice([0, 0, .25, .45])), None, .07, W)
    for i in range(1, cols): x = c-h+2*h*i/cols; w.face(x-.014, x+.014, lo+.1, hi-.07, e-.012, W, dens=.2)
    for i in range(1, rows):
        z = lo+(hi-lo)*i/rows
        if abs(z-(lo+hi)/2) > .1: w.face(c-h+.07, c+h-.07, z-.012, z+.012, e-.013, W, dens=.2)
    if trim: [w.box(*q, d-.02, d+.05, W, 'flrtb', **K) for q in ((c-h-.12, c-h, lo-.12, hi+.12), (c+h, c+h+.12, lo-.12, hi+.12), (c-h, c+h, hi, hi+.12), (c-h, c+h, lo-.12, lo))]
    else: w.box(c-h-.08, c+h+.08, lo-.14, lo, d-.05, d+.06, 'boxfactory_stone', 'flrtb', **K)


def siding(w, a, b, z0, z1, ops=(), d=0.):
    h = .19
    for i in range(int((z1-z0)/h+.99)):
        z, y = z0+i*h, min(z1, z0+(i+1)*h); u = a
        for p, q in sorted((o[0], o[1]) for o in ops if o[2]-.05 < (z+y)/2 < o[3]+.05)+[(b, b)]:
            if p-u > .01: w.s.quad([w.pt(u, z, d+.02), w.pt(p, z, d+.02), w.pt(p, y, d), w.pt(u, y, d)], SD, uv=[(u, z), (p, z), (p, y), (u, y)], **Q); w.face(u, p, z, z+.01, d+.022, SH, dens=.3)
            u = max(u, q)


def boards(w, L, z0, z1, wins, d=0., corners=True):
    """Clapboard wall with cased windows: wins = (centre, half, low, high)."""
    siding(w, 0, L, z0, z1, [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in wins], d); [window(w, c, h, lo, hi, d, .11, 4 if hi-lo > 1.5 else 2, 2 if h < .8 else 4, True) for c, h, lo, hi in wins]
    if corners: [w.box(x-.07, x+.07, z0, z1, d, d+.045, W, 'flr', **K) for x in (.07, L-.07)]


def brick(w, L, cs, foot, shop=(), half=.56, zfoot=None):
    """One brick wall in the rhythm of the canal end: tall windows, a row of small ones, tall windows again. shop = window numbers that reach the sidewalk."""
    zf = zfoot if zfoot is not None else Z(-7.6); a, b, c0, c1, e0, e1 = Z(-7.0), Z(-4.35), Z(-3.65), Z(-2.95), Z(-2.0), Z(1.55)
    if zf > .01: w.face(0, L, 0, zf, .06, 'boxfactory_stone', **Q); w.flat(0, L, zf, 0, .06, 'boxfactory_stone', True, **K)
    if not cs: w.face(0, L, zf, CORN, 0, BR, **Q)
    else:
        lo = {i: (max(zf, foot+.12) if i in shop else a) for i in range(len(cs))}; m = min(lo.values()); w.face(0, L, zf, m, 0, BR, **Q) if m > zf+.01 else None; x = 0
        for i, c in enumerate(cs):                                         # the lowest row can mix doors and windows, so it is cut one bay at a time
            n = (cs[i+1]+c)/2 if i+1 < len(cs) else L; h = 1.0 if i in shop else half; cells(w, x, n, m, Z(-4.0), BR, [(c, h, lo[i], b, 0)], 0, .24) if lo[i] > m+.01 else cells(w, x, n, m, Z(-4.0), BR, [(c, h, m, b, 0)], 0, .24); x = n
            if i in shop:
                f = lo[i]; w.box(c-h, c+h, f, f+.35, -.2, -.1, 'boxfactory_green', 'ft', **K); sc.sash(w, c-h, c-.02 if i % 2 else c+h, f+.35, b, -.1, (c-h-1, f), False, 0., .6, .07, 'boxfactory_green', 2)
                if i % 2: sc.sash(w, c+.02, c+h, f+.35, b, -.1, (c-h-1, f), False, 0., .6, .07, 'boxfactory_green', 2)
            else: window(w, c, half, lo[i], b)
        cells(w, 0, L, Z(-4.0), Z(-2.4), BR, [(c, half, c0, c1, 0) for c in cs]); cells(w, 0, L, Z(-2.4), CORN, BR, [(c, half, e0, e1, 0) for c in cs])
        for c in cs: window(w, c, half, c0, c1, rows=2); window(w, c, half, e0, e1, rows=6)
    w.box(0, L, Z(2.55), Z(2.68), 0, .06, BR, 'flrtb', **Q); n = max(1, round(L/.34)); [w.box((i+.25)*L/n, (i+.75)*L/n, Z(2.95), Z(3.2), 0, .08, BR, 'flrb', dens=.2) for i in range(n)]
    w.box(-.08, L+.08, Z(3.2), Z(3.45), 0, .13, BR, 'flrtb', **Q); w.box(-.12, L+.12, Z(3.45), CORN, -.3, .18, 'boxfactory_cap', 'flrtb', **K)
    for x in (.3, L-.3): w.box(x-.3, x+.3, zf, Z(2.55), 0, .07, BR, 'flr', **Q)


def hat(s, p, z, rise, over=.35):
    """Hipped roof on a small tower, with a deep white fascia."""
    E = inset(p, -over); c = np.mean(p, 0); n = len(p); I = inset(p, -.05)
    for i in range(n): a, b = E[i], E[(i+1) % n]; w = edge(s, a, b, 9*i); l = math.dist(a, b); w.face(0, l, z-.5, z, 0, W, **K); q = [(*a, z), (*b, z), (*c, z+rise)]; s.quad([*q, q[2]], R, uv=[(0, 0), (l, 0), (l/2, l*.6), (l/2, l*.6)], **K); a1, b1 = I[i], I[(i+1) % n]; s.quad([(*a, z-.5), (*a1, z-.5), (*b1, z-.5), (*b, z-.5)], W, dens=.2)


def turret(s, p, z0, z1, mat, seed, wins):
    for i in range(4):
        a, b = p[i], p[(i+1) % 4]; l = math.dist(a, b); w = edge(s, a, b, seed+i*7); v = wins(i, l)
        if v: rows = sorted({q[2:] for q in v}); y = [z0]+[(p_[1]+q_[0])/2 for p_, q_ in zip(rows, rows[1:])]+[z1]; [(cells(w, 0, l, y[j], y[j+1], mat, [(c, h, lo, hi, 0) for c, h, lo, hi in v if (lo, hi) == r]), [window(w, c, h, lo, hi, rows=4) for c, h, lo, hi in v if (lo, hi) == r]) for j, r in enumerate(rows)]
        else: w.face(0, l, z0, z1, 0, mat, **Q)
    hat(s, p, z1+.42, 1.5)


def restaurant(s):
    a, b, zf = 13., 34.25, Z(-8.8); top = PORCH
    n = 5; w = edge(s, (a, 1.6), (30.6, 1.6), 300); L = 17.6; v = [(1.8+i*2.8, 1.05, zf+.55, zf+2.35) for i in range(6)]; siding(w, 0, L, 0, top, [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in v]); [window(w, c, h, lo, hi, 0, .11, 1, 2, True) for c, h, lo, hi in v]
    w = edge(s, (30.6, 1.6), (30.6, 21.5), 310); L = 19.9; v = [(1.9+i*2.7, 1.05, zf+.55, zf+2.35) for i in range(7)]; v[3] = (v[3][0], .55, zf+.1, zf+2.3); siding(w, 0, L, 0, top, [(c-h-.1, c+h+.1, lo-.1, hi+.1) for c, h, lo, hi in v]); [window(w, c, h, lo, hi, 0, .11, 1, 2, True) for c, h, lo, hi in v]
    prism(s, [(24.5, 0), (34.25, 0), (34.05, 21.5), (30.6, 21.5), (30.6, 1.6), (24.5, 1.6)], 0, zf, 'boxfactory_stone', .1, 'boxfactory_deck')
    posts = [(24.6, .1), (27.8, .1), (31., .1), (34.1, .1)]+[(34.08, y) for y in (4.3, 8.6, 12.9, 17.2, 21.35)]
    for x, y in posts: prism(s, box(x-.09, x+.09, y-.09, y+.09), zf, top-.2, W, .1, W)
    for (x0, y0), (x1, y1) in zip(posts, posts[1:]):
        w = edge(s, (x0, y0), (x1, y1), 0); l = math.dist((x0, y0), (x1, y1)); w.box(0, l, top-.35, top-.05, -.1, .05, W, 'fb', **K); w.box(.1, l-.1, zf+.85, zf+.93, -.05, .03, W, 'ftb', **K); m = int(l/.22); [w.face(u-.02, u+.02, zf+.1, zf+.85, 0, W, dens=.2) for u in np.linspace(.2, l-.2, m)]
    z1 = Z(-3.5); o = .45                                                 # standing-seam roof, hipped at the corner
    up(s, [(24.3, -o, top), (b+o, -o, top), (30.3, 9, z1), (24.3, 9, z1)], M, dens=.1); up(s, [(b+o, -o, top), (34.05+o, 21.5, top), (30.3, 21.5, z1), (30.3, 9, z1)], M, dens=.1)
    e = edge(s, (24.3, -o), (b+o, -o)); e.face(0, b+o-24.3, top-.14, top, 0, W, **K); e = edge(s, (b+o, -o), (34.05+o, 21.5)); e.face(0, 21.95, top-.14, top, 0, W, **K); s.quad([(24.3, -o, top-.01), (24.3, 1.6, top-.01), (b+o, 1.6, top-.01), (b+o, -o, top-.01)], W, dens=.2); s.quad([(30.6, 1.6, top-.01), (30.6, 21.5, top-.01), (34.5, 21.5, top-.01), (b+o, 1.6, top-.01)], W, dens=.2)
    for i in range(24): x = 24.6+i*.42; t = (min(x, 30.3)-24.3)/6 if x > 30.3 else 1; hi = 9. if x <= 30.3 else 9-(x-30.3)/(b+o-30.3)*9.45; f = lambda y: top+(z1-top)*(y+o)/(9+o); s.quad([(x-.015, -o, top+.03), (x+.015, -o, top+.03), (x+.015, hi, f(hi)+.03), (x-.015, hi, f(hi)+.03)], 'boxfactory_seam', dens=.4)
    for i in range(50): y = 21.2-i*.42; hi = 30.3 if y >= 9 else 30.3+(9-y)/9.45*(b+o-30.3); f = lambda x: top+(z1-top)*(b+o-x)/(b+o-30.3); s.quad([(b+o, y-.015, top+.03), (b+o, y+.015, top+.03), (hi, y+.015, f(hi)+.03), (hi, y-.015, f(hi)+.03)], 'boxfactory_seam', dens=.4)
    m = 30; za, zb = Z(-3.6), Z(-6.1)                                      # the striped awning
    for i in range(m):
        x, y = 13.1+11.2*i/m, 13.1+11.2*(i+1)/m; c = 'boxfactory_awning' if i % 2 else 'white'; up(s, [(x, -.7, zb), (y, -.7, zb), (y, 5, za), (x, 5, za)], c, dens=.12); s.quad([(x, 5, za-.03), (y, 5, za-.03), (y, -.7, zb-.03), (x, -.7, zb-.03)], c, dens=.2); w = edge(s, (x, -.7), (y, -.7)); w.face(0, y-x, zb-.35, zb, 0, c, dens=.2); s.quad([(y, -.695, zb-.35), (x, -.695, zb-.35), (x, -.695, zb), (y, -.695, zb)], c, dens=.2)
    k = [(24.3, -.7, zb), (24.3, 5, zb), (24.3, 5, za)]; s.quad([*k, k[2]], 'boxfactory_awning', dens=.2); [tube(s, [(x, -.6, 0), (x, -.6, zb-.05)], .035, W, 6) for x in (13.3, 17, 20.6, 24.2)]
    prism(s, box(13.05, 24.5, -.6, 1.6), 0, zf-.02, 'boxfactory_stone', .15, 'boxfactory_deck')
    for x, y, k in ((25.5, 5.6, 1.1), (27.2, 5.4, .9), (29, 5.2, 1.)): z = top+(z1-top)*(y+o)/(9+o); prism(s, box(x-k/2, x+k/2, y-.5, y+.5), z-.2, z+k, 'panel', .2, 'steel')


def build(s):
    L = lambda i: math.dist(BRICK[i], BRICK[(i+1) % len(BRICK)]); wall = lambda i: edge(s, BRICK[i], BRICK[(i+1) % len(BRICK)], 17*i)
    brick(wall(0), L(0), [1.35, 4.0, 5.75, 7.5, 9.25, 11.65], 0)                                   # the canal end, six windows wide
    w = wall(1); w.box(-.02, .1, 0, CORN, 0, .05, W, 'flr', **K); siding(w, .1, 9, 0, Z(3.4)); w.box(0, 20, Z(3.4), CORN, -.2, .1, W, 'ftb', **K); w.face(9, 20, Z(-4), CORN, 0, SD, **Q)
    brick(wall(3), L(3), [2.+i*2.17 for i in range(6)], Z(-8.6), zfoot=Z(-8.4)); w = wall(4); brick(w, L(4), [], 0, zfoot=Z(-8.4)); brick(wall(5), L(5), [2.27], Z(-8.3), zfoot=Z(-8.4))
    w = wall(6); l = L(6); n = 12; cs = [(i+.5)*l/n for i in range(n)]; brick(w, l, cs, Z(-7.0), shop=(1, 4, 5, 8, 9, 10), zfoot=Z(-8.4)); w.sign('clementine', l*.79, Z(-3.98), .05, 4.6, .5); w.sign('lulu', l*.375, Z(-3.98), .05, 3.2, .5)
    w = wall(7); l = L(7); brick(w, l, [1.6, 5.05], Z(-7.0), shop=(0,), zfoot=Z(-7.5)); brick(wall(8), L(8), [], 0, zfoot=Z(-7.5)); brick(wall(9), L(9), [], 0, zfoot=Z(-7.5)); w = wall(10); brick(w, L(10), [1.7, 4.0, 5.9, 8.2], Z(-7.0), zfoot=Z(-7.5)); w = wall(7); w.sign('name', 3.32, Z(2.05), .09, 5.2, .62)
    flat_roof(s, BRICK, CORN-.35); flat_roof(s, [tuple(p) for p in inset(BLOCK, .75)], EAVE+.7)
    for i in (*range(11),): a, b = BRICK[i], BRICK[(i+1) % 11]; w = edge(s, b, a, 0); w.face(0, math.dist(a, b), CORN-.35, CORN, .3, BR, dens=.3)
    turret(s, T1, CORN-.4, Z(6.8), BR, 100, lambda i, l: [(l/2, .62, Z(4.5), Z(6.3))] if i % 2 else [(l*.3, .5, Z(4.5), Z(6.3)), (l*.72, .5, Z(4.5), Z(6.3))]); turret(s, T2, CORN-.4, Z(6.1), BR, 130, lambda i, l: [(l/2, .6, Z(4.4), Z(5.8))])
    # the clapboard block and its mansard edge
    f = [Z(-3.0), Z(.2), Z(2.9)]; z0 = [0, 0, Z(-10), Z(-10), Z(-10), CORN-.4, CORN-.4]
    v = {0: [(2.3, 1.0, Z(2.6), Z(5.)), (5.6, .5, Z(2.6), Z(5.)), (9., .95, Z(2.6), Z(5.)), (13.8, 1.1, Z(2.6), Z(5.))], 1: [(c, .52, f[k]+(.4 if k else 0), f[k]+(1.9 if k else 1.2)) for k in range(3) for c in (1.6, 4.0, 6.4)]+[(c, .52, f[k]+.4, f[k]+1.9) for k in (0, 1, 2) for c in (19.5, 24.)]+[(21.6, .5, Z(-6.9), Z(-5.4))], 2: [(c, .52, f[k]+.4, f[k]+1.9) for k in range(3) for c in (3, 6.5, 10, 13.5, 17, 20.5, 24)], 3: [(3.7, .52, f[k]+.4, f[k]+1.9) for k in range(3)], 4: [(3.6, .6, f[k]+.4, f[k]+1.9) for k in range(3)], 5: [(c, .6, Z(4.0), Z(5.1)) for c in (4, 8, 12, 16, 20, 24)], 6: []}
    for i in range(7): a, b = BLOCK[i], BLOCK[(i+1) % 7]; l = math.dist(a, b); boards(edge(s, a, b, 200+i*11), l, z0[i], EAVE, [q for q in v[i] if q[0]+q[1] < l], 0)
    O_, I_ = inset(BLOCK, -.4), inset(BLOCK, .75)
    for i in range(7):
        j = (i+1) % 7; w = edge(s, O_[i], O_[j]); l = math.dist(O_[i], O_[j]); w.face(0, l, EAVE-.2, EAVE, 0, W, **K); s.quad([(*O_[i], EAVE-.2), (*BLOCK[i], EAVE-.2), (*BLOCK[j], EAVE-.2), (*O_[j], EAVE-.2)], W, dens=.2); s.quad([(*O_[i], EAVE), (*O_[j], EAVE), (*I_[j], EAVE+1.7), (*I_[i], EAVE+1.7)], R, uv=[(0, 0), (l, 0), (l, 1.9), (0, 1.9)], **Q); w = edge(s, I_[j], I_[i]); w.face(0, math.dist(I_[i], I_[j]), EAVE+.7, EAVE+1.7, 0, R, dens=.3)
    # a lower room in front of the block, under a shed roof, with a ribbon of windows
    A = box(13.02, 26.2, 5., 9.); zt = Z(1.45); w = edge(s, A[0], A[1], 260); boards(w, 13.18, Z(-5), zt, [(1.3+i*1.75, .68, Z(-.35), Z(1.1)) for i in range(7)]); w = edge(s, A[1], A[2], 270); boards(w, 4, Z(-5), zt, [(2., .6, Z(-.6), Z(1.0))])
    out(w, [w.pt(0, zt, 0), w.pt(4, zt, 0), w.pt(4, Z(2.35), 0), w.pt(3.9, Z(2.33), 0)], SD, **Q); up(s, [(12.9, 4.6, zt-.02), (26.6, 4.6, zt-.02), (26.6, 9, Z(2.35)), (12.9, 9, Z(2.35))], R, dens=.1); w = edge(s, (12.9, 4.6), (26.6, 4.6)); w.face(0, 13.7, zt-.2, zt-.02, 0, W, **K); s.quad([(12.9, 4.6, zt-.2), (12.9, 5, zt-.2), (26.6, 5, zt-.2), (26.6, 4.6, zt-.2)], W, dens=.2)
    turret(s, TOWER, 0, Z(9.6), TB_, 160, lambda i, l: [(l/2, .62, Z(4.2), Z(6.2)), (l/2, .5, Z(7.3), Z(9.1))] if i == 1 else [])
    restaurant(s)
    prism(s, box(-9, -7.2, 27, 28.6), CORN-.4, CORN+1.1, 'panel', .3, 'steel'); prism(s, box(2, 4, 16, 17.5), CORN-.4, CORN+1., 'panel', .3, 'steel')


PAVE = 0
TINT = {'boxfactory_brick': '8f4f40', 'boxfactory_siding': '7b786b', 'boxfactory_shade': '67655a', 'boxfactory_trim': 'cfcfc8', 'boxfactory_roof': '55575a', 'boxfactory_metal': '5e5a56', 'boxfactory_seam': '4d4a47', 'boxfactory_tower': '9c6246', 'boxfactory_stone': 'a49d90', 'boxfactory_cap': '6c4238',
        'boxfactory_green': '2f4a3e', 'boxfactory_awning': '2f6651', 'boxfactory_deck': '857a6c'}
PAINT = {'boxfactory_brick': ('common', 3.7, .88, .7), 'boxfactory_tower': ('common', 3.9, .88, .7), 'boxfactory_stone': ('pale', [1.12, 1.06, .95], .9, .7)}
SITE = dict(id='osm-way-120105986', name='The Box Factory', origin=C0, deg=math.degrees(math.atan2(C1[1]-C0[1], C1[0]-C0[0])), base=BASE, build=build, seed=1900, solids=[(EAVE+1.5, BLOCK), (CORN, BRICK), (Z(9.6), TOWER), (PORCH, [(13, 1.4), (30.6, 1.4), (30.6, 9), (13, 9)])], clear=[LOWS, [(28, 21), (36, 21), (36, 42), (28, 42)]])
