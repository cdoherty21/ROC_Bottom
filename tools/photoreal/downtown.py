"""Main Street neighbours of the Sibley: the Clinton corner row, the Alliance Building and the National Company Building with 155 East Main.

Outlines: OSM (ODbL). Heights: USGS LiDAR. Everything else is read by eye from Warren LeMay's photographs of 9 April 2024
(Wikimedia Commons, CC BY-SA 2.0); no photo pixels are used. Shop names, hotel signs and flags are left out. Backs, courts,
roofs, the far end of Clinton Avenue and the walls between neighbours are plain estimates.
Local metres as elsewhere: +X along the Main Street front, +Y into the block, +Z up.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, ring, sash, glass, openings, rear, skirt
from granite import arched, leafcap, lathe_dir

K = dict(dens=.07)


def reveal(w, a, b, lo, hi, dep, mat, sill=True):
    w.side(a, lo, hi, -dep, 0, mat, True, **K); w.side(b, lo, hi, -dep, 0, mat, False, **K); w.flat(a, b, hi, -dep, 0, mat, False, **K)
    w.flat(a, b, lo, -dep, 0, mat, True, dz=.03 if sill else 0, **K)


def dh(w, a, b, lo, hi, mat, dep=.3, frame='frame', shade=None, fr=.07):
    """Double-hung window in a reveal."""
    reveal(w, a, b, lo, hi, dep, mat); sh = float(sc.rng.choice([0, 0, 0, .3, .45, .6])) if shade is None else shade
    sash(w, a, b, lo+.01, hi, -dep+.1, (a-1, lo-.95), True, sh, None, fr, frame)


def fixed(w, a, b, lo, hi, d, frame='black', room=None, kind=0, lit=None, fr=.055):
    sash(w, a, b, lo, hi, d, room or (a-.6, lo-.6), False, 0, lit, fr, frame, kind)


def row(w, a, b, z0, z1, ops, mat, dep=.3, frame='frame', sill=None, lintel=None, prob=0.):
    """A strip of wall with double-hung windows; some panes can be broken."""
    openings(w, a, b, z0, z1, ops, mat, dens=.07)
    for x0, x1, lo, hi in ops:
        if sc.rng.random() < prob: broken(w, x0, x1, lo, hi, mat, dep, frame)
        else: dh(w, x0, x1, lo, hi, mat, dep, frame)
        if sill: w.box(x0-.08, x1+.08, lo-.13, lo, 0, .07, sill, 'flrtb', **K)
        if lintel: w.box(x0-.13, x1+.13, hi, hi+.27, 0, .045, lintel, 'flrtb', **K)


def broken(w, a, b, lo, hi, mat, dep=.3, frame='frame'):
    """Lower or upper sash smashed: a ragged hole with shards left in the frame and a dark room behind."""
    reveal(w, a, b, lo, hi, dep, mat); g = -dep+.1; fr = .07; mid = (lo+hi)/2; f = dict(dens=.06); r = sc.rng; up = r.random() < .5
    w.box(a, a+fr, lo, hi, g-.1, g, frame, 'fr', **f); w.box(b-fr, b, lo, hi, g-.1, g, frame, 'fl', **f); w.box(a+fr, b-fr, hi-fr, hi, g-.1, g, frame, 'fb', **f); w.box(a+fr, b-fr, lo, lo+fr, g-.1, g, frame, 'ft', **f); w.box(a+fr, b-fr, mid-.03, mid+.03, g-.08, g-.01, frame, 'ftb', **f)
    w.face(a, b, lo, hi, g-.9, 'black', dens=.3)
    for u, q in ((a, True), (b, False)): w.side(u, lo, hi, g-.9, g-.1, 'dark', q, dens=.3)
    w.flat(a, b, lo, g-.9, g-.1, 'dark', True, dens=.3)
    for z0, z1, smash in ((lo+fr, mid-.03, not up), (mid+.03, hi-fr, up)):
        x0, x1 = a+fr, b-fr
        if not smash: glass(w, x0, x1, z0, z1, g-.05, 0, (a-1, lo-1), .0 if r.random() < .6 else .9, False); continue
        c = ((x0+x1)/2+r.uniform(-.1, .1), (z0+z1)/2+r.uniform(-.1, .1)); rim = [(x0+(x1-x0)*t, z0) for t in (0, .3, .6)]+[(x1, z0+(z1-z0)*t) for t in (0, .3, .7)]+[(x1-(x1-x0)*t, z1) for t in (0, .4, .7)]+[(x0, z1-(z1-z0)*t) for t in (0, .35, .75)]
        k = [r.uniform(.12, .75) for _ in rim]; e = (int(r.integers(256)), 0, 0, 0); inn = [(p[0]+(c[0]-p[0])*q, p[1]+(c[1]-p[1])*q) for p, q in zip(rim, k)]
        for i in range(len(rim)): j = (i+1) % len(rim); q = [rim[i], rim[j], inn[j], inn[i]]; w.s.quad([w.pt(*p, g-.05) for p in q], 'glass', uv=[(p[0]-a+1, p[1]-lo+1) for p in q], extra=e, dens=.3)


def boards(w, a, b, z0, z1, d=.05, step=1.22):
    """Strand-board sheets screwed over an opening, none of them quite flush."""
    n = max(1, round((b-a)/step)); e = (b-a)/n
    for i in range(n): o = d+float(sc.rng.uniform(0, .02)); t = float(sc.rng.uniform(-.03, .03)); w.box(a+i*e+.004, a+(i+1)*e-.004, z0, z1+t, o-.05, o, 'osb', 'flrt', dens=.08)


def bracket(w, u, z0, z1, d, hw, mat, n=7):
    """Scrolled console: an S curve swept across its width."""
    H = z1-z0; P = lambda t: (.04+(d-.04)*(t**1.7*.85+.15*math.sin(t*math.pi/2)), z0+H*t); pts = [P(i/n) for i in range(n+1)]
    w.extrude(u-hw, u+hw, pts, mat, **K)
    for sg in (-1, 1):
        for (d0, a), (d1, b) in zip(pts, pts[1:]): q = [w.pt(u+sg*hw, a, 0), w.pt(u+sg*hw, a, d0), w.pt(u+sg*hw, b, d1), w.pt(u+sg*hw, b, 0)]; w.s.quad(q[::-1] if sg > 0 else q, mat, **K)


def dentils(w, a, b, z0, z1, d, mat, step=.28, d0=0.):
    n = max(1, round((b-a)/step)); e = (b-a)/n
    for i in range(n): w.box(a+(i+.2)*e, a+(i+.8)*e, z0, z1, d0, d, mat, 'flrb', dens=.09)


def mansard_roof(s, pts, z, mat='roof'):
    p = np.array(pts, float); m = p.mean(0)
    for a, b in zip(p, np.roll(p, -1, 0)): s.quad([(*a, z), (*b, z), (*m, z), (*m, z)], mat, dens=.5)


def loop(s, pts, z0, z1, mat, inside=False, dens=.3):
    """Plain walls round a counter-clockwise outline."""
    pts = pts[::-1] if inside else pts
    for a, b in zip(pts, pts[1:]+pts[:1]): a, b = np.array(a, float), np.array(b, float); Wall(s, (*a, 0), (*(b-a), 0)).face(0, float(np.linalg.norm(b-a)), z0, z1, 0, mat, dens=dens)


# ------------------------------------------------------------------ Main at Clinton: Harper's Corner
RL, RD = 22.36, 49.04
A1, A2 = 7.4, 14.8


def gooseneck(w, u, z, reach=.7, mat='black'):
    """Barn lamp on a bent arm over a sign band."""
    pts = [w.pt(u, z-.35, .03), w.pt(u, z, .12), w.pt(u, z+.12, reach*.55), w.pt(u, z+.02, reach)]; tube(w.s, pts, .016, mat, 5); lathe(w.s, w.pt(u, z-.2, reach), [(.17, 0), (.07, .13), (.04, .22)], mat, 8, dens=.12)


def harpers(s):
    """Harper's Corner: the four restored buildings at Main and Clinton, as photographed for Home Leasing after the 2025 rehabilitation."""
    m = Wall(s, (0, 0, 0), (1, 0, 0), 0); r = sc.rng; w = m
    # ---- 1. 216-218: white iron and timber front, three rows of windows, pale shop front
    T = 13.75; w.face(0, A1, 4.2, T, -.18, 'wpaint', dens=.1)
    for a, b in ((0, .85), (A1-.85, A1)): w.box(a, b, 4.2, 12.55, -.18, 0, 'wpaint', 'flr', **K); [w.box(a+.14, b-.14, z0, z1, 0, .03, 'wpaint', 'flrtb', **K) for z0, z1 in ((4.6, 6.7), (7.25, 9.4), (9.95, 12.1))]
    for lo in (4.55, 7.25, 9.95):
        a, b = 1.05, A1-1.05; hi = lo+2.12; tr = hi-.5; back = -.18
        w.box(a-.12, b+.12, lo-.2, lo, back, .06, 'wpaint', 'flrtb', **K); w.box(a-.08, b+.08, hi, hi+.16, back, .02, 'wpaint', 'flrtb', **K); w.face(a, b, lo, hi, back+.005, 'black', dens=.3)
        for u in (a, a+1.35, b-1.35, b): w.box(u-.12, u+.12, lo, hi, back, .0, 'wpaint', 'flr', **K)
        w.box(a, b, tr-.09, tr, back, -.03, 'wpaint', 'ftb', **K)
        for x0, x1, n in ((a+.12, a+1.23, 1), (a+1.47, b-1.47, 2), (b-1.23, b-.12, 1)):
            e = (x1-x0)/n
            for i in range(n):
                p, q = x0+i*e, x0+(i+1)*e; sash(w, p, q, lo, tr-.09, back+.12, (p-1, lo-1), True, float(r.choice([0, 0, .3, .6])), None, .055, 'black'); glass(w, p, q, tr, hi, back+.05, 0, (p-1, lo-1), 0, None)
                for j in range(1, 4): u = p+j*(q-p)/4; w.box(u-.016, u+.016, tr, hi, back+.04, back+.09, 'black', 'flr', dens=.12)
                w.box(p, q, (tr+hi)/2-.016, (tr+hi)/2+.016, back+.04, back+.09, 'black', 'ftb', dens=.12)
    w.box(.85, A1-.85, 12.3, 12.42, -.18, -.06, 'wpaint', 'ftb', **K); w.box(1.05, A1-1.05, 12.6, 13.0, -.18, -.13, 'wpaint', 'flrtb', **K); w.extrude(0, A1, [(-.18, 12.5), (.05, 12.52), (.05, 12.6)], 'wpaint', **K)
    w.extrude(0, A1, [(-.18, 13.1), (.12, 13.16), (.12, 13.28), (.45, 13.4), (.5, 13.55), (.62, 13.62), (.66, 13.8), (0, 13.95), (-.4, 13.95)], 'wpaint', **K); [bracket(w, u, 12.55, 13.38, .42, .12, 'wpaint') for u in (.25, .62, A1-.62, A1-.25)]
    w.box(0, A1, 3.15, 4.05, -.2, .1, 'mint', 'flrb', **K); w.extrude(0, A1, [(.1, 4.05), (.24, 4.12), (.26, 4.22), (-.18, 4.3)], 'wpaint', **K); w.box(0, A1, 3.02, 3.15, -.3, .14, 'wpaint', 'flrtb', **K); [gooseneck(w, u, 4.38) for u in (1.5, 3.7, 5.9)]; w.sign('mizaj', A1/2, 3.6, .115, 3.4, .62)
    for u in (.18, 4.95, A1-.18): w.box(u-.18, u+.18, 0, 3.05, -.35, .05, 'wpaint', 'flr', **K)
    w.box(.36, 4.77, 0, .55, -.3, -.04, 'mint', 'ft', **K); [w.box(.5+i*1.45, 1.75+i*1.45, .1, .45, -.04, -.01, 'wpaint', 'flrtb', **K) for i in range(3)]; [fixed(w, .36+i*1.47, .36+(i+1)*1.47, .55, 3.02, -.12, 'wpaint', (0, .1), 2, True) for i in range(3)]
    x0, x1 = 5.13, A1-.36; w.side(x0, 0, 3.02, -1.1, -.3, 'mint', True, **K); w.side(x1, 0, 3.02, -1.1, -.3, 'mint', False, **K); w.flat(x0, x1, 3.02, -1.1, -.2, 'wpaint', False, **K); w.flat(x0, x1, .02, -1.1, 0, 'granite', True, **K); fixed(w, x0, (x0+x1)/2+.3, .03, 2.3, -1.0, 'mint', (0, .1), 2, True, .12); fixed(w, (x0+x1)/2+.3, x1, .03, 2.3, -1.0, 'mint', (0, .1), 2, True, .08); fixed(w, x0, x1, 2.3, 3.02, -1.0, 'mint', (0, .1), 2, True)
    # ---- 2. 220-222: red brick, one wide second-floor window, blush sign band and cornice
    a0, b0 = A1, A2; cs = [a0+1.42, a0+3.75, a0+6.1]
    w.face(a0, b0, 4.1, 4.45, 0, 'obrick', **K); openings(w, a0, b0, 4.45, 6.95, [(a0+.75, b0-.75, 4.55, 6.75)], 'obrick', dens=.07); reveal(w, a0+.75, b0-.75, 4.55, 6.75, .25, 'obrick'); w.box(a0+.6, b0-.6, 6.75, 6.98, 0, .06, 'wood', 'flrtb', **K); w.box(a0+.65, b0-.65, 4.42, 4.55, 0, .08, 'stucco', 'flrtb', **K)
    a, b = a0+.75, b0-.75; sd = 1.15; fixed(w, a, a+sd, 4.56, 6.75, -.13, 'black', fr=.08); fixed(w, a+sd, b-sd, 4.56, 6.75, -.13, 'black', fr=.08); fixed(w, b-sd, b, 4.56, 6.75, -.13, 'black', fr=.08)
    for z0, z1, lo, hi in ((6.95, 9.55, 7.35, 9.1), (9.55, 12.15, 9.95, 11.65)): row(w, a0, b0, z0, z1, [(c-.5, c+.5, lo, hi) for c in cs], 'obrick', .24, 'black', 'stucco', 'stucco')
    w.face(a0, b0, 12.15, 13.2, 0, 'obrick', **K); w.box(a0, b0, 12.12, 12.24, 0, .08, 'blush', 'flrtb', **K); w.box(a0, b0, 12.98, 13.1, 0, .1, 'blush', 'flrtb', **K)
    for i in range(8): bracket(w, a0+.35+i*(b0-a0-.7)/7, 12.3, 13.12, .42, .09, 'blush')
    w.extrude(a0, b0, [(0, 13.1), (.5, 13.14), (.5, 13.26), (.62, 13.36), (.66, 13.6), (.7, 13.7), (0, 13.82), (-.4, 13.82)], 'blush', 0, 0, **K); w.side(a0, 13.1, 13.75, 0, .6, 'blush', False, **K)
    w.box(a0, b0, 3.1, 4.0, -.2, .08, 'blush', 'flrb', **K); w.extrude(a0, b0, [(.08, 4.0), (.2, 4.05), (.2, 4.14), (0, 4.2)], 'wpaint', **K); [gooseneck(w, a0+u, 4.3) for u in (1.5, 3.7, 5.9)]; w.box(a0, b0, 2.98, 3.1, -.3, .12, 'wpaint', 'flrtb', **K)
    for u in (a0+.16, a0+2.35, b0-.16): w.box(u-.16, u+.16, 0, 3.0, -.35, .04, 'blush', 'flr', **K)
    x0, x1 = a0+.32, a0+2.19; w.side(x0, 0, 3., -1., -.3, 'blush', True, **K); w.side(x1, 0, 3., -1., -.3, 'blush', False, **K); w.flat(x0, x1, .02, -1., 0, 'granite', True, **K); w.flat(x0, x1, 2.98, -1., -.2, 'wpaint', False, **K); [fixed(w, *q, .03, 2.98, -.92, 'black', (a0, .1), 2) for q in ((x0, x0+.95), (x0+.95, x1))]
    w.box(a0+2.5, b0-.32, 0, .5, -.3, -.04, 'blush', 'ft', **K); [fixed(w, a0+2.5+i*1.527, a0+2.5+(i+1)*1.527, .5, 2.98, -.12, 'black', (a0, .1), 2) for i in range(3)]; w.sign('harpers-lease', a0+5.6, 1.7, -.1, 1.0, .8)
    # ---- 3. the corner: cleaned brick with ghosts of old paint, mint bay, cornice and band
    CH = 2.06; X0 = A2; X1 = RL-CH; ch = Wall(s, (X1, 0, 0), (1, 1, 0), 31.); e = Wall(s, (RL, 0, 0), (0, 1, 0), 40.); LC = CH*math.sqrt(2); LE = 14.2; o0 = X0+.95; o1 = o0+3.7; B = 'mbrick'; P = 4.5
    w.face(X0, o0, 6.9, 12.55, 0, B, **K); w.face(o1, X1, 6.9, 12.55, 0, B, **K); w.face(o0, o1, 6.9, 7.35, 0, B, **K); w.face(o0, o1, 12.3, 12.55, 0, B, **K); w.face(o0, o1, 7.35, 12.3, -.6, 'black', dens=.4); oriel(s, w, (o0+o1)/2, 3.7, 'mint', False)
    openings(w, X0, X1, P, 6.9, [(X0+1.2, X1-1.0, P+.25, 6.55)], B, dens=.07); a, b = X0+1.2, X1-1.; reveal(w, a, b, P+.25, 6.55, .25, B); e3 = (b-a)/3; [fixed(w, a+i*e3, a+(i+1)*e3, P+.26, 6.55, -.12, 'black', fr=.08) for i in range(3)]; w.box(a-.1, b+.1, 6.55, 6.8, 0, .04, 'stucco', 'flrtb', **K); w.sign('harpers-now', (a+b)/2, 5.55, -.09, 1.0, 1.3)
    cs = [3.15+1.98*i for i in range(6)]
    for z0, z1, lo, hi in ((P, 6.9, P+.3, 6.45), (6.9, 10.05, 7.95, 9.8), (10.05, 12.55, 10.75, 12.35)):
        row(ch, 0, LC, z0, z1, [(LC/2-.62, LC/2+.62, lo, hi)], B, .22, 'black', 'stucco', 'stucco')
        if z0 == P: row(e, CH, LE, z0, z1, [(cs[0]-.46, cs[0]+2.44, lo, hi)]+[(c-.46, c+.46, lo, hi) for c in cs[2:]], B, .22, 'black', 'stucco', 'stucco')
        else: row(e, CH, LE, z0, z1, [(c-.46, c+.46, lo, hi) for c in cs], B, .22, 'black', 'stucco', 'stucco')
    for q, L, n in ((w, None, 4), (ch, LC, 2), (e, None, 8)):
        a, b = (X0, X1) if q is w else (0, LC) if q is ch else (CH, LE); q.face(a, b, 12.55, 14.4, 0, B, **K); m0, m1 = (.0, .414) if q is w else (.414, .414) if q is ch else (.414, 0)
        q.extrude(a, b, [(0, 13.18), (.05, 13.2), (.05, 13.86), (.1, 13.9)], 'mint', m0, m1, **K); dentils(q, a, b, 13.55, 13.78, .13, 'mint', .2, .05)
        for i in range(n*2): c = a+(i+.5)*(b-a)/n/2; bracket(q, c, 13.05, 13.95, .62, .09, 'mint')
        q.extrude(a, b, [(.05, 13.92), (.72, 13.96), (.74, 14.06), (.80, 14.10), (.80, 14.72), (.86, 14.76), (.86, 14.84)], 'mint', m0, m1, **K); q.extrude(a, b, [(.86, 14.84), (.2, 14.95), (-.3, 14.95)], 'roof', m0, m1, **K)
        # streamlined band round the corner: tall mint panel, three white ribs under it
        q.extrude(a, b, [(0, 3.12), (.30, 3.14), (.30, 3.22), (.24, 3.24), (.24, 3.3), (.34, 3.32), (.34, 3.40), (.26, 3.42), (.26, 3.48), (.38, 3.5), (.38, 3.58)], 'white', m0, m1, **K); q.extrude(a, b, [(.38, 3.58), (.34, 3.62), (.34, 4.42), (.40, 4.46), (.40, 4.54), (0, 4.6)], 'mint', m0, m1, **K)
    w.side(X0, 13.8, 14.9, -.3, .82, 'mint', False, **K); e.side(LE, 13.8, 14.9, -.3, .82, 'mint', True, **K); w.side(X0, 3.12, 4.6, 0, .38, 'mint', False, **K); e.side(LE, 3.12, 4.6, 0, .38, 'mint', True, **K)
    # ground floor in new red brick: glass on Main, a recessed corner with glass block, high windows and doors on Clinton
    def shop(q, L, u0, ops, frames=None):
        x = u0
        for a, b, lo, hi, kind in ops:
            q.face(x, a, 0, 3.15, 0, 'cbrick', **K); q.face(a, b, hi, 3.15, 0, 'cbrick', **K); q.face(a, b, 0, lo, 0, 'cbrick', **K); reveal(q, a, b, lo, hi, .25, 'cbrick'); x = b
            if kind == 'block':
                q.face(a, b, lo, hi, -.12, 'gblock', dens=.08); n, k = max(1, round((b-a)/.2)), max(1, round((hi-lo)/.2)); [q.box(a+i*(b-a)/n-.008, a+i*(b-a)/n+.008, lo, hi, -.12, -.108, 'white', 'f', dens=.3) for i in range(1, n)]; [q.box(a, b, lo+i*(hi-lo)/k-.008, lo+i*(hi-lo)/k+.008, -.12, -.107, 'white', 'f', dens=.3) for i in range(1, k)]
            else: n = max(1, round((b-a)/1.5)); [fixed(q, a+i*(b-a)/n, a+(i+1)*(b-a)/n, lo+.01, hi, -.14, 'black', (a-.5, .1), 2, None if kind == 'shop' else False, .09 if kind == 'door' else .06) for i in range(n)]
        q.face(x, L, 0, 3.15, 0, 'cbrick', **K)
    shop(w, X1, X0, [(X0+.5, X0+3.7, .5, 2.75, 'shop'), (X0+4.1, X0+5.1, .03, 2.6, 'door')]); shop(ch, LC, 0, [(.35, LC-.35, .5, 2.75, 'shop')]); [gooseneck(ch, u, 3.05, .55) for u in (.75, LC/2, LC-.75)]
    shop(e, LE, CH, [(CH+.5, CH+2.7, .7, 2.7, 'block'), (6.3, 7.2, 1.1, 2.6, 'shop'), (8.0, 10.3, 1.7, 2.7, 'shop'), (11.2, 12.1, 1.7, 2.7, 'shop'), (12.9, 13.9, .03, 2.5, 'door')])
    # ---- 5-7 North Clinton: lower red brick, then the salmon front with its timber bay
    a, b = LE, 19.4; H = 9.6; e.face(a, b, 0, 3.4, 0, 'cobrick', **K); e.box(a+.4, a+1.5, .03, 2.4, 0, .02, 'black', 'flrt', **K); fixed(e, a+.45, a+1.45, .05, 2.35, .05, 'black', (a, .1), 2, None, .1); [fixed(e, a+u, a+u+1.0, 1.2, 2.6, .05, 'black', (a, .1), 2) for u in (2.2, 3.6)]
    for z0, z1, lo, hi in ((3.4, 6.5, 4.5, 6.1), (6.5, 8.9, 7.0, 8.5)): row(e, a, b, z0, z1, [(a+1.1, a+1.95, lo, hi), (a+3.2, a+4.05, lo, hi)], 'cobrick', .22, 'black', 'stucco', 'stucco')
    e.face(a, b, 8.9, H, 0, 'cobrick', **K); e.extrude(a, b, [(0, 9.3), (.1, 9.33), (.16, 9.55), (.16, 9.62), (-.2, 9.66)], 'dark', **K)
    a, b = 19.4, 25.6; H = 10.7; e.face(a, b, 3.3, H, -.02, 'salmon', **K); c = (a+b)/2
    for z in (3.6, 6.7): e.box(c-2.3, c+2.3, z, z+.7, 0, .42, 'salmon', 'flrtb', **K); [e.box(c-2.2+j*1.5, c-.9+j*1.5, z+.14, z+.58, .42, .45, 'blush', 'flrtb', **K) for j in range(3)]; e.box(c-2.3, c+2.3, z+.7, z+2.6, 0, .28, 'salmon', 'lr', **K); [fixed(e, c-2.3+j*4.6/3, c-2.3+(j+1)*4.6/3, z+.7, z+2.6, .36, 'salmon', fr=.13) for j in range(3)]; e.box(c-2.4, c+2.4, z+2.6, z+2.85, 0, .5, 'salmon', 'flrtb', **K)
    e.extrude(a, b, [(0, 9.9), (.12, 9.95), (.12, 10.2), (.4, 10.4), (.45, 10.75), (-.2, 10.8)], 'salmon', **K); dentils(e, a, b, 10.2, 10.36, .3, 'salmon', .24, .1); e.box(a, b, 2.75, 3.35, -.2, .3, 'salmon', 'flrtb', **K); e.sign('clinton-lease', a+4.2, 1.7, .04, 1.1, .8)
    for u in (a+.15, a+2.6, b-.15): e.box(u-.15, u+.15, 0, 2.75, -.3, .1, 'salmon', 'flr', **K)
    fixed(e, a+.3, a+1.4, .03, 2.75, -.1, 'black', (a, .1), 2, None, .1); fixed(e, a+1.4, a+2.45, .03, 2.75, -.1, 'black', (a, .1), 2, None, .1); [fixed(e, a+2.75+i*1.1, a+2.75+(i+1)*1.1, .5, 2.75, -.02, 'black', (a, .1), 2) for i in range(3)]; e.box(a+2.75, b-.3, 0, .5, -.2, .02, 'salmon', 'ft', **K)
    a, b = 25.6, RD; H2 = 8.6; n = 2; e.face(a, b, 0, 4.1, 0, 'black', dens=.15); e.box(a, b, 3.75, 4.15, 0, .3, 'black', 'flrtb', **K); f = (b-a)/n
    ops = [(a+i*f+.5, a+(i+1)*f-.5, 4.75, 6.5) for i in range(n)]; openings(e, a, b, 4.15, H2, ops, 'stone', dens=.1)
    for x0, x1, lo, hi in ops: reveal(e, x0, x1, lo, hi, .22, 'stone'); [fixed(e, x0+j*(x1-x0)/8, x0+(j+1)*(x1-x0)/8, lo, hi, -.12, 'steel', (x0-1, 4.2), lit=False) for j in range(8)]
    e.extrude(a, b, [(0, H2-.12), (.08, H2-.1), (.08, H2+.05), (-.3, H2+.06)], 'stucco', **K); [fixed(e, a+1+i*4.4, a+4.4+i*4.4, .5, 3.2, .02, 'black', kind=2) for i in range(5)]
    # ---- sides, backs and roofs
    P = lambda u: (RL, u); loop(s, [(0, .6), (A2, .6), (A2, 17.), (0, 17.)], 10., 13.7, 'cobrick'); loop(s, [(X0, .3), (X1-.1, .3), (RL-.3, CH+.1), (RL-.3, LE), (X0, LE)], 13., 14.75, 'cobrick'); [Wall(s, (RL, LE, 0), (-1, 0, 0)).face(0, RL-X0, 10.6, 14.75, 0, 'cobrick', dens=.2)]; mansard_roof(s, [(X0, 0), (X1, 0), (RL, CH), (RL, LE), (X0, LE)], 14.7)
    mansard_roof(s, [(0, 0), (A2, 0), (A2, 17), (0, 17)], 13.65); mansard_roof(s, [(0, 17), (RL, LE), (RL, 25.6), (0, 25.6)], 10.6); mansard_roof(s, [(0, 25.6), (RL, 25.6), (RL, RD), (0, RD)], H2); loop(s, [(0, 14.2), (RL-.05, 14.2), (RL-.05, 25.6), (0, 25.6)], 6., 10.7, 'cobrick'); rear(s, (0, RD), (0, 0), 10., 'cobrick', 5); rear(s, (RL, RD), (0, RD), H2, 'cobrick', 6)
    for x, y, a, b, h, z in ((3, 6, 1.2, .8, 1.4, 13.65), (9, 11, 1.8, 1.0, 1.1, 13.65), (17, 8, 1.0, .7, 1.7, 14.7), (12, 34, 3, 2.2, 1.6, H2)): loop(s, [(x, y), (x+a, y), (x+a, y+b), (x, y+b)], z, z+h, 'cobrick'); mansard_roof(s, [(x, y), (x+a, y), (x+a, y+b), (x, y+b)], z+h)
    tube(s, [(16.2, 6, 14.7), (16.2, 6, 18.2)], .025, 'steel', 5); [tube(s, [(15.8, 6, z), (16.6, 6, z)], .012, 'steel', 4) for z in (17.5, 17.9)]
    skirt(s, [(0, 0), (RL, 0), (RL, RD)], mat='stucco')


