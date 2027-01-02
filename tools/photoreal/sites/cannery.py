"""The Cannery, 25 Parce Avenue, Fairport: the old American Can Company works, with its smokestack, brick taverns under a long black canopy, and Iron Smoke Distillery's grain silos.

Outline: OSM way 717599072 (ODbL). No height survey covers the village, so heights are read off photographs. The side toward the parking lot is by eye off seven photographs (Fairport OCED, Taylor the Builders,
WROC, Westside Construction Group); no photo pixels are used. Positions of stack and silos follow the State aerial photograph, looked at only.
The Parce Avenue side, everything west of the tall factory and the height of the stack are estimates.
Building frame: origin where the long front steps forward beside the stack, x east along it, y into the block, z from the boardwalk.
"""
import math
import scene as sc
from scene import tube, lathe
from downtown import K
from towers import edge
from civic import Q
from village import frame_of, cut, lights
from fitzhugh import flat_roof, up
import lofts as F

A, B_ = (12236., -5708.), (12316., -5732.8); BASE = -11.15; DEG, AT = frame_of(A, B_)
BR, OB, BK, GM, WB, LG, CF, ST, RF, WN, DR = ('cannery_'+n for n in ('brick', 'old', 'black', 'metal', 'block', 'logs', 'frame', 'stack', 'rust', 'sash', 'door'))
TINT = {BR: '9c4a34', OB: '7c3b2e', BK: '1c1e20', GM: '5b6570', WB: 'd3d6da', LG: 'a8753c', CF: '8d8577', ST: 'bdb7a8', RF: 'b5573a', WN: '2c3436', DR: '30343a'}
PAINT = {BR: ('common', [1.38, .66, .46], .88, 1), OB: ('common', [1.02, .5, .4], .92, 1), WB: ('rockface', [1.5, 1.52, 1.56], .8, .7), CF: ('pale', [.94, .88, .77], .92, 1), ST: ('pale', [1.22, 1.16, 1.02], .9, 1)}
ROUGH = {BK: .45, GM: .5, LG: .8, WN: .5, DR: .5, RF: .9}
G = -4.2; PAVE = 4
RW = [(-454.1, 19.9), (-432.3, 19.9), (-432.3, 35.9), (-421., 35.9), (-421., -10.), (-345.2, -9.4), (-291.1, -8.8), (-291.1, -6.2), (-265., -6.2), (-265., -7.9), (-226.3, -7.2), (-174.6, -6.5), (-174.6, 1.), (-168., .8), (-137.3, -6.3), (-135., -6.3), (-135., -2.)]


def cornice(w, l, z, mat=BK, h=.35, out=.14): w.box(-out, l+out, z-h, z+.05, -.4, out, mat, 'flrtb', **K)


def wall(s, p, q, no, z0, z1, mat, ops=(), dep=.25, pane=3, split=.7, cop=BK, frame=BK):
    """A straight wall with glazed openings (left, right, low, high, lights)."""
    w = edge(s, p, q, no); l = math.dist(p, q); cut(w, 0, l, z0, z1, [o[:4] for o in ops], mat, dep)
    for o in ops: lights(w, *o[:4], -dep+.09, frame, None, o[4] if len(o) > 4 else pane, split, 3., .08)
    cornice(w, l, z1, cop); return w, l


def works(s, p, q, no, z0, z1, mat, floor, rows=1, step=6.2, sill=1.3):
    """Factory wall: a wide many-paned window in every bay, piers between."""
    l = math.dist(p, q); n = max(1, round(l/step)); e = l/n; h = (z1-floor-.9)/rows; ops = [(i*e+.75, (i+1)*e-.75, floor+k*h+sill, floor+(k+1)*h-.35) for i in range(n) for k in range(rows)] if l > 3 else []
    w = edge(s, p, q, no); cut(w, 0, l, z0, z1, ops, mat, .22)
    for a, b, c, d in ops:
        lights(w, a, b, c, d, -.14, WN, None, 4, None, 3., .05); [w.box(a, b, c+(d-c)*i/3-.025, c+(d-c)*i/3+.025, -.2, -.12, WN, 'f', dens=.1) for i in (1, 2)]; w.box(a-.08, b+.08, c-.14, c, -.02, .08, CF, 'flrt', **K)
    [w.box(i*e-.3, i*e+.3, z0, z1-.3, 0, .14, mat, 'flrt', **K) for i in range(1, n)]; cornice(w, l, z1, CF, .3, .1); return w, l


