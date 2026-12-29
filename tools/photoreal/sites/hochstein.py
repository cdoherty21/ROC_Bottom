"""The Hochstein School, 50 North Plymouth Avenue at Church Street: once Central Presbyterian Church.

Three buildings grown together. South: the church of the 1850s with a tall and a short tower. North: the auditorium of about 1890, a cross of four gables with
low blocks and gabled porches in its corners. In front of the old church: a two-storey brick entrance building.

Outline: OSM (ODbL), a plain rectangle. Heights: USGS LiDAR. Cameras and sizes were solved from four photographs at once (hochstein.org's listing, 2016;
kidsoutandabout.com, 2020; Freethought Trail, undated, about 2007), so widths and heights along the front agree to about 0.3 m. Details are read by eye from
those, from a Commons photograph and from the school's own picture of November 2023. No photo pixels are used. The far bays of the south side, the back and
the wing at the east end of Church Street (after an old postcard) are estimates.

Frame: x along North Plymouth Avenue from Church Street southward, y into the block, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, sash, ring, rear, skirt
from downtown import K, fixed, dentils
from midtown import local
from towers import edge
from deco import lid, prism
from civic import Q, box, curve, cells, glaze, hood, over, fill, top_of
from fitzhugh import up, out, flat_roof

P = [(-1626.776, 382.565), (-1600.402, 338.963), (-1561.186, 362.506), (-1587.56, 406.119)]
O = local(P, P[0], P[1]); LX, LY = 51.0, 45.7
B1, B2, B3 = 'hochstein_brick', 'hochstein_old', 'hochstein_front'      # auditorium, old church, entrance building
R, S, SB, W, RD = 'hochstein_rock', 'hochstein_smooth', 'hochstein_buff', 'hochstein_white', 'hochstein_red'
GR, AW, CR, LF = 'hochstein_granite', 'hochstein_awning', 'cream', 'hochstein_leaf'
TINT = {B1: '935d48', B2: 'a85a42', B3: '8b5644', R: '8d6a5e', S: '84594c', SB: 'a3977f', W: 'd8d6cf', RD: '761b20', GR: '8b8c86', AW: '64172a', LF: '4d6a38'}
PAINT = {B1: ('common', 4.6, .88, .7), B2: ('common', 4.6, .85, .45), B3: ('common', 4.6, .88, .7), R: ('rockface', [1.0, .60, .49], .92, .7), S: ('pale', [.82, .52, .42], .88, .7), SB: ('pale', [1.12, 1.02, .82], .88, 1), GR: ('stone', [1.0, 1.02, .96], .5, .45)}
PAVE = 8

UC, YC, HW = 15.5, 16.6, 9.25                                            # auditorium: the two ridges and the half width of an arm
HR, SL = 22.4, .995; HE = HR-SL*(HW+.4); BX, BY, HB = .5, .8, 10.5        # ridge, slope, eave, corner blocks
XW = (24.75, 31.0)                                                       # south-west corner block
AX, AY = (30.7, 35.3, 46.2, 50.3), -1.5                                  # entrance building: its three parts and its front
T0, T1, TY0, TY1, HT = 45.8, 50.6, 1.65, 6.75, 18.7; S0, S1, SY0, SY1, HS = 31.0, 35.9, 1.95, 6.9, 18.0
NX0, NX1, GY, GO, HG, GS = 31.7, 50.0, 3.2, 40.8, 17.9, .62               # old church: side walls, front wall, ridge


# ------------------------------------------------------------------ small parts
def disc(w, c, z, r, d, n=8, mat='glass'):
    e = int(sc.rng.integers(256))
    for i in range(n):
        a, b = math.pi*i/n, math.pi*(i+1)/n; x0, x1, h0, h1 = c-r*math.cos(a), c-r*math.cos(b), r*math.sin(a), r*math.sin(b)
        w.s.quad([w.pt(x0, z-h0, d), w.pt(x1, z-h1, d), w.pt(x1, z+h1, d), w.pt(x0, z+h0, d)], mat, uv=[(x0-c+2, 1-h0), (x1-c+2, 1-h1), (x1-c+2, 1+h1), (x0-c+2, 1+h0)], extra=(e, 0, 0, 0), **K)


def oculus(w, c, z, r, t, trim, d=0., n=24):
    """Round window: stone ring, white frame, one bar."""
    ring(w, c, z, r, r+t, d+.16, d, trim, n=n); ring(w, c, z, r-.1, r, d+.1, d, W, n=n); disc(w, c, z, r-.08, d+.03); w.box(c-r+.08, c+r-.08, z-.025, z+.025, d+.03, d+.07, W, 'ftb', **K)


def tall(w, c, h, lo, zs, d, dep, bars, mull=0):
    """Round-headed window: white frame, cross bars, optional middle post."""
    e = d-dep+.06; top = zs+h; w.s.lite = True; sc.glass(w, c-h, c+h, lo, top, e, 0, (c-h-.8, lo-1), None, False); w.s.lite = False
    [w.box(a, b, lo, zs, e, e+.07, W, 'flr', **K) for a, b in ((c-h, c-h+.08), (c+h-.08, c+h))]; hood(w, curve(c, zs, h-.08), curve(c, zs, h), e+.07, e, W, False); w.box(c-h, c+h, lo, lo+.1, e, e+.09, W, 'ft', **K)
    [w.box(c-h+.08, c+h-.08, z-.03, z+.03, e, e+.05, W, 'ftb', **K) for z in bars]
    if mull: w.box(c-.03, c+.03, lo, zs+h*.9, e, e+.05, W, 'flr', **K)


def leaded(w, c, h, lo, zs, d, dep, transom):
    """Leaded window with a border and a panel in the middle, as in the entrance arches."""
    tall(w, c, h, lo, zs, d, dep, [transom]); e = d-dep+.062; q = dict(dens=.3); m = (lo+transom)/2
    for x in np.linspace(c-h+.2, c+h-.2, 6): w.box(x-.008, x+.008, lo+.1, transom-.03, e, e+.012, 'pewter', 'flr', **q)
    for z in np.linspace(lo+.3, transom-.2, 7): w.box(c-h+.08, c+h-.08, z-.008, z+.008, e, e+.012, 'pewter', 'ftb', **q)
    a, b, y0, y1 = c-h*.36, c+h*.36, m-(transom-lo)*.27, m+(transom-lo)*.27
    [w.box(*k, e+.012, e+.03, W, 'flrtb', **q) for k in ((a-.03, a, y0, y1), (b, b+.03, y0, y1), (a-.03, b+.03, y1, y1+.03), (a-.03, b+.03, y0-.03, y0))]


def tracery(w, c, h, lo, zs, d, dep=.3):
    """Two round-headed lights with a circle over them."""
    tall(w, c, h, lo, zs, d, dep, [lo+(zs-lo)*t for t in ((.34, .68) if zs-lo > 3 else (.45,))]); e = d-dep+.06; w.box(c-.045, c+.045, lo, zs-.1, e, e+.11, W, 'flr', **K)
    for g in (-1, 1): m = c+g*h*.5; hood(w, curve(m, zs-.12, h*.38, 1, 4), curve(m, zs-.12, h*.5, 1, 4), e+.1, e, W, True)
    ring(w, c, zs+h*.52, h*.24, h*.36, e+.1, e, W, n=14)


def hooded(w, c, h, zs, d, t=.32, trim=SB):
    hood(w, curve(c, zs, h), curve(c, zs, h+t), d+.13, d, trim); [w.box(a, b, zs-.45, zs, d, d+.13, trim, 'flrtb', **K) for a, b in ((c-h-t, c-h), (c+h, c+h+t))]


def slots(w, a, b, z0, z1, n, mat, d=0., foot=SB, skew=None):
    """Corbel table: brick strips hanging from the cornice, each on a stone foot. skew(x) = how much a strip is shifted up along a raking cornice."""
    e = (b-a)/n
    for i in range(n+1):
        x = a+i*e; o = skew(x) if skew else 0; l, r = max(a, x-e*.27) if not skew else x-e*.27, min(b, x+e*.27) if not skew else x+e*.27
        w.box(l, r, z0+o, z1+o, d, d+.13, mat, 'flr', **K); w.box(l-.01, r+.01, z0+o-.16, z0+o, d, d+.16, foot, 'flrtb', **K)
        if i < n and not skew: m = x+e/2; over(w, curve(m, z1-.25, e*.23, 1, 2), z1+.01, mat, d+.13, .13)


def studs(w, a, b, z, d, step=.42, r=.06):
    n = max(1, round((b-a)/step)); [ring(w, a+(i+.5)*(b-a)/n, z, 0, r, d+.05, d, W, n=6) for i in range(n)]


def rake(w, c, h, ztop, sl, t, d, back, mat=W, bead=0., inner=True):
    """White raking cornice of a gable: two stepped bands under the roof edge, returned at the eaves."""
    for g in (-1, 1):
        for t0, t1, dd in ((-.035, t*.55, d), (t*.55, t, d*.55)) if inner else ((-.035, t, d),):
            a, b = (c, ztop), (c+g*h, ztop-sl*h); out(w, [w.pt(a[0], a[1]-t1, dd), w.pt(b[0], b[1]-t1, dd), w.pt(b[0], b[1]-t0, dd), w.pt(a[0], a[1]-t0, dd)], mat)
            q = [w.pt(a[0], a[1]-t1, dd), w.pt(b[0], b[1]-t1, dd), w.pt(b[0], b[1]-t1, 0), w.pt(a[0], a[1]-t1, 0)]; w.s.quad(q if np.cross(q[1]-q[0], q[3]-q[0])[2] < 0 else [q[1], q[0], q[3], q[2]], mat, **K)
        w.side(c+g*h, ztop-sl*h-t, ztop-sl*h, 0, d, mat, g > 0, **K)
        if bead: [ring(w, c+g*x, ztop-sl*x-t*.3, 0, .07, d+.05, d, mat, n=6) for x in np.arange(bead*.7, h-.1, bead)]


def pyramid(s, w, a, b, z, d0, d1, h, mat):
    """Low pointed cap on a pier."""
    m = w.pt((a+b)/2, z+h, (d0+d1)/2); q = [w.pt(a, z, d1), w.pt(b, z, d1), w.pt(b, z, d0), w.pt(a, z, d0)]; [s.quad([x, y, m, m], mat, **K) for x, y in zip(q, q[1:]+q[:1])]


def door(w, c, z, d, half=1.25, H=2.2, arch=True, grid=True):
    """Red double doors with small panes between white posts and side lights, a fanlight above."""
    w.box(c-half, c+half, z+H, z+H+.16, d, d+.16, W, 'flrtb', **K)
    for g in (-1, 1):
        a, b = sorted((c+g*.88, c+g*half)); w.box(a, b, z, z+H, d, d+.07, W, 'flr', **K); [w.box(a+.11, b-.11, y0, y1, d+.07, d+.075, 'black', 'f', **K) for y0, y1 in ((z+.35, z+.95), (z+1.05, z+H-.12))]
        a, b = sorted((c+g*.015, c+g*.88)); w.box(a, b, z, z+H, d, d+.05, RD, 'flr', **K); x0, x1 = a+.17, b-.17
        for y0, y1, n in ((z+.3, z+.92, 2), (z+1.08, z+H-.17, 3)):
            sc.glass(w, x0, x1, y0, y1, d+.055, 2, (c-1, z), None, True); grid and w.box((x0+x1)/2-.018, (x0+x1)/2+.018, y0, y1, d+.055, d+.075, RD, 'flr', dens=.2); [w.box(x0, x1, y0+(y1-y0)*i/n-.018, y0+(y1-y0)*i/n+.018, d+.055, d+.075, RD, 'ftb', dens=.2) for i in range(1, n) if grid]
        tube(w.s, [w.pt(c+g*.1, z+.85, d+.11), w.pt(c+g*.1, z+1.25, d+.11)], .014, 'bronze', 5)
    w.box(c-.015, c+.015, z, z+H, d, d+.01, 'black', 'f', **K)
    if arch: h = half-.12; zs = z+H+.16; p = curve(c, zs, h-.12); fill(w, p, zs, d+.03, 'glass'); [w.s.X[-i].__setitem__(slice(None), (120, 0, 0, 0)) for i in range(1, len(p))]; hood(w, p, curve(c, zs, h), d+.12, d, W)


def globe(w, u, z, d, out_=.3):
    tube(w.s, [w.pt(u, z-.35, d), w.pt(u, z-.35, d+out_), w.pt(u, z-.08, d+out_)], .03, 'black', 5); lathe(w.s, w.pt(u, z-.08, d+out_), [(.1, 0), (.17, .1), (.19, .2), (.15, .32), (.02, .4)], W, 10)


def rail(s, pts, h=.92, posts=True, step=1.3):
    """Black pipe railing along a line of floor points."""
    pts = [np.array(p, float) for p in pts]; Z = np.array([0, 0, 1.]); [tube(s, [p+Z*k for p in pts], .022, 'black', 5) for k in (h, h*.5)]
    for a, b in zip(pts, pts[1:]): n = max(1, round(np.linalg.norm(b-a)/step)); [tube(s, [a+(b-a)*i/n, a+(b-a)*i/n+Z*h], .022, 'black', 5) for i in range(n+1)]


# ------------------------------------------------------------------ the auditorium
def arm(s, w, c, detail=True, ground=True):
    """One gable of the cross: a great blind arch holds five square-headed windows below and five round-headed ones above, the middle one tallest."""
    T = lambda x: HR-.12-SL*abs(x-c); a, b = c-HW, c+HW; z0, zs, r, d = 2.2, 9.35, 5.55, -.14
    w.face(a, c-r, z0, zs, 0, B1, **Q); w.face(c+r, b, z0, zs, 0, B1, **Q); p = curve(c, zs, r, 1, 10)
    for g in (-1, 1): out(w, [w.pt(c+g*HW, zs), w.pt(c+g*r, zs), w.pt(c+g*r, T(c+g*r)), w.pt(c+g*HW, T(c+g*HW))], B1, **Q); w.side(c+g*r, z0, zs, d, 0, B1, g < 0, **Q)
    for q, e in zip(p, p[1:]): out(w, [w.pt(*q), w.pt(*e), w.pt(e[0], T(e[0])), w.pt(q[0], T(q[0]))], B1, **Q); s.quad([w.pt(*e, 0), w.pt(*q, 0), w.pt(*q, d), w.pt(*e, d)], B1, **Q)
    hood(w, p, curve(c, zs, r+.3, 1, 10), .025, 0, B1)
    lows = [c+(i-2)*2.4 for i in range(5)]; cells(w, c-r, c+r, z0, 5.85, B1, [(x, .5, 2.35, 5.05, 0) for x in lows], d, .26)
    for x in lows: w.s.lite = not detail; sash(w, x-.5, x+.5, 2.37, 5.05, d-.14, (x-1.4, 1.6), True, float(sc.rng.choice([.9, .9, .6, 1.])), None, .07, W); w.s.lite = False; w.box(x-.55, x+.55, 2.22, 2.35, d, d+.06, S, 'flrtb', **K)
    w.box(c-r, c+r, 5.07, 5.52, d, .1, R, 'flrtb', **K); w.box(c-r, c+r, 6.68, 6.84, d, .06, S, 'flrtb', **K)
    tops = [10.85, 11.2, 11.5, 11.2, 10.85]; xs = [c+(i-2)*1.85 for i in range(5)]; e = [c-r]+[(p+q)/2 for p, q in zip(xs, xs[1:])]+[c+r]
    for i, x in enumerate(xs): cells(w, e[i], e[i+1], 5.85, 15.0, B1, [(x, .48, 6.84, tops[i], 1)], d, .3); hood(w, curve(x, tops[i], .48), curve(x, tops[i], .72), d+.02, d, B1, False); tall(w, x, .48, 6.84, tops[i], d, .3, [7.9, 8.95, 10.0, tops[i]])
    oculus(w, c, 18.45, .55, .14, B1)
    w.box(a-.06, b+.06, 0, 2.0, -.2, .1, R, 'flr', **Q); w.extrude(a-.06, b+.06, [(.1, 2.0), (.16, 2.02), (.16, 2.14), (0, 2.24)], S, 0, 0, **K); w.box(a-.06, b+.06, 0, .3, 0, .18, R, 'flrt', **Q)
    rake(w, c, HW+.4, HR+.02, SL, .95, .42, 0, bead=.8 if detail else 0)
    for g in (-1, 1): u = c+g*(HW+.02); w.box(min(u, u+g*.38)-.02, max(u, u+g*.38)+.02, HE-.95, HE-.06, -.35, .42, W, 'flrb', **K)


def block(s, x0, x1, y0, y1, faces, m=(1, 1)):
    """Flat-roofed corner block with the deep white cornice. faces: which walls show."""
    o = box(x0, x1, y0, y1); names = ('front', 'south', 'back', 'north'); res = {}
    for i, (p, q) in enumerate(zip(o, o[1:]+o[:1])):
        if names[i] not in faces: continue
        w = edge(s, p, q, 7*i); L = math.dist(p, q); res[names[i]] = (w, L)
        w.extrude(0, L, [(0, 9.0), (.12, 9.02), (.12, 9.4), (.3, 9.5), (.34, 9.68), (.2, 9.74), (.2, 10.15), (.45, 10.3), (.5, 10.46), (-.3, 10.52)], W, *m, **K); studs(w, 0, L, 9.94, .2, .42, .075); studs(w, 0, L, 9.2, .12, .3, .04)
        if not m[1]: [w.side(L, *k, W, True, **K) for k in ((9.0, 9.75, 0, .3), (9.75, 10.5, 0, .46))]
        w.box(-.1*m[0], L+.1*m[1], 0, 2.0, -.1, .1, R, 'flr', **Q); w.extrude(0, L, [(.1, 2.0), (.16, 2.02), (.16, 2.14), (0, 2.24)], S, 1, 1, **K)
    lid(s, o, HB-.05); return res


def stair_windows(w, us):
    """Three slim round-headed windows upstairs and three below whose sills step down with the stair behind them."""
    m = [(us[0]+us[1])/2, (us[1]+us[2])/2]; L = [us[0]-.8, *m, us[2]+.8]
    cells(w, L[0], L[3], 5.7, 9.05, B1, [(u, .27, 6.75, 8.35, 1) for u in us], 0, .22); w.box(us[0]-.4, us[2]+.4, 6.6, 6.75, 0, .08, S, 'flrtb', **K); [tall(w, u, .27, 6.75, 8.35, 0, .22, [7.6]) for u in us]
    for i, (u, lo) in enumerate(zip(us, (3.75, 3.1, 2.4))): cells(w, L[i], L[i+1], 2.2, 5.7, B1, [(u, .27, lo, 4.95, 1)], 0, .22); tall(w, u, .27, lo, 4.95, 0, .22, [(lo+5.2)/2]); w.box(u-.35, u+.35, lo-.13, lo, 0, .08, S, 'flrtb', **K)
    return L[0], L[3]


def porch(s, w, c, side0, side1, z=1.15):
    """Gabled brick porch: a deep round arch, red doors and a fanlight at the back of it. Depths are counted from the wall w (its face at d = 0)."""
    D = 1.4; h = 2.85; r, zs = 2.0, 3.75; ZT, sl = 8.8, 1.06; T = lambda x: ZT-.1-sl*abs(x-c); q = Wall(s, w.pt(0, 0, D), w.u, 3.); p = curve(c, zs, r, 1, 10)
    for g in (-1, 1): a, b = sorted((c+g*r, c+g*h)); q.face(a, b, 0, zs, 0, B1, **K); out(q, [q.pt(c+g*h, zs), q.pt(c+g*r, zs), q.pt(c+g*r, T(c+g*r)), q.pt(c+g*h, T(c+g*h))], B1); q.side(c+g*r, z, zs, -D+.08, 0, B1, g < 0, **K)
    for a, b in zip(p, p[1:]): out(q, [q.pt(*a), q.pt(*b), q.pt(b[0], T(b[0])), q.pt(a[0], T(a[0]))], B1); s.quad([q.pt(*b, 0), q.pt(*a, 0), q.pt(*a, -D+.08), q.pt(*b, -D+.08)], B1, uv=[(b[0], 0), (a[0], 0), (a[0], D), (b[0], D)], **K)
    hood(q, p, curve(c, zs, r+.42, 1, 10), .02, 0, B1); hood(q, curve(c, zs, r+.42, 1, 10), curve(c, zs, r+.55, 1, 10), .04, 0, B1)
    q.side(c-h, 0, 5.75, -side0, 0, B1, False, **K); q.side(c+h, 0, 5.75, -side1, 0, B1, True, **K); q.box(c-r, c+r, 0, z, -D, 0, S, 'ft', **K)
    for g, l in ((-1, side0), (1, side1)): a, b = sorted((c+g*(r-.03), c+g*(h+.07))); q.box(a, b, 0, 2.0, -min(l, D), .07, R, 'flr', **K); q.box(a-.04, b+.04, 2.0, 2.2, -min(l, D), .13, S, 'flrtb', **K)
    k = Wall(s, q.pt(0, 0, -D+.08), w.u); k.face(c-r, c+r, z, zs, 0, B1, **K); fill(k, p, zs, 0, B1); door(k, c, z, .02)
    [globe(k, c+g*1.62, z+2.35, 0, .3) for g in (-1, 1)]
    e = h+.45; rake(q, c, e, ZT, sl, .85, .38, 0, bead=.62)
    for g, l in ((-1, side0), (1, side1)): up(s, [q.pt(c, ZT+.03, .375), q.pt(c, ZT+.03, -D), q.pt(c+g*e, ZT+.03-sl*e, -D), q.pt(c+g*e, ZT+.03-sl*e, .375)], 'slates', dens=.15); u = c+g*h; q.box(min(u, u+g*.45), max(u, u+g*.45), ZT-sl*e-.85, ZT-sl*e-.02, -min(l, D), .38, W, 'flrb', **K)
    return q


def hall(s):
    f = edge(s, (0, 0), (LX, 0), 0); n = edge(s, (0, LY), (0, 0), 100); YN = lambda y: LY-y; y0, y1, x0, x1 = YC-HW, YC+HW, UC-HW, UC+HW
    arm(s, f, UC); arm(s, n, YN(YC))
    bk = edge(s, (x1, 2*YC), (x0, 2*YC), 200); arm(s, bk, HW, False); es = edge(s, (XW[1], y0), (XW[1], y1), 240); ap = es.pt(HW, HR-.1); es.face(0, 2*HW, 0, HE, 0, B1, dens=.3); out(es, [es.pt(0, HE), es.pt(2*HW, HE), ap, ap], B1, dens=.3)
    # side walls of the arms, seen over the corner blocks, with the plain red panels next to the valleys
    for a, b, red in (((x0, y0), (x0, 0), 1), ((0, y0), (x0, y0), -1), ((x1, 0), (x1, y0), -1), ((x1, y0), (XW[1], y0), 1), ((x0, 2*YC), (x0, y1), -1), ((x0, y1), (0, y1), 1), ((x1, y1), (x1, 2*YC), 1), ((XW[1], y1), (x1, y1), -1)):
        w = edge(s, a, b, 11); L = math.dist(a, b); w.face(0, L, 0, HE, 0, B1, dens=.15); m0, m1 = (0, L*.42) if red > 0 else (L*.58, L); w.box(m0, m1, HB, HE-.9, 0, .03, 'hbrown' if 0 else 'red', 'flr', **Q)
        i0, i1 = (-1, 0) if red > 0 else (0, -1); w.extrude(0, L, [(0, HE-.95), (.12, HE-.93), (.12, HE-.5), (.3, HE-.42), (.36, HE-.1), (.4, HE)], W, i0, i1, **K); dentils(w, .4 if red > 0 else 0, L if red > 0 else L-.4, HE-.68, HE-.5, .2, W, .32, .12)
    e = HW+.42; F, X = -.41, -.41; z = HR-SL*e; c = (UC, YC, HR); q = dict(dens=.2)
    for g in (-1, 1):
        u = UC+g*e
        for ye, h in ((F, -1), (2*YC+.41, 1)): up(s, [(u, ye, z), (UC, ye, HR), c, (u, YC+h*e, z)], 'slates', **q)
        v = YC+g*e
        for xe, h in ((X, -1), (XW[1]+.02, 1)): up(s, [(xe, v, z), (xe, YC, HR), c, (UC+h*e, v, z)], 'slates', **q)
    # corner blocks
    b = block(s, BX, x0, BY, y0, ('front', 'north')); w, L = b['front']; w.face(0, L, 2.2, 9.05, 0, B1, **Q); w, L = b['north']; u0, u1 = stair_windows(w, [y0-y for y in (5.75, 4.45, 3.15)]); w.face(0, u0, 2.2, 9.05, 0, B1, **Q); w.face(u1, L, 2.2, 9.05, 0, B1, **Q)
    for y in (3.3, 5.2): w.box(y0-y-.3, y0-y+.3, .3, 1.05, .1, .13, W, 'flrtb', **K); w.box(y0-y-.23, y0-y+.23, .37, .98, .13, .135, 'dark', 'f', **K)
    b = block(s, XW[0], XW[1], BY, y0, ('front',), (0, 0)); w, L = b['front']; w.face(0, L, 2.2, 3.7, 0, B1, **Q); w.face(0, 5.22, 3.7, 5.45, 0, B1, **Q); w.face(5.72, L, 3.7, 5.45, 0, B1, **Q); w.face(0, L, 5.45, 7.7, 0, B1, **Q); w.face(0, .45, 7.7, 8.85, 0, B1, **Q); w.face(1.15, L, 7.7, 8.85, 0, B1, **Q); w.face(0, L, 8.85, 9.05, 0, B1, **Q)
    for a, c_, lo, hi in ((5.22, 5.72, 3.7, 5.45), (.45, 1.15, 7.7, 8.85)): sash(w, a, c_, lo, hi, -.08, (a-.6, lo-.8), True, .3, None, .07, W); w.box(a-.06, c_+.06, lo-.12, lo, 0, .07, S, 'flrtb', **K); w.side(a, lo, hi, -.2, 0, B1, True, **K); w.side(c_, lo, hi, -.2, 0, B1, False, **K); w.flat(a, c_, hi, -.2, 0, B1, False, **K)
    b = block(s, BX, x0, y1, 2*YC, ('north',)); w, L = b['north']; w.face(0, L, 2.2, 9.05, 0, B1, **Q); block(s, XW[0], XW[1], y1, 2*YC, ('back',))['back'][0].face(0, XW[1]-XW[0], 2.2, 9.05, 0, B1, **Q)
    # porches: two on Plymouth Avenue; the one on Church Street follows the old postcard
    wf = Wall(s, f.pt(0, 0, -BY), f.u, 5.); porch(s, wf, 4.0, D_ := 1.4, .6); q = porch(s, wf, 27.0, .6, 1.4); wn = Wall(s, n.pt(0, 0, -BX), n.u, 9.); porch(s, wn, YN(29.2), 1.4, 1.35); c_ = YN(29.2); wn.box(c_-2.0, c_+2.0, -.6, 1.13, 1.4, 1.75, S, 'flrt', **K); [wn.box(c_-1.7, c_+1.7, -.6, 1.13*(1-i/7), 1.75+(i-1)*.3, 1.75+i*.3, S, 'flrt', **K) for i in range(1, 7)]
    return f, n


def canopy(s, f):
    """Black steel and glass canopy over the corner entrance, and its sandstone steps."""
    a, b, c = 1.35, 6.65, 4.0; d0, d1 = .98, 2.95; ze, zp = 4.35, 7.25; k = dict(dens=.1); T = lambda x: ze+(zp-ze)*(1-abs(x-c)/(c-a)); bar = lambda p, q, r=.045: tube(s, [f.pt(*p), f.pt(*q)], r, 'black', 4, dens=.15)
    f.box(a-.08, b+.08, ze-.28, ze, d1-.1, d1, 'black', 'flrtb', **k); [f.box(x-.06, x+.06, ze-.28, ze, d0, d1-.1, 'black', 'lrtb', **k) for x in (a, b)]; [lathe(s, f.pt(x, ze-.2, d1+.04), [(.02, 0), (.08, .05), (.09, .1), (.02, .17)], W, 6) for x in np.linspace(a+.3, b-.3, 7)]
    for x in (a, b): f.box(x-.06, x+.06, -.4, ze-.2, d1-.12, d1, 'black', 'flrb', **k)
    for d in (d0+.05, (d0+d1)/2, d1-.05): [bar((x, ze, d), (c, zp, d), .05) for x in (a, b)]
    for x in np.linspace(a, b, 7)[1:-1]: bar((x, ze, d1-.05), (x, T(x), d1-.05), .035)
    bar((c, zp, d0), (c, zp, d1), .05)
    for x in (a, b):
        q = [f.pt(x, ze, d0), f.pt(x, ze, d1), f.pt(c, zp, d1), f.pt(c, zp, d0)]; up(s, q, 'glassframe', dens=.2); o = [p-[0, 0, .03] for p in q]; s.quad(o if np.cross(o[1]-o[0], o[3]-o[0])[2] < 0 else o[::-1], 'glassframe', dens=.2)
        for t in (.33, .67): m = x+(c-x)*t; bar((m, T(m), d0), (m, T(m), d1), .03)
    P_ = [f.pt(a, ze, d1-.06), f.pt(b, ze, d1-.06), f.pt(c, zp, d1-.06), f.pt(c, zp, d1-.06)]; s.quad(P_, 'glassframe', dens=.2)
    z = 1.15; f.box(1.2, 6.8, 0, z, .6, 2.3, S, 'flrt', **K); [f.box(1.9, 6.1, -.5, z*(1-i/6), 2.3+(i-1)*.34, 2.3+i*.34, S, 'ft', **K) for i in range(1, 6)]
    for u0, u1 in ((1.2, 1.9), (6.1, 6.8)): f.box(u0, u1, -.5, .95, 2.3, 3.25, R, 'flrt', **K); f.box(u0, u1, -.5, .5, 3.25, 4.1, R, 'flrt', **K); f.box(u0-.04, u1+.04, .95, 1.12, 2.3, 3.3, S, 'flrtb', **K); f.box(u0-.04, u1+.04, .5, .64, 3.3, 4.15, S, 'flrtb', **K)
    for x in (3.3, 4.7): tube(s, [f.pt(x, z+.9, 1.9), f.pt(x, z+.9, 2.3), f.pt(x, .98, 4.0), f.pt(x, .75, 4.1)], .022, 'black', 5); [tube(s, [f.pt(x, zz, d), f.pt(x, zz+.9, d)], .022, 'black', 5) for zz, d in ((z, 2.25), (.1, 3.95))]


def ramp(s, f):
    """Brick wheelchair ramp with grey coping along the auditorium, the landing and steps of the second porch."""
    z = 1.15; a, b = 9.4, 24.0; d0, d1 = .25, 2.6; G = 'castone'; M = B1; r0, r1 = .08, z
    q = [f.pt(a, r0, d0), f.pt(a, r0, d1-.25), f.pt(b, r1, d1-.25), f.pt(b, r1, d0)]; up(s, q, 'concrete', dens=.12)
    n = 6; X = np.linspace(a, b, n+1); H = lambda x: r0+(r1-r0)*(x-a)/(b-a)
    for x0, x1 in zip(X, X[1:]):
        out(f, [f.pt(x0, 0, d1), f.pt(x1, 0, d1), f.pt(x1, H(x1), d1), f.pt(x0, H(x0), d1)], M); c = .2
        out(f, [f.pt(x0, H(x0), d1+.05), f.pt(x1, H(x1), d1+.05), f.pt(x1, H(x1)+c, d1+.05), f.pt(x0, H(x0)+c, d1+.05)], G); up(s, [f.pt(x0, H(x0)+c, d1+.05), f.pt(x1, H(x1)+c, d1+.05), f.pt(x1, H(x1)+c, d1-.27), f.pt(x0, H(x0)+c, d1-.27)], G)
        w = Wall(s, f.pt(0, 0, d1-.27), -f.u); out(w, [f.pt(x0, H(x0), d1-.27), f.pt(x1, H(x1), d1-.27), f.pt(x1, H(x1)+c, d1-.27), f.pt(x0, H(x0)+c, d1-.27)], G)
    f.side(a, -.4, r0+.2, d1-.27, d1+.05, G, False, **K)
    # landing, steps between brick cheeks
    f.box(b, 30.65, 0, z, .6, d1, M, 'fr', **K); f.flat(b, 30.65, z, .55, d1, 'concrete', True, **K); u0, u1 = 26.5, 28.9
    for x0, x1 in ((b, u0-.0), (u1, 30.65)): f.box(x0, x1, z, z+.2, d1-.27, d1+.05, G, 'flrtb', **K); w = Wall(s, f.pt(0, 0, d1-.27), -f.u); w.face(-x1, -x0, z, z+.2, 0, G, **K)
    [f.box(u0, u1, -.4, z*(1-i/7), d1+(i-1)*.33, d1+i*.33, 'concrete', 'ft', **K) for i in range(1, 7)]
    for x0, x1 in ((u0-.42, u0), (u1, u1+.42)):
        e = d1+1.75; [f.side(x, -.4, .45, d1, e, M, r, **K) for x, r in ((x0, False), (x1, True))]; f.face(x0, x1, -.4, .45, e, M, **K)
        for x, r in ((x0, False), (x1, True)): qq = [f.pt(x, .45, e), f.pt(x, .45, d1), f.pt(x, z, d1), f.pt(x, z, d1)]; nn = np.dot(np.cross(qq[1]-qq[0], qq[2]-qq[0]), f.u)*(1 if r else -1); s.quad(qq if nn > 0 else [qq[1], qq[0], qq[2], qq[3]], M, **K)
        up(s, [f.pt(x0-.04, z+.2, d1), f.pt(x1+.04, z+.2, d1), f.pt(x1+.04, .62, e+.06), f.pt(x0-.04, .62, e+.06)], G); f.face(x0-.04, x1+.04, .42, .62, e+.06, G, **K)
        for x, r in ((x0-.04, False), (x1+.04, True)): qq = [f.pt(x, .42, e+.06), f.pt(x, z, d1), f.pt(x, z+.2, d1), f.pt(x, .62, e+.06)]; nn = np.dot(np.cross(qq[1]-qq[0], qq[2]-qq[0]), f.u)*(1 if r else -1); s.quad(qq if nn > 0 else qq[::-1], G, **K)
    rail(s, [f.pt(a+.3, H(a+.3)+.2, d1-.1), f.pt(b, z+.2, d1-.1), f.pt(u0-.2, z+.2, d1-.1)], .8); rail(s, [f.pt(a+.3, H(a+.3), d0+.15), f.pt(b-.3, z, d0+.15)], .9, step=1.6); rail(s, [f.pt(u1+.2, z+.2, d1-.1), f.pt(30.55, z+.2, d1-.1), f.pt(30.55, z, 1.65)], .8)
    for x in (u0-.2, u1+.2): tube(s, [f.pt(x, z+1.0, d1-.1), f.pt(x, .62+.75, d1+1.7), f.pt(x, 1.15, d1+1.85)], .024, 'black', 5); tube(s, [f.pt(x, .6, d1+1.6), f.pt(x, 1.42, d1+1.6)], .022, 'black', 5)


# ------------------------------------------------------------------ the church of the 1850s
def face_of_tower(w, L, wins, base, foot):
    """One face of the tall tower: corner piers, tall window, carved band, round window, corbel table. L = width between the core's corners."""
    c = L/2; ip = .95; z1 = 11.3
    for h, zs, lo in wins: cells(w, 0, L, base, 11.8, B2, [(c, h, lo, zs, 1)], 0, .3, SB if 0 else None); tracery(w, c, h, lo, zs, 0); hooded(w, c, h, zs, 0); w.box(c-h-.45, c+h+.45, lo-.3, lo, 0, .2, SB, 'flrtb', **K); dentils(w, c-h-.35, c+h+.35, lo-.42, lo-.3, .12, SB, .2)
    if not wins: w.face(0, L, base, 11.8, 0, B2, **Q)
    w.face(0, L, 11.8, HT-1.0, 0, B2, **Q); oculus(w, c, 14.7, .66, .28, SB)
    w.box(ip, L-ip, 11.85, 12.3, 0, .1, SB, 'flrb', **K); dentils(w, ip, L-ip, 12.0, 12.42, .22, SB, .3, .1); w.extrude(ip, L-ip, [(0, 12.42), (.26, 12.46), (.3, 12.7), (0, 12.85)], SB, 0, 0, **K)
    slots(w, ip+.02, L-ip-.02, 16.4, 17.25, 5, B2); w.extrude(ip, L-ip, [(.1, 17.25), (.22, 17.3), (.22, 17.45), (.32, 17.55), (.32, 17.75)], SB, 0, 0, **K)
    for a, b in ((0, ip), (L-ip, L)):                                     # piers: heavier below the stone caps
        w.box(a, b, foot, 10.85, 0, .42, B2, 'flr', **Q); w.box(a-.07, b+.07, 10.85, 11.05, 0, .5, SB, 'flrtb', **K); w.extrude(a-.12, b+.12, [(.5, 11.05), (.56, 11.08), (.56, 11.25), (.3, 11.42)], SB, 0, 0, **K); [w.side(x, 11.05, 11.27, 0, .55, SB, r, **K) for x, r in ((a-.12, False), (b+.12, True))]
        w.box(a, b, 11.3, 17.2, 0, .33, B2, 'flr', **Q); w.box(a-.06, b+.06, 17.2, 17.5, 0, .42, SB, 'flrtb', **K); w.box(a-.14, b+.14, 17.5, 17.72, 0, .54, SB, 'flrtb', **K); w.box(a-.06, b+.06, 17.72, 17.95, 0, .46, SB, 'flrtb', **K)
    w.extrude(0, L, [(0, 17.9), (.38, 17.92), (.42, 18.12), (.66, 18.45), (.8, 18.5), (.8, HT)], 'black', 1, 1, **K)


