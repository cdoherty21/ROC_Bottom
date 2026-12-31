"""Sibley Square, modelled for baked light. Pure numpy, no Blender needed.

Local metres: Clinton/Main corner at the origin, +X along East Main (east), +Y to the rear (north), +Z up.
Storey heights and the camera were solved from Warren LeMay's photograph of 9 April 2024
(commons.wikimedia.org, CC BY-SA 2.0) and the OSM outline of way 108356292 (ODbL). No photo pixels are used.
Context buildings across the streets are invented stand-ins, not surveyed Rochester buildings.

Everything is a quad: 4 points, 4 normals, 4 uv (metres), material, 4 bytes of extra data, lightmap texel size.
"""
import math
import numpy as np

MATS = ['brick', 'stone', 'cornice', 'frame', 'glass', 'copper', 'concrete', 'asphalt', 'roof', 'dial',
        'dark', 'granite', 'bark', 'black', 'paint', 'green', 'tan', 'red', 'flag', 'white', 'steel', 'orange', 'yellow', 'stucco', 'proxy', 'pale', 'buff', 'terra', 'bronze', 'awning',
        'rbrick', 'trim', 'teal', 'wood', 'wpaint', 'slate', 'dkgreen', 'cream', 'flaked', 'osb', 'rust', 'cbrick', 'ybrick', 'cobrick', 'crbrick', 'lime', 'pink', 'brown', 'rpink', 'marble', 'marblew',
        'pbrick', 'tbrick', 'mbrick', 'mint', 'blush', 'salmon', 'panel', 'gblock', 'gravel', 'obrick', 'wbrick', 'wtrim', 'rstone', 'iron', 'bstone', 'slates', 'shopgrey', 'tower', 'sbrick', 'longbrick', 'aggr', 'tmetal', 'dbronze', 'mtgreen', 'gbrick', 'gold', 'epaint', 'xtrim', 'dgranite', 'castgreen', 'pewter', 'blackglass', 'alum', 'indiana', 'verdi', 'talcream', 'talgreen', 'ubrick', 'ustone', 'gmarble', 'tconc', 'tpanel', 'tfin', 'cstone', 'gstone', 'hstone', 'ochre', 'mmarble', 'acream', 'abrick', 'mgran', 'hroof', 'clockg', 'hbrown', 'hgreen', 'cwhite', 'cbrown', 'dbrown', 'tracery', 'oakdoor', 'belfry', 'bstoner', 'nbrick', 'tlime', 'awnblack', 'dconc', 'ypaint', 'watrim', 'glassframe', 'stmarble', 'gterra', 'castone', 'brock', 'bsmooth', 'ccbrown', 'gorange', 'rustmetal', 'gteal', 'gblue', 'hconc', 'hbase', 'hgreenm', 'hgreend',
        'roofwhite', 'roofsand', 'roofdark', 'rooftin', 'roofgrille', 'solarblue', 'solaredge', 'skylit', 'conered', 'leafdeep', 'leafmid', 'leaflight', 'bloompink', 'woodslat', 'flagred', 'flagblue', 'plume', 'lavender', 'marbletop', 'cane', 'roofcopper', 'teakteal', 'bannergold', 'bulbamber', 'neonred']
MAT = {n: i for i, n in enumerate(MATS)}
rng = np.random.default_rng(1904)


class Scene:
    lite = False                             # simpler window frames for upper floors nobody can get close to
    k = 1.                                   # lightmap texel size multiplier for far things

    def __init__(self):
        self.P, self.N, self.T, self.UV, self.M, self.X, self.D = [], [], [], [], [], [], []
        self.signs = []                      # where lettering goes; what it says is in places.json
        self.shrubs = []                     # authored landscape positions, rendered with shared photo leaves

    def quad(self, p, mat, uv=None, n=None, extra=(128, 0, 0, 0), dens=.06, vv=None):
        p = np.asarray(p, float)
        a, b = p[1]-p[0], p[3]-p[0]
        c = np.cross(p[2]-p[0], p[3]-p[1])
        l = np.linalg.norm(c)
        if l < 1e-9:
            return
        fn = c/l
        if uv is None:
            la, lb = np.linalg.norm(a), np.linalg.norm(b)
            uv = [(0, 0), (la, 0), (la, lb), (0, lb)]
        t = a/max(1e-9, np.linalg.norm(a))
        e = np.tile(np.array(extra, np.uint8), (4, 1))
        if vv is not None:
            e[:, 3] = vv
        self.P.append(p); self.N.append(np.tile(fn, (4, 1)) if n is None else np.asarray(n, float))
        self.T.append(np.tile(t, (4, 1))); self.UV.append(np.asarray(uv, float)); self.M.append(MAT[mat])
        self.X.append(e); self.D.append(dens*self.k)

    def grid(self, f, nu, nv, mat, dens=.06, extra=(128, 0, 0, 0), uvs=(1, 1)):
        """Smooth patch from f(s,t)->point, s,t in 0..1. Normals from the surface itself."""
        S = np.linspace(0, 1, nu+1); Tt = np.linspace(0, 1, nv+1)
        G = np.array([[f(s, t) for t in Tt] for s in S], float)
        gu = np.gradient(G, axis=0); gv = np.gradient(G, axis=1)
        nn = np.cross(gu, gv); ln = np.linalg.norm(nn, axis=2, keepdims=True)
        nn = np.where(ln > 1e-9, nn/np.maximum(ln, 1e-9), [0, 0, 1])
        for i in range(nu):
            for j in range(nv):
                ids = [(i, j), (i+1, j), (i+1, j+1), (i, j+1)]
                self.quad([G[a] for a in ids], mat, uv=[(S[a]*uvs[0], Tt[b]*uvs[1]) for a, b in ids],
                          n=[nn[a] for a in ids], extra=extra, dens=dens)


class Wall:
    """A facade frame: u along the wall (left to right seen from outside), z up, d outward."""
    def __init__(self, sc, origin, u, uo=0.0):
        self.s = sc; self.o = np.array(origin, float); self.u = np.array(u, float)/np.linalg.norm(u)
        self.z = np.array([0, 0, 1.]); self.n = np.cross(self.u, self.z); self.uo = uo

    def pt(self, u, z, d=0):
        return self.o+self.u*u+self.z*z+self.n*d

    def face(self, u0, u1, z0, z1, d, mat, **k):
        if u1-u0 < 1e-4 or z1-z0 < 1e-4:
            return
        uo = self.uo
        k.setdefault('uv', [(u0+uo, z0), (u1+uo, z0), (u1+uo, z1), (u0+uo, z1)])
        self.s.quad([self.pt(u0, z0, d), self.pt(u1, z0, d), self.pt(u1, z1, d), self.pt(u0, z1, d)], mat, **k)

    def side(self, u, z0, z1, d0, d1, mat, right, **k):
        """Vertical face at u spanning depth d0<d1, facing +u when right."""
        a, b = (d1, d0) if right else (d0, d1)
        uo = self.uo+u
        uv = [(uo+a, z0), (uo+b, z0), (uo+b, z1), (uo+a, z1)] if not right else [(uo-a, z0), (uo-b, z0), (uo-b, z1), (uo-a, z1)]
        self.s.quad([self.pt(u, z0, a), self.pt(u, z0, b), self.pt(u, z1, b), self.pt(u, z1, a)], mat, uv=uv, **k)

    def flat(self, u0, u1, z, d0, d1, mat, up, dz=0, **k):
        """Horizontal face, dz = drop at the outer edge."""
        uo = self.uo
        if up:
            p = [self.pt(u0, z-dz, d1), self.pt(u1, z-dz, d1), self.pt(u1, z, d0), self.pt(u0, z, d0)]
        else:
            p = [self.pt(u0, z, d0), self.pt(u1, z, d0), self.pt(u1, z, d1), self.pt(u0, z, d1)]
        self.s.quad(p, mat, uv=[(u0+uo, 0), (u1+uo, 0), (u1+uo, abs(d1-d0)), (u0+uo, abs(d1-d0))], **k)

    def box(self, u0, u1, z0, z1, d0, d1, mat, faces='flrtb', **k):
        if 'f' in faces: self.face(u0, u1, z0, z1, d1, mat, **k)
        if 'l' in faces: self.side(u0, z0, z1, d0, d1, mat, False, **k)
        if 'r' in faces: self.side(u1, z0, z1, d0, d1, mat, True, **k)
        if 't' in faces: self.flat(u0, u1, z1, d0, d1, mat, True, **k)
        if 'b' in faces: self.flat(u0, u1, z0, d0, d1, mat, False, **k)

    def sign(self, id, u, z, d, w, h):
        """A place for lettering: centre, size and which way it faces. Never baked; the game draws it from places.json."""
        self.s.signs.append(dict(id=id, at=self.pt(u, z, d), n=self.n, w=w, h=h))

    def extrude(self, u0, u1, prof, mat, m0=0, m1=0, seg=8., **k):
        """Moulding: prof = [(d,z)...] from bottom to top. m0/m1 = 1 mitres an outside corner."""
        L = 0
        for (d0, z0), (d1, z1) in zip(prof, prof[1:]):
            h = math.hypot(d1-d0, z1-z0)
            n = max(1, int((u1-u0)/seg))
            for i in range(n):
                f0, f1 = i/n, (i+1)/n
                def U(f, d):
                    a, b = u0-m0*d, u1+m1*d
                    return a+(b-a)*f
                p = [self.pt(U(f0, d0), z0, d0), self.pt(U(f1, d0), z0, d0), self.pt(U(f1, d1), z1, d1), self.pt(U(f0, d1), z1, d1)]
                uv = [(U(f0, d0)+self.uo, L), (U(f1, d0)+self.uo, L), (U(f1, d1)+self.uo, L+h), (U(f0, d1)+self.uo, L+h)]
                self.s.quad(p, mat, uv=uv, **k)
            L += h


