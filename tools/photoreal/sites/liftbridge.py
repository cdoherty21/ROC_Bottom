"""The Fairport lift bridge: Main Street over the Erie Canal, 1913-14.

Form and size: Historic American Engineering Record NY-456 and the National Bridge Inventory (171 ft overall, 36.7 ft between curbs, 32 degree skew, 4% grade,
riveted Warren pony trusses without verticals under a curved top chord). Colours, the balustrade, stairs and control tower follow three photographs (looked at only).
Place: OpenStreetMap deck lines and the County LiDAR. Member sizes, the panel count, the tower's plan, the gates and what is under the deck are estimates.
The game draws the deck itself (water3d.js); it is shown lowered.
"""
import math
import numpy as np
import scene as sc
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import up

A, B = (12360.72, -6106.07), (12362.82, -6054.32); BASE = -11.2            # the bed of the canal: everything stands above it
R, D, G, W, T = 'liftbridge_red', 'liftbridge_dark', 'liftbridge_siding', 'liftbridge_trim', 'liftbridge_shingle'
Z = lambda v: v-BASE                                                       # game height to height in this frame
deck = lambda u: Z(-5.05-.0327*u) if u > 3 else Z(-5.15+.09*max(0, 3-u)) if u > -2 else Z(-4.7)
SPAN, N = 42.5, 8; EAST, WEST = (-6.36, -3.4), (6.36, 4.6)                 # (side, start): the skew sets the west truss 8 m further north
WALK = 9.3                                                                 # outer edge of the walks


def bar(s, p, q, w, h, mat, faces='lrtb', dens=.07):
    """Straight member from p to q in a plane across y: w wide (y), h deep."""
    p, q = np.array(p, float), np.array(q, float); t = q-p; L = np.linalg.norm(t); t /= L; y = np.array([0, 1., 0]); n = np.cross(t, y); n = n if n[2] > 0 or (abs(n[2]) < 1e-6 and n[0] > 0) else -n; a, b = y*w/2, n*h/2
    def f(c0, c1, out):
        k = [p+c0, q+c0, q+c1, p+c1]; k = k if np.dot(np.cross(k[1]-k[0], k[3]-k[0]), out) > 0 else [k[1], k[0], k[3], k[2]]; s.quad(k, mat, uv=[(0, 0), (L, 0), (L, .4), (0, .4)], dens=dens)
    for c, (c0, c1, o) in dict(l=(a-b, a+b, a), r=(-a-b, -a+b, -a), t=(-a+b, a+b, b), b=(-a-b, a-b, -b)).items():
        if c in faces: f(c0, c1, o)