def old(s, f):
    # tall tower
    o = box(T0, T1, TY0, TY1); wins = {0: [(.66, 10.05, 7.6)], 1: [(.7, 10.0, 5.75)], 2: [], 3: []}
    for i, (p, q) in enumerate(zip(o, o[1:]+o[:1])):
        w = edge(s, p, q, 50+i*9); L = math.dist(p, q); face_of_tower(w, L, wins[i], (4.2, 3.4, 0, 0)[i], (0, 1.45, 6, 6)[i])
        if i == 0: w.face(0, L, 0, 4.2, 0, B2, dens=.4)
        if i == 1:
            c = L/2; h = .85; cells(w, 0, L, 1.45, 3.4, B2, [(c, h, 1.6, 3.2, 0)], 0, .25); w.box(c-.12, c+.12, 1.6, 3.2, -.2, -.06, W, 'flr', **K); [sash(w, a, b, 1.62, 3.2, -.12, (c-1.6, .8), True, .3, None, .07, W) for a, b in ((c-h, c-.12), (c+.12, c+h))]
            w.box(0, L, 0, 1.4, 0, .1, SB, 'f', **K); w.box(-.35, L+.35, 0, 1.45, 0, .5, SB, 'flrt', **K); hood(w, curve(c, 3.75, 1.15), curve(c, 3.75, 1.45), .03, 0, B2)
    e = .8; E = box(T0-e, T1+e, TY0-e, TY1+e); m = ((T0+T1)/2, (TY0+TY1)/2, HT+.65); [up(s, [(*a, HT), (*b, HT), m, m], 'dark', dens=.3) for a, b in zip(E, E[1:]+E[:1])]
    for a, b in zip(E, E[1:]+E[:1]): pass
    # short tower
    o = box(S0, S1, SY0, SY1)
    for i, (p, q) in enumerate(zip(o, o[1:]+o[:1])):
        w = edge(s, p, q, 90+i*9); L = math.dist(p, q); c = L/2; r = 1.43; zs = 13.15; d = -.13; pa = curve(c, zs, r, 1, 8); lo = 7.6 if i == 0 else 9.6; w.face(0, L, 0, lo, 0, B2, dens=.4)
        w.face(0, c-r, lo, zs, 0, B2, **Q); w.face(c+r, L, lo, zs, 0, B2, **Q); w.face(0, c-r, zs, 16.9, 0, B2, **Q); w.face(c+r, L, zs, 16.9, 0, B2, **Q); over(w, pa, 16.9, B2, 0, .13); w.side(c-r, lo, zs, d, 0, B2, True, **K); w.side(c+r, lo, zs, d, 0, B2, False, **K); hood(w, pa, curve(c, zs, r+.24, 1, 8), .03, 0, B2)
        if i in (0, 3): cells(w, c-r, c+r, lo, 14.7, B2, [(c, .5, 8.4 if i == 0 else 9.7, 10.35, 1)], d, .2); tracery(w, c, .5, 8.4 if i == 0 else 9.7, 10.35, d, .2); hooded(w, c, .5, 10.35, d, .26)
        else: w.face(c-r, c+r, lo, 14.7, d, B2, **Q)
        oculus(w, c, 12.65, .68, .25, SB, d); slots(w, .12, L-.12, 15.7, 16.85, 10, B2); w.extrude(0, L, [(.13, 16.85), (.2, 16.9), (.2, 17.0), (.34, 17.12), (.42, 17.35), (.42, 17.5), (0, 17.62)], SB, 1, 1, **K)
        w.face(0, L, 17.55, HS-.1, 0, B2, **K); w.box(-.1, L+.1, HS-.12, HS, -.35, .1, 'black', 'flrtb', **K)
    lid(s, o, HS-.3)
    # front gable between the towers
    g = Wall(s, f.pt(0, 0, -GY), f.u, 30.); T = lambda x: HG-GS*abs(x-GO); a, b = S1, T0; c = 40.85; cells(g, a, b, 7.6, 11.8, B2, [(c, .5, 8.4, 10.55, 1)], 0, .25); tracery(g, c, .5, 8.4, 10.55, 0, .25); hooded(g, c, .5, 10.55, 0, .24); g.face(a, b, 0, 7.6, 0, B2, dens=.4)
    for x0, x1 in ((a, GO), (GO, b)): out(g, [g.pt(x0, 11.8), g.pt(x1, 11.8), g.pt(x1, T(x1)), g.pt(x0, T(x0))], B2, **Q)
    oculus(g, c, 13.35, .95, .34, SB); nn = 6; st = .74
    for k in range(-nn, nn+1): x = GO+k*st; z = T(x)-1.15; g.box(x-.17, x+.17, z-.95, z+.25, 0, .13, B2, 'flr', **K); g.box(x-.17, x+.17, z-1.15, z-.95, 0, .17, SB, 'flrtb', **K); (x+.17 < b and x-.17 > a) or None
    for q in (-1, 1):
        e = (GO-a) if q < 0 else (b-GO); p0, p1 = (GO, HG), (GO+q*e, T(GO+q*e))
        for t0, t1, dd in ((-.035, .32, .75), (.32, .62, .55), (.62, 1.0, .2)):
            out(g, [g.pt(p0[0], p0[1]-t1, dd), g.pt(p1[0], p1[1]-t1, dd), g.pt(p1[0], p1[1]-t0, dd), g.pt(p0[0], p0[1]-t0, dd)], W); v = [g.pt(p0[0], p0[1]-t1, dd), g.pt(p1[0], p1[1]-t1, dd), g.pt(p1[0], p1[1]-t1, 0), g.pt(p0[0], p0[1]-t1, 0)]; s.quad(v if np.cross(v[1]-v[0], v[3]-v[0])[2] < 0 else [v[1], v[0], v[3], v[2]], W, **K)
        for x in np.arange(.35, e-.1, .42): u = GO+q*x; z = T(u)-.62; g.box(u-.09, u+.09, z-.24, z+.02, .2, .48, W, 'flrb', **K)
    # long body: south side with two rows of windows between piers, back gable, roof
    ez, yb = 11.65, LY; sw = edge(s, (NX1, TY1), (NX1, yb), 300); L = yb-TY1; ys = [4.85+i*5.75 for i in range(6)]; y = [0]+[(p+q)/2 for p, q in zip(ys, ys[1:])]+[L]
    cells(sw, 0, L, 1.45, 4.6, B2, [(u, .72, 2.0, 4.1, 0) for u in ys], 0, .25); cells(sw, 0, L, 4.6, 10.8, B2, [(u, .72, 5.3, 9.1, 0) for u in ys], 0, .25)
    for u in ys: glaze(sw, u, .72, 2.0, 4.1, 0, 0, .25, W); glaze(sw, u, .72, 5.3, 9.1, 0, 0, .25, W); [sw.box(u-.85, u+.85, z-.2, z, 0, .12, SB, 'flrtb', **K) for z in (2.0, 5.3)]; sw.box(u-.85, u+.85, 4.1, 4.35, 0, .05, SB, 'flrtb', **K); [sw.box(u-.72, u+.72, z-.015, z+.015, -.16, -.12, W, 'ftb', dens=.3) for z in (6.25, 8.15)]
    [sw.box(u-.4, u+.4, 1.45, 10.75, 0, .22, B2, 'flr', **Q) for u in y[1:-1]]; sw.box(L-.8, L, 1.45, 10.75, 0, .22, B2, 'flr', **Q); sw.box(0, L, 0, 1.45, -.05, .3, SB, 'frt', **Q)
    prof = [(0, ez-.95), (.24, ez-.93), (.24, ez-.5), (.5, ez-.4), (.6, ez-.05), (.6, ez)]; sw.extrude(0, L, prof, W, 0, 1, **K); dentils(sw, 0, L, ez-.68, ez-.48, .36, W, .4, .24)
    nw = edge(s, (NX0, yb), (NX0, GY), 330); nw.face(0, yb-GY, 0, ez, 0, B2, dens=.3); rear(s, (NX1, yb), (NX0, yb), ez, B2, 3, fh=4.4); r = edge(s, (NX1, yb), (NX0, yb)); c = NX1-GO; tp = r.pt(c, HG); out(r, [r.pt(0, ez), r.pt(NX1-NX0, ez), tp, tp], B2, dens=.3)
    up(s, [(NX1+.6, TY1, ez), (NX1+.6, yb+.3, ez), (GO, yb+.3, HG+.03), (GO, TY1, HG+.03)], 'slates', dens=.2); up(s, [(NX0-.5, GY, ez), (NX0-.5, yb+.3, ez), (GO, yb+.3, HG+.03), (GO, GY, HG+.03)], 'slates', dens=.2)
    k = (HG-ez)/(NX1+.6-GO); up(s, [(GO, GY-.745, HG+.03), (T0, GY-.745, HG+.03-k*(T0-GO)), (T0, TY1+.02, HG+.03-k*(T0-GO)), (GO, TY1+.02, HG+.03)], 'slates', dens=.2); up(s, [(GO, GY-.745, HG+.03), (S1, GY-.745, T(S1)+.03), (S1, GY+.02, T(S1)+.03), (GO, GY+.02, HG+.03)], 'slates', dens=.2)
    lathe(s, (GO, 24.0, HG-.1), [(.26, 0), (.26, .7), (.42, .75), (.42, .85), (.3, .95), (.44, 1.0), (.44, 1.1), (.05, 1.25)], 'black', 10)


