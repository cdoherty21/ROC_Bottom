"""740 Hudson Avenue, corner of St. Jacob Street: a two-storey frame corner shop with flats above, boarded at street level.

Both street sides read by eye off a photograph sent by the owner of this game on December 31, 2026 (looked at only): shingled upper floor, mint boards below, two box bays over St. Jacob Street and one over Hudson Avenue, the
cut-away corner with its boarded door, the little gabled hood, the chimneys. The boards over openings are the ones in that photograph. North and east sides are estimates. Outline OpenStreetMap, height LiDAR. Frame: x east along St. Jacob Street, y into the lot.
"""
import math
import scene as sc
import terrain
from scene import tube
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up
from village import frame_of, cut, clap, sash, wgable

P0, P1 = (-147.9, 2796.15), (-128.0, 2796.2); DEG, AT = frame_of(P0, P1); L, D, H = 19.9, 7.05, 7.1; BASE = -1.1; G = -.9
SH, SD, MT, ML, GR, BL, WH, OR, BN, PG, BR, CO, DK = ('stjacob_'+n for n in ('shingle', 'shade', 'mint', 'line', 'green', 'blue', 'white', 'plywood', 'board', 'patch', 'brick', 'concrete', 'dark'))
ZF = 3.05


def bay(s, w, a, b):
    """Box bay with slanted sides, shingled skirt, green head."""
    c, d = .62, .58; P = [w.pt(u, 0, v)[:2] for u, v in ((a, 0), (a+c, d), (b-c, d), (b, 0))]; z0, z1, zt = 3.2, 4.0, 5.95
    for i, (p, q) in enumerate(zip(P, P[1:])):
        e = edge(s, tuple(p), tuple(q)); l = math.dist(p, q); h = .47 if i == 1 and l > 1.5 else .3; C = (l*.28, l*.72) if i == 1 and l > 1.7 else (l/2,); o = [(x-h, x+h, 4.12, 5.5) for x in C]; e.face(0, l, z0, z1, -.012, SD, **K); clap(e, 0, l, z0, z1, SH, SD, (), 0, .22); cut(e, 0, l, z1, zt, o, GR, .1); [sash(e, x, h, 4.12, 5.5, WH, 0., .1, .05) for x in C]; e.box(-.02, l+.02, zt, zt+.16, 0, .14, GR, 'flrtb', **K); e.box(-.02, l+.02, z1-.05, z1+.05, 0, .05, GR, 'flrtb', **K); e.box(-.02, l+.02, z0-.16, z0, 0, .09, GR, 'flrtb', **K)
    top = [(*p, zt+.16) for p in P]; s.quad([top[0], top[1], top[2], top[3]], DK, dens=.15); s.quad([(*P[3], z0-.1), (*P[2], z0-.1), (*P[1], z0-.1), (*P[0], z0-.1)], GR, dens=.15)


def eaves(w, l, e0=.0, e1=.0):
    w.box(0, l, 6.35, H-.2, 0, .035, GR, 'flrb', **K); w.box(-e0, l+e1, H-.2, H, 0, .42, GR, 'flrb', **K); w.box(-e0, l+e1, H, H+.05, 0, .46, DK, 'flrtb', **K)


