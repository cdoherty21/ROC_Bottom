"""Smith Gormly Building, 174-180 St. Paul Street: red brick loft with stone arches at the sidewalk and round windows under a heavy cornice, and the small stone-front garage beside it.

Outlines: OSM ways 51849717 and 127291707 (ODbL). No survey height is on file: the height is counted from the storeys in the photographs and is an estimate. The front and both sides are read by eye off listing photographs; no photo pixels are used.
Roof follows the aerial photograph, looked at only. The back and the garage's side walls are estimates.
Building frame: origin at the north end of the St. Paul Street front, x south along it, y into the block, z from the sidewalk.
"""
import math
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import lofts as F

P = [(-1121.0, 852.8), (-1119.1, 830.2), (-1107.5, 831.6), (-1107.4, 835.8), (-1070.9, 840.0), (-1070.4, 843.4), (-1064.0, 849.3), (-1073.0, 854.8), (-1073.3, 857.8), (-1085.6, 856.9), (-1085.2, 853.0), (-1088.8, 852.6), (-1108.9, 850.7), (-1109.2, 853.7), (-1113.7, 853.3)]
PG = [(-1115.8, 873.1), (-1113.7, 853.3), (-1109.2, 853.7), (-1108.9, 850.7), (-1088.8, 852.6), (-1090.8, 875.1)]
O = local(P, P[0], P[1]); OG = local(PG, P[0], P[1]); BASE = 6.5
B, ST, TC, DK, SB, CM, TN, RB, OR, GS, GR, IR = ('gormly_'+n for n in ('brick', 'stone', 'ornament', 'dark', 'salmon', 'cream', 'tan', 'rearbrick', 'north', 'pillar', 'infill', 'iron'))
TINT = {B: 'a4493a', ST: '7d5f50', TC: 'a8614c', DK: '25282b', SB: 'ab6e5c', CM: 'b5aa90', TN: '8a765c', RB: '6e4a3a', OR: '9d5a3c', GS: 'aea58f', GR: '6f3a2e', IR: '303236'}
PAINT = {B: ('common', [1.34, .68, .52], .88, 1), SB: ('common', [1.36, .92, .74], .9, 1), CM: ('common', [1.5, 1.42, 1.2], .9, 1), TN: ('common', [1.12, .96, .74], .9, 1), RB: ('common', [.94, .68, .54], .9, 1), OR: ('common', [1.3, .8, .54], .9, 1), ST: ('pale', [.72, .56, .46], .9, 1), GS: ('pale', [1.1, 1.04, .9], .88, 1)}
ROUGH = {DK: .45, IR: .5, GR: .7}
L, G, TOP, RT = O[1][0], -1.7, 23.9, 22.4; UP = [(4.9+k*3.5, 5.6+k*3.5, 7.7+k*3.5, 8.4+k*3.5) for k in range(4)]


def front(w):
    n = 5; x = .5; e = (L-2*x)/n; C = [x+(i+.5)*e for i in range(n)]; R = e/2-.62; zs = 2.35; w.face(0, x, G, TOP, 0, B, **Q); w.face(L-x, L, G, TOP, 0, B, **Q)
    for i, c in enumerate(C):
        l, r = x+i*e, x+(i+1)*e; lo = .06 if i == 2 else .75; w.face(l, r, G, 0, 0, ST, **Q); F.cells(w, l, r, 0, 4.55, ST, [(c, R, lo, zs, 1)], .12, .6); F.hood(w, F.curve(c, zs, R+.02), F.curve(c, zs, R+.45), .24, .12, ST)
        if i == 2: lights(w, c-.95, c+.95, .06, zs, -.4, DK, None, 2, None, 3., .1); [w.face(p, q, .06, zs, -.38, DK, **K) for p, q in ((c-R, c-.95), (c+.95, c+R))]
        else: lights(w, c-R, c+R, lo, zs, -.36, DK, None, 3, None, 3., .09)
        F.win(w, c, R, zs, zs, 1, 3, DK, .12, .55); w.box(c-R, c+R, zs-.08, zs+.1, -.45, -.25, DK, 'ftb', **K)
    w.face(0, x, G, 4.55, .12, ST, **Q); w.face(L-x, L, G, 4.55, .12, ST, **Q); w.side(0, G, 4.55, 0, .12, ST, False, **K); w.side(L, G, 4.55, 0, .12, ST, True, **K); F.belt(w, 0, L, 4.55, .35, .3, ST); W = [c+g*e*.215 for c in C for g in (-1, 1)]
    for k, (z0, lo, hi, z1) in enumerate(UP): F.row(w, x, L-x, z0, z1, B, W, .66, lo, hi, 0, 1, DK, sill=ST, head=ST); F.belt(w, 0, L, z1-.12, .16, .07, ST) if k < 3 else None
    F.piers(w, [x]+[x+i*e for i in range(1, n)]+[L-x], .42, 4.9, 18.7, .14, B, 0, ST); F.belt(w, 0, L, 18.72, .3, .24, ST)
    F.row(w, x, L-x, 18.9, 22.2, B, W, .66, 19.5, 20.75, 1, 1, DK, arch=B, aw=.26, sill=ST)
    for c in [x+i*e for i in range(n+1)]: c = min(max(c, .5), L-.5); w.box(c-.4, c+.4, 19.4, 21.6, 0, .09, TC, 'flrtb', **K); [w.box(c-.26, c+.26, z, z+.42, .09, .15, TC, 'flrtb', dens=.08) for z in (19.6, 20.25, 20.9)]
    for c in C: w.box(c-.2, c+.2, 19.5, 21.5, 0, .07, TC, 'flrtb', **K)
    F.dentils(w, 0, L, 21.85, B, .5, .5, .26); w.box(0, L, 22.35, 22.6, 0, .32, B, 'flrtb', **K); w.face(0, L, 22.2, TOP, 0, B, **Q); F.cornice(w, 0, L, 22.6, TC, .95, 1.05, .8, 0, 0); F.coping(w, L, TOP, TC, .12); w.sign('num', C[2], 4.72, .32, 1., .3)