# ------------------------------------------------------------------ the entrance building
def twin(w, c):
    """Two round-headed windows and a small granite column inside one wide arch."""
    r, zs, d = 1.0, 3.72, -.28; p = curve(c, zs, r, 1, 8); k = Wall(w.s, w.pt(0, 0, d), w.u, w.uo)
    cells(k, c-r, c, 2.25, 4.9, B3, [(c-.5, .37, 2.27, 3.72, 1)], 0, .14); cells(k, c, c+r, 2.25, 4.9, B3, [(c+.5, .37, 2.27, 3.72, 1)], 0, .14)
    for g in (-1, 1): tall(k, c+g*.5, .37, 2.27, 3.72, 0, .16, [3.05]); [k.box(c+g*.5+x-.006, c+g*.5+x+.006, 2.35, 3.0, -.1, -.085, 'pewter', 'flr', dens=.3) for x in (-.15, 0, .15)]; [k.box(c+g*.5-.28, c+g*.5+.28, z-.006, z+.006, -.1, -.085, 'pewter', 'ftb', dens=.3) for z in (2.5, 2.68, 2.86)]
    lathe(w.s, w.pt(c, 2.25, d+.13), [(.15, 0), (.15, .1), (.1, .16), (.095, 1.2), (.14, 1.32), (.17, 1.47)], GR, 10); w.box(c-.19, c+.19, 3.68, 3.8, d, d+.3, S, 'flrtb', **K)
    hood(w, p, curve(c, zs, r+.36, 1, 8), .02, 0, B3); w.box(c-r-.12, c+r+.12, 2.08, 2.25, d, .1, S, 'flrtb', **K); return (c, r, 2.25, zs, 1)


