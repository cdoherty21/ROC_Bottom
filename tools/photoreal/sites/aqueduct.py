"""The Aqueduct Building on the Genesee at Broad Street, headquarters of Constellation Brands since 2024, with Mercury on his tower.

Seven storeys of brick (1880s on), a wing with bands of window under the tower of the 1970s, a lower river wing, and the former factory across the entrance court.
Outlines: OSM ways 108358311 and 166263288 (ODbL). Heights: USGS LiDAR. All sides, the court, the tower and the roof read by eye off a photograph sent by the owner of this game and off photographs by CJS Architects,
the Rochester Business Journal, CoStar, 13WHAM and the Library of Congress (looked at only, no pixels used). Window counts follow the pictures; the back of the Broad Street wing, the low roofs and all
small dimensions are estimates. Company logos and the beer labels on the bridge are left out. Mercury (J. Guernsey Mitchell, 1881) is a simplified figure.
Building frame: origin at the south-west corner on Broad Street, x along Broad Street to the river, y north, z from the entrance court.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, over, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

A, B, C, E, E2, H, I, J = (-1218.9, 232.2), (-1217.5, 226.2), (-1169.6, 225.0), (-1162.7, 266.1), (-1165.0, 275.0), (-1189.3, 268.5), (-1187.2, 260.7), (-1182.3, 240.6)
F, GG = (-1168.8, 288.0), (-1192.6, 281.7); BASE = 3.1; DEG = frame_of(B, C)[0]; pt = lambda *q: local(list(q), B, C)
M = pt(B, C, E, E2, H, I, J, A); N = pt(H, E2, F, GG); EXT = pt(GG, F, (-1170.6, 295.0), (-1194.4, 288.9))
B2 = pt((-1238.0, 264.8), (-1210.4, 271.1), (-1199.4, 273.6), (-1201.7, 283.6), (-1240.3, 274.84)); ST = pt((-1209.3, 266.4), (-1202.1, 268.1), (-1203.3, 272.8), (-1210.4, 271.1)); EP = pt((-1200.6, 261.8), (-1195.3, 263.2), (-1198.1, 273.9), (-1203.3, 272.8)); LO = pt((-1240.3, 274.84), (-1201.7, 283.6), (-1206.0, 297.9), (-1241.8, 288.4))
TC = pt((-1183.1, 271.6))[0]
R1, R2, BU, FR, MR, CC, SL, LF, GR, PX, TE, CU, WH, DK, RS, TN = ('aqueduct_'+n for n in ('red', 'pale', 'buff', 'sash', 'maroon', 'concrete', 'sill', 'cap', 'green', 'panel', 'terracotta', 'mercury', 'cream', 'dark', 'stone', 'tower'))
TINT = {R1: '7c4334', R2: 'a06850', TN: '8a4b39', RS: '8b8880', BU: 'b98a72', FR: '23302c', MR: '5d1f22', CC: 'b3ab97', SL: '7d6a5c', LF: '3c3a38', GR: '25493a', PX: '1c1f22', TE: '8a452e', CU: '4f7f70', WH: 'd8d0b6', DK: '26282a'}
PAINT = {R1: ('common', [1.2, .64, .46], .8, .7), R2: ('common', [1.62, 1.02, .76], .8, .45), TN: ('common', [1.4, .74, .52], .8, .45), RS: ('rubble', [.9, .88, .84], .9, 1)}
ROUGH = {FR: .45, MR: .5, PX: .3, CU: .6, GR: .5}
T, TN_, G, FL = 31.3, 18.4, -6.6, 4.36; ROW = [28.5-FL*k for k in range(7)]                            # T main roof, TN_ river wing; window centres from the top down


def lip(w, u0, u1, z0, z1, d1, mat):
    """Metal coping on a parapet, closed at the back where the roof looks at it."""
    w.box(u0, u1, z0, z1, -.4, d1, mat, 'flrtb', **K); w.s.quad([w.pt(u1, z0-.3, -.4), w.pt(u0, z0-.3, -.4), w.pt(u0, z1, -.4), w.pt(u1, z1, -.4)], mat, dens=.2)


def hung(w, c, h, lo, hi, fr, d=-.2):
    """Dark double-hung window."""
    sc.glass(w, c-h, c+h, lo, hi, d, 0, (c-h-1.1, lo-.9), float(sc.rng.choice([0, 0, 0, .25, .5])), None); m = (lo+hi)/2
    w.box(c-h, c+h, m-.05, m+.05, d, d+.06, fr, 'ftb', dens=.2); [w.box(u-.05, u+.05, lo, hi, d, d+.06, fr, 'flr', dens=.2) for u in (c-h+.05, c+h-.05)]; w.box(c-h, c+h, hi-.1, hi, d, d+.06, fr, 'fb', dens=.2)


def wall(w, a, b, n, mat, rows, top, bottom, h=.62, H_=1.36, pil=False, first=None, sill=SL):
    """Brick front with n windows in every row."""
    e = (b-a)/n; X = [a+(i+.5)*e for i in range(n)]; z = top
    for r in rows:
        lo, hi = r-H_, r+H_; nz = max(bottom, lo-.75)
        if hi > top or lo < bottom: continue
        cells(w, a, b, nz, z, mat, [(c, h, lo, hi, 0) for c in X], 0, .2)
        for c in X: hung(w, c, h, lo, hi, FR); w.box(c-h-.12, c+h+.12, lo-.16, lo, 0, .08, sill, 'flrtb', dens=.2); w.box(c-h-.1, c+h+.1, hi, hi+.26, 0, .02, sill, 'f', dens=.2)
        z = nz
    if z > bottom+.01: w.face(a, b, bottom, z, 0, mat, **Q)
    if pil:
        for i in range(n+1): c = min(b-.3, max(a+.3, a+i*e)); w.box(c-.3, c+.3, bottom, 25.9, 0, .14, mat, 'flrt', dens=.16)


def crown(w, a, b, mat, belt=True):
    lip(w, a-.02, b+.02, T-.28, T+.04, .1, LF)
    if belt: w.box(a, b, 26.0, 26.35, 0, .2, mat, 'flrtb', **K); w.box(a, b, 25.72, 26.0, 0, .12, mat, 'flrb', **K); n = round((b-a)/.55); [w.box(a+(i+.3)*(b-a)/n, a+(i+.7)*(b-a)/n, 25.45, 25.72, 0, .12, mat, 'flrb', dens=.2) for i in range(n)]


def ribbon(w, L, rows, top, bottom, n):
    """Floors of window from end to end between brick bands edged in concrete."""
    z = top
    for r in rows:
        lo, hi = r-1.25, r+1.25
        if lo < bottom: break
        w.face(0, L, hi+.14, z, 0, R2, **Q); w.box(0, L, hi, hi+.16, -.2, .05, CC, 'flrtb', **K); w.box(0, L, lo-.16, lo, -.25, .05, CC, 'flrtb', **K); lights(w, .05, L-.05, lo, hi, -.12, FR, None, n, .68, 2., .09); w.box(0, .06, lo, hi, -.3, 0, FR, 'fr', dens=.2); w.box(L-.06, L, lo, hi, -.3, 0, FR, 'fl', dens=.2); w.side(0, lo, hi, -.3, 0, FR, False, dens=.2); w.side(L, lo, hi, -.3, 0, FR, True, dens=.2); z = lo-.16
    w.face(0, L, bottom, z, 0, R2, **Q)


def main(s):
    low = dict(s=4.2, e=.3, w=-.8)
    w = edge(s, M[0], M[1], 1); L = math.dist(M[0], M[1]); wall(w, 0, L, 18, R1, ROW[:6], T, low['s'], .6, 1.3, True); w.face(0, L, -1.6, low['s'], 0, RS, **Q); crown(w, 0, L, R1)                     # Broad Street
    w = edge(s, M[1], M[2], 2); L = math.dist(M[1], M[2]); m = 18.2; wall(w, 0, m, 6, R1, ROW, T, low['e'], .62); wall(w, m, L, 7, R2, ROW, T, low['e'], .58); w.face(0, L, G, low['e'], .0, RS, **Q); crown(w, 0, m, R1); crown(w, m, L, R2, False)      # the river
    w.sign('side', 5.2, ROW[4]+2.2, .12, 6.4, .8); w.box(m-.05, m+.05, low['e'], T, 0, .05, R1, 'flr', **K)
    w = edge(s, M[2], M[3], 3); L = math.dist(M[2], M[3]); ribbon(w, L, ROW, T, low['e'], 5); w.face(0, L, G, low['e'], 0, RS, **Q); crown(w, 0, L, R2, False)
    w = edge(s, M[3], M[4], 4); L = math.dist(M[3], M[4]); ribbon(w, L, ROW[:3], T, TN_-.2, 10); crown(w, 0, L, R2, False)
    w = edge(s, M[4], M[5], 5); L = math.dist(M[4], M[5]); ribbon(w, L, ROW, T, low['w'], 4); crown(w, 0, L, R2, False)                                          # court side
    w = edge(s, M[5], M[6], 6); L = math.dist(M[5], M[6]); wall(w, 0, L, 7, R1, ROW, T, low['w'], .58); crown(w, 0, L, R1, False)
    w = edge(s, M[6], M[7], 7); L = math.dist(M[6], M[7]); wall(w, 0, L, 12, R1, ROW, T, low['w'], .6, 1.36, True); crown(w, 0, L, R1)
    w = edge(s, M[7], M[0], 8); L = math.dist(M[7], M[0]); wall(w, 0, L, 2, R1, ROW[:6], T, 4.3, .85, 1.4); crown(w, 0, L, R1); entrance(s, w, L)
    flat_roof(s, M, T-.3, 'roof')


def entrance(s, w, L):
    """West end: glass doors under a green iron canopy with the company's name on it."""
    w.face(0, L, 3.9, 4.3, 0, R1, **Q); w.face(0, .5, -.8, 3.9, 0, R1, **Q); w.face(L-.5, L, -.8, 3.9, 0, R1, **Q); w.box(.5, L-.5, -.8, .95, -.4, 0, CC, 'ft', **K); lights(w, .5, L-.5, .95, 3.9, -.3, GR, GR, 5, .76, 4., .1)
    w.box(-.5, L+.5, 4.05, 4.3, 0, 2.3, GR, 'flrtb', **K); w.box(-.55, L+.55, 3.95, 4.5, 2.2, 2.36, GR, 'flrtb', **K); w.sign('door', L/2, 4.82, 2.3, 5.6, .55)
    for u in (.35, L/2, L-.35): w.box(u-.09, u+.09, 4.3, 7.6, 0, .16, GR, 'flrt', dens=.2); tube(s, [w.pt(u, 7.1, .15), w.pt(u, 4.5, 2.1)], .05, GR, 5); ring = [(0, 7.5), (.16, 7.65), (.2, 7.85), (.08, 8.05), (0, 8.1)]; x, y, _ = w.pt(u, 0, .1); lathe(s, (x, y, 0), ring, GR, 8)
    for u in (.5, L-.5): tube(s, [w.pt(u, .2, 2.2), w.pt(u, 4.05, 2.2)], .07, GR, 6)


