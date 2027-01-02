"""Shared parts for small-town buildings (Fairport village): clapboards, brick walls with cut openings, sash windows, shopfronts, awnings, hipped roofs.
Paint names are passed in, because every building brings its own colours (sites/<key>.py)."""
import math
import numpy as np
import scene as sc
import terrain
from scene import tube
from downtown import K
from towers import edge
from civic import Q
from fitzhugh import up


def frame_of(p0, p1):
    d = math.atan2(p1[1]-p0[1], p1[0]-p0[0]); c, s = math.cos(d), math.sin(d)
    return math.degrees(d), lambda x, y: (p0[0]+x*c-y*s, p0[1]+x*s+y*c)


def walk(place, base): return lambda x, y: terrain.height(*place(x, y))+.28-base          # sidewalk level in the building's own heights


def cut(w, a, b, z0, z1, ops, mat, dep=.2, d=0., side=None, k=None):
    """A wall with rectangular openings (left, right, low, high), each with its reveals."""
    k = k or Q; X = sorted({a, b, *[v for o in ops for v in o[:2] if a < v < b]})
    for u, v in zip(X, X[1:]):
        z = z0
        for lo, hi in sorted((o[2], o[3]) for o in ops if o[0] <= u+1e-6 and o[1] >= v-1e-6):
            if lo > z: w.face(u, v, z, lo, d, mat, **k)
            z = max(z, hi)
        if z < z1: w.face(u, v, z, z1, d, mat, **k)
    m = side or mat
    for l, r, lo, hi in (o[:4] for o in ops): w.side(l, lo, hi, d-dep, d, m, True, **K); w.side(r, lo, hi, d-dep, d, m, False, **K); w.flat(l, r, lo, d-dep, d, m, True, dz=.02, **K); w.flat(l, r, hi, d-dep, d, m, False, **K)


def clap(w, a, b, z0, z1, mat, shade, ops=(), d=0., h=.14, top=None, tight=False):
    """Clapboards with a dark line under each. top(z) = (left, right) for a gable. tight closes the slit under every board, which showed the sky from below;
    it is a choice because thousands of baked homes use the open one. Hand-made buildings should import `boards`."""
    for i in range(math.ceil((z1-z0)/h-1e-6)):
        z, y = z0+i*h, min(z1, z0+(i+1)*h); l, r = (a, b) if top is None else top(y); u = l
        if r-l < .05: break
        for p, q in sorted((o[0], o[1]) for o in ops if o[2] < (z+y)/2 < o[3])+[(r, r)]:
            if p-u > .01: w.s.quad([w.pt(u, z, d+.016), w.pt(p, z, d+.016), w.pt(p, y, d), w.pt(u, y, d)], mat, uv=[(u, z), (p, z), (p, y), (u, y)], **Q); w.s.quad([w.pt(u, z-.014, d-.001), w.pt(p, z-.014, d-.001), w.pt(p, z+.01, d+.018), w.pt(u, z+.01, d+.018)], shade, dens=.3) if tight else w.face(u, p, z, z+.01, d+.018, shade, dens=.3)
            u = max(u, q)


def boards(*a, **k): return clap(*a, tight=True, **k)


def sash(w, c, h, lo, hi, trim, d=0., dep=.11, case=.11, rows=2, cols=1, sill=None):
    """Double-hung window; case > 0 puts a casing on the wall (clapboard), 0 leaves it in the opening (brick)."""
    e = d-dep+.09; sc.sash(w, c-h, c+h, lo, hi, e, (c-h-.8, lo-.9), True, float(sc.rng.choice([0, .2, .35, .5])), None, .06, trim); m = (lo+hi)/2
    for i in range(1, cols): x = c-h+2*h*i/cols; w.face(x-.012, x+.012, lo+.08, hi-.05, e-.012, trim, dens=.2)
    for i in range(1, rows):
        z = lo+(hi-lo)*i/rows
        if abs(z-m) > .1: w.face(c-h+.06, c+h-.06, z-.011, z+.011, e-.012, trim, dens=.2)
    if case:
        t = case
        for q in ((c-h-t, c-h, lo-t, hi+t), (c+h, c+h+t, lo-t, hi+t), (c-h, c+h, hi, hi+t), (c-h, c+h, lo-t, lo)): w.box(*q, d-.02, d+.045, trim, 'flrtb', **K)
    if sill: w.box(c-h-.08, c+h+.08, lo-.12, lo, d-.05, d+.06, sill, 'flrtb', **K)


