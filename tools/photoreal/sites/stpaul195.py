"""195 St. Paul Street: long low front of tan brick under a red tile roof, with two stone arches, a small arched door and brown garage doors.

Outline: OSM way 290746127 (ODbL). No survey height is on file: heights are counted from the storeys and doors in one photograph and are an estimate. The street front is read by eye off a listing photograph; no photo pixels are used. Roof follows the aerial photograph, looked at only.
The south, north and river sides are estimates. The shop sign in the photograph is old, so no name is shown.
Building frame: origin at the south end of the St. Paul Street front, x north along it, y toward the river, z from the sidewalk.
"""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q, curve, hood, fill
from village import frame_of, lights
import lofts as F

P = [(-1150.4, 874.0), (-1154.2, 903.1), (-1203.8, 875.8), (-1199.9, 868.7), (-1194.4, 852.9), (-1175.8, 861.8)]; O = local(P, P[0], P[1]); BASE = 5.7
B, ST, TR, DB, DK, RD, TL, GT, SB, MD, WR = ('stpaul195_'+n for n in ('brick', 'stone', 'tile', 'doorbrown', 'frame', 'red', 'rib', 'gutter', 'side', 'disc', 'roofwhite'))
TINT = {B: 'a5845a', ST: 'b5a88e', TR: '8c3a2a', DB: '4a2e26', DK: '2c2b2c', RD: '8f1d26', TL: '9a4432', GT: '6b2f27', SB: '86694a', MD: '4f7f9a', WR: 'bcbab2'}
PAINT = {B: ('common', [1.34, 1.06, .72], .9, 1), SB: ('common', [1.1, .86, .6], .9, 1), ST: ('pale', [1.12, 1.05, .9], .88, 1), WR: ('pale', [1.2, 1.18, 1.12], .9, .45)}
ROUGH = {TR: .7, TL: .7, DB: .6, RD: .6, GT: .5, MD: .5}
PAVE = 9; L = O[1][0]; G, EV, RG, D, LOW = -1.6, 8.6, 11.2, 9.6, 6.4; C = [(1.5, 8.2, 4.05), (9.9, 13.5, 3.6), (14.7, 16.5, 3.7), (17.0, 18.2, 2.5), (18.7, 20.3, 3.7), (21.3, 24.3, 3.6), (25.0, 28.4, 3.9)]


def arch(w, a, b, top, mat):
    """Stone entrance: square opening, a shelf and a half round panel with a disc above."""
    c, h = (a+b)/2, (b-a)/2; r = h*.86; w.box(a-.45, a, G, top+.5, 0, .2, ST, 'flrt', **K); w.box(b, b+.45, G, top+.5, 0, .2, ST, 'flrt', **K); w.box(a-.55, b+.55, top, top+.55, 0, .34, ST, 'flrtb', **K); w.box(c-r-.75, c+r+.75, top+.55, top+.55+r+.85, 0, .1, ST, 'flrt', **K); z = top+.6
    hood(w, curve(c, z, r), curve(c, z, r+.34), .24, .1, ST); fill(w, curve(c, z, r), z, .13, ST); sc.ring(w, c, z+r*.45, .2, .4, .2, .13, ST, 0, 2*math.pi, 16); fill(w, curve(c, z+r*.45, .2), z+r*.45, .17, MD); fill(w, [(x, 2*(z+r*.45)-y) for x, y in curve(c, z+r*.45, .2)][::-1], z+r*.45, .17, MD)
    w.box(c-r-.9, c+r+.9, z+r+.75, z+r+.98, 0, .26, ST, 'flrtb', **K); w.face(a, b, G, top, -1.1, mat, **K); w.box(c-.95, c+.95, .05, 2.5, -1.1, -1.04, DK, 'flrt', **K); lights(w, c-.85, c+.85, .1, 2.4, -1., DK, None, 2, None, 2., .08)