def glass(w, u0, u1, z0, z1, d, kind, room, shade=None, lit=None):
    """room = (left u, floor z). extra: random, kind + lit, shade, height in the pane."""
    r = int(rng.integers(0, 256))
    sh = 0 if shade is None else int(255*shade)
    lit = rng.random() < .3 if lit is None else lit
    w.face(u0, u1, z0, z1, d, 'glass', uv=[(u0-room[0], z0-room[1]), (u1-room[0], z0-room[1]), (u1-room[0], z1-room[1]), (u0-room[0], z1-room[1])],
           extra=(r, kind+(1 if lit else 0), sh, 0), vv=[0, 0, 255, 255], dens=.3)


def sash(w, u0, u1, z0, z1, d, room, double, shade, lit, fr=.065, mat='frame', kind=0):
    """Painted frame plus glass. A double-hung pair has a meeting rail, the upper sash sits further out."""
    f = dict(dens=.05)
    if w.s.lite:
        w.box(u0, u0+fr, z0, z1, d-.1, d, mat, 'f', **f); w.box(u1-fr, u1, z0, z1, d-.1, d, mat, 'f', **f); w.box(u0+fr, u1-fr, z1-fr, z1, d-.1, d, mat, 'f', **f); w.box(u0+fr, u1-fr, z0, z0+fr*1.35, d-.1, d, mat, 'ft', **f)
        if double: w.box(u0+fr, u1-fr, (z0+z1)/2-.03, (z0+z1)/2+.03, d-.08, d-.02, mat, 'fb', **f)
        glass(w, u0+fr, u1-fr, z0+fr*1.35, z1-fr, d-.055, kind, room, shade, lit); return
    w.box(u0, u0+fr, z0, z1, d-.1, d, mat, 'fr', **f); w.box(u1-fr, u1, z0, z1, d-.1, d, mat, 'fl', **f)
    w.box(u0+fr, u1-fr, z1-fr, z1, d-.1, d, mat, 'fb', **f); w.box(u0+fr, u1-fr, z0, z0+fr*1.35, d-.1, d, mat, 'ft', **f)
    a, b, lo, hi = u0+fr, u1-fr, z0+fr*1.35, z1-fr
    if not double:
        glass(w, a, b, lo, hi, d-.055, kind, room, shade, lit)
        return
    mid = (lo+hi)/2; s = .042
    for z_0, z_1, dd in ((lo, mid+.02, d-.075), (mid-.02, hi, d-.035)):
        w.box(a, a+s, z_0, z_1, dd-.03, dd, mat, 'fr', **f); w.box(b-s, b, z_0, z_1, dd-.03, dd, mat, 'fl', **f)
        w.box(a+s, b-s, z_1-s, z_1, dd-.03, dd, mat, 'fb', **f); w.box(a+s, b-s, z_0, z_0+s, dd-.03, dd, mat, 'ftb', **f)
        top = z_0 > lo+.1
        # one shade runs over both sashes; pane height bytes are per sash, so convert
        full = shade*(hi-lo); cover = np.clip((full-(0 if top else hi-mid))/(z_1-z_0), 0, 1)
        glass(w, a+s, b-s, z_0+s, z_1-s, dd-.018, kind, room, cover, lit)


def openings(w, u0, u1, z0, z1, ops, mat='brick', d=0, dens=.055):
    """Solid wall around a row of openings [(a,b,lo,hi)], all with the same lo/hi."""
    lo, hi = ops[0][2], ops[0][3]
    def strip(a, b, c, e):
        n = max(1, round((b-a)/6))
        for i in range(n): w.face(a+(b-a)*i/n, a+(b-a)*(i+1)/n, c, e, d, mat, dens=dens)
    strip(u0, u1, z0, lo); strip(u0, u1, hi, z1)
    x = u0
    for a, b, *_ in ops:
        w.face(x, a, lo, hi, d, mat, dens=dens); x = b
    w.face(x, u1, lo, hi, d, mat, dens=dens)


def chicago(w, a, b, lo, hi, floor, r=.36, brick='brick', frame='frame', plain=False):
    """Three-part window: double-hung, fixed, double-hung, with slim brick mullions."""
    k = dict(dens=.05)
    w.side(a, lo, hi, -r, 0, brick, True, **k); w.side(b, lo, hi, -r, 0, brick, False, **k)
    w.flat(a, b, hi, -r, 0, brick, False, **k)
    W = b-a
    w.extrude(a-.05, b+.05, [(0, lo-.11), (.07, lo-.10), (.07, lo-.02), (-.0, lo)], 'tan', **k)   # sill nose
    w.flat(a, b, lo+.03, -r, 0, 'tan', True, dz=.03, **k)
    room = (a-.5, floor)
    shade0 = rng.choice([0, 0, 0, 0, 0, .25, .35, .5, .6]); lit = rng.random() < .34
    m = .30 if W > 3 else .22; side = (W-2*m)*(.235 if W > 5 else .25)
    if plain:
        n = 2; e = W/n
        for i in range(n): sash(w, a+i*e, a+(i+1)*e, lo, hi, -r+.1, room, False, 0, lit, frame and .07)
        return
    for x in (a+side, b-side-m):
        w.box(x, x+m, lo, hi, -r, -.13, brick, 'flr', **k)
    for (x0, x1, dbl) in ((a, a+side, 1), (a+side+m, b-side-m, 0), (b-side, b, 1)):
        sh = float(np.clip(shade0+rng.normal(0, .05), 0, 1)) if shade0 else (0 if rng.random() < .85 else .4)
        sash(w, x0, x1, lo+.03, hi, -r+.12, room, bool(dbl), sh, lit, mat=frame)


def spandrel(w, a, b, z0, z1, mat='brick'):
    """Raised brick border under each window, as on the real spandrels."""
    k = dict(dens=.04); t, p = .085, .035
    w.box(a, a+t, z0, z1, 0, p, mat, 'flrtb', **k); w.box(b-t, b, z0, z1, 0, p, mat, 'flrtb', **k)
    w.box(a+t, b-t, z0, z0+t, 0, p, mat, 'ftb', **k); w.box(a+t, b-t, z1-t, z1, 0, p, mat, 'ftb', **k)
    g = .16
    w.box(a+g, b-g, z0+g, z0+g+.035, 0, .018, mat, 'ftb', **k)


def crown(w, L, z, m0=1, m1=0, mat='brick', big=.36, scale=1., skip=None):
    """Dentil band, plain frieze, corbel blocks and the dark metal cornice. z = top of the top windows."""
    k = dict(dens=.05); s = scale
    e0, e1 = m0, m1
    w.extrude(0, L, [(0, z+.42*s), (.05, z+.42*s), (.05, z+.50*s), (0, z+.50*s)], mat, e0, e1, **k)
    n = int(L/.19); st = L/n
    for i in range(n):
        w.box(i*st+.045, i*st+.145, z+.54*s, z+.74*s, 0, .06, mat, 'flrtb', dens=.05)
    w.extrude(0, L, [(0, z+.76*s), (.085, z+.76*s), (.085, z+.86*s), (.12, z+.88*s), (.12, z+.94*s), (0, z+.95*s)], mat, e0, e1, **k)
    z2 = z+1.95*s
    w.extrude(0, L, [(0, z2-.05), (.05, z2-.05), (.05, z2), (0, z2+.01)], mat, e0, e1, **k)
    n = int(L/(2*big)); st = L/n
    for i in range(n):
        w.box((i+.2)*st, (i+.8)*st, z2+.04, z2+.62*s, 0, .21, mat, 'flrb', dens=.06)
        w.box((i+.25)*st, (i+.75)*st, z2-.03, z2+.05, 0, .11, mat, 'flrb', dens=.06)
    t = z2+.62*s
    prof = [(0, t), (.42, t), (.42, t+.1), (.47, t+.12), (.47, t+.42*s), (.56, t+.47*s), (.66, t+.62*s), (.66, t+.70*s), (.60, t+.73*s), (-.35, t+.76*s)]
    w.extrude(0, L, prof, 'cornice', e0, e1, dens=.07)
    return t+.76*s


