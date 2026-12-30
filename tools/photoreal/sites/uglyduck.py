"""Ugly Duck Coffee, 89 Charlotte Street: a one-storey block building painted nearly black, with an arched rust canopy under a grape vine on Pitkin Street and a patio on its north side.

Outline: OSM way 127291693 (ODbL). Height: USGS LiDAR; roof checked on the State's aerial photograph. East front, north and south walls read by eye off three photographs at the coffee shop's
site and HappyCow; no photo pixels are used. The west wall is an estimate. The real south wall carries a mural; the bands here are our own drawing, not a copy of it, and the shop's mark is left out.
Building frame: origin at the south end of the front, x north along Pitkin Street, y into the building, z from the sidewalk."""
import math
import numpy as np
import scene as sc
import streetlife as sl
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut, door

P = [(-50.614, 478.37), (-48.236, 483.933), (-61.61, 489.617), (-63.988, 484.055)]; O = local(P, P[0], P[1]); BASE = 7.65; N0 = .24
BK, CP, WH, RU, WD, IR, PV, SA, PO, M1, M2, M3, M4, M5 = ('uglyduck_'+n for n in ('block', 'coping', 'white', 'rust', 'door', 'iron', 'paver', 'sail', 'post', 'mural1', 'mural2', 'mural3', 'mural4', 'mural5'))
TINT = {BK: '26292e', CP: '2c2f33', WH: 'b9bab6', RU: '6a4030', WD: '33201a', IR: '4a3a34', PV: '7f7a72', SA: 'b5a68c', PO: '9a7f55', M1: '274a52', M2: '3d6e6a', M3: '8aa07a', M4: 'b9a263', M5: '9c5f41'}
PAINT = {BK: ('rockface', [.085, .092, .108], .85, .45)}
ROUGH = {CP: .5, WH: .5, RU: .6, WD: .45, IR: .5, SA: .9}
W, D = O[1][0], O[2][1]; H = 4.35; G = -.7


def white(w, a, b, lo, hi, n=1):
    lights(w, a, b, lo, hi, -.1, WH, WH, n, None, 1.6, .07); [w.box(*q, -.02, .05, WH, 'flrtb', **K) for q in ((a-.09, a, lo-.09, hi+.09), (b, b+.09, lo-.09, hi+.09), (a, b, hi, hi+.09), (a, b, lo-.09, lo))]
    for i in range(2): u = a+(b-a)*(.3+.4*i); sc.lathe(w.s, (*w.pt(u, 0, -.2)[:2], lo), [(.07, 0), (.09, .16)], 'terra', 8, .3); sl.leaves(w.s, [w.pt(u+x, lo+.24+z, -.2+x*.3) for x, z in ((-.05, 0), (.04, .05), (0, .1), (.07, .02), (-.08, .06))], sl.GREEN, 7+i, .12)


def top(w, l): w.box(-.03, l+.03, H-.28, H, -.3, .05, CP, 'flrtb', **K); p, q = w.pt(l, 0, -.3), w.pt(0, 0, -.3); edge(w.s, tuple(p[:2]), tuple(q[:2])).face(0, l, H-.3, H, 0, CP, **K)


