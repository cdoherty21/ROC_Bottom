"""The Trolley Station, 23 North Main Street, Fairport: Rochester, Syracuse and Eastern trolley stop of 1911, now Lift Bridge Yarns.

The Main Street end follows one photograph (looked at only): pebbled plaster between dark timbers, a deep hipped roof on curved brackets, a gable over the
door. Outline: OpenStreetMap, taken as lying between wall and eaves; height: LiDAR. The long sides repeat the same bays and are estimates.
"""
import math
import numpy as np
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, out
from village import frame_of, walk, sash, door, hip
import scene as sc

P0, P1 = (12347.311, -5988.102), (12351.148, -5978.544); BASE = -10.1; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
TI, ST, BO, RF, FA, RD = 'depot_timber', 'depot_stucco', 'depot_board', 'depot_roof', 'depot_eave', 'depot_door'
X0, X1, Y0, Y1 = 1., 9.3, .9, 25.7; F = max(G(x, 0) for x in (1, 5, 9))+.03; H = F+4.15; EV = F+3.75; OV = 1.75; O = box(X0, X1, Y0, Y1)


def post(w, u, z0, z1, t=.13, d=.07): w.box(u-t, u+t, z0, z1, 0, d, TI, 'flr', **K)
def rail(w, a, b, z, t=.1, d=.06): w.box(a, b, z-t, z+t, 0, d, TI, 'ftb', **K)
def brace(w, a, z0, b, z1, t=.075, d=.055):
    p, q = np.array((a, z0)), np.array((b, z1)); n = np.array((-(q-p)[1], (q-p)[0]))/math.dist(p, q)*t; k = [w.pt(*v, d) for v in (p-n, q-n, q+n, p+n)]; w.s.quad(k if np.dot(np.cross(k[1]-k[0], k[2]-k[0]), w.n) > 0 else k[::-1], TI, **K)


def bracket(w, u, z=None):
    """Curved timber under the eaves."""
    z = z or EV-.12; w.box(u-.07, u+.07, z-.1, z+.08, .07, 1.35, TI, 'flrb', **K); pts = [w.pt(u, z-1.15+1.05*math.sin(a), .1+1.05*(1-math.cos(a))) for a in np.linspace(0, math.pi/2, 6)]; tube(w.s, pts, .06, TI, 5); w.box(u-.08, u+.08, z-1.35, z+.1, .07, .16, TI, 'flrb', **K)


def panel(w, a, b, X=True):
    """Plaster between two posts, boards below, crossed braces above."""
    w.face(a, b, F+.98, H, 0, ST, **Q); w.face(a, b, 0, F+.98, .02, BO, **Q); [w.box(x-.006, x+.006, F, F+.95, .02, .026, 'depot_line', 'f', dens=.3) for x in np.arange(a+.18, b-.05, .13)]; rail(w, a, b, F+1.0, .05)
    if X and b-a < 1.9: m = (a+b)/2; brace(w, a+.1, F+3.22, m, F+3.62); brace(w, b-.1, F+3.22, m, F+3.62); brace(w, m, F+3.62, a+.12, H-.05); brace(w, m, F+3.62, b-.12, H-.05)


def window(w, a, b):
    w.face(a, b, 0, F+.98, .02, BO, **Q); [w.box(x-.006, x+.006, F, F+.95, .02, .026, 'depot_line', 'f', dens=.3) for x in np.arange(a+.18, b-.05, .13)]; w.face(a, b, F+3.12, H, 0, ST, **Q); rail(w, a, b, F+1.05, .09, .1); c = (a+b)/2; h = (b-a)/2-.12; e = -.02
    w.box(a, b, F+2.32, F+2.45, -.06, .05, TI, 'ftb', **K); sash(w, c, h, F+1.14, F+2.32, TI, 0, .1, 0, 1, 1); sc.sash(w, c-h, c+h, F+2.45, F+3.0, e, (a-1, F), False, 0, .3, .05, TI); [w.face(x-.011, x+.011, F+2.5, F+2.96, e-.01, TI, dens=.2) for x in np.linspace(c-h, c+h, 6)[1:-1]]; w.face(c-h, c+h, F+2.71, F+2.735, e-.01, TI, dens=.2); [w.face(x-.01, x+.01, F+1.76, F+2.27, e+.0, TI, dens=.2) for x in np.linspace(c-h, c+h, 5)[1:-1]]
    [w.box(x-.0 if x < c else x-.12, x+.12 if x < c else x, F+.98, F+3.12, -.06, .05, TI, 'flr', **K) for x in (a, b)]


