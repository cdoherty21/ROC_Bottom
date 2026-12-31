"""Fairport Village Hall, 31 South Main Street, and the old fire hall behind its driveway (now the police department).

Front, tower, porch and south side follow a 2008-era photograph on Wikimedia Commons, one on Flickr and a winter one at City-Data; the fire hall's front a 1965 photograph of the Perinton Historical Society (all looked at
only). Outlines: OpenStreetMap; ridge heights: LiDAR; roof vents: State aerial. Tower heights are read off the photographs. The flat annex keeps its mapped outline. The back, the annex's walls, the north windows' spacing and the fire hall's sides are estimates. The painted horse by the
parking wall is an artist's work and is left out.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe, Wall
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import frame_of, cut, pane, lights, arched, hip, wgable, Wall_at, door

P0, P1 = (12377.08, -6183.751), (12376.23, -6200.066); BASE = -3.5; DEG, AT = frame_of(P0, P1); L, D = 16.34, 19.4; G = -1.; C = L/2; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
BR, SI, BU, TR, WH, RF, GN, WT, WD, GR, NV, LE, SP = ('villagehall_'+n for n in ('brick', 'side', 'buff', 'trim', 'white', 'roof', 'green', 'base', 'wood', 'grey', 'navy', 'lead', 'spruce'))
EV = 9.75; FX0, FX1, FY = 17.57, 29.82, 14.1


def pair(w, c, h, lo, hi, d=0.):
    """Two tall lights with a stone-coloured post between them."""
    pane(w, c-h, c-.13, lo, hi, BU, d-.14, .07, 1, 0); pane(w, c+.13, c+h, lo, hi, BU, d-.14, .07, 1, 0); w.box(c-.13, c+.13, lo, hi, d-.2, d-.04, BU, 'flr', **K); w.box(c-h-.12, c+h+.12, lo-.2, lo, d-.1, d+.08, BU, 'flrtb', **K)
    for g in (-1, 1): a, b = sorted((c+g*.13, c+g*h)); [w.face(a+(b-a)*t-.012, a+(b-a)*t+.012, lo+.08, hi-.08, d-.13, BU, dens=.15) for t in (.33, .67)]; [w.face(a+.07, b-.07, z-.012, z+.012, d-.13, BU, dens=.15) for z in np.linspace(lo, hi, 6)[1:-1]]


def cornice(w, a, b, m0=0, m1=0):
    w.face(a, b, 8.75, 9.12, .03, TR, **K); w.extrude(a, b, [(.03, 9.1), (.16, 9.14), (.2, 9.3), (.52, 9.36), (.55, 9.6), (.66, EV), (0, EV+.02)], TR, m0, m1, **K)


def lattice(s, p, q, n=None, h=.95):
    """Green iron railing from p to q (floor points, may slope): posts, two top rails, crossed bars."""
    p, q = np.array(p, float), np.array(q, float); n = n or max(1, round(np.linalg.norm(q-p)/.62)); Z = lambda v, e: v+np.array([0, 0, e]); r = dict(dens=.2)
    for e, k in ((h, .028), (h-.13, .02), (.1, .02)): tube(s, [Z(p, e), Z(q, e)], k, GN, 5, **r)
    for i in range(n+1):
        a = p+(q-p)*i/n; tube(s, [Z(a, 0), Z(a, h+.1)], .024, GN, 4, **r)
        if i < n: b = p+(q-p)*(i+1)/n; u, v = a+(b-a)*.25, a+(b-a)*.75; [tube(s, [Z(x, .1), Z(y, h-.13)], .012, GN, 3, **r) for x, y in ((u, v), (v, u), (u, u), (v, v))]


def front(s):
    w = edge(s, (0, 0), (L, 0), 0); m = Wall_at(w, .2); a, b = 4.7, L-4.7; q = dict(**K)
    for l, r, c in ((0, a, 2.9), (b, L, L-2.9)):
        cut(w, l, r, 1.15, 9.2, [(c-1., c+1., 1.8, 3.6), (c-1., c+1., 4.9, 7.1)], BR, .2); [pair(w, c, 1., *z) for z in ((1.8, 3.6), (4.9, 7.1))]; w.box(l, r, G, 1.15, 0, .07, WT, 'flrt', **q)
        [w.box(l, r, z, z+.22, 0, .05, BU, 'ftb', **q) for z in (3.75, 7.15)]; [w.box(*k, 0, .035, BR, 'flrtb', **q) for k in ((c-1.05, c+1.05, 7.68, 7.76), (c-1.05, c+1.05, 8.5, 8.58), (c-1.05, c-.97, 7.76, 8.5), (c+.97, c+1.05, 7.76, 8.5))]
    cornice(w, 0, a-.2, 1, 0); cornice(w, b+.2, L, 0, 1)
    # centre bay: recessed doors, the arched window, the tablet, the open pediment
    arched(m, a, b, 4.05, 9.2, [(C, 1.02, 4.75, 7.1)], BR, .22); cut(m, a, b, 1.15, 4.05, [(C-2.1, C+2.1, 1.2, 4.0)], BR, .9); m.box(a, b, G, 1.15, 0, .07, WT, 'ft', **q); [m.side(u, G, 9.2, -.2, 0, BR, g, **Q) for u, g in ((a, False), (b, True))]
    sc.ring(m, C, 7.1, 1.04, 1.32, .05, 0, BU, 0, math.pi, 18); [m.box(*k, 7.05, 7.37, 0, .05, BU, 'flrtb', **q) for k in ((a, C-1.04), (C+1.04, b))]; [m.box(*k, 3.75, 3.97, 0, .05, BU, 'ftb', **q) for k in ((a, C-2.1), (C+2.1, b))]
    m.box(C-1.02, C+1.02, 7.0, 7.16, -.2, -.02, BU, 'ftb', **q); pair(m, C, 1.02, 4.75, 7.0); n = 14; P = [(C+1.02*math.cos(math.pi*i/n), 7.16+.96*math.sin(math.pi*i/n)) for i in range(n+1)]
    [s.quad([m.pt(C, 7.16, -.14), m.pt(*x, -.14), m.pt(*y, -.14), m.pt(*y, -.14)], 'blueglass' if 'blueglass' in sc.MATS else NV, **q) for x, y in zip(P, P[1:])]; [tube(s, [m.pt(C, 7.16, -.12), m.pt(*P[i], -.12)], .022, BU, 3) for i in (2, 5, 7, 9, 12)]; sc.ring(m, C, 7.16, .93, 1.03, .06, -.16, BU, 0, math.pi, 16); sc.ring(m, C, 7.16, .5, .53, .02, -.13, BU, 0, math.pi, 10)
    m.box(C-1.25, C+1.25, 8.42, 8.98, 0, .04, BU, 'flrtb', **q); e, zr = 9.2, 11.15; out(m, [m.pt(a, e, 0), m.pt(b, e, 0), m.pt(C, zr, 0), m.pt(C, zr, 0)], BR, **Q); wgable(m, a-.2, b+.2, 0, -4.2, e+.2, zr+.4, RF, TR, .5)
    for g, x in ((-1, a), (1, b)):                                       # deep raking boards and the short returns
        k = [m.pt(x-g*0, e-.35, .06), m.pt(C, zr-.25, .06), m.pt(C, zr+.32, .06), m.pt(x+g*.2, e+.1, .06)]; out(m, k, TR, **q); j = [m.pt(x, e-.35, .06), m.pt(C, zr-.25, .06), m.pt(C, zr-.25, 0), m.pt(x, e-.35, 0)]; nn = np.cross(j[1]-j[0], j[3]-j[0]); s.quad(j, TR, **q); s.quad(j[::-1], TR, **q); u0, u1 = sorted((x-g*.35, x+g*.25)); m.box(u0, u1, 8.75, 9.4, 0, .4, TR, 'flrtb', **q)
    doors(s, m); porch(s, w)


def doors(s, m):
    d = -.9; a, b = C-2.1, C+2.1; m.face(a, b, 1.2, 4.0, d-.05, WD, **K); m.flat(a, b, 1.2, d, 0, BU, True, **K)
    for c in (C-1.05, C+1.05):
        door(m, c-.88, c-.02, 1.2, 3.35, WD, d+.02, .4); door(m, c+.02, c+.88, 1.2, 3.35, WD, d+.02, .4); m.box(c-1.05, c-.88, 1.2, 3.35, d-.05, d+.1, WD, 'flr', **K); m.box(c+.88, c+1.05, 1.2, 3.35, d-.05, d+.1, WD, 'flr', **K); pane(m, c-.88, c+.88, 3.42, 3.9, WD, d+.05, .05, 4, 0)


def porch(s, w):
    a, b, z, d0, d1 = 4.95, L-4.95, 1.2, .2, 2.75; w.box(a, b, G, z-.14, d0, d1, WT, 'flr', **K); w.box(a-.08, b+.08, z-.14, z, d0, d1+.08, BU, 'flrtb', **K)
    for u in (a+.35, a+.95, b-.95, b-.35):
        p = w.pt(u, z, d1-.4); lathe(s, tuple(p), [(.25, 0), (.25, .1), (.21, .16), (.19, .3), (.185, 1.0), (.155, 2.5), (.2, 2.55), (.2, 2.62), (.25, 2.7), (.25, 2.76)], BU, 18, .12); w.box(u-.17, u+.17, z, z+2.76, d0, d0+.14, BU, 'flr', **K)
    zt = z+2.76; w.box(a, b, zt, zt+.55, d0, d1-.1, BU, 'flrb', **K); w.box(a-.05, b+.05, zt+.24, zt+.29, d0, d1-.04, BU, 'flrtb', **K); w.box(a-.28, b+.28, zt+.55, zt+.78, d0, d1+.2, TR, 'flrtb', **K); zb = zt+.79
    w.box(C-1.15, C+1.15, zt+.06, zt+.36, d1-.1, d1-.03, NV, 'flrtb', **K); w.box(C-.62, C+.62, zt+.36, zt+.62, d1-.1, d1-.02, 'black', 'flrtb', **K); w.sign('fairport', C, zt+.49, d1-.01, 1.05, .19); w.sign('name', C, zt+.21, d1-.02, 1.9, .2); w.sign('number', b-1.6, zt+.42, d1-.09, .3, .2)
    A, B, Y, X = [w.pt(u, zb, d) for u, d in ((a-.1, d0+.1), (a-.1, d1), (b+.1, d1), (b+.1, d0+.1))]; [lattice(s, p, q, None, .85) for p, q in ((A, B), (B, Y), (Y, X))]
    # steps and their railings
    u0, u1, n, t = 5.95, 10.2, 7, .31; [w.box(u0, u1, G, z-(i+1)*z/(n+1), d1, d1+.08+(i+1)*t, BU, 'flrt', dens=.15) for i in range(n)]; e = d1+.08+n*t
    for u in (u0+.08, 7.75, u1-.08): lattice(s, w.pt(u, z, d1+.05), w.pt(u, .1, e-.05), 4); lattice(s, w.pt(u, z, d1-.75), w.pt(u, z, d1+.05), 1)
    lattice(s, w.pt(b-.1, z, d0+.2), w.pt(b-.1, z, d1-.6)); q = dict(**K)
    # ramp along the front, down to the north corner
    x1 = .25; ge = HT(x1, -1.4)+.03; y0, y1 = .3, 2.05; s.quad([w.pt(x1, ge, y1), w.pt(a, z, y1), w.pt(a, z, y0), w.pt(x1, ge, y0)], 'concrete', dens=.1); out(w, [w.pt(x1, G, y1), w.pt(a, G, y1), w.pt(a, z, y1), w.pt(x1, ge, y1)], WT, **q); lattice(s, w.pt(x1, ge, y1-.06), w.pt(a, z, y1-.06), 6)


def tower(s):
    y0 = 3.45; sq = lambda h: box(C-h, C+h, y0-h, y0+h); z0, z1, z2, z3, z4 = 9.7, 12.35, 15.25, 17.95, 18.35
    def stage(h, a, b, o):
        for i in range(4):
            q = sq(h); w = edge(s, q[i], q[(i+1) % 4], 400+i); l = 2*h; w.face(0, l, a, b, 0, WH, **K); w.extrude(0, l, [(0, b-.42), (.05, b-.4), (.05, b-.3), (.16, b-.22), (.16, b-.14), (.3, b-.04), (.3, b+.04), (0, b+.12)], WH, 1, 1, **K); yield w, l
    for w, l in stage(2.15, z0, z1, 0):
        for u0, u1 in ((.35, 1.3), (l-1.3, l-.35)): [w.box(*k, 0, .03, WH, 'flrtb', dens=.2) for k in ((u0, u1, z1-1.75, z1-1.68), (u0, u1, z1-.75, z1-.68), (u0, u0+.07, z1-1.68, z1-.75), (u1-.07, u1, z1-1.68, z1-.75))]
    flat_roof(s, sq(2.2), z1+.1, LE)
    for w, l in stage(1.62, z1+.1, z2, 0):
        [w.box(u, u+.34, z1+.1, z2-.42, 0, .06, WH, 'flr', **K) for u in (0, l-.34)]; [w.box(u, u+.4, z2-.62, z2-.5, 0, .1, WH, 'flrtb', **K) for u in (-.03, l-.37)]; c, z = l/2, z1+1.42; sc.disc(w, c, z, .62, .05, NV, half=False); sc.ring(w, c, z, .62, .78, .1, 0, WH, 0, 2*math.pi, 32); sc.ring(w, c, z, .95, .98, .025, 0, WH, 0, 2*math.pi, 32)
        for k in range(12):
            t = math.pi*k/6; r0, r1 = (.44, .57) if k % 3 else (.4, .58); x, y = math.sin(t), math.cos(t); nx, ny = y*.018, -x*.018; q = [w.pt(c+x*r0-nx, z+y*r0-ny, .06), w.pt(c+x*r1-nx, z+y*r1-ny, .06), w.pt(c+x*r1+nx, z+y*r1+ny, .06), w.pt(c+x*r0+nx, z+y*r0+ny, .06)]; out(w, q, 'villagehall_gold', dens=.4)
        for t, r, k in ((math.radians(122), .3, .022), (math.radians(28), .47, .016)): x, y = math.sin(t), math.cos(t); nx, ny = y*k, -x*k; out(w, [w.pt(c-nx, z-ny, .07), w.pt(c+x*r-nx*.4, z+y*r-ny*.4, .07), w.pt(c+x*r+nx*.4, z+y*r+ny*.4, .07), w.pt(c+nx, z+ny, .07)], 'villagehall_gold', dens=.4)
    flat_roof(s, sq(1.66), z2+.1, LE); ring = lambda r: [(C+r*math.cos(math.pi*(2*i+1)/8), y0+r*math.sin(math.pi*(2*i+1)/8)) for i in range(8)]; R, I = ring(1.45), ring(1.3); zb = z2+.1; lid = zb+2.62
    for i in range(8):                                                     # open belfry: arches on eight posts
        j = (i+1) % 8; w = edge(s, R[i], R[j], 430+i); l = math.dist(R[i], R[j]); arched(w, 0, l, zb, lid, [(l/2, l/2-.17, zb, zb+1.72)], WH, .15, 8); v = edge(s, I[j], I[i], 440+i); m = math.dist(I[i], I[j]); arched(v, 0, m, zb, lid, [(m/2, l/2-.17, zb, zb+1.72)], WH, .01, 8)
        [w.box(u, u+.2, zb+1.62, zb+1.74, 0, .05, WH, 'flrtb', dens=.2) for u in (-.02, l-.18)]; [w.box(u, u+.2, zb, zb+.14, 0, .05, WH, 'flrt', dens=.2) for u in (-.02, l-.18)]; w.extrude(0, l, [(0, lid-.25), (.04, lid-.22), (.04, lid-.12), (.2, lid), (.28, lid+.1), (.28, lid+.2), (0, lid+.26)], WH, .41, .41, **K); s.quad([(*R[j], lid-.02), (*R[i], lid-.02), (C, y0, lid-.02), (C, y0, lid-.02)], WH, dens=.3)
    zc = lid+.25; f = math.pi/8; prof = [(1.42, 0), (1.27, .12), (1.17, .36), (1.02, .8), (.82, 1.2), (.52, 1.5), (.2, 1.62), (.16, 1.62), (.16, 1.74), (.08, 1.8), (.05, 1.95)]
    for (r0, a), (r1, b) in zip(prof, prof[1:]): A, B = ring(r0), ring(r1); [s.quad([(*A[i], zc+a), (*A[(i+1) % 8], zc+a), (*B[(i+1) % 8], zc+b), (*B[i], zc+b)], LE, dens=.15) for i in range(8)]
    lathe(s, (C, y0, zc+1.95), [(0, 0), (.1, .1), (0, .2)], 'villagehall_gold', 10, .3); tube(s, [(C, y0, zc+2.1), (C, y0, zc+3.55)], .02, 'black', 5); [tube(s, [(C-x, y0-y, zc+2.8), (C+x, y0+y, zc+2.8)], .012, 'black', 4) for x, y in ((.35, 0), (0, .35))]
    v = [(C-.38, y0, zc+3.4), (C+.1, y0, zc+3.36), (C+.36, y0, zc+3.55), (C+.1, y0, zc+3.62)]; s.quad(v, 'black', dens=.3); s.quad(v[::-1], 'black', dens=.3)


def sides(s):
    ring = [(0, 0), (L, 0), (L, D), (0, D)]
    for i in (1, 2, 3):
        a, b = ring[i], ring[(i+1) % 4]; w = edge(s, a, b, 40*i); l = math.dist(a, b); cs = [l*t for t in (.13, .38, .62, .87)] if i != 2 else [2.2, L-2.2]; ops = [(c-.85, c+.85, lo, hi) for c in cs for lo, hi in ((1.8, 3.6), (4.9, 7.1))]; cut(w, 0, l, 1.15, 9.2, ops, SI if i == 1 else BR, .2); [pair(w, (o[0]+o[1])/2, .85, *o[2:]) for o in ops]
        w.box(-.07, l+.07, G, 1.15, 0, .07, WT, 'flrt', **K); [w.box(0, l, z, z+.22, 0, .05, BU, 'ftb', **K) for z in (3.75, 7.15)]; cornice(w, 0, l, 1, 1); [w.box(c+g*.45-.32, c+g*.45+.32, .32, .72, .05, .075, 'black', 'f', **K) for c in cs for g in (-1, 1) if i != 2]
    for x, y, f in ((.35, 0, 0), (L-.35, 0, 0), (4.4, 0, 0), (L-4.4, 0, 0)): tube(s, [(x, y-.62, EV-.25), (x, y-.12, 8.6), (x, y-.12, .1)], .05, TR, 6)
    for x, k in ((-.12, -1), (L+.12, 1)): [tube(s, [(x, y, 8.8), (x, y, .1)], .05, TR, 6) for y in (.5, 9.7, D-.4)]
    hip(s, (0, L, 0, D), EV, 13.35, 'y', RF, TR, .66, TR); b = [(3.42, D), (14.09, D), (14.09, 21.42), (3.42, 21.42)]                       # low addition at the back
    for i in (1, 2, 3): w = edge(s, b[i], b[(i+1) % 4], 200+i); l = math.dist(b[i], b[(i+1) % 4]); o = [(1.5, 2.9, 1.8, 3.6), (l-2.9, l-1.5, 1.8, 3.6)] if i == 2 else []; cut(w, 0, l, G, 6.9, o, BR, .15); [pair(w, (q[0]+q[1])/2, .7, *q[2:]) for q in o]; w.box(-.05, l+.05, 6.9, 7.05, -.3, .06, BU, 'flrtb', **K)
    flat_roof(s, b, 6.9, 'roofdark'); prism(s, box(C-.6, C+.6, 9., 10.3), 12.9, 13.75, WH, .2, WH); prism(s, box(C-.72, C+.72, 8.88, 10.42), 13.75, 14.05, WH, .2, WH); k = (13.35-EV)/(L/2+.66)
    for y in (4.2, 7.8, 11.5, 15.):                                        # small triangular vents
        for g in (-1, 1): x = C+g*5.6; z = EV+k*(L/2+.66-5.6); t = np.array([x-g*.9, y, z+k*.9+.0]); p, q, r = np.array([x, y-.38, z+.02]), np.array([x, y+.38, z+.02]), np.array([x, y, z+.42]); f = [p, q, r, r]; f = f if np.dot(np.cross(q-p, r-p), [g, 0, .3]) > 0 else [q, p, r, r]; s.quad(f, 'villagehall_louvre', dens=.3); up(s, [p, r, t, t], RF, dens=.3); up(s, [r, q, t, t], RF, dens=.3)


def firehall(s):
    a, b, y = FX0, FX1, FY; w = edge(s, (a, y), (b, y), 300); l = b-a; ev, zr = 7., 10.45; B = [(.87, 3.72), (4.6, 7.45), (8.45, 11.3)]; c = l/2; q = dict(**K)
    ops = [(p, r, -.02, 3.1) for p, r in B]+[(x-.55, x+.55, 4.75, 6.4) for x in (2.3, c, l-2.3)]; cut(w, 0, l, G, ev, ops, BR, .28); [w.box(p, r, 0, .5, 0, .05, WT, 'flrt', **q) for p, r in ((0, .87), (3.72, 4.6), (7.45, 8.45), (11.3, l))]
    for i, (p, r) in enumerate(B):
        w.box(p, r, 2.72, 3.1, -.28, -.04, 'villagehall_tan', 'fb', **q); m = r-1.05 if i == 0 else r; lights(w, p, m, .0, 2.72, -.12, GR, None, 2, .3, 1., .1); w.box(p, m, .0, .1, -.2, -.1, GR, 'ft', **q)
        if i == 0: door(w, m, r, 0, 2.72, GR, -.12, .28)
        n = 9; X = [p-.15+(r-p+.3)*k/n for k in range(n+1)]; f = lambda u: 3.32+.42*(1-((u-(p+r)/2)/((r-p)/2+.15))**2)                                   # flat brick arch over each old engine door
        for u, v in zip(X, X[1:]): k = [w.pt(u, f(u), .03), w.pt(v, f(v), .03), w.pt(v, f(v)+.26, .03), w.pt(u, f(u)+.26, .03)]; out(w, k, 'villagehall_arch', dens=.12); up(s, [w.pt(u, f(u)+.26, 0), w.pt(v, f(v)+.26, 0), w.pt(v, f(v)+.26, .03), w.pt(u, f(u)+.26, .03)], 'villagehall_arch', dens=.2)
    for x in (2.3, c, l-2.3): sc.sash(w, x-.55, x+.55, 4.75, 6.4, -.12, (x-1.2, 4), True, .3, None, .06, WH); w.box(x-.65, x+.65, 4.6, 4.75, 0, .06, BU, 'flrtb', **q); w.box(x-.7, x+.7, 6.4, 6.65, 0, .04, BU, 'flrtb', **q)
    p, r = B[0]; w.box(p+.35, p+2.15, 2.62, 2.92, -.04, .05, NV, 'flrtb', **q); w.box(p+.72, p+1.78, 2.92, 3.14, -.04, .06, 'black', 'flrtb', **q); w.sign('police1', p+1.25, 3.03, .07, .9, .16); w.sign('police2', p+1.25, 2.77, .06, 1.6, .18)
    for u in (.45, 4.16): lathe(s, tuple(w.pt(u, 2.25, .22)), [(0, 0), (.13, .05), (.17, .17), (.13, .29), (0, .34)], 'cream', 12, .2); tube(s, [w.pt(u, 2.28, 0), w.pt(u, 2.2, .22)], .02, 'black', 4)
    w.box(0, l, ev-.12, ev+.18, 0, .3, BU, 'flrtb', **q); [w.box(l*i/26-.07, l*i/26+.07, ev-.26, ev-.12, 0, .22, BU, 'flrb', dens=.2) for i in range(1, 26)]; out(w, [w.pt(0, ev+.1, 0), w.pt(l, ev+.1, 0), w.pt(c, zr, 0), w.pt(c, zr, 0)], BR, **Q)
    sc.ring(w, c, 8.35, .46, .62, .06, 0, BU, 0, 2*math.pi, 24); sc.disc(w, c, 8.35, .47, .02, 'blueglass' if 'blueglass' in sc.MATS else NV, half=False); [tube(s, [w.pt(c-x, 8.35-z, .04), w.pt(c+x, 8.35+z, .04)], .018, BU, 3) for x, z in ((.45, 0), (0, .45), (.32, .32), (.32, -.32))]
    wgable(w, 0, l, 0, -18.1, ev+.1, zr+.1, RF, BU, .4); R = [(a, y), (b, y), (b, 32.2), (a, 32.2)]
    for i in (1, 2, 3):
        v = edge(s, R[i], R[(i+1) % 4], 320+i); k = math.dist(R[i], R[(i+1) % 4]); o = [(x-.5, x+.5, lo, lo+1.6) for x in np.arange(2.2, k-1.2, 3.4) for lo in (1.1, 4.75)]; cut(v, 0, k, G, ev, o, BR, .16); [sc.sash(v, *t, -.1, (t[0]-.8, t[2]-.9), True, .3, None, .06, WH) for t in o]; [v.box(t[0]-.08, t[1]+.08, t[2]-.12, t[2], 0, .05, BU, 'flrtb', **q) for t in o]
        if i == 2: out(v, [v.pt(0, ev, 0), v.pt(k, ev, 0), v.pt(k/2, zr, 0), v.pt(k/2, zr, 0)], BR, **Q)
    v = edge(s, (L, 15.3), (a, 15.3), 350); cut(v, 0, a-L, G, 6.9, [(.2, 1.02, 0, 2.2)], BR, .15); door(v, .2, 1.02, 0, 2.2, GR, -.1, .3); flat_roof(s, box(L, a, 15.3, 18.8), 6.8, 'roofdark')      # the link to the hall


ANNEX = [(12395.64, -6202.287), (12408.337, -6202.868), (12408.951, -6191.571), (12398.159, -6191.012), (12397.741, -6198.936), (12395.814, -6198.836), (12395.7, -6201.078)]
_t = math.radians(DEG); ANNEX = [((x-P0[0])*math.cos(_t)+(y-P0[1])*math.sin(_t), -(x-P0[0])*math.sin(_t)+(y-P0[1])*math.cos(_t)) for x, y in ANNEX]


def annex(s):
    """Flat-roofed wing behind the hall; its outline and height are mapped, its plain brick walls and windows are estimates."""
    t = 7.75; P = ANNEX if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(ANNEX, ANNEX[1:]+ANNEX[:1])) > 0 else ANNEX[::-1]; flat_roof(s, P, t-.35, 'roofdark')
    for i, (p, q) in enumerate(zip(P, P[1:]+P[:1])):
        l = math.dist(p, q); w = edge(s, p, q, 600+i*14); o = [(u-.55, u+.55, lo, lo+1.6) for u in np.arange(2., l-1.2, 3.1) for lo in (1.1, 4.6)] if l > 9 and min(p[1], q[1]) > 19 else []; cut(w, 0, l, G, t, o, BR, .15)
        for k in o: sc.sash(w, *k, -.1, (k[0]-.8, k[2]-.9), True, .3, None, .06, WH); w.box(k[0]-.08, k[1]+.08, k[2]-.12, k[2], 0, .05, BU, 'flrtb', **K)
        w.box(0, l, t, t+.12, -.25, .05, BU, 'flrtb', **K); edge(s, q, p).face(0, l, t-.35, t, .25, BR, **K)


def grounds(s):
    """Bench, lamps with flags and baskets, spruce, shrubs, rack and the brick parking wall."""
    z = HT; g = sl.GREEN
    for x, y, r, h, k in ((2.7, -2.75, .7, 1.7, 1), (13.0, -1.4, .8, 2.1, 2), (1.0, -2.6, .55, .9, 3), (15.2, -1.1, .5, .9, 4), (12.0, -4.1, .4, .5, 5), (14.2, -1.0, .45, .7, 6)): sl.bush(s, x, y, z(x, y), r, h, g, 1200+k, 150)
    x, y = 11.3, -4.9; h = z(x, y); lathe(s, (x, y, h), [(.55, .05), (.62, .2), (.42, .8), (.2, 1.4), (0, 1.8)], SP, 9, .2); q = np.random.default_rng(9); t, a = q.uniform(0, 1, 260), q.uniform(0, 2*math.pi, 260); sl.leaves(s, np.c_[x+(.7-.66*t)*np.cos(a), y+(.7-.66*t)*np.sin(a), h+.1+1.65*t], [SP], 10, .1)
    x, y = 10.6, -7.3; sl.bench(s, x, y, z(x, y), 180, 'black', 'black', 1.9); x, y = 13.6, -5.6; sl.hoop(s, x, y, z(x, y), 90, 'black', .7, .9)
    for i, (x, y, k) in enumerate(((3.6, -8.9, 'us'), (-3.4, -9.2, 'us'), (19.0, -8.9, None))):
        h = z(x, y); sl.lamp(s, x, y, h, 4.2); tube(s, [(x, y, h+2.55), (x+.5, y, h+2.62)], .016, 'black', 4); sl.basket(s, x+.5, y, h+2.62, 1300+i*11, ('pinkbloom' if 'pinkbloom' in sc.MATS else 'flagred', 'white'), .4)
        if k: sl.flag(Wall(s, (x, y, 0), (0, 1, 0)), 0, h+3.0, k, 0, 1.4)
    x, y = C+4.4, -6.2; h = z(x, y); tube(s, [(x, y, h), (x, y, h+7.5)], .05, 'steel', 8, .035); lathe(s, (x, y, h+7.5), [(.02, 0), (.09, .06), (.09, .14), (0, .2)], 'villagehall_gold', 8); sl.flag(Wall(s, (x, y, 0), (0, 1, 0)), 0, h+5.6, 'us', 0, 1.5)
    x, y = 2.4, -8.6; sl.bin_(s, x, y, z(x, y), 'black', .55, .95)
    a, b, y = 19.6, 28.6, -5.2; h = min(z(a, y), z(b, y))-.1; t = h+1.25; prism(s, box(a, b, y-.14, y+.14), h-.3, t, BR, .12, BU)
    for x in (a, b): prism(s, box(x-.32, x+.32, y-.32, y+.32), h-.3, t+.22, BR, .15, BU); prism(s, box(x-.38, x+.38, y-.38, y+.38), t+.22, t+.32, BU, .2, BU)
    w = edge(s, (a, y-.14), (b, y-.14), 380); w.box(2.8, 5.2, t-.55, t-.22, 0, .05, 'villagehall_signgreen', 'flrtb', **K); w.sign('parking', 4., t-.385, .06, 2., .22)


def build(s): front(s); sides(s); tower(s); firehall(s); annex(s); grounds(s)


PAVE = 1
TINT = {BR: '8a4a38', SI: '94503a', BU: 'b7ab93', TR: '2f2826', WH: 'd9d9d5', RF: '5d605f', GN: '6f9b8c', WT: '4d4a46', WD: '5a3521', GR: '6d6b62', NV: '1c2a55', LE: '8d887a', SP: '43554f', 'villagehall_gold': 'c0904a', 'villagehall_louvre': '5b3a33', 'villagehall_tan': 'a8946c', 'villagehall_arch': '7c4032', 'villagehall_signgreen': '1f3f33'}
PAINT = {BR: ('common', 4.2, .9, .7), SI: ('common', 4.4, .9, .7), 'villagehall_arch': ('common', 3.7, .9, .7)}
ROUGH = {RF: .95, GN: .55, NV: .5, LE: .6, 'villagehall_gold': .4, TR: .6}
SITE = dict(forecourt=[(-.4, -2.), (4.9, -2.), (4.9, -4.9), (11., -4.9), (11., -9.), (16.4, -9.), (16.4, 14.), (30., 14.), (30., 9.), (19.4, 9.), (19.4, -12.), (3.9, -12.), (3.9, -3.4), (-.4, -3.4)], id='osm-way-266546793', also=['osm-way-266546802', 'osm-way-266546806'], name='Fairport Village Hall', origin=P0, deg=DEG, base=BASE, build=build, seed=1906,
            solids=[(EV+1.4, box(0, L, 0, D)), (6.9, box(3.42, 14.09, D, 21.42)), (18.3, box(C-2.15, C+2.15, 1.3, 5.6)), (8.9, box(FX0, FX1, FY, 32.2)), (6.9, box(L, FX0, 15.3, 18.8)), (7.75, ANNEX), (2.2, box(19.5, 28.7, -5.4, -5.))], clear=[box(-1, L+1, -5.2, 0), box(16, 30, 3, 14), box(19, 29, -6.5, -4)])