def south(s):
    w = edge(s, (0, 0), (L, 0), 3); W = [(1.25, .46), (8.9, .42), (12.65, .44), (18.9, .42)]; ops = [(c-h, c+h, 4.05, 5.6) for c, h in W]; cut(w, 0, L, ZF, 6.4, ops, SD, .1, -.012); clap(w, 0, L, ZF+.05, 6.4, SH, SD, ops, 0, .24)
    for c, h in W: sash(w, c, h, 4.05, 5.6, WH, 0., .1, .09); w.box(c-h-.12, c+h+.12, 5.69, 5.86, 0, .05, GR, 'flrtb', **K)
    bay(s, w, 4.05, 7.05); bay(s, w, 14.2, 17.2); eaves(w, L, .42, .3); tube(s, [w.pt(4.1, 4.7, .05), w.pt(4.1, 4.55, .32)], .025, WH, 5, dens=.3); sc_dish(s, w, 4.1, 4.62)
    # street floor: open corner, blue patches, boarded shop windows, mint boards
    r = 2.1; w.box(0, .2, .28, 2.75, -.2, 0, MT, 'flrb', **K); w.face(0, L, G, .28, 0, CO, **Q); w.face(0, r, 2.75, ZF, 0, MT, **Q); cut(w, r, L, .28, ZF, [(12.35, 13.25, .3, 2.35)], MT, .06)
    [w.face(r, L, z, z+.014, .004, ML, dens=.2) for z in (1.18, 2.42)]; [w.face(u, u+.016, .28, ZF, .004, ML, dens=.2) for u in (4.15, 7.25, 11.2, 14.15, 15.4, 17.9)]
    for a, b, c, d in ((2.25, 3.05, 1.0, 2.05), (2.2, 3.0, 2.12, 2.75), (3.1, 4.0, 1.75, 2.75)): w.box(a, b, c, d, 0, .02, PG, 'flrtb', **K)
    w.box(5.2, 6.95, 1.45, 2.65, 0, .02, BN, 'flrtb', **K); [w.box(a, b, .32, 1.16, 0, .022, SH, 'flrtb', **K) for a, b in ((14., 19.7),)]; [w.face(14., 19.7, .32+.17*i, .332+.17*i, .024, SD, dens=.2) for i in range(1, 5)]
    w.face(12.35, 13.25, .3, 2.35, -.06, MT, **K); w.box(12.35, 13.2, 1.85, 2.2, -.06, -.03, OR, 'f', **K); w.box(12.2, 13.4, .05, .28, 0, .7, CO, 'flrt', **K)
    k = edge(s, (12.0, 0), (13.9, 0), 9); wgable(k, 0, 1.9, .55, 0, 2.55, 3.2, GR, GR, .12); s.quad([k.pt(.05, 2.55, .55), k.pt(1.85, 2.55, .55), k.pt(.95, 3.14, .55), k.pt(.95, 3.14, .55)], SH, dens=.15); k.box(-.05, 1.95, 2.42, 2.56, 0, .6, GR, 'flrtb', **K)


def sc_dish(s, w, u, z):
    n = 14; c = w.pt(u, z, .42); R = .36; q = [w.pt(u+R*math.cos(6.2832*i/n), z+R*math.sin(6.2832*i/n), .38+.1*math.sin(6.2832*i/n)) for i in range(n)]
    for i in range(0, n, 2): a, b, d = q[i], q[(i+1) % n], q[(i+2) % n]; s.quad([c, a, b, d], PG, dens=.2); s.quad([d, b, a, c], PG, dens=.2); [s.quad(f, PG, dens=.2) for f in ([c, a, b, b], [c, b, a, a], [c, b, d, d], [c, d, b, b])]


def corner(s):
    """The cut-away corner: a post, a step, side walls and the boarded door."""
    r, e = 2.1, 1.3; f = edge(s, (0, e), (r, e), 21); cut(f, 0, r, .28, 2.75, [(.55, 1.5, .34, 2.62)], MT, .08); f.face(.55, 1.5, .34, 2.1, -.08, OR, **K); f.face(.55, 1.5, 2.1, 2.62, -.08, DK, **K); f.box(.45, .55, .28, 2.72, 0, .04, WH, 'flrt', **K); f.box(1.5, 1.6, .28, 2.72, 0, .04, WH, 'flrt', **K); f.box(.5, 1.55, 2.08, 2.14, -.08, .03, WH, 'ftb', **K); [f.face(.55+.316*i, .556+.316*i, .34, 2.1, -.079, BN, dens=.2) for i in (1, 2)]
    g = edge(s, (r, e), (r, 0), 22); g.face(0, e, .28, 2.75, 0, MT, **K); s.quad([(0, 0, 2.75), (0, e, 2.75), (r, e, 2.75), (r, 0, 2.75)], MT, **K); s.quad([(0, 0, .28), (r, 0, .28), (r, e, .28), (0, e, .28)], CO, **K); prism(s, box(-.25, r+.1, -.45, .02), G, .12, CO, .12, CO); prism(s, box(-.45, .02, -.45, e), G, .12, CO, .12, CO)


