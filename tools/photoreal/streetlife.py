"""Small things people notice at the sidewalk: patio tables, umbrellas, planters, vines, sandwich boards, bike racks, bins, meters, cones, benches.
All shapes are plain and original; which ones stand where follows the photographs named in each site's json. Coordinates are the building's own frame, z = the ground there."""
import math
import numpy as np
from scene import Wall, tube, lathe
from towers import edge

T = dict(dens=.2)


def slab(s, a, b, c, d, z0, z1, mat, under=False):
    q = [(a, c), (b, c), (b, d), (a, d)]; [edge(s, q[i], q[(i+1) % 4]).face(0, math.dist(q[i], q[(i+1) % 4]), z0, z1, 0, mat, **T) for i in range(4)]; s.quad([(*p, z1) for p in q], mat, **T)
    if under: s.quad([(*p, z0) for p in q[::-1]], mat, **T)


def umbrella(s, x, y, z, r, mat, h=2.35, pole='black', n=8):
    tube(s, [(x, y, z), (x, y, z+h+.1)], .022, pole, 5, dens=.2); lathe(s, (x, y, z), [(.26, 0), (.26, .06), (.05, .09)], pole, 10, .2); R = [(x+r*math.cos(2*math.pi*(i+.5)/n), y+r*math.sin(2*math.pi*(i+.5)/n), z+h-.42) for i in range(n)]; c = (x, y, z+h)
    for i in range(n): a, b = R[i], R[(i+1) % n]; m = tuple((a[k]+b[k])/2*(1 if k < 2 else 1)+(.05 if k == 2 else 0) for k in range(3)); s.quad([a, m, c, c], mat, **T); s.quad([m, b, c, c], mat, **T); s.quad([m, a, c, c], mat, **T); s.quad([b, m, c, c], mat, **T)


def chair(s, x, y, z, a, mat, arms=True):
    c, k = math.cos(a), math.sin(a); W = lambda u, v, h: (x+u*c-v*k, y+u*k+v*c, z+h)
    for u in (-.2, .2): tube(s, [W(u, .2, 0), W(u, .2, .44)], .014, mat, 4); tube(s, [W(u, -.23, 0), W(u, -.2, .44), W(u, -.27, .84)], .014, mat, 4)
    for g in (1, -1): q = [W(-.21, -.2, .44), W(.21, -.2, .44), W(.21, .22, .45), W(-.21, .22, .45)]; s.quad(q if g > 0 else q[::-1], mat, **T)
    for h in (.54, .64, .74): e = -.21-.07*(h-.44)/.4; q = [W(-.2, e, h), W(.2, e, h), W(.2, e-.012, h+.06), W(-.2, e-.012, h+.06)]; s.quad(q, mat, **T); s.quad(q[::-1], mat, **T)
    if arms: [tube(s, [W(u, .16, .44), W(u, .16, .64), W(u, -.24, .66)], .013, mat, 4) for u in (-.22, .22)]


def table(s, x, y, z, w, l, mat, seats=4, rot=0.):
    slab(s, x-w/2, x+w/2, y-l/2, y+l/2, z+.7, z+.74, mat, True); tube(s, [(x, y, z), (x, y, z+.7)], .04, mat, 6); slab(s, x-.24, x+.24, y-.24, y+.24, z, z+.03, mat)
    P = [(x, y-l/2-.3, 0), (x, y+l/2+.3, math.pi), (x-w/2-.3, y, -math.pi/2), (x+w/2+.3, y, math.pi/2)][:seats]; [chair(s, *p[:2], z, p[2], mat) for p in P]


def leaves(s, pts, mats, seed, size=.09):
    """Leaf cards scattered at the given points."""
    r = np.random.default_rng(seed)
    for i, p in enumerate(pts):
        d = r.normal(0, 1, (2, 3)); u = d[0]/np.linalg.norm(d[0]); v = d[1]-u*d[1].dot(u); v /= np.linalg.norm(v); e = size*r.uniform(.7, 1.35); p = np.array(p, float); q = [p-u*e*.5, p+v*e*.35, p+u*e*.5, p-v*e*.35]; m = mats[int(r.integers(len(mats)))]; s.quad(q, m, dens=.3); s.quad(q[::-1], m, dens=.3)


