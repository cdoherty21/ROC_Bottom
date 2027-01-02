"""Parts for the big buildings of the 1970s and 80s: long window grids, concrete balconies, striped metal halls. Made to stay light: a tower has thousands of windows."""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q


def grid(w, a, b, z0, fh, n, mat, cols, lo=.9, hi=2.35, dep=.16, frame=None, mull=1, top=None, shade=True, d=0.):
    """Wall from a to b with the same windows on n floors of height fh: cols = (left, right) of each window."""
    cols = sorted(cols); last = z0
    for k in range(n):
        z = z0+k*fh; w.face(a, b, last, z+lo, d, mat, **Q); x = a
        for l, r in cols:
            if l > x: w.face(x, l, z+lo, z+hi, d, mat, **Q)
            x = r; sc.glass(w, l, r, z+lo, z+hi, d-dep, 0, (l-1., z), float(sc.rng.choice([0, 0, .25, .5, .8])) if shade else None, None)
            w.side(l, z+lo, z+hi, d-dep, d, mat, True, **K); w.side(r, z+lo, z+hi, d-dep, d, mat, False, **K); w.flat(l, r, z+hi, d-dep, d, mat, False, **K); w.flat(l, r, z+lo, d-dep, d, mat, True, **K)
            if frame: [w.box(l+(r-l)*i/(mull+1)-.03, l+(r-l)*i/(mull+1)+.03, z+lo, z+hi, d-dep, d-dep+.05, frame, 'f', dens=.1) for i in range(1, mull+1)]
        if x < b: w.face(x, b, z+lo, z+hi, d, mat, **Q)
        last = z+hi
    if top and top > last: w.face(a, b, last, top, d, mat, **Q)


def even(a, b, pitch, half, pad=.9):
    """(left, right) of windows spread evenly between a and b."""
    n = max(1, int((b-a-2*pad)/pitch)+1); e = (b-a-2*pad)/n; return [(a+pad+(i+.5)*e-half, a+pad+(i+.5)*e+half) for i in range(n)]


def quad(s, p, mat, up):
    (ax, ay, _), (bx, by, _), (cx, cy, _) = p[0], p[1], p[2]; ccw = (bx-ax)*(cy-ay)-(by-ay)*(cx-ax) > 0; s.quad(p if ccw == up else p[::-1], mat, **K)


def ledge(w, a, b, z, out, skew, slab, rail, beam, thick=.3, h=1.05):
    """Concrete balcony: slanted plan, thick slab, slatted front between two beams."""
    p = [(a, 0), (a+max(0, skew)*.5, out-max(0, -skew)*.6), (b+min(0, skew)*.5, out-max(0, skew)*.6), (b, 0)]; at = lambda q, y: tuple(float(v) for v in w.pt(q[0], y, q[1]))
    quad(w.s, [at(q, z-thick) for q in p], slab, False); quad(w.s, [at(q, z) for q in p], slab, True)
    for q, r in zip(p, p[1:]):
        for lo, hi, m in ((z-thick, z+.1, slab), (z+.1, z+h-.16, rail), (z+h-.16, z+h, beam)): w.s.quad([at(q, lo), at(r, lo), at(r, hi), at(q, hi)], m, **K)
    i = [(x, max(0, y-.14)) for x, y in p]; quad(w.s, [at(p[1], z+h), at(p[2], z+h), at(i[2], z+h), at(i[1], z+h)], beam, True)
