"""Welcome to Rochester: the "Rochester, Center City" gateway arch over South Clinton Avenue, met on the way downtown from Interstate 490.

Lettering, boards, lattice and posts read by eye off three photographs (Alamy 2018 and 2026, Dreamstime, looked at only); the place of the posts from the State aerial. Sizes are estimates scaled to the distance between the posts.
The two round medallions carry the city's own emblem in real life; here they are plain gold rings.
Frame: origin at the west post, x across the avenue to the east post, faces the traffic coming from the expressway.
"""
import math
import numpy as np
import terrain
from scene import tube, lathe, ring
from downtown import K
from towers import edge
from fitzhugh import out

P0, P1 = (-711.5, -60.2), (-694.3, -57.7); DEG = math.degrees(math.atan2(P1[1]-P0[1], P1[0]-P0[0])); L = math.dist(P0, P1); C_ = lambda x, y: (P0[0]+x*math.cos(math.radians(DEG))-y*math.sin(math.radians(DEG)), P0[1]+x*math.sin(math.radians(DEG))+y*math.cos(math.radians(DEG))); H = lambda x: float(terrain.height(*C_(x, 0)))+.28
BASE = round(H(0), 2); IR, GO, NV, CR, MD = ('welcome_'+n for n in ('iron', 'gold', 'navy', 'cream', 'medal')); ZL, ZH = 6.75, 7.65; DD = dict(dens=.2)

A, B = .085, .035                          # half widths of thick and thin strokes on a letter one unit high
el = lambda cx, cy, rx, ry, a0, a1, n: [(cx+rx*math.cos(math.radians(a0+(a1-a0)*i/n)), cy+ry*math.sin(math.radians(a0+(a1-a0)*i/n)), B+(A-B)*abs(math.cos(math.radians(a0+(a1-a0)*i/n)))) for i in range(n+1)]
bar = lambda x0, x1, y, h=.028: [(x0, y, h), (x1, y, h)]
stem = lambda x, h=A: [[(x, 0, h), (x, 1, h)], bar(x-h-.07, x+h+.07, .028), bar(x-h-.07, x+h+.07, .972)]
GLYPH = {
    'R': (.93, stem(.2)+[[(.2, .965, .035), (.42, .965, .035)]+el(.42, .74, .23, .225, 78, -78, 9)+[(.42, .512, .035), (.2, .512, .035)], [(.42, .5, .06), (.62, .22, A), (.86, .03, .05)], bar(.76, .95, .028)]),
    'O': (.94, [el(.45, .5, .37, .465, 0, 360, 26)]), 'C': (.85, [el(.45, .5, .37, .465, 48, 312, 20), [(.78, .64, .025), (.78, .9, .025)]]),
    'H': (1.0, stem(.2)+stem(.78)+[bar(.2, .78, .5, .035)]), 'E': (.76, stem(.2)+[bar(.2, .66, .965, .035), bar(.2, .52, .51, .033), bar(.2, .7, .035, .035), [(.65, .76, .022), (.65, 1, .03)], [(.52, .4, .02), (.52, .62, .02)], [(.69, 0, .03), (.69, .27, .022)]]),
    'S': (.68, [[(.56, .78, .035), (.5, .91, .035), (.35, .965, .035), (.2, .91, .05), (.13, .77, .075), (.2, .62, A), (.35, .52, A), (.5, .41, A), (.56, .26, .075), (.5, .1, .05), (.34, .035, .035), (.18, .09, .035), (.1, .24, .035)], [(.565, .7, .022), (.565, .95, .022)], [(.095, .06, .022), (.095, .31, .022)]]),
    'T': (.78, [[(.39, 0, A), (.39, 1, A)], bar(.22, .56, .028), bar(.04, .74, .965, .035), [(.05, .72, .022), (.05, 1, .03)], [(.73, .72, .022), (.73, 1, .03)]]),
    'W': (1.16, [[(.14, .97, A), (.38, .04, A*.8)], [(.38, .04, B), (.58, .9, B)], [(.56, .97, A), (.8, .04, A*.8)], [(.8, .04, B), (1.02, .97, B)], bar(.0, .28, .972), bar(.44, .68, .972), bar(.92, 1.12, .972)]),
    'L': (.72, stem(.2)+[bar(.2, .66, .035, .035), [(.65, 0, .03), (.65, .27, .022)]]), 'M': (1.14, [[(.16, 0, B), (.16, 1, B)], bar(.03, .3, .028), [(.18, .97, A), (.55, .06, A*.7)], [(.55, .06, B), (.9, .97, B)], [(.92, 0, A), (.92, 1, A)], bar(.77, 1.07, .028), bar(.03, .24, .972), bar(.86, 1.07, .972)]),
    'N': (1.0, [[(.18, 0, B), (.18, 1, B)], bar(.05, .31, .028), bar(.02, .24, .972), [(.2, .95, A), (.78, .05, A*.8)], [(.8, 0, B), (.8, 1, B)], bar(.67, .93, .972)]), 'I': (.42, stem(.21)), 'Y': (.88, [[(.44, 0, A), (.44, .5, A)], bar(.27, .61, .028), [(.44, .5, A*.8), (.14, .97, A*.9)], [(.44, .5, B), (.74, .97, B)], bar(.0, .3, .972), bar(.62, .86, .972)]), ' ': (.42, [])}


