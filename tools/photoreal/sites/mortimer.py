"""Mortimer Street Garage, 25 North Clinton Avenue: seven levels of cream concrete parking decks with a slotted rail, a brown block stair tower and a stair head on the roof.

Outline: OSM way 108356300 (ODbL). Heights: USGS LiDAR (roof deck 19 m, tower 27 m). The Clinton Avenue front is read by eye off two street pictures on a parking listing; no photo pixels are used. Roof walls, the ramp opening, lamp posts and the stair head follow the aerial photograph, looked at only.
The other three sides repeat the same decks and are estimates; the covered bridge over Clinton Avenue and the round city badge are left out. The garage was being renovated in 2026: how it looks since then is not known.
Building frame: origin at the south end of the Clinton Avenue front, x north along it, y into the block, z from the sidewalk.
"""
import math
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import streetlife as sl
import lofts as F

P = [(-861.1, 557.5), (-874.6, 605.6), (-931.6, 589.8), (-918.2, 541.7)]; O = local(P, P[0], P[1]); BASE = 11.5
TW = [(-.1, .3), (8., .3), (8., 11.7), (-.1, 11.7)]
C, RB, CS, DK, BL, LT, YL, IR, GL, RD, LN = ('mortimer_'+n for n in ('concrete', 'rib', 'deck', 'dark', 'block', 'letters', 'yellow', 'iron', 'glassbar', 'red', 'line'))
TINT = {C: 'b3a892', RB: 'a79c86', CS: 'b0a48e', DK: '151618', BL: '8a6f56', LT: '2f6f9a', YL: 'c79a12', IR: '1d1f22', GL: '3a3d40', RD: '9c2a24', LN: 'c9c7bd'}
PAINT = {C: ('pale', [1.08, 1.02, .9], .9, 1), RB: ('pale', [1.0, .94, .82], .9, 1), CS: ('pale', [1.04, .97, .85], .95, .45), BL: ('common', [1.16, .92, .7], .9, 1)}
ROUGH = {DK: .9, IR: .5, YL: .5, GL: .45, LT: .5}
Z = (4.0, 7.0, 10.0, 13.0, 16.0, 19.0); G = -1.6; L = O[1][0]; LQ = dict(dens=.2); DP = 7.


def rail(w, a, b, z, step=.5):
    """Smooth beam, a strip of slots, a cap."""
    w.box(a, b, z-.85, z+.38, -.35, 0, C, 'flrtb', **K); w.box(a, b, z+.92, z+1.08, -.3, .03, C, 'flrtb', **K); w.face(a, b, z+.38, z+.92, -.2, RB, **LQ); n = max(1, round((b-a)/step)); e = (b-a)/n
    for i in range(n): w.box(a+(i+.2)*e, a+(i+.8)*e, z+.38, z+.92, -.2, 0, C, 'flr', dens=.06)


def back(w, a, b, z0, z1, d, mat):
    p, q = w.pt(b, 0, d), w.pt(a, 0, d); edge(w.s, tuple(p[:2]), tuple(q[:2])).face(0, b-a, z0, z1, 0, mat, **LQ)


def decks(w, a, b, n, step=.5, ends=(1, 1), dp=DP):
    """Open levels between columns that stand a little behind the rails; ends = 1 where the building turns a corner and the next side is open too."""
    a1, b1 = a+ends[0]*dp, b-ends[1]*dp; X = [a+(b-a)*i/n for i in range(n+1)]
    for k, z in enumerate(Z):
        rail(w, a, b, z, step)
        if k < 5: t = Z[k+1]-.45; w.flat(a, b, z, -dp, -.3, CS, True, **LQ); w.face(a1, b1, z, t, -dp, DK, **LQ); w.flat(a, b, t, -dp, -.3, C, False, **LQ); ends[0] or w.side(a, z, t, -dp, -.3, C, True, **LQ); ends[1] or w.side(b, z, t, -dp, -.3, C, False, **LQ); [w.box((p+q)/2-.7, (p+q)/2+.7, t-.14, t-.05, -3.4, -3.2, LN, 'fb', dens=.05) for p, q in zip(X, X[1:])]
    back(w, a, b, Z[5], Z[5]+1.08, -.35, C)
    for u in X: l, r = max(a, u-.34), min(b, u+.34); w.box(l, r, G, 18.2, -1.0, -.36, C, 'flr', **LQ)