def gdoor(w, a, b, top, glass=False):
    w.face(a, b, G, top, -.3, DB, **K); n = round(top/.5); [w.box(a, b, i*top/n-.02, i*top/n+.02, -.3, -.27, DK, 'ftb', dens=.05) for i in range(1, n)]
    w.box(a-.18, a, G, top+.2, 0, .08, ST, 'flrt', **K); w.box(b, b+.18, G, top+.2, 0, .08, ST, 'flrt', **K); w.box(a, b, top, top+.2, 0, .08, ST, 'fb', **K)
    if glass: lights(w, a+.3, a+2.1, 1.6, 2.9, -.22, DB, None, 3, .5, 2., .06); w.box(b-1., b-.1, .05, 2.2, -.3, -.24, DK, 'flrt', **K)


def front(w):
    w.face(0, L, G, .05, 0, ST, **Q); x = 0
    for a, b, t in C: w.face(x, a, .05, 5.2, 0, B, **Q); w.face(a, b, t, 5.2, 0, B, **Q); x = b; d = -1.1 if t == 3.6 else -.3; w.side(a, G, t, d, 0, ST, True, **K); w.side(b, G, t, d, 0, ST, False, **K); w.flat(a, b, t, d, 0, ST, False, **K); t == 3.6 and w.flat(a, b, .05, d, .1, ST, True, **K)
    w.face(x, L, .05, 5.2, 0, B, **Q); gdoor(w, *C[0]); w.sign('num', 4.85, 2.75, -.25, .8, .3); arch(w, *C[1], RD); arch(w, *C[5], DB); gdoor(w, *C[6], True)
    for a, b, t in (C[2], C[4]): w.face(a, b, .05, .75, -.02, B, **K); w.box(a-.1, b+.1, .6, .75, -.02, .1, ST, 'flrt', **K); lights(w, a, b, .75, t, -.2, DK, None, 4, .5, 2., .05); [w.box(a, b, z, z+.05, -.24, -.17, DK, 'ftb', dens=.05) for z in (1.5, 3.0)]; w.box(a-.1, b+.1, t, t+.25, 0, .06, ST, 'flrtb', **K)
    a, b, t = C[3]; c = (a+b)/2; w.box(a-.28, a, G, t+.1, 0, .18, ST, 'flrt', **K); w.box(b, b+.28, G, t+.1, 0, .18, ST, 'flrt', **K); w.box(a-.35, b+.35, t, t+.2, 0, .24, ST, 'flrtb', **K); hood(w, curve(c, t+.2, .6), curve(c, t+.2, .88), .2, 0, ST); fill(w, curve(c, t+.2, .6), t+.2, .02, DK); w.face(a, b, .05, t, -.3, DK, **K); lights(w, a, b, .05, t, -.2, DK, None, 1, .8, 2., .1)
    U = [2.4, 4.3, 6.3, 15.2, 16.7, 18.2, 25., 26.1, 27.3]; w.face(0, L, 5.2, 5.5, 0, B, **Q); F.row(w, 0, L, 5.5, EV, B, U, .5, 5.95, 7.95, 0, 1, DK, sill=ST); [w.box(u-.55, u+.55, 7.95, 8.15, 0, .05, B, 'flrb', dens=.06) for u in U]; [F.win(w, c, .3, 7.35, 8.15, 0, 1, DK, .12, .1) for c in (11.7, 22.8)]
    for u in (.55, L-.55): w.box(u-.05, u+.05, G, EV, .02, .12, GT, 'flr', dens=.05)


