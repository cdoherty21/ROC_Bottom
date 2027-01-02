"""Fairport Village Inn, 103 North Main Street, Fairport: blue boards and maroon trim, a raised false front with the name on a scroll, a long porch and a white dining tent.

Outline: OSM way 266394084 (ODbL). No height survey covers the village; heights are read off two photographs (Tripadvisor, the inn's own site); no photo pixels are used. The north side and the back are estimates.
Building frame: origin at the tent end of the street front, x north along it, y into the lot, z from the sidewalk.
"""
import math
from scene import tube
from downtown import K
from towers import edge
from civic import Q
from village import frame_of, boards as clap, framed, door
from fitzhugh import up
import lofts as F

P0, P1 = (12365.4, -5740.), (12366.2, -5725.7); BASE = -9.9; DEG, AT = frame_of(P0, P1)
BL, SH, MR, FN, RF, TN, GY, BK = ('villageinn_'+n for n in ('boards', 'line', 'maroon', 'frame', 'shingle', 'tent', 'base', 'black'))
TINT = {BL: '3a5470', SH: '2c4259', MR: '5f1f26', FN: 'd9d6cc', RF: '3b444f', TN: 'e4e5e3', GY: '7d909c', BK: '1d1f21'}
ROUGH = {MR: .6, FN: .6, RF: .92, TN: .8, BK: .5}
L, D, Y0, G, EV = 14.3, 16.4, 1.9, -1.2, 7.1


def window(w, c, lo, hi, h=.48): framed(w, c-h, c+h, lo, hi, MR, 1, 0., 0, .14); w.box(c-h, c+h, (lo+hi)/2-.035, (lo+hi)/2+.035, -.05, .0, FN, 'f', dens=.1)