def pane(w, l, r, lo, hi, trim, d=-.12, fr=.06, n=1, kind=2, lit=None):
    """Shop glass in n lights."""
    e = (r-l)/n; [sc.sash(w, l+i*e, l+(i+1)*e, lo, hi, d, (l-1, lo-.6), False, 0., (sc.rng.random() < .7) if lit is None else lit, fr, trim, kind) for i in range(n)]


def door(w, l, r, lo, hi, leaf, d=-.12, glass=.45):
    """Panelled door with a glazed upper part; glass = where the glass starts, as a share of the height."""
    g = lo+(hi-lo)*glass; w.box(l, r, lo, g, d-.05, d, leaf, 'ft', **K); sc.sash(w, l, r, g, hi, d, (l-1, lo-.1), False, 0., .5, .11, leaf, 0); w.box(l+.12, r-.12, lo+.15, g-.12, d, d+.015, leaf, 'flrtb', dens=.2); w.box(r-.13, r-.08, lo+.98, lo+1.02, d, d+.07, 'steel', 'flrtb', dens=.2)


def awning(w, a, b, z0, z1, out, mats, val=.22, step=None, ends=True):
    """Sloping shop awning from z1 at the wall down to z0, with a valance. Two paints make stripes of the given width."""
    n = max(1, round((b-a)/step)) if step else 1; s = w.s
    for i in range(n):
        l, r = a+(b-a)*i/n, a+(b-a)*(i+1)/n; m = mats[i % len(mats)]; q = [w.pt(l, z0, out), w.pt(r, z0, out), w.pt(r, z1, .02), w.pt(l, z1, .02)]; up(s, q, m, dens=.12); s.quad([w.pt(l, z1-.03, .02), w.pt(r, z1-.03, .02), w.pt(r, z0-.02, out-.01), w.pt(l, z0-.02, out-.01)], m, dens=.2)
        w.face(l, r, z0-val, z0, out, m, **K); s.quad([w.pt(r, z0-val, out-.01), w.pt(l, z0-val, out-.01), w.pt(l, z0, out-.01), w.pt(r, z0, out-.01)], m, dens=.2)
    if ends:
        for u, f in ((a, 1), (b, -1)): q = [w.pt(u, z0-val, out), w.pt(u, z0-val, .02), w.pt(u, z1, .02), w.pt(u, z0, out)]; [s.quad(k, mats[0], dens=.15) for k in (q, q[::-1])]


def hip(s, box4, z, top, ridge, mat, fascia, over=0., under=None, seam=.0):
    """Hipped roof over a rectangle (x0, x1, y0, y1): ridge = 'x' or 'y' along the longer side. Fascia board and soffit included."""
    x0, x1, y0, y1 = box4; x0, x1, y0, y1 = x0-over, x1+over, y0-over, y1+over; h = min(x1-x0, y1-y0)/2; a, b = ((x0+h, (y0+y1)/2), (x1-h, (y0+y1)/2)) if ridge == 'x' else (((x0+x1)/2, y0+h), ((x0+x1)/2, y1-h)); C = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; R = [a, b, b, a] if ridge == 'x' else [a, a, b, b]
    for i in range(4):
        p, q = C[i], C[(i+1) % 4]; r, t = R[i], R[(i+1) % 4]; L = math.dist(p, q); sl = math.hypot(h, top-z); o = lambda v: (v[0]-p[0])*(q[0]-p[0])/L+(v[1]-p[1])*(q[1]-p[1])/L; s.quad([(*p, z), (*q, z), (*t, top), (*r, top)], mat, uv=[(0, 0), (L, 0), (o(t), sl), (o(r), sl)], dens=.08); w = edge(s, p, q); w.face(0, L, z-.16, z, 0, fascia, **K)
    if under: s.quad([(x0, y0, z-.16), (x0, y1, z-.16), (x1, y1, z-.16), (x1, y0, z-.16)], under, dens=.2)
    return C