def street(w, a, b, n, lanes=(), ends=(1, 1)):
    """Street level: brown block wall with black iron bars, or open drive lanes."""
    X = [a+(b-a)*i/n for i in range(n+1)]; t = Z[0]-.45; w.flat(a, b, t, -DP, -.3, C, False, **LQ); w.face(a+ends[0]*DP, b-ends[1]*DP, G, t, -DP, DK, **LQ); ends[0] or w.side(a, G, t, -DP, -.3, C, True, **LQ); ends[1] or w.side(b, G, t, -DP, -.3, C, False, **LQ); w.flat(a, b, .03, -DP, .05, CS, True, **LQ); w.face(a, b, G, .03, .05, CS, **LQ)
    for i, (p, q) in enumerate(zip(X, X[1:])):
        p, q = p+.34, q-.34
        if i in lanes:
            m = (p+q)/2; w.box(m-.45, m+.45, .03, .22, -5.5, -.9, LN, 'flrt', **LQ); [sl.bollard(w.s, *w.pt(m+g*.28, 0, d)[:2], .2, YL) for g in (-1, 1) for d in (-1.2, -5.2)]; u = w.pt(m, 0, -3.); sl.slab(w.s, u[0]-.25, u[0]+.25, u[1]-.25, u[1]+.25, .2, 1.45, GL); tube(w.s, [w.pt(m+.2, 1.05, -3.4), w.pt(q-.5, 1.05, -3.4)], .04, LN, 5); tube(w.s, [w.pt(p+.1, 2.55, -.7), w.pt(q-.1, 2.55, -.7)], .1, YL, 6); continue
        w.box(p, q, G, .95, -.7, -.45, BL, 'ft', **K); k = max(2, int((q-p)/.17)); [w.box(p+(q-p)*j/k-.011, p+(q-p)*j/k+.011, .95, 2.9, -.59, -.56, IR, 'flr', dens=.05) for j in range(1, k)]; [w.box(p, q, z, z+.05, -.6, -.55, IR, 'ftb', dens=.05) for z in (1.05, 2.0, 2.85)]


def low(s, p, q, z, no):
    """Low wall on the roof deck, closed all round."""
    l = math.dist(p, q); x, y = (q[0]-p[0])/l*.13, (q[1]-p[1])/l*.13; R = [(p[0]+y, p[1]-x), (q[0]+y, q[1]-x), (q[0]-y, q[1]+x), (p[0]-y, p[1]+x)]; [edge(s, R[i], R[(i+1) % 4], no+i).face(0, math.dist(R[i], R[(i+1) % 4]), z, z+1., 0, C, **LQ) for i in range(4)]; F.flat_roof(s, R, z+1., C)


def roof(s):
    """Deck, stall lines, the two low walls between the ramps, the ramp opening, lamps and the stair head; places read off the aerial."""
    z = Z[5]; F.flat_roof(s, O, z, CS); A = lambda px, py: local([(-940-2.3+(px-30)/11.53, 615+2.5-(py-6)/11.53)], P[0], P[1])[0]
    for p, q in (((265, 490), (785, 350)), ((260, 690), (545, 615)), ((600, 595), (830, 540))):
        p, q = A(*p), A(*q); l = math.dist(p, q)
        low(s, p, q, z, 300)
        for t in (.2, .8): x, y = p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t; tube(s, [(x, y, z), (x, y, z+6.5)], .08, GL, 6); sl.slab(s, x-.5, x+.5, y-.2, y+.2, z+6.4, z+6.55, GL)
    R = [A(*p) for p in ((668, 392), (712, 378), (750, 535), (705, 545))]; R = R if sum(R[i][0]*R[(i+1) % 4][1]-R[(i+1) % 4][0]*R[i][1] for i in range(4)) > 0 else R[::-1]; s.quad([(*p, z+.03) for p in R], DK, **LQ); [low(s, R[i], R[(i+1) % 4], z, 320) for i in range(4)]
    for y0, y1 in ((3., 8.),): [s.quad([(x-.05, y0, z+.015), (x+.05, y0, z+.015), (x+.05, y1, z+.015), (x-.05, y1, z+.015)], LN, **LQ) for x in [11+i*2.7 for i in range(13)]]
    Y = O[2][1]
    for x0, x1 in ((.6, 5.6), (L-5.8, L-.8)): [s.quad([(x0, y-.05, z+.015), (x1, y-.05, z+.015), (x1, y+.05, z+.015), (x0, y+.05, z+.015)], LN, **LQ) for y in [14+i*2.7 for i in range(int((Y-16)/2.7))]]
    H = [A(*p) for p in ((748, 168), (806, 152), (814, 192), (757, 207))]; x0, x1, y0, y1 = min(p[0] for p in H), L-.1, min(p[1] for p in H), max(p[1] for p in H); F.box(s, x0, x1, y0, y1, z, z+3., C, C, 340); w = edge(s, (x0, y1), (x0, y0), 350); w.box(.8, 1.8, z, z+2.1, 0, .03, GL, 'flrt', **K)


