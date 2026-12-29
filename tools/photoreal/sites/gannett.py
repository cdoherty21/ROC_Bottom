"""The Gannett Building, now The Edmond (55 Exchange Boulevard): the newspaper house of 1927, its long wing on Broad Street and the concrete annex to the south.

Outline: OSM (ODbL). Heights: USGS LiDAR counted from the street. The Exchange front is read from Kenneth C. Zirkel's straight-on photograph, the Broad Street
side from Warren LeMay's of April 2024 (both Wikimedia Commons) and from the builder's pictures; bay positions were solved from the perspective and agree to
about 0.3 m. No photo pixels are used. The west and south sides, the annex away from Exchange Boulevard and the roof are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, ring
from downtown import K, fixed, dentils
from midtown import local
from towers import edge
from deco import prism, flags
from civic import Q, box, curve, cells, hood, light
from fitzhugh import flat_roof, shop

P = [(-1299.113, 171.554), (-1304.349, 192.605), (-1410.733, 169.379), (-1403.308, 141.311), (-1355.132, 153.069), (-1351.606, 140.353), (-1298.545, 154.572), (-1302.847, 170.581)]
O = local(P, P[0], P[1]); FL, BL = math.dist(O[0], O[1]), math.dist(O[1], O[2]); BASE = 5.6
MAIN = [O[0], O[1], O[2], O[3], O[4], O[7]]; ANNEX = [O[4], O[5], O[6], O[7]]; AH = 19.8
TOP, WTOP, LEDGE = 24.3, 23.75, 14.66                                  # parapet of 1927, parapet of the wing, the ledge that runs round both
S, T, B, V, G, C, W = 'indiana', 'gannett_trim', 'gannett_bronze', 'gannett_patina', 'granite', 'hconc', 'gannett_sash'
A0, AP, AR, SP = 8.4, 7.15, 2.3, 10.4                                  # Broad Street arches: first centre, pitch, half width, spring
U1, U2 = 52.4, 59.0                                                    # end of the 1927 house, start of the wing
at_house = lambda x0, y0, x1, y1: local([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], P[0], P[1])
HOUSES = [(29.3, at_house(-1318, 165, -1309, 173)), (27.1, at_house(-1355, 168, -1346, 178)), (27.1, at_house(-1337, 169, -1326, 177)), (27.1, at_house(-1400, 146, -1385, 160))]


def blob(w, u, z, ru, rz, h, d=0., mat=T, tilt=0., n=8):
    """A low rounded swelling in the stone, for carving."""
    c, k = math.cos(tilt), math.sin(tilt); R = [(0, 1.), (.62, .78), (.92, .39), (1., 0.)]
    def f(r, e, t): x, y = ru*r*math.cos(t), rz*r*math.sin(t); m = w.u*(x/ru**2*c-y/rz**2*k)+w.z*(x/ru**2*k+y/rz**2*c)+w.n*(max(e, .05)/h); return w.pt(u+x*c-y*k, z+x*k+y*c, d+h*e), m/np.linalg.norm(m)
    for (r0, e0), (r1, e1) in zip(R, R[1:]):
        for i in range(n):
            t0, t1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; q = [f(r0, e0, t0), f(r1, e1, t0), f(r1, e1, t1), f(r0, e0, t1)]
            w.s.quad([a for a, _ in q] if r0 else [q[0][0], q[1][0], q[2][0], q[2][0]], mat, uv=[(np.dot(a-w.o, w.u), a[2]) for a, _ in q], n=[b for _, b in q], dens=.05)


def scrolls(w, a, b, z, r, d, mat, step):
    n = max(1, round((b-a)/step)); e = (b-a)/n
    for i in range(n): c = a+(i+.5)*e; g = 1 if i % 2 else -1; ring(w, c, z, r*.5, r*.8, d+.05, d, mat, n=8); blob(w, c+e*.5*.9, z+g*r*.2, e*.26, r*.42, .05, d, mat, g*.7, 6); blob(w, c, z, r*.3, r*.3, .06, d, mat, 0, 6)


def capend(w, u, prof, right, mat):
    """Closes the end of a moulding that stops at u."""
    for (d0, z0), (d1, z1) in zip(prof, prof[1:]):
        if abs(z1-z0) > 1e-3 and max(d0, d1) > .01: q = [w.pt(u, z0, 0), w.pt(u, z0, d0), w.pt(u, z1, d1), w.pt(u, z1, 0)]; n = np.cross(q[2]-q[0], q[3]-q[1]); w.s.quad(q if np.dot(n, w.u)*(1 if right else -1) > 0 else q[::-1], mat, **K)


EAVE = [(0, 22.85), (.1, 22.9), (.1, 23.38), (.2, 23.42), (.34, 23.56), (.62, 23.62), (.62, 23.86), (.74, 24.02), (.78, 24.18), (.78, TOP), (-.5, TOP+.03), (-.5, 23.3)]
BELT = [(0, LEDGE-.05), (.16, LEDGE), (.28, LEDGE+.1), (.28, LEDGE+.24), (.05, LEDGE+.31)]


def cornice(w, a, b, m0, m1, top=TOP):
    w.extrude(a, b, [(0, 21.78), (.1, 21.84), (.14, 21.95), (.14, 22.03), (0, 22.08)], T, m0, m1, **K); w.extrude(a, b, EAVE, T, m0, m1, **K); dentils(w, a, b, 23.02, 23.34, .24, T, .33, .1)


def sashes(w, c, h, lo, hi, bar, d, near=False):
    """Dark metal casements: two leaves with a cross bar, as on every upper floor."""
    room = (c-h-.8, lo-.8); lit = bool(sc.rng.random() < .2); sh = float(sc.rng.choice([0, 0, 0, .3, .5])); [sc.glass(w, a, b, z, y, d, 0, room, sh if z == bar else 0., lit) for a, b in ((c-h, c), (c, c+h)) for z, y in ((lo, bar), (bar, hi))]
    [w.box(x-t, x+t, lo, hi, d, d+.09, W, 'flr', **K) for x, t in ((c-h+.05, .05), (c, .055), (c+h-.05, .05))]; [w.box(c-h, c+h, z-.045, z+.045, d, d+.07, W, 'ftb', **K) for z in (lo+.045, bar, hi-.045)]


def upper(w, a, b, cs, h, d, plain=()):
    """The two top storeys of 1927: windows between flat piers with small caps, a sunk panel between the storeys."""
    items = sorted([(c, h) for c in cs]); lo, hi = LEDGE+.3, 21.5; x = a; pl = {round(c, 2) for c in plain}
    for c, q in items+[(b+h, h)]: w.face(x, c-q, lo, hi, d, S, **Q); x = c+q
    w.face(a, b, hi, 23.3, d, S, **Q); w.face(a, b, LEDGE, lo, d, S, **Q)
    for c, q in items:
        for u, r in ((c-q, True), (c+q, False)): w.side(u, lo, hi, d-.36, d, S, r, **Q)
        w.flat(c-q, c+q, hi, d-.36, d, S, False, **Q); w.flat(c-q, c+q, lo, d-.36, d, T, True, dz=.03, **Q); sashes(w, c, q, lo, 17.85, 16.62, d-.3); sashes(w, c, q, 19.42, hi, 20.95, d-.3)
        f = d-.01 if round(c, 2) in pl else d-.12; w.box(c-q, c+q, 17.85, 19.42, d-.36, f, S, 'ftb', **Q); w.box(c-q, c+q, 17.95, 18.1, f, f+.05, T, 'ftb', **K); w.box(c-q, c+q, 19.3, 19.42, f, f+.06, T, 'ftb', **K); [w.box(p, r, y, z, f, f+.03, T, k, **K) for p, r, y, z, k in ((c-q+.12, c+q-.12, 18.3, 18.36, 'ftb'), (c-q+.12, c+q-.12, 19.1, 19.16, 'ftb'), (c-q+.12, c-q+.18, 18.36, 19.1, 'flr'), (c+q-.18, c+q-.12, 18.36, 19.1, 'flr'))]


def caps(w, spans, d):
    """Small caps and feet on the flat piers of the top storeys."""
    for a, b in spans: w.box(a, b, 21.05, 21.5, d, d+.05, T, 'flrtb', **K); w.box(a-.03, b+.03, 21.3, 21.5, d+.05, d+.1, T, 'flrtb', **K); w.box(a, b, LEDGE+.3, LEDGE+.75, d, d+.05, T, 'flrt', **K)


def impost(w, a, b, d, m0=0, m1=0):
    w.extrude(a, b, [(0, 10.0), (d+.05, 10.03), (d+.05, 10.1), (0, 10.12)], T, m0, m1, **K); w.extrude(a, b, [(0, 10.32), (d+.08, 10.38), (d+.1, 10.52), (d+.16, 10.56), (d+.16, 10.7), (0, 10.74)], T, m0, m1, **K)
    for u, m, q in ((a, m0, False), (b, m1, True)):
        if not m: capend(w, u, [(0, 10.0), (d+.05, 10.03), (d+.05, 10.1), (0, 10.12)], q, T); capend(w, u, [(0, 10.32), (d+.08, 10.38), (d+.1, 10.52), (d+.16, 10.56), (d+.16, 10.7), (0, 10.74)], q, T)


def foot(w, a, b, d, f='flr', m0=0, m1=0):
    """Granite plinth with the moulded limestone foot on it."""
    w.box(a-m0*(d+.14), b+m1*(d+.14), -1.2, 1.38, d-.05, d+.14, G, f+'t', **K); w.extrude(a, b, [(d+.09, 1.38), (d+.09, 1.78), (d+.05, 1.86), (d+.05, 1.93), (0, 2.0)], T, m0, m1, **K); [capend(w, u, [(d+.09, 1.38), (d+.09, 1.78), (d+.05, 1.86), (d+.05, 1.93), (0, 2.0)], q, T) for u, m, q in ((a, m0, False), (b, m1, True)) if not m]


# ------------------------------------------------------------------ Exchange Boulevard
def metal(w, c, h, door):
    """A front bay: cast bronze from the pavement to the lintel, three lights over a scrolled frieze, two over panels, two at the foot or the doors."""
    d = -.42; a, b = c-h, c+h; lo = .2 if door else 1.55
    for i in range(3): e = 2*h/3; shop(w, a+i*e, a+(i+1)*e, 8.72, 10.48, 1, d-.02, 0, 10.08); w.box(a+i*e-(.06 if i else 0), a+i*e+.1, 8.7, 10.5, d-.1, d+.1, B, 'flr', **K)
    w.box(b-.1, b, 8.7, 10.5, d-.1, d+.1, B, 'fl', **K); w.box(a, b, 10.4, 10.5, d-.1, d+.08, B, 'fb', **K); w.extrude(a, b, [(d, 8.24), (d+.2, 8.3), (d+.2, 8.42), (d+.1, 8.5), (d+.1, 8.72), (d-.06, 8.78)], B, **K)
    for x0, x1 in ((a, a+.22), (b-.22, b)): w.box(x0, x1, lo, 8.24, d-.1, d+.12, B, 'flr', **K); m = (x0+x1)/2; [w.box(m-.05, m+.05, z, z+.1, d+.12, d+.15, B, 'flrt', dens=.3) for z in np.arange(lo+.1, 8.1, .24)]
    x0, x1 = a+.22, b-.22; w.box(x0, x1, 7.42, 8.24, d-.1, d+.04, B, 'fb', **K); [scrolls(w, p, q, 7.85, .27, d+.04, B, .62) for p, q in ((x0+.1, c-.28), (c+.28, x1-.1))]; blob(w, c, 7.85, .2, .28, .1, d+.04, B, 0, 10); dentils(w, x0, x1, 7.42, 7.5, d+.09, B, .16, d+.04)
    for u0, u1 in ((x0, c), (c, x1)):
        shop(w, u0, u1, 5.3, 7.46, 1, d-.02, 0, 6.95); w.box(u0, u1, 5.12, 5.32, d-.1, d+.06, B, 'ftb', **K); m = (u0+u1)/2; w.box(u0, u1, 3.72, 5.12, d-.1, d, B, 'fb', **K)
        for g, k in ((.12, .05), (.34, .09)): [w.box(p, q, y, z, d, d+k, B, 'flrtb', **K) for p, q, y, z in ((u0+g, u1-g, 3.72+g, 3.78+g), (u0+g, u1-g, 5.06-g, 5.12-g), (u0+g, u0+g+.06, 3.78+g, 5.06-g), (u1-g-.06, u1-g, 3.78+g, 5.06-g))]
        ring(w, m, 4.42, .1, .2, d+.08, d, B, n=12); blob(w, m, 4.42, .09, .09, .09, d, B); [blob(w, m+g*.36, 4.42, .1, .16, .05, d, B, 0, 6) for g in (-1, 1)]
        if not door: shop(w, u0, u1, 1.6, 3.76, 1, d-.02, 2, 3.18)
    w.box(c-.09, c+.09, lo if not door else 3.72, 7.42, d-.1, d+.08, B, 'flr', **K); w.box(x0, x1, 1.55, 1.7, d-.1, d+.08, B, 'ft', **K) if not door else None
    w.box(a, b, lo-.02, lo, d-.1, 0, G, 't', **K) if door else None
    if not door: return
    e = d-.22; w.flat(x0, x1, 3.72, e-.1, d-.1, B, False, **K); w.flat(x0, x1, .19, e-.1, d, 'dgranite', True, **K); [w.side(u, .06, 3.72, e-.1, d-.1, B, r, **K) for u, r in ((x0, True), (x1, False))]
    w.box(x0, x1, 2.5, 2.8, e-.1, e+.06, 'gannett_rust', 'ftb', **K); [sc.glass(w, p, q, 2.8, 3.72, e-.06, 0, (x0, .1), 0., True) for p, q in ((x0, c-1.03), (c-1.03, c+1.03), (c+1.03, x1))]
    for u in (c-1.03, c+1.03): w.box(u-.1, u+.1, .06, 3.72, e-.1, e+.08, B, 'flr', **K)
    for p, q in ((x0, c-1.13), (c-.93, c+.93), (c+1.13, x1)):          # crossed bars over the doors
        n = max(1, round((q-p)/.46)); g = (q-p)/n; [tube(w.s, [w.pt(p+(i+k)*g, 2.8, e-.01), w.pt(p+(i+1-k)*g, 3.72, e-.01)], .018, 'gannett_rust', 4) for i in range(n) for k in (0, 1)]
    w.face(x0, x1, .06, 2.8, e-.13, 'black', **K)
    ring(w, c, 3.26, 0.02, .24, e+.1, e, B, n=14); blob(w, c, 3.26, .14, .16, .05, e+.1, B)
    for p, q in ((x0+.04, c-1.15), (c+1.15, x1-.04)): fixed(w, p, q, .2, 2.5, e, 'alum', (x0-.5, .1), 2, True, .07)
    for p, q, k in ((c-.92, c, 1), (c, c+.92, -1)): fixed(w, p+.01, q-.01, .2, 2.48, e, 'alum', (x0-.5, .1), 2, True, .1); w.box(p+.1, q-.1, 1.07, 1.12, e, e+.05, 'gold', 'flrtb', **K); u = c-.13*k; tube(w.s, [w.pt(u, .95, e+.02), w.pt(u, 1.0, e+.09), w.pt(u, 1.45, e+.09), w.pt(u, 1.5, e+.02)], .016, 'black', 5)


def figure(w, u, z, H, g, d, kneel=False, arm=0.):
    """A robed figure in low relief: g = the way it faces."""
    k = H/1.9
    if kneel:
        blob(w, u, z+.62*k, .25*k, .5*k, .17, d, T, -.12*g); blob(w, u+.32*g*k, z+.42*k, .36*k, .13*k, .16, d, T, .25*g); blob(w, u+.55*g*k, z+.2*k, .1*k, .27*k, .13, d, T); blob(w, u-.22*g*k, z+.12*k, .42*k, .12*k, .12, d, T, .1*g); t = z+1.1*k
    else:
        blob(w, u, z+.62*k, .23*k, .66*k, .14, d, T); [blob(w, u+x*k, z+.5*k, .05*k, .5*k, .17, d, T, 0, 6) for x in (-.11, .02, .13)]; blob(w, u, z+1.2*k, .22*k, .32*k, .17, d, T); t = z+1.5*k
    blob(w, u+.03*g*k, t+.16*k, .1*k, .14*k, .16, d, T); blob(w, u+.3*g*k, t-.22*k+arm*.16, .3*k, .065*k, .16, d, T, g*(.35+arm)); blob(w, u-.14*g*k, t-.3*k, .07*k, .26*k, .15, d, T, -.3*g)


def relief(w, c, z, d):
    """Edmond Amateis's group: Truth in an oval, two standing and one kneeling figure on each side."""
    a, b, y = c-3.42, c+3.42, z+2.12; w.box(a, b, z-.1, z, d, d+.13, T, 'flrtb', **K); [w.box(u0, u1, z, y, d, d+.05, T, 'flr', **K) for u0, u1 in ((a, a+.05), (b-.05, b))]; w.box(a, b, y, y+.05, d, d+.05, T, 'flrtb', **K)
    for g in (-1, 1): figure(w, c+g*2.75, z+.02, 1.9, -g, d, True, .15); figure(w, c+g*1.72, z+.02, 1.95, -g, d, False, .1); figure(w, c+g*1.12, z+.02, 1.95, -g, d); blob(w, c+g*2.2, z+1.55, .17, .3, .07, d, T, g*.5); blob(w, c+g*3.2, z+1.2, .1, .55, .06, d, T, g*.1)
    m = z+1.24; R = lambda ru, rz, n=28: [(c+ru*math.cos(2*math.pi*i/n), m+rz*math.sin(2*math.pi*i/n)) for i in range(n+1)]; p, q, r = R(.6, 1.08), R(.7, 1.2), R(.8, 1.31)
    for x0, x1, e0, e1 in ((p, q, .1, .24), (q, r, .24, .16)): [w.s.quad([w.pt(*x0[i+1], d+e0), w.pt(*x0[i], d+e0), w.pt(*x1[i], d+e1), w.pt(*x1[i+1], d+e1)], T, **K) for i in range(28)]
    for i in range(28): w.s.quad([w.pt(*r[i+1], d+.16), w.pt(*r[i], d+.16), w.pt(*r[i], d), w.pt(*r[i+1], d)], T, **K); w.s.quad([w.pt(c, m, d+.1), w.pt(*p[i], d+.1), w.pt(*p[i+1], d+.1), w.pt(*p[i+1], d+.1)], T, **K)
    e = d+.09; [blob(w, c+g*.1, m-.5, .1, .48, .13, e, T) for g in (-1, 1)]; blob(w, c, m+.2, .19, .4, .15, e, T); blob(w, c, m+.72, .1, .14, .15, e, T); [blob(w, c+g*.18, m+.3, .19, .06, .17, e, T, -g*.7) for g in (-1, 1)]; [blob(w, c+g*.37, m-.25, .09, .62, .08, e, T, g*.08) for g in (-1, 1)]