def gable(w, c, h, d, z, rise):
    """Little roof over the door, plaster in its triangle."""
    s = w.s; k = rise/h; out(w, [w.pt(c-h+.3, z, .5), w.pt(c+h-.3, z, .5), w.pt(c, z+rise-.3*k, .5), w.pt(c, z+rise-.3*k, .5)], ST); W2 = lambda x: z+rise-abs(x-c)*k
    for g in (-1, 1):
        a, b = c+g*(h+.35), c; za, zb = W2(a), W2(b); sl = 2.65/((X1-X0)/2+OV); back = lambda x: min(OV, OV-(W2(x)+.12-EV-.2)/sl)-.04; e = c+g*min(h+.35, max(0, (z+rise+.12-EV-.2)/k))       # ends where it meets the big roof
        for l, r in ((a, e), (e, b)): up(s, [w.pt(l, W2(l)+.12, d), w.pt(r, W2(r)+.12, d), w.pt(r, W2(r)+.12, back(r)), w.pt(l, W2(l)+.12, back(l))], RF, dens=.1)
        q = [w.pt(a, za-.2, d), w.pt(b, zb-.2, d), w.pt(b, zb+.12, d), w.pt(a, za+.12, d)]; out(w, q, TI); q = [w.pt(a, za-.02, d), w.pt(b, zb-.02, d), w.pt(b, zb-.02, 0), w.pt(a, za-.02, 0)]; s.quad(q if np.cross(q[1]-q[0], q[2]-q[0])[2] < 0 else q[::-1], FA, **K); q = [w.pt(a, za-.2, d-.12), w.pt(b, zb-.2, d-.12), w.pt(b, zb, d-.12), w.pt(a, za, d-.12)]; s.quad(q if g > 0 else q[::-1], TI, dens=.2)
        for x in (.62, 1.45): t = c+g*x; w.box(t-.06, t+.06, z, W2(t)-.1, .5, .56, TI, 'flr', **K)
        x = c+g*(h-.1); tube(s, [w.pt(x, z-1.1, .08), w.pt(x, z-.45, .35), w.pt(x, z-.05, d-.2)], .065, TI, 5); w.box(x-.07, x+.07, z-.12, z+.05, .0, d-.05, TI, 'flrtb', **K)
    w.box(c-h, c+h, z-.12, z+.1, .4, .58, TI, 'ftb', **K); tube(s, [w.pt(c, z+rise-.3, .75), w.pt(c, z-.35, .75)], .008, 'black', 4); lathe(s, w.pt(c, z-.85, .75), [(0, 0), (.06, .02), (.06, .14), (.1, .16), (.1, .28), (.14, .3), (.14, .42), (0, .5)], 'white', 10, .3)


