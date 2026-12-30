"""Hallman's Chevrolet, 200 East Avenue (1911, made streamline in 1937): black glass front, a rounded steel corner with the neon name and clock, and the great arched showroom window.

Outline: OSM ways 127291636, 127291681 and 127291633 (ODbL). Heights: USGS LiDAR. Layout and proportions read by eye off photographs at Driving for Deco (2018), WXXI (2025) and two listing pages; no photo pixels are used.
The clock face is plain: its red bar is not the maker's badge. The restaurant end past the second steel pier follows one photograph along the sidewalk, and the back is an estimate.
Building frame: origin at the mapped corner where the East Avenue front starts, x east along the front, y into the block, z from the sidewalk.
"""
import math
import scene as sc
from scene import tube
from downtown import K
from midtown import local
from towers import edge
from civic import Q, over, curve
from fitzhugh import flat_roof
from village import lights, frame_of

C, E, NE1, NE2, NE3, NE4, NE5, NB, MB, NW, A = (-237.956, 378.11), (-191.819, 360.803), (-187.494, 371.908), (-183.079, 370.204), (-182.248, 372.334), (-181.01, 371.851), (-178.127, 379.254), (-198.127, 386.979), (-212.865, 392.783), (-233.45, 400.826), (-240.344, 382.442)
O = local([C, E, NE1, NE2, NE3, NE4, NE5, NB, MB, NW, A], C, E); BASE = 9.02
T, JT, SV, SD, FR, WH, B, BL, CR, RED, GN = ('chevrolet_'+n for n in ('tile', 'joint', 'steel', 'steeldark', 'frame', 'white', 'brick', 'blue', 'cream', 'red', 'green'))
TINT = {T: '0c0e12', JT: '2a2d32', SV: 'a9adb0', SD: '6d7174', FR: '1b1c1e', WH: 'c9c7bf', B: '5a4034', BL: '16407c', CR: 'c8bd95', RED: 'a3201c', GN: '3e5c6e'}
PAINT = {T: ('pale', [.062, .072, .092], .1, .45), SV: ('pale', [.84, .92, 1.04], .2, .45), SD: ('pale', [.55, .61, .7], .26, .45), B: ('common', 4.3, .9, 1), WH: ('pale', [1.06, 1.07, 1.08], .6, .7), CR: ('pale', [1.12, 1.05, .82], .6, 1)}
ROUGH = {JT: .4, FR: .35, BL: .55, RED: .35, GN: .5}
L = O[1][0]; H = 11.2; G = -.6; XV = O[10][0]; CUT = 4.5; S1, W1 = (XV+CUT, 0.), (XV, CUT); PW = 1.05
ARC = math.dist(S1, W1); SAG = 1.05; R = (ARC*ARC/4+SAG*SAG)/(2*SAG); MID = ((S1[0]+W1[0])/2, (S1[1]+W1[1])/2); DI = (-math.sqrt(.5), -math.sqrt(.5)); CC = (MID[0]-DI[0]*(R-SAG), MID[1]-DI[1]*(R-SAG)); HA = math.asin(ARC/2/R); A0 = math.radians(225)-HA


def at(t, d=0.): a = A0+2*HA*t; return (CC[0]+(R+d)*math.cos(a), CC[1]+(R+d)*math.sin(a))          # t = 0 on Mathews Street, 1 on East Avenue


def band(s, z0, z1, mat, n=10, d0=0., d1=0.):
    """Curved strip of the corner; different depths make vertical flutes."""
    for i in range(n):
        for a, b, p, q in ((i/n, (i+.5)/n, d0, d1), ((i+.5)/n, (i+1)/n, d1, d0)): P0, P1 = at(a, p), at(b, q); s.quad([(*P0, z0), (*P1, z0), (*P1, z1), (*P0, z1)], mat, dens=.12)


def lid(s, z, d, mat, top=True, n=8):
    for i in range(n): p, q, e, f = at(i/n, d), at((i+1)/n, d), at((i+1)/n, -1.6), at(i/n, -1.6); g = [(*p, z), (*q, z), (*e, z), (*f, z)]; s.quad(g if top else g[::-1], mat, dens=.12)