def truss(s, y, u0):
    e = SPAN/N; low = lambda u: deck(u)+.02; top = lambda t: 1.15+2.65*(1-abs(2*t-1)**2.1); P = lambda t: (u0+SPAN*t, y, low(u0+SPAN*t)+top(t)); m = 24; o = -1 if y < 0 else 1
    bar(s, (u0-.2, y, low(u0)-.2), (u0+SPAN+.2, y, low(u0+SPAN)-.2), .46, .85, R)
    for i in range(m): bar(s, P(i/m), P((i+1)/m), .5, .44, R)
    for i in range(m+1): p = P(i/m); prism(s, box(p[0]-.09, p[0]+.09, y-.262, y+.262), p[2]-.21, p[2]+.232, R, .2, R)     # splice plates hide the joints of the curve
    for t in (0, 1):                                                       # solid end posts, with a small cap plate
        u = u0+SPAN*t; prism(s, box(u-.36, u+.36, y-.27, y+.27), low(u)-.7, low(u)+1.38, R, .07, R); prism(s, box(u-.42, u+.42, y-.31, y+.31), low(u)+1.38, low(u)+1.43, R, .2, R)
    for i in range(N):
        a, b, c = u0+e*i, u0+e*(i+.5), u0+e*(i+1); h = low(b)+top((i+.5)/N)-.1
        for g, q in ((-1, a), (1, c)):
            if 0 < i or g > 0:
                if i < N-1 or g < 0: bar(s, (q-g*.22, y, low(q)+.1), (b+g*.2, y, h), .3, .3, R)
        for f in (-1, 1):                                                  # gusset plates
            q = [(b-.62, h-.42), (b+.62, h-.42), (b+.45, h+.12), (b-.45, h+.12)]; k = [(x, y+f*.254, z) for x, z in (q if f < 0 else q[::-1])]; s.quad(k, R, **K); s.quad([(x, v-f*.012, z) for x, v, z in k[::-1]], R, dens=.2)
            q = [(c-.6, low(c)+.2), (c+.6, low(c)+.2), (c+.32, low(c)+.72), (c-.32, low(c)+.72)]; k = [(x, y+f*.236, z) for x, z in (q if f < 0 else q[::-1])]
            if i < N-1: s.quad(k, R, **K); s.quad([(x, v-f*.012, z) for x, v, z in k[::-1]], R, dens=.2)
    for f in (-1, 1):                                                      # rivet heads: one light dot each, on the two chords
        for u in np.arange(u0+.1, u0+SPAN, .24):
            t = (u-u0)/SPAN; z = low(u)+top(t)
            for v, d in ((z+.16, .256), (z-.15, .256), (low(u)+.17, .236), (low(u)-.54, .236)): k = [(u-.02, v-.02), (u+.02, v-.02), (u+.02, v+.02), (u-.02, v+.02)]; k = k if f < 0 else k[::-1]; s.quad([(x, y+f*d, q) for x, q in k], 'liftbridge_rivet', dens=.02)
    for i in range(N+1):                                                   # floor beams under the road, brackets under the walks
        u = u0+e*i; z = deck(u)-.92
        if o < 0: v = u+8*.5; prism(s, box(u-.16, u+.16, -6.1, 6.1), deck(u)-1.35, z, D, .5, D)
        y0, y1 = y+o*.23, o*(WALK-.05); q = [(y0, z-.55), (y0, z+.5), (y1, z+.62), (y1, z+.4), ((y0+y1)/2, z-.1)]
        for x, f in ((u-.09, -1), (u+.09, 1)):
            for t in ((0, 1, 2), (0, 2, 3), (0, 3, 4)): k = [np.array((x, *q[j])) for j in t]; k = k if np.cross(k[1]-k[0], k[2]-k[0])[0]*f > 0 else k[::-1]; s.quad([*k, k[2]], D, dens=.3)
        for a, b in ((q[0], q[4]), (q[4], q[3])): k = [np.array(v, float) for v in ((u-.16, *a), (u+.16, *a), (u+.16, *b), (u-.16, *b))]; k = k if np.cross(k[1]-k[0], k[2]-k[0])[2] < 0 else k[::-1]; s.quad(k, D, dens=.3)
    for i in range(N+1): u = u0+e*i; z = deck(u); prism(s, box(u-.05, u+.05, o*5.94-.05, o*5.94+.05), z, z+.86, 'steel', .2, 'steel')   # galvanised guard rail inside the truss
    for h in (.42, .78): bar(s, (u0-5.5 if u0 > 0 else u0-5.5, o*5.84, deck(u0)+h), (u0, o*5.84, deck(u0)+h), .09, .13, 'steel'); bar(s, (u0, o*5.84, deck(u0)+h), (u0+SPAN, o*5.84, deck(u0+SPAN)+h), .09, .13, 'steel'); bar(s, (u0+SPAN, o*5.84, deck(u0+SPAN)+h), (u0+SPAN+5.5, o*5.84, deck(u0+SPAN+5.5)+h), .09, .13, 'steel')
    for u in (*np.arange(u0-5.4, u0-.5, 1.7), *np.arange(u0+SPAN+1.6, u0+SPAN+5.6, 1.7)): z = deck(u); prism(s, box(u-.07, u+.07, o*5.94-.07, o*5.94+.07), z-.2, z+.86, 'steel', .2, 'steel')


def newel(s, u, y, z): lathe(s, (u, y, z), [(.075, -.1), (.075, .2), (.055, .24), (.055, .98), (.09, 1.02), (.09, 1.08), (.045, 1.12), (.045, 1.16)], R, 8, .15); lathe(s, (u, y, z+1.14), [(.02, 0), (.1, .06), (.115, .13), (.09, .21), (.0, .26)], R, 8, .15)


