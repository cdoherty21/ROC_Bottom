"""Bausch & Lomb Public Library Building, 115 South Avenue, across from the Rundel library: two stone gables with a recessed glass front between them.

The South Avenue and Broad Street sides, the south side, the stepped block and the curved wing follow photographs at Rochester Subway and Waymarking.com (looked at only), scaled to the mapped width and the LiDAR height;
roofs, the long skylight, hatches and plant follow the State aerial (looked at only). Outline: OpenStreetMap. The east end is assumed to match the west one, as its roofs do; the south and east walls of the blocks behind,
hidden from the street, are estimates. The three small carved quotations over the ground-floor windows cannot be read and are left out.
"""
import math
import numpy as np
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up, out
from village import frame_of, cut, lights, door, Wall_at

P0, P1 = (-954.4, 208.64), (-947.858, 182.202); BASE = 10.8; DEG, AT = frame_of(P0, P1); L, D, G = 27.2, 62.3, -1.; HT = lambda x, y: float(terrain.height(*AT(x, y)))+.28-BASE
ST, JT, FR, RF, SK, CO, SL, GN, GJ, PC, PJ = ('bauschlib_'+n for n in ('stone', 'joint', 'frame', 'metal', 'skylight', 'coping', 'steel', 'granite', 'granitejoint', 'precast', 'precastjoint'))
A, B, EV, ZR, FL, RD = 10.8, 16.4, 20.6, 23., 20., 7.
LOW = [(L, 8.5), (36.1, 8.5), (39.7, 7.), (42.4, 5.5), (44.3, 4.), (51.3, 3.8), (51.4, 6.2), (48., 6.4), (48.7, 17.4), (52.1, 17.2), (53.5, 39.3), (45.2, 39.2), (45.2, 9.4), (L, 9.4)]


def stone(w, a, b, z0, z1, ops, dep=.45, step=.66, mat=None, line=None):
    """Smooth stone with fine level joints that stop at the openings."""
    cut(w, a, b, z0, z1, ops, mat or ST, dep)
    for z in np.arange(z0+step, z1-.2, step):
        u = a
        for l, r in sorted((o[0], o[1]) for o in ops if o[2]-.01 < z < o[3]+.01)+[(b, b)]:
            if l-u > .05: w.box(u, l, z-.011, z+.011, 0, .004, line or JT, 'f', dens=.1)
            u = max(u, r)


def glaze(w, l, r, lo, hi, n, d=-.4, bars=()):
    lights(w, l, r, lo, hi, d, FR, None, n, .3 if hi-lo < 3 else .24, 1., .06); [w.box(l, r, lo+(hi-lo)*t-.03, lo+(hi-lo)*t+.03, d-.06, d+.01, FR, 'ftb', dens=.12) for t in bars]


def gable(w, a):
    """One gabled front, 10.8 m wide, starting at a."""
    c = a+A/2; wins = [(c-4., c+4., 16.1, 19.4)]+[(c+k-.76, c+k+.76, 12., 14.4) for k in (-3.36, -1.12, 1.12, 3.36)]+[(c+k-.8, c+k+.8, 7.1, 9.8) for k in (-2.35, 0, 2.35)]+[(c+k-1.62, c+k+1.62, .35, 5.6) for k in (-2.45, 2.45)]
    stone(w, a, a+A, G, EV, wins); x = wins[0]; m = .3; glaze(w, x[0], c-m, x[2], x[3], 3); glaze(w, c+m, x[1], x[2], x[3], 3); w.box(c-m, c-.07, x[2], x[3], -.46, -.22, FR, 'flr', **K); w.box(c+.07, c+m, x[2], x[3], -.46, -.22, FR, 'flr', **K); w.face(c-.07, c+.07, x[2], x[3], -.44, 'black', **K)
    [glaze(w, *o, 2) for o in wins[1:8]]; [glaze(w, *o, 4, -.4, (.68, .78)) for o in wins[8:]]
    out(w, [w.pt(a, EV, 0), w.pt(a+A, EV, 0), w.pt(c, ZR, 0), w.pt(c, ZR, 0)], ST, **Q)
    for u0, u1, z0, z1 in ((a-.04, c, EV, ZR), (c, a+A+.04, ZR, EV)): out(w, [w.pt(u0, z0-.02, .05), w.pt(u1, z1-.02, .05), w.pt(u1, z1+.12, .05), w.pt(u0, z0+.12, .05)], CO, **K); up(w.s, [w.pt(u0, z0+.12, .05), w.pt(u1, z1+.12, .05), w.pt(u1, z1+.12, -.4), w.pt(u0, z0+.12, -.4)], CO, dens=.15)
    for z in (10.95, 19.85): w.box(c-.14, c+.14, z-.09, z+.09, 0, .22, CO, 'flrtb', **K)               # small wall lamps