def bush(s, x, y, z, r, h, mats, seed, n=260, bloom=None):
    """Author a foliage volume, not an opaque polygon ball.
    The browser shares the existing CC0 photographic leaf atlas. Preserve
    original centre, radius, height, seed and flower paint in the site data.
    """
    s.shrubs.append([round(float(v), 4) for v in (x, y, z, r, h)] +
                    [int(seed), int(n)])
    # Keep the authored seasonal flowers (only the foliage representation
    # changes). Their existing small meshes remain part of the building.
    if bloom:
        q = np.random.default_rng(seed)
        V = q.normal(0, 1, (n, 3)); V /= np.linalg.norm(V, axis=1)[:, None]
        k = q.uniform(.86, 1.06, n)[:, None]
        P = V*k*[r, r, h/2]+[x, y, z+h/2]
        P = P[:n//4] + V[:n//4]*.05
        leaves(s, P, [bloom], seed+2, .11)


def vine(s, pts, mats, seed, spread=.28, n=70, stem='bark'):
    """Climber along a path: a thin stem and leaves around it."""
    q = np.random.default_rng(seed); tube(s, pts, .025, stem, 4, dens=.3); P = []
    for a, b in zip(pts, pts[1:]): a, b = np.array(a, float), np.array(b, float); m = int(n*np.linalg.norm(b-a)); P += [a+(b-a)*t+q.normal(0, spread, 3) for t in q.uniform(0, 1, m)]
    leaves(s, P, mats, seed+1, .15)


def conifer(s, x, y, z, pot, mats, seed, h=1.15, r=.34):
    """Clipped evergreen in a clay pot."""
    lathe(s, (x, y, z), [(.2, 0), (.29, .45), (.33, .47), (.33, .56), (.28, .56), (.27, .5), (0, .5)], pot, 14, .2); lathe(s, (x, y, z+.5), [(r*.7, 0), (r, .18), (r*.75, h*.5), (r*.35, h*.85), (0, h)], mats[0], 10, .3); q = np.random.default_rng(seed); t, a = q.uniform(0, 1, 170), q.uniform(0, 2*math.pi, 170); R = r*(1.05-t*.98); leaves(s, np.c_[x+R*np.cos(a), y+R*np.sin(a), z+.55+t*(h-.08)], mats, seed+1, .1)


def board(s, x, y, z, a, mat, sign=None, w=.6, h=1.05):
    """Sandwich board; a = direction it faces (degrees), sign = id of the lettering on both leaves."""
    c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); n = (c, k); t = (-k, c)
    for g in (1, -1):
        W = lambda u, d, e: np.array([x+t[0]*u*g+n[0]*d*g, y+t[1]*u*g+n[1]*d*g, z+e]); q = [W(-w/2, .26, 0), W(w/2, .26, 0), W(w/2, .03, h), W(-w/2, .03, h)]; s.quad(q, mat, **T); s.quad(q[::-1], mat, **T)
        if sign: v = Wall(s, W(0, .19, h*.62), (t[0]*g, t[1]*g, 0)); v.sign(sign, 0, 0, .02, w*.8, .16)


def hoop(s, x, y, z, a, mat, w=.75, h=.85):
    """Bike rack: one bent pipe."""
    c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); W = lambda u, e: (x+c*u, y+k*u, z+e); tube(s, [W(-w/2, 0), W(-w/2, h-.15), W(-w/2+.12, h), W(w/2-.12, h), W(w/2, h-.15), W(w/2, 0)], .028, mat, 6)


def bin_(s, x, y, z, mat, w=.55, h=1.0, lid=None): slab(s, x-w/2, x+w/2, y-w/2, y+w/2, z, z+h, mat); slab(s, x-w/2-.03, x+w/2+.03, y-w/2-.03, y+w/2+.03, z+h, z+h+.07, lid or mat, True)


def meter(w, u, z, mat='rooftin'):
    """Gas meter on the wall."""
    w.box(u-.16, u+.16, z+.35, z+.75, .08, .3, mat, 'flrtb', **T); tube(w.s, [w.pt(u-.12, z, .19), w.pt(u-.12, z+.95, .19), w.pt(u+.12, z+.95, .19), w.pt(u+.12, z+.75, .19)], .025, mat, 5)