def storefront(w, a, b, zt, room_z=0.15, entry=None):
    """One street-level bay between stone piers. zt = underside of the stone lintel."""
    k = dict(dens=.05); r = .42; W = b-a
    w.side(a, 0, zt, -r, 0, 'stone', True, **k); w.side(b, 0, zt, -r, 0, 'stone', False, **k)
    w.flat(a, b, zt, -r, 0, 'stone', False, **k)
    zb, zm0, zm1 = .42, 3.62, 3.98
    # moulded transom bar
    w.extrude(a, b, [(-r, zm0), (-.2, zm0), (-.2, zm0+.1), (-.12, zm0+.14), (-.12, zm0+.24), (-.05, zm0+.3), (-.05, zm1-.02), (-r, zm1+.02)], 'frame', **k)
    n = max(3, round(W/1.25)); e = W/n; room = (a-.3, room_z); lit = rng.random() < .55
    for i in range(n):
        sash(w, a+i*e, a+(i+1)*e, zm1+.02, zt, -r+.13, room, False, 0, lit, .06, kind=2)
    if entry is None:
        w.box(a, b, 0, zb, -r, -.12, 'stone', 'ft', **k)
        for i in range(n):
            sash(w, a+i*e, a+(i+1)*e, zb, zm0, -r+.13, room, False, 0, lit, .06, kind=2)
        return
    if entry == 'deep':       # the open recessed passage in the second bay
        D = 4.2
        w.side(a, 0, zm0, -D, -r, 'dark', True, dens=.12); w.side(b, 0, zm0, -D, -r, 'dark', False, dens=.12)
        w.flat(a, b, zm0, -D, -r, 'dark', False, dens=.12); w.flat(a, b, .06, -D, 0, 'concrete', True, dens=.1)
        m = 4; e = W/m
        for i in range(m):
            sash(w, a+i*e, a+(i+1)*e, .06, 2.5, -D+.13, room, False, 0, True, .09, mat='black', kind=2)
            sash(w, a+i*e, a+(i+1)*e, 2.5, zm0, -D+.13, room, False, 0, True, .07, mat='black', kind=2)
        for x in (a+.55, a+1.7, a+2.85):
            tube(w.s, [w.pt(x, .06, -.35), w.pt(x, .98, -.35)], .022, 'steel')
        for z in (.55, .98):
            tube(w.s, [w.pt(a+.55, z, -.35), w.pt(a+2.85, z, -.35)], .022, 'steel')
        for x in (a+W*.3, a+W*.7):
            w.box(x-.12, x+.12, zm0-.02, zm0, -2.4, -2.1, 'white', 'b', dens=.1)
        return
    D = 1.5
    w.side(a, 0, zm0, -D, -r, 'stone', True, **k); w.side(b, 0, zm0, -D, -r, 'stone', False, **k)
    w.flat(a, b, zm0, -D, -r, 'white', False, dens=.1); w.flat(a, b, .06, -D, 0, 'concrete', True, dens=.08)
    m = 4; e = W/m
    for i in range(m):
        door = i in (1, 2)
        sash(w, a+i*e, a+(i+1)*e, .06, 2.5, -D+.13, room, False, 0, True, .10 if door else .07, mat='black', kind=2)
        sash(w, a+i*e, a+(i+1)*e, 2.5, zm0, -D+.13, room, False, 0, True, .06, mat='black', kind=2)
        if door:
            x = a+2*e+(-.16 if i == 1 else .16)
            tube(w.s, [w.pt(x, .85, -D+.2), w.pt(x, 1.75, -D+.2)], .018, 'steel')
    # flat canopy hung on rods
    w.box(a-.35, b+.35, 3.45, 3.78, 0.0, 1.9, 'black', 'flrtb', dens=.07)
    w.box(a+.2, b-.2, 3.44, 3.45, .3, 1.6, 'white', 'b', dens=.1)
    for x in (a+.1, b-.1):
        tube(w.s, [w.pt(x, 3.78, 1.6), w.pt(x, 5.7, .04)], .02, 'black')


def blade(w, u, z, wd, h, id, d=.12, mat='black', t=.09):
    """Sign hung square to the wall, lettered on both faces."""
    w.box(u-t, u+t, z-h/2, z+h/2, d, d+wd, mat, 'flrtb', dens=.08); w.box(u-.02, u+.02, z+h*.3, z+h*.36, 0, d, mat, 'lrtb', dens=.2); w.box(u-.02, u+.02, z-h*.36, z-h*.3, 0, d, mat, 'lrtb', dens=.2)
    for sg in (-1, 1): w.s.signs.append(dict(id=id, at=w.pt(u+sg*(t+.012), z, d+wd/2), n=w.u*sg, w=wd*.92, h=h*.94))


def tube(s, pts, r, mat, n=6, r1=None, dens=.15, extra=(128, 0, 0, 0)):
    pts = [np.array(p, float) for p in pts]; r1 = r if r1 is None else r1
    m = len(pts)-1; rings = []
    for i, p in enumerate(pts):
        t = pts[min(i+1, m)]-pts[max(i-1, 0)]; t /= max(1e-9, np.linalg.norm(t))
        a = np.cross(t, [0, 0, 1.] if abs(t[2]) < .9 else [1., 0, 0]); a /= np.linalg.norm(a); b = np.cross(t, a)
        R = r+(r1-r)*i/m
        th = np.arange(n+1)*2*np.pi/n
        nn = np.cos(th)[:, None]*a+np.sin(th)[:, None]*b
        rings.append((p+R*nn, nn))
    L = 0
    for i in range(m):
        h = np.linalg.norm(pts[i+1]-pts[i])
        for j in range(n):
            (A, na), (B, nb) = rings[i], rings[i+1]
            c = 2*np.pi*r/n
            s.quad([A[j], A[j+1], B[j+1], B[j]], mat, uv=[(j*c, L), (j*c+c, L), (j*c+c, L+h), (j*c, L+h)],
                   n=[na[j], na[j+1], nb[j+1], nb[j]], dens=dens, extra=extra)
        L += h


def lathe(s, c, prof, mat, n=32, dens=.08, a0=0., a1=2*np.pi, extra=(128, 0, 0, 0)):
    """prof = [(r,z)...] bottom to top, sharp between segments, smooth around."""
    th = np.linspace(a0, a1, n+1); L = 0
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        h = math.hypot(r1-r0, z1-z0); nz, nr = -(r1-r0)/h, (z1-z0)/h
        for i in range(n):
            q, nn = [], []
            for t, r, z in ((th[i], r0, z0), (th[i+1], r0, z0), (th[i+1], r1, z1), (th[i], r1, z1)):
                q.append((c[0]+r*math.cos(t), c[1]+r*math.sin(t), c[2]+z)); nn.append((nr*math.cos(t), nr*math.sin(t), nz))
            u = r0*(a1-a0)/n
            if r1 < 1e-6: q[2] = q[3]
            s.quad(q, mat, uv=[(i*u, L), (i*u+u, L), (i*u+u, L+h), (i*u, L+h)], n=nn, dens=dens, extra=extra)
        L += h


# ------------------------------------------------------------------ Sibley

G, FH, NF = 6.95, 3.55, 4            # ground floor with belt, upper storey, count
WIN_LO, WIN_HI = 1.02, 3.2         # window inside each storey
MAIN = 67.4
MAIN_BAYS = [(1.55, 7.2)]+[(11.05+6.15*i-2.15, 11.05+6.15*i+2.15) for i in range(9)]+[(63.7, 66.5)]      # re-solved with the LiDAR wing line, December 28
CLIN = 62.89
CLIN_BAYS = [(CLIN-1.5-5.35*i-3.95, CLIN-1.5-5.35*i) for i in range(10, -1, -1)]      # u runs from the rear to the corner


def upper_floors(w, L, bays, m0, m1, main):
    for f in range(NF):
        z = G+f*FH
        ops = [(a, b, z+WIN_LO if f else z+.55, z+WIN_HI) for a, b in bays]
        openings(w, 0, L, z, z+FH if f < NF-1 else z+FH+2.2, ops)
        for i, (a, b, lo, hi) in enumerate(ops):
            chicago(w, a, b, lo, hi, z, plain=main and f == 0 and i == 1)
            if f: spandrel(w, a, b, z-FH+WIN_HI+.42, lo-.2)
    ztop = G+NF*FH-FH+WIN_HI
    return crown(w, L, ztop, m0, m1)


