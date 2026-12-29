"""Rundel Memorial Library, 115 South Avenue: the Central Library of Rochester, 1933-36, by Gordon & Kaelber.

South Avenue front and river side were each measured off one straight-on photograph (Wikimedia Commons) and scaled to the mapped width; both agree with the LiDAR heights.
Broad Street side follows a photograph too, more loosely. The south side, the roof parts and the planting beds are estimates. The carved figures on the two pylons are only
suggested by plain draped shapes, and the sayings on the pylons and the wording on the river side are left out. Water in the arches stands still.
"""
import math
import scene as sc
from scene import Wall, lathe, tube
from downtown import K
from towers import edge
from deco import prism
from fitzhugh import flat_roof
from village import frame_of, walk, cut, arched

P0, P1 = (-972.67, 128.47), (-988.065, 191.57); BASE = -1.55; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
M, MS, GR, BZ, BK, PU, WA, TE, GL, ST, WD = ('rundel_'+n for n in ('stone', 'smooth', 'granite', 'bronze', 'black', 'purple', 'water', 'teal', 'globe', 'step', 'deep'))
O = [(0, 0), (65, 0), (65.1, 41.2), (-.1, 40.9)]; C = 32.5; F = G(C, -1.5)+.04; z = lambda v: F+v
WING, ATT, PYL = 30.3, 31.7, 32.6                                                       # tops: side parts, middle part, pylons
S0, S1, S2, S3 = 14.9, 19.3, 21.2, 23.8; T0, T1 = 25.8, 28.1                            # tall windows with their metal panel; small top windows
PA, PB = C-16.2, C-11.55; COL = [C+v for v in (-10.95, -6.6, -2.25, 2.25, 6.6, 10.95)]; BACK = -1.5


def tall(w, c, h, lo, a, b, hi, d=0., e=.45):
    """Bronze window over two floors: glass, ornamental panel, glass."""
    y = d-e+.12; w.box(c-h, c+h, a, b, y-.12, y, BZ, 'f', **K)
    for p, q in ((lo, a), (b, hi)):
        sc.glass(w, c-h, c+h, p, q, y-.07, 0, (c-h-1.2, p-.5), None, None); n = max(2, round((q-p)/.85))
        for j in range(1, n): v = p+(q-p)*j/n; w.box(c-h, c+h, v-.018, v+.018, y-.06, y-.02, BZ, 'ftb', dens=.2)
    for v in (lo, a, b, hi): w.box(c-h, c+h, max(lo, v-.07), min(hi, v+.07), y-.08, y+.03, BZ, 'ftb', dens=.15)
    for x in (c-h+.05, c-h/3, c+h/3, c+h-.05): w.box(x-.05, x+.05, lo, hi, y-.08, y+.04, BZ, 'flr', dens=.12)
    for i in range(3):
        x = c+(i-1)*2*h/3; m = (a+b)/2; w.box(x-h*.2, x+h*.2, a+.2, b-.2, y, y+.03, BZ, 'flrtb', dens=.15)
        for g in (-1, 0, 1): sc.ring(w, x, m+g*.5, .09, .15, y+.055, y+.03, BZ, n=8)


def small(w, c, h, lo, hi, d=0., e=.3):
    y = d-e+.1; sc.sash(w, c-h, c+h, lo, hi, y, (c-h-1, lo-.9), False, 0., None, .06, BZ, 0); w.box(c-.02, c+.02, lo, hi, y-.05, y, BZ, 'flr', dens=.2)
    for i in (1, 2): v = lo+(hi-lo)*i/3; w.box(c-h, c+h, v-.015, v+.015, y-.05, y-.005, BZ, 'ftb', dens=.2)
    w.box(c-h-.1, c+h+.1, lo-.14, lo, d-.02, d+.07, MS, 'flrtb', **K)


def rim(w, a, b, lo, hi, d=0., t=.16, p=.05):
    for q in ((a-t, a, lo, hi+t), (b, b+t, lo, hi+t), (a, b, hi, hi+t)): w.box(*q, d-.02, d+p, MS, 'flrtb', **K)