def upper(w, a, b, xs, h, lo, hi, zs, z0, z1, rise=None):
    """Row of square-headed windows, each under a small blind arch."""
    cells(w, a, b, z0, z1, B3, [(x, h, lo, zs, 1) for x in xs], 0, .3)
    for x in xs:
        w.box(x-h, x+h, hi, zs+h, -.3, -.13, B3, 'fb', **K); sash(w, x-h, x+h, lo+.01, hi, -.17, (x-1, lo-.9), True, float(sc.rng.choice([0, .3, .5])), None, .06 if h > .3 else .045, W); hood(w, curve(x, zs, h), curve(x, zs, h+.13), .015, 0, B3, False)
    w.box(xs[0]-h-.2, xs[-1]+h+.2, lo-.16, lo, 0, .1, S, 'flrtb', **K)


def rockbase(w, a, b, wins=(), z=1.95, t=.1):
    """Rough sandstone foot with a smooth course on top and small white basement windows."""
    if wins: h = wins[0][1]; cells(w, a, b, 0, z-.16, R, [(c, h, .35, 1.35, 0) for c, h in wins], t, .2, S); [(w.box(c-h, c+h, .35, 1.35, t-.2, t-.12, W, 'f', **K), sc.glass(w, c-h+.07, c+h-.07, .42, 1.28, t-.115, 0, (c-1, 0), .6, False)) for c, h in wins]
    else: w.face(a, b, 0, z-.16, t, R, **K)
    w.extrude(a, b, [(t, z-.16), (t+.04, z-.15), (t+.04, z-.04), (0, z)], S, 0, 0, **K)


