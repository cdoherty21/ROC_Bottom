"""Royal Cafe, 15 North Main Street, Fairport: a one-storey brick shop, built 1909 as the Sugar Bowl.

The front and the patio follow two photographs (looked at only). Outline: OpenStreetMap; height: LiDAR and the photograph. The sides and the back are estimates.
"""
import math
import numpy as np
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import frame_of, walk, cut, clap, sash, pane, door, awning

P0, P1 = (12344.808, -6007.447), (12346.769, -6002.225); BASE = -9.9; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE); L, D = 5.58, 14.07
BR, BK, MA, GR, CP, WD = 'royalcafe_brick', 'royalcafe_black', 'royalcafe_maroon', 'royalcafe_green', 'royalcafe_cap', 'royalcafe_wood'
F = G(2.8, -.6)+.42; E = F+4.75; O = box(0, L, 0, D)


def front(s):
    w = edge(s, O[0], O[1], 0); g = G(2.8, -.5); z1 = F+3.75; cut(w, 0, L, 0, E, [(.42, L-.42, g-.3, z1)], BR, .12)
    ops = [(1.0, 3.0, F+.62, F+2.15), (3.55, 4.4, F, F+2.3), (4.5, 5.1, F+.6, F+2.3)]; clap(w, .42, L-.42, g-.3, z1, BK, 'royalcafe_line', ops, -.12, .13)
    pane(w, 1.0, 3.0, F+.62, F+2.15, MA, -.1, .09, 2); w.box(.9, 3.1, F+.5, F+.62, -.12, -.02, MA, 'flrtb', **K); door(w, 3.55, 4.4, F, F+2.3, MA, -.12, .18); pane(w, 4.5, 5.1, F+.6, F+2.3, MA, -.1, .08); w.sign('gelato', 2.0, F+1.0, -.05, 1.5, .3)
    awning(w, -.05, L+.05, F+2.55, F+3.55, 1.05, [GR], .24); w.s.signs.append(dict(id='name', at=w.pt(2.05, F+3.29, .43), n=np.array([w.n[0]*.69, w.n[1]*.69, .72]), w=2.75, h=.46)); w.s.signs.append(dict(id='place', at=w.pt(2.05, F+2.86, .87), n=np.array([w.n[0]*.69, w.n[1]*.69, .72]), w=2.75, h=.42))
    # parapet: raised in the middle, with a dark cap and a brick diamond
    q = [(0, E), (0, E+.32), (.55, E+.32), (.55, E+.42), (2.3, E+.92), (2.3, E+1.14), (3.28, E+1.14), (3.28, E+.92), (5.03, E+.42), (5.03, E+.32), (L, E+.32), (L, E)]
    for (a, z0), (b, y0) in zip(q[1:-1], q[2:-1]):
        if b-a > .01: out(w, [w.pt(a, E, 0), w.pt(b, E, 0), w.pt(b, y0, 0), w.pt(a, z0, 0)], BR, **Q); r = edge(s, O[1], O[0], 40); out(r, [r.pt(L-b, E-.4, .3), r.pt(L-a, E-.4, .3), r.pt(L-a, z0, .3), r.pt(L-b, y0, .3)], BR, **Q); up(s, [w.pt(a, z0+.1, .09), w.pt(b, y0+.1, .09), w.pt(b, y0+.1, -.36), w.pt(a, z0+.1, -.36)], CP, **K); out(w, [w.pt(a, z0-.02, .09), w.pt(b, y0-.02, .09), w.pt(b, y0+.1, .09), w.pt(a, z0+.1, .09)], CP); s.quad([w.pt(a, z0-.02, 0), w.pt(b, y0-.02, 0), w.pt(b, y0-.02, .09), w.pt(a, z0-.02, .09)], CP, dens=.3)
        elif abs(y0-z0) > .05: w.side(a, min(z0, y0), max(z0, y0)+.1, -.36, .09, CP, y0 < z0, **K)
    for i in range(5):
        k = (2-abs(i-2))*.13+.07; w.box(L/2-k, L/2+k, E+.25+i*.075, E+.31+i*.075, 0, .025, BR, 'flrtb', dens=.2)
    # wooden step at the door
    for i, d in enumerate((1.05, .7)): prism(s, box(3.25, 4.75, -d, 0), 0, g+(F-g)*(i+1)/2-.02, WD, .15, WD)
    for x in (3.25, 4.75): [tube(s, [(x, y, g), (x, y, F+.85)], .045, WD, 5) for y in (-1.0, -.12)]; tube(s, [(x, -1.05, F+.72), (x, -.05, F+.9)], .045, WD, 5)