def ground_floor(w, L, bays, m0, m1, entries):
    zt = 5.55
    ops = [(a, b, 0, zt) for a, b in bays]; x = 0
    for a, b, *_ in ops+[(L, L)]:
        w.face(x, a, 0, zt, 0, 'stone', dens=.05)
        w.extrude(x, a, [(0, 0), (.06, 0), (.06, .5), (0, .56)], 'stone', m0 if x == 0 else 0, m1 if a == L else 0, dens=.05)
        x = b
    n = 10
    for i in range(n): w.face(L*i/n, L*(i+1)/n, zt, G-.62, 0, 'stone', dens=.055)
    w.extrude(0, L, [(0, G-.62), (.05, G-.62), (.05, G-.5), (.12, G-.46), (.12, G-.38), (.28, G-.24), (.40, G-.2), (.40, G-.07), (.34, G-.04), (0, G+.02)],
              'stone', m0, m1, dens=.05)
    for i, (a, b) in enumerate(bays):
        storefront(w, a, b, zt, entry=entries.get(i))


def clock_tower(s, cx, cy, z0):
    """Pedestal, brick shaft with tall arched bell openings, dials, gabled cap, drum, ribbed copper dome."""
    H = 4.0                                  # half width of the pedestal
    zp = z0+4.9
    def four(h):
        return [Wall(s, (cx-h, cy-h, 0), (1, 0, 0), 3), Wall(s, (cx+h, cy-h, 0), (0, 1, 0), 9), Wall(s, (cx+h, cy+h, 0), (-1, 0, 0), 14), Wall(s, (cx-h, cy+h, 0), (0, -1, 0), 21)]
    for w in four(H):
        L = 2*H
        w.face(0, L, z0-4.6, zp-.5, 0, 'brick', dens=.07)
        for x in (.15, L-1.55):
            w.box(x, x+1.4, z0-1, zp-1.0, 0, .12, 'brick', 'flr', dens=.06)
        w.extrude(0, L, [(0, zp-1.0), (.18, zp-.95), (.18, zp-.75), (.34, zp-.6), (.42, zp-.42), (.42, zp-.25), (.3, zp-.18), (-1.2, zp-.05)], 'stone', 1, 1, dens=.06)
        # round-arched blind dial on the pedestal
        arch(w, L/2, zp-2.55, 1.62, 1.9, 0, .22, 'stone'); disc(w, L/2, zp-2.55, 1.6, .06, 'stone', half=False)
        disc(w, L/2, zp-2.55, .95, .1, 'tan', half=False)
        w.box(L/2-1.9, L/2+1.9, z0-1.0, zp-2.55, .0, .1, 'stone', 'flr', dens=.06)
    h = 2.85; zs, ze = zp-.05, zp+10.2
    dialz, dr = ze-2.35, 1.42
    for w in four(h):
        L = 2*h; o0, o1 = L/2-1.15, L/2+1.15; ob, ot = zs+1.2, dialz-1.1
        w.face(0, o0, zs, ze, 0, 'brick', dens=.06); w.face(o1, L, zs, ze, 0, 'brick', dens=.06)
        w.face(o0, o1, zs, ob, 0, 'brick', dens=.06); w.face(o0, o1, ot, ze, 0, 'brick', dens=.06)
        for x in (-.12, L-1.13):              # corner piers
            w.box(x, x+1.25, zs, ze-.4, 0, .16, 'brick', 'flrt', dens=.06)
        w.side(o0, ob, ot, -.8, 0, 'brick', True, dens=.08); w.side(o1, ob, ot, -.8, 0, 'brick', False, dens=.08)
        w.flat(o0, o1, ot, -.8, 0, 'brick', False, dens=.08); w.flat(o0, o1, ob, -.8, .12, 'stone', True, dens=.08)
        w.box(o0-.1, o1+.1, ob-.3, ob, 0, .2, 'stone', 'flrtb', dens=.06)
        # copper screen: posts, head panel with a curved fret, bars
        for x in (o0+.02, L/2-.42, L/2+.30, o1-.16):
            w.box(x, x+.14, ob, ot, -.42, -.22, 'copper', 'flr', dens=.06)
        w.box(o0, o1, ot-1.0, ot-.82, -.45, -.15, 'copper', 'ftb', dens=.06); w.box(o0, o1, ot-.2, ot, -.45, -.15, 'copper', 'fb', dens=.06)
        for x in np.linspace(o0+.2, o1-.3, 7):
            w.box(x, x+.05, ot-.82, ot-.2, -.4, -.28, 'copper', 'flr', dens=.06)
        for sx in (-1, 1):
            pts = [w.pt(L/2+sx*(.12+.95*t), ot-.85+.55*math.sin(t*math.pi*.9), -.12) for t in np.linspace(0, 1, 9)]
            tube(s, pts, .06, 'copper', 6)
        w.box(o0, o1, ob, ob+.7, -.44, -.36, 'copper', 'ft', dens=.06)
        # dial
        disc(w, L/2, dialz, dr, .10, 'dial', uvdial=True)
        ring(w, L/2, dialz, dr, dr+.17, .16, .02, 'stone')
        for ang, ln, wd in ((math.radians(90-(5+25/60)*30), .78, .1), (math.radians(90-25*6), 1.16, .065)):
            du, dz = math.cos(ang), math.sin(ang); px, pz = -dz, du
            q = [(-.22*du-wd*px, -.22*dz-wd*pz), (ln*du-wd*.3*px, ln*dz-wd*.3*pz), (ln*du+wd*.3*px, ln*dz+wd*.3*pz), (-.22*du+wd*px, -.22*dz+wd*pz)]
            s.quad([w.pt(L/2+a, dialz+b, .15) for a, b in q], 'black', dens=.1)
        # gable moulding rising over the dial, with a keystone
        zc = ze-.45
        for sg in (-1, 1):
            a = (L/2+sg*(h+.18), zc-.55); b = (L/2, zc+.95)
            for lo, hi, d in ((0, .2, .30), (.2, .42, .42)):
                p0, p1, p2, p3 = (a[0], a[1]+lo), (b[0], b[1]+lo), (b[0], b[1]+hi), (a[0], a[1]+hi)
                q = [p0, p1, p2, p3] if sg < 0 else [p1, p0, p3, p2]
                s.quad([w.pt(x, z, d) for x, z in q], 'stone', dens=.05)
                bot = [w.pt(*q[1], 0), w.pt(*q[0], 0), w.pt(*q[0], d), w.pt(*q[1], d)]
                s.quad(bot[::-1], 'stone', dens=.05)
                top = [w.pt(*q[3], d), w.pt(*q[2], d), w.pt(*q[2], -1.2), w.pt(*q[3], -1.2)]
                s.quad(top, 'copper' if hi > .3 else 'stone', dens=.05)
        s.quad([w.pt(0, ze-1.0, 0.01), w.pt(L, ze-1.0, .01), w.pt(L/2, zc+.96, .01), w.pt(L/2, zc+.96, .01)], 'brick', dens=.06,
               uv=[(0, ze), (L, ze), (L/2, ze+1.5), (L/2, ze+1.5)])
        w.box(L/2-.2, L/2+.2, dialz+dr+.05, zc+.5, 0, .34, 'stone', 'flrb', dens=.05)
        for x in (-.32, L-.93):
            w.box(x, x+1.25+.0, ze-.95, ze-.45, 0, .34, 'stone', 'flrtb', dens=.05)
            w.box(x-.08, x+1.33, ze-.45, ze-.18, -.4, .44, 'copper', 'flrtb', dens=.05)
    # floor and back of the belfry, so the openings read dark but not empty
    s.quad([(cx-h, cy-h, zs+1.2), (cx+h, cy-h, zs+1.2), (cx+h, cy+h, zs+1.2), (cx-h, cy+h, zs+1.2)], 'dark', dens=.2)
    s.quad([(cx-h, cy+h, dialz-1.1), (cx+h, cy+h, dialz-1.1), (cx+h, cy-h, dialz-1.1), (cx-h, cy-h, dialz-1.1)], 'dark', dens=.2)
    s.quad([(cx-h, cy-h, ze), (cx+h, cy-h, ze), (cx+h, cy+h, ze), (cx-h, cy+h, ze)], 'copper', dens=.1)
    # octagonal brick drum with small openings, copper scrolls on the corners
    zd = ze-.05; R = 2.66; top = zd+2.75
    for i in range(8):
        a0, a1 = math.radians(22.5+45*i), math.radians(67.5+45*i)
        p0 = np.array([cx+R*math.cos(a0), cy+R*math.sin(a0), 0]); p1 = np.array([cx+R*math.cos(a1), cy+R*math.sin(a1), 0])
        w = Wall(s, p0, p1-p0, i*2.1); L = float(np.linalg.norm(p1-p0))
        w.face(0, L, zd, top-.5, 0, 'brick', dens=.06)
        w.box(L/2-.36, L/2+.36, zd+.75, top-.55, 0, .02, 'dark', 'f', dens=.1)
        for x in (L/2-.5, L/2+.36): w.box(x, x+.14, zd+.7, top-.5, 0, .1, 'stone', 'flr', dens=.06)
        w.extrude(0, L, [(0, top-.5), (.12, top-.46), (.12, top-.3), (.26, top-.16), (.32, top-.02), (-.3, top+.03)], 'copper', .414, .414, dens=.06)
    for i in range(4):
        a = math.radians(45+90*i); c = np.array([cx, cy, 0])
        pts = []
        for t in np.linspace(0, 1, 14):
            r = 3.75-1.15*t+.18*math.sin(t*math.pi*2); pts.append(c+np.array([r*math.cos(a), r*math.sin(a), ze-.15+1.9*t**1.25]))
        tube(s, pts, .2, 'copper', 8, r1=.1)
    # dome with standing seams
    Rd, Hd = 2.62, 3.5; prof = [(Rd*math.cos(t)**.85 if t < 1.56 else .2, Hd*math.sin(t)) for t in np.linspace(0, 1.50, 15)]
    zz = top+.03
    s.grid(lambda u, t: (cx+np.interp(t*14, range(15), [p[0] for p in prof])*math.cos(2*math.pi*u), cy+np.interp(t*14, range(15), [p[0] for p in prof])*math.sin(2*math.pi*u),
                         zz+np.interp(t*14, range(15), [p[1] for p in prof])), 48, 14, 'copper', dens=.07, uvs=(16, 4))
    for i in range(16):
        a = 2*math.pi*i/16
        tube(s, [(cx+(r+.02)*math.cos(a), cy+(r+.02)*math.sin(a), zz+z) for r, z in prof], .06, 'copper', 5, r1=.035)
    z = zz+Hd-.12
    lathe(s, (cx, cy, z), [(.55, 0), (.6, .12), (.42, .25), (.34, .55), (.5, .68), (.46, .8), (.2, .95), (.16, 1.7), (.3, 1.82), (.3, 1.95), (.1, 2.1), (.05, 2.3)], 'copper', 14)
    tube(s, [(cx, cy, z+2.2), (cx, cy, z+5.2)], .045, 'black', 6, r1=.012)
    tube(s, [(cx-.3, cy, z+3.5), (cx+.34, cy, z+3.7)], .02, 'black', 5)