def urns(w, c, z, d):
    """Carved panel with a wreath between two horns of plenty."""
    a, b = c-.78, c+.78; [w.box(p, q, y, t, d, d+.05, T, 'flrtb', **K) for p, q, y, t in ((a, b, z, z+.05), (a, b, z+.96, z+1.01), (a, a+.05, z+.05, z+.96), (b-.05, b, z+.05, z+.96))]; ring(w, c, z+.48, .26, .36, .06, d, T, n=16)
    for g in (-1, 1): blob(w, c+g*.5, z+.36, .09, .26, .09, d, T, -g*.35); blob(w, c+g*.52, z+.66, .17, .07, .1, d, T); [blob(w, c+g*(.4+.12*i), z+.8, .06, .09, .09, d, T, 0, 6) for i in range(3)]


def front(s):
    w = edge(s, O[0], O[1]); L = FL; m = L/2; d = .06; e = .72; bays = [m-5.92, m, m+5.92]; h = 2.0
    for a, b in ((0, e), (L-e, L)): w.face(a, b, 0, 23.3, 0, S, **Q)
    w.side(e, 0, 23.3, 0, d, S, False, **K); w.side(L-e, 0, 23.3, 0, d, S, True, **K)
    x = m-2.96; cells(w, e, x, 0, LEDGE, S, [(bays[0], h, .17, 10.5, 0)], d, .6); cells(w, x, L-e, 0, LEDGE, S, [(c, h, 1.5, 10.5, 0) for c in bays[1:]], d, .6)
    for i, c in enumerate(bays): metal(w, c, h, i == 0)
    foot(w, 0, bays[0]-h, d, 'fr', 0, 0); foot(w, bays[0]+h, bays[1]-h, d); foot(w, bays[1]+h, bays[2]-h, d); foot(w, bays[2]+h, L, d, 'fl', 0, 1); [w.box(c-h, c+h, -1.2, 1.38, 0, d+.14, G, 'ft', **K) for c in bays[1:]]; [w.box(c-h, c+h, 1.38, 1.55, -.5, d+.09, T, 'ft', **K) for c in bays[1:]]
    ps = [(0, bays[0]-h), (bays[0]+h, bays[1]-h), (bays[1]+h, bays[2]-h), (bays[2]+h, L)]; [impost(w, a, b, d, a == 0, b == L) for a, b in ps]
    w.box(e, L-e, 10.74, 10.82, d, d+.04, T, 'flrtb', **K); z = 10.95; [w.box(p, q, y, t, d, d+.045, T, 'flrtb', **K) for p, q, y, t in ((m-7.35, m+7.35, z, z+.05), (m-7.35, m+7.35, z+.78, z+.83), (m-7.35, m-7.3, z+.05, z+.78), (m+7.3, m+7.35, z+.05, z+.78))]
    [w.sign(i, m+x, z+.415, d+.03, q, .5) for i, x, q in (('the', -6.18, 1.75), ('gannett', -2.38, 4.45), ('papers', 3.82, 6.6))]; [urns(w, m+g*9.05, 10.93, d) for g in (-1, 1)]; relief(w, m, 12.02, d); n = 24; f = (L-2*e-.2)/n
    for i in range(n):
        c = e+.1+(i+.5)*f
        if abs(c-m) > .9: blob(w, c, 14.42, .2, .1, .06, d, T, 0, 6); blob(w, c-.12, 14.43, .1, .14, .05, d, T, .6, 6); blob(w, c+.12, 14.43, .1, .14, .05, d, T, -.6, 6); blob(w, c+f/2, 14.42, .09, .05, .05, d, T, 0, 6)
    [w.box(a, b, z, z+.05, d, d+.06, T, 'flrtb', **K) for a, b in ((e, m-.75), (m+.75, L-e)) for z in (14.22, 14.56)]
    cs = [m+(i-2.5)*2.95 for i in range(6)]; upper(w, e, L-e, cs, .98, d); w.extrude(0, L, BELT, T, 0, 1, **K); capend(w, 0, BELT, False, T); caps(w, [(c+.98, c+2.95-.98) for c in cs[:-1]]+[(cs[0]-1.55, cs[0]-.98), (cs[-1]+.98, cs[-1]+1.55)], d); cornice(w, 0, L, 1, 1)
    flags(w, [bays[0]-h-1.05, m-2.96, m+2.96, bays[2]+h+1.05], 4.6)


