"""Houses built from public records instead of photographs.

Known for each house: mapped outline, measured height where no tree covers the roof, and the state's record of style, year and living area.
Worked out from those: which side faces the street, wings, roof pitch, storeys, whether part of the outline is a garage (outline larger than the living area).
Guessed, the same way every time for the same house, until someone who knows it says better: colours, window places, door place, shutters, chimney,
which end of a split-level is the high one. LOOK in the records file overrides any guess: {"siding": "white", "door": "red", "garage": "left", ...}.
"""
import json
import math
import pathlib
import numpy as np
import scene as sc
import terrain
from scene import Wall, tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q
from fitzhugh import up
from village import clap, framed, wgable, dormer, door, Wall_at

HERE = pathlib.Path(__file__).parent
SIDING = {'white': 'aeada6', 'cream': '9f9882', 'grey': '777a7b', 'blue': '59636c', 'sage': '686f60', 'tan': '8c7d68', 'yellow': '9f9270', 'red': '6a2e28'}
ROOF = {'charcoal': '3b3b3d', 'brown': '4a3f36', 'weathered': '5a564e'}
DOORS = {'black': '1f2124', 'green': '27402f', 'burgundy': '50191d', 'navy': '20304a'}
PITCH = {'Ranch': (.26, .5, .36), 'Cape': (.62, 1.0, .82), 'Colonial': (.35, .8, .52), 'Old': (.5, 1.1, .78), 'Split': (.26, .5, .36), 'Raised': (.26, .5, .34), 'Bungalow': (.4, .75, .52), 'Garage': (.3, .8, .5)}
F2 = {'Ranch': 1., 'Cape': 1.55, 'Colonial': 2., 'Old': 2., 'Split': 1.5, 'Raised': 1.8, 'Bungalow': 1.4, 'Garage': 1.}


def dice(name, salt=''):
    h = 2166136261
    for c in (name+salt).encode(): h = (h ^ c)*16777619 & 0xffffffff
    return (h >> 7) % 1000/999


def rects(P):
    """A right-angled outline as rectangles, largest first, in the direction of its longest side. Returns (angle, rectangles)."""
    n = len(P); i = max(range(n), key=lambda i: math.dist(P[i], P[(i+1) % n])); a = math.atan2(P[(i+1) % n][1]-P[i][1], P[(i+1) % n][0]-P[i][0]); c, s = math.cos(a), math.sin(a); L = [(x*c+y*s, -x*s+y*c) for x, y in P]
    def lines(v):
        o = []
        for q in sorted(v):
            if not o or q-o[-1][-1] > .55: o.append([q])
            else: o[-1].append(q)
        return [sum(q)/len(q) for q in o]
    X, Y = lines([p[0] for p in L]), lines([p[1] for p in L])
    def inside(x, y):
        r = False
        for (x0, y0), (x1, y1) in zip(L, L[1:]+L[:1]):
            if (y0 > y) != (y1 > y) and x < (x1-x0)*(y-y0)/(y1-y0)+x0: r = not r
        return r
    C = {(i, j) for i in range(len(X)-1) for j in range(len(Y)-1) if inside((X[i]+X[i+1])/2, (Y[j]+Y[j+1])/2)}; out = []
    while C:
        best = None
        for i0 in range(len(X)-1):
            for i1 in range(i0+1, len(X)):
                for j0 in range(len(Y)-1):
                    for j1 in range(j0+1, len(Y)):
                        if all((i, j) in C for i in range(i0, i1) for j in range(j0, j1)): A = (X[i1]-X[i0])*(Y[j1]-Y[j0]); best = max(best or (0,), (A, i0, i1, j0, j1))
        A, i0, i1, j0, j1 = best; C -= {(i, j) for i in range(i0, i1) for j in range(j0, j1)}
        if A > 4 and min(X[i1]-X[i0], Y[j1]-Y[j0]) > 1.: out.append((X[i0], X[i1], Y[j0], Y[j1]))
    return a, out


