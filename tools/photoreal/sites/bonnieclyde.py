"""58 South Main Street, Fairport: the Fairport National Bank of the 1920s, tan brick with granite pilasters and leafy capitals, now the Bonnie & Clyde restaurant.

The front was measured off a straight-on photograph (Visit Rochester; the owner of this game supplied the 585 magazine one that shows the same front) and scaled to the mapped width; the south side with its patio follows a second one from the corner.
Outline: OpenStreetMap, height LiDAR. The north side is assumed to match the south, and the back is an estimate. The old bank's three carved letters over the door are kept as plain letters. The old drive-through roof beside it is gone in the photographs and is removed here. No restaurant sign shows in the photographs, so none is invented.
Building frame: origin at the south corner of the front, x along South Main Street toward the canal, y into the block.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K, dentils
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from granite import lathe_dir
from village import frame_of, cut, lights, door

P0, P1 = (12341.243, -6272.884), (12341.749, -6260.839); BASE = -2.3; DEG, AT = frame_of(P0, P1); L, D = 12.05, 24.2; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
BR, GR, SM, JT, BK, WD, IR, CO, UM, SR, RF, MB = ('bonnieclyde_'+n for n in ('brick', 'granite', 'smooth', 'joint', 'black', 'door', 'iron', 'coping', 'canvas', 'leafred', 'rock', 'mailblue'))
G = -1.; C = L/2; PB, PT, CT, AR, FZ, CN, BL, AT0, AT1 = .87, 6.38, 7.05, 7.55, 8.12, 8.82, 9.28, 9.94, 10.2; YB = 3.45; RZ = 8.2


def around(w, a, b, d, prof, mat):
    """Moulding on a flat pier that stands d off the wall, with its two returns: prof = (extra depth, height) pairs."""
    for (e0, z0), (e1, z1) in zip(prof, prof[1:]):
        out(w, [w.pt(a-e0, z0, d+e0), w.pt(b+e0, z0, d+e0), w.pt(b+e1, z1, d+e1), w.pt(a-e1, z1, d+e1)], mat, **K)
        for u, g in ((a, -1), (b, 1)): q = [w.pt(u+g*e0, z0, d+e0), w.pt(u+g*e0, z0, 0), w.pt(u+g*e1, z1, 0), w.pt(u+g*e1, z1, d+e1)]; w.s.quad(q if g > 0 else [q[1], q[0], q[3], q[2]], mat, **K)


def leafcap(w, u, z0, z1, hw, d):
    """Leafy capital: flared bell, two rows of curling leaves, corner scrolls and a slab."""
    h = z1-z0; k = dict(dens=.08); around(w, u-hw, u+hw, d, [(0, z0), (.03, z0+.04), (.01, z0+.08), (.03, z0+.55*h), (.12, z0+.88*h)], SM)
    for n, a, b, o in ((4, .06, .48, .1), (3, .3, .76, .14)):
        for i in range(n):
            x = u-hw+(i+.5)*2*hw/n; lw = hw/n*.86; w.s.grid(lambda s, t, x=x, a=a, b=b, o=o, lw=lw: tuple(w.pt(x+(s-.5)*2*lw*(1-.5*t*t), z0+h*(a+(b-a)*(t if t < .85 else .85-(t-.85)*.9)), d+.03+o*t**2.2+.03*math.cos((s-.5)*3.1))), 3, 4, SM, dens=.1)
    for g in (-1, 1): q = w.pt(u+g*(hw+.02), z0+.8*h, d+.1); [lathe_dir(w.s, q+w.n*o, w.n+w.u*g*.8, r, .05, 10, SM) for r, o in ((.11, 0), (.06, .04))]
    w.box(u-hw-.1, u+hw+.1, z0+.88*h, z1, 0, d+.17, SM, 'flrtb', **k)


def pilaster(w, u, hw=.35, d=.22):
    w.box(u-hw-.1, u+hw+.1, PB, PB+.12, 0, d+.12, GR, 'flrt', **K); around(w, u-hw, u+hw, d, [(.1, PB+.12), (.1, PB+.2), (.05, PB+.25), (.05, PB+.31), (0, PB+.34)], GR)
    w.box(u-hw, u+hw, PB+.34, PT, 0, d, GR, 'flr', **Q); [w.box(u-hw, u+hw, z-.009, z+.009, 0, d+.003, JT, 'flr', dens=.1) for z in (1.75, 2.9, 4.05, 5.2)]; leafcap(w, u, PT, CT, hw, d)


def entab(w, a, b, us, m0=1, m1=1):
    """Architrave, frieze with a disc over each pilaster, egg moulding, deep cornice, plain course, brick attic and cap."""
    d = .2; w.extrude(a, b, [(0, CT), (d, CT), (d, CT+.15), (d+.04, CT+.16), (d+.04, CT+.33), (d+.12, CT+.42), (d+.12, AR), (d-.02, AR)], GR, m0, m1, **K); e0, e1 = a-m0*(d-.02), b+m1*(d-.02); w.box(e0, e1, AR, FZ, 0, d-.02, GR, 'f', **Q)
    for u in us: sc.ring(w, u, (AR+FZ)/2, .135, .17, d+.012, d-.02, SM, 0, 2*math.pi, 20)
    [w.box(u-.009, u+.009, AR, FZ, 0, d-.017, JT, 'f', dens=.1) for u in np.arange(a+1.75, b-.5, 2.1)]
    w.extrude(a, b, [(d-.02, FZ), (d+.06, FZ+.05), (d+.06, FZ+.08)], GR, m0, m1, **K); dentils(w, a-m0*d, b+m1*d, FZ+.08, FZ+.19, d+.13, SM, .13); w.extrude(a, b, [(d, FZ+.08), (d, FZ+.2), (d+.18, FZ+.24), (.82, FZ+.3), (.82, FZ+.46), (.9, FZ+.62), (.9, CN), (.1, CN+.06)], GR, m0, m1, **K)
    [w.box(u-.009, u+.009, FZ+.3, FZ+.46, .8, .823, JT, 'f', dens=.1) for u in np.arange(a+.9, b, 2.1)]
    w.box(a-.1*m0, b+.1*m1, CN, BL, 0, .1, GR, 'ft', **Q); w.face(a-.02*m0, b+.02*m1, BL, AT0, .02, BR, **Q); w.extrude(a, b, [(.02, AT0), (.1, AT0+.05), (.1, AT0+.1), (.24, AT0+.14), (.24, AT1), (-.35, AT1+.02)], CO, m0, m1, **K)


def panes(w, a, b, cols, zs, small=2):
    """Black steel window: posts and bars, with thin lines dividing each light in four."""
    d = -.16; lo, hi = zs[0], zs[-1]; X = [a+(b-a)*c for c in cols]
    for x0, x1 in zip(X, X[1:]):
        for z0, z1 in zip(zs, zs[1:]):
            sc.glass(w, x0, x1, z0, z1, d-.05, 0, (a-1.5, .1), None, None); w.box(x0, x1, (z0+z1)/2-.012, (z0+z1)/2+.012, d-.05, d-.03, BK, 'f', dens=.15); n = small if x1-x0 < 1.1 or small > 2 else 3
            for i in range(1, n): x = x0+(x1-x0)*i/n; w.box(x-.012, x+.012, z0, z1, d-.05, d-.03, BK, 'f', dens=.15)
    for x in X: w.box(max(a, x-.045), min(b, x+.045), lo, hi, d-.07, d+.04, BK, 'flr', dens=.15)
    for z in zs: w.box(a, b, max(lo, z-.045), min(hi, z+.045), d-.07, d+.035, BK, 'ftb', dens=.15)
    for q in ((a-.09, a, lo-.09, hi+.09), (b, b+.09, lo-.09, hi+.09), (a, b, hi, hi+.09), (a, b, lo-.09, lo)): w.box(*q, -.05, .05, BK, 'flrtb', **K)


def doorway(w):
    """Carved granite door frame with a scrolled shield above."""
    a, b = C-.78, C+.78; k = dict(dens=.15)
    for g in (-1, 1): p = lambda u: C+g*u; J = lambda u0, u1, *r, **o: w.box(*sorted((p(u0), p(u1))), *r, **o); J(.78, .98, 0, 2.95, -.3, .1, GR, 'flrt', **K); J(.98, 1.16, 0, 3.1, 0, .16, SM, 'flrt', **K); [w.box(p(1.07)-.05, p(1.07)+.05, z, z+.07, .16, .19, GR, 'flrtb', **k) for z in np.arange(.35, 3., .115)]; J(1.16, 1.3, 0, 3.1, 0, .08, GR, 'flrt', **K)
    w.box(a, b, 2.75, 2.95, -.3, .1, GR, 'fb', **K); w.box(C-1.16, C+1.16, 2.95, 3.1, 0, .16, SM, 'flrtb', **K); [w.box(u-.05, u+.05, 3.0, 3.06, .16, .19, GR, 'flrtb', **k) for u in np.arange(C-1.05, C+1.06, .115)]
    w.box(C-1.16, C+1.16, 3.1, 3.5, 0, .12, JT, 'flr', **K)
    for g in (-1, 1):
        for i in range(4): u = C+g*(.27+i*.25); sc.ring(w, u, 3.3+.03*(-1)**i, .06, .105, .16, .12, SM, 0, 2*math.pi, 12); sc.ring(w, u, 3.3+.03*(-1)**i, .0, .03, .17, .12, SM, 0, 2*math.pi, 8)
    lathe(w.s, tuple(w.pt(C, 3.16, .14)), [(.06, 0), (.13, .1), (.13, .22), (.08, .32)], SM, 12, dens=.15)
    w.extrude(C-1.2, C+1.2, [(.12, 3.5), (.2, 3.54), (.24, 3.62), (.42, 3.68), (.46, 3.8), (.0, 3.86)], GR, 1, 1, **K)
    # shield with sweeping sides
    H = [(0., 1.2), (.08, 1.12), (.2, .86), (.34, .66), (.5, .54), (.62, .5)]; z0 = 3.84
    for (h0, w0), (h1, w1) in zip(H, H[1:]):
        out(w, [w.pt(C-w0, z0+h0, .3), w.pt(C+w0, z0+h0, .3), w.pt(C+w1, z0+h1, .3), w.pt(C-w1, z0+h1, .3)], SM, **K)
        for g in (-1, 1): q = [w.pt(C+g*w0, z0+h0, .36), w.pt(C+g*w1, z0+h1, .36), w.pt(C+g*w1, z0+h1, -.05), w.pt(C+g*w0, z0+h0, -.05)]; up(w.s, q, SM, **K)
        for g in (-1, 1): tube(w.s, [w.pt(C+g*w0*.97, z0+h0, .32), w.pt(C+g*w1*.97, z0+h1, .32)], .05, GR, 6, dens=.2)
    n = 20; E = [(C+.43*math.cos(2*math.pi*i/n), z0+.82+.46*math.sin(2*math.pi*i/n)) for i in range(n)]
    for p, q in zip(E, E[1:]+E[:1]): out(w, [w.pt(*p, .38), w.pt(*q, .38), w.pt(C, z0+.82, .44), w.pt(C, z0+.82, .44)], SM, **K); w.s.quad([w.pt(*p, .38), w.pt(*p, -.05), w.pt(*q, -.05), w.pt(*q, .38)], SM, **K); tube(w.s, [w.pt(*p, .39), w.pt(*q, .39)], .04, GR, 5, dens=.2)
    w.box(C-.28, C+.28, z0+1.22, z0+1.33, -.05, .42, GR, 'flrtb', **K); w.sign('letters', C, z0+.84, .455, .5, .42)
    for g in (-1, 1): [lathe_dir(w.s, w.pt(C+g*u, z0+h, .36), w.n, r, .06, 12, GR) for u, h, r in ((.5, .5, .11), (.46, 1.14, .1), (1.12, .1, .1))]; [w.s.grid(lambda s_, t, g=g, u=u, h=h: tuple(w.pt(C+g*(u+g*(s_-.5)*.16*(1-t*.5)), z0+h+t*.2, .31+.06*t*t)), 2, 3, GR, dens=.15) for u, h in ((.3, .1), (.5, .08), (.7, .06))]
    d = -.3; w.flat(a, b, .02, d-.1, .3, GR, True, **K); m = 'bonnieclyde_door'
    for l, r, g in ((a+.04, C-.01, 1), (C+.01, b-.04, -1)): sc.glass(w, l+.1, r-.1, .3, 2.05, d-.04, 0, (l-1, .05), None, True); [w.box(*q, d-.06, d, m, 'flrtb', **K) for q in ((l, l+.1, .03, 2.15), (r-.1, r, .03, 2.15), (l+.1, r-.1, .03, .3), (l+.1, r-.1, 2.05, 2.15))]; u = C-g*.13; tube(w.s, [w.pt(u, .95, d+.01), w.pt(u, .95, d+.08), w.pt(u, 1.3, d+.08), w.pt(u, 1.3, d+.01)], .014, 'steel', 5, dens=.2)
    w.box(C-.03, C+.03, .03, 2.15, d-.08, d-.03, m, 'f', **K); w.box(C-1.3, C+1.3, G, .02, 0, .3, GR, 'flrt', **K); w.box(a, b, 2.15, 2.24, d-.06, d+.02, m, 'ftb', **K); sc.glass(w, a, b, 2.24, 2.75, d-.04, 0, (a-1, .05), None, True); [w.box(*q, d-.06, d+.01, m, 'flrtb', **K) for q in ((a, a+.04, .03, 2.75), (b-.04, b, .03, 2.75), (a, b, 2.7, 2.75))]


def front(s):
    w = edge(s, (0, 0), (L, 0), 1); U = [C+o for o in (-5.47, -4.51, -2.09, 2.09, 4.51, 5.47)]; o = [(C-3.9, C-2.63, 1., 6.5), (C+2.63, C+3.9, 1., 6.5), (C-1.49, C+1.49, 3.78, 6.5), (C-.78, C+.78, 0, 2.75)]
    cut(w, 0, L, G, CT, o, BR, .3); [pilaster(w, u) for u in U]; z = [1., 2.35, 3.75, 5.15, 6.5]
    for q in o[:2]: panes(w, q[0], q[1], (0, 1), z)
    panes(w, o[2][0], o[2][1], (0, .28, .72, 1), (3.78, 5.15, 6.5)); doorway(w)
    for a, b, d in ((-.36, C-1.62, .4), (C+1.62, L+.36, .4), (C-1.62, C-1.3, .2), (C+1.3, C+1.62, .2)): w.box(a, b, G, PB-.16, 0, d, GR, 'flrt', **Q); w.box(a, b, PB-.16, PB, 0, d-.05, GR, 'flrt', **K); [w.box(u-.009, u+.009, G, PB-.16, 0, d+.003, JT, 'f', dens=.1) for u in np.arange(a+1.5, b-.4, 1.6)]
    entab(w, 0, L, U); [w.sign('number', u, 1.85, .235, .3, .2) for u in (U[2], U[3])]
    # raised middle of the parapet with a scroll at each end
    a, b = C-4.13, C+4.13; w.box(a, b, AT1, AT1+.38, -.4, .0, GR, 'flrt', **K); w.extrude(a, b, [(0, AT1+.38), (.1, AT1+.42), (.1, AT1+.5), (-.45, AT1+.52)], CO, 1, 1, **K); edge(s, (b, .4), (a, .4), 9).face(0, b-a, AT1-.1, AT1+.5, 0, GR, **K); [lathe_dir(s, w.pt(u, AT1+.55, -.15), w.n, .17, .2, 14, GR) for u in (a+.18, b-.18)]


def flank(s, south):
    """A long side: the stone front turns the corner for one bay, then plain brick with tall steel windows and a parapet that steps down."""
    w = edge(s, (0, D), (0, 0), 200) if south else edge(s, (L, 0), (L, D), 260); f = (lambda y: D-y) if south else (lambda y: y); I = lambda a, b: tuple(sorted((f(a), f(b))))
    W_ = [(4.2, 5.35, 1.5, 5.7), (6.65, 7.85, 1.5, 5.7), (8.3, 9.5, 1.5, 5.7), (10.4, 11.7, 2.9, 5.7), (12.3, 13.6, 2.9, 5.7), (14.6, 15.9, 2.9, 5.7), (16.6, 17.9, 2.9, 5.7), (20.2, 21.3, 4., 5.6)]; o = [(*I(a, b), z0, z1) for a, b, z0, z1 in W_]; lw = [(*I(a, b), 1., 2.2) for a, b in ((10.4, 11.7), (12.3, 13.6))]+[(*I(20.2, 21.2), .1, 2.3), (*I(1.45, 2.05), 1.35, 2.35)]
    a, b = I(0, D); cut(w, a, b, G, CT, o+lw, BR, .28); [panes(w, *q[:2], (0, .5, 1) if q[2] < 4 else (0, 1), (q[2], (q[2]*2+q[3])/3, (q[2]+2*q[3])/3, q[3]) if q[2] < 4 else (q[2], q[3])) for q in o]; [panes(w, *q[:2], (0, 1), (q[2], q[3])) for q in lw[:2]+lw[3:]]; q = lw[2]; door(w, q[0], q[1], .1, 2.3, BK, -.2, .5)
    for q in o: w.box(q[0]-.12, q[1]+.12, q[2]-.2, q[2]-.09, 0, .08, GR, 'flrtb', **K); w.box(q[0]+.05, q[1]-.05, 6.35, 6.42, 0, .04, BR, 'ftb', **K); w.box(q[0]+.05, q[1]-.05, 7.1, 7.17, 0, .04, BR, 'ftb', **K)
    [pilaster(w, f(y)) for y in (.42, 3.05)]; e = I(0, YB); entab(w, *e, [f(.42), f(3.05)], 0 if south else 1, 1 if south else 0); x = f(YB); w.box(*I(0, YB), G, PB, 0, .4, GR, 'flrt', **Q)
    w.side(x, CT, AT1, -.3, .02, BR, not south, **K); w.side(x, CT, CN, 0, .2, GR, not south, **K)
    for y0, y1, z in ((YB, 10.2, 8.75), (10.2, 17.6, 8.45), (17.6, D, 8.15)): u, v = I(y0, y1); w.face(u, v, CT, z, 0, BR, **Q); w.box(u, v, z, z+.12, -.32, .07, BK, 'flrtb', **K); (edge(s, (.3, y0), (.3, y1), 90) if south else edge(s, (L-.3, y1), (L-.3, y0), 90)).face(0, y1-y0, RZ-.6, z+.12, 0, BR, **K)
    w.box(*I(YB, D), G, .55, 0, .06, GR, 'ft', **K)


def patio(s):
    """South side: low stone wall, planting, tables under folded umbrellas, red maple and the mailbox."""
    q = np.random.default_rng(58); z0 = HT(-3.5, 6)
    for a, b, c, d in ((-5.9, -5.35, 1.4, 14.5), (-5.9, -.7, 1.4, 1.95)): z = HT((a+b)/2, (c+d)/2); prism(s, box(a, b, c, d), z-.6, z+.5, RF, .15, GR)
    for i, y in enumerate((4.2, 7.2, 10.2, 13.2)):
        x = -3.7+.5*(i % 2); z = HT(x, y); sl.table(s, x, y, z, .8, .8, 'steel', 4, 10.*i); lathe(s, (x, y, z), [(.24, 0), (.24, .06), (.03, .08), (.03, 2.9)], WD+'pole', 8, dens=.2); lathe(s, (x, y, z), [(.07, 1.35), (.2, 1.5), (.17, 2.1), (.06, 2.8), (0, 2.95)], UM, 12, dens=.2)
    x, y = -1.9, 2.9; z = HT(x, y); sl.bush(s, x, y, z+.35, 1.25, 1.9, [SR], 581, 320); tube(s, [(x, y, z-.1), (x+.1, y, z+.9)], .07, 'bark', 6); [sl.bush(s, x+u, y+v, z, r, h, sl.GREEN, 590+i, 120) for i, (u, v, r, h) in enumerate(((1.1, -.2, .4, .55), (-1.4, .3, .45, .6), (.9, .7, .35, .5)))]
    for i in range(9): x = -5.6+i*.6; y = .75+.2*(i % 2); z = HT(x, y); sl.bush(s, x, y, z, .34, .42 if i % 2 else .5, sl.GREEN if i % 2 else [SR], 600+i, 80, 'yellow' if i % 2 else None)
    for i in range(12): y = 2.6+i*1.0; z = HT(-6.35, y); sl.bush(s, -6.35, y, z, .33, .5, sl.GREEN, 620+i, 70, 'cream' if i % 3 == 0 else None)
    x, y = .55, -1.35; z = HT(x, y); m = MB; [sl.slab(s, x+a-.04, x+a+.04, y+b-.04, y+b+.04, z, z+.16, m) for a in (-.22, .22) for b in (-.2, .2)]; sl.slab(s, x-.27, x+.27, y-.25, y+.25, z+.16, z+.95, m, True); n = 8; P = [(math.cos(math.pi*i/n)*.27, math.sin(math.pi*i/n)*.27) for i in range(n+1)]
    for (a, b), (c, d) in zip(P, P[1:]): up(s, [(x+a, y-.25, z+.95+b), (x+c, y-.25, z+.95+d), (x+c, y+.25, z+.95+d), (x+a, y+.25, z+.95+b)], m, dens=.2)
    for y_, g in ((-.25, 1), (.25, -1)): w = edge(s, *(((x-.27, y+y_), (x+.27, y+y_))[::g])); [out(w, [w.pt(.27+a, z+.95+b, 0), w.pt(.27+c, z+.95+d, 0), w.pt(.27, z+.95, 0), w.pt(.27, z+.95, 0)], m, dens=.2) for (a, b), (c, d) in zip(P, P[1:])]


def build(s):
    front(s); flank(s, True); flank(s, False); w = edge(s, (L, D), (0, D), 400); o = [(1.5, 2.7, 4., 5.6), (5.4, 6.6, 4., 5.6), (9.3, 10.5, 4., 5.6), (5.5, 6.6, .1, 2.3)]; cut(w, 0, L, G, 8.15, o, BR, .25); [panes(w, *q[:2], (0, 1), (q[2], q[3])) for q in o[:3]]; door(w, 5.5, 6.6, .1, 2.3, BK, -.2, .5); w.box(0, L, 8.15, 8.27, -.32, .07, BK, 'flrtb', **K); edge(s, (0, D-.32), (L, D-.32), 410).face(0, L, RZ-.6, 8.27, 0, BR, **K)
    flat_roof(s, box(0, L, YB, D), RZ-.35); flat_roof(s, box(0, L, 0, YB), AT0-.5); edge(s, (L, YB), (0, YB), 420).face(0, L, RZ-.4, AT0-.3, 0, BR, **Q); w = edge(s, (L, YB), (0, YB), 430); w.box(0, L, AT0-.3, AT1, -.3, .05, CO, 'flrtb', **K); [edge(s, *k, 440).face(0, l, AT0-.5, AT1, 0, BR, **K) for k, l in ((((L, .32), (0, .32)), L), (((.32, 0), (.32, YB)), YB), (((L-.32, YB), (L-.32, 0)), YB))]; edge(s, (0, YB-.3), (L, YB-.3), 450).face(0, L, AT0-.5, AT1, 0, BR, **K); patio(s)


PAVE = 0
TINT = {BR: 'a28e6e', GR: 'aaa79d', SM: 'b9b5a8', JT: '6f6c64', BK: '16181b', 'bonnieclyde_door': 'c5c7c6', 'bonnieclyde_doorpole': '9a6a3c', IR: '1c1c1c', CO: '4b4a46', UM: 'c9b48c', SR: '5b2030', RF: '8f897c', MB: '1f3f7a'}
PAINT = {BR: ('common', 4.2, .88, .7), GR: ('pale', [1.06, 1.04, .97], .82, .7), SM: ('pale', [1.17, 1.14, 1.05], .85, .45), RF: ('rockface', [.95, .9, .8], .92, .7)}
ROUGH = {BK: .4, 'bonnieclyde_door': .45, MB: .5, CO: .85}
SITE = dict(id='osm-way-266546804', also=['msft-global-e20645f34cef2e118747'], name='Bonnie & Clyde', origin=P0, deg=DEG, base=BASE, build=build, seed=1924, solids=[(AT1, box(0, L, 0, YB)), (8.6, box(0, L, YB, D))], clear=[box(-7, L+1.2, -2.2, D+1)])
