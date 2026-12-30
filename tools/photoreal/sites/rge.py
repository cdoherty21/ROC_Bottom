"""RG&E Building, 89 East Avenue (1926): pale stone office block with flat arches at the street, paired windows and a two-storey colonnade under the cornice.

Outline: OSM way 127291695 (ODbL). Heights: USGS LiDAR (front 46.3 m, rear 37.1 m, penthouse 60 m). The front is read by eye off a straight-on photograph on LoopNet and an entrance photograph in CITY Magazine (December 2026);
no photo pixels are used. The west side and the red roof follow an aerial photograph on Riedman's site (2025); the east side and the rear are estimates in the same brick.
Building frame: origin at the east end of the East Avenue front, x west along it, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube, ring, disc
from downtown import K
from midtown import local
from towers import edge
from civic import cells, over, Q
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-449.652, 437.413), (-479.035, 448.553), (-495.428, 405.575), (-466.043, 394.445)]; O = local(P, P[0], P[1]); BASE = 11.6
S, SD, MB, SP, FR, IR, BK, RT = ('rge_'+n for n in ('stone', 'trim', 'marble', 'spandrel', 'frame', 'iron', 'brick', 'tile'))
TINT = {S: 'aca79c', SD: 'b5b0a5', MB: 'b7bab4', SP: '33383c', FR: '2e3134', IR: '1d1f21', BK: '8f826f', RT: '6e2b26'}
PAINT = {S: ('pale', [1.06, 1.03, .97], .8, 1), SD: ('pale', [1.1, 1.07, 1.0], .8, 1), MB: ('pale', [1.05, 1.1, 1.06], .35, .45), BK: ('pale', [.92, .84, .72], .9, 1)}
ROUGH = {SP: .45, FR: .45, IR: .4, RT: .5}
L = O[1][0]; Y = O[2][1]; YF = 26.; TOP, REAR = 46.3, 37.1; E5 = (L-1.4)/5; B5 = [.7+(i+.5)*E5 for i in range(5)]; W10 = [c+g*1.33 for c in B5 for g in (-1, 1)]
ROWS = ((15.0, 17.4), (19.1, 21.5), (23.2, 25.6), (27.3, 29.7), (31.4, 33.8))


def win(w, c, lo, hi, h=.95, d=0.):
    sc.glass(w, c-h, c+h, lo, hi, d-.24, 0, (c-h-.9, lo-.9), float(sc.rng.choice([0, .2, .4, .5])), None); w.box(c-.04, c+.04, lo, hi, d-.24, d-.15, FR, 'flr', dens=.25)


def seg(c, z, h, r): return [(c-h+2*h*i/10, z+r*(1-((i-5)/5)**2)) for i in range(11)]


def middle(w, l, C, panels=True, mat=S):
    zs = [14.6]+[(ROWS[i][1]+ROWS[i+1][0])/2 for i in range(4)]+[35.0]
    for (lo, hi), a, b in zip(ROWS, zs, zs[1:]):
        cells(w, 0, l, a, b, mat, [(c, .95, lo, hi, 0) for c in C], 0, .28); [win(w, c, lo, hi) for c in C]; [w.box(c-1.05, c+1.05, lo-.16, lo, 0, .1, SD, 'flrtb', **K) for c in C]
    if panels: [w.box(c-.8, c+.8, a[1]+.45, b[0]-.5, 0, .05, SD, 'flrtb', **K) for c in C for a, b in zip(ROWS, ROWS[1:])]


def front(s):
    w = edge(s, O[0], O[1], 1)
    # street arches, two rows of windows, pilasters
    g = -.6; h = 2.05; w.face(0, B5[0]-h, g, 6.4, 0, S, **Q); w.face(B5[-1]+h, L, g, 6.4, 0, S, **Q); [w.face(B5[i]+h, B5[i+1]-h, g, 6.4, 0, S, **Q) for i in range(4)]
    for i, c in enumerate(B5):
        over(w, seg(c, 4.7, h, .85), 6.4, S, 0, .5); [w.side(c+k*h, g, 4.7, -.5, 0, S, k < 0, **Q) for k in (-1, 1)]; w.face(c-h, c+h, 3.2, 5.6, -.48, MB, **K); door = i == 4
        lights(w, c-h, c+h, 0. if door else .5, 3.2, -.4, IR, None, 4 if door else 3, .78, 2., .11); w.box(c-h, c+h, 3.15, 3.3, -.48, -.25, IR, 'ftb', **K); door or w.face(c-h, c+h, g, .5, -.42, S, **K)
        if door: q = lambda r, d: [w.pt(c+r*math.cos(t*math.pi/8), 4.45+r*math.sin(t*math.pi/8), d) for t in range(16)]; f = q(.42, -.38); m = w.pt(c, 4.45, -.38); [s.quad([m, f[t], f[(t+1) % 16], f[(t+1) % 16]], SD, **K) for t in range(16)]; w.box(c-.02, c+.02, 4.45, 4.78, -.38, -.35, IR, 'f', **K); w.box(c, c+.24, 4.43, 4.47, -.38, -.35, IR, 'f', **K)
    for a, b, (lo, hi) in ((6.4, 10.2, (6.9, 9.2)), (10.2, 14.2, (11., 13.3))): cells(w, 0, L, a, b, S, [(c, .95, lo, hi, 0) for c in W10], 0, .28); [win(w, c, lo, hi) for c in W10]
    w.box(-.1, L+.1, 14.2, 14.6, -.05, .28, SD, 'flrtb', **K)
    for i in range(6): c = .7+i*E5; a, b = max(0, c-.55), min(L, c+.55); w.box(a, b, .8, 13.5, 0, .16, SD, 'flr', **K); w.box(a-.06, b+.06, g, .8, 0, .24, S, 'flrt', **K); w.box(a-.08, b+.08, 13.5, 14.2, 0, .24, SD, 'flrb', **K)
    middle(w, L, W10); w.box(-.08, L+.08, 34.8, 35.3, -.05, .3, SD, 'flrtb', **K)
    # colonnade: windows two storeys tall with a dark panel, half columns between
    cells(w, 0, L, 35.0, 43.2, S, [(c, .98, 35.8, 42.3, 0) for c in W10], 0, .5)
    for c in W10: win(w, c, 35.8, 38.1, .98, -.15); win(w, c, 40.0, 42.3, .98, -.15); w.face(c-.98, c+.98, 38.1, 40., -.36, SP, **K)
    for i in range(1, 5): c = .7+i*E5; x, y, _ = w.pt(c, 0, .12); tube(s, [(x, y, 35.5), (x, y, 42.4)], .36, SD, 12); w.box(c-.45, c+.45, 42.4, 42.8, 0, .55, SD, 'flrtb', **K); w.box(c-.45, c+.45, 35.3, 35.6, 0, .55, SD, 'flrt', **K)
    for c in B5: x, y, _ = w.pt(c, 0, .08); tube(s, [(x, y, 35.5), (x, y, 42.4)], .24, SD, 10)
    crown(w, L)
    w.sign('name', .7+E5*4.98, 2.95, .19, .95, .5); w.sign('no', .7+E5*4.98, 2.35, .19, .95, .45)


def crown(w, l):
    w.extrude(0, l, [(.0, 43.2), (.12, 43.3), (.12, 43.9), (.5, 44.3), (.85, 44.4), (.95, 45.0), (.95, 45.15), (-.3, 45.2)], SD, 1, 1, **K); [w.box(i*l/n-.12, i*l/n+.12, 43.95, 44.3, .1, .45, SD, 'flrb', dens=.3) for n in (round(l/.8),) for i in range(1, n)]
    w.box(-.1, l+.1, 46.1, TOP, -.05, .4, SD, 'flrtb', **K); w.box(-.1, l+.1, 45.15, 45.4, -.05, .4, SD, 'flrt', **K); n = max(1, round(l/6)); [w.box(max(-.1, i*l/n-.45), min(l+.1, i*l/n+.45), 45.4, 46.1, -.05, .4, S, 'flr', **K) for i in range(n+1)]; k = round(l/.42); [w.box((i+.5)*l/k-.08, (i+.5)*l/k+.08, 45.4, 46.1, .08, .26, SD, 'flr', dens=.15) for i in range(k)]


def plain(s, a, b, z, seed, C0=1.6):
    w = edge(s, a, b, seed); l = math.dist(a, b); n = max(1, round(l/4.6)); C = [(i+.5)*l/n for i in range(n)]; w.face(0, l, -.6, 6.4, 0, BK, **Q)
    for p, q, (lo, hi) in ((6.4, 10.2, (6.9, 9.2)), (10.2, 14.6, (11., 13.3))): cells(w, 0, l, p, q, BK, [(c, .95, lo, hi, 0) for c in C], 0, .28); [win(w, c, lo, hi) for c in C]
    middle(w, l, C, False, BK)
    if z > 40: cells(w, 0, l, 35., 39.2, BK, [(c, .95, 35.8, 38.1, 0) for c in C], 0, .28); cells(w, 0, l, 39.2, 43.2, BK, [(c, .95, 40., 42.3, 0) for c in C], 0, .28); [win(w, c, *r) for c in C for r in ((35.8, 38.1), (40., 42.3))]; crown(w, l)
    else: w.face(0, l, 35., z, 0, BK, **Q); w.box(0, l, z-.4, z+.15, -.4, .25, SD, 'flrtb', **K)


def west(s):
    """West side, off an aerial photograph: tan brick with light bands, two single columns of windows, then groups of three at the lower rear."""
    w = edge(s, O[1], O[2], 11); l = math.dist(O[1], O[2]); zs = [(lo, hi) for lo, hi in ((6.9, 9.2), (11., 13.3))+ROWS]; T3 = [YF+(i+.5)*(l-YF)/3+g*1.95 for i in range(3) for g in (-1, 0, 1)]; z = 6.2; w.face(0, l, -.6, z, 0, BK, **Q)
    for i, (lo, hi) in enumerate(zs): t = (hi+zs[i+1][0])/2 if i < len(zs)-1 else REAR; C = [3., 23.4]+(T3 if i else T3); cells(w, 0, l, z, t, BK, [(c, .8, lo, hi, 0) for c in C], 0, .25); [win(w, c, lo, hi, .8) for c in C]; z = t
    for lo, hi, t in ((38.2, 40.4, 41.), (41.4, 43.2, 44.)): cells(w, 0, YF, z, t, BK, [(c, .8, lo, hi, 0) for c in (3., 23.4)], 0, .25); [win(w, c, lo, hi, .8) for c in (3., 23.4)]; z = t
    w.face(0, YF, z, 45.2, 0, BK, **Q); w.box(0, YF, 45.15, TOP, -.4, .05, SD, 'flrtb', **K); [w.box(a, b, q, q+.5, 0, .03, SD, 'flrtb', **K) for a, b, q in ((0, YF, 10.), (0, YF, 34.6), (0, YF, 43.4))]; w.box(YF, l, REAR-.3, REAR+.15, -.4, .15, SD, 'flrtb', **K); [w.box(u-.35, u+.35, .5, 43.4, 0, .025, SD, 'flr', **K) for u in (6.2, YF)]


def build(s):
    front(s); west(s); plain(s, O[2], O[3], REAR, 15); plain(s, O[3], (0, YF), REAR, 17); plain(s, (0, YF), O[0], TOP, 19)
    w = edge(s, (L, YF), (0, YF), 21); w.face(0, L, REAR-.4, 45.2, 0, S, **Q); w.box(0, L, 45.15, TOP, -.3, .05, SD, 'flrtb', **K)
    flat_roof(s, [(0, 0), (L, 0), (L, YF), (0, YF)], 45.2, 'roof'); flat_roof(s, [(0, YF), (L, YF), O[2], O[3]], REAR-.2, 'roof'); prism(s, [(4, 6), (L-3, 6), (L-3, 22), (4, 22)], 45.1, 49.4, S, .2, 'roof')
    H = [(18.5, 6.5), (L-.02, 6.5), (L-.02, 22.5), (18.5, 22.5)]; prism(s, H, 45.1, 57.5, BK, .2, 'roof'); r0 = [(18.1, 6.1, 57.6), (L+.4, 6.1, 57.6), (L+.4, 22.9, 57.6), (18.1, 22.9, 57.6)]; a, b = ((18.5+L)/2, 11.5, 60.8), ((18.5+L)/2, 17.5, 60.8); s.quad(r0[::-1], SD, **K); [s.quad(q, RT, **K) for q in ([r0[0], r0[1], a, a], [r0[1], r0[2], b, a], [r0[2], r0[3], b, b], [r0[3], r0[0], a, b])]; w = edge(s, H[0], H[1], 23); c = 5.4; f = [w.pt(c+.75*math.cos(t*math.pi/8), 54.2+.75*math.sin(t*math.pi/8), .04) for t in range(16)]; m = w.pt(c, 54.2, .04); [s.quad([m, f[t], f[(t+1) % 16], f[(t+1) % 16]], SP, **K) for t in range(16)]; x, y, _ = w.pt(2.2, 0, -2); tube(s, [(x, y-2, 58), (x, y-2, 73)], .1, IR, 5, .04)


SITE = dict(id='osm-way-127291695', name='RG&E Building', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1926, solids=[(REAR, O), (TOP, [(0, 0), (L, 0), (L, YF), (0, YF)]), (60., [(18.5, 6.5), (L, 6.5), (L, 22.5), (18.5, 22.5)])])
