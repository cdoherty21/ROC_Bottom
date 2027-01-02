"""Hampton Inn & Suites, 101 South Union Street: five storeys of white and grey panels with big blue and taupe picture frames round the balconies, and Lila's on the corner (2023, CJS Architects).

Outline: OSM way 1095518452 (ODbL); its steps match the photograph frame for frame. The survey is older than the building: the height is five storeys scaled off the photograph. The Union Street side is read by eye off one photograph
(Rochester Business Journal, 2023) and the architects' drawing; no photo pixels are used. Names are plain lettering. The Adventure Place side follows the drawing, the west and south sides are estimates.
Building frame: origin at the south end of the Union Street side, x north along it, y into the block, z from the sidewalk.
"""
import math
from loopblock import *
from flats import seams

P = [(-263.5, -132.3), (-254.7, -112.8), (-257.8, -111.5), (-256.8, -109.2), (-256.2, -109.5), (-253.1, -102.6), (-253.7, -102.3), (-251.0, -96.3), (-250.3, -96.5), (-247.3, -89.8), (-247.9, -89.6), (-245.5, -84.1), (-244.9, -84.4), (-241.8, -77.5), (-242.4, -77.3), (-237.4, -66.1), (-239.8, -65.0), (-238.4, -62.0), (-236.0, -63.1), (-233.4, -57.3), (-240.9, -54.0), (-241.2, -54.6), (-252.1, -49.8), (-251.8, -49.1), (-258.6, -46.0), (-258.9, -46.8), (-265.5, -43.8), (-266.6, -46.2), (-274.4, -42.7), (-273.3, -40.3), (-278.3, -38.0), (-279.5, -40.6), (-278.0, -41.3), (-284.1, -54.8), (-269.2, -61.5), (-268.6, -60.1), (-257.9, -64.9), (-262.4, -74.8), (-274.3, -69.4), (-279.9, -81.8), (-266.6, -87.7), (-269.6, -94.3), (-269.2, -94.5), (-273.1, -103.3), (-274.7, -102.6), (-278.6, -111.3), (-276.8, -112.1), (-281.8, -123.4)]; O = local(P, P[0], P[1]); BASE = 8.4
M, TINT, PAINT, ROUGH = materials('hampton'); EX = {'white': 'c3c5c6', 'grey': '77828d', 'taupe': '8d857b', 'azure': '1f6fc0', 'deck': 'b9bcbe', 'dusk': '3a3f45'}; M.update({k: 'hampton_'+k for k in EX}); TINT.update({M[k]: v for k, v in EX.items()}); ROUGH.update({M[k]: .5 for k in EX})
F = (5.2, 8.35, 11.5, 14.65); T = 18.1


def panels(w, a, b, mat, wins, top=T, lo=4.5, pale=True):
    ops = [(c-.95, c+.95, z+.75, z+2.35) for c in wins for z in F]; cut(w, a, b, lo, top, ops, M[mat], .14); seams(w, a, b, lo, top, M['dusk'], [a+(b-a)*i/max(1, round((b-a)/2.9)) for i in range(1, max(1, round((b-a)/2.9)))], [z+.55 for z in F])
    for p, q, x, y in ops: window(w, p, q, x, y, M['frame'], -.11, 2, 0); pale and w.box(q+.05, q+.75, x, y, 0, .015, M['white' if mat != 'white' else 'grey'], 'flrtb', dens=.15)
    w.box(a-.02, b+.02, top, top+.1, -.35, .05, M['deck'], 'flrtb', **K)


def street(w, a, b, kind, door=None):
    """Ground floor: 'glass' lounge windows or a 'plain' wall."""
    if kind == 'plain': w.face(a, b, G, 4.5, 0, M['white'], **Q); seams(w, a, b, 0, 4.5, M['dusk'], [a+(b-a)*i/3 for i in (1, 2)], [2.3]); return
    w.face(a, b, G, .45, 0, M['dusk'], **K); w.face(a, b, 3.7, 4.5, 0, M['grey'], **K); w.flat(a, b, .45, -.2, 0, M['dusk'], True, **K); w.flat(a, b, 3.7, -.2, 0, M['grey'], False, **K); k = max(2, round((b-a)/1.5))
    w.side(a, .45, 3.7, -.2, 0, M['grey'], True, **K); w.side(b, .45, 3.7, -.2, 0, M['grey'], False, **K)
    lights(w, a, b, .45 if door is None else .03, 3.7, -.1, M['frame'], M['frame'], k, .76, 5., .08)