def river_wing(s):
    for i, (a, b, n, lo) in enumerate(((N[1], N[2], 4, 1.2), (N[2], N[3], 8, -1.4), (N[3], N[0], 5, -1.4))):
        w = edge(s, a, b, 20+i*7); L = math.dist(a, b); top = TN_; arch(w, L, n, [15.6, 11.5, 7.4, 3.3] if i == 1 else [15.6, 11.5, 7.4, 3.3, -.3][:5 if i == 0 else 4], top, lo if i else -1.9, TN, .5, 1.15, FR)
        if i == 0: w.face(0, L, G, -1.9, 0, RS, **Q)
        lip(w, -.05, L+.05, top-.1, top+.16, .12, LF); w.box(0, L, top-.75, top-.5, 0, .1, TN, 'flrtb', **K)
        if i == 1: w.sign('park', L-6.5, 13.55, .1, 5.4, .7)
    flat_roof(s, N, TN_-.15, 'roof')
    x, y = TC; c, k = math.cos(math.radians(RT)), math.sin(math.radians(RT)); q = lambda a, b: (x+a*c-b*k, y+a*k+b*c); prism(s, [q(-5.6, 1.), q(-2.1, 1.), q(-2.1, 6.), q(-5.6, 6.)], TN_-.2, TN_+3.4, TN, .15, 'roof'); prism(s, [q(6, 7), q(7.6, 7), q(7.6, 8.4), q(6, 8.4)], TN_-.2, TN_+1.1, CC, .2, CC)
    # low shop toward the park, planted roof
    z = 3.1
    for i in (1, 2, 3):
        a, b = EXT[i], EXT[(i+1) % 4]; w = edge(s, a, b, 60+i); L = math.dist(a, b); w.face(0, L, 2.3, z, 0, TN, **Q); lip(w, -.05, L+.05, z, z+.15, .12, LF)
        if i == 1: w.face(0, L, G, -1.4, 0, RS, **Q); w.face(0, L, -1.4, 2.3, 0, TN, **Q)
        else:
            w.face(0, .8, -2., 2.3, 0, TN, **Q); w.face(L-.8, L, -2., 2.3, 0, TN, **Q); w.box(.8, L-.8, -2., -1.2, -.3, 0, CC, 'ft', **K); lights(w, .8, L-.8, -1.2, 2.3, -.25, PX, None, round(L/1.7), .76, 4., .08); w.box(.3, L-.3, 1.75, 1.95, 0, 1.5, PX, 'flrtb', **K)
            n = round(L/3); [tube(s, [w.pt(.6+j*(L-1.2)/n, 2.8, .05), w.pt(.6+j*(L-1.2)/n, 1.95, 1.4)], .025, PX, 4) for j in range(n+1)]
    flat_roof(s, EXT, z-.05, GR)