def shutter(w, a, b, z0, z1, mat):
    w.box(a, b, z1-.35, z1, 0, .28, mat, 'flrtb', **K); n = int((z1-.35-z0)/.09)
    for i in range(n): z = z0+i*.09; w.extrude(a, b, [(.02, z), (.05, z+.045), (.02, z+.09)], mat, dens=.2, seg=20)


def oriel(s, w, c, W, mat, rot):
    """Timber bay window, two storeys, on a tapering base."""
    D = .85; h = W/2; f = h-D; pts = [(c-h, 0), (c-f, D), (c+f, D), (c+h, 0)]; z0, z1 = 6.95, 12.35
    sides = [Wall(s, w.pt(a[0], 0, a[1]), w.u*(b[0]-a[0])+w.n*(b[1]-a[1]), 5*i) for i, (a, b) in enumerate(zip(pts, pts[1:]))]; Ls = [math.dist(a, b) for a, b in zip(pts, pts[1:])]
    for q, L in zip(sides, Ls):
        n = 2 if L > 1.6 else 1
        for lo, z in ((7.95, 6.95), (10.55, 9.85)):
            hi = lo+1.85; q.face(0, L, z, lo, -.02, mat, **K)
            for i in range(n): x0, x1 = i*L/n+.12, (i+1)*L/n-.12; q.box(x0, x1, z+.18, lo-.2, -.02, .03, mat, 'flrtb', **K); q.face(x0+.1, x1-.1, z+.28, lo-.3, .032, mat, **K)
            q.box(0, L, lo-.1, lo, -.1, .07, mat, 'flrtb', **K); q.box(0, L, hi, hi+.14, -.1, .05, mat, 'flrtb', **K)
            for i in range(n+1): u = i*L/n; q.box(max(0, u-.09), min(L, u+.09), lo, hi, -.15, .03, mat, 'flr', **K)
            for i in range(n):
                x0, x1 = i*L/n+.09, (i+1)*L/n-.09
                if rot: broken(q, x0, x1, lo, hi, mat, .1, mat)
                else: sash(q, x0, x1, lo, hi, -.02, (x0-1, lo-1), True, float(sc.rng.choice([0, .4, .7])), None, .06, mat)
        q.extrude(0, L, [(-.35, 6.45), (-.2, 6.6), (-.02, 6.95)], mat, -.41, -.41, **K); q.extrude(0, L, [(0, 12.54), (.22, 12.6), (.26, 12.72)], mat, .41, .41, **K); q.extrude(0, L, [(.26, 12.72), (-.6, 12.98)], 'dark', .41, .41, **K)