def front(s):
    w = edge(s, O[0], O[1], 1); m = W/2; f = .3; dr = (m-.95, m+.95, f, f+2.35); a = (.55, 1.4, .95, 2.35); b = (W-1.4, W-.55, .95, 2.35); cut(w, 0, W, G, H, [dr, a, b], BK, .2); top(w, W); white(w, *a); white(w, *b); w.sign('name', m, 3.8, .03, 3.6, .4)
    door(w, m-.45, m+.45, f, f+2.15, WD, -.16, .12); [lights(w, *q, f, f+2.35, -.14, WD, WD, 1, .5, 1.5, .06) for q in ((m-.95, m-.47), (m+.47, m+.95))]; w.face(m-.47, m+.47, f+2.15, f+2.35, -.15, WD, **K); w.box(m-1.5, m+1.5, G, f, 0, 1.7, 'concrete', 'flrt', **K); w.box(m-1., m+1., G, f/2, 1.7, 2.05, 'concrete', 'flrt', **K)
    # arched sheet canopy on posts
    r = 1.62; z0 = 2.72; rise = .62; n = 10; A = [(m-r+2*r*i/n, z0+rise*math.sin(math.pi*i/n)) for i in range(n+1)]; out = 1.75
    for (u0, y0), (u1, y1) in zip(A, A[1:]): q = [w.pt(u0, y0, out), w.pt(u1, y1, out), w.pt(u1, y1, 0), w.pt(u0, y0, 0)]; s.quad(q, RU, **K); s.quad([p-[0, 0, .03] for p in q[::-1]], RU, **K); s.quad([w.pt(u0, y0-.09, out), w.pt(u1, y1-.09, out), w.pt(u1, y1+.01, out), w.pt(u0, y0+.01, out)], RU, **K)
    [w.box(u-.06, u+.06, f, z0, out-.14, out-.02, WD, 'flr', **K) for u in (m-r+.1, m+r-.1)]
    # ramp along the front from the south, with its railing; steps in the middle
    q = [w.pt(m-1.5, f, 1.7), w.pt(m-1.5, f, .35), w.pt(-2.6, -.1, .35), w.pt(-2.6, -.1, 1.7)]; s.quad(q if np.cross(q[1]-q[0], q[3]-q[0])[2] > 0 else q[::-1], PV, **K)
    for h in (.45, .92): tube(s, [w.pt(-2.6, -.1+h, 1.7), w.pt(m-1.5, f+h, 1.7), w.pt(m-1.02, f+h, 1.7)], .025, IR, 6)
    for i in range(6): u = -2.6+(m+1.1)*i/5; z = -.1+(f+.1)*i/5; tube(s, [w.pt(u, z-.3, 1.7), w.pt(u, z+.92, 1.7)], .022, IR, 6)
    [tube(s, [w.pt(m+g*1.02, f+.92, 1.7), w.pt(m+g*1.02, f*.5+.8, 2.05), w.pt(m+g*1.02, .7, 2.35), w.pt(m+g*1.02, 0, 2.35)], .025, IR, 6) for g in (-1, 1)]
    # the vine: up both posts, over the arch
    for g, k in ((-1, 3), (1, 5)): sl.vine(s, [w.pt(m+g*(r+.05), 0, out-.05), w.pt(m+g*(r+.05), 1.5, out), w.pt(m+g*(r-.1), z0, out)], sl.GREEN, k, .2, 85)
    sl.vine(s, [w.pt(u, z-.1, out-.02) for u, z in A[::2]], sl.GREEN, 9, .13, 110); sl.vine(s, [w.pt(m+r+.1, z0-.2, out), w.pt(m+r+.6, z0+.05, .6), w.pt(W+.1, z0+.1, .15)], sl.GREEN, 11, .2, 70)
    for u, d, h, k in ((-1.4, 1.1, .7, 21), (-.2, .95, .8, 23), (W-.6, 1., .75, 25)): sl.bush(s, *w.pt(u, 0, d)[:2], -.05, .5, h, sl.GREEN, k, 150)
    p = w.pt(-3.1, 0, 3.4); sl.board(s, *p[:2], .0, -60, 'black', 'board'); [sl.hoop(s, *w.pt(u, 0, 5.3)[:2], 0, 0, 'black') for u in (1.6, 4.4)]


