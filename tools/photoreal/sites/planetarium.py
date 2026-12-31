"""Strasenburgh Planetarium, 663 East Avenue: ribbed concrete shell of 1968 around a green copper dome, with a tall curved pylon by the glass entrance.

Entrance side, pylon, west wall and dome read by eye off three photographs (Wikimedia Commons, Inclusive Rec, Alamy, looked at only); plan of the roofs, the round tower behind and the grass circle from the State aerial. Outline: OpenStreetMap,
heights LiDAR. The south and east walls are estimates. The bronze sculpture on the grass is an artist's work and is left out, and the show banner is a plain one with the building's name.
Building frame: metres east and north of the middle of the dome.
"""
import math
import numpy as np
import scene as sc
import streetlife as sl
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up
from village import cut, lights, door

C0 = (744., -117.6); BASE = 6.21; HT = lambda x, y: float(terrain.height(x+C0[0], y+C0[1]))+.28-BASE; p_ = lambda *P: [(x-C0[0], y-C0[1]) for x, y in P]
CN, RB, JN, CU, SM, CP, FR, BN, GR, CB = ('planetarium_'+n for n in ('concrete', 'rib', 'joint', 'copper', 'seam', 'cap', 'frame', 'banner', 'grass', 'curb'))
G = -.7; HW, RW, HE, RE0, RE1, HP, HT2 = 10.3, 8.9, 4.85, 4.7, 6.9, 15.5, 14.6
WEST = p_((741.5, -96.1), (739.4, -95.99), (735.23, -96.52), (730.59, -98.54), (725.87, -102.53), (722.68, -107.), (719.91, -111.92), (718.46, -116.44), (717.87, -121.22), (718.58, -126.67), (720.62, -131.52), (723.48, -137.7), (726.87, -141.07), (730.69, -144.67), (734.15, -145.86))
EAST = p_((751.4, -139.6), (757.08, -138.3), (760.68, -134.71), (765.04, -128.11), (768.1, -121.02), (770.49, -114.35), (770.66, -108.71), (768.93, -101.04), (765.28, -92.22), (762.78, -88.23))
GLASS = p_((762.78, -88.23), (758.96, -91.59), (755.19, -93.66), (749.89, -95.66), (747.9, -96.3)); PYL = p_((741.5, -100.6), (747.2, -100.6), (748.3, -99.4), (748.5, -98.), (747.7, -96.6), (746.4, -95.75), (742.2, -95.2), (741.5, -95.25)); TC = p_((746.3, -139.9))[0]; TR = 5.45


def ribbed(w, a, b, z0, z1, ops=(), step=.3):
    """Board-marked concrete: fine upright ribs and level joints."""
    cut(w, a, b, z0, z1, list(ops), CN, .35); n = max(1, round((b-a)/step)); e = (b-a)/n
    for i in range(n):
        u = a+(i+.5)*e; z = z0
        for lo, hi in sorted((o[2], o[3]) for o in ops if o[0]-.1 < u < o[1]+.1)+[(z1, z1)]:
            if lo > z+.05: w.box(u-e*.24, u+e*.24, z, lo, 0, .035, RB, 'flr', dens=.06)
            z = max(z, hi)
    for z in (3.75, 7.35, 11.4):
        if z0 < z < z1-.5 and not any(o[2] < z < o[3] for o in ops): w.box(a, b, z-.035, z+.035, 0, .04, JN, 'ftb', dens=.08)


def cap(w, l, z, back=.4): w.box(0, l, z, z+.14, -back, .06, CP, 'flrtb', **K)