# ------------------------------------------------------------------ West Broad Street
def arch(w, c, d):
    """One of the six tall arches: an arched window inside a bronze ring, a scrolled band, and a grid of plate glass set in beaded bars."""
    r, e = AR, d-.46; hood(w, curve(c, SP, r+.02), curve(c, SP, r+.2), d+.07, d, T); hood(w, curve(c, SP, r+.62), curve(c, SP, r+.74), d+.05, d, T)
    hood(w, curve(c, SP-.1, 1.22), curve(c, SP, r), e, e-.1, B, False); hood(w, curve(c, SP-.1, 1.1), curve(c, SP-.1, 1.24), e+.07, e, V); light(w, c, SP-.1, 1.12, 1, e, V); hood(w, curve(c, SP, r-.12), curve(c, SP, r), e+.08, e, B)
    blob(w, c, SP+1.72, .07, .24, .07, e, V, 0, 6); blob(w, c, SP+1.68, .24, .07, .07, e, V, 0, 6)
    for g in (-1, 1): shop(w, *sorted((c+g*1.24, c+g*r)), 8.8, SP-.12, 1, e-.06, 0); w.box(c+g*1.17-.07, c+g*1.17+.07, 8.72, SP-.1, e-.1, e+.07, V, 'flr', **K); w.box(*sorted((c+g*1.24, c+g*r)), SP-.14, SP, e-.1, e+.05, B, 'fb', **K)
    shop(w, c-1.1, c+1.1, 8.8, SP-.1, 1, e-.06, 0); [w.box(c+x-.03, c+x+.03, 8.8, SP+1.0, e-.06, e+.02, V, 'flr', **K) for x in (-.48, .48)]; w.box(c-1.1, c+1.1, SP-.14, SP-.06, e-.06, e+.03, V, 'ftb', **K)
    w.extrude(c-r, c+r, [(e, 8.3), (e+.16, 8.36), (e+.16, 8.5), (e+.06, 8.56), (e+.06, 8.76), (e-.08, 8.82)], B, **K); w.box(c-r, c+r, 7.5, 8.3, e-.1, e+.03, V, 'fb', **K); scrolls(w, c-r+.08, c+r-.08, 7.91, .28, e+.03, V, .62); dentils(w, c-r, c+r, 7.42, 7.5, e+.08, V, .14, e)
    xs = [-r, -1.36, 1.36, r]; zs = [1.56, 3.2, 4.8, 6.42, 7.44]; lit = bool(sc.rng.random() < .5)
    for a, b in zip(xs, xs[1:]):
        for z, y in zip(zs, zs[1:]): sc.glass(w, c+a, c+b, z, y, e-.06, 2, (c-r-.5, .8), 0., lit)
    for x in (-r+.07, -1.36, 1.36, r-.07): w.box(c+x-.055, c+x+.055, 1.56, 7.5, e-.06, e+.05, V, 'flr', **K); [w.box(c+x-.028, c+x+.028, z, z+.07, e+.05, e+.075, 'gannett_bead', 'ft', dens=.4) for z in np.arange(1.66, 7.35, .22)]
    for z in zs: w.box(c-r, c+r, z-.05, z+.05, e-.06, e+.04, V, 'ftb', **K)