class House:
    def __init__(h, s, key, id, r, origin, base):
        h.strips = []; h.s, h.key, h.id, h.r, h.o, h.look = s, key, id, r, origin, r.get('look', {}); a, R = rects(r['points']); c, n = math.cos(a), math.sin(a); st = h.st = r['style']; m = R[0]; mid = ((m[0]+m[1])/2, (m[2]+m[3])/2); world = lambda u, v: (u*c-v*n, u*n+v*c)
        w = world(*mid); d = (r['road'][0]-w[0], r['road'][1]-w[1]); D = [(1, 0), (0, 1), (-1, 0), (0, -1)]; F = max(D, key=lambda q: world(*q)[0]*d[0]+world(*q)[1]*d[1]); t = (-F[1], F[0]); i = (-F[0], -F[1])    # F looks at the street
        fr = lambda q: (lambda A: (min(x[0] for x in A), max(x[0] for x in A), min(x[1] for x in A), max(x[1] for x in A)))([((u-mid[0])*t[0]+(v-mid[1])*t[1], (u-mid[0])*i[0]+(v-mid[1])*i[1]) for u in q[:2] for v in q[2:]])
        h.R = [fr(q) for q in R]; T = lambda x, y: world(mid[0]+x*t[0]+y*i[0], mid[1]+x*t[1]+y*i[1]); h.T = lambda x, y: tuple(np.array(T(x, y))-origin); h.G = lambda x, y: terrain.height(*T(x, y))-base
        x0, x1, y0, y1 = h.R[0]; gs = [h.G(x, y) for x in (x0, x1) for y in (y0, y1)]; h.gz = sum(gs)/4; h.z = max(gs)+(.12 if st == 'Garage' else .38); h.low = min(gs)-.5
        A = sum((q[1]-q[0])*(q[3]-q[2]) for q in h.R); h.extra = A-r['living']/F2[st]; pick = lambda k, V: h.look.get(k) or V[int(dice(id, k)*len(V)*.999)]
        id = r.get('of', id); old = r['built'] < 1940; new = r['built'] > 1969; h.col = {'side': pick('siding', ['white', 'yellow', 'sage', 'cream', 'grey', 'red'] if old else ['tan', 'cream', 'grey', 'white', 'sage', 'blue', 'grey'] if new else ['white', 'white', 'cream', 'grey', 'blue', 'sage', 'tan', 'yellow']), 'roof': pick('roof', list(ROOF)), 'door': pick('door', list(DOORS)), 'shut': pick('shutters', ['black', 'black', 'green', 'burgundy', 'navy'])}
        h.S, h.RF, h.DO, h.SH = (key+'_'+v for v in (h.col['side'], h.col['roof'], 'd'+h.col['door'], 'd'+h.col['shut'])); h.W, h.LN, h.CO, h.BK = (key+'_'+v for v in ('trim', 'redline' if h.col['side'] == 'red' else 'line', 'concrete', 'chimney'))

    def e(h, a, b): return edge(h.s, h.T(*a), h.T(*b), int(1000*dice(h.id)))

    def free(h, i, x, y): return not any(j != i and q[0]-.05 < x < q[1]+.05 and q[2]-.05 < y < q[3]+.05 for j, q in enumerate(h.R))

    def window(h, w, a, b, lo, hi, n=1, shut=False):
        framed(w, a, b, lo, hi, h.W, n, 0., 0, .09); e = (b-a)/n; [w.box(a+i*e, a+(i+1)*e, (lo+hi)/2-.022, (lo+hi)/2+.022, -.06, -.005, h.W, 'ftb', dens=.15) for i in range(n) if e < 1.25]
        if shut: [w.box(x-.17, x+.17, lo-.04, hi+.04, .02, .05, h.SH, 'flrtb', dens=.12) for x in (a-.3, b+.3)]

    def wall(h, i, a, b, z1, ops=(), skip=False):
        """One side of a part: foundation, boards with openings (left, right, low, high, lights, shutters). Openings behind another part are dropped."""
        w = h.e(a, b); L = math.dist(a, b); u = ((b[0]-a[0])/L, (b[1]-a[1])/L); n = (u[1], -u[0]); keep = [o for o in ops if all(h.free(i, a[0]+u[0]*x+n[0]*.4, a[1]+u[1]*x+n[1]*.4) for x in (o[0]-.3, (o[0]+o[1])/2, o[1]+.3)) and o[0] > .25 and o[1] < L-.25]
        if all(not h.free(i, a[0]+u[0]*x+n[0]*.4, a[1]+u[1]*x+n[1]*.4) for x in np.linspace(.2, L-.2, 7)) and skip: return w, L, []
        w.face(0, L, h.low, h.z-.12, 0, h.CO, dens=.1); clap(w, 0, L, h.z-.12, z1, h.S, h.LN, [(o[0], o[1], o[2], o[3]) for o in keep], 0, .19)
        for o in keep:
            if len(o) > 4 and o[4]: h.window(w, *o[:5], len(o) > 5 and o[5])
        [w.box(x-.06, x+.06, h.z-.12, z1, 0, .035, h.W, 'flr', dens=.1) for x in (.06, L-.06)]; return w, L, keep

    def roof(h, i, ev, k, along, ends=(1, 1), over=.38, ext=0.):
        """Pitched roof over part i. along: the ridge runs parallel to the street. k = slope. Gable triangles where ends says so."""
        x0, x1, y0, y1 = h.R[i]; half = ((y1-y0) if along else (x1-x0))/2; zr = ev+k*half; L = (x1-x0) if along else (y1-y0); sides = ((h.e((x0, y1), (x0, y0)), 2*half), (h.e((x1, y0), (x1, y1)), 2*half)) if along else ((h.e((x0, y0), (x1, y0)), 2*half), (h.e((x1, y1), (x0, y1)), 2*half))
        for (w, W), e in zip(sides, ends):
            wgable(w, 0, W, 0 if e else ext, -L/2, ev, zr, h.RF, h.W, over if e else 0.)
            if e: top = lambda z, W=W: ((z-ev)/k, W-(z-ev)/k); q = (W/2-.38, W/2+.38, ev+.35, ev+1.45); v = zr-ev > 2.1; clap(w, 0, W, ev, zr-.04, h.S, h.LN, [q] if v else (), 0, .19, top); (h.window(w, *q) if v else w.box(W/2-.22, W/2+.22, zr-.75, zr-.35, 0, .04, h.W, 'flrtb', dens=.12))
        return zr

    def garagedoor(h, w, a, b, z):
        w.box(a, b, z, z+2.15, -.04, .03, h.W, 'flrt', dens=.1); [w.box(a+.03, b-.03, z+.53*j, z+.53*j+.025, .03, .034, h.LN, 'f', dens=.15) for j in (1, 2, 3)]; n = max(4, round((b-a)/.6)); e = (b-a)/n; [w.box(a+(j+.12)*e, a+(j+.88)*e, z+1.7, z+2.02, .03, .036, key_glass(h), 'f', dens=.2) for j in range(n)]
        for q in ((a-.12, a, z, z+2.28), (b, b+.12, z, z+2.28), (a, b, z+2.15, z+2.28)): w.box(*q, -.04, .06, h.W, 'flrtb', dens=.12)

    def lane(h, g, y):
        """Where the driveway runs: to the detached garage when there is one beside or behind the house, else along side g."""
        a, b = min(q[0] for q in h.R), max(q[1] for q in h.R); q = h.r.get('garages')
        if q:
            v = np.array(q[0][:2])-h.o-h.T(0, 0); X, Y = np.array(h.T(1, 0))-h.T(0, 0), np.array(h.T(0, 1))-h.T(0, 0); gx, gy = float(v@X), float(v@Y); s = q[0][2]/2
            if gx > b+.9 or gx < a-.9: return gx, gy-s, 1.4 if s < 3 else 2.2
            g = 1 if gx > (a+b)/2 else -1; y = max(y, gy-s-1)
        return (b+1.9 if g > 0 else a-1.9), y, 1.35

    def drive(h, x, half, y0):
        """Driveway from the garage or the house's side to the road."""
        a = np.array(h.T(x, y0))+h.o; r = np.array(h.r['road']); f = np.array(h.T(x, y0-1))+h.o-a; reach = max(4., float(np.dot(r-a, f))-2.6); n = max(2, int(reach/1.8)); m = h.key+'_drive'; k = lambda x_, v: max(h.G(x_+a_, v+b_) for a_ in (-.35, 0, .35) for b_ in (-.45, 0, .45))   # just above the highest ground near each corner, so no lawn shows through
        h.strips.append([h.T(x+s*(half+.5), v) for s, v in ((-1, y0-reach), (1, y0-reach), (1, y0), (-1, y0))])
        for j in range(n): p, q = y0-reach*j/n, y0-reach*(j+1)/n; [up(h.s, [(*h.T(x+g*half, v), k(x+g*half, v)+.06) for g, v in ((l, q), (l+1, q), (l+1, p), (l, p))], m, dens=.3) for l in (-1, 0)]

    def stoop(h, w, c, porch=False):
        """Steps and landing at the door, with a small roof on some houses."""
        d = 1.2; w.box(c-.85, c+.85, h.low, h.z-.04, 0, d, h.CO, 'flrt', dens=.1); g = h.gz; n = max(1, round((h.z-g)/.19)); [w.box(c-.7, c+.7, h.low, h.z-.04-(h.z-g)*(j+1)/(n+1), d+.3*j, d+.3*(j+1), h.CO, 'flrt', dens=.1) for j in range(n)]
        if porch: wgable(w, c-.95, c+.95, 1.15, 0, h.z+2.35, h.z+2.95, h.RF, h.W, .12); w.s.quad([w.pt(c-.95, h.z+2.35, 1.12), w.pt(c+.95, h.z+2.35, 1.12), w.pt(c, h.z+2.93, 1.12), w.pt(c, h.z+2.93, 1.12)], h.W, dens=.12); [w.box(x-.06, x+.06, h.z-.04, h.z+2.35, .98, 1.1, h.W, 'flr', dens=.12) or w.side(x, h.z, h.z+.1, .9, 1., h.W, True, dens=.12) for x in (c-.78, c+.78)]

    def build(h):
        if h.st == 'Garage': return h.outbuilding()
        getattr(h, 'split' if h.st == 'Split' else 'plain')(); h.wings()

    def outbuilding(h):
        """Detached garage or shed in the colours of its house."""
        x0, x1, y0, y1 = h.R[0]; W, D = x1-x0, y1-y0; big = W > 2.9 and D > 4.4; along = W > D*1.25; ev = h.z+(2.45 if big else 2.05); half = (D if along else W)/2; k = h.pitch(ev, half); z = h.z; d = 4.9 if W > 6.4 else min(2.75, W-.7) if big else .9
        w, _, _ = h.wall(0, (x0, y0), (x1, y0), ev, [(W/2-d/2, W/2+d/2, h.gz-.3 if big else z, z+2.0 if big else z+1.9, 0)])
        if big: h.garagedoor(w, W/2-d/2, W/2+d/2, h.G((x0+x1)/2, y0)+.04)
        else: w.box(W/2-d/2, W/2+d/2, z-.1, z+1.9, -.05, .02, h.W, 'flrt', dens=.12)
        for a, b in (((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))): l = math.dist(a, b); h.wall(0, a, b, ev, [(l/2-.4, l/2+.4, z+1.05, z+1.85, 1)] if big and l > 5 else [])
        h.roof(0, ev, k, along, over=.25); h.ridge = ev+k*half; h.eave = (ev, k); h.wings()

    def frontdoor(h, c, lo, hi):
        """The door's place, moved along the wall if a wing stands in front of it."""
        x0, _, y0, _ = h.R[0]; ok = lambda u: all(h.free(0, x0+u+g, y0-.5) for g in (-.95, 0, .95)); X = [u for u in np.arange(lo+.9, hi-.85, .2) if ok(u)]; return c if ok(c) or not X else float(min(X, key=lambda u: abs(u-c)))

    def pitch(h, ev, half):
        """Slope that brings the ridge to the measured height, within what the style allows."""
        lo, hi, usual = PITCH[h.st]; H = h.r.get('height'); return min(hi, max(lo, (H-(ev-h.gz))/half)) if H else usual

    def garage_here(h): return h.look.get('garage') != 'none' and not h.r.get('garages') and h.extra > 16 and h.r['built'] >= 1940

    def side_garage(h):
        """The wing most likely to be a garage: beside the main part, right size, opening to the street."""
        x0, x1, y0, y1 = h.R[0]; c = [(q[1]-q[0], i) for i, q in enumerate(h.R) if i and (q[0] > x1-.6 or q[1] < x0+.6 or (q[3] < y0+.6 and q[1]-q[0] > 4.8 and h.r['built'] >= 1958)) and q[1]-q[0] > 3. and q[3]-q[2] > 4.6 and all(h.free(i, x, q[2]-.5) for x in np.linspace(q[0]+.4, q[1]-.4, 4))]; return max(c)[1] if c and h.garage_here() else None

    def plain(h):
        """Ranch, Cape, Colonial or old-style main part."""
        x0, x1, y0, y1 = h.R[0]; W, D = x1-x0, y1-y0; raised = h.st == 'Raised'; two = h.st in ('Colonial', 'Old', 'Raised'); ev = h.z+(4.3 if raised else 5.35 if two else 2.62); lo, hi, u0, u1 = (.2, 1.15, 2.55, 3.75) if raised else (.62, 2.25, 3.3, 4.8) if h.st == 'Old' else (.7, 2.12, 3.45, 4.75); along = W >= D*.95 or h.st in ('Ranch', 'Cape'); half = (D if along else W)/2; k = h.pitch(ev, half); z = h.z; sh = h.r['built'] >= 1938; f0, f1 = 0., W
        own = h.garage_here() and h.side_garage() is None and W > 11 and h.st in ('Ranch', 'Cape', 'Colonial', 'Raised'); gw = 4.9 if h.extra > 34 and W > 15 else 2.75
        if own: left = h.look.get('garage', 'left' if dice(h.id, 'garage') < .5 else 'right') == 'left'; f0, f1 = (gw+1.3, W) if left else (0., W-gw-1.3); g0 = .65 if left else W-gw-.65
        L = f1-f0; mid = f0+L/2; ops = []; mirror = dice(h.id, 'turn') < .5
        if h.st == 'Ranch' or not along or (h.st == 'Old' and L < 8.5):                                             # door off the middle, wide window in the living room
            c = f0+L*(.42 if L > 9 else .26); ops = [(c+1.3, c+1.3+min(2.5, L*.24), z+.6, z+2.1, 3, False)]; x = c+1.3+min(2.5, L*.24)+1.1
            while x+1.0 < f1-.5: ops.append((x, x+1.0, z+.95, z+2.1, 1, sh)); x += 2.6
            x = c-1.9
            while x > f0+.45: ops.append((x, x+1.0, z+.95, z+2.1, 1, sh)); x -= 2.6
        else:
            c = mid; n = max(1, int((L/2-1.0)/2.35)); e = (L/2-.95)/n; ops = [(c+g*(.95+e*(j+.5))-.5, c+g*(.95+e*(j+.5))+.5, z+lo, z+hi, 1, sh) for g in (-1, 1) for j in range(n)]
        if mirror: ops = [(f0+f1-o[1], f0+f1-o[0], *o[2:]) for o in ops]; c = f0+f1-c
        c = h.frontdoor(c, f0, f1); ops = [o for o in ops if o[1] < c-.62 or o[0] > c+.62]
        if two: m = max(2, round(W/2.7)); ops += [(W*(j+.5)/m-.48, W*(j+.5)/m+.48, z+u0, z+u1, 1, sh) for j in range(m)]
        wide = [(c-.5, c+.5, z, z+2.1, 0)]+([(g0, g0+gw, h.gz, z+2.0, 0)] if own else [])
        w, _, _ = h.wall(0, (x0, y0), (x1, y0), ev, ops+wide); door(w, c-.46, c+.46, z, z+2.06, h.DO, 0., .55 if dice(h.id, 'lite') < .6 else .72); [w.box(*q, -.05, .05, h.W, 'flrtb', dens=.12) for q in ((c-.58, c-.46, z, z+2.18), (c+.46, c+.58, z, z+2.18), (c-.46, c+.46, z+2.06, z+2.18))]; h.stoop(w, c, h.st not in ('Old', 'Bungalow') and dice(h.id, 'hood') < .4)
        if own: h.garagedoor(w, g0, g0+gw, h.G(x0+g0+gw/2, y0)+.06); h.drive(x0+g0+gw/2, gw/2+.15, y0)
        for a, b in (((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
            l = math.dist(a, b); m = max(1, round(l/3.6)); o = [(l*(j+.5)/m-.45, l*(j+.5)/m+.45, z+(lo if two else .9), z+(hi if two else 2.1), 1) for j in range(m)]; o += [(l*(j+.5)/m-.45, l*(j+.5)/m+.45, z+u0, z+u1, 1) for j in range(m)] if two else []; h.wall(0, a, b, ev, o)
        zr = h.roof(0, ev, k, along); h.ridge = zr; h.eave = (ev, k)
        if h.st in ('Cape', 'Bungalow') and along and k > .5:                                                                    # two or three dormers on the street side
            n = 1 if h.st == 'Bungalow' else 2 if W < 13.5 else 3; d = 1.25; foot = ev+k*d-.05; ht = min(1.15, zr-.75-foot); [dormer(h.s, w, W*(j+.5)/n if n != 2 else W/2+(j*2-1)*W*.24, foot, .46 if n > 1 else .8, ht, (ht+.7)/k+.15, h.S, h.W, h.RF, -d, .5) for j in range(n) if ht > .7]
        if h.st in ('Old', 'Bungalow') and all(h.free(0, x, y0-1.) for x in np.linspace(x0+.4, x1-.4, 6)): h.porch(w, W, ev)
        if not own and h.side_garage() is None: g = 1 if dice(h.id, 'drive') < .5 else -1; X, Y, b = h.lane(g, y0+D*.6); h.drive(X, b, Y)
        h.chimney(along, x0, x1, y0, y1, zr, k)

    def porch(h, w, W, ev):
        """Open front porch across an old house."""
        d = 2.1; z = h.z-.05; t = h.z+2.65; w.box(.1, W-.1, z-.16, z, 0, d, h.W, 'flrt', dens=.1); w.box(.2, W-.2, h.low, z-.16, 0, d-.1, h.LN, 'flr', dens=.1); up(h.s, [w.pt(-.15, t+.05, d+.25), w.pt(W+.15, t+.05, d+.25), w.pt(W-.4, t+.85, 0), w.pt(.4, t+.85, 0)], h.RF, uv=[(0, 0), (W, 0), (W, 2.5), (0, 2.5)], dens=.1); w.box(-.1, W+.1, t-.2, t+.06, 0, d+.2, h.W, 'flrb', dens=.1)
        for u, g in ((-.15, -1), (W+.15, 1)): q = [w.pt(u, t+.05, d+.25), w.pt(u-g*.55, t+.85, 0), w.pt(u, t+.05, 0)]; up(h.s, [*q, q[2]], h.RF, dens=.12)
        n = max(2, round(W/2.8)); X = [.25+(W-.5)*j/n for j in range(n+1)]; [prism(h.s, [tuple(w.pt(x+a, 0, d-.15+b)[:2]) for a, b in ((-.08, .08), (.08, .08), (.08, -.08), (-.08, -.08))], z, t-.15, h.W, .12, h.W) for x in X]

    def chimney(h, along, x0, x1, y0, y1, zr, k):
        t = dice(h.id, 'chimney'); 
        if h.look.get('chimney') == 'none' or t > .85: return
        g = 1 if t < .42 else -1; x = (x1-1. if g > 0 else x0+1.) if along else (x0+x1)/2+.7; y = (y0+y1)/2+.55 if along else (y0+y1)/2; p = [h.T(x+a, y+b) for a, b in ((-.42, -.32), (.42, -.32), (.42, .32), (-.42, .32))]; p = p if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) > 0 else p[::-1]; prism(h.s, p, zr-1.2, zr+.85, h.BK, .1, h.CO)

    def split(h):
        """Split-level: one end a storey over a half-sunk one with the garage, the other a single storey half a flight up."""
        x0, x1, y0, y1 = h.R[0]; W, D = x1-x0, y1-y0; side = h.look.get('high') or ('left' if dice(h.id, 'high') < .5 else 'right'); L = side == 'left'; m = x0+W*(.46 if L else .54); hi, lo = ((x0, m, y0, y1), (m, x1, y0, y1)) if L else ((m, x1, y0, y1), (x0, m, y0, y1)); z = h.z; R = h.R; i = len(R)
        evh, evl = z+4.15, z+2.75; own = h.garage_here() and h.side_garage() is None; h.R = R+[]; k = min(.5, max(.26, (h.r['height']-(evh-h.gz))/(D/2))) if h.r.get('height') else .36
        for part, ev, high in ((hi, evh, 1), (lo, evl, 0)):
            a0, a1 = part[:2]; w_ = a1-a0; ops = []; wide = []; n = max(1, round(w_/2.9))
            if high: ops = [(w_*(j+.5)/n-.5, w_*(j+.5)/n+.5, z+2.35, z+3.55, 1, True) for j in range(n)]; gw = min(2.75, w_-1.2); wide = [(w_/2-gw/2, w_/2+gw/2, h.gz, z+1.62, 0)] if own else []; ops += [] if own else [(w_*(j+.5)/n-.5, w_*(j+.5)/n+.5, z+.15, z+1.05, 1) for j in range(n)]
            else: c = 1.1 if L else w_-1.1; g = 1 if L else -1; q = sorted((c+g*1.25, c+g*min(3.9, w_-1.5))); ops = [(*q, z+.65, z+2.15, 3)]; wide = [(c-.5, c+.5, z, z+2.1, 0)]
            w, _, _ = h.wall(0, (a0, y0), (a1, y0), ev, ops+wide)
            if not high: door(w, c-.46, c+.46, z, z+2.06, h.DO, 0., .6); [w.box(*q, -.05, .05, h.W, 'flrtb', dens=.12) for q in ((c-.58, c-.46, z, z+2.18), (c+.46, c+.58, z, z+2.18), (c-.46, c+.46, z+2.06, z+2.18))]; h.stoop(w, c)
            elif own: h.garagedoor(w, w_/2-gw/2, w_/2+gw/2, h.G((a0+a1)/2, y0)+.06); h.drive((a0+a1)/2, gw/2+.15, y0)
            for a, b in (((a1, y0), (a1, y1)), ((a1, y1), (a0, y1)), ((a0, y1), (a0, y0))):
                l = math.dist(a, b); m2 = max(1, round(l/3.6)); inner = abs(a[0]-m) < .01 and abs(b[0]-m) < .01; o = [] if inner else [(l*(j+.5)/m2-.45, l*(j+.5)/m2+.45, z+(2.35 if high else .9), z+(3.55 if high else 2.1), 1) for j in range(m2)]; h.wall(0, a, b, ev, o)
            h.R = [part]+R[1:]; zr = h.roof(0, ev, k, True, (1, 1) if high else ((0, 1) if L else (1, 0))); h.R = R; h.eave = (evl, k); h.ridge = max(getattr(h, 'ridge', 0), zr)
        if not own and h.side_garage() is None: h.drive((max(q[1] for q in R)+1.9) if not L else (min(q[0] for q in R)-1.9), 1.35, y0+D*.6)

    def wings(h):
        g = h.side_garage(); X0, X1, Y0, Y1 = h.R[0]
        for i, (x0, x1, y0, y1) in enumerate(h.R):
            if not i: continue
            W, D = x1-x0, y1-y0; beside = x0 > X1-.6 or x1 < X0+.6; along = beside and W >= 2.4; half = (D if along else W)/2; ev = h.z+(2.45 if beside else 2.5); k = min(.62, max(.2, (h.ridge-.35-ev)/half)) if h.st != 'Old' else .45; z = h.z; k = min(k, .5 if half > 3.5 else .62)
            for j, (a, b) in enumerate((((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0)))):
                l = math.dist(a, b); n = max(1, round(l/3.2)); o = [(l*(q+.5)/n-.45, l*(q+.5)/n+.45, z+.85, z+2.05, 1) for q in range(n) if l > 2.2]
                if i == g and j == 0: gw = 4.9 if l > 6.2 else min(2.75, l-.9); w, _, _ = h.wall(i, a, b, ev, [(l/2-gw/2, l/2+gw/2, h.gz-.3, z+2.0, 0)]); h.garagedoor(w, l/2-gw/2, l/2+gw/2, h.G((x0+x1)/2, y0)+.06); h.drive((x0+x1)/2, gw/2+.15, y0)
                else: h.wall(i, a, b, ev, o, True)
            h.roof(i, ev, k, along, (int(x1 < X1+.6), int(x0 > X0-.6)) if along else (int(y0 < Y0-.3), int(y1 > Y1+.3)), ext=0. if beside else max(0., (ev+k*half-h.eave[0])/h.eave[1])+.25)

    def solid(h, top=5.):
        o = [h.T(x, y) for x, y in ()]; P = [tuple(np.array(p)-h.o) for p in h.r['points']]; return (h.z+top, P if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])) > 0 else P[::-1])