def fire_escape(s, w, a, b, floors):
    k = dict(mat='black')
    for z in floors:
        for j in range(8): w.box(a, b, z+.0, z+.03, .1+j*.12, .16+j*.12, 'black', 'ftb', dens=.2)
        for z2 in (z+.45, z+.95): tube(s, [w.pt(a, z2, .05), w.pt(a, z2, 1.05), w.pt(b, z2, 1.05), w.pt(b, z2, .05)], .018, 'black', 4)
        for i in range(12): u = a+(b-a)*i/11; tube(s, [w.pt(u, z, 1.05), w.pt(u, z+.95, 1.05)], .009, 'black', 4)
        for u in (a, b): tube(s, [w.pt(u, z-.8, .02), w.pt(u, z, .95)], .02, 'black', 4)
    z0, z1 = floors
    for o in (0, .5): tube(s, [w.pt(a+.3, z0, .35+o), w.pt(b-.3, z1, .35+o)], .025, 'black', 4)
    for i in range(12): t = (i+.5)/12; q = w.pt(a+.3+(b-a-.6)*t, z0+(z1-z0)*t, .35); s.quad([q, q+w.n*.5, q+w.n*.5+w.u*.15, q+w.u*.15], 'black', dens=.2); s.quad([q+w.u*.15, q+w.n*.5+w.u*.15, q+w.n*.5, q], 'black', dens=.2)


