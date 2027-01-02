"""First Congregational United Church of Christ, 26 East Church Street, Fairport: red brick of 1869 with round arches striped in white stone, and a corner tower with a tall spire.

Outline: OSM way 256180871 (ODbL). No height survey covers the village; heights are read off a postcard sent in 1913 and a photograph of the same corner on the church's own site; no photo pixels are used.
The clock face on the postcard is drawn without numerals. The long sides repeat the one bay that shows; the hall at the back is an estimate.
Building frame: origin at the tower end of the street front, x west along it, y into the lot, z from the lawn.
"""
import math
import scene as sc
from scene import tube, lathe, ring
from downtown import K
from towers import edge
from civic import Q, cells, curve, hood
from village import frame_of, wgable, gothic, door
from fitzhugh import up
import lofts as F

P0, P1 = (12495.2, -6449.4), (12479.7, -6448.6); BASE = .95; DEG, AT = frame_of(P0, P1)
BR, ST, DR, SL, SP, FR, WH = ('congregational_'+n for n in ('brick', 'stone', 'door', 'slate', 'spire', 'frame', 'white'))
TINT = {BR: 'a04e38', ST: 'c9c2b0', DR: '8a9aa6', SL: '55585b', SP: '8d9296', FR: 'a8b4bc', WH: 'd9d6ca'}
PAINT = {BR: ('common', [1.42, .72, .52], .88, 1), ST: ('pale', [1.26, 1.2, 1.05], .85, 1)}
ROUGH = {DR: .5, SL: .9, SP: .7, FR: .5, WH: .6}
G, W, T, C, HF, EV, RG, D = -1.2, 15.4, 4.6, 8., 7.3, 8.6, 12.0, 26.5


def striped(w, c, z, r, b=.34, d=.07):
    """Arch ring of brick and white stones in turn."""
    n = 9; A = [(math.pi*i/n, math.pi*(i+1)/n) for i in range(n)]
    for i, (a0, a1) in enumerate(A):
        p = [(c-R*math.cos(a), z+R*math.sin(a)) for R, a in ((r, a0), (r, a1), (r+b, a1), (r+b, a0))]; w.s.quad([w.pt(*p[3], d), w.pt(*p[0], d), w.pt(*p[1], d), w.pt(*p[2], d)], ST if i % 2 == 0 else BR, **K); w.s.quad([w.pt(*p[3], d), w.pt(*p[2], d), w.pt(*p[2], 0), w.pt(*p[3], 0)], ST if i % 2 == 0 else BR, **K)


def arches(w, a, b, z0, z1, L, dep=.3, leaf=None):
    """Strip of wall with round-headed openings (centre, half width, sill, spring)."""
    cells(w, a, b, z0, z1, BR, [(*o, 1) for o in L], 0, dep)
    for c, h, lo, zs in L:
        striped(w, c, zs, h, .34 if h > .5 else .24)
        if leaf: w.face(c-h, c+h, lo, zs, -dep+.02, DR, **K); m = 2; [door(w, c-h+i*h, c-h+(i+1)*h, lo, zs-.06, DR, -dep+.08, .62) for i in range(m)]; sc.glass(w, c-h, c+h, zs, zs+h, -dep+.02, 1, (c-h-1, lo), None, None); ring(w, c, zs+h*.45, h*.3, h*.38, -dep+.1, -dep+.04, WH, n=16); w.box(c-h, c+h, zs-.06, zs+.06, -dep, -dep+.14, FR, 'ftb', **K); hood(w, curve(c, zs, h-.08), curve(c, zs, h), -dep+.14, -dep, FR, False)
        else: F.win(w, c, h, lo, zs, 1, 2 if h > .7 else 1, FR, 0, dep); w.box(c-h-.14, c+h+.14, lo-.18, lo, 0, .12, ST, 'flrtb', **K)


def buttress(w, u, h, z1, d=.45): w.box(u-h, u+h, G, 1.0, 0, d+.12, ST, 'flrt', **K); w.box(u-h, u+h, 1.0, z1*.55, 0, d, BR, 'flr', **Q); w.box(u-h-.05, u+h+.05, z1*.55, z1*.55+.25, 0, d+.06, ST, 'flrtb', **K); w.box(u-h, u+h, z1*.55+.25, z1, 0, d*.6, BR, 'flr', **Q); w.box(u-h-.05, u+h+.05, z1, z1+.25, 0, d*.6+.06, ST, 'flrtb', **K)