def arched(w, a, b, z0, z1, ops, mat, dep=.4, n=14, moulding=None):
    """A wall with tall round-headed openings (centre, half width, low, height where the curve starts), with their reveals."""
    X = [a]+[v for c, r, *_ in ops for v in (c-r, c+r)]+[b]
    for i in range(0, len(X), 2): w.face(X[i], X[i+1], z0, z1, 0, mat, **Q)
    for c, r, lo, sp in ops:
        top = sp+r; w.face(c-r, c+r, z0, lo, 0, mat, **Q); w.face(c-r, c+r, top, z1, 0, mat, **Q); P = [(c-r*math.cos(math.pi*i/n), sp+r*math.sin(math.pi*i/n)) for i in range(n+1)]
        for (u0, y0), (u1, y1) in zip(P, P[1:]): w.s.quad([w.pt(u0, y0, 0), w.pt(u1, y1, 0), w.pt(u1, top, 0), w.pt(u0, top, 0)], mat, uv=[(u0, y0), (u1, y1), (u1, top), (u0, top)], **K); w.s.quad([w.pt(u0, y0, -dep), w.pt(u1, y1, -dep), w.pt(u1, y1, 0), w.pt(u0, y0, 0)], mat, dens=.12)
        w.side(c-r, lo, sp, -dep, 0, mat, True, **K); w.side(c+r, lo, sp, -dep, 0, mat, False, **K); w.flat(c-r, c+r, lo, -dep, 0, mat, True, dz=.02, **K)
        if moulding: sc.ring(w, c, sp, r+.02, r+.24, .09, 0, moulding, 0, math.pi, n+4); [w.box(c+g*(r+.13)-.11, c+g*(r+.13)+.11, lo, sp, 0, .09, moulding, 'flr', **K) for g in (-1, 1)]


def lights(w, l, r, lo, hi, d, frame, bar=None, n=3, split=.7, room=1., t=.07):
    """Modern metal window: n lights side by side, a cross bar at the given share of the height; bar = colour of the posts between the lights."""
    bar = bar or frame; e = (r-l)/n; m = lo+(hi-lo)*split if split else None
    for i in range(n):
        for a, b in ([(lo, m), (m, hi)] if m else [(lo, hi)]): sc.glass(w, l+i*e, l+(i+1)*e, a, b, d-.06, 0, (l-room, lo-.9), None, None)
        if i: w.box(l+i*e-t*.8, l+i*e+t*.8, lo, hi, d-.08, d+.03, bar, 'flr', dens=.12)
    w.box(l, l+t, lo, hi, d-.08, d, frame, 'fr', dens=.12); w.box(r-t, r, lo, hi, d-.08, d, frame, 'fl', dens=.12); w.box(l, r, hi-t, hi, d-.08, d, frame, 'fb', dens=.12); w.box(l, r, lo, lo+t, d-.08, d, frame, 'ft', dens=.12)
    if m: w.box(l, r, m-t*.5, m+t*.5, d-.08, d-.005, frame, 'ftb', dens=.12)


def framed(w, a, b, lo, hi, trim, n=1, d=0., kind=0, t=.1):
    """Glazed opening with a flat casing round it."""
    pane(w, a, b, lo, hi, trim, d-.06, .06, n, kind, None)
    for q in ((a-t, a, lo-t, hi+t), (b, b+t, lo-t, hi+t), (a, b, hi, hi+t), (a, b, lo-t, lo)): w.box(*q, d-.07, d+.045, trim, 'flrtb', **K)


