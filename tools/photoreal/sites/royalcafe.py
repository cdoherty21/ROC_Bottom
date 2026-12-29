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
    """Brick-paved patio with an iron fence, tables and two umbrellas."""
    x0, x1, y0 = -1.2, 5.4, -7.0; g = lambda x, y: G(x, y)+.02; n = 6
    for i in range(n):
        for j in range(n): a, b, c, d = x0+(x1-x0)*i/n, x0+(x1-x0)*(i+1)/n, y0-y0*j/n, y0-y0*(j+1)/n; s.quad([(a, c, g(a, c)), (b, c, g(b, c)), (b, d, g(b, d)), (a, d, g(a, d))], 'royalcafe_paver', uv=[(a, c), (b, c), (b, d), (a, d)], dens=.2)
    run = [((x0, -.05), (x0, y0)), ((x0, y0), (x1, y0)), ((x1, y0), (x1, -2.2))]
    for a, b in run:
        m = math.dist(a, b); P = lambda t: (a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t); k = max(2, round(m/2)); h = 1.12
        for i in range(k): p, q = P(i/k), P((i+1)/k); [tube(s, [(*p, g(*p)+z), (*q, g(*q)+z)], .018, 'black', 4) for z in (.12, .95, h)]; prism(s, box(p[0]-.035, p[0]+.035, p[1]-.035, p[1]+.035), g(*p)-.1, g(*p)+h+.08, 'black', .4, 'black')
        for t in np.arange(.11, m, .115)/m: p = P(t); z = g(*p); w = edge(s, a, b); u = t*m; w.face(u-.009, u+.009, z+.12, z+h, .001, 'black', dens=.3); r = edge(s, b, a); r.face(m-u-.009, m-u+.009, z+.12, z+h, .001, 'black', dens=.3)
    for x, y, big in ((.3, -2.2, 1), (3.6, -4.6, 1), (.6, -5.2, 0)):
        z = g(x, y); lathe(s, (x, y, z), [(.22, 0), (.04, .06), (.04, .7), (.46, .72), (.46, .75), (0, .75)], 'black', 12, .3)
        for t in (.4, 2.5, 4.6): c = (x+.85*math.cos(t), y+.85*math.sin(t)); prism(s, box(c[0]-.2, c[0]+.2, c[1]-.2, c[1]+.2), z+.42, z+.46, 'black', .4, 'black'); [tube(s, [(c[0]+i*.17, c[1]+j*.17, z), (c[0]+i*.17, c[1]+j*.17, z+.43)], .012, 'black', 4) for i in (-1, 1) for j in (-1, 1)]; e = (c[0]+.2*math.cos(t), c[1]+.2*math.sin(t)); tube(s, [(e[0]-.17*math.sin(t), e[1]+.17*math.cos(t), z+.44), (e[0]-.17*math.sin(t), e[1]+.17*math.cos(t), z+.86), (e[0]+.17*math.sin(t), e[1]-.17*math.cos(t), z+.86), (e[0]+.17*math.sin(t), e[1]-.17*math.cos(t), z+.44)], .014, 'black', 4)
        if big:
            tube(s, [(x, y, z), (x, y, z+2.55)], .025, WD, 6)
            for i in range(8): a, b = math.pi*i/4, math.pi*(i+1)/4; p, q = [(x+1.35*math.cos(v), y+1.35*math.sin(v), z+2.1) for v in (a, b)]; t = (x, y, z+2.6); s.quad([p, q, t, t], 'royalcafe_sage', dens=.15); s.quad([(q[0], q[1], q[2]-.015), (p[0], p[1], p[2]-.015), (x, y, z+2.585), (x, y, z+2.585)], 'royalcafe_sage', dens=.2)


def build(s):
    front(s); patio(s)
    for i in (1, 2, 3):
        a, b = O[i], O[(i+1) % 4]; w = edge(s, a, b, 60*i); l = math.dist(a, b); q = [(c-.45, c+.45, F+.95, F+2.35) for c in ((3., 7., 11.) if i != 2 else (1.5,))]; dr = [(3.6, 4.5, F, F+2.1)] if i == 2 else []
        cut(w, 0, l, 0, E, q+dr, BR); [sash(w, (o[0]+o[1])/2, .45, o[2], o[3], MA, 0, .2, 0, sill='concrete') for o in q]; dr and door(w, *dr[0], MA)
        w.box(0, l, E, E+.08, -.3, .05, CP, 'flrtb', **K)
    flat_roof(s, O, E-.25); prism(s, box(1.5, 3., 8, 9.6), E-.3, E+.75, 'panel', .3, 'steel')


PAVE = 1
TINT = {'royalcafe_brick': '8c4b3c', 'royalcafe_black': '2b2c33', 'royalcafe_line': '1b1c21', 'royalcafe_maroon': '4e1a22', 'royalcafe_green': '12402f', 'royalcafe_cap': '55302b', 'royalcafe_wood': '6e4a33', 'royalcafe_paver': '7d4a40', 'royalcafe_sage': '8ea58d'}
PAINT = {'royalcafe_brick': ('common', 4.3, .9, .7), 'royalcafe_paver': ('common', 3.6, .92, .45)}
SITE = dict(id='osm-way-1058403151', name='Royal Cafe', origin=P0, deg=DEG, base=BASE, build=build, seed=1909, solids=[(E+.3, O)]+[(2.5, q) for q in (box(-1.26, -1.14, -7.05, -.05), box(-1.2, 5.45, -7.06, -6.94), box(5.34, 5.46, -7.05, -2.2))], clear=[[(-1.6, -8), (5.9, -8), (5.9, 0), (-1.6, 0)]], forecourt=[(-2., -9.5), (8., -9.5), (8., 14), (5.5, 14), (5.5, .1), (-2., .1)])