def arch(w, L, n, rows, top, bottom, mat, h, H_, fr):
    """Brick front of a mill: windows under low arches, rough sills."""
    e = L/n; X = [(i+.5)*e for i in range(n)]; z = top; rise = .24
    for r in rows:
        lo, hi = r-H_, r+H_; nz = max(bottom, lo-.7)
        if lo < bottom+.05: continue
        p = lambda c: [(c-h+2*h*i/4, hi+rise*(1-(i/2-1)**2)) for i in range(5)]
        x = 0; w.face(0, L, nz, lo, 0, mat, **Q); tp = hi+rise+.02; w.face(0, L, tp, z, 0, mat, **Q)
        for c in X: w.face(x, c-h, lo, tp, 0, mat, **Q); x = c+h; over(w, p(c), tp, mat, 0., .2); w.side(c-h, lo, hi, -.2, 0, mat, True, **K); w.side(c+h, lo, hi, -.2, 0, mat, False, **K); hung(w, c, h, lo, hi, fr); w.face(c-h, c+h, hi, hi+rise, -.18, fr, dens=.2); w.box(c-h-.1, c+h+.1, lo-.16, lo, -.2, .1, SL, 'flrtb', dens=.2); hd = [(c-(h+.1)*(1-i/2), hi+.06+rise*(1-(i/2-1)**2)) for i in range(5)]; [w.s.quad([w.pt(a[0], a[1], .02), w.pt(b[0], b[1], .02), w.pt(b[0], b[1]+.22, .02), w.pt(a[0], a[1]+.22, .02)], mat, **K) for a, b in zip(hd, hd[1:])]
        w.face(x, L, lo, tp, 0, mat, **Q); z = nz
    if z > bottom+.01: w.face(0, L, bottom, z, 0, mat, **Q)