def roof(s):
    """Gable roof along the street with rows of tiles, between raised end walls with stone caps."""
    y0, y1, ym = -.75, D+.2, D/2; zr = RG; ze = EV-.1
    for a, b, za, zb in ((y0, ym, ze, zr), (ym, y1, zr, ze)): s.quad([(.35, a, za), (L-.35, a, za), (L-.35, b, zb), (.35, b, zb)], TR, **K)
    s.quad([(.35, y0, ze-.02), (.35, 0, EV-.02), (L-.35, 0, EV-.02), (L-.35, y0, ze-.02)], GT, **K); n = round((L-.7)/.34)
    for i in range(n):                                                                                                     # round tiles as small ridges
        x = .35+(i+.5)*(L-.7)/n; r = .085
        for a, b, za, zb in ((y0, ym, ze, zr), (ym, y1, zr, ze)): s.quad([(x-r, a, za+.005), (x, a, za+.08), (x, b, zb+.08), (x-r, b, zb+.005)], TL, dens=.05); s.quad([(x, a, za+.08), (x+r, a, za+.005), (x+r, b, zb+.005), (x, b, zb+.08)], TL, dens=.05)
    w = edge(s, (0, 0), (L, 0), 70); w.box(.35, L-.35, ze-.16, ze+.02, .68, .84, GT, 'flrtb', **K); sc.tube(s, [(.35, ym, zr+.06), (L-.35, ym, zr+.06)], .13, TL, 8)
    for x, o in ((0, 0), (L, 1)):                                                                                            # end walls
        for xx, f in ((x+(.0 if not o else -.35), 0), (x+(.35 if not o else 0), 1)):
            q = [(xx, 0, EV-.4), (xx, D, EV-.4), (xx, D, EV+.55), (xx, ym+.5, zr+.75), (xx, ym-.5, zr+.75), (xx, 0, EV+.55)]; t = [(q[0], q[1], q[2], q[5]), (q[5], q[2], q[3], q[4])]; [s.quad(list(k)[::-1] if not f else list(k), B, **K) for k in t]
        x0, x1 = (-.06, .41) if not o else (L-.41, L+.06); E = [(-.1, EV+.55), (ym-.5, zr+.75), (ym+.5, zr+.75), (D+.1, EV+.55)]
        for (a, za), (b, zb) in zip(E, E[1:]): s.quad([(x0, a, za+.14), (x1, a, za+.14), (x1, b, zb+.14), (x0, b, zb+.14)], ST, **K); s.quad([(x0, b, zb), (x0, a, za), (x0, a, za+.14), (x0, b, zb+.14)], ST, **K); s.quad([(x1, a, za), (x1, b, zb), (x1, b, zb+.14), (x1, a, za+.14)], ST, **K)
        v = edge(s, (x0 if not o else x0, 0), (x1, 0), 75+o); v.box(0, x1-x0, EV-.5, EV+.7, 0, .12, ST, 'flrtb', **K); v.box(.06, x1-x0-.06, EV-.9, EV-.5, 0, .08, ST, 'flrb', **K)


def build(s):
    front(edge(s, O[0], O[1], 1)); roof(s); n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; v = edge(s, a, b, 10+i); l = math.dist(a, b); k = max(1, round(l/5.2)); c = [(j+.5)*l/k for j in range(k)]; g = -5.6 if i in (1, 2, 3, 4) else -3.5
        v.face(0, l, g, .0, 0, SB, **Q); F.row(v, 0, l, 0, LOW, SB, c, 1.2, 2.2, 4.4, 0, 3, DK, sill=ST); F.coping(v, l, LOW, ST)
    for x in (0., L):                                                                                                        # ends of the two-storey part above the low roof
        pass
    a, b = (0, D), (L, D); e = edge(s, (0, 0), (0, D), 30); [edge(s, *((0, D), (0, 0)) if o == 0 else ((L, 0), (L, D)), 31+o).face(0, D, LOW-.6, EV-.35, 0, B, **Q) for o in (0, 1)]; v = edge(s, (L, D), (0, D), 34); F.row(v, 0, L, LOW-.6, EV-.05, B, [3+i*3.8 for i in range(7)], .5, LOW+.3, LOW+1.5, 0, 1, DK, sill=ST)
    F.flat_roof(s, [(0, D)]+[(L, D)]+O[2:], LOW-.5, WR); F.units(s, [(10, 16, 2.4, 2, 1.3), (20, 20, 2, 1.8, 1.1), (14, 32, 2.2, 1.8, 1.2)], LOW-.5)


SITE = dict(id='osm-way-290746127', name='195 St. Paul Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=195, solids=[(LOW, O), (EV, [(0, 0), (L, 0), (L, D), (0, D)])], floor=-5.7)
