"""Court Street Garage: long brick parking garage on Court Street with paired openings, shops at the sidewalk and an arched entrance under curved balconies.

Outline: OSM way 108280721 (ODbL). Heights: USGS LiDAR (19.9 m, towers 22.5 and 26 m). The Court Street front is read by eye off two photographs in the City of Rochester's gallery; no photo pixels are used. The bays west of the
skyway repeat the photographed ones; the skyway itself, the back and the curved drive on the north are estimates or missing.
Building frame: origin at the west end of the Court Street front, x east along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import cells, over, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-932.495, 122.516), (-820.311, 142.835), (-821.941, 151.646), (-825.6, 150.97), (-825.818, 152.578), (-831.224, 152.524), (-835.851, 152.912), (-839.085, 153.613), (-842.767, 155.084), (-846.313, 157.251), (-849.333, 159.591), (-851.863, 162.493), (-854.072, 165.274), (-856.062, 168.282), (-857.259, 171.121), (-858.235, 174.275), (-861.141, 173.754), (-861.802, 177.099), (-873.006, 175.113), (-872.404, 171.715), (-903.383, 166.121), (-925.147, 162.185), (-925.784, 165.507), (-936.692, 163.623), (-936.033, 160.212), (-940.183, 159.463), (-934.093, 130.515)]
O = local(P, P[0], P[1]); BASE = 10.6
B, C, DK, WH, IR, YL, RL = ('courtgarage_'+n for n in ('brick', 'concrete', 'dark', 'white', 'iron', 'yellow', 'rail'))
TINT = {B: '5b403a', C: '9a948a', DK: '141516', WH: 'b5b8b8', IR: '27332f', YL: 'b98a12', RL: '7e8384'}
PAINT = {B: ('common', 4.3, .8, 1), C: ('pale', [.98, .94, .86], .9, 1)}
ROUGH = {DK: .9, WH: .5, IR: .5, YL: .5, RL: .5}
L = O[1][0]; TOP = 19.9; ROW = ((7.9, 9.6), (10.9, 12.6), (13.9, 15.6), (16.9, 18.4)); G = -.8


def bay(w, a, b, shops=True):
    """Brick bay between concrete joints: four openings on each parking level."""
    l = b-a; X = [a+l*f for f in (.16, .34, .66, .84)]; h = l*.066; z = 7.2
    for lo, hi in ROW:
        t = hi+.65 if hi < 18 else TOP; cells(w, a, b, z, t, B, [(c, h, lo, hi, 0) for c in X], 0, .9); z = t
        for c in X: w.face(c-h, c+h, lo, hi, -.9, DK, dens=.2); [w.box(c-h, c+h, lo+q, lo+q+.05, -.3, -.25, RL, 'ftb', dens=.2) for q in (.3, .6, .9)]
    cells(w, a, b, 4.2, 7.2, B, [(c, h*1.05, 5., 6.5, 0) for c in X], 0, .2)
    for c in X: lights(w, c-h*1.05, c+h*1.05, 5., 6.5, -.12, WH, None, 4, .5, 1.5, .05)
    cells(w, a, b, G, 4.2, B, [(c, h*1.25, .3, 2.7, 0) for c in X], 0, .3)
    for i, c in enumerate(X): lights(w, c-h*1.25, c+h*1.25, .3, 2.7, -.2, WH if shops else IR, None, 2, .75, 2., .08)
    for z in (4.2, 7.1): w.box(a, b, z, z+.18, 0, .07, C if z > 5 else B, 'flrtb', **K)
    if shops: q = [w.pt(a+l*.08, 3.1, 1.0), w.pt(b-l*.08, 3.1, 1.0), w.pt(b-l*.08, 3.75, .03), w.pt(a+l*.08, 3.75, .03)]; s = w.s; s.quad(q, IR, **K); s.quad(q[::-1], IR, **K)
    w.box(a-.02, b+.02, TOP-.35, TOP+.1, -.4, .16, IR, 'flrtb', **K)


def entrance(w, a, b):
    m, h = (a+b)/2, (b-a)/2-1.1; s = w.s; w.face(a, m-h, G, 7.9, 0, B, **Q); w.face(m+h, b, G, 7.9, 0, B, **Q); arc = [(m-h+2*h*i/12, 5.9+1.25*(1-((i-6)/6)**2)) for i in range(13)]; over(w, arc, 7.9, B, 0, .4); [w.side(m+k*h, G, 5.9, -.6, 0, B, k < 0, **Q) for k in (-1, 1)]
    w.face(m-h, m+h, 5., 7.2, -.6, DK, **K); n = 12; e = 2*h/n; top = lambda u: 5.9+1.25*(1-((u-m)/h)**2)
    for i in range(1, n): u = m-h+i*e; w.box(u-.07, u+.07, 5., top(u), -.35, -.2, WH, 'flr', dens=.25)
    w.box(m-h, m+h, 5.95, 6.08, -.35, -.18, WH, 'ftb', dens=.25); w.box(m-h, m+h, 3.5, 5., -.6, .12, C, 'flrtb', **K); w.sign('name', m, 4.62, .15, 6.4, .5)
    w.face(m-h, m+h, G, 3.5, -7., DK, **K); [w.side(m+k*h, G, 3.5, -7., -.6, C, k < 0, **K) for k in (-1, 1)]; w.flat(m-h, m+h, 3.5, -7., -.6, C, False, **K); [tube(s, [w.pt(m+k*h*.5-1.7, 2.75, -.4), w.pt(m+k*h*.5+1.7, 2.75, -.4)], .11, YL, 8) for k in (-1, 1)]
    X = [a+1.6, b-1.6]; z = 7.9; u0, u1 = a+2.9, b-2.9; r = (u1-u0)/2
    for lo, hi in ROW:
        t = hi+.65 if hi < 18 else TOP; cells(w, a, b, z, t, B, [(X[0], .85, lo, hi, 0), (m, r, lo, hi, 0), (X[1], .85, lo, hi, 0)], 0, .9); z = t
        w.face(a+.6, b-.6, lo-.05, hi+.05, -.9, DK, dens=.2); p = [(m-r+2*r*i/10, 1.15*(1-((i-5)/5)**2)) for i in range(11)]                     # curved balcony
        for (x0, d0), (x1, d1) in zip(p, p[1:]): s.quad([w.pt(x0, lo-.95, d0+.02), w.pt(x1, lo-.95, d1+.02), w.pt(x1, lo+.1, d1+.02), w.pt(x0, lo+.1, d0+.02)], B, **K); s.quad([w.pt(x0, lo+.1, d0+.02), w.pt(x1, lo+.1, d1+.02), w.pt(x1, lo+.1, -.4), w.pt(x0, lo+.1, -.4)], C, **K); s.quad([w.pt(x1, lo-.95, d1+.02), w.pt(x0, lo-.95, d0+.02), w.pt(x0, lo-.95, 0), w.pt(x1, lo-.95, 0)], C, **K); [tube(s, [w.pt(x0, lo+q, d0-.05), w.pt(x1, lo+q, d1-.05)], .03, RL, 4) for q in (.4, .75)]
    w.box(a, b, TOP-.35, TOP+.1, -.4, .16, IR, 'flrtb', **K)


def build(s):
    w = edge(s, O[0], O[1], 1); e = 13.85; x1 = 97.; N = 7
    for i in range(N): a = x1-(i+1)*e; entrance(w, a, a+e) if i == 1 else bay(w, a, a+e, i in (0, 2, 3))
    for i in range(N+1): c = x1-i*e; w.box(max(0, c-.35), c+.35, G, TOP+.1, 0, .12, C, 'flrt', **K)
    # open stair with concrete landings, then the taller brick tower at the east end
    w.face(x1, 102.4, G, 19.4, -1.6, DK, **K); w.side(x1, G, TOP, -1.6, 0, B, True, **K); [w.box(x1, 102.4, z, z+1.15, -1.6, .1, C, 'ftb', **K) for z in (3.4, 6.7, 9.9, 13., 16.1, 19.2)]; lights(w, x1+.3, 102.2, 0, 3.4, -.6, WH, None, 3, .7, 2., .08)
    T = [(102.4, 0), (L, 0), O[2], (102.4, O[2][1])]; prism(s, T, G, 26., B, .3, 'roof'); w.box(102.3, L+.1, 25.7, 26.1, -.3, .16, IR, 'flrtb', **K); [w.box(107.-.7, 107.+.7, z, z+2., .0, .03, DK, 'flrt', **K) for z in (8., 12., 16., 20.)]
    n = len(O)
    for i in range(1, n):
        a, b = O[i], O[(i+1) % n]; v = edge(s, a, b, 5+i); l = math.dist(a, b)
        if l < 9: v.face(0, l, G, TOP, 0, B, **Q); continue
        k = max(1, round(l/5.2)); X = [(j+.5)*l/k for j in range(k)]; v.face(0, l, G, 7.2, 0, B, **Q); z = 7.2
        for lo, hi in ROW:
            t = hi+.65 if hi < 18 else TOP; cells(v, 0, l, z, t, B, [(c, 1.7, lo, hi, 0) for c in X], 0, .9); z = t; [v.face(c-1.7, c+1.7, lo, hi, -.9, DK, dens=.2) for c in X]; [v.box(c-1.7, c+1.7, lo+q, lo+q+.05, -.3, -.25, RL, 'ftb', dens=.2) for c in X for q in (.35, .75)]
        v.box(0, l, TOP-.3, TOP+.1, -.4, .12, IR, 'flrtb', **K)
    flat_roof(s, O, TOP-.32, C); prism(s, [(O[23][0], O[23][1]-5.), (O[22][0], O[22][1]-5.), O[22], O[23]], TOP-1., 26., B, .3, 'roof')


SITE = dict(id='osm-way-108280721', name='Court Street Garage', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=108, solids=[(TOP, O), (26., [(102.4, 0), (L, 0), O[2], (102.4, O[2][1])])])
