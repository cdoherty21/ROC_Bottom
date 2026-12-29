"""Kenneth B. Keating Federal Building and U.S. Courthouse, 100 State Street (1973, Samuel Paul and Seymour Jarmul).

Outline: OSM (ODbL). Heights: USGS LiDAR counted from State Street. Read by eye from GSA's 2007 photograph (Federal Judicial Center), a U.S. Attorney's
Office photograph, a news photograph of the entrance (WXXI, 2026), a stock photograph of the State Street side and GSA's photographs of the sculpture.
No photo pixels are used. Frame: x along State Street to the south-east, y away from the street. The rear, the south-east side and the roofs are estimates.
Bay count in the photographs: tower 4 by 9 bays, 8 slots a bay, 5 storeys of slots over a glass ground floor; low block 5 bays on State Street.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, ring
from downtown import K, fixed, loop
from midtown import local
from towers import edge, SMOKE
from deco import lid, prism
from civic import Q, box
from fitzhugh import flat_roof

P = [(-1461.694, 583.645), (-1444.353, 554.678), (-1424.451, 566.519), (-1415.787, 552.052), (-1430.034, 543.581), (-1408.971, 508.406), (-1357.467, 539.014), (-1378.723, 574.518), (-1393.6, 565.678), (-1401.915, 579.566), (-1382.544, 591.09), (-1400.033, 620.295), (-1401.973, 619.144), (-1447.398, 592.148)]
O = local(P, P[0], P[1]); BASE, LIFT = 1.5, 3.6; M, G, B = 'keating_marble', 'granite', 'keating_black'
TX, TY = 33.8, 71.73                                                    # tower, edge of the roof slab
LX0, LX1, LY0, LY1 = 50.65, 91.7, 6.59, 66.5                            # low block
KY0, KY1 = 23.16, 49.2                                                  # entrance link between them
IN, OUT_, PW = 1.9, .6, 1.2                                             # wall behind the slab edge, pier in front of the wall, pier width
SOF, TOP = 22.75, 24.4; LSOF, LTOP = 8.15, 9.8; DEEP = 3.75              # soffits and slab tops; the rear yard lies 3.6 m below the street
SILL, FL, WH = 4.7, 3.66, 2.65; HEAD = 3.05
C0 = 42.2                                                               # middle of the entrance
# game ground in the court, cm above BASE: rows every 2 m from y = -8, columns every 2 m from x = 36.2 (sampled in the game, December 28, 2026)
COURT = [[-35, -40, -43, -44, -44, -42, -40], [-25, -33, -37, -38, -38, -36, -33], [-16, -25, -31, -34, -33, -30, -25], [-8, -19, -26, -29, -29, -25, -18], [-2, -13, -21, -25, -25, -21, -14], [2, -8, -17, -22, -22, -18, -11], [5, -5, -14, -19, -20, -16, -8], [7, -4, -12, -17, -17, -13, -6], [7, -2, -10, -14, -15, -11, -4], [8, -1, -8, -12, -12, -8, -1], [9, 0, -6, -9, -9, -6, 1], [10, 2, -4, -6, -6, -3, 3], [11, 5, -1, -4, -4, -1, 4], [13, 7, 2, -1, -1, 2, 6], [14, 9, 5, 3, 2, 4, 8], [16, 12, 8, 6, 6, 8, 10], [17, 14, 11, 10, 10, 11, 13]]
inset = lambda q, d: box(q[0][0]+d, q[1][0]-d, q[0][1]+d, q[2][1]-d)
TOW, LOWB = box(0, TX, 0, TY), box(LX0, LX1, LY0, LY1)
SC = (78., -.4)                                                         # sculpture
PLANT = [(C0-3.8, 12.6), (C0-.3, 10.6), (C0-.3, 15.2), (C0+3.8, 12.6)]


def slab(w, a, b, z0, z1, m0, m1, marks=()):
    """Marble edge of the overhanging roof, its soffit and a low inner parapet; marks = dark slots over the piers."""
    w.extrude(a, b, [(-IN-.05, z0), (-.09, z0), (-.09, z0+.07), (0, z0+.07), (0, z1), (-.4, z1+.02), (-.4, z1-.32)], M, m0, m1, dens=.12)
    [w.box(u-.05, u+.05, z0+.07, z0+.62, 0, .012, 'black', 'f', dens=.3) for u in marks]


def piers(n, L, first=True, last=True):
    e = (L-(first+last-1)*PW)/n; o = 0 if first else -PW; return [(i*e+o, i*e+o+PW) for i in range(n+1)]


def ground(w, a, b, d, h, n, lit=None, kind=0, lip=0.):
    """Street-level glass set back behind the piers, with a dark ceiling."""
    e = (b-a)/n; w.box(a, b, 0, .22, d-.1, d+.08, G, 'ft', **K)
    for i in range(n): fixed(w, a+i*e, a+(i+1)*e, .22, h, d+.05, B, (a-.5, 0), kind, lit, .06)
    w.flat(a, b, h, d, lip, 'dark', False, **Q)


def tower_wall(w, L, n, hide=None):
    """Marble grid: piers the whole height, five rows of deep slots between marble fins. hide = (u0, u1): part standing against the low entrance link."""
    ps = piers(n, L); k = dict(dens=.16)
    for i, (a, b) in enumerate(ps):
        hid = hide and hide[0] < a and b < hide[1]; w.box(a, b, LTOP-.4 if hid else HEAD, SOF, 0, OUT_, M, 'flr', **Q)
        if not hid: w.box(a, b, -DEEP, HEAD, -1.2, OUT_, M, 'flr', **Q)
    for (_, a), (b, _) in zip(ps, ps[1:]):
        hid = hide and hide[0] < a and b < hide[1]; m = 8; f = .34; o = (b-a-(m-1)*f)/m; z = HEAD
        for r in range(5):
            lo, hi = SILL+r*FL, SILL+r*FL+WH
            if hid and hi < LTOP: z = hi; continue
            if hid and lo < LTOP: lo = LTOP+.2
            w.face(a, b, z, lo, 0, M, **Q); z = hi; e = o+f
            for j in range(m):
                x = a+j*e; y = x+o; w.side(x, lo, hi, -.62, 0, M, True, **k); w.side(y, lo, hi, -.62, 0, M, False, **k); w.flat(x, y, lo, -.62, 0, M, True, dz=.05, **k); w.flat(x, y, hi, -.62, 0, M, False, **k)
                if j < m-1: w.face(y, y+f, lo, hi, 0, M, **k)
                sc.glass(w, x, y, lo+.04, hi, -.56, SMOKE, (a-.4, lo-.9), float(sc.rng.choice([0, 0, 0, .3, .5])), None); w.box(x, y, lo, lo+.05, -.6, -.53, B, 'ft', dens=.3)
        w.face(a, b, z, SOF, 0, M, **Q)
        if not hid: ground(w, a, b, -1.2, HEAD, 4)


def low_wall(w, L, n, blank=False, first=True, last=True, m=14):
    """Free marble piers with black metal between them: a tall row of fins over a plain band over glass."""
    ps = piers(n, L, first, last); H = 2.85; Z = 4.15
    for i, (a, b) in enumerate(ps):
        if (i == 0 and not first) or (i == n and not last): continue
        w.box(a, b, -DEEP, LSOF, -1.0, OUT_, M, 'flr', **Q)
    for (_, a), (b, _) in zip(ps, ps[1:]):
        w.box(a, b, LSOF-.3, LSOF, -.5, -.02, B, 'fb', **Q)
        if blank: w.face(a, b, H, LSOF-.3, -.1, B, **Q); [w.box(a+(b-a)*i/5-.012, a+(b-a)*i/5+.012, H, LSOF-.3, -.1, -.085, 'black', 'f', dens=.4) for i in range(1, 5)]
        else:
            w.box(a, b, H, Z, -.5, -.08, B, 'ft', **Q); e = (b-a)/m
            for j in range(m): sc.glass(w, a+j*e, a+(j+1)*e, Z, LSOF-.3, -.42, SMOKE, (a-.4, Z-.9), 0., None)
            for j in range(m+1): x = min(max(a+j*e, a+.08), b-.08); w.box(x-.08, x+.08, Z-.12, LSOF-.28, -.42, .0, B, 'flrb', dens=.16)
        ground(w, a, b, -1.0, H, 4, lip=-.1 if blank else -.08)


def entrance(s):
    """The court side of the link: black panels, two marble strips, the name on a projecting band, a wall of doors."""
    w = edge(s, (TX-IN, KY0+1.6), (LX0+IN, KY0+1.6), 400.); X = lambda x: x-(TX-IN); L = LX0+IN-TX+IN; c = X(C0); h = 3.81; Z = 3.4; k = dict(dens=.1)
    w.face(0, L, Z, LSOF, 0, B, **k); w.face(L, L+1.1, 0, LSOF, 0, B, **k); w.side(L, 0, Z, -1.2, 0, B, False, **k); w.side(0, 0, Z, -1.2, 0, B, True, **k); w.box(0, L, LSOF-.22, LSOF-.0, 0, .05, 'black', 'fb', **Q)
    for i in range(-7, 8):
        u = c+i*1.27
        if .1 < u < L-.1 and i % 6 != 3: w.box(u-.01, u+.01, Z, LSOF-.22, 0, .008, 'black', 'f', dens=.4)
    for g in (-1, 1): u = c+g*h; w.box(u-.29, u+.29, Z, LSOF-.0, 0, .16, M, 'flrb', **K); w.box(u-.33, u+.33, 0, 2.62, -1.2, .1, M, 'flr', **K); w.box(u-.05, u+.05, LSOF+.07, LSOF+.62, 1.6, 1.612, 'black', 'f', dens=.3)
    ring(w, c, 6.95, .5, .56, .05, 0, 'panel', n=28); ring(w, c, 6.95, .36, .385, .04, 0, 'panel', n=24)
    w.box(c-5.65, c+5.65, 2.62, 3.42, -1.2, .95, B, 'flrtb', **K); w.box(c-5.66, c+5.66, 2.6, 2.66, .9, .97, 'panel', 'fb', dens=.2); w.sign('keating_name', c, 3.04, .97, 7.9, .3)
    for a, b in ((0, c-5.65), (c+5.65, L)): w.flat(a, b, Z, -1.2, 0, 'dark', False, **Q)
    e = -1.2; D = c-h+.33; w.box(0, L, 2.55, Z, e-.1, e+.05, B, 'f', **Q)
    for a, b, n in ((0, c-h-.33, 3), (c+h+.33, L, 3)): [fixed(w, a+(b-a)*i/n, a+(b-a)*(i+1)/n, .06, 2.55, e+.06, B, (a-.5, 0), 0, True, .07) for i in range(n)]
    x = D
    for wd, door in ((1.02, 1), (1.3, 0), (.42, 0), (.74, 1), (.74, 1), (.42, 0), (1.3, 0), (1.02, 1)):
        wd *= (2*h-.66)/6.96; fixed(w, x, x+wd, .04, 2.55, e+.08+.04*door, B, (D-.4, 0), 2, True, .1 if door else .06); x += wd
        if door: q = x-.16 if x < c+.2 else x-wd+.16; tube(s, [w.pt(q, .8, e+.2), w.pt(q, 1.45, e+.2)], .018, 'steel', 6); w.box(x-wd+.06, x-.06, .98, 1.05, e+.12, e+.16, 'steel', 'ftb', dens=.2)
    w.box(0, L, -.3, .14, e, 1.6, 'keating_paving', 'ft', **Q); w.face(0, L, -DEEP, -.3, 1.59, G, dens=.4)


def sculpture(s, at, z0):
    """Equilateral Six (Duayne Hatchett, 1975): six equal triangles joined edge to edge in a ring, their points cut off."""
    a = math.radians(12); u, n = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]); R, D = 2.2, 1.22; c = np.array([*at, z0+R*math.sqrt(3)/2-.02]); V = []
    for i in range(6): t = math.radians(120+60*i); V.append(c+u*R*math.cos(t)+np.array([0, 0, 1.])*R*math.sin(t)+n*(D if i % 2 else -D))
    for i in range(6):
        T = [V[i], V[(i+1) % 6], V[(i+2) % 6]]; k = .11; pts = []
        for j in range(3): p, q, r = T[j], T[(j-1) % 3], T[(j+1) % 3]; pts += [p+(q-p)*k, p+(r-p)*k]
        m = sum(T)/3; nn = np.cross(T[1]-T[0], T[2]-T[0]); nn /= np.linalg.norm(nn)
        for sg in (-1, 1):
            q = [p+nn*sg*.02 for p in pts]; q = q if sg > 0 else q[::-1]
            s.quad([q[0], q[1], q[2], q[3]], 'keating_ochre', dens=.045); s.quad([q[0], q[3], q[4], q[5]], 'keating_ochre', dens=.045)
        for p, q in zip(pts, pts[1:]+pts[:1]): s.quad([p-nn*.02, q-nn*.02, q+nn*.02, p+nn*.02], 'keating_ochre', dens=.2)


def court(s):
    """Concrete paving from the sidewalk to the doors, 3 cm over the game's ground so that feet stay on it."""
    z = lambda i, j: (36.2+2*j, -8+2*i, COURT[i][j]/100+.03)
    for i in range(len(COURT)-1):
        for j in range(6): q = [z(i, j), z(i, j+1), z(i+1, j+1), z(i+1, j)]; s.quad(q, 'keating_paving', uv=[p[:2] for p in q], dens=.2)


