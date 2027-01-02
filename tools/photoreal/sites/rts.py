"""RTS Transit Center, 60 St. Paul Street: long red brick bus hall with a raised white roof and a round glass front between the bus gates (2014).

Outline: OSM way 298002688 (ODbL). Heights: USGS LiDAR (brick 7 m, roof 13.8 m). The St. Paul Street front is read by eye off four photographs (Pike, RTS, Colliers Engineering, WXXI); roof plan off the LiDAR and the State aerial
photograph; no photo pixels are used. The North Clinton Avenue end is drawn like the front and the long sides are estimates.
Building frame: origin at the north end of the St. Paul Street front, x south along it, y into the building, z from the sidewalk there.
"""
import math
import scene as sc
from downtown import K
from towers import edge
from civic import Q
from fitzhugh import flat_roof
from slabs import quad
from village import lights, cut

P0 = (-1050.2, 609.8); DEG = -74.86; BASE = 9.9; G = -1.5; H = 7.1; W, D = 39.1, 154.7; RISE = 1.7
BR, ST, WH, FR, DK, GT, IR = ('rts_'+n for n in ('brick', 'stone', 'metal', 'frame', 'inside', 'mullion', 'iron'))
TINT = {BR: '74453a', ST: 'c2b59c', WH: 'd2d3d1', FR: 'b9bdbd', DK: '4a4b49', GT: '8fa09c', IR: '1e1f21'}; PAINT = {BR: ('common', 4.4, .7, .7), ST: ('pale', [1.15, 1.07, .92], .8, .7)}; ROUGH = {WH: .45, FR: .4, GT: .4, IR: .5}


def gate(w, a, b, z, name, hi=4.9):
    """Bus gate under a flat stone arch."""
    hi = hi if not z else 3.85; l, r = a+1.1, b-1.1; w.face(a, b, (z+hi+.9), H, 0, BR, **Q); w.face(a, l, G, hi+.9, 0, BR, **Q); w.face(r, b, G, hi+.9, 0, BR, **Q); N = 10; f = lambda t: z+hi-1.+.9*math.sin(math.pi*t)
    for i in range(N): t, u = i/N, (i+1)/N; x, y = l+(r-l)*t, l+(r-l)*u; w.s.quad([w.pt(x, f(t), .05), w.pt(y, f(u), .05), w.pt(y, hi+.9 if z == 0 else z+hi+.9, .05), w.pt(x, hi+.9 if z == 0 else z+hi+.9, .05)], ST, **K); w.s.quad([w.pt(x, f(t), -.6), w.pt(y, f(u), -.6), w.pt(y, f(u), .05), w.pt(x, f(t), .05)], ST, **K)
    d = -16.; w.side(l, G, z+hi, d, 0, DK, True, **Q); w.side(r, G, z+hi, d, 0, DK, False, **Q); w.flat(l, r, z+hi, d, -.5, DK, False, **Q); w.flat(l, r, z+.02, d, 0, DK, True, **Q); w.face(l, r, z, z+hi, d, DK, **Q); [w.box(l+1, r-1, z+hi-.35, z+hi-.2, d+k*3.+.4, d+k*3.+.7, WH, 'fb', **K) for k in range(5)]
    [w.box(u-.55, u+.55, G, H+.35, 0, .3, BR, 'flrt', **Q) for u in (a+.55, b-.55)]; w.box(a-.1, b+.1, H-.05, H+.25, -.4, .12, ST, 'flrtb', **K); w.sign(name, (l+r)/2, (z+hi+.9+H)/2, .08, min(7.4, r-l-1), .62 if not z else .4)


def front(s, o, far):
    """Round glass front between two gates. far = the Clinton Avenue end."""
    z = RISE if far else 0.; w = edge(s, (W, D), (0, D), 50) if far else edge(s, (0, 0), (W, 0), 1); a, b = 14., 25.4
    gate(w, 0, 12., z, 'in'); gate(w, 27.4, W, z, 'out'); [w.face(p, q, G, H, 0, BR, **Q) for p, q in ((12., a), (b, 27.4))]; w.box(12., 27.4, H-.05, H+.25, -.4, .12, ST, 'flrtb', **K)
    m, r = (a+b)/2, (b-a)/2; N = 10; arc = lambda k, e=0.: (m-(r+e)*math.cos(math.pi*(.12+.76*k/N))/math.cos(math.pi*.12), .3+(r+e)*.62*math.sin(math.pi*(.12+.76*k/N))-.62*r*math.sin(math.pi*.12)+e*.4)
    X = [arc(k) for k in range(N+1)]; pt = lambda q, h: tuple(w.pt(q[0], h, q[1])); pl = lambda q: tuple(float(v) for v in w.pt(q[0], 0, q[1])[:2])
    for k in range(N):
        g = edge(s, pl(X[k]), pl(X[k+1]), 60+k+20*far); l = math.dist(pl(X[k]), pl(X[k+1])); g.face(0, l, G, z+.1, 0, ST, **K); mid = 2 <= k <= N-3
        if mid: lights(g, 0, l, z+.05, z+2.5, -.05, FR, FR, 2, .8, 5., .11)
        for i, lo in enumerate((.1, 1.9, 3.7, 5.5, 7.3, 9.1)):
            if not (mid and i == 0): lights(g, 0, l, z+max(lo, 2.55 if mid else 0), z+lo+1.8, 0, GT, GT, 1, None, 6., .06)
    for lo, hi, e, k0, k1 in ((5.3, 6.5, 1.5, 1, N-1), (10.9, 11.25, 1.7, 0, N), (11.25, 12.3, 2.7, 0, N)):                     # canopy over the doors, white edge of the big roof
        Y = [arc(k, e) for k in range(k0, k1+1)]
        for p, q in zip(Y, Y[1:]): s.quad([pt(p, z+lo), pt(q, z+lo), pt(q, z+hi), pt(p, z+hi)], WH, **K); [s.quad(v if u else v[::-1], WH, **K) for u, v in ((1, [pt(p, z+hi), pt(q, z+hi), pt((q[0], -6), z+hi), pt((p[0], -6), z+hi)]), (0, [pt(p, z+lo), pt(q, z+lo), pt((q[0], -6 if lo > 9 else 0), z+lo), pt((p[0], -6 if lo > 9 else 0), z+lo)]))]
        for p, u in ((Y[0], False), (Y[-1], True)): w.side(p[0], z+lo, z+hi, -6 if lo > 9 else 0, p[1], WH, u, **K)
    w.sign('rts', m, z+7.35, arc(N/2)[1]+1.35, 4.6, 1.6)
    if not far: [sc.lathe(s, (m-7+14*i/4, -5.6, 0), [(.3, -.3), (.3, .75), (.2, .95), (0, 1.)], ST, 12) for i in range(5)]