def patio(s):
    """Open concrete patio with red umbrellas, marble-topped tables and bistro chairs behind posts and chains, as in a customer photograph of 2023 or later; an older picture showed a fenced brick patio."""
    import streetlife as sl
    x0, x1, y0 = -1.2, 5.4, -7.0; g = lambda x, y: G(x, y)+.02; n = 6
    for i in range(n):
        for j in range(n): a, b, c, d = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n, y0-y0*j/n, y0-y0*(j+1)/n; s.quad([(a, c, g(a, c)), (b, c, g(b, c)), (b, d, g(b, d)), (a, d, g(a, d))], 'concrete', dens=.2)
    X = [(x0+(x1-x0)*i/3, y0) for i in range(4)]; Y = [(x0, y0+2.2), (x0, y0+4.4)]
    for run in (X, [X[0]]+Y):
        for p in run: prism(s, box(p[0]-.08, p[0]+.08, p[1]-.08, p[1]+.08), g(*p)-.1, g(*p)+.95, 'royalcafe_post', .4, 'royalcafe_post')
        for p, q in zip(run, run[1:]): tube(s, [(p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t, g(*p)+.8-.9*t*(1-t)) for t in np.linspace(0, 1, 7)], .016, 'cream', 4)
    for k, (x, y, u) in enumerate(((.5, -2.3, 0), (3.5, -2.9, 1), (.6, -5.3, 1), (3.7, -5.5, 1))):
        sl.round_table(s, x, y, g(x, y), 'marbletop', 4, 'cane', .43, .5+k)
        if u: sl.umbrella(s, x+.75, y+.35, g(x, y), 1.4, 'royalcafe_red', 2.45, 'steel', 4)
    [sl.grass(s, x0+.3+i*.72, y0-.5, G(x0+.3+i*.72, y0-.5), .95, 40+i) for i in range(9)]
    z = g(5., -1.9); lathe(s, (5., -1.9, z), [(.17, 0), (.24, .42), (.26, .42), (.26, .48), (0, .44)], 'mtgreen', 14, .2); sl.bush(s, 5., -1.9, z+.4, .42, 1.0, sl.GREEN, 71, 150)
    # feather banner, trash can, lamp with hanging baskets
    p = [(5.1, -4.4, g(5.1, -4.4)+t) for t in (0, 1.2, 2.4)]+[(5.05, -4.45, g(5.1, -4.4)+3.3), (4.8, -4.6, g(5.1, -4.4)+3.7)]; tube(s, p, .02, 'steel', 5); w = edge(s, (4.35, -4.86), (5.1, -4.4)); m = math.dist((4.35, -4.86), (5.1, -4.4)); z = g(5.1, -4.4)
    for sgn, e in ((1, w), (-1, edge(s, (5.1, -4.4), (4.35, -4.86)))):
        F_ = lambda u, h: e.pt(u if sgn > 0 else m-u, h, .012); q = [F_(m-.02, z+.9), F_(m-.02, z+3.2), F_(m-.4, z+3.62), F_(m-.62, z+3.0), F_(m-.62, z+1.15)]
        for t in ((0, 1, 4), (1, 3, 4), (1, 2, 3)): c = [q[i] for i in t]; c = c if np.dot(np.cross(c[1]-c[0], c[2]-c[0]), e.n) > 0 else c[::-1]; s.quad([c[0], c[1], c[2], c[2]], 'royalcafe_red', dens=.2)
        e.sign('feather', m-.32 if sgn > 0 else .32, z+2.1, .03, .5, .2)
    sl.bin_(s, 2.55, -.55, g(2.55, -.55), 'black', .42, .85)
    x, y = -1.0, -7.9; z = G(x, y); lathe(s, (x, y, z), [(.2, 0), (.2, .12), (.13, .2), (.12, .8), (.07, .9), (.055, 4.6), (0, 4.65)], 'black', 12, .2)
    for t in (-1, 1): tube(s, [(x, y, z+4.5), (x+t*.18, y, z+4.75), (x+t*.42, y, z+4.62), (x+t*.42, y, z+4.45)], .02, 'black', 5); lathe(s, (x+t*.42, y, z+4.12), [(0, .02), (.22, 0), (.1, .16), (.05, .33), (0, .34)], 'black', 10, .2); tube(s, [(x, y, z+3.2), (x+t*.55, y, z+3.2), (x+t*.55, y, z+3.0)], .014, 'black', 4); sl.bush(s, x+t*.55, y, z+2.35, .3, .62, sl.GREEN, 90+t, 110, 'royalcafe_red')


def build(s):
    front(s); patio(s)
    for i in (1, 2, 3):
        a, b = O[i], O[(i+1) % 4]; w = edge(s, a, b, 60*i); l = math.dist(a, b); q = [(c-.45, c+.45, F+.95, F+2.35) for c in ((3., 7., 11.) if i != 2 else (1.5,))]; dr = [(3.6, 4.5, F, F+2.1)] if i == 2 else []
        cut(w, 0, l, 0, E, q+dr, BR); [sash(w, (o[0]+o[1])/2, .45, o[2], o[3], MA, 0, .2, 0, sill='concrete') for o in q]; dr and door(w, *dr[0], MA)
        w.box(0, l, E, E+.08, -.3, .05, CP, 'flrtb', **K)
    flat_roof(s, O, E-.25); prism(s, box(1.5, 3., 8, 9.6), E-.3, E+.75, 'panel', .3, 'steel')


PAVE = 1
TINT = {'royalcafe_post': '3f4245', 'royalcafe_red': '8f1f24', 'royalcafe_brick': '8c4b3c', 'royalcafe_black': '2b2c33', 'royalcafe_line': '1b1c21', 'royalcafe_maroon': '4e1a22', 'royalcafe_green': '12402f', 'royalcafe_cap': '55302b', 'royalcafe_wood': '6e4a33', 'royalcafe_paver': '7d4a40', 'royalcafe_sage': '8ea58d'}
PAINT = {'royalcafe_brick': ('common', 4.3, .9, .7), 'royalcafe_paver': ('common', 3.6, .92, .45)}
SITE = dict(id='osm-way-1058403151', name='Royal Cafe', origin=P0, deg=DEG, base=BASE, build=build, seed=1909, solids=[(E+.3, O)], clear=[[(-1.6, -8), (5.9, -8), (5.9, 0), (-1.6, 0)]], forecourt=[(-2., -9.5), (8., -9.5), (8., 14), (5.5, 14), (5.5, .1), (-2., .1)])