def shell(s):
    n = len(WEST)
    for i in range(n-1):
        p, q = WEST[i], WEST[i+1]; l = math.dist(p, q); w = edge(s, p, q, i*9); o = {4: [(1.6, 1.85, 1.1, 4.2), (3.7, 3.95, 1.1, 4.2)], 5: [(.7, .95, 1.1, 4.2), (2.2, 2.45, 1.1, 4.2), (4.2, 4.45, 1.1, 4.2)], 6: [(.9, 1.15, 1.1, 4.2)]}.get(i, []); ribbed(w, 0, l, G, HW, o); [sc.glass(w, *k, -.3, 0, (k[0]-1, .2), None, False) for k in o]; cap(w, l, HW); edge(s, q, p).face(0, l, RW-.2, HW+.14, .4, CP, **K)
    n = len(EAST)
    for i in range(n-1): p, q = EAST[i], EAST[i+1]; l = math.dist(p, q); w = edge(s, p, q, 200+i*9); ribbed(w, 0, l, G, HE+.35); cap(w, l, HE+.35); edge(s, q, p).face(0, l, RE0-.2, HE+.49, .4, CP, **K)
    # recessed south door between the west wall and the round tower
    a, b = WEST[-1], p_((737.17, -139.87))[0]; w = edge(s, a, b, 300); l = math.dist(a, b); ribbed(w, 0, l, G, HW); cap(w, l, HW); c = p_((741.2, -138.6))[0]; w = edge(s, b, c, 310); l = math.dist(b, c); ribbed(w, 0, l, G, HW, [(.8, 3.2, 0, 2.6)]); door(w, .85, 2., .02, 2.5, FR, -.3, .2); door(w, 2., 3.15, .02, 2.5, FR, -.3, .2); cap(w, l, HW); [edge(s, v, u).face(0, math.dist(u, v), RW-.2, HW+.14, .4, CP, **K) for u, v in ((a, b), (b, c))]
    # west roof, and the wall where it drops to the lower east roof
    x = -2.; W_ = WEST+[b, c, (x, c[1]+.4), (x, -21.4), (x, 21.5)]; flat_roof(s, W_, RW, 'planetarium_roof'); w = edge(s, (x, c[1]+.4), (x, 21.5), 330); w.face(0, 21.5-c[1]-.4, 4., HW, 0, CN, **Q); w.box(0, 21.5-c[1]-.4, HW, HW+.12, -.35, .05, CP, 'flrtb', **K); edge(s, (x-.35, 21.5), (x-.35, c[1]+.4)).face(0, 21.5-c[1]-.4, RW, HW+.12, 0, CN, **Q)
    # east roof: a slope that falls from the dome to the outer wall
    E = [(TC[0]+3.3, TC[1]+3.8)]+EAST[1:]+GLASS[1:]+[(x+4.6, 17.)]; f = lambda p: (p[0]*11.6/math.hypot(*p), p[1]*11.6/math.hypot(*p), RE1); z = [RE0]*len(E); z[0] = 6.2; z[-1] = 6.2
    mix = lambda a, b, t: tuple(np.array(a)*(1-t)+np.array(b)*t); T = [0, .25, .5, .75, 1]
    for i in range(len(E)-1):
        a, b = (*E[i], z[i]), (*E[i+1], z[i+1]); [up(s, [mix(a, f(E[i]), u), mix(b, f(E[i+1]), u), mix(b, f(E[i+1]), v), mix(a, f(E[i]), v)], 'planetarium_roof', dens=.7) for u, v in zip(T, T[1:])]
    A = [(x, -11.5, RE1), (x, c[1]+.4, 6.2), (*E[0], 6.2), f(E[0])]; up(s, A, 'planetarium_roof', dens=.25); up(s, [(x, 11.5, RE1), (x, 17., 6.2), (*E[-1], 6.2), f(E[-1])], 'planetarium_roof', dens=.25)


def dome(s):
    a, b, z0, n = 12., 10.4, 7.8, 72; R = lambda t: (a*math.cos(t), z0+b*math.sin(t)); m = 11; T = [math.radians(78.5)*i/m for i in range(m+1)]; prof = [(a, 6.)]+[R(t) for t in T]
    th = np.linspace(0, 2*math.pi, n+1)
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        nr0, nz0 = r0/a**2, max(0, y0-z0)/b**2; nr1, nz1 = r1/a**2, max(0, y1-z0)/b**2
        for i in range(n):
            q, nn = [], []
            for t, r, y, u, v in ((th[i], r0, y0, nr0, nz0), (th[i+1], r0, y0, nr0, nz0), (th[i+1], r1, y1, nr1, nz1), (th[i], r1, y1, nr1, nz1)): q.append((r*math.cos(t), r*math.sin(t), y)); k = math.hypot(u, v); nn.append((u*math.cos(t)/k, u*math.sin(t)/k, v/k))
            s.quad(q, CU, n=nn, dens=.12)
    for i in range(n): t = th[i]; tube(s, [(r*math.cos(t)*1.002, r*math.sin(t)*1.002, y) for r, y in prof[1::2]+[prof[-1]]], .035, SM, 3, dens=.12)
    r, y = prof[-1]; lathe(s, (0, 0, 0), [(r+.05, y-.02), (r+.02, y+.1), (0, y+.42)], CP, 36, dens=.2); lathe(s, (0, 0, 0), [(12.35, 6.), (12.35, 7.05), (12., 7.1)], CP, 48, dens=.15)


