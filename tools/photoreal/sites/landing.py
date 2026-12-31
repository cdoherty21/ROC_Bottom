"""Fairport Village Landing, 50 South Main Street, Fairport: shops, offices and the public library, 1977, renewed 2018-2020.

Main Street front, car-park side, mall entrance and the park corner follow the plaza's own photographs, the builder's photographs and two aerials (looked at only).
The west block (behind the mall), the south wall and the north wall by the canal are estimates. Eave and ridge heights are measured off the photographs.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up, flat_roof
from village import frame_of, walk, clap, cut, pane, door, awning, framed, wgable, gfront, vent, dormer, skirt, Wall_at

P0, P1 = (12346.97, -6191.232), (12348.066, -6158.108); BASE = -8.; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
SD, SL, WH, BR, RF, NV, RD, BK, WR, TN, CO, GR, FL = ('landing_'+n for n in ('siding', 'line', 'white', 'brick', 'roof', 'navy', 'red', 'black', 'rust', 'tan', 'stone', 'plant', 'flat'))
GM, GP, GN = 3.6, 6.2, 2.7; EV, RG = 12.5, 14.9                                         # ground on Main Street, in the car park, by the canal; eaves and ridge
C, D, E, F = (33.13, 5.27), (57.24, 5.27), (71.91, 20.76), (71.93, 39.27)


def shop(w, a, b, z0, z1, d=0., n=2, dr=None, base=.45):
    """Black-framed shopfront on a low brick wall; dr = (left, right) of a glass door."""
    X = [a, *(dr or ()), b]
    for i in range(0, len(X), 2):
        l, r = X[i], X[i+1]
        if r-l < .3: continue
        w.box(l, r, z0, z0+base, d-.25, d, BR, 'f', **Q); w.box(l, r, z0+base, z0+base+.1, d-.2, d+.07, CO, 'ftb', **K); k = max(1, round((r-l)/1.15)); pane(w, l, r, z0+base+.1, z1-.65, BK, d-.1, .05, k, 2, None); pane(w, l, r, z1-.65, z1, BK, d-.1, .05, k, 2, None)
    if dr: k = max(1, round((dr[1]-dr[0])/1.05)); pane(w, *dr, z0+.05, z1-.65, BK, d-.1, .09, k, 2, True); pane(w, *dr, z1-.65, z1, BK, d-.1, .05, k, 2, None); [w.box(dr[0]+(dr[1]-dr[0])*(i+.5)/k+.3, dr[0]+(dr[1]-dr[0])*(i+.5)/k+.34, z0+.9, z0+1.25, d-.08, d-.02, 'steel', 'flr', dens=.2) for i in range(k)]


def post(s, w, u, d, z0, z1, h=.2):
    """White panelled column."""
    c = w.pt(u, 0, d); f = lambda k: [tuple(w.pt(u+a*k, 0, d+b*k)[:2]) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    for a, b, k in ((z0, z1, h), (z0, z0+.32, h+.05), (z1-.42, z1, h+.06)): prism(s, f(k), a, b, WH, .1, WH)


def lamp(w, u, z, d):
    w.box(u-.09, u+.09, z-.02, z+.03, d, d+.3, BK, 'flrtb', **K); w.box(u-.07, u+.07, z-.36, z-.04, d+.08, d+.24, 'glass', 'flr', extra=(200, 0, 0, 0), dens=.2) if 0 else w.box(u-.07, u+.07, z-.36, z-.04, d+.08, d+.24, 'landing_glow', 'flrb', **K)


def wall2(w, L, z0, zs, z1, lows=(), highs=(), low=BR):
    """Straight wall: brick below, band, shingles above."""
    cut(w, 0, L, z0, zs, [o[:4] for o in lows], low, .12); [framed(w, *o[:4], WH, o[4], -.02) for o in lows]; w.box(0, L, zs, zs+.24, 0, .06, WH, 'flrtb', **K); clap(w, 0, L, zs+.24, z1, SD, SL, [o[:4] for o in highs], 0, .2); [framed(w, *o[:4], WH, o[4]) for o in highs]


def balcony(s, w, a, b, z, out=1.2):
    w.box(a, b, z-.25, z, 0, out, WH, 'flrtb', **K); [w.box(u-.06, u+.06, z-.95, z-.25, 0, .5, WH, 'flrb', **K) for u in (a+.3, b-.3)]
    for p, q in (((a, out-.05), (b, out-.05)), ((a+.04, 0), (a+.04, out)), ((b-.04, 0), (b-.04, out))):
        P = [w.pt(u, 0, d) for u, d in (p, q)]
        for h in (.12, 1.0): tube(s, [(*P[0][:2], z+h), (*P[1][:2], z+h)], .035, WH, 5)
        n = max(2, round(math.dist(p, q)/.16)); [tube(s, [(*(P[0][:2]+(P[1][:2]-P[0][:2])*i/n), z+.12), (*(P[0][:2]+(P[1][:2]-P[0][:2])*i/n), z+1.)], .016, WH, 4) for i in range(n+1)]


def mainstreet(s):
    """South Main Street: brick gable, striped awning under the lit name band, grey gable."""
    f = edge(s, (0, 0), (33.13, 0)); a, b = 8.6, 25.4; g = GM
    # brick gable
    ops = [(2.6, 5.9, g+.3, g+1.8, 2), (2.5, 6., g+3.4, g+5.2, 2)]; ev, zr = g+7., g+10.9; cut(f, 0, a, 0, ev, [o[:4] for o in ops], BR, .15); c = a/2; w3 = (c-.55, c+.55, g+7.8, g+9.3); k = lambda y: c*(y-ev)/(zr-ev); Z = np.linspace(ev, zr, 13)
    for y0, y1 in zip(Z, Z[1:]):
        for l0, l1, r0, r1 in ([(k(y0), k(y1), c-.62, c-.62), (c+.62, c+.62, a-k(y0), a-k(y1))] if y0 < w3[3] and y1 > w3[2] and k(y1) < c-.62 else [(k(y0), k(y1), a-k(y0), a-k(y1))]): s.quad([f.pt(l0, y0, 0), f.pt(r0, y0, 0), f.pt(r1, y1, 0), f.pt(l1, y1, 0)], BR, uv=[(l0, y0), (r0, y0), (r1, y1), (l1, y1)], **Q)
    f.face(c-.62, c+.62, ev, zr-.75, -.35, WH, **K); [framed(f, *o[:4], WH, o[4], -.04, 0, .16) for o in ops]; framed(f, *w3, WH, 1, 0, 0, .16); wgable(f, 0, a, 0, -7, ev, zr, RF, WH, .3); n = edge(s, (a, 0), (a, 3.7)); n.face(0, 3.7, 0, ev, 0, BR, **Q)
    # recessed shopfronts behind the columns
    w = edge(s, (a, 3.7), (b, 3.7), 9); L = b-a; e = L/4
    for i in range(4): shop(w, i*e, (i+1)*e, g+.05, g+2.5, 0, 3, (i*e+(.5 if i % 2 == 0 else 2.6), i*e+(1.5 if i % 2 == 0 else 3.6)))
    w.face(0, L, 0, g+.05, 0, BR, **Q); w.box(0, L, g+2.5, g+2.95, -.1, .03, WH, 'fb', **K); [w.box(u-.05, u+.05, g+2.55, g+2.9, .03, .06, TN, 'f', **K) for u in np.arange(.8, L, 1.4)]
    q = [(a, 0), (b, 0), (b, 3.7), (a, 3.7)]; flat_roof(s, q, g+.06, 'concrete'); f.face(a, b, 0, g+.06, 0, CO, **K); s.quad([(b, 1.2, g+2.93), (a, 1.2, g+2.93), (a, 3.7, g+2.93), (b, 3.7, g+2.93)], WH, dens=.15); X = Wall_at(f, -1.3)
    [post(s, f, u, -1.55, g, g+2.75) for u in (a+.25, a+e, a+2*e, a+3*e, b-.25)]; [lamp(f, a+i*e, g+2.2, -1.34) for i in (1, 2, 3)]; X.box(a, b, g+2.7, g+3.05, -.5, .06, WH, 'fb', **K); edge(s, (b, 1.8), (a, 1.8)).face(0, L, g+2.7, g+3., 0, WH, **K)
    awning(X, a, b, g+3.0, g+4.5, 1.9, (NV, WH), .24, .29); X.box(a, b, g+4.6, g+5.85, 0, .22, 'landing_band', 'ftb', **K); X.box(a, b, g+5.85, g+6., 0, .3, NV, 'fbt', **K); X.face(a, b, g+4.4, g+4.6, .01, WH, **K); X.sign('cuts', a+11.4, g+5.2, .235, 4.6, .55); X.sign('name', a+6.2, g+6.75, .06, 8.4, .8)
    us = [a+(i+.5)*L/6 for i in range(6)]; hi = [(u-.42, u+.42, g+7.5, g+8.85) for u in us]; clap(X, a, b, g+6., EV-.1, SD, SL, hi, 0, .2); [framed(X, *o, WH, 1, 0, 0, .1) for o in hi]; [dormer(s, X, u, EV-.05, .42, .42, 2.8, SD, WH, RF, -.1, .42) for u in us]
    # grey gable
    zs = g+2.9; h1 = b+(33.13-b)/2; gfront(f, b, 33.13, 0, zs, g+6.6, g+10.3, [(h1-2.6, h1-1.0, g+.75, g+2.5, 1), (h1-.85, h1+.85, g+.75, g+2.5, 1), (h1+1.0, h1+2.6, g+.75, g+2.5, 1)], [(h1-1.35, h1-.1, g+4.2, g+5.9, 1), (h1+.1, h1+1.35, g+4.2, g+5.9, 1)], BR, SD, SL, WH); vent(f, h1, g+8., .3, WH, SL); wgable(f, b, 33.13, 0, -9, g+6.6, g+10.3, RF, WH)
    [f.box(u-.09, u+.09, zs-.5, zs, 0, .32, WH, 'flrb', **K) for u in (b+.2, b+.7, h1-2.9, h1+2.9, 32.4, 32.9)]; v = edge(s, (33.13, 0), C); wall2(v, 5.27, 0, zs, g+6.6); u = edge(s, (b, 3.7), (b, 0)); wall2(u, 3.7, 0, zs, g+6.6)
    # kerb wall with railing
    for x0, x1 in ((a+2.6, a+9.6), (a+11., 33.)):
        t = edge(s, (x0, -1.7), (x1, -1.7)); l = x1-x0; z = G((x0+x1)/2, -1.7); prism(s, box(x0, x1, -1.7, -1.4), 0, z+.3, BR, .1, CO); [tube(s, [(x0, -1.55, z+.3+h), (x1, -1.55, z+.3+h)], .025, BK, 4) for h in (.12, .95)]; [tube(s, [(x0+i*.15, -1.55, z+.3), (x0+i*.15, -1.55, z+1.25)], .011, BK, 3) for i in range(int(l/.15)+1)]


def corner(s):
    """The lower part by the park: brick link, gable end on Main Street, slanted front with the library stairs and the water wheel."""
    g = GM; w = edge(s, C, (47., 5.27), 40); L = 13.87; ops = [(3.4+i*3.6, 5.2+i*3.6, y, y+1.7, 2) for i in range(3) for y in (g+.7, g+3.9)]; wall2(w, L, 0, g+6.6, EV-.1, ops, ()); [dormer(s, w, 2.4+i*4.5, EV+.35, .5, 1.1, 4.4, SD, WH, RF, -1., .55) for i in range(3)]
    door(w, .9, 2., g, g+2.2, WH, -.05, .3); wgable(w, .4, 2.5, 1.1, 0, g+2.7, g+3.5, RF, WH, .12); [post(s, w, u, 1., g, g+2.6, .09) for u in (.6, 2.3)]
    f = edge(s, (47., 5.27), D, 60); l = 10.24; c = l/2; zs = g+2.9; gfront(f, 0, l, 0, zs, g+7.6, g+11., [(1., 3.2, g+.7, g+2.4, 2), (4., 6.2, g+.7, g+2.4, 2), (7., 9.2, g+.7, g+2.4, 2)], [(1.4, 3., g+4.1, g+5.7, 2), (4.1, 6.1, g+3.6, g+5.7, 2), (7.2, 8.8, g+4.1, g+5.7, 2), (4.2, 6., g+7., g+8.9, 2), (1.9, 3., g+7., g+8.3, 1), (7.2, 8.3, g+7., g+8.3, 1)], BR, SD, SL, WH); vent(f, c, g+10., .26, WH, SL); wgable(f, 0, l, 0, -9, g+7.6, g+11., RF, WH); balcony(s, f, 3.6, 6.6, g+6.7)
    # slanted front
    w = edge(s, D, E, 80); L = 21.33; g = 3.0; zs = g+3.; a, b = 7.4, 14.2; uw = 15.9
    lows = [(1.2, 2.8, g+.8, g+2.5, 2), (4.2, 5.8, g+.8, g+2.5, 2)]; cut(w, 0, uw, 0, zs, [o[:4] for o in lows], BR, .12); [framed(w, *o[:4], WH, 2, -.02) for o in lows]; w.box(0, L, zs, zs+.24, -.1, .06, WH, 'flrtb', **K); ups = [(1.2, 2.8, g+4.2, g+5.8, 2), (4.2, 5.8, g+4.2, g+5.8, 2), (16.4, 17.6, g+4.4, g+5.8, 1)]; clap(w, 0, L, zs+.24, EV-.1, SD, SL, [o[:4] for o in ups], 0, .2); [framed(w, *o[:4], WH, o[4]) for o in ups]; [dormer(s, w, u, EV+.35, .5, 1.1, 4.4, SD, WH, RF, -1., .55) for u in (2., 5., 16.2, 19.)]
    X = Wall_at(w, .6); ev, zr = g+8.1, g+11.4; c = (a+b)/2; ops = [(a+.9, a+2.2, g+3.9, g+5.6, 1), (b-2.2, b-.9, g+3.9, g+5.6, 1), (c-1., c+1., g+6.5, g+8.5, 2), (c-1.5, c+1.5, g, g+2.4, 2)]; cut(X, a, b, 0, ev, ops and [o[:4] for o in ops if o[3] < ev]+[(c-1., c+1., g+6.5, ev)], BR, .12)
    k = lambda y: (c-a)*(y-ev)/(zr-ev); Z = np.linspace(ev, zr, 9)
    for y0, y1 in zip(Z, Z[1:]): s.quad([X.pt(a+k(y0), y0, 0), X.pt(b-k(y0), y0, 0), X.pt(b-k(y1), y1, 0), X.pt(a+k(y1), y1, 0)], BR, uv=[(k(y0), y0), (b-a-k(y0), y0), (b-a-k(y1), y1), (k(y1), y1)], **Q)
    [framed(X, *o[:4], WH, o[4], -.02) for o in ops[:2]]; framed(X, c-1., c+1., g+6.5, ev-.05, WH, 2, -.02); X.side(a, 0, ev, -.6, 0, BR, False, **K); X.side(b, 0, ev, -.6, 0, BR, True, **K); wgable(X, a, b, 0, -9, ev, zr, RF, WH, .3); balcony(s, X, c-1.4, c+1.4, g+6.35); pane(X, c-1.5, c+1.5, g, g+2.4, WH, -.06, .09, 3, 2, True)
    q = [w.pt(u, 0, d)[:2] for u, d in ((c-2.2, 2.4), (c+2.2, 2.4), (c+2.2, .6), (c-2.2, .6))]; prism(s, [tuple(v) for v in q], g+2.75, g+3.05, WH, .1, WH); up(s, [(*q[0], g+3.05), (*q[1], g+3.05), (*q[2], g+3.9), (*q[3], g+3.9)], RF, dens=.12); [post(s, w, u, 2.2, g-.2, g+2.75, .13) for u in (c-2., c+2.)]; X.sign('fpl', c, g+2.9, 1.82, 3.8, .24)
    # water wheel in its recess under the overhang
    B = Wall_at(w, -2.); B.face(uw, L, 0, zs, 0, BR, **Q); B.side(uw, 0, zs, 0, 2., BR, True, **K); B.side(L, 0, zs, 0, 2., BR, False, **K); s.quad([w.pt(L, zs, -2.), w.pt(uw, zs, -2.), w.pt(uw, zs, 0), w.pt(L, zs, 0)][::-1], WH, dens=.12); s.quad([w.pt(uw, zs, -2.), w.pt(L, zs, -2.), w.pt(L, zs, 0), w.pt(uw, zs, 0)][::-1], WH, dens=.12)
    cu, cz, R = 18.7, g+1.45, 1.75
    for d in (-.35, -1.35): sc.ring(w, cu, cz, R-.32, R, d, d-.12, WR, 0, 2*math.pi, 28); [s.quad([w.pt(cu+math.cos(t)*x-math.sin(t)*y, cz+math.sin(t)*x+math.cos(t)*y, d-.02) for x, y in ((.1, -.09), (R-.3, -.09), (R-.3, .09), (.1, .09))], WR, dens=.1) for t in np.arange(8)*math.pi/4]
    for i in range(24):
        t = i*math.pi/12; e0, e1 = [(cu+r*math.cos(t), cz+r*math.sin(t)) for r in (R-.3, R)]; q = [w.pt(*e0, -.45), w.pt(*e1, -.45), w.pt(*e1, -1.35), w.pt(*e0, -1.35)]; [s.quad(v, WR, dens=.08) for v in (q, q[::-1])]
    tube(s, [w.pt(cu, cz, -1.9), w.pt(cu, cz, -.1)], .1, SL, 8)
    for g_ in (-1, 1): s.quad([w.pt(cu+g_*1.05-.12, g-.35, -.15), w.pt(cu+g_*1.05+.12, g-.35, -.15), w.pt(cu+.12, cz+.15, -.15), w.pt(cu-.12, cz+.15, -.15)], WH, dens=.12)
    w.box(cu-.8, cu+.8, g+.2, g+.36, -.2, -.14, WH, 'ftb', **K); w.box(L-.2, L, 0, zs, -.4, -.1, WH, 'flr', **K)
    # canal side and the little gabled house
    w = edge(s, E, F, 110); l = 18.51; wall2(w, l, 0, GN+3.2, EV-.1, [(u-.8, u+.8, GN+.9, GN+2.6, 2) for u in (3., 7.4, 11.8)], [(u-.7, u+.7, GN+4.4, GN+6., 2) for u in (3., 7.4, 11.8, 16.)]); [dormer(s, w, u, EV+.35, .5, 1.1, 4.4, SD, WH, RF, -1., .55) for u in (3.6, 8.6, 13.6)]
    x0, x1, y0, y1 = 71.93, 89., 39.25, 60.97; w = edge(s, (x1, y0), (x1, y1), 140); l = y1-y0; zs = GN+3.; ev, zr = GN+6.2, GN+11.4; gfront(w, 0, l, 0, zs, ev, zr, [(c-1., c+1., GN+.9, GN+2.4, 2) for c in (4., 9., 13., 18.)], [(c-.6, c+.6, z, z+1.4, 1) for z, C_ in ((GN+4., (4., 8.6, 13.2, 17.8)), (GN+7., (8.6, 13.2))) for c in C_], BR, SD, SL, WH); wgable(w, 0, l, 0, -17., ev, zr, RF, WH)
    for p, q in (((x0, y0), (x1, y0)), ((x1, y1), (75.94, y1))): v = edge(s, p, q); m = math.dist(p, q); wall2(v, m, 0, zs, ev, [(u-.7, u+.7, GN+.9, GN+2.4, 2) for u in (4., 9.)], [(u-.6, u+.6, GN+4., GN+5.4, 1) for u in (4., 9.)])


def carpark(s):
    """Car-park side: brick shops under a bracketed porch roof, Red Bird Market and The UPS Store in the end gables."""
    w = edge(s, (45.32, 17.8), (0, 17.8), 200); g = GP; L = 45.32; a, b = 10., 38.; zs = g+2.95; o = [(11., 12.7), (15.2, 21.), (23.4, 28.4), (30.4, 33.6), (34.6, 35.5)]; cut(w, a, b, 0, zs, [(l, r, g+.02, g+2.6) for l, r in o], BR, .16)
    for i, (l, r) in enumerate(o): shop(w, l, r, g+.02, g+2.6, -.06, 2, None if i == 0 else (l+1.6, r-1.6) if i in (1, 2) else (l, l+1.2) if i == 3 else (l, r)) if r-l > 1 else pane(w, l, r, g+.02, g+2.6, BK, -.1, .09, 1, 2, True)
    w.box(a, b, zs, zs+.12, 0, .05, WH, 'fb', **K); q = [w.pt(a, g+3.02, 1.95), w.pt(b, g+3.02, 1.95), w.pt(b, g+4., 0), w.pt(a, g+4., 0)]; up(s, q, RF, uv=[(0, 0), (28, 0), (28, 2.2), (0, 2.2)], dens=.08); w.box(a, b, g+2.8, g+3.04, 1.8, 1.99, WH, 'ftb', **K); s.quad([w.pt(b, g+2.85, 1.9), w.pt(a, g+2.85, 1.9), w.pt(a, g+2.95, 0), w.pt(b, g+2.95, 0)][::-1], WH, dens=.12); s.quad([w.pt(a, g+2.95, 0), w.pt(b, g+2.95, 0), w.pt(b, g+2.85, 1.9), w.pt(a, g+2.85, 1.9)][::-1], WH, dens=.12)
    for u in (13.9, 22.2, 29.4, 34.1, 36.4): tube(s, [w.pt(u, g+1.95, .06), w.pt(u, g+2.25, .75), w.pt(u, g+2.85, 1.45)], .07, WH, 6); w.box(u-.06, u+.06, g+1.8, g+2.9, 0, .1, WH, 'flrb', **K)
    us = [2.6+i*5.1 for i in range(9)]; hi = [(u-.5, u+.5, g+4.5, g+5.85) for u in us]; w.box(0, L, g+4., g+4.1, 0, .05, WH, 'ft', **K); clap(w, 0, L, g+4.1, EV-.1, SD, SL, hi, 0, .2); [framed(w, *h, WH, 1) for h in hi]
    for u0, u1, id, wd in ((0., a, 'redbird', 4.6), (b, L, 'ups', 2.6)):                      # end gables on columns
        X = Wall_at(w, 2.4); c = (u0+u1)/2; ev, zr = g+2.9, g+2.9+(u1-u0)/2*.92; gfront(X, u0, u1, 0, g+2.75, ev+.12, zr, None, [(c-.5, c+.5, ev+1.35, ev+2.6, 1)] if u1-u0 > 8 else [(c-.38, c+.38, ev+1.15, ev+2.1, 1)], BR, SD, SL, WH); wgable(X, u0, u1, 0, -5., ev+.12, zr, RF, WH, .3); s.quad([X.pt(u1, g+2.75, 0), X.pt(u0, g+2.75, 0), X.pt(u0, g+2.75, -2.4), X.pt(u1, g+2.75, -2.4)][::-1], WH, dens=.12); s.quad([X.pt(u0, g+2.75, 0), X.pt(u1, g+2.75, 0), X.pt(u1, g+2.75, -2.4), X.pt(u0, g+2.75, -2.4)][::-1], WH, dens=.12)
        X.box(c-wd/2, c+wd/2, ev+.35, ev+.95, 0, .06, WH, 'flrtb', **K); X.sign(id, c, ev+.65, .07, wd*.92, .48); [post(s, X, u, -.2, g, g+2.75) for u in (u0+.25, u1-.25)]; m = u1-u0; p = [(u0+.6, u0+m*.3), (u0+m*.36, u0+m*.64), (u0+m*.7, u1-.6)]; cut(w, u0, u1, 0, g+2.75, [(l, r, g+.02, g+2.4) for l, r in p], BR, .16); [shop(w, l, r, g+.02, g+2.4, -.06, 1, (l+.1, r-.1) if i == 1 else None, .7) for i, (l, r) in enumerate(p)]
        [w.box(l-.05, r+.05, g+2.4, g+2.62, 0, .06, WH, 'flrtb', **K) for l, r in p]
    # south wall
    w = edge(s, (0, 17.8), (0, 0), 260); l = 17.8; cut(w, 0, l, 0, g+2.95, [(3., 4.6, g+.9, g+2.3), (8., 9.6, g+.9, g+2.3)], BR, .12); [framed(w, u, u+1.6, g+.9, g+2.3, WH, 2, -.02) for u in (3., 8.)]; w.box(0, l, g+2.95, g+3.2, 0, .05, WH, 'flrtb', **K); hi = [(u-.5, u+.5, g+4.2, g+5.6) for u in (3., 7., 11.)]; clap(w, 0, l, g+3.2, EV-.1, SD, SL, hi, 0, .2); [framed(w, *h, WH, 1) for h in hi]
    # red name board on the ridge, read from both sides
    for v, m in ((edge(s, (8.5, 6.9), (24.5, 6.9)), 1), (edge(s, (24.5, 7.2), (8.5, 7.2)), 0)): v.box(0, 16., RG-.25, RG+1.45, -.15, 0, WH, 'flrt', **K); v.box(.14, 15.86, RG+.35, RG+1.31, 0, .03, RD, 'f', **K); v.sign('ridge', 8., RG+.83, .045, 14.4, .62)
    P = [(0, 1.3), (33.13, 1.3), C, D, E, F, (51., 39.27), (51., 17.8), (0, 17.8)]; I = skirt(s, P, [5.6, 4., 5.6, 5.6, 5.6, 0, 0, 5.6, 5.6], EV, RG, RF, WH); flat_roof(s, [(float(x), float(y)) for x, y in I], RG-.35, FL); n = len(I)
    [edge(s, I[(i+1) % n], I[i]).face(0, math.dist(I[i], I[(i+1) % n]), RG-.35, RG+.04, 0, WH, **K) for i in range(n)]; [prism(s, box(x-1.2, x+1.2, y-.8, y+.8), RG-.35, RG+.9, 'steel', .08, 'steel') for x, y in ((14, 9.6), (22, 9.6), (56, 28), (60, 34))]


def mall(s):
    """Mall and library entrance: long glass front under a steep roof with the arched library board."""
    w = edge(s, (45.32, 66.39), (45.32, 17.8), 300); L = 48.59; g = GP; e = L/9; z1 = g+2.55
    for i in range(9): a, b = i*e, (i+1)*e; (shop(w, a+.3, b-.3, g+.02, z1, -.05, 3, (a+1.9, a+3.6) if i in (1, 4, 6) else None, .25), w.box(a-.3, a+.3, 0, z1, -.2, .02, BR if i % 3 == 0 else BK, 'flr', **Q))
    w.face(0, L, z1, g+2.8, .01, WH, **K); w.face(0, L, 0, g+.02, 0, BR, **K); X = Wall_at(w, 2.4)
    s.quad([w.pt(0, g+2.8, 2.4), w.pt(0, g+2.8, 0), w.pt(L, g+2.8, 0), w.pt(L, g+2.8, 2.4)], WH, dens=.12); s.quad([w.pt(L, g+2.8, 2.4), w.pt(L, g+2.8, 0), w.pt(0, g+2.8, 0), w.pt(0, g+2.8, 2.4)], WH, dens=.12); X.box(0, L, g+2.55, g+3.0, -.25, .05, WH, 'ftb', **K); edge(s, tuple(w.pt(L, 0, 2.15)[:2]), tuple(w.pt(0, 0, 2.15)[:2])).face(0, L, g+2.55, g+2.8, 0, WH, **K)
    for i in range(10): u = min(max(i*e, .25), L-.25); post(s, w, u, 2.2, g, g+2.55); (0 < i < 9) and lamp(w, u, g+2.1, 2.4)
    for id, u, wd, col in (('gents', 23., 3.4, 'landing_sand'), ('tool', 35., 3.6, 'landing_sand'), ('anything', 15., 3.8, 'landing_sand')): X.box(u-wd/2, u+wd/2, g+2.5, g+3.02, .05, .1, col, 'flrtb', **K); X.sign(id, u, g+2.76, .11, wd*.92, .4)
    y0 = 43.; x1 = 51.; lo, hi = g+2.95, RG; q = [(x1-8.35, 66.39, lo), (x1-8.35, 17.8+2.4, lo), (x1, 13.5, hi), (x1, 66.39, hi)]; up(s, q, RF, uv=[(0, 0), (46, 0), (48.6, 10), (0, 10)], dens=.07)
    [s.quad(v, SD, dens=.08) for v in ([(42.65, 66.39, lo), (51., 66.39, lo), (51., 66.39, hi), (51., 66.39, hi)], [(51., 66.39, lo), (42.65, 66.39, lo), (51., 66.39, hi), (51., 66.39, hi)])]; [dormer(s, w, u, g+5., .55, 1.2, 3., SD, WH, RF, -.6, .6) for u in (4., 9.5, 33., 38.)]
    c = 22.5; B = Wall_at(w, 1.7); B.box(c-1.7, c+1.7, g+3.55, g+5.1, -4.6, 0, 'landing_blue', 'flrt', **K); r = 1.6; N = 12; A = [(c+r*math.cos(math.pi*i/N), g+5.1+r*math.sin(math.pi*i/N)) for i in range(N+1)]
    for (u0, v0), (u1, v1) in zip(A, A[1:]): s.quad([B.pt(c, g+5.1, 0), B.pt(u0, v0, 0), B.pt(u1, v1, 0), B.pt(u1, v1, 0)], 'landing_sky', **K); s.quad([B.pt(u0, v0, -4.6), B.pt(u0, v0, .08), B.pt(u1, v1, .08), B.pt(u1, v1, -4.6)][::-1], WH, dens=.12)
    [s.quad([B.pt(c+math.cos(t)*x-math.sin(t)*y, g+5.1+math.sin(t)*x+math.cos(t)*y, .03) for x, y in ((.1, -.05), (r, -.05), (r, .05), (.1, .05))], WH, **K) for t in np.linspace(0, math.pi, 7)]; sc.ring(B, c, g+5.1, r-.12, r, .08, 0, WH, 0, math.pi, 16); B.sign('library', c, g+4.4, .02, 3.1, 1.1)
    M = [(51., 39.27), (75.95, 39.27), (75.95, 66.39), (51., 66.39)]; flat_roof(s, M, 13.4, FL); [edge(s, p, q).face(0, math.dist(p, q), 0, 13.7, 0, SD, **K) for p, q in ((M[1], M[2]), (M[2], M[3]), ((71.93, 39.27), M[1]))]; [prism(s, box(x-1.3, x+1.3, y-.9, y+.9), 13.4, 14.6, 'steel', .08, 'steel') for x, y in ((57, 46), (64, 50), (58, 57), (70, 60))]


def west(s):
    """Large shop block behind the mall: an estimate, plain brick with a shingled band and a covered walk on the car park."""
    P = [(27.1, 71.88), (82.28, 71.88), (82.3, 127.13), (27.12, 127.15)]; z1 = 11.7; flat_roof(s, P, z1-.4, 'gravel')
    for i in range(4):
        a, b = P[i], P[(i+1) % 4]; w = edge(s, a, b, 60*i); L = math.dist(a, b); w.face(0, L, 0, z1-1.9, 0, BR, **Q); clap(w, 0, L, z1-1.9, z1, SD, SL, (), .02, .2); w.box(0, L, z1, z1+.12, -.35, .1, WH, 'flrtb', **K); edge(s, b, a).face(0, L, z1-.4, z1, .35, SD, **K); [w.box(u-.3, u+.3, 0, z1-1.9, 0, .1, BR, 'flr', **Q) for u in np.arange(0.3, L, 9.1)]
    w = edge(s, P[3], P[0], 30); L = 55.27; g = GP; e = L/9
    for i in range(9): shop(w, i*e+.6, (i+1)*e-.6, g+.02, g+2.55, .06, 3, (i*e+2.2, i*e+3.8) if i % 2 else None, .4); post(s, w, i*e+.3, 2.3, g, g+2.6)
    post(s, w, L-.3, 2.3, g, g+2.6); up(s, [w.pt(0, g+2.9, 2.7), w.pt(L, g+2.9, 2.7), w.pt(L, g+4.4, .02), w.pt(0, g+4.4, .02)], RF, uv=[(0, 0), (L, 0), (L, 3), (0, 3)], dens=.08); [s.quad(m, SD, dens=.1) for u in (.01, L-.01) for q in ([w.pt(u, g+2.62, 2.7), w.pt(u, g+2.62, 0), w.pt(u, g+4.4, .02), w.pt(u, g+2.9, 2.7)],) for m in (q, q[::-1])]; s.quad([w.pt(L, g+2.88, 2.7), w.pt(0, g+2.88, 2.7), w.pt(0, g+4.38, .02), w.pt(L, g+4.38, .02)], WH, dens=.08); w.box(0, L, g+2.6, g+2.92, 2.3, 2.72, WH, 'flrtb', **K); s.quad([w.pt(0, g+2.62, 2.5), w.pt(0, g+2.62, 0), w.pt(L, g+2.62, 0), w.pt(L, g+2.62, 2.5)], WH, dens=.12); s.quad([w.pt(L, g+2.62, 2.5), w.pt(L, g+2.62, 0), w.pt(0, g+2.62, 0), w.pt(0, g+2.62, 2.5)], WH, dens=.12)
    J = [(39.42, 66.39), (75.96, 66.39), (75.96, 71.9), (39.42, 71.9)]; flat_roof(s, J, 11.2, 'gravel'); [edge(s, a, b).face(0, math.dist(a, b), 0, 11.3, 0, BR, **Q) for a, b in ((J[1], J[2]), (J[3], J[0]), (J[0], (45.4, 66.39)))]
    w = edge(s, (82.28, 71.9), (82.3, 127.1), 90); [framed(w, u, u+2.4, GN+.4, GN+2.8, SL, 1, .08) for u in (8., 26., 44.)]


def park(s):
    """Kennelley Park corner: bandstand, round flower bed, benches."""
    O = [(-0.0+x, y) for x, y in GZ]; g = min(G(*v) for v in O)-.1; c = tuple(np.mean(O, 0)); f = g+.75; n = len(O); T = lambda v, k: (c[0]+(v[0]-c[0])*k, c[1]+(v[1]-c[1])*k); ez, tz = f+2.9, f+5.3
    prism(s, O, 0, f, 'landing_rail', .1, 'landing_deck')
    for i in range(n):
        a, b = O[i], O[(i+1) % n]; L = math.dist(a, b); w = edge(s, a, b); w.box(0, L, f-.2, f+.02, 0, .08, WH, 'ftb', **K); prism(s, [(a[0]*.96+c[0]*.04+dx, a[1]*.96+c[1]*.04+dy) for dx, dy in ((-.11, -.11), (.11, -.11), (.11, .11), (-.11, .11))], f, ez, WH, .1, WH)
        a2, b2, a3, b3 = T(a, 1.14), T(b, 1.14), T(a, .3), T(b, .3); up(s, [(*a2, ez), (*b2, ez), (*b3, tz-.6), (*a3, tz-.6)], RF, dens=.1); s.quad([(*b2, ez-.02), (*a2, ez-.02), (*a3, tz-.65), (*b3, tz-.65)], WH, dens=.1); e = edge(s, a2, b2); e.box(0, math.dist(a2, b2), ez-.3, ez+.02, -.08, .02, WH, 'fb', **K)
        a4, b4 = T(a, .26), T(b, .26); edge(s, a4, b4).face(0, math.dist(a4, b4), tz-.7, tz+.1, 0, WH, **K); a5, b5 = T(a, .34), T(b, .34); s.quad([(*a5, tz+.1), (*b5, tz+.1), (*c, tz+1.2), (*c, tz+1.2)], RF, dens=.1)
        if i != EN: p, q = T(a, .95), T(b, .95); [tube(s, [(*p, f+h), (*q, f+h)], .035, WR, 5) for h in (.12, .92)]; k = max(2, round(math.dist(p, q)/.17)); [tube(s, [(p[0]+(q[0]-p[0])*j/k, p[1]+(q[1]-p[1])*j/k, f+.12), (p[0]+(q[0]-p[0])*j/k, p[1]+(q[1]-p[1])*j/k, f+.92)], .015, BK, 3) for j in range(k)]
    bx, by = 70.5, 7.4; g = G(bx, by); lathe(s, (bx, by, g-.3), [(2.4, 0), (2.4, .1), (0, .14)], 'landing_soil', 26, dens=.1); lathe(s, (bx, by, g-.3), [(.85, 0), (.85, .55), (.7, .56), (.7, .48), (0, .5)], CO, 20, dens=.1); r = np.random.default_rng(3)
    for i in range(34): t, k = r.random()*6.28, .62*r.random()**.5; h = .13+.08*r.random(); lathe(s, (bx+k*math.cos(t), by+k*math.sin(t), g+.15+.3*(.62-k)), [(h*.7, 0), (h, h*.6), (h*.7, h*1.2), (0, h*1.4)], ('landing_violet', 'landing_yellow', GR, 'landing_yellow', 'landing_violet')[i % 5], 7, dens=.15)
    for x, y, t in ((66., 9.4, 50), (74.5, 11.4, 120), (73.2, 3.2, -30)):
        g = G(x, y)-.28; t = math.radians(t); u, v = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)]); at = lambda a, b: tuple(np.array([x, y])+u*a+v*b)
        for i in range(5): tube(s, [(*at(-.85, -.2+i*.1), g+.45), (*at(.85, -.2+i*.1), g+.45)], .025, BK, 4)
        for i in range(4): tube(s, [(*at(-.85, .26+i*.03), g+.55+i*.11), (*at(.85, .26+i*.03), g+.55+i*.11)], .025, BK, 4)
        for a in (-.8, .8): tube(s, [(*at(a, -.2), g), (*at(a, -.2), g+.62), (*at(a, .25), g+.62)], .03, BK, 4); tube(s, [(*at(a, .25), g), (*at(a, .36), g+.92)], .03, BK, 4)
    for i in range(46): t = r.random(); q = np.array(D)+(np.array(E)-np.array(D))*(.02+.3*t if i % 2 else .76+.23*t); m = np.array([.7265, -.687]); q = q+m*(.5+1.1*r.random()); h = .22+.25*r.random(); lathe(s, (*q, G(*q)-.4), [(h*.7, 0), (h*.95, h*.35), (h*.8, h*.95), (h*.4, h*1.25), (0, h*1.3)], GR, 8, dens=.1)


def LOC(x, y): t = math.radians(DEG); a, b = x-P0[0], y-P0[1]; return (a*math.cos(t)+b*math.sin(t), -a*math.sin(t)+b*math.cos(t))
GZ = [LOC(*v) for v in ((12321.071, -6092.798), (12323.177, -6094.893), (12327.359, -6095.037), (12329.695, -6093.149), (12329.804, -6088.551), (12327.769, -6086.546), (12323.188, -6086.39), (12321.199, -6088.422))]; EN = 2


def build(s): mainstreet(s); corner(s); carpark(s); mall(s); west(s); park(s); street(s)


def street(s):
    """Village lamp with a flag and hanging baskets, bench and bins on South Main Street: listing photograph on LoopNet (looked at only)."""
    import streetlife as sl
    from scene import Wall, tube
    for i, x in enumerate((16.4, 32.)):
        y = -3.1; h = G(x, y); sl.lamp(s, x, y, h, 4.2); [(tube(s, [(x, y, h+2.55), (x+g*.5, y, h+2.62)], .016, 'black', 4), sl.basket(s, x+g*.5, y, h+2.62, 2100+i*20+g, ('flagred',), .42)) for g in (-1, 1)]; sl.flag(Wall(s, (x, y, 0), (1, 0, 0)), 0, h+3., 'us', 0, 1.4)
    sl.bin_(s, 24.6, -3., G(24.6, -3.), 'black', .55, .95); sl.bench(s, 21., -2.9, G(21., -2.9), 0, 'black', 'black', 1.8)


PAVE = 1
TINT = {SD: '726b62', SL: '4a4641', WH: 'd8d6cd', BR: '6b4a3a', RF: '3a3735', NV: '1b2233', RD: '6d1f1e', BK: '1c1d1f', WR: '7e2a20', TN: '8f8a7a', CO: 'b9b5aa', GR: '2f4220', FL: 'c9c8c3',
        'landing_glow': 'e2c79a', 'landing_band': 'ecebe6', 'landing_sand': 'b79c68', 'landing_blue': '4d6076', 'landing_sky': '5f8fb8', 'landing_rail': '6d2c24', 'landing_deck': '7a6a58', 'landing_soil': '35291f', 'landing_violet': '4b2f78', 'landing_yellow': 'c79a22'}
PAINT = {BR: ('common', 4.3, .9, .45)}
ROUGH = {RF: .95, WH: .6, RD: .5, NV: .85, WR: .7, BK: .45, GR: .95, SD: .85}
SOUTH = [(0, 0), (33.13, 0), C, D, E, F, (45.32, 39.27), (45.32, 17.8), (0, 17.8)]
SITE = dict(id='osm-way-120067016', name='Fairport Village Landing', also=['osm-way-785207524'], origin=P0, deg=DEG, base=BASE, build=build, seed=1977,
            solids=[(RG, [(0, 0), (8.6, 0), (8.6, 3.7), (25.4, 3.7), (25.4, 0), (33.13, 0), C, D, E, F, (45.32, 39.27), (45.32, 17.8), (0, 17.8)]), (13.6, box(45.32, 75.95, 39.2, 71.9)), (13., box(71.9, 89., 39.25, 60.97)), (11.7, box(27.1, 82.3, 71.88, 127.13)), (11.2, box(39.42, 45.4, 66.39, 71.9)), (G(*GZ[0])+4., GZ)]
            +[(GP+2.7, box(x-.22, x+.22, 19.78, 20.22)) for x in (.25, 7.07, 35.57, 45.07)]+[(GM+2.8, box(x-.22, x+.22, 1.33, 1.77)) for x in (8.85, 12.8, 17., 21.2, 25.15)],
            forecourt=[(0, 0), (0, -4.), (30, -4.), (57, -2.), (76, 2.), (88, 16.), (97, 21.), (97, 31.), (72, 30.), (71.9, 20.7), (57.2, 5.2), (33.2, 5.2), (33.2, 0)], clear=[box(-1, 90, -3.4, 1.), [(56, 4.), (64, 0.), (80, 8.), (82, 20.), (72, 21.)], box(-1, 46, 17.8, 23.), box(24, 46, 17.8, 128.), [(v[0]+(v[0]-99.4)*.2, v[1]+(v[1]-25.2)*.2) for v in GZ]])
