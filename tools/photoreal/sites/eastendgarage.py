"""East End Garage, 475 East Main Street (1983, south addition 1991): concrete parking decks with a tall glass lobby on Main Street and two Scio Street entrances under blue steel trusses.

Outline: OSM relation 17356322 (ODbL). Heights: USGS LiDAR (deck 12.1 m, stair heads 15.1 m above Main Street). Main Street front, both Scio Street entrances and the glass stair are read by eye off three
photographs (University of Rochester campus history, RochesterFirst, Foursquare on Apple Maps); the roof deck off the State's aerial photograph. No photo pixels are used.
Which stair head goes with which entrance, the Swan Street side and the south end are estimates. The leaf strips are our own simple leaves; the bird tiles, the city seal and the sidewalk
paintings are left out because they are somebody's artwork or mark. Building frame: origin at the south-east corner, x north along Scio Street, y into the block, z from the sidewalk."""
import math
import numpy as np
import scene as sc
import streetlife as sl
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import Q, over
from fitzhugh import flat_roof
from village import lights, frame_of, cut, door

P = [(-315.369, 437.342), (-288.252, 508.88), (-244.672, 619.438), (-258.264, 624.64), (-259.671, 628.597), (-320.308, 612.127), (-319.435, 608.798), (-322.104, 608.025), (-331.868, 582.682), (-301.61, 571.393), (-307.308, 556.44), (-312.862, 541.883), (-320.766, 521.14), (-335.867, 481.189), (-363.128, 491.496), (-365.995, 483.57), (-374.96, 458.792)]
O = local(P, P[0], P[1]); BASE = 9.85
C, CL, CS, CN, DK, BL, TL, TG, NV, YL, LN, GR, BX = ('eastendgarage_'+n for n in ('concrete', 'panel', 'deck', 'deckold', 'dark', 'blue', 'leaf', 'frame', 'letters', 'yellow', 'line', 'green', 'boxes'))
TINT = {C: '98917f', CL: 'a69e8e', CS: '9d9684', CN: '6f7981', DK: '17181a', BL: '1f479c', TL: '1f8790', TG: '3f5f60', NV: '26336f', YL: 'b88a16', LN: 'b9b8ae', GR: '2a9a4c', BX: '24407c'}
PAINT = {C: ('pale', [.80, .765, .69], .92, 1), CL: ('pale', [.92, .87, .79], .9, 1), CS: ('pale', [.83, .795, .70], .95, .45), CN: ('pale', [.55, .60, .64], .95, .45)}
ROUGH = {DK: .9, BL: .45, TL: .5, TG: .45, YL: .5, LN: .8}
G = -.8; F = (3.35, 6.25, 9.15, 12.05); TOP = 13.05; DP = 6.5; LQ = dict(dens=.25)


def back(w, a, b, z0, z1, d, mat):
    """Inner side of a parapet."""
    p, q = w.pt(b, 0, d), w.pt(a, 0, d); edge(w.s, tuple(p[:2]), tuple(q[:2])).face(0, b-a, z0, z1, 0, mat, **LQ)


def rails(w, a, b, z, post=2.4):
    """Parapet of a deck: beam, low curb, posts and a concrete top rail with slots between."""
    w.box(a, b, z-.75, z+.12, -.35, 0, C, 'fb', **K); w.flat(a, b, z+.12, -.35, 0, C, True, **LQ); w.box(a, b, z+.72, z+1.0, -.3, 0, C, 'ftb', **K); back(w, a, b, z+.72, z+1., -.3, C)
    n = max(1, round((b-a)/post)); [w.box(a+(b-a)*i/n-.13, a+(b-a)*i/n+.13, z+.12, z+.72, -.28, -.02, C, 'flr', **LQ) for i in range(n+1)]