def crown(w, a, b, top, d=0., m=(0, 0), low=None):
    """String course under the small windows, cornice, plain parapet with its cap."""
    k = 29.0 if low is None else low; w.extrude(a, b, [(d, 25.0), (d+.1, 25.06), (d+.1, 25.2), (d, 25.24)], MS, *m, **K)
    w.extrude(a, b, [(d, k), (d+.12, k+.05), (d+.14, k+.2), (d+.36, k+.34), (d+.36, k+.48), (d, k+.52)], MS, *m, **K); w.extrude(a, b, [(d, top-.22), (d+.08, top-.2), (d+.08, top), (d-.5, top+.02)], MS, *m, **K)


def pierced(w, c, h, lo, hi, d):
    """Stone screen: a lattice in front of a dark hollow."""
    w.face(c-h, c+h, lo, hi, d-.2, BK, **K); nx, nz = 3, round((hi-lo)/.4); e, f = 2*h/nx, (hi-lo)/nz
    w.side(c-h, lo, hi, d-.2, d, MS, True, **K); w.side(c+h, lo, hi, d-.2, d, MS, False, **K); w.flat(c-h, c+h, lo, d-.2, d, MS, True, **K); w.flat(c-h, c+h, hi, d-.2, d, MS, False, **K)
    for i in range(1, nx): w.box(c-h+i*e-.05, c-h+i*e+.05, lo, hi, d-.15, d-.03, MS, 'flr', dens=.12)
    for j in range(1, nz): w.box(c-h, c+h, lo+j*f-.05, lo+j*f+.05, d-.15, d-.035, MS, 'ftb', dens=.12)
    for i in range(nx):
        for j in range(nz):
            if (i+j) % 2: x, y = c-h+(i+.5)*e, lo+(j+.5)*f; w.s.quad([w.pt(x-.12, y, d-.05), w.pt(x, y-.12, d-.05), w.pt(x+.12, y, d-.05), w.pt(x, y+.12, d-.05)], MS, dens=.15)


def figure(s, o, h, r):
    """A plain draped shape, half sunk in the wall."""
    lathe(s, tuple(o), [(0, .01), (r*.95, 0), (r*.8, h*.3), (r*.92, h*.62), (r*.8, h*.74), (r*.32, h*.8), (r*.3, h*.83), (r*.46, h*.87), (r*.48, h*.93), (r*.3, h*.985), (0, h)], MS, 14, dens=.1)


def column(s, c):
    r = .52; n = 16; z0, z1 = F, z(10.05); st = 2*math.pi/n; P = lambda t, k, v: (c[0]+r*k*math.cos(t), c[1]+r*k*math.sin(t), v)
    lathe(s, (*c, z0), [(r*1.2, 0), (r*1.2, .22), (r*1.05, .3)], MS, 20, dens=.1); H = [(z0+.28, 1.), (z0+5, .97), (z1-.75, .9)]
    for i in range(n):
        A = [(i*st, 1.), (i*st+.14*st, 1.), (i*st+.5*st, .94), (i*st+.86*st, 1.), ((i+1)*st, 1.)]
        for (t0, k0), (t1, k1) in zip(A, A[1:]):
            for (a, p), (b, q) in zip(H, H[1:]): s.quad([P(t0, k0*p, a), P(t1, k1*p, a), P(t1, k1*q, b), P(t0, k0*q, b)], MS, uv=[(t0*r, a), (t1*r, a), (t1*r, b), (t0*r, b)], dens=.14)
    lathe(s, (*c, z1-.75), [(r*.92, 0), (r*.97, .06), (r*.9, .1), (r*1.02, .5), (r*1.1, .6)], MS, 16, dens=.1); q = r*1.16; prism(s, [(c[0]-q, c[1]-q), (c[0]+q, c[1]-q), (c[0]+q, c[1]+q), (c[0]-q, c[1]+q)], z1-.16, z1, MS, .1, MS); s.quad([(c[0]-q, c[1]+q, z1-.16), (c[0]+q, c[1]+q, z1-.16), (c[0]+q, c[1]-q, z1-.16), (c[0]-q, c[1]-q, z1-.16)], MS, dens=.12)