def build(s):
    w = edge(s, (T, .7), (W, .7), 1); l = W-T; c = C-T; w.box(0, l, G, .95, 0, .12, ST, 'flrt', **K)
    # front of the nave: door, three lights, round window, a bay with a pair of lights
    arches(w, 0, 6.7, .95, 4.1, [(c, .95, .96, 2.5)], .4, True); arches(w, 6.7, l, .95, 4.1, [(l-2.45, .4, 1.6, 2.9), (l-1.45, .4, 1.6, 2.9)], .3); w.box(0, l, 4.1, 4.3, 0, .1, ST, 'flrtb', **K)
    arches(w, 0, 6.7, 4.3, 7.6, [(c-1.35, .36, 4.9, 6.0), (c, .5, 4.9, 6.4), (c+1.35, .36, 4.9, 6.0)], .3); arches(w, 6.7, l, 4.3, 7.6, [(l-1.95, .42, 4.9, 6.2)], .3); w.box(0, 6.7, 5.7, 5.85, 0, .04, ST, 'f', **K)
    top = lambda u: RG-.05-(RG-EV)*abs(u-c)/HF; gothic(w, 0, l, 7.6, top, [('o', c, .55, 0, 8.9)], BR, .3, ST, (c,), .2, WH); ring(w, c, 8.9, .55, .85, .08, 0, ST, n=16)
    for i in range(34):
        u = .2+i*(l-.4)/33; t = top(u)-.35; w.box(u-.09, u+.09, t-.55, t, 0, .14, BR, 'flrb', **K)
        if i < 33: v = u+(l-.4)/66; w.box(v-.16, v+.16, top(v)-.36, top(v)-.14, 0, .18, ST, 'flrb', dens=.05)
    buttress(w, 6.7, .3, 9.0); w.box(l-.75, l, G, 10.6, 0, .35, BR, 'flr', **Q); w.box(l-.85, l+.1, 10.6, 10.85, -.6, .45, ST, 'flrtb', **K); w.box(l-.7, l-.05, 10.85, 11.5, -.5, .3, BR, 'flrt', **K); w.side(l, 9, 10.6, -.8, 0, BR, True, **K)
    wgable(edge(s, (C-HF, .7), (C+HF, .7), 2), 0, 2*HF, 0, -(D-.7), EV, RG, SL, WH, .25); tube(s, [(C, .6, RG), (C, .6, RG+1.)], .05, ST, 6); tube(s, [(C-.3, .6, RG+.65), (C+.3, .6, RG+.65)], .05, ST, 6)
    # tower
    t = [(0, 0), (T, 0), (T, T), (0, T)]; H = 15.2
    for i in range(4):
        v = edge(s, t[i], t[(i+1) % 4], 10+i); m = T/2; street = i in (0, 3); v.box(0, T, G, .95, 0, .12, ST, 'flrt', **K)
        arches(v, 0, T, .95, 4.1, [(m, .95, .96, 2.5)], .4, True) if i == 0 else v.face(0, T, .95, 4.1, 0, BR, **Q)
        arches(v, 0, T, 4.3, 7.8, [(m-.5, .36, 4.9, 6.7), (m+.5, .36, 4.9, 6.7)], .3) if street or i == 1 else v.face(0, T, 4.3, 7.8, 0, BR, **Q); v.face(0, T, 4.1, 4.3, 0, BR, **K)
        arches(v, 0, T, 7.8, 11.6, [(m, .72, 8.5, 10.2)], .35); [v.box(m-.72, m+.72, 8.6+k*.24, 8.7+k*.24, -.3, -.12, FR, 'ftb', dens=.05) for k in range(7)]
        v.face(0, T, 11.6, H, 0, BR, **Q); striped(v, m, 12.9, 1.05, .32); ring(v, m, 12.9, 0, 1.0, .05, 0, WH, n=24); ring(v, m, 12.9, .92, 1.05, .1, 0, FR, n=24); [v.box(m-.03, m+.03, 12.9, 13.6, .05, .08, FR, 'f', dens=.1), v.box(m, m+.5, 12.87, 12.93, .05, .08, FR, 'f', dens=.1)] if street else None
        for z, d in ((4.1, .1), (7.75, .12), (11.55, .12)): v.box(-d, T+d, z, z+.2, 0, d, ST, 'flrtb', **K)
        for u in (.45, T-.45): buttress(v, u, .45, 14.4, .35)
        v.box(-.35, T+.35, H-.3, H, -.2, .4, WH, 'flrtb', **K); F.dentils(v, 0, T, H-.65, WH, .5, .3, .25)
        g = [v.pt(-.3, H, .38), v.pt(T+.3, H, .38), v.pt(m, H+2.6, .38)]; s.quad([*g, g[2]], WH, **K); gi = [v.pt(.5, H+.15, .42), v.pt(T-.5, H+.15, .42), v.pt(m, H+1.95, .42)]; s.quad([*gi, gi[2]], SP, **K); b = [v.pt(-.3, H, -T/2), v.pt(T+.3, H, -T/2), v.pt(m, H+2.6, -T/2)]; up(s, [g[0], g[2], b[2], b[0]], SP, **K); up(s, [g[1], g[2], b[2], b[1]], SP, **K)
    lathe(s, (T/2, T/2, 0), [(2.05, H+.3), (1.5, H+2.9), (.9, H+7.4), (.1, H+12.8), (.02, H+12.85)], SP, 8, a0=math.pi/8, a1=math.pi/8+2*math.pi); tube(s, [(T/2, T/2, H+12.6), (T/2, T/2, H+14.2)], .05, ST, 6); tube(s, [(T/2-.35, T/2, H+13.6), (T/2+.35, T/2, H+13.6)], .05, ST, 6)
    for k in range(4): F.box(s, .8, 12., -.9-k*.35, .7 if k == 0 else -.55-k*.35, G, .95-k*.2, ST, ST, 70+4*k)
    # long sides with tall windows between flat piers
    for p, q, no in (((C-HF, D), (C-HF, T), 30), ((C+HF, .7), (C+HF, D), 31)):
        v = edge(s, p, q, no); m = math.dist(p, q); n = round(m/3.7); e = m/n; v.box(0, m, G, .95, 0, .12, ST, 'flrt', **K); arches(v, 0, m, .95, 7.6, [((i+.5)*e, .55, 2.0, 5.9) for i in range(n)], .3); v.face(0, m, 7.6, EV-.1, 0, BR, **Q); F.piers(v, [i*e for i in range(1, n)], .32, .95, 7.9, .16, BR, 0, ST); F.dentils(v, 0, m, 8.0, BR, .5, .35, .14)
    v = edge(s, (C+HF, D), (C-HF, D), 32); v.face(0, 2*HF, G, EV, 0, BR, **Q); s.quad([v.pt(0, EV, 0), v.pt(2*HF, EV, 0), v.pt(HF, RG-.05, 0), v.pt(HF, RG-.05, 0)], BR, **K)
    # parish hall behind
    R = [(-7.3, 26.3), (20., 26.3), (20., 50.3), (-7.3, 50.3)]; h = 5.4
    for i in range(4):
        v = edge(s, R[i], R[(i+1) % 4], 40+i); m = math.dist(R[i], R[(i+1) % 4]); n = round(m/3.9); e = m/n; A = [((j+.5)*e, .5, 1.6, 3.2) for j in range(n)]; arches(v, 0, m, G, h, A, .25); v.box(-.05, m+.05, h-.02, h+.16, -.35, .12, ST, 'flrtb', **K); F.dentils(v, 0, m, h-.5, BR, .5, .35, .14)
    F.flat_roof(s, R, h-.3, 'roof'); F.units(s, [(2, 40, 2, 2, 1.1), (12, 42, 2.4, 2, 1.2)], h-.3)


SITE = dict(id='osm-way-256180871', name='First Congregational United Church of Christ', origin=P0, deg=DEG, base=BASE, build=build, seed=1869, solids=[(9, [(C-HF, T), (T, T), (T, .7), (C+HF, .7), (C+HF, 26.3), (C-HF, 26.3)]), (15.2, [(0, 0), (T, 0), (T, T), (0, T)]), (5.4, [(-7.3, 26.3), (20., 26.3), (20., 50.3), (-7.3, 50.3)])])
