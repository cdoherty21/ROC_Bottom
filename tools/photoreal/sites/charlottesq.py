"""Charlotte Square, 50 Charlotte Street (2016, SWBR): 72 apartments in grey and red set back on a long limestone street floor with a terrace on top.

Outline: OSM way 450923779 (ODbL). Height: USGS LiDAR. The Charlotte Street front and the east end by the plaza were read by eye off photographs by the owners, the architects and the Rochester Business Journal, three of them from the air; no photo pixels are used.
The alley side is simplified from one of them; the west end is an estimate.
Building frame: origin at the west end of the Charlotte Street front, x east along it, y toward the alley, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut
from flats import window, rail, seams, lap, canopy

P = [(-206.051, 591.815), (-115.531, 551.375), (-98.878, 588.399), (-189.398, 628.838)]; O = local(P, P[0], P[1]); BASE = 7.95
LS, SM, GY, WH, RD, SE, WD, PG, FR, RL, SL, MT, BD, LN, PV = ('charlottesq_'+n for n in ('stone', 'smooth', 'grey', 'white', 'red', 'seam', 'wood', 'pergola', 'frame', 'rail', 'slab', 'canopy', 'board', 'line', 'solar'))
TINT = {LS: 'b3a283', SM: 'b8ab90', GY: '9b9c9c', WH: 'a7a59c', RD: '803a32', SE: '6f7071', WD: '5a4130', PG: '6a5440', FR: '2c2f32', RL: '55585b', SL: '92918b', MT: '3c464d', BD: '3f5763', LN: '94928a', PV: '1b2740'}
PAINT = {LS: ('rockface', [1.38, 1.24, 1.0], .9, .45), SM: ('pale', [1.13, 1.03, .82], .88, .45)}
ROUGH = {GY: .6, WH: .7, RD: .6, WD: .75, PG: .85, FR: .4, RL: .5, SL: .7, MT: .5, BD: .5, PV: .25}
L, D = O[1][0], math.dist(P[1], P[2]); G = -.6; ZP, T0 = 4.55, 3.95; F = (4.05, 7.5, 10.75); H = 14.4; YF, YB, YN, XE = 3.4, 5.8, D-3., 94.


def at(s, y, seed): return edge(s, (0, y), (L, y), seed)


def panel(w, a, b, wins, mat=GY, z0=T0, z1=H, fl=F, siding=False):
    ops = [(c-h/2, c+h/2, z+.85, z+2.45) for c, h in wins for z in fl]; k = max(1, round((b-a)/1.6))
    if siding: lap(w, a, b, z0, z1, ops, mat, LN)
    else: cut(w, a, b, z0, z1, ops, mat, .12); seams(w, a, b, z0, z1, SE, [a+(b-a)*i/k for i in range(1, k)], ())
    [window(w, *o, FR, -.1, 2 if o[1]-o[0] > 1.1 else 1, .5) for o in ops]


def portal(s, a, b, bays=1, side=None):
    """Red frame three storeys high with balconies inside."""
    f = side or at(s, YF, 7); dp = -(YB-YF); t = .85; X = [a+t+(b-a-2*t-(bays-1)*.25)/bays*i+.25*i for i in range(bays)]; wd = (b-a-2*t-(bays-1)*.25)/bays
    for p, q in ((a, a+t), (b-t, b)): f.box(p, q, T0, H, dp, 0, RD, 'flr', **Q); seams(f, p, q, T0, H, SE, (), [F[1], F[2]])
    f.box(a, b, H-1., H, dp, 0, RD, 'fb', **K); f.box(a-.04, b+.04, H, H+.12, dp, .06, SE, 'flrt', **K); [f.box(x-.25, x, T0, H-1, dp, -.1, GY, 'flr', **K) for x in X[1:]]
    for x in X:
        ops = [(x+.25, x+1.25, z+.75, z+2.4) for z in F]+[(x+wd-2.0, x+wd-.25, z+.12, z+2.4) for z in F]; cut(f, x, x+wd, T0, H-1, ops, WH, .1, dp); [window(f, *o, FR, dp-.08, 1 if i < 3 else 2) for i, o in enumerate(ops)]
        for z in F[1:]: f.box(x, x+wd, z-.26, z+.03, dp, -.05, SL, 'fltrb', **K); rail(f, x+.02, x+wd-.02, z+.03, 0, -.08, RL, RL, 1.05, .15, False)


def podium(s):
    w = edge(s, O[0], O[1], 1); X = [2.+i*5.45 for i in range(19)]; E0, E1 = 51.05, 62.
    ops = [(x+.55, x+3.35, .75, 3.15) for x in X[:-1] if not E0-4 < x < E1-.4]; X = [x for x in X if x < E0-4 or x >= E1-.45]
    cut(w, 0, E0, G, ZP-.25, [o for o in ops if o[0] < E0], LS, .25); cut(w, E1, L, G, ZP-.25, [o for o in ops if o[0] > E1], LS, .25); w.box(0, L, G, .5, 0, .07, SM, 'flrt', **K)
    for o in ops: lights(w, *o, -.15, FR, FR, 2, None, 3., .07); canopy(w, o[0]-.15, o[1]+.15, 3.4, .85, MT, .08, False)
    for x in X: w.box(x-.95, x-.1, G, ZP+.15, 0, .28, SM, 'flr', **Q); w.box(x-1.05, x, ZP+.1, ZP+.28, -.3, .36, SM, 'flrtb', **K); w.box(x-.62, x-.42, 3.5, 3.85, .28, .45, FR, 'flrtb', dens=.15)
    w.box(0, E0, ZP-.27, ZP-.08, -.35, .1, SM, 'flrtb', **K); w.box(E1, L, ZP-.27, ZP-.08, -.35, .1, SM, 'flrtb', **K)
    # entrance in old boards under a taller stone front
    w.box(E0, E1, 3.35, 5.0, -.4, .3, SM, 'flrtb', **Q); w.box(E0, E0+.8, G, 3.35, -.4, .3, SM, 'flr', **Q); w.box(E1-.5, E1, G, 3.35, -.4, .3, SM, 'flr', **Q); a, b = E0+.8, E1-.5; cut(w, a, b, G, 3.35, [(a+.8, a+3.7, .85, 2.9), (a+5.2, b-1., .02, 3.05)], WD, .5, .1); lights(w, a+.8, a+3.7, .85, 2.9, -.05, FR, FR, 1, None, 3., .08); lights(w, a+5.2, b-1., .03, 3.05, -.5, FR, FR, 3, .78, 3., .1)
    [w.box(a, b, z, z+.012, .1, .108, PG, 'f', dens=.1) for z in np.arange(3.08, 3.34, .14)]; w.box(E1-4.4, E1-.2, 3.75, 4.95, .3, .42, BD, 'flrtb', **K); w.sign('name', E1-2.3, 4.55, .44, 3.7, .36); w.sign('sub', E1-2.3, 4.05, .44, 3., .2)
    # terrace and its railing
    s.quad([(0, 0, T0), (L, 0, T0), (L, YB, T0), (0, YB, T0)], SL, dens=.2); s.quad([(XE-.5, YB, T0), (L, YB, T0), (L, 22, T0), (XE-.5, 22, T0)], SL, dens=.2)
    for a, b in ((.1, E0-.1), (E1+.1, L-.1)): rail(w, a, b, ZP-.08, 0, -.12, RL, RL, .62, .2, False)
    e = edge(s, (L, 0), (L, D), 3); eo = [(1.2, 3.9, .75, 3.15), (5.2, 7.9, .75, 3.15), (9.4, 12.4, .75, 3.15), (13.6, 15.6, .05, 3.15), (17., 19.2, .75, 3.15)]; cut(e, 0, 21.5, G, ZP-.25, eo, LS, .25); e.box(0, 21.5, G, .5, 0, .07, SM, 'flrt', **K)
    for i, o in enumerate(eo): lights(e, *o, -.15, FR, FR, 2, .75 if i == 3 else None, 3., .08); canopy(e, o[0]-.15, o[1]+.15, 3.4, .9, MT, .08, False)
    [e.box(y-.45, y+.45, G, ZP+(.15 if y < 12 else 1.9), 0, .28, SM, 'flr', **Q) for y in (4.55, 8.65, 13., 16.3, 20.3)]; [e.box(y-.52, y+.52, ZP+(.1 if y < 12 else 1.85), ZP+(.28 if y < 12 else 2.05), -.3, .36, SM, 'flrtb', **K) for y in (4.55, 8.65, 13., 16.3, 20.3)]; e.box(0, 21.5, ZP-.27, ZP-.08, -.35, .1, SM, 'flrtb', **K); rail(e, .1, 21.3, ZP-.08, 0, -.12, RL, RL, .62, .2, False)
    # pergolas
    for x0, x1, y0, y1 in ((E0+.4, E1-1.2, .8, 4.6), (XE+.4, L-.2, 13.6, 20.6)):
        [sc_post(s, x, y, T0, 6.75) for x in (x0, (x0+x1)/2, x1) for y in (y0, y1)]; zz = 6.75
        for y in (y0, y1): v = edge(s, (x0-.4, y), (x1+.4, y), 9); v.box(0, x1-x0+.8, zz, zz+.24, -.07, .07, PG, 'flrtb', **K); u = edge(s, (x1+.4, y), (x0-.4, y), 9); u.face(0, x1-x0+.8, zz, zz+.24, .07, PG, **K)
        for i in range(int((x1-x0)/.5)+1): x = x0+i*.5; v = edge(s, (x, y0-.6), (x, y1+.6), 9); v.box(0, y1-y0+1.2, zz+.24, zz+.4, -.03, .03, PG, 'flrtb', **K); u = edge(s, (x, y1+.6), (x, y0-.6), 9); u.face(0, y1-y0+1.2, zz+.24, zz+.4, .03, PG, **K)


def sc_post(s, x, y, z0, z1, t=.11):
    q = [(x-t, y-t), (x+t, y-t), (x+t, y+t), (x-t, y+t)]; [edge(s, q[i], q[(i+1) % 4], 9).face(0, 2*t, z0, z1, 0, PG, **K) for i in range(4)]


def upper(s):
    f, r = at(s, YF, 5), at(s, YB, 6); R_ = [(13.5, 18.5), (22., 27.), (30.5, 35.5), (41., 46.), (49., 54.), (64.5, 70.)]
    panel(f, 1.5, 13.5, [(3.4, .7), (6.6, 1.4), (10.6, 1.4)]); f.side(1.5, T0, H, -(YN-YF), 0, GY, False, **Q); [portal(s, a, b) for a, b in R_]; portal(s, 70.6, 80.4, 2)
    for a, b, ws, m in ((18.5, 22., [(20.2, 1.4)], WH), (27., 30.5, [(28.8, 1.4)], WH), (35.5, 41., [(38.2, 1.5)], GY), (46., 49., [(47.5, .8)], GY), (54., 64.5, [(56.4, 1.6), (59.4, .8), (62., 1.6)], WH), (70., 70.6, [], GY)): panel(r, a, b, ws, m, siding=m == WH and bool(ws))
    [r.box(a, b, H-.35, H, -.3, .1, SE, 'flrtb', **K) for a, b in ((18.5, 22.), (27., 30.5), (35.5, 41.), (46., 49.), (54., 64.5))]
    panel(f, 80.4, 90.4, [(82., .7), (84.4, 1.1), (86.6, 1.1), (89., .7)]); panel(f, 90.4, XE, [(91.5, 1.4)]); f.side(80.4, T0, H, -(YB-YF), 0, GY, False, **Q); f.box(80.4, XE+.0, H, H+.14, -.3, .06, SE, 'flrtb', **K); f.box(1.5, 13.5, H, H+.14, -.3, .06, SE, 'flrtb', **K)
    # east end: corner balcony, red wall under a grey band, stair tower, tall red frame
    e = edge(s, (XE, YF), (XE, D), 11); y = lambda v: v-YF; dp = -2.4
    for i, z in enumerate(F): e.face(0, 3.2, z, z+3.25, dp, RD, **Q); e.side(3.2, z, z+3.25, dp, 0, RD, False, **Q); lights(e, .7, 2.9, z+.1, z+2.4, dp+.1, FR, FR, 2, None, 3., .08); i and (e.box(0, 3.2, z-.35, z+.03, dp, .35, SL, 'fltrb', **K), rail(e, .03, 3.17, z+.03, 0, .32, RL, RL, 1.05, .15))
    e.flat(0, 3.2, H-1.1, dp, 0, WD, False, **K); e.box(0, y(22.), H-1.1, H, dp, .12, GY, 'fb', **K); e.face(0, 3.2, H-1.1, H, .12, GY, **K); e.box(0, y(22.), H, H+.14, -.3, .18, SE, 'flrtb', **K)
    ops = [(c-h/2, c+h/2, z+.85, z+2.45) for c, h in ((4.6, .7), (6.6, 1.3), (11.2, 1.3), (14.4, 1.7), (16.2, .7), (17.8, 1.)) for z in F]; cut(e, 3.2, y(22.), T0, H-1.1, ops, RD, .12); [window(e, *o, FR, -.1, 2 if o[1]-o[0] > 1.1 else 1, .5) for o in ops]; seams(e, 3.2, y(22.), T0, H-1.1, SE, [3.2+i*1.7 for i in range(1, 9)], [F[1], F[2]])
    q = [(XE, 21.5), (L, 21.5), (L, 28.5), (XE, 28.5)]
    for i in range(3): w = edge(s, q[i], q[i+1], 15); l = math.dist(q[i], q[i+1]); o = [(l*.62, l*.62+1.5, z, z+.55) for z in (3.2, 6.4, 9.6, 12.)] if i < 2 else []; o += [(.6, 1.7, .03, 2.4)] if i == 0 else []; cut(w, 0, l, G, H+.5, o, GY, .12); [window(w, *k, FR, -.1, 1) for k in o]; seams(w, 0, l, G, H+.5, SE, [l/3, 2*l/3], [3., 6., 9., 12.]); w.box(0, l, H+.5, H+.62, -.3, .06, SE, 'flrtb', **K)
    flat_roof(s, q, H+.5); XR = 97.; g = edge(s, (XR, 28.5), (XR, D), 17); a, b, dq = 0, 8.6, -2.6; g.box(a, b, G, 3.95, dq, 0, RD, 'flrt', **Q); m = [a+.9, (a+b)/2]; wd = (b-a-1.8-.2)/2
    for p, r_ in ((a, a+.9), (b-.9, b)): g.box(p, r_, 3.95, H, dq, 0, RD, 'flr', **Q)
    g.box(a, b, H-1.1, H, dq, 0, RD, 'fb', **K); g.box(a, b, H, H+.12, dq, .06, SE, 'flrt', **K); g.box(m[1]-.1, m[1]+.1, 3.95, H-1.1, dq, -.1, SL, 'flr', **K)
    for x in (a+.9, m[1]+.1):
        o = [(x+.3, x+1.2, z+.75, z+2.4) for z in F]+[(x+wd-1.7, x+wd-.2, z+.1, z+2.4) for z in F]; cut(g, x, x+wd, 3.95, H-1.1, o, WH, .1, dq); [window(g, *k, FR, dq-.08, 1) for k in o]
        for z in F: z > 4.5 and g.box(x, x+wd, z-.26, z+.03, dq, -.05, SL, 'fltrb', **K); rail(g, x+.02, x+wd-.02, z+.03, 0, -.08, RL, RL, 1.05, .15, False)
    g.face(b, D-28.5, G, H, -.02, WH, **Q)
    # alley side: stone street floor, white and grey walls with red frames
    n = edge(s, (XR, D), (0, D), 21); no = [(3.+i*5.4, 5.6+i*5.4, .9, 2.9) for i in range(17)]; cut(n, 0, XR, G, 4.2, no, SM, .2); [window(n, *o, FR, -.15, 3) for o in no]; n.box(0, XR, 4.1, 4.3, -.3, .08, SM, 'flrtb', **K); s.quad([(0, YN, T0), (L-2, YN, T0), (L-2, D, T0), (0, D, T0)], SL, dens=.2)
    b_ = edge(s, (XR, YN), (0, YN), 22); RR = [(16.+i*10.8, 21.4+i*10.8) for i in range(6)]; u = 0
    cut(n, 0, 11., 4.2, H, [(c-.7, c+.7, z+.85, z+2.45) for c in (2.2, 5.6, 9.) for z in F], WH, .12); [window(n, c-.7, c+.7, z+.85, z+2.45, FR, -.1, 2, .5) for c in (2.2, 5.6, 9.) for z in F]; n.side(11., 4.2, H, -3., 0, WH, True, **K); u = 11.
    for p, q_ in RR:
        panel(b_, u, p, [((u+p)/2, 1.5)] if p-u > 2 else [], GY); b_.box(p, p+.8, T0, H, 0, 2., RD, 'flr', **Q); b_.box(q_-.8, q_, T0, H, 0, 2., RD, 'flr', **Q); b_.box(p, q_, H-1., H, 0, 2., RD, 'flrtb', **K); o = [(p+1., p+1.9, z+.75, z+2.4) for z in F]+[(q_-2.8, q_-1., z+.12, z+2.4) for z in F]; cut(b_, p+.8, q_-.8, T0, H-1, o, WH, .1); [window(b_, *k, FR, -.08, 1) for k in o]; u = q_
        for z in F[1:]: b_.box(p+.8, q_-.8, z-.26, z+.03, 0, 1.9, SL, 'fltrb', **K); rail(b_, p+.85, q_-.85, z+.03, 0, 1.85, RL, RL, 1.05, .2, False)
    panel(b_, u, XR-1.5, [(u+2.+i*3.2, 1.4) for i in range(int((XR-1.5-u)//3.2))], GY)
    w = edge(s, (1.5, YN), (1.5, YF), 24); panel(w, 0, YN-YF, [(3.+i*4.7, 1.4) for i in range(7)]); w0 = edge(s, O[3], O[0], 25); w0.face(0, D, G, 4.3, 0, SM, **Q); w0.box(0, D, 4.25, 4.5, -.3, .08, SM, 'flrtb', **K)


def build(s):
    podium(s); upper(s); flat_roof(s, [(1.5, YB), (XE, YB), (XE, D-3), (1.5, D-3)], H-.1); [flat_roof(s, [(a, YF), (b, YF), (b, YB), (a, YB)], H-.1) for a, b in ((1.5, 13.5), (80.4, XE))]; flat_roof(s, [(XE-2, 28.5), (97., 28.5), (97., D), (86., D), (86., D-3.1)], H-.1)
    planting(s)


def planting(s):
    """Terrace trees and tables, and the beds, low walls and lamps of the plaza, after the owners' photograph. The plaza's wheat sculpture is an artist's work and is left out; bed outlines are estimates."""
    import streetlife as sl, terrain
    from village import frame_of
    W = frame_of(P[0], P[1])[1]; g = lambda x, y: terrain.height(*W(x, y))-BASE
    for i in range(7): sl.conifer(s, XE+1.4, 7.6+i*.8, T0+.02, 'concrete', sl.GREEN, 60+i, 1.35, .3)
    for i in range(6): sl.conifer(s, 73.+i*.9, 1.1, T0+.02, 'concrete', sl.GREEN, 80+i, 1.2, .28)
    for x, y, u in ((L-1.9, 4.2, None), (L-2.2, 9.6, 'cream'), (87.5, 1.9, None), (21.5, 1.7, 'conered'), (43.5, 1.7, None)): sl.table(s, x, y, T0+.02, .8, .8, 'black', 4); u and sl.umbrella(s, x, y, T0+.02, 1.2, u)
    # plaza: dark seat walls, a long bed of lavender and grass along the curb, lamps
    for a, b, c, d in ((L+1.6, L+10.5, 1.2, 1.65), (L+1.6, L+13., 21.6, 22.)): z = g((a+b)/2, c); sl.slab(s, a, b, c, d, z-.4, z+.5, 'aggr')
    k = 0
    for i in range(24):
        x = L-1.+i*.82; y = -2.3-.1*i*.2; k += 1; z = g(x, y); (sl.grass(s, x, y, z, 1.15, 200+k) if i % 4 == 1 else sl.bush(s, x, y, z-.05, .5, .5, sl.GREEN, 200+k, 46, 'lavender'))
    for i in range(9): x = L+1.2+i*1.05; z = g(x, .6); sl.grass(s, x, .55, z, 1.2, 300+i)
    for i in range(7): x = L+2.6+i*1.5; z = g(x, 21.); sl.grass(s, x, 21., z, 1.2, 330+i)
    for x, y in ((L+8.6, -1.2), (L+9.5, 13.)): sl.post(s, x, y, g(x, y), 5.2)
    for x, y, a in ((L+6.2, 4.8, 180), (L+6.2, 16.5, 0)): sl.bench(s, x, y, g(x, y)+.03, a, 'woodslat', 'black')


SITE = dict(id='osm-way-450923779', name='Charlotte Square, 50 Charlotte Street', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=50, solids=[(H, O)])
