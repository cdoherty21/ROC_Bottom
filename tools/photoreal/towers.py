"""Round the Four Corners: First Federal Plaza (1976), the Crossroads Building (1969) and the Executive Building (about 1910, refaced 1968-69).

Outlines: OSM (ODbL). Heights: USGS LiDAR. Fronts read by eye from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0) and,
for the Executive Building, from its leasing photograph (LoopNet, undated, looked at only). No photo pixels are used.
First Federal's tower is square and stands at 45 degrees to its podium: the LiDAR points and the photographs agree on that.
Backs, roofs, the north side of the Crossroads and the inside of the Executive's court are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, openings, rear, skirt, sash
from downtown import K, reveal, fixed, loop, mansard_roof
from midtown import local, triangles

BRONZE, SMOKE, PANEL = 4, 6, 8                                         # kinds of coated glass, see GLASS in photoreal3d.js
edge = lambda s, a, b, uo=0.: Wall(s, (*a, 0), (b[0]-a[0], b[1]-a[1], 0), uo)
turn = lambda a, b, c: math.tan(((math.atan2(c[1]-b[1], c[0]-b[0])-math.atan2(b[1]-a[1], b[0]-a[0])+math.pi) % (2*math.pi)-math.pi)/2)


def curtain(w, u0, u1, rows, n, d=0., bar=0, mat='black', lit=.05, group=4, edges=True):
    """Glass skin: rows = [(z0, z1, kind)], n panes across. The shader draws the bars from each pane's own edges, so thousands of them never shimmer; bar > 0 adds real ones for windows at eye level."""
    e = (u1-u0)/n; k = dict(dens=.3)
    for z0, z1, kind in rows:
        for i in range(n): sc.glass(w, u0+i*e, u0+(i+1)*e, z0, z1, d, kind, (u0+(i//group)*group*e-.2, z0-.3), None, bool(sc.rng.random() < lit) and kind != PANEL); w.s.X[-1][:, 2] = (0, 255, 255, 0)
    if not bar: return
    lo, hi = rows[0][0], rows[-1][1]
    for i in range(0 if edges else 1, n+(1 if edges else 0)): c = u0+i*e; w.box(c-bar/2, c+bar/2, lo, hi, d-.01, d+.045, mat, 'flr', **k)
    for z in [r[0] for r in rows]+[hi]: w.box(u0, u1, z-bar/2, z+bar/2, d-.01, d+.03, mat, 'ftb', **k)


# ------------------------------------------------------------------ First Federal Plaza
FP = [(-1278.047, 376.144), (-1248.402, 384.635), (-1246.386, 388.463), (-1242.214, 389.678), (-1211.005, 398.732), (-1211.747, 401.278), (-1230.74, 466.325), (-1242.661, 459.883), (-1269.151, 445.557), (-1288.67, 435.027), (-1280.57, 406.66), (-1286.012, 405.196)]
FO = local([p for i, p in enumerate(FP) if i not in (3, 5, 7, 8)], FP[0], FP[1])       # points on a straight line dropped
TC, TS = (36.4, 39.7), 37.2; TH = TS/math.sqrt(2)                      # tower centre and side; its corners point along the podium's own axes
TO = [(TC[0], TC[1]-TH), (TC[0]+TH, TC[1]), (TC[0], TC[1]+TH), (TC[0]-TH, TC[1])]
RINGO = [(TC[0]+18.8*math.cos(math.pi*i/8), TC[1]+18.8*math.sin(math.pi*i/8)) for i in range(16)]


def podium(s):
    P = FO; n = len(P); A = 'aggr'; m = [turn(P[i-1], P[i], P[(i+1) % n]) for i in range(n)]
    for i in range(n):
        a, b = P[i], P[(i+1) % n]; L = math.dist(a, b); w = edge(s, a, b, i*37.); m0, m1 = m[i], m[(i+1) % n]; street = i in (0, 2, 3); q = dict(dens=.09 if street else .25)
        w.extrude(0, L, [(-2.6, 4.75), (0, 4.6), (0, 6.77), (-1.2, 6.86)], A, m0, m1, **q); w.extrude(0, L, [(-1.2, 8.9), (0, 8.65), (0, 12.3), (-.45, 12.32), (-.45, 11.6)], A, m0, m1, **q)
        nb = max(1, round(L/8.5)); p = L/nb
        for j in range(1, 2*nb): u = j*p/2; [w.box(u-.014, u+.014, z0+.02, z1-.02, 0, .004, 'dark', 'f', dens=.4) for z0, z1 in ((4.6, 6.77), (8.65, 12.3))]
        x0, x1 = 1.2*m0, L-1.2*m1
        if L > 6: curtain(w, x0, x1, [(6.86, 8.88, BRONZE)], max(1, round((x1-x0)/1.07)), -1.2, .07)
        else: w.face(x0, x1, 6.86, 8.88, -1.2, 'black', dens=.3)
        g0, g1 = 2.6*m0, L-2.6*m1; g = Wall(s, w.pt(0, 0, -2.6), w.u, w.uo)
        if L > 6:
            for j in range(nb+1):
                u = min(L-.5, max(.5, j*p)); [tube(s, [w.pt(u, z0, -.5), w.pt(u, z1, -.5)], .31, 'dark', 10, dens=.12) for z0, z1 in ((0, 4.68), (6.8, 8.78))]
        if not street: g.face(g0, g1, 0, 4.76, 0, A, dens=.3); continue
        g.box(g0, g1, 0, .3, -.1, .1, 'granite', 'ft', **K)
        def shop(u0, u1, bank):
            k = max(1, round((u1-u0)/1.7)); e = (u1-u0)/k
            for j in range(k):
                c, f = u0+j*e, u0+(j+1)*e; fixed(g, c, f, .3, 2.85, 0, 'black', (u0, .1), 2, bank or None); fixed(g, c, f, 3.5, 4.7, 0, 'black', (u0, .1), 2, bank or None)
            if bank: g.box(u0, u1, 2.85, 3.5, -.05, .22, 'mtgreen', 'flrtb', **K); g.box(u0, u1, 2.79, 2.85, -.05, .23, 'yellow', 'flrb', **K)
            else: g.box(u0, u1, 2.85, 3.5, -.05, .06, 'black', 'ftb', **K)
        if i == 0:                                                     # west half on Main: a plain wall with the name, then the lobby
            g.box(g0, 9.5, 0, 4.76, 0, 2.2, A, 'flr', **K); w.sign('firstfed', 5., 2.75, -.38, 5.6, 2.3); shop(9.5, 26.5, False); g.box(26.5, g1, 0, 4.76, -.1, .1, A, 'flr', **K)
        elif i == 2: g.face(g0, 5., 0, 4.76, 0, A, **K); shop(5., g1, True); [g.sign('mt', u, 3.175, .235, 2.5, .44) for u in (12.5, 26.)]
        else: shop(g0, 15.5, True); g.sign('mt', 10., 3.175, .235, 2.5, .44); g.box(15.5, 24., 0, 4.76, -.1, .3, A, 'flr', **K); shop(24., 58., False); g.face(58., g1, 0, 4.76, 0, A, **K)
    for t in triangles(P): s.quad([(*t[0], 11.6), (*t[1], 11.6), (*t[2], 11.6), (*t[2], 11.6)], 'gravel', dens=.7)
    for t in triangles(P): s.quad([(*t[2], .02), (*t[1], .02), (*t[0], .02), (*t[0], .02)][::-1], 'concrete', dens=.5)
    for y in (12., 16.5, 21.): tube(s, [(P[4][0]+3., y, 0), (P[4][0]+3., y, 12.5)], .07, 'steel', 6, r1=.04); lathe(s, (P[4][0]+3., y, 12.45), [(.02, 0), (.13, .1), (.13, .2), (.01, .3)], 'steel', 8)


def lift(s):
    """The glass lift up the outside: a concrete mast tied to the tower's east corner, the round car near the top, the machine room as a big concrete head."""
    y = TC[1]; A = 'aggr'; bx = lambda x0, x1, y0, y1, z0, z1, mat, f='flr', d=.15: [edge(s, a, b).face(0, math.dist(a, b), z0, z1, 0, mat, dens=d) for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))]
    def lid(p, z, mat, up=True): c = (sum(q[0] for q in p)/len(p), sum(q[1] for q in p)/len(p)); [s.quad([(*a, z), (*b, z), (*c, z), (*c, z)] if up else [(*b, z), (*a, z), (*c, z), (*c, z)], mat, dens=.3) for a, b in zip(p, p[1:]+p[:1])]
    bx(63.9, 65.6, y-1.15, y+1.15, 11.6, 73, A); bx(65.6, 66.75, y-.55, y+.55, 11.6, 73, 'black'); bx(66.75, 67.1, y-.95, y+.95, 11.6, 73, A)
    for i in range(5): z = 14.7+11.77*i; bx(61.6, 64.4, y-.55, y+.55, z-.1, z+1.05, 'black'); q = [(61.6, y-.55), (64.4, y-.55), (64.4, y+.55), (61.6, y+.55)]; lid(q, z+1.05, 'black'); lid(q, z-.1, 'black', False)
    c = 1.35; H = [(61.9, y-2.9), (67.6-c, y-2.9), (67.6, y-2.9+c), (67.6, y+2.9-c), (67.6-c, y+2.9), (61.9, y+2.9)]
    for a, b in zip(H, H[1:]+H[:1]): w = edge(s, a, b); L = math.dist(a, b); w.face(0, L, 72.8, 82.1, 0, A, dens=.08); w.extrude(0, L, [(0, 81.95), (.05, 82), (.05, 82.15), (-.1, 82.2)], 'steel', .3, .3, **K)
    lid(H, 82.1, 'roof'); lid(H, 72.8, A, False)
    for a, b in (((58.6, y-2.6), (61.9, y-2.6)), ((61.9, y+2.6), (58.6, y+2.6))): curtain(edge(s, a, b), 0, 3.3, [(74.0, 76.7, BRONZE), (76.7, 77.9, BRONZE), (77.9, 81.4, BRONZE)], 3)
    J = [(58.6, y-2.6), (61.9, y-2.6), (61.9, y+2.6), (58.6, y+2.6)]; lid(J, 74, 'black', False); lid(J, 81.4, 'roof')
    lathe(s, (66.55, y-1.35, 69.4), [(.02, 0), (.55, .18), (.88, .5), (1., .95)], A, 20); lathe(s, (66.55, y-1.35, 70.35), [(1., 0), (1., .15)], 'black', 20); lathe(s, (66.55, y-1.35, 72.45), [(1., 0), (1., .4)], A, 20)
    for i in range(12): a, b = [(66.55+math.cos(math.pi*j/6), y-1.35+math.sin(math.pi*j/6)) for j in (i, i+1)]; w = edge(s, a, b); L = math.dist(a, b); sc.glass(w, .03, L-.03, 70.5, 72.45, -.02, 0, (-1, 70), None, True); w.box(-.03, .03, 70.5, 72.45, -.03, .02, 'black', 'flr', dens=.3)


def saucer(s):
    """The round 21st floor, once a revolving restaurant: a tan drum, a dark bowl, a ring of windows and a wide dark brim."""
    c = (*TC, 0.); n = 72; lathe(s, c, [(14., 81.0), (14., 85.3)], 'tmetal', n); at = lambda r, t: (TC[0]+r*math.cos(t), TC[1]+r*math.sin(t))
    for i in range(120): t = 2*math.pi*i/120; w = Wall(s, (*at(14., t), 0), (-math.sin(t), math.cos(t), 0)); w.box(-.03, .03, 81.5, 85.3, 0, .05, 'tmetal', 'flr', dens=.4)
    for i in range(16):
        t = 2*math.pi*(i//4)/4+math.pi/4+(i % 4-1.5)*.17
        if i % 4 in (1, 2): w = Wall(s, (*at(14., t), 0), (-math.sin(t), math.cos(t), 0)); fixed(w, -1.05, 1.05, 81.8, 85.0, .1, 'black', (-1.4, 81.6), 0, False)
    lathe(s, c, [(14., 85.1), (16.4, 85.5), (17.7, 86.4), (17.7, 88.0), (17.0, 88.15)], 'dbronze', n)
    for i in range(n):
        a, b = at(16.9, 2*math.pi*i/n), at(16.9, 2*math.pi*(i+1)/n); w = edge(s, a, b); L = math.dist(a, b); sc.glass(w, 0, L, 88.1, 90.6, 0, 0, (-(i % 4)*L, 87.9), None, bool(sc.rng.random() < .2)); w.box(-.04, .04, 88.1, 90.6, 0, .07, 'black', 'flr', dens=.3)
    lathe(s, c, [(16.7, 90.55), (17.9, 90.4), (18.8, 90.7), (18.8, 92.4), (18.3, 92.42), (18.2, 91.7), (.1, 91.75)], 'dbronze', n)
    for i in range(48): t = 2*math.pi*i/48; w = Wall(s, (*at(18.8, t), 0), (-math.sin(t), math.cos(t), 0)); w.box(-.015, .015, 90.72, 92.4, -.02, .012, 'black', 'f', dens=.5)
    dg = lambda h: [(TC[0], TC[1]-h*1.414), (TC[0]+h*1.414, TC[1]), (TC[0], TC[1]+h*1.414), (TC[0]-h*1.414, TC[1])]; B, T = dg(8.8), dg(6.4)     # plant room, four sloping sides
    for i in range(4):
        j = (i+1) % 4; s.quad([(*B[i], 91.7), (*B[j], 91.7), (*T[j], 96.8), (*T[i], 96.8)], 'dbronze', dens=.15); w = edge(s, T[i], T[j]); L = 12.8; w.box(1., L-1., 92.4, 96.4, 0, 1.9, 'tmetal', 'flrt', dens=.15); [w.box(1+.6*q, 1.05+.6*q, 92.5, 96.35, 1.9, 1.96, 'dbronze', 'flr', dens=.4) for q in range(1, 18)]
    mansard_roof(s, T, 96.8, 'roof'); [tube(s, [(TC[0]+x, TC[1]+y, 96.7), (TC[0]+x, TC[1]+y, 96.8+h)], .05, 'steel', 5) for x, y, h in ((-4, 1, 3), (0, -3, 4.2), (3, 2, 3.4), (5, -1, 2.4))]


BASE, LOW, POD = 1.7, -.74, 12.3                                       # Main Street here; the LiDAR base is the river walk; podium height above that


def firstfed(s):
    """Heights above are drawn from the river walk. Main Street is 2.4 m higher, so the podium, read off the photographs as proportions, shrinks to fit and the tower moves down."""
    k = (POD+LOW-BASE)/POD; podium(s)
    for q in s.P: q[:, 2] *= k
    for q in s.signs: q['at'][2] *= k; q['h'] *= k
    n = len(s.P); tower(s)
    for q in s.P[n:]: q[:, 2] -= BASE-LOW
    skirt(s, FO+FO[:1], 5.4, 'aggr')


def tower(s):
    G0 = 14.7; ST = 11.77
    for i in range(4):
        w = edge(s, TO[i], TO[(i+1) % 4], i*41.); w.face(.5, TS-.5, 11.6, G0, -.5, 'tmetal', dens=.12); w.flat(0, TS, G0, -.5, 0, 'black', False, dens=.3)
        for k in range(6):
            z = G0+k*ST; w.box(-.0, TS, z, z+1.15, -.35, -.22, 'black', 'f', dens=.3); w.flat(0, TS, z+1.15, -.25, 0, 'black', False, dens=.4); z += 1.15; r = []
            for h in ((2.65, 1.14, 2.7, 1.45, 2.68) if k < 5 else (2.7, 1.2, 2.9)): r.append((z, z+h, BRONZE)); z += h
            curtain(w, 0, TS, r, 33); w.flat(0, TS, z, -.25, 0, 'black', True, dens=.4)
        w.box(0, TS, 81.4, 81.55, -.6, .03, 'black', 'ft', **K)
    s.quad([(*p, 81.0) for p in TO], 'gravel', dens=.6); lift(s); saucer(s)


# ------------------------------------------------------------------ Crossroads Building
CP = [(-1324.013, 362.371), (-1307.757, 367.166), (-1322.328, 417.146), (-1350.39, 401.747)]; CO = local(CP, CP[0], CP[1])
CG, CF, CH = 5.2, 3.7, 58.0; GX = 8.5                                 # glass on Main ends here, then the cut-back corner and the brick fins
CFINS = [(11.4, .35, 13.0), (14.0, .0, 16.95)]                         # left edge, how far back it stands, right edge


def crossroads(s):
    O = CO; A, B, C, D = O; g = 'gbrick'; rows = []
    for f in range(14): z = CG+f*CF; rows += [(z, z+1.4, PANEL), (z+1.4, z+CF, SMOKE)]
    rows.append((CG+14*CF, CH, PANEL)); cut = 2.6; E = (GX+cut, cut)
    st = edge(s, D, A, 0); L = math.dist(D, A); m = edge(s, A, (GX, 0), 60); ch = edge(s, (GX, 0), E, 75); no = edge(s, C, D, 90); LN = math.dist(C, D)
    curtain(st, 0, L, rows, 31, 0); curtain(m, .0, .45, rows, 1, 0); curtain(m, .45, GX-.45, rows, 5, 0); curtain(m, GX-.45, GX, rows, 1, 0); curtain(ch, 0, cut*1.414, rows, 2, 0); curtain(no, 0, LN, rows, 21, 0)
    for w, l in ((st, L), (m, GX), (ch, cut*1.414), (no, LN)): w.box(0, l, CH, CH+.12, -.4, .04, 'black', 'ftb', dens=.2)
    H = 65.9                                                           # two tall brick fins on Main, then the plain lift and stair wall down the east side
    for x0, y0, x1 in CFINS:
        a, b, c, d = (x0, y0), (x1, y0), (x1, 9.), (x0, 9.)
        for p, q in ((a, b), (b, c), (d, a)): w = edge(s, p, q, x0*3); w.face(0, math.dist(p, q), 0, H, 0, g, dens=.1)
        s.quad([(*p, H) for p in (a, b, c, d)], 'roof', dens=.4); Wall(s, (x0, y0, 0), (1, 0, 0)).box(-.03, x1-x0+.03, H-.02, H+.12, -.3, .05, 'dark', 'flrtb', **K)
    for x0, x1, y in ((E[0], CFINS[0][0], cut), (CFINS[0][2], CFINS[1][0], 3.2)): Wall(s, (x0, y, 0), (1, 0, 0), 9).face(0, x1-x0, 0, H, 0, g, dens=.2); s.quad([(x0, y, H), (x1, y, H), (x1, 9., H), (x0, 9., H)], 'roof', dens=.4)      # back of the slots beside the fins
    q = Wall(s, (CFINS[0][2], 0, 0), (1, 0, 0)); gw = CFINS[1][0]-CFINS[0][2]                          # fire balconies in the slot between the fins
    for f in range(15): z = 4.9+f*CF; q.box(0, gw, z, z+.18, -3.1, -.9, 'dark', 'ftb', dens=.3); [q.box(0, gw, z+h, z+h+.05, -.98, -.93, 'black', 'ftb', dens=.3) for h in (.35, 1.05)]; [q.box(x, x+.03, z+.18, z+1.05, -.97, -.94, 'black', 'flr', dens=.4) for x in np.arange(.08, gw-.02, .13)]
    edge(s, E, (E[0], 9.), 5).face(0, 9-cut, 0, H, 0, g, dens=.2)
    ea = edge(s, B, C, 20); LE = math.dist(B, C); ea.face(0, 9.4, 0, H, .0, g, dens=.15); ea.face(9.4, 40, 0, H, 0, g, dens=.3); ea.face(40, LE, 0, CH, 0, g, dens=.3)
    k = lambda y: (C[0]-B[0])*y/C[1]                                   # the east side leans a little; the roof plant follows it
    PH = [(1.2, 4.5), (11., 4.5), (B[0]+k(4.5), 4.5), (B[0]+k(38), 38.), (B[0]+k(38)-12, 38.), (-6.2, 28.)]
    loop(s, PH, CH-.6, H, g, dens=.12); [s.quad([(*t[0], H), (*t[1], H), (*t[2], H), (*t[2], H)], 'roof', dens=.5) for t in triangles(PH)]; [s.quad([(*t[0], CH-.5), (*t[1], CH-.5), (*t[2], CH-.5), (*t[2], CH-.5)], 'gravel', dens=.6) for t in triangles([(0, 0), (GX, 0), E, (B[0]+k(cut), cut), C, D])]
    # street level: dark glass on State, an open corner behind granite piers, bronze doors
    op = 13.; dp = 4.6
    for w, u0, u1 in ((st, 0, L-op), (no, 0, LN)):
        n = max(1, round((u1-u0)/1.53)); e = (u1-u0)/n; w.box(u0, u1, 0, .18, -.1, .03, 'black', 'ft', **K); s.lite = True
        for i in range(n): fixed(w, u0+i*e, u0+(i+1)*e, .18, CG-.35, -.03, 'black', (u0, .1), 2, False)
        s.lite = False; w.face(u0, u1, CG-.35, CG, 0, 'black', dens=.2)
    P0 = tuple(st.pt(L-op, 0, 0)[:2]); Q0 = tuple(st.pt(L-op, 0, -dp)[:2]); Q1 = (dp*.9+1., dp); Q2 = (E[0], dp)
    def slab(p, z, mat, up):                                          # wound so that it faces up or down whatever the order of its corners
        a = sum(u[0]*v[1]-v[0]*u[1] for u, v in zip(p, p[1:]+p[:1])); s.quad([(*q, z) for q in (p if (a > 0) == up else p[::-1])], mat, dens=.12)
    for p in ([P0, Q0, Q1, Q2], [P0, Q2, (GX, 0), A]): slab(p, CG-.02, 'stucco', False); slab(p, .24, 'dgranite', True)
    edge(s, P0, Q0).face(0, dp, 0, CG, 0, 'dgranite', **K)
    w = edge(s, Q0, Q1, 7); l = math.dist(Q0, Q1); n = round(l/1.55); e = l/n; [(fixed(w, i*e, (i+1)*e, .05, 2.75, 0, 'gold', (0, .1), 2, True, .11), fixed(w, i*e, (i+1)*e, 2.75, CG, 0, 'black', (0, .1), 2, True)) for i in range(n)]
    w = edge(s, Q1, Q2, 7); l = math.dist(Q1, Q2); n = max(1, round(l/1.6)); e = l/n; [(fixed(w, i*e, (i+1)*e, .05, 2.75, 0, 'gold', (0, .1), 2, True, .11), fixed(w, i*e, (i+1)*e, 2.75, CG, 0, 'black', (0, .1), 2, True)) for i in range(n)]
    st.box(L-1.5, L-.05, 0, CG, -1.5, -.05, 'dgranite', 'flr', **K); m.box(.05, 1.35, 0, CG, -1.4, -.05, 'dgranite', 'flr', **K); m.box(GX-2.2, GX+.2, 0, CG, -1.6, -.05, 'dgranite', 'flr', **K); st.box(L-op-.1, L-op+1.1, 0, CG, -1.2, -.05, 'dgranite', 'flr', **K)
    st.box(L-op+1.1, L-1.5, CG-1.15, CG-.02, -.35, .02, 'teal', 'fb', **K); st.box(L-1.5, L-.05, CG-1.15, CG-.02, -.05, .02, 'white', 'flrb', **K); st.sign('fleet', L-6.6, CG-.6, .03, 2.7, .6); m.sign('crossroads', GX-1., 2.5, -.035, 1.9, .55)
    skirt(s, [D, A, (GX, 0)], mat='dgranite'); skirt(s, [(CFINS[0][0], CFINS[0][1]), (B[0], 0)], mat='dgranite')


# ------------------------------------------------------------------ Executive Building
XP = [(-1456.052, 325.461), (-1408.737, 338.113), (-1435.894, 388.208), (-1478.456, 363.557)]; XO = local(XP, XP[0], XP[1]); XC = local([(-1446.99, 343.01), (-1431.81, 346.88), (-1443.02, 365.51), (-1455.94, 357.21)], XP[0], XP[1])
XG, XF, XT, XH = 4.7, 3.74, 30.9, 32.6
XM = ([0.36, 6.7, 16.4, 22.1, 27.7, 32.8, 42.0], [1.95, 5.0, 7.9, 9.9, 12.8, 15.0, 18.0, 20.5, 23.4, 24.85, 26.3, 29.0, 31.3, 34.1, 35.8, 38.5, 40.4, 43.9, 46.7])      # quoins and windows on Main, metres from Fitzhugh Street
XS = ([0.36, 10.1, 32.5], [1.9, 5.0, 8.2, 11.6, 13.5, 16.9, 20.7, 24.4, 28.1, 30.7, 34.2, 36.8, 39.7, 42.5])                                                              # and on Fitzhugh, from Main


def executive(s):
    A, B, C, D = XO; R, Q = 'epaint', 'xtrim'; LM, LS = math.dist(A, B), math.dist(D, A); mn, fz = edge(s, A, B, 0), edge(s, D, A, 60); mc = turn(D, A, B)
    for w, L, (qs, ws), main in ((mn, LM, XM, True), (fz, LS, XS, False)):
        qs, ws = (qs+[L-.36], ws) if main else (sorted(L-q for q in qs)+[], sorted(L-u for u in ws))
        if not main: qs = [.36]+qs
        for f in range(7):
            z = XG+f*XF; ops = [(u-.63, u+.63, z+.72, z+3.1) for u in ws]; openings(w, 0, L, z, z+XF if f < 6 else XT, ops, R, dens=.09)
            for a, b, lo, hi in ops:
                reveal(w, a, b, lo, hi, .2, R); w.box(a-.09, b+.09, lo-.15, lo, -.05, .08, Q, 'flrtb', **K); s.lite = f > 1; h = hi-.62
                w.box(a, b, h, hi, -.2, -.1, 'dark', 'fb', dens=.12); [w.box(a+.03, b-.03, h+.1+.13*j, h+.14+.13*j, -.1, -.08, 'frame', 'f', dens=.3) for j in range(4 if f < 2 else 0)]; sash(w, a, b, lo+.02, h, -.09, (a-1.4, z+.05), True, float(sc.rng.choice([0, 0, 0, .3, .5])), None, .06, 'dark')
            s.lite = False
        for q in qs:                                                   # rows of cream blocks, long and short
            n = 78; e = (XT-XG)/n
            for j in range(n): h = .36 if j % 2 else .25; w.box(max(0, q-h), min(L, q+h), XG+j*e+.02, XG+(j+1)*e-.02, 0, .09, Q, 'flrt' if j < 26 else 'flr', dens=.12)
        w.extrude(0, L, [(0, XT-.1), (.12, XT), (.12, XT+.18), (.3, XT+.3), (.3, XH-.1), (.24, XH), (-.5, XH+.02)], Q, mc if main else 0, 0 if main else mc, dens=.09)
    # Main: one long cream sign band over shop windows, wrapped a little way round the corner
    w = mn; w.face(0, LM, XG-.35, XG, 0, R, **K); w.extrude(0, LM, [(0, XG-.42), (.55, XG-.35), (.55, XG-.2), (.2, XG-.1), (0, XG)], 'mbrick', 0, 0, **K)
    w.box(-.45, LM, 3.05, XG-.4, 0, .45, Q, 'flrb', **K); fz.box(LS-5.6, LS+.45, 3.05, XG-.4, 0, .45, Q, 'flrtb', **K)
    for a, b, id in ((1.6, 14.8, 'patrick'), (16.8, 32.4, 'executive'), (33.4, 41.6, ''), (42.4, 48.4, '')):
        [w.box(x0, x1, z0, z1, .45, .475, 'mbrick', 'flrtb', dens=.2) for x0, x1, z0, z1 in ((a, b, 3.25, 3.3), (a, b, 4.05, 4.1), (a, a+.05, 3.3, 4.05), (b-.05, b, 3.3, 4.05))]
        if id: w.sign(id, (a+b)/2, 3.675, .47, 6.2 if id == 'patrick' else 9., .5)
    n = 14; p = LM/n; w.face(0, LM, 2.95, 3.05, 0, R, **K)
    for i in range(n+1): c = i*p; w.box(max(0, c-.32), min(LM, c+.32), 0, 2.95, -.45, 0, R, 'flr', **K)
    for i in range(n):
        a, b = i*p+.32, (i+1)*p-.32; door = i in (1, 7, 13); d = -1.6 if door else -.32
        if door:
            for u, r in ((a, True), (b, False)): w.side(u, 0, 2.95, d, -.45, R, r, **K)
            w.flat(a, b, 2.95, d, 0, 'stucco', False, **K); e = (b-a)/3; [fixed(w, a+j*e, a+(j+1)*e, .03, 2.95, d, 'wood' if i == 1 and j == 0 else 'black', (a, .1), 2, True, .1) for j in range(3)]; continue
        w.box(a, b, 0, .5, -.45, -.05, R, 'ft', **K); w.flat(a, b, 2.95, -.45, 0, R, False, **K); e = (b-a)/2; [fixed(w, a+j*e, a+(j+1)*e, .5, 2.95, d, 'black', (a, .1), 2) for j in (0, 1)]
    w = fz; doors = [(LS-x-w1, LS-x) for x, w1 in ((1., 2.2), (11., 2.4), (14.6, 1.8), (17.6, 2.4), (22.5, 1.4), (30., 1.8))][::-1]; x = 0
    for a, b in doors: w.face(x, a, 0, 2.95, 0, R, **K); reveal(w, a, b, 0, 2.95, .3, R); m = max(1, round((b-a)/1.1)); e = (b-a)/m; [fixed(w, a+j*e, a+(j+1)*e, .04, 2.95, -.2, 'black', (a, .1), 2) for j in range(m)]; x = b
    w.face(x, LS, 0, 2.95, 0, R, **K); w.face(0, LS, 2.95, XG, 0, R, **K); w.box(0, LS-5.6, XG-.25, XG, 0, .1, 'mbrick', 'ftb', **K)
    rear(s, B, C, XT, R, 5, fh=XF, pitch=4.2); rear(s, C, D, XT, 'mbrick', 7, fh=XF, pitch=4.6); loop(s, [B, C, D, A], XT, XH, Q, dens=.3)
    I = XC; [s.quad([(*XO[i], XH-.5), (*XO[(i+1) % 4], XH-.5), (*I[(i+1) % 4], XH-.5), (*I[i], XH-.5)], 'roof', dens=.6) for i in range(4)]; loop(s, XO, XH-.5, XH, Q, True, dens=.5)
    for i in range(4): rear(s, I[(i+1) % 4], I[i], XH-.4, 'ybrick', 11+i, 4.6, fh=XF, pitch=4.)
    s.quad([(*q, 4.6) for q in I], 'gravel', dens=.6); T = local([(-1421., 347.), (-1415.2, 348.6), (-1434.6, 384.4), (-1440.2, 381.2)], XP[0], XP[1]); loop(s, T, XH-.6, 35.8, 'ybrick', dens=.3); mansard_roof(s, T, 35.8)
    skirt(s, [D, A, B], 2., R)


if __name__ == '__main__':
    for f in (firstfed, crossroads, executive):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
