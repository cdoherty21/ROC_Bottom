"""The Strong National Museum of Play, One Manhattan Square: concrete museum of 1982, blocks, wave roof and butterfly wings of 2006, garage of 2020, silver entrance and
patterned block of 2023 (CJS Architects).

Shapes follow the owner's drone video link and eight photographs (all looked at only), set on the mapped outlines. The wave roof's exact curve, the service yard,
the wall on Chestnut Street and all heights not in the LiDAR are estimates. The board-game characters and branded pieces in the garden are left out on purpose;
the letter boards, coloured path and planting stand in for the garden.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q
from fitzhugh import up, flat_roof
import terrain
from village import frame_of, walk

P0, P1 = (-411., -50.), (-311., -50.); BASE = 5.5; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
p = lambda x, y: (x+411., y+50.); m = lambda v: v-BASE                                  # map metres in, building metres out
N = lambda n: 'strong_'+n
CO, TN, GY, WH, SV, MU, RF, WV, RD, BL, YE, GN, OR, PU, DK, G1, G2, G3, CY, WD, LF, SO, MB = (N(k) for k in ('concrete', 'tan', 'garage', 'white', 'silver', 'mullion', 'roof', 'wave', 'red', 'blue', 'yellow', 'green', 'orange', 'purple', 'dark', 'grey1', 'grey2', 'grey3', 'canopy', 'wood', 'leaf', 'soil', 'membrane'))
RAIN = [('r00', 'e4e2d4'), ('r01', 'dcc23a'), ('r02', 'd99a24'), ('r03', 'cc5f22'), ('r04', 'b82a34'), ('r05', 'b52a66'), ('r06', '8a4a9c'), ('r07', '7f78b8'), ('r08', '3f78b4'), ('r09', '2a94b4'), ('r10', '2f9a72'), ('r11', '3f9440'), ('r12', '2c6e38')]
rain = lambda t: N(RAIN[min(12, max(0, int(t*13)))][0])
FL = m(8.35)                                                                            # floor of the new entrance


def inside(P, u):
    """Heights where a vertical line at u runs inside the polygon."""
    z = sorted(a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]) for a, b in zip(P, P[1:]+P[:1]) if (a[0] <= u) != (b[0] <= u)); return list(zip(z[::2], z[1::2]))


def clip(P, a, b, lo, hi):
    """Polygon cut to a rectangle."""
    for ax, lim, sg in ((0, a, 1), (0, b, -1), (1, lo, 1), (1, hi, -1)):
        O = []; f = lambda v: sg*(v[ax]-lim)
        for v, w in zip(P, P[1:]+P[:1]):
            if f(v) >= 0: O.append(v)
            if f(v)*f(w) < 0: t = f(v)/(f(v)-f(w)); O.append((v[0]+(w[0]-v[0])*t, v[1]+(w[1]-v[1])*t))
        P = O
        if len(P) < 3: return []
    return P


def mass(s, P, z1, mat=CO, top=RF, z0=0., skip=(), par=.5, dens=.035):
    """A plain volume with a parapet; skip = walls something else covers."""
    n = len(P)
    for i in range(n):
        a, b = P[i], P[(i+1) % n]; L = math.dist(a, b); w = edge(s, a, b, 37*i)
        if i not in skip: k = max(1, round(L/7)); [w.face(L*j/k, L*(j+1)/k, z0, z1, 0, mat, dens=dens) for j in range(k)]; [w.box(L*j/k-.03, L*j/k+.03, max(z0, 1.), z1, -.01, .012, DK, 'f', dens=.05) for j in range(1, k)]
        w.box(0, L, z1, z1+.08, -.35, .04, MU, 'flrt', dens=.06); edge(s, b, a).face(0, L, z1-par, z1, .35, CO, dens=.05)
    flat_roof(s, P, z1-par, top)


# ---- 2023: patterned upper floor over a glass ground floor
BK = [p(-326.2, -24.4), p(-304.5, -6.5), p(-333.2, 27.8), p(-355.8, 9.2)]; Z0, Z1 = FL+4.2, FL+13.6
def cubes(w, L, z0, z1, accents, seed):
    """Tumbling-block panels in white and greys; accents = (column, row, paint of top, left and right face)."""
    r = np.random.default_rng(seed); cw, h, H = 1.42, .82, 2.05; A = {(a, b): c for a, b, *c in accents}
    for j in range(-1, int((z1-z0)/(h+H))+2):
        for i in range(-1, int(L/(2*cw))+2):
            x = i*2*cw+(cw if j % 2 else 0); y = z0+j*(h+H); t = r.random(); c = A.get((i, j)) or ([G1, G2, G3] if t < .5 else [G1, G1, G3] if t < .72 else [G2, G1, G2] if t < .88 else [G1, G3, G1])
            for f, q in zip(c, ([(x, y+H), (x+cw, y+H+h), (x, y+H+2*h), (x-cw, y+H+h)], [(x-cw, y+h), (x, y), (x, y+H), (x-cw, y+H+h)], [(x, y), (x+cw, y+h), (x+cw, y+H+h), (x, y+H)])):
                k = clip(q, 0, L, z0, z1)
                for a in range(1, len(k)-1, 2): v = [k[0], k[a], k[a+1], k[min(a+2, len(k)-1)]]; w.s.quad([w.pt(*o, 0) for o in v], f, uv=v, dens=.05)
def block(s):
    ac = {0: [(8, 0, YE, YE, OR), (9, 1, YE, OR, YE), (9, 0, YE, YE, YE), (2, 1, OR, RD, OR)], 1: [(0, 0, YE, YE, YE), (0, 1, YE, YE, OR), (3, 2, BL, BL, BL), (8, 0, OR, RD, OR), (8, 1, OR, RD, OR), (12, 0, BL, BL, BL), (12, 1, BL, BL, BL), (13, 1, BL, BL, BL), (15, 1, YE, YE, YE)], 2: [(0, 1, YE, YE, YE), (0, 0, YE, YE, G1), (3, 1, YE, RD, OR), (7, 0, YE, YE, YE), (9, 1, 'strong_sky', 'strong_sky', G1)]}
    for i in range(4):
        a, b = BK[i], BK[(i+1) % 4]; w = edge(s, a, b); L = math.dist(a, b)
        if i < 3: cubes(w, L, Z0, Z1, ac[i], 40+i)
        else: w.face(0, L, Z0, Z1, 0, G2, dens=.04)
        w.box(0, L, Z0-.12, Z0, -.3, .02, MU, 'fb', dens=.06); w.box(0, L, Z1, Z1+.12, -.4, .04, WH, 'flrt', dens=.06); edge(s, b, a).face(0, L, Z1-.5, Z1, .4, WH, dens=.05)
    s.quad([(*BK[k], Z0-.06) for k in (3, 2, 1, 0)], WH, dens=.05); flat_roof(s, BK, Z1-.5, WH)
    c = np.mean(BK, 0); I = [tuple(np.array(v)+(c-np.array(v))*.13) for v in BK]                                       # glass ground floor set back
    for i in range(4):
        a, b = I[i], I[(i+1) % 4]; w = edge(s, a, b); L = math.dist(a, b); n = round(L/1.9)
        if i == 0: w.face(0, L, 0, Z0, 0, WH, dens=.05); continue
        for k in range(n): sc.glass(w, L*k/n, L*(k+1)/n, FL-.05, Z0-.06, -.05, 2, (L*k/n-(k % 4)*1.9, FL), None, None); w.box(L*k/n-.04, L*k/n+.04, FL-.6, Z0, -.08, .06, MU, 'flr', dens=.08)
        w.box(0, L, 0, FL+.05, -.1, .04, MU, 'ft', dens=.06); w.box(0, L, FL+2.7, FL+2.8, -.05, .04, MU, 'ftb', dens=.08)
    # white doorway on Adventure Place
    w = edge(s, BK[1], BK[2]); u = 17.; portal(s, w, u, 5.6, 3.7, -1.0, 2.6, 'museum')
def portal(s, w, u, wd, h, d0, d1, id):
    """White box round the doors, lettered over the opening."""
    a, b, t = u-wd/2, u+wd/2, .55; w.box(a, a+t, 0, FL+h, d0, d1, WH, 'flr', dens=.08); w.box(b-t, b, 0, FL+h, d0, d1, WH, 'flr', dens=.08); w.box(a, b, FL+h-.8, FL+h, d0, d1, WH, 'flrtb', dens=.08); w.sign(id, u, FL+h-.4, d1+.02, wd*.6, .42)
    n = 4; e = (wd-2*t)/n; q = d0+(d1-d0)*.45
    for i in range(n): sc.sash(w, a+t+i*e, a+t+(i+1)*e, FL, FL+h-.8, q, (a, FL), False, 0, True, .07, MU, 2)
    w.box(a, b, 0, FL+.02, d0, d1, 'concrete', 'ft', dens=.08)


# ---- 2023: silver ribbon round a glass wall
RB0, RB1 = p(-308.2, -35.4), p(-326.6, -24.6); RL = math.dist(RB0, RB1)
CTL = [(2.6, 0), (.3, 1.7), (.7, 4.), (3.7, 5.3), (7.5, 6.9), (5.6, 8.6), (1.5, 10.1), (0, 11.9), (1., 13.5), (4.7, 14.7), (5.2, 17.), (5.7, 19.4), (7.7, 20.5), (9.5, 19.8), (12.9, 16.), (15.2, 18.9), (17.2, 18.8), (18.9, 14.7), (RL, 11.)]
def smooth(C, n=7):
    P = []
    for i in range(len(C)-1):
        a, b, c, d = (np.array(C[min(max(k, 0), len(C)-1)], float) for k in (i-1, i, i+1, i+2)); P += [tuple(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)) for t in np.arange(n)/n]
    return P+[C[-1]]
def ribbon(s):
    w = edge(s, RB0, RB1); C = [(u, FL+v) for u, v in smooth(CTL)]; n = len(C); T = [np.subtract(C[min(i+1, n-1)], C[max(i-1, 0)]) for i in range(n)]; th = 1.05
    I = [(c[0]+t[1]/np.hypot(*t)*th, c[1]-t[0]/np.hypot(*t)*th) for c, t in zip(C, T)]; d0, d1 = -.6, 3.0; A = 0
    for i in range(n-1):
        a, b, c, d = C[i], C[i+1], I[i+1], I[i]; l = math.dist(a, b); s.quad([w.pt(*d, d1), w.pt(*c, d1), w.pt(*b, d1), w.pt(*a, d1)], SV, uv=[(A, 0), (A+l, 0), (A+l, 1), (A, 1)], dens=.1)
        s.quad([w.pt(*a, d1), w.pt(*b, d1), w.pt(*b, d0), w.pt(*a, d0)], SV, uv=[(A, 0), (A+l, 0), (A+l, 3), (A, 3)], dens=.08); s.quad([w.pt(*c, d1), w.pt(*d, d1), w.pt(*d, d0), w.pt(*c, d0)], SV, dens=.08); s.quad([w.pt(*b, d0), w.pt(*a, d0), w.pt(*d, d0), w.pt(*c, d0)][::-1] if 0 else [w.pt(*c, d0), w.pt(*d, d0), w.pt(*a, d0), w.pt(*b, d0)], SV, dens=.06); A += l
        if i % 2 == 0: k = [w.pt(*a, d1+.004), w.pt(*a, d1+.004), w.pt(*d, d1+.004), w.pt(*d, d1+.004)]; o = w.u*(b[0]-a[0])/l*.035+w.z*(b[1]-a[1])/l*.035; s.quad([k[2]-o, k[2]+o, k[0]+o, k[0]-o], MU, dens=.08)
    M = [((a[0]+b[0])/2, (a[1]+b[1])/2) for a, b in zip(C, I)]; P = [*M, (RL, FL+11), (RL, FL), (2.6, FL)]
    st = .55; k = int(RL/st)+1
    for i in range(k):
        u0, u1 = i*st, min(RL, (i+1)*st); g0 = int(u0/2.2)*2.2
        for lo, hi in inside(P, (u0+u1)/2+1e-4):
            z = lo
            while z < hi-.02: f = int((z-FL)/3.3+1e-6); y = min(hi, FL+(f+1)*3.3); sc.glass(w, u0, u1, z, y, 0, 0, (g0-1.7, FL+f*3.3), 0., (int(u0/2.2)+f) % 3 != 0); s.quad([w.pt(u1, z, -.04), w.pt(u0, z, -.04), w.pt(u0, y, -.04), w.pt(u1, y, -.04)], MU, dens=.03); z = y
            if i % 4 == 0: w.box(u0-.05, u0+.05, lo, hi, 0, .12, MU, 'flr', dens=.08)
            for f in range(0, 13): y = FL+f*1.65; (lo < y < hi) and w.box(u0, u1, y-.035, y+.035, 0, .1, MU, 'ftb', dens=.08)
    w.box(2.6, RL, 0, FL, 0, .1, 'concrete', 'ft', dens=.06); w.sign('the', 9.3, FL+8.9, .16, 3.3, 1.7); w.sign('strong', 14.4, FL+8.9, .16, 6.4, 1.7); w.sign('nmp', 12.7, FL+7.45, .16, 9.6, .62); portal(s, w, 17.3, 5., 3.6, .1, 4.2, 'parking')
    # stair and lift core behind the glass, seen from above and behind
    q = [RB0, RB1, p(-331, -32), p(-312.6, -42.8)]
    for i in (1, 2, 3): a, b = q[i], q[(i+1) % 4]; edge(s, a, b).face(0, math.dist(a, b), 0, FL+13.6, 0, GY, dens=.04)
    flat_roof(s, [tuple(w.pt(u, 0, -d)[:2]) for u, d in ((5.5, .1), (18.5, .1), (18.5, 6), (5.5, 6))], FL+15.4, WH); b = [tuple(w.pt(u, 0, -d)[:2]) for u, d in ((5.5, .6), (18.5, .6), (18.5, 6), (5.5, 6))]; [edge(s, b[i], b[(i+1) % 4]).face(0, math.dist(b[i], b[(i+1) % 4]), FL+13., FL+15.4, 0, GY, dens=.05) for i in (1, 2, 3)]


# ---- 2020: garage behind rainbow fins, white stair tower at the corner
GA = [p(*v) for v in ((-396.7, -126.7), (-381.9, -132.9), (-352.3, -130.6), (-348.8, -123.), (-308.7, -34.9), (-321., -28.8), (-329.2, -25.), (-370.8, -31.6), (-410.6, -120.5))]; GF = m(7.9); LV = 3.2; DECK = GF+4*LV
def garage(s):
    n = len(GA)
    for i in range(n):
        a, b = GA[i], GA[(i+1) % n]; L = math.dist(a, b); w = edge(s, a, b, 50*i)
        if i in (4, 5, 6): w.face(0, L, 0, DECK+1.1, 0, GY, dens=.03); continue
        k = max(1, round(L/8.8)); w.face(0, L, 0, GF+.15, 0, GY, dens=.04)
        for f in range(4):
            y = GF+f*LV; w.face(0, L, y+1.05, y+LV-.15, -.9, DK, dens=.03); w.box(0, L, y+LV-.45, y+LV+1.05, -.35, 0, GY, 'ftb', dens=.05); w.flat(0, L, y+.15, -.9, 0, GY, True, dens=.04)
            if f == 0: w.box(0, L, GF+.15, GF+1.05, -.3, 0, GY, 'ft', dens=.05)
            for j in range(3): w.box(0, L, y+1.3+j*.32, y+1.34+j*.32, -.2, -.16, MU, 'f', dens=.05)
        for j in range(k+1): u = min(max(L*j/k, .35), L-.35); w.box(u-.35, u+.35, 0, DECK+1.05, -.3, .12, GY, 'flr', dens=.06)
        w.box(0, L, DECK+1.05, DECK+1.12, -.35, .05, GY, 'flrt', dens=.05); edge(s, b, a).face(0, L, DECK, DECK+1.05, .35, GY, dens=.04)
    flat_roof(s, GA, DECK, 'strong_deck')
    e0, e1 = np.array(GA[3]), np.array(GA[4]); u = (e1-e0)/math.dist(e0, e1); v = np.array([-u[1], u[0]])                                            # parking bays, lamps and green bollards on the open deck
    for r in (6, 11.5, 22, 27.5, 38):
        for j in range(30): a = e0+u*(5+j*2.9)+v*r; q = [a, a+u*.12, a+u*.12+v*4.8, a+v*4.8]; s.quad([(*o, DECK+.02) for o in q], WH, dens=.12)
    for j in range(6):
        for r in (9., 33.): a = e0+u*(10+j*15)+v*r; tube(s, [(*a, DECK), (*a, DECK+6)], .07, 'steel', 6); prism(s, [tuple(a+np.array(o)*.35) for o in ((-1, -1), (1, -1), (1, 1), (-1, 1))], DECK, DECK+1.2, N('r11'), .1, N('r11')); prism(s, [tuple(a+np.array(o)) for o in ((-.7, -.12), (.7, -.12), (.7, .12), (-.7, .12))], DECK+6, DECK+6.12, 'steel', .1, 'steel')
    # fins: colour runs along each side, tops and feet swing in a wave
    def fins(i, a, b, c0, c1, lo, hi, amp, ph, flip=False, st=.62):
        w = edge(s, GA[i], GA[(i+1) % n]); k = int((b-a)/st)
        for j in range(k):
            t = (j+.5)/k; x = a+(b-a)*t; q = 2*math.pi*t; d = .75+.55*(1+math.sin(1.5*q+ph)); y0 = lo+amp*math.sin(1.2*q+ph); y1 = hi+amp*.9*math.sin(q*1.7+ph+1); mt = rain(c0+(c1-c0)*t); w.box(x-.075, x+.075, y0, y1, d, d+.34, mt, 'flrt', dens=.05); [w.box(x-.03, x+.03, GF+f*LV-.1, GF+f*LV, 0, d, MU, 'lrt', dens=.04) for f in (2, 4) if j % 3 == 0]
    fins(3, .5, 96.4, .02, .97, GF+1.9, DECK+2.6, 1.1, .4); fins(0, 1., 15.6, .9, .7, GF+2.4, DECK+2.8, .5, 2.); fins(1, .3, 29.4, .7, .28, GF+2.2, DECK+3., 1., 2.8); fins(2, .3, 8., .27, .03, GF+2., DECK+3.2, .5, 1.)
    w = edge(s, GA[7], GA[8]); L = math.dist(GA[7], GA[8])
    for j in range(34): t = j/33; x = L-.6-t*19; y0 = GF+8.6-7.2*math.sin(math.pi*min(1, t*1.05))**2*(t > .4)-1.4*(t <= .4); w.box(x-.08, x+.08, y0, DECK+4.2-1.6*math.sin(2.4*math.pi*t), .8, 1.15, N('r11') if t < .34 else N('r00') if t < .5 else N('r01') if t < .8 else N('r02'), 'flrt', dens=.06)
def tower(s):
    """White stair tower: stepped outline, dark glass inside a wide white frame."""
    a, b = p(-410.84, -128.37), p(-399.4, -133.17); w = edge(s, a, b); g = m(7.7); O = [(1.4, 0), (1.4, 8.), (0, 8.), (0, 16.5), (3.2, 16.5), (3.2, 14.3), (4.6, 14.3), (4.6, 18.2), (8.1, 18.2), (8.1, 13.5), (12.4, 13.5), (12.4, 5.), (9.9, 5.), (9.9, 0)]; t = .75; dp = 7.2; n = len(O)
    I = [(2.15, .3), (2.15, 8.75), (.75, 8.75), (.75, 15.75), (2.45, 15.75), (2.45, 13.55), (5.35, 13.55), (5.35, 17.45), (7.35, 17.45), (7.35, 12.75), (11.65, 12.75), (11.65, 5.75), (9.15, 5.75), (9.15, .3)]; O = [(u, g+v) for u, v in O]; I = [(u, g+v) for u, v in I]; O[0] = (1.4, 0); O[-1] = (9.9, 0)
    for i in range(n):
        a_, b_, c_, d_ = O[i], O[(i+1) % n], I[(i+1) % n], I[i]; l = math.dist(a_, b_); s.quad([w.pt(*b_, 0), w.pt(*a_, 0), w.pt(*d_, 0), w.pt(*c_, 0)], WH, dens=.07)
        k = max(1, round(l/2.4)); [s.quad([w.pt(*[a_[z]+(b_[z]-a_[z])*o for z in (0, 1)], -dd) for o, dd in (((j)/k, 0), ((j+1)/k, 0), ((j+1)/k, dp), (j/k, dp))], WH, dens=.05) for j in range(k)]; s.quad([w.pt(*d_, 0), w.pt(*d_, -.35), w.pt(*c_, -.35), w.pt(*c_, 0)][::-1], WH, dens=.08)
    X = sorted({u for u, _ in I}|{3.7, 5.35, 8.3, 9.9})
    for u0, u1 in zip(X, X[1:]):
        for lo, hi in inside(I, (u0+u1)/2+1e-5):
            z = lo
            while z < hi-.02: f = int((z-g)/3.1+1e-6); y = min(hi, g+(f+1)*3.1); sc.glass(w, u0, u1, z, y, -.33, 0, (u0-1, g+f*3.1), 0., None); w.box(u0, u1, y-.04, y+.04, -.33, -.22, MU, 'ftb', dens=.08); z = y
            w.box(u0-.04, u0+.04, lo, hi, -.33, -.2, MU, 'flr', dens=.08)
    v = Wall(s, w.pt(12.4, 0, -dp), -w.u); [v.face(12.4-u1, 12.4-u0, lo, hi, 0, WH, dens=.05) for u0, u1 in zip(sorted({u for u, _ in O}), sorted({u for u, _ in O})[1:]) for lo, hi in inside(O, (u0+u1)/2+1e-5)]


# ---- 1982 and 2006: the museum itself
def museum(s):
    A = [p(*v) for v in ((-517.6, -18.3), (-504.9, -101.3), (-490.9, -111.7), (-466.7, -129.5), (-462., -123.4), (-462., -50.), (-512.8, -50.))]; mass(s, A, m(15.9), skip=(5,))
    B = [p(*v) for v in ((-462., -123.4), (-458.7, -119.1), (-455.3, -118.6), (-426.5, -114.), (-431.9, -77.5), (-436.3, -78.5), (-438.3, -66.7), (-440., -50.), (-462., -50.))]; mass(s, B, m(14.6), skip=(7, 8)); prism(s, [p(-459, -84), p(-446, -84), p(-446, -79), p(-459, -79)], m(14.), m(16.4), 'cream', .05, 'cream')
    D2 = [p(*v) for v in ((-512.8, -50.), (-440., -50.), (-440., -1.), (-426.4, 20.8), (-481.5, 12.7), (-490., 19.1), (-517.6, -18.3))]; mass(s, D2, m(17.2), skip=(0, 1, 2))
    D1 = [p(*v) for v in ((-447., -26.), (-423.3, -39.5), (-401.4, -36.7), (-393.1, -25.5), (-381.8, 16.2), (-375.3, 23.8), (-368., 24.7), (-406., 52.6), (-404.5, 44.1), (-410.2, 36.9), (-413.8, 39.8), (-426.4, 20.8), (-440., -1.))]; mass(s, D1, m(22.8), skip=(10,))
    E_ = [p(*v) for v in ((-393.1, -25.5), (-382.8, -33.5), (-370.8, -31.6), (-329.2, -25.), (-326.2, -24.4), (-355.8, 9.2), (-364.3, 7.3), (-365.7, 5.2), (-381.8, 16.2))]; mass(s, E_, m(20.2), TN, WH, skip=(5, 6, 7))
    for a, b in ((E_[5], E_[6]), (E_[6], E_[7]), (E_[7], E_[8])):                                  # glass link to the sunken garden
        w = edge(s, a, b); L = math.dist(a, b); k = max(1, round(L/1.7)); w.box(0, L, m(16.6), m(20.2), -.1, .3, SV, 'flrb', dens=.06); w.face(0, L, 0, m(8.6), 0, 'concrete', dens=.05)
        for j in range(k): [sc.glass(w, L*j/k, L*(j+1)/k, y, y+4, -.05, 0, (L*j/k-1, y), 0., None) for y in (m(8.6), m(12.6))]; w.box(L*j/k-.04, L*j/k+.04, m(8.6), m(16.6), -.05, .08, MU, 'flr', dens=.08)
        w.box(0, L, m(12.5), m(12.7), -.05, .08, MU, 'ftb', dens=.08)
    # old front: concrete wall with the name, glass stair hall under a glass pyramid, overhang
    w = edge(s, D1[10], D1[11]); L = math.dist(D1[10], D1[11]); w.face(0, 10., 0, m(22.8), 0, CO, dens=.05); g = m(9.2); w.box(2., 8.6, g+7.6, g+9.7, 0, .14, SV, 'flrtb', dens=.08); w.sign('wall', 5.3, g+8.65, .15, 6.2, 1.8)
    w.face(10, 16.5, 0, g, -.3, CO, dens=.06)
    for j in range(5):
        for f in range(5): sc.glass(w, 10+j*1.3, 11.3+j*1.3, g+f*2.65, g+(f+1)*2.65, -.3, 0, (9+(j//3)*3, g+(f//2)*5.3), 0., True if f == 0 else None)
        w.box(10+j*1.3-.05, 10+j*1.3+.05, g-.5, m(22.6), -.35, -.15, N('teal'), 'flr', dens=.08)
    for f in range(6): w.box(10, 16.5, g+f*2.65-.05, g+f*2.65+.05, -.35, -.18, N('teal'), 'ftb', dens=.08)
    w.side(10, 0, m(22.8), -.3, 0, CO, True, dens=.06); w.box(16.5, L, g+5.2, m(22.8), -.3, .5, CO, 'flrb', dens=.05); w.face(16.5, L, 0, g+5.2, -.3, CO, dens=.05); w.box(16.9, L-.4, g+7.6, g+8.6, .5, .52, 'glass' if 0 else DK, 'f', dens=.08)
    c = np.array(w.pt(12.5, 0, -8)[:2]); q = [tuple(c+np.array(o)*[7.5, 7.5]) for o in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; mass(s, q, m(24.2), SV, WH, m(22.))
    for i in range(4): a, b = q[i], q[(i+1) % 4]; s.quad([(*a, m(24.2)), (*b, m(24.2)), (*c, m(26.9)), (*c, m(26.9))], N('skyglass'), dens=.08); tube(s, [(*a, m(24.2)), (*c, m(26.9))], .07, N('teal'), 5); [tube(s, [(*(np.array(a)*(1-t)+np.array(b)*t), m(24.25)), (*c, m(26.95))], .035, N('teal'), 4) for t in (.25, .5, .75)]
    # red funnel over the yard
    q = [p(-433.6, -70.1), p(-421.1, -53.7), p(-429.7, -47.8), p(-442., -64.)]; c = np.mean(q, 0); lo = [tuple(c+(np.array(v)-c)*.68) for v in q]; z0, z1 = m(11.), m(26.8)
    for i in range(4):
        a, b, d, e = lo[i], lo[(i+1) % 4], q[(i+1) % 4], q[i]; s.quad([(*a, z0), (*b, z0), (*d, z1), (*e, z1)], RD, dens=.06); edge(s, a, b).face(0, math.dist(a, b), 0, z0, 0, CO, dens=.05); edge(s, d, e).face(0, math.dist(d, e), z1-.8, z1, .3, RD, dens=.05)
        if i in (0, 3):
            for f0, f1 in ((.28, .42), (.6, .74)):
                for g0, g1 in ((.32, .44), (.6, .72)): P = lambda f, g: np.array((*a, z0))*(1-f)*(1-g)+np.array((*b, z0))*f*(1-g)+np.array((*d, z1))*f*g+np.array((*e, z1))*(1-f)*g; o = np.cross(P(1, 0)-P(0, 0), P(0, 1)-P(0, 0)); o = o/np.linalg.norm(o)*.03; s.quad([P(f0, g0)+o, P(f1, g0)+o, P(f1, g1)+o, P(f0, g1)+o], N('rose'), dens=.1)
    flat_roof(s, q, z1-.8, RD)
    # dark ribbed wave roof
    X0, X1, Y0, Y1 = -512.5, -441., -51., -17.; h = lambda t: 21.5+3.9*math.cos(2*math.pi*(t*1.12-.02))+1.0*math.cos(2*math.pi*t*2.1); H = lambda t, v: m(max(16., h(t)-3.6*abs(2*v-1)**2.4)); nx, ny = 34, 8
    s.grid(lambda a, b: (*p(X0+(X1-X0)*a, Y0+(Y1-Y0)*b), H(a, b)), nx, ny, WV, dens=.03, uvs=(70, 34))
    for i in range(nx*2+1): t = i/(2*nx); tube(s, [(*p(X0+(X1-X0)*t, Y0+(Y1-Y0)*v), H(t, v)+.05) for v in np.linspace(0, 1, 9)], .07, WV, 4)
    for t, f in ((0, 0), (1, 1)):
        V = np.linspace(0, 1, 9)
        for a, b in zip(V, V[1:]): x = X0+(X1-X0)*t; k = [(*p(x, Y0+(Y1-Y0)*a), m(15)), (*p(x, Y0+(Y1-Y0)*b), m(15)), (*p(x, Y0+(Y1-Y0)*b), H(t, b)), (*p(x, Y0+(Y1-Y0)*a), H(t, a))]; s.quad(k if f else [k[1], k[0], k[3], k[2]], CO, dens=.05)
    for y, f in ((Y0, 0), (Y1, 1)):
        for i in range(nx): a, b = i/nx, (i+1)/nx; v = 0 if not f else 1; k = [(*p(X0+(X1-X0)*a, y), m(14)), (*p(X0+(X1-X0)*b, y), m(14)), (*p(X0+(X1-X0)*b, y), H(b, v)), (*p(X0+(X1-X0)*a, y), H(a, v))]; s.quad(k if not f else [k[1], k[0], k[3], k[2]], CO, dens=.04)


def butterfly(s):
    """Two glass drums under tilted white discs, like open wings."""
    J = np.array(p(-492., -131.6)); g = m(9.3)
    for c, r in ((np.array(p(-499.2, -127.)), 8.6), (np.array(p(-485.2, -136.4)), 7.6)):
        o = (c-J)/np.linalg.norm(c-J); n = 28; R = r+1.5; z = lambda q: g+5.6+3.2*max(-1.2, np.dot(np.array(q)-J, o)/r)+.0
        for i in range(n):
            a0, a1 = 2*math.pi*i/n, 2*math.pi*(i+1)/n; e = [np.array([math.cos(a), math.sin(a)]) for a in (a0, a1)]; q0, q1 = c+e[0]*(r-1.2), c+e[1]*(r-1.2); t0, t1 = c+e[0]*r, c+e[1]*r; w = edge(s, tuple(q0), tuple(q1)); h0, h1 = z(t0)-.35, z(t1)-.35
            s.quad([(*q0, g), (*q1, g), (*t1, h1), (*t0, h0)], 'glass', uv=[(1, 0), (2.9, 0), (2.9, 5), (1, 5)], extra=(i*9 % 255, 0, 0, 0), vv=[0, 0, 255, 255], dens=.2); tube(s, [(*q0, g), (*t0, h0)], .06, WH, 5); w.face(0, math.dist(q0, q1), 0, g, 0, CO, dens=.06)
            for f in (.35, .68): tube(s, [(*(q0*(1-f)+t0*f), g+(h0-g)*f), (*(q1*(1-f)+t1*f), g+(h1-g)*f)], .035, WH, 4)
            b0, b1 = c+e[0]*R, c+e[1]*R; dip = .55; mid = (*c, z(c)-dip); s.quad([(*b0, z(b0)), (*b1, z(b1)), mid, mid], MB, dens=.06); s.quad([(*b1, z(b1)-.3), (*b0, z(b0)-.3), (mid[0], mid[1], mid[2]-.3), (mid[0], mid[1], mid[2]-.3)], MB, dens=.06); s.quad([(*b0, z(b0)-.3), (*b1, z(b1)-.3), (*b1, z(b1)), (*b0, z(b0))], WH, dens=.08)
    mass(s, [p(-491.4, -119.6), p(-493.2, -128.), p(-487.4, -128.4), p(-477.2, -122.)], g+4.2, SV, WV)


def canopy(s):
    """Blue ribbed shell over the garden terrace, from the south wall down to one point."""
    a, b = np.array(p(-455.3, -118.7)), np.array(p(-429.1, -114.6)); t0, t1 = np.array(p(-446.4, -135.2)), np.array(p(-443.6, -134.8)); g = m(9.2)
    f = lambda u, v: (*((a+(b-a)*u)*(1-v)+(t0+(t1-t0)*u)*v+np.array([0, 1.])*0), g+(2.6+5.2*math.sin(math.pi*u**.75))*(1-v)**1.15+2.5*v**.9+1.6*math.sin(math.pi*v)*math.sin(math.pi*u))
    s.grid(lambda u, v: f(u, v), 20, 12, CY, dens=.05, uvs=(26, 18)) if np.cross(np.subtract(f(1, 0), f(0, 0)), np.subtract(f(0, 1), f(0, 0)))[2] > 0 else s.grid(lambda u, v: f(1-u, v), 20, 12, CY, dens=.05, uvs=(26, 18))
    d = lambda u, v: tuple(np.array(f(u, v))-[0, 0, .18]); up_ = np.cross(np.subtract(f(1, 0), f(0, 0)), np.subtract(f(0, 1), f(0, 0)))[2] > 0; s.grid((lambda u, v: d(1-u, v)) if up_ else d, 12, 8, WH, dens=.05)
    for i in range(27): u = i/26; tube(s, [tuple(np.array(f(u, v))+[0, 0, .03]) for v in np.linspace(0, 1, 10)], .05, CY, 4)
    for u in (0, 1): tube(s, [f(u, v) for v in np.linspace(0, 1, 10)], .13, WH, 6)
    c = (t0+t1)/2; prism(s, [tuple(c+np.array(o)) for o in ((-1.9, -.5), (1.9, -.5), (1.9, .6), (-1.9, .6))], 0, g+2.3, BL, .08, BL)


def toyblock(s, c, z0, size, yaw, roll, mat):
    """One giant toy block: panels with dark joints, turned and tipped."""
    cy, sy, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(roll), math.sin(roll); w, d, h = size; o = np.array([*c, z0])
    P = lambda x, y, z: o+np.array([(x*cr-z*sr)*cy-y*sy, (x*cr-z*sr)*sy+y*cy, x*sr+z*cr]); F_ = [((-w/2, -d/2, 0), (w, 0, 0), (0, 0, h)), ((w/2, -d/2, 0), (0, d, 0), (0, 0, h)), ((w/2, d/2, 0), (-w, 0, 0), (0, 0, h)), ((-w/2, d/2, 0), (0, -d, 0), (0, 0, h)), ((-w/2, -d/2, h), (w, 0, 0), (0, d, 0))]
    for a, b, e in F_:
        a, b, e = (np.array(v, float) for v in (a, b, e)); n1, n2 = max(1, round(np.linalg.norm(b)/2.1)), max(1, round(np.linalg.norm(e)/2.1)); nn = np.cross(b, e); nn /= np.linalg.norm(nn); s.quad([P(*(a+v)) for v in (0*b, b, b+e, e)], DK, dens=.04); g1, g2 = .018/np.linalg.norm(b)*1.4, .018/np.linalg.norm(e)*1.4
        for i in range(n1):
            for j in range(n2): q = [((i)/n1+g1, j/n2+g2), ((i+1)/n1-g1, j/n2+g2), ((i+1)/n1-g1, (j+1)/n2-g2), (i/n1+g1, (j+1)/n2-g2)]; s.quad([P(*(a+b*x+e*y+nn*.02)) for x, y in q], mat, dens=.06)
def toys(s):
    g = m(9.4); r = math.radians
    for c, z, size, yaw, roll, mat in (((-458., 18.2), -1.0, (7.2, 6., 11.), 8, -13, BL), ((-463.5, 21.5), 0, (5.4, 7., 8.), 8, 0, YE), ((-471.5, 20.6), -.6, (9., 8., 7.6), 6, 4, GN), ((-470.5, 14.8), 6.9, (9.5, 7., 5.), 14, -11, RD), ((-478.6, 19.4), -.9, (5., 7., 7.4), 2, -9, PU), ((-453.4, 21.8), -.4, (3.4, 3., 4.6), 6, -8, OR)): toyblock(s, p(*c), g+z, size, r(yaw), r(roll), mat)


def plaza(s):
    """Rolling stone ball in its basins, curved planters, trees left to the game."""
    c = p(-301., -27.); g = G(*c)
    for dx, dy, r in ((0, 0, 1.9), (-2.4, 1.3, 1.5), (2.2, 1.7, 1.3), (.3, -2.7, 1.4)): lathe(s, (c[0]+dx, c[1]+dy, g-.1), [(r, 0), (r, .62), (r-.22, .64), (r-.25, .5), (0, .48)], N('basin'), 26, dens=.08)
    R = .95; lathe(s, (*c, g+.35), [(R*math.sin(math.pi*i/14)+(1e-4 if i in (0, 14) else 0), R*(1-math.cos(math.pi*i/14))) for i in range(15)], N('ball'), 24, dens=.1)
    for P in ([(-309.5, -36.5), (-304.6, -38.6), (-303.4, -35.4), (-306.4, -31.6), (-311.4, -31.)], [(-322., -22.4), (-306., -9.6), (-303.6, -13.4), (-307., -18.6), (-314.6, -21.4)]):
        P = [p(*v) for v in P]; g = max(G(*v) for v in P); P = P if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])) > 0 else P[::-1]; prism(s, P, 0, g+.42, WH, .08, SO); c_ = np.mean(P, 0); r = np.random.default_rng(5)
        for i in range(26): k = r.random(len(P)); k /= k.sum(); q = c_+(np.array(P).T@k-c_)*1.5; h = .3+.35*r.random(); lathe(s, (*q, g+.38), [(h*.5, 0), (h*.8, h*.6), (h*.5, h*1.2), (0, h*1.4)], LF if i % 4 else N('grass'), 7, dens=.12)


BOARDS = [((-423.2, -148.6), 78), ((-423.4, -144.3), 84), ((-423.7, -139.8), 92), ((-424.1, -135.6), 86)]
def garden(s):
    """Garden: a path in coloured fields, round flower bed, letter boards, planting."""
    r = np.random.default_rng(11); C = [np.array(p(*v)) for v in smooth([(-430.5, -121.5), (-430.5, -128.), (-431.4, -133.5), (-428.2, -138.), (-428., -143.), (-431.5, -147.), (-437., -147.6), (-441.5, -144.5), (-446., -143.2), (-450.5, -145.6), (-455.5, -146.8), (-459.4, -143.5), (-458.8, -138.5), (-455.4, -134.4), (-455.8, -129.), (-453., -124.)], 4)]; pal = [YE, OR, N('r05'), PU, BL, GN]
    for i in range(len(C)-1):
        t = [C[min(k+1, len(C)-1)]-C[max(k-1, 0)] for k in (i, i+1)]; e = [np.array([-v[1], v[0]])/np.linalg.norm(v)*1.15 for v in t]; q = [C[i]-e[0], C[i+1]-e[1], C[i+1]+e[1], C[i]+e[0]]; up(s, [(*v, G(*v)-.28+.07) for v in q], pal[i % 6], dens=.1)
    c = p(-433.6, -141.6); g = G(*c)-.28; lathe(s, (*c, g), [(2.9, .03), (0, .06)], 'concrete', 28, dens=.08); lathe(s, (*c, g), [(1.7, 0), (1.7, .6), (1.5, .62), (1.5, .5), (0, .55)], OR, 28, dens=.1)
    for i in range(16): a = r.random()*6.28; k = 1.25*r.random()**.5; lathe(s, (c[0]+k*math.cos(a), c[1]+k*math.sin(a), g+.5), [(.12, 0), (.25, .2), (.16, .38), (0, .46)], (YE, N('r05'), LF, OR)[i % 4], 7, dens=.15)
    for i, (c, yaw) in enumerate(BOARDS):
        c = np.array(p(*c)); g = G(*c)-.3; t = np.array([math.cos(math.radians(yaw)), math.sin(math.radians(yaw))]); a, b = tuple(c-t*1.65), tuple(c+t*1.65); w = edge(s, a, b); w.box(0, 3.3, g, g+3.7, -.35, 0, WD, 'flrt', dens=.08); v = Wall(s, w.pt(3.3, 0, -.35), -w.u); v.face(0, 3.3, g, g+3.7, 0, WD, dens=.08); w.sign('b'+'play'[i], 1.65, g+2., .02, 2.2, 2.2); v.sign('b'+'play'[3-i], 1.65, g+2., .02, 2.2, 2.2)
    keep = [c for c in C]
    for i in range(150):
        q = np.array(p(-468+44*r.random(), -151.5+30*r.random()))
        if min(np.linalg.norm(q-k) for k in keep) < 1.9 or np.linalg.norm(q-np.array(p(-433.6, -141.6))) < 3.6 or (q[0]+411 > 0 and 0) or q[1] > p(0, -125)[1]+(q[0]-p(-456, 0)[0])*.12-.5 or np.linalg.norm(q-np.array(p(-445, -128))) < 9: continue
        h = .28+.34*r.random(); lathe(s, (*q, G(*q)-.45), [(h*.7, 0), (h*.95, h*.3), (h*.98, h*.65), (h*.78, h*1.), (h*.42, h*1.22), (0, h*1.3)], (LF, LF, N('grass'), LF, LF, N('grass'), LF, N('bloom'))[i % 8], 9, dens=.08)
    for c, mt in (((-448.5, -146.5), RD), ((-452.5, -139.5), GN)): c = np.array(p(*c)); g = G(*c)-.3; [prism(s, [tuple(c+np.array(o)) for o in ((x-.25, -.8), (x+.25, -.8), (x+.25, .8), (x-.25, .8))], g, g+.45, mt, .1, mt) for x in (-.9, .9)]; prism(s, [tuple(c+np.array(o)) for o in ((-1.3, -.9), (1.3, -.9), (1.3, .9), (-1.3, .9))], g+.45, g+.6, mt, .1, mt)


def build(s): museum(s); block(s); ribbon(s); garage(s); tower(s); butterfly(s); canopy(s); toys(s); plaza(s); garden(s)


PAVE = 1
TINT = {CO: '8f8778', TN: '78695a', GY: '86837b', WH: 'dddcd6', SV: 'a9adb1', MU: '3a3f44', RF: '86888a', WV: '3c3e42', RD: 'b0202a', BL: '1d4f96', YE: 'dba21c', GN: '1f7a3e', OR: 'c8641f', PU: '5a2f7c', DK: '1d1f22', G1: 'd9d8d3', G2: 'a8a6a1', G3: '7c7a77', CY: '1f5fa0', WD: 'c9ae84', LF: '2b4220', SO: '4a3a2c', MB: 'eceae4',
        'strong_deck': 'a39e94', 'strong_teal': '2f6f7a', 'strong_skyglass': '35596b', 'strong_bloom': '54202f', 'strong_rose': 'c9555a', 'strong_basin': '5d6162', 'strong_ball': '5e372f', 'strong_grass': '5c5228', 'strong_sky': '8fb4d2', **{N(a): b for a, b in RAIN}}
ROUGH = {SV: .32, WH: .5, MU: .45, RD: .45, BL: .42, YE: .42, GN: .42, OR: .42, PU: .42, G1: .45, G2: .45, G3: .45, CY: .45, WV: .45, MB: .7, 'strong_skyglass': .2, 'strong_teal': .45, 'strong_ball': .2, 'strong_basin': .3, CO: .9, TN: .5, GY: .9, LF: .95, SO: .95, **{N(a): .45 for a, _ in RAIN}}
_M = [(-517.6, -18.3), (-504.9, -101.3), (-490.9, -111.7), (-466.7, -129.5), (-458.7, -119.1), (-455.3, -118.6), (-426.5, -114.), (-431.9, -77.5), (-436.3, -78.5), (-438.3, -66.7), (-433.6, -70.1), (-421.1, -53.7), (-429.7, -47.8), (-423.3, -39.5), (-401.4, -36.7), (-393.1, -25.5), (-382.8, -33.5), (-370.8, -31.6), (-329.2, -25.), (-326.2, -24.4), (-355.8, 9.2), (-364.3, 7.3), (-365.7, 5.2), (-381.8, 16.2), (-375.3, 23.8), (-368., 24.7), (-406., 52.6), (-404.5, 44.1), (-410.2, 36.9), (-413.8, 39.8), (-426.4, 20.8), (-481.5, 12.7), (-490., 19.1)]
SITE = dict(id='osm-way-108277015', name='The Strong National Museum of Play', also=['osm-way-759081973', 'osm-way-136987766', 'osm-way-1076159017'], origin=P0, deg=DEG, base=BASE, build=build, seed=1982,
            solids=[(m(17), [p(*v) for v in _M]), (Z1, BK), (DECK+1, GA), (FL+15, [RB0, RB1, p(-331, -32), p(-312.6, -42.8)]), (m(24), [p(-410.8, -128.4), p(-399.4, -133.2), p(-396.7, -126.7), p(-408, -121.6)]), (m(17), [p(-506.5, -125.5), p(-503, -134.6), p(-493.4, -135.6), p(-490.6, -142.), p(-484.4, -143.2), p(-478.7, -137.9), p(-479.7, -131.), p(-477, -122.), p(-490.9, -111.7), p(-499.3, -118.6)])]
            +[(m(16), [p(x-a, y-b), p(x+a, y-b), p(x+a, y+b), p(x-a, y+b)]) for x, y, a, b in ((-457., 18, 3.6, 3.2), (-463.5, 21.5, 2.7, 3.4), (-471.5, 20.5, 4.6, 4.), (-478.4, 19.2, 2.4, 3.4))]+[(m(12.6), [tuple(np.array(p(*c))+o) for o in (np.array([-.25, -1.6]), np.array([.25, -1.6]), np.array([.25, 1.6]), np.array([-.25, 1.6]))]) for c, _ in BOARDS]+[(G(*p(-301, -27))+1.9, [p(-302.9, -28.9), p(-299.1, -28.9), p(-299.1, -25.1), p(-302.9, -25.1)])],
            forecourt=[p(*v) for v in ((-327., -24.), (-308.6, -35.4), (-303.6, -44.), (-297., -48.), (-272., -24.), (-330., 34.), (-360., 48.), (-368., 25.), (-356., 9.4), (-333.2, 27.9), (-304.5, -6.5))], clear=[[p(*v) for v in ((-330., -45.), (-296., -50.), (-280., -20.), (-330., 34.), (-345., 34.), (-300., -7.))], [p(*v) for v in ((-470., -153.), (-420., -151.), (-424., -114.), (-458., -118.))], [p(*v) for v in ((-508., -146.), (-476., -146.), (-476., -120.), (-508., -110.))], [p(*v) for v in ((-484., 12.), (-448., 14.), (-446., 29.), (-484., 27.))]])