def wgable(w, u0, u1, front, back, ev, zr, roof, trim, over=.35):
    """Pitched roof whose gable looks along the wall's outward direction; front and back are distances from the wall plane."""
    s = w.s; c = (u0+u1)/2; k = (zr-ev)/(c-u0); f = front+over; l = math.hypot(c-u0+over, zr-ev)
    for g, e in ((-1, u0-over), (1, u1+over)):
        lo = ev-k*over; q = [w.pt(e, lo, f), w.pt(c, zr, f), w.pt(c, zr, back), w.pt(e, lo, back)]; up(s, q, roof, uv=[(0, 0), (0, l), (f-back, l), (f-back, 0)] if np.cross(q[1]-q[0], q[3]-q[0])[2] > 0 else [(0, l), (0, 0), (f-back, 0), (f-back, l)], dens=.07)
        v = [a-np.array([0, 0, .2]) for a in q]; n = np.cross(v[1]-v[0], v[3]-v[0])[2]; s.quad(v if n < 0 else [v[1], v[0], v[3], v[2]], trim, dens=.1)
        for m, d in ((trim, f), (trim, f-.12)): b = [w.pt(e, lo-.24, d), w.pt(c, zr-.24, d), w.pt(c, zr+.02, d), w.pt(e, lo+.02, d)]; b = b if g < 0 else [b[1], b[0], b[3], b[2]]; s.quad(b if d == f else [b[1], b[0], b[3], b[2]], m, **K)
        a_, b_ = (e, back) if g < 0 else (e, f), (e, f) if g < 0 else (e, back); x = edge(s, tuple(w.pt(a_[0], 0, a_[1])[:2]), tuple(w.pt(b_[0], 0, b_[1])[:2])); x.box(0, f-back, lo-.24, lo+.02, -.1, .04, trim, 'ftb', dens=.1)


def gfront(w, u0, u1, z0, zs, ev, zr, low, high, brick, board, line, trim, h=.17, step=None):
    """Gable wall: brick up to zs, a white band, boards above. low and high = openings (left, right, low, high, lights)."""
    c = (u0+u1)/2; k = lambda y: (c-u0)*(y-ev)/(zr-ev)
    if low is not None: cut(w, u0, u1, z0, zs, [o[:4] for o in low], brick, .12); [framed(w, *o[:4], trim, o[4], -.02, 2) for o in low]
    w.box(u0, u1, zs, zs+.24, 0, .06, trim, 'flrtb', **K); H = [o[:4] for o in high]; clap(w, u0, u1, zs+.24, ev, board, line, H, 0, h); clap(w, u0, u1, ev, zr-.05, board, line, H, 0, h, lambda y: (u0+k(y), u1-k(y))); [framed(w, *o[:4], trim, o[4]) for o in high]
    for u in (u0+.08, u1-.08): w.box(u-.08, u+.08, zs+.24, ev, 0, .045, trim, 'flr', **K)


def vent(w, c, z, r, trim, slat):
    """Arched gable vent; z is the foot of the arch."""
    w.box(c-r, c+r, z-1.5*r, z, 0, .05, trim, 'flrb', **K); n = 8; P = [(c+r*math.cos(math.pi*i/n), z+r*math.sin(math.pi*i/n)) for i in range(n+1)]; [w.s.quad([w.pt(c, z, .05), w.pt(*a, .05), w.pt(*b, .05), w.pt(*b, .05)], trim, **K) for a, b in zip(P, P[1:])]; [w.box(c-r*.75, c+r*.75, z-1.3*r+i*r*.42, z-1.18*r+i*r*.42, .05, .07, slat, 'f', dens=.2) for i in range(5)]