def cone(s, x, y, z): slab(s, x-.18, x+.18, y-.18, y+.18, z, z+.04, 'black'); lathe(s, (x, y, z+.04), [(.13, 0), (.095, .24)], 'conered', 10, .2); lathe(s, (x, y, z+.28), [(.095, 0), (.07, .16)], 'white', 10, .2); lathe(s, (x, y, z+.44), [(.07, 0), (.03, .26), (0, .27)], 'conered', 10, .2)


def bollard(s, x, y, z, mat='yellow', h=1.05, r=.075): lathe(s, (x, y, z), [(r, 0), (r, h), (0, h+.05)], mat, 10, .2)


def bench(s, x, y, z, a, wood, iron, l=1.8):
    c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); W = lambda u, v, h: (x+u*c-v*k, y+u*k+v*c, z+h)
    for v0, v1, h0, h1 in ((-.2, -.06, .45, .45), (-.03, .11, .45, .45), (.14, .26, .45, .45), (-.27, -.29, .55, .67), (-.31, -.34, .72, .84)):
        q = [W(-l/2, v1, h0), W(l/2, v1, h0), W(l/2, v0, h1), W(-l/2, v0, h1)] if h0 != h1 else [W(-l/2, v0, h0), W(l/2, v0, h0), W(l/2, v1, h0), W(-l/2, v1, h0)]; s.quad(q, wood, **T); s.quad(q[::-1], wood, **T)
    for u in (-l/2+.12, l/2-.12): tube(s, [W(u, .22, 0), W(u, .22, .44), W(u, -.22, .44), W(u, -.36, .86)], .025, iron, 5); tube(s, [W(u, -.22, .44), W(u, -.26, 0)], .025, iron, 5)


def picnic(s, x, y, z, a, mat):
    """Square steel picnic table with four seats."""
    c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); W = lambda u, v, h: (x+u*c-v*k, y+u*k+v*c, z+h)
    q = [W(-.55, -.55, .76), W(.55, -.55, .76), W(.55, .55, .76), W(-.55, .55, .76)]; s.quad(q, mat, **T); s.quad(q[::-1], mat, **T); tube(s, [W(0, 0, 0), W(0, 0, .75)], .06, mat, 6)
    for u, v in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        tube(s, [W(0, 0, .1), W(u*.8, v*.8, .1), W(u*.95, v*.95, .43)], .03, mat, 5); p = [W(u*.95+du*.32, v*.95+dv*.32, .45) for du, dv in ((-1, -.6), (1, -.6), (1, .6), (-1, .6))] if u == 0 else [W(u*.95+du*.32, v*.95+dv*.32, .45) for du, dv in ((-.6, -1), (.6, -1), (.6, 1), (-.6, 1))]; s.quad(p, mat, **T); s.quad(p[::-1], mat, **T)


def news(s, x, y, z, a, mats, k=3):
    """Row of newspaper boxes."""
    c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
    for i in range(k):
        o = (x+c*i*.55, y+q*i*.55); w = Wall(s, (*o, z), (c, q, 0)); w.box(0, .48, .3, 1.2, -.42, 0, mats[i % len(mats)], 'flrtb', **T); w.face(.06, .42, .75, 1.1, .01, 'roofgrille', **T); w.box(.18, .3, 0, .3, -.27, -.15, 'black', 'flr', **T)


def lantern(w, u, z, body='black', glass='cream', h=.36):
    """Square wall lantern."""
    w.box(u-.1, u+.1, z, z+h, .02, .16, glass, 'flr', **T); [w.box(u-.12, u+.12, y, y+.035, 0, .18, body, 'flrtb', **T) for y in (z-.03, z+h*.48, z+h)]; [w.box(u+g*.1-.012, u+g*.1+.012, z, z+h, .02, .175, body, 'flr', **T) for g in (-1, 0, 1)]