def front(w, name=False):
    """A whole end of the building: two gables and the recess between them; all in the wall's own frame."""
    s = w.s; gable(w, 0); gable(w, B); [w.sign(k, c, 15.25, .012, l, .62) for k, c, l in (('central', A/2, 5.2), ('county', B+A/2, 8.6))] if name else None; a, b, zt = A, B, 7.; o = (a+1.0, b-1.0, 0., 5.9)
    stone(w, a, b, G, zt, [o], 1.7); w.flat(a, b, zt, -RD, 0, CO, True, **K); n = 3; e = (o[1]-o[0])/n; d = -1.6
    for i in range(n): door(w, o[0]+i*e+.03, o[0]+(i+1)*e-.03, .02, 2.5, FR, d, .18)
    glaze(w, o[0], o[1], 2.56, 5.9, 3, d+.05, (.62, .72)); w.box(o[0], o[1], 2.48, 2.6, d-.1, d+.1, FR, 'ftb', **K)
    m = Wall_at(w, -RD); top = FL+.5
    for z0, z1 in ((zt, 10.6), (11.3, 15.), (15.7, 19.5)): lights(m, a, b, z0, z1, .06, FR, None, 4, .3, 1., .07)
    for z0, z1 in ((10.6, 11.3), (15., 15.7), (19.5, top)): m.box(a, b, z0, z1, 0, .16, CO, 'ftb', **K)
    w.sign('building', (a+b)/2, 6.45, .012, 3.2, .62) if name else None
    for u, g in ((a, True), (b, False)):                                   # tall window in each side wall of the recess, top floor
        q = [tuple(w.pt(u, 0, d_)[:2]) for d_ in ((0, -RD) if g else (-RD, 0))]; v = edge(s, *q); cut(v, 0, RD, zt, EV, [(1.6, 5.2, 16.1, 19.3)], GN, .3); glaze(v, 1.6, 5.2, 16.1, 19.3, 2, -.26, (.75,))