def cap(s, w, a, b, z, d0, d1, h=.28):
    w.box(a-.04, b+.04, z-.42, z-.3, d0-.04, d1+.04, B3, 'flrtb', **K); w.box(a-.1, b+.1, z-.3, z-.12, d0-.1, d1+.1, S, 'flrtb', **K); w.box(a-.16, b+.16, z-.12, z, d0-.16, d1+.16, S, 'flrtb', **K); pyramid(s, w, a-.12, b+.12, z, d0-.12, d1+.12, h, S)


def parapet(w, a, b, top, m0=0, m1=0):
    dentils(w, a, b, top-.5, top-.32, .09, B3, .2); w.extrude(a, b, [(0, top-.32), (.12, top-.3), (.12, top-.24), (.2, top-.2), (.2, top-.02), (-.35, top)], S, m0, m1, **K)


def entrance(s):
    x0, x1, x2, x3 = AX; f = Wall(s, (0, AY, 0), (1, 0, 0), 0.); HP = 8.4
    # the wings
    for a, b, c, xs, h, base in ((x0, x1, 33.35, [32.0+i*.7 for i in range(5)], .2, [(32.75, .3), (33.95, .3)]), (x2+.05, x3, 48.25, [46.78+i*.76 for i in range(5)], .25, [(47.7, .36), (48.8, .36)])):
        it = twin(f, c); cells(f, a, b, 1.9, 5.8, B3, [it], 0, .28); upper(f, a, b, xs, h, 6.4, 7.42, 7.5, 5.8, 8.1); rockbase(f, a-(.1 if a == x0 else 0), b+(.1 if b == x3 else 0), base); f.box(a, b, 5.86, 6.1, 0, .05, B3, 'ftb', **K); parapet(f, a, b, HP, 1 if a == x0 else 0, 1 if b == x3 else 0)
    # corner piers with caps
    for a, b in ((x0-.02, x0+.75), (x3-.62, x3+.02)): f.box(a, b, 6.1, 8.35, -.75, .06, B3, 'flr', **K); cap(s, f, a, b, 8.7, -.75, .06)
    for a, b in ((x1, x1+.95), (x2-.95, x2+.05)): f.box(a, b, 1.9, 9.2, -.8, .13, B3, 'flr', **K); f.box(a, b, 5.86, 6.1, .13, .18, B3, 'flrtb', **K); rockbase(f, a-.03, b+.03, (), 1.95, .24); [f.side(x, 0, 1.94, 0, .24, R, r, **K) for x, r in ((a-.03, False), (b+.03, True))]; cap(s, f, a, b, 9.6, -.8, .13)
    # middle: three arches on two granite columns, five windows, a low gable with a carved block
    a, b, c = x1+.95, x2-.95, 40.8; zs = 3.62; A = [(c-3.12, 1.1), (c, 1.36), (c+3.12, 1.1)]; D = 1.0; f.face(a, A[0][0]-1.1, 0, zs, 0, B3, **K); f.face(A[2][0]+1.1, b, 0, zs, 0, B3, **K); x = a
    for m, r in A: f.face(x, m-r, zs, 5.35, 0, B3, **K); over(f, curve(m, zs, r, 1, 9), 5.35, B3, 0, D); hood(f, curve(m, zs, r, 1, 9), curve(m, zs, r+.38, 1, 9), .02, 0, B3); x = m+r
    f.face(x, b, zs, 5.35, 0, B3, **K); [f.flat(p, q, zs, -D, 0, S, False, **K) for p, q in ((A[0][0]+1.1, c-1.36), (c+1.36, A[2][0]-1.1))]; [f.side(u, 0, zs, -D, 0, B3, r, **K) for u, r in ((A[0][0]-1.1, True), (A[2][0]+1.1, False))]
    f.face(a, b, 5.35, 5.8, 0, B3, **K); dentils(f, a, b, 5.5, 5.72, .1, B3, .24); f.box(a, b, 5.72, 6.1, 0, .13, B3, 'ftb', **K); f.box(a, b, 5.4, 5.5, 0, .04, B3, 'ftb', **K)
    upper(f, a, b, [c+(i-2)*1.33 for i in range(5)], .45, 6.4, 8.1, 8.25, 5.8, 8.75)
    T = lambda u: 9.05+.85*(1-abs(u-c)/(b-c)); w2 = Wall(s, f.pt(0, 0, -.35), -f.u)
    for p, q in ((a, c), (c, b)):
        out(f, [f.pt(p, 8.75), f.pt(q, 8.75), f.pt(q, T(q)-.2), f.pt(p, T(p)-.2)], B3); out(f, [f.pt(p, T(p)-.24, .16), f.pt(q, T(q)-.24, .16), f.pt(q, T(q), .16), f.pt(p, T(p), .16)], S); up(s, [f.pt(p, T(p), .16), f.pt(q, T(q), .16), f.pt(q, T(q), -.35), f.pt(p, T(p), -.35)], S); v = [f.pt(p, T(p)-.24, .16), f.pt(q, T(q)-.24, .16), f.pt(q, T(q)-.24, 0), f.pt(p, T(p)-.24, 0)]; s.quad(v if np.cross(v[1]-v[0], v[3]-v[0])[2] < 0 else v[::-1], S, **K); out(w2, [f.pt(p, 8, -.35), f.pt(q, 8, -.35), f.pt(q, T(q), -.35), f.pt(p, T(p), -.35)], B3)
        n = 20
        for i in range(n): u = p+(q-p)*(i+.5)/n; f.box(u-.06, u+.06, T(u)-.42, T(u)-.22, 0, .09, B3, 'flrb', dens=.1)
    f.box(c-.45, c+.45, 9.5, 10.45, -.4, .2, B3, 'flr', **K); f.box(c-.55, c+.55, 10.4, 10.6, -.45, .28, S, 'flrtb', **K); hood(f, [(c, 10.6)]*9, curve(c, 10.6, .4, 1.2, 4), .16, -.2, S); ring(f, c, 10.82, .06, .16, .22, .16, S, n=10); [lathe(s, f.pt(c+g*.42, 10.6, -.05), [(.1, 0), (.13, .1), (.02, .3)], S, 6) for g in (-1, 1)]; lathe(s, f.pt(c, 11.0, -.02), [(.1, 0), (.14, .12), (.02, .34)], S, 6)
    # columns
    for g in (-1, 1): u = c+g*1.69; f.box(u-.34, u+.34, 0, .28, -.72, .04, S, 'flrt', **K); f.box(u-.28, u+.28, .28, .44, -.62, -.04, S, 'flrt', **K); lathe(s, f.pt(u, .44, -.33), [(.27, 0), (.27, .07), (.225, .14), (.205, 2.72), (.24, 2.76), (.21, 2.8), (.3, 3.0), (.34, 3.06)], GR, 18); [lathe(s, f.pt(u+.23*math.cos(t), 3.22, -.33+.23*math.sin(t)), [(.02, 0), (.07, .08), (.09, .2), (.02, .24)], S, 5) for t in np.arange(8)*math.pi/4]; f.box(u-.36, u+.36, 3.48, zs+.02, -.68, .03, S, 'flrtb', **K)
    # behind the arches
    k = Wall(s, f.pt(0, 0, -D), f.u, 2.); xa, xb = A[0][0]-1.1, A[2][0]+1.1; cells(k, xa, xb, 0, 5.0, B3, [(c+g*3.05, .68, 1.45, 3.7, 1) for g in (-1, 1)], 0, .14); f.flat(xa, xb, .02, -D, .0, 'concrete', True, **K); k.box(xa, xb, 3.32, 3.5, 0, .03, S, 'ftb', **K)
    for g in (-1, 1):
        m = c+g*3.05; leaded(k, m, .68, 1.45, 3.7, 0, .16, 3.55); k.box(m-.78, m+.78, 1.3, 1.45, 0, .08, S, 'flrtb', **K); l, r = sorted((c+g*2.06, c+g*4.18)); f.box(l, r, 0, .74, -D, -.3, S, 'flrt', **K); [(f.box(u-.29, u+.29, .1, .6, -.3, -.26, W, 'flrtb', **K), f.box(u-.22, u+.22, .17, .53, -.26, -.255, 'dark', 'f', **K)) for u in ((l+r)/2-.42, (l+r)/2+.42)]
        f.box(l+.12, r-.12, .76, 1.06, -.42, -.1, RD, 'flrtb', **K)
        for u in np.arange(l+.25, r-.15, .17): lathe(s, f.pt(u, 1.04, -.26), [(.05, 0), (.11, .07), (.09, .16), (.01, .22)], LF, 5)
    # doorway
    d = -.62; q = Wall(s, f.pt(0, 0, d), f.u); z = .3; q.box(c-1.32, c+1.32, 0, zs+.1, -.38, -.02, W, 'flr', **K); q.face(c-1.32, c+1.32, zs+.1, 5.0, -.02, B3, **K); door(q, c, z, 0, 1.3, 2.3, False, False); q.box(c-1.22, c+1.22, 2.82, 3.18, 0, .12, 'black', 'flrtb', **K); q.sign('name50', c, 3.085, .126, 1.75, .15); q.sign('name51', c, 2.915, .126, 2.3, .15); q.extrude(c-1.36, c+1.36, [(0, 3.2), (.14, 3.24), (.18, 3.34), (0, 3.4)], W, 0, 0, **K)
    f.box(c-1.34, c+1.34, .15, .3, -.62, -.05, S, 'ft', **K); f.box(c-1.34, c+1.34, 0, .15, -.05, .4, S, 'flrt', **K)
    # round red awning with the number
    r, dp, hh, zb = 1.55, 1.3, 1.5, 3.72; pt = lambda u, v: tuple(f.pt(c-r*math.cos(math.pi*u)*math.cos(v*math.pi/2), zb+hh*math.sin(v*math.pi/2), .02+dp*math.sin(math.pi*u)*math.cos(v*math.pi/2))); s.grid(pt, 14, 6, AW, uvs=(4, 2))
    E = [(c-r*math.cos(math.pi*i/14), .02+dp*math.sin(math.pi*i/14)) for i in range(15)]
    for i, ((u0, d0), (u1, d1)) in enumerate(zip(E, E[1:])): dz = .2 if i % 2 else .26; s.quad([f.pt(u0, zb-.24, d0*1.01), f.pt(u1, zb-.24, d1*1.01), f.pt(u1, zb+.01, d1*1.01), f.pt(u0, zb+.01, d0*1.01)], CR, **K); s.quad([f.pt(u1, zb-.24, d1), f.pt(u0, zb-.24, d0), f.pt(u0, zb+.01, d0), f.pt(u1, zb+.01, d1)], CR, **K); s.quad([f.pt(u1, zb, d1), f.pt(u0, zb, d0), f.pt(c, zb, 0), f.pt(c, zb, 0)], AW, **K)
    f.sign('number', c, zb+.24, dp+.045, .5, .34)
    # name, lamps over it, banner on the pier
    f.sign('name', 48.25, 5.58, .05, 3.0, .4); f.sign('name2', 48.25, 5.13, .05, 1.5, .4)
    for u in (47.35, 49.2): tube(s, [f.pt(u, 6.0, .06), f.pt(u, 6.35, .2), f.pt(u, 6.62, .55), f.pt(u, 6.55, .85), f.pt(u, 6.4, .92)], .022, S, 5); lathe(s, f.pt(u, 6.12, .92), [(.2, 0), (.1, .16), (.05, .3), (.02, .34)], S, 8); lathe(s, f.pt(u, 6.13, .92), [(.01, 0), (.19, .001)], W, 8)
    sc.blade(f, 45.75, 7.35, .85, 2.1, 'banner', .3, 'black', .03)
    # north side beside the porch, south side beside the gate, roof
    n = edge(s, (x0, BY), (x0, AY), 60); L = BY-AY; cells(n, 0, L, 1.9, 5.8, B3, [(1.15, .36, 2.5, 4.25, 1)], 0, .22); tall(n, 1.15, .36, 2.5, 4.25, 0, .22, [3.45]); n.box(.7, 1.6, 2.35, 2.5, 0, .09, S, 'flrtb', **K); upper(n, 0, L, [.75, 1.4], .2, 6.4, 7.42, 7.5, 5.8, 8.1); n.box(0, L, 5.86, 6.1, 0, .05, B3, 'ftb', **K); parapet(n, 0, L, HP, 0, 1); rockbase(n, 0, L+.1)
    so = edge(s, (x3, AY), (x3, TY0), 70); L = TY0-AY; so.face(0, L, 1.9, 5.8, 0, B3, **K); upper(so, 0, L, [1.25, 1.85, 2.45], .2, 6.4, 7.42, 7.5, 5.8, 8.1); so.box(0, L, 5.86, 6.1, 0, .05, B3, 'ftb', **K); parapet(so, 0, L, HP, 1, 0); rockbase(so, -.1, L)
    [flat_roof(s, box(a, b, AY+.34, GY), HP-.35) for a, b in ((x0, x1+.3), (x2-.3, x3))]; prism(s, box(x1+.3, x2-.3, AY+.34, GY), HP-.4, 8.85, B3, .3, 'roof')