def rear(v, l, mat, base, pitch=3.5, h=.98, seed=0):
    """Loft wall with wide curved-head windows between piers."""
    n = max(1, round(l/pitch)); e = l/n; C = [(i+.5)*e for i in range(n)]; v.face(0, l, G, 0, 0, base, **Q); F.seg(v, 0, l, 0, 4.9, base, C, h, 1.2, 3.5, .24, 2, DK, 0, .24, ST)
    for z0, lo, hi, z1 in UP: F.seg(v, 0, l, z0, z1, mat, C, h, lo, hi, .24, 2, DK, 0, .24, ST)
    F.seg(v, 0, l, 18.9, RT-.4, mat, C, h, 19.6, 21.3, .24, 2, DK, 0, .24, ST); v.face(0, l, RT-.4, RT, 0, mat, **Q); F.piers(v, [i*e for i in range(1, n)], .28, 4.9, RT-.7, .12, mat); F.coping(v, l, RT, GS)


def garage(s):
    """One storey with cream stone pillars and three bays of steel windows."""
    w = edge(s, OG[0], OG[1], 60); l = math.dist(OG[0], OG[1]); t = 5.4; n = 3; e = (l-.9)/n; X = [.45+i*e for i in range(n+1)]; w.box(0, l, 4.2, 4.95, -.3, .12, GS, 'flrtb', **K); w.face(0, l, 4.9, t, 0, GS, **Q); w.extrude(0, l, [(.02, 4.95), (.3, 5.02), (.38, 5.2), (0, 5.2)], GS, 0, 0, **K)
    for x in X: w.box(x-.45, x+.45, G, 4.2, -.4, .14, GS, 'flr', **K); w.box(x-.53, x+.53, 3.85, 4.2, -.4, .2, GS, 'flrb', **K); w.box(x-.53, x+.53, G, .55, -.4, .22, GS, 'flrt', **K)
    for i, (p, q) in enumerate(zip(X, X[1:])):
        p, q = p+.45, q-.45
        if i == 1: w.face(p, q, G, 3.1, -.3, IR, **K); [w.box(p, q, z, z+.04, -.3, -.27, DK, 'ftb', dens=.08) for z in (.55, 1.05, 1.55, 2.05, 2.55)]; lights(w, p, q, 3.1, 4.2, -.22, IR, None, 5, .5, 2., .05)
        else: w.face(p, q, G, 1.25, -.28, GR, **K); w.box(p, q, 1.25, 1.35, -.35, -.18, GS, 'ft', **K); lights(w, p, q, 1.35, 4.2, -.22, IR, None, 5, .34, 2., .05); w.box(p, q, 3.2, 3.26, -.3, -.2, IR, 'ftb', dens=.1)
    F.coping(w, l, t, GS)
    for i in range(1, 6): v = edge(s, OG[i], OG[(i+1) % 6], 60+i); m = math.dist(OG[i], OG[(i+1) % 6]); v.face(0, m, G, t, 0, GR, **Q); F.coping(v, m, t, GS)
    F.parapet(s, OG, t, 'roof', GR, .6); c = [sum(p[i] for p in OG)/6 for i in (0, 1)]; F.units(s, [(c[0]-1, c[1]+4, 2., 1.8, 1.), (c[0]-2, c[1]-5, 1.4, 1.4, .8)], t-.6)