def broad(s):
    """The long Broad Street wall: a paired bay at each end and seven bays of small triple windows between."""
    w = edge(s, (0, D), (0, 0), 60); c0 = 8.1; e = (D-2*c0)/7; q = []; top = []; lo = []
    for f in (lambda y: y, lambda y: D-y): top += [(f(c)-.95, f(c)+.95, 16., 19.3) for c in (3.05, 5.25)]; q += [(f(c)-.78, f(c)+.78, *z) for c in (3.05, 5.15) for z in ((12., 14.5), (7.1, 9.8))]
    for k in range(7):
        y = c0+k*e; top += [(y+e*t-.95, y+e*t+.95, 16.2, 18.9) for t in (.25, .75)]; q += [(y+e*.5+g*1.05-.36, y+e*.5+g*1.05+.36, *z) for g in (-1, 0, 1) for z in ((12.2, 14.4), (7.3, 9.6))]; lo += [(y+e*t-.95, y+e*t+.95, .5, 5.2) for t in (.25, .75)]
    ent = [(D-6.7, D-1.5, 0, 5.6)]; far = [(1.5, 6.7, .5, 5.2)]; flip = lambda o: (D-o[1], D-o[0], *o[2:]); up_ = [flip(o) for o in top+q]; lw = [flip(o) for o in lo]+far
    allo = up_+lw; r = .55; cut(w, r, D-8.1, G, EV, [o for o in allo if o[1] < D-8.1], GN, .5); near = [o for o in allo if o[0] > D-8.1]; cut(w, D-8.1, D-r, 5.6, EV, near, GN, .5); cut(w, D-8.1, D-r, G, 5.6, ent, GN, 1.9); [w.face(*k, G, EV, 0, ST, **Q) for k in ((0, r), (D-r, D))]
    for z in np.arange(G+.66, EV-.2, .66):
        u = 0
        for l, r in sorted((o[0], o[1]) for o in allo+ent if o[2]-.01 < z < o[3]+.01)+[(D, D)]:
            if l-u > .05: w.box(u, l, z-.011, z+.011, 0, .004, GJ, 'f', dens=.06)
            u = max(u, r)
    for o in allo: k = o[1]-o[0]; glaze(w, *o, 1 if k < 1 else 2 if k < 3 else 4, -.46, (.7, .8) if o[2] < 1 else ())
    a, b = ent[0][:2]; d = -1.8; [door(w, a+1.5+i*1.1, a+2.55+i*1.1, .02, 2.5, FR, d, .18) for i in range(2)]; glaze(w, a, a+1.45, 0, 2.5, 1, d+.05); glaze(w, a+3.7, b, 0, 2.5, 1, d+.05); glaze(w, a, b, 2.56, 5.6, 4, d+.05, (.62, .72)); w.box(a, b, 2.48, 2.6, d-.1, d+.1, FR, 'ftb', **K)
    for g in (4.15, D-4.15): w.box(g-.09, g+.09, 16., 19.3, 0, .25, CO, 'flrtb', **K)                      # fin between the pair
    w.box(0, D, EV-.02, EV+.14, -.3, .07, CO, 'flrtb', **K)