def lamp(s, x, y, z0, h, post, big=False):
    lathe(s, (x, y, z0), [(.24, 0), (.24, .12), (.13, .35), (.08, .6), (.06, h-.5), (.12, h-.42), (.12, h-.36)], post, 10, dens=.15)
    if big: lathe(s, (x, y, z0+h-.36), [(.15, 0), (.24, .7)], GL, 6, dens=.2); lathe(s, (x, y, z0+h+.34), [(.28, 0), (.2, .16), (.05, .3), (.0, .42)], post, 6, dens=.2)
    else: lathe(s, (x, y, z0+h-.36), [(.1, 0), (.22, .14), (.25, .3), (.16, .48), (0, .54)], GL, 12, dens=.2)


def rail(s, p, q, zz, h=1.05):
    w = edge(s, p, q); L = math.dist(p, q); n = max(1, round(L/1.6))
    for f in (.12, h): w.box(0, L, zz+f-.03, zz+f+.02, -.03, .03, BK, 'flrtb', dens=.12); b = edge(s, q, p); b.face(0, L, zz+f-.03, zz+f+.02, .03, BK, dens=.12)
    for i in range(n+1): a = [w.o[k]+w.u[k]*L*i/n for k in (0, 1)]; tube(s, [(*a, zz-.05), (*a, zz+h)], .035, BK, 5)
    for i in range(round(L/.16)): a = [w.o[k]+w.u[k]*(i+.5)*.16 for k in (0, 1)]; tube(s, [(*a, zz+.12), (*a, zz+h)], .009, BK, 3)


