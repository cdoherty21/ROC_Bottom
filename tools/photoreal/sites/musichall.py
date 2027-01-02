"""Water Street Music Hall, 204 North Water Street: orange brick warehouse with curved windows filled with glass block, a corner door under a tall MUSIC HALL sign and red letters on the roof.

Outline: OSM way 108356298 (ODbL), with the corner cut for the entrance as the aerial photograph shows. No survey height is on file: the height is counted from the storeys in photographs and is an estimate. Water Street and Cumberland Street sides are read by eye off two visitors' photographs; no photo pixels are used.
The east and south walls and the roof machines are estimates.
Building frame: origin at the north end of the Water Street front, x south along it, y into the block, z from the sidewalk.
"""
import math
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from village import frame_of, lights
import lofts as F

P = [(-1249.0, 877.1), (-1243.7, 862.2), (-1211.8, 878.6), (-1220.1, 893.2)]; O = local(P, P[0], P[1]); BASE = 1.0; CUT = 3.1
B, SB, ST, BK, GB, LN, PU, LM, GY, WH, RD, IR, WR = ('musichall_'+n for n in ('brick', 'side', 'stone', 'base', 'glassblock', 'joint', 'purple', 'lime', 'panel', 'rim', 'red', 'iron', 'roofwhite'))
TINT = {B: 'a65a38', SB: '94583c', ST: '8d7460', BK: '242426', GB: '8fa39c', LN: '5f6d69', PU: '5b2f7c', LM: '84a92a', GY: '8b8d90', WH: 'd9d9d4', RD: 'a81f1c', IR: '2a2c2e', WR: 'bdbdb8'}
PAINT = {B: ('common', [1.42, .8, .5], .88, 1), SB: ('common', [1.26, .78, .54], .9, 1), BK: ('pale', [.24, .24, .25], .8, 1), WR: ('pale', [1.25, 1.25, 1.22], .9, .45)}
ROUGH = {GB: .25, PU: .45, LM: .5, GY: .5, RD: .5, IR: .5}
L = O[1][0]; X = [(CUT, 0), O[1], O[2], O[3], (0, CUT)]; G, TOP = -1.2, 10.9


def panes(w, c, h, lo, hi, d):
    """Glass block with its joints."""
    w.face(c-h, c+h, lo, hi, d, GB, dens=.08)
    for i in range(1, max(2, round(2*h/.4))): u = c-h+2*h*i/max(2, round(2*h/.4)); w.box(u-.012, u+.012, lo, hi, d, d+.012, LN, 'f', dens=.05)
    n = round((hi-lo)/.4); [w.box(c-h, c+h, lo+(hi-lo)*i/n-.012, lo+(hi-lo)*i/n+.012, d, d+.014, LN, 'f', dens=.05) for i in range(1, n)]


def wall(w, l, n, mat=B, door=()):
    """Two tall storeys of curved windows over a black stone base."""
    e = l/n; C = [(i+.5)*e for i in range(n)]; h = min(.95, e/2-.6); w.face(0, l, G, 1.3, .1, BK, **Q); w.side(0, G, 1.3, 0, .1, BK, False, **K); w.side(l, G, 1.3, 0, .1, BK, True, **K); w.box(0, l, 1.3, 1.48, 0, .16, BK, 'flrtb', **K)
    F.seg(w, 0, l, 1.3, 5.3, mat, C, h, 2.0, 4.1, .28, 1, IR, 0, .26, ST, mat, .36, GB); F.seg(w, 0, l, 5.3, 9.6, mat, C, h, 6.2, 8.4, .28, 1, IR, 0, .26, ST, mat, .36, GB); [panes(w, c, h, lo, hi, -.245) for c in C for lo, hi in ((2.0, 4.38), (6.2, 8.68))]
    F.belt(w, 0, l, 5.25, .18, .07, mat); w.face(0, l, 9.6, TOP, 0, mat, **Q); F.dentils(w, 0, l, 9.75, mat, .55, .35, .13); F.belt(w, 0, l, 10.1, .22, .2, mat); F.belt(w, 0, l, 10.32, .14, .27, mat); F.coping(w, l, TOP, IR)
    for i in door: c = C[i]; w.box(c-.85, c+.85, .05, 2.35, .1, .16, IR, 'flrt', **K); w.box(c-.02, c+.02, .05, 2.3, .16, .18, ST, 'f', dens=.05)