def stroke(w, pts, T, d0, d1, mat, side=None, grow=0.):
    """A flat ribbon with the given half widths, thick from d0 to d1."""
    n = len(pts); P = [np.array(p[:2], float) for p in pts]; E = []
    for i in range(n):
        a, b = P[max(0, i-1)], P[min(n-1, i+1)]
        if n > 3 and np.linalg.norm(P[0]-P[-1]) < 1e-6 and i in (0, n-1): a, b = P[-2], P[1]
        t = (b-a)/np.linalg.norm(b-a); m = np.array([-t[1], t[0]])*(pts[i][2]+grow); e = t*grow*(-1 if i == 0 else 1 if i == n-1 else 0); E.append((T(*(P[i]+m+e)), T(*(P[i]-m+e))))
    for (a, b), (c, d) in zip(E, E[1:]):
        out(w, [w.pt(*a, d1), w.pt(*b, d1), w.pt(*d, d1), w.pt(*c, d1)], mat, **DD)
        if side:
            q = [w.pt(*a, d0), w.pt(*b, d0), w.pt(*d, d0), w.pt(*c, d0)]; k = np.cross(q[1]-q[0], q[3]-q[0]); w.s.quad(q if np.dot(k, w.n) < 0 else [q[1], q[0], q[3], q[2]], side, **DD); mid = (np.array(w.pt(*a, 0))+w.pt(*d, 0))/2
            for u, v in ((a, c), (b, d)): q = [w.pt(*u, d0), w.pt(*v, d0), w.pt(*v, d1), w.pt(*u, d1)]; k = np.cross(q[1]-q[0], q[3]-q[0]); w.s.quad(q if np.dot(k, q[0]-mid) > 0 else [q[1], q[0], q[3], q[2]], side, **DD)
    if side:
        for (a, b), o in ((E[0], E[1]), (E[-1], E[-2])): q = [w.pt(*a, d0), w.pt(*b, d0), w.pt(*b, d1), w.pt(*a, d1)]; k = np.cross(q[1]-q[0], q[3]-q[0]); w.s.quad(q if np.dot(k, q[0]-w.pt(*o[0], d0)) > 0 else [q[1], q[0], q[3], q[2]], side, **DD)


def letter(w, ch, T, d0, d1, mat, back=None, edge_=.05):
    for p in GLYPH[ch][1]:
        if back: stroke(w, p, T, d0, d1-.015, back, back, edge_)
        stroke(w, p, T, d1-.015, d1, mat)


