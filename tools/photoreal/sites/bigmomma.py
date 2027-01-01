"""Big Momma Rose Groceries, 759 North Clinton Avenue, corner of Siebert Place: a yellow gabled shop house with a red canopy, and a two-storey brick building behind it.

Front and south side read by eye off a photograph sent by the owner of this game on December 31, 2026 (looked at only). The paintings on the south wall and the portrait on the hanging sign are other people's work and are left out: those
walls are plain paint here. North and west sides are estimates. Place and size from the wider region's outline (Microsoft Building Footprints) and the State aerial. Frame: x north along North Clinton Avenue, y into the lot.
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

P0, P1 = (-1285.2, 2175.5), (-1285.2, 2184.5); DEG, AT = frame_of(P0, P1); L, F, D, B = 9., 1.5, 10.6, 22.6; BASE = round(float(terrain.height(*AT(4, -1)))+.25, 2)
YE, RE, RD, BK, BR, GY, WH, ST, CR, RF, CO, BU, GN, SG = ('bigmomma_'+n for n in ('yellow', 'red', 'redshade', 'black', 'brick', 'grey', 'white', 'shutter', 'cream', 'roof', 'concrete', 'blue', 'grille', 'sign')); G = -.9; EV, ZR, HB = 5.9, 8.5, 7.2


def front(s):
    w = edge(s, (0, 0), (L, 0), 1); z = 2.95; win = (3.6, 5.05, .95, 2.75); dr = (5.35, 6.9, .1, 2.6); pn = (7.35, 8.2, .95, 2.5); cut(w, 0, L, G, z, [win, dr, pn], BK, .15, side=RE); sc.glass(w, *win, -.15, 2, (3.2, .4), None, True); [w.box(u, u+.03, win[2], win[3], -.13, -.1, GN, 'flr', **K) for u in (3.95, 4.3, 4.65)]; w.box(win[0], win[1], 1.8, 1.84, -.13, -.1, GN, 'ftb', **K)
    w.face(*dr, -.15, ST, **K); [w.face(dr[0], dr[1], .1+.11*i, .118+.11*i, -.148, BK, dens=.25) for i in range(1, 23)]; w.face(*pn, -.15, RD, **K); [w.box(a-.14, a, G, z, 0, .05, RE, 'flr', **K) for a in (3.6, 5.35, 7.35)]; [w.box(b, b+.14, G, z, 0, .05, RE, 'flr', **K) for b in (5.05, 6.9, 8.2)]; w.box(3.46, 5.2, .8, .95, 0, .1, RE, 'flrtb', **K); w.box(5.1, 7.1, -.2, .1, 0, .6, CO, 'flrt', **K); [tube(s, [w.pt(u, -.1, 1.1), w.pt(u, .9, 1.1), w.pt(u, .9, .05)], .022, BK, 5, dens=.3) for u in (7.05,)]
    # canopy: a red sheet-metal slope with a deep fascia, hipped at the south end
    o, a, b, zl, zh = 1.05, -.75, L+.35, 2.95, 4.15; q = lambda u, v, t: w.pt(u, v, t); up(s, [q(a, zl+.5, o), q(b, zl+.5, o), q(b, zh, -F), q(a+1.5, zh, -F)], RE, dens=.12); up(s, [q(a, zl+.5, -F), q(a, zl+.5, o), q(a+1.5, zh, -F), q(a+1.5, zh, -F)], RE, dens=.12); w.box(a, b, zl, zl+.5, -.1, o, RE, 'flrb', **K); [w.face(a+(b-a)*i/22, a+(b-a)*i/22+.02, zl, zl+.5, o+.004, RD, dens=.15) for i in range(1, 22)]
    w.sign('name', 5.9, zl+.25, o+.02, 5.4, .34); w.box(a+.05, a+1.35, zl+.03, zl+.47, o, o+.06, CR, 'flrtb', **K); w.sign('open', a+.7, zl+.25, o+.075, 1.1, .32)
    u = edge(s, (0, F), (L, F), 5); W = [(2.0, .5), (4.55, .5), (7.0, .5)]; ops = [(c-h, c+h, 4.35, 6.1) for c, h in W]; cut(u, 0, L, 3.4, EV, [(a_, b_, c, min(d, EV)) for a_, b_, c, d in ops], YE, .12); k = (ZR-EV)/(L/2)
    n = 26
    for i in range(n):                                                       # gable above the eaves, with the window heads cut out of it
        z0, z1 = EV+(ZR-EV)*i/n, EV+(ZR-EV)*(i+1)/n; l, r = (z0-EV)/k, L-(z0-EV)/k; c = l
        for p, t in [(a_, b_) for a_, b_, lo, hi in ops if lo < (z0+z1)/2 < hi]+[(r, r)]:
            if p > c+.01: u.face(c, p, z0, z1, 0, YE, **Q)
            c = max(c, t)
    for c, h in W: sash(u, c, h, 4.35, 6.1, WH, 0., .12, 0); u.box(c-h-.14, c+h+.14, 6.1, 6.42, 0, .06, RE, 'flrtb', **K); u.box(c-h-.1, c+h+.1, 4.2, 4.35, 0, .1, RE, 'flrtb', **K); u.box(c+h, c+h+.1, 4.35, 6.1, 0, .03, RE, 'flr', **K)
    wgable(u, 0, L, 0, -(D-F), EV, ZR, RF, WH, .42)
    p, r = u.pt(8.2, 5.15, .05), u.pt(8.2, 5.35, 2.5); tube(s, [p, r], .035, BK, 6, dens=.3); tube(s, [u.pt(8.2, 6.6, .05), u.pt(8.2, 5.36, 1.9)], .012, BK, 4, dens=.3); x = 8.2
    for g in (-1, 1): m = edge(s, tuple(u.pt(x+g*.012, 0, 2.4 if g > 0 else .7)[:2]), tuple(u.pt(x+g*.012, 0, .7 if g > 0 else 2.4)[:2])); m.face(0, 1.7, 3.95, 5.1, 0, RE, **K); m.face(.07, 1.63, 4.02, 5.03, .006, SG, **K); m.sign('h1', .85, 4.8, .012, 1.35, .26); m.sign('h2', .85, 4.5, .012, 1.0, .3); m.sign('h3', .85, 4.2, .012, 1.1, .17)
    [tube(s, [u.pt(x, 5.08, t), u.pt(x, 5.3, t)], .012, BK, 4, dens=.3) for t in (.9, 2.2)]


def sides(s):
    w = edge(s, (0, D), (0, 0), 20); l = D; w.face(0, l, G, .15, .01, CO, **Q); w.face(0, l, .15, 3.1, 0, BU, **Q); w.box(0, l, 3.1, 3.22, 0, .1, WH, 'flrtb', **K); w.box(l-1.6, l+.02, 3.1, 4.5, 0, .05, RE, 'flrtb', **K); [w.face(l-1.6, l, 3.2+.2*i, 3.215+.2*i, .055, RD, dens=.2) for i in range(6)]
    W = [(2.1, .42), (3.9, .42), (6.9, .4)]; o = [(c-h, c+h, 4.0, 5.35) for c, h in W]; cut(w, 0, D-F, 3.2, EV, o, YE, .1); [sash(w, c, h, 4.0, 5.35, WH, 0., .1, .07) for c, h in W]; w.box(-.1, l-F+.4, EV-.18, EV-.02, 0, .42, WH, 'flrtb', **K)
    n = edge(s, (L, 0), (L, D), 24); cut(n, F, D, 3.2, EV, [(4., 4.8, 4., 5.35), (7.4, 8.2, 4., 5.35)], YE, .1); [sash(n, c, .4, 4., 5.35, WH, 0., .1, .07) for c in (4.4, 7.8)]; n.face(0, D, G, 3.2, 0, YE, **Q); n.box(F-.4, D, EV-.18, EV-.02, 0, .42, WH, 'flrtb', **K); up(s, [(0, F, 3.3), (L, F, 3.3), (L, 0, 3.3), (0, 0, 3.3)], RF, dens=.1)
    # brick building behind
    for i, (p, q) in enumerate((((0, B), (0, D)), ((L, D), (L, B)), ((L, B), (0, B)), ((0, D), (L, D)))):
        e = edge(s, p, q, 60+9*i); l = math.dist(p, q); low = 3.0 if i < 3 else 5.2; W = [c*l for c in ((.13, .47, .8) if i < 2 else (.25, .75) if i == 2 else ())]; o = [(c-.45, c+.45, 3.95, 5.65) for c in W]
        if i < 3: dr = [(l*.62-.5, l*.62+.5, .15, 2.35)] if i != 1 else []; cut(e, 0, l, G, low, dr, GY if i != 1 else BR, .12); [(e.face(*d, -.12, BK, **K), prism(s, [tuple(e.pt(u, 0, v)[:2]) for u, v in ((d[0]-.25, .02), (d[1]+.25, .02), (d[1]+.25, .8), (d[0]-.25, .8))], 2.5, 2.62, BK, .2, BK)) for d in dr]
        cut(e, 0, l, low, HB, o, BR, .14); [(sash(e, c, .45, 3.95, 5.65, WH, 0., .14, 0), e.box(c-.55, c+.55, 3.82, 3.95, 0, .07, CO, 'flrtb', **K)) for c in W]; e.box(0, l, 6.1, 6.2, 0, .07, BR, 'flrtb', **K); e.box(0, l, 6.62, 6.74, 0, .12, BR, 'flrtb', **K); m = round(l/.42); [e.box((j+.5)*l/m-.07, (j+.5)*l/m+.07, 6.35, 6.62, 0, .1, BR, 'flrb', dens=.15) for j in range(m)]; e.box(-.05, l+.05, HB-.12, HB, -.25, .1, CO, 'flrtb', **K)
    flat_roof(s, box(.1, L-.1, D+.1, B-.1), HB-.15, 'roof'); prism(s, box(3.6, 4.8, 15., 16.1), HB-.2, HB+.75, ST, .15, ST); prism(s, box(7.2, 7.8, 19., 19.6), HB-.2, HB+1., BR, .12, CO)
    e = edge(s, (0, B), (0, D), 80); [e.box(a, a+.18, 3.35, 3.5, 0, .28, WH, 'flrtb', **K) for a in (B-D-.35,)]


def build(s): front(s); sides(s)


TINT = {YE: 'b3a05c', RE: '8f1f1b', RD: '5c1512', BK: '232428', BR: '6d3226', GY: '54535b', WH: 'cfcfc8', ST: '7d8384', CR: 'd8cfa6', RF: '3d4043', CO: '8b8880', BU: '4a78a0', GN: '2c3a30', SG: 'dcd6c4'}
PAINT = {BR: ('common', 3.4, .8, .7)}
ROUGH = {RE: .45, ST: .5}
SITE = dict(id='msft-global-89e502915346ca197a79', unmapped=True, name='Big Momma Rose Groceries', origin=P0, deg=DEG, base=BASE, build=build, seed=759, solids=[(HB, box(0, L, 0, B))], clear=[box(-3, L+1, -4, B+1)])
