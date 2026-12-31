"""Monroe County Jail and Public Safety Building, 130-150 South Plymouth Avenue: the older limestone slab, the newer eight-sided concrete jail tower, the low blocks between them and the Public Safety Building on the plaza.

Plymouth side, slab, tower and the sunken jail door read by eye off photographs (13WHAM, WHEC, WXXI, Rochester Beacon, The Beat, Sheriff's Office; looked at only). Roofs and the plan of the blocks from the State aerial, the landing by the door
from LiDAR. Heights: LiDAR; the two low blocks from their shadows. Court, south and plaza sides are estimates, and so is the exact place of the door along the Plymouth side. Badges, memorial plates and names of people are left out.
Building frame: origin at the slab's corner by the Plymouth Avenue gate, x along the slab toward the plaza, y toward West Broad Street.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import frame_of, cut

P0, P1 = (-1468.07, 22.22), (-1399.5, 41.35); BASE = 5.; DEG, AT = frame_of(P0, P1); L, D = 71.2, 14.4; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
_a = math.radians(DEG); loc = lambda X, Y: ((X-P0[0])*math.cos(_a)+(Y-P0[1])*math.sin(_a), -(X-P0[0])*math.sin(_a)+(Y-P0[1])*math.cos(_a))
LS, LA, LB, CN, CJ, PN, GB, FR, BR, DK, AL, FN, PC, RK, MT, GO, SW = ('jail_'+n for n in ('stone', 'stonea', 'stoneb', 'concrete', 'joint', 'panel', 'green', 'frame', 'bronze', 'dark', 'alu', 'fence', 'paving', 'rock', 'metal', 'gold', 'white'))
G = -3.
TW = [loc(*p) for p in ((-1443.91, 22.97), (-1458.6, 17.6), (-1473.6, -3.0), (-1474.963, -6.983), (-1462.915, -47.602), (-1438.548, -57.278), (-1421.71, -52.646), (-1429.392, -24.981))]   # clockwise from the slab
CORE = [loc(*p) for p in ((-1457.9, -3.8), (-1448.1, -38), (-1428.7, -32.1), (-1437.5, 1.8))]
MID = [loc(*p) for p in ((-1436.7, -1.9), (-1408.6, 4.2), (-1390.72, 8.96))]+[(L, 0), (22.6, 0), TW[0]]
LINK = [loc(*p) for p in ((-1429.39, -24.98), (-1425.09, -23.8), (-1421.64, -36.25), (-1399.5, -30.15), (-1408.6, 4.2), (-1436.7, -1.9))]
PSB = [loc(*p) for p in ((-1388.5, -69.8), (-1361.3, -62.4), (-1381.1, 11.5), (-1408.5, 4.2))]
WING = [loc(-1449.44, 41.82), (loc(-1402, 50)[0], D), loc(-1406.5, 66.88), loc(-1452.85, 53.92)]
YARD = [loc(-1479.5, 19.57), (0, 0), (0, D), loc(-1473.02, 41.25), loc(-1482.05, 38.7), loc(-1483.94, 33.97)]
TRI = [loc(-1478.52, 11.36), loc(-1473.6, -3.0), loc(-1458.6, 17.6)]
ST, SP, TT, CT, MZ, KZ, BT, BP, WZ = 39.3, 33.3, 32.4, 36.6, 14., 18.6, 34.4, 39.8, 10.4      # tops: slab, its panels' foot, tower, tower core, low blocks, Public Safety Building and penthouse, wing
XD = 23.; ZD = .95                                                     # the jail door: metres along the Plymouth side, landing level


def windows(s, p, q, no, top, cols, rows, mat, fr, dep=.32, kind=4, lo=G, sill=None):
    """Plain wall with small square windows: cols = [(left, right)], rows = [(low, high)]."""
    w = edge(s, p, q, no); l = math.dist(p, q); ops = [(a, b, c, d) for a, b in cols for c, d in rows]; cut(w, 0, l, lo, top, ops, mat, dep)
    for i, (a, b, c, d) in enumerate(ops):
        sc.glass(w, a, b, c, d, -dep, kind, (a-.3, c-.8), None, bool(sc.rng.random() < .22)); t = .055
        w.box(a, b, c, c+t, -dep, -dep+.05, fr, 'ft', **K); w.box(a, b, d-t, d, -dep, -dep+.05, fr, 'fb', **K); w.box(a, a+t, c, d, -dep, -dep+.05, fr, 'fr', **K); w.box(b-t, b, c, d, -dep, -dep+.05, fr, 'fl', **K)
        if sill: w.box(a-.06, b+.06, c-.1, c, 0, .05, sill, 'flrtb', **K)
    return w, l


def grid(l, n, wd, m0, m1=None): m1 = m0 if m1 is None else m1; e = (l-m0-m1-wd)/max(1, n-1); return [(m0+i*e, m0+i*e+wd) for i in range(n)]


def ashlar(w, l, z0, z1, skip=(), n=.3, seed=0):
    """Limestone slabs of slightly different tone, with thin joints between courses."""
    r = np.random.default_rng(seed); H = 1.18; m = round((z1-z0)/H); H = (z1-z0)/m; k = max(1, round(l/1.72)); e = l/k
    for i in range(m):
        for j in range(k):
            a, b, c, d = j*e, (j+1)*e, z0+i*H, z0+(i+1)*H
            if r.random() < n and not any(a < v[1]+.05 and b > v[0]-.05 and c < v[3]+.05 and d > v[2]-.05 for v in skip): w.box(a, b, c, d, 0, .004, LA if r.random() < .5 else LB, 'f', dens=.06)


def slab(s):
    C = grid(L, 21, 1.3, 1.7); R = [(9.55+3.52*i, 11.1+3.52*i) for i in range(7)]; R0 = [(4.3, 6.6)]
    for p, q, no, sd in (((L, D), (0, D), 0, 0), ((0, 0), (L, 0), 90, 1)):
        low = [c for c in C if c[0] > 50.5] if sd == 0 else []             # the wing stands against the rest
        w, l = windows(s, p, q, no, SP, C, R, LS, DK, .34, 4, lo=8.4); ashlar(w, l, 8.4, SP, [(a, b, c, d) for a, b in C for c, d in R], .26, 5+sd)
        cut(w, 0, l, G, 8.4, [(*c, *R0[0]) for c in low]+[(*c, 1.4, 2.9) for c in low], LS, .34); [(sc.glass(w, *c, *z, -.34, 4, (c[0]-.3, z[0]-.8), None, None), w.box(c[0], c[1], z[0], z[0]+.06, -.34, -.28, DK, 'ft', **K)) for c in low for z in (R0[0], (1.4, 2.9))]; ashlar(w, l, G+.6, 8.4, [(*c, 1.4, 6.6) for c in low], .26, 8+sd)
    w = edge(s, (0, D), (0, 0), 200); w.face(0, D, G, SP, 0, LS, **Q); ashlar(w, D, G+.6, SP, (), .42, 11); v = edge(s, (L, 0), (L, D), 230); v.face(0, D, G, SP, 0, LS, **Q); ashlar(v, D, G+.6, SP, (), .42, 12)
    tube(s, [w.pt(.2, 12.4, .06), w.pt(D-.2, 12.4, .06)], .035, MT, 6, dens=.2)                     # conduit with floodlights
    for u in (.9, 5., 9.4, 13.6): w.box(u-.05, u+.05, 12.4, 13.35, .02, .12, DK, 'flrtb', **K); w.box(u-.2, u+.2, 13.2, 13.5, .1, .55, DK, 'flrtb', **K); w.box(u-.16, u+.16, 13.1, 13.2, .16, .5, 'cream', 'b', **K)
    [tube(s, [w.pt(u, 5.2, .1), w.pt(u, 9.4, .1)], .07, SW if i else MT, 8, dens=.2) for i, u in enumerate((2.4, 2.65, 2.9))]
    O = [(0, D), (0, 0), (L, 0), (L, D)][::-1]; O = [(0, 0), (L, 0), (L, D), (0, D)]                # crown: a green band, then tall concrete panels between fins
    for i, (p, q) in enumerate(zip(O, O[1:]+O[:1])):
        w = edge(s, p, q, 260+i*80); l = math.dist(p, q); w.box(0, l, SP, SP+.42, -.3, -.02, GB, 'ft', **K); w.extrude(0, l, [(-.02, SP+.42), (.06, SP+.42), (.06, ST), (-.4, ST)], PN, 1, 1, **Q); n = round(l/1.72); e = l/n
        for j in range(n+1): u = min(l-.06, max(.06, j*e)); w.box(u-.07, u+.07, SP+.42, ST, .06, .2, CN, 'flr', dens=.09)
        w.box(0, l, ST-.02, ST+.1, -.35, .24, MT, 'flrtb', **K); edge(s, q, p).face(.35, l-.35, 37.7, ST+.1, .35, PN, **K)
    flat_roof(s, box(.35, L-.35, .35, D-.35), 37.8, 'roof'); prism(s, box(25.5, 43.8, 1.6, D-1.2), 37.7, 41.6, BR, .12, 'roof')
    for x0 in (9., 47.5): q = [(x0, 1.2, 38.3), (x0+13, 1.2, 38.3), (x0+13, D-1.2, 39.0), (x0, D-1.2, 39.0)]; up(s, q, 'roofwhite', dens=.1); prism(s, box(x0, x0+13, 1.2, D-1.2), 37.7, 38.3, SW, .15, None); edge(s, (x0+13, D-1.2), (x0, D-1.2), 1).face(0, 13, 38.3, 39., 0, SW, **K)
    for x in (4.6, 65.): prism(s, box(x-.5, x+.5, 5, 8), 37.7, 38.4, MT, .2, MT)


def tower(s):
    n = len(TW); R = [(3.95, 5.05), (7.35, 8.55)]+[(11.65+3.02*i, 12.9+3.02*i) for i in range(6)]; three = lambda *U: [(u+2.05*i, u+2.05*i+1.12) for u in U for i in range(3)]
    for i in range(n):
        p, q = TW[i], TW[(i+1) % n]; l = math.dist(p, q); C = {0: grid(l, 4, 1.12, 5.6, 2.2), 1: grid(l, 8, 1.12, 7.4, 2.0), 3: three(4.4, 16.6, 30.2), 4: grid(l, 8, 1.12, 4, 5), 5: three(3, 10.5), 6: three(3, 12, 20.5)}.get(i, []); rows = R if i in (1, 3) else R[1:] if i in (0, 4, 5) else R[2:]
        rows = [r for r in rows if not (i == 3 and r[0] < 4)]; ops = [(a, b, c, d) for a, b in C for c, d in rows]; low = []
        if i == 3: low = [(XD-1.42, XD+1.42, ZD, ZD+2.72)]+[(u, u+.9, 1.75, 2.6) for u in (4.4, 6.2, 8., 11.4, 13.2)]
        w = edge(s, p, q, 500+i*60); cut(w, 0, l, G, TT-1.25, ops+low, CN, .3)
        for a, b, c, d in ops+low[1:]:
            sc.glass(w, a, b, c, d, -.3, 4, (a-.3, c-.9), None, bool(sc.rng.random() < .3)); t = .05; [w.box(*f, -.3, -.24, SW, g, **K) for f, g in (((a, b, c, c+t), 'ft'), ((a, b, d-t, d), 'fb'), ((a, a+t, c, d), 'fr'), ((b-t, b, c, d), 'fl'))]
        for u in sorted({round(v, 2) for a, b in C for v in (a-.44, b+.44)}): w.box(u-.012, u+.012, 7.0, 28.6, 0, .004, CJ, 'f', dens=.08)   # panel joints
        for k in range(8): z = 7.05+3.02*k+(1.25 if k else 0); w.box(0, l, z-.012, z+.012, 0, .004, CJ, 'f', dens=.08)
        for z, a, b in ((30.05, 0, .05),): w.box(0, l, z, z+.1, a, b, CN, 'ftb', **K)
        m = max(2, round(l/1.5)); e = l/m                                       # notched cornice
        w.extrude(0, l, [(0, TT-1.25), (.0, TT-1.0), (.1, TT-.95), (.1, TT-.5), (.26, TT-.42), (.26, TT), (-.35, TT)], CN, 0, 0, **Q); [w.box((j+.5)*e-.5, (j+.5)*e+.5, TT-.98, TT-.44, .08, .25, CN, 'flrb', dens=.09) for j in range(m)]
        edge(s, q, p, 0).face(.35, l-.35, TT-1.0, TT, .35, CN, **K); street = i in (2, 3, 4)
        if street: w.box(0, l, 4.0 if i != 3 else 3.72, 4.45, 0, .24, CN, 'flrtb', dens=.1)                          # the ledge over the door
        if i in (1, 3):
            z = 14.75; tube(s, [w.pt(.3, z, .06), w.pt(l-.3, z, .06)], .03, MT, 6, dens=.2)
            for u in np.arange(1.2, l-1, 5.2): w.box(u-.05, u+.05, z, z+.85, .02, .1, DK, 'flrtb', **K); w.box(u-.18, u+.18, z+.72, z+1., .08, .5, DK, 'flrtb', **K)
        if i == 3: entrance(s, w)
    flat_roof(s, TW, TT-1., 'roof'); prism(s, CORE if area(CORE) > 0 else CORE[::-1], TT-1.02, CT, CN, .12, 'roof')


area = lambda P: sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1]))


def entrance(s, w):
    """The jail's street door, a few steps below the sidewalk: aluminum doors, black glass above with the name in gold."""
    a, b, z0, z1 = XD-1.42, XD+1.42, ZD, ZD+2.72; d = -.2; t = .06; m0, m1 = XD-.86, XD+.86; ZT = z0+2.02
    w.face(a, b, z0, z1, -2.8, 'dark', dens=.1); w.flat(a, b, z0+.01, -2.8, .02, PC, True, **K); w.flat(a, b, z1-.01, -2.8, d, SW, False, **K); w.side(a, z0, z1, -2.8, d, SW, True, **K); w.side(b, z0, z1, -2.8, d, SW, False, **K)
    for l, r in ((a, m0), (m1, b)): sc.glass(w, l+t, r-t, z0+.1, ZT, d, 0, (a, z0), None, None); w.box(l+t, r-t, ZT+t, z1-t, d-.02, d, DK, 'f', **K)
    w.box(m0+t, m1-t, ZT+t, z1-t, d-.02, d, DK, 'f', **K); w.sign('county', XD+.18, z1-.27, d+.004, 1.05, .15); w.sign('jail', XD+.18, z1-.47, d+.004, .56, .27)
    for u in (a+t/2, m0, m1, b-t/2): w.box(u-t/2, u+t/2, z0, z1, d-.04, d+.05, AL, 'flr', **K)
    for z in (ZT, z1-t): w.box(a, b, z, z+t, d-.04, d+.05, AL, 'ftb', **K)
    w.box(a, m0, z0, z0+.1, d-.04, d+.04, AL, 'ft', **K); w.box(m1, b, z0, z0+.1, d-.04, d+.04, AL, 'ft', **K)
    for l, r in ((m0+.03, XD-.01), (XD+.01, m1-.03)):
        for f in ((l, l+.12, z0+.02, ZT), (r-.12, r, z0+.02, ZT), (l, r, z0+.02, z0+.2), (l, r, z0+.86, z0+1.06), (l, r, ZT-.13, ZT)): w.box(*f, d-.02, d+.02, AL, 'flrtb', **K)
        for lo, hi in ((z0+.2, z0+.86), (z0+1.06, ZT-.13)): sc.glass(w, l+.12, r-.12, lo, hi, d-.01, 0, (a, z0), None, None)
    w.sign('office', (m0+XD)/2, z0+1.62, d+.012, .52, .1); w.sign('monroe', (m0+XD)/2, z0+1.5, d+.012, .48, .07); [w.sign(k, (XD+m1)/2, z0+1.66-.11*i, d+.012, x, .075) for i, (k, x) in enumerate((('records', .42), ('property', .54), ('release', .58)))]; w.box(XD+.03, XD+.07, z0+.95, z0+1.25, d+.02, d+.07, MT, 'flrtb', **K)
    for u, z, wd, h, f in ((XD-2.05, z0+1.72, .66, .98, 'jail_red'), (XD+2.2, z0+1.62, .9, .62, DK)): w.box(u-wd/2, u+wd/2, z-h/2, z+h/2, 0, .015, f, 'flrtb', **K); w.box(u-wd/2+.025, u+wd/2-.025, z-h/2+.025, z+h/2-.025, .015, .019, SW, 'f', **K)
    [w.sign(k, XD-2.05, z0+1.98-.15*i, .022, x, h) for i, (k, x, h) in enumerate((('no', .24, .13), ('tres', .56, .1), ('allv', .42, .085), ('will', .44, .085), ('pros', .56, .085)))]; w.sign('notice', XD+2.2, z0+1.84, .022, .36, .08); [w.box(XD+1.85+.03*(i % 2), XD+2.55-.05*(i % 3), z0+1.70-.07*i, z0+1.725-.07*i, .019, .021, DK, 'f', dens=.4) for i in range(5)]
    # landing, steps up to the sidewalk, rails, planter wall
    g = lambda u, d: max(ZD if d < 4 else -9, HT(*w.pt(u, 0, d)[:2])); slabs = [0, 1.45, 2.9, 4.35]
    for i in range(3):
        for u0, u1 in ((XD-2.4, XD-1.02), (XD-1., XD+1.), (XD+1.02, XD+2.4)): w.box(u0, u1, ZD-.3, max(ZD+.02, min(ZD+.24, max(HT(*w.pt(u, 0, d_)[:2]) for u in (u0, (u0+u1)/2, u1) for d_ in (slabs[i], (slabs[i]+slabs[i+1])/2, slabs[i+1]))+.02)), slabs[i]+.01, slabs[i+1]-.01, PC, 'flrt', dens=.1)
    n = 9; z1_ = HT(*w.pt(XD, 0, 7.4)[:2])
    for i in range(n): w.box(XD-2.4, XD+2.4, ZD-.4, max(ZD+.02+(z1_-ZD)*(i+1)/n, max(HT(*w.pt(XD+a, 0, 4.35+3.05*(i+b)/n)[:2]) for a in (-2.3, -1, 0, 1, 2.3) for b in (0, .5, 1))+.03), 4.35+3.05*i/n, 4.35+3.05*(i+1)/n+(.02 if i < n-1 else .5), PC, 'flrt', dens=.1)
    for u in (XD-2.3, XD, XD+2.3):
        a0, a1 = w.pt(u, ZD+.93, 4.), w.pt(u, z1_+.93, 7.6); tube(s, [a0, w.pt(u, ZD+.93, 4.3), a1, w.pt(u, z1_+.93, 7.95)], .032, AL, 8, dens=.25); tube(s, [w.pt(u, ZD+.5, 4.), w.pt(u, ZD+.5, 4.3), w.pt(u, z1_+.5, 7.6), w.pt(u, z1_+.5, 7.95)], .026, AL, 6, dens=.25); [tube(s, [w.pt(u, z-.05, d_), w.pt(u, z+.93, d_)], .032, AL, 8, dens=.25) for d_, z in ((4., ZD), (5.8, ZD+(z1_-ZD)*.45), (7.95, z1_))]
    for sd in (-1, 1):                                                   # planter beds beside the doors, held by rock-faced walls toward the steps
        u0, u1 = sorted((XD+sd*2.55, XD+sd*7.)); w.box(u0, u1, ZD-.5, ZD+.12, .05, 3.3, RK, 'flrt', dens=.1); w.flat(u0+.1, u1-.1, ZD+.13, .05, 3.2, 'jail_soil', True, **K)
        for k, (u, r_, h) in enumerate(((1.1, .85, 1.7), (2.6, .75, 1.3), (3.8, .6, 1.1))): p_ = w.pt(XD+sd*(2.55+u), 0, 1.4+.3*(k % 2)); sl.bush(s, p_[0], p_[1], ZD+.05, r_, h, sl.GREEN, 700+k+10*(sd > 0), 170)
        x0, x1 = sorted((XD+sd*2.45, XD+sd*3.)); top = z1_+.55; w.box(x0, x1, ZD-.5, top, 3.5, 8., RK, 'flrb', dens=.08); w.box(x0-.08, x1+.08, top, top+.22, 3.4, 8.1, CN, 'flrtb', dens=.1)