def build(s):
    w = edge(s, (0, 0), (L, 0), 0); g1 = H(L)-BASE; m = L/2
    for x, g in ((0, 0), (L, g1)):
        lathe(s, (x, 0, g), [(.3, -.3), (.3, .04), (.2, .06), (.17, .5), (.16, ZH+.25-g), (.2, ZH+.27-g), (.2, ZH+.34-g), (.1, ZH+.42-g), (0, ZH+.46-g)], IR, 18, dens=.15); [lathe(s, (x, 0, z), [(.16, -.09), (.22, -.07), (.22, .07), (.16, .09)], IR, 16, dens=.2) for z in (ZL, ZH)]
    for z in (ZL, ZH): tube(s, [(0, 0, z), (L, 0, z)], .055, IR, 8, dens=.15)
    n = 16; e = (L-.5)/n
    for i in range(n): x0, x1 = .25+i*e, .25+(i+1)*e; tube(s, [(x0, 0, ZL if i % 2 else ZH), (x1, 0, ZH if i % 2 else ZL)], .03, IR, 5, dens=.2); tube(s, [(x0, 0, ZH if i % 2 else ZL), (x1, 0, ZL if i % 2 else ZH)], .022, IR, 5, dens=.2)
    # ROCHESTER: tall first and last letters, black edges
    word = 'ROCHESTER'; hs = [1.62]+[1.22]*7+[1.62]; tot = sum(GLYPH[c][0]*h for c, h in zip(word, hs)); k = 12.3/tot; u = m-6.15
    for c, h in zip(word, hs):
        W = GLYPH[c][0]*h*k; z0 = ZL+.45-h/2+(.08 if h > 1.5 else 0); letter(w, c, lambda x, y, u=u, h=h, z0=z0: (u+x*h*k, z0+y*h), .1, .3, GO, IR); u += W
    # WELCOME on its curved board
    R = 4.9; zc = 8.98-R; q = lambda t, r: (m-.15+r*math.sin(t), zc+r*math.cos(t)); hb = math.radians(37); N = 22; arc = lambda a, r: [(*q(-a+2*a*i/N, r), 0) for i in range(N+1)]
    for r, a, d0, d1, mt, bk in ((.5, hb+.012, .06, .15, GO, IR), (.455, hb, .15, .165, NV, None)): stroke(w, [(x, z, r) for x, z, _ in arc(a, R)], lambda x, y: (x, y), d0, d1, mt, bk)
    word = 'WELCOME'; h = .5; gap = .1; tot = sum(GLYPH[c][0]*h+gap for c in word)-gap; x = -tot/2
    for c in word:
        W = GLYPH[c][0]*h; t = (x+W/2)/R; cs, sn = math.cos(t), math.sin(t); o = q(t, R); T = lambda a, b, W=W, cs=cs, sn=sn, o=o: (o[0]+(a*h-W/2)*cs+(b-.5)*h*sn, o[1]-(a*h-W/2)*sn+(b-.5)*h*cs); [stroke(w, p, T, .165, .178, CR) for p in GLYPH[c][1]]; x += W+gap
    for g in (-1, 1): o = q(g*math.radians(32.5), R); f = [(0, -.11), (.11, 0), (0, .11), (-.11, 0)]; out(w, [w.pt(o[0]+a, o[1]+b, .178) for a, b in f], GO, **DD)
    for t in (-28, -17, -6, 6, 17, 28): a = q(math.radians(t), R-.35); tube(s, [w.pt(a[0], a[1], .03), w.pt(a[0], ZH, .0)], .028, IR, 5, dens=.2)
    # CENTER CITY below
    z0, z1 = 5.86, 6.46; w.box(m-2.03, m+2.03, z0-.03, z1+.03, .0, .1, GO, 'flrtb', **K); w.box(m-2., m+2., z0, z1, .1, .115, NV, 'flrtb', **K); w.box(m-2.03, m+2.03, z0-.03, z1+.03, -.02, 0, IR, 'lrtb', **K); edge(s, (m+2.03, .02), (m-2.03, .02), 9).face(0, 4.06, z0-.03, z1+.03, 0, IR, **K)
    word = 'CENTER CITY'; h = .32; gap = .055; tot = sum(GLYPH[c][0]*h+gap for c in word)-gap; x = m-tot/2
    for c in word: T = lambda a, b, x=x: (x+a*h, (z0+z1)/2+(b-.5)*h); [stroke(w, p, T, .115, .126, CR) for p in GLYPH[c][1]]; x += GLYPH[c][0]*h+gap
    for u in (m-1.7, m-.6, m+.6, m+1.7): tube(s, [w.pt(u, z1, .03), w.pt(u, ZL, .0)], .025, IR, 5, dens=.2)
    # medallions
    for u in (.95, L-.95):
        z = (ZL+ZH)/2; lathe_ = 28; P = [(u+.56*math.cos(2*math.pi*i/lathe_), z+.56*math.sin(2*math.pi*i/lathe_)) for i in range(lathe_)]
        for p, q_ in zip(P, P[1:]+P[:1]): out(w, [w.pt(*p, .16), w.pt(*q_, .16), w.pt(u, z, .16), w.pt(u, z, .16)], MD, **DD); a, b = w.pt(*p, .04), w.pt(*q_, .04); c = w.pt(u, z, .04); s.quad([b, a, c, c], IR, **DD); s.quad([a, b, w.pt(*q_, .16), w.pt(*p, .16)], IR, **DD)
        [ring(w, u, z, a, b, .175, .16, CR, 0, 2*math.pi, 28) for a, b in ((.5, .54), (.3, .33))]; [ring(w, u+.17*math.cos(t), z+.17*math.sin(t), .05, .09, .175, .16, CR, 0, 2*math.pi, 10) for t in [2*math.pi*i/5+math.pi/2 for i in range(5)]]


TINT = {IR: '14191d', GO: 'c49a45', NV: '1f2b33', CR: 'e6e1d3', MD: 'b98f45'}
ROUGH = {IR: .5, GO: .45, NV: .6, CR: .7, MD: .5}
SITE = dict(id='roc-welcome-arch', unmapped=True, name='Welcome to Rochester arch', origin=P0, deg=DEG, base=BASE, build=build, seed=490, solids=[(7.6, [(x-.2, -.2), (x+.2, -.2), (x+.2, .2), (x-.2, .2)]) for x in (0, L)], clear=[[(x-1, -1), (x+1, -1), (x+1, 1), (x-1, 1)] for x in (0, L)])
