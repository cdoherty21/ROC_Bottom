"""Eastman Theatre and Eastman School of Music (1922, Gordon & Kaelber with McKim, Mead & White): one limestone front round the corner of East Main and Gibbs Streets.

Outlines: OSM ways 655020813 and 239209451 (ODbL). Roof heights: USGS LiDAR. The corner, the Main Street end and the first half of Gibbs Street read by eye off two photographs on Wikimedia
Commons (day, and night of 2021) and a Spectrum News photograph of 2025; the far half of Gibbs Street off a construction photograph of November 25, 1921 (Cinema Treasures).
No photo pixels are used. Rear and alley walls, the stage house and the roofs are estimates from LiDAR. Carving is simplified; the poster frames are left without posters.
Building frame: origin at the south end of Gibbs Street, z from the sidewalk on Main Street.
"""
import cmath
import math
import numpy as np
import scene as sc
from scene import lathe, ring, tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, Q
from fitzhugh import flat_roof, up
from deco import prism
from village import lights, frame_of
import terrain

G = [(-434.66, 505.781), (-379.924, 485.248), (-368.835, 514.985), (-366.936, 520.062), (-352.132, 560.956), (-359.033, 563.561), (-357.078, 568.858), (-375.358, 575.64), (-381.13, 597.319)]
M1, W1 = (-394.114, 593.798), (-406.718, 581.573); BASE = 11.75; N = 5                                   # where the map's curve begins and ends


def bend():
    """The rounded corner as five equal bays, turning evenly from Main Street into Gibbs Street."""
    a, b = complex(*G[8]), complex(*M1); u = (b-a)/abs(b-a); v = complex(*G[0])-complex(*W1); v /= abs(v); t = cmath.phase(v/u); d = [cmath.exp(1j*t*(k+1)/(N+1))*u for k in range(N)]; S = sum(d)
    w = abs(complex(*W1)-b)/abs(S); X = np.linalg.solve([[u.real, v.real], [u.imag, v.imag]], [(complex(*G[0])-a).real, (complex(*G[0])-a).imag]); c = a+u*X[0]; s = np.linalg.solve([[u.real, v.real], [u.imag, v.imag]], [(S*w).real, (S*w).imag])
    P = [c-u*s[0]]
    for k in range(N): P.append(P[-1]+d[k]*w)
    return [(p.real, p.imag) for p in P], w


CURVE, BAY = bend(); RING = G+CURVE; O = local(RING, G[0], G[1]); DEG, PLACE = frame_of(G[0], G[1])
S, GV, RD, IR, CP, TL, BU, PO = ('eastman_'+n for n in ('stone', 'groove', 'door', 'iron', 'copper', 'tile', 'rear', 'poster'))
FLAG = ('eastman_flagy', 'eastman_flagb'); BULB = 'eastman_bulb'
TINT = {S: 'a9a290', GV: '5f5b51', RD: '4a211c', IR: '26282a', CP: '47615a', TL: '6b3f31', BU: '8f7c62', PO: '39443f', FLAG[0]: 'b98d1e', FLAG[1]: '27468c', BULB: 'e9d6a2'}
PAINT = {S: ('pale', [1.5, 1.43, 1.24], .85, 1), BU: ('common', 4.2, .9, 1)}
ROUGH = {RD: .5, IR: .5, CP: .7, TL: .85, GV: .95, PO: .5, BULB: .4, FLAG[0]: .9, FLAG[1]: .9}
ground = lambda w, u: terrain.height(*PLACE(*w.pt(u, 0, 1.2)[:2]))+.12-BASE


def moulding(w, L, pts, mat=S, m=(0, 0)): w.extrude(0, L, pts, mat, *m, **K)


def pilaster(w, c, h=.46, d=.24):
    """Flat Ionic pilaster on the upper wall."""
    w.box(c-h, c+h, 9.1, 17.3, 0, d, S, 'flr', **K); w.box(c-h-.08, c+h+.08, 9.1, 9.5, 0, d+.08, S, 'flrt', **K); w.box(c-h-.1, c+h+.1, 17.72, 17.9, 0, d+.12, S, 'flrtb', **K); w.box(c-h-.02, c+h+.02, 17.3, 17.72, 0, d+.03, S, 'flr', **K); scroll(w, c, h, d+.03)


