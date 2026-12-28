"""East Main Street between Stone and Clinton, north side (200 East Main, the brownstone loft, the tile front, the Kresge store and the market
beside it), and One East Avenue (the former Security Trust Building, 1960s).

Read by eye from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0); no photo pixels are used. Heights: USGS LiDAR.
The OSM outlines 290747645, 655507287 and 655507285 do not follow the party walls. Widths here come from the photos scaled by the LiDAR height
of the Kresge front; they add up to the mapped 68.2 m. The brownstone has no LiDAR height: 24 m is read from the photo.
Signs, banners and graffiti are left out. Backs, roofs, interiors and One East Avenue's ground floor and west side are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, ring, sash, glass, openings, rear, skirt
from granite import lathe_dir
from downtown import K, reveal, fixed, dh, loop, mansard_roof, dentils, boards, bracket

BL, BD = 68.24, 48.
X = [0, 5.7, 18.9, 23.6, 32.9, BL]


def at(s, x0, z0=0., d=0.): return Wall(s, (x0, -d, z0), (1, 0, 0), x0*1.7)


def ribbed(w, a, b, z0, z1, d, mat, step=.3, frac=.5):
    w.face(a, b, z0, z1, d, mat, dens=.15); n = max(1, int((b-a)/step)); e = (b-a)/n
    for i in range(n): w.box(a+(i+.25)*e, a+(i+.25+frac)*e, z0+.02, z1-.02, d, d+.05, mat, 'flr', dens=.2)


def cleared(s):
    """170-172 East Main: pulled down in autumn 2026, bare ground behind a fence until the next building starts."""
    w = at(s, X[0]); L = X[1]; s.quad([(0, .1, .03), (L, .1, .03), (L, BD, .03), (0, BD, .03)], 'gravel', dens=.12); n = 2; e = L/n
    for i in range(n): w.box(i*e+.05, (i+1)*e-.05, .12, 1.95, -.2, -.17, 'dkgreen', 'flrt', **K); q = Wall(s, (L, .18, 0), (-1, 0, 0)); q.face(i*e+.05, (i+1)*e-.05, .12, 1.95, 0, 'dkgreen', **K)
    for i in range(n+1): u = min(L-.04, max(.04, i*e)); tube(s, [w.pt(u, 0, -.23), w.pt(u, 2.05, -.23)], .025, 'steel', 6); w.box(u-.04, u+.04, 0, .12, -.6, .1, 'steel', 'flrtb', **K)
    tube(s, [w.pt(0, 2.0, -.23), w.pt(L, 2.0, -.23)], .018, 'steel', 5)


def market(s):
    w = at(s, X[0]); L = X[1]; ribbed(w, 0, L, 3.0, 5.75, .1, 'tan'); w.box(0, L, 5.75, 5.9, -.3, .2, 'tan', 'flrtb', **K); w.box(0, L, 2.75, 3.0, -.2, .16, 'black', 'flrtb', **K)
    for a, b in ((0, .4), (L-.4, L)): w.box(a, b, 0, 2.75, -.3, .05, 'black', 'flr', **K)
    n = 4; e = (L-.8)/n
    for i in range(n): fixed(w, .4+i*e, .4+(i+1)*e, .5 if i != 2 else .03, 2.75, -.12, 'black', (0, .1), 2)
    w.box(.4, L-.4, 0, .5, -.3, -.1, 'cbrick', 'ft', **K)


def kresge(s):
    w = at(s, X[1]); L = X[2]-X[1]; H = 14.2; P0, P1 = 5.95, 12.05; p = 1.42; f = 1.12; a0 = (L-5*p-4*f)/2; R = -.28
    # limestone frame round five tall recesses with shallow pointed heads, fluted pilasters between
    w.face(0, a0, 5.6, H, 0, 'lime', **K); w.face(L-a0, L, 5.6, H, 0, 'lime', **K); w.face(a0, L-a0, 5.6, P0, 0, 'lime', **K); w.face(a0, L-a0, P1+.3, H, 0, 'lime', **K)
    for i in range(5):
        a = a0+i*(p+f); b = a+p; c = (a+b)/2; w.face(a, b, P0, P1+.3, R, 'pink', dens=.1); w.side(a, P0, P1, R, 0, 'lime', True, **K); w.side(b, P0, P1, R, 0, 'lime', False, **K); w.flat(a, b, P0, R, 0, 'lime', True, dz=.04, **K)
        for x0, x1, z0, z1 in ((a, c, P1, P1+.24), (c, b, P1+.24, P1)):
            s.quad([w.pt(x0, z0, 0), w.pt(x1, z1, 0), w.pt(x1, P1+.3, 0), w.pt(x0, P1+.3, 0)], 'lime', **K); s.quad([w.pt(x0, z0, R), w.pt(x1, z1, R), w.pt(x1, z1, 0), w.pt(x0, z0, 0)], 'lime', **K)
        if i < 4:
            w.face(b, b+f, P0, P1+.3, -.06, 'lime', **K); n = 7; e = f/n
            for j in range(n): lathe(s, w.pt(b+(j+.5)*e, P0+.1, -.07), [(e*.46, 0), (e*.46, P1-P0-.1)], 'lime', 5, dens=.14, a0=-math.pi, a1=0)
            for x in (b, b+f): w.side(x, P0, P1+.3, -.06, 0, 'lime', x == b, **K)
    w.extrude(0, L, [(0, 5.72), (.05, 5.74), (.05, 5.84), (0, 5.88)], 'lime', **K); dentils(w, a0, L-a0, 5.6, 5.7, .05, 'lime', .22); w.extrude(0, L, [(0, H-.22), (.06, H-.2), (.06, H), (-.4, H+.02)], 'lime', **K)
    for c in (2.55, L-2.55): ring(w, c, 13.05, .27, .36, .05, 0, 'lime', n=18); lathe_dir(s, w.pt(c, 13.05, .01), w.n, .17, .04, 12); [lathe_dir(s, w.pt(c+.22*math.cos(t), 13.05+.22*math.sin(t), .01), w.n, .045, .03, 6) for t in np.arange(8)*math.pi/4]
    w.box(L/2-1.3, L/2+1.3, 12.8, 13.25, 0, .02, 'pale', 'flrtb', **K)
    ribbed(w, 0, 1.9, 2.95, 5.55, .22, 'trim'); ribbed(w, 1.9, L, 2.95, 5.55, .26, 'black'); w.box(0, L, 5.5, 5.62, -.1, .3, 'black', 'flrtb', **K); w.box(0, L, 2.85, 2.98, -.2, .3, 'black', 'flrtb', **K)
    # brick shop with a ribbon window
    w.box(0, 1.3, 0, 2.9, -.3, .1, 'cobrick', 'flr', **K); w.box(L-1.1, L, 0, 2.9, -.3, .1, 'cobrick', 'flr', **K); w.box(1.3, 8.9, 0, 1.35, -.3, .1, 'cobrick', 'flrt', **K); n = 5
    for i in range(n): fixed(w, 1.3+i*7.6/n, 1.3+(i+1)*7.6/n, 1.35, 2.85, -.1, 'black', (0, .1), 2, False)
    for i in range(2): fixed(w, 9.1+i*1.0, 10.1+i*1.0, .04, 2.3, -.5, 'black', (7, .1), 2, False)
    w.box(9.0, 11.2, 2.3, 2.85, -.55, -.4, 'black', 'fb', **K); w.side(9., 0, 2.85, -.6, .1, 'black', True, **K); w.side(L-1.1, 0, 2.85, -.6, 0, 'black', False, **K); w.face(11.1, L-1.1, 0, 2.85, -.5, 'black', **K)


def tilefront(s):
    w = at(s, X[2], .1); L = X[3]-X[2]; H = 14.05; w.face(0, L, 2.6, H, 0, 'cream', dens=.08); n, m = 8, 14
    for i in range(1, n): w.box(i*L/n-.016, i*L/n+.016, 6.1, H-.5, 0, .004, 'stucco', 'f', dens=.3)
    for j in range(m): z = 6.1+j*(H-6.6)/m; w.box(0, L, z-.016, z+.016, 0, .004, 'stucco', 'f', dens=.3)
    for z in (7.0, 10.6): w.box(L-1.35, L-.7, z, z+1.1, 0, .04, 'rust', 'flrtb', dens=.08)
    w.box(0, L, H-.5, H-.1, 0, .05, 'pale', 'flrtb', **K); w.box(0, L, H-.1, H+.12, -.3, .22, 'dark', 'flrtb', **K); w.extrude(0, L, [(0, 5.8), (.1, 5.84), (.1, 5.96), (.03, 6.0), (0, 6.08)], 'dark', **K)
    for z in (4.75, 5.05, 5.35): w.box(0, L, z, z+.05, 0, .04, 'cream', 'ftb', **K)
    w.box(.2, L-.15, 2.7, 4.35, 0, .1, 'black', 'flrtb', **K); w.box(0, .25, 0, 2.7, -.2, .05, 'cream', 'flr', **K); w.box(L-.2, L, 0, 2.7, -.2, .05, 'cream', 'flr', **K); w.face(.25, L-.2, 2.4, 2.7, .0, 'black', **K); w.face(.25, L-.2, 0, 2.4, .0, 'slate', dens=.1)
    for i in range(1, 4): u = .25+i*(L-.45)/4; w.box(u-.02, u+.02, 0, 2.4, 0, .03, 'black', 'flr', **K)


def brownstone(s):
    w = at(s, X[3], .25); L = X[4]-X[3]; B = 1.0; H = 23.2; r = sc.rng; k = K
    # rough brown piers, five floors of plate glass in dark iron, a small arcaded parapet with finials
    for a, b in ((0, B), (L-B, L)):
        w.face(a, b, 5.0, H-1.6, 0, 'brown', **k); w.side(b if a == 0 else a, 5.0, 21.4, -.45, 0, 'brown', a == 0, **k); n = 34
        for i in range(n):                                        # quarry-faced blocks standing proud by different amounts
            z = 5.05+i*(H-6.8)/n; h = (H-6.8)/n; q = (0, 1) if i % 2 else (0, .55, 1)
            for t, u in zip(q, q[1:]): d = float(r.uniform(.02, .075)); w.box(a+(b-a)*t+.012, a+(b-a)*u-.012, z+.01, z+h-.01, 0, d, 'brown', 'flrtb', dens=.1)
        for z in (8.7, 15.5, 20.6): w.box(a-.05, b+.05, z, z+.42, 0, .16, 'brown', 'flrtb', **k); [lathe_dir(s, w.pt(a+(b-a)*(j+.5)/3, z+.21, .16), w.n, .11, .05, 7, 'brown') for j in range(3)]
        w.box(a, b, 0, 4.65, -.35, .02, 'rpink', 'flr', **k); lathe_dir(s, w.pt((a+b)/2, 4.95, .12), w.n, .3, .14, 10, 'lime'); w.box(a-.04, b+.04, 4.65, 5.2, -.3, .1, 'brown', 'flrtb', **k)
    a, b = B, L-B; W = b-a; D = -.4; sd = 1.18; m = (W-2*sd)/2
    for lo, hi, nx in ((5.45, 8.35, 9.2), (9.2, 11.95, 12.75), (12.75, 15.35, 16.1), (16.1, 18.6, 19.3), (19.3, 21.0, 21.0)):
        w.face(a, b, hi, nx, D+.02, 'black', **k) if nx > hi else None
        for x0, x1, dbl in ((a, a+sd, 1), (a+sd, a+sd+m, 0), (a+sd+m, b-sd, 0), (b-sd, b, 1)):
            if dbl: mid = (lo+hi)/2; [fixed(w, x0, x1, p, q, D, 'black', (a-1, lo-.6), fr=.09) for p, q in ((lo, mid), (mid, hi))]
            else: sash(w, x0, x1, lo, hi, D, (a-1, lo-.6), False, float(r.choice([0, .97, .97, .5])), None, .09, 'black')
        for u in (a+sd, a+sd+m, b-sd): w.box(u-.08, u+.08, lo, hi, D-.05, D+.12, 'black', 'flr', **k)
        w.box(a, b, lo-.14, lo, D-.05, D+.2, 'black', 'flrtb', **k)
        if nx > hi: w.box(a, b, hi, hi+.12, D-.05, D+.16, 'black', 'ftb', **k); [w.box(a+.15+j*W/4, a-.15+(j+1)*W/4, hi+.2, nx-.24, D+.02, D+.06, 'black', 'flrtb', **k) for j in range(4)]
    w.box(a-.35, b+.35, 21.0, 21.55, -.45, .06, 'black', 'flrtb', **k); [lathe_dir(s, w.pt(a+(j+.5)*W/6, 21.28, .06), w.n, .05, .025, 6, 'black') for j in range(6)]
    w.face(0, L, 21.55, H, 0, 'brown', **k); n = 9
    for i in range(n): c = L/2-1.9+i*3.8/(n-1); w.box(c-.13, c+.13, 21.95, 22.5, -.02, .012, 'dark', 'f', dens=.1); w.box(c-.21, c-.15, 21.9, 22.55, 0, .06, 'brown', 'flrtb', dens=.1)
    w.extrude(0, L, [(0, 22.75), (.08, 22.8), (.08, 22.95), (.2, 23.02), (.2, 23.2), (0, 23.26), (-.4, 23.26)], 'brown', **k); dentils(w, .3, L-.3, 22.58, 22.76, .1, 'brown', .26)
    for u, h in ((.28, 24.0), (2.0, 24.7), (L-2.0, 24.7), (L-.28, 24.0)): w.box(u-.24, u+.24, 21.7, h-.35, -.3, .16, 'brown', 'flrt', **k); c = w.pt(u, h-.35, -.07); lathe(s, c, [(.27, 0), (.3, .1), (.22, .22), (.24, .35), (.12, .52), (0, .6)], 'brown', 8)
    for a0, b0 in ((.5, 1.75), (L-1.75, L-.5)): w.box(a0, b0, 23.2, 23.75, -.25, .05, 'brown', 'flrt', **k); [w.box(a0+.1+j*.2, a0+.2+j*.2, 23.32, 23.6, .05, .055, 'dark', 'f', dens=.12) for j in range(6)]
    w.box(2.2, L-2.2, 23.2, 24.0, -.3, .02, 'brown', 'flrt', **k); dentils(w, 2.4, L-2.4, 23.5, 23.75, .08, 'brown', .22, .02)
    # shop: black fascia, glass
    w.box(B, L-B, 3.2, 4.9, -.45, .0, 'black', 'fb', **k); w.box(B-.2, L-B+.2, 4.85, 5.05, -.45, .12, 'black', 'flrtb', **k); n = 6; e = (L-2*B)/n
    for i in range(n): fixed(w, B+i*e, B+(i+1)*e, .45 if i not in (2,) else .03, 2.55, -.3, 'black', (0, .1), 2); fixed(w, B+i*e, B+(i+1)*e, 2.55, 3.2, -.3, 'black', (0, .1), 2)
    w.box(B, L-B, 0, .45, -.5, -.28, 'black', 'ft', **k); w.sign('metro', L*.36, 4.05, .015, 3.6, .7); w.sign('glenny', L*.77, 4.05, .015, 1.9, .34)
    # side walls above the neighbours
    for x, u, h0 in ((X[4], 1, 13.), (X[3], -1, 13.8)):
        q = Wall(s, (x, 0 if u > 0 else 44, .25), (0, u, 0), 9); q.face(0, 44, h0-.6, H-.9, 0, 'cobrick', dens=.12); q.box(0, 44, H-.9, H-.7, -.3, .06, 'stucco', 'ft', **k)
        for c in (12, 20, 29): z = 16.; q.box(c-.5, c+.5, z, z+1.9, 0, .012, 'dark', 'f', dens=.2); q.box(c-.6, c+.6, z-.12, z, 0, .07, 'stucco', 'flrtb', **k)
    Wall(s, (X[4], 44, .25), (-1, 0, 0), 3).face(0, L, 10, H-.8, 0, 'cobrick', dens=.3); s.quad([(X[3], 0, H-.8), (X[4], 0, H-.8), (X[4], 44, H-.8), (X[3], 44, H-.8)], 'roof', dens=.6)


def east200(s):
    w = at(s, X[4], .72, .12); L = X[5]-X[4]; H = 13.35; C0, C1 = 3.05, 4.4; T = H-.85; k = K; F = .85; r = sc.rng
    for a, b in ((0, F), (L-F, L)): w.box(a, b, 0, T, -.4, .3, 'marble', 'flr', **k); pass
    w.box(0, L, T, H, -.4, .34, 'marble', 'flrtb', **k)
    side = 9.9; gl, gr = F+side, L-F-side
    def wing(x, d):                                               # measured outward from the glass: rib, brick, pierced screen, brick, rib, two columns of brick panels
        U = lambda p, q: (x+p, x+q) if d > 0 else (x-q, x-p)
        for p in (.0, 4.05):
            a, b = U(p, p+.86); w.face(a, b, C1, T, .0, 'stucco', **k)
            for c in (a+.24, b-.24): lathe(s, w.pt(c, C1, -.02), [(.2, 0), (.2, T-C1)], 'stucco', 7, dens=.1, a0=-math.pi, a1=0); [w.box(c-.21, c+.21, z, z+.03, 0, .2, 'granite', 'f', dens=.2) for z in np.arange(C1+1.6, T, 1.6)]
        for p, q in ((.86, 1.5), (3.4, 4.05)): a, b = U(p, q); w.face(a, b, C1, T, .04, 'cobrick', **k)
        a, b = U(1.5, 3.4); w.face(a, b, C1, T, .02, 'stucco', **k); n = 10; h = (T-C1)/n
        for i in range(n):                                        # openwork concrete blocks: a square inside short bars, alternating
            z = C1+i*h; c = (a+b)/2; w.box(a, b, z-.02, z+.02, .02, .09, 'stucco', 'ftb', **k)
            if i % 2: [w.box(c+sx*.62-.15, c+sx*.62+.15, z+.12, z+h-.12, .02, .03, 'bark', 'f', dens=.12) for sx in (-1, 1)]; w.box(c-.34, c+.34, z+.1, z+h-.1, .02, .17, 'stucco', 'flrtb', **k); w.box(c-.17, c+.17, z+.24, z+h-.24, .17, .18, 'bark', 'f', dens=.12)
            else: [w.box(c+o-.1, c+o+.1, z+.12, z+h*.45, .02, .03, 'bark', 'f', dens=.12) for o in (-.7, -.25, .25, .7)]; [w.box(c+o-.1, c+o+.1, z+h*.58, z+h-.12, .02, .03, 'bark', 'f', dens=.12) for o in (-.48, 0, .48)]
        a, b = U(4.91, side); e = (b-a)/2; n = 5; h = (T-C1)/n; w.face(a, b, C1, T, .03, 'dark', dens=.12)
        for i in range(2):
            for j in range(n): w.box(a+i*e+.022, a+(i+1)*e-.022, C1+j*h+.022, C1+(j+1)*h-.022, .03, .075, 'cobrick', 'flrtb', dens=.08)
    wing(gl, -1); wing(gr, 1)
    # tall glass wall, five bays
    n = 5; e = (gr-gl)/n; rows = 5; h = (T-C1)/rows
    for i in range(n):
        lit = r.random() < .3
        for j in range(rows): fixed(w, gl+i*e+.09, gl+(i+1)*e-.09, C1+j*h, C1+(j+1)*h, -.1, 'black', (gl-1, C1+j*h-.3), lit=lit if j < 4 else None, fr=.04)
    for i in range(n+1): u = gl+i*e; w.box(max(gl, u-.11), min(gr, u+.11), C1, T, -.2, .22, 'dark', 'flr', **k)
    w.sign('200', gr+4.91+2.75, T-1.75, .1, 3.7, 2.5)
    # canopy the whole width, glass entrance, brick below
    w.box(.2, L-.2, C0, C1, -.4, 1.35, 'steel', 'flrtb', dens=.1); [w.box(x-.015, x+.015, C0, C1, 1.35, 1.353, 'granite', 'f', dens=.3) for x in np.arange(2.2, L, 2.2)]; w.box(.2, L-.2, (C0+C1)/2-.3, (C0+C1)/2-.27, 1.35, 1.353, 'granite', 'f', dens=.3)
    for a, b in ((F, 7.6), (L-7.6, L-F)): w.box(a, b, 0, C0, -.6, .02, 'cbrick', 'flr', **k)
    n = 14; a, b = 7.6, L-7.6; e = (b-a)/n; w.box(a, b, 0, .12, -.8, -.45, 'granite', 'ft', **k)
    for i in range(n): fixed(w, a+i*e, a+(i+1)*e, .12 if i not in (6, 7) else .02, 2.35, -.5, 'bronze' if i in (6, 7) else 'black', (a-1, .1), 2); fixed(w, a+i*e, a+(i+1)*e, 2.35, C0, -.5, 'black', (a-1, .1), 2)
    w.flat(a, b, C0, -.6, 0, 'stucco', False, **k)
    q = Wall(s, (X[4], BD, .72), (0, -1, 0), 0); s.quad([(X[4], 0, H+.3), (BL, 0, H+.3), (BL, BD, H+.3), (X[4], BD, H+.3)], 'roof', dens=.6)
    e = Wall(s, (BL, 0, .72), (0, 1, 0), 0); e.face(0, BD, 9, H, 0, 'cobrick', dens=.2)
    for x, y, a, b, h in ((40, 30, 12, 12, 4.4), (56, 12, 3, 2.4, 1.6)): o = [(x, y), (x+a, y), (x+a, y+b), (x, y+b)]; loop(s, o, H, H+h+.7, 'cobrick', dens=.3); mansard_roof(s, o, H+h+.7)


def mainblock(s):
    cleared(s); kresge(s); tilefront(s); brownstone(s); east200(s)
    q = Wall(s, (X[1], BD, 0), (0, -1, 0), 0); q.face(0, BD, -1.6, 14.1, 0, 'cobrick', dens=.25); s.quad([(X[1], 0, 13.9), (X[3], 0, 13.9), (X[3], BD, 13.9), (X[1], BD, 13.9)], 'roof', dens=.6)
    rear(s, (BL, BD), (X[4], BD), 14., 'cobrick', 3); rear(s, (X[4], BD), (X[1], BD), 14., 'crbrick', 4)
    skirt(s, [(0, 0), (BL, 0)], mat='granite')


# ------------------------------------------------------------------ One East Avenue
EL, EW, EH, FL = 36.96, 15.72, 45.0, 3.36                          # length, depth and height of the striped slab, storey


def folded(w, a, b, z, out, back=-1.6, period=1.6, h=.95, th=.22):
    """Folded-plate concrete edge: a row of trapezoid pleats jutting out over the wall."""
    n = max(1, round((b-a)/period)); p = (b-a)/n; prof = [(0, 0), (.16, 0), (.38, 1), (.66, 1), (.88, 0), (1, 0)]
    for i in range(n):
        for (t0, y0), (t1, y1) in zip(prof, prof[1:]):
            u0, u1, a0, a1 = a+(i+t0)*p, a+(i+t1)*p, z+y0*h, z+y1*h; q = [w.pt(u0, a0, out), w.pt(u1, a1, out), w.pt(u1, a1+th, out), w.pt(u0, a0+th, out)]; w.s.quad(q, 'pale', **K)
            w.s.quad([w.pt(u0, a0, back), w.pt(u1, a1, back), w.pt(u1, a1, out), w.pt(u0, a0, out)], 'pale', dens=.12); w.s.quad([w.pt(u0, a0+th, out), w.pt(u1, a1+th, out), w.pt(u1, a1+th, back), w.pt(u0, a0+th, back)], 'pale', dens=.12)


def stripes(w, L, z0, n, floors):
    """White marble strips standing proud of continuous dark window bands."""
    p = L/n; ww = p*.60; D = -.34; s = w.s; z1 = z0+floors*FL
    for i in range(n+1):
        c = i*p; a, b = max(0, c-ww/2), min(L, c+ww/2); w.box(a, b, z0-.3, z1, D, 0, 'marblew', 'flrb', dens=.16)
        for f in range(1, floors): w.box(a, b, z0+f*FL-.015, z0+f*FL+.015, 0, .002, 'steel', 'f', dens=.4)
    s.lite = True
    for i in range(n):
        a, b = i*p+ww/2, (i+1)*p-ww/2
        for f in range(floors):
            z = z0+f*FL; w.face(a, b, z, z+1.05, D+.04, 'black', dens=.15); fixed(w, a, b, z+1.05, z+FL, D+.08, 'black', (a-1.5, z+.1), fr=.05)
        w.face(a, b, z0-.3, z0, D+.04, 'black', dens=.2)
    s.lite = False


def one_east(s):
    k = K; west = Wall(s, (0, 0, 0), (1, 0, 0), 0); north = Wall(s, (0, EW, 0), (0, -1, 0), 40.); east = Wall(s, (EL, EW, 0), (-1, 0, 0), 60.); Z0 = 4.7; FLO = 11; T = Z0+FLO*FL
    for w, L, n in ((west, EL, 14), (north, EW, 6), (east, EL, 14)):
        stripes(w, L, Z0, n, FLO); w.face(0, L, T, EH-1.6, -.1, 'black', dens=.12); folded(w, -.9, L+.9, T+.55, 1.0)
        # recessed ground floor behind square piers (estimated)
        p = L/(n/2)
        if True:
            q = Wall(s, w.pt(0, 0, -1.7), w.u, w.uo); m = max(1, int((L-1)/1.7)); e = (L-3.4)/m; q.box(1.7, L-1.7, 0, .25, -.2, .05, 'granite', 'ft', **k)
            for i in range(m): fixed(q, 1.7+i*e, 1.7+(i+1)*e, .25, 3.0, 0, 'black', (0, .1), 2); fixed(q, 1.7+i*e, 1.7+(i+1)*e, 3.0, Z0-.3, 0, 'black', (0, .1), 2)
            w.flat(0, L, Z0-.3, -1.75, 0, 'stucco', False, dens=.12)
            for i in range(int(n/2)+1): c = min(L-.35, max(.35, i*p)); w.box(c-.35, c+.35, 0, Z0-.3, -.75, -.05, 'marblew', 'flr', **k)
    loop(s, [(0, .1), (EL, .1), (EL, EW-.1), (0, EW-.1)], T, EH-1.6, 'black', dens=.4); s.quad([(-.5, -.5, T+1.2), (EL, -.5, T+1.2), (EL, EW+.5, T+1.2), (-.5, EW+.5, T+1.2)], 'roof', dens=.7); o = [(8, 4), (26, 4), (26, 12), (8, 12)]; loop(s, o, T+1, T+4.2, 'steel', dens=.3); mansard_roof(s, o, T+4.2)
    # service tower: plain brown brick, a louvred head, a glazed joint against the slab
    a, b, y0, y1, H = EL, 51.16, 1.87, 12.13, 54.4; jx = EL+4.3; sw = Wall(s, (a, y0, 0), (1, 0, 0), 5); sw.face(4.3, b-a, 0, H, 0, 'ybrick', dens=.12); so = Wall(s, (b, y0, 0), (0, 1, 0), 9); so.face(0, y1-y0, 0, H, 0, 'ybrick', dens=.12); ea = Wall(s, (b, y1, 0), (-1, 0, 0), 14); ea.face(0, b-jx, 0, 46.5, 0, 'ybrick', dens=.12)
    for q, u0, u1 in ((sw, 0, 4.3), (ea, b-jx, b-a)):
        s.lite = True; n = 3; e = (u1-u0)/n
        for f in range(13): z = 1+f*FL; q.face(u0, u1, z, z+1.2, -.12, 'black', dens=.15); [fixed(q, u0+i*e, u0+(i+1)*e, z+1.2, z+FL, -.08, 'steel', (u0-1, z), fr=.05) for i in range(n)]
        s.lite = False; q.face(u0, u1, 0, 1, -.1, 'black', dens=.2); q.face(u0, u1, 1+13*FL, 46.5, -.1, 'black', dens=.2)
    ea.box(0, b-a, 46.5, H-.6, -.2, 0, 'black', 'f', dens=.15); [ea.box(u, u+.12, 46.7, H-.8, 0, .22, 'black', 'flr', dens=.3) for u in np.arange(.4, b-a-.3, .8)]; ea.box(-.1, b-a, H-.6, H, -.3, .3, 'ybrick', 'flrtb', **k); no = Wall(s, (a, y1, 0), (0, -1, 0), 3); no.face(0, y1-y0, 40, H, 0, 'ybrick', dens=.15); s.quad([(a, y0, H-.5), (b, y0, H-.5), (b, y1, H-.5), (a, y1, H-.5)], 'roof', dens=.6)
    for q, L in ((sw, b-a), (so, y1-y0), (no, y1-y0)): q.box(0, L, H-.05, H+.12, -.25, .08, 'dark', 'flrtb', **k)
    # low banking hall on East Avenue: concrete panels, brown band, pleated roof edge
    P = LOW; H1 = 6.6
    for (p, q) in zip(P, P[1:]+P[:1]):
        p, q = np.array(p), np.array(q); L = float(np.linalg.norm(q-p)); w = Wall(s, (*p, 0), (*(q-p), 0), float(p[0]))
        w.face(0, L, 0, H1-.7, 0, 'stucco', dens=.09)
        if L < 6: w.face(0, L, H1-.7, 8.4, 0, 'stucco', dens=.2); continue
        n = max(1, round(L/3.4)); e = L/n; w.box(0, L, H1-.7, H1, -.1, .12, 'ybrick', 'flrtb', **k); w.box(0, L, 3.1, 3.14, 0, .003, 'granite', 'f', dens=.3); [w.box(i*e-.018, i*e+.018, 0, H1-.7, 0, .003, 'granite', 'f', dens=.3) for i in range(1, n)]; folded(w, -.4, L+.4, H1+.05, 1.1, -1.2, 1.9, 1.1); w.box(0, L, 0, .35, 0, .06, 'granite', 'ft', **k); w.face(0, L, H1, 8.2, -1.1, 'stucco', dens=.2)
        if L > 20:
            for i in (2, 3, 4, 8, 9, 10):                                # tall slot windows (estimated)
                if (i+1)*e < L: fixed(w, i*e+.9, (i+1)*e-.9, .6, H1-1.0, .06, 'black', (i*e, .1), 2)
    p, q = np.array(P[2]), np.array(P[3]); Wall(s, (*p, 0), (*(q-p), 0)).sign('oneeast', 8., 4.6, .02, 5.4, .5); mansard_roof(s, P, 7.9); skirt(s, [(0, EW), (0, 0), (EL, 0)], mat='granite'); skirt(s, P+P[:1], mat='granite')


LOW = [(49.81, 14.74), (56.42, 9.27), (65.41, 22.1), (26.71, 50.37), (17.73, 39.22), (42.94, 19.98), (41.6, 18.21), (38.3, 18.2), (38.3, 13.9)]      # outline of the banking hall, OSM


if __name__ == '__main__':
    for f in (mainblock, one_east):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