def flagpole(s, x, y, H=18.):
    lathe(s, (x, y, 0), [(.34, -.3), (.34, .12), (.2, .2), (.12, .3)], G, 12); tube(s, [(x, y, .2), (x, y, H)], .1, 'steel', 8, r1=.05); lathe(s, (x, y, H), [(.02, 0), (.13, .1), (.13, .18), (.01, .3)], 'gold', 10)
    W, h, m, r = 3.0, 1.75, 12, 4; f = lambda i, j: np.array([x+.08+W*i/m*.95, y+.16*math.sin(i*.9+j*.35)*min(1, i/3), H-.25-h*j/r-.35*(i/m)**1.5+.05*math.sin(i*.8)])
    for i in range(m):
        for j in range(r):
            q = [f(i, j+1), f(i+1, j+1), f(i+1, j), f(i, j)]; uv = [(i/m, 1-(j+1)/r), ((i+1)/m, 1-(j+1)/r), ((i+1)/m, 1-j/r), (i/m, 1-j/r)]
            s.quad(q, 'flag', uv=uv, dens=.2); s.quad([p+np.array([0, .012, 0]) for p in q[::-1]], 'flag', uv=uv[::-1], dens=.2)


def keating(s):
    # tower
    for i, (a, b) in enumerate(zip(TOW, TOW[1:]+TOW[:1])):
        L = math.dist(a, b); n = 4 if i % 2 == 0 else 9; w = edge(s, a, b, i*57.); q = inset(TOW, IN); v = edge(s, q[i], q[(i+1) % 4], i*57.+IN); l = L-2*IN
        slab(w, 0, L, SOF, TOP, 1, 1, [IN+(p+r)/2 for p, r in piers(n, l)]); tower_wall(v, l, n, (KY0+1.6-IN, KY1-1.7-IN) if i == 1 else None)
    lid(s, inset(TOW, .4), TOP-.3); PH = box(9, 29.5, 10, 62); prism(s, PH, TOP-.4, 30.65, M, .3, 'roof')
    for a, b in zip(PH, PH[1:]+PH[:1]):
        w = edge(s, a, b); L = math.dist(a, b); n = round(L/1.02); [w.box((i+.25)*L/n, (i+.75)*L/n, 28.75, 29.65, 0, .015, 'dark', 'f', dens=.5) for i in range(n)]
    # low block; its north-west side is broken by the link
    A, B_, C, D = LOWB; a, b, c, d = inset(LOWB, IN); E = [(A, B_, a, b, 5, 1, 1), (B_, C, b, c, 7, 1, 1), (C, D, c, d, 5, 1, 1)]
    for i, (p, q, e, f, n, m0, m1) in enumerate(E):
        L = math.dist(p, q); l = L-2*IN; slab(edge(s, p, q, 300+i*61), 0, L, LSOF, LTOP, m0, m1, [IN+(g+h)/2 for g, h in piers(n, l)]); low_wall(edge(s, e, f, 300+i*61+IN), l, n)
    w = edge(s, (LX0, LY1), (LX0, KY1), 520); L = LY1-KY1; slab(w, 0, L, LSOF, LTOP, 1, -1, [IN+PW/2]); l = LY1-IN-KY1+1.6; low_wall(edge(s, (LX0+IN, LY1-IN), (LX0+IN, KY1-1.6), 522), l, 2, last=False)
    w = edge(s, (LX0, KY0), (LX0, LY0), 540); L = KY0-LY0; l = KY0+1.6-LY0-IN; slab(w, 0, L, LSOF, LTOP, -1, 1, [L-IN-PW/2]); low_wall(edge(s, (LX0+IN, KY0+1.6), (LX0+IN, LY0+IN), 540-1.6), l, 2, True, first=False)
    # link
    slab(edge(s, (TX-IN, KY0), (LX0, KY0), 580), 0, LX0-TX+IN, LSOF, LTOP, 0, -1); entrance(s)
    slab(edge(s, (LX0, KY1), (TX-IN, KY1), 620), 0, LX0-TX+IN, LSOF, LTOP, -1, 0); w = edge(s, (LX0+IN, KY1-1.6), (TX-IN, KY1-1.6), 622); l = LX0-TX+2*IN; low_wall(w, l, 2, False, False, False); w.face(-1.1, 0, 0, LSOF, -.02, B, **Q); w.side(0, 0, 2.85, -1.0, -.02, B, True, **Q)
    flat_roof(s, [(TX-IN, KY0+.4), (LX0+.4, KY0+.4), (LX0+.4, LY0+.4), (LX1-.4, LY0+.4), (LX1-.4, LY1-.4), (LX0+.4, LY1-.4), (LX0+.4, KY1-.4), (TX-IN, KY1-.4)], LTOP-.3)
    prism(s, box(56, 88, 16, 57), LTOP-.4, 13.15, M, .3, 'roof')
    # base, down to the rear yard
    for q in (inset(TOW, IN-OUT_+.01), inset(LOWB, IN-OUT_+.01)): loop(s, q, -DEEP, -.01, G, dens=.25); lid(s, q, -.01, G)
    w = edge(s, (LX0+2, KY1-1.0), (TX-2, KY1-1.0)); w.face(0, LX0-TX+4, -DEEP, -.01, 0, G, dens=.25); w.flat(0, LX0-TX+4, -.01, -1.8, 0, G, True, dens=.3)
    # court furniture and lawn
    for x, y in PLANT:
        q = lambda h, r: box(x-1.35-r, x+1.35+r, y-.6-r, y+.6+r)
        prism(s, q(0, -.12), -.3, .2, 'dconc', .1, None); loop(s, q(0, 0), .2, .72, 'cstone', dens=.08); loop(s, q(0, .06), .72, .86, 'cstone', dens=.08); lid(s, q(0, .06), .72, 'cstone'); lid(s, q(0, .06), .86, 'cstone', .1); lid(s, q(0, -.14), .875, 'bark', .2)
    court(s); flagpole(s, 27.5, -5.4); sculpture(s, SC, -.08)
    for q in s.P: q[:, 2] += LIFT                                       # drawn from State Street, stored from the rear yard: the light bake puts its ground at zero
    for q in s.signs: q['at'][2] += LIFT


SITE = dict(id='osm-way-108280727', name='Kenneth B. Keating Federal Building', origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=BASE-LIFT, build=keating, seed=1973,
            solids=[(h+LIFT, q) for h, q in [(TOP, inset(TOW, 1.35)), (LTOP, inset(LOWB, 1.35)), (LTOP, box(TX-1.6, LX0+1.6, KY0+2.7, KY1-1.5)), (3.9, box(SC[0]-1.7, SC[0]+1.7, SC[1]-1.2, SC[1]+1.2))]+[(1.85, box(x-1.4, x+1.4, y-.66, y+.66)) for x, y in PLANT]])
TINT = {'keating_marble': 'bfc0bd', 'keating_black': '26262a', 'keating_ochre': 'c0902c', 'keating_paving': '76736c'}
PAINT = {'keating_marble': ('stone', [1.42, 1.56, 1.84], .6, .45)}
ROUGH = {'keating_black': .55, 'keating_ochre': .45}

if __name__ == '__main__': print([tuple(round(float(v), 2) for v in p) for p in O])
