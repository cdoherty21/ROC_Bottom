"""City Hall with its annex, the Sister Cities Garage, and the Hall of Justice with the Civic Center entrance.

Outlines: OSM (ODbL). Heights: USGS LiDAR counted from the street. Fronts read by eye from Warren LeMay's photographs of 9 April 2024 and one
photograph of the Civic Center (Wikimedia Commons); no photo pixels are used. City Hall is seen from both streets, the garage only at an angle down
Fitzhugh Street, the Hall of Justice from its south-east corner. Everything else (backs, roofs, courts, the other sides) is an estimate.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, skirt, ring, blade
from downtown import K, reveal, fixed, loop, dentils, bracket
from midtown import local
from towers import edge, curtain, SMOKE
from deco import lid, prism, flags
from civic import Q, box, curve, cells, glaze, hood, fill, over, hipped, light, top_of
from fitzhugh import flat_roof, up, out, shop

R, T = 'brock', 'bsmooth'


# ------------------------------------------------------------------ City Hall (30 Church Street)
_h = [(-1548.867, 496.589), (-1529.81, 465.201), (-1521.366, 470.284), (-1522.945, 472.89), (-1496.468, 488.849), (-1513.938, 517.632)]; NP = [_h[0], _h[1]]+_h[2:]; NO = local(NP, NP[0], NP[1])
NB, NC = 1.6, 16.0; NX, NY, TX0, TW = 33.71, 40.77, 26.86, 9.86; NBODY = [(0, 0), (NX, 0), (NX, NY), (0, NY)]; NTOW = box(TX0, TX0+TW+.04, 0, TW)
NLINK = local([(-1563.931, 515.358), (-1552.777, 497.001), (-1513.46, 520.707), (-1524.652, 539.133)], NP[0], NP[1]); NANX = local([(-1578.072, 545.148), (-1562.935, 516.739), (-1549.826, 524.489), (-1554.058, 531.78), (-1530.891, 545.486), (-1543.04, 565.876)], NP[0], NP[1])
NCLEAR = box(NX-.5, NX+7.2, 8.6, 20.4)
NPORT = [[(NX+a, 14.5+b) for a, b in ((6.0-.55, g*4.6-.55), (6.0+.55, g*4.6-.55), (6.0+.55, g*4.6+.55), (6.0-.55, g*4.6+.55))] for g in (-1, 1)]


def rwin(w, c, h, lo, zs, k, d=0., near=False, trim=.3):
    glaze(w, c, h, lo, zs, k, d, .34, 'dark', lite=not near); w.box(c-h-.12, c+h+.12, lo-.2, lo, d, d+.1, T, 'flrtb', **K)
    if k: hood(w, curve(c, zs, h+.02, k), curve(c, zs, h+trim, k), d+.1, d, T)
    else: w.box(c-h-.15, c+h+.15, zs, zs+.32, d, d+.05, T, 'flrtb', **K)


def storeys(w, a, b, d, l1, l2, l3, top=NC, base=True, skip1=()):
    """Three storeys of rock-faced brownstone: plain windows, round arches, plain windows, a bracketed eave."""
    B = [c for c in l1 if not any(abs(c[0]-s[0]) < s[1] for s in skip1)]
    cells(w, a, b, 0, 2.5, R, [(c, h, .35, 1.2, 0) for c, h in B] or [((a+b)/2, .01, .35, 1.2, 0)], d, .3); [glaze(w, c, h, .35, 1.2, 0, d, .3, 'dark') for c, h in B]
    w.extrude(a, b, [(d+.16, 2.3), (d+.2, 2.42), (d+.06, 2.6), (d, 2.66)], T, 0, 0, **K); w.box(a, b, 0, .3, d, d+.2, R, 'flrt', **K)
    cells(w, a, b, 2.5, 7.4, R, [(c, h, 3.1, 6.2, 0) for c, h in B] or [((a+b)/2, .01, 3.1, 6.2, 0)], d, .34); [rwin(w, c, h, 3.1, 6.2, 0, d, True) for c, h in B]
    w.extrude(a, b, [(d, 7.25), (d+.12, 7.32), (d+.12, 7.5), (d, 7.6)], T, 0, 0, **K); cells(w, a, b, 7.4, 12.2, R, [(c, h, 8.3, 10.5, 1) for c, h in l2], d, .34); [rwin(w, c, h, 8.3, 10.5, 1, d, trim=.42) for c, h in l2]; x = a
    for c, h in sorted(l2)+[(b+.42, 0)]: w.box(x, min(b, c-h-.42), 10.36, 10.56, d, d+.08, T, 'flrtb', **Q) if c-h-.42-x > .1 else None; x = c+h+.42
    w.extrude(a, b, [(d, 12.05), (d+.1, 12.12), (d+.1, 12.3), (d, 12.38)], T, 0, 0, **K); cells(w, a, b, 12.2, top, R, [(c, h, 12.95, 15.2, 0) for c, h in l3], d, .3); [rwin(w, c, h, 12.95, 15.2, 0, d) for c, h in l3]


def stone_eave(w, a, b, d=0., m0=0, m1=0):
    w.extrude(a, b, [(d, NC-.35), (d+.1, NC-.3), (d+.1, NC-.05), (d+.4, NC+.1), (d+.5, NC+.3), (d+.55, NC+.42), (d-.3, NC+.5)], T, m0, m1, **K); n = max(1, round((b-a)/.62)); e = (b-a)/n; [w.box(a+(i+.5)*e-.09, a+(i+.5)*e+.09, NC-.3, NC+.08, d, d+.34, T, 'flrb', **K) for i in range(n)]


def finial(s, p, k=1.): lathe(s, p, [(.12*k, 0), (.1*k, .3*k), (.3*k, .5*k), (.34*k, .72*k), (.18*k, .86*k), (.26*k, 1.0*k), (.05*k, 1.35*k)], T, 8, dens=.14)


def sdormer(w, c, z, d, h=.42, back=3.4):
    """Little stone gable with an arched window."""
    W, H = .95, 1.9; s = w.s; cells(w, c-W, c+W, z, z+H, R, [(c, h, z+.35, z+1.25, 1)], d, .25); glaze(w, c, h, z+.35, z+1.25, 1, d, .25, 'dark'); hood(w, curve(c, z+1.25, h), curve(c, z+1.25, h+.22), d+.07, d, T); w.box(c-W, c+W, z, z+H, d-back, d, R, 'lr', **Q); t = z+H+1.35; out(w, [w.pt(c-W, z+H, d), w.pt(c+W, z+H, d), w.pt(c, t, d), w.pt(c, t, d)], R)
    for g in (-1, 1): x = c+g*(W+.12); out(w, [w.pt(x, z+H-.12, d+.12), w.pt(c, t+.02, d+.12), w.pt(c, t+.3, d+.12), w.pt(x, z+H+.12, d+.12)], T); up(s, [w.pt(x, z+H+.12, d+.12), w.pt(c, t+.3, d+.12), w.pt(c, t+.3, d-back), w.pt(x, z+H+.12, d-back)], 'slates')
    finial(s, w.pt(c, t+.25, d), .75)


def gable(w, a, b, d, ap, wins, back):
    """Stone gable over a pavilion, with its slate roof running back into the main one."""
    c = (a+b)/2; s = w.s; z = NC+.1; W = (b-a)/2; sl = (ap-z)/W; x0 = wins[0][0]-wins[0][1]-.3 if wins else c; zt = z+(W-abs(x0-c))*sl
    out(w, [w.pt(a, z, d), w.pt(b, z, d), w.pt(c, ap, d), w.pt(c, ap, d)], R)
    for x, h, lo, zs in wins: w.box(x-h-.05, x+h+.05, lo, zs, d+.01, d+.03, 'dark', 'f', **K); light(w, x, zs, h, 1, d+.08, 'dark'); w.s.lite = True; sc.sash(w, x-h, x+h, lo, zs, d+.09, (x-1, lo-.8), False, 0, None, .05, 'dark'); w.s.lite = False; hood(w, curve(x, zs, h), curve(x, zs, h+.26), d+.14, d, T); [w.box(x+g*(h+.13)-.13, x+g*(h+.13)+.13, lo, zs, d, d+.14, T, 'flr', **K) for g in (-1, 1)]; w.box(x-h-.3, x+h+.3, lo-.18, lo, d, d+.2, T, 'flrtb', **K)
    for g in (-1, 1):
        x = c+g*(W+.3); y = z-.3*sl; out(w, [w.pt(x, y-.15, d+.2), w.pt(c, ap-.15, d+.2), w.pt(c, ap+.38, d+.2), w.pt(x, y+.38, d+.2)], T); up(s, [w.pt(x, y+.38, d+.2), w.pt(c, ap+.38, d+.2), w.pt(c, ap+.38, d-back), w.pt(x, y+.38, d-back)], 'slates', dens=.12); q = [w.pt(x, y-.15, d+.2), w.pt(c, ap-.15, d+.2), w.pt(c, ap-.15, d), w.pt(x, y-.15, d)]; s.quad(q if np.cross(q[1]-q[0], q[3]-q[0])[2] < 0 else q[::-1], T, **K)
        w.side(a if g < 0 else b, NC-.2, z+.2, d-1.5, d, R, g > 0, **K)
    finial(s, w.pt(c, ap+.3, d+.05))


PD = .55


def portal(w, c, r, z, zs, d=0., hd=False, zt=7.4, a=None, b=None):
    """Round doorway of stepped arches in a slab standing PD out from the wall behind, with the doors against that wall."""
    a, b = a if a is not None else c-r-1.2, b if b is not None else c+r+1.2; w.side(a, 0, zt, d-PD, d, R, False, **Q); w.side(b, 0, zt, d-PD, d, R, True, **Q); w.flat(a, b, zt, d-PD, d, T, True, **K)
    w.face(a, c-r, 0, zt, d, R, **Q); w.face(c+r, b, 0, zt, d, R, **Q); over(w, curve(c, zs, r, 1, 8), zt, R, d, PD, T); w.side(c-r, 0, zs, d-PD, d, T, True, **K); w.side(c+r, 0, zs, d-PD, d, T, False, **K); w.box(c-r, c+r, 0, z, d-PD, d+.02, 'granite', 'ft', **K)
    for i, (p, q, o) in enumerate(((0, .3, .06), (.3, .62, .16), (.62, .8, .26))): hood(w, curve(c, zs, r+p, 1, 9), curve(c, zs, r+q, 1, 9), d+o, d, T); [w.box(c+g*(r+(p+q)/2)-(q-p)/2, c+g*(r+(p+q)/2)+(q-p)/2, 0, zs, d, d+o*.7, T, 'flrt', **K) for g in (-1, 1)]
    e = d-PD+.3; [fixed(w, x, x+r, z, z+2.5, e, 'black', (c-r, z), 2, True, .1) for x in (c-r, c)]; sc.glass(w, c-r, c+r, z+2.5, zs+r, e-.05, 2, (c-r, z), None, True); w.box(c-r, c+r, z+2.45, z+2.62, e-.04, e+.06, 'black', 'fb', **K); [w.box(x-.03, x+.03, z+2.6, zs+r, e-.05, e+.02, 'black', 'flr', **K) for x in (c-r*.5, c, c+r*.5)]
    if hd:
        for g in (-1, 1): p = [(c+g*(r+1.25), zs-.3), (c, zs+r+1.75), (c, zs+r+1.35), (c+g*(r+.95), zs-.3)]; out(w, [w.pt(*v, d+.34) for v in p], T); up(w.s, [w.pt(*p[0], d+.34), w.pt(*p[1], d+.34), w.pt(*p[1], d), w.pt(*p[0], d)], T)
        finial(w.s, w.pt(c, zs+r+1.6, d+.2), .8)


def steps(w, c, h, z, d, n=6, run=.34, cheeks=True):
    for i in range(n): w.box(c-h, c+h, 0, z*(n-i)/n, d+i*run, d+(i+1)*run, 'granite', 'flrt', **K)
    if cheeks: [w.box(c+g*(h+.35)-.35, c+g*(h+.35)+.35, 0, z*.72, d, d+n*run+.1, R, 'flrt', **K) for g in (-1, 1)]; [tube(w.s, [w.pt(c+g*(h-.1), z+.9, d), w.pt(c+g*(h-.1), .95, d+n*run)], .022, 'black', 5) for g in (-1, 1)]


def octagon(s, cx, cy, r, n, z0, z1, mat=R, turn=.5):
    P = [(cx+r*math.cos(2*math.pi*(i+turn)/n), cy+r*math.sin(2*math.pi*(i+turn)/n)) for i in range(n)]; return P, [(edge(s, a, b), math.dist(a, b)) for a, b in zip(P, P[1:]+P[:1])]


def carved(w, a, b, z, h, d, step=.42):
    """Band of leaf carving, simplified to a row of bosses."""
    w.box(a, b, z, z+h, d, d+.06, T, 'flrtb', **K); n = max(1, round((b-a)/step)); e = (b-a)/n; [lathe(w.s, w.pt(a+(i+.5)*e, z+h*.18, d+.05), [(.03, 0), (e*.36, h*.2), (e*.4, h*.42), (.04, h*.66)], T, 5, dens=.25) for i in range(n)]


def newcityhall(s):
    fz, ch = edge(s, (0, 0), (TX0+TW, 0), 0), edge(s, (NX, TW), (NX, NY), 50); L = NY-TW; P1 = 7.42; P2 = 19.36
    # Fitzhugh Street: gabled pavilion, recessed middle, the shoulder of the tower
    d = .35; storeys(fz, 0, P1, d, [(1.7, .5)], [(1.5, .5), (3.7, .5), (5.9, .5)], [(1.6, .5), (3.7, .5), (5.8, .5)], skip1=()); stone_eave(fz, 0, P1, d, 1, 0); gable(fz, 0, P1, d, 22.6, [(c, .24, 17.4, 19.0) for c in (2.7, 3.71, 4.72)], 11.); fz.side(P1, 0, NC, 0, d, R, True, **Q); fz.side(0, 0, NC, 0, d, R, False, **Q)
    q = Wall(s, fz.pt(0, 0, d+PD+.02), fz.u); portal(q, 5.05, 1.0, 1.75, 4.6, a=3.0, b=7.1, zt=7.2); steps(q, 5.05, 1.35, 1.75, .02)
    m = [(P1+1.4+i*2.35, .55) for i in range(5)]; storeys(fz, P1, P2, 0, m[:3], [(P1+1.3+i*2.1, .6) for i in range(5)], m); stone_eave(fz, P1, P2)
    # shoulder: two wide arches, a sloping parapet up against the tower
    storeys(fz, P2, TX0, 0, [(P2+5.9, .5)], [(P2+2.0, .75), (P2+5.3, .75)], [(P2+2.2, .7), (P2+5.2, .7)]); out(fz, [fz.pt(P2, NC, 0), fz.pt(TX0, NC, 0), fz.pt(TX0, 21.6, 0), fz.pt(P2, NC+.8, 0)], R); out(fz, [fz.pt(P2-.2, NC+.7, .2), fz.pt(TX0, 21.5, .2), fz.pt(TX0, 21.95, .2), fz.pt(P2-.2, NC+1.15, .2)], T); up(s, [fz.pt(P2-.2, NC+1.15, .2), fz.pt(TX0, 21.95, .2), fz.pt(TX0, 21.95, -.6), fz.pt(P2-.2, NC+1.15, -.6)], T)
    q = Wall(s, fz.pt(0, 0, PD+.02), fz.u); c = P2+.9; portal(q, c, 1.45, 1.75, 4.5, 0, True, 7.9, c-2.6, c+2.6); steps(q, c, 1.9, 1.75, 0)
    for a, b in ((c+2.75, TX0-.1),): fz.box(a, b, 7.5, 8.9, 0, .5, T, 'flrtb', **K); [fz.box(x-.12, x+.12, 7.75, 8.6, .5, .54, R, 'f', dens=.2) for x in np.arange(a+.35, b-.2, .5)]; [bracket(fz, x, 6.8, 7.5, .45, .16, T) for x in (a+.3, b-.3)]
    [sdormer(fz, x, NC+.45, -.15) for x in (P1+2.6, P1+9.2)]; fz.box(P1+4.0, P1+7.8, NC+.6, NC+2.1, -3.0, -.7, 'panel', 'flrt', **K); [fixed(fz, P1+4.05+i*.92, P1+4.95+i*.92, NC+.8, NC+2.0, -.66, 'black') for i in range(4)]
    # Church Street: five bays, a gabled pavilion, five bays and the round corner turret
    a, b = 8.7, 17.7; wn = lambda x0, n, g, h: [(x0+i*g, h) for i in range(n)]
    storeys(ch, 0, a, 0, [], wn(1.2, 5, 1.62, .5), wn(1.2, 5, 1.62, .46)); stone_eave(ch, 0, a); storeys(ch, a, b, d, [(b-3.0, .55), (b-1.35, .55)], [(a+1.5, .55), (a+3.5, .55), (a+5.5, .55), (a+7.5, .55)], [(a+1.5, .52), (a+3.5, .52), (a+5.5, .52), (a+7.5, .52)]); stone_eave(ch, a, b, d); gable(ch, a, b, d, 22.9, [((a+b)/2, .5, 17.3, 19.0)], 11.); ch.side(a, 0, NC, 0, d, R, False, **Q); ch.side(b, 0, NC, 0, d, R, True, **Q)
    E = L-3.6; storeys(ch, b, E, 0, wn(b+1.2, 4, 2.2, .52), wn(b+1.2, 5, 1.72, .5), wn(b+1.2, 5, 1.72, .46)); stone_eave(ch, b, E); [ch.box(x-.13, x+.13, 12.4, 15.5, d, d+.1, T, 'flr', **K) for x in (a+.3, a+2.5, a+4.5, a+6.5, b-.3)]
    [sdormer(ch, x, NC+.45, -.15) for x in (4.5, b+4.6)]; [prism(s, box(NX-x0-.6, NX-x0+.6, y-.55, y+.55), 17.5, z, R, .15, None) or prism(s, box(NX-x0-.72, NX-x0+.72, y-.67, y+.67), z, z+.45, T, .15, 'black') for x0, y, z in ((2.6, TW+7.6, 23.6), (2.6, TW+b+1., 22.6), (NX-3.2, 3.2, 21.))]
    r = 2.35; P, F = octagon(s, NX-1.1, NY-1.6, r, 16, 0, 16)
    for i, (w, l) in enumerate(F):
        o = (i-1) % 16 in (0, 2, 13, 15, 11, 4)                                                        # only the outward side has windows
        for z0, z1, lo, zs, k in ((0, 7.4, 3.1, 6.2, 0), (7.4, 12.2, 8.3, 10.6, 1), (12.2, 16.4, 12.95, 15.2, 0)):
            if o: cells(w, 0, l, z0, z1, R, [(l/2, .3, lo, zs, k)], 0, .25); glaze(w, l/2, .3, lo, zs, k, 0, .25, 'dark')
            else: w.face(0, l, z0, z1, 0, R, **Q)
            w.extrude(0, l, [(0, z1-.12), (.1, z1-.06), (.1, z1+.1), (0, z1+.18)], T, .2, .2, **K)
        w.extrude(0, l, [(0, 16.2), (.12, 16.3), (.3, 16.55), (.34, 16.8), (.2, 16.9)], T, .2, .2, **K)
    lathe(s, (NX-1.1, NY-1.6, 16.8), [(2.75, 0), (2.6, .5), (2.2, 1.3), (1.6, 2.1), (.9, 2.8), (.2, 3.3)], 'slates', 16); finial(s, (NX-1.1, NY-1.6, 20.0))
    # carriage porch over the Church Street sidewalk
    c = 14.5-TW; ap = c; D = 6.0; W = 5.1; q = Wall(s, ch.pt(0, 0, PD+.02), ch.u); w = ch; portal(q, c, 1.75, 1.75, 4.2, zt=7.3, a=c-3.0, b=c+3.0); steps(q, c, 2.6, 1.75, 0, 6, .34, False)
    w.box(c-W, c+W, 6.55, 7.0, .1, D+.6, 'dconc', 'flrb', **K); w.box(c-W-.1, c+W+.1, 7.0, 8.9, 0, D+.7, R, 'flr', **K); w.extrude(c-W-.1, c+W+.1, [(D+.7, 8.75), (D+.85, 8.85), (D+.85, 9.15), (D+.6, 9.25), (0, 9.3)], T, 0, 0, **K); w.extrude(c-W-.1, c+W+.1, [(D+.7, 6.95), (D+.8, 7.0), (D+.8, 7.25), (D+.7, 7.3)], T, 0, 0, **K); [w.side(c+g*(W+.1), 8.7, 9.28, 0, D+.8, T, g > 0, **K) for g in (-1, 1)]; [lathe(s, w.pt(c-W+.4+i*.75, 6.72, D+.62), [(.07, 0), (.09, .06), (.07, .12)], 'wpaint', 6) for i in range(14)]
    for g in (-1, 1):
        x = c+g*4.6; w.box(x-.72, x+.72, 0, 2.2, D-.72, D+.72, R, 'flrt', **K); w.box(x-.72, x+.72, 0, 2.2, D-.72, D-.7, R, 'lr', **K); Wall(s, w.pt(x+.72, 0, D-.72), -w.u).face(0, 1.44, 0, 2.2, 0, R, **K); lathe(s, w.pt(x, 2.2, D), [(.62, 0), (.62, .15), (.5, .3), (.5, 3.7), (.62, 3.8), (.7, 4.2), (.7, 4.4)], T, 16); lathe(s, w.pt(x, 8.9, D+.2), [(.55, 0), (.55, .6), (.4, .75), (.4, 1.0), (.1, 1.25)], T, 12)
        lathe(s, w.pt(x-g*1.3, 0, D), [(.4, 0), (.4, 2.2), (.3, 2.35), (.3, 5.9), (.4, 6.1), (.45, 6.6)], T, 12)
    w.sign('ch30', c, 4.62, .42, 2.6, .3); [tube(s, [ch.pt(u, 0, 4.6), ch.pt(u, 13.5, 4.6)], .06, 'steel', 6, r1=.035) for u in (20.5, 23., 25.5)]
    x, y = ch.pt(20.5, 0, 4.6)[:2]; sc.flag(s, x, y, 13.4)
    # corner tower
    t = NTOW; Z = 31.0
    for j, (p, q_) in enumerate(zip(t, t[1:]+t[:1])):
        w = edge(s, p, q_, 100+j*11); l = math.dist(p, q_); m = l/2; low = 0 if j < 2 else NC+.4
        if j < 2: w.face(0, l, 0, 2.5, 0, R, **Q); w.extrude(0, l, [(.16, 2.3), (.2, 2.42), (.06, 2.6), (0, 2.66)], T, 1, 1, **K); us = (2.0, 5.4) if j == 0 else (4.6, 7.9); cells(w, 0, l, 2.5, 7.4, R, [(u, .42, 3.4, 5.4, 0) for u in us], 0, .34); [rwin(w, u, .42, 3.4, 5.4, 0) for u in us]; w.face(0, l, 7.4, 20.4, 0, R, **Q); [w.extrude(0, l, [(0, z), (.08, z+.05), (.08, z+.2), (0, z+.26)], T, 1, 1, **K) for z in (12.1, 16.2)]
        else: w.face(0, l, low-1, 20.4, 0, R, **Q); j == 2 and w.face(0, TX0+TW-NX+.06, 0, low-1, 0, R, **Q)
        if j == 1: w.box(3.2, l+.0, 7.3, 9.0, 0, .55, T, 'flrtb', **K); [w.box(x-.12, x+.12, 7.6, 8.7, .55, .59, R, 'f', dens=.2) for x in np.arange(3.6, l-.2, .5)]
        bz = [m-2.05, m, m+2.05]; cells(w, 0, l, 20.4, 29.3, R, [(c, .55, 21.4, 27.4, 1) for c in bz], 0, .5)
        for c in bz: glaze(w, c, .55, 21.4, 27.4, 1, 0, .5, 'dark'); hood(w, curve(c, 27.4, .57), curve(c, 27.4, .95), .16, 0, T); w.box(c-.6, c+.6, 21.1, 21.4, 0, .16, T, 'flrtb', **K)
        for u in (m-3.1, m-1.02, m+1.02, m+3.1): w.box(u-.2, u+.2, 17.4, 29.3, 0, .13, T, 'flrt', **K); bracket(w, u, 16.8, 17.4, .15, .2, T)
        for u in (.35, l-.35): w.box(u-.35, u+.35, 20.4, 29.3, 0, .07, R, 'flr', **K)
        w.extrude(0, l, [(0, 19.9), (.1, 19.96), (.1, 20.2), (0, 20.28)], T, 1, 1, **K); w.face(0, l, 29.3, Z, 0, T, **K); carved(w, 0, l, 29.45, .85, .0, .55); w.extrude(0, l, [(0, 30.4), (.25, 30.5), (.3, 30.7), (.75, 30.95), (.8, 31.2)], T, 1, 1, **K)
        # stone dormer breaking the eaves
        W = 1.15; cells(w, m-W, m+W, 30.4, 33.7, R, [(m, .5, 31.4, 32.6, 1)], .35, .6); w.box(m-.5, m+.5, 31.4, 33.1, -.25, -.24, 'dark', 'f', **K); hood(w, curve(m, 32.6, .5), curve(m, 32.6, .8), .45, .35, T); w.box(m-W, m+W, 30.4, 33.7, -2.6, .35, R, 'lr', **K); out(w, [w.pt(m-W, 33.7, .35), w.pt(m+W, 33.7, .35), w.pt(m, 35.7, .35), w.pt(m, 35.7, .35)], T); [w.box(m+g*(W+.05)-.17, m+g*(W+.05)+.17, 30.0, 34.0, .2, .52, T, 'flrtb', **K) for g in (-1, 1)]
        for g in (-1, 1): x = m+g*(W+.15); out(w, [w.pt(x, 33.5, .5), w.pt(m, 35.6, .5), w.pt(m, 36.0, .5), w.pt(x, 33.85, .5)], T); up(s, [w.pt(x, 33.85, .5), w.pt(m, 36.0, .5), w.pt(m, 36.0, -3.2), w.pt(x, 33.85, -3.2)], 'slates')
        finial(s, w.pt(m, 35.9, .35), 1.1)
    I = lambda i: box(TX0+i, TX0+TW-i, i, TW-i); hipped(s, I(-.75), I(1.35), 31.15, 34.9, 'slates'); loop(s, I(1.35), 34.9, 35.6, 'slates'); [[edge(s, a, b).box(x-.16, x+.16, 35.0, 35.45, 0, .03, 'dark', 'f', dens=.3) for x in np.linspace(.5, math.dist(a, b)-.5, 9)] for a, b in zip(I(1.35), I(1.35)[1:]+I(1.35)[:1])]; cx = TX0+TW/2; hipped(s, I(1.05), [(cx-.05, TW/2-.05), (cx+.05, TW/2-.05), (cx+.05, TW/2+.05), (cx-.05, TW/2+.05)], 35.6, 44.2, 'slates'); tube(s, [(cx, TW/2, 44.), (cx, TW/2, 45.6)], .06, 'pewter', 5, r1=.02)
    # eight-sided stair turret on the corner of the tower
    r = 2.55; P, F = octagon(s, TX0+TW-1.55, 1.55, r, 8, 0, 20)
    for i, (w, l) in enumerate(F):
        A = 2*math.pi*(i+1)/8; ang = math.degrees(A) % 360; o = ang > 250 or ang < 50
        if not o: w.face(0, l, 0, 20.6, 0, R, **Q); continue
        w.face(0, l, 0, 2.5, 0, R, **Q); w.extrude(0, l, [(.16, 2.3), (.2, 2.42), (.06, 2.6), (0, 2.66)], T, .41, .41, **K)
        for z0, z1, lo, zs, h, k in ((2.5, 5.9, 3.2, 5.2, .3, 0), (5.9, 9.2, 6.6, 8.0, .28, 0), (9.2, 16.2, 12.2, 14.7, .3, 1), (16.2, 19.0, 17.0, 18.0, .36, 0)): cells(w, 0, l, z0, z1, R, [(l/2, h, lo, zs, k)], 0, .3); glaze(w, l/2, h, lo, zs, k, 0, .3, 'dark'); k and hood(w, curve(l/2, zs, h), curve(l/2, zs, h+.24), .08, 0, T)
        [w.extrude(0, l, [(0, z), (.08, z+.05), (.08, z+.2), (0, z+.26)], T, .41, .41, **K) for z in (9.0, 15.9)]; w.face(0, l, 19.0, 20.6, 0, T, **K); carved(w, 0, l, 19.1, .75, 0, .5); w.extrude(0, l, [(0, 19.95), (.25, 20.1), (.35, 20.4), (.4, 20.7), (.3, 20.8)], T, .41, .41, **K)
    for i in range(6): r0 = 2.85-i*.36; lathe(s, (TX0+TW-1.55, 1.55, 20.7+i*.46), [(r0, 0), (r0-.06, .4), (r0-.36, .46)], T, 8, a0=math.pi/8, a1=2*math.pi+math.pi/8)
    finial(s, (TX0+TW-1.55, 1.55, 23.3))
    # sides nobody photographed, roof
    for a, b in (((NX, NY), (0, NY)), ((0, NY), (0, 0))):
        w = edge(s, a, b, 150); l = math.dist(a, b); n = int(l/3.1); cs = [((i+.5)*l/n, .5) for i in range(n)]; storeys(w, 0, l, 0, cs, cs, cs); stone_eave(w, 0, l)
    hipped(s, [(-.45, -.45), (NX+.45, -.45), (NX+.45, NY+.45), (-.45, NY+.45)], [(6.8, 6.8), (NX-6.8, 6.8), (NX-6.8, NY-6.8), (6.8, NY-6.8)], NC+.45, 21.6, 'slates')
    # the 1978 link: low, dark stone with tall slots and a balustrade; behind it the brown concrete annex
    A = NLINK; w = edge(s, A[0], A[1], 200); l = math.dist(A[0], A[1]); n = 10; e = l/n; cells(w, 0, l, 0, 7.2, R, [((i+.5)*e, .55, 1.6, 6.2, 0) for i in range(n)], 0, .5); [glaze(w, (i+.5)*e, .55, 1.6, 6.2, 0, 0, .5, 'black') for i in range(n)]
    for a, b in zip(A, A[1:]+A[:1]): q = edge(s, a, b, 210); m = math.dist(a, b); a is A[0] or q.face(0, m, 0, 7.2, 0, R, dens=.2); q.extrude(0, m, [(0, 7.1), (.15, 7.2), (.15, 7.5), (0, 7.6)], T, 1, 1, **K); q.box(0, m, 7.5, 7.7, -.3, .05, T, 'ft', **K); q.box(0, m, 8.4, 8.65, -.32, .07, T, 'flrtb', **K); k = int(m/.42); a is A[0] and [q.box((i+.5)*m/k-.08, (i+.5)*m/k+.08, 7.7, 8.4, -.22, -.04, T, 'flr', dens=.3) for i in range(k)]
    lid(s, A, 7.6); C, H = 'ccbrown', 15.9
    for a, b in zip(NANX, NANX[1:]+NANX[:1]):
        w = edge(s, a, b, 230); l = math.dist(a, b); n = max(1, round(l/5.4)); e = l/n
        for f in range(4): z = f*3.95; w.box(0, l, z+3.0, z+3.95, -1.3, 0, C, 'fbt', **Q); w.face(0, l, z, z+.9, -1.2, C, **Q); [fixed(w, i*e/2, (i+1)*e/2, z+.9, z+3.0, -1.25, 'black', (i*e/2-.5, z), 0) for i in range(2*n)]
        [w.box(i*e-.45, i*e+.45, 0, H, -1.4, .25, C, 'flr', **Q) for i in range(n+1)]; w.box(-.6, l+.6, H-.1, H+1.1, -.6, .7, C, 'flrtb', **Q)
    flat_roof(s, NANX, H+.6); skirt(s, [(0, 0), (TX0+TW, 0), (TX0+TW, TW), (NX, TW), (NX, NY)], 2.4, R); skirt(s, [(NX, NY), (0, NY), (0, 0)], 3.0, R); skirt(s, NLINK+NLINK[:1], 3.0, R); skirt(s, NANX+NANX[:1], 3.0, C)


# ------------------------------------------------------------------ Sister Cities Garage (28 North Fitzhugh)
GP = [(-1522.396, 438.889), (-1478.456, 363.557), (-1435.894, 388.208), (-1479.834, 463.54), (-1516.785, 442.138)]; GO = local(GP, GP[0], GP[1]); GB, GH = 1.75, 19.1


def deck_side(w, L, shops=True, m0=0, m1=0):
    """Red-orange brick frame: shops below, then two tiers of tall openings with upright brick fins, the upper ones arched."""
    B, C = 'gorange', 'dconc'; n = round(L/4.7); e = L/n; h = e/2-.42
    for i in range(n):
        a, c = i*e, (i+.5)*e
        if shops: cells(w, a, a+e, 0, 4.9, B, [(c, h-.15, .35, 3.3, 0)], 0, .5); shop(w, c-h+.15, c+h-.15, .35, 3.3, 2, -.4, 2, 2.6)
        else: cells(w, a, a+e, 0, 4.9, B, [(c, h-.15, 1.5, 3.9, 0)], 0, .5); w.face(c-h+.15, c+h-.15, 1.5, 3.9, -.5, 'dark', **Q)
        cells(w, a, a+e, 5.5, 10.4, B, [(c, h, 5.9, 9.9, 0)], 0, .55); w.face(a, a+e, 10.4, 11.0, 0, B, **Q); cells(w, a, a+e, 11.0, 17.4, B, [(c, h, 11.4, 15.0, 1)], 0, .55, None)
        for z0, z1 in ((5.9, 9.9), (11.4, 15.0+h)): w.face(c-h, c+h, z0, z1, -2.2, 'dark', dens=.4); [w.box(c-h, c+h, z, z+.95, -.9, -.6, C, 'ftb', dens=.2) for z in ((5.9, 8.8) if z0 < 7 else (11.4, 14.3))]
        for j in range(4): x = c-h+(j+1)*2*h/5; w.box(x-.13, x+.13, 5.9, 9.9, -.5, -.05, B, 'flr', **Q); t = 15.0+math.sqrt(max(0, h*h-(x-c)**2)); w.box(x-.13, x+.13, 11.4, t+.02, -.5, -.05, B, 'flr', **Q)
        hood(w, curve(c, 15.0, h, 1, 7), curve(c, 15.0, h+.22, 1, 7), .05, 0, 'gbrick')
        if shops:                                                      # curved metal awning over each shop
            p = [(.05, 4.7), (.55, 4.6), (.95, 4.3), (1.15, 3.85), (1.18, 3.6)]; w.extrude(c-h, c+h, p[::-1], 'rustmetal', 0, 0, **K); w.box(c-h, c+h, 3.35, 3.6, 1.1, 1.18, 'rustmetal', 'flrb', **K); [tube(w.s, [w.pt(x, 4.6, .05), w.pt(x, 3.6, 1.12)], .03, 'rustmetal', 4) for x in (c-h, c, c+h)]
    for i in range(n+1): x = min(max(i*e, .4), L-.4); w.box(x-.4, x+.4, 0, 17.4, 0, .12, B, 'flr', **Q)
    w.extrude(0, L, [(0, 4.85), (.16, 4.9), (.16, 5.5), (0, 5.55)], C, m0, m1, **K); w.extrude(0, L, [(.0, 17.3), (.2, 17.4), (.2, GH), (-.3, GH+.05)], C, m0, m1, **K); w.box(0, L, 0, .3, 0, .16, 'granite', 'flrt', **K); return n, e


def garage(s):
    A, B, C, D, E = GO; f = edge(s, A, B, 0); L = math.dist(A, B); q = Wall(s, f.pt(0, 0), f.u); deck_side(q, L-6.4, True, 1, 0); f.face(L-6.4, L, 0, GH-1.5, 0, 'gbrick', **Q); [f.box(L-5.6+i*1.6, L-4.7+i*1.6, 2.+j*4.2, 5.+j*4.2, 0, .02, 'dark', 'f', **K) for i in range(3) for j in range(4)]
    n = edge(s, D, E, 90); deck_side(n, math.dist(D, E), False, 1, 0); w = edge(s, E, A, 60); w.face(0, math.dist(E, A), 0, GH, 0, 'gorange', **Q); deck_side(edge(s, C, D, 130), math.dist(C, D), False, 0, 1); w = edge(s, B, C, 220); w.face(0, math.dist(B, C), 0, GH-1., 0, 'cobrick', dens=.25)
    # entry and exit lanes on Fitzhugh, teal hanging signs
    e = (L-6.4)/round((L-6.4)/4.7)
    for i in (8, 9): c = (i+.5)*e; h = e/2-.42; f.box(c-h+.1, c+h-.1, .02, 3.3, -.42, -.2, 'dark', 'f', **K); f.box(c-h, c+h, 3.0, 3.35, -.2, .02, 'yellow', 'f', **K); f.box(c-h, c+h, 0, .05, -.4, .2, 'dconc', 'ft', **K)
    for u in (3*e, 6*e, 11*e, 14*e): blade(f, u, 6.6, 2.0, 1.5, 'sister', .25, 'gteal')
    f.box(9*e-2.3, 9*e+2.3, 3.7, 4.6, 1.2, 1.35, 'gblue', 'flrtb', **K); f.sign('park', 9*e, 4.15, 1.37, 4.2, .75)
    flat_roof(s, GO, GH-1.1); prism(s, box(76, 84, 3, 10), GH-1.1, 22.3, 'gorange', .3, 'roof'); prism(s, box(3, 10, 30, 40), GH-1.1, 22.3, 'gorange', .3, 'roof')
    for a, b in zip(GO, GO[1:]+GO[:1]): w = edge(s, b, a); l = math.dist(a, b); w.face(0, l, GH-1.1, GH, -.3, 'dconc', dens=.4)
    skirt(s, GO+GO[:1], 1.6, 'granite')


# ------------------------------------------------------------------ Hall of Justice (99 Exchange) and the Civic Center entrance
JP = [(-1293.229, 70.33), (-1311.147, 134.644), (-1315.058, 148.84), (-1454.766, 110.679), (-1445.933, 78.443), (-1412.844, 87.437), (-1414.29, 92.729), (-1381.9, 101.745), (-1367.309, 49.775)]; JO = local(JP, JP[0], JP[1]); JB = 5.9
JU, JV, JH = 66.76, 76.9, 34.4; JHIGH = box(0, JU, 0, JV); JMID = box(54.1, 81.7, JV, 118.); JBAND = box(76.9, 81.8, 118., 139.); JC = (3.3, -9.4); JR = 8.4
JDRUM = [(JC[0]+(JR+.2)*math.cos(t), JC[1]+(JR+.2)*math.sin(t)) for t in np.arange(16)*math.pi/8]


def hoj(s):
    M = 'hconc'; ROW = [(3.5, 1.1), (8.5, 1.15), (13.5, 1.3), (18.7, 1.35), (24.0, 1.35), (29.3, 1.35)]
    for j, (a, b) in enumerate(zip(JHIGH, JHIGH[1:]+JHIGH[:1])):
        w = edge(s, a, b, j*83); l = math.dist(a, b); n = round((l-4)/3.6); e = (l-5.4)/n; cs = [2.7+(i+.5)*e for i in range(n)]; z = 1.7; w.face(0, l, -.2, 1.7, 0, 'hbase', dens=.15)
        for i, (c, h) in enumerate(ROW):
            zt = (c+h+ROW[i+1][0]-ROW[i+1][1])/2 if i < 5 else JH-.3; low = j == 0 or j == 3 or c > 12 or j == 2 and c > 12
            if j == 1 and c < 12: w.face(0, l, z, zt, 0, M, **Q); z = zt; continue
            cells(w, 0, l, z, zt, M, [(x, .76, c-h, c+h, 0) for x in cs], 0, .3)
            for x in cs:
                w.s.lite = True; sc.sash(w, x-.76, x+.76, c-h, c+h, -.2, (x-1.6, c-h-.9), False, float(sc.rng.choice([0, 0, .35, .6])), None, .05, 'panel', SMOKE); w.s.lite = False; w.box(x-.86, x-.76, c-h-.05, c+h+.05, -.02, .08, 'wpaint', 'flr', **K); w.box(x-.82, x+.82, c-h-.12, c-h, 0, .07, M, 'flrtb', **K)
            z = zt
        [w.box(2.7+i*e-.015, 2.7+i*e+.015, 1.7, JH-.3, 0, .012, 'dconc', 'f', dens=.5) for i in range(0, n+1)]; [w.box(0, l, z-.015, z+.015, 0, .012, 'dconc', 'f', dens=.5) for z in (6., 11., 16.1, 21.3, 26.6)]
        w.box(0, l, JH-.32, JH-.2, -.4, .05, M, 'flrt', **K); k = round(l/3.7); [w.box(i*l/k+.12, (i+1)*l/k-.12, JH-.2+o*.2, JH-.08+o*.2, -.1, .1, 'wpaint', 'flrtb', **K) for i in range(k) for o in (0, 1)]
    lid(s, JHIGH, JH-.3); prism(s, box(8, 50, 12, 64), JH-.35, 40.2, M, .4, 'roof')
    # north door under a green frame, on Exchange
    f = edge(s, (0, 0), (JU, 0), 0); c = 50.; f.box(c-2.6, c+2.6, .6, 6.0, 0, .5, 'hgreenm', 'flrt', **K); f.box(c-2.0, c+2.0, .6, 5.4, .5, .52, 'black', 'f', **K); [fixed(f, c-2+i, c-1+i, z0, z1, .6, 'black', (c-2, .6), 2, True, .07) for i in range(4) for z0, z1 in ((.62, 3.0), (3.0, 5.4))]; f.box(c-3, c+3, 0, .6, 0, 2.6, 'granite', 'flrt', **K); f.box(c-3, c+3, 0, .3, 2.6, 3.0, 'granite', 'flrt', **K)
    # lower wings to the north and west: concrete garage walls with a glazed gallery on top
    P = JO; low = [(JU, 0), P[2], P[3], P[4], P[5], P[6], P[7], (54.1, JV), (JU, JV)]
    for a, b in zip(low, low[1:]+low[:1]):
        l = math.dist(a, b)
        if l < 1 or (a[0] >= 54 and abs(a[1]-JV) < .5) or (abs(b[1]-JV) < .5 and a[0] > 54 and a[1] > 70): continue
        w = edge(s, a, b, 300+a[1]); w.face(0, l, 0, 12.3, 0, 'hbase', **Q); n = max(1, round(l/6)); e = l/n; [w.box(i*e-.02, i*e+.02, 0, 12.3, 0, .012, 'dconc', 'f', dens=.5) for i in range(1, n)]; w.box(0, l, 12.1, 12.5, -.4, .08, M, 'flrtb', **K)
        for i in range(n):
            if l > 12: w.box((i+.5)*e-2.2, (i+.5)*e+2.2, .4, 3.4, -.02, .02, 'dark', 'f', **K); [w.box((i+.5)*e-2.2+k*.55-.04, (i+.5)*e-2.2+k*.55+.04, .4, 3.4, .02, .08, M, 'flr', dens=.3) for k in range(9)]
    flat_roof(s, low, 12.3)
    for B in (JMID, JBAND):
        for a, b in zip(B, B[1:]+B[:1]): w = edge(s, a, b, 500+a[1]); l = math.dist(a, b); w.face(0, l, 12.2, 13.2, 0, M, **Q); n = max(2, round(l/2.4)); curtain(w, 0, l, [(13.2, 16.9, 0), (16.9, 17.6, 8), (17.6, 21.3, 0)], n, 0, .03, 'panel', .1); w.box(0, l, 21.3, 22.0, -.3, .12, 'panel', 'flrtb', **K)
        lid(s, B, 21.8)
    # glass drum with its wide green roof, the name on the dark band, a pylon with the number
    N = 30; pt = lambda r, t: (JC[0]+r*math.cos(t), JC[1]+r*math.sin(t)); F = []; prism(s, [pt(JR+.6, i*2*math.pi/24) for i in range(24)], 0, .55, 'granite', .2, 'granite')
    for i in range(N):
        t0, t1 = 2*math.pi*i/N, 2*math.pi*(i+1)/N; w = edge(s, pt(JR, t0), pt(JR, t1)); l = math.dist(pt(JR, t0), pt(JR, t1)); tm = math.degrees((t0+t1)/2) % 360
        if JC[1]+JR*math.sin((t0+t1)/2) > -.2: continue
        for z0, z1 in ((.6, 3.0), (3.0, 4.7), (4.7, 6.4), (6.4, 7.6)): sc.glass(w, 0, l, z0, z1, -.05, 2, (-4, .6), None, True); w.box(0, l, z1-.03, z1+.03, -.05, .04, 'panel', 'ftb', dens=.3)
        w.box(-.05, .05, .55, 7.6, -.06, .07, 'panel', 'flr', dens=.3); w.box(0, l, 7.6, 9.1, -.1, .06, 'dgranite', 'ftb', **K); w.box(0, l, 7.66, 7.72, .06, .1, 'panel', 'ftb', dens=.3)
    for r0, z0, r1, z1, mt in ((JR, 9.1, JR+2.6, 9.35, 'wpaint'), (JR+2.6, 9.35, JR+2.75, 9.4, 'hgreenm'), (JR+2.75, 9.4, JR+2.75, 9.95, 'hgreenm'), (JR+2.75, 9.95, JR-1, 10.35, 'hgreenm')): lathe(s, (*JC, 0), [(r0, z0), (r1, z1)], mt, 40)
    lid(s, [pt(JR-1, i*2*math.pi/24) for i in range(24)], 10.34, 'hgreenm')
    def tang(deg, r): t = math.radians(deg); p = np.array(pt(r, t)); u = np.array([-math.sin(t), math.cos(t)]); return Wall(s, (*(p-u*0), 0), (*u, 0))
    for d, k, wd in ((222, 'mc1', 3.3), (247, 'mc2', 3.0), (322, 'mc1', 3.3), (346, 'mc2', 3.0)): tang(d, JR+.07).sign(k, 0, 8.38, .05, wd, .62)
    t = math.radians(285); q = tang(285, JR+.2); [q.box(-1.0, 1.0, 0, 10.6, -1.2, .75, 'hgreend', 'flr', **K)]; bk = Wall(s, q.pt(1.0, 0, -1.2), -q.u); bk.face(0, 2., 9., 10.6, 0, 'hgreend', **K); [q.box(-1.0, 1.0, 10.7+i*.52, 11.05+i*.52, -1.2, .75, 'panel', 'flrtb', **K) for i in range(7)]; bk.face(0, 2., 10.6, 14.2, .1, 'panel', **K); q.sign('n99', -.45, 8.5, .77, .7, .8); q.sign('hoj', .1, 6.6, .77, 1.6, .9)
    for d in (305, 312): w = tang(d, JR+.08); w.box(-.9, .9, .56, 2.95, 0, .04, 'black', 'f', **K); [fixed(w, x, x+.88, .58, 2.9, .1, 'panel', (-1, .5), 2, True, .08) for x in (-.88, 0)]
    w = tang(308, JR+.1); w.box(-2.4, 2.4, 3.0, 3.25, 0, 1.8, 'hgreenm', 'flrtb', **K); [tang(d, JR+4.6).box(-1.35, 1.35, 0, .75, -.25, 0, M, 'flrt', **K) for d in range(200, 290, 13)]; skirt(s, [JHIGH[3], (0, 0), (JU, 0), P[2], P[3], P[4]], 2.2, 'hbase')


if __name__ == '__main__':
    print(NO, NLINK, NANX, GO, JO, sep='\n')
    for f in (newcityhall, garage, hoj):
        q = sc.Scene(); f(q); P, N, T_, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