def gate(s):
    """Broken-off garden wall with a round arch and a wrought-iron gate, south of the entrance building."""
    y = -.75; t = .5; f = Wall(s, (0, y, 0), (1, 0, 0), 0.); a, b, c, r, zs, H = AX[3], 52.85, 51.6, .75, 2.55, 4.1; k = Wall(s, (0, y+t, 0), (-1, 0, 0), 0.)
    for w, g in ((f, 1), (k, -1)):
        m = g*c; l, h = sorted((g*a, g*b)); w.face(l, m-r, 1.9, zs, 0, B3, **K); w.face(m+r, h, 1.9, zs, 0, B3, **K); w.face(l, m-r, zs, H-.3, 0, B3, **K); w.face(m+r, h, zs, H-.3, 0, B3, **K); over(w, curve(m, zs, r, 1, 8), H-.3, B3, 0, t if g > 0 else 0); hood(w, curve(m, zs, r, 1, 8), curve(m, zs, r+.33, 1, 8), .03, 0, B3); dentils(w, l, h, H-.52, H-.32, .1, B3, .22)
        for p, q in ((l, m-r), (m+r, h)): rockbase(w, p, q, (), 1.95, .08)
    f.box(a, b+.08, H-.32, H, -t-.18, .18, S, 'flrtb', **K); [f.side(u, z0, z1, -t-e, e, S, q, **K) for u, q in ((c-r, True), (c+r, False)) for z0, z1, e in ((0, 1.95, .08), (1.95, zs, 0))]; f.side(b, 1.9, H-.3, -t, 0, 'bstoner', True, **K); f.side(b, 0, 1.95, -t-.12, .12, R, True, **K); [f.box(a_, b+.005, 1.7, 1.93, -t-.11, .11, S, 't', **K) for a_ in (c+r,)]
    e = -.3; I = dict(dens=.25); [f.box(c+x-.012, c+x+.012, .05, 2.5, e-.012, e+.012, 'black', 'flr', **I) for x in np.linspace(-r+.05, r-.05, 13)]; kb = [f.box(c-r, c+r, z, z+.05, e-.02, e+.02, 'black', 'ftb', **I) for z in (.08, 1.0, 2.45)]; f.box(c-r, c+r, .1, .62, e-.006, e+.006, 'black', 'f', **I); k.box(-c-r, -c+r, .1, .62, -t-e-.006, -t-e+.006, 'black', 'f', **I)
    for w, m, d in ((f, c, e), (k, -c, -t-e)): [w.box(m-r, m+r, z, z+.05, d-.01, d+.02, 'black', 'f', **I) for z in (.08, 1.0, 2.45)]; hood(w, curve(m, 2.5, r-.05, 1, 6), curve(m, 2.5, r-.01, 1, 6), d+.012, d-.0, 'black'); [ring(w, m+x, z, q, q+.022, d+.012, d, 'black', n=12) for x, z, q in ((-.36, 2.68, .14), (.36, 2.68, .14), (-.2, 2.95, .09), (.2, 2.95, .09), (0, 2.72, .1))]; w.box(m-.012, m+.012, 2.5, 3.2, d, d+.012, 'black', 'flr', **I)