def roofs(s):
    c = A/2; z = .13; q = dict(dens=.05); up(s, [(0, 0, EV+z), (0, D, EV+z), (c, D, ZR+z), (c, 0, ZR+z)], RF, **q)
    for y0, y1 in ((0, 8.6), (D-8.6, D)): up(s, [(c, y0, ZR+z), (c, y1, ZR+z), (A, y1, EV+z), (A, y0, EV+z)], RF, **q)
    for y0, y1 in ((0, 18.5), (D-18.5, D)): k = (B+L)/2; up(s, [(B, y0, EV+z), (B, y1, EV+z), (k, y1, ZR+z), (k, y0, ZR+z)], RF, **q); up(s, [(k, y0, ZR+z), (k, y1, ZR+z), (L, y1, EV+z), (L, y0, EV+z)], RF, **q)
    for x0, x1 in ((0, c), (c, A), (B, (B+L)/2), ((B+L)/2, L)):                                            # standing seams on the metal slopes
        long = x0 == 0; f = lambda x: EV+(ZR-EV)*(1-abs((x-(0 if x <= A else B))-c)/c)+z
        for y in np.arange(.8, D, 1.6):
            if long or y < (8.6 if x0 < B else 18.5) or y > D-(8.6 if x0 < B else 18.5): tube(s, [(x0, y, f(x0)+.02), (x1, y, f(x1)+.02)], .018, CO, 3, dens=.2)
    v = edge(s, (c, 8.6), (c, D-8.6), 300); v.face(0, D-17.2, FL, ZR+z, 0, SL, **K)                         # back of the ridge over the flat roof
    for y, g in ((8.6, 1), (D-8.6, -1)): w = edge(s, *(((c, y), (A, y))[::-1] if g > 0 else ((c, y), (A, y))), 310); l = A-c; h0, h1 = (EV, ZR) if g > 0 else (ZR, EV); out(w, [w.pt(0, FL, 0), w.pt(l, FL, 0), w.pt(l, h1+z, 0), w.pt(0, h0+z, 0)], SL, **K)
    for y, g in ((18.5, 1), (D-18.5, -1)): w = edge(s, *(((B, y), (L, y))[::-1] if g > 0 else ((B, y), (L, y))), 320); l = L-B; out(w, [w.pt(0, FL, 0), w.pt(l, FL, 0), w.pt(l, EV+z, 0), w.pt(0, EV+z, 0)], SL, **K); out(w, [w.pt(0, EV+z, 0), w.pt(l, EV+z, 0), w.pt(l/2, ZR+z, 0), w.pt(l/2, ZR+z, 0)], SL, **K)
    for y0, y1, x in ((RD, 8.6, A), (D-8.6, D-RD, A)): edge(s, (x, y0), (x, y1)).face(0, y1-y0, FL, EV+z, 0, SL, **K)
    for y0, y1 in ((RD, 18.5), (D-18.5, D-RD)): edge(s, (B, y1), (B, y0)).face(0, y1-y0, FL, EV+z, 0, SL, **K)
    for p in (box(c, L, 18.5, D-18.5), box(c, B, 8.6, 18.5), box(c, B, D-18.5, D-8.6), box(A, B, RD, 8.6), box(A, B, D-8.6, D-RD)): flat_roof(s, p, FL)
    for y in (RD, D-RD): prism(s, box(A, B, y-.0 if y < 20 else y-.3, y+.3 if y < 20 else y), FL, FL+.5, ST, .2, CO)
    v = edge(s, (L, 18.5), (L, D-18.5), 330); v.box(0, D-37., FL, FL+.45, -.3, 0, CO, 'flrt', **K); edge(s, (L-.3, D-18.5), (L-.3, 18.5)).face(0, D-37., FL, FL+.45, 0, CO, **K)
    # the long glass roof over the hall
    x0, x1, y0, y1, zc, zr = 11.1, 16., 13., 53., FL+.55, FL+2.7; m = (x0+x1)/2; h = 2.4; prism(s, box(x0, x1, y0, y1), FL, zc, SL, .1, SL); E = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; r0, r1 = (m, y0+h, zr), (m, y1-h, zr); q = dict(dens=.12)
    for f in ([(*E[3], zc), (*E[0], zc), r0, r1], [(*E[1], zc), (*E[2], zc), r1, r0], [(*E[0], zc), (*E[1], zc), r0, r0], [(*E[2], zc), (*E[3], zc), r1, r1]): up(s, f, SK, **q)
    tube(s, [r0, r1], .05, FR, 5, dens=.15); n = 26
    for i in range(n+1): y = y0+(y1-y0)*i/n; yr = min(max(y, y0+h), y1-h); [tube(s, [(x, y, zc+.02), (m, yr, zr+.02)], .025, FR, 3, dens=.2) for x in (x0, x1)]
    for t in (.33, .66): [tube(s, [(x+(m-x)*t, y0+h*t, zc+(zr-zc)*t+.02), (x+(m-x)*t, y1-h*t, zc+(zr-zc)*t+.02)], .022, FR, 3, dens=.2) for x in (x0, x1)]


YB, YT, WT, ZL = 9.4, 10.6, 7.8, 17.4                                        # west face of the block and of its top floor; wing height; ledge height