def disc(w, u, z, r, d, mat, half=False, uvdial=False, n=40):
    for i in range(0, n, 2):
        a = [2*math.pi*(i+j)/n for j in range(3)]
        q = [(0, 0)]+[(r*math.cos(t), r*math.sin(t)) for t in a]
        uv = [(.5+.5*x/r, .5+.5*y/r) for x, y in q] if uvdial else q
        w.s.quad([w.pt(u+x, z+y, d) for x, y in q], mat, uv=uv, dens=.08)


def ring(w, u, z, r0, r1, d1, d0, mat, a0=0., a1=2*math.pi, n=32):
    for i in range(n):
        s, t = a0+(a1-a0)*i/n, a0+(a1-a0)*(i+1)/n
        A = lambda r, a, d: w.pt(u+r*math.cos(a), z+r*math.sin(a), d)
        k = dict(dens=.06)
        w.s.quad([A(r0, t, d1), A(r0, s, d1), A(r1, s, d1), A(r1, t, d1)], mat, uv=[(r0*t, r0), (r0*s, r0), (r1*s, r1), (r1*t, r1)], **k)
        w.s.quad([A(r1, t, d1), A(r1, s, d1), A(r1, s, d0), A(r1, t, d0)], mat, **k)
        w.s.quad([A(r0, s, d1), A(r0, t, d1), A(r0, t, d0), A(r0, s, d0)], mat, **k)


def arch(w, u, z, r0, r1, d0, d1, mat):
    ring(w, u, z, r0, r1, d1, d0, mat, 0, math.pi, 20)


def rear(s, p0, p1, H, mat, seed, z0=0., fh=3.55, pitch=4.6):
    """Plain back wall: punched windows only. The back of the block was not studied."""
    p0, p1 = np.array([*p0, 0.]), np.array([*p1, 0.]); L = float(np.linalg.norm(p1-p0)); w = Wall(s, p0, p1-p0, seed*7.3); n = max(1, int(L/pitch)); p = L/n; f = max(1, int((H-z0-2.2)/fh))
    w.face(0, L, z0-(1.6 if z0 == 0 else 0), z0+1.2, 0, mat, dens=.25); z = z0+1.2
    for q in range(f):
        ops = [((i+.5)*p-.95, (i+.5)*p+.95, z+.5, z+2.5) for i in range(n)]; top = z+fh if q < f-1 else H
        openings(w, 0, L, z, top, ops, mat, dens=.2)
        for a, b, lo, hi in ops:
            for u, r in ((a, True), (b, False)): w.side(u, lo, hi, -.22, 0, mat, r, dens=.2)
            w.flat(a, b, hi, -.22, 0, mat, False, dens=.2); w.box(a-.06, b+.06, lo-.12, lo, -.22, .05, 'tan', 'ft', dens=.2)
            sash(w, a, b, lo, hi, -.1, (a-1, z-.4), True, 0, None, .07)
        z = top
    w.extrude(0, L, [(0, H-.5), (.12, H-.42), (.12, H), (-.3, H+.04)], 'cornice', dens=.25)


TW = 67.4                                                             # the tall wing starts here (USGS LiDAR tier)
TALL = [(TW, 0), (95.7, 0), (132.0, 46.6), (112.1, 97.), (106.1, 112.2), (88.4, 105.), (88., 94.8), (68.3, 94.3)]
REAR = [(56.9, 93.7), (55.6, 103.1), (-3., 101.2), (-1.4, 62.9)]


def tower_block(s):
    """The taller 1911/1924 wing: same rhythm, more orange brick. Outline and 50.3 m height from the USGS LiDAR tiers."""
    A, B = TW, 95.7
    w = Wall(s, (A, 0, 0), (1, 0, 0), 59.15); L = B-A
    bays = [(.95+5.5*i, .95+5.5*i+4.1) for i in range(5)]
    ground_floor(w, L, bays, 0, 1, {2: 'canopy'}); w.sign('spectra', sum(bays[2])/2, 3.615, 1.915, 3.0, .24)
    FT, nf = 3.76, 11; s.k = 1.7
    def stack(w, L, bays, f0, f1, z0, mat):
        s.lite = True
        for f in range(f0, f1):
            z = z0+f*FT; ops = [(a, b, z+.95, z+3.05) for a, b in bays]
            openings(w, 0, L, z, z+FT if f < f1-1 else z+FT+1.5, ops, mat, dens=.08)
            for a, b, lo, hi in ops:
                chicago(w, a, b, lo, hi, z, .3, mat, 'tan')
                if f: spandrel(w, a, b, z-FT+3.05+.35, lo-.2, mat)
        s.lite = False
        return z0+(f1-1)*FT+3.05
    zt = stack(w, L, bays, 0, nf, G, 'orange')
    top = crown(w, L, zt, 1, 1, 'orange', .42, .8)
    D = 94.3; k0 = 5                                                  # west side, above the store roof
    w = Wall(s, (A, D, 0), (0, -1, 0), 100); n = 16; p = D/n; b2 = [(p*i+.95, p*(i+1)-.95) for i in range(n)]
    w.face(0, D, G+(k0-1)*FT, G+k0*FT, 0, 'orange', dens=.1)
    stack(w, D, b2, k0, nf, G, 'orange'); crown(w, D, zt, 0, 1, 'orange', .42, .8)
    for (a, b), street in (((TALL[1], TALL[2]), True), ((TALL[2], TALL[3]), True)):
        a, b = np.array(a), np.array(b); L2 = float(np.linalg.norm(b-a)); w = Wall(s, (*a, 0), (*(b-a), 0), 160+a[0]); n = round(L2/5.5); p = L2/n; b3 = [(p*i+.75, p*(i+1)-.75) for i in range(n)]
        ground_floor(w, L2, b3, 0, 0, {4: 'canopy'} if a[0] < 100 else {}); stack(w, L2, b3, 0, nf, G, 'orange'); crown(w, L2, zt, 0, 0, 'orange', .42, .8)
    for i in range(3, 7): rear(s, TALL[i], TALL[i+1], top, 'orange', i)
    c = np.mean(TALL, axis=0)
    for i in range(8): s.quad([(*TALL[i], top-.4), (*TALL[(i+1) % 8], top-.4), (*c, top-.4), (*c, top-.4)], 'roof', dens=.8)
    for x, y, a, b, h in ((74, 49, 19, 15, 5.4), (119, 49, 8, 8, 5.4), (89, 80, 19, 7, 5.4)):
        for p, u, l in (((x, y), (1, 0, 0), a), ((x+a, y), (0, 1, 0), b), ((x+a, y+b), (-1, 0, 0), a), ((x, y+b), (0, -1, 0), b)): Wall(s, (*p, 0), u).face(0, l, top-.4, top+h, 0, 'orange', dens=.3)
        s.quad([(x, y, top+h), (x+a, y, top+h), (x+a, y+b, top+h), (x, y+b, top+h)], 'roof', dens=.6)
    s.k = 1.
    return top


