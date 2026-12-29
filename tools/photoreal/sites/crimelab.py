"""Monroe County Crime Laboratory, 85 West Broad Street (2011).

Outline: OSM (ODbL). Height: USGS LiDAR. Both street fronts, the entrance corner, canopy and sunshades follow photographs published by the builders
(Pike, Taylor) and the Daily Record; looked at only, no photo pixels are used. Two of them, taken from different spots, were solved together with the
OSM outline, so positions at the corner are measured to a few decimetres. The south and east sides, the roof and the plant screen are estimates.
Local metres: +X south along Plymouth Avenue from the canopy's end, +Y east, +Z up from the sidewalk at the door.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K, fixed
from midtown import local
from towers import edge
from deco import prism
from civic import Q, cells
from fitzhugh import flat_roof

OUT = [(-1513.048, 143.315), (-1503.92, 107.478), (-1479.928, 114.466), (-1491.83, 156.059), (-1507.301, 155.075), (-1507.612, 156.818), (-1520.355, 156.138), (-1516.422, 142.375)]
O = local(OUT, OUT[0], OUT[1]); SW, SE, NE = O[1], O[2], O[3]; CB, CE, CC, CS = O[4], O[5], O[6], O[7]     # canopy: back, north-east, north-west, south
S, B, DK, WH, LV, J, LG, BX = ('crimelab_'+n for n in ('stone', 'block', 'dark', 'white', 'louvre', 'joint', 'ledge', 'box'))
TINT = {S: 'b19c8b', B: 'c6c1b9', DK: '4a3a38', WH: 'eae7df', LV: 'bdbcb7', J: '75655a', LG: 'a08871', BX: 'cfd2c8'}
PAINT = {S: ('pale', [1.25, 1.06, .97], .88, 0), B: ('pale', [1.66, 1.65, 1.64], .88, 0), DK: ('pale', [.25, .17, .17], .78, 0)}
ROUGH = {WH: .68, LV: .5, BX: .5, LG: .8}

TOP, PT = 20.55, 21.15                                                  # parapet, and the taller pier on Plymouth
PX0, PX1, PY = -.9, 2.7, -.45                                           # that pier: along the wall, and how far it stands out
NW = (-9.85, 7.4); GX, GY, DX, DY = -5.95, 3.2, -.85, 7.5               # end of the north front; glass corner; the two dark walls
ROWS = [(6.35, 8.32), (11.1, 13.05), (15.8, 17.75)]
LINES = [4.15, 6.35, 8.32, 9.0, 11.1, 13.05, 13.75, 15.8, 17.9, 18.5]
BODY = [(PX1, 0), SW, SE, NE, NW, (-8.45, DY), (GX, DY), (GX, GY), (DX, GY), (DX, PY), (PX1, PY)]
CANOPY = [CC, CS, (CS[0], PY), (PX0, PY), (DX, GY), (GX, GY), (GX, DY), (-8.45, DY), NW, CB, CE]
FLOORS = [(4.95, 6.15, 8.1, 8.95), (9.7, 11.0, 12.85, 13.75), (14.4, 15.7, 17.5, 18.7)]     # glass from, rail, head, underside of the sunshade
POLES = [(-8.24, -4.94), (-6.18, -6.47), (-4.26, -8.16)]


def saw(w, a, b, lo, hi, out_left, d=-.5, back=-.92, near=True):
    """Three big panes set like saw teeth in a deep opening, each with a narrow return pane; the outer edge is on the side of the entrance corner."""
    e = (b-a)/3; r = .36; s = w.s; room = float(sc.rng.choice([0, .0, .3, .5]))
    w.box(a, b, lo-.05, lo+.03, -.03, .03, LV, 'ftb', **K)
    for i in range(3):
        x0, x1 = a+i*e, a+(i+1)*e; p = [(x0, d), (x1-r, back), (x1, d)] if out_left else [(x0, d), (x0+r, back), (x1, d)]
        for (u0, d0), (u1, d1) in zip(p, p[1:]):
            q = edge(s, w.pt(u0, 0, d0)[:2], w.pt(u1, 0, d1)[:2], w.uo+u0); L = math.hypot(u1-u0, d1-d0); f = .05
            sc.glass(q, f, L-f, lo+.07, hi-.06, 0, 0, (-.6-(i*e), lo-1.2), room, None)
            for v in (0, L-f): q.box(v, v+f, lo, hi, -.03, .035, 'alum', 'flr', dens=.12)
            q.box(f, L-f, lo+.02, lo+.08, -.03, .035, LV, 'ft', dens=.12); q.box(f, L-f, hi-.06, hi, -.03, .035, 'alum', 'fb', dens=.12)


def boxwin(w, c, h=1.68, lo=.78, hi=2.78, dep=.62):
    """Shallow metal box window standing out of the block infill, blinds drawn."""
    w.box(c-h, c+h, lo, hi, -dep, .02, BX, 'lrtb', **K); w.box(c-h-.05, c+h+.05, lo-.08, lo, -dep, .08, BX, 'flrtb', **K); t = .13
    for u0, u1, z0, z1 in ((c-h, c-h+t, lo, hi), (c+h-t, c+h, lo, hi), (c-h+t, c+h-t, hi-t, hi), (c-h+t, c+h-t, lo, lo+t)): w.face(u0, u1, z0, z1, .02, BX, **K)
    a, b = c-h+t, c+h-t; w.side(a, lo+t, hi-t, -.12, .02, BX, True, **K); w.side(b, lo+t, hi-t, -.12, .02, BX, False, **K); w.flat(a, b, hi-t, -.12, .02, BX, False, **K); w.flat(a, b, lo+t, -.12, .02, BX, True, **K); e = (b-a)/3
    for i in range(3): sc.sash(w, a+i*e, a+(i+1)*e, lo+t, hi-t, -.03, (a-1, 0), False, 1., None, .055, BX)


def infill(w, a, b, window=None, dep=.62):
    """Ground-floor bay: pale block set back, a sloping louvre under the wall above."""
    w.face(a, b, .9, 3.5, -dep, B, **K); foot(w, a, b, -dep); n = 6; p = []
    for i in range(n): d, z = -dep+.6*i/n, 3.5+.6*i/n; p += [(d, z), (d+.035, z+.075)]
    w.extrude(a, b, p+[(-.02, 4.12)], LV, **K)
    if window: boxwin(w, window)


def foot(w, a, b, d=0., m0=0, m1=0):
    """Pale block base with a rounded tan moulding on top."""
    w.extrude(a, b, [(d+.06, -1.6), (d+.06, .8)], B, m0, m1, **K); w.extrude(a, b, [(d+.06, .79), (d+.13, .82), (d+.15, .88), (d+.12, .94), (d, .97)], LG, m0, m1, **K)


def joints(w, a, b, ops, verts, lines=LINES, z0=.98, z1=TOP, rows=ROWS, d=.012):
    """Open joints between the wall panels, broken where a window is."""
    spans = []; x = a
    for p, q in sorted(ops): spans.append((x, p)); x = q
    spans.append((x, b)); heads = {z for r in rows for z in r}
    for z in lines:
        for p, q in (spans if z in heads else [(a, b)]): q-p > .05 and w.face(p, q, z-.016, z+.016, d, J, dens=.4)
    lv = [z0]+[z for r in rows for z in r]+[z1]; low = 4.15
    for u in verts:
        within = any(p+.1 < u < q-.1 for p, q in ops)
        for lo, hi in ([(low, lv[1])]+[(lv[i], lv[i+1]) for i in range(2, len(lv), 2)] if within else [(z0 if not any(p-.1 < u < q+.1 for p, q in ops) else low, z1)]): hi-lo > .1 and w.face(u-.014, u+.014, lo, hi, d, J, dens=.4)


def coping(w, L, z, m0=1, m1=1, wide=.38):
    w.extrude(0, L, [(.0, z-.06), (.06, z-.05), (.06, z+.07), (-wide, z+.1)], LV, m0, m1, **K)


def lamp(w, u, z=3.85, d=0.):
    """Small wedge-shaped wall light."""
    w.s.quad([w.pt(u-.16, z, d+.24), w.pt(u+.16, z, d+.24), w.pt(u+.16, z+.2, d+.02), w.pt(u-.16, z+.2, d+.02)], LV, **K); w.box(u-.16, u+.16, z-.05, z, d, d+.24, LV, 'flrb', **K)


def sunshade(s, c, xs, yn, z0, z1, t, step):
    """White frame round the corner: a fascia on two sides, a diagonal to the corner post, and beams back to the glass."""
    A, E, N = c, (xs, c[1]+.03*(xs-c[0])), (c[0]+.21*(yn-c[1]), yn); P = (GX, GY); k = dict(dens=.09)
    def beam(p, q, lo, hi, t):
        L = math.dist(p, q)
        if L < .25: return
        w, v = edge(s, p, q), edge(s, q, p); w.box(0, L, lo, hi, -t/2, t/2, WH, 'flrtb', **k); v.face(0, L, lo, hi, t/2, WH, **k)
    for p, q in ((A, E), (N, A)): beam(p, q, z0, z1, t)
    lo, hi = z0+.05, z1-.06; beam(A, P, lo, hi, t*.8); hip = lambda a, i: A[1-i]+(a-A[i])*(P[1-i]-A[1-i])/(P[i]-A[i])
    n = round((xs-A[0])/step); g = (xs-t/2-A[0])/n
    for i in range(1, n+1): x = A[0]+i*g; beam((x, A[1]+.03*(x-A[0])), (x, GY if x > GX else hip(x, 0)), lo, hi, t*.75)
    n = round((yn-A[1])/step); g = (yn-t/2-A[1])/n
    for i in range(1, n+1): y = A[1]+i*g; beam((A[0]+.21*(y-A[1]), y), (GX if y > GY else hip(y, 1), y), lo, hi, t*.75)


def corner(s):
    """The recessed entrance corner: glass box, dark block walls, white bands and thin white fins."""
    gn, gw = edge(s, (GX, DY), (GX, GY), 40), edge(s, (GX, GY), (DX, GY), 60); LN, LW = DY-GY, DX-GX
    dn, dw = edge(s, (-8.45, DY), (GX, DY), 20), edge(s, (DX, GY), (DX, .35), 80); LD, LE = GX+8.45, GY-.35
    for w, L in ((dn, LD), (dw, LE)):
        w.face(0, L, 0, TOP, 0, DK, **Q); coping(w, L, TOP, 0, 0)
        for _, r, h, _ in FLOORS: [w.box(0, L, z-.04, z+.04, 0, .16, WH, 'flrtb', **K) for z in (r, h+.02, h+.56)]
    for a, b in (((DX, DY), (DX, GY)), ((GX, DY), (DX, DY))): w = edge(s, a, b, 90); L = math.dist(a, b); w.face(0, L, 19.05, TOP, 0, DK, dens=.2); coping(w, L, TOP, 0, 0)
    flat_roof(s, [(GX, GY), (DX, GY), (DX, DY), (GX, DY)], 19.1); pw = .44
    for w, L, a, b in ((gn, LN, .05, LN-pw), (gw, LW, pw, LW-.05)):
        e = (b-a)/3; room = (a-.5, 0)
        for i, (g0, r, h, t) in enumerate(FLOORS):
            top = FLOORS[i+1][0] if i < 2 else 19.12
            for j in range(3): fixed(w, a+j*e, a+(j+1)*e, g0, r, 0, 'alum', (a-.5, g0-.1), 2, None, .04); fixed(w, a+j*e, a+(j+1)*e, r, h, 0, 'alum', (a-.5, g0-.1), 2, None, .04)
            w.box(0, L, r-.05, r+.05, -.02, .08, WH, 'ftb', **K); m0, m1 = (0, 1) if w is gn else (1, 0)
            w.extrude(0, L, [(.0, h), (.09, h), (.09, h+.5), (.17, h+.53), (.17, h+.6), (.04, h+.62), (.04, top-.08), (.1, top-.07), (.1, top), (0, top+.01)], WH, m0, m1, **K)
        w.box(0 if w is gn else L-.05, .05 if w is gn else L, 0, 19, -.05, .06, WH, 'flr', **Q)
    for w, u0, u1, f in ((gn, LN-pw, LN+.05, 'fl'), (gw, -.05, pw, 'fr')): w.box(u0, u1, 0, 19.05, -.1, .05, WH, f, **K)
    # lobby: white surround, dark bars, the white-framed door on the Broad Street side
    H = 3.92; bars = (1.32, 2.62)
    for w, xs in ((gn, [.05, 1.56, 2.67, LN-pw]), (gw, [pw+(LW-.05-pw)*i/3 for i in range(4)])):
        for j, (x0, x1) in enumerate(zip(xs, xs[1:])):
            door = w is gn and j == 1
            for z0, z1 in ((.06, bars[0]), bars, (bars[1], H)):
                if not (door and z0 < 2.6): fixed(w, x0, x1, z0, z1, 0, 'black', (xs[0]-.5, 0), 2, True, .035)
        a, b = xs[0], xs[-1]; w.box(a, b, H-.05, 4.0, -.05, .06, WH, 'fb', **K); w.box(a, b, 0, .07, -.05, .06, WH, 'ft', **K)
    a, b = 1.56, 2.67; fixed(gn, a, b, .06, 2.6, .05, WH, (-.5, 0), 2, True, .13); gn.box(a, b, .06, 2.6, -.03, .05, WH, 'lrt', **K); gn.box(a, b, .06, .3, 0, .062, WH, 'ft', **K); tube(s, [gn.pt(b-.2, .85, .12), gn.pt(b-.2, 1.3, .12)], .018, 'steel', 6); [tube(s, [gn.pt(b-.2, z, .04), gn.pt(b-.2, z, .12)], .012, 'steel', 5) for z in (.88, 1.27)]
    pad = [NW, (PX0, PY), (DX, GY), (GX, GY), (GX, DY), (-8.45, DY)]; flat_roof(s, pad, .05, 'concrete'); edge(s, NW, (PX0, PY)).face(0, math.dist(NW, (PX0, PY)), -.7, .05, 0, 'concrete', **Q)


def canopy(s):
    z0, z1 = 4.0, 5.15; wn, ww = edge(s, CE, CC, 0), edge(s, CC, CS, 13); ln, lw = math.dist(CE, CC), math.dist(CC, CS)
    for w, L, m0, m1 in ((wn, ln, 1, 1), (ww, lw, 1, 1), (edge(s, CB, CE), math.dist(CB, CE), 0, 1), (edge(s, CS, (CS[0], PY)), abs(CS[1]-PY), 1, 0)):
        w.face(0, L, z0, z1, 0, WH, **K); w.extrude(0, L, [(0, z1), (-.3, z1+.01), (-.3, 4.93)], WH, m0, m1, **Q)
        n = round(L/1.6); [w.face(i*L/n-.008, i*L/n+.008, z0, z1, .011, LV, dens=.3) for i in range(1, n)]; w.face(0, L, z0+.2, z0+.214, .011, LV, dens=.3)
    flat_roof(s, CANOPY, 4.94, 'gravel'); e = lambda y: (CC[0]+(CE[0]-CC[0])*(y-CC[1])/(CE[1]-CC[1]), y)
    for q in ([CC, CS, (CS[0], PY), e(PY)], [e(PY), (PX0, PY), (DX, GY), e(GY)], [e(GY), (GX, GY), (GX, DY), e(DY)], [e(DY), (NW[0], DY), CB, CE]): s.quad([(*c, z0) for c in q[::-1]], WH, **K)     # ceiling in plain strips
    ins = wn.pt(.3, 0, -.75)[:2], wn.pt(ln-1.0, 0, -.75)[:2]; q = edge(s, *ins); q.flat(0, math.dist(*ins), z0-.012, -.14, 0, 'dark', False, **K)
    for x, y in ((-12.2, 5.2), (-12.7, 1.7), (-13.0, -1.9), (-8.2, 5.6), (-8.4, 1.9), (-8.5, -2.2), (-4.4, 1.0), (-4.5, -2.1), (-1.6, -2.1)): lathe(s, (x, y, z0-.07), [(.02, 0), (.2, .005), (.25, .035), (.25, .07)], LV, 14)
    for x, y in ((-10.84, -1.09), (-5.53, -.74)): lathe(s, (x, y, 0), [(.27, -.8), (.27, .16), (.31, .17), (.31, 3.72), (.27, 3.74), (.27, 4.0)], WH, 24); [lathe(s, (x, y, z), [(.313, 0), (.313, .012)], LV, 24, dens=.3) for z in (1.35, 2.55)]
    for w, c, u0, u1 in ((wn, 3.72, 4.3, 12.1), (ww, .8, 1.35, 8.75)):                       # plain disc where the county seal is
        for r0, r1, d in ((.0, .3, .07), (.3, .345, .055), (.345, .42, .07)): sc.ring(w, c, 4.62, max(r0, .002), r1, d, .0, LG, n=24)
        w.sign('name', (u0+u1)/2, 4.62, .05, u1-u0, .56)


def front_west(s):
    w = edge(s, (0, 0), SW, 100); L = SW[0]; ops = [(3.7+6.71*i, 9.5+6.71*i) for i in range(4)]; g = [((a+b)/2, 2.9) for a, b in ops]
    cells(w, PX1, L, -1.6, 4.9, S, [(c, h, -1.6, 4.12, 0) for c, h in g], 0, .62); z = 4.9
    for (lo, hi), top in zip(ROWS[:2], (9.6, TOP)): cells(w, PX1, L, z, top, S, [(c, h, lo, hi, 0) for c, h in g], 0, .95); [saw(w, a, b, lo, hi, True) for a, b in ops]; z = top
    for i, (a, b) in enumerate(ops): infill(w, a, b, (a+b)/2 if i in (0, 3) else None)
    x = PX1
    for a, b in ops+[(L, L)]: foot(w, x-(.012 if x > PX1 else 0), a+(.012 if a < L else 0), 0, 0, 1 if a == L else 0); a < L and [w.side(u+g_, -1.6, .8, -.56, .06, B, r, **K) for u, r, g_ in ((a, True, .012), (b, False, -.012))]; lamp(w, (x+a)/2 if a < L else x+.5); x = b
    verts = [u for a, b in ops for u in (a, a+(b-a)/3, a+2*(b-a)/3, b)]+[31.95, 34.45]; joints(w, PX1, L, ops, verts, rows=ROWS[:2]); coping(w, L, TOP, 0, 1)
    # taller pier beside the entrance, with the address
    p = edge(s, (PX0, PY), (PX1, PY), 90); q = PX1-PX0; n = edge(s, (PX0, .35), (PX0, PY), 85); r = edge(s, (PX1, PY), (PX1, 0), 95)
    for v, l, m0, m1 in ((p, q, 1, 1), (n, .8, 0, 1), (r, .45, 1, 0)): v.face(0, l, 0, PT, 0, S, **Q); foot(v, 0, l, 0, m0, m1); coping(v, l, PT, m0, m1, .1); [v.face(0, l, z-.016, z+.016, .012, J, dens=.4) for z in LINES]
    n.side(0, 0, TOP, -.05, 0, S, False, **Q); p.face(q/2-.014, q/2+.014, .98, PT, .012, J, dens=.4); p.sign('addr', 1.75, 1.62, .03, 2.2, .2); prism(s, [(PX0, .0), (PX1, .0), (PX1, .35), (PX0, .35)], TOP-.2, PT+.02, S, .2, LV); p.flat(0, q, PT+.1, -.8, 0, LV, True, **Q); lamp(p, q-.75)


def front_north(s):
    w = edge(s, NE, NW, 200); L = math.dist(NE, NW); ops = [(1.7, 6.75), (9.0, 14.05)]; g = [((a+b)/2, (b-a)/2) for a, b in ops]
    cells(w, 0, L, -1.6, 4.9, S, [(c, h, -1.6, 4.12, 0) for c, h in g], 0, .62); z = 4.9
    for (lo, hi), top in zip(ROWS, (9.6, 14.4, TOP)): cells(w, 0, L, z, top, S, [(c, h, lo, hi, 0) for c, h in g], 0, .95); [saw(w, a, b, lo, hi, False) for a, b in ops]; z = top
    for (a, b), (c, h) in zip(ops, g): infill(w, a, b, c+.1)
    x = 0
    for a, b in ops+[(L, L)]: foot(w, x-(.012 if x else 0), a+(.012 if a < L else 0), 0, 1 if x == 0 else 0, 1 if a == L else 0); a < L and [w.side(u+g_, -1.6, .8, -.56, .06, B, r, **K) for u, r, g_ in ((a, True, .012), (b, False, -.012))]; lamp(w, (x+a)/2 if x else .9); x = b
    joints(w, 0, L, ops, [u for a, b in ops for u in (a, a+(b-a)/3, a+2*(b-a)/3, b)]); coping(w, L, TOP); w.sign('addr', L-1.35, 1.62, .03, 2.2, .2)
    e = edge(s, NW, (-8.45, NW[1]), 230); l = -8.45-NW[0]; e.face(0, l, 0, TOP, 0, S, **Q); e.side(l, 0, TOP, -.1, 0, S, True, **Q); foot(e, 0, l, 0, 1, 0); coping(e, l, TOP, 1, 0); [e.face(0, l, z-.016, z+.016, .012, J, dens=.4) for z in LINES]


def backs(s):
    """South and east sides: nobody's photograph shows them. Same panels and window sizes, kept plain."""
    for a, b, us, uo in ((SW, SE, (7.3, 17.7), 300), (SE, NE, (6.5, 16.5, 26.5, 36.5), 350)):
        w = edge(s, a, b, uo); L = math.dist(a, b); ops = [(c-2.9, c+2.9) for c in us]; w.face(0, L, 0, 4.9, 0, S, dens=.2); z = 4.9
        for (lo, hi), top in zip(ROWS[:2], (9.6, TOP)):
            cells(w, 0, L, z, top, S, [(c, 2.9, lo, hi, 0) for c in us], 0, .3); z = top
            for p, q in ops: w.s.lite = True; [fixed(w, p+i*(q-p)/3, p+(i+1)*(q-p)/3, lo, hi, -.18, 'alum', (p-.6, lo-1.2), 0) for i in range(3)]; w.s.lite = False
        n = round(L/2.5); joints(w, 0, L, ops, [u for p, q in ops for u in (p, q)]+[i*L/n for i in range(1, n) if not any(p-.5 < i*L/n < q+.5 for p, q in ops)], rows=ROWS[:2]); foot(w, 0, L, 0, 1, 1); coping(w, L, TOP)