def build(s):
    w = edge(s, (0, Y0), (L, Y0), 1); up3 = [2.45, 7.15, 11.85]; ops = [(c-.48, c+.48, 4.75, 6.3) for c in up3]; low = [(.55, 1.45, 1.1, 2.45), (4.35, 6.1, 1.1, 2.45), (9.6, 11.3, 1.1, 2.45), (12.3, 13.5, 1.1, 2.45), (3.1, 4.0, .35, 2.5)]
    clap(w, 0, L, G, EV, BL, SH, ops+low, 0, .15); [window(w, c, 4.75, 6.3) for c in up3]; [(framed(w, *o, FN, 2 if o[1]-o[0] > 1.3 else 1, 0., 0, .08), [w.box(o[0], o[1], o[2]+i*.45-.02, o[2]+i*.45+.02, -.05, .0, FN, 'f', dens=.1) for i in (1, 2)]) for o in low[:4]]; door(w, 3.1, 4.0, .35, 2.5, MR, -.06, .5); w.box(1.75, 2.7, 1.1, 2.45, 0, .08, MR, 'flrtb', **K); w.box(1.85, 2.6, 1.2, 2.35, .08, .1, FN, 'f', **K)
    # raised middle with a low peak
    a, b, c = 4.15, 10.15, 7.15; top = lambda u: 7.75-.55*abs(u-c)/3.0+.35; clap(w, a, b, EV, 7.55, BL, SH, (), 0, .15); s.quad([w.pt(a, 7.55, 0), w.pt(b, 7.55, 0), w.pt(c, 8.15, 0), w.pt(c, 8.15, 0)], BL, **K); B = edge(s, (L, Y0+.35), (0, Y0+.35), 2); B.face(0, L, 6.2, EV, 0, BL, **K); B.face(L-b, L-a, EV, 7.55, 0, BL, **K); s.quad([B.pt(L-b, 7.55, 0), B.pt(L-a, 7.55, 0), B.pt(L-c, 8.15, 0), B.pt(L-c, 8.15, 0)], BL, **K)
    for (u0, z0), (u1, z1) in (((-.1, EV), (a, EV)), ((a, EV), (a, 7.6)), ((a, 7.6), (c, 8.2)), ((c, 8.2), (b, 7.6)), ((b, 7.6), (b, EV)), ((b, EV), (L+.1, EV))): tube(s, [w.pt(u0, z0, .02), w.pt(u1, z1, .02)], .12, MR, 6)
    w.box(5.15, 9.15, 6.62, 7.28, .02, .12, MR, 'flrtb', **K); w.box(4.9, 5.25, 6.5, 7.0, .02, .1, MR, 'flrtb', **K); w.box(9.05, 9.4, 6.5, 7.0, .02, .1, MR, 'flrtb', **K); w.sign('name', c, 6.95, .13, 3.7, .46); [tube(s, [w.pt(u, 7.45, .05), w.pt(u, 7.6, .3), w.pt(u, 7.4, .38)], .03, BK, 5) for u in (5., 7.15, 9.3)]
    # porch
    p = edge(s, (0, 0), (L, 0), 3); p.box(0, L, G, .3, -Y0, 0, GY, 'flrt', **K); p.box(0, L, .2, .36, -Y0, .06, MR, 'flrt', **K)
    for i in range(6): u = .15+i*(L-.3)/5; p.box(u-.13, u+.13, .36, 2.95, -.26, 0, MR, 'flrb', **K); p.box(u-.2, u+.2, 2.7, 2.95, -.33, .06, MR, 'flrtb', **K)
    p.box(-.1, L+.1, 2.95, 3.25, -.3, .05, MR, 'flrtb', **K); q = [p.pt(-.3, 3.2, .3), p.pt(L+.3, 3.2, .3), p.pt(L-.6, 4.3, -Y0), p.pt(.6, 4.3, -Y0)]; up(s, q, RF, dens=.1); s.quad([x-[0, 0, .06] for x in q[::-1]], FN, **K); [up(s, t, RF, dens=.1) for t in ([p.pt(-.3, 3.2, .3), p.pt(.6, 4.3, -Y0), p.pt(.6, 4.3, -Y0), p.pt(-.3, 3.2, -Y0)], [p.pt(L+.3, 3.2, -Y0), p.pt(L-.6, 4.3, -Y0), p.pt(L-.6, 4.3, -Y0), p.pt(L+.3, 3.2, .3)])]
    p.flat(-.3, L+.3, 3.12, -.35, .3, FN, False, **K); p.face(-.3, L+.3, 3.1, 3.22, .3, MR, **K)
    for i in range(5):
        if i == 0: continue
        a, b = .15+i*(L-.3)/5+.13, .15+(i+1)*(L-.3)/5-.13; [p.box(a, b, z, z+.05, -.15, -.1, BK, 'ftb', **K) for z in (.5, 1.2)]; [p.box(a+j*.16, a+j*.16+.025, .5, 1.2, -.14, -.11, BK, 'f', dens=.1) for j in range(1, int((b-a)/.16))]
    for k in range(2): F.box(s, -.3*(k+1), -.3*k, .2, 1.7, G, .24-k*.17, GY, GY, 60+4*k)
    # side toward the tent, back, north side
    v = edge(s, (0, D), (0, Y0), 4); l = D-Y0; wn = [(l-8.5, 4.75), (l-5.6, 4.75), (l-2.6, 4.75), (l-7, 1.2), (l-3., 1.2)]; clap(v, 4.2, l, G, EV, BL, SH, [(c-.48, c+.48, z, z+1.5) for c, z in wn], 0, .15); clap(v, 0, 4.2, G, 6.3, BL, SH, (), 0, .15); [window(v, c, z, z+1.5) for c, z in wn]; v.box(4.1, l+.05, EV-.02, EV+.2, -.3, .1, MR, 'flrtb', **K); v.box(-.05, 4.2, 6.28, 6.48, -.3, .1, MR, 'flrtb', **K); v.sign('side', l-.95, 3.75, .1, 1.3, .7); v.box(l-1.7, l-.2, 3.3, 4.2, 0, .08, MR, 'flrtb', **K)
    for a, b, no in (((L, D), (0, D), 5), ((L, Y0), (L, D), 6)): v = edge(s, a, b, no); l = math.dist(a, b); t = 6.3 if no == 5 else EV; clap(v, 0, l, G, t, BL, SH, [(c-.48, c+.48, 4.6, 5.9) for c in (l*.25, l*.6)], 0, .15); [window(v, c, 4.6, 5.9) for c in (l*.25, l*.6)]; v.box(-.05, l+.05, t, t+.2, -.3, .1, MR, 'flrtb', **K)
    F.flat_roof(s, [(0, Y0), (L, Y0), (L, D-4.2), (0, D-4.2)], EV-.3, 'roof'); F.flat_roof(s, [(0, D-4.2), (L, D-4.2), (L, D), (0, D)], 6., 'roof'); v = edge(s, (L, D-4.2), (0, D-4.2), 7); v.face(0, L, 6., EV, 0, BL, **K); F.units(s, [(4, 9, 1.8, 1.4, 1.), (10, 11, 2, 1.6, 1.1)], EV-.3)
    # white tent beside the house
    x0, x1, y0, y1 = -6., -.25, 2.2, 12.2; e, r = 2.45, 3.9; cx = (x0+x1)/2; R = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; A, B_ = (cx, y0+2.6, r), (cx, y1-2.6, r)
    for q in ([(*R[0], e), (*R[1], e), A, A], [(*R[1], e), (*R[2], e), B_, A], [(*R[2], e), (*R[3], e), B_, B_], [(*R[3], e), (*R[0], e), A, B_]): up(s, q, TN, dens=.08); s.quad([(x, y, z-.03) for x, y, z in q[::-1]], TN, **K)
    for i in range(4): a, b = R[i], R[(i+1) % 4]; v = edge(s, a, b, 20+i); l = math.dist(a, b); v.box(0, l, e-.3, e+.02, -.02, 0, TN, 'fb', **K); B = edge(s, b, a, 24+i); B.face(0, l, e-.3, e, .03, TN, **K); [v.box(u-.05, u+.05, G, e-.25, -.12, -.02, TN, 'flr', **K) for u in ([.1, l/2, l-.1] if l > 8 else [.1, l-.1])]; [v.box(u-.16, u+.16, .1, e-.3, -.1, -.04, TN, 'flr', **K) for u in (.25, l-.25)]; [B.box(u-.16, u+.16, .1, e-.3, .02, .08, TN, 'f', **K) for u in (.25, l-.25)]
    for i in range(6): x, y = x0+1.5+(i % 2)*2.7, y0+1.7+(i//2)*3.1; F.box(s, x-.5, x+.5, y-.5, y+.5, .72, .76, TN, TN, 300+10*i); tube(s, [(x, y, -.2), (x, y, .72)], .05, BK, 6); [F.box(s, x+dx-.22, x+dx+.22, y-.22, y+.22, .0, .47, MR if i % 2 else BL, MR if i % 2 else BL, 400+20*i+5*k) for k, dx in enumerate((-.95, .95))]


SITE = dict(id='osm-way-266394084', name='Fairport Village Inn', origin=P0, deg=DEG, base=BASE, build=build, seed=103, solids=[(7.3, [(0, Y0), (L, Y0), (L, D), (0, D)])], clear=[[(-6.2, 0), (L, 0), (L, Y0), (0, Y0), (0, 12.4), (-6.2, 12.4)]])
