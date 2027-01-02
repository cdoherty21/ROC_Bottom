"""Parts for the clothing lofts of about 1880 to 1905: rows of square and round-headed windows between piers, belt courses, bracketed cornices, shop fronts. Kept light."""
import math
import scene as sc
from downtown import K
from civic import cells, curve, hood, Q
from fitzhugh import flat_roof
from towers import edge
from village import lights


def win(w, c, h, lo, zs, k, n, frame, d=0., dep=.22):
    """n sashes side by side in an opening of cells(); behind a round head they run up behind the brick."""
    e = d-dep+.08; hi = zs+(h if k else 0); l = c-h; p = 2*h/n; w.s.lite = True
    for i in range(n): sc.sash(w, l+i*p, l+(i+1)*p, lo+.02, hi, e, (l-1., lo-.9), True, float(sc.rng.choice([0, 0, .25, .5])), None, .07, frame)
    if k: hood(w, curve(c, zs, h-.09), curve(c, zs, h), e+.012, e, frame, False)
    w.s.lite = False; w.face(c-h, c+h, lo, hi, d-dep, frame, dens=.05)


def row(w, a, b, z0, z1, mat, cs, h, lo, zs, k=0, n=1, frame='dark', d=0., dep=.22, sill=None, arch=None, head=None, aw=.26):
    """One storey: openings at cs of half width h from lo to zs (k=1 adds a half circle above)."""
    cells(w, a, b, z0, z1, mat, [(c, h, lo, zs, k) for c in cs], d, dep)
    for c in cs:
        win(w, c, h, lo, zs, k, n, frame, d, dep)
        if sill: w.box(c-h-.1, c+h+.1, lo-.16, lo, d-.02, d+.09, sill, 'flrt', **K)
        if arch: hood(w, curve(c, zs, h+.02), curve(c, zs, h+aw), d+.07, d, arch)
        if head: w.box(c-h-.1, c+h+.1, zs, zs+.3, d-.02, d+.05, head, 'flrb', **K)


def belt(w, a, b, z, h, out, mat, d=0.): w.box(a-out*.5, b+out*.5, z, z+h, d, d+out, mat, 'flrtb', **K)


def piers(w, us, h, z0, z1, out, mat, d=0., cap=None, base=None):
    for u in us:
        w.box(u-h, u+h, z0, z1, d, d+out, mat, 'flrt', **K)
        if cap: w.box(u-h-.07, u+h+.07, z1-.45, z1, d, d+out+.09, cap, 'flrtb', **K)
        if base: w.box(u-h-.08, u+h+.08, z0, z0+1.1, d, d+out+.1, base, 'flrt', **K)


def cornice(w, a, b, z, mat, out=.9, h=1.1, step=.9, m0=1, m1=1, d=0.):
    """Moulding on a row of brackets."""
    w.extrude(a, b, [(d+.02, z), (d+.12, z+h*.15), (d+.12, z+h*.5), (d+out*.8, z+h*.6), (d+out, z+h*.95), (d+out, z+h), (d, z+h)], mat, m0, m1, **K)
    if not m0: w.side(a, z+h*.5, z+h, d, d+out*.9, mat, False, **K)
    if not m1: w.side(b, z+h*.5, z+h, d, d+out*.9, mat, True, **K)
    n = max(1, round((b-a)/step)); [w.box(a+(i+.5)*(b-a)/n-.11, a+(i+.5)*(b-a)/n+.11, z+h*.16, z+h*.56, d+.1, d+out*.72, mat, 'flrb', dens=.05) for i in range(n)]


def dentils(w, a, b, z, mat, step=.5, h=.3, out=.14, d=0.): n = max(1, round((b-a)/step)); [w.box(a+(i+.25)*(b-a)/n, a+(i+.75)*(b-a)/n, z, z+h, d, d+out, mat, 'flrb', dens=.05) for i in range(n)]


def shop(w, a, b, G, top, frame, base, door=None, n=None, fascia=None, fz=.8, dep=.5, boards=None):
    """Shop front set back between two piers: low panel, big panes, small lights above, an optional door and a fascia for a name."""
    t = top-(fz if fascia else 0); w.side(a, G, t, -dep, 0, base, True, **K); w.side(b, G, t, -dep, 0, base, False, **K); w.flat(a, b, t, -dep, 0, base, False, **K); w.flat(a, b, .04, -dep, 0, base, True, **K)
    if fascia: w.box(a, b, t, top, -.2, .04, fascia, 'fb', **K)
    if boards: w.face(a, b, G, 3.3, -dep+.1, boards, **K); lights(w, a, b, 3.3, t, -dep+.06, frame, None, n or 3, None, 3., .07); return
    D = (door-.65, door+.65) if door is not None else None; S = [(a, D[0]), (D[1], b)] if D else [(a, b)]
    for l, r in S:
        if r-l < .4: continue
        w.face(l, r, G, .55, -dep+.05, base, **K); lights(w, l, r, .55, t, -dep+.06, frame, None, n or max(1, round((r-l)/1.5)), .74, 3., .07)
    if D: w.face(*D, G, .05, -dep+.05, base, **K); w.flat(*D, .05, -dep-.25, -dep+.06, base, True, **K); lights(w, *D, .05, 2.35, -dep-.15, frame, None, 1, None, 3., .11); lights(w, *D, 2.35, t, -dep+.06, frame, None, 1, None, 3., .07); [w.side(u, .05, 2.35, -dep-.2, -dep+.06, frame, g, **K) for u, g in ((D[0], True), (D[1], False))]


