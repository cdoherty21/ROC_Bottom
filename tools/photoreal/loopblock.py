"""Parts for the apartment rows of 2019-2023 on the filled-in Inner Loop (VIDA, South Union Street): house-wide strips of brick and metal, tall sash windows, hung balconies with a coloured underside, sun screens of slats, shopfronts."""
import math
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, cut, frame_of
from flats import window, rail

G = -1.3
NAMES = ('red', 'tan', 'dark', 'brown', 'metal', 'slate', 'wood', 'base', 'cope', 'frame', 'rail', 'green', 'blue', 'yellow', 'seam', 'roofside')


def materials(key):
    """Name -> material name, with colours, for one building."""
    m = {n: f'{key}_{n}' for n in NAMES}; c = dict(red='6a4035', tan='a08c78', dark='47484c', brown='4e413b', metal='2c2e31', slate='4b525b', wood='7c4a2c', base='b3aca0', cope='232527', frame='17191b', rail='1d1f21', green='7fb22c', blue='3f74b4', yellow='c9a02a', seam='1b1c1e', roofside='6a6c6e')
    return m, {m[k]: v for k, v in c.items()}, {m['red']: ('common', 4.5, .7, .45), m['tan']: ('common', 4.2, .75, .45), m['dark']: ('common', 4.4, .7, .45), m['brown']: ('common', 4.4, .7, .45), m['base']: ('pale', [1.1, 1.06, 1.0], .85, .45)}, {m['metal']: .5, m['slate']: .5, m['wood']: .65, m['cope']: .5, m['frame']: .4, m['rail']: .5, m['green']: .6, m['blue']: .6, m['yellow']: .6}


def ribs(w, a, b, z0, z1, ops, m, d=0., step=.42):
    """Standing seams of a metal wall, stopped at the openings."""
    n = max(int((b-a)/step), 1)
    for i in range(1, n):
        u = a+(b-a)*i/n; z = z0
        for lo, hi in sorted((o[2], o[3]) for o in ops if o[0]-.02 < u < o[1]+.02)+[(z1, z1)]:
            if lo-z > .1: w.box(u-.012, u+.012, z, lo, d, d+.03, m['seam'], 'flr', dens=.06)
            z = max(z, hi)


def hang(w, a, b, z, m, under='metal', out=1.35, d=0., glass=True, screen=False, dep=.1):
    """Balcony hung on the wall, with glazed doors behind it; the opening is the caller's."""
    if glass: lights(w, a+.35, b-.35, z+.04, z+2.3, d-dep, m['frame'], m['frame'], max(2, round((b-a-.7)/.85)), None, 3., .07)
    w.box(a, b, z-.24, z, d, d+out, m['metal'], 'flrt', **K); w.flat(a, b, z-.245, d, d+out, m[under], False, **K); rail(w, a, b, z, d, d+out, m['rail'], m['rail'], 1.05, .15)
    if screen: slats(w, a-.25, b+.25, screen, m, out+.35, d)


def slats(w, a, b, z, m, out, d=0.):
    """Sun screen over the top balcony: a tilted frame of thin slats."""
    q = dict(dens=.1); up = lambda o: z+.42*o/out
    for u in (a, b-.07): w.s.quad([w.pt(u, up(0), d), w.pt(u, up(out), d+out), w.pt(u, up(out)+.16, d+out), w.pt(u, up(0)+.16, d)], m['metal'], **K); w.s.quad([w.pt(u+.07, up(out), d+out), w.pt(u+.07, up(0), d), w.pt(u+.07, up(0)+.16, d), w.pt(u+.07, up(out)+.16, d+out)], m['metal'], **K)
    n = 9
    for i in range(n+1): o = d+out*i/n; t = .05 if i < n else .09; w.box(a, b, up(out*i/n)+.03, up(out*i/n)+.03+(t if i < n else .15), o-t, o, m['metal'], 'flrtb', **q)