def context(s, x0, y0, u, L, H, depth, mat, seed, shop='stone', floors=None, gap=1.35, winw=1.5):
    """Plain neighbours for the far side of the streets: punched windows, a base and a cornice."""
    w = Wall(s, (x0, y0, 0), u, seed*3.7)
    zb = 4.6; nf = floors or int((H-zb-1)/3.5); fh = (H-zb-1.0)/nf
    n = max(2, int(L/(winw+gap))); p = L/n
    nb = max(2, round(L/5)); e = L/nb
    ops = [(i*e+.35, (i+1)*e-.35, .5, 3.7) for i in range(nb)]
    openings(w, 0, L, 0, zb, ops, shop, dens=.2)
    for a, b, lo, hi in ops:
        for q in ((a, True), (b, False)): w.side(q[0], lo, hi, -.35, 0, shop, q[1], dens=.2)
        w.flat(a, b, hi, -.35, 0, shop, False, dens=.2); w.flat(a, b, lo, -.35, 0, shop, True, dens=.2)
        for j in range(3):
            c = (b-a)/3; sash(w, a+j*c, a+(j+1)*c, lo, hi, -.2, (a-.3, .1), False, 0, True, .07, 'black', 2)
    w.extrude(0, L, [(0, zb-.3), (.16, zb-.25), (.22, zb-.05), (0, zb+.02)], shop, dens=.2)
    for f in range(nf):
        z = zb+f*fh; ops = [((i+.5)*p-winw/2, (i+.5)*p+winw/2, z+.95, z+fh-.55) for i in range(n)]
        openings(w, 0, L, z, z+fh+(1.0 if f == nf-1 else 0), ops, mat, dens=.2)
        for a, b, lo, hi in ops:
            for q in ((a, True), (b, False)): w.side(q[0], lo, hi, -.22, 0, mat, q[1], dens=.15)
            w.flat(a, b, hi, -.22, 0, mat, False, dens=.15)
            w.box(a-.08, b+.08, lo-.14, lo, -.22, .06, 'tan', 'flrtb', dens=.15)
            sash(w, a, b, lo, hi, -.1, (a-1, z), True, float(rng.choice([0, 0, .3, .5])), None, .06, 'white' if seed % 2 else 'frame')
    w.extrude(0, L, [(0, H-.7), (.12, H-.65), (.12, H-.5), (.4, H-.25), (.45, H-.05), (-.3, H)], 'tan' if seed % 3 else 'cornice', 1, 1, dens=.15)
    a, b = w.pt(0, 0), w.pt(L, 0); back = -w.n*depth
    for p0, p1 in ((b, b+back), (a+back, a)):
        v = Wall(s, p0, p1-p0, 50+seed); v.face(0, depth, 0, H-.1, 0, 'brick' if mat in ('stucco', 'tan') else mat, dens=.5)
    s.quad([a+[0, 0, H-.2], b+[0, 0, H-.2], b+back+[0, 0, H-.2], a+back+[0, 0, H-.2]], 'roof', dens=1.)


def tree(s, x, y, seed, h=6.5):
    r = np.random.default_rng(seed)
    def branch(p, d, L, rad, lev):
        n = 4 if lev < 2 else 3; pts = [p]
        for i in range(n):
            d = d+r.normal(0, .10+.05*lev, 3)+np.array([0, 0, .07]); d /= np.linalg.norm(d); pts.append(pts[-1]+d*L/n)
        tube(s, pts, rad, 'bark', 6 if lev == 0 else 4 if lev < 3 else 3, r1=rad*.55, dens=.5)
        if lev == 4: return
        kids = [4, 4, 3, 3][lev]
        for i in range(kids):
            t = r.uniform(.45, 1.0) if i < kids-1 else 1.; j = min(n, max(1, int(round(t*n))))
            ax = r.normal(0, 1, 3); ax -= d*ax.dot(d); ax /= np.linalg.norm(ax); sp = r.uniform(.35, .75)
            branch(pts[j], d*math.cos(sp)+ax*math.sin(sp), L*r.uniform(.55, .78), rad*.55*(1 if j == n else .8), lev+1)
    branch(np.array([x, y, .15]), np.array([0., 0, 1]), h*.36, .075, 0)


def street(s):
    k = .14
    def sheet(x0, x1, y0, y1, z, mat, dens, step=14.):
        nx, ny = max(1, round((x1-x0)/step)), max(1, round((y1-y0)/step))
        for i in range(nx):
            for j in range(ny):
                a, b, c, d = x0+(x1-x0)*i/nx, x0+(x1-x0)*(i+1)/nx, y0+(y1-y0)*j/ny, y0+(y1-y0)*(j+1)/ny
                s.quad([(a, c, z), (b, c, z), (b, d, z), (a, d, z)], mat, uv=[(a, c), (b, c), (b, d), (a, d)], dens=dens)
    # Main St kerbs at y=-5.2 and y=-20.2; Clinton kerbs at x=-4.6 and x=-15.6
    N, S_, E, W = -5.2, -22.6, -4.6, -15.6; R = 3.2; far = 150
    sheet(-60, far, -23.4, -4, 0, 'asphalt', .14); sheet(-17, -3, -4, 75, 0, 'asphalt', .16); sheet(-17, -3, -75, -23.4, 0, 'asphalt', .3)
    def walk(x0, x1, y0, y1, corner, dens):
        """Pavement slab with one rounded corner: corner = (cx,cy) signs of the street corner."""
        sx, sy = corner; cx, cy = (x0 if sx < 0 else x1), (y0 if sy < 0 else y1)
        ox, oy = cx-sx*R, cy-sy*R
        # body: two rects + quarter fan
        xa, xb = (x0+R, x1) if sx < 0 else (x0, x1-R)
        sheet(xa, xb, y0, y1, k, 'concrete', dens)
        ya, yb = (y0+R, y1) if sy < 0 else (y0, y1-R)
        c0, c1 = (x0, x0+R) if sx < 0 else (x1-R, x1)
        sheet(c0, c1, ya, yb, k, 'concrete', dens)
        base = math.atan2(sy, sx)-math.pi/4; pts = [(ox+R*math.cos(base+math.pi/2*i/10), oy+R*math.sin(base+math.pi/2*i/10)) for i in range(11)]
        for i in range(0, 10, 2):
            q = [(ox, oy)]+pts[i:i+3]; s.quad([(a, b, k) for a, b in q], 'concrete', uv=q, dens=dens)
        # granite kerb: along x edge, arc, along y edge
        ex, ey = (x1 if sx < 0 else x0), (y1 if sy < 0 else y0)
        pa, pb = [(ex, cy), (ox, cy)], [(cx, oy), (cx, ey)]
        arc = pts if math.hypot(pts[0][0]-ox, pts[0][1]-cy) < .1 else pts[::-1]
        path = [pa[0]]
        for t in range(1, 13): path.append((ex+(ox-ex)*t/12, cy))
        path += arc[1:]
        for t in range(1, 9): path.append((cx, oy+(ey-oy)*t/8))
        inside = np.array([(x0+x1)/2, (y0+y1)/2]); L = 0
        for a, b in zip(path, path[1:]):
            a, b = np.array(a), np.array(b); t = b-a; l = np.linalg.norm(t)
            if l < 1e-4: continue
            t /= l; nr = np.array([t[1], -t[0]])
            if nr.dot((a+b)/2-inside) < 0: a, b, nr, t = b, a, -nr, -t
            nr = np.array([t[1], -t[0]])
            w = Wall(s, (*a, 0), (*t, 0), L)
            w.extrude(0, l, [(.0, 0), (-.015, k-.02), (-.035, k+.004), (-.19, k+.006), (-.19, k-.002)], 'granite', seg=20, dens=.09); L += l
    walk(E, far, N, 80, (-1, -1), .11)
    walk(E, far, -75, S_, (-1, 1), .2)
    walk(-60, W, N, 80, (1, -1), .3)
    walk(-60, W, -75, S_, (1, 1), .3)
    # paint, 3 mm above the road. uv in metres drives the wear pattern
    z = .006
    def line(x0, x1, y0, y1, mat='paint'):
        s.quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], mat, uv=[(x0, y0), (x1, y0), (x1, y1), (x0, y1)], dens=.2)
    for i in range(10): line(-3.2+.0, -.6, N-1.35-1.62*i-.0, N-.75-1.62*i)          # crossing over Main, east side
    for i in range(10): line(-3.2-19.6+2.2, -17.8, N-1.35-1.62*i, N-.75-1.62*i)
    for i in range(7): line(E-1.4-1.6*i, E-.8-1.6*i, -4.2, -1.6)                    # crossing over Clinton
    for i in range(7): line(E-1.4-1.6*i, E-.8-1.6*i, S_-3.4, S_-.8)
    line(.6, 1.05, -13.8, N-.3)
    for x0, x1 in ((3, 60), (60, 140)):
        line(x0, x1, -13.88, -13.78, 'yellow'); line(x0, x1, -14.08, -13.98, 'yellow')
        line(x0, x1, -7.35, -7.25); line(x0, x1, S_+1.95, S_+2.05)
        n = int((x1-x0)/10)
        for i in range(n): line(x0+i*10, x0+i*10+3, -10.65, -10.55); line(x0+i*10, x0+i*10+3, -17.25, -17.15)
        s.quad([(x0, S_+.35, z-.002), (x1, S_+.35, z-.002), (x1, S_+1.95, z-.002), (x0, S_+1.95, z-.002)], 'green',
               uv=[(x0, 0), (x1, 0), (x1, 1.6), (x0, 1.6)], dens=.2)
    # furniture
    for x in (11.4, 38, 64, 90, 116): lamp(s, x, N+.75, (0, -1))
    for x in (24, 51, 77, 103): lamp(s, x, S_-.75, (0, 1))
    signal(s, E+.9, N+1.0)
    for i, x in enumerate((17.0, 26.6, 45.0, 55.3, 72, 82, 100)):
        s.quad([(x-.75, N+.55, k+.004), (x+.75, N+.55, k+.004), (x+.75, N+2.05, k+.004), (x-.75, N+2.05, k+.004)], 'dark', dens=.1)
        tree(s, x, N+1.3, 40+i, 6.2+.5*(i % 3))
    for i, x in enumerate((14, 33, 60, 85)): tree(s, x, S_-1.4, 80+i, 6.8)
    hydrant(s, 14.6, N+.7)
    for x in (12.55, 13.35): bin_(s, x, N+1.0)
    for x in (30.3, 34.6, 58.6): planter(s, x, N+3.6)