def factory(s):
    """The former factory on the north side of the court: twelve arched windows in six storeys under a panelled brick frieze."""
    top = 26.3; rows = [23.4-4.05*k for k in range(6)]
    for i, n in ((0, 12), (2, 3), (3, 13), (4, 4)):
        a, b = B2[i], B2[(i+1) % 5]; w = edge(s, a, b, 100+i*3); L = math.dist(a, b); lo = -1.4 if i in (2, 3) else -.9; arch(w, L, n, rows if i != 3 else rows[:3], top, lo if i != 3 else 11., R1 if i == 3 else TN, .6, 1.3, MR)
        lip(w, -.08, L+.08, top-.05, top+.14, .2, LF); w.box(0, L, top-1.35, top-1.2, 0, .12, TN, 'flrtb', **K); w.box(0, L, top-.25, top-.05, 0, .14, TN, 'flrtb', **K)
        m = round(L/.5); [w.box((j+.18)*L/m, (j+.82)*L/m, top-1.08, top-.38, 0, .06, TN, 'flrtb', dens=.16) for j in range(m)]; [w.box(u-.35, u+.35, top+.1, top+.75, -.5, .15, TN, 'flrtb', **K) for u in ((.35, L*.25, L*.55, L*.86) if i == 0 else ())]
    flat_roof(s, B2, top-.1, 'roof')
    for o, z, name in ((ST, 29.3, 0), (EP, 25.4, 1)):
        for i in range(4):
            a, b = o[i], o[(i+1) % 4]; w = edge(s, a, b, 130+i+name*9); L = math.dist(a, b)
            if name and i < 2: arch(w, L, (1, 3)[i], [22.4-4.05*k for k in range(5)], z, -.9, TN, .6, 1.3, MR)
            else: w.face(0, L, -1.4, z, 0, TN, **Q)
            lip(w, -.05, L+.05, z-.05, z+.15, .12, LF)
        flat_roof(s, o, z-.05, 'roof')
    x, y = B2[2]; prism(s, [(x-4.5, y+1.5), (x-1.7, y+1.5), (x-1.7, y+4.3), (x-4.5, y+4.3)], 26.2, 29.9, CC, .2, CC); prism(s, [(x-16, y-1), (x-13.5, y-1), (x-13.5, y+.8), (x-16, y+.8)], 26.2, 27.5, CC, .2, CC)
    for i, n in ((1, 3), (2, 6), (3, 3)):
        a, b = LO[i], LO[(i+1) % 4]; w = edge(s, a, b, 160+i); L = math.dist(a, b); lip(w, -.05, L+.05, 14.85, 15.05, .12, LF); rows_ = [(8.9, 11.5), (4.6, 7.2), (.3, 2.9)]; z = 14.9; e = L/n
        for lo, hi in rows_: cells(w, 0, L, lo-.6, z, TN if i == 1 else CC, [((j+.5)*e, 1.25, lo, hi, 0) for j in range(n)], 0, .25); [lights(w, (j+.5)*e-1.25, (j+.5)*e+1.25, lo, hi, -.15, FR, None, 3, .6, 2., .07) for j in range(n)]; z = lo-.6
        w.face(0, L, -1.6, z, 0, TN if i == 1 else CC, **Q)
    flat_roof(s, LO, 14.85, 'roof')