def side_door(w, c, z, h, H, d, carved=False):
    """A tall narrow door in a moulded stone frame under a small shelf."""
    w.box(c-h, c+h, z, z+H-.62, d-.4, d-.36, B, 'f', **K); fixed(w, c-h, c+h, z+.02, z+H-.62, d-.3, B, (c-h-.4, z), 2, True, .12); w.box(c-h, c+h, z+H-.62, z+H, d-.4, d-.26, B, 'fb', **K); [ring(w, c+g*(h-.25), z+H-.31, .05, .13, d-.22, d-.26, B, n=8) for g in (-1, 1)]; tube(w.s, [w.pt(c+h-.2, z+1.0, d-.26), w.pt(c+h-.2, z+1.4, d-.26)], .02, 'steel', 5); t = z+H+(.95 if carved else .32)
    for a, b in ((c-h-.32, c-h), (c+h, c+h+.32)): w.box(a, b, z-.6, z+H, d, d+.08, T, 'flr', **K)
    w.box(c-h-.32, c+h+.32, z+H, t, d, d+.08, T, 'flrb', **K); w.extrude(c-h-.36, c+h+.36, [(d+.08, t-.02), (d+.2, t+.06), (d+.2, t+.18), (d, t+.22)], T, 0, 0, **K); [capend(w, u, [(d+.08, t-.02), (d+.2, t+.06), (d+.2, t+.18)], r, T) for u, r in ((c-h-.36, False), (c+h+.36, True))]; w.box(c-h, c+h, z-.8, z, d-.4, d+.16, G, 'ft', **K)
    if carved: scrolls(w, c-h+.05, c+h-.05, z+H+.45, .2, d+.08, T, .5)