def front(s):
    w = edge(s, O[0], O[1], 0); a, b = C-11.55, C+11.55
    for l, r, g in ((0, PA, -1), (2*C-PA, 65, 1)):                                    # side parts: three tall windows, three small ones above
        cs = [C+g*v for v in (18.9, 23.4, 27.9)]; ops = [(c-1.15, c+1.15, S0, S3) for c in cs]+[(c-.72, c+.72, T0, T1) for c in cs]
        cut(w, l, r, 9, WING, ops, M, .45, 0, MS); crown(w, l, r, WING, m=(1, 0) if g < 0 else (0, 1)); w.box(l, r, 9, S0-1.0, 0, .12, GR, 'flrt', **K)
        for c in cs: tall(w, c, 1.15, S0, S1, S2, S3); rim(w, c-1.15, c+1.15, S0, S3, t=.32); small(w, c, .72, T0, T1)
    for g in (-1, 1):                                                                 # pylons
        l, r = sorted((C+g*11.55, C+g*16.2)); m = (l+r)/2; d = .6; q = [(m-.62, m+.62, z(1.0), z(4.95)), (m-.62, m+.62, z(7.9), z(10.1))]; X = Wall(s, w.pt(0, 0, d), w.u)
        cut(X, l, r, 9, PYL, q, M, .2, 0, MS); [pierced(X, m, .62, o[2], o[3], 0) for o in q]; w.side(l, 9, PYL, -1.7, d, M, False, **K); w.side(r, 9, PYL, -1.7, d, M, True, **K); w.flat(l, r, PYL, -4, d, MS, True, **K)
        bk = Wall(s, w.pt(r, 0, -4), -w.u); bk.face(0, r-l, WING-.8, PYL, 0, M, **K)
        for u, f in ((l, False), (r, True)): w.side(u, WING-.8, PYL, -4, -1.7, M, f, **K)
        X.box(l-.02, r+.02, 9, z(.45), 0, .14, GR, 'flrt', **K); X.box(l, r, PYL-.25, PYL, 0, .08, MS, 'flrtb', **K); X.box(l+.35, r-.35, PYL-4.35, PYL-4.2, 0, .16, MS, 'flrtb', **K)
        for u, h, rr in ((m-1.25, 3.5, .52), (m, 2.95, .46), (m+1.25, 3.5, .52)): figure(s, X.pt(u, PYL-4.2, -.08), h, rr)
        p = X.pt(m, 0, -1.3); tube(s, [(p[0], p[1], PYL), (p[0], p[1], PYL+11)], .11, 'steel', 8, .05); lathe(s, (p[0], p[1], PYL+11), [(.03, 0), (.12, .1), (.12, .16), (0, .26)], MS, 8)
    # recessed bays behind the six columns
    X = Wall(s, w.pt(0, 0, BACK), w.u); cs = [(p+q)/2 for p, q in zip(COL, COL[1:])]; hw = 1.42; ce = z(10.05); dz = z(2.35)
    ops = [(c-hw, c+hw, z(.75) if i != 2 else F, z(9.85)) for i, c in enumerate(cs)]; cut(X, a, b, F-.1, ce, ops, MS, .4)
    for i, c in enumerate(cs):
        rim(X, c-hw, c+hw, ops[i][2], z(9.85), t=.2, p=.07)
        if i == 2: continue
        tall(X, c, hw, z(.75), z(3.6), z(5.0), z(9.85)); y = .42
        X.box(c-1.18, c+1.18, z(3.62), z(9.9), y, y+.03, PU, 'flrtb', **K); X.box(c-1.25, c+1.25, z(9.88), z(9.96), .0, y+.08, BZ, 'flrtb', dens=.15); X.box(c-1.22, c+1.22, z(3.57), z(3.63), y-.01, y+.05, BZ, 'flrtb', dens=.15)
        X.sign('banner'+str(i), c, z(5.1) if i in (1, 3) else z(5.6), y+.045, 1.9, 1.35 if i in (1, 3) else .8)
    c = C; y = -.28; X.box(c-hw, c+hw, z(5.5), z(7.15), y-.1, y, BZ, 'ftb', **K); X.box(c-hw+.12, c+hw-.12, z(5.62), z(7.03), y, y+.05, BZ, 'flrtb', **K)
    for lo, hi, n, k in ((z(7.15), z(9.85), 4, True), (z(3.75), z(5.5), 4, False), (z(2.5), z(3.6), 4, True)):
        sc.glass(X, c-hw, c+hw, lo, hi, y-.07, 0, (c-3, z(0)), 0., k)
        for j in range(n+1): u = c-hw+2*hw*j/n; X.box(u-.035, u+.035, lo, hi, y-.08, y+.03, BZ, 'flr', dens=.15)
        for v in (lo, (lo+hi)/2, hi): X.box(c-hw, c+hw, v-.03, v+.03, y-.08, y+.02, BZ, 'ftb', dens=.15)
    X.box(c-hw, c+hw, dz, z(2.5), y-.1, y+.1, BZ, 'ftb', **K); X.box(c-hw, c+hw, z(3.6), z(3.75), y-.1, y+.1, BZ, 'ftb', **K)
    for l, r in ((c-hw, c-.72), (c-.7, c-.01), (c+.01, c+.7), (c+.72, c+hw)): sc.sash(X, l, r, F, dz, y, (c-3, F-.02), False, 0., True, .1, BZ, 0)
    X.face(c-hw, c+hw, F, dz, y-.09, BK, **K); s.quad([X.pt(c-hw, F+.01, 0), X.pt(c+hw, F+.01, 0), X.pt(c+hw, F+.01, -.4), X.pt(c-hw, F+.01, -.4)], ST, **K)
    for g in (-1, 1): X.box(c+g*.13-.02, c+g*.13+.02, z(.85), z(1.35), y+.02, y+.08, 'steel', 'flrtb', dens=.2)
    w.flat(a, b, ce, BACK, 0, MS, False, **K); w.side(a, 9, ce, BACK, 0, M, True, **K); w.side(b, 9, ce, BACK, 0, M, False, **K)
    for u in COL: column(s, w.pt(u, 0, -.62)[:2])
    # beam with the name, inscription panel, cornice, attic
    w.face(a, b, ce, ATT, 0, M, **K); w.box(a, b, ce, z(10.3), 0, .06, MS, 'fb', **K); w.extrude(a, b, [(0, z(11.15)), (.16, z(11.2)), (.2, z(11.36)), (0, z(11.4))], MS, **K)
    for q in ((a+.35, b-.35, z(12.0), z(12.1)), (a+.35, b-.35, z(14.45), z(14.55)), (a+.35, a+.45, z(12.1), z(14.45)), (b-.45, b-.35, z(12.1), z(14.45))): w.box(*q, 0, .06, MS, 'flrtb', **K)
    w.extrude(a, b, [(0, z(14.8)), (.12, z(14.85)), (.14, z(15.05)), (.42, z(15.2)), (.42, z(15.42)), (0, z(15.46))], MS, **K); w.extrude(a, b, [(0, z(16.6)), (.12, z(16.66)), (.12, z(16.8)), (0, z(16.84))], MS, **K); w.extrude(a, b, [(0, ATT-.24), (.1, ATT-.22), (.1, ATT), (-.5, ATT+.02)], MS, **K)
    for i in range(24): u = a+(b-a)*(i+.5)/24; w.box(u-.012, u+.012, z(16.84), ATT-.24, 0, .012, GR, 'f', dens=.2)
    w.sign('library', C, z(10.72), .025, 12.6, .52); w.sign('name', C, z(13.95), .025, 14.2, .56); w.sign('gift', C, z(13.0), .025, 15.5, .95)