# ------------------------------------------------------------------ Alliance Building, 183 East Main (1926), 17 storeys
AL, AD, AB, AF = 21.7, 67.6, 16.9, 3.45                            # front, depth, top of the stone base, storey
AT = AB+11*AF


def cornice(w, a, b, z, m0, m1, mat='terra', big=1.):
    k = big; w.extrude(a, b, [(0, z), (.08*k, z+.05), (.08*k, z+.3), (.16*k, z+.36), (.16*k, z+.44)], mat, m0, m1, **K); dentils(w, a, b, z+.46, z+.72, .34*k, mat, .3, .14*k)
    w.extrude(a, b, [(.14*k, z+.44), (.14*k, z+.74), (.38*k, z+.76), (.38*k, z+.84), (.78*k, z+.92), (.8*k, z+1.16), (.92*k, z+1.34), (.98*k, z+1.44), (.5*k, z+1.52), (-.2, z+1.56)], mat, m0, m1, **K)


def shaft(w, L, cs, m0, m1, top=11, skip=(), z_first=0):
    """The brick storeys above the stone base; cs = window centres."""
    for f in range(z_first, top):
        if f in skip: continue
        z = AB+f*AF; w.s.lite = f > 2; mat = 'lime' if f == 0 else 'ybrick'
        ops = [(c-.62, c+.62, z+.95, z+2.75) for c in cs]; row(w, 0, L, z, z+AF, ops, mat, .24, 'frame', 'terra' if f else None)
        for c in cs:
            if f > 1 and sc.rng.random() < .3: w.box(c-.34, c+.34, z+.42, z+.74, 0, .02, 'dark', 'flrtb', dens=.12)
        if f in (1, 8): w.extrude(0, L, [(0, z-.16), (.1, z-.12), (.1, z+.02), (.26, z+.12), (.28, z+.24), (0, z+.32)], 'terra', m0, m1, **K)
    w.s.lite = False


def tall(w, a, b, lo, hi, mat, dep=.5, cols=3, rows=5, spand=.9):
    """Tall metal window of the banking hall."""
    reveal(w, a, b, lo, hi, dep, mat); d = -dep+.08; e = (b-a)/cols; h = (hi-lo-spand)/rows; w.face(a, b, lo, lo+spand, d, 'dkgreen', **K)
    for j in range(cols): w.box(a+j*e+.09, a+(j+1)*e-.09, lo+.14, lo+spand-.12, d, d+.05, 'copper', 'flrtb', **K)
    w.s.lite = True
    for i in range(rows): [fixed(w, a+j*e, a+(j+1)*e, lo+spand+i*h, lo+spand+(i+1)*h, d+.05, 'black', (a-1, lo), lit=False, fr=.045) for j in range(cols)]
    w.s.lite = False
    for j in range(1, cols): w.box(a+j*e-.05, a+j*e+.05, lo, hi, d, d+.14, 'black', 'flr', dens=.12)