def links(s):
    """Glass bridges between the two buildings, and the long covered bridge to the entrance with its round plaques (left blank)."""
    a, b = pt((-1196.6, 268.2), (-1188.6, 266.0)); d = np.array(b)-a; L = np.hypot(*d); u = d/L; n = np.array([-u[1], u[0]])*3.2; o = [tuple(a), tuple(b), tuple(np.array(b)+n), tuple(np.array(a)+n)]
    for i in (0, 2):
        w = edge(s, o[i], o[i+1], 200+i); z = 4.2
        while z < 20.5: w.box(0, L, z, z+.9, -.1, .05, DK, 'ftb', **K); lights(w, 0, L, z+.9, z+4.05, -.05, DK, None, 5, .7, 3., .08); z += 4.05
        w.box(0, L, z, z+.35, -.3, .05, DK, 'ftb', **K)
    flat_roof(s, o, z+.3, 'roof'); s.quad([(*o[0], 4.2), (*o[3], 4.2), (*o[2], 4.2), (*o[1], 4.2)], DK, dens=.2)
    a, b = pt((-1199.9, 262.1), (-1193.0, 238.2)); d = np.array(b)-a; L = np.hypot(*d); u = d/L; n = np.array([-u[1], u[0]])*2.6; o = [tuple(a), tuple(b), tuple(np.array(b)+n), tuple(np.array(a)+n)]
    for i in (0, 2):
        w = edge(s, o[i], o[i+1], 210+i); w.box(0, L, 3.0, 3.25, -.1, .05, DK, 'ftb', **K); w.box(0, L, 5.75, 6., -.1, .05, DK, 'ftb', **K); m = 8; e = L/m
        for j in range(m): w.face(j*e+.06, (j+1)*e-.06, 3.25, 5.75, 0, WH, **K); c = (j+.5)*e; P = [(c+1.02*math.cos(t), 4.5+1.02*math.sin(t)) for t in np.linspace(0, 2*math.pi, 17)]; [w.s.quad([w.pt(c, 4.5, .03), w.pt(*p, .03), w.pt(*q, .03), w.pt(*q, .03)], DK if j % 2 else GR, dens=.2) for p, q in zip(P, P[1:])]; w.box((j+1)*e-.06, (j+1)*e+.06, 3.25, 5.75, -.05, .05, DK, 'flr', dens=.2)
    s.quad([(*q, 6.) for q in o], DK, dens=.2); s.quad([(*o[0], 3.), (*o[3], 3.), (*o[2], 3.), (*o[1], 3.)], DK, dens=.2)
    for t in (.35, .68): q = np.array(a)+d*t+n/2; prism(s, [(q[0]-.3, q[1]-.3), (q[0]+.3, q[1]-.3), (q[0]+.3, q[1]+.3), (q[0]-.3, q[1]+.3)], -1.2, 3., CC, .15, None)