def steps(s):
    """Two flights on the real slope of the ground, side walls, beds and lamps."""
    q = lambda x0, x1, y0, y1, v: s.quad([(x0, y0, v), (x1, y0, v), (x1, y1, v), (x0, y1, v)], ST, dens=.07); lo = G(C, -12.2)+.02
    w = edge(s, O[0], O[1], 0); mid = lo+.72; n1, n2 = 5, max(4, round((F-mid)/.15))
    for (x0, x1), y0, y1, za, zb, n, deep in (((C-10.6, C+10.6), -12.1, -9.6, lo, mid, n1, -7.4), ((C-9, C+9), -7.4, -4.9, mid, F, n2, BACK*0+1.5)):
        for i in range(n):
            f, g = za+(zb-za)*i/n, za+(zb-za)*(i+1)/n; y = y0+(y1-y0)*i/n; e = y0+(y1-y0)*(i+1)/n if i < n-1 else deep; w.face(x0, x1, f-(.4 if i == 0 else 0), g, -y, ST, **K); q(x0, x1, y, e, g)
            for u, r in ((x0, False), (x1, True)): w.side(u, lo-1, g, -e, -y, ST, r, **K)
        for x in [x0+.2+(x1-x0-.4)*i/6 for i in range(7)]:                             # handrails
            p = [(x, y0, za+.02), (x, y0, za+.92), (x, y1, zb+.92), (x, y1, zb)]; tube(s, p, .025, BK, 5)
    for g in (-1, 1):
        l, r = sorted((C+g*10.6, C+g*14)); prism(s, [(l, -12.6), (r, -12.6), (r, -9.4), (l, -9.4)], lo-1, lo+1.15, MS, .08, MS); prism(s, [(l-.1, -12.7), (r+.1, -12.7), (r+.1, -9.3), (l-.1, -9.3)], lo+1.15, lo+1.32, MS, .08, MS)
        l, r = sorted((C+g*14, C+g*30.5)); prism(s, [(l, -12.4), (r, -12.4), (r, -12.0), (l, -12.0)], lo-1.2, lo+.82, MS, .08, MS)
        x = C+g*9.9; prism(s, [(x-.75, -5.6), (x+.75, -5.6), (x+.75, -4.1), (x-.75, -4.1)], lo, F+.35, GR, .08, GR); lamp(s, x, -4.85, F+.35, 3.6, TE, True)
        for v in (18.2, 25.4): x = C+g*v; lamp(s, x, -9.5, G(x, -9.5)-.05, 3.7, BK)