def decks(w, a, b, dp=DP, ground='wall', cols=8.6, lamps=True):
    """Open parking bays from the sidewalk to the roof parapet."""
    n = max(1, round((b-a)/cols)); X = [a+(b-a)*i/n for i in range(n+1)]
    for k, z in enumerate(F):
        rails(w, a, b, z)
        if k < 3: w.flat(a, b, z, -dp, -.3, CS, True, **LQ); w.face(a, b, z, F[k+1]-.3, -dp, DK, **LQ); w.flat(a, b, F[k+1]-.3, -dp, -.3, C, False, **LQ); w.side(a, z, F[k+1]-.3, -dp, -.3, C, True, **LQ); w.side(b, z, F[k+1]-.3, -dp, -.3, C, False, **LQ)
        if k < 3 and lamps: [w.box(u-.8, u+.8, F[k+1]-.42, F[k+1]-.34, -3.2, -3.0, YL, 'fb', **LQ) for u in [(p+q)/2 for p, q in zip(X, X[1:])][::2]]
    for u in X: l, r = max(a, u-.36), min(b, u+.36); w.box(l, r, G, F[3]+.1, -.4, .22, C, 'flrt', **K); w.box(l, r, 0, F[3]-.3, -dp+.3, -dp+.8, C, 'flr', **LQ)
    if ground == 'wall':                                                          # low wall, openings closed with blue bars
        for p, q in zip(X, X[1:]):
            p, q = p+.36, q-.36; m = (p+q)/2; w.box(p, q, G, .75, -.3, 0, C, 'ft', **K); w.box(m-.25, m+.25, .75, F[0]-.75, -.3, 0, C, 'flr', **K); w.face(p, q, G, F[0], -1.4, DK, **LQ); w.side(p, G, F[0], -1.4, 0, C, True, **LQ); w.side(q, G, F[0], -1.4, 0, C, False, **LQ); w.flat(p, q, F[0]-.3, -1.4, 0, C, False, **LQ); w.flat(p, q, .6, -1.4, -.3, C, True, **LQ)
            for l, r in ((p, m-.25), (m+.25, q)): k = max(2, int((r-l)/.24)); [w.box(l+(r-l)*i/k-.014, l+(r-l)*i/k+.014, .75, F[0]-.75, -.17, -.14, BL, 'flr', **LQ) for i in range(1, k)]; w.box(l, r, 1.75, 1.8, -.18, -.13, BL, 'ftb', **LQ)
    else: w.face(a, b, G, F[0]-.3, -dp, DK, **LQ); [w.side(u, G, F[0], -dp, 0, C, r, **LQ) for u, r in ((a, True), (b, False))]; w.flat(a, b, F[0]-.35, -dp, -.3, C, False, **LQ); w.flat(a, b, .02, -dp, .2, CS, True, **LQ)


def leafstrip(w, u, z0, z1, upright=True):
    """Pairs of simple pointed leaves along a stem."""
    s = w.s; n = int((z1-z0)/.27); d = .05; T = lambda t, o: w.pt(u+o, z0+t, d) if upright else w.pt(z0+t, u+o, d)
    for i in range(n):
        t = .1+i*.27
        for g in (-1, 1): q = [T(t, g*.03), T(t+.05, g*.24), T(t+.3, g*.33), T(t+.22, g*.1)]; q = q if np.dot(np.cross(q[1]-q[0], q[2]-q[0]), w.n) > 0 else q[::-1]; s.quad(q, TL, **LQ)
    if upright: w.box(u-.025, u+.025, z0, z1, .02, .06, TL, 'flr', **LQ)
    else: w.box(z0, z1, u-.025, u+.025, .02, .06, TL, 'ftb', **LQ)


