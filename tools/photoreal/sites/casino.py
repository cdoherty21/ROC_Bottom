"""The Genesee Crown: the story's casino hotel on Parcel 5, East Main Street. Invented from the ground up: no real building stands here (the lot is a park),
and it copies no real casino. The script asks for two underground parking levels, service lifts and a loading dock; the ramp and the dock are doors only.

Frame: origin at the lot's north-east corner, x west along East Main Street, y south into the lot. The game's starting point is at (0.9, 11.9): keep it open.
"""
import math
import numpy as np
import scene as sc
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge, curtain
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up

P0, P1 = (-694.738, 511.301), (-741.447, 498.936); BASE = 11.8; DEG = math.degrees(math.atan2(P1[1]-P0[1], P1[0]-P0[0])); EC, ES = math.cos(math.radians(DEG)), math.sin(math.radians(DEG))
BULB, NEON, SCREEN, GOLD, JEWEL, FIN, HALL, MIRROR = range(10, 18); AU, RUBY, PINK, WARM, EMERALD, BLUE = range(6)
G = dict(extra=(0, GOLD, 0, 0), dens=.25); BK, CO, RD = 'casino_black', 'casino_concrete', 'casino_carpet'
BODY = box(1.5, 45.5, 20., 88.); H, EL = 17.4, 4.6; CX, CY = 23.5, 56.; TZ0, FLOORS, FH = 17.4, 20, 3.3; TZ1 = TZ0+FLOORS*FH
lens = lambda t, g: (CX+18.5*t, CY+g*(11-6*t*t))
NORTH = [lens(-1+i/6, -1) for i in range(13)]; SOUTH = [lens(1-i/6, 1) for i in range(13)]; TOWER = NORTH+SOUTH


def X(mode, hue=AU, w=0, dens=.4): return dict(extra=(int(sc.rng.integers(0, 256)), mode, hue, int(w)), dens=dens)
def shine(w, u0, u1, z0, z1, d, mode, hue=AU, p=0, uv=None):
    """A lit rectangle on a wall. Pictures count from the middle, bulbs from the corner."""
    o = ((u0+u1)/2, (z0+z1)/2) if mode == SCREEN else (u0, z0); w.face(u0, u1, z0, z1, d, 'glass', uv=uv or [(a-o[0], b-o[1]) for a, b in ((u0, z0), (u1, z0), (u1, z1), (u0, z1))], **X(mode, hue, p))
def gbox(w, u0, u1, z0, z1, d0, d1, f='flrtb'): w.box(u0, u1, z0, z1, d0, d1, 'glass', f, **G)
def frame(w, u0, u1, z0, z1, d, t=.3, mode=BULB, hue=WARM, p=30):
    """A border of bulbs (or neon) round a rectangle."""
    shine(w, u0, u1, z0, z0+t, d, mode, hue, p); shine(w, u0, u1, z1-t, z1, d, mode, hue, p); [shine(w, a, a+t, z0+t, z1-t, d, mode, hue, p) for a in (u0, u1-t)]
def ground(x, y): return terrain.height(P0[0]+x*EC-y*ES, P0[1]+x*ES+y*EC)+.28-BASE