RT = math.degrees(math.atan2(N[1][1]-N[0][1], N[1][0]-N[0][0]))


def tower(s):
    """Brick shaft with concrete corners, a flared balcony, an open belfry and a concrete cap."""
    c, k = math.cos(math.radians(RT)), math.sin(math.radians(RT)); q = lambda a, b: (TC[0]+a*c-b*k, TC[1]+a*k+b*c); sq = lambda r: [q(-r, -r), q(r, -r), q(r, r), q(-r, r)]; r = 1.72; Z = 40.4
    for i in range(4):
        o = sq(r); w = edge(s, o[i], o[(i+1) % 4], 300+i); L = 2*r; f = .42; w.face(f, L-f, TN_-.3, Z, -.1, TN, **Q); [w.box(a, b, TN_-.3, Z, -.1, 0, CC, 'flr', **K) for a, b in ((0, f), (L-f, L))]; w.box(f, L-f, 31.6, 32.1, -.1, .0, CC, 'ftb', **K)
        for u in (L/2-.62, L/2, L/2+.62): w.box(u-.1, u+.1, 37.4, Z, -.1, -.01, CC, 'flrb', dens=.2)
    def ringed(r0, z0, r1, z1, m):
        a, b = sq(r0), sq(r1); [s.quad([(*a[i], z0), (*a[(i+1) % 4], z0), (*b[(i+1) % 4], z1), (*b[i], z1)], m, **K) for i in range(4)]
    ringed(r, Z, r+.2, Z+.9, CC); ringed(r+.2, Z+.9, r+.68, Z+1.7, CC); ringed(r+.68, Z+1.7, r+.68, Z+2., CC); s.quad([(*p, Z+2.) for p in sq(r+.68)], CC, dens=.2); zb = Z+2.
    for i in range(4):
        o = sq(r+.62); w = edge(s, o[i], o[(i+1) % 4], 320+i); L = 2*(r+.62); w.box(0, L, zb+.72, zb+.95, -.16, 0, CC, 'flrtb', **K); [w.box(u-.09, u+.09, zb, zb+.72, -.14, -.02, CC, 'flr', dens=.2) for u in np.linspace(.09, L-.09, 8)]
        o = sq(1.5); w = edge(s, o[i], o[(i+1) % 4], 330+i); L = 3.; p = curve(L/2, zb+1.9, .95, 1, 4); w.face(0, L/2-.95, zb, zb+1.9, 0, TN, **Q); w.face(L/2+.95, L, zb, zb+1.9, 0, TN, **Q); w.face(0, L/2-.95, zb+1.9, zb+3.4, 0, TN, **Q); w.face(L/2+.95, L, zb+1.9, zb+3.4, 0, TN, **Q); over(w, p, zb+3.4, TN, 0., .35); w.side(L/2-.95, zb, zb+1.9, -.35, 0, TN, True, **K); w.side(L/2+.95, zb, zb+1.9, -.35, 0, TN, False, **K); w.face(.35, L/2-.95, zb, zb+3.4, -.35, TN, **Q) if 0 else None
        for g in (0, 1):                                                       # inside of the piers
            a, b = ((.35, L/2-.95), (L/2+.95, L-.35))[g]; w.s.quad([w.pt(b, zb, -.35), w.pt(a, zb, -.35), w.pt(a, zb+3.4, -.35), w.pt(b, zb+3.4, -.35)], TN, **Q)
    zc = zb+3.4; s.quad([(*p, zc) for p in sq(1.5)][::-1], DK, dens=.2); ringed(1.5, zc, 1.92, zc+.45, CC); ringed(1.92, zc+.45, 1.05, zc+3.5, CC); ringed(1.0, zc+3.5, .72, zc+4.3, CC); s.quad([(*p, zc+3.5) for p in sq(1.05)], CC, dens=.2); s.quad([(*p, zc+4.3) for p in sq(.72)], CC, dens=.2); mercury(s, zc+4.3)