def flutes(w, a, b, z0, z1, d, mat=SV, n=None):
    n = n or max(3, round((b-a)/.16)); e = (b-a)/n
    for i in range(n):
        for p, q, x, y in ((a+i*e, a+(i+.5)*e, d, d+.05), (a+(i+.5)*e, a+(i+1)*e, d+.05, d)): w.s.quad([w.pt(p, z0, x), w.pt(q, z0, y), w.pt(q, z1, y), w.pt(p, z1, x)], mat, dens=.12)


def pier(w, a, b, top=H+.55, cap=True):
    """Ribbed steel pilaster with a half-round lamp drum at its head."""
    flutes(w, a, b, 4.1, top, .3); flutes(w, a, b, G, 4.1, .36, SD); [(w.side(u, G, 4.1, -.2, .36, SD, g, **K), w.side(u, 4.1, top, -.2, .3, SV, g, **K)) for u, g in ((a, False), (b, True))]; w.flat(a, b, 4.1, .3, .42, SD, True, **K); w.flat(a, b, top, -.5, .36, SV, True, **K); [w.side(u, H-.4, top, -.5, 0, SD, g, **K) for u, g in ((a, False), (b, True))]; w.s.quad([w.pt(b, H-.4, -.5), w.pt(a, H-.4, -.5), w.pt(a, top, -.5), w.pt(b, top, -.5)], SD, **K)
    if cap:
        c = (a+b)/2; n = 8; r = (b-a)*.36
        for i in range(n):
            p, q = (c-r*math.cos(math.pi*k/n) for k in (i, i+1)); x, y = (.3+r*1.15*math.sin(math.pi*k/n) for k in (i, i+1)); w.s.quad([w.pt(p, top-.62, x), w.pt(q, top-.62, y), w.pt(q, top-.18, y), w.pt(p, top-.18, x)], SV, dens=.15)
            w.s.quad([w.pt(c, top-.18, .3), w.pt(p, top-.18, x), w.pt(q, top-.18, y), w.pt(c, top-.18, .3)], SV, dens=.15); w.s.quad([w.pt(c, top-.62, .3), w.pt(q, top-.62, y), w.pt(p, top-.62, x), w.pt(c, top-.62, .3)], FR, dens=.15)


def tiles(w, a, b, z0, z1, d, skip=lambda u, z: False, px=.92, pz=.78):
    """Thin joints between the black glass sheets."""
    z = z0
    while z < z1-.1:
        z = min(z+pz, z1); u = a+px
        if z < z1-.05:
            n = max(1, round((b-a)/px)); [w.box(a+(b-a)*i/n, a+(b-a)*(i+1)/n, z-.008, z+.008, d-.01, d+.004, JT, 'f', dens=.15) for i in range(n) if not skip(a+(b-a)*(i+.5)/n, z)]
        while u < b-.1: not skip(u, z-pz/2) and w.box(u-.008, u+.008, z-pz, z, d-.01, d+.004, JT, 'f', dens=.15); u += px


