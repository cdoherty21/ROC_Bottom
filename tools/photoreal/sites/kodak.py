"""Kodak Tower (343 State Street, 1914, heightened 1935) with the headquarters around it: red granite entrance wing, bronze curtain wall, the eight-storey State Street building, the theatre roof and the western block.

Outline: OSM way 108352105 (ODbL). Heights: USGS LiDAR for the lower parts (base 0.3 m); the tower is measured off photographs against its published height of 366 feet with the spire. Fronts read by eye off drone photographs on a broker's
listing (Eric Whitlock), WXXI, Accidentally Wes Anderson and one sent by the owner of this game (all looked at only, no pixels used). The west block, the north and west walls of the State Street building and the depth of reliefs are estimates.
Building frame: origin at the south corner of the tower, x along its seven-bay front to State Street, y north-west, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from midtown import local
from towers import edge
from civic import cells, curve, over, Q, box
from fitzhugh import flat_roof, up
from deco import prism
from village import lights, frame_of

P0, P1 = (-1908.39, 904.62), (-1880.87, 930.17); DEG = frame_of(P0, P1)[0]; BASE = .3; W, D = 37.5, 26.9; G = -.9
T, TD, BR, WD, MT, MD, IR, CU, GN, YL, CM, WB, LP, WH, GL, TR = ('kodak_'+n for n in ('terra', 'shade', 'base', 'shadecloth', 'metal', 'metaldark', 'iron', 'bronze', 'granite', 'yellow', 'cream', 'west', 'limestone', 'white', 'seaglass', 'roofdark'))
TINT = {T: 'c6bba6', TD: 'a79c89', BR: 'b9ae9a', WD: 'd9d4c6', MT: '7f878b', MD: '565d62', IR: '2b2a2b', CU: '33261f', GN: '7a4b45', YL: 'd3b481', CM: 'cfc3a0', WB: '8d8778', LP: 'd5d2c8', WH: 'e4e3de', GL: '7d9a98', TR: '2d3238'}
PAINT = {T: ('pale', [1.34, 1.22, 1.02], .8, .45), TD: ('pale', [1.12, 1.0, .84], .8, .45), BR: ('pale', [1.24, 1.13, .95], .85, .7), YL: ('buff', [1.2, 1.06, .86], .85, .45), CM: ('pale', [1.45, 1.34, 1.04], .85, .45), WB: ('buff', [.86, .84, .8], .85, .45)}
ROUGH = {MT: .45, MD: .45, IR: .5, CU: .4, GN: .35, GL: .15}
ZB, FL, ZA, ZS, ZL, ZT, ZP = 9.5, 4.5, 68., 72., 75.3, 80., 85.5                            # base, floor, arched storey, small windows, loggia, terrace, wall head


def pane(w, c, h, lo, hi, shade=.35):
    """Office window: dark frame, pale blind drawn to a different height in each."""
    sc.glass(w, c-h, c+h, lo, hi, -.3, 0, (c-h-1.2, lo-1.), None, None); f = float(sc.rng.choice([0, .3, .42, .42, .5, .7])); m = hi-(hi-lo)*f
    if f: w.face(c-h, c+h, m, hi, -.27, WD, dens=.1)
    w.box(c-.035, c+.035, lo, hi, -.3, -.24, IR, 'flr', dens=.2); w.box(c-h, c+h, m-.05, m+.03, -.3, -.24, IR, 'ftb', dens=.2)


def shaft(s):
    R = [(0, 0), (W, 0), (W, D), (0, D)]
    for i, n in enumerate((7, 5, 7, 5)):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, i*7); L = math.dist(a, b); e = L/n; C = [((j+.5)*e+g*1.13, .94) for j in range(n) for g in (-1, 1)]; hid = {1: 9.2, 2: 30., 3: 0}.get(i, 0)
        # base: two tall storeys
        if i != 1: cells(w, 0, L, G, 5., BR, [(c, h, .9, 3.7, 0) for c, h in C], 0, .3); cells(w, 0, L, 5., ZB, BR, [(c, h, 5.9, 8.5, 0) for c, h in C], 0, .3); [pane(w, c, h, *z) for c, h in C for z in ((.9, 3.7), (5.9, 8.5))]; w.box(-.1, L+.1, 4.75, 5.05, 0, .22, BR, 'flrtb', **K)
        else: w.face(0, L, G, ZB, 0, BR, **Q)
        w.box(-.25, L+.25, ZB-.35, ZB+.15, 0, .38, T, 'flrtb', **K)
        for k in range(13):                                                # thirteen office floors
            z = ZB+k*FL; cells(w, 0, L, z, z+FL, T, [(c, h, z+1.15, z+3.5, 0) for c, h in C], 0, .3)
            if hid <= z+.5:
                for c, h in C: pane(w, c, h, z+1.15, z+3.5)
            for j in range(n): c = (j+.5)*e; w.box(c-1.95, c+1.95, z+3.62, z+3.8, 0, .07, TD, 'fb', dens=.14); w.box(c-1.95, c+1.95, z+.98, z+1.15, 0, .1, T, 'ftb', dens=.14); [w.face(c+g*1.13-.7, c+g*1.13+.7, z+.3, z+.85, .03, TD, dens=.14) for g in (-1, 1) if i in (0, 1)]
            if k in (1, 5, 9): w.box(-.2, L+.2, z-.16, z+.12, 0, .26, T, 'flrtb', **K)
        for j in range(n+1): c = min(L-.36, max(.36, j*e)); w.box(c-.36, c+.36, ZB, ZA, 0, .24, T, 'flr', dens=.12)
        w.box(-.3, L+.3, ZA-.25, ZA+.15, 0, .42, T, 'flrtb', **K)
        # arched storey under the first cornice
        w.face(0, L, ZA, ZA+.6, 0, T, **Q); x = 0
        for c, h in C: w.face(x, c-h, ZA+.6, ZS, 0, T, **Q); p = curve(c, ZA+2.2, h, 1, 4); over(w, p, ZS, T, 0., .3); w.side(c-h, ZA+.6, ZA+2.2, -.3, 0, T, True, **K); w.side(c+h, ZA+.6, ZA+2.2, -.3, 0, T, False, **K); sc.glass(w, c-h, c+h, ZA+.6, ZA+2.2, -.3, 0, (c-2, ZA), None, None); [w.s.quad([w.pt(a_[0], ZA+2.2, -.27), w.pt(b_[0], ZA+2.2, -.27), w.pt(*b_, -.27), w.pt(*a_, -.27)], WD, dens=.15) for a_, b_ in zip(p, p[1:])]; x = c+h
        w.face(x, L, ZA+.6, ZS, 0, T, **Q); [w.box(c-.4, c+.4, ZA, ZS, 0, .28, T, 'flr', dens=.12) for c in [min(L-.4, max(.4, j*e)) for j in range(n+1)]]
        w.box(-.55, L+.55, ZS-.1, ZS+.2, 0, .6, T, 'flrtb', **K); w.box(-.8, L+.8, ZS+.2, ZS+.5, 0, .85, T, 'flrtb', **K); m = round(L/.62); [w.box((q+.25)*L/m, (q+.75)*L/m, ZS-.35, ZS-.1, 0, .42, TD, 'flrb', dens=.16) for q in range(m)]
        # small windows
        sm = [((j+.5)*e+g*1.1, .48, ZS+1.05, ZS+2.45, 0) for j in range(n) for g in (-1, 1)]; cells(w, 0, L, ZS+.5, ZL, T, sm, 0, .25); [sc.glass(w, c-h, c+h, lo, hi, -.22, 0, (c-2, ZS), .2, None) for c, h, lo, hi, _ in sm]; [w.box(c-h-.12, c+h+.12, lo-.12, lo, 0, .08, TD, 'flrtb', dens=.2) for c, h, lo, hi, _ in sm]
        w.box(-.25, L+.25, ZL-.2, ZL+.1, 0, .3, T, 'flrtb', **K)
        # open loggia: piers, slim columns, iron rail, the wall set back behind
        back = 2.4; w.face(back, L-back, ZL, ZT-.5, -back, TD, **Q); w.box(.3, L-.3, ZA+.48, ZA+.6, -.3, .05, T, 'ft', **K); s.quad([w.pt(0, ZL+.1, 0), w.pt(L, ZL+.1, 0), w.pt(L, ZL+.1, -back), w.pt(0, ZL+.1, -back)], T, dens=.15); s.quad([w.pt(0, ZT-.5, -back), w.pt(L, ZT-.5, -back), w.pt(L, ZT-.5, 0), w.pt(0, ZT-.5, 0)], T, dens=.15)
        for c, h in C: sc.glass(w, c-.75, c+.75, ZL+.5, ZT-1.2, -back+.04, 0, (c-2, ZL), .2, None)
        for j in range(n+1): c = min(L-.5, max(.5, j*e)); w.box(c-.5, c+.5, ZL, ZT, -1.0, .2, T, 'flr', dens=.14); w.s.quad([w.pt(c+.5, ZL, -1.), w.pt(c-.5, ZL, -1.), w.pt(c-.5, ZT, -1.), w.pt(c+.5, ZT, -1.)], T, **Q)
        for j in range(n): c = (j+.5)*e; tube(s, [w.pt(c, ZL+.1, -.3), w.pt(c, ZT-.5, -.3)], .17, T, 8, r1=.15); rail(w, j*e+.5, (j+1)*e-.5, ZL+.1, .9, -.1)
        w.box(-.15, L+.15, ZT-.5, ZT+.05, -.6, .25, T, 'flrtb', **K)
        for j in range(n): rail(w, j*e+.45, (j+1)*e-.45, ZT, 1.05, -.1)
        for j in range(n+1):                                               # pinnacles on the terrace
            c = min(L-.45, max(.45, j*e)); big = j in (0, n); x, y, _ = w.pt(c, 0, -.4); q = .55 if big else .4; prism(s, box(x-q, x+q, y-q, y+q), ZT, ZT+(2.2 if big else 1.25), T, .2, T); lathe(s, (x, y, 0), [(q*.95, ZT+(2.2 if big else 1.25)), (q*.75, ZT+(2.7 if big else 1.55)), (0, ZT+(3.3 if big else 1.85))], T, 8, .25)
    s.quad([(0, 0, ZT), (W, 0, ZT), (W, D, ZT), (0, D, ZT)], 'roof', dens=.3)


def rail(w, a, b, z, h, d):
    """Wrought-iron rail."""
    w.box(a, b, z+h-.06, z+h, d-.03, d+.03, IR, 'ftb', dens=.25); w.box(a, b, z+.12, z+.17, d-.02, d+.02, IR, 'ft', dens=.25); n = max(2, round((b-a)/.6)); [w.box(a+(b-a)*i/n-.018, a+(b-a)*i/n+.018, z, z+h, d-.02, d+.02, IR, 'f', dens=.25) for i in range(n+1)]


def attic(s):
    m = 2.8; R = [(m, m), (W-m, m), (W-m, D-m), (m, D-m)]; cx, cy = W/2, D/2
    for i, n in enumerate((7, 5, 7, 5)):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, 50+i); L = math.dist(a, b); e = L/n; x = 0; C = [((j+.5)*e+g*.95, .72) for j in range(n) for g in (-1, 1)]
        for c, h in C: w.face(x, c-h, ZT, ZP, 0, T, **Q); p = curve(c, ZT+1.9, h, 1, 4); over(w, p, ZP, T, 0., .25); sc.glass(w, c-h, c+h, ZT+.1, ZT+1.9, -.25, 0, (c-2, ZT), .2, None); w.side(c-h, ZT, ZT+1.9, -.25, 0, T, True, **K); w.side(c+h, ZT, ZT+1.9, -.25, 0, T, False, **K); [w.s.quad([w.pt(a_[0], ZT+1.9, -.22), w.pt(b_[0], ZT+1.9, -.22), w.pt(*b_, -.22), w.pt(*a_, -.22)], WD, dens=.15) for a_, b_ in zip(p, p[1:])]; x = c+h
        w.face(x, L, ZT, ZP, 0, T, **Q); [w.box(c-.33, c+.33, ZT, ZP, 0, .2, T, 'flr', dens=.14) for c in [min(L-.33, max(.33, j*e)) for j in range(n+1)]]; w.box(-.3, L+.3, ZP-.15, ZP+.15, 0, .4, T, 'flrtb', **K); w.box(0, L, ZP-.5, ZP-.3, 0, .14, TD, 'flrtb', **K)
        # pierced parapet and its posts
        w.box(-.1, L+.1, ZP+.15, ZP+.35, -.3, .1, T, 'flrt', **K); w.box(-.1, L+.1, ZP+1.0, ZP+1.2, -.3, .1, T, 'flrtb', **K); q = round(L/.75)
        for k in range(q): c = (k+.5)*L/q; [w.s.quad([w.pt(c+g*.34-.06, ZP+.35, 0), w.pt(c+g*.34+.06, ZP+.35, 0), w.pt(c-g*.34+.06, ZP+1., 0), w.pt(c-g*.34-.06, ZP+1., 0)], TD, dens=.25) for g in (-1, 1)]
        for j in range(n+1): c = min(L-.4, max(.4, j*e)); x_, y_, _ = w.pt(c, 0, -.1); b_ = j in (0, n); z = ZP+(2.0 if b_ else 1.35); h = .48 if b_ else .32; prism(s, box(x_-h, x_+h, y_-h, y_+h), ZP+.15, z, T, .2, T); lathe(s, (x_, y_, 0), [(h*.95, z), (h*.8, z+.4), (0, z+.95 if b_ else z+.6)], T, 8, .25)
    # mansard of standing-seam metal
    r0 = (m+.55, m+.55, W-m-.55, D-m-.55); zt = 94.6; r1 = (cx-6.8, cy-2.9, cx+6.8, cy+2.9); z0 = ZP+.2; A = [(r0[0], r0[1]), (r0[2], r0[1]), (r0[2], r0[3]), (r0[0], r0[3])]; B = [(r1[0], r1[1]), (r1[2], r1[1]), (r1[2], r1[3]), (r1[0], r1[3])]
    for i in range(4):
        a, b, c, d = (np.array([*A[i], z0]), np.array([*A[(i+1) % 4], z0]), np.array([*B[(i+1) % 4], zt]), np.array([*B[i], zt])); s.quad([a, b, c, d], MT, dens=.1); n = round(np.linalg.norm(b-a)/1.15); nr = np.cross(b-a, d-a); nr /= np.linalg.norm(nr)
        for k in range(1, n):                                              # seams run up the slope and stop at the hips
            u = k/n; p = a+(b-a)*u; lo, hi = np.linalg.norm(d-c), np.linalg.norm(b-a); x = (u-.5)*hi; t = min(1, (hi/2-abs(x))/max(1e-6, (hi-lo)/2)); q = p+((c+d)/2-(a+b)/2)*t; tube(s, [p+nr*.03, q+nr*.03], .05, MT, 3, dens=.25)
        tube(s, [a, d], .12, MT, 5, dens=.2)
    s.quad([(*p, zt) for p in B], MT, dens=.2)
    f, k = edge(s, A[0], A[1], 1), edge(s, A[2], A[3], 1); L = math.dist(A[0], A[1])
    for w, nm in ((f, 'south'), (k, 'north')): w.sign('kodak', L/2, ZP+2.65, -.15, 22.4, 2.5); [w.box(L/2+g-.05, L/2+g+.05, ZP+.3, ZP+1.5, -.45, -.35, IR, 'flr', dens=.25) for g in np.linspace(-10.4, 10.4, 11)]; w.box(L/2-10.8, L/2+10.8, ZP+1.36, ZP+1.44, -.45, -.35, IR, 'ftb', dens=.25)
    lantern(s, cx, cy, zt)


def lantern(s, x, y, z):
    """Aluminium lantern of 1935: a square plinth, an arcaded stage, a clock stage and a pointed cap with its vane."""
    def stage(r, z0, z1, m=MD): prism(s, box(x-r, x+r, y-r, y+r), z0, z1, m, .14, m)
    stage(2.75, z-1.6, 97.3); [stage(2.75+q, 97.3+h, 97.3+h+.18) for q, h in ((.1, 0), (.28, .18))]; zb = 97.66
    for i in range(4):
        o = box(x-3.0, x+3.0, y-3.0, y+3.0); rail(edge(s, o[i], o[(i+1) % 4], i), 0, 6., zb, .95, -.06)
        o = box(x-2.1, x+2.1, y-2.1, y+2.1); w = edge(s, o[i], o[(i+1) % 4], i); p = curve(2.1, zb+2.9, .8, 1, 5); w.face(0, 1.3, zb, 102.3, 0, MD, **K); w.face(2.9, 4.2, zb, 102.3, 0, MD, **K); w.face(1.3, 2.9, zb, zb+.5, 0, MD, **K); over(w, p, 102.3, MD, 0., .5); sc.glass(w, 1.3, 2.9, zb+.5, zb+3.7, -.5, 0, (0, zb), 0, None); w.side(1.3, zb+.5, zb+2.9, -.5, 0, MD, True, **K); w.side(2.9, zb+.5, zb+2.9, -.5, 0, MD, False, **K); [w.box(u-.22, u+.22, zb, 102.3, 0, .12, MT, 'flr', dens=.2) for u in (.3, 3.9)]
        o = box(x-1.65, x+1.65, y-1.65, y+1.65); w = edge(s, o[i], o[(i+1) % 4], i); w.face(0, 3.3, 102.6, 104.9, 0, MD, **K); q = [(1.65+.62*math.cos(t), 103.9+.62*math.sin(t)) for t in np.linspace(0, 2*math.pi, 17)]; [w.s.quad([w.pt(1.65, 103.9, .04), w.pt(*a, .04), w.pt(*b, .04), w.pt(*b, .04)], WH, dens=.25) for a, b in zip(q, q[1:])]; w.box(1.61, 1.69, 103.9, 104.38, .04, .07, IR, 'f', dens=.3); w.box(1.65, 2.0, 103.86, 103.94, .04, .07, IR, 'f', dens=.3)
    stage(2.3, 102.3, 102.6); stage(1.85, 104.9, 105.15); [tube(s, [(x+a*2., y+b*2., 102.6), (x+a*2., y+b*2., 103.7)], .2, MT, 5, .02) for a in (-1, 1) for b in (-1, 1)]; o = box(x-1.7, x+1.7, y-1.7, y+1.7); [s.quad([(*o[i], 105.15), (*o[(i+1) % 4], 105.15), (x, y, 108.3), (x, y, 108.3)], MT, dens=.2) for i in range(4)]
    tube(s, [(x, y, 108.), (x, y, 111.5)], .07, MD, 6, .03); lathe(s, (x, y, 0), [(0, 108.9), (.24, 109.15), (0, 109.4)], MD, 8, .3); q = [(x, y, 110.5), (x+.95, y, 110.6), (x+.95, y, 111.1), (x, y, 111.2)]; s.quad(q, MD, dens=.3); s.quad(q[::-1], MD, dens=.3)


def podium(s):
    """Red granite entrance wing with one long band of window."""
    x0, x1, y0, y1, z = W, 51.9, 0., 37.4, 9.3; R = box(x0, x1, y0, y1)
    for i in (0, 1, 2):
        a, b = R[i], R[(i+1) % 4]; w = edge(s, a, b, 70+i); L = math.dist(a, b); lo = 4.9
        if i == 1: w.face(0, 27., G, lo, 0, GN, **Q); w.face(27., 29., G, lo, 0, GN, **Q); lights(w, 29., L, .15, 4.6, -.6, IR, IR, 5, .7, 4., .09); w.box(29., L, G, .15, -.6, 0, LP, 'ft', **K); w.face(29., L, 4.6, lo, 0, GN, **Q)
        else: w.face(0, L, G, lo, 0, GN, **Q); lights(w, 2., 4.4, .2, 3.1, .02, IR, None, 2, None, 3., .08) if i == 0 else None
        w.box(-.12, L+.12, lo, lo+.35, -.1, .28, WH, 'flrtb', **K); w.box(-.12, L+.12, z-.5, z, -.5, .28, WH, 'flrtb', **K); [w.box(*q, -.1, .28, WH, 'flr', **K) for q in ((-.12, .3, lo, z), (L-.3, L+.12, lo, z))]; lights(w, .3, L-.3, lo+.35, z-.5, -.05, IR, IR, round(L/1.35), .32, 4., .07)
    flat_roof(s, R, z-.1, 'roof')
    # curved concrete canopy over the drive
    c = (52.0, 50.5); n = 12; A = [math.radians(-88+i*58/n) for i in range(n+1)]; f = lambda r, t, z: (c[0]+r*math.cos(t), c[1]+r*math.sin(t), z)
    for t0, t1 in zip(A, A[1:]): s.quad([f(13.5, t0, 4.3), f(17.5, t0, 4.3), f(17.5, t1, 4.3), f(13.5, t1, 4.3)], LP, dens=.15); s.quad([f(13.5, t1, 3.9), f(17.5, t1, 3.9), f(17.5, t0, 3.9), f(13.5, t0, 3.9)], LP, dens=.15); s.quad([f(17.5, t0, 3.9), f(17.5, t1, 3.9), f(17.5, t1, 4.3), f(17.5, t0, 4.3)], LP, dens=.15); s.quad([f(13.5, t1, 3.9), f(13.5, t0, 3.9), f(13.5, t0, 4.3), f(13.5, t1, 4.3)], LP, dens=.15)
    for i in (2, 6, 10): x, y, _ = f(15.5, A[i], 0); prism(s, box(x-.35, x+.35, y-.35, y+.35), G, 3.9, GN, .2, None)


def curtain(s):
    """Nine floors of bronze curtain wall between the tower and the State Street building."""
    top = 37.9; x = 31.; w = edge(s, (x, D), (x, 40.5), 90); L = 40.5-D; z = 9.2; f = (top-1.8-z)/8
    for k in range(8): w.face(0, L, z+k*f, z+k*f+1.05, -.02, CU, **K); lights(w, 0, L, z+k*f+1.05, z+(k+1)*f, -.05, CU, CU, 9, None, 4., .09)
    w.box(0, L, top-1.8, top+.1, -.4, .12, TR, 'ftb', **K); [w.box(u-.05, u+.05, z, top-1.8, 0, .14, CU, 'flr', dens=.15) for u in np.linspace(.05, L-.05, 10)]; w.face(0, L, 0, z, 0, CU, **Q)
    w = edge(s, (0., 48.6), (0., D), 91); L = 48.6-D; [(w.face(0, L, z_, z_+1.2, 0, WB, **Q), lights(w, 0, L, z_+1.2, z_+4.2, -.1, IR, None, 10, .7, 4., .07)) for z_ in np.arange(29.5, 33.8, 4.2)]; w.face(0, L, G, 29.5, 0, WB, **Q); w.face(0, L, 37.9, 38., 0, WB, **Q)
    flat_roof(s, [(0, D), (x, D), (x, 40.5), (9.3, 40.5), (9.3, 48.6), (0, 48.6)], top, 'roof'); prism(s, box(6, 22, 29, 37), top, top+3.2, TR, .15, 'roof'); prism(s, box(23, 28, 30, 35), top, top+1.8, TR, .2, 'roof')


def state(s):
    """The eight-storey building on State Street: piers, windows in threes, a tall strip of sea-green glass over the door."""
    x0, x1, y0, y1, top = 9.3, 67.9, 40.8, 100.7, 37.6; f = 4.38; z0 = 1.7
    def grid(w, L, slit, groups):
        rows = [z0+k*f for k in range(8)]; top8 = rows[7]; C = []
        for c, n in groups: C += [(c+(i-(n-1)/2)*1.95, .82) for i in range(n)]
        for k, z in enumerate(rows):
            zt = z+f if k < 7 else top; items = [(c, h, z+1.15, z+3.35, 0) for c, h in C]
            if slit and k < 7: items.append((slit, 2.1, z+.001, zt-.001, 0))
            for a, b in (((0, slit-2.1), (slit+2.1, L)) if slit and k < 7 else ((0, L),)): it = [q for q in items if a < q[0] < b and q[1] < 2]; cells(w, a, b, z, zt, CM if 0 else T, it, 0, .28)
            for c, h in C: pane(w, c, h, z+1.15, z+3.35); w.box(c-h-.08, c+h+.08, z+1., z+1.15, 0, .07, TD, 'ftb', dens=.2)
        if slit: [w.box(slit-2.1, slit+2.1, z, z+f, -.35, -.3, GL, 'f', **K) for z in rows[2:7]]; w.side(slit-2.1, rows[0], top8, -.35, 0, T, True, **K); w.side(slit+2.1, rows[0], top8, -.35, 0, T, False, **K); [w.box(slit+u-.05, slit+u+.05, rows[2], top8, -.3, -.2, IR, 'flr', dens=.2) for u in (-1.05, 0, 1.05)]; w.box(slit-2.5, slit+2.5, rows[2]-.5, rows[2], -.3, .3, LP, 'flrtb', **K); lights(w, slit-2.1, slit+2.1, z0, rows[2]-.5, -.33, IR, None, 3, .5, 4., .09); w.box(slit-3, slit+3, 4.4, 4.7, 0, 1.6, IR, 'flrtb', **K)
        w.face(0, L, G, z0, 0, LP, **Q); [w.box(c-.9, c+.9, .1, 1.1, 0, .03, IR, 'f', dens=.2) for c, h in C[::3]]; w.box(-.1, L+.1, z0-.15, z0+.1, 0, .16, LP, 'flrtb', **K); w.box(-.1, L+.1, rows[1]-.1, rows[1]+.15, 0, .14, T, 'flrtb', **K); w.box(-.15, L+.15, top8-.2, top8+.2, 0, .3, T, 'flrtb', **K); w.box(-.15, L+.15, top-.35, top+.15, -.5, .3, T, 'flrtb', **K)
        for a, b in zip(groups, groups[1:]):
            m = ((a[0]+a[1]*.975)+(b[0]-b[1]*.975))/2
            if abs(m-slit) > 2.6 if slit else True: w.box(m-.42, m+.42, rows[1], top8-.2, 0, .22, T, 'flr', dens=.14)
    w = edge(s, (x1, y0), (x1, y1), 100); L = y1-y0; grid(w, L, 29.9, [(2.6, 1), (8.6, 3), (16.3, 3), (24., 3), (35.8, 3), (43.5, 3), (51.2, 3), (57.2, 1)])
    w = edge(s, (x1, y1), (x0, y1), 101); L = x1-x0; grid(w, L, 0, [(2.6, 1), (8.6, 3), (16.3, 3), (24., 3), (31.7, 3), (39.4, 3), (47.1, 3), (55., 1)])
    w = edge(s, (x0, y1), (x0, 70.), 102); L = y1-70.; grid(w, L, 0, [(4, 3), (11.6, 3), (19.2, 3), (26.6, 3)]); w = edge(s, (x0, 70.), (x0, 48.6), 103); w.face(0, 21.4, 31., top, 0, WB, **Q)
    # blank south-east side: yellow brick, the stair with its glass slit, cream brick
    t2 = 41.2; w = edge(s, (31., 40.5), (52., 40.5), 104); w.face(0, 21., G, t2, 0, YL, **Q); w.box(0, 21., t2-.1, t2+.15, -.4, .1, LP, 'flrtb', **K); w = edge(s, (58.6, 40.8), (x1, 40.8), 105); w.face(0, x1-58.6, G, top, 0, CM, **Q); w.box(0, x1-58.6+.1, top-.1, top+.15, -.4, .1, LP, 'flrtb', **K)
    o = [(52., 41.), (52., 37.4), (58.6, 37.4), (58.6, 41.)]
    for i in range(3):
        a, b = o[i], o[i+1]; w = edge(s, a, b, 106+i); l = math.dist(a, b); w.face(0, l, G, 40.2, 0, YL, **Q); w.box(-.05, l+.05, 40.1, 40.35, -.4, .1, LP, 'flrtb', **K)
        if i == 1: w.box(2.6, 3.6, 5., 38.5, 0, .05, GL, 'flrt', **K); [w.box(2.6, 3.6, z, z+.08, .05, .08, IR, 'f', dens=.2) for z in np.arange(8, 38, 3.2)]
    flat_roof(s, box(x0, x1, y0, y1), top, 'roof'); prism(s, [(31., 40.5), (52., 40.5), (52., 46.), (31., 46.)], top-.2, t2, YL, .15, 'roof'); prism(s, [(52., 37.4), (58.6, 37.4), (58.6, 44.5), (52., 44.5)], top-.2, 40.2, YL, .15, 'roof')
    # the theatre under its dark gable
    a, b, c, d, e, r = 17., 55., 47.5, 67.5, 42.2, 47.8; m = (c+d)/2
    for p, q, k in (((a, c), (b, c), 0), ((b, d), (a, d), 0), ((b, c), (b, d), 1), ((a, d), (a, c), 1)):
        w = edge(s, p, q, 120); l = math.dist(p, q); w.face(0, l, top, e, 0, WB, **Q)
        if k: s.quad([w.pt(0, e, 0), w.pt(l, e, 0), w.pt(l/2, r, 0), w.pt(l/2, r, 0)], WB, **Q); [w.box(u-.5, u+.5, top+1, top+3, 0, .05, IR, 'f', dens=.2) for u in (l/2-4, l/2+4)]
    up(s, [(a-.4, c-.5, e-.1), (b+.4, c-.5, e-.1), (b+.4, m, r+.1), (a-.4, m, r+.1)], TR, dens=.12); up(s, [(a-.4, d+.5, e-.1), (b+.4, d+.5, e-.1), (b+.4, m, r+.1), (a-.4, m, r+.1)], TR, dens=.12)
    for q, h in ((box(18, 42, 75.5, 81), 3.6), (box(50, 55, 74, 78.5), 3.), (box(56.5, 59, 50, 56), 2.2), (box(27, 31, 42.5, 46.5), 2.6)): prism(s, q, top, top+h, WB, .18, CM)
    for z, y in ((39.4, 48.8), (40.2, 47.9)): tube(s, [(22, y-1.2, z), (30, y-1.2, z), (33, y-3, z), (40, y-3, z)], .42, TR, 8)


def west(s):
    """The block behind, toward Plymouth Avenue and Platt Street (estimated from above and from the outline)."""
    o = local([(-2017.42, 940.36), (-1953.73, 870.03), (-1950.35, 873.3), (-1942.1, 864.29), (-1913.53, 890.66), (-1922.35, 900.07), (-1915.21, 906.45), (-1944.03, 937.84), (-1934.79, 946.51), (-1949.18, 962.15), (-1958.52, 953.63), (-1979.16, 976.11)], P0, P1); top = 31.2; n = len(o)
    for i in range(n):
        a, b = o[i], o[(i+1) % n]; w = edge(s, a, b, 140+i); L = math.dist(a, b); z = top
        if L > 14 and i in (0, 3, 6, 10, 11):
            g = round(L/3.6); e = L/g
            for k in range(6): cells(w, 0, L, 3.2+k*4.5, 7.7+k*4.5 if k < 5 else top, WB, [((j+.5)*e, 1.15, 4.5+k*4.5, 6.6+k*4.5, 0) for j in range(g)], 0, .25); [lights(w, (j+.5)*e-1.15, (j+.5)*e+1.15, 4.5+k*4.5, 6.6+k*4.5, -.2, IR, None, 2, None, 3., .07) for j in range(g)]
            w.face(0, L, G, 3.2, 0, LP, **Q)
        else: w.face(0, L, G, top, 0, WB, **Q)
        w.box(-.05, L+.05, top-.2, top+.25, -.4, .12, LP, 'flrtb', **K)
    flat_roof(s, o, top, 'roof')
    for q, h in ((box(-36, -24, 78, 86), 2.2), (box(-14, -4.5, 9, 22), 4.), (box(-54, -46, 88, 97), 3.2), (box(-30, -18, 40, 46), 1.6)): prism(s, q, top, top+h, CM, .2, 'roof')


def build(s): shaft(s); attic(s); podium(s); curtain(s); state(s); west(s)


_w = local([(-2017.42, 940.36), (-1953.73, 870.03), (-1950.35, 873.3), (-1942.1, 864.29), (-1913.53, 890.66), (-1922.35, 900.07), (-1915.21, 906.45), (-1944.03, 937.84), (-1934.79, 946.51), (-1949.18, 962.15), (-1958.52, 953.63), (-1979.16, 976.11)], P0, P1)
SITE = dict(id='osm-way-108352105', landmark=True, name='Kodak Tower', origin=P0, deg=DEG, base=BASE, build=build, seed=1914,
            solids=[(ZT, box(0, W, 0, D)), (94., box(3.3, W-3.3, 3.3, D-3.3)), (104., box(W/2-2.7, W/2+2.7, D/2-2.7, D/2+2.7)), (9.3, box(W, 51.9, 0, 37.4)), (37.9, [(0, D), (31, D), (31, 40.5), (9.3, 40.5), (9.3, 48.6), (0, 48.6)]), (37.6, box(9.3, 67.9, 40.8, 100.7)), (45., box(17, 55, 47.5, 67.5)), (40.2, box(31, 58.6, 37.4, 46)), (31.2, _w)])
