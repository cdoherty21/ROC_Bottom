"""Five Star Bank Plaza, 100 Chestnut Street (1970): white precast grid over dark glass, recessed dark top-storey backing with projecting white precast fins, open ground floor on piers.

Outline: OSM way 108282592 (ODbL). Heights: USGS LiDAR (roof 86.7 m, penthouse 91.9 m). Grid, corners, top band and piers read by eye off photographs on Wikimedia Commons and the sites of
Rochester Downtown Development Corporation, Skyscraper Center, Five Star Bank and IDS Sign Systems; no photo pixels used. The sign contractor and bank
photos show the pale ribs continuing above the dark top-storey backing. South and west sides follow photographs, the other two repeat them. Dimensions and module count estimated.
Building frame: origin at the south-west corner, x along the south side, y north, z from the sidewalk.
"""
import math
import numpy as np
import scene as sc
from downtown import K
from midtown import local
from towers import edge
from fitzhugh import flat_roof
from deco import prism
from village import lights, frame_of

P = [(-531.772, 201.203), (-496.666, 201.323), (-496.837, 247.651), (-531.943, 247.531)]; O = local(P, P[0], P[1]); BASE = 11.2
C, DK, IR, PR = ('fivestar_'+n for n in ('precast', 'dark', 'iron', 'pier'))
TINT = {C: 'b4b6b6', DK: '1c1f22', IR: '2a2c2e', PR: '9fa1a1'}
PAINT = {C: ('pale', [1.02, 1.07, 1.12], .9, 1), PR: ('pale', [.9, .94, .98], .9, 1)}
ROUGH = {DK: .35, IR: .5}
Z0, Z1, F, N, TOP = 5.4, 12.0, 3.54, 19, 86.7; ZT = Z1+N*F; CR = .95                     # CR: glass corner


def face(s, a, b, n, sign, seed):
    w = edge(s, a, b, seed); L = math.dist(a, b); e = (L-2*CR)/n; lev = [(Z0+.75, Z1)]+[(Z1+k*F, Z1+(k+1)*F) for k in range(N)]
    for lo, hi in lev:
        z0, z1 = (lo, hi-.95) if lo < Z1 else (lo, hi-.95)
        for i in range(0, n, 3): j = min(n, i+3); sc.glass(w, CR+i*e, CR+j*e, z0, z1, -.42, 0, (CR+i*e-1, z0-.4), float(sc.rng.choice([0, 0, .15, .4])), None)
        w.box(-.1, L+.1, z1, hi, -.42, .1, C, 'ftb', dens=.4)
        for u0, u1 in ((.2, CR), (L-CR, L-.2)): sc.glass(w, u0, u1, z0, z1, -.2, 0, (u0-1, z0-.4), .1, None)
    for i in range(n+1): c = CR+i*e; w.box(c-.24, c+.24, Z0+.75, ZT-.95, -.42, 0, C, 'flr', dens=.4)
    w.box(-.05, L+.05, Z0, Z0+.75, -.42, .14, C, 'flrtb', **K)
    # The dark crown is between the precast fins, not a solid black ring.
    # Continue the vertical grid above the last floor band and place the backing
    # 0.5 m behind the rib face; the sign sits forward of both, as in the photos.
    w.face(.02, L-.02, ZT, TOP-.55, -.45, DK, **K)
    for i in range(n+1):
        c = CR+i*e
        w.box(c-.20, c+.20, ZT, TOP-.55, -.45, .05, C, 'flr', dens=.3)
    for u0, u1 in ((0., .20), (L-.20, L)):
        w.box(u0, u1, ZT, TOP-.55, -.45, .05, C, 'flr', dens=.3)
    w.box(-.08, L+.08, TOP-.55, TOP, -.6, .12, C, 'flrtb', **K)
    if sign:
        width, height, z = min(25.25, L*.72), 3.4, (ZT+TOP)/2-.3 # identical letters share one atlas pair
        # Individual raised letters have a narrow dark return behind them;
        # they must stay legible over the white ribs in bright daylight.
        w.sign('name_return', L/2, z, .086, width*1.035, height*1.09)
        w.sign('name', L/2, z, .12, width, height)


def build(s):
    for i, (n, g) in enumerate(((23, 1), (30, 0), (23, 0), (30, 1))): face(s, O[i], O[(i+1) % 4], n, g, i*5)
    X, Y = O[2]; flat_roof(s, O, TOP-.35, 'roof'); prism(s, [(12.8, 10), (24.6, 10), (24.6, 32.5), (12.8, 32.5)], TOP-.4, 91.9, DK, .3, 'roof'); s.quad([(0, 0, Z0+.02), (0, Y, Z0+.02), (X, Y, Z0+.02), (X, 0, Z0+.02)], C, dens=.25)
    m = 4.6; I = [(m, m), (X-m, m), (X-m, Y-m), (m, Y-m)]
    for i in range(4): a, b = I[i], I[(i+1) % 4]; w = edge(s, a, b, i); L = math.dist(a, b); w.box(0, L, -.6, .3, -.3, .05, PR, 'ft', **K); lights(w, 0, L, .3, Z0, 0, IR, None, round(L/2.2), .7, 3., .1)
    for x in np.linspace(1.1, X-1.1, 5):
        for y in np.linspace(1.1, Y-1.1, 6):
            if x < 2 or x > X-2 or y < 2 or y > Y-2:
                q = [(x-.75, y-.75), (x+.75, y-.75), (x+.75, y+.75), (x-.75, y+.75)]; [s.quad([(*q[i], -.6), (*q[(i+1) % 4], -.6), (*q[(i+1) % 4], Z0), (*q[i], Z0)], PR, **K) for i in range(4)]


PAVE = 10; m = 4.6; X, Y = O[2]
SITE = dict(id='osm-way-108282592', name='Five Star Bank Plaza', origin=P[0], deg=frame_of(P[0], P[1])[0], base=BASE, build=build, seed=1970, clear=[O],
            solids=[(TOP, O, Z0), (Z0, [(m, m), (X-m, m), (X-m, Y-m), (m, Y-m)])]+[(Z0, [(x-.75, y-.75), (x+.75, y-.75), (x+.75, y+.75), (x-.75, y+.75)]) for x in np.linspace(1.1, X-1.1, 5) for y in np.linspace(1.1, Y-1.1, 6) if x < 2 or x > X-2 or y < 2 or y > Y-2])