def flag(w, u, z, kind, side=0., l=1.65):
    """Flag on a slanting pole at a wall; the cloth hangs from the pole in folds. kind 'us' uses the same thirteen-stripe, fifty-star texture as the other US flags; 'ie' is the Irish tricolour."""
    s = w.s; a = w.pt(u, z, .02); d = w.n*.66+np.array([0, 0, .72])+w.u*side; d /= np.linalg.norm(d); tube(s, [a, a+d*l], .016, 'cream', 5); lathe(s, tuple(a+d*l), [(0, -.03), (.03, 0), (0, .03)], 'yellow', 6, .3)
    H, F = 8, 6
    def P(h, f): t = l*(.4+.57*h); return a+d*t+w.u*(.07*math.sin(f*6+h*5)*f+side*.3*f)-w.n*.16*f*(1-h)+np.array([0, 0, -f*(.86+.1*math.sin(h*4))])
    for i in range(H):
        for j in range(F):
            q = [P(i/H, j/F), P((i+1)/H, j/F), P((i+1)/H, (j+1)/F), P(i/H, (j+1)/F)]
            if kind == 'us':
                # h increases toward the pole tip, f increases away from the hoist.
                uv = [(j/F, i/H), (j/F, (i+1)/H), ((j+1)/F, (i+1)/H), ((j+1)/F, i/H)]
                s.quad(q, 'flag', uv=uv, **T); s.quad(q[::-1], 'flag', uv=uv[::-1], **T)
            else:
                m = ('green', 'white', 'conered')[j*3//F]; s.quad(q, m, **T); s.quad(q[::-1], m, **T)


def floodlight(w, u, z):
    """Half-bowl lamp that lights the wall above it."""
    s = w.s; n = 8; A = [math.pi*i/n for i in range(n+1)]
    for a, b in zip(A, A[1:]):
        R = lambda r, t, h: w.pt(u-r*math.cos(t), z+h, r*math.sin(t)+.03); s.quad([R(.08, a, -.2), R(.08, b, -.2), R(.24, b, 0), R(.24, a, 0)], 'black', **T); s.quad([R(.22, a, -.01), R(.22, b, -.01), w.pt(u, z-.01, .03), w.pt(u, z-.01, .03)], 'cream', **T)


def grass(s, x, y, z, h, seed, n=26):
    """Clump of ornamental grass with pale plumes."""
    r = np.random.default_rng(seed)
    for i in range(n):
        a, b = r.uniform(0, 2*math.pi), r.uniform(.12, .5); e = h*r.uniform(.65, 1.); c, k = math.cos(a), math.sin(a); p = np.array([x+c*.06, y+k*.06, z]); m = p+[c*b*.35*h, k*b*.35*h, e*.6]; t = p+[c*b*h, k*b*h, e]; v = np.array([-k, c, 0])*.014
        for q in ([p-v, p+v, m+v, m-v], [m-v, m+v, t, t]): s.quad(q, 'leafmid' if i % 3 else 'leaflight', **T); s.quad(q[::-1], 'leafmid', **T)
        if i % 4 == 0: q = [t-v*1.6, t+v*1.6, t+v+[c*.05, k*.05, .24], t-v+[c*.05, k*.05, .24]]; s.quad(q, 'plume', **T); s.quad(q[::-1], 'plume', **T)


def post(s, x, y, z, h=4.6, mat='black'):
    """Modern street lamp: slim pole, open bracket, flat round head."""
    lathe(s, (x, y, z), [(.11, 0), (.11, .5), (.075, .55), (.06, h-.6), (0, h-.6)], mat, 10, .2); [tube(s, [(x, y, z+h-.62), (x+g*.3, y, z+h-.12)], .022, mat, 5) for g in (-1, 1)]; lathe(s, (x, y, z+h-.12), [(0, 0), (.36, 0), (.38, .05), (.3, .11), (0, .13)], mat, 14, .2); lathe(s, (x, y, z+h-.13), [(.3, 0), (0, -.005)], 'cream', 12, .2)


def parking(s, x, y, z):
    """Single-space parking meter."""
    tube(s, [(x, y, z), (x, y, z+1.1)], .03, 'steel', 6); lathe(s, (x, y, z+1.1), [(.045, 0), (.08, .06), (.085, .26), (.06, .36), (0, .41)], 'black', 10, .2)


def round_table(s, x, y, z, mat, chairs, seat, r=.42, turn=.4):
    """Round cafe table with curved-back chairs."""
    lathe(s, (x, y, z), [(.24, 0), (.24, .03), (.035, .05), (.035, .7)], 'black', 10, .2); lathe(s, (x, y, z+.7), [(0, 0), (r, 0), (r, .035), (0, .035)], mat, 16, .2)
    for i in range(chairs): t = turn+2*math.pi*i/chairs; chair(s, x+(r+.26)*math.cos(t), y+(r+.26)*math.sin(t), z, t+math.pi/2, seat, False)


def picnic_long(s, x, y, z, a, top, iron, l=2.3):
    """Park picnic table: plank top, two plank seats, bent pipe legs."""
    c, k = math.cos(math.radians(a)), math.sin(math.radians(a)); W = lambda u, v, h: np.array([x+u*c-v*k, y+u*k+v*c, z+h])
    def plank(v0, v1, h): q = [W(-l/2, v0, h), W(l/2, v0, h), W(l/2, v1, h), W(-l/2, v1, h)]; s.quad(q, top, **T); s.quad([p-[0, 0, .045] for p in q[::-1]], top, **T); s.quad([q[0]-[0, 0, .045], q[1]-[0, 0, .045], q[1], q[0]], top, **T); s.quad([q[2]-[0, 0, .045], q[3]-[0, 0, .045], q[3], q[2]], top, **T)
    [plank(v, v+.23, .76) for v in (-.37, -.115, .14)]; [plank(v, v+.25, .45) for v in (-.86, .61)]
    for u in (-l/2+.3, l/2-.3): tube(s, [W(u, -.3, .7), W(u, -.3, .16), W(u, -.36, .05), W(u, -.72, .04), W(u, -.76, .1), W(u, -.76, .4)], .028, iron, 5); tube(s, [W(u, .3, .7), W(u, .3, .16), W(u, .36, .05), W(u, .72, .04), W(u, .76, .1), W(u, .76, .4)], .028, iron, 5); tube(s, [W(u, -.3, .4), W(u, .3, .4)], .022, iron, 5)


def basket(s, x, y, z, seed, bloom=('flagred', 'white'), r=.42):
    """Hanging flower basket; z = where it hangs from."""
    [tube(s, [(x, y, z), (x+.2*math.cos(t), y+.2*math.sin(t), z-.45)], .006, 'black', 3) for t in (0, 2.1, 4.2)]; bush(s, x, y, z-1.1, r, .8, GREEN, seed, 110)
    q = np.random.default_rng(seed+5); V = q.normal(0, 1, (120, 3)); V /= np.linalg.norm(V, axis=1)[:, None]; P = V*[r*1.06, r*1.06, .44]+[x, y, z-.7]; [leaves(s, P[i::len(bloom)], [m], seed+7+i, .11) for i, m in enumerate(bloom)]


def lamp(s, x, y, z, h=3.9, mat='black', arm=None, banner=None):
    """Village lamp: fluted foot, slim pole, glass lantern; optional banner on an arm (direction in degrees)."""
    lathe(s, (x, y, z), [(.17, 0), (.17, .12), (.11, .2), (.1, .7), (.055, .8), (.045, h-.65), (.09, h-.6), (0, h-.58)], mat, 10, .2); lathe(s, (x, y, z+h-.58), [(.09, 0), (.16, .42)], 'cream', 6, .2); lathe(s, (x, y, z+h-.16), [(.2, 0), (.08, .16), (.02, .28), (0, .3)], mat, 6, .2); [tube(s, [(x+.09*math.cos(t), y+.09*math.sin(t), z+h-.58), (x+.17*math.cos(t), y+.17*math.sin(t), z+h-.16)], .01, mat, 3) for t in [math.pi*i/3 for i in range(6)]]
    if banner:
        c, k = math.cos(math.radians(arm)), math.sin(math.radians(arm)); e = lambda u, d: (x+c*u, y+k*u, z+h-1.35+d); tube(s, [e(0, -.35), e(1.05, .3)], .014, mat, 4); q = [e(.32, -.95), e(.95, -.95), e(.95, .24), e(.32, -.16)]; s.quad(q, banner, **T); s.quad(q[::-1], banner, **T)


GREEN = ['leafdeep', 'leafmid', 'leaflight']
TINT = {'conered': 'a8441c', 'leafdeep': '2c3d1f', 'leafmid': '45602b', 'leaflight': '65803a', 'bloompink': 'b88aa8', 'woodslat': '7a5535', 'flagred': '7a2024', 'flagblue': '1d2747', 'plume': 'a8926a', 'lavender': '6d6488', 'marbletop': 'aeb0b0', 'cane': '6d655a', 'teakteal': '2f7d7b', 'bannergold': 'a87d1c', 'bulbamber': 'c98a2e', 'neonred': 'a3262a'}