def scroll(w, c, h, d):
    for g in (-1, 1): ring(w, c+g*h*.86, 17.42, .1, .27, d+.1, d-.12, S, n=12); ring(w, c+g*h*.86, 17.42, .0, .07, d+.14, d, S, n=8)
    w.box(c-h*.86, c+h*.86, 17.52, 17.69, d-.1, d+.08, S, 'ftb', **K)


def column(w, u):
    """Free-standing Ionic column of the corner and of the middle of Gibbs Street."""
    p = w.pt(u, 0, -.55); lathe(w.s, (p[0], p[1], 0), [(.68, 9.1), (.68, 9.28), (.62, 9.34), (.66, 9.46), (.55, 9.56), (.53, 9.7), (.53, 12.2), (.44, 17.3)], S, 20); w.box(u-.62, u+.62, 17.72, 17.9, -1.15, .06, S, 'flrtb', **K); w.box(u-.5, u+.5, 17.3, 17.72, -.98, -.06, S, 'flr', **K); scroll(w, u, .52, -.06)


def pane(w, c, h, lo, hi, d=0., n=2, split=.62, mat=RD): lights(w, c-h, c+h, lo, hi, d-.2, mat, None, n, split, 1.4, .07)


def pediment(w, c):
    """Window with a little triangular gable on brackets."""
    h = .72; [w.box(c+g*(h+.16)-.14, c+g*(h+.16)+.14, 9.35, 12.75, 0, .09, S, 'flrt', **K) for g in (-1, 1)]; w.box(c-h-.3, c+h+.3, 12.6, 12.95, 0, .1, S, 'flrb', **K); [w.box(c+g*(h+.2)-.12, c+g*(h+.2)+.12, 12.45, 13.0, .1, .36, S, 'flrb', **K) for g in (-1, 1)]
    b = h+.52; w.box(c-b, c+b, 12.98, 13.16, 0, .5, S, 'flrtb', **K); q = lambda d, z: [w.pt(c-b, 13.16, d), w.pt(c+b, 13.16, d), w.pt(c, z, d), w.pt(c, z, d)]; w.s.quad(q(.3, 13.8), S, **K)
    for g in (-1, 1):
        a = [w.pt(c+g*b, 13.16, .5), w.pt(c+g*b, 13.32, .5), w.pt(c, 14.0, .5), w.pt(c, 13.8, .5)]; w.s.quad(a if g < 0 else a[::-1], S, **K); up(w.s, [w.pt(c+g*b, 13.32, .5), w.pt(c+g*b, 13.32, 0), w.pt(c, 14.0, 0), w.pt(c, 14.0, .5)], S, dens=.12)
    w.box(c-h-.25, c+h+.25, 9.2, 9.35, 0, .2, S, 'flrtb', **K)