def wing(w, a, b, cs, m0=0, m1=0, poles=()):
    """The later wing: tall shop windows and square windows sunk in long flat slots, pairs of narrow windows above, a thin cornice."""
    h = 1.95; cells(w, a, b, 0, LEDGE, S, [(c, h, 1.25, 11.6, 0) for c in cs], 0, .14)
    for c in cs:
        cells(w, c-h, c+h, 1.25, 7.6, S, [(c, 1.72, 1.45, 6.4, 0)], -.14, .3); cells(w, c-h, c+h, 7.6, 11.6, S, [(c, 1.72, 8.95, 11.4, 0)], -.14, .3)
        shop(w, c-1.72, c+1.72, 1.45, 6.4, 3, -.36, 2, 4.9); w.box(c-1.72, c+1.72, 3.15, 3.23, -.36, -.28, 'black', 'ftb', **K); shop(w, c-1.72, c+1.72, 8.95, 11.4, 3, -.36, 0); [w.box(p, q, 1.25, 6.62, -.14, -.05, 'dgranite', 'flrt', **K) for p, q in ((c-h, c-1.72), (c+1.72, c+h))]; w.box(c-1.72, c+1.72, 6.4, 6.62, -.14, -.05, 'dgranite', 'ftb', **K); w.box(c-1.72, c+1.72, 8.78, 8.95, -.14, -.04, T, 'flrtb', **K)
    ws = sorted(c+g*1.15 for c in cs for g in (-1, 1))
    for z, y, lo, hi, bar in ((LEDGE, 18.6, 14.98, 17.85, 16.6), (18.6, 22.9, 19.42, 21.5, 20.9)): cells(w, a, b, z, y, S, [(c, .86, lo, hi, 0) for c in ws], 0, .3); [sashes(w, c, .86, lo, hi, bar, -.24) for c in ws]; [w.box(c-.92, c+.92, lo-.12, lo, 0, .06, T, 'flrtb', **K) for c in ws]
    w.extrude(a, b, BELT, T, m0, m1, **K); top = [(0, 22.0), (.07, 22.05), (.07, 22.2), (0, 22.25)]; w.extrude(a, b, top, T, m0, m1, **K); w.extrude(a, b, [(0, 22.86), (.1, 22.95), (.22, 23.1), (.42, 23.2), (.42, 23.45), (.48, 23.6), (.48, WTOP), (-.45, WTOP+.03), (-.45, 22.9)], T, m0, m1, **K)
    for u, m, q in ((a, m0, False), (b, m1, True)):
        if not m: capend(w, u, BELT, q, T); capend(w, u, [(.1, 22.95), (.22, 23.1), (.42, 23.2), (.42, 23.45), (.48, 23.6), (.48, WTOP)], q, T)
    w.box(a, b, -1.4, 1.1, -.05, .1, G, 'flrt', **K); [w.box(c-h, c+h, 1.1, 1.25, -.14, .06, 'dgranite', 'ft', **K) for c in cs]; flags(w, poles, 4.6) if poles else None