def holed(w, a, b, z0, z1, c, z, r, mat, dep):
    """Wall panel with a round opening."""
    n = 32; s = w.s; w.face(a, c-r, z0, z1, 0, mat, **K); w.face(c+r, b, z0, z1, 0, mat, **K)
    for g in (1, -1):
        A = [(c-r*math.cos(math.pi*i/(n//2)), z+g*r*math.sin(math.pi*i/(n//2))) for i in range(n//2+1)]
        for (u0, y0), (u1, y1) in zip(A, A[1:]):
            q = [(u0, y0), (u1, y1), (u1, z1), (u0, z1)] if g > 0 else [(u0, z0), (u1, z0), (u1, y1), (u0, y0)]; s.quad([w.pt(*p, 0) for p in q], mat, uv=q, **K); q = [w.pt(u0, y0, -dep), w.pt(u1, y1, -dep), w.pt(u1, y1, 0), w.pt(u0, y0, 0)]; s.quad(q if g > 0 else q[::-1], mat, **LQ)


def truss(w, a, b, z, out=1.9):
    """Blue steel truss canopy hung over the entrance panels."""
    s = w.s; e = z+.5; A = [w.pt(u, z, .15) for u in (a, b)]; B = [w.pt(u, e, out) for u in (a, b)]
    for p, q in ((A, .07), (B, .1)): tube(s, p, q, BL, 6)
    tube(s, [w.pt(a, e-.42, out-.25), w.pt(b, e-.42, out-.25)], .06, BL, 6); n = max(4, round((b-a)/1.35)); X = [a+(b-a)*i/n for i in range(n+1)]
    for i, u in enumerate(X):
        tube(s, [w.pt(u, z, .15), w.pt(u, e, out)], .045, BL, 5)
        if i < n: v = X[i+1]; tube(s, [w.pt(u, z, .15) if i % 2 else w.pt(u, e, out), w.pt(v, e, out) if i % 2 else w.pt(v, z, .15)], .035, BL, 5); tube(s, [w.pt(u, e, out) if i % 2 else w.pt(u, e-.42, out-.25), w.pt(v, e-.42, out-.25) if i % 2 else w.pt(v, e, out)], .03, BL, 5)
    return [(u, z) for u in X]


def entrance(w, a, widths, which):
    """Scio Street entrance: drive lanes under a wide band with the name, then tall panels with a round window; widths of the panels from left to right."""
    b = a+sum(widths); s = w.s; Z1 = 3.35; Z2 = 4.35; ZT = 10.4; X = [a]; [X.append(X[-1]+v) for v in widths]
    w.box(a, b, Z1-.55, Z2, -.5, .12, C, 'fb', **K); w.flat(a, b, Z2, 0, .12, C, True, **LQ); big = max(range(len(widths)), key=lambda i: widths[i] if i != 0 or len(widths) == 2 else 0); rnd = 1 if len(widths) == 3 else 0
    for i, (p, q) in enumerate(zip(X, X[1:])):
        c = (p+q)/2
        if i == rnd:
            holed(w, p, q, Z2, ZT, c, 7.35, 2.05, CL, .45); w.face(c-3.2, c+3.2, 3.6, 11., -1.2, DK, **LQ); w.box(c-2.1, c+2.1, 6.75, 8., -.95, -.7, C, 'ftb', **K)
            if len(widths) == 3: w.box(c-.4, c+.4, 5.2, 9.5, -.72, -.55, C, 'flr', **K)
        else: w.face(p, q, Z2, ZT, 0, CL, **K); w.box(p, q, 7.55, 7.58, 0, .004, DK, 'f', **LQ); [w.box(u-.012, u+.012, Z2, ZT, 0, .004, DK, 'f', **LQ) for u in np.arange(p+2.6, q-.8, 2.6)]
    for u in X: w.box(max(a, u-.36), min(b, u+.36), Z2, ZT, 0, .16, CL, 'flrt', **K); v = min(max(u, a+.36), b-.36); leafstrip(edge(s, tuple(w.pt(a, 0, .15)[:2]), tuple(w.pt(b, 0, .15)[:2])), v-a, 4.7, 9.6)
    w.box(a, b, ZT-.05, F[3]-.7, -.35, 0, C, 'ft', **K); rails(w, a, b, F[3]); w.box(a, b, ZT-.05, ZT+.06, -.35, .18, C, 'ftb', **LQ); T = truss(w, a-.1, b+.1, ZT+.1); [tube(s, [w.pt(u, 9.75, .3), w.pt(u, ZT+.55, 1.8)], .04, BL, 5) for u in X]
    lt = edge(s, tuple(w.pt(a, 0, .12)[:2]), tuple(w.pt(b, 0, .12)[:2])); t = b-a; m = t*.42 if len(widths) == 3 else t*.36; w.sign('name', a+m, 3.82, .17, 6.2, .62); leafstrip(lt, 3.82, m-3.3-1.9, m-3.3, False) if m > 5.4 else leafstrip(lt, 3.82, .2, m-3.25, False); leafstrip(lt, 3.82, m+3.3, m+6.6, False); w.sign(which, b-1.5, 3.62, .17, 2.3, .26)
    # drive lanes: ceiling, back, islands with bollards, gates, cones, height bars and lane lights
    w.face(a, b, G, 3.3, -11., DK, **LQ); w.flat(a, b, 2.95, -11., -.5, C, False, **LQ); w.flat(a, b, .02, -11., .3, CS, True, **LQ); [w.side(u, G, 2.95, -11., 0, C, r, **LQ) for u, r in ((a+.45, True), (b-.45, False))]; [w.box(u, u+.45, G, Z1-.5, -.5, .12, C, 'flr', **K) for u in (a, b-.45)]
    n = 2 if t < 17 else 3; I = [a+t*(i+1)/(n+1) for i in range(n)]
    for i, u in enumerate(I):
        w.box(u-.55, u+.55, .02, .2, -6., -.6, CL, 'flrt', **LQ); [sl.bollard(s, *w.pt(u+g*.35, 0, d)[:2], .18, YL) for g in (-1, 1) for d in (-.95, -3.9)]; p = w.pt(u, 0, -2.3); sl.slab(s, p[0]-.22, p[0]+.22, p[1]-.25, p[1]+.25, .2, 1.45, LN); tube(s, [w.pt(u+.2, 1.05, -2.9), w.pt(u+2.6, 1.05, -2.9)], .035, LN, 5)
        sl.cone(s, *w.pt(u-.1, 0, -.1)[:2], .02) if i < 2 else None
        w.box(u-2.4, u-2.1, 2.98, 3.2, -.5, .02, DK, 'ftb', **LQ); [w.box(u-2.4+k*.17, u-2.4+k*.17+.1, 3.02, 3.14, .02, .03, GR, 'f', **LQ) for k in (0, 1)]
    for p, q in zip([a+.6]+I, I+[b-.6]): tube(s, [w.pt(p+.5, 2.42, -.75), w.pt(q-.5, 2.42, -.75)], .09, YL, 6)
    w.box(b+.0, b+.72, .75, 2.75, .13, .17, LN, 'flrtb', **LQ); w.box(b+.0, b+.72, 2.2, 2.75, .17, .175, BL, 'f', **LQ); w.sign('park', b+.36, 2.48, .19, .6, .16); w.sign('rates', b+.36, 1.9, .19, .6, .13)


def stair(w, a, b, top=15.1, dp=4.6):
    """Glass stair: four big grids between concrete bands, a door at the sidewalk."""
    w.box(a, a+.5, G, top, -dp, .3, C, 'flr', **K); w.box(b-.5, b, G, top, -dp, .3, C, 'flr', **K); z = 3.35; E = [3.35, 6.25, 9.15, 12.05, top]
    for z0, z1 in zip(E, E[1:]): w.box(a+.5, b-.5, z0-.35, z0+.35, -.3, .12, C, 'ftb', **K); lights(w, a+.5, b-.5, z0+.35, z1-.35, .0, TG, TG, 4, .5, 2., .06)
    w.box(a+.5, b-.5, top-.4, top, -.3, .12, C, 'fb', **K); cut(w, a+.5, b-.5, G, 3., [(a+1., a+1.95, .05, 2.2), (a+2.5, b-1., 1.1, 2.3)], C, .3); door(w, a+1., a+1.95, .05, 2.2, TG, -.2, .3); lights(w, a+2.5, b-1., 1.1, 2.3, -.2, TG, TG, 2, None, 1.5, .06)
    q = [w.pt(a, 0, .3), w.pt(b, 0, .3), w.pt(b, 0, -dp), w.pt(a, 0, -dp)]; flat_roof(w.s, [tuple(p[:2]) for p in q], top); v = edge(w.s, tuple(q[2][:2]), tuple(q[3][:2])); v.face(0, b-a, F[3], top, 0, C, **K); w.box(a, b, top, top+.12, -dp, .36, C, 'flrtb', **LQ)


def mainfront(s):
    w = edge(s, O[4], O[5], 100); L = math.dist(O[4], O[5]); a, b = 21.5, 40.5; ZS = 3.95; H = 13.0
    # plain walls with panel joints at both sides, small openings high up
    X = [a, a+2.1, a+6.9, a+12.1, a+16.9, b]; hi = [(u0, u1, 10.55, 11.75) for u0, u1 in ((a+.2, a+1.7), (a+2.4, a+3.6), (a+4.1, a+6.9), (a+7.4, a+8.2), (a+8.8, a+9.8), (a+10.3, a+12.6), (a+13.1, a+13.9), (a+14.4, a+15.3), (a+15.9, a+17.4), (a+17.9, b-.2))]
    cut(w, 0, b+3.2, 9.95, H, hi, C, .4); [w.face(p, q, lo, h, -1.6, DK, **LQ) for p, q, lo, h in hi]; w.face(0, a, G, 9.95, 0, C, **Q); w.face(b, b+3.2, G, 9.95, 0, C, **Q)
    [w.box(u-.02, u+.02, G+.8, H, 0, .005, DK, 'f', **LQ) for u in list(np.arange(3.05, a, 3.05))+[b, b+1.6]]; [w.box(p, q, z-.015, z+.015, 0, .005, DK, 'f', **LQ) for z in (2.7, 5.1, 7.5, 9.9) for p, q in ((0, a), (b, b+3.2))]
    w.box(0, b+3.2, H, H+.12, -.4, .08, C, 'flrt', **K); back(w, 0, b+3.2, F[3], H+.12, -.4, C); [w.side(q, lo, h, -1.6, -.4, C, False, **LQ) or w.side(p, lo, h, -1.6, -.4, C, True, **LQ) or w.flat(p, q, h, -1.6, 0, C, False, **LQ) for p, q, lo, h in hi]
    # lobby: tall glass set back behind four square columns
    dp = 1.7; [w.side(u, G, 9.95, -dp, 0, C, r, **K) for u, r in ((a, True), (b, False))]; w.flat(a, b, 9.95, -dp, 0, C, False, **K); [w.box(u-.42, u+.42, G, 9.95, -.95, -.05, C, 'flr', **K) for u in X[1:-1]]
    w.box(a, b, 3.1, ZS, -.7, .1, C, 'ftb', **K); w.sign('name', (a+b)/2, 3.52, .13, 6.6, .66); w.box(a, b, 3.05, ZS, -dp, -.7, C, 'tb', **LQ)
    for p, q in zip(X, X[1:]):
        n = max(1, round((q-p)/1.6)); lights(w, p+.05, q-.05, ZS, 9.95, -dp+.1, TG, TG, n, None, 5., .08); [w.box(p+.05, q-.05, z-.04, z+.04, -dp+.05, -dp+.16, TG, 'ftb', **LQ) for z in (5.4, 6.9, 8.4)]
        if q-p in (X[2]-X[1], X[4]-X[3]) and q-p < 5: m = (p+q)/2; door(w, m-1., m-.02, .05, 2.25, LN, -dp+.1, .12); door(w, m+.02, m+1., .05, 2.25, LN, -dp+.1, .12); [lights(w, *t, -dp+.1, TG, TG, 1, .7, 4., .07) for t in ((p+.05, m-1., .05, 3.05), (m+1., q-.05, .05, 3.05))]; lights(w, m-1., m+1., 2.3, 3.05, -dp+.1, TG, TG, 2, None, 4., .06)
        else: lights(w, p+.05, q-.05, .05, 3.05, -dp+.1, TG, TG, max(1, round((q-p)/1.3)), .7, 4., .07)
    w.flat(a, b, .05, -dp, .1, CL, True, **LQ); w.box(a, b, G, .05, 0, .1, CL, 'f', **LQ)
    # west part: open decks above a drive
    decks(w, b+3.2, L, 6.5, 'drive', 9.8); w.box(b+3.2, b+3.56, G, H+.05, -.4, .02, C, 'flr', **LQ); u = L-6.; p = w.pt(u, 0, -2.5); [sl.bollard(s, *w.pt(u+g, 0, -1.2)[:2], .02, YL) for g in (-.4, .4)]; tube(s, [w.pt(b+5., 2.4, -.7), w.pt(L-2., 2.4, -.7)], .08, YL, 6)
    t = -math.degrees(math.atan2(w.u[1], w.u[0])); sl.news(s, *w.pt(b+3.2, 0, 1.6)[:2], .35, math.degrees(math.atan2(w.u[1], w.u[0])), [BX, 'chicknout_red' if 0 else 'red', BX], 4)
    return w


def deck(s):
    """The roof: two ages of paving, stall lines, the long light slot over the ramps, stair heads, lamp posts."""
    z = F[3]; S = [O[0], O[1], O[11], O[12], O[13], O[14], O[15], O[16]]; N = [O[1], O[2], O[3], O[4], O[5], O[6], O[7], O[8], O[9], O[10], O[11]]; flat_roof(s, S, z, CS); flat_roof(s, N, z, CN)
    a, b = np.array(O[1]), np.array(O[2]); u = (b-a)/np.linalg.norm(b-a); v = np.array([-u[1], u[0]]); L = float(np.linalg.norm(b-a)); W = lambda x, y, h=0.: (*(a+u*x+v*y), z+h)
    def line(x0, y0, x1, y1, w=.06):
        p, q = np.array([x0, y0]), np.array([x1, y1]); d = (q-p)/np.linalg.norm(q-p); e = np.array([-d[1], d[0]])*w; s.quad([W(*(p-e), .015), W(*(q-e), .015), W(*(q+e), .015), W(*(p+e), .015)], LN, **LQ)
    for x in np.arange(8., L-14, 2.75): line(x, 1., x, 6.2); line(x, 11.6, x, 16.4) if 16 < x < L-26 else None; line(x, 18.6, x, 23.6) if 16 < x < L-26 else None
    # slot over the ramp: low walls round an open strip, four cross walks with lamps
    y0, y1 = 16.9, 18.1
    for p, q in ((14., 52.), (55., 93.)):
        s.quad([W(p, y0, .02), W(q, y0, .02), W(q, y1, .02), W(p, y1, .02)], DK, **LQ)
        for y in (y0, y1): A, B = W(p, y), W(q, y); [edge(s, m[:2], n[:2]).face(0, q-p, z, z+.95, 0, C, **LQ) for m, n in ((A, B), (B, A))]; s.quad([W(p, y-.12, .95), W(q, y-.12, .95), W(q, y+.12, .95), W(p, y+.12, .95)], C, **LQ)
    for x in (15., 53.5, 92.): tube(s, [W(x, 17.5, 0), W(x, 17.5, 7.)], .08, 'rooftin', 6); [sl.slab(s, *(sorted((W(x, 17.5+g*.9)[0]-.3, W(x, 17.5+g*.9)[0]+.3))), W(x, 17.5+g*.9)[1]-.3, W(x, 17.5+g*.9)[1]+.3, z+6.9, z+7.05, 'rooftin', True) for g in (-1, 1)]
    # round-backed stair heads at both ends of the slot
    for x, g in ((9.5, 1), (96., -1)):
        R = [W(x+g*(-2.6*math.cos(t)), 17.5+4.2*math.sin(t)) for t in np.linspace(-math.pi/2, math.pi/2, 9)]
        for p, q in zip(R, R[1:]): m = math.dist(p[:2], q[:2]); [edge(s, i[:2], j[:2]).face(0, m, z, z+1.6, 0, C, **LQ) for i, j in ((p, q), (q, p))]
    # south part: stalls either side of two sloping lanes
    a2, b2 = np.array(O[0]), np.array(O[1]); L2 = float(np.linalg.norm(b2-a2))
    for x in np.arange(4., L2-3, 2.75): [s.quad([(x-.05, y, z+.015), (x+.05, y, z+.015), (x+.05, y+5, z+.015), (x-.05, y+5, z+.015)], LN, **LQ) for y in ((1., 17., 23.5) if x < 72 else (1.,))]+([s.quad([(x-.05, 38., z+.015), (x+.05, 38., z+.015), (x+.05, 43., z+.015), (x-.05, 43., z+.015)], LN, **LQ)] if x < 40 else [])
    for x0, x1, y in ((12., 58., 22.6), (8., 40., 44.)): [edge(s, p, q).face(0, x1-x0, z, z+.95, 0, C, **LQ) for p, q in (((x0, y), (x1, y)), ((x1, y+.25), (x0, y+.25)))]; s.quad([(x0, y, z+.95), (x1, y, z+.95), (x1, y+.25, z+.95), (x0, y+.25, z+.95)], C, **LQ)
    # lobby head on Main Street
    w = edge(s, O[4], O[5], 100); q = [tuple(w.pt(x, 0, d)[:2]) for x, d in ((24., -7.), (43., -7.), (43., -1.8), (24., -1.8))]; q = q if sum(q[i][0]*q[(i+1) % 4][1]-q[(i+1) % 4][0]*q[i][1] for i in range(4)) > 0 else q[::-1]
    for i in range(4): e = edge(s, q[i], q[(i+1) % 4]); l = math.dist(q[i], q[(i+1) % 4]); e.face(0, l, z, 15.1, 0, CL, **K); e.box(-.05, l+.05, 15., 15.2, -.2, .08, C, 'flrtb', **LQ)
    flat_roof(s, q, 15.1)


def build(s):
    a = edge(s, O[0], O[1], 1); L1 = math.dist(O[0], O[1]); t = 33.5; decks(a, 0, t); stair(a, t, t+5.2); entrance(a, t+5.2, (3.4, 5.9, 9.4), 'south'); decks(a, t+23.9, L1)
    b = edge(s, O[1], O[2], 200); L2 = math.dist(O[1], O[2]); t = 23.6; decks(b, 0, t); stair(b, t, t+5.2); entrance(b, t+5.2, (6.6, 7.4), 'north'); decks(b, t+19.2, 88.); stair(b, 88., 93.2); decks(b, 93.2, L2)
    n = len(O)
    for i in range(2, n):
        if i == 4: continue
        p, q = O[i], O[(i+1) % n]; w = edge(s, p, q, 300+20*i); l = math.dist(p, q)
        if l < 9 or i in (3, 5, 6): w.face(0, l, G, TOP, 0, C, **Q); back(w, 0, l, F[3], TOP, -.02, C)
        else: decks(w, 0, l, 2.6, 'wall', 8.6, False)
    mainfront(s); deck(s)


_L = math.dist(P[0], P[1]); _u = ((O[2][0]-O[1][0])/math.dist(P[1], P[2]), (O[2][1]-O[1][1])/math.dist(P[1], P[2])); _n = lambda t, d: (O[1][0]+_u[0]*t+_u[1]*d, O[1][1]+_u[1]*t-_u[0]*d)      # both entrances: the photographs show no trees there
SITE = dict(clear=[[(31., -9.), (60., -9.), (60., -.1), (31., -.1)], [_n(22., 9.), _n(46., 9.), _n(46., .1), _n(22., .1)]], id='osm-relation-17356322', name='East End Garage', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=475, solids=[(TOP-1., O)], light='2')