def rear(s):
    """South side by the entrance, the stepped block behind it and the lower blocks at the back."""
    w = edge(s, (L, 0), (L, YB), 400); r = .55; o = [(1.75, 3.6, 16.1, 19.3), (4.0, 5.85, 16.1, 19.3)]+[(c-.72, c+.72, *z) for c in (2.6, 4.9) for z in ((12., 14.4), (7.1, 9.8))]; ent = [(1.9, 6.4, 0, 5.6)]
    w.face(0, r, G, EV, 0, ST, **Q); stone(w, r, YB, 5.6, EV, o, .45, .66, GN, GJ); stone(w, r, YB, G, 5.6, ent, 1.5, .66, GN, GJ); [glaze(w, *k, 2, -.4, (.75,) if k[2] > 16 else ()) for k in o]; w.box(3.68, 3.92, 16.1, 19.3, -.05, .12, FR, 'flrtb', **K); w.box(0, 18.5, EV-.02, EV+.14, -.3, .07, CO, 'flrtb', **K); w.face(YB, 18.5, ZL, EV, 0, PC, **Q)
    a, b = 1.9, 6.4; d = -1.4; glaze(w, a, a+.55, 0, 2.5, 1, d+.05); door(w, a+.6, a+1.6, .02, 2.5, FR, d, .18); glaze(w, a+1.65, a+2.1, 0, 2.5, 1, d+.05); [door(w, a+2.15+i*1.02, a+3.13+i*1.02, .02, 2.5, FR, d, .18) for i in range(2)]; glaze(w, a+4.2, b, 0, 2.5, 1, d+.05); w.box(a, b, 2.48, 2.6, d-.1, d+.1, FR, 'ftb', **K); glaze(w, a, b, 2.6, 5.6, 4, d+.05, (.62, .74))
    w = edge(s, (L, 39.2), (L, D), 420); w.face(0, D-39.2, 5.6, EV, 0, PC, **Q); w.box(4.6, D-39.2, EV-.02, EV+.14, -.3, .07, CO, 'flrtb', **K)
    # precast block: triple windows in three bays, a ledge, the top floor set back
    X1 = 45.2; w = edge(s, (L, YB), (X1, YB), 440); l = X1-L; e = l/3; o = [(e*(k+.5)+g*1.2-.42, e*(k+.5)+g*1.2+.42, *z) for k in range(3) for g in (-1, 0, 1) for z in ((8.35, 9.8), (12.8, 14.55))]; cut(w, 0, l, 5.6, ZL, o, PC, .1); [glaze(w, *k, 1, -.06) for k in o]
    [w.box(u-.012, u+.012, WT, ZL, 0, .004, PJ, 'f', dens=.1) for u in (e, 2*e)]; [w.box(0, l, z-.012, z+.012, 0, .004, PJ, 'f', dens=.1) for z in (8.1, 10.2, 11.7, 15.1, 16.4)]; w.box(0, l, ZL-.35, ZL, 0, .14, CO, 'flrtb', **K); w.flat(0, l, ZL, YB-YT, .02, CO, True, **K)
    w = edge(s, (L, YT), (X1-1., YT), 460); l = X1-1.-L; e = l/3; o = [(e*(k+.5)+g*1.25-.45, e*(k+.5)+g*1.25+.45, 17.95, 18.65) for k in range(3) for g in (-1, 0, 1)]; cut(w, 0, l, ZL, FL+.5, o, PC, .1); [glaze(w, *k, 1, -.06) for k in o]; w.box(0, l, 19.3, 19.324, 0, .004, PJ, 'f', dens=.1)
    w = edge(s, (X1, YB), (X1, 39.2), 480); l = 39.2-YB; o = [(4.+i*4.6-.45, 4.+i*4.6+.45, *z) for i in range(6) for z in ((8.35, 9.8), (12.8, 14.55))]; cut(w, 0, l, G, ZL, o, PC, .1); [glaze(w, *k, 1, -.06) for k in o]; w.box(0, l, ZL-.35, ZL, 0, .14, CO, 'flrtb', **K); w.flat(0, l, ZL, -1., .02, CO, True, **K)
    w = edge(s, (X1-1., YT), (X1-1., 39.2), 500); w.face(0, 39.2-YT, ZL, FL+.5, 0, PC, **Q); w = edge(s, (X1, 39.2), (L, 39.2), 510); w.face(0, X1-L, 14.5, ZL, 0, PC, **Q); w.face(1., X1-L, ZL, FL+.5, 0, PC, **Q)
    P = [(L, YT), (X1-1., YT), (X1-1., 39.2), (L, 39.2)]; flat_roof(s, P, FL)
    for p, q in zip(P, P[1:]+P[:1]): l = math.dist(p, q); edge(s, p, q).box(0, l, FL+.5, FL+.62, -.3, .05, CO, 'flrtb', **K); edge(s, q, p).face(0, l, FL, FL+.5, .3, CO, **K)
    for y0, y1, z in ((39.2, 54.5, 15.), (54.5, D, 5.6)):
        P = [(L, y0), (X1, y0), (X1, y1), (L, y1)]; flat_roof(s, P, z-.5)
        for i in range(4):
            p, q = P[i], P[(i+1) % 4]; l = math.dist(p, q); w = edge(s, p, q, 520+i*10+int(y0)); w.box(0, l, z, z+.12, -.3, .05, CO, 'flrtb', **K); edge(s, q, p).face(0, l, z-.5, z, .3, CO, **K)
            if i in (1, 2): w.face(0, l, G, z, 0, PC, **Q)
    # the lower stone wing that bends out to the street
    flat_roof(s, LOW, WT-.5); n = len(LOW); at = {0: [(1.35, 4.4), (5.7, 8.7)], 2: [(.3, 2.85)], 4: [(2., 5.7)]}
    for i in range(n-3):
        p, q = LOW[i], LOW[i+1]; w = edge(s, p, q, 600+i*8); l = math.dist(p, q); o = [(u, v, .1, 5.4) for u, v in at.get(i, [])]; stone(w, 0, l, G, WT, o, .6)
        for u, v, lo, hi in o:
            if i == 4: w.face(u, v, lo, 3.4, -.55, SL, **K); [w.box(u, v, z, z+.03, -.55, -.53, CO, 'f', dens=.1) for z in np.arange(.6, 3.3, .5)]; glaze(w, u, v, 3.4, hi, 3, -.5, (.7,)); continue
            if u == 1.35: glaze(w, u, u+.8, lo, 2.5, 1, -.5); door(w, u+.85, u+1.85, lo, 2.5, FR, -.55, .18); door(w, u+1.9, u+2.9, lo, 2.5, FR, -.55, .18); w.box(u, v, 2.46, 2.58, -.6, -.45, FR, 'ftb', **K); glaze(w, u, v, 2.58, hi, 3, -.5, (.62, .74)); continue
            glaze(w, u, v, lo, hi, 3, -.5, (.72, .8))
        w.box(0, l, WT, WT+.12, -.3, .06, CO, 'flrtb', **K); edge(s, q, p).face(0, l, WT-.5, WT, .3, CO, **K)
        if i == 0: w.box(4.75, 5.25, 5.75, 5.95, 0, .2, CO, 'flrtb', **K)