def pylon(s):
    n = len(PYL)
    for i in range(n):
        p, q = PYL[i], PYL[(i+1) % n]; l = math.dist(p, q); w = edge(s, p, q, 500+i*9); z0 = G
        ribbed(w, 0, l, z0, HP); cap(w, l, HP, .3); edge(s, q, p).face(0, l, HP-.7, HP+.14, .3, CN, **K)
        if i == 5: w.box(.12, l-.12, 6.2, 12.9, .05, .1, BN, 'flrtb', **K); w.sign('name', l/2, 9.7, .115, l-.6, 2.7)
    flat_roof(s, PYL, HP-.7, 'planetarium_roof')


def tower(s):
    lathe(s, (*TC, 0), [(TR, G), (TR, HT2)], CN, 48, dens=.1); lathe(s, (*TC, 0), [(TR+.05, HT2), (TR+.05, HT2+.16), (TR-.35, HT2+.16)], CP, 48, dens=.2); lathe(s, (*TC, 0), [(TR-.35, HT2+.16), (TR-.35, HT2-.6)], CP, 48, dens=.2)
    k = 110; S = [(TC[0]+(TR-.4)*math.cos(2*math.pi*i/24), TC[1]+(TR-.4)*math.sin(2*math.pi*i/24)) for i in range(24)]; flat_roof(s, S, HT2-.55, 'roofwhite')
    for i in range(k): t = 2*math.pi*i/k; u = np.array([-math.sin(t), math.cos(t)]); e = np.array([math.cos(t), math.sin(t)]); c = np.array(TC)+e*TR; edge(s, tuple(c-u*.075), tuple(c+u*.075), i).box(0, .15, G, HT2, -.02, .035, RB, 'flr', dens=.05)
    for z in (3.75, 7.35, 11.): lathe(s, (*TC, 0), [(TR+.04, z-.035), (TR+.04, z+.035)], JN, 48, dens=.1)
    x, y = TC; prism(s, box(x-1.9, x+.9, y-.2, y+2.2), HT2-.6, HT2+1.1, CN, .15, CP); sl.slab(s, x-.4, x+2.4, y-2.2, y-.8, HT2-.55, HT2+.35, 'rooftin', True)