def build(s):
    n = len(O); E = [edge(s, O[i], O[(i+1) % n], 1+i) for i in range(n)]; l = [math.dist(O[i], O[(i+1) % n]) for i in range(n)]
    plain = lambda i, mat='white', lo=G, top=T: (E[i].face(0, l[i], lo, top, 0, M[mat], **Q), E[i].box(0, l[i], top, top+.1, -.35, .05, M['deck'], 'flrtb', **K))
    frame = lambda i, mat, back: portal(E[i], -.02, l[i]+.02, 4.5, T+.7, .55, M[mat], .6, M[back], F, M, True, 1.5, ceil=T-.54)
    panels(E[0], 0, l[0], 'white', [2.3, 6.4, 10.5, 14.6, 18.7]); street(E[0], 0, l[0], 'glass'); plain(1); plain(2)
    for i, mat, back in ((4, 'taupe', 'white'), (8, 'azure', 'grey'), (12, 'taupe', 'white')):
        frame(i, mat, back); street(E[i], 0, l[i], 'plain' if i == 12 else 'glass'); [plain(j, 'white', G, T) for j in (i-1, i+1)]
    for i, mat, c in ((6, 'white', [1.7, 4.9]), (10, 'white', [1.3])):
        pass
    panels(E[6], 0, l[6], 'white', [1.7, 4.9]); street(E[6], 0, l[6], 'glass'); E[10].face(0, l[10], G, T+.5, .01, M['white'], **Q); w = E[10]; lights(w, .7, 2.3, 4.9, T-1.4, .02, M['frame'], M['frame'], 1, None, 3., .08); [w.box(.7, 2.3, z-.35, z, .0, .05, M['dusk'], 'ftb', **K) for z in F[1:]]
    w.sign('hampton', 2.95, T-1., .12, 4.9, 1.1); w.sign('hampton2', 2.95, T-2.1, .12, 4.1, .85); w.box(2.7, 5.6, 2.9, 3.15, 0, 1.6, M['dusk'], 'flrtb', **K); lights(w, 2.9, 5.4, .03, 2.9, .03, M['frame'], M['frame'], 3, None, 4., .09)
    panels(E[14], 0, l[14], 'grey', [1.6, 4.9, 8.2, 11.], ); street(E[14], 0, l[14], 'glass')
    # glass slot, then the blue corner over the white porch of the restaurant
    for i in (15, 17): plain(i, 'grey')
    w = E[16]; w.face(0, l[16], G, T-.3, 0, M['dusk'], **K); lights(w, .1, l[16]-.1, 4.8, T-.6, .08, M['frame'], M['frame'], 2, None, 3., .09); [w.box(0, l[16], z-.3, z, 0, .12, M['dusk'], 'ftb', **K) for z in F]
    for i in (18, 19): portal(E[i], -.5 if i == 19 else -.02, l[i]+(.5 if i == 18 else .02), 7.6, T+1.3, .6, M['azure'], .7, M['white'], F[1:], M, True, 1.6, ceil=T-.54); w = E[i]; w.face(0, l[i], 4.5, 7.7, -1.6, M['white'], **Q); lights(w, .6, l[i]-.6, 5.25, 7.5, -1.5, M['frame'], M['frame'], 4, None, 3., .09); w.box(0, l[i], 4.3, 5.2, -1.6, .6, M['dusk'], 'ftb', **Q); glassrail(w, 0, l[i], 5.2, .55, M); w.box(0, l[i], 3.5, 4.3, -.5, .6, M['white'], 'flrtb', **Q); [w.box(u, u+.7, G, 3.5, -.1, .6, M['white'], 'flrb', **Q) for u in (0, l[i]-.7)]; lights(w, .7, l[i]-.7, .05, 3.5, -.4, M['frame'], M['frame'], 4, .76, 5., .09); w.face(0, l[i], G, .05, -.4, M['dusk'], **K); w.side(.7, .05, 3.5, -.4, 0, M['white'], True, **K); w.side(l[i]-.7, .05, 3.5, -.4, 0, M['white'], False, **K)
    E[18].sign('lilas', l[18]/2, 3.9, .64, 2.4, .6)
    # Adventure Place side: the same frames and panels, after the architects' drawing
    for i in range(20, 33):
        L = l[i]
        if i in (23, 28): frame(i, 'taupe' if i == 23 else 'azure', 'white'); street(E[i], 0, L, 'glass')
        elif L > 5: panels(E[i], 0, L, 'grey' if i < 25 else 'white', spread(0, L, max(1, int(L/3.6)), 1.9)); street(E[i], 0, L, 'glass')
        else: plain(i, 'white')
    for i in range(33, n): L = l[i]; (panels(E[i], 0, L, 'white' if i % 3 else 'grey', spread(0, L, max(1, int(L/3.7)), 1.9)), street(E[i], 0, L, 'plain')) if L > 5 else plain(i)
    r = T-.5; flat_roof(s, O, r); units(s, O, r, M)


SITE = dict(id='osm-way-1095518452', name='Hampton Inn & Suites Rochester Downtown', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=101, solids=[(T, O)])
