"""Anthology, 336 East Avenue at Lawrence Street: a brick garage-like block, painted grey below and red above, with the music hall's steel canopy on the side street.

Outline: OSM way 127291667 (ODbL). Height: USGS LiDAR. The Lawrence Street side was read by eye off a photograph of the Rochester International Jazz Festival and a customer photograph; no photo pixels are used.
The East Avenue front carries the corner's pattern round and is an estimate, as are the north end of the side street wall and the back.
Building frame: origin at the Lawrence Street corner, x east along East Avenue, y north along Lawrence Street, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from village import lights, frame_of, cut

P = [(52.94, 267.101), (67.427, 261.094), (78.227, 289.684), (65.264, 295.0)]; O = local(P, P[0], P[1]); BASE = 8.15
R, GB, ST, FR, WB, PN, SS = ('anthology_'+n for n in ('red', 'grey', 'stone', 'steel', 'bars', 'panel', 'soffit'))
TINT = {R: '6b3a2a', GB: '5d5a54', ST: '9a9384', FR: '17181a', WB: 'a9a89f', PN: '4b4a47', SS: '2a2c30'}
PAINT = {R: ('common', 4.3, .88, 1), GB: ('common', 4.3, .75, .7), ST: ('pale', [1.0, .97, .88], .85, 1)}
ROUGH = {FR: .4, WB: .5, PN: .7, SS: .5}
L = O[1][0]; D = math.dist(P[3], P[0]); H = 11.0; G = -1.1; ZB = 4.55


def big(w, a, b, lo=5.05, hi=8.45):
    """Large upper window with a white grid of small panes, stone sill and head."""
    n = max(3, round((b-a)/.62)); m = 6; e = (b-a)/n; f = (hi-lo)/m; [sc.glass(w, a+i*(b-a)/3, a+(i+1)*(b-a)/3, lo, hi, -.24, 0, (a, lo-1), None, None) for i in range(3)]
    [w.box(a+i*e-.028, a+i*e+.028, lo, hi, -.25, -.19, WB, 'flr', dens=.12) for i in range(n+1)]; [w.box(a, b, lo+j*f-.028, lo+j*f+.028, -.25, -.19, WB, 'ftb', dens=.12) for j in range(m+1)]; w.box(a-.3, b+.3, lo-.24, lo, -.05, .14, ST, 'flrtb', **K); w.box(a-.2, b+.2, hi, hi+.26, 0, .07, ST, 'flrtb', **K)


def shop(w, a, b): n = round((b-a)/1.05); lights(w, a, b, .65, 3.05, -.2, FR, FR, n, None, 3., .08); w.face(a, b, G, .65, .03, ST, **K); w.box(a-.2, b+.2, 3.05, 4.1, 0, .05, PN, 'flrtb', **K)


def upper(w, a, b, wins): cut(w, a, b, ZB, H, [(p, q, 5.05, 8.45) for p, q in wins], R, .3); [big(w, *o) for o in wins]; w.box(a, b, ZB-.12, ZB+.12, 0, .12, ST, 'flrtb', **K); w.box(a, b, 9.35, 9.55, 0, .08, ST, 'flrtb', **K); w.box(a, b, H-.18, H+.06, -.35, .1, ST, 'flrtb', **K)


def lawrence(s, w):
    """u runs from the back of the building to East Avenue."""
    C = D-9.2; d0, d1 = C-8.6, C-4.4; cut(w, 0, D, G, ZB, [(d0, d1, .05, 4.2), (C+1.5, D-1.3, .65, 3.05), (3.2, 4.6, -.6, 1.8)], GB, .3)
    cut(w, 0, C, ZB, H, [(a, a+2.6, 5.6, 8.2) for a in (2.4, 7.2, C-8.0, C-3.6)], GB, .3); [(lights(w, a, a+2.6, 5.6, 8.2, -.2, FR, FR, 4, .5, 2., .08), w.box(a-.1, a+2.7, 5.45, 5.6, 0, .1, ST, 'flrtb', **K)) for a in (2.4, 7.2, C-8.0, C-3.6)]; w.box(0, C, H-.18, H+.06, -.35, .1, ST, 'flrtb', **K)
    upper(w, C, D, [(C+2.0, D-2.0)]); shop(w, C+1.5, D-1.3); w.box(C-.25, C+.25, G, H, 0, .12, GB, 'flr', **K)
    w.box(3.2, 4.6, -.6, 1.8, -.3, -.25, FR, 'f', **K); w.box(C-3.5, C-1.2, .3, 3.9, -.0, .04, PN, 'flrtb', **K); [w.box(C-2.9, C-1.9, 2.7+.12*i, 2.76+.12*i, .04, .08, FR, 'flrtb', dens=.15) for i in range(7)]
    # entrance set back under a steel canopy
    a, b, k = d0, d1, -1.5; lights(w, a, b, .05, 4.2, k, FR, FR, 4, .62, 3., .1); w.flat(a, b, .05, k, 0, ST, True, **K); w.flat(a, b, 4.2, k, -.3, SS, False, **K); [w.side(u, .05, 4.2, k, -.3, FR, g, **K) for u, g in ((a, True), (b, False))]; w.face(a, b, G, .05, 0, ST, **K)
    a, b, o, z = d0-.5, d1+.7, 2.0, 3.75; w.box(a, b, z, z+.32, o-.16, o, FR, 'flrtb', **K); w.box(a, b, z, z+.32, 0, .12, FR, 'flrtb', **K); [w.box(u-.08, u+.08, z, z+.3, .1, o-.1, FR, 'lrtb', **K) for u in (a+.08, a+(b-a)/3, a+(b-a)*2/3, b-.08)]; w.flat(a, b, z+.2, .1, o-.1, SS, False, **K); w.flat(a, b, z+.24, .1, o-.1, SS, True, **K); [tube(s, [w.pt(u, z+.3, o-.1), w.pt(u, 6.3, .03)], .03, FR, 5) for u in (a+.1, b-.1)]
    w.box(a+.5, b-.5, z+.32, z+.36, o-.12, o-.04, FR, 'ft', **K); w.sign('name', (a+b)/2, z+.76, o-.05, 4.3, .86)


def build(s):
    w = edge(s, O[0], O[1], 1); n = [(1.2, 4.7), (5.6, L-5.6), (L-4.7, L-1.2)]; upper(w, 0, L, n); cut(w, 0, L, G, ZB, [(1.2, 6.2, .65, 3.05), (6.9, 8.7, .05, 3.05), (9.4, L-1.2, .65, 3.05)], GB, .3); shop(w, 1.2, 6.2); shop(w, 9.4, L-1.2); lights(w, 6.9, 8.7, .05, 3.05, -.2, FR, FR, 2, .75, 3., .1); w.face(6.9, 8.7, G, .05, 0, ST, **K); w.box(6.6, 9.0, 3.05, 4.1, 0, .05, PN, 'flrtb', **K)
    v = edge(s, O[3], O[0], 30); lawrence(s, v)
    for i in (1, 2): a, b = O[i], O[i+1]; x = edge(s, a, b, 60+i); l = math.dist(a, b); x.face(0, l, G, H, 0, R, **Q); x.box(0, l, H-.18, H+.06, -.35, .06, ST, 'ftb', **K)
    flat_roof(s, O, H-.04)


SITE = dict(id='osm-way-127291667', name='Anthology', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=336, solids=[(H, O)])