def canopy(s, x0, x1, y, out, step, z0=3.75, z1=4.75):
    """Long black lean-to roof on steel posts."""
    w = edge(s, (x0, y), (x1, y), 70); l = x1-x0; P = [w.pt(0, z0, out), w.pt(l, z0, out), w.pt(l, z1, 0), w.pt(0, z1, 0)]; s.quad(P, BK, **K); s.quad([p-[0, 0, .16] for p in P[::-1]], BK, **K); w.box(0, l, z0-.34, z0+.02, out-.12, out, BK, 'flrb', **K); w.face(0, l, z0-.34, z0-.16, out-.12, BK, **K)
    for u, g in ((0, 1), (l, 0)): q = [w.pt(u, z0-.16, 0), w.pt(u, z0-.16, out), w.pt(u, z0, out), w.pt(u, z1, 0)]; s.quad(q if g else q[::-1], BK, **K)
    n = max(1, round(l/step)); [w.box(.15+i*(l-.3)/n-.11, .15+i*(l-.3)/n+.11, -.3, z0-.3, out-.3, out-.08, BK, 'flrb', **K) for i in range(n+1)]
    for i in range(1, int(l/.9)): w.s.quad([w.pt(i*.9-.02, z0+.03, out), w.pt(i*.9+.02, z0+.03, out), w.pt(i*.9+.02, z1+.03, .02), w.pt(i*.9-.02, z1+.03, .02)], DR, dens=.1)


def doors(w, c, z=2.9): w.box(c-.04, c+.04, .05, z, -.2, -.1, BK, 'flr', **K); [w.box(c+g*.18-.02, c+g*.18+.02, .9, 1.5, -.1, -.05, 'steel', 'flr', **K) for g in (-1, 1)]


def beam(s, x0, x1, y0, y1, z0, z1, m, no):
    """Box seen from below as well."""
    F.box(s, x0, x1, y0, y1, z0, z1, m, m, no); s.quad([(x0, y0, z0), (x0, y1, z0), (x1, y1, z0), (x1, y0, z0)], m, **K)


def silo(s, x, y, r, z0, z1):
    lathe(s, (x, y, 0), [(.25, z0-1.9), (r, z0), (r, z1), (.35, z1+r*.55), (.35, z1+r*.55+.3), (0.02, z1+r*.55+.34)], 'steel', 20)
    for i in range(1, int((z1-z0)/.8)): lathe(s, (x, y, 0), [(r+.01, z0+i*.8-.04), (r+.05, z0+i*.8), (r+.01, z0+i*.8+.04)], 'steel', 20, .04)
    for k in range(6): a = k*math.pi/3; tube(s, [(x+r*math.cos(a), y+r*math.sin(a), -1.2), (x+r*math.cos(a), y+r*math.sin(a), z0+.6)], .07, 'steel', 5)