def lamp(s, x, y, out):
    """Black double-arm LED street light, as in the photo."""
    lathe(s, (x, y, .14), [(.19, 0), (.19, .05), (.13, .12), (.11, .5), (.085, .56)], 'black', 12)
    tube(s, [(x, y, .6), (x, y, 8.2)], .08, 'black', 10, r1=.06)
    lathe(s, (x, y, 8.2), [(.065, 0), (.065, .1), (0, .13)], 'black', 8)
    for sg in (-1, 1):
        ex = np.array([out[1], out[0], 0])*sg if out[0] else np.array([sg, 0, 0.])
        p = np.array([x, y, 7.9]); tube(s, [p, p+ex*.5+[0, 0, .14], p+ex*.95+[0, 0, .16]], .03, 'black', 6)
        c = p+ex*1.2+np.array([0, 0, .17]); f = np.array([ex[1], -ex[0], 0])*.16; e = ex*.34
        w = Wall(s, c-e-f*0-np.array([0, 0, .04])+(-np.cross(e/np.linalg.norm(e), [0, 0, 1])*.16), e)
        w.box(0, .68, 0, .075, 0, .32, 'black', 'flrt', dens=.2); w.flat(0, .68, 0, 0, .32, 'white', False, dens=.2)


def signal(s, x, y):
    lathe(s, (x, y, .14), [(.24, 0), (.24, .06), (.17, .16), (.15, .9), (.12, 1.0)], 'black', 14)
    tube(s, [(x, y, 1.1), (x, y, 7.6)], .115, 'black', 12, r1=.09)
    tube(s, [(x, y, 6.1), (x-.05, y-4, 6.5), (x-.1, y-9.2, 6.75)], .085, 'black', 10, r1=.05)
    for dy in (-5.4, -8.6):
        head(s, x-.1, y+dy, 6.15, (-1, 0)); head(s, x-.1, y+dy, 6.15, (1, 0))
    head(s, x-.22, y, 3.4, (-1, 0), small=True)


def head(s, x, y, z, dr, small=False):
    d = np.array([*dr, 0.]); u = np.cross([0, 0, 1], d)
    w = Wall(s, np.array([x, y, 0])-u*.17+d*.0, u)
    h = .95 if not small else .42
    w.box(0, .34, z-h/2, z+h/2, 0, .2, 'yellow' if not small else 'black', 'flrtb', dens=.12)
    cols = [40, 90, 150] if not small else [200]
    for i, c in enumerate(cols):
        zz = z+h/2-.17-(i*.31)
        disc(w, .17, zz, .115, .205, 'dark', n=16)
        ring(w, .17, zz, .115, .14, .34, .2, 'black', .1, math.pi-.1, 10)
    if not small:
        zz = z+h/2-.17-.62
        q = [(.0, .0)]+[(0, 0)]
        for i in range(0, 16, 2):
            a = [2*math.pi*(i+j)/16 for j in range(3)]
            s.quad([w.pt(.17, zz, .21)]+[w.pt(.17+.1*math.cos(t), zz+.1*math.sin(t), .21) for t in a], 'white', extra=(255, 9, 0, 0), dens=.3)


def hydrant(s, x, y):
    lathe(s, (x, y, .14), [(.16, 0), (.16, .05), (.11, .06), (.11, .42), (.14, .43), (.14, .48), (.115, .49), (.11, .58), (.06, .66), (.035, .67), (.035, .72), (0, .73)], 'orange', 16)
    for a in (0, math.pi/2, math.pi):
        d = np.array([math.cos(a), math.sin(a), 0]); p = np.array([x, y, .47]); tube(s, [p, p+d*.18], .055, 'orange', 8)


def bin_(s, x, y):
    w = Wall(s, (x-.3, y-.33, 0), (1, 0, 0))
    w.box(0, .6, .14, 1.32, -.66, 0, 'black', 'flrt', dens=.1); w.box(.08, .52, 1.0, 1.18, 0, .02, 'steel', 'flrtb', dens=.1)
    w.box(.06, .54, .4, .9, 0, .006, 'dark', 'f', dens=.1)


def planter(s, x, y):
    lathe(s, (x, y, .14), [(.32, 0), (.36, .06), (.42, .55), (.46, .58), (.46, .64), (.38, .64), (.36, .55), (0, .55)], 'granite', 20)


def flag(s, x, y, z):
    a = np.array([x, y, z]); d = np.array([0, -.72, .69]); L = 2.7
    tube(s, [a, a+d*L], .028, 'steel', 8); lathe(s, tuple(a+d*L), [(.0, -.05), (.05, 0), (0, .05)], 'yellow', 8)
    lathe(s, (x, y-.03, z-.12), [(.07, 0), (.07, .2)], 'black', 8)
    W, H = 2.1, 1.25; top = a+d*(L-.08)
    # cloth hangs from the pole: fly droops, folds gather along the drop
    def f(u, t):
        p = top-d*(H*t)                       # along the pole
        drop = W*u; fold = .13*math.sin(u*7+t*2.6)*min(1, u*2.2)+.05*math.sin(u*17+t*5)*u
        return (p[0]+fold+.16*u, p[1]-.10*u*(1-t)+.25*drop*.25+.05*math.sin(u*9+t*3)*u, p[2]-drop*.93)
    n0 = len(s.P); s.grid(f, 18, 8, 'flag', dens=.08)
    for q in range(n0, len(s.P)):
        e = s.X[q]; e[:, 0] = np.clip(s.UV[q][:, 0]*255, 0, 255)
        # u is fly distance from the pole; t runs from the pole tip downward.
        # The flag image has its canton at (0, 1) in Three.js UV coordinates.
        s.UV[q][:, 1] = 1-s.UV[q][:, 1]


# parked and waiting cars: body (car_core.mjs), paint, x, y, heading in degrees, wheel style
CARS = [('crossover', 0xb9bcbf, 4.6, -8.75, 180, 1), ('sedanM', 0x5d1418, 23.4, -6.4, 180, 2), ('suv3', 0x16181b, 30.6, -6.45, 180, 3), ('sedanC', 0xd9dad6, 48.6, -6.4, 180, 4),
        ('crossoverB', 0x1f3657, 66.5, -6.4, 180, 5), ('wagon', 0x6b6f73, 77, -6.4, 180, 6), ('hatch', 0x8d9195, 93, -6.4, 180, 7), ('crossCoupe', 0xe2e3e1, 34, -19.4, 0, 8), ('sedanM', 0x2b2e31, 58, -19.4, 0, 9),
        ('crossover', 0x7d1015, 41, -12.2, 180, 10), ('suv3', 0x9a9da1, 84, -15.6, 0, 11), ('sedanC', 0x24508a, -13.2, 14, 270, 12)]