def bank_front(w):
    c3 = [6.2, 10.85, 15.5]; hw = 1.72; L = AL; k = K; lo, hi = 6.35, 14.1
    w.face(0, c3[0]-hw, 0, 15.1, 0, 'lime', **k) if False else None
    for a, b in ((0, c3[0]-hw), (c3[2]+hw, L)):
        c = (a+b)/2; openings(w, a, b, 0, 5.6, [(c-.62, c+.62, .1, 2.9)], 'lime', dens=.07); reveal(w, c-.62, c+.62, .1, 2.9, .45, 'lime'); w.face(c-.62, c+.62, .1, 2.9, -.4, 'dkgreen', **k); fixed(w, c-.5, c+.5, .3, 2.8, -.33, 'black', kind=2)
        row(w, a, b, 5.6, 11.6, [(c-.7, c+.7, 7.0, 9.6)], 'lime', .3, 'black'); row(w, a, b, 11.6, 15.1, [(c-.5, c+.5, 12.5, 13.6)], 'lime', .3, 'black', 'terra')
    a, b = c3[0]-hw, c3[2]+hw; D = -.35; w.side(a, 0, 14.1, D, 0, 'lime', True, **k); w.side(b, 0, 14.1, D, 0, 'lime', False, **k); w.face(a, b, 14.1, 15.1, 0, 'lime', **k); w.flat(a, b, 14.1, D, 0, 'lime', False, **k); q = Wall(w.s, w.pt(0, 0, D), w.u, 0)
    q.face(a, b, 14.05, 14.15, 0, 'lime', **k)
    for i, c in enumerate(c3): tall(q, c-hw, c+hw, lo, hi, 'lime', .5, 4, 5)
    for x in ((c3[0]+c3[1])/2, (c3[1]+c3[2])/2):
        h = c3[1]-c3[0]-2*hw; q.box(x-h/2, x+h/2, 0, hi, -.5, 0, 'lime', 'flr', **k); w.box(x-.5, x+.5, 1.0, 13.1, D, .02, 'lime', 'flr', **k); w.box(x-.62, x+.62, 0, 1.0, D, .12, 'granite', 'flrt', **k); leafcap(w, x, 13.1, 14.1, .5, 0)
    q.face(a, b, 4.6, lo, 0, 'cream', dens=.12); [w.s.quad([w.pt(c3[1]-1.5, 5.2, -.2), w.pt(c3[1]+1.5, 5.2, -.2), w.pt(c3[1]+.9, 6.25, -.2), w.pt(c3[1]-.9, 6.25, -.2)], 'cream', **k)]
    for i, c in enumerate(c3):                                        # shop glass left and right, doors under the copper canopy
        q.side(c-hw, 0, 4.6, -.6, 0, 'lime', True, **k); q.side(c+hw, 0, 4.6, -.6, 0, 'lime', False, **k); q.flat(c-hw, c+hw, 4.6, -.6, 0, 'lime', False, **k); q.box(c-hw, c+hw, 0, .4, -.6, -.4, 'granite', 'ft', **k)
        for j in range(3): fixed(q, c-hw+j*2*hw/3, c-hw+(j+1)*2*hw/3, .4 if i != 1 else .02, 2.9, -.42, 'black' if i != 1 else 'bronze', (c-3, .1), 2, True if i == 1 else None); fixed(q, c-hw+j*2*hw/3, c-hw+(j+1)*2*hw/3, 2.95, 4.6, -.42, 'black', (c-3, .1), 2)
    w.sign('arbor', c3[1], 5.72, -.185, 2.0, .62); w.sign('linc', (c3[2]+hw+L)/2, 2.625, 1.115, 1.5, .17)
    a, b = c3[1]-3.0, c3[1]+3.0; w.box(a, b, 3.55, 3.75, -.3, 1.9, 'copper', 'flrtb', **k); w.box(a+.04, b-.04, 3.75, 4.1, -.3, 1.86, 'copper', 'flrt', **k); n = int((b-a)/.24)
    for i in range(n): w.box(a+i*.24+.03, a+i*.24+.2, 4.1, 4.3-.05*(i % 2), 1.76, 1.86, 'copper', 'flrtb', dens=.15); w.box(a+i*.24+.05, a+i*.24+.18, 3.36, 3.55, 1.82, 1.86, 'copper', 'flrb', dens=.15)
    for u in (a+.3, b-.3): tube(w.s, [w.pt(u, 4.1, 1.7), w.pt(u, 6.6, .0)], .02, 'black', 4)
    c = (c3[2]+hw+L)/2; a, b = c-1.0, c+1.0                             # burgundy awning over the side door
    P = [(1.1, 2.75), (1.0, 3.15), (.72, 3.5), (.38, 3.72), (0, 3.8)]; w.extrude(a, b, P, 'awning', **k); w.box(a, b, 2.5, 2.75, 1.06, 1.1, 'awning', 'flr', **k)
    for sg, u in ((-1, a), (1, b)):
        for (d0, z0), (d1, z1) in zip(P, P[1:]): h = [w.pt(u, 2.75, d1), w.pt(u, 2.75, d0), w.pt(u, z0, d0), w.pt(u, z1, d1)]; w.s.quad(h if sg < 0 else h[::-1], 'awning', **k)


def bank_side(w, L, corner_first, detail=True):
    """Stone Street: offices near Main, then nine tall banking-hall windows. u measured from Main."""
    X = lambda u: u if corner_first else L-u; O = lambda c, hw, lo, hi: (min(X(c-hw), X(c+hw)), max(X(c-hw), X(c+hw)), lo, hi); order = lambda o: sorted(o)
    off = [1.9, 5.0, 6.7, 9.6]; hall = [13.0+3.05*i for i in range(9)]; back = [42.5+3.2*i for i in range(8)]
    z = 5.4; doors = [(5.2, 1.5), (13.5, 1.6), (19.5, 1.4)]; small = [2.0]+[25+3.6*i for i in range(12)]
    ops = order([O(c, h, .3, 4.3) for c, h in doors]); openings(w, 0, L, 0, z, ops, 'lime', dens=.09)
    for a, b, lo, hi in ops:
        reveal(w, a, b, lo, hi, .5, 'lime'); n = 2; [fixed(w, a+i*(b-a)/n, a+(i+1)*(b-a)/n, lo, 3.1, -.4, 'dkgreen', (a-2, .1), 2) for i in range(n)]; [fixed(w, a+i*(b-a)/n, a+(i+1)*(b-a)/n, 3.1, hi, -.4, 'dkgreen', (a-2, .1), 2) for i in range(n)]
        w.box(a-.1, b+.1, hi, hi+.28, 0, .3, 'copper', 'flrtb', **K); dentils(w, a, b, hi+.28, hi+.42, .28, 'copper', .2, .2)
    for c in small: a, b, *_ = O(c, .55, 0, 0); w.box(a-.1, b+.1, 1.6, 1.72, 0, .07, 'terra', 'flrtb', **K); w.face(a, b, 1.72, 3.6, .012, 'black', **K); sash(w, a, b, 1.72, 3.6, .09, (a-1, .8), True, 0, None, .08, 'black')
    w.extrude(0, L, [(0, z-.25), (.1, z-.2), (.1, z-.02), (0, z+.03)], 'terra', 0, 0, **K)
    # the hall is one tall opening per bay; everything else has two window rows
    N = [(O(c, .85, 6.4, 13.3)) for c in hall]; a, b = X(11.4), X(39.2); a, b = min(a, b), max(a, b); openings(w, a, b, z, 15.1, order(N), 'lime', dens=.09); [tall(w, *q, 'lime', .4, 2, 5) for q in N]
    for u0, u1, cs in ((0, 11.4, off), (39.2, L, back)):
        a, b = sorted((X(u0), X(u1)))
        for z0, z1, lo, hi in ((z, 10.3, 7.0, 9.4), (10.3, 15.1, 11.5, 13.4)): row(w, a, b, z0, z1, order([O(c, .6, lo, hi) for c in cs]), 'lime', .3, 'black', 'terra')