def wing(s, n):
    """East end of Church Street: a lower gabled wing, drawn after an old postcard only."""
    y0, y1 = 2*YC, LY; c = LY-(y0+y1)/2; h = (y1-y0)/2; e, p = 10.0, 14.6; w = Wall(s, n.pt(0, 0, -.5), n.u, 400.); xs = [c+(i-1)*3.4 for i in range(3)]; w.face(0, 2*h, 0, 2.2, 0, R, **Q); w.box(0, 2*h, 2.0, 2.2, 0, .08, S, 'ftb', **K); cells(w, 0, 2*h, 2.2, 5.9, B1, [(x, .55, 2.6, 4.9, 0) for x in xs]); cells(w, 0, 2*h, 5.9, e, B1, [(x, .55, 6.5, 8.6, 1) for x in xs]); [glaze(w, x, .55, 2.6, 4.9, 0, frame=W) for x in xs]; [glaze(w, x, .55, 6.5, 8.6, 1, frame=W) for x in xs]; [w.box(x-.65, x+.65, z-.14, z, 0, .08, S, 'flrtb', **K) for x in xs for z in (2.6, 6.5)]
    t = w.pt(c, p); out(w, [w.pt(0, e), w.pt(2*h, e), t, t], B1, **Q); sl = (p-e)/h; rake(w, c, h+.02, p+.12, sl, .6, .35, 0)
    rear(s, (NX0, y1), (.5, y1), e, B1, 9, fh=3.9); rear(s, (UC-HW, y0), (.5, y0), 9.9, B1, 11) if 0 else None
    [up(s, [(.155, y, z), (.155, (y0+y1)/2, p+.14), (NX0, (y0+y1)/2, p+.14), (NX0, y, z)], 'slates', dens=.25) for y, z in ((y0-.0, e+.12), (y1+.05, e+.12-sl*.05))]
    q = edge(s, (.5, y0), (NX0, y0), 420); q.face(0, NX0-.5, 0, e, 0, B1, dens=.3)