def cars(s):
    """Rough stand-ins, only so the light bake darkens the road under each car. The viewer draws the real bodies."""
    for name, _, x, y, a, _ in CARS:
        c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); f = np.array([c, k, 0]); l = np.array([-k, c, 0]); o = np.array([x, y, 0])
        for hl, hw, z0, z1, off in ((2.25, .86, .24, .85, 0), (1.15, .66, .85, 1.42, -.25), (.30, .84, .01, .4, 1.4), (.30, .84, .01, .4, -1.35)):
            m = o+f*off
            for ax, bx, n1, n2 in ((f, l, hl, hw), (l, -f, hw, hl), (-f, -l, hl, hw), (-l, f, hw, hl)):
                w = Wall(s, m-ax*n1-bx*n2, ax); w.face(0, 2*n1, z0, z1, 0, 'proxy', dens=.4)
            w = Wall(s, m-f*hl-l*hw, f); w.flat(0, 2*hl, z1, -2*hw, 0, 'proxy', True, dens=.4); w.flat(0, 2*hl, z0, -2*hw, 0, 'proxy', False, dens=.4)


def roofs(s, top):
    z = top-.55; s.quad([(0, 0, z), (MAIN, 0, z), (MAIN, 93.9, z), (-2.5, 100, z)], 'roof', uv=[(0, 0), (MAIN, 0), (MAIN, 94), (0, 100)], dens=.35)
    # parapet backs
    v = Wall(s, (MAIN, .36, 0), (-1, 0, 0)); v.face(0, MAIN-.36, z, top, 0, 'roof', dens=.3)
    v = Wall(s, (.36, .36, 0), (0, 1, 0)); v.face(0, 61.6, z, top, 0, 'roof', dens=.3)
    for x, y, a, b, h in ((14, 22, 7, 5, 2.4), (26, 34, 5, 4, 2), (44, 26, 9, 5, 2.8), (12, 44, 4, 4, 3.4)):
        for p, u in (((x, y), (1, 0, 0)), ((x+a, y), (0, 1, 0)), ((x+a, y+b), (-1, 0, 0)), ((x, y+b), (0, -1, 0))):
            Wall(s, (*p, 0), u).face(0, a if u[0] else b, z, z+h, 0, 'steel', dens=.3)
        s.quad([(x, y, z+h), (x+a, y, z+h), (x+a, y+b, z+h), (x, y+b, z+h)], 'steel', dens=.4)


def liberty_pole(s, x=176., y=6.):
    """The Liberty Pole seen down Main Street: a tapering mast and its cable fan (58 m, owner registry)."""
    tube(s, [(x, y, 0), (x, y, 58)], .55, 'steel', 10, r1=.12, dens=1.)
    for i in range(24):
        a = 2*math.pi*i/24; R = 11+3*math.sin(i*2.3)
        tube(s, [(x+R*math.cos(a), y+R*math.sin(a), 3), (x, y, 26+30*(i % 12)/12)], .03, 'steel', 3, dens=2.)


def sibley(s):
    m = Wall(s, (0, 0, 0), (1, 0, 0)); c = Wall(s, (0, CLIN, 0), (0, -1, 0), 31.3)
    # the food hall: copper letters standing on a dark ledge over the recessed doors, a lozenge sign on either pier (seen in the 2021 opening photo)
    a, b = MAIN_BAYS[1]; m.box(a-.25, b+.25, 3.62, 3.9, 0, .85, 'black', 'flrtb', dens=.07); m.box(a-.35, b+.35, 3.9, 3.98, 0, .95, 'black', 'flrtb', dens=.07); m.sign('mercantile', (a+b)/2, 4.42, .8, 4.3, .9)
    for u in (a-.75, b+.75): blade(m, u, 4.6, .8, 1.5, 'mercantile-blade')
    a, b = MAIN_BAYS[5]; m.sign('sibley', (a+b)/2, 3.615, 1.915, 3.4, .25)
    for i, n in ((2, 'mercantile-window'), (3, 'duke'), (4, 'boa'), (6, 'rit'), (7, 'aker'), (8, 'citizens')): a, b = MAIN_BAYS[i]; m.sign(n, (a+b)/2, 5.93 if n in ('boa', 'citizens', 'aker', 'rit') else 3.1, .015 if n in ('boa', 'citizens', 'aker', 'rit') else -.27, 3.2, .42)
    ground_floor(m, MAIN, MAIN_BAYS, 1, 0, {1: 'deep', 5: 'canopy'}); ground_floor(c, CLIN, CLIN_BAYS, 0, 1, {})
    top = upper_floors(m, MAIN, MAIN_BAYS, 1, 0, True); upper_floors(c, CLIN, CLIN_BAYS, 0, 1, False)
    for a, b in zip(MAIN_BAYS, MAIN_BAYS[1:]):                                        # small wall lights on the piers
        lathe(s, ((a[1]+b[0])/2, -.09, G+2.75), [(0, 0), (.06, 0), (.06, .2), (0, .2)], 'black', 10)
    roofs(s, top); clock_tower(s, 38.7, 4.65, top-.1); tower_block(s)
    for a, b, q in ((TALL[7], REAR[0], 11), (REAR[0], REAR[1], 12), (REAR[1], REAR[2], 13), (REAR[2], REAR[3], 14)): rear(s, a, b, top, 'brick', q)
    for x in (8.05, 32.6, 57.2): flag(s, x, -.02, 8.6)
    skirt(s, [(0, 62.9), (0, 0), (95.7, 0), (132., 46.6), (112.1, 97.)])


def skirt(s, pts, depth=1.6, mat='stone'):
    """The street slopes; the plinth carries on below the model's zero so no gap can show."""
    for a, b in zip(pts, pts[1:]):
        a, b = np.array(a, float), np.array(b, float); L = float(np.linalg.norm(b-a)); n = max(1, round(L/9)); w = Wall(s, (*a, 0), (*(b-a), 0))
        for i in range(n): w.face(L*i/n, L*(i+1)/n, -depth, 0, .06, mat, dens=.3)


def build():
    s = Scene(); sibley(s)
    # stand-ins across the streets
    y = -30.5; s.k = 1.6
    for x0, L, H, mt, sd, sh in ((-4, 17, 17.5, 'red', 1, 'stone'), (13, 22, 31, 'tan', 2, 'stone'), (35, 14, 14.5, 'brick', 3, 'tan'),
                                 (49, 26, 38, 'stucco', 4, 'granite'), (75, 18, 19, 'red', 5, 'stone'), (93, 30, 26, 'tan', 6, 'stone'), (123, 26, 16, 'red', 7, 'stone')):
        context(s, x0+L, y, (-1, 0, 0), L, H, 24, mt, sd, sh)
    x = -20.4
    for y0, L, H, mt, sd in ((0, 20, 15.5, 'tan', 8), (20, 18, 13, 'red', 9), (38, 24, 27, 'stucco', 10)):
        context(s, x, y0, (0, 1, 0), L, H, 22, mt, sd)
    context(s, -60+39.6, -30.5, (-1, 0, 0), 32, 13, 24, 'red', 11)
    w = Wall(s, (-20.4, -57, 0), (0, 1, 0), 9); w.face(0, 26.5, 0, 13, 0, 'red', dens=.5)
    context(s, -52, 0, (1, 0, 0), 31.6, 24, 1, 'tan', 12)
    w = Wall(s, (-4, -30.5, 0), (0, -1, 0), 9); w.face(0, 31.6, 0, 17.5, 0, 'red', dens=.5)
    # beyond the plaza to the east, and the end of the view
    context(s, 205, -30, (0, 1, 0), 60, 18, 20, 'red', 13)
    context(s, 150, 100, (1, 0, 0), 50, 14, 20, 'brick', 14)
    s.quad([(-90, -100, -.03), (330, -100, -.03), (330, 160, -.03), (-90, 160, -.03)], 'concrete', dens=2.)
    for x0, y0, L, H, mt, sd in ((-62, 82, 40, 20, 'red', 15), (-16, 104, 44, 27, 'tan', 16), (32, 108, 40, 17, 'brick', 17), (100, 104, 34, 30, 'stucco', 18), (178, 62, 46, 21, 'tan', 20)):
        context(s, x0, y0, (1, 0, 0), L, H, 14, mt, sd)
    context(s, 214, 34, (0, 1, 0), 40, 34, 14, 'stucco', 21); context(s, -88, 24, (0, 1, 0), 50, 28, 14, 'brick', 22); context(s, -30, -80, (1, 0, 0), 34, 24, 14, 'tan', 23)
    liberty_pole(s); s.k = 1.
    street(s); cars(s)
    return s


def arrays(s):
    return (np.array(s.P, np.float32), np.array(s.N, np.float32), np.array(s.T, np.float32), np.array(s.UV, np.float32),
            np.array(s.M, np.uint16), np.array(s.X, np.uint8), np.array(s.D, np.float32))


if __name__ == '__main__':
    s = build(); P, N, T, UV, M, X, D = arrays(s)
    print(len(P), 'quads'); print({MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(MATS)))})
    print(P.reshape(-1, 3).min(0), P.reshape(-1, 3).max(0), np.isfinite(P).all())