def street(s):
    """News boxes, bike racks and mailbox by the corner, stone bollards at the doors, the planted bank and the hydrant: the later photograph."""
    for i, m in enumerate(('yellow', 'dkgreen', 'dkgreen')): x = .7+i*.62; sl.news(s, x, -2.3, HT(x, -2.5), 0, [m], 1)
    for i in range(4): x = 3.+i*1.05; sl.hoop(s, x, -2.7, HT(x, -2.7), 90, 'steel', .7, .85)
    x, y = 7.6, -2.5; z = HT(x, y); m = 'bauschlib_mailblue'; [sl.slab(s, x+a-.04, x+a+.04, y+b-.04, y+b+.04, z, z+.16, m) for a in (-.22, .22) for b in (-.2, .2)]; sl.slab(s, x-.27, x+.27, y-.25, y+.25, z+.16, z+.95, m, True); n = 8; P = [(math.cos(math.pi*i/n)*.27, math.sin(math.pi*i/n)*.27) for i in range(n+1)]
    for (a, b), (c, d) in zip(P, P[1:]): up(s, [(x+a, y-.25, z+.95+b), (x+c, y-.25, z+.95+d), (x+c, y+.25, z+.95+d), (x+a, y+.25, z+.95+b)], m, dens=.2)
    for y_, g in ((-.25, 1), (.25, -1)): w = edge(s, *(((x-.27, y+y_), (x+.27, y+y_))[::g])); [out(w, [w.pt(.27+a, z+.95+b, 0), w.pt(.27+c, z+.95+d, 0), w.pt(.27, z+.95, 0), w.pt(.27, z+.95, 0)], m, dens=.2) for (a, b), (c, d) in zip(P, P[1:])]
    for x, y in ((11.6, -1.), (15.6, -1.), (L+1.6, 1.4), (L+1.6, 6.9)): z = HT(x, y); lathe(s, (x, y, z), [(.17, 0), (.17, .1), (.13, .14), (.13, .78), (.18, .82), (.18, .95), (0, .97)], CO, 12, .2)
    x, y = 36.5, -2.6; z = HT(x, y); lathe(s, (x, y, z), [(.16, 0), (.16, .06), (.1, .08), (.1, .5), (.14, .52), (.14, .58), (.1, .62)], 'yellow', 10, .2); lathe(s, (x, y, z+.62), [(.1, 0), (.07, .1), (0, .14)], 'white', 10, .2); tube(s, [(x-.17, y, z+.4), (x+.17, y, z+.4)], .05, 'yellow', 6)
    z = HT(33, 5); e = [(29.2, 4.4), (38.4, 4.0), (42.2, 1.9), (43.4, 3.1), (39.6, 6.4), (36., 7.9), (29.2, 7.9)]; prism(s, e, z-.8, z+.45, ST, .12, 'bauschlib_soil')
    for i, (x, y, r, h, k) in enumerate(((30.1, 6., .8, 1.1, 1), (31.7, 6.6, .75, 1., 1), (33.2, 5.6, .7, .8, 0), (34.8, 6.2, .8, 1., 1), (36.6, 5.7, .85, 1.1, 0), (38.2, 5.2, .8, 1., 1), (40.2, 4.2, .8, 1.1, 0), (41.6, 3.2, .6, .8, 1))): sl.bush(s, x, y, z+.4, r, h, sl.GREEN, 4100+i*7, 170, 'flagred' if k else None)
    t = [(34.2, 6.4, z+.4), (34.3, 6.3, z+1.5), (34.1, 6.2, z+2.3)]; tube(s, t, .08, 'bark', 7); q = np.random.default_rng(44)
    for i in range(9):
        a = 2*math.pi*i/9; b = np.array(t[1+(i % 2)]); r = 1.3+.5*q.random(); m = b+np.array([math.cos(a)*r*.55, math.sin(a)*r*.4, .5+.3*q.random()]); c = b+np.array([math.cos(a)*r, math.sin(a)*r*.75, .9+.6*q.random()]); tube(s, [b, m, c], .03, 'bark', 5); [tube(s, [m+(c-m)*f, m+(c-m)*f+np.array([q.uniform(-.5, .5), q.uniform(-.4, .4), q.uniform(.2, .6)])], .012, 'bark', 3) for f in (.2, .6, .95)]