def dormer(s, w, c, z, half, ht, back, wall, trim, roof, d=0., rise=.5, n=1):
    """Small gabled dormer: window, cheeks and roof. z = foot, back = how far it runs into the roof."""
    X = Wall_at(w, d); b = half+.14; cut(X, c-b, c+b, z-.1, z+ht+.12, [(c-half, c+half, z+.05, z+ht)], trim, .08); pane(X, c-half, c+half, z+.05, z+ht, trim, -.05, .05, n, 0, None); t = z+ht+.12
    for g in (-1, 1): X.side(c+g*b, z-.1, t, -back*.55, 0, wall, g > 0, **K)
    q = [X.pt(c-b, t, 0), X.pt(c+b, t, 0), X.pt(c, t+rise, 0)]; s.quad([*q, q[2]], trim, **K); wgable(X, c-b, c+b, 0, -back, t, t+rise, roof, trim, .14)


def Wall_at(w, d):
    from scene import Wall
    return Wall(w.s, w.pt(0, 0, d), w.u)


def skirt(s, P, D, ev, zr, roof, trim, over=.35):
    """Sloping roof round a polygon (counter-clockwise). D = how far each side's slope runs inward, 0 for none. Returns the inner edge."""
    n = len(P); L = []
    def line(i, d): a, b = np.array(P[i]), np.array(P[(i+1) % n]); u = (b-a)/np.linalg.norm(b-a); return a+np.array([-u[1], u[0]])*d, u
    def meet(d):
        R = []
        for i in range(n): (a, u), (b, v) = line(i-1, d[i-1]), line(i, d[i]); x2 = lambda p, q: p[0]*q[1]-p[1]*q[0]; t = x2(b-a, v)/x2(u, v); R.append(tuple(a+u*t))
        return R
    I, O = meet(D), meet([-over if d else 0 for d in D])
    for i in range(n):
        if not D[i]: continue
        j = (i+1) % n; lo = ev-(zr-ev)*over/D[i]; (_, u) = line(i, 0); f = lambda v: float(np.dot(np.array(v)-O[i], u)); l = math.hypot(D[i]+over, zr-lo); up(s, [(*O[i], lo), (*O[j], lo), (*I[j], zr), (*I[i], zr)], roof, uv=[(0, 0), (f(O[j]), 0), (f(I[j]), l), (f(I[i]), l)], dens=.07); r_ = [np.array(v, float) for v in ((*O[i], lo-.03), (*O[j], lo-.03), (*I[j], zr-.03), (*I[i], zr-.03))]; s.quad(r_[::-1], trim, dens=.05); w = edge(s, O[i], O[j]); w.box(0, f(O[j]), lo-.24, lo+.03, -.12, .03, trim, 'ftb', dens=.08); up(s, [(*O[i], lo-.2), (*O[j], lo-.2), (*P[j], lo-.2), (*P[i], lo-.2)], trim, dens=.1); s.quad([(*P[i], lo-.21), (*P[j], lo-.21), (*O[j], lo-.21), (*O[i], lo-.21)], trim, dens=.1)
    return I


