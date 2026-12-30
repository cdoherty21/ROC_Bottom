"""Parts for recent apartment buildings: panel walls, plain windows, recessed balconies with a railing, flat roofs with an edge."""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q
from village import cut


def window(w, a, b, lo, hi, frame, d=-.12, n=2, bar=0, sill=None):
    """Dark-framed window: n lights side by side, optional cross bar at a share of the height."""
    v = float(sc.rng.choice([0, 0, .2, .45])); sc.glass(w, a, b, lo, hi, d, 0, (a-.8, lo-.8), v or None, None); t = .05; q = dict(dens=.12)
    w.box(a, a+t, lo, hi, d, d+.05, frame, 'fr', **q); w.box(b-t, b, lo, hi, d, d+.05, frame, 'fl', **q); w.box(a, b, hi-t, hi, d, d+.05, frame, 'fb', **q); w.box(a, b, lo, lo+t, d, d+.05, frame, 'ft', **q)
    for i in range(1, n): u = a+(b-a)*i/n; w.box(u-t*.6, u+t*.6, lo, hi, d, d+.05, frame, 'flr', **q)
    if bar: z = lo+(hi-lo)*bar; w.box(a, b, z-t*.5, z+t*.5, d, d+.045, frame, 'ftb', **q)
    if sill: w.box(a-.06, b+.06, lo-.09, lo, 0, .06, sill, 'flrtb', **q)


def rail(w, a, b, z, d0, d1, metal, top, h=1.05, step=.16, ends=True):
    """Railing standing on z: posts, bars and a hand rail along the front at d1, and along both ends back to d0."""
    q = dict(dens=.12); w.box(a, b, z+h, z+h+.06, d1-.08, d1, top, 'flrtb', **q); w.box(a, b, z+.08, z+.12, d1-.05, d1-.02, metal, 'ftb', **q); n = max(int((b-a)/step), 1)
    for i in range(n+1): u = a+(b-a)*i/n; k = .03 if i in (0, n) else .009; w.box(max(a, u-k), min(b, u+k), z, z+h, d1-.05, d1-.03, metal, 'flr', **q)
    if ends:
        for u in (a, b-.05): w.box(u, u+.05, z+h, z+h+.06, d0, d1, top, 'lrt', **q); m = max(int((d1-d0)/step), 1); [w.box(u+.015, u+.035, z, z+h, d0+(d1-d0)*i/m-.009, d0+(d1-d0)*i/m+.009, metal, 'flr', **q) for i in range(m)]


def balcony(w, a, b, z, lining, slab, metal, top, frame, door, out=.95, dep=1.3, hi=2.7, inner=-.12, back=None):
    """Recess lined in wood with a glazed door, a slab that sticks out and a railing. The wall round it is the caller's cut()."""
    e = -dep; w.face(a, b, z, z+hi, e, back or lining, **Q); w.side(a, z, z+hi, e, inner, lining, True, **Q); w.side(b, z, z+hi, e, inner, lining, False, **Q); w.flat(a, b, z+hi, e, inner, lining, False, **K); w.flat(a, b, z+.01, e, 0, slab, True, **K)
    m = (a+b)/2; sc.glass(w, m+.05, b-.15, z+.1, z+2.2, e+.04, 0, (m-.8, z), None, None); [w.box(*r, e+.02, e+.09, door, 'flrtb', dens=.12) for r in ((m, m+.1, z, z+2.28), (b-.18, b-.08, z, z+2.28), (m, b-.08, z+2.18, z+2.28))]; window(w, a+.2, m-.15, z+.7, z+2.2, frame, e+.05, 1)
    w.box(a-.12, b+.12, z-.28, z+.02, 0, out, slab, 'flrtb', **K); rail(w, a-.1, b+.1, z+.02, 0, out-.03, metal, top)


def seams(w, a, b, z0, z1, mat, us=(), zs=()):
    """Joints between wall panels."""
    [w.box(u-.012, u+.012, z0, z1, .0, .004, mat, 'f', dens=.1) for u in us if a < u < b]; [w.box(a, b, z-.012, z+.012, .0, .004, mat, 'f', dens=.1) for z in zs if z0 < z < z1]


def eave(s, ring, z, t, over, mat, under=None):
    """Flat roof slab that sticks out over the walls: ring = its corners, counter-clockwise."""
    from fitzhugh import flat_roof
    n = len(ring); cx = []
    for i in range(n):
        p, q, r = ring[i-1], ring[i], ring[(i+1) % n]; a = ((q[1]-p[1]), -(q[0]-p[0])); b = ((r[1]-q[1]), -(r[0]-q[0])); la, lb = math.hypot(*a), math.hypot(*b); a, b = (a[0]/la, a[1]/la), (b[0]/lb, b[1]/lb); k = 1+a[0]*b[0]+a[1]*b[1]; cx.append((q[0]+(a[0]+b[0])/k*over, q[1]+(a[1]+b[1])/k*over))
    for i in range(n):
        a, b = cx[i], cx[(i+1) % n]; w = edge(s, a, b, 120+i); l = math.dist(a, b); w.face(0, l, z, z+t, 0, mat, **K)
        c, d = ring[i], ring[(i+1) % n]; s.quad([(*a, z), (*c, z), (*d, z), (*b, z)], under or mat, **K)
    flat_roof(s, cx, z+t)


def lap(w, a, b, z0, z1, ops, mat, line, dep=.12, h=.22, d=0.):
    """Clapboard wall: a cut() with a shadow line under every board, stopped at the openings."""
    cut(w, a, b, z0, z1, ops, mat, dep, d); z = z0+h
    while z < z1-.05:
        X = [a]+[v for l, r, lo, hi in sorted(ops) if lo-.03 < z < hi+.03 for v in (l, r)]+[b]; [w.box(X[i], X[i+1], z-.01, z+.01, d, d+.012, line, 'fb', dens=.08) for i in range(0, len(X), 2) if X[i+1]-X[i] > .02]; z += h


def canopy(w, a, b, z, out, metal, t=.14, rods=True):
    """Flat metal canopy over a door or window, hung on rods."""
    w.box(a, b, z, z+t, 0, out, metal, 'flrtb', **K)
    if rods:
        from scene import tube
        [tube(w.s, [w.pt(u, z+t, out*.85), w.pt(u, z+t+out*.6, .02)], .014, metal, 4) for u in (a+.15, b-.15)]


def porch(w, a, b, z, out, slab, metal, top, step=None):
    """Raised landing with a railing; step = (from, to) of the opening with stairs down to the walk."""
    w.box(a, b, -.6, z, 0, out, slab, 'flrt', **K); p, q = step or (a, a)
    for x, y in ((a, p), (q, b)):
        if y-x > .3: rail(w, x, y, z, 0, out, metal, top, .95, .22, False)
    for u in (a, b-.05): m = max(int(out/.25), 1); w.box(u, u+.05, z+.95, z+1.01, 0, out, top, 'lrt', dens=.12); [w.box(u+.015, u+.035, z, z+.95, out*i/m-.01, out*i/m+.01, metal, 'flr', dens=.12) for i in range(1, m)]
    if step:
        n = max(int(round(z/.17)), 1); [w.box(p, q, -.6, z-z*(i+1)/n+.001, 0, out+.3*(i+1), slab, 'flrt', dens=.2) for i in range(n)]