def balustrade(s, p, q, rings=True, step=.15):
    """Iron railing between two points: pipe on top, uprights, and a row of rings under the pipe."""
    p, q = np.array(p, float), np.array(q, float); L = math.dist(p, q); t = (q-p)/L; h = math.hypot(t[0], t[1]); n = np.array([-t[1]/h, t[0]/h, 0]); Zv = np.array([0, 0, 1.]); at = lambda a, z: p+t*a+Zv*z
    tube(s, [at(0, 1.05), at(L, 1.05)], .035, R, 6); [tube(s, [at(0, z), at(L, z)], .014, R, 4) for z in (.12, .8)]
    def sheet(k):
        for f in (1, -1): c = k if f > 0 else k[::-1]; s.quad([v+n*.001*f*(1 if np.dot(np.cross(k[1]-k[0], k[2]-k[0]), n) > 0 else -1) for v in c], R, dens=.12)
    for i in range(1, int(L/step)): a = i*L/int(L/step); sheet([at(a-.008, .12), at(a+.008, .12), at(a+.008, 1.03), at(a-.008, 1.03)])
    if rings:
        m = int(L/.3)
        for i in range(m):
            a = (i+.5)*L/m; r = [(math.cos(j*math.pi/3.5), math.sin(j*math.pi/3.5)) for j in range(8)]
            for (c0, s0), (c1, s1) in zip(r, r[1:]): sheet([at(a+.115*c0, .915+.1*s0), at(a+.115*c1, .915+.1*s1), at(a+.098*c1, .915+.083*s1), at(a+.098*c0, .915+.083*s0)])


def rails(s):
    for o, (_, u0) in ((-1, EAST), (1, WEST)):
        a, b = u0-1.2, u0+SPAN+.4; n = 8; y = o*WALK; z = lambda u: deck(u)+.1
        for i in range(n+1): u = a+(b-a)*i/n; newel(s, u, y, z(u)) if i in (0, 4, n) else tube(s, [(u, y, z(u)-.1), (u, y, z(u)+1.05)], .03, R, 6)
        for i in range(n): u, v = a+(b-a)*i/n, a+(b-a)*(i+1)/n; balustrade(s, (u, y, z(u)), (v, y, z(v)))
        bar(s, (a, y, z(a)-.2), (b, y, z(b)-.2), .1, .42, R)
        m = (a+b)/2; w = edge(s, (m-1.3, y-.07*0-.06), (m+1.3, y-.06), 5) if o < 0 else edge(s, (m+1.3, y+.06), (m-1.3, y+.06), 6); h = z(m); w.box(.15, 2.45, h+.2, h+.95, .0, .05, 'liftbridge_blue', 'flrtb', **K); w.sign('name', 1.3, h+.57, .055, 2.0, .42)
        u = u0+SPAN/2; h = deck(u)+3.8; tube(s, [(u, o*6.36, h), (u, o*6.36, h+4.6)], .04, 'steel', 8, r1=.025); lathe(s, (u, o*6.36, h+4.6), [(0, 0), (.06, .06), (0, .12)], 'gold', 6)
        banner(s, u, o*6.36, h+4.5) if o < 0 else None


def banner(s, x, y, z):
    """The flag in a light west wind, both faces."""
    m, H, L = 8, 1.0, 1.7; f = lambda i, j: (x+.03+L*i/m*.93, y-.35*(i/m)+.11*math.sin(i*1.3)*min(1, i/2), z-H*j-.16*(i/m)**1.5)
    for i in range(m):
        k = [f(i, 1), f(i+1, 1), f(i+1, 0), f(i, 0)]; uv = [(i/m, 1), ((i+1)/m, 1), ((i+1)/m, 0), (i/m, 0)]; s.quad(k, 'flag', uv=uv, dens=.1); s.quad([(a, b+.006, c) for a, b, c in k[::-1]], 'flag', uv=uv[::-1], dens=.1)