def corner(s):
    # street level: glazed doors set back between ribbed cheeks
    w = edge(s, W1, S1, 1); l = ARC; a, b = .7, l-.7
    for p, q in ((0, a), (b, l)): flutes(w, p, q, G, 3.65, .06, SD); w.side(a if p == 0 else b, G, 3.65, -.35, .06, SD, p == 0, **K)
    m = l/2; e = (b-a)/3; lights(w, a, a+e*.98, .25, 3.55, -.35, FR, SV, 1, .72, 3., .07); lights(w, b-e*.98, b, .25, 3.55, -.35, FR, SV, 1, .72, 3., .07); lights(w, a+e, b-e, .03, 3.55, -.35, WH, WH, 2, .69, 3., .1); w.face(a, b, G, .25, -.36, SD, **K); w.flat(a, b, .03, -.36, .4, SD, True, **K); w.flat(0, l, 3.6, -.4, .06, FR, False, **K)
    for g in (-1, 1): tube(s, [w.pt(m+g*.12, 1.0, -.27), w.pt(m+g*.62, .75, -.27)], .025, SV, 5)
    # ribbed drum below and above the curved window
    band(s, 3.6, 4.95, SV, 26, .06, .13); band(s, 3.55, 3.67, SV, 10, .2, .2); lid(s, 3.67, .2, SV); lid(s, 3.55, .2, FR, False); band(s, 4.9, 5.02, SV, 10, .2, .2); lid(s, 5.02, .2, SV); lid(s, 4.9, .2, SV, False)
    for i in range(5):
        p, q = at(i/5), at((i+1)/5); v = edge(s, p, q, 3+i); k = math.dist(p, q); sc.glass(v, 0, k, 5.0, 8.95, -.05, 0, (-2., 4.4), None, None); v.box(-.075, .075, 5.0, 8.95, -.1, .09, SV, 'flr', **K); i == 4 and v.box(k-.075, k+.075, 5.0, 8.95, -.1, .09, SV, 'flr', **K)
    band(s, 8.9, 10.75, SV, 26, .06, .13); band(s, 8.88, 8.98, SV, 10, .17, .17); band(s, 10.72, 10.84, SV, 10, .2, .2); lid(s, 10.84, .2, SV); lid(s, 8.88, .17, SV, False); band(s, 10.84, H+.85, T, 10, -.05, -.05); lid(s, H+.85, -.05, SV)
    # the name, one letter to a facet, so that it follows the curve
    for i in range(9): t = (i+.5)/9*.9+.05; p, q = at(t-.03, .1), at(t+.03, .1); v = edge(s, p, q, 9); v.sign('CHEVROLET'[i].lower()+'_', math.dist(p, q)/2, 11.42, .1, .78, 1.2)
    # clock on its finned stand
    n = (DI[0], DI[1]); P = at(.5, -.35); U = (-DI[1], DI[0]); f = lambda u: (P[0]-u*U[0], P[1]-u*U[1]); v = edge(s, f(-3), f(3), 12); z = 13.25; r = 1.28
    if (v.n[0]*n[0]+v.n[1]*n[1]) < 0: v = edge(s, f(3), f(-3), 12)
    v.box(3-1.5, 3+1.5, H+.6, z+.1, -.35, -.05, GN, 'flrtb', **K); w2 = edge(s, tuple(v.pt(4.5, 0, -.35)[:2]), tuple(v.pt(1.5, 0, -.35)[:2]), 13); w2.face(0, 3, H+.6, z+.1, 0, GN, **K)
    for g in (-1, 1): [v.box(3+g*k-.05, 3+g*k+.05, H+.6, z+.12, -.05, .05, SV, 'flrt', **K) for k in (1.22, 1.38, 1.54)]
    sc.ring(v, 3, z, r-.09, r, .2, -.4, RED, n=28); sc.disc(v, 3, z, r-.05, .14, WH); sc.disc(w2, 1.5, z, r, .05, FR); v.box(3-1.05, 3+1.05, z-.11, z+.11, .14, .16, RED, 'f', dens=.2)
    v.sign('up', 3, z+.72, .17, 1.35, .32); v.sign('low', 3, z-.72, .17, 1.35, .28); tube(s, [v.pt(3, z, .23), v.pt(3-.16, z+.72, .23)], .035, FR, 5); tube(s, [v.pt(3, z, .25), v.pt(3+.3, z-.88, .25)], .028, FR, 5)
    [tube(s, [v.pt(3+g*1.1, z+.05, -.3), v.pt(3+g*1.1, H+.2, -2.6)], .05, FR, 5) for g in (-1, 1)]


def parapet(w, a, b, top=H):
    w.box(a, b, top-1.02, top-.92, 0, .07, SV, 'ftb', **K); w.box(a, b, top-.06, top+.05, -.3, .08, SV, 'ftb', **K)