def key_glass(h): return h.key+'_pane'


def street(key, record, ids, name, look={}):
    """SITE, TINT, PAINT and ROUGH for a row of houses baked together. record: the name of a file in records/, or the houses themselves (homes.py), which share one palette."""
    d = record if isinstance(record, dict) else json.load(open(HERE/'records'/(record+'.json')))['houses']; paint = 'home' if isinstance(record, dict) else key; H = [(i, d[i]) for i in ids]; o = np.array(H[0][1]['points'][0]); base = min(terrain.height(*p) for _, r in H for p in r['points'])-.05; hs = [House(None, paint, i, r, o, base) for i, r in H]
    def build(s):
        for h in hs: h.s = s; h.strips.clear(); h.__dict__.pop('ridge', None); h.build(); h.s = None       # let the finished block go: hundreds of them do not fit in memory
    clear = lambda: [[h.T(x, y) for x, y in ((h.R[0][0]-1, h.R[0][2]-5), (h.R[0][1]+1, h.R[0][2]-5), (h.R[0][1]+1, h.R[0][2]), (h.R[0][0]-1, h.R[0][2]))] for h in hs if h.st != 'Garage']+([q for h in hs for q in h.strips] if paint == 'home' else [])   # driveways are known once the houses are built
    if paint != 'home': clear = clear()
    site = dict(id=ids[0], also=ids[1:], name=name, origin=tuple(o), deg=0., base=base, build=build, seed=len(ids), solids=[h.solid(2.4 if h.st == 'Garage' else 5.5 if h.st in ('Old', 'Colonial', 'Split', 'Raised') else 3.6) for h in hs], feet=[round(h.low, 2) for h in hs], clear=clear)
    return site, *palette(paint), hs


def palette(key):
    tint = {key+'_'+k: v for k, v in {**SIDING, **ROOF, **{'d'+a: b for a, b in DOORS.items()}, 'trim': 'c9c8c3', 'line': '7d7b74', 'redline': '43201b', 'concrete': '6f6c66', 'chimney': '6e4737', 'drive': '4a4947', 'pane': '232a30'}.items()}
    return tint, {key+'_chimney': ('common', 4.3, .9, .45)}, {**{key+'_'+k: .85 for k in SIDING}, **{key+'_'+k: .95 for k in ROOF}, key+'_pane': .2, key+'_drive': .95}