def hochstein(s):
    f, n = hall(s); canopy(s, f); ramp(s, f); old(s, f); entrance(s); gate(s); wing(s, n)
    a, b, c, d = UC-HW, UC+HW, YC-HW, YC+HW; skirt(s, [(NX0, LY), (.5, LY), (.5, 32.05), (-.9, 32.05), (-.9, 26.35), (.5, 26.35), (.5, d), (0, d), (0, c), (BX, c), (BX, BY), (1.15, BY), (1.15, -.6), (6.85, -.6), (6.85, 0), (b, 0), (b, -.6), (30.7, -.6)], 1.6, R); skirt(s, [(9.4, -2.6), (30.7, -2.6)], 1.6, B1); skirt(s, [(1.2, -2.3), (6.8, -2.3)], 1.6, S); skirt(s, [(AX[0], BY), (AX[0], AY), (AX[3], AY), (AX[3], 0)], 1.6, R); skirt(s, [(NX1, TY1), (NX1, LY), (NX0, LY)], 1.6, SB)


RAMP = [(9.4, -2.65), (26.1, -2.65), (26.1, -4.5), (29.3, -4.5), (29.3, -2.65), (30.7, -2.65), (30.7, 0), (9.4, 0)]
SITE = dict(id='osm-way-108352066', name='Hochstein School', origin=P[0], deg=math.degrees(math.atan2(P[1][1]-P[0][1], P[1][0]-P[0][0])), base=2.72, build=hochstein, seed=1890,
            solids=[(10.0, box(0, NX1, 0, LY)), (12.8, box(UC-HW, UC+HW, 0, 2*YC)), (12.8, box(0, XW[1], YC-HW, YC+HW)), (19.0, box(UC-3.5, UC+3.5, 0, 2*YC)), (19.0, box(0, XW[1], YC-3.5, YC+3.5)), (14.6, box(GO-5.3, GO+5.3, GY, LY)),
                    (HT, box(T0-.42, T1+.42, TY0-.42, TY1+.42)), (HS, box(S0, S1, SY0, SY1)), (8.4, box(AX[0], AX[3], AY, .1)), (6.5, box(1.15, 6.85, -.6, .9)), (6.5, box(24.15, 29.85, -.6, .9)), (6.5, box(-.9, .6, 26.35, 32.05)),
                    (1.85, RAMP), (1.85, box(1.2, 6.8, -4.1, -.6)), (4.1, box(AX[3], 52.85, -.75, -.25))])