def mercury(s, z0):
    """Mercury running north, one foot on a puff of wind, purse held high, staff in the other hand: about 6.4 m with the raised arm."""
    f = np.array([0., 1., 0.]); r = np.array([1., 0., 0.]); up_ = np.array([0., 0., 1.]); k = 1.0; O = np.array([TC[0], TC[1], z0]); P = lambda a, b, h: O+f*a*k+r*b*k+up_*h*k
    def limb(*q, n=8):                                                     # (point, radius) pairs
        for (a, ra), (b, rb) in zip(q, q[1:]): tube(s, [a, b], ra*k, CU, n, r1=rb*k, dens=.3)
        for a, ra in q: ball(a, ra)
    def ball(a, ra, sq=1.): lathe(s, tuple(a), [(0, -ra*sq), (ra*.72, -ra*.7*sq), (ra, 0), (ra*.72, ra*.7*sq), (0, ra*sq)], CU, 8, .3)
    lathe(s, tuple(O), [(.72, 0), (.66, .16), (.42, .3), (.2, .38), (.13, .62)], CU, 10, .3)
    limb((P(.05, 0, .62), .10), (P(0, 0, .85), .11), (P(.03, 0, 1.25), .17), (P(.12, 0, 1.85), .17), (P(.02, 0, 2.3), .23), (P(.0, .05, 2.85), .27)); limb((P(.05, 0, .62), .1), (P(.36, 0, .66), .07))                                       # standing leg and foot
    limb((P(-.02, -.12, 2.85), .26), (P(-.28, -.15, 2.3), .22), (P(-.42, -.15, 1.95), .16), (P(-.85, -.15, 2.0), .16), (P(-1.3, -.15, 2.16), .09), (P(-1.48, -.15, 1.92), .06))                                                            # trailing leg
    limb((P(0, -.03, 2.85), .32), (P(.05, -.03, 3.2), .27), (P(.06, -.03, 3.65), .36), (P(.02, -.03, 3.95), .33), (P(.02, -.03, 4.12), .14), n=10)                                                                                        # body
    limb((P(.03, .32, 3.95), .14), (P(.22, .34, 4.5), .11), (P(.42, .3, 5.15), .08), (P(.46, .3, 5.3), .09)); limb((P(.5, .3, 5.42), .15), (P(.52, .3, 5.72), .07))                                                                       # raised arm with the purse
    limb((P(0, -.38, 3.95), .14), (P(-.24, -.46, 3.45), .11), (P(.25, -.4, 3.15), .08)); tube(s, [P(.45, -.42, 2.8), P(.02, -.42, 4.1)], .035, CU, 5); [ball(P(.1+.08*j, -.42, 3.95-.24*j), .1) for j in range(3)]                          # bent arm with the staff
    ball(P(.05, -.02, 4.38), .24, 1.15); lathe(s, tuple(P(.05, -.02, 4.47)), [(0, -.01), (.36, 0), (.34, .05), (.23, .08), (.17, .24), (0, .3)], CU, 10, .3)                                                                                        # head and hat
    def wing(a, d, h, l):
        q = [P(a, h, l), P(a-d*.5, h*1.5, l+d*.1), P(a-d, h*1.6, l+d*.55), P(a-d*.3, h*1.1, l+d*.38)]; s.quad(q, CU, dens=.3); s.quad(q[::-1], CU, dens=.3)
    for g in (-1, 1): wing(.0, .42, g*.2, 4.5); wing(-.02, .45, g*.1, .95)