def build(s):
    w = edge(s, X[0], X[1], 1); wall(w, L-CUT, 4)
    l = math.dist(X[3], X[4]); w = edge(s, X[3], X[4], 2); wall(w, l, 8, B, (3,)); a = l-13.5                                                # the roof sign toward Cumberland Street
    w.sign('roof', a+5.6, TOP+1.35, -.56, 10.4, 1.35); [w.box(a, a+11.2, z, z+.08, -.72, -.64, IR, 'flrtb', **K) for z in (TOP+.55, TOP+2.1)]; [tube(s, [w.pt(a+i*1.6, TOP-.6, -.7), w.pt(a+i*1.6, TOP+2.1, -.7)], .05, IR, 5) for i in range(8)]; [tube(s, [w.pt(a+i*1.6, TOP-.6, -2.2), w.pt(a+i*1.6, TOP+1.7, -.72)], .035, IR, 5) for i in range(8)]
    # the cut corner: steps, purple frame, lime doors, canopy and the upright sign
    w = edge(s, X[4], X[0], 3); l = math.dist(X[4], X[0]); c = l/2; z = .62; w.face(0, c-1.35, G, 4.6, 0, BK, **Q); w.face(c+1.35, l, G, 4.6, 0, BK, **Q); w.face(c-1.35, c+1.35, 3.55, 4.6, 0, BK, **Q); [w.side(c+g*1.35, G, 3.55, -.7, 0, PU, g < 0, **K) for g in (-1, 1)]; w.flat(c-1.35, c+1.35, 3.55, -.7, 0, PU, False, **K); w.flat(c-1.35, c+1.35, z, -.7, .0, BK, True, **K)
    for i in range(3): d = .35*(3-i); w.box(c-1.7, c+1.7, G if i == 0 else z*(i)/3, z*(i+1)/3, 0, d+.25, 'concrete' if 0 else ST, 'flrt', **K)
    w.face(c-1.35, c+1.35, 2.95, 3.55, -.6, PU, **K); lights(w, c-1.2, c+1.2, 3.0, 3.5, -.52, PU, None, 2, None, 2., .07)
    for p, q in ((c-1.22, c-.03), (c+.03, c+1.22)): w.box(p, q, z, 2.98, -.68, -.6, LM, 'flrt', **K); lights(w, p+.22, q-.22, 1.7, 2.65, -.56, LM, None, 1, None, 2., .05); w.box(p+.18, q-.18, .85, 1.45, -.6, -.57, LM, 'flrtb', **K)
    [w.box(c+g*1.28-.1, c+g*1.28+.1, z, 3.0, -.66, -.5, PU, 'flr', **K) for g in (-1, 0, 1)]; [tube(s, [w.pt(c+g*1.62, .1, 1.2), w.pt(c+g*1.62, 1.05, 1.2), w.pt(c+g*1.62, 1.6, .05)], .03, IR, 6) for g in (-1, 1)]
    w.face(0, l, 4.6, TOP, 0, B, **Q); F.belt(w, 0, l, 10.1, .22, .2, B); F.belt(w, 0, l, 10.32, .14, .27, B); F.coping(w, l, TOP, IR)
    h = .78; lo, hi = 4.5, 11.9; n = 8; arc = lambda r, k: [(c-r*math.cos(math.pi*i/n), (hi if k else lo)+(r if k else -r)*math.sin(math.pi*i/n)) for i in range(n+1)]                                      # rounded at both ends
    for r, d0, d1, m in ((h, .25, .85, WH), (h-.1, .85, .87, GY)):
        pts = arc(r, 1)+arc(r, 0)[::-1]; f = [w.pt(u, v, d1) for u, v in pts]; q = w.pt(c, (lo+hi)/2, d1)
        for i in range(len(f)): j = (i+1) % len(f); s.quad([q, f[j], f[i], f[i]], m, dens=.15); t = (w.pt(*pts[i], d0), w.pt(*pts[j], d0)); d0 < .5 and s.quad([f[i], f[j], t[1], t[0]], m, dens=.15); d0 < .5 and s.quad([w.pt(c, (lo+hi)/2, d0), t[0], t[1], t[1]], m, dens=.15)
    [w.box(c-.06, c+.06, v, v+.12, 0, .25, IR, 'flrtb', **K) for v in (5.2, 8.2, 10.4)]
    T = 'MUSIC HALL'; e = (hi-lo+.5)/len(T); [w.sign('m'+q.lower(), c, hi+.25-(i+.5)*e, .89, .95, e*.94) for i, q in enumerate(T) if q != ' ']
    w = edge(s, X[1], X[2], 4); l = math.dist(X[1], X[2]); w.face(0, l, G, 1.3, 0, SB, **Q); w.face(0, l, 1.3, TOP, 0, SB, **Q); F.coping(w, l, TOP, IR)                          # the neighbour stands against most of it
    w = edge(s, X[2], X[3], 5); wall(w, math.dist(X[2], X[3]), 4, SB, (1,))
    F.parapet(s, X, TOP, WR, SB, .8); F.box(s, 2.5, 6.5, 4.5, 8., TOP-.8, TOP+1.5, SB, 'roof', 80); F.units(s, [(5, 26, 2.2, 2., 1.2), (9, 14, 1.8, 1.6, 1.), (12, 20, 2.6, 2., 1.3)], TOP-.8)


SITE = dict(id='osm-way-108356298', name='Water Street Music Hall', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=204, also=['msft-global-0a50e20368d3f439a5da'], solids=[(TOP, X)])