def build(s):
    w = edge(s, O[0], O[1], 1); a = TW[1][0]+.02; decks(w, a, L, 5, .42, (0, 1)); street(w, a, L, 5, (0, 2), (0, 1)); m = a+(L-a)*.30; w.sign('name', m, Z[0]-.25, .02, 13.2, .78); w.box(a+1., a+2.1, 2.75, 3.1, -.3, .02, YL, 'flrtb', **LQ); w.box(a+2.4, a+4.2, 2.8, 3.1, -.3, .02, RD, 'flrtb', **LQ); u = w.pt(a+(L-a)*.38, 0, .9); sl.bollard(s, *u[:2], 0., GL)
    for i, n, ln in ((1, 7, ()), (2, 6, ())): v = edge(s, O[i], O[i+1], 10+i); l = math.dist(O[i], O[i+1]); decks(v, 0, l, n, .7); street(v, 0, l, n, ln)
    v = edge(s, O[3], O[0], 13); l = math.dist(O[3], O[0]); b = l-11.72; decks(v, 0, b, 6, .7, (1, 0)); street(v, 0, b, 6, (), (1, 0))
    for i in range(4):                                                                                                       # brown block tower with a glass slot on the street
        p, q = TW[i], TW[(i+1) % 4]; t = edge(s, p, q, 30+i); l = math.dist(p, q); lo = Z[5]
        if i == 0: t.face(0, l*.36, G, 27., 0, BL, **Q); t.face(l*.68, l, G, 27., 0, BL, **Q); c0, c1 = l*.36, l*.68; [lights(t, c0, c1, z0, z1, -.12, GL, None, 2, .5, 2., .07) for z0, z1 in ((.05, 2.9), (3.6, 6.6), (6.9, 9.6), (9.9, 12.6), (12.9, 15.6), (15.9, 18.6), (18.9, 21.6))]; [t.face(c0, c1, z0, z1, 0, C, **K) for z0, z1 in ((G, .05), (2.9, 3.6), (6.6, 6.9), (9.6, 9.9), (12.6, 12.9), (15.6, 15.9), (18.6, 18.9), (21.6, 27.))]; [t.side(u, 0, 21.6, -.2, 0, BL, g, **K) for u, g in ((c0, True), (c1, False))]; [(t.flat(c0, c1, z1, -.2, 0, C, False, **K), t.flat(c0, c1, z0, -.2, 0, C, True, **K)) for z0, z1 in ((.05, 2.9), (3.6, 6.6), (6.9, 9.6), (9.9, 12.6), (12.9, 15.6), (15.9, 18.6), (18.9, 21.6))]
        else: t.face(0, l, G if i == 3 else lo-15.6, 27., 0, BL, **Q)
        t.box(-.06, l+.06, 26.7, 27.15, -.3, .1, C, 'flrtb', **K)
    F.flat_roof(s, TW, 26.8); c = [sum(p[i] for p in TW)/4 for i in (0, 1)]; F.units(s, [(c[0], c[1], 2., 2., 1.2)], 26.8); roof(s)


SITE = dict(id='osm-way-108356300', name='Mortimer Street Garage', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=25, solids=[(19.9, O), (27., TW)], light='2')