def broad(s):
    w = edge(s, O[1], O[2], 30); d = .06; e = .72; cs = [A0+AP*i for i in range(6)]; m = 4.7; n = 48.0; k = U1-.7
    w.face(0, e, 0, 23.3, 0, S, **Q); w.face(k, U1, 0, 23.3, 0, S, **Q); w.side(e, 0, 23.3, 0, d, S, False, **K); w.side(k, 0, 23.3, 0, d, S, True, **K); w.side(U1, -1, 23.4, -.35, 0, S, True, **Q)
    cells(w, e, m, 0, LEDGE, S, [(2.75, .95, .8, 3.95, 0)], d, .4); side_door(w, 2.75, .8, .95, 3.15, d); cells(w, m, n, 0, LEDGE, S, [(c, AR, 1.5, SP, 1) for c in cs], d, .6); cells(w, n, k, 0, LEDGE, S, [(50.1, .82, .66, 3.55, 0)], d, .4); side_door(w, 50.1, .66, .82, 2.89, d, True)
    for c in cs: arch(w, c, d); w.box(c-AR, c+AR, 1.38, 1.52, -.5, d+.09, T, 'ft', **K)
    xs = [0]+[v for c in cs for v in (c-AR, c+AR)]+[U1]; [impost(w, a, b, d, a == 0) for a, b in zip(xs[::2], xs[1::2])]
    foot(w, 0, 1.48, d, 'fr', 1); foot(w, 4.02, cs[0]-AR, d); [foot(w, a+AR, b-AR, d) for a, b in zip(cs, cs[1:])]; foot(w, cs[-1]+AR, 48.96, d); foot(w, 51.24, U1, d); [w.box(c-AR, c+AR, -1.2, 1.38, 0, d+.14, G, 'ft', **K) for c in cs]
    pr = [c+.25+g*1.5 for c in cs for g in (-1, 1)]; up = [3.25]+pr+[49.0]; upper(w, e, k, up, .92, d, plain=(3.25, 49.0)); caps(w, [q for c in cs for q in ((c+.25-.58, c+.25+.58), (c+.25-2.95, c+.25-2.42), (c+.25+2.42, c+.25+2.95))], d); w.extrude(0, U1, BELT, T, 1, 0, **K); capend(w, U1, BELT, True, T); cornice(w, 0, U1, 1, 0); capend(w, U1, EAVE[:10], True, T)
    flags(w, [(a+b)/2 for a, b in zip(cs, cs[1:])]+[cs[-1]+AR+.95], 4.6)
    # the narrow link with the newspaper's second door
    v = Wall(s, w.pt(0, 0, -.3), w.u, w.uo); a, b = U1, U2; c = 55.7; cells(v, a, b, 0, 7.6, S, [(c, .95, .62, 3.35, 0)], 0, 1.3, 'dgranite'); v.box(c-.95, c+.95, .62, 3.35, -1.32, -1.3, B, 'f', **K); fixed(v, c-.9, c+.9, .64, 3.3, -1.2, B, (c-1.4, .5), 2, True, .12); [v.box(p, q, y, z, 0, .06, 'dgranite', f, **K) for p, q, y, z, f in ((c-1.2, c-.95, -.2, 3.35, 'flr'), (c+.95, c+1.2, -.2, 3.35, 'flr'), (c-1.2, c+1.2, 3.35, 3.65, 'flrtb'))]
    v.box(a, c-1.2, -1.2, 1.2, -.05, .07, 'dgranite', 'frt', **K); v.box(c+1.2, b, -1.2, 1.2, -.05, .07, 'dgranite', 'flt', **K); v.box(c-1.2, c+1.2, -1.2, .62, -.2, .07, 'dgranite', 'ft', **K); v.sign('newspapers', c+.05, 5.15, .05, 4.9, 1.3); v.box(a+.55, b-.55, 4.3, 4.36, 0, .06, T, 'flrtb', **K); j = round((b-a-1.1)/.17); g = (b-a-1.1)/j; [v.box(a+.55+(i+.15)*g, a+.55+(i+.85)*g, 4.0, 4.3, 0, .05, T, 'flrtb', dens=.12) for i in range(j)]
    cells(v, a, b, 7.6, LEDGE, S, [(q, .5, 8.9, 11.45, 0) for q in (54.2, 57.2)], 0, .3); [shop(v, q-.5, q+.5, 8.9, 11.45, 1, -.24, 0) for q in (54.2, 57.2)]; [v.box(q+x*.6-.08, q+x*.6+.08, 8.75, 11.6, 0, .04, T, 'flrtb', **K) for q in (54.2, 57.2) for x in (-1, 1)]
    for z, y, lo, hi, bar in ((LEDGE, 18.6, 14.98, 17.85, 16.6), (18.6, 22.9, 19.42, 21.5, 20.9)): cells(v, a, b, z, y, S, [(55.2, .84, lo, hi, 0)], 0, .3); sashes(v, 55.2, .84, lo, hi, bar, -.24)
    v.extrude(a, b, BELT, T, 0, 0, **K); v.extrude(a, b, [(0, 22.0), (.07, 22.05), (.07, 22.2), (0, 22.25)], T, **K); v.extrude(a, b, [(0, 22.86), (.1, 22.95), (.22, 23.1), (.42, 23.2), (.42, 23.45), (.48, 23.6), (.48, WTOP), (-.45, WTOP+.03), (-.45, 22.9)], T, **K); w.side(U2, -1, WTOP, -.35, 0, S, False, **Q)
    f = [U2+4.35+6.72*i for i in range(7)]; wing(w, U2, BL, f, 0, 1, poles=[(f[0]+f[1])/2, (f[1]+f[2])/2, (f[2]+f[3])/2])