def strip(w, a, b, top, mat, m, floors, wins=(), bals=(), d=0., lo=G, base=None, door=None, under='metal', screen=False, sill=True, h=(.62, 2.42), width=1.05, slim=False, arch=None):
    """One house-wide strip of wall, from a to b.

    wins: centres of the sash windows on every floor; bals: (from, to) of hung balconies on every floor but the first; door: (from, to, colour) at the street; d: how far the strip stands forward."""
    fl = list(floors); ops = []; f0 = fl[0]; up = fl[1:] if bals else []
    dz = door and (door[0], door[1], max(-.05, f0-.55), f0+2.35)
    for z in fl:
        for c in wins:
            o = (c-width/2, c+width/2, z+h[0], z+h[1])
            if z == f0 and dz and o[1] > dz[0]-.15 and o[0] < dz[1]+.15: continue
            ops.append(o)
    ba = [(p+.35, q-.35, z+.04, z+2.3) for z in up for p, q in bals]; low = [(p+.35, q-.35, f0+h[0], f0+h[1]) for p, q in bals if not dz or q < dz[0] or p > dz[1]]
    everything = ops+ba+low+([dz] if dz else []); cut(w, a, b, lo if base is None else base, top, everything, m[mat], .16, d)
    if base is not None: w.face(a, b, lo, base, d+.03, m['base'], **Q); w.box(a, b, base-.06, base, d, d+.05, m['base'], 'ft', **K)
    if mat in ('metal', 'slate'): ribs(w, a, b, base or lo, top, everything, m, d)
    for p, q, x, y in ops: window(w, p, q, x, y, m['frame'], d-.13, 1, .5, None); sill and mat in ('red', 'tan', 'dark', 'brown') and w.box(p-.06, q+.06, x-.1, x, d, d+.05, m[mat], 'flrtb', **K)
    for p, q, x, y in low: window(w, p, q, x, y, m['frame'], d-.13, 3, 0)
    for z in up:
        for p, q in bals: hang(w, p, q, z, m, under if z == fl[-1] else 'metal', d=d)
    if screen: [slats(w, p-.25, q+.25, fl[-1]+2.75, m, 1.75, d) for p, q in bals]
    if dz:
        p, q, x, y = dz; c = m[door[2]]; w.face(p, q, x, y, d-.16, c, **K); w.box(p+.25, q-.25, x+1.1, y-.25, d-.16, d-.13, m['frame'], 'f', **K); sc.glass(w, p+.32, q-.32, x+1.17, y-.32, d-.125, 0, (p-1, x), None, None); w.box(p-.35, q+.35, y+.12, y+.26, d, d+.9, m['metal'], 'flrtb', **K)
        n = max(1, round((x+.45)/.17)); [w.box(p-.25, q+.25, lo, x-(x+.45)*i/n, d, d+.35+.3*i, m['base'], 'flrt', **K) for i in range(n)]
    if d > 0: w.side(a, lo, top, 0, d, m[mat], False, **K); w.side(b, lo, top, 0, d, m[mat], True, **K)
    w.box(a-.02, b+.02, top, top+.1, d-.38, d+.05, m['cope'], 'flrtb', **K); w.s.quad([w.pt(b, top-.9, d-.33), w.pt(a, top-.9, d-.33), w.pt(a, top, d-.33), w.pt(b, top, d-.33)], m['roofside'], **K)


def shops(w, a, b, hi, m, d=0., door=None, lo=.42, mat='metal', pier=5.2, head=.75):
    """Glass shopfront between dark piers, under a metal band."""
    n = max(1, round((b-a)/pier)); e = (b-a)/n; w.face(a, b, hi, hi+head, d, m[mat], **Q); w.box(a, b, hi+head-.12, hi+head, d, d+.45, m['metal'], 'flrtb', **K); w.face(a, b, G, lo, d, m[mat], **K); w.flat(a, b, lo, d-.18, d, m[mat], True, **K); w.flat(a, b, hi, d-.18, d, m[mat], False, **K)
    for i in range(n):
        p, q = a+i*e, a+(i+1)*e; w.box(p, p+.22, lo, hi, d-.18, d, m[mat], 'flr', **K); w.box(q-.22, q, lo, hi, d-.18, d, m[mat], 'flr', **K); k = max(2, round((q-p-.44)/1.3))
        if door is not None and i == door: x = p+.22+(q-p-.44)*.38; y = x+1.9; [lights(w, u, v, lo, hi, d-.1, m['frame'], m['frame'], max(1, round((v-u)/1.3)), .78, 4., .07) for u, v in ((p+.22, x), (y, q-.22)) if v-u > .3]; lights(w, x, y, .03, hi, d-.14, m['frame'], m['frame'], 2, .76, 4., .09)
        else: lights(w, p+.22, q-.22, lo, hi, d-.1, m['frame'], m['frame'], k, .78, 4., .07)