def showroom(s, w):
    """The bay of the great arch."""
    a, b = S1[0]+PW, 13.75; c, hw, ht = (a+b)/2, (b-a)/2-.22, 8.35; pt = lambda i, k=1.: (c-hw*k*math.cos(math.pi*i/28), ht*(1-(1-k)*hw/ht)*math.sin(math.pi*i/28)); p = [pt(i) for i in range(29)]
    over(w, p, H, T, 0., .32, SV); w.face(a, c-hw, 0, H, 0, T, **Q); w.face(c+hw, b, 0, H, 0, T, **Q); w.face(a, b, G, 0, 0, SD, **K)
    q = [(c+(x-c)*(1-.13/hw), z*(1-.13/ht)) for x, z in p]
    for i in range(28): s.quad([w.pt(*q[i], .06), w.pt(*q[i+1], .06), w.pt(*p[i+1], .06), w.pt(*p[i], .06)], SV, dens=.15); s.quad([w.pt(*q[i+1], .06), w.pt(*q[i], .06), w.pt(*q[i], -.2), w.pt(*q[i+1], -.2)], SV, dens=.15)
    zat = lambda u: ht*math.sqrt(max(0., 1-((u-c)/hw)**2))
    X = [c-hw]+[c-hw*.33, c+hw*.33]+[c+hw]                                          # glass in three columns and three rows
    Z = [0., 3.0, 5.75, ht]
    for i in range(3):
        for j in range(3): s.quad([w.pt(X[i], Z[j], -.2), w.pt(X[i+1], Z[j], -.2), w.pt(X[i+1], Z[j+1], -.2), w.pt(X[i], Z[j+1], -.2)], 'glass', dens=.1); s.X[-1][:] = (90+40*i+20*j, 0, 0, 0)     # the wall hides what lies outside the arch
    w.flat(a, b, 0, -.25, 0, SD, True, **K)
    for u in X[1:3]: w.box(u-.13, u+.13, 0, zat(u), -.2, .04, SV, 'flr', **K)
    for z in Z[1:3]: h = hw*math.sqrt(1-(z/ht)**2); w.box(c-h, c+h, z-.12, z+.12, -.2, .02, SV, 'ftb', **K)
    for i in range(3): m = (X[i]+X[i+1])/2+(.35 if i == 0 else -.35 if i == 2 else 0); [w.box(m+k-.05, m+k+.05, .1, 2.6, -.2, -.1, WH, 'flr', **K) for k in (-.95, 0, .95)]; w.box(m-1, m+1, 2.55, 2.68, -.2, -.1, WH, 'ftb', **K); w.box(m-1, m+1, .1, .3, -.2, -.1, WH, 'ft', **K)
    tiles(w, a, b, 0, H-1.02, 0, lambda u, z: abs(u-c) < hw+.5 and z < zat(max(c-hw, min(c+hw, u)))+.42); tiles(w, a, b, H-.92, H, 0); parapet(w, a, b); w.sign('wall', c+.25, 9.35, .16, 8.6, 1.35)