def side(s, a, b, k, z0, z1):
    """Long brick wall with wide windows over a stone foot, following the slope of the street."""
    w = edge(s, a, b, k); L = math.dist(a, b); n = max(1, round(L/8.6)); e = L/n
    for i in range(n):
        p, q = i*e, (i+1)*e; z = z0+(z1-z0)*(i+.5)/n; op = [(p+1.3, q-1.3, z+1.3, z+4.4)]; cut(w, p, q, G, H, op, BR, .25); lights(w, *op[0], -.15, GT, GT, 4, .6, 6., .08); w.box(p+1.2, q-1.2, z+4.4, z+4.75, 0, .06, ST, 'flrtb', **K); w.box(p+1.2, q-1.2, z+1.1, z+1.3, 0, .1, ST, 'flrtb', **K); w.box(p-.4, p+.4, G, H, 0, .22, BR, 'flr', **Q)
    w.box(0, L, H-.05, H+.22, -.4, .12, ST, 'flrtb', **K)


def build(s):
    front(s, 0, False); front(s, 0, True)
    side(s, (W, 0), (W-.6, D), 100, 0, RISE); NS = [(0, D), (-1., 141.5), (-4.8, 119.6), (-6.8, 97.9)]; NT = [(-6.9, 69.3), (-4.6, 46.1), (-.7, 24.4), (0, 0)]; y = lambda p: RISE*p[1]/D
    for k, (a, b) in enumerate([*zip(NS, NS[1:]), *zip(NT, NT[1:])]): side(s, a, b, 110+k, y(a), y(b))
    # raised roof on a band of windows
    R = [(11.6, 1.), (28., 1.), (27., 40.), (26.5, 80.), (26.5, 120.), (28., D-1), (12., D-1), (9., 125.), (5., 98.), (3., 75.), (6., 48.), (10., 20.)]; lo, hi = H-.2, 12.1
    for i in range(len(R)): a, b = R[i], R[(i+1) % len(R)]; w = edge(s, a, b, 130+i); l = math.dist(a, b); (w.face(0, l, lo, 9.2, 0, WH, **Q), lights(w, 0, l, 9.2, hi, -.1, GT, GT, max(2, round(l/2.6)), None, 6., .07))
    from flats import eave; eave(s, R, hi, .75, 1.5, WH); flat_roof(s, [(0, 0), (W, 0), (W-.6, D), *NS, *NT[:-1]], H-.1, 'roof')
    # offices behind, on the north side
    O = [(-23.6, 69.3), (-6.9, 69.3), (-3, 69.3), (-3, 97.9), (-23.8, 97.7)]; Z = 13.8-.0
    for i in range(len(O)):
        a, b = O[i], O[(i+1) % len(O)]; w = edge(s, a, b, 150+i); l = math.dist(a, b); m = max(1, round(l/3.4)); e = l/m; ops = [(j*e+.7, (j+1)*e-.7, z, z+1.9) for j in range(m) for z in (2., 6., 10.)] if i in (0, 3, 4) else []; cut(w, 0, l, G, Z, ops, BR, .2); [lights(w, *o, -.12, GT, GT, 2, .6, 4., .08) for o in ops]; w.box(0, l, Z, Z+.25, -.4, .1, ST, 'flrtb', **K)
    flat_roof(s, O, Z-.1, 'roof')


SITE = dict(id='osm-way-298002688', name='RTS Transit Center', origin=P0, deg=DEG, base=BASE, build=build, seed=60, solids=[(H, [(0, 0), (W, 0), (W-.6, D), (0, D), (-6.8, 97.9), (-23.8, 97.7), (-23.6, 69.3), (-6.9, 69.3)])])