def river(s):
    w = edge(s, O[2], O[3], 100); L = math.dist(O[2], O[3]); A, B = 15.8, 48.3; X = Wall(s, w.pt(0, 0, .5), w.u, 100)
    arch = [4.1, 8.5, 12.9], [22.9, 27.5, 32.1, 36.7, 41.3], [52.1, 56.7, 61.2]; r = 1.45; gb = 8.1
    for v, a, b, cs, top in ((w, 0, A, arch[0], WING), (X, A, B, arch[1], ATT), (w, B, L, arch[2], WING)):
        arched(v, a, b, -1.5, gb, [(c, r, -1.4, 4.95) for c in cs], GR, 1.5)
        for c in cs:
            v.face(c-r, c+r, -1.5, 6.5, -1.5, BK, **K); sc.ring(v, c, 4.95, r+.02, r+.5, .05, 0, GR, 0, math.pi, 16); n = 13; v.box(c-r+.08, c+r-.08, -1.4, 3.75, -.75, -.66, WD, 'flrt', dens=.15)
            for i in range(n): u = c-r+.12+(2*r-.24)*(i+.5)/n; k = .045+.035*((i*7) % 3); t = 3.5+.25*((i*5) % 4); v.box(u-k, u+k, -1.4, t, -.62, -.5-.05*(i % 2), WA, 'flrt', dens=.15)
            v.box(c-r, c+r, 3.3, 3.55, -1.5, -.66, GR, 'ft', **K)
        v.extrude(a, b, [(0, gb-.05), (.16, gb), (.16, gb+.3), (0, gb+.42)], MS, *((1, 1) if v is X else (0, 0)), **K); mid = v is X
        side = [18.55, 45.7] if mid else []; ops = [(c-.72, c+.72, 9.8, 12.7) for c in (*cs, *side)]+[(c-.72, c+.72, T0, T1) for c in (*cs, *side)]+[(c-1.15, c+1.15, S0+.4*mid, S3) for c in cs]+[o for c in side for o in ((c-.72, c+.72, S0+.2, S1), (c-.72, c+.72, S2, S3))]
        cut(v, a, b, gb, top, ops, M, .45, 0, MS); crown(v, a, b, top, m=(1, 1) if mid else (1, 0) if a == 0 else (0, 1), low=29.1)
        for c in (*cs, *side): small(v, c, .72, 9.8, 12.7, e=.45); small(v, c, .72, T0, T1, e=.45)
        for c in cs: tall(v, c, 1.15, S0+.4*mid, S1, S2, S3)
        for c in side: small(v, c, .72, S0+.2, S1, e=.45); small(v, c, .72, S2, S3, e=.45)
    for u, f in ((A, False), (B, True)): w.side(u, -1.5, gb, 0, .5, GR, f, **K); w.side(u, gb, ATT, 0, .5, M, f, **K); w.side(u, WING-1, ATT, -.5, 0, M, f, **K)
    for u in (18.55, 45.7): sc.ring(X, u, 30.55, .42, .6, .12, 0, MS, n=20); sc.disc(X, u, 30.55, .4, .05, MS, n=16)
    a, b = 19.6, 44.7; X.box(a, b, 13.95, 14.3, 0, 1.5, MS, 'flrtb', **K); X.box(a, b, 14.3, 15.15, 1.25, 1.45, M, 'flr', **K); X.box(a-.05, b+.05, 15.15, 15.32, 1.2, 1.52, MS, 'flrtb', **K); bk = Wall(s, X.pt(b, 0, 1.25), -w.u); bk.face(0, b-a, 14.3, 15.15, 0, M, **K)
    for u, f in ((a, False), (b, True)): X.side(u, 14.3, 15.15, 0, 1.3, M, f, **K); X.side(u+(.2 if not f else -.2), 14.3, 15.15, 0, 1.3, M, not f, **K)
    for c in [20.6]+[(p+q)/2 for p, q in zip(arch[1], arch[1][1:])]+[43.6]:
        for g in (-.42, .42): X.box(c+g-.2, c+g+.2, 13.4, 13.95, 0, 1.25, MS, 'flrb', **K); X.box(c+g-.2, c+g+.2, 12.9, 13.4, 0, .75, MS, 'flrb', **K); X.box(c+g-.16, c+g+.16, 12.5, 12.9, 0, .35, MS, 'flrb', **K)


