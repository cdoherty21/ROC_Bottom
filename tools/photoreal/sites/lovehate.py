"""47, 51 and 55 State Street: three narrow old shopfronts in a row, on one mapped outline. Black two-storey Love Hate Tattoo, grey brick 51, and the white
four-storey 55 with its round top.

The fronts follow one listing photograph taken from above across the street (looked at only); widths come from the outline, the listing's 18 ft for number 55 and the
LiDAR roofs. Four real murals are left out on purpose, they are other artists' work: the tattoo shop's eagle, the guitar player and the round one on the south walls,
and the John Lewis portrait on the north wall of 55. Those walls are plain here. Backs and sides are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, glass
from downtown import K
from towers import edge
from deco import prism
from fitzhugh import flat_roof
from village import frame_of, walk, cut, sash, pane, door, up

P0, P1 = (-1407.015, 435.508), (-1415.359, 447.953); BASE = 1.8; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE); F = G(7, -.6)+.02; z = lambda v: F+v
BK, KB, GD, RD, GB, DG, WH, RB, CR, GN, SB, BR = ('lovehate_'+n for n in ('black', 'blackbrick', 'gold', 'red', 'grey', 'darkgrey', 'white', 'redbrown', 'cream', 'green', 'sideblack', 'brick'))
A, B, L = 4.72, 9.5, 14.98; DP = 19.6; Y = 43.5; H1, H2, H3, HR = z(8.5), z(13.5), z(16.4), z(8.4)


def dome(w, c, hw, lo, h, out, mat):
    """Round-fronted canvas awning."""
    n, m = 10, 4; P = lambda t, v, k=1.: w.pt(c-k*hw*math.cos(t)*math.cos(v), lo+k*h*math.sin(v), k*out*math.sin(t)*math.cos(v))
    for i in range(n):
        t0, t1 = math.pi*i/n, math.pi*(i+1)/n
        for j in range(m): v0, v1 = math.pi/2*j/m, math.pi/2*(j+1)/m; q = [P(t0, v0), P(t1, v0), P(t1, v1), P(t0, v1)]; w.s.quad(q, mat, dens=.12); w.s.quad([P(t0, v1, .96), P(t1, v1, .96), P(t1, v0, .96), P(t0, v0, .96)], mat, dens=.2)
        q = [P(t0, 0)-w.z*.22, P(t1, 0)-w.z*.22, P(t1, 0), P(t0, 0)]; w.s.quad(q, mat, dens=.12); w.s.quad([P(t0, 0, .96), P(t1, 0, .96), P(t1, 0, .96)-w.z*.22, P(t0, 0, .96)-w.z*.22], mat, dens=.2)


def key(w, a, b, lo, hi, d, mat):
    """Greek key border."""
    n = round((b-a)/(hi-lo)/1.05); p = (b-a)/n; h = hi-lo; t = h*.13; o = dict(dens=.25)
    w.box(a, b, lo-.07, lo-.03, d-.02, d, mat, 'f', **o); w.box(a, b, hi+.03, hi+.07, d-.02, d, mat, 'f', **o)
    for i in range(n):
        x = a+i*p; g = p*.92
        for l, r, q, v in ((0, t, 0, h), (0, g, h-t, h), (g-t, g, h*.25, h), (.3*g, g, h*.25, h*.25+t), (.3*g, .3*g+t, h*.25, h*.62), (.3*g, .68*g, h*.62-t, h*.62), (0, p, 0, t)): w.face(x+l, x+r, lo+q, lo+v, d, mat, **o)


def tattoo(s, w):
    a, b = 0., A; ops = [(.75, 1.75, F, z(2.75)), (2.05, 3.15, F, z(2.8)), (3.45, 4.45, z(.95), z(2.75)), (.55, 4.2, z(3.85), z(6.55))]
    cut(w, a, b, 0, H1, ops, KB, .35, 0, BK); w.box(a, b, z(3.05), z(3.3), 0, .16, BK, 'flrtb', **K); w.box(.4, 4.35, z(3.55), z(3.85), 0, .12, BK, 'flrtb', **K)
    door(w, .75, 1.75, F, z(2.35), BK, -.25, .35); pane(w, .75, 1.75, z(2.35), z(2.75), BK, -.25, lit=False); door(w, 2.05, 3.15, F, z(2.3), BK, -.25, .3); pane(w, 2.05, 3.15, z(2.3), z(2.8), BK, -.25, lit=False); pane(w, 3.45, 4.45, z(.95), z(2.75), BK, -.2, lit=True)
    for u in (1.9, 3.18): w.box(u-.02, u+.2, F, z(2.8), 0, .16, RD, 'flr', **K); w.box(u-.05, u+.23, F, z(.3), 0, .2, RD, 'flrt', **K); w.box(u-.05, u+.23, z(2.62), z(2.8), 0, .2, RD, 'flrtb', **K)
    w.box(1.8, 3.48, z(2.8), z(3.08), 0, .22, RD, 'flrtb', **K); w.extrude(1.8, 3.48, [(.22, z(3.08)), (.42, z(3.2)), (.42, z(3.28)), (0, z(3.32))], RD, 0, 0, **K); [w.side(u, z(3.08), z(3.3), 0, .4, RD, f, **K) for u, f in ((1.8, False), (3.48, True))]
    dome(w, 1.25, .62, z(2.5), .75, .85, BK); dome(w, 3.98, .6, z(2.5), .6, .7, BK); w.sign('name', 1.25, z(2.39), .86, .95, .2)
    n = 3                                                                            # three tall lights under a flat curve
    for i in range(n): l = .55+3.65*i/n; r = l+3.65/n; sc.sash(w, l, r, z(3.85), z(6.55), -.25, (l-1, z(3.3)), False, 0., False, .09, BK, 0)
    for i in range(8):
        u0, u1 = .55+3.65*i/8, .55+3.65*(i+1)/8; f = lambda u: z(6.55)-.42*(abs(u-2.375)/1.825)**2.2; w.s.quad([w.pt(u0, f(u0), -.08), w.pt(u1, f(u1), -.08), w.pt(u1, z(6.56), -.08), w.pt(u0, z(6.56), -.08)], BK, dens=.15)
    for u in (.12, A-.42): w.box(u, u+.3, z(3.3), z(7.6), 0, .09, BK, 'flrtb', **K)
    key(w, .75, A-.75, z(7.02), z(7.5), .012, WH); w.extrude(a, b, [(0, z(7.62)), (.12, z(7.7)), (.14, z(7.86)), (.34, z(8.02)), (.38, z(8.16)), (0, z(8.2))], BK, 0, 0, **K); w.side(a, z(7.62), z(8.2), 0, .3, BK, False, **K); w.box(a, b, H1-.02, H1+.12, -.35, .07, GN, 'flrtb', **K)


def grey(s, w):
    a, b = A, B; m = z(6.0); X = [a+.98, (a+b)/2, b-.98]; ups = [(x-.42, x+.42, lo, hi) for lo, hi in ((z(6.55), z(8.55)), (z(9.75), z(11.8))) for x in X]
    low = [(a+.3, a+1.2, F, z(2.65)), (a+1.45, b-.3, F, z(2.75)), (a+.95, b-.45, z(3.1), z(4.85))]
    cut(w, a, b, 0, m, low, DG, .25, 0); cut(w, a, b, m, H2, ups, GB, .16, 0)
    for l, r, lo, hi in ups: sash(w, (l+r)/2, .42, lo, hi, WH, 0, .16, 0); w.box(l-.12, r+.12, hi, hi+.27, 0, .06, WH, 'flrtb', **K); w.box(l-.12, r+.12, lo-.17, lo, 0, .09, WH, 'flrtb', **K)
    pane(w, *low[2], BK, -.15, .07, 3, 0, False)
    l, r, lo, hi = low[0]; w.box(l, r, lo, hi, -.25, -.16, BK, 'f', **K)            # black door with a gilded lattice
    for i in range(5):
        for j in range(11): u, y = l+.13+(r-l-.26)*i/4, lo+.25+(hi-lo-.5)*j/10; k = .062; s.quad([w.pt(u, y-k, -.155), w.pt(u+k, y, -.155), w.pt(u, y+k, -.155), w.pt(u-k, y, -.155)], GD, dens=.3)
    l, r, lo, hi = low[1]; e = l+1.15; back = -1.2; w.side(l, lo, hi, back, -.25, DG, True, **K); w.flat(l, e, hi, back, -.25, DG, False, **K); w.flat(l, e, lo+.01, back, 0, DG, True, **K); door(w, l+.1, l+1.02, lo, hi-.45, BK, back+.06, .25); w.box(l, l+.1, lo, hi, back-.02, back+.05, BK, 'fr', **K); w.box(l+1.02, e, lo, hi, back-.02, back+.05, BK, 'fl', **K); w.box(l+.1, l+1.02, hi-.45, hi, back-.02, back+.05, BK, 'fb', **K)
    k = lo+.55; w.box(e, r, lo, k, -.4, -.06, DG, 'flt', **K); pane(w, e, r, k, hi, GD, -.1, .07, 2, lit=True); sc.sash(_side(s, w, e, back), 0, 1.05, k, hi, 0, (-1, lo), False, 0., False, .06, GD, 2); _side(s, w, e, back).face(0, 1.05, lo, k, 0, DG, **K)
    w.sign('n51', l+.57, hi-.22, back+.056, .4, .2)
    w.box(a, b, z(5.95), z(6.03), 0, .05, DG, 'ftb', **K); w.box(a, b, z(12.95), H2, 0, .2, GD, 'flrtb', **K); w.box(a, b, H2, H2+.12, -.3, .3, GD, 'flrtb', **K); n = 17
    for i in range(n): u = a+.14+(b-a-.28)*i/(n-1); w.box(u-.065, u+.065, z(12.45), z(12.95), 0, .16, GD, 'flrtb', **K)


def _side(s, w, u, back): return Wall(s, w.pt(u, 0, back), w.n)      # the show window's own side, facing the doorway


def white(s, w):
    a, b = B, L; c = (a+b)/2; X = [a+1.12, c, b-1.12]; r_ = .42; sp = z(12.9)
    cut(w, a, b, 0, z(3.95), [(a+.35, b-.35, F, z(2.85))], BR, .3, 0); w.sign('number', c, z(17.0), .17, .95, .55)
    e = -.7; l, r = a+.35, b-.35; w.side(l, F, z(2.85), e, -.3, BR, True, **K); w.side(r, F, z(2.85), e, -.3, BR, False, **K); w.flat(l, r, z(2.85), e, -.3, BR, False, **K); w.flat(l, r, F+.01, e, 0, 'concrete', True, **K)
    pane(w, l, r-1.25, z(.5), z(2.35), BK, e+.1, .08, 3, lit=True); w.box(l, r-1.25, F, z(.5), e-.1, e+.1, BR, 'ft', **K); w.box(l, r, z(2.35), z(2.85), e-.1, e+.1, BK, 'fb', **K); door(w, r-1.12, r-.12, F, z(2.35), BK, e+.1, .15); w.box(r-1.25, r-1.12, F, z(2.35), e, e+.12, BK, 'flr', **K); w.box(r-.12, r, F, z(2.35), e, e+.12, BK, 'fl', **K); w.sign('mission', c-.55, z(2.6), e+.12, 2.9, .34)
    n = 24
    for i in range(n): u = a+.12+(b-a-.24)*i/(n-1); w.box(u-.055, u+.055, z(3.3), z(3.62), 0, .07, RB, 'flrb', dens=.15)
    w.box(a, b, z(3.62), z(3.86), 0, .1, RB, 'flrtb', **K); w.box(a, b, z(3.95), z(4.12), 0, .08, WH, 'flrtb', **K)
    cut(w, a, b, z(3.95), z(6.0), [(a+.35, b-.35, z(4.15), z(5.65))], WH, .18, 0); pane(w, a+.35, b-.35, z(4.15), z(5.65), BK, -.1, .07, 4, 0, False)
    w.extrude(a, b, [(0, z(5.95)), (.1, z(6.05)), (.12, z(6.25)), (.27, z(6.38)), (.3, z(6.5)), (0, z(6.56))], BK, 0, 0, **K); [w.side(u, z(5.95), z(6.54), 0, .27, BK, f, **K) for u, f in ((a, False), (b, True))]
    W3 = [(x-r_, x+r_, z(7.65), z(10.0)) for x in X]; cut(w, a, b, z(6.5), z(11.3), W3, WH, .16, 0)
    for q in W3: sash(w, (q[0]+q[1])/2, r_, q[2], q[3], BK, 0, .16, 0); w.box(q[0]-.1, q[1]+.1, q[3], q[3]+.22, 0, .1, BK, 'flrtb', **K); w.box(q[0]-.08, q[1]+.08, q[2]-.12, q[2], 0, .09, BK, 'flrtb', **K)
    w.box(a, b, z(10.62), z(11.12), 0, .06, RB, 'flrtb', **K); w.box(a, b, z(11.12), z(11.3), 0, .14, BK, 'flrtb', **K); n = 26
    for i in range(n): u = a+.12+(b-a-.24)*i/(n-1); w.box(u-.05, u+.05, z(10.4), z(10.62), 0, .06, RB, 'flrb', dens=.15); w.box(u-.05, u+.05, z(14.15), z(14.4), 0, .06, RB, 'flrb', dens=.15)
    # round-headed windows on the top floor
    lo = z(11.45); hi = sp+r_; XX = [a]+[v for x in X for v in (x-r_, x+r_)]+[b]
    for i in range(0, len(XX), 2): w.face(XX[i], XX[i+1], z(11.3), H3-.1, 0, WH, **K)
    for x in X:
        w.face(x-r_, x+r_, z(11.3), lo, 0, WH, **K); w.face(x-r_, x+r_, hi, H3-.1, 0, WH, **K); m = 12; p = lambda t: (x-r_*math.cos(t), sp+r_*math.sin(t))
        for i in range(m):
            t0, t1 = math.pi*i/m, math.pi*(i+1)/m; (u0, y0), (u1, y1) = p(t0), p(t1); s.quad([w.pt(u0, y0, 0), w.pt(u1, y1, 0), w.pt(u1, hi, 0), w.pt(u0, hi, 0)], WH, uv=[(u0, y0), (u1, y1), (u1, hi), (u0, hi)], **K); s.quad([w.pt(u0, y0, -.2), w.pt(u1, y1, -.2), w.pt(u1, y1, 0), w.pt(u0, y0, 0)], WH, dens=.12)
        w.side(x-r_, lo, sp, -.2, 0, WH, True, **K); w.side(x+r_, lo, sp, -.2, 0, WH, False, **K); w.flat(x-r_, x+r_, lo, -.2, .08, BK, True, **K); w.box(x-r_-.08, x+r_+.08, lo-.12, lo, 0, .09, BK, 'flrtb', **K); sc.ring(w, x, sp, r_+.06, r_+.24, .07, 0, WH, 0, math.pi, 14); [w.box(x+g*(r_+.15)-.09, x+g*(r_+.15)+.09, lo, sp, 0, .07, WH, 'flr', **K) for g in (-1, 1)]
        sc.glass(w, x-r_, x+r_, lo, hi, -.19, 0, (x-1.4, lo-.8), .2, False); y = (lo+hi)/2; w.box(x-r_, x+r_, y-.04, y+.04, -.18, -.12, BK, 'ftb', dens=.15); [w.box(q0, q1, lo, sp, -.18, -.12, BK, 'flr', dens=.15) for q0, q1 in ((x-r_, x-r_+.06), (x+r_-.06, x+r_))]; w.box(x-r_, x+r_, lo, lo+.08, -.18, -.12, BK, 'ft', dens=.15); sc.ring(w, x, sp, r_-.06, r_, -.12, -.18, BK, 0, math.pi, 12)
    for u in (a+.02, a+1.86, b-2.26, b-.42): (u < a+.1 or u > b-.5) and w.box(u, u+.4, z(6.56), z(14.1), 0, .08, WH, 'flrt', **K)
    for u in ((X[0]+X[1])/2, (X[1]+X[2])/2): w.box(u-.17, u+.17, z(6.56), z(10.4), 0, .08, WH, 'flrt', **K); w.box(u-.17, u+.17, z(11.3), z(14.1), 0, .08, WH, 'flrt', **K)
    w.box(a, b, z(14.4), z(14.95), 0, .1, RB, 'flrtb', **K); w.extrude(a, b, [(.1, z(14.95)), (.2, z(15.02)), (.22, z(15.15)), (.42, z(15.3)), (.45, z(15.45)), (0, z(15.52))], BK, 0, 0, **K); [w.side(u, z(14.95), z(15.5), 0, .42, BK, f, **K) for u, f in ((a, False), (b, True))]
    w.box(a, b, H3-.1, H3, -.35, .1, WH, 'flrtb', **K); [w.box(u, u+.45, z(15.5), H3+.12, -.35, .12, WH, 'flrtb', **K) for u in (a, b-.45)]
    r0 = 1.05; cz = z(16.55); m = 18                                                 # the round top with the number
    w.box(c-r0, c+r0, z(15.5), cz, -.3, .14, WH, 'flr', **K); sc.disc(w, c, cz, r0, .14, WH, half=True, n=m); sc.ring(w, c, cz, r0-.02, r0+.2, .26, -.3, BK, 0, math.pi, m); bkw = Wall(s, w.pt(L, 0, -.3), -w.u); sc.disc(bkw, L-c, cz, r0, 0, WH, half=True, n=m); bkw.face(L-c-r0, L-c+r0, z(15.9), cz, 0, WH, **K); sc.ring(bkw, L-c, cz, r0-.02, r0+.2, .0, -.02, BK, 0, math.pi, m)


def build(s):
    w = edge(s, (0, 0), (L, 0), 0); tattoo(s, w); grey(s, w); white(s, w)
    side = lambda x, y0, y1, lo, hi, right, mat, sd: (lambda v: v.face(0, abs(y1-y0), lo, hi, 0, mat, **K))(edge(s, (x, y0), (x, y1), sd) if right else edge(s, (x, y1), (x, y0), sd))
    side(0, 0, Y, 0, H1, False, KB, 10); side(A, 0, DP, HR-.3, H2, False, SB, 20); side(B, 0, DP, H2-.8, H3-.1, False, SB, 30); side(L, 0, DP, 0, H3-.1, True, SB, 40); side(L, DP, Y, 0, HR+.3, True, BR, 45); side(B, 0, DP, H2-.8, H2, True, SB, 50)
    [flat_roof(s, [(p, .3), (q, .3), (q, y), (p, y)], h) for p, q, y, h in ((0, A, DP, H1-.35), (A, B, DP, H2-.35), (B, L, DP, H3-.45), (0, L, Y, HR-.05))]
    for p, q, h, wm in ((A, B, H2, GB), (B, L, H3-.1, BR)):                          # backs above the rear wing
        v = edge(s, (q, DP), (p, DP), 60); l = q-p; ops = [(u-.45, u+.45, y, y+1.7) for u in (l*.3, l*.7) for y in (z(9.6), z(12.4)) if y+1.9 < h]; cut(v, 0, l, HR-.3, h, ops, BR, .18); [sash(v, (o[0]+o[1])/2, .45, o[2], o[3], BK, 0, .18, 0) for o in ops]; v.box(0, l, h, h+.1, -.3, .05, 'steel', 'flrtb', **K)
    for x, h, y1 in ((A+.0, H2, DP), (B, H3-.1, DP), (L-.3, H3-.1, DP)): prism(s, [(x, .3), (x+.3, .3), (x+.3, y1), (x, y1)], h, h+.1, 'steel', .2, 'steel')
    for x, h, y1, g in ((.0, H1, DP, 1), (A, H2, DP, 1), (B, H2, DP, -1), (B, H3-.1, DP, 1), (L-.3, H3-.1, DP, -1), (0, HR+.3, Y, 1), (L, HR+.3, Y, -1)):      # inner faces of the low roof walls
        y0 = DP if y1 == Y else .3; v = edge(s, (x, y0), (x, y1), 90) if g > 0 else edge(s, (x, y1), (x, y0), 90); v.face(0, y1-y0, h-.5, h, .02, 'steel', **K)
    v = edge(s, (L, Y), (0, Y), 70); ops = [(u-.5, u+.5, y, y+1.7) for u in (1.6, 3.6, 6.4, 8.4, 11.2, 13.4) for y in (z(4.6),)]+[(u-.55, u+.55, F, z(2.2)) for u in (2.6, 7.4, 12.3)]; cut(v, 0, L, 0, HR+.3, ops, BR, .2)
    for o in ops: door(v, *o, BK, -.12, .9) if o[2] < z(1) else sash(v, (o[0]+o[1])/2, .5, o[2], o[3], BK, 0, .2, 0, sill='stucco')
    for x, y, d in ((1.2, 3.2, 1.), (3.1, 4.6, .9)): prism(s, [(x, y), (x+d, y), (x+d, y+d), (x, y+d)], H1-.2, H1+.75, 'panel', .2, 'black')
    for x, y in ((7, 8), (12, 10)): prism(s, [(x, y), (x+1.6, y), (x+1.6, y+1.1), (x, y+1.1)], (H2 if x < B else H3)-.4, (H2 if x < B else H3)+.7, 'panel', .2, 'steel')
    for x, y in ((6.2, 27), (11.5, 33)): prism(s, [(x, y), (x+1.8, y), (x+1.8, y+1.4), (x, y+1.4)], HR-.05, HR+1.1, 'panel', .2, 'steel')


PAVE = 1
TINT = {BK: '1f2024', KB: '26272b', GD: 'a8822f', RD: '7d1f2a', GB: '8b8d93', DG: '55535a', WH: 'd4d2ca', RB: '7a3a2e', CR: 'cbc4ae', GN: '4c9465', SB: '232327', BR: '8f5a46'}
PAINT = {KB: ('common', .16, .7, .45), GB: ('common', 3.1, .85, .7), DG: ('common', .72, .85, .7), SB: ('common', .14, .8, .7), BR: ('common', 1.0, .9, .7)}
ROUGH = {BK: .8, GD: .5, RD: .45}
SITE = dict(id='osm-way-136719308', name='47 to 55 State Street', origin=P0, deg=DEG, base=BASE, build=build, seed=1900, solids=[(H1, [(0, 0), (A, 0), (A, Y), (0, Y)]), (H2, [(A, 0), (B, 0), (B, DP), (A, DP)]), (H3, [(B, 0), (L, 0), (L, DP), (B, DP)]), (HR, [(A, DP), (L, DP), (L, Y), (A, Y)])])