def build(s): front(edge(s, (0, 0), (L, 0), 0), True); front(edge(s, (L, D), (0, D), 30)); broad(s); roofs(s); rear(s); street(s)


PAVE = 0
TINT = {ST: 'b9b1a0', JT: '9d8f7b', FR: '8d9693', RF: '8f9c9b', SK: '7fa79c', CO: 'b5a892', SL: '7d8482', GN: '755c48', GJ: '5a4636', PC: '9b9187', PJ: '7a7269', 'bauschlib_mailblue': '1f3f7a', 'bauschlib_soil': '3f3026'}
PAINT = {ST: ('pale', [1.36, 1.26, 1.1], .85, .45), GN: ('pale', [.82, .6, .44], .8, .7), PC: ('pale', [1.12, 1.01, .92], .85, .45)}
ROUGH = {FR: .45, GN: .55, RF: .5, SK: .2, SL: .55}
SITE = dict(id='osm-way-108280713', also=['osm-way-638349411'], name='Bausch & Lomb Public Library', origin=P0, deg=DEG, base=BASE, build=build, seed=1997,
            solids=[(EV, box(0, L, 0, D)), (ZL, box(L, 45.2, YB, 39.2)), (FL+.5, box(L, 44.2, YT, 39.2)), (15., box(L, 45.2, 39.2, 54.5)), (5.6, box(L, 45.2, 54.5, D)), (WT, LOW)], clear=[box(-2.2, 54, -3.4, D+2)])