def landing(s, u0, u1, z, down, foot, n):
    """Raised landing for people on foot while the bridge is up, cantilevered over the walk, and its stair. down = -1 runs south, 1 north."""
    ya, yb, yc = -6.15, -8.72, -10.25; deckz = z; um = (u0+u1)/2
    prism(s, box(u0, u1, yc, ya), deckz-.08, deckz, D, .1, D); s.quad([(u0, ya, deckz-.081), (u1, ya, deckz-.081), (u1, yc, deckz-.081), (u0, yc, deckz-.081)], D, **K)
    for u in (u0+.08, u1-.08):                                             # deep side girders that thin out toward the road
        for f in (-1, 1):
            k = [np.array(v) for v in ((u+f*.05, yc, deckz-.5), (u+f*.05, yb, deckz-.5), (u+f*.05, ya, deckz-.16), (u+f*.05, ya, deckz-.08), (u+f*.05, yc, deckz-.08))]
            for t in ((0, 1, 4), (1, 3, 4), (1, 2, 3)): c = [k[j] for j in t]; c = c if np.cross(c[1]-c[0], c[2]-c[0])[0]*f > 0 else c[::-1]; s.quad([*c, c[2]], R, **K)
        for y in (yb, yc+.1): prism(s, box(u-.1, u+.1, y-.1, y+.1), foot(u, y)-.4, deckz-.08, R, .12, R)
        pts = [(u, yb+.1+1.5*math.sin(a), deckz-1.75+1.45*(1-math.cos(a))) for a in np.linspace(0, math.pi/2, 6)]; [tube(s, [p, q], .04, R, 5) for p, q in zip(pts, pts[1:])]   # the curved knee brace
    c = u0 if down < 0 else u1; e = c+down*n*.28; g = foot(e, -9.5)
    for i in range(n):
        h = deckz-(deckz-g)*(i+1)/(n+1); a, b = sorted((c+down*i*.28, c+down*((i+1)*.28+.02))); prism(s, box(a, b, yc+.08, yb-.08), h-.045, h, D, .12, D); q = [(a, yc+.08, h-.046), (a, yb-.08, h-.046), (b, yb-.08, h-.046), (b, yc+.08, h-.046)]; s.quad(q, D, dens=.2)
    for y in (yc+.04, yb-.04): bar(s, (c, y, deckz-.15), (e, y, g+.0), .08, .3, R); balustrade(s, (c, y, deckz), (e, y, g+(deckz-g)/(n+1)*.2), False); newel(s, e, y, g+.05); newel(s, c, y, deckz)
    back = u1 if down < 0 else u0; [balustrade(s, a, b) for a, b in (((back, ya, deckz), (back, yc, deckz)), ((c, ya, deckz), (c, yb, deckz)), ((u0, yc, deckz), (u1, yc, deckz)), ((u0, ya, deckz), (u1, ya, deckz)))]; [newel(s, u, y, deckz) for u in (u0, u1) for y in (ya, yc)]


TC = (-10.6, -12.55); TW = [(-1.75, -1.75), (.75, -1.75), (1.85, -.45), (1.85, 1.75), (-1.75, 1.75)]; TOWER = [(TC[0]+a, TC[1]+b) for a, b in TW]
TB, TE = Z(-6.1), Z(1.15)                                                  # foot of the siding, eaves


def tower(s):
    n = len(TOWER); c = np.mean(TOWER, 0); grow = lambda k: [tuple(c+(np.array(p)-c)*k) for p in TOWER]
    prism(s, grow(1.07), 0., TB-.02, 'dconc', .2, 'dconc')
    for i in range(n):
        a, b = TOWER[i], TOWER[(i+1) % n]; w = edge(s, a, b, 50*i); L = math.dist(a, b); m = L/2; up1, lo1 = (Z(-1.1), Z(.45)), (Z(-3.55), Z(-2.35)); wins = []
        k = 3 if L > 3 else 2 if L > 2.3 else 1; g = .86; wins = [(m+(j-(k-1)/2)*(g+.12)-g/2, m+(j-(k-1)/2)*(g+.12)+g/2, *up1) for j in range(k)]
        if i in (0, 2, 4): wins.append((m-.38, m+.38, *lo1))
        if i == 3: wins.append((m+.35, m+1.25, Z(-4.65), Z(-2.6)))         # the door on the side of the walk
        h = .115
        for r in range(int((TE-TB)/h)+1):
            z, y = TB+r*h, min(TE, TB+(r+1)*h); u = 0
            for p, q in sorted((o[0]-.08, o[1]+.08) for o in wins if o[2]-.08 < (z+y)/2 < o[3]+.08)+[(L, L)]:
                if p-u > .01: s.quad([w.pt(u, z, .014), w.pt(p, z, .014), w.pt(p, y, 0), w.pt(u, y, 0)], G, uv=[(u, z), (p, z), (p, y), (u, y)], **Q); w.face(u, p, z, z+.011, .0155, 'liftbridge_shade', dens=.3)
                u = max(u, q)
        for x0, x1, z0, z1 in wins:
            door = z0 < Z(-4); [w.box(*q, -.05, .05, W, 'flrtb', **K) for q in ((x0-.1, x0, z0-.1, z1+.1), (x1, x1+.1, z0-.1, z1+.1), (x0, x1, z1, z1+.1), (x0, x1, z0-.1, z0))]
            if door: w.box(x0, x1, z0, z1, -.05, .0, W, 'f', **K)
            else: sc.sash(w, x0, x1, z0, z1, .02, (x0-1, z0-1), z0 < Z(-2), .2, False, .055, W)
        for x in (.05, L-.05): w.box(x-.05, x+.05, TB, TE, 0, .035, W, 'flr', **K)
        w.box(-.12, L+.12, TE-.3, TE, 0, .04, W, 'fb', **K); w.box(0, L, TB, TB+.1, 0, .04, W, 'ft', **K)
    E = grow(1.2); peak = (*c, TE+1.55)
    for i in range(n):
        a, b = E[i], E[(i+1) % n]; q = [np.array(v, float) for v in ((*a, TE), (*b, TE), peak)]; s.quad([*q, q[2]], T, uv=[(0, 0), (math.dist(a, b), 0), (math.dist(a, b)/2, 2.2), (math.dist(a, b)/2, 2.2)], **K); w = edge(s, a, b, 60+i); w.face(0, math.dist(a, b), TE-.16, TE, 0, W, **K)
        q = [(*a, TE-.16), (*b, TE-.16), (*TOWER[(i+1) % n], TE-.16), (*TOWER[i], TE-.16)]; s.quad(q[::-1], W, **K)
    tube(s, [(c[0], c[1]+.5, TE+1.2), (c[0], c[1]+.6, TE+3.6)], .012, 'steel', 4)