def build(s):
    roof = lambda x0, x1, y0, y1, z, n='roof': flat_roof(s, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z-.35, n)
    # Brauhaus end, toward Main Street
    w, l = wall(s, (54, 0), (83.8, 0), 1, G, 6.5, BR, [(3.2, 6.8, .05, 3.3, 4), (10.5, 14.1, .05, 3.3, 4), (17.8, 21.4, .05, 3.3, 4), (24.6, 28.2, .05, 3.3, 4)])
    for c in (5., 12.3, 19.6, 26.4): doors(w, c); w.box(c-2.3, c+2.3, 3.55, 3.75, 0, 1.5, BK, 'flrtb', **K); [tube(s, [w.pt(c+g*2.1, 3.75, 1.4), w.pt(c+g*2.1, 4.9, .05)], .025, BK, 5) for g in (-1, 1)]
    w, l = wall(s, (83.8, 0), (83.8, 10), 2, G, 6.5, BR, [(.9, 4.2, .05, 3.3, 3), (5.4, 9.1, .8, 3.3, 3)]); w.box(.6, 9.4, 3.3, 3.6, 0, .1, BK, 'flrtb', **K); w.sign('brauhaus', 4.6, 4.95, .06, 5.4, 1.2)
    w, l = wall(s, (83.8, 10), (66.1, 10), 3, G, 6.5, BR, [(3, 6, .9, 3.2, 3), (9, 12, .9, 3.2, 3)])
    for x in (84.3, 89.3, 94.3):                                                                                           # patio frame of black steel
        for y in (-1.2, 4.6): F.box(s, x-.1, x+.1, y-.1, y+.1, -.3, 2.9, BK, BK, 700)
    for y in (-1.2, 1.7, 4.6): beam(s, 84.2, 94.4, y-.1, y+.1, 2.9, 3.15, BK, 704)
    for i in range(18): beam(s, 84.4+i*.58, 84.5+i*.58, -1.2, 4.6, 3.15, 3.25, BK, 708)
    for z in (.35, .65, .95): F.box(s, 84.4, 94.3, -1.3, -1.25, z, z+.05, BK, BK, 712); F.box(s, 94.3, 94.35, -1.3, 4.6, z, z+.05, BK, BK, 716)
    # Compane section under the long canopy
    w, l = wall(s, (11, 0), (54, 0), 4, G, 6.1, BR, [(1.6, 5.6, .05, 3.3, 4), (8., 12., .6, 3.3, 4), (14.4, 17., .05, 3.3, 2), (19.5, 23.5, .6, 3.3, 4), (26., 30., .05, 3.3, 4), (32.5, 36.5, .6, 3.3, 4), (38.6, 41.6, .05, 3.3, 3)])
    [doors(w, c) for c in (3.6, 15.7, 28., 40.1)]; w.sign('compane', 6.5, 5.45, .06, 6.2, .8); canopy(s, 11, 54, 0, 3.5, 5.4)
    w = edge(s, (11, 9), (11, 0), 5); w.face(0, 9, G, 6.1, 0, BR, **Q); cornice(w, 9, 6.1)
    # recess with the stack
    w, l = wall(s, (0, 9), (11, 9), 6, G, 6.1, GM, [(.8, 10.2, .3, 4.9, 8)], .2, split=None); [w.box(.8, 10.2, .3+i*1.15-.03, .3+i*1.15+.03, -.2, -.08, BK, 'f', dens=.1) for i in range(1, 4)]
    H = 45.; lathe(s, (5., 3.2, 0), [(2.75, -2), (2.7, 1.2), (2.35, 1.5), (2.2, H*.45), (1.95, H-1.6), (2.15, H-1.5), (2.15, H-.7), (1.95, H-.6), (1.95, H), (1.5, H), (1.5, H-3)], ST, 26); lathe(s, (5., 3.2, 0), [(2.24, H*.62), (2.19, H*.62+4.2)], RF, 26)
    for i in range(1, 15): r = 2.33-.38*(i*3/H); lathe(s, (5., 3.2, 0), [(r+.0, i*3-.05), (r+.06, i*3), (r+.0, i*3+.05)], CF, 26, .03)
    # west tavern section
    w, l = wall(s, (-26.4, 3.7), (0, 3.7), 7, G, 6.1, BR, [(1., 5., .05, 3.3, 4), (7.5, 11.5, .6, 3.3, 4), (14., 18., .05, 3.3, 4), (20.5, 24.5, .6, 3.3, 4)]); [doors(w, c) for c in (3., 16.)]; canopy(s, -32.7, 0, 3.7, 3.6, 5.5); w.sign('tincup', 8.6, 5.45, .06, 5.0, .7)
    w = edge(s, (0, 3.7), (0, 9), 8); w.face(0, 5.3, G, 6.1, 0, BR, **Q); cornice(w, 5.3, 6.1)
    wall(s, (-32.7, 3.7), (-26.4, 3.7), 9, G, 6.1, BR, [(1.2, 5.2, .05, 3.3, 4)])
    # grey metal box
    w, l = wall(s, (-40.3, -4.), (-32.7, -4.), 10, G, 5.7, GM, [(.9, 6.7, 1.0, 3.9, 5)], .2, split=None); w.box(.6, 7., 3.9, 4.25, 0, .1, BK, 'flrtb', **K); w.box(.6, 7., .65, 1., 0, .1, BK, 'flrtb', **K); [w.box(a, a+.3, .65, 4.25, 0, .1, BK, 'flr', **K) for a in (.6, 6.7)]; w.sign('country', 3.8, 4.95, .06, 5., .7)
    w2, l2 = wall(s, (-32.7, -4.), (-32.7, 3.7), 11, G, 5.7, GM, [(4.6, 6.6, .05, 2.7, 2)], .2)
    for v, n in ((w, 7.6), (w2, 7.7)):
        for i in range(1, int(n/.3)):
            u = i*.3
            if (v is w and .5 < u < 7.1) or (v is w2 and 4.5 < u < 6.7): v.box(u-.025, u+.025, 4.3 if v is w else 2.8, 5.35, 0, .04, GM, 'flr', dens=.05)
            else: v.box(u-.025, u+.025, -1., 5.35, 0, .04, GM, 'flr', dens=.05)
    # white block: Iron Smoke
    for a, b, no in (((-81, -3.7), (-63.4, -3.8), 12), ((-63.4, -5.1), (-40.3, -5.1), 13)):
        l = b[0]-a[0]; n = round(l/5.7); e = l/n; w, l = wall(s, a, b, no, .55, 5.5, WB, [(i*e+.9, (i+1)*e-.9, 1.6 if i != 1 else .6, 4.5, 3) for i in range(n)], .3); w.face(0, l, G, .55, .02, LG, **K)
        for z in range(5): w.box(0, l, -1.3+z*.37, -1.0+z*.37, 0, .1, LG, 'ftb', dens=.05)
        c = 1.5*e; [w.box(c-1.4, c+1.4, G, .55-i*.2, 0 if i == 0 else .9+i*.32, 1.2+i*.32, DR, 'flrt', **K) for i in range(8)]; w.box(c-1.4, c+1.4, .45, .55, 0, 1.3, DR, 'flrtb', **K)
        for g in (-1, 1): tube(s, [w.pt(c+g*1.35, 1.5, .1), w.pt(c+g*1.35, 1.5, 1.2), w.pt(c+g*1.35, .1, 3.5)], .03, BK, 5); [tube(s, [w.pt(c+g*1.35, 1.5-t*1.4, 1.2+t*2.3), w.pt(c+g*1.35, .5-t*1.4, 1.2+t*2.3)], .025, BK, 5) for t in (0, .5, 1)]
        if no == 13:
            for i in range(14): w.box(l-.55 if i % 2 else l-.35, l, .55+i*.35, .55+i*.35+.3, 0, .04, BK, 'f', **K)
            w.sign('ironsmoke', c, 4.95, .06, 5.2, .55)
    edge(s, (-63.4, -5.1), (-63.4, -3.8), 14); v = edge(s, (-63.4, -3.8), (-63.4, -5.1), 14); v.face(0, 1.3, G, 5.5, 0, WB, **Q); v = edge(s, (-40.3, -5.1), (-40.3, -4.), 15); v.face(0, 1.1, G, 5.5, 0, WB, **Q)
    for x, y, r, z0, z1 in ((-70.5, -9.6, 1.9, 2.3, 7.6), (-74.9, -9.4, 1.9, 2.5, 7.2), (-79.0, -9.2, 1.25, 1.9, 4.9)): silo(s, x, y, r, z0, z1)
    w = edge(s, (-73, -11.56), (-68, -11.56), 16); w.sign('silo', 2.5, 5.9, .06, 2.4, .9)
    for dx in (-.45, .45):
        for dy in (-.45, .45): tube(s, [(-83.2+dx, -10+dy, -1.3), (-83.2+dx, -10+dy, 14.5)], .05, 'steel', 5)
    for k in range(13): z = k*1.15; [tube(s, [(-83.2+a, -10+b, z), (-83.2+c, -10+d, z+1.15)], .025, 'steel', 4) for a, b, c, d in ((-.45, -.45, .45, -.45), (.45, -.45, .45, .45), (.45, .45, -.45, .45), (-.45, .45, -.45, -.45))]
    beam(s, -84.4, -82, -11.1, -8.9, 14.5, 14.6, 'steel', 720); F.box(s, -83.8, -82.6, -10.6, -9.4, 14.6, 16., 'steel', 'steel', 724); [tube(s, [(-83., -10, 15.), (x, y, z)], .11, 'steel', 6) for x, y, z in ((-70.5, -9.6, 8.9), (-74.9, -9.4, 8.5), (-79., -9.2, 5.8))]
    [beam(s, x-.3, x+.3, -1.9, -1.3, -.2, .75, DR, 740) for x in (-22.5, -17.2, -11.8, -6.4, 14, 19.5, 25, 30.5, 36, 41.5, 47)]
    # tall factory
    T = 10.2; works(s, (-135, -2), (-81, -2), 20, G, T, OB, -.6, 2, 5.4, 1.1); v = edge(s, (-81, -2), (-81, 24), 21); v.face(0, 26, G, T, 0, OB, **Q); cornice(v, 26, T, CF); v.box(.2, .8, 5.5, T-.3, 0, .12, CF, 'flr', **K); works(s, (-81, 24), (-135, 24), 22, 5., T, OB, 5., 1, 5.4); v = edge(s, (-135, 24), (-135, -2), 23); v.face(0, 26, G, T, 0, OB, **Q); cornice(v, 26, T, CF); roof(-135, -81, -2, 24, T)
    F.box(s, -93, -86, 15, 22, T-.35, T+3., OB, 'roof', 730)
    # the west works and the Parce Avenue side: estimates
    for i, (p, q) in enumerate(zip(RW, RW[1:])): top = 4.2 if i < 3 else 7.4 if p[0] < -226 else 6.8; works(s, p, q, 30+i, G, top, OB, -2.6 if p[0] < -226 else -1.8)
    N = [(66.1, 10), (66.1, 51.1), (-39.5, 51.2), (-81, 51.6), (-226.3, 50.6), (-226.3, 42.9), (-264.6, 42.9), (-264.6, 47.), (-345.2, 47.), (-345.2, 51.), (-440.6, 50.7), (-440.6, 35.), (-454.1, 35.), RW[0]]
    for i, (p, q) in enumerate(zip(N, N[1:])): top = 6.1 if p[0] > -81 else 6.8 if p[0] > -226 else 7.4 if p[0] > -440 else 4.2; works(s, p, q, 50+i, G, top, BR if p[0] > -81 and i < 3 else OB, .9 if p[0] > -226 else -1.4, 1, 6.6, 1.5)
    roof(54, 83.8, 0, 10, 6.5); roof(54, 66.1, 10, 51.1, 6.1); roof(11, 54, 0, 51.1, 6.1); roof(0, 11, 9, 51.1, 6.1); roof(-32.7, 0, 3.7, 51.2, 6.1); roof(-40.3, -32.7, -4, 51.2, 5.7); roof(-63.4, -40.3, -5.1, 51.3, 5.5); roof(-81, -63.4, -3.8, 51.6, 5.5); roof(-135, -81, 24, 51.4, 6.8)
    flat_roof(s, [(-226.3, -7.2), (-174.6, -6.5), (-174.6, 1), (-168, .8), (-137.3, -6.3), (-135, -6.3), (-135, 51.2), (-226.3, 50.6)], 6.45, 'roof'); flat_roof(s, [(-421, -10), (-345.2, -9.4), (-291.1, -8.8), (-291.1, -6.2), (-265, -6.2), (-265, -7.9), (-226.3, -7.2), (-226.3, 42.9), (-264.6, 42.9), (-264.6, 47), (-345.2, 47), (-345.2, 51), (-421, 50.8)], 7.05, 'roof'); flat_roof(s, [(-454.1, 19.9), (-432.3, 19.9), (-432.3, 35.9), (-421, 35.9), (-421, 50.8), (-440.6, 50.7), (-440.6, 35), (-454.1, 35)], 3.9, 'roof')
    v = edge(s, (-226.3, -7.2), (-226.3, 50), 80); v.face(0, 57, 6.4, 7.4, 0, OB, **K)
    for i in range(7): x, y = -20+i*11, 20+(i % 3)*9; F.box(s, x, x+5.5, y, y+2.2, 5.75, 6.5, 'steel', 'steel', 400+10*i)
    for i in range(8): x = -215-i*24; F.box(s, x, x+12, 12+(i % 2)*14, 17+(i % 2)*14, 7., 9.2, OB, 'roof', 500+10*i)
    F.units(s, [(30, 8, 3, 2, 1.5), (62, 6, 2.6, 2, 1.3), (-14, 14, 3, 2, 1.5), (-55, 20, 3, 2, 1.4), (-70, 34, 2, 2, 1.2)], 5.8)