def fan(s, w, c, z, d):
    """The half-round sunburst over the doors: a video wall inside rings of bulbs and gold."""
    n = 28; at = lambda r, i: (c+r*math.cos(math.pi*(1-i/n)), z+r*math.sin(math.pi*(1-i/n)))
    for i in range(n):
        a, b = at(7.2, i), at(7.2, i+1); q = [(c, z), b, a]; s.quad([w.pt(*v, d) for v in (q[0], q[1], q[2], q[2])], 'glass', uv=[(v[0]-c, v[1]-z) for v in (q[0], q[1], q[2], q[2])], **X(SCREEN))
        for r0, r1, m, h, p, e in ((7.2, 7.8, BULB, WARM, 60, .06), (7.8, 8.5, GOLD, 0, 0, .3), (8.5, 9.1, BULB, WARM, 60, .06), (9.1, 9.35, NEON, RUBY, 0, .1), (9.35, 10.3, GOLD, 0, 0, .4)):
            v = [at(r0, i), at(r0, i+1), at(r1, i+1), at(r1, i)]; L = round(math.pi*r0/.6)*.6; s.quad([w.pt(*k, d+e) for k in v][::1], 'glass', uv=[(L*i/n, 0), (L*(i+1)/n, 0), (L*(i+1)/n, r1-r0), (L*i/n, r1-r0)], **(G if m == GOLD else X(m, h, p)))
        a, b = at(10.3, i), at(10.3, i+1); s.quad([w.pt(*a, d+.4), w.pt(*b, d+.4), w.pt(*b, 0), w.pt(*a, 0)], 'glass', **G)
    for i in range(1, 8): x, y = at(7.1, i*n/8); a = math.pi*(1-i/8); u = np.array((-math.sin(a), math.cos(a)))*.09; q = [w.pt(c-u[0], z-u[1], d+.12), w.pt(c+u[0], z+u[1], d+.12), w.pt(x+u[0], y+u[1], d+.12), w.pt(x-u[0], y-u[1], d+.12)]; s.quad(q if np.dot(np.cross(q[1]-q[0], q[2]-q[0]), w.n) > 0 else q[::-1], 'glass', **G)


def lower(s, w, a, b, posters=(), screen=None):
    """Two-storey skin of the podium between a and b: black stone, smoked glass with gold ribs, a video ribbon, a gold cornice."""
    w.face(a, b, 0, EL, 0, BK, **Q); gbox(w, a, b, EL, EL+.35, 0, .3, 'ftb'); shine(w, a, b, EL-.28, EL-.02, .02, BULB, WARM, 26)
    n = max(1, round((b-a)/1.1)); curtain(w, a, b, [(EL+.35, 8.4, 6), (8.4, 12.3, 6)], n, 0, 0, 'black', .3); m = max(1, round((b-a)/4.4))
    for i in range(m+1): u = min(max(a+(b-a)*i/m, a+.2), b-.2); gbox(w, u-.2, u+.2, EL+.35, 12.3, 0, .55, 'flr'); shine(w, u-.07, u+.07, EL+.45, 12.2, .56, FIN, AU, i*37 % 255)
    e = b if screen is None else screen; gbox(w, a, b, 12.3, 12.55, 0, .45, 'ftb'); shine(w, a, e, 12.55, 15.7, .1, SCREEN) if e > a else None
    if e < b: w.face(e, b, 12.55, 15.7, 0, BK, **Q); [gbox(w, e, b, z, z+.12, 0, .08, 'f') for z in (13.3, 14.1, 14.9)]
    shine(w, a, b, 15.7, 16.0, .3, BULB, WARM, 30); w.flat(a, b, 15.7, 0, .3, BK, False, **Q); gbox(w, a, b, 16.0, 16.7, 0, .8, 'ftb'); w.box(a, b, 16.7, H, -.4, .2, BK, 'fb', **Q)
    for c in posters: w.box(c-1.5, c+1.5, .8, 4.0, 0, .12, 'black', 'flrtb', **K); shine(w, c-1.25, c+1.25, 1.05, 3.75, .13, SCREEN); frame(w, c-1.5, c+1.5, .8, 4.0, .135, .12, NEON, RUBY)


def entrance(s):
    w = edge(s, BODY[0], BODY[1], 0); L = 44.; c = 22.; lower(s, w, 0, 11.2, (5.6,)); lower(s, w, 32.8, L, (38.4,)); w.face(11.2, 32.8, EL, H, 0, BK, **Q)
    w.face(11.2, 32.8, .3, EL-.5, -.1, 'glass', uv=[(0, 0), (21.6, 0), (21.6, EL-.8), (0, EL-.8)], **X(HALL))
    w.face(11.2, 32.8, 0, .3, -.05, 'black', **K); w.face(11.2, 32.8, EL-.5, EL, 0, BK, **K); [gbox(w, u-.05, u+.05, .2, EL-.5, -.1, .05, 'flr') for u in np.arange(11.8, 33.5, 1.2)]; gbox(w, 11.2, 32.8, 2.7, 2.82, -.1, .03, 'ftb')
    for u in (11.2, 32.8): gbox(w, u-.9, u+.9, 0, 16.7, 0, 1.3, 'flrt'); [shine(w, u-.7+i*.5, u-.3+i*.5, .5, 16.2, 1.31, BULB, WARM, 40) for i in range(3)]
    fan(s, w, c, EL+1.6, 1.0); shine(w, 12.1, 31.9, 16.75, 17.05, .35, BULB, PINK, 30); w.box(12.1, 31.9, 16.7, H+.3, 0, .34, BK, 'ft', **Q)


