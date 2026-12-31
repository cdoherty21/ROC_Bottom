"""Main Street Armory, 900 East Main Street (1905): a brick castle with a tall gate tower, stone battlements, two round sandstone turrets at the door and a big drill hall behind.

Front read by eye off the straight-on photograph on Wikimedia Commons; the east side off RetroSeasons and the winter front off the Associated Press picture at newyorkupstate.com (all looked at only). Drill hall roof and the low side blocks from the State aerial.
Outline: OpenStreetMap; heights LiDAR. Back, west side and hall walls are estimates; the electronic sign carries only the building's name.
Building frame: origin at the west corner on East Main Street, x along the front, y into the block.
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
from village import frame_of, cut, arched, gothic

P0, P1 = (650.099, 915.314), (718.063, 933.633); BASE = 3.85; DEG, AT = frame_of(P0, P1); L = 70.4; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
BR, LS, RS, SL, RF, FR, RD, IR, WD, BL = ('armory_'+n for n in ('brick', 'stone', 'red', 'sill', 'roof', 'frame', 'redpanel', 'iron', 'white', 'blue')); G = -1.; C = L/2


def glass(w, a, b, lo, hi, d, fr=FR, n=1, bars=(), kind=2):
    for i in range(n): sc.glass(w, a+(b-a)*i/n, a+(b-a)*(i+1)/n, lo, hi, d, kind, (a-.3, lo-.6), None, bool(sc.rng.random() < .2))
    t = .055; [w.box(*q, d, d+.05, fr, f, **K) for q, f in (((a, a+t, lo, hi), 'fr'), ((b-t, b, lo, hi), 'fl'), ((a, b, lo, lo+t), 'ft'), ((a, b, hi-t, hi), 'fb'))]; [w.box(a, b, z-.03, z+.03, d, d+.05, fr, 'ftb', **K) for z in bars]; [w.box(a+(b-a)*i/n-.03, a+(b-a)*i/n+.03, lo, hi, d, d+.05, fr, 'flr', **K) for i in range(1, n)]


def slots(w, a, b, z0, z1, ops, mat=BR, dep=.24, lintel=True, kind=2):
    """Band of wall with rectangular windows (centre, half width, low, high)."""
    O = [(c-h, c+h, lo, hi) for c, h, lo, hi in ops]; cut(w, a, b, z0, z1, O, mat, dep)
    for l, r, lo, hi in O:
        glass(w, l, r, lo, hi, -dep, bars=((lo+hi)/2,) if hi-lo > 1.6 else (), kind=kind); w.box(l-.12, r+.12, lo-.16, lo, 0, .07, SL, 'flrtb', **K)
        if lintel: w.box(l-.16, r+.16, hi, hi+.34, 0, .05, LS, 'flrtb', **K)


def rounds(w, a, b, z0, z1, ops, mat=BR, dep=.26, trim=LS):
    """Band of wall with round-headed windows (centre, half width, low, spring)."""
    arched(w, a, b, z0, z1, ops, mat, dep, 8)
    for c, r, lo, sp in ops:
        glass(w, c-r, c+r, lo, sp+r, -dep, bars=(sp-.1,)); w.box(c-r-.1, c+r+.1, lo-.16, lo, 0, .07, SL, 'flrtb', **K)
        if trim: sc.ring(w, c, sp, r+.01, r+.34, .05, 0, trim, 0, math.pi, 12); [w.box(c+g*(r+.17)-.17, c+g*(r+.17)+.17, sp-.55, sp, 0, .05, trim, 'flrb', **K) for g in (-1, 1)]


def base(w, a, b, wins=(), top=1.5):
    w.side(a, G, top, 0, .1, RS, False, **K); w.side(b, G, top, 0, .1, RS, True, **K); cut(w, a, b, G, top, [(c-.4, c+.4, .35, 1.) for c in wins], RS, .3, .1); w.flat(a, b, top, 0, .1, RS, True, **K)
    for c in wins: w.box(c-.4, c+.4, .35, 1., -.2, -.18, 'dark', 'f', **K)


def crown(s, x0, x1, y0, y1, zb, zt, nx, ny, faces='sewn', o=.42, mh=1.15, corbel=1.25, arches=None):
    """Stone battlement standing out over the wall on corbels, with merlons. faces: which sides are free (s = Main Street)."""
    E = dict(s=((x0, y0), (x1, y0)), e=((x1, y0), (x1, y1)), n=((x1, y1), (x0, y1)), w=((x0, y1), (x0, y0))); zc = zt-mh
    m = lambda f: o if f in faces else 0
    for f in faces:
        p, q = E[f]; w = edge(s, p, q, 40*'sewn'.index(f)+x0); l = math.dist(p, q); prev, nxt = {'s': 'we', 'e': 'sn', 'n': 'ew', 'w': 'ns'}[f]; a, b = -m(prev), l+m(nxt); n = nx if f in 'sn' else ny
        ops = arches if arches and f in 'se' else None
        if ops:                                                            # windows inside the stone band: it leans outward from the wall
            cs = [l*(i+.5)/ops[0] if f == 'e' and ops[0] > 3 else l/2+(i-(ops[0]-1)/2)*ops[1] for i in range(ops[0])]; r, lo, sp = ops[2:]; d = o; v = edge(s, w.pt(a, 0, d)[:2], w.pt(b, 0, d)[:2], 7); sh = -a
            arched(v, 0, b-a, zb+corbel, zc, [(c+sh, r, lo, sp) for c in cs], LS, o+.2, 8); [glass(v, c+sh-r, c+sh+r, lo, sp+r, -o-.2, bars=(sp-.1,)) for c in cs]
        else: w.face(a, b, zb+corbel, zc, o, LS, **Q)
        w.face(-.01, l+.01, zb-.05, zb+corbel, .012, BR, **Q); k = max(2, round(l/1.05)); e = l/k; w.flat(a, b, zb+corbel, 0, o, LS, False, **K)
        for i in range(k): u = (i+.5)*e; w.box(u-.29, u+.29, zb+corbel*.5, zb+corbel, 0, o, LS, 'flrb', dens=.12); w.box(u-.29, u+.29, zb, zb+corbel*.5, 0, o*.5, LS, 'flrb', dens=.12)
        w.box(a, b, zc-.42, zc-.22, o, o+.06, LS, 'ftb', **K); v = edge(s, q, p, 3); v.face(-m(nxt), l+m(prev), zc-1.5, zc, .45-o+o-.0, LS, **Q) if False else None
        t = .55; iw = edge(s, w.pt(b, 0, o-t)[:2], w.pt(a, 0, o-t)[:2], 9); iw.face(t if nxt in faces else 0, b-a-(t if prev in faces else 0), zc-1.1, zc, 0, LS, **Q); w.flat(a, b, zc, o-t, o, LS, True, **K)
        W = (b-a); g = W/(n*1.62+(n-1)); mw = g*1.62
        for i in range(n): u = a+i*(mw+g); w.box(u, u+mw, zc, zt, o-t, o, LS, 'flrt', dens=.12); edge(s, w.pt(u+mw, 0, o-t)[:2], w.pt(u, 0, o-t)[:2], 5).face(0, mw, zc, zt, 0, LS, **K)
    prism_ = box(x0-m('w')+.5, x1+m('e')-.5, y0-m('s')+.5, y1+m('n')-.5); flat_roof(s, prism_, zc-1.1, RF)


def quoins(w, u, z0, z1, side):
    n = round((z1-z0)/.42); e = (z1-z0)/n
    for i in range(n): l = .78 if i % 2 else .5; a, b = (u, u+l) if side > 0 else (u-l, u); w.box(a, b, z0+i*e+.012, z0+(i+1)*e-.012, 0, .05, LS, 'flrtb', dens=.12)


def sector(s, x, y, a, r0, r1, z0, z1, mat, h=.2):
    """One merlon on a round tower: a closed block between two radii."""
    A = [a-h, a, a+h]; prism(s, [(x+r1*math.cos(t), y+r1*math.sin(t)) for t in A]+[(x+r0*math.cos(t), y+r0*math.sin(t)) for t in A[::-1]], z0, z1, mat, .12, mat)


def turretlet(s, x, y, z0, z1, r=.8):
    """Slim stone cylinder on a carved corbel, with a small battlement."""
    lathe(s, (x, y, 0), [(.12, z0-1.3), (.5, z0-.75), (.62, z0-.5), (r+.1, z0), (r+.1, z0+.25), (r, z0+.35), (r, z1-1.5), (r+.14, z1-1.35), (r+.14, z1-.75), (r-.3, z1-.75), (r-.3, z1-1.2), (0, z1-1.2)], LS, 14, dens=.12)
    for i in range(4): a = math.pi/4+i*math.pi/2; sector(s, x, y, a, r-.3, r+.14, z1-.76, z1, LS, .52)


def ends(s):
    """End towers and the lower wings between them and the turret blocks, mirrored."""
    for sd in (0, 1):
        X = (lambda v: v) if sd == 0 else (lambda v: L-v); seg = lambda a, b, y, no: edge(s, (min(X(a), X(b)), y), (max(X(a), X(b)), y), no)
        w = seg(0, 9.3, 0, 100+sd*60); base(w, 0, 9.3, (2.91, 4.65, 6.39)); slots(w, 0, 9.3, 1.5, 6.4, [(c, .4, 2.4, 5.6) for c in (2.91, 4.65, 6.39)]); slots(w, 0, 9.3, 6.4, 13.3, [(c, .4, 7.4, 10.2) for c in (2.91, 4.65, 6.39)])
        w = edge(s, (L, 0), (L, 15.6), 130) if sd else edge(s, (0, 15.6), (0, 0), 160); cs = [2+2.32*i for i in range(6)]; base(w, 0, 15.6, cs[1::2]); slots(w, 0, 15.6, 1.5, 6.4, [(c, .4, 2.4, 5.6) for c in cs]); slots(w, 0, 15.6, 6.4, 13.3, [(c, .4, 7.4, 10.2) for c in cs])
        v = edge(s, (9.3, 0), (9.3, 1.2), 190) if sd == 0 else edge(s, (L-9.3, 1.2), (L-9.3, 0), 195); v.face(0, 1.2, G, 14.2, 0, BR, **Q); v = edge(s, (9.3, 0), (9.3, 15.6), 197) if sd == 0 else edge(s, (L-9.3, 15.6), (L-9.3, 0), 198); v.face(0, 15.6, 13., 14.2, 0, BR, **Q)
        v = edge(s, (9.3, 15.6), (0, 15.6), 199) if sd == 0 else edge(s, (L, 15.6), (L-9.3, 15.6), 199); v.face(0, 9.3, G, 14.2, 0, BR, **Q)
        crown(s, min(X(0), X(9.3)), max(X(0), X(9.3)), 0, 15.6, 12.7, 17.9, 5, 8, arches=(3, 1.74, .42, 14.1, 15.2) if True else None)
        w = seg(9.3, 20.7, 1.2, 220+sd*30); c = 11.4*.5; u = [c-1.07, c+1.07]; q = [1.7, 9.7]; base(w, 0, 11.4, u); slots(w, 0, 11.4, 1.5, 6.4, [(v, .42, 2.4, 5.4) for v in u]+[(v, .22, 2.9, 4.1) for v in q])
        rounds(w, 0, 11.4, 6.4, 10.4, [(v, .42, 7.1, 9.1) for v in u]); slots(w, 0, 11.4, 10.4, 14.0, [(v, .3, 11.55, 12.75) for v in (1.9, u[0], u[1], 9.5)], lintel=False); w.box(0, 11.4, 11.05, 11.27, 0, .08, LS, 'ftb', **K); w.box(0, 11.4, 13.1, 13.35, 0, .12, LS, 'ftb', **K); w.box(0, 11.4, 13.9, 14.45, -.5, .32, LS, 'flrtb', dens=.12); [w.box(z-.14, z+.14, 13.35, 13.9, 0, .28, LS, 'flrb', dens=.15) for z in np.arange(.4, 11.3, .82)]
        flat_roof(s, box(min(X(9.3), X(20.7)), max(X(9.3), X(20.7)), 1.6, 15.6), 13.6, RF)


def blocks(s):
    """The two turret blocks beside the gate tower."""
    for sd in (0, 1):
        x0, x1 = (20.7, 27.1) if sd == 0 else (L-27.1, L-20.7); w = edge(s, (x0, -.25), (x1, -.25), 300+sd*40); l = x1-x0; c = l/2-(.1 if sd == 0 else -.1); u = [c-.95, c+.95]; base(w, 0, l, u)
        slots(w, 0, l, 1.5, 6.4, [(v, .5, 2.6, 5.5) for v in u]); slots(w, 0, l, 6.4, 11.4, [(v, .5, 7.5, 10.2) for v in u]); rounds(w, 0, l, 11.4, 16.2, [(v, .42, 12.3, 13.9) for v in u]); quoins(w, 0 if sd == 0 else l, 1.5, 16.1, 1 if sd == 0 else -1)
        o = edge(s, (x0, 9.), (x0, -.25), 380) if sd == 0 else edge(s, (x1, -.25), (x1, 9.), 385); o.face(0, 9.25, G, 17., 0, BR, **Q); quoins(o, 9.25 if sd == 0 else 0, 1.5, 16.1, -1 if sd == 0 else 1); i_ = edge(s, (x1, -.25), (x1, 9), 390) if sd == 0 else edge(s, (x0, 9), (x0, -.25), 392); i_.face(0, 9.25, 14, 17., 0, BR, **Q)
        edge(s, (x1, 9.), (x0, 9.), 395).face(0, l, 13, 17.2, 0, BR, **Q); crown(s, x0, x1, -.25, 9., 15.9, 20.2, 4, 5, 'sewn')


def tower(s):
    X0, X1, Y0, Y1 = 29.35, 41.05, -3.7, 8.3; l = X1-X0; c = l/2
    # shoulders
    for x0, x1, no in ((27.0, 29.6, 430), (40.8, 43.4, 450)):
        w = edge(s, (x0, -.1), (x1, -.1), no); m = 1.6 if x0 < C else 1.; w.face(0, 2.6, G, 1.5, .1, RS, **Q); slots(w, 0, 2.6, 1.5, 28.4, [(m, .22, 12.7, 13.8)], lintel=True); v = edge(s, (x0, 9.6), (x0, -.1), no+5) if x0 < C else edge(s, (x1, -.1), (x1, 9.6), no+9); v.face(0, 9.7, 13, 28.4, 0, BR, **Q)
    w = edge(s, (43.4, 9.6), (27., 9.6), 470); w.face(0, 16.4, 13, 28.4, 0, BR, **Q); crown(s, 27., 43.4, -.1, 9.6, 27.9, 31.9, 9, 5, 'sewn')
    for x in (27.-.2, 43.4+.2): [turretlet(s, x, y, 26.2, 33.4, .62) for y in (2.4, 7.2)]
    # shaft
    w = edge(s, (X0, Y0), (X1, Y0), 480); R = 2.5; arched(w, 0, l, G, 7.6, [(c, R, 1.5, 3.7)], BR, .5, 16); slots(w, 0, l, 7.6, 11.6, [(c+d, .3, 9.95, 10.75) for d in (-1.65, 0, 1.65)]); slots(w, 0, l, 11.6, 17., [(c+d, .32, 12.5, 15.8) for d in (-1.65, 0, 1.65)])
    gothic(w, 0, l, 17., 35.7, [('b', c, 1.5, 21.1, 28.4)], BR, .45, LS)
    w.face(c-1.5, c+1.5, 21.1, 31., -.445, FR, **K)
    lo, sp, h = 21.1, 28.4, 1.5; d = -.42; A = [math.radians(60)*i/6 for i in range(7)]; hw = lambda z: h if z <= sp else max(0., -h+math.sqrt(max(0, (2*h)**2-(z-sp)**2)))
    for i, (z0, z1) in enumerate([(21.1, 22.5), (22.5, 23.), (23.3, 25.3), (25.3, 25.9), (26.9, 28.4), (28.4, 29.6), (29.6, 30.95)]):
        t = hw(z1); m = 4 if t > 1. else 2; e = 2*t/m; [sc.glass(w, c-t+j*e, c-t+(j+1)*e, z0, z1, d, 2, (c-2, z0-.5), None, False) for j in range(m)]; [w.box(c-t+j*e-.04, c-t+j*e+.04, z0, z1, d, d+.08, FR, 'flr', **K) for j in range(m+1)]
    for z0, z1, m in ((23., 23.3, FR), (25.9, 26.9, FR)): w.box(c-h, c+h, z0, z1, d-.02, d+.05, m, 'ftb', **K)
    for z in (22.5, 25.3, 28.4, 29.6): w.box(c-hw(z), c+hw(z), z-.06, z+.06, d, d+.1, FR, 'ftb', **K)
    [w.box(c-h+.12+.72*j, c-h+.12+.72*j+.6, 26., 26.8, d+.05, d+.07, 'armory_carve', 'f', **K) for j in range(4)]; [w.box(c-h+.75*j+.06, c-h+.75*j+.69, 23.35, 23.9, d+.01, d+.03, RD, 'f', **K) for j in range(4)]
    for g in (-1, 1): quoins(w, c+g*(h+.02), 21.1, 28.4, g)
    P = [(c-h+2*h*math.cos(a), sp+2*h*math.sin(a)) for a in A]; P1_ = [(c-h+(2*h+.6)*math.cos(a), sp+(2*h+.6)*math.sin(a)) for a in A]
    for (a, b, e, f) in zip(P, P[1:], P1_, P1_[1:]):
        for g in (-1, 1): m = lambda p: p if g > 0 else (2*c-p[0], p[1]); q = [w.pt(*m(a), .05), w.pt(*m(e), .05), w.pt(*m(f), .05), w.pt(*m(b), .05)]; out(w, q, LS, dens=.12)
    # balcony under the big window
    w.box(c-2.5, c+2.5, 19.6, 20.9, 0, 1.05, LS, 'flrb', dens=.12); w.flat(c-2.5, c+2.5, 20.3, .0, .8, LS, True, **K); [w.box(c-2.5+i*1.12, c-2.5+i*1.12+.62, 20.9, 21.3, .75, 1.05, LS, 'flrtb', **K) for i in range(5)]; [(w.box(u-.17, u+.17, 18.9, 19.6, 0, .9, LS, 'flrb', **K), w.box(u-.17, u+.17, 18.2, 18.9, 0, .5, LS, 'flrb', **K)) for u in np.linspace(c-2.2, c+2.2, 5)]
    # other sides
    for p, q, no in (((X1, Y0), (X1, Y1), 500), ((X1, Y1), (X0, Y1), 520), ((X0, Y1), (X0, Y0), 540)):
        v = edge(s, p, q, no); m = math.dist(p, q); v.face(0, m, G if no != 520 else 24, 17, 0, BR, **Q); slots(v, 0, m, 17, 35.7, [(2.2, .28, 23.5, 25.2), (m-2.2, .28, 23.5, 25.2)] if no == 520 else [])
    # head: blind pointed arches, stone, battlement and the paired cylinders
    for i, (p, q) in enumerate((((X0, Y0), (X1, Y0)), ((X1, Y0), (X1, Y1)), ((X1, Y1), (X0, Y1)), ((X0, Y1), (X0, Y0)))):
        v = edge(s, p, q, 560+i*20); m = math.dist(p, q); v.box(-.12, m+.12, 35.55, 35.85, 0, .14, LS, 'flrtb', **K); v.face(0, m, 35.7, 39.4, 0, BR, **Q); k = 7; e = m/k
        for j in range(k):
            u = (j+.5)*e; r = .4; z0, z1 = 36.4, 38.; w0, w1 = u-e/2 if j else -.4, u+e/2 if j < k-1 else m+.4; v.box(w0, u-r, z0-.4 if j else 35.85, 39.4, 0, .4, LS, 'fr', dens=.12); v.box(u+r, w1, z0-.4, 39.4, 0, .4, LS, 'fl', dens=.12)
            pts = [(u-r+2*r*math.cos(a), z1+2*r*math.sin(a)) for a in [math.radians(60)*t/4 for t in range(5)]]; pts = pts+[(2*u-a, b) for a, b in pts[-2::-1]]
            for a, b in zip(pts, pts[1:]): out(v, [v.pt(a[0], a[1], .4), v.pt(b[0], b[1], .4), v.pt(b[0], 39.4, .4), v.pt(a[0], 39.4, .4)], LS, dens=.12)
            v.box(u-r, u+r, z0-.4, z0-.2, 0, .4, LS, 'ftb', **K) if False else None
        [v.flat((j+.5)*e+.4, (j+1.5)*e-.4, 36., 0, .4, LS, False, **K) for j in range(k-1)]
    crown(s, X0, X1, Y0, Y1, 39.1, 42.5, 5, 5, 'sewn', .5, 1.2, .3)
    for g in (-1, 1): turretlet(s, C+g*3.55, Y0-.55, 34.4, 45.2); turretlet(s, C+g*3.55, Y1+.55, 34.4, 45.2)
    for y in (2.3-3.55, 2.3+3.55): turretlet(s, X0-.55, y, 34.4, 45.2); turretlet(s, X1+.55, y, 34.4, 45.2)
    tube(s, [(C-1.2, 3, 41), (C-1.2, 3, 47.5)], .05, IR, 5, dens=.2); tube(s, [(C+1.6, 4, 41), (C+1.6, 4, 44.6)], .04, IR, 5, dens=.2)


def gate(s):
    """Round sandstone turrets, the arched door between them and the steps."""
    y = -4.9
    for g in (-1, 1):
        x = C+g*5.0; r = 2.05; lathe(s, (x, y, 0), [(r+.3, G), (r+.3, 1.45), (r+.05, 1.6), (r, 10.2), (r+.1, 10.35), (r+.42, 10.95), (r+.42, 11.6), (r-.15, 11.6), (r-.15, 11.0), (0, 11.0)], RS, 26, dens=.12)
        for i in range(10): a = 2*math.pi*i/10; sector(s, x, y, a, r-.15, r+.42, 11.59, 12.5, RS)
        for a in (-math.pi/2+g*.15,): p = (x+r*math.cos(a), y+r*math.sin(a)); w = edge(s, (p[0]-.2, p[1]-.02), (p[0]+.2, p[1]-.02), 600); w.box(.12, .28, 3.2, 5.6, -.02, .02, 'dark', 'flrtb', **K)
    w = edge(s, (C-3.2, y-.55), (C+3.2, y-.55), 610); c = 3.2; R = 2.45; arched(w, 0, 6.4, G, 7.9, [(c, R, 1.5, 3.5)], 'armory_orange', 1.6, 18); sc.ring(w, c, 3.5, R+.02, R+.55, .1, 0, 'armory_orange', 0, math.pi, 18); w.face(0, 6.4, G, 1.45, .06, RS, **K)
    d = -1.62; H = lambda u: 3.5+math.sqrt(max(0, R*R-(u-c)**2)); X = np.linspace(c-R, c+R, 9)
    for a, b in zip(X, X[1:]): t = max(H(a), H(b), H((a+b)/2)); sc.glass(w, a, b, 3.75, t+.1, d, 0, (c-3, 1), None, None); w.box(a-.03, a+.03, 1.5, H(a), d, d+.06, IR, 'flr', **K)
    for a, b in ((c-R, c-.02), (c+.02, c+R)): sc.glass(w, a, b, 1.5, 3.7, d, 0, (c-3, 1), None, None); w.box(a, b, 1.5, 1.75, d, d+.06, IR, 'ft', **K)
    w.box(c-R, c+R, 3.68, 3.82, d-.02, d+.1, IR, 'ftb', **K); w.box(c-R, c+R, 4.75, 4.81, d, d+.06, IR, 'ftb', **K); w.flat(c-R, c+R, 1.5, d, .1, 'granite', True, **K); w.sign('no', c, 4.2, d+.12, .7, .28)
    w.box(-.1, 6.5, 7.9, 8.5, -1., .5, RS, 'flrtb', dens=.12); w.box(0, 6.4, 8.5, 9.4, -.1, .5, RS, 'flrtb', dens=.12); [w.box(i*1.3, i*1.3+.85, 9.4, 10., -.1, .5, RS, 'flrtb', dens=.12) for i in range(5)]; [w.box(u-.28, u+.28, 7., 7.9, 0, .42, 'armory_orange', 'flrb', **K) for u in (.55, 1.9, 3.2, 4.5, 5.85)]; s.quad([(C-3.2, y-.1, 8.9), (C+3.2, y-.1, 8.9), (C+3.2, -3.7, 8.9), (C-3.2, -3.7, 8.9)], RF, **K)
    for g in (-1, 1):
        u = c+g*3.05; tube(s, [w.pt(u, 4.3, .0), w.pt(u, 4.4, .38)], .03, IR, 5, dens=.2); q = w.pt(u, 0, .38); lathe(s, (q[0], q[1], 0), [(.02, 3.75), (.16, 3.9), (.2, 4.35), (.24, 4.4), (.05, 4.65), (0, 4.7)], 'cream', 6, dens=.2)
    n = 9; W0, W1 = C-5.4, C+5.4
    for i in range(n): prism(s, box(W0, W1, y-.6-.36*(n-i)-1.6, y-.6), G if i == 0 else 1.5*i/n-.02, 1.5*(i+1)/n, 'granite', .12, 'granite')
    for g in (-1, 1): x = C+g*6.; prism(s, box(x-.6, x+.6, y-5.7, y-2.), G, 1.75, RS, .12, RS); prism(s, box(x-.7, x+.7, y-5.8, y-1.95), 1.75, 1.95, RS, .12, RS); a = C+g*4.7; tube(s, [(a, y-5.6, 1.), (a, y-5.4, 1.05), (a, y-2.3, 2.45), (a, y-1.4, 2.45)], .03, IR, 5, dens=.2); [tube(s, [(a, yy, zz-.95), (a, yy, zz)], .025, IR, 5, dens=.2) for yy, zz in ((y-5.4, 1.05), (y-2.3, 2.45))]


def hall(s):
    """Drill hall: brick walls with piers, two long slopes, a glazed step and a raised ridge, four gabled dormers a side."""
    x0, x1, y0, y1 = 10.4, 60.5, 15.6, 88.8; ev, z1, z2, zr = 13., 21.8, 23.6, 27.2; a, b = C-5.2, C+5.2
    for p, q, no in (((x0, y1), (x0, y0), 700), ((x1, y0), (x1, y1), 800)):
        w = edge(s, p, q, no); l = y1-y0; n = 12; e = l/n; base(w, 0, l, [(i+.5)*e for i in range(n)]); rounds(w, 0, l, 1.5, 11.6, [((i+.5)*e+d, .55, 6.4, 8.6) for i in range(n) for d in (-1.1, 1.1)], trim=None); w.face(0, l, 11.6, ev, 0, BR, **Q)
        for i in range(n+1): u = min(l-.45, max(.45, i*e)); w.box(u-.45, u+.45, G, 11.6, 0, .45, BR, 'flrt', dens=.12)
        w.box(0, l, ev-.5, ev, 0, .3, LS, 'ftb', dens=.12)
    T = lambda x: ev+(z1-ev)*(1-max(0, abs(x-C)-5.2)/(C-5.2-x0)) if abs(x-C) > 5.2 else z2+(zr-z2)*(1-abs(x-C)/5.2)
    for y, sg, no in ((y1, 1, 900), (y0, -1, 950)):                         # end walls rise in steps above the roof
        w = edge(s, (x1, y), (x0, y), no) if sg > 0 else edge(s, (x0, y), (x1, y), no); l = x1-x0; n = 18; e = l/n
        for i in range(n):
            t = max(T(x0+i*e), T(x0+(i+1)*e))+.55; w.face(i*e, (i+1)*e, G if sg > 0 else 12, t, 0, BR, **Q); w.box(i*e-.02, (i+1)*e+.02, t, t+.18, -.45, .1, LS, 'flrtb', **K); v = edge(s, w.pt((i+1)*e, 0, -.46)[:2], w.pt(i*e, 0, -.46)[:2], 5); v.face(0, e, t-3, t+.18, 0, BR, **K)
            for u, f in ((i*e, 'l'), ((i+1)*e, 'r')): w.box(u if f == 'l' else u-.01, u+.01 if f == 'l' else u, t-2.6, t, -.4, 0, BR, f, **K)
        if sg > 0: [w.box(u-1.4, u+1.4, G, 4.2, 0, .06, 'armory_door', 'flrtb', **K) for u in (l/2-3, l/2+3)]; [sc.glass(w, u-.5, u+.5, 14, 17.5, .02, 2, (u-1, 13), None, None) for u in np.linspace(l/2-9, l/2+9, 7)]
    ya, yb = y0+.4, y1-.4
    up(s, [(x0-.35, ya, ev-.1), (x0-.35, yb, ev-.1), (a, yb, z1), (a, ya, z1)], RF, dens=.1); up(s, [(x1+.35, ya, ev-.1), (x1+.35, yb, ev-.1), (b, yb, z1), (b, ya, z1)], RF, dens=.1); up(s, [(a-.3, ya, z2), (a-.3, yb, z2), (C, yb, zr), (C, ya, zr)], RF, dens=.1); up(s, [(b+.3, ya, z2), (b+.3, yb, z2), (C, yb, zr), (C, ya, zr)], RF, dens=.1)
    for p, q, no in (((a, yb), (a, ya), 1000), ((b, ya), (b, yb), 1050)): w = edge(s, p, q, no); l = yb-ya; w.face(0, l, z1-.1, z2, 0, FR, **K); [sc.glass(w, i*l/24+.1, (i+1)*l/24-.1, z1+.35, z2-.25, .02, 2, (i*l/24-1, z1-1), None, None) for i in range(24)]; w.flat(0, l, z2, 0, .3, FR, False, **K)
    for y in (23.1, 40., 56.7, 73.4):
        for g in (-1, 1):
            xe = C+g*15.4; zb = T(xe); xi = C+g*9.6; zi = T(xi)+.02; h = 1.7
            w = edge(s, (xe, y+h), (xe, y-h), 1100+y) if g < 0 else edge(s, (xe, y-h), (xe, y+h), 1100+y); w.face(0, 2*h, zb-.3, zb+.9, 0, FR, **K); sc.glass(w, .3, 2*h-.3, zb+.1, zb+.85, .02, 2, (0, zb-1), None, None); m = zb+.9+1.1; out(w, [w.pt(0, zb+.9, 0), w.pt(2*h, zb+.9, 0), w.pt(h, m, 0), w.pt(h, m, 0)], BR, **K)
            t = xe-g*(m-zb)/((z1-ev)/(C-5.2-x0)); k = xe-g*.9/((z1-ev)/(C-5.2-x0)); [up(s, [(xe+g*.25, y+o*h, zb+.9), (k, y+o*h, zb+.9), (t, y, m), (xe+g*.25, y, m)], RF, **K) for o in (-1, 1)]; [out(edge(s, (min(xe, k), y-h), (max(xe, k), y-h), 3) if o < 0 else edge(s, (max(xe, k), y+h), (min(xe, k), y+h), 3), [(xe, y+o*h, zb), (k, y+o*h, zb+.9), (xe, y+o*h, zb+.9), (xe, y+o*h, zb+.9)], FR, **K) for o in (-1, 1)]


def sides(s):
    for x0, x1, y0, y1, no in ((2.8, 10.4, 15.7, 45.4, 1200), (60.5, 68., 15.4, 45.2, 1260)):
        for i, (p, q) in enumerate((((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))):
            if (i == 0) == (x0 < C) and i != 1: continue
            w = edge(s, p, q, no+i*30); l = math.dist(p, q); n = max(1, round(l/3.6)); base(w, 0, l); slots(w, 0, l, 1.5, 7.9, [((j+.5)*l/n, .5, 2.6, 5.2) for j in range(n)]); w.box(0, l, 7.85, 8.1, -.4, .1, LS, 'flrtb', **K); edge(s, q, p).face(0, l, 7.2, 7.9, .35, BR, **K)
        flat_roof(s, box(x0, x1, y0, y1), 7.3, RF)


def grounds(s):
    # flagpole, name sign on a brick and stone stand, low posts along the lawn
    x, y = 60.8, -5.4; z = HT(x, y); lathe(s, (x, y, z), [(.35, -.2), (.35, .5), (.12, .55), (.07, 19), (.12, 19.05), (.12, 19.2), (0, 19.3)], 'white', 12, dens=.2); w = edge(s, (x, y), (x+2.4, y+.4), 1400); hh = 1.5; z0 = z+17.1; cl = lambda u: .1*math.sin(u*3)
    for i in range(8):
        a, b = .08+2.4*i/8, .08+2.4*(i+1)/8
        for j in range(13):
            m = BL if j >= 6 and b < 1.05 else 'flagred' if j % 2 == 0 else 'white'; q = [w.pt(a, z0+hh*j/13, cl(a)), w.pt(b, z0+hh*j/13, cl(b)), w.pt(b, z0+hh*(j+1)/13, cl(b)), w.pt(a, z0+hh*(j+1)/13, cl(a))]; s.quad(q, m, dens=.3); s.quad(q[::-1], m, dens=.3)
    x, y = 7.6, -5.2; z = HT(x, y); prism(s, box(x-3.2, x+3.2, y-.5, y+.5), z-.3, z+.9, RS, .12, RS); prism(s, box(x-3.2, x+3.2, y-.45, y+.45), z+.9, z+3.7, LS, .12, LS); w = edge(s, (x-3.2, y-.45), (x+3.2, y-.45), 1450); w.box(1.2, 5.9, z+1.2, z+3.3, 0, .08, 'black', 'flrtb', **K); w.sign('n1', 3.55, z+2.65, .09, 3.6, .62); w.sign('n2', 3.55, z+1.85, .09, 3.6, .62)
    for x in list(np.arange(1, 25, 3.2))+list(np.arange(46, 70, 3.2)): y = -7.4; z = HT(x, y); lathe(s, (x, y, z), [(.07, -.1), (.07, .85), (.09, .87), (0, .95)], IR, 8, dens=.2)
    for i, x in enumerate((22.6, 25.3, 46., 48.4, 52.4, 57.)): sl.bush(s, x, -1.3, HT(x, -1.3)-.05, .55, .8, sl.GREEN, 1500+i, 110)


def build(s): ends(s); blocks(s); tower(s); gate(s); hall(s); sides(s); grounds(s)


TINT = {BR: '96573a', LS: 'b9a988', RS: '7d4433', SL: '9d8f75', RF: '4b4f52', FR: '3a3230', RD: '9a3d2c', IR: '191a1c', WD: 'd8d6cf', BL: '243a6b', 'armory_carve': '57493d', 'armory_orange': 'a8623c', 'armory_door': '4a3a30'}
PAINT = {BR: ('common', 4.3, .88, .7), LS: ('rockface', [1.12, 1.0, .78], .92, .7), RS: ('rockface', [.72, .40, .30], .95, .7), SL: ('pale', [1., .9, .73], .9, .45), 'armory_orange': ('pale', [.98, .56, .34], .9, .7)}
ROUGH = {IR: .5, FR: .6, RF: .9, RD: .5}
SITE = dict(id='osm-way-134651777', name='Main Street Armory', origin=P0, deg=DEG, base=BASE, build=build, seed=900,
            solids=[(17.9, box(0, 9.3, 0, 15.6)), (17.9, box(L-9.3, L, 0, 15.6)), (14.4, box(9.3, 20.7, 1.2, 15.6)), (14.4, box(L-20.7, L-9.3, 1.2, 15.6)), (20.2, box(20.7, 27.1, -.25, 9)), (20.2, box(L-27.1, L-20.7, -.25, 9)), (31.9, box(27, 43.4, -.1, 9.6)), (42.5, box(29.35, 41.05, -3.7, 8.3)), (13., box(20.7, L-20.7, 9, 15.6)), (8.1, box(2.8, 10.4, 15.7, 45.4)), (8.1, box(60.5, 68, 15.4, 45.2)), (21., box(10.4, 60.5, 15.6, 88.8))]+[(12.5, [(C+g*5+2.1*math.cos(math.pi*i/5), -4.9+2.1*math.sin(math.pi*i/5)) for i in range(10)]) for g in (-1, 1)]+[(9., box(C-3.2, C+3.2, -5.4, -3.7)), (1.95, box(C-6.7, C-5.3, -10.7, -6.9)), (1.95, box(C+5.3, C+6.7, -10.7, -6.9)), (3.7, box(4.4, 10.8, -5.7, -4.7))],
            clear=[box(-1, L+1, -9, 1)])