def alliance(s):
    m = Wall(s, (0, 0, 0), (1, 0, 0), 0); st = Wall(s, (AL, 0, 0), (0, 1, 0), 21.7); ea = Wall(s, (0, AD, 0), (0, -1, 0), 100.); bk = Wall(s, (AL, AD, 0), (-1, 0, 0), 160.)
    bank_front(m); bank_side(st, AD, True); bank_side(ea, AD, False); bk.face(0, AL, 0, 15.1, 0, 'lime', dens=.2)
    for w, L in ((m, AL), (st, AD), (ea, AD), (bk, AL)): w.face(0, L, 15.1, 15.42, 0, 'lime', dens=.1); cornice(w, 0, L, 15.38, 1, 1); 
    # stone storey and one brick storey fill the block, then three wings face Stone Street with courts between them
    cm = [1.9, 5.3, 7.1, 9.95, 11.75, 14.6, 16.4, 19.8]; cs = [2.3, 5.4, 7.8, 11.4]; W1, C1, W2, C2 = 14.2, 26.5, 41.0, 52.5; cx = 11.4
    lows = [c for c in np.arange(2.3, AD-1.5, 3.07)]
    shaft(m, AL, cm, 1, 1, 8); shaft(st, AD, lows, 1, 1, 2); shaft(ea, AD, [AD-c for c in lows][::-1], 1, 1, 11); shaft(bk, AL, [3, 7, 11, 15, 19], 1, 1, 11)
    z = AB+2*AF; s.quad([(cx, W1, z), (AL, W1, z), (AL, C1, z), (cx, C1, z)], 'roof', dens=.4); s.quad([(cx, W2, z), (AL, W2, z), (AL, C2, z), (cx, C2, z)], 'roof', dens=.4)
    for u0, u1 in ((W1, C1), (W2, C2)):                                # cream penthouse in each court, set back behind a parapet
        st.box(u0, u1, z, z+.5, -.3, .0, 'terra', 'ft', **K); p = Wall(s, (AL-1.6, u0, 0), (0, 1, 0), 9); L = u1-u0; ops = [(i*L/4+.4, (i+1)*L/4-.4, z+1.2, z+2.9) for i in range(4)]; openings(p, 0, L, z, z+3.5, ops, 'cream', dens=.12)
        for a, b, lo, hi in ops: reveal(p, a, b, lo, hi, .15, 'cream'); [fixed(p, a+j*(b-a)/3, a+(j+1)*(b-a)/3, lo, hi, -.06, 'wpaint') for j in range(3)]
        p.box(0, L, z+3.5, z+3.75, -.3, .12, 'cream', 'ft', **K); s.quad([(cx, u0, z+3.7), (AL-1.6, u0, z+3.7), (AL-1.6, u1, z+3.7), (cx, u1, z+3.7)], 'roof', dens=.4)
    for u0, u1, xs in ((0, W1, cs), (C1, W2, [2., 5.2, 9.3, 12.5]), (C2, AD, [2.2, 5.5, 9.6, 12.9])):
        L = u1-u0; w = Wall(s, (AL, u0, 0), (0, 1, 0), 21.7+u0); shaft(w, L, xs, 1 if u0 == 0 else 1, 1, 11, z_first=2); d = AL-cx; ins = [2.2, 5.2, 8.2]
        if u0: q = Wall(s, (cx, u0, 0), (1, 0, 0), u0); shaft(q, d, ins, 0, 1, 11, z_first=2); cornice(q, 0, d, AT, 0, 1, big=.85); q.face(0, d, AT, AT+.5, 0, 'ybrick', **K)
        if u1 < AD: q = Wall(s, (AL, u1, 0), (-1, 0, 0), u1); shaft(q, d, ins, 1, 0, 11, z_first=2); cornice(q, 0, d, AT, 1, 0, big=.85); q.face(0, d, AT, AT+.5, 0, 'ybrick', **K)
        cornice(w, 0, L, AT, 1, 1, big=.85); w.face(0, L, AT, AT+.5, 0, 'ybrick', **K); [w.box(a, a+.06, z0, z0+.01, 0, .01, 'terra', 'f') for a, z0 in ()]
    for u0, u1 in ((W1, C1), (W2, C2)): w = Wall(s, (cx, u0, 0), (0, 1, 0), u0); shaft(w, u1-u0, [2.2, 5.6, 9.0], 0, 0, 11, z_first=2); cornice(w, 0, u1-u0, AT, 0, 0, big=.85)
    for w, L in ((ea, AD), (bk, AL), (m, AL)): cornice(w, 0, L, AT, 1, 1, big=.85); w.face(0, L, AT, AT+.5, 0, 'ybrick', dens=.1)
    # Main Street, top three storeys: three tall bays between pale pilasters
    z0, z1 = AB+8*AF, AB+11*AF; c3 = [6.2, 10.85, 15.5]; hw = 1.72; z8 = z0; m.extrude(0, AL, [(0, z8-.16), (.1, z8-.12), (.1, z8+.02), (.26, z8+.12), (.28, z8+.24), (0, z8+.32)], 'terra', 1, 1, **K); a, b = c3[0]-hw, c3[2]+hw
    for f in range(8, 11): z = AB+f*AF; [row(m, u0, u1, z, z+AF, [(c-.62, c+.62, z+.95, z+2.75)], 'ybrick', .24, 'frame', 'terra') for u0, u1, c in ((0, a, 1.9), (b, AL, 19.8))]
    m.side(a, z0, z1-.5, -.4, 0, 'terra', True, **K); m.side(b, z0, z1-.5, -.4, 0, 'terra', False, **K); m.face(a, b, z1-.5, z1, 0, 'terra', **K); m.flat(a, b, z1-.5, -.4, 0, 'terra', False, **K); m.face(a, b, z0, z0+.5, 0, 'terra', **K); m.flat(a, b, z0+.5, -.4, 0, 'terra', True, **K)
    for i in (0, 1): x = (c3[i]+c3[i+1])/2; m.box(x-.6, x+.6, z0+.5, z1-.5, -.4, .02, 'cream', 'flr', **K); leafcap(m, x, z1-1.2, z1-.5, .5, 0)
    s.lite = True
    for c in c3:
        for f in range(3):
            z = z0+.5+f*3.12; m.face(c-hw, c+hw, z, z+1.15, -.36, 'dkgreen', **K)
            for j in range(4): x = c-hw+j*2*hw/4; m.box(x+.07, x+2*hw/4-.07, z+.15, z+1., -.36, -.33, 'black', 'flrtb', **K); sash(m, x, x+hw/2, z+1.15, z+3.12, -.28, (x-1, z), True, float(sc.rng.choice([0, 0, .3])), None, .06, 'frame')
    s.lite = False
    # roofs, corner urns, water-tank house with cut corners
    T = AT+1.2; q = [(0, 0), (AL, 0), (AL, W1), (cx, W1), (cx, C1), (AL, C1), (AL, W2), (cx, W2), (cx, C2), (AL, C2), (AL, AD), (0, AD)]
    for x0, y0, x1, y1 in ((0, 0, cx, AD), (cx, 0, AL, W1), (cx, C1, AL, W2), (cx, C2, AL, AD)): s.quad([(x0, y0, T), (x1, y0, T), (x1, y1, T), (x0, y1, T)], 'roof', dens=.6)
    for w, L in ((m, AL), (st, W1)): w.box(.4, L-.4, AT+1.5, AT+2.35, -.8, -.4, 'lime', 'flrt', **K)
    for x, y, a, b, h, c in ((8.5, 3.4, 7.8, 9., 6.4, 1.8), (.8, 58.5, 9, 7, 6.0, 0), (2, 30, 7, 8, 3.2, 0)):
        o = [(x+c, y), (x+a-c, y), (x+a, y+c), (x+a, y+b-c), (x+a-c, y+b), (x+c, y+b), (x, y+b-c), (x, y+c)] if c else [(x, y), (x+a, y), (x+a, y+b), (x, y+b)]; loop(s, o, T, T+h-1.2, 'ybrick', dens=.15); mansard_roof(s, o, T+h-1.2)
        for p, r in zip(o, o[1:]+o[:1]): p, r = np.array(p, float), np.array(r, float); Wall(s, (*p, 0), (*(r-p), 0)).extrude(0, float(np.linalg.norm(r-p)), [(0, T+h-1.6), (.18, T+h-1.5), (.2, T+h-1.2), (-.2, T+h-1.15)], 'terra', .3, .3, **K)
    for x, y in ((1.2, 1.2), (AL-1.2, 1.2), (AL-1.2, W1-1.2)): lathe(s, (x, y, AT+2.3), [(.45, 0), (.45, .3), (.2, .4), (.55, .9), (.6, 1.2), (.25, 1.5), (.0, 1.8)], 'terra', 10)
    skirt(s, [(0, AD), (0, 0), (AL, 0), (AL, AD)], mat='granite')


# ------------------------------------------------------------------ National Company Building, 159 East Main (1924), now a hotel
NL, ND = 20.5, 58.5
ZN = [6.5, 11.75, 15.65, 19.85, 23.0]                                # belt, big order, spandrels, capitals


def balustrade(w, a, b, z, piers, mat='terra', h=1.05):
    w.box(a, b, z, z+.18, -.35, .05, mat, 'flrt', **K); w.box(a, b, z+h-.18, z+h, -.35, .06, mat, 'flrtb', **K); n = int((b-a)/.27)
    for u, hw in piers: w.box(u-hw, u+hw, z, z+h+.08, -.42, .12, mat, 'flrtb', **K)
    for i in range(n):
        u = a+(i+.5)*(b-a)/n
        if any(abs(u-p) < hw+.05 for p, hw in piers): continue
        q = w.pt(u, z+.18, -.15); H = h-.36; lathe(w.s, q, [(.09, 0), (.05, .06*H), (.095, .3*H), (.045, .62*H), (.05, .9*H), (.09, H)], mat, 6, dens=.12)


def railing(w, a, b, z, d=.28, h=.92):
    s = w.s; 
    for zz in (z+.06, z+h): tube(s, [w.pt(a, zz, 0), w.pt(a, zz, d), w.pt(b, zz, d), w.pt(b, zz, 0)], .018, 'black', 4)
    n = int((b-a)/.13)
    for i in range(n+1): u = a+(b-a)*i/n; tube(s, [w.pt(u, z+.06, d), w.pt(u, z+h, d)], .008, 'black', 4, dens=.3)
    for i in range(int((b-a)/1.1)+1): u = a+min(b-a, i*1.1); ring(w, u+.0 if 0 < u-a else a+.14, z+h/2, .10, .13, d+.01, d-.01, 'black', n=8)


def panel(w, a, b, z0, z1):
    """Carved panel with rosettes between two storeys."""
    w.box(a, a+.09, z0, z1, 0, .06, 'terra', 'flrtb', **K); w.box(b-.09, b, z0, z1, 0, .06, 'terra', 'flrtb', **K); w.box(a, b, z0, z0+.09, 0, .06, 'terra', 'ftb', **K); w.box(a, b, z1-.09, z1, 0, .06, 'terra', 'ftb', **K); c = (z0+z1)/2; n = 5; r = min(.2, (z1-z0)/2-.16)
    for i in range(n): u = a+.4+i*(b-a-.8)/(n-1); ring(w, u, c, r*.62, r, .05, 0, 'terra', n=12); lathe_dir(w.s, w.pt(u, c, .02), w.n, r*.38, .035, 8)
    for i in range(n-1): u = a+.4+(i+.5)*(b-a-.8)/(n-1); lathe_dir(w.s, w.pt(u, c, .01), w.n, .06, .03, 6)


def hotel_window(w, a, b, lo, hi, d, n=2):
    e = (b-a)/n; sh = float(sc.rng.choice([.0, .0, .6, .97]))
    for i in range(n): sash(w, a+i*e, a+(i+1)*e, lo, hi, d, (a-1, lo-.5), False, sh, sc.rng.random() < .08, .05, 'bark')