def roof(s):
    m = (DX, SE[1]+(DX-SE[0])*(NE[1]-SE[1])/(NE[0]-SE[0])); flat_roof(s, [(DX, 0), SW, SE, m], 19.95); flat_roof(s, [(NW[0]+.02, DY+.02), (DX, DY+.02), m, NE], 19.95)
    for a, b in ((SW, SE), (SE, NE), (NE, NW), ((PX1, 0), SW)): w = edge(s, b, a); w.face(.9, math.dist(a, b)-.3, 19.95, TOP+.02, .36, S, dens=.4)
    prism(s, [(13, 9), (27, 9), (27, 19.5), (13, 19.5)], 19.9, 22.0, 'panel', .35, 'roof'); [prism(s, [(x, y), (x+2.2, y), (x+2.2, y+1.8), (x, y+1.8)], 19.9, 21.0, 'panel', .4, 'panel') for x, y in ((4, 14), (30, 13))]


def crimelab(s):
    front_west(s); front_north(s); corner(s); canopy(s); backs(s); roof(s)
    sunshade(s, (-11.66, -1.71), -1.05, 7.28, 8.95, 9.55, .2, 1.05); sunshade(s, (-10.05, -.19), -1.05, 7.25, 13.75, 14.2, .15, .82); sunshade(s, (-8.75, .92), -1.1, 7.25, 18.7, 19.05, .1, .62)
    for x, y in POLES: lathe(s, (x, y, -.7), [(.17, 0), (.17, .78), (.1, .84), (.095, 3.), (.05, 10.0)], LV, 12); lathe(s, (x, y, 9.28), [(.02, 0), (.12, .06), (.15, .15), (.12, .24), (.01, .3)], LV, 10)
    own = [sc.MAT[n] for n in (S, B, DK)]                                # the real blocks are smaller than those in the picture: courses of a third of a metre
    for i, m in enumerate(s.M):
        if m in own: s.UV[i] = s.UV[i]*1.65


SITE = dict(id='osm-way-136987763', name='Monroe County Crime Laboratory', origin=OUT[0], deg=math.degrees(math.atan2(OUT[1][1]-OUT[0][1], OUT[1][0]-OUT[0][0])), base=5.6, build=crimelab, seed=2011, clear=[[CC, CS, (CS[0], PY), (PX0, PY), (DX, GY), (GX, GY), (GX, DY), NW, CB, CE]],
            solids=[(TOP, BODY)]+[(4., [(x-.3, y-.3), (x+.3, y-.3), (x+.3, y+.3), (x-.3, y+.3)]) for x, y in ((-10.84, -1.09), (-5.53, -.74))])
PAVE = 14