def shops(s, w):
    """East of the arch: a narrow cafe bay, the apartments' blue entrance under a window band, a last shop bay."""
    a, b = 14.8, 17.55; w.face(a, b, 3.75, H, 0, T, **Q); tiles(w, a, b, 3.75, H-1.02, 0); parapet(w, a, b); lights(w, a+.1, b-.1, .1, 3.6, -.15, WH, WH, 3, .68, 3., .09); w.face(a, b, G, .1, -.1, SD, **K); w.face(a, a+.1, .1, 3.75, 0, SV, **K); w.face(b-.1, b, .1, 3.75, 0, SV, **K); w.box(a, b, 3.6, 3.75, -.15, .05, SV, 'ftb', **K)
    [w.side(u, 0, 3.6, -.2, 0, SV, g, **K) for u, g in ((a+.1, True), (b-.1, False))]; w.box(a+.3, a+.36, 3.9, 3.96, 0, 1.1, FR, 'flrtb', **K); sc.blade(w, a+.33, 3.4, .85, .8, 'eden', .12, FR, .03)
    for a, b, n in ((18.6, 27.5, 6), (28.5, 32.95, 3)):
        [w.side(u, 4.6, 8.25, -.2, 0, SV, g, **K) for u, g in ((a, True), (b, False))]
        w.face(a, b, 8.25, H, 0, T, **Q); w.face(a, b, 3.75, 4.6, 0, T, **Q); tiles(w, a, b, 8.25, H-1.02, 0); parapet(w, a, b); tiles(w, a, b, 3.75, 4.6, 0); lights(w, a, b, 4.6, 8.25, -.12, WH, WH, n, .5, 2., .11); w.box(a, b, 4.5, 4.62, -.12, .06, SV, 'ftb', **K); w.box(a, b, 8.2, 8.32, -.12, .06, SV, 'ftb', **K)
    [w.flat(a, b, .1, -.25, 0, SD, True, **K) for a, b in ((14.8, 17.55), (25., 27.5), (28.5, 32.95))]
    # entrance recess
    a, b, d = 18.6, 23.9, -3.2; w.face(a, b, 2.95, 3.75, .05, WH, **K); w.flat(a, b, 2.95, d, .05, WH, False, **K); w.flat(a, b, .02, d, 0, SD, True, **K); w.side(a+.12, 0, 2.95, d, 0, BL, True, **K); w.face(a, a+.12, G, 2.95, 0, BL, **K); w.side(b, 0, 2.95, d, 0, BL, False, **K); lights(w, a+.12, b, .05, 2.9, d, WH, WH, 4, .66, 2., .08); w.sign('apts', (a+b)/2-.3, 3.35, .08, 4.2, .55); w.face(a, b, G, .02, 0, SD, **K)
    for i in range(27): u = a+.2+i*.19; w.box(u-.012, u+.012, .05, 1.32, -.06, -.03, FR, 'flr', dens=.15)
    [w.box(a+.12, b, z, z+.05, -.07, -.02, FR, 'ftb', **K) for z in (.18, 1.02, 1.2)]
    w.face(b, 25.0, G, 3.75, 0, BL, **K); lights(w, 25.0, 27.5, .1, 3.6, -.15, WH, WH, 2, .7, 3., .09); w.face(25., 27.5, 3.6, 3.75, 0, SV, **K); w.face(25., 27.5, G, .1, -.12, SD, **K); lights(w, 28.5, 32.95, .1, 3.6, -.15, WH, WH, 3, .7, 3., .09); w.face(28.5, 32.95, 3.6, 3.75, 0, SV, **K); w.face(28.5, 32.95, G, .1, -.12, SD, **K)
    [w.side(u, 0, 3.7, -.2, 0, SV, g, **K) for u, g in ((25., True), (27.5, False), (28.5, True), (32.95, False))]
    # the old restaurant end: one storey of steel-framed glass
    a = 34.0; w.face(a, L, 4.55, 5.6, 0, T, **Q); tiles(w, a, L, 4.55, 5.6, 0); w.box(a, L, 5.56, 5.68, -.3, .08, SV, 'ftb', **K); w.box(a, L, 4.45, 4.6, -.2, .08, SV, 'ftb', **K); e = (L-a)/4
    for i in range(4): lights(w, a+i*e+.18, a+(i+1)*e-.18, .55 if i != 1 else .08, 4.45, -.15, SV, SV, 3, .68, 3., .09); w.box(a+i*e-.18*(i > 0), a+i*e+.18, G, 4.45, -.2, .06, SV, 'flr', **K); w.face(a+i*e+.18, a+(i+1)*e-.18, G, .55 if i != 1 else .08, -.1, T, **K)
    w.box(L-.18, L, G, 4.45, -.2, .06, SV, 'flr', **K); [w.flat(a+i*e, a+(i+1)*e, .55 if i != 1 else .08, -.25, 0, SD, True, **K) for i in range(4)]