def canopy(s):
    z0, z1 = 5.0, 6.6; n = 12; front = [(11.5+24*i/n, 8.6-5.0*math.sin(math.pi*i/n)**.8) for i in range(n+1)]
    for (x0, y0), (x1, y1) in zip(front, front[1:]):
        w = edge(s, (x0, y0), (x1, y1)); l = math.dist((x0, y0), (x1, y1)); w.face(0, l, z0, z1, 0, BK, **K); shine(w, 0, l, z0, z0+.28, .03, BULB, WARM, 28); shine(w, 0, l, z1-.28, z1, .03, BULB, WARM, 28); shine(w, 0, l, z0+.45, z0+.55, .02, NEON, RUBY); shine(w, 0, l, z1-.55, z1-.45, .02, NEON, RUBY); gbox(w, 0, l, z1, z1+.18, -.3, .12, 'ftb')
        q = [(x0, y0, z0), (x0, 20., z0), (x1, 20., z0), (x1, y1, z0)]; s.quad(q, 'glass', uv=[(v[0], v[1]) for v in q], **X(BULB, WARM, 70)); up(s, [(x0, y0, z1), (x1, y1, z1), (x1, 20, z1), (x0, 20, z1)], BK, dens=.3)
    for a, b in (((11.5, 20), front[0]), (front[-1], (35.5, 20))): w = edge(s, a, b); l = math.dist(a, b); w.face(0, l, z0, z1, 0, BK, **K); shine(w, 0, l, z0, z0+.28, .03, BULB, WARM, 28); shine(w, 0, l, z1-.28, z1, .03, BULB, WARM, 28); gbox(w, 0, l, z1, z1+.18, -.3, .12, 'ftb')
    for x, y in POSTS: lathe(s, (x, y, 0), [(.8, 0), (.8, .75), (.62, .85), (.45, 1.05), (.40, 4.2), (.5, 4.35), (.8, 4.9), (.8, 5.0)], 'glass', 14, .25, extra=(0, GOLD, 0, 0)); lathe(s, (x, y, 0), [(.47, 1.5), (.47, 1.62)], 'glass', 14, .3, extra=(0, NEON, RUBY, 0))
    w = edge(s, (13.2, 3.1), (33.8, 3.1)); L = 20.6; w.box(0, L, 5.2, 9.0, -.7, 0, BK, 'flrtb', **K); frame(w, 0, L, 5.2, 9.0, .02, .34, BULB, WARM, 34); frame(w, .5, L-.5, 5.7, 8.5, .02, .09, NEON, RUBY); w.sign('name', L/2, 7.1, .04, 18.6, 2.0); b = edge(s, (33.8, 3.8), (13.2, 3.8)); frame(b, 0, L, 5.2, 9.0, .02, .34, BULB, WARM, 34)
    small_crown(s, 23.5, 3.45, 9.0, 2.6, .55, 2.2)


POSTS = [(14.3, 8.3), (32.7, 8.3), (19., 5.6), (28., 5.6), (14.3, 15.6), (32.7, 15.6)]