def north(s):
    w = edge(s, O[1], O[2], 20); a, b = 3.9, 5.85; win = (.75, 1.4, 1.5, 2.3); dr = (a, b, N0, 2.75); cut(w, 0, D, G, H, [win, dr], BK, .22); top(w, D); white(w, *win); m = (a+b)/2
    w.box(a, b, 2.1, 2.18, -.2, -.02, WD, 'flrtb', **K); w.box(a, b, 2.62, 2.75, -.2, .03, WD, 'flrtb', **K); [w.box(p, q, 0, 2.75, -.2, .03, WD, 'flr', **K) for p, q in ((a, a+.1), (b-.1, b))]; sc.glass(w, a+.1, b-.1, 2.18, 2.62, -.14, 0, (a, 1.), None, None); [w.box(a+.1+(b-a-.2)*i/8-.012, a+.1+(b-a-.2)*i/8+.012, 2.18, 2.62, -.14, -.1, WD, 'flr', dens=.2) for i in range(1, 8)]; w.sign('transom', m, 2.4, -.08, 1.5, .18)
    for p, q in ((a+.1, m-.01), (m+.01, b-.1)):                                    # double doors, five rows of small panes
        door(w, p, q, N0+.02, 2.1, WD, -.12, .13); [w.box(p+.11+(q-p-.22)*i/3-.011, p+.11+(q-p-.22)*i/3+.011, .3, 1.98, -.11, -.075, WH, 'f', dens=.2) for i in (1, 2)]; [w.box(p+.11, q-.11, z-.011, z+.011, -.11, -.075, WH, 'f', dens=.2) for z in (.65, 1., 1.33, 1.66)]
    w.box(.4, 1.55, 2.5, 3.95, 0, .03, CP, 'flrtb', **K); w.sign('b1', .97, 3.12, .05, 1.0, .15); w.sign('b2', .97, 2.92, .05, 1.0, .17); w.sign('b3', .97, 2.66, .05, .75, .09)
    tube(s, [w.pt(1.95, 0, .08), w.pt(1.95, H-.3, .08)], .045, CP, 6); sl.meter(w, 2.35, N0); p = w.pt(3.05, 0, .55); sl.bin_(s, *p[:2], N0, 'black', .62, 1.05); p = w.pt(3.72, 0, .75); sl.bin_(s, *p[:2], N0, 'black', .4, .8)
    p = w.pt(.75, 0, 1.0); sl.bush(s, *p[:2], -.05, .95, 1.75, sl.GREEN, 31, 420, 'bloompink')
    # paved patio, timber posts, shade sail, tables and chairs
    q = [w.pt(3.4, N0, 7.4), w.pt(3.4, N0, .0), w.pt(6., N0, .0), w.pt(6., N0, 1.), w.pt(5.9, N0, 7.4)]; s.quad([q[0], q[1], q[2], q[4]] if np.cross(q[1]-q[0], q[4]-q[0])[2] > 0 else [q[4], q[2], q[1], q[0]], PV, **K); q = [w.pt(-.6, N0, 7.4), w.pt(-.6, N0, 2.6), w.pt(3.4, N0, 2.6), w.pt(3.4, N0, 7.4)]; s.quad(q if np.cross(q[1]-q[0], q[3]-q[0])[2] > 0 else q[::-1], PV, **K)
    C = [(2.9, 1.7, 2.5), (.4, 6.8, 3.3), (5.4, 6.9, 2.7)]
    for u, d, h in C: w.box(u-.07, u+.07, 0, h+N0, d-.07, d+.07, PO, 'flrt', **K)
    T = [w.pt(u, h+N0-.08, d) for u, d, h in C]; g = sum(T)/3-[0, 0, .22]
    for i in range(3): m_ = (T[i]+T[(i+1) % 3])/2*.86+g*.14; [(s.quad(v, SA, **K), s.quad(v[::-1], SA, **K)) for v in ([T[i], m_, g, g], [m_, T[(i+1) % 3], g, g])]
    for u, d, k in ((1.2, 4.2, 4), (2.4, 5.9, 3), (4.7, 4.6, 4)): p = w.pt(u, 0, d); sl.table(s, *p[:2], N0, .65, .65, WH, k)
    [sl.hoop(s, *w.pt(6.4, 0, d)[:2], N0, 20, 'black', .8, .85) for d in (.55,)]


def south(s):
    w = edge(s, O[3], O[0], 40); a, b = (1.6, 2.6, 1.05, 2.4), (D-3.1, D-2.05, 1.05, 2.45); cut(w, 0, D, G, H, [a, b], BK, .2); top(w, D); white(w, *a); white(w, *b)
    # our own wall painting: rolling bands of colour
    u0, u1, n = 4.4, D-.05, 30; X = np.linspace(u0, u1, n+1); Z = lambda k, u: .25+k*.78+.32*math.sin(u*.62+k*1.25)+.14*math.sin(u*1.3+k*2.1)
    for k, m in enumerate((M1, M2, M3, M4, M5)):
        for p, q in zip(X, X[1:]):
            lo = [G if k == 0 else Z(k, u) for u in (p, q)]; hi = [min(H-.3, Z(k+1, u)) if k < 4 else H-.3 for u in (p, q)]
            if b[0]-.09 < q and p < b[1]+.09:                                     # keep the window clear
                for l_, h_ in ((lo, [min(v, b[2]-.09) for v in hi]), ([max(v, b[3]+.09) for v in lo], hi)):
                    if h_[0] > l_[0]+.01 and h_[1] > l_[1]+.01: s.quad([w.pt(p, l_[0], .006), w.pt(q, l_[1], .006), w.pt(q, h_[1], .006), w.pt(p, h_[0], .006)], m, **K)
            elif hi[0] > lo[0]+.01 and hi[1] > lo[1]+.01: s.quad([w.pt(p, lo[0], .006), w.pt(q, lo[1], .006), w.pt(q, hi[1], .006), w.pt(p, hi[0], .006)], m, **K)


def build(s):
    front(s); north(s); south(s); w = edge(s, O[2], O[3], 60); w.face(0, W, G, H, 0, BK, **Q); top(w, W); flat_roof(s, O, H-.22)


SITE = dict(id='osm-way-127291693', name='Ugly Duck Coffee', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=89, solids=[(H, O)])