def upper(w, a, b, kind):
    """One bay of the wall between the base and the entablature."""
    c = (a+b)/2; d = -1.15 if kind == 'C' else 0.; it = [(c, .55, 15.0, 16.6, 0)]
    if kind == 'C':
        cells(w, a, b, 9.1, 14.4, S, [(c, .85, 9.12, 12.7, 0)], d, .25); cells(w, a, b, 14.4, 17.9, S, it, d, .25); pane(w, c, .85, 9.12, 12.7, d, 2, .72); [w.box(*q, d, d+.1, S, 'flrtb', **K) for q in ((c-1.05, c-.85, 9.1, 12.9), (c+.85, c+1.05, 9.1, 12.9), (c-.85, c+.85, 12.7, 12.9))]
        w.box(c-.8, c+.8, 13.25, 14.05, d, d+.05, S, 'flrtb', **K); [w.box(c+x-.09, c+x+.09, 13.86-.35*(1-(x/.62)**2)-.14, 13.86-.35*(1-(x/.62)**2)+.06, d+.05, d+.14, S, 'flrtb', dens=.2) for x in np.linspace(-.6, .6, 9)]
        w.flat(a, b, 9.1, d, 0, S, True, **K); w.flat(a, b, 17.9, d, 0, S, False, **K)                    # balcony with an iron rail
        w.box(a+.6, b-.6, 10.02, 10.08, -.12, -.06, IR, 'flrtb', dens=.2); w.box(a+.6, b-.6, 9.2, 9.24, -.12, -.06, IR, 'ftb', dens=.2); n = round((b-a-1.2)/.17); [w.face(a+.6+i*(b-a-1.2)/n-.012, a+.6+i*(b-a-1.2)/n+.012, 9.22, 10.04, -.09, IR, dens=.3) for i in range(n+1)]
    elif kind == 'P': cells(w, a, b, 9.1, 14.4, S, [(c, .72, 9.35, 12.6, 0)], 0, .3); cells(w, a, b, 14.4, 17.9, S, it, 0, .25); pane(w, c, .72, 9.35, 12.6, 0, 2, .72); pediment(w, c)
    else: w.face(a, b, 9.1, 14.4, 0, S, **Q); cells(w, a, b, 14.4, 17.9, S, [(c, .42, 15.0, 16.6, 0)], 0, .25)
    h = it[0][1] if kind != 'N' else .42; pane(w, c, h, 15.0, 16.6, d, 1, .5, IR); kind != 'N' and [w.box(*q, d, d+.06, S, 'flrtb', **K) for q in ((c-h-.16, c-h, 14.84, 16.76), (c+h, c+h+.16, 14.84, 16.76), (c-h, c+h, 16.6, 16.76), (c-h, c+h, 14.84, 15.0))]


def lower(w, a, b, kind, arcade, first=False):
    """Banded base: street doors under the marquee, small windows above it."""
    c = (a+b)/2; g = ground(w, c); W = b-a
    if kind == 'mid': ops = [(c, 1.5, g+.03, g+3.1, 0)]
    elif kind == 'door': ops = [(c, .92, g+.03, g+3.1, 0)]
    elif arcade: n = max(1, round(W/2.55)); ops = [(a+W*(i+.5)/n, .78, g+.03, g+3.1, 0) for i in range(n)]
    elif W > 4.2: ops = [(c+x, .42, g+1.35, g+2.95, 0) for x in (-.85, .85)]
    else: ops = [(c, .6, g+.03, g+2.9, 0)]
    cells(w, a, b, -1.4, 5.3, S, ops, 0, .4)
    for x, h, lo, hi, _ in ops:
        if hi-lo < 2: pane(w, x, h, lo, hi, 0, 1, .5); continue
        n = 6 if h > 1.2 else 2; lights(w, x-h, x+h, lo+2.35, hi, -.36, RD, None, n, None, 1.4, .06); lights(w, x-h, x+h, lo, lo+2.35, -.36, RD, None, n, None, 1.4, .13); [w.box(x-h+(i+.5)*2*h/n-.02, x-h+(i+.5)*2*h/n+.02, lo+.35, lo+2.2, -.36, -.33, RD, 'flr', dens=.2) for i in range(n)]; w.box(x-h, x+h, lo-.05, lo, -.6, .02, S, 'ft', **K)
    cells(w, a, b, 5.3, 8.7, S, [(c, .5, 6.75, 7.95, 0)], 0, .3); pane(w, c, .5, 6.75, 7.95, 0, 1, .5)
    E = [a]+[v for x, h, *_ in ops for v in (x-h, x+h)]+[b]; lo, hi = ops[0][2], ops[0][3]                  # joints between the courses
    for z in np.arange(.55, 8.6, .62):
        if 5.2 < z < 6.0: continue
        for p, q in (zip(E[::2], E[1::2]) if lo-.03 < z < hi+.03 else ((a, c-.5), (c+.5, b)) if 6.72 < z < 7.98 else ((a, b),)): q-p > .05 and z > g and w.face(p, q, z-.022, z+.022, .004, GV, dens=.25)