def small_crown(s, x, y, z, a, b, h):
    """Flat crown ornament, both sides."""
    for y0, y1, f in ((y-b, y-b, 1), (y+b, y+b, -1)):
        w = edge(s, (x-a, y0), (x+a, y0)) if f > 0 else edge(s, (x+a, y0), (x-a, y0)); w.face(0, 2*a, z, z+h*.28, 0, 'glass', **G); shine(w, .1, 2*a-.1, z+h*.08, z+h*.2, .02, BULB, WARM, 20)
        for i in range(5):
            c = (i+.5)*2*a/5; t = h*(1 if i == 2 else .86 if i % 2 else .74); q = [w.pt(c-a/5, z+h*.28, 0), w.pt(c+a/5, z+h*.28, 0), w.pt(c, z+t, 0)]; s.quad([*q, q[2]], 'glass', **G); s.quad([w.pt(c+a/5, z+h*.28, -.02), w.pt(c-a/5, z+h*.28, -.02), w.pt(c, z+t, -.02), w.pt(c, z+t, -.02)], 'glass', **G)
    for i in range(5): c = x-a+(i+.5)*2*a/5; t = h*(1 if i == 2 else .86 if i % 2 else .74); r = .1*h*.55; lathe(s, (c, y, z+t), [(0, -r), (r, 0), (0, r)], 'glass', 8, .3, extra=(i*40, JEWEL, RUBY, 0))
    prism(s, box(x-a, x+a, y-b, y+b), z, z+.02, BK, .3, BK)


def blade(s):
    """Tall upright sign on the east corner, read from both ends of East Main Street."""
    z0, z1 = 8., 35.; prism(s, box(3.0, 4.3, 14.0, 19.9), z0, z1, BK, .15, BK); s.quad([(3., 14., z0), (3., 19.9, z0), (4.3, 19.9, z0), (4.3, 14., z0)], 'glass', uv=[(0, 0), (0, 5.9), (1.3, 5.9), (1.3, 0)], **X(BULB, WARM, 43))
    for a, b in (((3.0, 19.9), (3.0, 14.0)), ((4.3, 14.0), (4.3, 19.9))): w = edge(s, a, b); L = 5.9; frame(w, 0, L, z0, z1, .02, .45, BULB, WARM, 45); frame(w, .6, L-.6, z0+.6, z1-.6, .02, .12, NEON, RUBY); w.sign('blade', L/2, (z0+z1)/2, .05, 3.7, 24.)
    w = edge(s, (3.0, 14.0), (4.3, 14.0)); shine(w, .2, 1.1, z0, z1, .02, BULB, PINK, 45); small_crown(s, 3.65, 16.95, z1, .62, 2.4, 3.2); [tube(s, [(3.65, 19.9, z), (3.65, 22.5, z-1.5)], .12, 'black', 6) for z in (16.9, 12)]


def sides(s):
    w = edge(s, BODY[1], BODY[2], 400); lower(s, w, 0, 46, (6, 16, 26, 36), 24); w.face(46, 68, 0, H, 0, BK, **Q); [gbox(w, 46, 68, z, z+.14, 0, .08, 'f') for z in (EL, 8.5, 12.4, 16.2)]; w.box(50, 51.2, .3, 2.6, 0, .06, 'steel', 'flrt', **K); w.sign('staff', 50.6, 2.95, .05, 2.2, .32)
    w = edge(s, BODY[3], BODY[0], 500); lower(s, w, 26, 68, (32, 42, 52, 62), 44); u0, u1, t = 12., 20., 3.9
    w.face(0, u0, 0, H, 0, BK, **Q); w.face(u1, 26, 0, H, 0, BK, **Q); w.face(u0, u1, t, H, 0, BK, **Q); [gbox(w, 0, 26, z, z+.14, 0, .08, 'f') for z in (8.5, 12.4, 16.2)]
    # way down to the two parking levels: the slab dips behind the wall as far as a closed steel gate
    [w.side(u, 0, t, -6, 0, CO, r, **K) for u, r in ((u0, True), (u1, False))]; w.flat(u0, u1, t, -6, 0, CO, False, **K); w.box(u0, u1, 0, t, -6.1, -6, 'steel', 'f', **K); [w.box(u0, u1, z, z+.05, -6, -5.94, 'dark', 'ftb', dens=.3) for z in np.arange(.4, t, .35)]; w.box(u0, u1, 0, max(ground(1.5, y) for y in (68, 72, 76))+.12, -6, 0, 'casino_drive', 't', **K)
    frame(w, u0-.35, u1+.35, .2, t+.35, .05, .3, BULB, WARM, 30); w.box(u0-.3, u1+.3, t+.5, t+1.9, 0, .4, BK, 'flrtb', **K); w.sign('parking', (u0+u1)/2, t+1.2, .42, 7.4, .95); shine(w, u0-.3, u1+.3, t+.5, t+.62, .41, NEON, BLUE); shine(w, u0-.3, u1+.3, t+1.78, t+1.9, .41, NEON, BLUE)
    for u in (u0+.35, u1-.35): tube(s, [w.pt(u, 0, .5), w.pt(u, 1.35, .5)], .1, 'yellow', 8)
    w.box((u0+u1)/2-2.9, (u0+u1)/2+2.9, t-.45, t-.3, -.6, -.5, 'yellow', 'flrtb', **K)


