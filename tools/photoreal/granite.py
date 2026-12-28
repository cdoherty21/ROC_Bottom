"""Granite Building, 130 East Main Street at St. Paul (1893): Sibley's first big store.

Local metres: Main/St. Paul corner at the origin, +X along East Main (east), +Y up St. Paul (north).
Outline OSM way 230270675 (ODbL), 27.4 x 52.4 m; roof 48.5 m from USGS LiDAR. Storeys, windows and ornament read by eye from
Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons, CC BY-SA 2.0). No photo pixels are used. The north and east
walls are plain estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, disc, ring, sash, glass, openings, rear, skirt

LM, LS = 27.4, 52.4
Z1, Z2, Z3, FB = 11.3, 12.6, 21.2, 3.47        # pilaster top, granite wall, brick wall, brick storey
Z4 = Z3+6*FB                                    # frieze storey
TOP = 49.6


def arch_pts(c, r, zs, n=12):
    return [(c-r*math.cos(math.pi*i/n), zs+r*math.sin(math.pi*i/n)) for i in range(n+1)]


def arched(w, u0, u1, zb, zt, c, hw, z0, zs, mat, d=0, depth=.4, window=True, dens=.07, frame='frame', trim=None):
    """A wall panel [u0,u1] x [zb,zt] with one round-headed opening. window=False leaves it open (loggia arches)."""
    k = dict(dens=dens); P = arch_pts(c, hw, zs)
    if z0 > zb: w.face(c-hw, c+hw, zb, z0, d, mat, **k)
    w.face(u0, c-hw, zb if window else zs, zt, d, mat, **k); w.face(c+hw, u1, zb if window else zs, zt, d, mat, **k)
    uo = w.uo
    for (a, za), (b, zb_) in zip(P, P[1:]):
        w.s.quad([w.pt(a, za, d), w.pt(b, zb_, d), w.pt(b, zt, d), w.pt(a, zt, d)], mat, uv=[(a+uo, za), (b+uo, zb_), (b+uo, zt), (a+uo, zt)], **k)
        w.s.quad([w.pt(a, za, d-depth), w.pt(b, zb_, d-depth), w.pt(b, zb_, d), w.pt(a, za, d)], mat, uv=[(a+uo, 0), (b+uo, 0), (b+uo, depth), (a+uo, depth)], **k)
    if trim:
        ring(w, c, zs, hw+.02, hw+.20, d+.07, d, trim, 0, math.pi, 16); ring(w, c, zs, hw+.20, hw+.28, d+.12, d, trim, 0, math.pi, 16)
    if not window: return
    w.side(c-hw, z0, zs, d-depth, d, mat, True, **k); w.side(c+hw, z0, zs, d-depth, d, mat, False, **k); w.flat(c-hw, c+hw, z0, d-depth, d, mat, True, dz=.03, **k)
    g = d-depth+.09; room = (c-hw-1, zb-.3); r = int(sc.rng.integers(0, 256)); lit = 1 if sc.rng.random() < .3 else 0; fr = .07
    mid = z0+(zs-z0)*.55
    sash(w, c-hw, c+hw, z0, mid, g, room, False, 0, bool(lit), fr, frame)
    w.box(c-hw, c-hw+fr, mid, zs, g-.1, g, frame, 'fr', dens=.06); w.box(c+hw-fr, c+hw, mid, zs, g-.1, g, frame, 'fl', dens=.06); w.box(c-hw+fr, c+hw-fr, mid, mid+.06, g-.08, g+.02, frame, 'ftb', dens=.06)
    ring(w, c, zs, hw-fr, hw, g, g-.1, frame, 0, math.pi, 12)
    q = arch_pts(c, hw-fr, zs, 8); e = (r, lit, 0, 0)
    w.face(c-hw+fr, c+hw-fr, mid+.06, zs, g-.05, 'glass', uv=[(1, 2), (1+2*hw, 2), (1+2*hw, 3), (1, 3)], extra=e, dens=.3)
    for (a, za), (b, zc) in zip(q, q[1:]):
        w.s.quad([w.pt(a, zs, g-.05), w.pt(b, zs, g-.05), w.pt(b, zc, g-.05), w.pt(a, za, g-.05)], 'glass', uv=[(a-c+hw+1, 3), (b-c+hw+1, 3), (b-c+hw+1, 3+zc-zs), (a-c+hw+1, 3+za-zs)], extra=e, dens=.3)


def window(w, c, hw, z0, z1, mat, depth=.36, dens=.07, kind=0):
    k = dict(dens=dens)
    w.side(c-hw, z0, z1, -depth, 0, mat, True, **k); w.side(c+hw, z0, z1, -depth, 0, mat, False, **k); w.flat(c-hw, c+hw, z1, -depth, 0, mat, False, **k); w.flat(c-hw, c+hw, z0, -depth, 0, mat, True, dz=.03, **k)
    sash(w, c-hw, c+hw, z0+.01, z1, -depth+.10, (c-hw-1, z0-.95), True, float(sc.rng.choice([0, 0, 0, .3, .5, .6])), None, .075)


def leafcap(w, u, z0, z1, hw, d):
    """Corinthian capital on a flat pilaster: flared bell, two rows of curling leaves, corner scrolls, abacus."""
    h = z1-z0; k = dict(dens=.06)
    w.extrude(u-hw, u+hw, [(d, z0), (d+.04, z0+.05), (d+.01, z0+.1), (d+.03, z0+.55*h), (d+.16, z0+.86*h)], 'terra', 1, 1, **k)
    for sgn in (1, -1): w.side(u+sgn*hw, z0, z0+.86*h, 0, d+.03, 'terra', sgn > 0, **k)
    for r, (n, a, b, out) in enumerate(((4, .08, .48, .13), (3, .30, .74, .17))):
        for i in range(n):
            x = u-hw+(i+.5)*2*hw/n; lw = hw/n*.86
            f = lambda s, t, x=x, a=a, b=b, out=out, lw=lw: tuple(w.pt(x+(s-.5)*2*lw*(1-.55*t*t), z0+h*(a+(b-a)*(t if t < .85 else .85-(t-.85)*.9)), d+.03+out*t**2.2+.035*math.cos((s-.5)*3.1)))
            w.s.grid(f, 4, 5, 'terra', dens=.08)
    for sx in (-1, 1):
        q = w.pt(u+sx*(hw+.02), z0+.80*h, d+.15)
        for rr, dd in ((.15, .0), (.08, .05)): lathe_dir(w.s, q+w.n*dd, w.n+w.u*sx*.8, rr, .07)
    w.box(u-hw-.14, u+hw+.14, z0+.88*h, z1, 0, d+.24, 'terra', 'flrtb', **k)


def lathe_dir(s, c, axis, r, h, n=12, mat='terra'):
    a = np.array(axis, float); a /= np.linalg.norm(a); x = np.cross(a, [0, 0, 1.]); x /= np.linalg.norm(x); y = np.cross(a, x); T = [2*math.pi*i/n for i in range(n+1)]
    P = lambda t, rr, hh: c+a*hh+(x*math.cos(t)+y*math.sin(t))*rr
    for t, q in zip(T, T[1:]):
        nn = [x*math.cos(t)+y*math.sin(t), x*math.cos(q)+y*math.sin(q)]
        s.quad([P(t, r, -h), P(q, r, -h), P(q, r, h), P(t, r, h)], mat, n=[nn[0], nn[1], nn[1], nn[0]], dens=.1); s.quad([P(t, r, h), P(q, r, h), P(q, 0, h*1.5), P(q, 0, h*1.5)], mat, dens=.1)


def column(s, c, z0, z1, r, n=18, cap=.75):
    """Free-standing shaft with entasis, base and leafy capital."""
    H = z1-z0
    lathe(s, (c[0], c[1], z0), [(r*1.42, 0), (r*1.42, .12*cap), (r*1.25, .16*cap), (r*1.33, .24*cap), (r*1.33, .3*cap), (r*1.05, .36*cap), (r*1.0, .5*cap), (r*1.0, H*.4), (r*.87, H-cap)], 'terra', n, dens=.07)
    lathe(s, (c[0], c[1], z1-cap), [(r*.98, 0), (r*.98, .06), (r*.86, .08), (r*.95, cap*.5), (r*1.4, cap*.86)], 'terra', n, dens=.07)
    for q, (m, a, b, out) in enumerate(((8, .06, .46, .5), (8, .3, .76, .75))):
        for i in range(m):
            t0 = 2*math.pi*(i+.5*q)/m; e = np.array([math.cos(t0), math.sin(t0), 0]); g = np.array([-e[1], e[0], 0]); o = np.array([c[0], c[1], z1-cap])
            s.grid(lambda u, t: tuple(o+e*(r*(.96+out*t**2.2)+r*.1*math.cos((u-.5)*3))+g*(u-.5)*r*.72*(1-.5*t*t)+[0, 0, cap*(a+(b-a)*(t if t < .85 else .85-(t-.85)*.9))]), 2, 4, 'terra', dens=.1)
    for i in range(4):
        t = math.pi/4+math.pi/2*i; e = np.array([math.cos(t), math.sin(t), 0]); lathe_dir(s, np.array([c[0], c[1], z1-cap*.2])+e*r*1.45, [-e[1], e[0], 0], r*.34, r*.18, 10)
    h = r*1.42; lo, hi = z1-cap*.14, z1; q = [(c[0]-h, c[1]-h), (c[0]+h, c[1]-h), (c[0]+h, c[1]+h), (c[0]-h, c[1]+h)]
    for a, b in zip(q, q[1:]+q[:1]): Wall(s, (*a, 0), (b[0]-a[0], b[1]-a[1], 0)).face(0, 2*h, lo, hi, 0, 'terra', dens=.1)
    s.quad([(*p, lo) for p in q[::-1]], 'terra', dens=.1)


def loggia(w, a, n, p, half=1.45):
    """The giant arcade: windows on a stone screen behind columns three storeys tall, arches on top, then a small colonnade."""
    s = w.s; b = a+n*p; D = .62; z0 = Z3+.05; zs = Z3+3*FB+1.5; zt = Z3+4*FB+.35; k = dict(dens=.07)
    w.side(a, z0, zs, -D, 0, 'terra', True, **k); w.side(b, z0, zs, -D, 0, 'terra', False, **k)
    for i in range(n):
        c = a+(i+.5)*p; back = Wall(s, w.pt(0, 0, -D), w.u, w.uo)
        for f in range(3):
            z = Z3+f*FB; lo, hi = z+(.85 if f == 0 else 1.0), z+3.1
            openings(back, c-p/2, c+p/2, z, z+FB, [(c-1.0, c+1.0, lo, hi)], 'terra', dens=.07); window(back, c, 1.0, lo, hi, 'terra', .28)
            if f: back.box(c-1.1, c+1.1, z-.02, z+.10, 0, .09, 'terra', 'ftb', **k); back.box(c-.85, c+.85, z+.28, z+.74, 0, .045, 'terra', 'flrtb', **k); back.box(c-1.12, c+1.12, lo-.12, lo, 0, .1, 'terra', 'flrtb', **k)
        z = Z3+3*FB; arched(back, c-p/2, c+p/2, z, zt, c, 1.0, z+1.0, zs+.12, 'terra', 0, .28)
        back.box(c-1.12, c+1.12, z+.85, z+.98, 0, .1, 'terra', 'flrtb', **k); back.box(c-.85, c+.85, z+.2, z+.66, 0, .045, 'terra', 'flrtb', **k)
        arched(w, c-p/2, c+p/2, zs, zt, c, half, zs, zs, 'terra', 0, D, False, trim='terra')
        w.flat(c-p/2, c-half, zs, -D, 0, 'terra', False, **k); w.flat(c+half, c+p/2, zs, -D, 0, 'terra', False, **k)
        if i: ring(w, c-p/2, zs+1.32, .17, .27, .07, 0, 'terra', n=14)
    for i in range(n+1):
        u = a+i*p; e = i in (0, n); x0, x1 = (u, u+.45) if i == 0 else (u-.45, u) if e else (u-.5, u+.5)
        w.box(x0, x1, z0, Z3+FB-.1, -D, .02, 'terra', 'flr', **k); w.box(x0-(0 if i == 0 else .06), x1+(0 if i == n else .06), Z3+FB-.1, Z3+FB+.12, -D, .1, 'terra', 'flrtb', **k)
        if e: w.box(x0, x1, Z3+FB+.12, zs-.55, -D, -.02, 'terra', 'flr', **k); w.box(x0-(0 if i == 0 else .08), x1+(0 if i == n else .08), zs-.55, zs, -D, .06, 'terra', 'flrtb', **k)
        else: q = w.pt(u, 0, -.40); column(s, (q[0], q[1]), Z3+FB+.12, zs, .37)
    # small colonnade
    y0, y1 = zt, Z3+5*FB-.55; w.extrude(a, b, [(0, y0-.12), (.12, y0-.08), (.12, y0+.02), (-.5, y0+.04)], 'terra', **k)
    w.side(a, y0, y1, -.5, 0, 'buff', True, **k); w.side(b, y0, y1, -.5, 0, 'buff', False, **k); back = Wall(s, w.pt(0, 0, -.5), w.u, w.uo)
    ops = [(a+(i+.25+.5*j)*p-.55, a+(i+.25+.5*j)*p+.55, y0+.12, y1-.15) for i in range(n) for j in (0, 1)]; openings(back, a, b, y0, y1, ops, 'terra', dens=.08)
    for q in ops: window(back, (q[0]+q[1])/2, .55, q[2], q[3], 'terra', .2)
    for i in range(1, 2*n):
        for o in ((-.2, .2) if i % 2 == 0 else (0,)): q = w.pt(a+i*p/2+o, 0, -.2); column(s, (q[0], q[1]), y0+.04, y1, .125, 10, .3)
    w.flat(a, b, y1, -.5, 0, 'terra', False, **k); w.face(a, b, y1, y1+.5, 0, 'terra', **k)
    for i in range(int((b-a)/.62)): x = a+(i+.5)*(b-a)/int((b-a)/.62); w.box(x-.11, x+.11, y1+.5, y1+.82, 0, .24, 'terra', 'flrb', **k)
    w.box(a-.1, b+.1, y1+.82, y1+1.05, 0, .36, 'terra', 'flrtb', **k); w.face(a, b, y1+.5, y1+.82, 0, 'terra', **k)
    return y1+1.05


def brick_window(w, c, hw, lo, hi):
    window(w, c, hw, lo, hi, 'buff', .38)
    w.box(c-hw-.05, c+hw+.05, lo-.13, lo, 0, .07, 'terra', 'flrtb', dens=.07)
    for sg in (-1, 1):                                              # splayed flat arch, standing 2 cm proud
        q = [w.pt(c, hi, .02), w.pt(c+sg*hw, hi, .02), w.pt(c+sg*(hw+.24), hi+.5, .02), w.pt(c, hi+.5, .02)]; w.s.quad(q if sg > 0 else [q[1], q[0], q[3], q[2]], 'buff', uv=[(0, .3), (0, .3+hw), (.35, .3+hw), (.35, .3)], dens=.07)


def upper(w, L, n, arcs, plain, m0, m1):
    p = L/n; k = dict(dens=.07); col = lambda i: (i+.5)*p
    # granite storeys
    z = Z2; openings(w, 0, L, z, z+4.2, [(col(i)-1.0, col(i)+1.0, z+.75, z+3.35) for i in range(n)], 'pale', dens=.07)
    for i in range(n): window(w, col(i), 1.0, z+.75, z+3.35, 'pale', .42)
    z += 4.2
    for i in range(n): arched(w, i*p, (i+1)*p, z, Z3-.5, col(i), 1.0, z+.55, z+2.35, 'pale', 0, .42)
    w.extrude(0, L, [(0, Z3-.5), (.05, Z3-.5), (.05, Z3-.12), (.16, Z3-.04), (.16, Z3+.03), (0, Z3+.07)], 'terra', m0, m1, **k)
    N = int(L/.34)
    for i in range(N): x = (i+.5)*L/N; w.box(x-.12, x+.04, Z3-.42, Z3-.34, .05, .075, 'terra', 'flrtb', dens=.08); w.box(x-.12, x-.05, Z3-.42, Z3-.18, .05, .075, 'terra', 'flr', dens=.08)
    # brick storeys
    used = {i for a, c in arcs for i in range(a, a+c)}
    for i in range(n):
        if i in used: continue
        for f in range(6):
            z = Z3+f*FB; lo, hi = z+.85, z+2.75
            if i in plain and f == 2: arched(w, i*p, (i+1)*p, z, z+FB, col(i), .72, lo, hi-.35, 'buff', 0, .38); w.box(col(i)-.78, col(i)+.78, lo-.13, lo, 0, .07, 'terra', 'flrtb', **k); continue
            openings(w, i*p, (i+1)*p, z, z+FB, [(col(i)-.72, col(i)+.72, lo, hi)], 'buff', dens=.07); brick_window(w, col(i), .72, lo, hi)
    for a, c in arcs:
        top = loggia(w, a*p, c, p); ops = [((i+.25+.5*j)*p-.46+(.13 if j == 0 else -.13), (i+.25+.5*j)*p+.46+(.13 if j == 0 else -.13), Z3+5*FB+.85, Z3+5*FB+2.75) for i in range(a, a+c) for j in (0, 1)]
        openings(w, a*p, (a+c)*p, top, Z4, ops, 'buff', dens=.07)
        for q in ops: brick_window(w, (q[0]+q[1])/2, .46, q[2], q[3])
    # frieze storey: windows between garlanded panels
    w.extrude(0, L, [(0, Z4), (.12, Z4+.05), (.12, Z4+.18), (.2, Z4+.26), (.2, Z4+.34), (0, Z4+.38)], 'terra', m0, m1, **k); z = Z4+.38; H = 2.9
    openings(w, 0, L, z, z+H, [(col(i)-.85, col(i)+.85, z+.35, z+2.45) for i in range(n)], 'terra', dens=.07)
    for i in range(n): window(w, col(i), .85, z+.35, z+2.45, 'terra', .34)
    for i in range(n+1):
        c = i*p; hw = min(.78, p/2-1.05)
        for q in ((c-.42, c) if i == n else (c, c+.42),) if i in (0, n) else ((c-hw, c+hw),):
            x0, x1 = q; w.box(x0, x0+.12, z+.3, z+2.5, 0, .07, 'terra', 'flrtb', **k); w.box(x1-.12, x1, z+.3, z+2.5, 0, .07, 'terra', 'flrtb', **k); w.box(x0+.12, x1-.12, z+2.38, z+2.5, 0, .07, 'terra', 'ftb', **k); w.box(x0+.12, x1-.12, z+.3, z+.42, 0, .07, 'terra', 'ftb', **k)
            if i in (0, n): continue
            for sg in (-1, 1): lathe_dir(w.s, w.pt(c+sg*(hw-.26), z+2.02, .1), w.n, .13, .05, 10); tube(w.s, [w.pt(c+sg*(hw-.26), z+2.0-.14*j, .09) for j in range(9)], .055, 'terra', 6, .02)
            for r, o in ((.10, 0), (.07, .13)): tube(w.s, [w.pt(c+(hw-.3)*math.cos(t), z+2.02+o-.62*math.sin(t), .12+.05*math.sin(t)) for t in np.linspace(0, math.pi, 11)], r, 'terra', 7)
    # cornice
    z += H; w.extrude(0, L, [(0, z), (.08, z+.02), (.08, z+.12), (0, z+.14)], 'terra', m0, m1, **k); N = int(L/.21)
    for i in range(N): x = (i+.5)*L/N; w.box(x-.065, x+.065, z+.16, z+.38, 0, .13, 'terra', 'flrb', dens=.08)
    w.extrude(0, L, [(0, z+.38), (.18, z+.40), (.18, z+.48), (.30, z+.62), (.30, z+.72)], 'terra', m0, m1, **k); w.extrude(0, L, [(.30, z+.72), (.30, z+1.28), (1.42, z+1.28), (1.42, z+1.56), (1.50, z+1.60), (1.66, z+1.98), (1.70, z+2.08), (1.60, z+2.14), (.55, z+2.30)], 'terra', m0, m1, **k)
    N = round(L/.87)
    for i in range(N+(1 if m1 else 0)):
        x = (i+.5)*L/N if i < N else L+1.0
        f = lambda s_, t, x=x: tuple(w.pt(x-.17+.34*s_, z+.80+.46*t**.7, .30+1.02*t**1.5))
        w.s.grid(f, 1, 6, 'terra', dens=.07)
        for sg in (-1, 1):
            for j in range(6):
                t, q = j/6, (j+1)/6; P = lambda t: w.pt(x+sg*.17, z+.80+.46*t**.7, .30+1.02*t**1.5); T = lambda t: w.pt(x+sg*.17, z+1.28, .30+1.02*t**1.5); h = [P(t), P(q), T(q), T(t)]; w.s.quad(h[::-1] if sg > 0 else h, 'terra', dens=.08)
        lathe_dir(w.s, w.pt(x, z+.98, .60), w.u, .13, .19, 10)
        lathe_dir(w.s, w.pt(x, z+1.80, 1.60), w.n+np.array([0, 0, .3]), .12, .06, 8)   # lion heads, simplified
    w.extrude(0, L, [(.55, z+2.30), (.55, z+3.35), (.72, z+3.45), (.80, z+3.72), (.62, z+3.80), (-.3, z+3.84)], 'terra', m0, m1, **k); w.extrude(0, L, [(.80, z+3.72), (.74, z+3.90), (.5, z+3.92)], 'copper', m0, m1, **k)
    return z+3.84


def base(w, L, n, m0, m1, main):
    """Two tall storeys of glass and bronze between granite pilasters, one bay for every two window columns."""
    p = L/n; bays = [(2*i*p, min(n, 2*i+2)*p) for i in range((n+1)//2)]; k = dict(dens=.06); hw = .74; R = .75
    edges = [0]+[b for _, b in bays]
    for i, u in enumerate(edges):
        a, b = (0, 2*hw) if i == 0 else (L-2*hw, L) if i == len(edges)-1 else (u-hw, u+hw)
        w.box(a, b, 0, Z1-1.15, -R, 0, 'pale', 'flr', **k); w.box(a-(.0 if i == 0 else .07), b+(0 if i == len(edges)-1 else .07), 0, .95, -R, .08, 'pale', 'flrt', **k); leafcap(w, (a+b)/2, Z1-1.15, Z1, hw, 0)
    if m0: pass
    w.extrude(0, L, [(-R, Z1), (0, Z1), (0, Z1+.28), (.05, Z1+.29), (.05, Z1+.58), (.10, Z1+.6), (.10, Z1+.78), (.22, Z1+.9), (.42, Z1+1.02), (.46, Z1+1.16), (.40, Z1+1.22), (0, Z2)], 'pale', m0, m1, **k)
    N = int(L/.24)
    for i in range(N): x = (i+.5)*L/N; w.box(x-.07, x+.07, Z1+.8, Z1+.93, .1, .24, 'pale', 'flrb', dens=.08)
    for i, (a, b) in enumerate(bays):
        a += 2*hw if i == 0 else hw; b -= 2*hw if i == len(bays)-1 else hw; W = b-a; room = (a-.4, .1); d = -R+.35; m = 3 if W > 3 else 1; e = W/m; lit = sc.rng.random() < .5
        if main and i == len(bays)-1:                               # arched stone entry
            arched(w, a, b, 0, 5.6, (a+b)/2, .78, 0, 2.9, 'pale', -.1, .5); w.box(a-.1, b+.1, 5.6, 6.1, -R, .35, 'pale', 'flrtb', **k); w.face(a, b, 6.1, Z1, -.45, 'pale', **k)
            sash(w, (a+b)/2-.8, (a+b)/2+.8, 7.3, Z1-.4, -.3, room, True, 0, lit, .08, 'black'); continue
        for x, r in ((a, True), (b, False)): w.side(x, 0, Z1, d-.1, 0, 'pale', r, **k)
        w.flat(a, b, Z1, d-.1, 0, 'pale', False, **k); w.box(a, b, 0, .45, d-.05, d+.12, 'black', 'ft', **k)
        for j in range(m):
            q0, q1 = a+j*e, a+(j+1)*e
            sash(w, q0, q1, .45, 3.75, d, room, False, 0, lit, .055, 'black', 2); sash(w, q0, q1, 4.35, 6.1, d, room, False, 0, lit, .055, 'black', 2)
            sash(w, q0, q1, 7.25, 9.0, d, (a-.4, 6.6), False, 0, lit, .055, 'black', 0); sash(w, q0, q1, 9.0, Z1, d, (a-.4, 6.6), False, 0, lit, .055, 'black', 0)
        w.box(a, b, 3.75, 4.35, d-.05, d+.1, 'black', 'ftb', **k)
        w.extrude(a, b, [(d, 6.1), (d+.08, 6.12), (d+.08, 6.3), (d+.02, 6.34), (d+.02, 6.98), (d+.1, 7.04), (d+.14, 7.2), (d, 7.25)], 'bronze', **k)
        if main and i in (1, 2):                                    # burgundy awnings
            y0, y1, D0, D1 = 3.0, 4.75, .05, 1.75
            w.s.quad([w.pt(a, y0, D1), w.pt(b, y0, D1), w.pt(b, y1, D0), w.pt(a, y1, D0)], 'awning', dens=.1); w.face(a, b, y0-.32, y0, D1, 'awning', dens=.1)
            w.s.quad([w.pt(a, y0, D0), w.pt(a, y0, D1), w.pt(a, y1, D0), w.pt(a, y1, D0)], 'awning', dens=.1); w.s.quad([w.pt(b, y0, D1), w.pt(b, y0, D0), w.pt(b, y1, D0), w.pt(b, y1, D0)], 'awning', dens=.1)
            w.s.quad([w.pt(b, y0, D1), w.pt(a, y0, D1), w.pt(a, y1, D0), w.pt(b, y1, D0)], 'awning', dens=.1)


def granite(s):
    m = Wall(s, (0, 0, 0), (1, 0, 0), 0); c = Wall(s, (0, LS, 0), (0, -1, 0), 40.3)
    base(m, LM, 7, 1, 0, True); base(c, LS, 14, 0, 1, False)
    top = upper(m, LM, 7, [(1, 5)], (), 1, 0); upper(c, LS, 14, [(1, 2), (11, 2)], range(4, 10), 0, 1)
    rear(s, (LM, 0), (LM, LS), top, 'buff', 3); rear(s, (LM, LS), (0, LS), top, 'buff', 4)
    s.quad([(0, 0, top-1.3), (LM, 0, top-1.3), (LM, LS, top-1.3), (0, LS, top-1.3)], 'roof', dens=.5)
    for v, L in ((Wall(s, (LM, .3, 0), (-1, 0, 0)), LM-.3), (Wall(s, (.3, .3, 0), (0, 1, 0)), LS-.3)): v.face(0, L, top-1.3, top, 0, 'roof', dens=.4)
    for x, y, a, b, h in ((11, 9, 14, 9, 3.2), (19, 41, 8, 10, 4.6)):
        for p, u, l in (((x, y), (1, 0, 0), a), ((x+a, y), (0, 1, 0), b), ((x+a, y+b), (-1, 0, 0), a), ((x, y+b), (0, -1, 0), b)): Wall(s, (*p, 0), u).face(0, l, top-1.3, top+h-1.3, 0, 'buff', dens=.4)
        s.quad([(x, y, top+h-1.3), (x+a, y, top+h-1.3), (x+a, y+b, top+h-1.3), (x, y+b, top+h-1.3)], 'roof', dens=.6)
    skirt(s, [(0, LS), (0, 0), (LM, 0)], mat='pale'); return top


if __name__ == '__main__':
    q = sc.Scene(); print('top', granite(q)); P, N, T, UV, M, X, D = sc.arrays(q); print(len(P), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
    q = sc.Scene(); sc.sibley(q); P, N, T, UV, M, X, D = sc.arrays(q); print('sibley', len(P), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