def poster(w, c, g):
    """Bronze poster case, empty."""
    w.box(c-.42, c+.42, g+.85, g+2.5, 0, .1, CP, 'flrtb', **K); w.face(c-.32, c+.32, g+.98, g+2.36, .105, PO, dens=.2); w.box(c-.5, c+.5, g+2.5, g+2.62, 0, .14, CP, 'flrtb', **K); w.box(c-.22, c+.22, g+2.62, g+2.78, 0, .1, CP, 'flrt', **K)


def entablature(w, L, m, attic):
    """Architrave, plain frieze and deep dentilled cornice, with the low attic storey above."""
    moulding(w, L, [(0, 17.9), (.3, 17.9), (.3, 18.22), (.36, 18.24), (.36, 18.55), (.46, 18.62), (.46, 18.7), (.3, 18.74), (.3, 19.5), (.4, 19.56), (.4, 19.72)], S, m); moulding(w, L, [(.4, 19.72), (.4, 19.98), (.62, 20.02), (.68, 20.12), (1.25, 20.16), (1.28, 20.45), (1.42, 20.62), (1.46, 20.86), (0, 20.98)], S, m); n = max(2, round(L/.27)); e = L/n; [w.box((i+.2)*e, (i+.8)*e, 19.74, 19.96, .4, .56, S, 'flrb', **K) for i in range(n)]
    if attic:
        n = max(1, round(L/5.)); cells(w, 0, L, 20.9, 22.7, S, [(L*(i+.5)/n, .42, 21.25, 22.2, 0) for i in range(n)], -.35, .2); [pane(w, L*(i+.5)/n, .42, 21.25, 22.2, -.35, 1, None) for i in range(n)]
        moulding(w, L, [(-.35, 22.66), (.1, 22.7), (.16, 22.95), (-.5, 23.0)], CP, m); n = round(L/.42); e = L/n; [w.box((i+.28)*e, (i+.72)*e, 22.95, 23.16, -.05, .06, CP, 'flrt', dens=.15) for i in range(n)]
        up(w.s, [w.pt(0, 22.98, -.4), w.pt(L, 22.98, -.4), w.pt(L-m[1]*5.2, 25.2, -5.6), w.pt(m[0]*5.2, 25.2, -5.6)], TL, uv=[(0, 0), (L, 0), (L, 5.7), (0, 5.7)], dens=.08)


def marquee(w, L, m):
    """Copper canopy that runs the whole length of both streets, hung on rods from the wall."""
    D = 3.1; moulding(w, L, [(-.02, 5.36), (D-.05, 5.36), (D, 5.3), (D+.08, 5.36), (D+.08, 5.72), (D+.14, 5.78), (D, 5.84), (0, 6.12)], CP, m); n = max(2, round(L/.62)); e = L/n
    for i in range(n): c = (i+.5)*e; w.box(c-.14, c+.14, 5.8, 6.02, D-.02, D+.06, CP, 'flrt', dens=.15); w.box(c-.045, c+.045, 5.24, 5.33, D-.05, D+.05, BULB, 'flrb', dens=.3); w.box(c-.045, c+.045, 5.27, 5.36, 1.4, 1.5, BULB, 'flrb', dens=.3)
    for i in range(round(L/1.9)+1): c = min(L-.08, max(.08, i*1.9)); w.box(c-.07, c+.07, 5.2, 5.36, 0, D-.1, CP, 'flrb', dens=.15)