def west(s):
    w = edge(s, (0, D), (0, 0), 30); e = 1.3; w.face(0, D, ZF, 6.4, -.012, SD, **Q); clap(w, 0, D, ZF+.05, 6.4, SH, SD, (), 0, .24); bay(s, w, 2.1, 5.3); eaves(w, D, .3, .42); w.face(0, D, G, .28, 0, CO, **Q); w.face(0, D, 2.75, ZF, 0, MT, **Q); cut(w, 0, D-e, .28, 2.75, [(3.3, 5.35, .85, 2.6)], MT, .1); w.face(3.3, 5.35, .85, 2.6, -.1, PG, **K); w.box(4.28, 4.36, .85, 2.6, -.1, 0, MT, 'flr', **K); w.box(D-.2, D, .28, 2.75, -.2, 0, MT, 'flrb', **K); [w.face(0, 3.2, z, z+.014, .004, ML, dens=.2) for z in (1.18, 2.42)]
    for a, b in ((w, D),): a.box(-.1, b+.3, ZF-.3, ZF-.1, 0, .28, BL, 'flrtb', **K); a.box(-.1, b+.42, ZF-.1, ZF+.08, 0, .42, BL, 'flrtb', **K)
    v = edge(s, (0, 0), (L, 0), 31); v.box(-.3, 4.15, ZF-.3, ZF-.1, 0, .28, BL, 'flrtb', **K); v.box(-.42, 4.2, ZF-.1, ZF+.08, 0, .42, BL, 'flrtb', **K)


def back(s):
    for p, q, us in (((L, 0), (L, D), (.3, .7)), ((L, D), (0, D), (.1, .3, .5, .72, .9))):
        w = edge(s, p, q, 50); l = math.dist(p, q); o = [(c*l-.42, c*l+.42, 4.05, 5.6) for c in us]; cut(w, 0, l, ZF, 6.4, o, SD, .1, -.012); clap(w, 0, l, ZF+.05, 6.4, SH, SD, o, 0, .24); [sash(w, (a+b)/2, .42, c, d, WH, 0., .1, .09) for a, b, c, d in o]; w.face(0, l, G, .28, 0, CO, **Q); dr = [(l*.5-.45, l*.5+.45, .3, 2.35)]; cut(w, 0, l, .28, ZF+.05, dr, MT, .08); w.face(*dr[0], -.08, GR, **K); w.box(l*.5-.6, l*.5+.6, -.1, .28, 0, .8, CO, 'flrt', **K); [w.face(0, l, z, z+.014, .004, ML, dens=.2) for z in (1.18, 2.42)]; eaves(w, l, .3, .3)


def build(s):
    south(s); west(s); corner(s); back(s); flat_roof(s, box(0, L, 0, D), H+.03, 'roof')
    for x, y in ((6.9, 2.2), (13.4, 2.2)): prism(s, box(x, x+.85, y, y+.65), H-.05, H+.95, BR, .12, CO)
    prism(s, box(10.6, 11.1, 4.6, 5.1), H-.05, H+.3, DK, .15, DK)


TINT = {SH: '85857b', SD: '4c4d46', MT: '6fa98a', ML: '45705b', GR: '235943', BL: '456f86', WH: 'd6d6ce', OR: 'a8582f', BN: '5b4a3e', PG: '7f8a94', BR: '8d4332', CO: '8b8880', DK: '26292a'}
PAINT = {BR: ('common', 3.1, .8, .7)}
ROUGH = {MT: .8, SH: .95}
SITE = dict(id='osm-way-777146554', name='740 Hudson Avenue', origin=P0, deg=DEG, base=BASE, build=build, seed=740, solids=[(H, box(0, L, 0, D))], clear=[box(-3, L+1, -3, D+1)])