MID = -185.                                                                  # the works are 530 m long: the model hangs from its middle, so no corner is more than 400 m from the anchor


def centred(s):
    build(s); s.P = [p-[MID, 0, 0] for p in s.P]
    for q in s.signs: q['at'] = q['at']-[MID, 0, 0]


shift = lambda r: [(x-MID, y) for x, y in r]

SITE = dict(id='osm-way-717599072', also=['msft-global-36b83487ae85695258f8'], clear=[[(83.9, -7), (98, -7), (98, 9), (83.9, 9)], [(-33, -6.5), (84, -6.5), (84, -.3), (-33, -.3)]], name='The Cannery', origin=AT(MID, 0), deg=DEG, base=BASE, build=centred, seed=1904, forecourt=[(-34, 3.6), (-34, -7), (97, -7), (97, 9.9), (83.9, 9.9), (83.9, -.1), (11, -.1), (11, 8.9), (0, 8.9), (0, 3.6)],
            solids=[(6.5, [(54, 0), (83.8, 0), (83.8, 10), (66.1, 10), (66.1, 51.1), (54, 51.1)]), (6.1, [(11, 0), (54, 0), (54, 51.1), (11, 51.1)]), (6.1, [(0, 9), (11, 9), (11, 51.1), (0, 51.1)]), (45, [(2.6, .8), (7.4, .8), (7.4, 5.6), (2.6, 5.6)]), (6.1, [(-32.7, 3.7), (0, 3.7), (0, 51.2), (-32.7, 51.2)]), (5.7, [(-40.3, -4), (-32.7, -4), (-32.7, 51.2), (-40.3, 51.2)]), (5.5, [(-81, -5), (-40.3, -5), (-40.3, 51.4), (-81, 51.4)]), (10.2, [(-135, -2), (-81, -2), (-81, 51.4), (-135, 51.4)]),
                    (8, [(-81, -11.8), (-68.4, -11.8), (-68.4, -7.4), (-81, -7.4)]), (6.8, [(-226.3, -7), (-135, -6.3), (-135, 51), (-226.3, 50.6)]), (7.4, [(-421, -10), (-226.3, -7.2), (-226.3, 42.9), (-421, 50.8)]), (4.2, [(-454.1, 19.9), (-421, 19.9), (-421, 50.7), (-454.1, 35)])])

SITE.update(forecourt=shift(SITE['forecourt']), clear=[shift(c) for c in SITE['clear']], solids=[(t, shift(r)) for t, r in SITE['solids']])