def mathews(s):
    """West side, never given its glass: painted black, with the cream tile bands of the first building."""
    l = O[9][1]-CUT; w = edge(s, O[9], W1, 40); l = math.dist(O[9], W1); e = l-PW; w.face(0, e, 3.65, H, 0, T, **Q); parapet(w, 0, e); t = .06
    x = 4.3; w.box(x+.75, e, 8.35, 8.85, 0, t, CR, 'ftb', **K); [w.box(u, u+.16, 8.5, 8.68, t, t+.02, GN, 'f', dens=.2) for u in [x+1.2+.85*i for i in range(int((e-x-1.4)/.85))]]
    for u in (.15, x-.35, x+.75): w.box(u, u+.42, .4, 8.35 if u < x else 8.85, 0, t, CR, 'flrt', **K)
    w.box(.15, x+.07, 7.95, 8.35, 0, t, CR, 'ftb', **K); w.box(x+.07, x+.75, .9, 7.7, 0, .03, B, 'f', **K); w.box(-.02, .15, .9, 7.7, 0, .03, B, 'f', **K); w.box(x+.07, x+1.17, 7.7, 8.05, 0, t+.01, CR, 'ftb', **K); w.box(x-.35, x+1.17, G, .9, 0, .1, SD, 'flrt', **K)
    w.face(0, .57, G, 3.65, 0, T, **K); lights(w, .57, x-.35, .5, 3.65, -.12, SV, SV, 2, .4, 2., .07); w.face(.57, x-.35, G, .5, -.05, T, **K); w.face(x-.35, x+1.17, G, 3.65, 0, T, **K); a = x+1.17; k = (e-a)/3
    for i in range(3): lights(w, a+i*k+.12, a+(i+1)*k-.12, .45, 3.65, -.12, SV, SV, 2, None, 3., .07); w.box(a+i*k-.12*(i > 0), a+i*k+.12, .2, 3.65, -.2, .05, SV, 'flr', **K)
    w.box(e-.12, e, .2, 3.65, -.2, .05, SV, 'fl', **K); w.face(a, e, G, .45, -.04, T, **K); w.flat(a, e, .45, -.25, -.04, SV, True, **K); w.flat(.57, x-.35, .5, -.25, -.05, SV, True, **K); [w.side(u, .4, 3.65, -.2, 0, SV, g, **K) for u, g in ((.57, True), (x-.35, False), (a, True))]; w.flat(.57, e, 3.65, -.25, 0, SV, False, **K); pier(w, e, l)


def build(s):
    corner(s); w = edge(s, (0., 0.), O[1], 20); pier(w, S1[0], S1[0]+PW); showroom(s, w); [pier(w, a, a+1.05) for a in (13.75, 17.55, 27.5, 32.95)]; shops(s, w); mathews(s)
    back = [(34., 0.), (34., 9.2), O[2], O[3], O[4], O[5], O[6], O[7], O[8], O[9]]
    v = edge(s, (34., 0.), (34., 9.2), 50); v.face(0, 9.2, 5.6, H, 0, B, **Q)
    for i in range(1, 9):                                                       # taller back part and rear walls, plain
        p, q = back[i], back[i+1]; v = edge(s, p, q, 50+i); k = math.dist(p, q); low = 5.6 if i == 1 else G; v.face(0, k, low, H, 0, B, **Q); v.box(0, k, H-.02, H+.12, -.3, .06, SD, 'ftb', **K); n = int(k//4) if k > 6 else 0; [sc.sash(v, (j+.5)*k/n-.8, (j+.5)*k/n+.8, 7.0, 9.4, .07, ((j+.5)*k/n-1.6, 6.2), True, .5, None, .06, FR) for j in range(n)]
    v = edge(s, O[1], O[2], 70); k = math.dist(O[1], O[2]); v.face(0, k, G, 5.6, 0, B, **Q); v.box(0, k, 5.56, 5.68, -.3, .08, SV, 'ftb', **K); lights(v, .4, 6.4, .55, 4.45, .1, SV, SV, 4, .68, 3., .09)
    flat_roof(s, [(34., 0.), O[1], O[2], (34., 9.2)], 5.5); arc = [at(i/8, -.05) for i in range(9)]; flat_roof(s, arc+[(34., 0.), (34., 9.2)]+back[2:], H-.35)
    for a, b in ((S1[0], 34.),): r = edge(s, (b, .3), (a, .3), 80); r.face(0, b-a, H-.35, H, 0, SD, **K)


SITE = dict(id='osm-way-127291636', also=['osm-way-127291681', 'osm-way-127291633'], name="Hallman's Chevrolet building", origin=C, deg=frame_of(C, E)[0], base=BASE, build=build, seed=1937, clear=[[(-6, -7), (14., -7), (14., 0), (-6, 9)]],
            solids=[(H, [at(i/6) for i in range(7)]+[(34., 0.), (34., 9.2)]+O[2:10]), (5.6, [(34., 0.), O[1], O[2], (34., 9.2)])])