def ends(s):
    for i, (p, q) in enumerate(((O[1], O[2]), (O[3], O[0]))):
        w = edge(s, p, q, 200+80*i); L = math.dist(p, q); cs = [L/2+4.7*(k-2.5) for k in range(6)]; ops = [(c-1.15, c+1.15, S0, S3) for c in cs]+[(c-.72, c+.72, T0, T1) for c in cs]; dr = L/2-16.2
        ops += [(dr-.95, dr+.95, G(65.8, dr)+.02, G(65.8, dr)+2.7)] if i == 0 else []; cut(w, 0, L, 8.1, WING, ops, M, .45, 0, MS); w.face(0, L, -1.5, 8.1, 0, GR, **K); crown(w, 0, L, WING, m=(1, 1))
        for c in cs: tall(w, c, 1.15, S0, S1, S2, S3); rim(w, c-1.15, c+1.15, S0, S3, t=.3); small(w, c, .72, T0, T1)
        w.extrude(0, L, [(0, 14.0), (.12, 14.04), (.12, 14.2), (0, 14.26)], MS, 1, 1, **K)
        if i == 0:
            lo, hi = ops[-1][2:]; [sc.sash(w, l, r, lo, hi, -.3, (dr-2, lo-.02), False, 0., True, .1, BZ, 0) for l, r in ((dr-.95, dr-.01), (dr+.01, dr+.95))]; w.box(dr-1.2, dr+1.2, hi, hi+.3, 0, .3, MS, 'flrtb', **K)


def grounds(s):
    """Broad Street terrace: curved planters, railing over the river; walls down to the water on both sides."""
    for x0, x1, y in ((65.1, 74, 40.6), (-12, -.1, 39.8)):
        t = G((x0+x1)/2, 30)+.02; v = edge(s, (x1, y), (x0, y), 300); L = x1-x0; v.box(0, L, -1.5, t, -.4, 0, GR, 'flr', **K); v.box(0, L, t-.05, t+.18, -.45, .08, MS, 'flrtb', **K); yb = 35 if x0 > 0 else 31; s.quad([(x0, yb, t), (x1, yb, t), (x1, y, t), (x0, y, t)], ST, dens=.06); rail(s, (x1, y-.2), (x0, y-.2), t+.18)
        if x0 > 0: v = edge(s, (x1, yb), (x1, y), 330); v.face(0, y-yb, -1.5, t, 0, GR, **K); rail(s, (x1, yb), (x1, y-.2), t+.02)
        if x0 < 0: rail(s, (x0, yb), (x0, y-.2), t+.02); v = edge(s, (x0, y), (x0, yb), 330); v.face(0, y-yb, -1.5, t, 0, GR, **K)
    for y, r in BEDS:
        t = G(69, y); n = 14; A = [(math.pi*(i/n), ) for i in range(n+1)]; I = [(66.1+math.sin(a)*r*.62, y-math.cos(a)*r) for a, in A]; h = t+.5; prism(s, I, t-.4, h, MS, .08, MS); J = [(66.35+math.sin(a)*(r-.22)*.6, y-math.cos(a)*(r-.25)) for a, in A]; prism(s, J, h, h+.06, 'rundel_leaf', .1, 'rundel_leaf')
        for i in range(9): a = math.pi*(i+.5)/9; k = .3+.09*(i*5 % 3); lathe(s, (66.6+math.sin(a)*(r-.8)*.5, y-math.cos(a)*(r-.7), h), [(k*.7, 0), (k, k*.5), (k*.8, k*1.05), (0, k*1.4)], 'rundel_leaf', 7, dens=.15)


BEDS = [(11.5, 3.2), (21, 3.2), (30, 3.2)]