def spread(a, b, n, edge_=1.1): return [a+edge_+(b-a-2*edge_)*i/(n-1) for i in range(n)] if n > 1 else [(a+b)/2]


def rear(w, L, top, m, floors, mats=('slate', 'red', 'tan'), house=9., lo=G, bal=True):
    """Back wall: strips of the same materials, estimated."""
    n = max(1, round(L/house)); e = L/n
    for i in range(n):
        a, b = i*e, (i+1)*e; k = max(1, int(e/2.1)); has = bal and e > 6 and i % 2 == 0; c = (a+b)/2
        strip(w, a, b, top-(.25 if i % 2 else 0), mats[i % len(mats)], m, floors, [u for u in spread(a, b, k) if not has or abs(u-c) > 2.1], [(c-1.5, c+1.5)] if has else [], lo=lo)


def units(s, ring, z, m):
    """Air-conditioning units in rows on the roof, as the aerial photograph shows them."""
    xs = [p[0] for p in ring]; ys = [p[1] for p in ring]
    def inside(x, y):
        r = False
        for (ax, ay), (bx, by) in zip(ring, ring[1:]+ring[:1]):
            if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax: r = not r
        return r
    x = min(xs)+4
    while x < max(xs)-3:
        y = min(ys)+4; row = 0
        while y < max(ys)-3:
            if all(inside(x+i, y+j) for i in (-2.6, 2.6) for j in (-2.6, 2.6)) and sc.rng.random() < .5:
                w = edge(s, (x-.45, y-.45), (x+.45, y-.45), 300); w.box(0, .9, z, z+.95, -.9, 0, m['roofside'], 'flrt', dens=.15)
            y += 3.1
        x += 3.4


def wood_frame(w, a, b, z, m, d=.35):
    """Door case of boards, two storeys high."""
    for u in (a, b-.28): w.box(u, u+.28, G, z, 0, d, m['wood'], 'flr', **Q)
    w.box(a, b, z, z+.28, 0, d, m['wood'], 'flrtb', **Q)


def portal(w, a, b, lo, hi, d, mat, t=.55, back=None, floors=(), m=None, rails=True, dep=1.5, slab=.3, ceil=None):
    """Deep picture frame standing in front of the wall, with a stack of balconies inside it."""
    w.box(a, a+t, lo, hi, -dep, d, mat, 'flr', **Q); w.box(b-t, b, lo, hi, -dep, d, mat, 'flr', **Q); w.box(a+t, b-t, hi-t, hi, -dep, d, mat, 'fb', **Q); w.box(a+t, b-t, lo, lo+t, -dep, d, mat, 'ftb', **Q); w.flat(a, b, hi, -dep, d, mat, True, **K); w.face(a+t, b-t, lo+t, hi-t, -dep, back or mat, **Q)
    w.flat(a, b, lo, -dep, d, mat, False, **K)
    if ceil: w.flat(a+t, b-t, ceil, -dep, 0, back or mat, False, **K)
    for z in floors:
        lights(w, a+t+.5, b-t-.5, z+.05, z+2.3, -dep+.1, m['frame'], m['frame'], max(2, round((b-a-2*t-1)/1.1)), None, 3., .08)
        if z > lo+t+.3: w.box(a+t, b-t, z-slab, z, -dep, d-.35, m['deck'], 'ftb', **Q)
        if rails: glassrail(w, a+t, b-t, z, d-.4, m)


def glassrail(w, a, b, z, d, m):
    n = max(1, round((b-a)/1.4)); e = (b-a)/n; w.box(a, b, z+1.02, z+1.07, d-.04, d, m['rail'], 'ftb', dens=.12)
    for i in range(n): sc.glass(w, a+i*e+.03, a+(i+1)*e-.03, z+.06, z+1., d-.02, 0, (a-1, z-1), None, None)
    [w.box(a+i*e-.02, a+i*e+.02, z, z+1.05, d-.05, d-.01, m['rail'], 'flr', dens=.12) for i in range(n+1)]