def pole(w, u, k):
    """Flagpole leaning out of the base course, with a guy rod down to the marquee."""
    a, b = w.pt(u, 8.35, .1), w.pt(u, 13.0, 2.6); tube(w.s, [a, b], .05, IR, 6, .03); tube(w.s, [w.pt(u, 8.2, .1), w.pt(u, 6.0, 2.7)], .02, IR, 4); lathe(w.s, (b[0], b[1], 0), [(.0, 12.94), (.08, 13.0), (.08, 13.06), (0, 13.12)], IR, 8)
    p, q = a+(b-a)*.97, a+(b-a)*.72; f = np.array([w.u[0], w.u[1], 0])*(.85 if k % 2 else .7); v = [p, q, q+f-[0, 0, .75], p+f-[0, 0, .95]]; n = np.cross(v[1]-v[0], v[3]-v[0]); n = n/np.linalg.norm(n)*.012; w.s.quad([x+n for x in v], FLAG[k % 2], dens=.15); w.s.quad([x-n for x in v[::-1]], FLAG[k % 2], dens=.15)


def front(w, L, bays, m, curved=False):
    """bays: (kind, width, door arcade below). Pilasters or columns stand on every joint."""
    k = L/sum(b[1] for b in bays); x = 0.
    for i, (kind, W, arc) in enumerate(bays):
        a, b = x, x+W*k; upper(w, a, b, kind); lower(w, a, b, 'mid' if curved == 2 else 'door' if curved else kind, arc)
        if not curved:
            if i and not (kind == 'C' and bays[i-1][0] == 'C'): pilaster(w, a, .5 if 'C' in (kind, bays[i-1][0]) else .42)
            elif i: column(w, a)
            if kind == 'C' and bays[i-1][0] != 'C': w.side(a, 9.1, 17.9, -1.15, 0, S, True, **K)
            if kind == 'C' and bays[i+1][0] != 'C': w.side(b, 9.1, 17.9, -1.15, 0, S, False, **K)
        x = b
    moulding(w, L, [(0, 8.62), (.1, 8.66), (.22, 8.78), (.22, 9.0), (.1, 9.1), (0, 9.1)], S, m)