def rooftop(s):
    """What stands on the main roof: the new terrace rooms in rust-red panels, two brick shafts, machines, and the company's lettering on its frame."""
    a, b = np.array(M[5]), np.array(M[6]); u = (b-a)/math.dist(a, b); n = np.array([-u[1], u[0]]); at = lambda x, y: tuple(a+u*x+n*y); o = [at(4.2, 1.4), at(19.6, 1.4), at(19.6, 9.4), at(4.2, 9.4)]; z = T-.3
    for i in range(4):
        w = edge(s, o[i], o[(i+1) % 4], 400+i); L = math.dist(o[i], o[(i+1) % 4]); w.face(0, L, z, z+1.1, 0, TE, **K); w.face(0, L, z+3.3, z+4.1, 0, TE, **K); w.face(0, .7, z+1.1, z+3.3, 0, TE, **K); w.face(L-.7, L, z+1.1, z+3.3, 0, TE, **K); lights(w, .7, L-.7, z+1.1, z+3.3, -.05, PX, None, max(3, round(L/2)), None, 3., .08); lip(w, -.15, L+.15, z+4.1, z+4.35, .2, DK)
    flat_roof(s, o, z+4.3, CC); prism(s, [at(.6, .4), at(4.2, .4), at(4.2, 4.6), at(.6, 4.6)], z, z+5.2, TN, .12, CC)
    x, y = pt((-1192.3, 232.8))[0]; prism(s, [(x-1.9, y-2.3), (x+1.9, y-2.3), (x+1.9, y+2.3), (x-1.9, y+2.3)], z, z+8.6, R1, .12, 'roof'); x, y = pt((-1208.5, 231.5))[0]; prism(s, [(x-.8, y-.8), (x+.8, y-.8), (x+.8, y+.8), (x-.8, y+.8)], z, z+2.7, R1, .15, LF); x, y = pt((-1203., 231.))[0]; prism(s, [(x-1.6, y-1.2), (x+1.6, y-1.2), (x+1.6, y+1.2), (x-1.6, y+1.2)], z, z+1.5, CC, .2, CC)
    for px, py in ((-1172.5, 258.), (-1176., 262.), (-1170.5, 250.)): x, y = pt((px, py))[0]; prism(s, [(x-1.3, y-.9), (x+1.3, y-.9), (x+1.3, y+.9), (x-1.3, y+.9)], z, z+1.25, CC, .2, CC)
    g, h = pt((-1186.6, 228.0), (-1173.4, 232.6)); w = edge(s, g, h, 420); L = math.dist(g, h); z1, z2 = z+4.1, z+8.6; w.sign('roofa', L/2, z2-1.15, .22, L*.98, 2.0); w.sign('roofb', L*.3, z2-3.3, .22, L*.56, 2.0)
    X = np.linspace(0, L, 8); tb = lambda p, q, r=.045: tube(s, [p, q], r, 'steel', 4, dens=.2)
    for i, x in enumerate(X): tb(w.pt(x, z, 0), w.pt(x, z2, 0)); tb(w.pt(x, z, -2.2), w.pt(x, z2-.6, -.1)) if i % 2 == 0 else None
    for y in (z+2, z1, (z1+z2)/2, z2): tb(w.pt(0, y, 0), w.pt(L, y, 0), .04)
    for i in range(7): tb(w.pt(X[i], z if i % 2 else z1, 0), w.pt(X[i+1], z1 if i % 2 else z, 0), .03)


def build(s): main(s); river_wing(s); factory(s); links(s); tower(s); rooftop(s)


_c, _k = math.cos(math.radians(RT)), math.sin(math.radians(RT)); _q = lambda r: [(TC[0]+a*_c-b*_k, TC[1]+a*_k+b*_c) for a, b in ((-r, -r), (r, -r), (r, r), (-r, r))]
PAVE = 1; COURT = pt((-1241.5, 263.6), (-1210.0, 270.9), (-1200.4, 261.9), (-1188.2, 259.6), (-1182.9, 240.9), (-1219.2, 232.0), (-1224., 227.5), (-1256., 226.5), (-1254., 262.))
SITE = dict(id='osm-way-108358311', also=['osm-way-166263288'], landmark=True, name='Aqueduct Building', origin=B, deg=DEG, base=BASE, build=build, seed=1881, floor=-5.9, forecourt=COURT,
            solids=[(T, M), (TN_, N), (3.1, EXT), (26.3, B2), (29.3, ST), (25.4, EP), (14.9, LO), (47.5, _q(1.72))], clear=[EXT])