def back(s):
    """South side: the loading dock the story needs."""
    w = edge(s, BODY[2], BODY[3], 600); L = 44.; D = [10., 16.5, 23.]; h, lo, hi = 2.1, 1.15, 5.2; u = 0.
    for c in D: w.face(u, c-h, 0, 9, 0, CO, **Q); w.face(c-h, c+h, 0, lo, 0, CO, **Q); w.face(c-h, c+h, hi, 9, 0, CO, **Q); u = c+h
    w.face(u, L, 0, 9, 0, CO, **Q); w.face(0, L, 9, H, 0, BK, **Q); gbox(w, 0, L, 9, 9.2, 0, .1, 'ftb'); gbox(w, 0, L, 16.0, 16.7, 0, .5, 'ftb'); [w.box(x-.012, x+.012, .3, 9, 0, .004, 'dark', 'f', dens=.4) for x in np.arange(2.2, L, 4.4) if not any(abs(x-c) < h+.1 for c in D)]
    for i, c in enumerate(D):
        w.box(c-h, c+h, lo, hi, -.3, -.22, 'casino_door', 'f', **K); [w.box(c-h, c+h, z, z+.03, -.22, -.19, 'casino_door', 'fb', dens=.3) for z in np.arange(lo+.3, hi-.1, .3)]; [w.side(c+g*h, lo, hi, -.3, 0, CO, g < 0, **K) for g in (-1, 1)]; w.flat(c-h, c+h, hi, -.3, 0, CO, False, **K); w.flat(c-h, c+h, lo, -.3, 0, CO, True, **K)
        for g in (-1, 1): w.box(c+g*1.5-.2, c+g*1.5+.2, lo-.6, lo-.05, 0, .14, 'black', 'flrtb', **K); w.box(c+g*(h+.12)-.1, c+g*(h+.12)+.1, lo, hi+.1, 0, .12, 'yellow', 'flrt', **K); tube(s, [w.pt(c+g*(h+.7), 0, 1.3), w.pt(c+g*(h+.7), 1.2, 1.3)], .1, 'yellow', 8)
        w.sign(f'dock{i+1}', c, hi+.75, .03, .9, .9)
    w.box(D[0]-3, D[2]+3, 6.7, 6.95, 0, 2.4, 'steel', 'flrtb', **K); shine(w, D[0]-3, D[2]+3, 6.55, 6.68, 2.3, NEON, WARM); w.sign('deliveries', 34, 4.6, .03, 7.5, .8); w.box(31, 32.2, .4, 2.7, 0, .06, 'steel', 'flrt', **K); w.sign('staff', 31.6, 3.05, .05, 2.2, .32); w.box(38, 41, .3, 1.9, .2, 2.1, 'mtgreen', 'flrt', **K)