def build(s):
    w = edge(s, O[0], O[1], 0); L = X1-X0; P = [0, 1.25, 2.95, 3.55, 4.75, 5.4, 7.05, L]             # posts of the street end
    panel(w, 0, 1.25); window(w, 1.25, 2.95); panel(w, 2.95, 3.55, False); panel(w, 4.75, 5.4, False); window(w, 5.4, 7.05); panel(w, 7.05, L); a, b = 3.55, 4.75
    w.face(a, b, F+3.12, H, 0, ST, **Q); sc.sash(w, a+.1, b-.1, F+2.5, F+3.02, -.02, (a-1, F), False, 0, .3, .05, TI); [w.face(x-.011, x+.011, F+2.55, F+2.98, -.03, TI, dens=.2) for x in np.linspace(a+.1, b-.1, 6)[1:-1]]; w.box(a, b, F+2.38, F+2.5, -.06, .06, TI, 'ftb', **K); w.face(a, b, 0, F, .02, 'concrete', **K); door(w, a+.13, b-.13, F, F+2.38, RD, -.04, .45); w.sign('number', 3.25, F+1.85, .03, .16, .5)
    [post(w, u, 0, H) for u in (.13, *P[1:-1], L-.13)]; rail(w, 0, L, F+3.12, .1, .075); [bracket(w, u) for u in (.13, 1.25, 7.05, L-.13)]; gable(w, 4.15, 2.15, 1.75, F+3.3, 1.55); w.box(.52, .86, F+1.55, F+1.85, 0, .03, 'bronze', 'flrtb', **K)
    for i in (1, 2, 3):
        p, q = O[i], O[(i+1) % 4]; w = edge(s, p, q, 80*i); l = math.dist(p, q); n = 13 if i != 2 else 5; e = [l*k/n for k in range(n+1)]
        for k in range(n): (window if k % 2 else panel)(w, e[k], e[k+1])
        [post(w, min(max(u, .13), l-.13), 0, H) for u in e]; rail(w, 0, l, F+3.12, .1, .075); [bracket(w, min(max(u, .13), l-.13)) for u in e[::2]+[l]]
    hip(s, (X0, X1, Y0, Y1), EV+.2, EV+2.85, 'y', RF, FA, OV, FA)
    for x, y, c in ((.6, -1.5, 'depot_mum'), (3.1, -1.9, 'depot_mumw'), (8.9, -1.4, 'depot_mumw')): z = G(x, y); lathe(s, (x, y, z), [(.18, 0), (.3, .5), (.33, .52), (.26, .5)], 'black', 12, .3); lathe(s, (x, y, z+.48), [(.3, 0), (.42, .12), (.38, .3), (.2, .42), (0, .46)], c, 10, .3)
    for x, y in ((2.6, -.9), (7.6, -.9)):
        z = G(x, y); lathe(s, (x, y, z), [(.2, 0), (.02, .1), (.02, .7), (.36, .71), (.36, .74), (0, .74)], 'depot_table', 14, .3)
        for g in (-1, 1): prism(s, box(x+g*.75-.2, x+g*.75+.2, y-.2, y+.2), z+.42, z+.45, 'depot_wood', .4, 'depot_wood'); [tube(s, [(x+g*.75+i*.18, y+j*.18, z), (x+g*.75-i*.1, y+j*.18, z+.43)], .012, 'depot_wood', 4) for i in (-1, 1) for j in (-1, 1)]; tube(s, [(x+g*.95, y-.18, z+.43), (x+g*.98, y-.18, z+.85), (x+g*.98, y+.18, z+.85), (x+g*.95, y+.18, z+.43)], .016, 'depot_wood', 4)
    z = G(5.8, -3.); w = edge(s, (5.45, -3.25), (6.15, -3.25)); q = [(5.45, -3.25, z), (6.15, -3.25, z), (6.15, -3.05, z+1.05), (5.45, -3.05, z+1.05)]; s.quad(q, 'depot_sign', **K); s.quad([(6.15, -2.85, z), (5.45, -2.85, z), (5.45, -3.05, z+1.05), (6.15, -3.05, z+1.05)], 'depot_sign', **K); w.s.signs.append(dict(id='board', at=np.array([5.8, -3.165, z+.58]), n=np.array([0, -.982, .187]), w=.6, h=.75))


PAVE = 1
TINT = {'depot_timber': '32353d', 'depot_stucco': 'b9babb', 'depot_board': 'a4a5b1', 'depot_line': '7f808a', 'depot_roof': '3f3f44', 'depot_eave': 'a9aba9', 'depot_door': '4c1420', 'depot_mum': '8e1f4a', 'depot_mumw': 'b7a968', 'depot_table': '8fa9b8', 'depot_wood': '8d6840', 'depot_sign': 'cdb778'}
ROUGH = {'depot_stucco': .95, 'depot_timber': .7, 'depot_roof': .95}
SITE = dict(id='osm-way-232448761', name='Trolley Station (Lift Bridge Yarns)', origin=P0, deg=DEG, base=BASE, build=build, seed=1911, solids=[(H+2., O)], clear=[box(X0-2, X1+2, Y0-5, Y1+2)], forecourt=[(-2.5, -6.5), (12.5, -6.5), (12.5, 27.5), (-2.5, 27.5)])