def build(s):
    front(s); steps(s); river(s); ends(s); grounds(s); rf = WING-.75; flat_roof(s, O, rf)
    for p, q in zip(O, O[1:]+O[:1]): L = math.dist(p, q); b = edge(s, q, p); b.face(.5, L-.5, rf, WING, .5, 'stucco', **K)
    w = edge(s, O[0], O[1]); a, b = PB, 2*C-PB; bk = Wall(s, w.pt(b, 0, -.5), -w.u); bk.face(0, b-a, rf, ATT+.02, 0, 'stucco', **K)
    v = edge(s, O[2], O[3]); v.flat(15.8, 48.3, ATT+.02, -.5, .1, MS, True, **K); bk = Wall(s, v.pt(48.3, 0, -.5), -v.u); bk.face(0, 32.5, rf, ATT+.02, 0, 'stucco', **K)
    for x0, x1, y0, y1, t in ((22, 30, 4.5, 10.5, 32.4), (37, 45, 4.5, 10.5, 32.4), (15, 50, 13, 34, 31.6)):
        R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; prism(s, R, rf, t, 'stucco', .06, 'gravel' if t > 32 else 'stucco')
        for p, q in zip(R, R[1:]+R[:1]): edge(s, p, q).box(0, math.dist(p, q), t-.15, t+.12, -.2, .05, 'steel', 'flrtb', dens=.08)
    for i in range(10):                                                                # low glazed roof lights
        x = 17+3.2*i; s.quad([(x, 15, 31.65), (x+2.4, 15, 31.65), (x+2.4, 23.4, 32.5), (x, 23.4, 32.5)], 'steel', dens=.1); s.quad([(x+2.4, 32, 31.65), (x, 32, 31.65), (x, 23.4, 32.5), (x+2.4, 23.4, 32.5)], 'steel', dens=.1)


PAVE = 1
TINT = {M: 'cdbf9f', MS: 'c6b897', GR: '938c80', BZ: '2f2c27', BK: '17181a', PU: '44265f', WA: 'c6d2d5', TE: '3f7f78', WD: 'a3b2b5', GL: 'f3d795', ST: '9c968a', 'rundel_leaf': '4c5e2f'}
PAINT = {M: ('pale', [1.66, 1.46, 1.13], .75, .45), GR: ('pale', [1.02, .96, .86], .85, .7)}
ROUGH = {MS: .75, GR: .85, BZ: .45, BK: .4, PU: .8, WA: .25, WD: .3, TE: .5, GL: .4, ST: .85, 'rundel_leaf': .9}
_lo = G(C, -12.2)
SITE = dict(id='osm-way-108280712', name='Rundel Memorial Library', origin=P0, deg=DEG, base=BASE, build=build, seed=1936, forecourt=[(21.9, -17), (79, -17), (79, 40), (65.1, 40), (65.1, -12.5), (43.1, -12.5), (43.1, 0), (21.9, 0)],
            clear=[[(0, -13), (18, -13), (18, -17), (47, -17), (47, -13), (65, -13), (65, 0), (0, 0)], [(65, -9), (74, -9), (74, 41), (65, 41)], [(-12, 28), (0, 28), (0, 40), (-12, 40)]],
            solids=[(WING, [(0, 0), (PB, 0), (PB, 1.5), (2*C-PB, 1.5), (2*C-PB, 0), (65, 0), (65.1, 41.2), (-.1, 40.9)])]+[(PYL, [(C+l, -.6), (C+r, -.6), (C+r, 1.5), (C+l, 1.5)]) for l, r in ((-16.2, -11.55), (11.55, 16.2))]
            +[(WING, [(PB, 0), (2*C-PB, 0), (2*C-PB, 1.5), (PB, 1.5)], z(10))]+[(z(10), [(u-.5, .12), (u+.5, .12), (u+.5, 1.12), (u-.5, 1.12)]) for u in COL]
            +[(_lo+1.3, [(C+l, -12.6), (C+r, -12.6), (C+r, -9.4), (C+l, -9.4)]) for l, r in ((-14, -10.6), (10.6, 14))]+[(_lo+.82, [(C+l, -12.4), (C+r, -12.4), (C+r, -12), (C+l, -12)]) for l, r in ((-30.5, -14), (14, 30.5))]
            +[(F+.35, [(C+g*9.9-.75, -5.6), (C+g*9.9+.75, -5.6), (C+g*9.9+.75, -4.1), (C+g*9.9-.75, -4.1)]) for g in (-1, 1)]
            +[(G(69, 30)+1.2, [(65.1, 38), (74, 38), (74, 40.6), (65.1, 40.6)]), (G(-5, 30)+1.1, [(-12, 31), (0, 31), (0, 39.8), (-12, 39.8)])]+[(G(69, y)+.6, [(66.1, y-r), (66.1+r*.45, y-r*.7), (66.1+r*.62, y), (66.1+r*.45, y+r*.7), (66.1, y+r)]) for y, r in BEDS])