def tower(s):
    r = [(TZ0+i*FH, TZ0+i*FH+2.5, 4) for i in range(FLOORS)]+[(TZ0+i*FH+2.5, TZ0+(i+1)*FH, 8) for i in range(FLOORS)]; r.sort(); n = len(TOWER)
    for i in range(n):
        a, b = TOWER[i], TOWER[(i+1) % n]; l = math.dist(a, b); w = edge(s, a, b, 700+i*5); end = l > 6; curtain(w, 0, l, r, 6 if end else 2, 0, 0, 'black', .55, 2)
        gbox(w, -.1, .1 if not end else .3, TZ0, TZ1, 0, .6, 'flr'); shine(w, -.1, .1, TZ0+.2, TZ1, .61, FIN, AU, 0 if i % 2 else 110); [gbox(w, 0, l, z-.18, z+.18, 0, .3, 'ftb') for z in (TZ0+FH*5, TZ0+FH*10, TZ0+FH*15)]; gbox(w, 0, l, TZ1, TZ1+1.4, 0, .7, 'ftb'); shine(w, 0, l, TZ1+.45, TZ1+.95, .72, BULB, WARM, 50); w.face(0, l, TZ1+1.4, TZ1+2., -.1, BK, **Q)
    flat_roof(s, TOWER, TZ1+1.4)
    for y, f in ((CY-11.7, 1), (CY+11.7, -1)):                              # the name in the sky, on both broad sides
        a, b = ((CX-12.5, y), (CX+12.5, y)); w = edge(s, a, b) if f > 0 else edge(s, b, a); w.box(0, 25, 70.2, 80.6, -3.2, 0, BK, 'flrtb', **Q); frame(w, 0, 25, 70.2, 80.6, .03, .6, BULB, WARM, 60); frame(w, .8, 24.2, 71., 79.8, .03, .18, NEON, RUBY); w.sign('sky', 12.5, 75.4, .06, 21.6, 7.4)


def crown(s):
    z = TZ1+1.4; A, B = 16.6, 9.2; n = 48; pt = lambda t, k, h: (CX+A*k*math.cos(t), CY+B*k*math.sin(t), h); T = lambda i: 2*math.pi*i/n; arc = 2*math.pi*13.3
    def ring(k0, h0, k1, h1, kw, inside=False):
        for i in range(n):
            a, b = T(i), T(i+1); q = [pt(a, k0, h0), pt(b, k0, h0), pt(b, k1, h1), pt(a, k1, h1)]; uv = [(arc*i/n, 0), (arc*(i+1)/n, 0), (arc*(i+1)/n, abs(h1-h0)), (arc*i/n, abs(h1-h0))]; s.quad(q[::-1] if inside else q, 'glass', uv=uv[::-1] if inside else uv, **kw)
    ring(1.0, z, 1.03, z+.9, G); ring(1.03, z+.9, 1.0, z+1., G); ring(1.0, z+1., 1.0, z+1.6, X(BULB, WARM, 60)); ring(1.0, z+1.6, 1.0, z+3.9, G); ring(1.0, z+3.9, 1.0, z+4.5, X(BULB, WARM, 60)); ring(1.05, z+4.5, 1.05, z+5.2, G); ring(1.0, z+4.5, 1.05, z+4.5, G, True); ring(1.05, z+5.2, .97, z+5.2, G); ring(.97, z+1, .97, z+5.2, G, True)
    for i in range(16):                                                    # jewels round the band
        t = 2*math.pi*(i+.5)/16; c = np.array(pt(t, 1.012, z+2.75)); u = np.array((-A*math.sin(t), B*math.cos(t), 0)); u /= np.linalg.norm(u); o = np.array((u[1], -u[0], 0)); m = 8; e = [c+u*1.15*math.cos(2*math.pi*j/m)+np.array((0, 0, .85))*math.sin(2*math.pi*j/m) for j in range(m)]; h = c+o*.55; x = X(JEWEL, (RUBY, EMERALD, RUBY, BLUE)[i % 4])
        for j in range(m): s.quad([h, e[j], e[(j+1) % m], e[(j+1) % m]], 'glass', **x)
    for i in range(12):                                                    # the points lean outward and carry glowing balls
        t = 2*math.pi*i/12; w = math.pi/12; big = i % 2 == 0; top = z+(14.5 if big else 11.2); m = 6; f = lambda k: (1.05+.17*k*k, z+5.2+(top-z-5.2)*k); wd = lambda k: w*(1-k)**.8*.98+.012
        for j in range(m):
            a, b = f(j/m), f((j+1)/m); q = [pt(t-wd(j/m), *a), pt(t+wd(j/m), *a), pt(t+wd((j+1)/m), *b), pt(t-wd((j+1)/m), *b)]; s.quad(q, 'glass', **G); s.quad([(CX+(x-CX)*.99, CY+(y-CY)*.99, h) for x, y, h in q[::-1]], 'glass', **G)
            if big and j < 5: g = [pt(t-wd(j/m)*.12, a[0]+.012, a[1]), pt(t+wd(j/m)*.12, a[0]+.012, a[1]), pt(t+wd((j+1)/m)*.12, b[0]+.012, b[1]), pt(t-wd((j+1)/m)*.12, b[0]+.012, b[1])]; s.quad(g, 'glass', **X(NEON, PINK))
        r = 1.15 if big else .8; lathe(s, pt(t, f(1)[0], top), [(0, -r*.5), (r*.75, 0), (r, r*.6), (r*.7, r*1.3), (0, r*1.6)], 'glass', 10, .3, extra=(i*20, JEWEL, RUBY if big else WARM, 0))
    m = 5; D = lambda t, k: (CX+A*.95*math.cos(t)*math.cos(k), CY+B*.95*math.sin(t)*math.cos(k), z+4.6+6.4*math.sin(k))      # velvet cap, lit from inside
    for i in range(24):
        for j in range(m): a, b, c, d = 2*math.pi*i/24, 2*math.pi*(i+1)/24, math.pi/2*j/m, math.pi/2*(j+1)/m; q = [D(a, c), D(b, c), D(b, d), D(a, d)]; s.quad(q if j < m-1 else [q[0], q[1], q[2], q[2]], 'glass', **X(JEWEL, RUBY)) if i % 4 else s.quad(q if j < m-1 else [q[0], q[1], q[2], q[2]], 'glass', **G)
    lathe(s, (CX, CY, z+10.9), [(2.2, 0), (1.2, .5), (.7, 1.2), (1.6, 2.0), (2.1, 3.2), (1.6, 4.5), (.5, 5.2), (.25, 9.5), (0, 9.7)], 'glass', 14, .3, extra=(0, GOLD, 0, 0)); lathe(s, (CX, CY, z+20.4), [(0, 0), (.55, .5), (0, 1.1)], 'glass', 8, .3, extra=(0, JEWEL, RUBY, 0))