# ------------------------------------------------------------------ the empty sign frame on the corner
def frame(s):
    """The steel frame that carried the newspaper's upright sign. It has been empty since the paper left."""
    o = np.array([*O[1], 0.]); f, n = edge(s, O[0], O[1]), edge(s, O[1], O[2]); q = f.n+n.n; q /= np.linalg.norm(q); w = Wall(s, o+q*.75, q); X = 'gannett_steel'; a, b, z0, z1, t = 0, 1.35, 7.2, 18.3, .2     # u runs away from the corner
    bk = Wall(s, w.pt(b, 0), -w.u); L = b
    for v in (w, bk):
        v.box(0, .14, z0, z1, -t, t, X, 'flr', **K); v.box(L-.14, L, z0, z1, -t, t, X, 'fl', **K); n_ = 9; h = (z1-z0)/n_
        for i in range(n_): z = z0+i*h; v.box(.14, L-.14, z-.04, z+.04, -.04, .04, 'rustmetal', 'ftb', **K); tube(s, [v.pt(.14 if i % 2 else L-.14, z, .06), v.pt(L-.14 if i % 2 else .14, z+h, .06)], .025, 'rustmetal', 4)
        v.box(-.12, L+.06, z1, z1+.6, -t-.06, t+.06, X, 'flrtb', **K); v.box(-.05, L, z0-.62, z0, -t-.04, t+.04, X, 'flrtb', **K)
    for z in (z1+.2, z0-.4): [tube(s, [w.pt(-.95, z+g, 0), w.pt(-.05, z+g, 0)], .06, X, 5) for g in (0, .25)]
    tube(s, [w.pt(-.8, z0-1.9, 0), w.pt(.75, z0-.6, 0)], .07, X, 5)


# ------------------------------------------------------------------ the annex and the unseen sides
def joints(w, a, b, zs, us, z0, z1): [w.box(a, b, z-.02, z+.02, 0, .006, 'dconc', 'f', dens=.4) for z in zs]; [w.box(u-.02, u+.02, z0, z1, 0, .008, 'dconc', 'f', dens=.4) for u in us]


def ribbon(w, a, b, n, z0, z1, d, mat='black', kind=0):
    e = (b-a)/n; [sc.glass(w, a+i*e, a+(i+1)*e, z0, z1, d, kind, (a-.5, z0-.8), 0., None) for i in range(n)]; [w.box(a+i*e-.04, a+i*e+.04, z0, z1, d, d+.08, mat, 'flr', **K) for i in range(n+1)]; [w.box(a, b, z-.04, z+.04, d, d+.07, mat, 'ftb', **K) for z in (z0+.04, z1-.04)]


def grille(w, a, b, z0, z1, d):
    w.face(a, b, z0, z1, d, 'black', **K); n = round((b-a)/.24); [w.box(a+(i+.3)*(b-a)/n, a+(i+.7)*(b-a)/n, z0, z1, d, d+.07, 'gannett_sash', 'flr', dens=.25) for i in range(n)]


def annex(s):
    w = edge(s, O[6], O[7], 300); L = math.dist(O[6], O[7]); a, b = 6.7, 12.8; c, h = (a+b)/2, (b-a)/2
    cells(w, 0, L, 0, 10.4, C, [(c, h, .09, 10.35, 0)], 0, .5); cells(w, 0, L, 10.4, 13.6, C, [(a+.52+i*1.265, .42, 10.75, 12.85, 0) for i in range(5)], 0, .5); cells(w, 0, L, 13.6, 18.0, C, [(c, h, 14.75, 17.05, 0)], 0, .5); w.face(0, L, 18.0, AH, 0, C, **Q)
    [fixed(w, a+.1+i*1.265, a+.94+i*1.265, 10.75, 12.85, -.38, 'black', (a, 10)) for i in range(5)]; ribbon(w, a, b, 6, 14.75, 17.05, -.42); ribbon(w, a, b, 5, 6.2, 8.4, -.42); grille(w, a, b, 8.4, 10.35, -.42); grille(w, a, b, 4.25, 6.2, -.42)
    v = 6.; w.flat(a, b, 4.25, -v, -.35, 'dark', False, dens=.2); w.flat(a, b, .1, -v, 0, 'asphalt', True, dens=.2); w.face(a, b, -1.2, .1, 0, 'concrete', **K); [w.side(u, 0, 4.25, -v, -.5, 'dconc', r, dens=.2) for u, r in ((a, True), (b, False))]; w.face(a, b, 0, 4.25, -v, 'dark', dens=.2)      # the way in for cars, behind an iron gate
    [w.box(u-.014, u+.014, .1, 1.85, -.75, -.72, 'black', 'flr', dens=.4) for u in np.arange(a+.1, b, .15)]; [w.box(a, b, z, z+.06, -.76, -.71, 'black', 'ftb', **K) for z in (.12, 1.7)]
    joints(w, 0, L, (4.2, 13.7, 17.6), (3.3, 6.0), .8, 17.6); w.box(0, 6.0, 13.75, 17.55, 0, .12, C, 'flrtb', **Q); w.box(13.6, L, .8, 10.4, 0, .1, C, 'flrtb', **Q); w.box(0, 5.4, .8, 10.4, 0, .1, C, 'flrtb', **Q); w.box(0, a, -1.2, .8, -.05, .14, G, 'flrt', **K); w.box(b, L, -1.2, .8, -.05, .14, G, 'flrt', **K)
    so = edge(s, O[5], O[6], 340); M = math.dist(O[5], O[6]); n = 7; e = M/n; cs = [(i+.5)*e for i in range(n)]
    for z, y, lo, hi in ((0, 5.2, 1.6, 4.2), (5.2, 10.4, 6.4, 8.9), (10.4, 13.7, 10.9, 12.8), (13.7, AH, 14.75, 17.05)): cells(so, 0, M, z, y, C, [(q, 2.6, lo, hi, 0) for q in cs], 0, .4); [ribbon(so, q-2.6, q+2.6, 4, lo, hi, -.34) for q in cs]
    joints(so, 0, M, (5.2, 10.4, 13.7, 17.6), [i*e for i in range(1, n)], .8, AH-.6); so.box(0, M, -1.2, .8, -.05, .12, G, 'flrt', **K); we = edge(s, O[4], O[5], 400); we.face(0, math.dist(O[4], O[5]), -1.2, AH, 0, C, dens=.2); joints(we, 0, math.dist(O[4], O[5]), (5.2, 10.4, 13.7, 17.6), (4.4, 8.8), 0, AH)
    [q.extrude(0, l, [(0, AH-.02), (.05, AH), (.05, AH+.14), (-.4, AH+.16), (-.4, AH-.5)], 'steel', 0, 0, **K) for q, l in ((w, L), (so, M), (we, math.dist(O[4], O[5])))]; flat_roof(s, ANNEX, AH-.35)


