"""The Four Corners: the Wilder Building (1888) and the Powers Building (1869-1891).

Outlines: OSM (ODbL). Heights: USGS LiDAR. Fronts read by eye from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0);
no photo pixels are used. Backs, roofs and the exact number of windows on the far ends are estimates.
Local metres: Wilder +X along Main from its east end, Powers +X along West Main from its west end; +Y into the block.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, openings, rear, skirt, ring
from downtown import K, reveal, dh, fixed, loop, mansard_roof, dentils, bracket, fire_escape
from midtown import local, triangles
from granite import arched

WP = [(-1300.362, 334.997), (-1318.485, 329.826), (-1309.856, 298.853), (-1298.059, 302.12), (-1299.178, 306.168), (-1292.739, 308.023), (-1294.72, 314.978), (-1301.149, 313.166), (-1302.821, 319.032), (-1296.334, 320.864)]; WO = local(WP, WP[0], WP[1])
PP = [(-1401.387, 343.342), (-1354.749, 354.937), (-1382.682, 397.141), (-1419.694, 372.194)]; PO = local(PP, PP[0], PP[1])
PC = 2.6; pv = lambda a, b, t: (a[0]+(b[0]-a[0])*t/math.dist(a, b), a[1]+(b[1]-a[1])*t/math.dist(a, b))
PQ = [PO[0], (PO[1][0]-PC, PO[1][1]), pv(PO[1], PO[2], PC), PO[2], PO[3]]                      # Powers with its cut corner
B = 'wbrick'; edge = lambda s, a, b, uo=0.: Wall(s, (*a, 0), (b[0]-a[0], b[1]-a[1], 0), uo)


# ------------------------------------------------------------------ Wilder
def band(w, L, z, m0, m1, out=.3, h=.5, mat='wtrim', tooth=True):
    w.extrude(0, L, [(0, z), (.08, z+.02), (.08, z+h*.35), (out*.7, z+h*.6), (out, z+h*.68), (out, z+h*.9), (0, z+h)], mat, m0, m1, **K)
    if tooth: dentils(w, 0, L, z-.02, z+h*.42, out*.62, mat, .34, .08)


def rough(w, a, b, z0, z1, d=.0, h=.56, mat='rstone'):
    """Rock-faced sandstone: courses of blocks that stand out by different amounts."""
    n = max(1, round((z1-z0)/h)); e = (z1-z0)/n
    for i in range(n):
        m = max(1, round((b-a)/1.15)); x = a
        for j in range(m): q = (b-a)/m; o = d+.05+.09*float(sc.rng.random()); w.box(x+.012, x+q-.012, z0+i*e+.012, z0+(i+1)*e-.012, d-.02, o, mat, 'flrtb', **K); x += q
    w.face(a, b, z0, z1, d, mat, **K)


def wilder_front(w, L, n, m0, m1, main):
    m = .45; q = (L-2*m)/n; C = [m+(i+.5)*q for i in range(n)]; P = [m+i*q for i in range(n+1)]; hp = .52; f = 'black'
    pair = lambda c, lo, hi, h=.76, g=.17: [(c-g-2*h, c-g, lo, hi), (c+g, c+g+2*h, lo, hi)]
    h2 = (q-2*hp-.34)/4; fl = lambda lo, hi, cs=C: [o for c in cs for o in pair(c, lo, hi, h2)]
    def strip(z0, z1, ops, dep=.34):
        openings(w, 0, L, z0, z1, ops, B, dens=.07); [dh(w, a, b, lo, hi, B, dep, f, fr=.06) for a, b, lo, hi in ops]; [w.box(a-.04, b+.04, lo-.14, lo, 0, .09, 'rstone', 'flrtb', **K) for a, b, lo, hi in ops]
    def squares(z0, z1):
        for c in C:
            a, b = c-q/2+hp+.05, c+q/2-hp-.05; k = max(3, round((b-a)/.55)); e = (b-a)/k
            for i in range(k): x = a+i*e; w.box(x+.07, x+e-.07, z0+.1, z1-.1, 0, .05, 'wtrim', 'flrtb', **K); w.box(x+.17, x+e-.17, z0+.2, z1-.2, .05, .02, 'wtrim', 'f', **K)
    piers = lambda z0, z1, d=.2: [w.box(max(0, x-hp), min(L, x+hp), z0, z1, 0, d, B, 'flrt', **K) for x in P]
    caps = lambda z: [(w.box(max(-.05, x-hp-.07), min(L+.05, x+hp+.07), z, z+.5, 0, .3, 'wtrim', 'flrtb', **K), dentils(w, max(0, x-hp), min(L, x+hp), z+.08, z+.4, .37, 'wtrim', .2, .3)) for x in P]
    strip(6.4, 9.9, fl(7.2, 9.6)); strip(9.9, 13.3, fl(10.6, 12.8)); squares(9.72, 10.36); piers(6.5, 13.0); caps(12.75); band(w, L, 13.25, m0, m1)
    strip(13.7, 16.9, fl(14.2, 16.3)); band(w, L, 16.75, m0, m1)
    for z in (17.2, 20.6, 24.0): strip(z, z+3.4, fl(z+.75, z+2.95))
    squares(20.35, 20.95); squares(23.75, 24.35); squares(27.15, 27.75); piers(17.25, 28.75); caps(28.45)
    r = q/2-hp-.02; zs = 28.95
    for i, c in enumerate(C):                                          # the arcade under the ninth floor
        a, b = (0 if i == 0 else P[i]), (L if i == n-1 else P[i+1]); arched(w, a, b, 27.4, 31.4, c, r, 27.9, zs, B, 0, .34, frame=f); w.box(c-.17, c+.17, 27.9, zs+r*.98, -.3, -.02, B, 'flr', **K)
        for o0, o1, d in ((.0, .16, .1), (.16, .34, .2), (.34, .5, .28)): ring(w, c, zs, r+o0, r+o1, d, 0, B if d < .28 else 'wtrim', 0, math.pi, 14)
    band(w, L, 31.35, m0, m1, .26, .42)
    t = (q-1.5)/3; strip(31.75, 34.3, [(c+(j-1.5)*t+.05, c+(j-.5)*t-.05, 32.2, 33.75) for c in C for j in range(3)], .28); band(w, L, 34.2, m0, m1, .22, .36)
    for i, c in enumerate(C):
        for s in (-1, 1): x = c+s*q/4; arched(w, 0 if i == 0 and s < 0 else x-q/4, L if i == n-1 and s > 0 else x+q/4, 34.5, 37.4, x, .47, 35.0, 36.2, B, 0, .28, frame=f); ring(w, x, 36.2, .47, .68, .09, 0, 'wtrim', 0, math.pi, 10)
    w.extrude(0, L, [(0, 36.02), (.05, 36.04), (.05, 36.2), (0, 36.22)], 'wtrim', m0, m1, **K); band(w, L, 37.35, m0, m1, .3, .5)
    strip(37.8, 40.6, [(c+s*q/4-.45, c+s*q/4+.45, 38.3, 39.85) for c in C for s in (-1, 1)], .28); band(w, L, 40.55, m0, m1, .36, .62)
    w.face(0, L, 41.1, 43.3, 0, B, **K); dentils(w, 0, L, 42.75, 43.2, .2, B, .5, .0); w.extrude(0, L, [(0, 43.2), (.2, 43.24), (.2, 43.55), (.34, 43.7), (.36, 44.0), (-.45, 44.05)], 'wtrim', m0, m1, **K)
    # street level: rough brown sandstone piers with tall shop glass between them
    zt = 5.15; hw = .62
    for x in P: rough(w, max(0, x-hw), min(L, x+hw), 0, zt)
    rough(w, 0, L, zt, 6.1, .02, .48); band(w, L, 6.05, m0, m1, .28, .42, 'wtrim', False); arch = None if main else 3
    for i in range(n):
        a, b = P[i]+hw, P[i+1]-hw; c = (a+b)/2
        if i == arch: continue
        w.flat(a, b, zt, -.5, 0, 'rstone', False, **K); w.side(a, 0, zt, -.5, 0, 'rstone', True, **K); w.side(b, 0, zt, -.5, 0, 'rstone', False, **K)
        if main and i == 0:                                            # Peach Blossom
            fixed(w, a, c, .03, 2.7, -.36, f, (a, .1), 2, True, .09); fixed(w, c, b, .03, 2.7, -.36, f, (a, .1), 2, True, .07); w.box(a, b, 2.7, 3.0, -.45, -.3, 'black', 'fb', **K); w.box(a, b, 3.0, 3.85, -.45, -.2, 'white', 'flrtb', **K); [fixed(w, a+j*(b-a)/2, a+(j+1)*(b-a)/2, 3.85, zt, -.36, f, (a, .1), 2, True) for j in (0, 1)]; w.sign('peach', c, 3.43, -.19, b-a-.35, .5); continue
        boarded = not main and i > 3
        if main and i == 3: w.box(a-.2, b+.2, 3.35, 3.6, -.3, 1.2, 'granite', 'flrtb', **K)
        w.box(a, b, 0, .5, -.45, -.3, 'granite', 'ft', **K); door = (not main and i == 4) or (main and i == 3); x0 = a+1.05 if door else a
        if door: fixed(w, a, x0, .03, 2.6, -.36, f, (a, .1), 2, None, .1); fixed(w, a, x0, 2.6, zt, -.36, f, (a, .1), 2)
        k = 2 if not door else 1
        for j in range(k):
            p0, p1 = x0+j*(b-x0)/k, x0+(j+1)*(b-x0)/k; fixed(w, p0, p1, .5, 1.35, -.36, f, (a, .1), 2) if main else None; fixed(w, p0, p1, 1.35 if main else .5, zt, -.36, f, (a, .1), 2, None)
            if boarded: w.box(p0+.06, p1-.06, .56, zt-.06, -.36, -.345, 'gblock', 'f', **K)              # frosted film over the empty shops
        if boarded and i in (4, 6): w.sign('wilder-lease', (x0+b)/2, 3.4, -.33, 1.0, .42)
    if arch is not None:                                               # the great arched doorway, columns and balcony above it
        a, b = P[arch]+hw, P[arch+1]-hw; c = C[arch]; r = 1.35; zs = 3.05; arched(w, a, b, 0, zt, c, r, .0, zs, 'rstone', .02, 1.5, window=False); w.side(c-r, 0, zs, -1.5, .02, 'rstone', True, **K); w.side(c+r, 0, zs, -1.5, .02, 'rstone', False, **K); ring(w, c, zs, r, r+.38, .2, 0, 'rstone', 0, math.pi, 13); ring(w, c, zs, r+.38, r+.62, .3, 0, 'rstone', 0, math.pi, 13)
        fixed(w, c-r, c, .03, 2.4, -1.35, 'wood', (a, .1), 2, True, .14); fixed(w, c, c+r, .03, 2.4, -1.35, 'wood', (a, .1), 2, True, .14); fixed(w, c-r, c+r, 2.4, zs+r, -1.38, 'wood', (a, .1), 2, True, .1); w.flat(c-r, c+r, .02, -1.5, .2, 'granite', True, **K); w.sign('wilder', c, 5.62, .17, 3.5, .36)
        for x in (P[arch], P[arch+1]): lathe(w.s, w.pt(x, 6.5, .48), [(.42, 0), (.36, .3), (.33, .5), (.31, 5.6), (.42, 5.9), (.46, 6.3)], B, 12); w.box(x-.55, x+.55, 12.8, 13.7, 0, 1.0, 'wtrim', 'flrtb', **K)
        a, b = P[arch]-.5, P[arch+1]+.5; w.box(a, b, 13.45, 13.75, 0, 1.15, 'wtrim', 'flrtb', **K); w.box(a, b, 14.55, 14.7, .95, 1.1, 'wtrim', 'flrtb', **K); [w.box(a+.1+j*(b-a-.3)/13, a+.2+j*(b-a-.3)/13, 13.75, 14.55, .97, 1.07, 'wtrim', 'flr', **K) for j in range(14)]


def wilder(s):
    P = WO; m = edge(s, P[0], P[1]); w = edge(s, P[1], P[2], 31.); L = P[1][0]; D = math.dist(P[1], P[2]); wilder_front(m, L, 4, 0, 1, True); wilder_front(w, D, 7, 1, 1, False)
    for x, y in ((P[0][0]+.32, .32), (L-.3, .3), (P[2][0]-.35, P[2][1]-.3)):                              # round corner turrets from the ninth floor up
        lathe(s, (x, y, 0), [(.12, 29.6), (.45, 30.3), (.72, 31.2), (.8, 31.4), (.66, 31.7), (.66, 34.2), (.74, 34.3), (.74, 34.5), (.66, 34.6), (.66, 37.4), (.78, 37.6), (.78, 37.8), (.66, 37.9), (.66, 40.6), (.8, 41.0), (.68, 41.2), (.68, 43.2), (.84, 43.6), (.84, 44.1), (.5, 44.5), (.0, 44.7)], B, 16)
    S = edge(s, P[2], P[3], 70.); l = math.dist(P[2], P[3])                                               # south end: plain brick, black fire stairs
    for z in [6.4+3.4*i for i in range(10)]: openings(S, 0, l, z, z+3.4, [(1.2, 2.1, z+.8, z+2.7), (6.0, 6.9, z+.8, z+2.7), (9.6, 10.5, z+.8, z+2.7)], B, dens=.15); [dh(S, a, a+.9, z+.8, z+2.7, B, .2, 'black') for a in (1.2, 6.0, 9.6)]
    S.face(0, l, 0, 6.4, 0, B, dens=.15); S.face(0, l, 40.4, 44.0, 0, B, dens=.15)
    for i in range(1, 9, 1): fire_escape(s, S, 3.0, 7.6, (7.0+3.4*i, 10.4+3.4*i))
    for i in range(3, len(P)): rear(s, P[i], P[(i+1) % len(P)], 44.0, B if i < 6 else 'sbrick', 5+i, 20. if i > 5 else 0., 3.4, 3.4)
    for t in triangles(P): s.quad([(*t[0], 43.2), (*t[1], 43.2), (*t[2], 43.2), (*t[2], 43.2)], 'roof', dens=.7)
    loop(s, [(7, 12), (12, 12), (12, 19), (7, 19)], 43.1, 48.2, B, dens=.4); mansard_roof(s, [(7, 12), (12, 12), (12, 19), (7, 19)], 48.2); skirt(s, P[:4], mat='granite')


# ------------------------------------------------------------------ 17 East Main, the low cream front beside it
MP = [(-1287.939, 338.745), (-1300.362, 334.997), (-1296.334, 320.864), (-1302.821, 319.032), (-1301.149, 313.166), (-1294.72, 314.978), (-1292.739, 308.023), (-1280.214, 311.646)]; MO = local(MP, MP[0], MP[1])


def main17(s):
    """Modern skin of long cream bricks with one tall strip of glass, as seen at the edge of the 2024 photo. East of that strip is an estimate."""
    P = MO; L = P[1][0]; w = edge(s, P[0], P[1]); H = 20.6; a, b = L-3.75, L-.45; C = 'longbrick'; w.face(0, a, 3.3, H, 0, C, dens=.08); w.face(b, L, 3.3, H, 0, C, dens=.08); w.face(a, b, 3.3, 4.0, 0, C, **K); reveal(w, a, b, 4.0, H-.1, .22, C); e = (b-a)/3; z = 4.0
    while z < H-.6:
        for h, dark in ((1.05, True), (2.2, False)):
            t = min(z+h, H-.1)
            for j in range(3): (w.box(a+j*e+.03, a+(j+1)*e-.03, z, t, -.2, -.12, 'black', 'f', **K) if dark else fixed(w, a+j*e, a+(j+1)*e, z, t, -.1, 'panel', (a-1, z-.8), fr=.045))
            z = t
    [w.box(a+j*e-.05, a+j*e+.05, 4.0, H-.1, -.2, .03, 'panel', 'flr', **K) for j in range(4)]
    w.extrude(-.0, L, [(0, H-.05), (.35, H), (.35, H+.75), (-.4, H+.8)], 'copper', 0, 0, **K); n = int(L/.6); [w.box(i*L/n-.03, i*L/n+.03, H, H+.76, .35, .4, 'copper', 'flr', **K) for i in range(n+1)]
    w.box(0, L, 3.05, 3.3, -.3, .02, 'granite', 'fb', **K); [w.box(x0, x1, 0, 3.05, -.3, 0, 'granite', 'flr', **K) for x0, x1 in ((0, .7), (4.3, 4.9), (8.3, 8.9), (L-.9, L))]
    for x0, x1, door in ((.7, 4.3, 0), (4.9, 8.3, 1), (8.9, L-.9, 0)):
        d = 1.1 if door else 0; w.box(x0+d, x1, 0, .45, -.3, -.12, 'granite', 'ft', **K); m = (x1-x0-d)/2; [fixed(w, x0+d+j*m, x0+d+(j+1)*m, .45, 3.05, -.18, 'black', (x0, .1), 2, True) for j in (0, 1)]
        if door: fixed(w, x0, x0+d, .03, 3.05, -.18, 'black', (x0, .1), 2, True, .1)
    w.sign('squatchos', 6.6, 3.66, .03, 3.0, .5)
    for i in range(1, len(P)): p, q = P[i], P[(i+1) % len(P)]; edge(s, p, q, i*9.).face(0, math.dist(p, q), 0, H+.4, 0, 'sbrick', dens=.3)
    for t in triangles(P): s.quad([(*t[0], H), (*t[1], H), (*t[2], H), (*t[2], H)], 'roof', dens=.7)
    skirt(s, P[:2], mat='granite')


# ------------------------------------------------------------------ Powers
G, FH, TOP = 5.3, 4.15, 21.9            # street floor, upper storey, foot of the main cornice
Z6, Z7, Z8, ZR = 23.6, 28.5, 33.2, 38.0 # three mansard storeys and the roof
SL = [[(-.05, Z6), (-.16, Z6+1.1), (-.42, Z6+2.4), (-.85, Z6+3.6), (-1.05, Z7-.75)], [(-1.0, Z7), (-1.1, Z7+1.2), (-1.35, Z7+2.5), (-1.7, Z7+3.5), (-1.85, Z8-.7)], [(-1.75, Z8), (-1.75, ZR-.7)]]


def powers_col(w, u, z0, z1, d, r, mat, near=True):
    c = w.pt(u, z0, d); h = z1-z0; lathe(w.s, c, [(r*1.35, 0), (r*1.35, .15), (r, .3), (r*.9, h-.5), (r*1.15, h-.3), (r*1.6, h-.08)] if near else [(r*1.2, 0), (r*.95, .2), (r*.95, h-.4), (r*1.6, h-.08)], mat, 8 if near else 6, dens=.1); w.box(u-r*1.5, u+r*1.5, z1-.08, z1, d-r, d+r*1.6, mat, 'flrb', **K)


def quoin(w, u, z0, z1, hw, mat):
    n = round((z1-z0)/.38); e = (z1-z0)/n; w.box(u-hw, u+hw, z0, z1, 0, .14, mat, 'flr', **K)
    for i in range(n): a = hw+(.07 if i % 2 else -.04); w.box(u-a, u+a, z0+i*e+.03, z0+(i+1)*e-.03, .13, .22, mat, 'flr', **K)


def iron_bays(w, a, b, groups, m0=0, m1=0):
    """Cast-iron front: tall windows with rounded heads between slim columns, a belt of drops over every storey."""
    q = (b-a-(len(groups)+1)*.8)/sum(groups); x = a+.8; P = [a+.4]; C = []
    for g in groups: C.append([x+(i+.5)*q for i in range(g)]); x += g*q+.8; P.append(x-.4)
    hw = q/2-.27; M = 'iron'; cs = [c for g in C for c in g]
    for f in range(4):
        w.s.lite = f > 0; z = G+.55+f*FH; lo, hi = z+.62, z+3.35; ops = [(c-hw, c+hw, lo, hi) for c in cs]; openings(w, a, b, z, z+FH, ops, M, -.12, dens=.08)
        for g in C:
            for i, c in enumerate(g):
                w.side(c-hw, lo, hi, -.42, -.12, M, True, **K); w.side(c+hw, lo, hi, -.42, -.12, M, False, **K); w.flat(c-hw, c+hw, hi, -.42, -.12, M, False, **K); w.flat(c-hw, c+hw, lo, -.42, .0, M, True, dz=.03, **K); sc.sash(w, c-hw, c+hw, lo+.01, hi, -.3, (c-hw-1, z-.3), True, float(sc.rng.choice([0, 0, .3, .5])), None, .06, 'black')
                for s in (-1, 1): e = c+s*hw; p = [(e, hi), (e-s*.36, hi), (e, hi-.36), (e, hi-.36)]; p = p if s < 0 else [p[1], p[0], p[2], p[2]]; w.s.quad([w.pt(*t, -.13) for t in (p if s > 0 else [p[2], p[1], p[0], p[0]])], M, dens=.1)
                w.box(c-hw-.05, c+hw+.05, lo-.4, lo-.08, -.12, -.06, M, 'flrtb', **K)
                if i: u = c-q/2; w.box(u-.24, u+.24, z+.1, lo, -.12, .1, M, 'flrt', **K); powers_col(w, u, lo, hi+.02, -.02, .13, M, f < 1)
        w.extrude(a, b, [(-.12, z+FH-.62), (-.02, z+FH-.6), (-.02, z+FH-.22), (.14, z+FH-.16), (.2, z+FH-.05), (.2, z+FH+.04), (-.12, z+FH+.1)], M, m0, m1, **K); dentils(w, a, b, z+FH-.58, z+FH-.36, .04, M, .42, -.03)
        for u in P: quoin(w, u, z+.1, z+FH-.6, .3, M)
    w.s.lite = False
    # street floor: columns with leafy heads, grey-green shop windows behind
    w.box(a, b, 4.35, 5.3, -.4, .02, M, 'flrb', **K); w.extrude(a, b, [(.02, 5.25), (.2, 5.32), (.2, 5.4), (.42, 5.55), (.45, 5.75), (-.12, 5.85)], M, m0, m1, **K); dentils(w, a, b, 5.3, 5.5, .34, M, .45, .18)
    n = max(2, round((b-a)/2.2)); e = (b-a)/n
    for i in range(n+1): u = min(b-.24, max(a+.24, a+i*e)); powers_col(w, u, 0, 4.36, -.1, .22, M); w.box(u-.3, u+.3, 0, .35, -.4, .2, 'granite', 'flrt', **K)
    for i in range(n): p0, p1 = a+i*e, a+(i+1)*e; w.box(p0, p1, 0, .6, -.5, -.35, 'shopgrey', 'ft', **K); fixed(w, p0, p1, .6, 3.0, -.42, 'shopgrey', (a, .1), 2, None, .1); fixed(w, p0, p1, 3.0, 4.4, -.42, 'shopgrey', (a, .1), 2, None, .1)
    return P, cs


def stone_bays(w, a, b, groups, m0=0, m1=0, shop=True):
    """The first Powers block: rock-faced brown stone with round-headed windows, over a plain modern shop front."""
    M = 'bstone'; q = (b-a-(len(groups)-1)*.7)/sum(groups); x = a; C = []; P = []
    for g in groups: C += [x+(i+.5)*q for i in range(g)]; x += g*q+.7; P.append(x-.35)
    hw = min(.6, q/2-.4)
    for f in range(4):
        z = G+.55+f*FH; e = a
        for i, c in enumerate(C):
            n = b if i == len(C)-1 else (c+C[i+1])/2; arched(w, e, n, z, z+FH, c, hw, z+.72, z+2.75, M, 0, .4, frame='black'); ring(w, c, z+2.75, hw+.02, hw+.3, .13, 0, M, 0, math.pi, 9); w.box(c-.12, c+.12, z+2.75+hw, z+3.05+hw, 0, .2, M, 'flrtb', **K); w.box(c-hw-.12, c+hw+.12, z+.55, z+.72, 0, .14, M, 'flrtb', **K)
            for k in range(5):
                for u0, u1 in ((e, c-hw-.04), (c+hw+.04, n)):
                    if u1-u0 > .2: w.box(u0+.02, u1-.02, z+.78+k*.4, z+1.12+k*.4, 0, .05+.05*float(sc.rng.random()), M, 'flrtb', **K)
            e = n
        w.extrude(a, b, [(0, z+FH-.34), (.12, z+FH-.3), (.12, z+FH-.12), (.24, z+FH-.05), (.24, z+FH+.05), (0, z+FH+.1)], M, m0, m1, **K)
        for u in P[:-1]: quoin(w, u, z+.12, z+FH-.36, .3, M)
    w.box(a, b, 4.5, 5.35, -.3, .06, 'blush', 'flrb', **K); w.extrude(a, b, [(.06, 5.3), (.22, 5.36), (.26, 5.75), (0, 5.85)], M, m0, m1, **K)
    if shop:
        n = max(2, round((b-a)/2.5)); e = (b-a)/n; w.box(a, b, 0, .5, -.35, -.05, 'granite', 'ft', **K)
        for i in range(n): p = a+i*e; w.box(p, p+.18, 0, 4.5, -.3, .02, 'shopgrey', 'flr', **K); fixed(w, p+.18, p+e, .5, 3.6, -.2, 'shopgrey', (a, .1), 2, None, .07); fixed(w, p+.18, p+e, 3.6, 4.5, -.2, 'shopgrey', (a, .1), 2, None, .06)
        w.box(b-.18, b, 0, 4.5, -.3, .02, 'shopgrey', 'flr', **K)
    return P, C


def dormer(w, c, z, n, lvl):
    """Dormer in the curved slate: one or two round-headed windows between small pilasters, a broken pediment over them."""
    M = 'iron'; hw = .5; q = 1.42; W = n*q/2+.12; d = (.02, -.95)[lvl]; back = d-1.2; H = 3.55; zs = z+2.15
    for i in range(n):
        x = c+(i-(n-1)/2)*q; arched(w, x-q/2, x+q/2, z, z+3.0, x, hw, z+.45, zs, M, d, .3, frame='black'); ring(w, x, zs, hw, hw+.16, d+.08, d, M, 0, math.pi, 9)
    for i in range(n+1): x = c+(i-n/2)*q; w.box(x-.13, x+.13, z, z+2.55, d, d+.16, M, 'flrt', **K); w.box(x-.2, x+.2, z+2.5, z+2.95, d, d+.34, M, 'flrtb', **K)
    w.box(c-W, c+W, z, z+3.0, back, d, M, 'lrt', **K); w.box(c-W-.16, c+W+.16, z+2.95, z+3.14, back, d+.42, M, 'flrtb', **K)
    for s in (-1, 1):                                                  # two raking pieces with a gap between them
        a, b = c+s*(W+.16), c+s*.24; za, zb = z+3.14, z+3.14+.34*W+.12; q4 = [(a, za), (b, za), (b, zb), (a, za+.1)]; q4 = q4 if s < 0 else [q4[1], q4[0], q4[3], q4[2]]
        w.s.quad([w.pt(x, h, d+.36) for x, h in q4], M, **K); top = [w.pt(a, za+.1, d+.36), w.pt(b, zb, d+.36), w.pt(b, zb, d-.7), w.pt(a, za+.1, d-.7)]; w.s.quad(top if s < 0 else [top[1], top[0], top[3], top[2]], M, **K); w.side(b, za, zb, d-.7, d+.36, M, s < 0, **K)
    lathe(w.s, w.pt(c, z+3.14, d+.2), [(.16, 0), (.2, .12), (.1, .3), (.17, .42), (.0, .62)], M, 8, dens=.12)


def mansard(w, L, m0, m1, ribs, dorm):
    for lvl, (pr, z) in enumerate(zip(SL, (Z7, Z8, ZR))):
        w.extrude(0, L, pr, 'slates', m0, m1, **K); d = pr[-1][0]; t = pr[-1][1]; n = (SL+[[(-2.2, ZR)]])[lvl+1][0][0]
        w.extrude(0, L, [(d, t), (d+.12, t+.02), (d+.12, t+.3), (d+.4, t+.42), (d+.5, t+.62), (d+.5, t+.74), (n-.02, z+.02)], 'iron', m0, m1, **K); w.extrude(0, L, [(d+.121, t+.1), (d+.14, t+.12), (d+.14, t+.18), (d+.121, t+.2)], 'yellow', m0, m1, **K)
        for u in ribs:                                                 # moulded ribs up the edges of the pavilions, with a thin gilt line
            for (d0, z0), (d1, z1) in zip(pr, pr[1:]):
                for a, b, o, mt in ((-.17, .17, .1, 'iron'), (.17, .21, .07, 'yellow')): w.s.quad([w.pt(u+a, z0, d0+o), w.pt(u+b, z0, d0+o), w.pt(u+b, z1, d1+o), w.pt(u+a, z1, d1+o)], mt, **K)
                for a, r in ((-.17, False), (.17, True)): q = [w.pt(u+a, z0, d0+.1), w.pt(u+a, z0, d0), w.pt(u+a, z1, d1), w.pt(u+a, z1, d1+.1)]; w.s.quad(q if r else [q[1], q[0], q[3], q[2]], 'iron', **K)
    for c, n in dorm:
        dormer(w, c, Z6+.15, n, 0); dormer(w, c, Z7+.12, n, 1)
        for i in range(n): x = c+(i-(n-1)/2)*1.25; w.box(x-.62, x+.62, Z8+.35, Z8+3.0, -1.75, -1.62, 'iron', 'flrtb', **K); fixed(w, x-.48, x+.48, Z8+.55, Z8+1.65, -1.55, 'black', (x-1, Z8)); fixed(w, x-.48, x+.48, Z8+1.65, Z8+2.75, -1.55, 'black', (x-1, Z8))
        W = n*.625+.15; w.box(c-W, c+W, Z8+3.0, Z8+3.22, -1.75, -1.38, 'iron', 'flrtb', **K); w.s.quad([w.pt(c-W, Z8+3.22, -1.42), w.pt(c+W, Z8+3.22, -1.42), w.pt(c, Z8+3.6, -1.42), w.pt(c, Z8+3.6, -1.42)], 'iron', **K)


def eaves(w, L, m0, m1, lions):
    M = 'iron'; w.extrude(0, L, [(0, TOP+.45), (.06, TOP+.47), (.06, TOP+1.05), (.2, TOP+1.1), (.2, TOP+1.2), (.62, TOP+1.28), (.66, TOP+1.5), (.76, TOP+1.66), (.76, TOP+1.74), (-.05, TOP+1.8)], M, m0, m1, **K); dentils(w, 0, L, TOP+.5, TOP+.68, .12, M, .3, .06); w.face(0, L, TOP+.3, TOP+.46, 0, M, **K)
    n = max(1, int(L/.62)); [w.box((i+.5)*L/n-.09, (i+.5)*L/n+.09, TOP+1.02, TOP+1.28, 0, .5, M, 'flrb', **K) for i in range(n)]
    for u in lions: bracket(w, u, TOP+.45, TOP+1.3, .62, .16, M); lathe(w.s, w.pt(u, TOP+1.5, .86), [(.02, -.24), (.17, -.14), (.22, .02), (.18, .16), (.02, .25)], 'yellow', 9)


def tower(s, x, y):
    def stage(h, z0, z1, wins, cap=True):
        o = [(x-h, y-h), (x+h, y-h), (x+h, y+h), (x-h, y+h)]
        for a, b in zip(o, o[1:]+o[:1]):
            w = edge(s, a, b); L = 2*h
            if wins:
                n, lo, zs, r = wins; q = L/n
                for i in range(n): c = (i+.5)*q; arched(w, i*q, (i+1)*q, z0, z1, c, r, lo, zs, 'tower', 0, .25, frame='black'); ring(w, c, zs, r, r+.13, .08, 0, 'tower', 0, math.pi, 9)
            else: w.face(0, L, z0, z1, 0, 'tower', dens=.1)
            for u in (.35, L-.35): w.box(u-.35, u+.35, z0, z1, 0, .13, 'tower', 'flrt', **K)
            w.extrude(0, L, [(.1, z1-.1), (.22, z1), (.22, z1+.15), (.7, z1+.3), (.8, z1+.55), (-.6, z1+.6)], 'tower', 1, 1, **K); [w.box((i+.5)*L/9-.1, (i+.5)*L/9+.1, z1-.1, z1+.28, 0, .55, 'tower', 'flrb', **K) for i in range(9)]
            if cap: w.box(-.6, L+.6, z1+1.35, z1+1.5, .5, .7, 'tower', 'flrtb', **K); [w.box(u-.05, u+.05, z1+.6, z1+1.35, .55, .65, 'tower', 'flr', **K) for u in np.linspace(-.55, L+.55, 19)]
        s.quad([(*p, z1+.58) for p in o], 'roof', dens=.4)
    stage(4.1, 36., 41.0, None, False); stage(4.0, 41.5, 46.0, (3, 42.3, 44.2, .45)); stage(3.6, 46.5, 49.6, (3, 47., 48.3, .42), False); stage(3.6, 50.1, 53.0, (3, 50.6, 51.8, .42)); stage(3.0, 53.5, 56.3, (4, 54.1, 55.3, .36))
    lathe(s, (x, y, 56.9), [(1.2, 0), (1.15, .5), (.7, 1.0), (.25, 1.3), (.12, 1.4)], 'tower', 12); tube(s, [(x, y, 58.), (x, y, 70.)], .07, 'steel', 6, r1=.04); sc.flag(s, x, y, 69.6)


def powers(s):
    Q = PQ; M = edge(s, Q[0], Q[1]); C = edge(s, Q[1], Q[2], 47.); S = edge(s, Q[2], Q[3], 55.); W = edge(s, Q[4], Q[0], 120.); R = 'sbrick'
    L, c, D, l = M.o[0]*0+math.dist(Q[0], Q[1]), math.dist(Q[1], Q[2]), math.dist(Q[2], Q[3]), math.dist(Q[4], Q[0]); t = .518; k = .72; I = 24.6; J = 14.4
    p1, _ = iron_bays(M, 0, I, [4, 4, 4], k, 0); q1, _ = stone_bays(M, I, L, [4, 3, 4], 0, t); q2, _ = stone_bays(S, 0, J, [3, 4], t, 0); p2, _ = iron_bays(S, J, D, [4, 4, 4, 4], 0, .3); stone_bays(C, 0, c, [1], t, t, False)
    # the corner door under a curved metal canopy
    C.side(.45, 0, 4.5, -1.5, 0, 'blush', True, **K); C.side(c-.45, 0, 4.5, -1.5, 0, 'blush', False, **K); [C.box(a, b, 0, 4.5, -.3, .04, 'blush', 'flr', **K) for a, b in ((0, .45), (c-.45, c))]; C.flat(.45, c-.45, 4.5, -1.5, 0, 'yellow', False, **K); C.flat(.45, c-.45, .02, -1.5, .1, 'granite', True, **K); m = c/2; [fixed(C, a, b, .03, 2.5, -1.35, 'wood', (0, .1), 2, True, .14) for a, b in ((.45, m), (m, c-.45))]; fixed(C, .45, c-.45, 2.5, 4.5, -1.35, 'wood', (0, .1), 2, True, .1); C.box(-.1, c+.1, 3.75, 4.5, .04, .75, 'panel', 'flrtb', **K)
    M.sign('powers-lease', L-6.4, 2.6, -.13, 1.5, 1.0); S.sign('powers-lease', 5.2, 2.6, -.13, 1.5, 1.0)
    for w, u in ((M, I), (S, J)):                                      # arched porches where the iron front meets the stone
        for x in (u-1.5, u+1.5): powers_col(w, x, 0, 3.5, .55, .2, 'iron')
        w.box(u-1.8, u+1.8, 3.5, 4.1, 0, .85, 'iron', 'flrtb', **K); ring(w, u, 4.1, .01, 1.5, .7, 0, 'iron', 0, math.pi, 12); ring(w, u, 4.1, 1.3, 1.62, .82, 0, 'iron', 0, math.pi, 12); w.box(u-1.2, u+1.2, 0, 3.5, -.3, .05, 'black', 'flrt', **K); [fixed(w, u-1.1+j*1.1, u+j*1.1, .03, 3.4, .12, 'wood', (u-2, .1), 2, True, .12) for j in (0, 1)]; w.sign('powers', u, 3.8, .865, 3.2, .34)
    # west side: one iron bay on the street, then a bare party wall
    iron_bays(W, l-3.3, l, [1], 0, k); W.face(0, l-3.3, 0, TOP+.45, 0, R, dens=.15); W.face(0, l, TOP+.3, Z6, -.02, R, dens=.15); fw = [(-.05, Z6), (-1.85, ZR)]
    eaves(M, L, k, t, [p1[0], *p1[1:], *q1[:-1], L-.4]+[a+(b-a)*f for a, b in zip(p1, p1[1:]) for f in (.33, .67)]); eaves(C, c, t, t, []); eaves(S, D, t, .3, [.4, *q2[:-1], *p2]+[a+(b-a)*f for a, b in zip(p2, p2[1:]) for f in (.33, .67)]); eaves(W, l, .3, k, [])
    mid = lambda e: [((a+b)/2, 2) for a, b in zip(e, e[1:])]; two = lambda e: [(a+(b-a)*f, 1) for a, b in zip(e, e[1:]) for f in (.27, .73)]; e1 = [I+.2, *q1[:-1], L-.6]; e2 = [.6, *q2[:-1], J-.2]
    mansard(M, L, k, t, [.3, *p1[1:], *q1[:-1], L-.2], two(p1[:3])+mid(p1[2:4])+mid(e1)); mansard(C, c, t, t, [], [(c/2, 1)]); mansard(S, D, t, .3, [.2, *q2[:-1], *p2], mid(e2)+two(p2[:4])+mid(p2[3:])); mansard(W, l, .3, k, [l-3.3, l-.3], [(l-1.9, 1)])
    b = edge(s, Q[3], Q[4]); n = math.dist(Q[3], Q[4]); rear(s, Q[3], Q[4], 36.5, R, 9, 0., 4.1, 4.4)
    ins = lambda d: [tuple(p) for p in inset(Q, d)]; r = ins(2.0); mansard_roof(s, r, ZR+.05)
    d = np.array(PO[2])-PO[1]; tower(s, 17.6, 8.2); o = [(16, 26), (24, 26), (24, 33), (16, 33)]; loop(s, o, ZR-.5, 42.5, R, dens=.4); mansard_roof(s, o, 42.5); skirt(s, Q[:4], mat='granite')


def inset(P, d):
    P = [np.array(p, float) for p in P]; out = []
    for i, p in enumerate(P):
        a, b = p-P[i-1], P[(i+1) % len(P)]-p; a /= np.linalg.norm(a); b /= np.linalg.norm(b); na, nb = np.array([-a[1], a[0]]), np.array([-b[1], b[0]]); m = na+nb; out.append(p+m*d/max(.3, float(m@na)))
    return out


if __name__ == '__main__':
    print(WO); print(PQ)
    for f in (wilder, main17, powers):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