def entrance(s):
    """Curved glass front under a deep concrete edge."""
    N = [np.array([(b[1]-a[1]), -(b[0]-a[0])])/math.dist(a, b) for a, b in zip(GLASS, GLASS[1:])]; IN = []
    for i, g in enumerate(GLASS): m = N[max(0, i-1)]+N[min(len(N)-1, i)]; m = m/np.dot(m, m)*2; IN.append(tuple(np.array(g)-m*.85))
    IN[0] = (IN[0][0]+.9, IN[0][1]+.8); IN[-1] = (IN[-1][0]-.8, IN[-1][1])
    for i in range(len(GLASS)-1):
        p, q = GLASS[i], GLASS[i+1]; l = math.dist(p, q); w = edge(s, p, q, 700+i*20); w.box(0, l, 3.4, HE, -1.5, .15, CP, 'flrtb', **K); w.box(0, l, HE-.02, HE+.1, -1.5, .22, CN, 'flrtb', **K); w.flat(-.3, l+.3, .06, -1.5, .8, CB, True, **K); w.face(-.3, l+.3, G, .06, .8, CB, **K); p, q = IN[i], IN[i+1]; l = math.dist(p, q); w = edge(s, p, q, 700+i*20); d = 0; n = max(1, round(l/1.35)); e = l/n
        for j in range(n):
            a, b = j*e, (j+1)*e; dr = (i, j) in ((1, 1), (1, 2), (2, 0), (2, 1), (2, 2)); w.box(a-.07, a+.07, .05, 3.4, d-.1, d+.12, FR, 'flr', **K)
            if dr: door(w, a+.08, b-.08, .08, 2.55, FR, d, .1); w.box(a, b, 2.55, 2.68, d-.08, d+.06, FR, 'ftb', **K); lights(w, a+.07, b-.07, 2.68, 3.4, d, FR, None, 1, None, 2.)
            else: lights(w, a+.07, b-.07, .1, 3.4, d, FR, None, 1, .75, 2., .05)
    # the wall that runs on toward the drive
    Q_ = p_((762.78, -88.23), (761.2, -83.5), (758.9, -78.), (757.6, -73.4)); H = [4.6, 3.7, 3.1, 2.7]
    for i in range(3):
        for a, b, h0, h1 in ((Q_[i], Q_[i+1], H[i], H[i+1]), (Q_[i+1], Q_[i], H[i+1], H[i])): w = edge(s, a, b, 800+i); l = math.dist(a, b); w.s.quad([w.pt(0, G, .15), w.pt(l, G, .15), w.pt(l, h1, .15), w.pt(0, h0, .15)], CN, uv=[(0, G), (l, G), (l, h1), (0, h0)], **Q); [w.box(k-.07, k+.07, G, h0+(h1-h0)*k/l-.02, .15, .185, RB, 'flr', dens=.06) for k in np.arange(.15, l, .3)]
        w = edge(s, Q_[i], Q_[i+1]); l = math.dist(Q_[i], Q_[i+1]); up(s, [w.pt(0, H[i], .2), w.pt(l, H[i+1], .2), w.pt(l, H[i+1], -.2), w.pt(0, H[i], -.2)], CP, **K)
    a, b = np.array(Q_[-2]), np.array(Q_[-1]); d = (b-a)/np.linalg.norm(b-a); m = np.array([-d[1], d[0]])*.18; [edge(s, tuple(b+d*.02*g-m*g), tuple(b+d*.02*g+m*g)).face(0, .36, G, H[-1], 0, CN, **K) for g in (1, -1)]
    for p, q in ((IN[0], GLASS[0]), (GLASS[0], IN[0])): edge(s, p, q, 790).face(-.3, math.dist(p, q)+.3, G, HE, .02, CN, **K)


def grounds(s):
    x, y = p_((744.2, -81.2))[0]; r = 6.4; z = .5*(HT(x, y)+min(HT(x+r*math.cos(k), y+r*math.sin(k)) for k in np.arange(0, 6.3, .5))); n = 40; lathe(s, (x, y, z), [(r, -.4), (r, .14), (r-.28, .15)], CB, n, dens=.2); lathe(s, (x, y, z), [(r-.28, .13), (r*.5, .3), (0, .36)], GR, n, dens=.2)
    for a, b in ((757.5, -87.), (751.5, -91.4), (733., -92.6), (723., -98.6), (715.6, -108.)):
        u, v = p_((a, b))[0]; z = HT(u, v); lathe(s, (u, v, z), [(.2, 0), (.2, .06), (.065, .1), (.05, 3.1), (.11, 3.14), (.11, 3.2)], FR, 12, dens=.2); lathe(s, (u, v, z+3.42), [(.26*math.cos(t), .26*math.sin(t)) for t in np.linspace(-1.2, 1.57, 8)], 'white', 14, dens=.2)

def build(s): shell(s); dome(s); pylon(s); tower(s); entrance(s); grounds(s)


TINT = {CN: '8d8172', RB: '978a7a', JN: '4c443b', CU: '738b7f', SM: '64796f', CP: '9c9080', FR: '1e1f21', BN: '1d2c55', GR: '47552f', CB: 'a39c90', 'planetarium_roof': '45484b'}
PAINT = {CN: ('pale', [.9, .8, .67], .92, .7), CP: ('pale', [1., .91, .79], .9, .7)}
ROUGH = {CU: .6, SM: .6, FR: .4, RB: .92, GR: .95, 'planetarium_roof': .95}
SITE = dict(id='osm-way-108282583', name='Strasenburgh Planetarium', origin=C0, deg=0., base=BASE, build=build, seed=1968,
            solids=[(HW, WEST+[(-2., -21.), (-2., 21.5)]), (HE+.3, [(-2., -19.)]+EAST+GLASS[1:]), (HP, PYL), (HT2, [(TC[0]+TR*math.cos(math.pi*i/8), TC[1]+TR*math.sin(math.pi*i/8)) for i in range(16)]), (13., [(11.*math.cos(math.pi*i/8), 11.*math.sin(math.pi*i/8)) for i in range(16)])], clear=[box(-29, 29, -31, 45)])