def low(s):
    # wing on the Broad Street side: two storeys of ribbon windows over a dark, recessed foot
    P = WING if area(WING) > 0 else WING[::-1]; n = len(P); g = 1.2
    for i, (p, q) in enumerate(zip(P, P[1:]+P[:1])):
        if max(abs(p[1]-D), abs(q[1]-D)) < .9: continue
        w = edge(s, p, q, 900+i*50); l = math.dist(p, q); w.face(0, l, G, 3.6, -1.6 if l > 20 else 0, BR if l > 20 else CN, **Q)
        if l > 20: w.flat(0, l, 3.6, -1.6, 0, CN, False, **Q); [w.box(u-.3, u+.3, G, 3.6, -1.6, -.3, CN, 'flr', **K) for u in np.linspace(.35, l-.35, 7)]; [w.box(a, a+.4, G, 3.6, -1.6, 0, CN, 'flr', **K) for a in (0, l-.4)]
        ops = [(.7, l-.7, a, b) for a, b in ((4.45, 6.0), (7.75, 9.2))]; cut(w, 0, l, 3.6, WZ, ops, CN, .55); m = round((l-1.4)/1.55); e = (l-1.4)/m
        for _, _, a, b in ops:
            for j in range(m): sc.glass(w, .7+j*e, .7+(j+1)*e, a, b, -.55, 4, (.7+j//3*3*e, a-1), None, bool(sc.rng.random() < .35)); w.box(.7+j*e-.05, .7+j*e+.05, a, b, -.55, -.4, BR, 'flr', **K)
        for u in np.arange(4.65, l-1, 4.65): [w.box(u-.012, u+.012, a, b, 0, .004, CJ, 'f', dens=.1) for a, b in ((3.6, 4.45), (6., 7.75), (9.2, WZ))]
        w.box(0, l, WZ-.02, WZ+.08, -.4, .05, MT, 'flrtb', **K); edge(s, q, p).face(0, l, WZ-.6, WZ, .3, CN, **K)
    flat_roof(s, P, WZ-.5, 'roof')
    for u, v in ((8, 9), (12, 5), (13.2, 9), (24, 8), (34, 6)): a = loc(-1452.85, 53.92); prism(s, box(a[0]+u-.7, a[0]+u+.7, D+v-.7, D+v+.7), WZ-.55, WZ+.3, MT, .2, MT)
    # walled yard at the end of the slab, and the triangle by the gate
    for P, top, tag in ((YARD, 4.0, 0), (TRI, 4.1, 1)):
        P = P if area(P) > 0 else P[::-1]
        for i, (p, q) in enumerate(zip(P, P[1:]+P[:1])):
            l = math.dist(p, q); mid = ((p[0]+q[0])/2, (p[1]+q[1])/2)
            if tag == 0 and abs(p[0]) < .1 and abs(q[0]) < .1: continue
            w = edge(s, p, q, 1100+i*20+tag*90); street = mid[0] < -3; wins = []
            if tag and mid[0] < -8: wins = [(u, u+.95, 1.45, 2.4) for u in np.linspace(1.6, l-2.2, 6)]
            cut(w, 0, l, G, top, wins, CN, .28); [sc.glass(w, *v, -.28, 4, (v[0]-.2, .6), None, None) for v in wins]; [w.box(v[0]-.05, v[1]+.05, v[2]-.05, v[3]+.05, 0, .03, SW, f, **K) for v in () for f in 'f']
            w.box(0, l, top-.42, top+.05, -.3, .16, CN, 'flrtb', dens=.1); [w.box(u-.012, u+.012, G, top-.42, 0, .004, CJ, 'f', dens=.1) for u in np.arange(2.4, l-.5, 2.4) if not any(a-.1 < u < b+.1 for a, b, *_ in wins)]
            if tag == 0 and 4 < l < 6 and mid[0] < -8 and mid[1] > 8: w.box(l/2-1.3, l/2+1.3, HT(*mid)+.05, HT(*mid)+2.6, 0, .05, SW, 'flrt', **K)
            if tag == 0: edge(s, q, p).face(0, l, .5, top, .3, CN, **K)
        flat_roof(s, P, 2.4 if tag == 0 else top-.1, 'gravel')
    for x, y, a, b, h in ((-6.5, 8, 2.2, 4.2, 2.3), (-3, 5, 1.3, 1.5, 1.6), (-6.5, 14, 1.6, 1.4, 1.5)): prism(s, box(x-a/2, x+a/2, y-b/2, y+b/2), 2.4, 2.4+h, MT, .2, MT)
    # low blocks inside the ring
    for P, top, rows in ((MID, MZ, [(2.6, 4.2), (6.4, 8.), (10.2, 11.8)]), (LINK, KZ, [(6.4, 8.), (10.2, 11.8), (14., 15.6)])):
        P = P if area(P) > 0 else P[::-1]
        for i, (p, q) in enumerate(zip(P, P[1:]+P[:1])):
            l = math.dist(p, q); w = edge(s, p, q, 1300+i*40); cut(w, 0, l, G, top, [(1., l-1., a, b) for a, b in rows] if l > 12 else [], CN, .3)
            if l > 12: [sc.glass(w, 1.+j*(l-2)/8, 1.+(j+1)*(l-2)/8, a, b, -.3, 4, (0, a-1), None, None) for a, b in rows for j in range(8)]
            w.box(0, l, top-.05, top+.06, -.4, .05, MT, 'flrtb', **K); edge(s, q, p).face(0, l, top-.6, top, .3, CN, **K)
        flat_roof(s, P, top-.5, 'roof')
    for i in range(4):
        for j in range(3): x, y = 33+6.4*i+1.2*j, -5-6*j; prism(s, box(x-.6, x+.6, y-.8, y+.8), MZ-.55, MZ+.15, SW, .2, 'roofwhite')
    prism(s, box(30, 38, -26.5, -21.5), MZ-.55, MZ+1.6, MT, .2, MT)


def safety(s):
    """Public Safety Building: limestone with rows of upright windows, a penthouse and the radio tower."""
    R = [(4.9+3.62*i, 6.75+3.62*i) for i in range(8)]
    for i, (p, q) in enumerate(zip(PSB, PSB[1:]+PSB[:1])):
        l = math.dist(p, q); C = grid(l, round(l/3.05), 1.15, 1.7); w, _ = windows(s, p, q, 1500+i*90, BT, C, R, LS, AL, .24, 2); ashlar(w, l, 0, BT, [(a, b, c, d) for a, b in C for c, d in R], .24, 30+i); w.box(0, l, BT-.05, BT+.12, -.45, .1, MT, 'flrtb', **K); w.box(0, l, BT-1.5, BT-1.2, 0, .05, GB, 'ftb', **K); edge(s, q, p).face(.4, l-.4, BT-.9, BT+.12, .45, CN, **K)
    flat_roof(s, PSB, BT-.8, 'roofwhite'); H = [loc(*p) for p in ((-1386, -42.5), (-1375.6, -40.2), (-1385, -7.8), (-1394, -10.4))]; prism(s, H if area(H) > 0 else H[::-1], BT-.82, BP, BR, .12, 'roof')
    x, y = loc(-1384.4, -31.5); h = 23.; n = 10; W = lambda t: 1.9*(1-t)+.35*t                        # red and white lattice mast
    for k in range(n):
        t0, t1 = k/n, (k+1)/n; a, b, z0, z1 = W(t0), W(t1), BP+h*t0, BP+h*t1; m = 'jail_red' if (k//2) % 2 == 0 else SW; c0, c1 = [[(x+sx*r, y+sy*r) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r in (a, b)]
        for i in range(4): j = (i+1) % 4; tube(s, [(*c0[i], z0), (*c1[i], z1)], .085, m, 5, dens=.2); tube(s, [(*c0[i], z0), (*c1[j], z1)], .045, m, 4, dens=.2); tube(s, [(*c0[j], z0), (*c1[i], z1)], .045, m, 4, dens=.2); tube(s, [(*c1[i], z1), (*c1[j], z1)], .045, m, 4, dens=.2)
    tube(s, [(x, y, BP+h), (x, y, BP+h+4)], .05, SW, 6, dens=.2)


def grounds(s):
    """Spiked fence, the screened sliding gate and its bollards along Plymouth Avenue."""
    def fence(P, no):
        for i, (p, q) in enumerate(zip(P, P[1:])):
            l = math.dist(p, q); w = edge(s, p, q, no+i*10); n = max(1, round(l/2.6)); e = l/n
            for j in range(n):
                g0, g1 = HT(*w.pt(j*e, 0, 0)[:2]), HT(*w.pt((j+1)*e, 0, 0)[:2]); tube(s, [w.pt(j*e, g0-.2, 0), w.pt(j*e, g0+2.5, 0)], .045, FN, 4, dens=.25)
                for h in (.25, 1.95, 2.2): tube(s, [w.pt(j*e, g0+h, 0), w.pt((j+1)*e, g1+h, 0)], .022, FN, 4, dens=.3)
                for k in range(1, 18): u = j*e+e*k/18; g = g0+(g1-g0)*k/18; tube(s, [w.pt(u, g+.08, 0), w.pt(u, g+2.42, 0)], .011, FN, 3, dens=.4)
    A = lambda u, d: tuple(np.array(W3.pt(u, 0, d))[:2]); W3 = edge(s, TW[3], TW[4], 0); gate0, gate1 = loc(-1486.6, 20.8), loc(-1484.4, 12.2)
    fence([gate1, loc(-1482.3, 3.), A(8, 9.2), A(XD-4., 9.2)], 1700); fence([A(XD+4., 9.2), A(40, 9.2)], 1760); fence([loc(-1487.5, 40), loc(-1488.2, 34), gate0], 1800)
    w = edge(s, gate0, gate1, 1850); l = math.dist(gate0, gate1); g = HT(*gate0); w.box(0, l, g+.1, g+3.9, -.06, 0, DK, 'flrtb', **K); edge(s, gate1, gate0).face(0, l, g+.1, g+3.9, .06, DK, **K)
    [w.box(u, u+.1, g+.1, g+3.9, 0, .05, FN, 'flr', dens=.12) for u in np.arange(.05, l-.05, .28)]; [w.box(u-.13, u+.13, g-.2, g+4.2, -.2, .1, MT, 'flrt', **K) for u in (-.1, l+.1)]; tube(s, [w.pt(-7, g+4.1, .02), w.pt(l+1.5, g+4.1, .02)], .14, MT, 8, dens=.15)
    for u in (-3.4, 1., 3.6, 6.4, 10.4): p = w.pt(u, 0, 3.4); z = HT(*p[:2]); lathe(s, (*p[:2], z), [(.42, -.1), (.42, .12), (.27, 1.05), (.24, 1.1), (0, 1.1)], CN, 12, dens=.15)


def build(s): slab(s); tower(s); low(s); safety(s); grounds(s)


TINT = {LS: 'b3a893', LA: 'a99a80', LB: 'bdb5a4', CN: 'aaa698', CJ: '77736a', PN: 'a8a599', GB: '5d7268', FR: '3b3a38', BR: '2e2c2a', DK: '15171a', AL: 'aeb3b5', FN: '15171a', PC: '8f887c', RK: '8b8579', MT: '6f7375', GO: 'c49a45', SW: 'dcdcd6', 'jail_soil': '3a2f27', 'jail_red': 'a8352c'}
PAINT = {CN: ('pale', [.78, .75, .68], .7, .7), LS: ('pale', [.82, .76, .65], .5, .7), RK: ('common', [.62, .59, .53], 1., 1.), LA: ('pale', [.79, .72, .59], .5, .7), LB: ('pale', [.86, .81, .71], .5, .7)}
ROUGH = {DK: .4, AL: .35, MT: .5, FN: .5, BR: .5}
PAVE = 1
_w = lambda u, d: (lambda p, q: (lambda l, t: (p[0]+t[0]*u+t[1]*d, p[1]+t[1]*u-t[0]*d))(1, ((q[0]-p[0])/math.dist(p, q), (q[1]-p[1])/math.dist(p, q))))(TW[3], TW[4])
_cc = lambda P: P if area(P) > 0 else P[::-1]
SITE = dict(id='osm-way-108352072', name='Monroe County Jail and Public Safety Building', origin=P0, deg=DEG, base=BASE, build=build, seed=130,
            solids=[(ST, box(0, L, 0, D)), (TT, _cc(TW)), (MZ, _cc(MID)), (KZ, _cc(LINK)), (BT, PSB), (WZ, _cc(WING)), (4., _cc(YARD)), (4.1, _cc(TRI))]+[(3.2, _cc([_w(XD+a, 3.5), _w(XD+b, 3.5), _w(XD+b, 8.), _w(XD+a, 8.)])) for a, b in ((-3., -2.45), (2.45, 3.))],
            forecourt=_cc([_w(XD-2.4, 0), _w(XD+2.4, 0), _w(XD+2.4, 14), _w(XD-2.4, 14)]), clear=[_cc([_w(2, 0), _w(41, 0), _w(41, 10.5), _w(2, 10.5)]), box(-20, 0, -14, 18)])