def crown(s, E):
    """Tall curved parapet over the corner with the founder's words, and a carved crest."""
    for i, (w, L, m) in enumerate(E):
        w.face(0, L, 20.9, 23.5, -.2, S, **Q); w.box(.12, L-.12, 21.3, 23.1, -.2, -.12, S, 'flrtb', **Q) if i in (0, 4) else w.box(0, L, 21.3, 23.1, -.2, -.14, S, 'ftb', **Q); moulding(w, L, [(-.2, 23.4), (0, 23.46), (.06, 23.66), (-.7, 23.74)], S, m); sc.Wall(s, w.pt(L, 0, -.7), -w.u).face(0, L, 22, 23.74, 0, S, dens=.2)
        w.box(-.35, .35, 20.9, 23.6, -.6, -.04, S, 'flrt', **K) if i in (0, 1, 4) else None
    w, L, _ = E[4]; w.box(L-.35, L+.35, 20.9, 23.6, -.6, -.04, S, 'flrt', **K)
    w, L, _ = E[2]; c = L/2; w.box(c-.75, c+.75, 23.7, 24.35, -.5, -.02, S, 'flrt', **K)
    for g in (-1, 1): ring(w, c+g*1.05, 23.98, .06, .3, .0, -.4, S, n=12); q = [w.pt(c+g*2.2, 23.7, -.05), w.pt(c+g*1.2, 23.7, -.05), w.pt(c+g*1.2, 24.05, -.05), w.pt(c+g*2.2, 23.78, -.05)]; s.quad(q if g < 0 else [q[1], q[0], q[3], q[2]], S, **K)


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], i*3) for i in range(n)]; L = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]; t = lambda i: (lambda a, p, b: math.atan2((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]), (p[0]-a[0])*(b[0]-p[0])+(p[1]-a[1])*(b[1]-p[1])))(O[i-1], O[i % n], O[(i+1) % n]); M = [math.tan(t(i)/2) for i in range(n)]
    gib = [('N', 3.6, False)]+[('P', 5., i > 1) for i in range(6)]+[('C', 3.7, True)]*5+[('P', 5., i < 2) for i in range(5)]+[('N', 3.6, False)]
    front(E[8], L[8], [('N', 3.6, False), ('P', 5.2, False), ('N', 3.8, False)], (0, M[9])); front(E[n-1], L[n-1], gib, (M[n-1], 0)); C = range(9, 9+N)
    for i in C:
        w = E[i]; front(w, L[i], [('C', 1., False)], (M[i], M[(i+1) % n]), 2 if i == 11 else 1); entablature(w, L[i], (M[i], M[(i+1) % n]), False)
        i > 9 and column(w, 0.); i > 9 and poster(w, .0+.5, ground(w, 0)); i in (9, 13) and poster(w, .55 if i == 9 else L[i]-.5, ground(w, 0))
    E[9].box(-.55, .55, 9.1, 17.9, -1.15, .1, S, 'flr', **K); E[13].box(L[13]-.55, L[13]+.55, 9.1, 17.9, -1.15, .1, S, 'flr', **K); scroll(E[9], 0, .52, .1); scroll(E[13], L[13], .52, .1)
    entablature(E[8], L[8], (0, M[9]), True); entablature(E[n-1], L[n-1], (M[n-1], 0), True)
    for i in (8, *C, n-1): marquee(E[i], L[i], (M[i] if i != 8 else 0, M[(i+1) % n] if i != n-1 else 0))
    crown(s, [(E[i], L[i], (M[i], M[i+1])) for i in C])
    k = 0
    for i, us in ((8, (.3, 3.6, 8.6, L[8]-.4)), *[(i, (L[i],)) for i in list(C)[:-1]], (n-1, [.6]+[3.7+5.*j for j in range(7)]+[33.7+3.7*j for j in range(1, 5)]+[52.4+5*j for j in range(6)])): [(pole(E[i], u, k+j)) for j, u in enumerate(us)]; k += len(us)
    for i, z in enumerate((22.7, 22.7, 22.7, 22.7, 22.7, 22.7, 22.7, 22.7)):                                # rear and alley sides
        w = E[i]; cols = int(L[i]/5.2) if L[i] > 12 else 0
        if cols:
            e = L[i]/cols
            for a, b, lo, hi in ((-1.6, 5., 1.6, 3.6), (5., 9.5, 6.2, 8.2), (9.5, 14., 10.6, 12.6), (14., z, 15.2, 17.2)): cells(w, 0, L[i], a, b, BU, [(e*(j+.5), .6, lo, hi, 0) for j in range(cols)], 0, .2); [pane(w, e*(j+.5), .6, lo, hi, 0, 1, .5, IR) for j in range(cols)]
        else: w.face(0, L[i], -1.6, z, 0, BU, **Q)
        w.box(0, L[i], z, z+.25, -.35, .08, S, 'flrtb', dens=.2)
    flat_roof(s, O, 22.75, 'roof'); prism(s, local([(-425.5, 512), (-384.5, 496.6), (-372.6, 528.6), (-361, 560), (-379.5, 567), (-388.3, 588), (-397, 585.5), (-400.6, 580)], G[0], G[1]), 22.7, 25.2, BU, .3, 'roof')
    prism(s, local([(-386, 535.8), (-365, 528.2), (-356.8, 551), (-377.8, 558.6)], G[0], G[1]), 25., 31.1, BU, .25, 'roof'); prism(s, local([(-405, 509), (-396, 505.6), (-392, 516.3), (-401, 519.7)], G[0], G[1]), 25., 30.4, BU, .25, 'roof')
    for i, a, b in ((10, 'east', 'for1'), (11, 'thea', 'for2')): E[i].sign(a, L[i], 19.12, .62, BAY-.35, .5)
    w = E[11]; w.sign('for1', L[11]/2, 22.62, -.08, BAY-.3, .3); w.sign('for2', L[11]/2, 22.0, -.08, BAY-.3, .3)


SITE = dict(id='osm-way-655020813', also=['osm-way-239209451'], name='Eastman Theatre and School of Music', origin=G[0], deg=DEG, base=BASE, build=build, seed=1922, solids=[(23.6, O)])
if __name__ == '__main__': print(BAY, CURVE)