def gothic(w, a, b, z0, top, ops, mat, dep=.26, trim=None, tb=(), t=.2, bars='pewter', kind=0):
    """Wall with pointed and round openings, any number above each other. top = height or a function of u (tb = its corners).
    ops: (shape, centre, half width, low, spring); shapes p = pointed window, o = round (spring = centre height), b = blind pointed recess, d = pointed doorway."""
    s = w.s; T = top if callable(top) else lambda u: top; pro = []
    for o in ops:
        sh, c, r, lo, sp = o[:5]
        if sh == 'o': A = [math.pi*i/16 for i in range(17)]; pro.append(([c-r*math.cos(x) for x in A], [sp-r*math.sin(x) for x in A], [sp+r*math.sin(x) for x in A]))
        else: A = [math.radians(60)*i/6 for i in range(7)]; R = [(c-r+2*r*math.cos(x), sp+2*r*math.sin(x)) for x in A]; P = [(2*c-u, z) for u, z in R]+R[-2::-1]; pro.append(([p[0] for p in P], [lo]*len(P), [p[1] for p in P]))
    U = [a]
    for u in sorted({b, *[u for u in tb if a < u < b], *[u for p in pro for u in p[0] if a < u < b]}):
        if u-U[-1] > 1e-4: U.append(u)
    for u0, u1 in zip(U, U[1:]):
        m = (u0+u1)/2; H = sorted(((float(np.interp(m, p[0], p[1])), p) for p in pro if p[0][0] < m < p[0][-1]), key=lambda x: x[0]); c0 = c1 = z0
        for lo0, lo1, hi0, hi1 in [tuple(float(np.interp(u, p[0], p[j])) for j in (1, 2) for u in (u0, u1)) for _, p in H]+[(T(u0), T(u1), 0, 0)]:
            if max(lo0-c0, lo1-c1) > 1e-3: s.quad([w.pt(u0, c0, 0), w.pt(u1, c1, 0), w.pt(u1, lo1, 0), w.pt(u0, lo0, 0)], mat, uv=[(u0, c0), (u1, c1), (u1, lo1), (u0, lo0)], **Q)
            c0, c1 = hi0, hi1
    for o, (X, L, H) in zip(ops, pro):
        sh, c, r, lo, sp = o[:5]; low, high = min(L), max(H)
        for i in range(len(X)-1):
            s.quad([w.pt(X[i], H[i], -dep), w.pt(X[i+1], H[i+1], -dep), w.pt(X[i+1], H[i+1], 0), w.pt(X[i], H[i], 0)], mat, dens=.12)
            if sh == 'o': s.quad([w.pt(X[i+1], L[i+1], -dep), w.pt(X[i], L[i], -dep), w.pt(X[i], L[i], 0), w.pt(X[i+1], L[i+1], 0)], mat, dens=.12)
        if sh != 'o': w.side(c-r, lo, sp, -dep, 0, mat, True, **K); w.side(c+r, lo, sp, -dep, 0, mat, False, **K); w.flat(c-r, c+r, lo, -dep, 0, trim or mat, True, dz=.02, **K)
        if sh == 'b': continue
        if sh in 'po': sc.glass(w, c-r, c+r, low, high, -dep, kind, (c-1.4, low-1.), None, None)
        if sh == 'p' and r > .33: w.box(c-.03, c+.03, lo, high, -dep, -dep+.06, bars, 'flr', dens=.15); [w.box(c-r, c+r, z-.02, z+.02, -dep, -dep+.04, bars, 'ftb', dens=.15) for z in np.arange(lo+.8, sp+.2, .8)]
        if not trim: continue
        if sh == 'o': sc.ring(w, c, sp, r, r+t*1.4, .1, 0, trim, n=28); continue
        e = math.acos(r/(2*r+t)); n = 6
        for g in (-1, 1):
            I = [w.pt(c-g*r+g*2*r*math.cos(x), sp+2*r*math.sin(x), .08) for x in (math.radians(60)*i/n for i in range(n+1))]; O_ = [w.pt(c-g*r+g*(2*r+t)*math.cos(x), sp+(2*r+t)*math.sin(x), .08) for x in (e*i/n for i in range(n+1))]; back = w.pt(0, 0, 0)-w.pt(0, 0, .08)
            for i in range(n): q = [I[i], O_[i], O_[i+1], I[i+1]]; s.quad(q if g > 0 else q[::-1], trim, dens=.12); v = [O_[i], O_[i]+back, O_[i+1]+back, O_[i+1]]; s.quad(v if g > 0 else v[::-1], trim, dens=.08); v = [I[i+1], I[i+1]+back, I[i]+back, I[i]]; s.quad(v if g > 0 else v[::-1], trim, dens=.08)
            l, h = sorted((c+g*r, c+g*(r+t))); w.box(l, h, sp-.28, sp, 0, .08, trim, 'flrb', **K)
        if sh == 'p': w.box(c-r-.12, c+r+.12, lo-.15, lo, -.02, .1, trim, 'flrtb', **K)