def gate(s, u, y, tilt):
    """Raised crossing gate."""
    z = deck(u)+.05; prism(s, box(u-.28, u+.28, y-.24, y+.24), z-.2, z+1.15, 'liftbridge_gate', .12, 'liftbridge_gate'); p = np.array((u, y, z+.95)); d = np.array((0, tilt, 1.)); d /= np.linalg.norm(d)
    for i in range(12): tube(s, [p+d*i*.5, p+d*(i+1)*.5], .06-.003*i, 'liftbridge_stop' if i % 2 else 'white', 6)
    for g in (-.45, .45): tube(s, [(u+g*.2, y, z+1.15), (u+g*.2, y, z+2.9)], .045, 'liftbridge_gate', 6) if g > 0 else None


def build(s):
    truss(s, *EAST); truss(s, *WEST); rails(s); tower(s)
    south, north = lambda u, y: Z(-4.75), lambda u, y: Z(-6.45); landing(s, -7.2, -4.75, Z(-1.55), -1, south, 14); landing(s, EAST[1]+SPAN+.75, EAST[1]+SPAN+3.2, Z(-3.3), 1, north, 14)
    for (y, u0), sg in ((EAST, -1), (WEST, 1)):                            # what the lifting legs stand in, below each corner
        for u in (u0+.4, u0+SPAN-.4): prism(s, box(u-.35, u+.35, y-.35, y+.35), 0, deck(u)-.6, D, .3, D)
    gate(s, -9.4, -6.25, .1); gate(s, -1.6, 6.3, -.1); gate(s, 45.2, -6.25, .1); gate(s, 52.6, 6.3, -.1)


line = lambda y, a, b, w=.3: box(a, b, y-w, y+w)
SOLIDS = [(TE, TOWER)]+[(deck(u0)+3.6, line(y, u0-.4, u0+SPAN+.4), deck(u0+SPAN)-1.) for y, u0 in (EAST, WEST)]+[(deck(a)+1.6, line(o*5.94, a, b, .12), deck(b)-.8) for o, u0 in ((-1, EAST[1]), (1, WEST[1])) for a, b in ((u0-5.5, u0-.4), (u0+SPAN+.4, u0+SPAN+5.5))]
SOLIDS += [(Z(-1.7), box(-7.2-14*.28, -7.15, -10.3, -8.6)), (Z(-1.7), box(-7.2, -4.7, -10.35, -9.95)), (Z(-3.4), box(42.25, 42.3+14*.28, -10.3, -8.6)), (Z(-3.4), box(39.8, 42.3, -10.35, -9.95))]
PAVE = 0
TINT = {'liftbridge_red': '653f33', 'liftbridge_dark': '482e27', 'liftbridge_rivet': '805547', 'liftbridge_siding': '68757f', 'liftbridge_shade': '48515a', 'liftbridge_trim': 'dfe2e2', 'liftbridge_shingle': '6a4636', 'liftbridge_blue': '1f4f9c', 'liftbridge_gate': '9aa0a2', 'liftbridge_stop': 'b3272b'}
ROUGH = {'liftbridge_red': .55, 'liftbridge_dark': .7, 'liftbridge_rivet': .5, 'liftbridge_trim': .6, 'liftbridge_gate': .5}
SITE = dict(id='roc-fairport-lift-bridge', unmapped=True, name='Fairport Lift Bridge', origin=A, deg=math.degrees(math.atan2(B[1]-A[1], B[0]-A[0])), base=BASE, build=build, seed=1914, solids=SOLIDS, clear=[[(-14, -13), (48, -11), (54, 9.5), (-3, 9.5)]])