def backs(s):
    """What no photograph shows: the 1927 house above and beside the annex, the west end and the south side."""
    r = edge(s, O[7], O[0], 500); l = math.dist(O[7], O[0]); r.face(0, l, -1.2, 23.3, 0, S, **Q); r.box(0, l+.2, -1.2, 1.38, -.05, .2, G, 'frt', **K); impost(r, 0, l, .06, 0, 1); r.extrude(0, l, BELT, T, 0, 0, **K); r.extrude(0, l, EAVE, T, 0, 1, **K); dentils(r, 0, l, 23.02, 23.34, .24, T, .33, .1)
    hi = edge(s, O[4], O[7], 520); n = math.dist(O[4], O[7]); hi.face(0, n, AH-.5, 23.4, 0, 'nbrick', dens=.25); hi.box(0, n, 23.4, 23.65, -.45, .05, T, 'ftb', **K)
    L = math.dist(O[2], O[3]); wing(edge(s, O[2], O[3], 560), 0, L, [L/2+(i-1.5)*6.72 for i in range(4)], 1, 0)
    w = edge(s, O[3], O[4], 600); L = math.dist(O[3], O[4]); k = 14; e = L/k; cs = [(i+.5)*e for i in range(k)]
    for z, y, lo, hi_ in ((0, 5.2, 1.5, 3.9), (5.2, 9.9, 6.4, 8.8), (9.9, 14.4, 11.0, 13.3), (14.4, 18.8, 15.2, 17.6), (18.8, 23.4, 19.5, 21.6)):
        cells(w, 0, L, z, y, 'nbrick', [(c, .95, lo, hi_, 0) for c in cs], 0, .22); [sashes(w, c, .95, lo, hi_, lo+(hi_-lo)*.62, -.18) for c in cs]; [w.box(c-1.02, c+1.02, lo-.13, lo, 0, .06, T, 'flrtb', **Q) for c in cs]
    w.box(0, L, -1.4, .7, -.05, .08, 'concrete', 'ft', **Q); w.box(0, L, 23.4, 23.65, -.45, .05, T, 'ftb', **K)


def roof(s):
    flat_roof(s, MAIN, 23.25)
    for i, (h, p) in enumerate(HOUSES):
        p = p if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) > 0 else p[::-1]; m = 'nbrick' if i == 0 else C; prism(s, p, 23.2, h, m, .15, 'roof')
        for a, b in zip(p, p[1:]+p[:1]):
            w = edge(s, a, b); l = math.dist(a, b); w.box(0, l, h-.02, h+.16, -.25, .05, T, 'flrtb', **Q)
            if i == 0: w.box(l/2-.7, l/2+.7, 26.5, 27.9, 0, .03, W, 'flrtb', **K); sc.glass(w, l/2-.62, l/2+.62, 26.58, 27.82, .035, 0, (0, 25), 0., False)
    w = edge(s, O[1], O[2], 30)                                        # cooling units, and the rail round the roof deck
    for u in (13., 18., 23.): q = Wall(s, w.pt(u, 0, -9.), w.u); q.box(0, 3.6, 23.6, 25.5, -2.2, 0, 'steel', 'flrt', **Q); Wall(s, w.pt(u+3.6, 0, -11.2), -w.u).face(0, 3.6, 23.6, 25.5, 0, 'steel', **Q)
    n = 24; e = (BL-U1-1)/n; [tube(s, [w.pt(U1+.5+i*e, 23.3, -.9), w.pt(U1+.5+i*e, 24.85, -.9)], .025, 'steel', 4) for i in range(n+1)]; [tube(s, [w.pt(U1+.5, z, -.9), w.pt(BL-.5, z, -.9)], .025, 'steel', 4) for z in (24.3, 24.85)]


def gannett(s): front(s); broad(s); frame(s); annex(s); backs(s); roof(s)


TINT = dict(gannett_trim='b0a48e', gannett_bronze='3b3a37', gannett_patina='6b6858', gannett_bead='b9b39d', gannett_sash='2b2a2b', gannett_rust='5d3a2c', gannett_steel='a9adaf')
PAINT = {'gannett_trim': ('pale', [1.36, 1.28, 1.12], .86, 1)}
SITE = dict(id='osm-way-108352061', name='The Edmond (Gannett Building)', origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=BASE, build=gannett, seed=1927,
            solids=[(24.2, MAIN), (AH, ANNEX)]+[(h, p if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) > 0 else p[::-1]) for h, p in HOUSES])