def temple_bay(w, a, b, dep=.42):
    """Narrow bay beside the great order: pedimented window, then three storeys with carved panels."""
    z = ZN; ops = [(a, b, z[0]+.1, z[0]+3.4)]; k = K; c = (a+b)/2; h = (b-a)/2-.28
    openings(w, a, b, z[0], z[1], [(c-h, c+h, z[0]+.12, z[0]+3.35)], 'lime', dens=.07); reveal(w, c-h, c+h, z[0]+.12, z[0]+3.35, .4, 'lime'); hotel_window(w, c-h, c+h, z[0]+.12, z[0]+3.35, -.3)
    for sg in (-1, 1): w.box(c+sg*(h+.14)-.12, c+sg*(h+.14)+.12, z[0]+.1, z[0]+3.5, 0, .1, 'terra', 'flr', **k); bracket(w, c+sg*(h+.14), z[0]+3.3, z[0]+3.85, .26, .1, 'terra')
    w.box(a-.08, b+.08, z[0]+3.85, z[0]+4.02, 0, .34, 'terra', 'flrtb', **k); R = (b-a)/2+.1; f = lambda t: (c+R*math.cos(t), z[0]+4.02+.62*math.sin(t)); n = 12; T = [math.pi*i/n for i in range(n+1)]
    for p, q in zip(T, T[1:]):
        (x0, y0), (x1, y1) = f(p), f(q); w.s.quad([w.pt(x1, z[0]+4.02, .08), w.pt(x0, z[0]+4.02, .08), w.pt(x0, y0, .08), w.pt(x1, y1, .08)], 'terra', **k); w.s.quad([w.pt(x1, y1, .34), w.pt(x0, y0, .34), w.pt(x0, y0+.14, .38), w.pt(x1, y1+.14, .38)], 'terra', **k); w.s.quad([w.pt(x1, y1+.14, .38), w.pt(x0, y0+.14, .38), w.pt(x0, y0+.14, 0), w.pt(x1, y1+.14, 0)], 'terra', **k); w.s.quad([w.pt(x0, y0, .34), w.pt(x1, y1, .34), w.pt(x1, y1, .08), w.pt(x0, y0, .08)], 'terra', **k)
    lathe_dir(w.s, w.pt(c, z[0]+4.28, .1), w.n, .2, .06, 12); railing(w, a-.1, b+.1, z[0]+.05)
    for lo, hi, top in ((z[1], z[1]+2.6, z[2]), (z[2], z[2]+2.95, z[3]), (z[3], z[3]+2.65, z[4])):
        openings(w, a, b, lo-.05 if lo > z[1] else lo, top, [(a+.06, b-.06, lo+.05, hi)], 'lime', dens=.07); reveal(w, a+.06, b-.06, lo+.05, hi, dep, 'lime'); hotel_window(w, a+.06, b-.06, lo+.05, hi, -dep+.1)
        if top < z[4]: panel(w, a+.02, b-.02, hi+.12, top-.12)


def shopfront(w, a, b, arches, dark='dkgreen'):
    """Bronze-green shop window with a transom band and round-headed doors."""
    H = 5.75; R = -.35; k = K; zt = 3.45; n = max(1, round((b-a)/1.3)); e = (b-a)/n
    w.side(a, 0, H, R-.1, 0, 'lime', True, **k); w.side(b, 0, H, R-.1, 0, 'lime', False, **k); w.flat(a, b, H, R-.1, 0, 'lime', False, **k)
    def free(u): return all(abs(u-c) > 1.02 for c in arches)
    edges = [a]+[x for c in arches for x in (c-1.05, c+1.05)]+[b]
    for u0, u1 in zip(edges[::2], edges[1::2]):
        if u1-u0 < .3: w.box(u0, u1, 0, H, R-.1, R+.1, dark, 'flr', **k); continue
        n = max(1, round((u1-u0)/1.25)); e = (u1-u0)/n; w.box(u0, u1, 0, .55, R-.1, R+.1, dark, 'flrt', **k)
        for i in range(n): fixed(w, u0+i*e, u0+(i+1)*e, .55, zt, R, 'black', (u0-2, .1), 2)
        w.box(u0, u1, zt, zt+.24, R-.1, R+.14, 'copper', 'flrtb', **k); dentils(w, u0, u1, zt+.03, zt+.18, R+.17, 'copper', .16, R+.14); m = max(1, round(n/2)); f = (u1-u0)/m
        for i in range(m): fixed(w, u0+i*f, u0+(i+1)*f, zt+.24, H-.12, R, dark, (u0-2, .1), 2, fr=.13); ring(w, u0+(i+.5)*f, 4.72, .2, .26, R-.02, R-.05, 'copper', n=14)
        w.box(u0, u1, H-.12, H, R-.1, R+.1, 'copper', 'fb', **k)
    for c in arches:
        for sg in (-1, 1): w.box(c+sg*.96-.1, c+sg*.96+.1, 0, H, R-.1, R+.16, dark, 'flr', **k); lathe_dir(w.s, w.pt(c+sg*.96, 4.55, R+.17), w.n, .08, .03, 8); lathe_dir(w.s, w.pt(c+sg*.96, 5.2, R+.17), w.n, .08, .03, 8)
        q = Wall(w.s, w.pt(0, 0, R), w.u, 0); arched(q, c-.86, c+.86, 3.4, H, c, .8, 3.4, 4.3, dark, 0, .1, False, trim='copper'); w.face(c-.86, c+.86, 0, H, R-.9, 'black', **k); [fixed(w, c-.8+j*.8, c+j*.8, .05, 2.6, R-.8, 'black', (c-2, .1), 2, True) for j in (0, 1)]; fixed(w, c-.8, c+.8, 2.65, 5.0, R-.8, 'black', (c-2, .1), 2, True); [w.side(c+sg*.86, 0, H, R-.9, R, dark, sg < 0, **k) for sg in (-1, 1)]


def entab(w, L, m0, m1):
    z = ZN[4]; w.extrude(0, L, [(0, z), (.1, z+.02), (.1, z+.3), (.14, z+.32), (.14, z+.62), (.2, z+.7), (.2, z+.78), (.06, z+.8), (.06, z+1.45), (.16, z+1.55), (.16, z+1.62)], 'terra', m0, m1, **K); dentils(w, 0, L, z+1.64, z+1.92, .36, 'terra', .3, .16)
    w.extrude(0, L, [(.16, z+1.62), (.16, z+1.95), (.42, z+1.97), (.42, z+2.06), (.85, z+2.14), (.88, z+2.36), (1.0, z+2.52), (1.04, z+2.62), (.5, z+2.72), (-.4, z+2.76)], 'terra', m0, m1, **K); return z+2.72