def awning(w, a, b, z0, z1, out, mat):
    """Sloped awning with a short valance; the underside sits a little lower so the two never flicker."""
    p = [w.pt(a, z0, out), w.pt(b, z0, out), w.pt(b, z1, .03), w.pt(a, z1, .03)]; w.s.quad(p, mat, **K); w.s.quad([q-[0, 0, .05] for q in p[::-1]], mat, **K); w.box(a, b, z0-.25, z0, out-.02, out, mat, 'f', **K); w.face(a, b, z0-.25, z0, out-.06, mat, **K)
    for u, g in ((a, 0), (b, 1)):
        for x, f in ((u, g), (u+(.04 if not g else -.04), not g)): q = [w.pt(x, z0, .03), w.pt(x, z0, out), w.pt(x, z1, .03), w.pt(x, z1, .03)]; w.s.quad(q[::-1] if f else q, mat, **K)


def plain(w, l, G, top, mat, fl, frame, sill, pitch=3.4, h=.62, pad=1., k=0, head=None, skip=0):
    """Side or back wall: the same sash windows floor by floor; fl = (floor, sill, head, next floor)."""
    n = max(1, round((l-2*pad)/pitch)); cs = [pad+(i+.5)*(l-2*pad)/n for i in range(n)]; w.face(0, l, G, fl[0][0], 0, mat, **Q)
    for i, (z0, lo, hi, z1) in enumerate(fl): w.face(0, l, z0, z1, 0, mat, **Q) if i < skip else row(w, 0, l, z0, z1, mat, cs, h, lo, hi, k, 1, frame, 0, .2, sill, None, head)
    w.face(0, l, fl[-1][3], top, 0, mat, **Q)


def coping(w, l, top, mat, out=.1): w.box(-.04, l+.04, top-.02, top+.16, -.42, out, mat, 'flrtb', **K)


def parapet(s, O, top, roof, mat, drop=.9, name='roof'):
    """Inner faces of the parapet and the roof behind it."""
    n = len(O); flat_roof(s, O, top-drop, name)
    for i in range(n): a, b = O[i], O[(i+1) % n]; v = edge(s, b, a, 90+i); l = math.dist(a, b); v.face(0, l, top-drop, top+.1, .4, mat, **K)


def box(s, x0, x1, y0, y1, z0, z1, mat, top='roof', no=70):
    R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; [edge(s, R[i], R[(i+1) % 4], no+i).face(0, math.dist(R[i], R[(i+1) % 4]), z0, z1, 0, mat, **K) for i in range(4)]; flat_roof(s, R, z1, top)


def units(s, L, z):
    """Rooftop machines: (x, y, width, depth, height)."""
    for i, (x, y, a, b, h) in enumerate(L): box(s, x-a/2, x+a/2, y-b/2, y+b/2, z, z+h, 'steel', 'steel', 300+10*i)


def seg(w, a, b, z0, z1, mat, cs, h, lo, zs, rise=.24, n=1, frame='dark', d=0., dep=.22, sill=None, arch=None, aw=.3, blind=None):
    """One storey of openings with shallow curved heads; blind = a material that fills them (boarded up, or glass block)."""
    import civic
    t = zs+rise; cells(w, a, b, z0, z1, mat, [(c, h, lo, t, 0) for c in cs], d, dep)
    for c in cs:
        A = [(c-h+2*h*i/8, zs+rise*(1-((i-4)/4)**2)) for i in range(9)]; civic.over(w, A, t, mat, d, dep-.03)
        if blind: w.face(c-h, c+h, lo, t, d-dep, blind, **K)
        else: win(w, c, h, lo, t, 0, n, frame, d, dep)
        if sill: w.box(c-h-.1, c+h+.1, lo-.16, lo, d-.02, d+.09, sill, 'flrt', **K)
        if arch: hood(w, [(u, z+.02) for u, z in A], [(c+(u-c)*(1+aw*.5/h), z+aw) for u, z in A], d+.05, d, arch)