def floor(s):
    """Polished plaza that follows the ground, a red carpet to the doors, and the drive-up lane."""
    g = lambda x, y, e: (x, y, ground(x, y)+e); xs = [.3+i*46.9/23 for i in range(24)]; ys = [.2+i*19.8/10 for i in range(11)]
    ca, cb = xs[10], xs[13]
    for i in range(23):
        for j in range(10 if not 10 <= i < 13 else 0): a, b, c, d = xs[i], xs[i+1], ys[j], ys[j+1]; s.quad([g(a, c, .05), g(b, c, .05), g(b, d, .05), g(a, d, .05)], 'glass', uv=[(a, c), (b, c), (b, d), (a, d)], **X(MIRROR, (i+j) % 2, dens=.2))
    for j in range(20): c, d = .2+j*.99, .2+(j+1)*.99; [s.quad([g(a, c, e), g(b, c, e), g(b, d, e), g(a, d, e)], m, uv=[(a, c), (b, c), (b, d), (a, d)], **k) for a, b, e, m, k in ((ca+.3, cb-.3, .06, 'glass', dict(extra=(0, MIRROR, 2, 0), dens=.2)), (ca, ca+.3, .06, 'glass', G), (cb-.3, cb, .06, 'glass', G))]
    for y in (2.2, 4.8, 7.4, 10., 12.6, 15.2, 17.8):
        for x in (ca+.15, cb-.15): z = ground(x, y); lathe(s, (x, y, z), [(.18, 0), (.18, .06), (.035, .1), (.035, .92), (.07, .96), (0, 1.04)], 'glass', 8, .4, extra=(0, GOLD, 0, 0)); y < 17 and tube(s, [(x, y+2.6*t, z+.88-.9*t*(1-t)) for t in np.linspace(0, 1, 6)], .03, RD, 5)
    for x in (2.5, 5.5, 8.5, 38.5, 41.5, 44.5): z = ground(x, 1.); lathe(s, (x, 1., z), [(.16, 0), (.16, .75)], 'black', 10, .3); lathe(s, (x, 1., z), [(.165, .75), (.165, .95), (0, 1.0)], 'glass', 10, .3, extra=(0, NEON, WARM, 0))