def build(s):
    front(edge(s, O[0], O[1], 1)); n = len(O)
    v = edge(s, O[1], O[2], 2); l = math.dist(O[1], O[2]); v.face(0, l, G, TOP, 0, SB, **Q); v.box(l*.52, l*.52+.9, G, TOP-1.2, 0, .22, SB, 'flrt', **K); F.coping(v, l, TOP, GS)
    v = edge(s, O[2], O[3], 3); l = math.dist(O[2], O[3]); v.face(0, l, G, TOP, 0, SB, **Q); F.coping(v, l, TOP, GS)
    F.parapet(s, [O[0], O[1], O[2], O[3], O[12], O[13], O[14]], TOP, GS, SB, .7); v = edge(s, O[3], O[12], 4); l = math.dist(O[3], O[12]); v.face(0, l, RT-.8, TOP, 0, SB, **Q); F.coping(v, l, TOP, GS)
    F.parapet(s, O[3:13], RT, GS, CM, .7)
    for i in range(3, 12):
        v = edge(s, O[i], O[i+1], 10+i); l = math.dist(O[i], O[i+1])
        if i == 3: rear(v, l, CM, TN)
        elif i == 11: v.face(0, l, G, 5.4, 0, RB, **Q); m = 6; C = [(j+.5)*l/m for j in range(m)]; [F.seg(v, 0, l, 5.4 if k == 0 else z0, z1, RB, C, .98, lo+(.4 if k == 0 else 0), hi, .24, 2, DK, 0, .24, ST) for k, (z0, lo, hi, z1) in enumerate(UP)]; F.seg(v, 0, l, 18.9, RT-.4, RB, C, .98, 19.6, 21.3, .24, 2, DK, 0, .24, ST); v.face(0, l, RT-.4, RT, 0, RB, **Q); F.coping(v, l, RT, GS); F.piers(v, [j*l/m for j in range(1, m)], .28, 5.5, RT-.7, .12, RB)
        elif l > 7: rear(v, l, RB, RB)
        else: v.face(0, l, G, RT, 0, RB, **Q); F.coping(v, l, RT, GS)
    v = edge(s, O[12], O[13], 30); l = math.dist(O[12], O[13]); v.face(0, l, G, TOP, 0, OR, **Q); F.coping(v, l, TOP, GS)
    v = edge(s, O[13], O[0], 31); l = math.dist(O[13], O[0]); C = [l*f for f in (.2, .5, .8)]; v.face(0, l, G, 5.5, 0, OR, **Q)
    for k, (z0, lo, hi, z1) in enumerate(UP): F.seg(v, 0, l, 5.5 if k == 0 else z0, z1, OR, C, .55, lo+(.5 if k == 0 else 0), hi, .2, 1, DK, 0, .22, ST, OR)
    F.seg(v, 0, l, 18.9, 22.2, OR, C, .55, 19.5, 21.3, .2, 1, DK, 0, .22, ST, OR); v.face(0, l, 22.2, TOP, 0, OR, **Q); F.coping(v, l, TOP, GS)
    x, y = O[13]; F.box(s, x+.6, x+2., y-1.9, y-.4, TOP-.7, TOP+3.4, OR, OR, 200); F.box(s, x+.6, x+2., y-1.9, y-.4, TOP+3.4, TOP+3.7, GS, DK, 204); F.box(s, L-6.3, L-1.6, 6.3, 9.8, TOP-.7, TOP+1.9, GS, GS, 210); F.units(s, [(8, 6, 1.6, 1.6, 1.)], TOP-.7); F.units(s, [(7, 30, 2.4, 2, 1.2), (12, 22, 1.6, 1.6, 1.), (8, 42, 2, 1.8, 1.1)], RT-.7); F.box(s, 2.5, 5.5, 37, 45, RT-.7, RT+1.9, RB, 'roof', 220); garage(s)


SITE = dict(id='osm-way-51849717', name='Smith Gormly Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=180, also=['osm-way-127291707'], solids=[(RT, O), (5.4, OG)])