def national(s):
    m = Wall(s, (0, 0, 0), (1, 0, 0), 0); st = Wall(s, (0, ND, 0), (0, -1, 0), 0); z = ZN; k = K
    P = [(0, 2.05), (4.85, 6.2), (14.85, 16.2), (19.2, NL)]
    def order(w, a, b, cap=True):
        w.box(a, b, z[0], z[0]+.55, 0, .3, 'lime', 'flrt', **k); w.box(a, b, z[0]+.55, z[0]+.75, 0, .24, 'terra', 'flrt', **k); w.box(a, b, z[0]+.75, z[4]-1.15, 0, .16, 'lime', 'flr', **k); leafcap(w, (a+b)/2, z[4]-1.15, z[4], min(.72, (b-a)/2), .16)
    def corner(w, a, b): w.face(a, b, z[0], z[4], 0, 'lime', **k)
    for a, b in P: corner(m, a, b); order(m, a+(.45 if a == 0 else 0), b)
    m.box(0, NL, 0, z[0]-.75, -.5, 0, 'lime', 'l', **k)
    for a, b in ((2.05, 4.85), (16.2, 19.2)): temple_bay(m, a, b)
    # the wide middle bay
    a, b = 6.2, 14.85; e = (b-a)/3; D = -.4; w = m; hs = .22
    for i in range(3):
        c = a+(i+.5)*e; h = e/2-hs; reveal(w, c-h, c+h, z[0]+.12, z[0]+3.45, .4, 'lime'); hotel_window(w, c-h, c+h, z[0]+.12, z[0]+3.45, -.3); q0, q1 = z[1]+.12, z[4]-.12
        w.side(c-h, q0, q1, D, 0, 'lime', True, **k); w.side(c+h, q0, q1, D, 0, 'lime', False, **k); w.flat(c-h, c+h, q1, D, 0, 'lime', False, **k); w.flat(c-h, c+h, q0, D, 0, 'lime', True, **k); f = (q1-q0-2*1.15)/3; zz = q0
        for j in range(3):
            hotel_window(w, c-h, c+h, zz, zz+f, D+.12); zz += f
            if j < 2: w.box(c-h, c+h, zz, zz+1.15, D-.1, D+.16, 'black', 'ftb', **k); w.box(c-h*.62, c+h*.62, zz+.36, zz+.8, D+.16, D+.17, 'cream', 'f', **k); [w.box(x0, x1, y0, y1, D+.16, D+.22, 'dark', 'flrtb', **k) for x0, x1, y0, y1 in ((c-h+.05, c+h-.05, zz+.06, zz+.16), (c-h+.05, c+h-.05, zz+.99, zz+1.09), (c-h*.72, c-h*.64, zz+.25, zz+.9), (c+h*.64, c+h*.72, zz+.25, zz+.9), (c-h*.72, c+h*.72, zz+.25, zz+.33), (c-h*.72, c+h*.72, zz+.83, zz+.91))]; zz += 1.15
    openings(w, a, b, z[0], z[1], [(a+(i+.5)*e-e/2+hs, a+(i+.5)*e+e/2-hs, z[0]+.12, z[0]+3.45) for i in range(3)], 'lime', dens=.07); openings(w, a, b, z[1], z[4], [(a+(i+.5)*e-e/2+hs, a+(i+.5)*e+e/2-hs, z[1]+.12, z[4]-.12) for i in range(3)], 'lime', dens=.07)
    for i in range(4): u = a+i*e; w.box(max(a, u-.17), min(b, u+.17), z[0]+3.2, z[0]+3.5, 0, .08, 'terra', 'flrtb', **k)
    w.box(a+.1, b-.1, z[0]+3.75, z[0]+3.85, 0, .07, 'terra', 'flrtb', **k); w.box(a+.1, b-.1, z[1]-.62, z[1]-.52, 0, .07, 'terra', 'flrtb', **k); w.box(a, b, z[1]-.2, z[1]+.02, 0, .2, 'terra', 'flrtb', **k); dentils(w, a, b, z[1]-.38, z[1]-.2, .14, 'terra', .26); railing(w, a+.05, b-.05, z[0]+.05)
    c = (a+b)/2; lathe_dir(w.s, w.pt(c, z[1]-.75, .1), w.n, .34, .12, 16); ring(w, c, z[1]-.75, .36, .48, .24, .0, 'terra', n=16); bracket(w, c, z[1]-1.9, z[1]-1.15, .3, .16, 'terra')
    # belt and shops
    for w, L, m0, m1 in ((m, NL, 1, 0), (st, ND, 0, 1)): w.face(0, L, 5.75, z[0]-.35, 0, 'lime', dens=.09); w.extrude(0, L, [(0, z[0]-.4), (.1, z[0]-.36), (.1, z[0]-.2), (.32, z[0]-.08), (.34, z[0]+.05), (0, z[0]+.09)], 'terra', m0, m1, **k)
    m.box(0, 1.35, 0, 5.75, -.5, 0, 'lime', 'fr', **k); m.box(NL-1.0, NL, 0, 5.75, -.5, 0, 'lime', 'flr', **k); [m.box(x, x+.8, 5.35, 5.7, 0, .16, 'copper', 'flrtb', **k) for x in (.45, NL-.9)]; shopfront(m, 1.35, NL-1.0, [4.4, 10.2, 16.1])
    # Stone Street: one bay of the great order, then plain brick with paired windows
    c0, c1 = ND-2.05, ND-4.85; corner(st, c0, ND); order(st, c0, ND-.45); temple_bay(st, c1, c0); corner(st, c1-1.35, c1); order(st, c1-1.35, c1); L = c1-1.35; st.box(ND-1.35, ND, 0, 5.75, -.5, 0, 'lime', 'fl', **k)
    shopfront(st, ND-6.2, ND-1.35, [ND-3.6]); st.box(ND-7.2, ND-6.2, 0, 5.75, -.5, 0, 'lime', 'flr', **k)
    x = ND-7.2
    for i in range(3): shopfront(st, x-3.6, x, []); st.box(x-4.5, x-3.6, 0, 5.75, -.5, 0, 'lime', 'flr', **k); x -= 4.5
    st.face(0, x, 0, 5.75, 0, 'lime', dens=.12); n = 10; e = L/n
    for i in range(int(x/4.2)): u = (i+.5)*4.2; st.box(u-.8, u+.8, 1.5, 3.9, .0, .02, 'black', 'flrtb', **k); [fixed(st, u-.8+j*.8, u+j*.8, 1.5, 3.9, .1, 'dkgreen', (u-3, .1), 2) for j in (0, 1)]
    st.sign('hilton-side', 10.25, 3.85, 2.415, 3.4, .32); m.sign('hilton-main', 10.2, 1.7, -.29, 2.0, .45)
    st.box(8, 12.5, 3.6, 4.1, 0, 2.4, 'black', 'flrtb', **k)
    s.lite = True; H = (z[4]-z[0])/5
    for f in range(5): zz = z[0]+f*H; row(st, 0, L, zz, zz+H, [(c+sg-.52, c+sg+.52, zz+.75, zz+2.65) for c in [(i+.5)*e for i in range(n)] for sg in (-.68, .68)], 'crbrick', .22, 'bark', 'terra')
    s.lite = False
    t = entab(m, NL, 1, 0); entab(st, ND, 0, 1); balustrade(m, -.05, NL, t+.34, [(.35, .5), (5.5, .45), (15.5, .45), (NL-.4, .5)]); balustrade(st, ND-7., ND+.05, t+.34, [(ND-.35, .5), (ND-6.2, .5)])
    m.box(0, NL, t-.05, t+.34, -.42, .1, 'terra', 'fl', **k); st.box(ND-7., ND, t-.05, t+.34, -.42, .1, 'terra', 'fl', **k)
    rear(s, (NL, 0), (NL, ND), t, 'cobrick', 3, 8.4); rear(s, (NL, ND), (0, ND), t, 'crbrick', 4); mansard_roof(s, [(0, 0), (NL, 0), (NL, ND), (0, ND)], t-.35)
    for x, y, a, b, h in ((1.4, 21, 17, 26, 3.4), (4, 25, 6, 5, 3.9)): o = [(x, y), (x+a, y), (x+a, y+b), (x, y+b)]; loop(s, o, t-.4, t+h-1, 'cobrick', dens=.4); mansard_roof(s, o, t+h-1)
    skirt(s, [(0, ND), (0, 0), (NL, 0)], mat='granite')


def main155(s):
    """155 East Main: two storeys of the same limestone with a slate roof behind a balustrade."""
    L, D, B = 14.1, 46., 6.5; m = Wall(s, (0, 0, 0), (1, 0, 0), 20.5); k = K; H = 11.0
    m.face(0, L, 5.75, B-.35, 0, 'lime', **k); m.extrude(0, L, [(0, B-.4), (.1, B-.36), (.1, B-.2), (.32, B-.08), (.34, B+.05), (0, B+.09)], 'terra', 0, 0, **k); m.face(0, L, 3.35, 5.75, -.12, 'cream', dens=.1); m.box(0, .35, 0, 5.75, -.5, 0, 'lime', 'flr', **k); m.box(L-.9, L, 0, 5.75, -.5, 0, 'lime', 'flr', **k); m.flat(0, L, 5.75, -.12, 0, 'lime', False, **k)
    m.sign('hilton', 3.2, 4.55, -.1, 4.6, .95); m.sign('drifters', 12.05, 4.55, -.1, 1.8, .42)
    m.box(6.2, 7.1, 0, 3.35, -.5, -.1, 'cream', 'flr', **k); m.box(9.7, 10.9, 4.3, 5.0, -.12, -.05, 'steel', 'flrtb', **k); [m.box(9.75, 10.85, 4.36+j*.09, 4.39+j*.09, -.05, -.01, 'dark', 'ftb', dens=.15) for j in range(7)]
    for a, b, n in ((.35, 6.2, 5), (7.1, L-.9, 5)): e = (b-a)/n; m.box(a, b, 0, .4, -.5, -.18, 'cream', 'ft', **k); [fixed(m, a+i*e, a+(i+1)*e, .4 if not (a > 6 and i == 0) else .03, 3.35, -.25, 'black', (a-2, .1), 2) for i in range(n)]
    for a, b in ((.75, 6.5), (7.35, 13.1)):
        e = (b-a)/3; ops = [(a+i*e+.17, a+(i+1)*e-.17, B+.12, B+2.95) for i in range(3)]; openings(m, a, b, B, H, ops, 'lime', dens=.07)
        for x0, x1, lo, hi in ops: reveal(m, x0, x1, lo, hi, .45, 'lime'); hotel_window(m, x0, x1, lo, hi, -.32, 1)
        for i in range(4): u = a+i*e; m.box(max(a, u-.15), min(b, u+.15), B+.1, B+3.0, 0, .07, 'terra', 'flr', **k); m.box(max(a, u-.2), min(b, u+.2), B+2.8, B+3.02, 0, .13, 'terra', 'flrtb', **k)
        for y0, y1, x0, x1 in ((B+3.3, B+3.38, a+.05, b-.05), (B+4.02, B+4.1, a+.05, b-.05), (B+3.3, B+4.1, a+.05, a+.13), (B+3.3, B+4.1, b-.13, b-.05)): m.box(x0, x1, y0, y1, 0, .05, 'terra', 'flrtb', **k)
        c = (a+b)/2; lathe_dir(s, m.pt(c, B+3.7, .05), m.n, .26, .09, 14); ring(m, c, B+3.7, .28, .38, .14, 0, 'terra', n=14); railing(m, a+.05, b-.05, B+.05)
    for a, b in ((0, .75), (6.5, 7.35), (13.1, L)): m.face(a, b, B, H, 0, 'lime', **k); m.box(a+.12, b-.12, B+.1, H-.2, 0, .08, 'lime', 'flrt', **k)
    dentils(m, 0, L, H+.02, H+.2, .16, 'terra', .26); m.extrude(0, L, [(0, H), (0, H+.22), (.2, H+.24), (.34, H+.36), (.38, H+.5), (-.3, H+.54)], 'terra', 0, 0, **k); balustrade(m, 0, L, H+.52, [(.35, .35), (6.9, .45), (L-.4, .4)], h=.95)
    m.box(0, L, H+.4, H+.6, -.9, -.3, 'roof', 't', **k); q = Wall(s, (0, .9, 0), (1, 0, 0), 0); n = 14
    for i in range(n): z0 = H+.5+i*.21; d0 = -i*.21*.9; q.extrude(0, L, [(d0, z0), (d0+.012, z0), (d0+.012-.19, z0+.212)], 'slate', dens=.15, seg=3.)
    t = H+.5+n*.21; y = .9+n*.21*.9; s.quad([(0, y, t), (L, y, t), (L, D, t), (0, D, t)], 'roof', dens=.5)
    for a, b in (((L, 0), (L, D)), ((L, D), (0, D)), ((0, D), (0, 0))): a, b = np.array(a, float), np.array(b, float); Wall(s, (*a, 0), (*(b-a), 0)).face(0, float(np.linalg.norm(b-a)), 0, t-2.9, 0, 'crbrick', dens=.3)
    for x, r in ((0, False), (L, True)): h = [(x, .4, H), (x, D, H), (x, D, t), (x, y, t)]; s.quad(h if r else h[::-1], 'crbrick', dens=.3)
    Wall(s, (L, D, 0), (-1, 0, 0)).face(0, L, H-1, t, 0, 'crbrick', dens=.3); skirt(s, [(0, 0), (L, 0)], mat='granite')


if __name__ == '__main__':
    for f in (harpers, alliance, national, main155):
        q = sc.Scene(); f(q); P, N, T, UV, M, X, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