DICE = [((40.6, 10.2), 2.6, 24, 0), ((43.0, 13.4), 2.3, -17, 3)]


def dice(s):
    """A pair of giant golden dice beside the carpet, with ruby pips."""
    pips = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
    for (x, y), a, deg, k in DICE:
        z = ground(x, y); r = math.radians(deg); ux, uy = np.array((math.cos(r), math.sin(r))), np.array((-math.sin(r), math.cos(r))); c = np.array((x, y)); q = [tuple(c+ux*i*a/2+uy*j*a/2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; faces = [(5, 3, 2, 4), (6, 4, 1, 3), None, (3, 6, 4, 1)][k]; e = .12
        for i in range(4):
            w = edge(s, q[i], q[(i+1) % 4]); w.face(0, a, z+.3, z+.3+a, 0, 'glass', **G)
            for u, v in pips[faces[i]]:
                m = 10; o = (a/2+u*a*.26, z+.3+a/2+v*a*.26); p = [w.pt(o[0]+.24*math.cos(2*math.pi*j/m), o[1]+.24*math.sin(2*math.pi*j/m), .02) for j in range(m)]; [s.quad([w.pt(*o, .06), p[j], p[(j+1) % m], p[(j+1) % m]], 'glass', **X(JEWEL, RUBY)) for j in range(m)]
        up(s, [(*v, z+.3+a) for v in q], 'glass', **G); prism(s, [tuple(c+ux*i*(a/2+.3)+uy*j*(a/2+.3)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], z-.2, z+.3, BK, .2, BK); w = edge(s, q[0], q[1])
        for u, v in pips[6 if k else 1]: o = c+ux*u*a*.26+uy*v*a*.26; m = 10; p = [(o[0]+.24*math.cos(2*math.pi*j/m), o[1]+.24*math.sin(2*math.pi*j/m), z+.32+a) for j in range(m)]; [s.quad([(*o, z+.36+a), p[j], p[(j+1) % m], p[(j+1) % m]], 'glass', **X(JEWEL, RUBY)) for j in range(m)]


def build(s):
    entrance(s); canopy(s); blade(s); sides(s); back(s); tower(s); crown(s); floor(s); dice(s); flat_roof(s, BODY, H-.35)
    for i in range(4): a, b = BODY[i], BODY[(i+1) % 4]; w = edge(s, b, a); w.face(0, math.dist(a, b), H-.35, H, .4, BK, dens=.3); w = edge(s, a, b); w.flat(0, math.dist(a, b), H, -.4, .2, BK, True, dens=.3)
    for x, y, a, b, h in ((8, 74, 5, 4, 2.4), (18, 78, 6, 4, 2.8), (32, 76, 7, 5, 2.2), (9, 28, 4, 3, 1.8), (36, 28, 4, 3, 1.8)): prism(s, box(x, x+a, y, y+b), H-.4, H+h, 'panel', .3, 'steel')


PAVE = 1
TINT = {'casino_black': '1b181b', 'casino_concrete': '8d877c', 'casino_carpet': 'a5141e', 'casino_drive': '3b3a3b', 'casino_door': '9a9b99'}
ROUGH = {'casino_black': .22, 'casino_carpet': .95}
SITE = dict(id='roc-genesee-crown', unmapped=True, name='The Genesee Crown', origin=P0, deg=DEG, base=BASE, build=build, seed=1777, forecourt=[(-1.2, -.6), (48.6, -.6), (46.4, 101.5), (-2.4, 103)],
            solids=[(H, BODY), (TZ1+7, TOWER), (35., box(3., 4.3, 14., 20.), 7.4)]+[(5., box(x-.6, x+.6, y-.6, y+.6)) for x, y in POSTS]+[(3.6, [(x-a*.7, y-a*.7), (x+a*.7, y-a*.7), (x+a*.7, y+a*.7), (x-a*.7, y+a*.7)]) for (x, y), a, _, _ in DICE], clear=[[(1.6, .5), (47., .5), (45.8, 101), (1., 101)], [(9, -8.), (38, -8.), (38, 1), (9, 1)]])
