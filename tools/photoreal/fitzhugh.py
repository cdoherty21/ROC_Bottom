"""South Fitzhugh Street and the corner opposite: St. Luke and St. Simon Cyrene church, the Terminal Building, the Ebenezer Watts House with the county
tower behind it, and City Place (Duffy-Powers).

Outlines: OSM (ODbL). Heights: USGS LiDAR counted from the street. Fronts read by eye from Warren LeMay's photographs of 9 April 2024 (Wikimedia Commons,
CC BY-SA 2.0) and one older Commons photograph of the Watts plaza; no photo pixels are used. The Watts House is missing from OSM: it is placed from those
photographs and from LiDAR points at roof height (an estimate, about a metre). Backs, roofs and side walls that no photo shows are estimates.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, tube, lathe, rear, skirt, ring
from downtown import K, reveal, fixed, loop, dentils, bracket
from midtown import local, triangles
from towers import edge
from deco import lid, prism
from civic import Q, box, curve, cells, glaze, hood, fill, over, rosette, top_of


def flat_roof(s, P, z, mat='roof'):
    if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(P, P[1:]+P[:1])) < 0: P = P[::-1]
    for t in triangles(P): s.quad([(*t[0], z), (*t[1], z), (*t[2], z), (*t[2], z)], mat, dens=.6)


def up(s, q, mat, **k):
    """A roof face, turned so that it looks up whatever the order of its corners."""
    q = [np.array(p, float) for p in q]; s.quad(q if np.cross(q[1]-q[0], q[3]-q[0])[2] > 0 else [q[1], q[0], q[3], q[2]], mat, **(k or K))


def out(w, q, mat, **k):
    """A face in the plane of wall w, turned outward."""
    q = [np.array(p, float) for p in q]; q = q if np.dot(np.cross(q[1]-q[0], q[2]-q[0]), w.n) > 0 else [q[1], q[0], q[3], q[2]]; w.s.quad(q, mat, uv=[(float(np.dot(p-w.o, w.u))+w.uo, p[2]) for p in q], **(k or K))


# ------------------------------------------------------------------ St. Luke and St. Simon Cyrene (17 South Fitzhugh)
LP = [(-1450.833, 213.708), (-1456.075, 234.538), (-1499.46, 222.408), (-1493.333, 201.762), (-1484.57, 204.023), (-1485.544, 207.755), (-1481.796, 208.939), (-1480.978, 205.945)]; LO = local(LP, LP[0], LP[1]); LB, LS = 4.85, .95
LL = math.dist(LP[0], LP[1]); TW, NF = 3.3, 2.0; LE, LR = 12.2, 15.7; LC = LL/2; LNAVE = [(LO[0][0], NF), (LO[1][0], NF)]+LO[2:]; LTOW = box(LC-TW, LC+TW, 0, 2*TW)
CW, CB = 'cwhite', 'cbrown'


def quoins(w, u, z0, z1, side, d=0., h=.46):
    n = round((z1-z0)/h); e = (z1-z0)/n
    for i in range(n): l = .95 if i % 2 else .62; a, b = (u, u+l) if side > 0 else (u-l, u); w.box(a, b, z0+i*e+.015, z0+(i+1)*e-.015, d, d+.05, CB, 'flrtb', **Q)


def lancet(w, c, h, lo, zs, d=0., lights=4, k=1.7, frame='tracery', trim=CB, ogee=False, dep=.3):
    """Gothic window: mullions that run on into crossing arcs, stone trim, and on the front an ogee hood with a finial."""
    top = zs+top_of(h, k); e = d-dep+.06; w.s.lite = True; sc.glass(w, c-h, c+h, lo, top, e-.04, 0, (c-h-.8, lo-1), None, False); w.s.lite = False; n = lights
    for i in range(1, n): x = c-h+2*h*i/n; t = .035; f = 1-abs(x-c)/h; y = zs+(top-zs)*min(1, .25+.75*f)*.93; w.box(x-t, x+t, lo, y, e-.03, e+.05, frame, 'flr', **K)
    for i in range(n):                                                 # small pointed heads and the crossing ribs over them
        m = c-h+2*h*(i+.5)/n; r = h/n; hood(w, curve(m, zs-.12, r-.05, 1.5, 3), curve(m, zs-.12, r+.02, 1.5, 3), e+.05, e, frame, False)
        if i < n-1: m = c-h+2*h*(i+1)/n; hood(w, curve(m, zs+.32, r-.03, 1.7, 3), curve(m, zs+.32, r+.03, 1.7, 3), e+.05, e, frame, False)
    z = (lo+zs)/2; w.box(c-h, c+h, z-.03, z+.03, e-.03, e+.03, frame, 'ftb', **K); hood(w, curve(c, zs, h-.09, k), curve(c, zs, h, k), e+.06, e, frame, False); [w.box(a, b, lo, zs, e-.03, e+.06, frame, 'flr', **K) for a, b in ((c-h, c-h+.09), (c+h-.09, c+h))]
    for a, b in ((c-h-.3, c-h), (c+h, c+h+.3)): w.box(a, b, lo, zs, d, d+.09, trim, 'flr', **K)
    hood(w, curve(c, zs, h, k), curve(c, zs, h+.3, k), d+.09, d, trim); w.box(c-h-.38, c+h+.38, lo-.22, lo, d, d+.16, trim, 'flrtb', **K)
    if ogee:
        t = zs+top_of(h+.3, k); [out(w, [w.pt(c+g*x0, z0, d+.1), w.pt(c, z0, d+.1), w.pt(c, z1, d+.1), w.pt(c+g*x1, z1, d+.1)], trim) for g in (-1, 1) for x0, z0, x1, z1 in ((.55, t-.55, .2, t+.15), (.2, t+.15, .12, t+.55))]; lathe(w.s, w.pt(c, t+.5, d+.06), [(.1, 0), (.2, .14), (.16, .32), (.02, .8)], trim, 8)


def oak(w, c, h, z, H, d, trim=CB):
    """Double oak doors under a low four-centred arch, with a moulded square frame and a heavy lintel."""
    zs = z+H-.55; p = curve(c, zs, h, 1, 5); p = [(x, zs+(y-zs)*.55/h) for x, y in p]; w.side(c-h, z, zs, d-.4, d, trim, True, **K); w.side(c+h, z, zs, d-.4, d, trim, False, **K); over(w, p, z+H+.02, trim, d, .4); w.box(c-h, c+h, z, z+H, d-.42, d-.4, 'oakdoor', 'f', **K)
    for g in (-1, 1):
        a, b = sorted((c+g*.02, c+g*(h-.02))); w.box(a, b, z+.02, z+H-.4, d-.4, d-.34, 'oakdoor', 'flr', **K); [w.box(a+(b-a)*(i+.5)/5-.012, a+(b-a)*(i+.5)/5+.012, z+.1, z+H-.6, d-.34, d-.332, 'black', 'f', dens=.3) for i in range(5)]; m = (a+b)/2; hood(w, curve(m, z+H*.62, .17, 1.5, 3), curve(m, z+H*.62, .24, 1.5, 3), d-.31, d-.34, trim); fill(w, curve(m, z+H*.62, .17, 1.5, 3), z+H*.5, d-.33, 'dark')
        w.box(c+g*h if g > 0 else c-h-.42, c+h+.42 if g > 0 else c-h, z, z+H+.35, d, d+.14, trim, 'flrt', **K)
    w.box(c-h, c+h, z+H, z+H+.35, d, d+.14, trim, 'fb', **K); w.extrude(c-h-.5, c+h+.5, [(d, z+H+.35), (d+.3, z+H+.42), (d+.3, z+H+.6), (d, z+H+.72)], trim, 0, 0, **K); n = 9; e = (2*h+.6)/n; [w.box(c-h-.3+(i+.25)*e, c-h-.3+(i+.75)*e, z+H+.08, z+H+.3, d+.14, d+.17, trim, 'flrtb', dens=.2) for i in range(n)]


def belfry(s, x, y, z):
    """Painted Gothic belfry: four gabled faces with two traceried lights each, buttressed corners, tall pinnacles."""
    B = 'belfry'; h = 2.55; o = box(x-h, x+h, y-h, y+h); ztop, ap = z+6.0, z+8.6
    for a, b in zip(o, o[1:]+o[:1]):
        w = edge(s, a, b); L = 2*h; c = h; cells(w, 0, L, z, ztop, B, [(c-.55, .4, z+.65, z+4.6, 1.6), (c+.55, .4, z+.65, z+4.6, 1.6)], dep=.35)
        for g in (-1, 1):
            m = c+g*.55; w.box(m-.4, m+.4, z+.65, z+5.6, -.36, -.35, 'black', 'f', **K); w.box(m-.03, m+.03, z+.65, z+5.2, -.2, -.12, 'tracery', 'flr', **K); [w.box(m-.4, m+.4, q-.05, q+.05, -.2, -.12, 'tracery', 'ftb', **K) for q in (z+1.9, z+2.35, z+3.6, z+4.05)]; [hood(w, curve(m+j*.2, q, .14, 1.5, 2), curve(m+j*.2, q, .2, 1.5, 2), -.12, -.2, 'tracery', False) for j in (-1, 1) for q in (z+1.62, z+3.32, z+4.6)]
            hood(w, curve(m, z+4.6, .4, 1.6), curve(m, z+4.6, .52, 1.6), .06, 0, B); [ring(w, m+j*.2, q, .06, .15, -.12, -.2, 'tracery', n=6) for j in (-1, 1) for q in (z+2.12, z+3.82)]
        out(w, [w.pt(0, ztop), w.pt(L, ztop), w.pt(c, ap), w.pt(c, ap)], B); p, q = curve(c, z+4.75, 1.2, 1.55, 6), curve(c, z+4.75, 1.45, 1.55, 6); hood(w, p, q, .14, 0, B); ring(w, c, z+6.15, .12, .34, .09, 0, 'dark', n=8); ring(w, c, z+6.15, .34, .46, .12, 0, B, n=12)
        for g in (-1, 1):
            f = [w.pt(c+g*h, ztop-.1, .16), w.pt(c, ap, .16), w.pt(c, ap+.35, .16), w.pt(c+g*h, ztop+.25, .16)]; out(w, f, B); up(s, [w.pt(c+g*h, ztop+.25, .16), w.pt(c, ap+.35, .16), w.pt(c, ap+.35, -h), w.pt(c+g*h, ztop+.25, -h)], 'slates'); [w.box(c+g*(h*t)-.09, c+g*(h*t)+.09, ap+.3-(ap-ztop+.1)*t, ap+.62-(ap-ztop+.1)*t, .02, .2, B, 'flrtb', **K) for t in np.linspace(.12, .8, 7)]
            x0 = c+g*(h-.62); w.box(x0-.2, x0+.2, z, z+5.2, 0, .14, B, 'flr', **K); lathe(s, w.pt(c+g*1.42, z+4.35, .1), [(.02, 0), (.14, .2), (.17, .5), (.05, .6)], B, 6)
        w.box(c-.04, c+.04, ap+.3, ap+1.15, .04, .12, B, 'flrt', **K); w.box(c-.26, c+.26, ap+.72, ap+.82, .04, .12, B, 'flrtb', **K); w.extrude(0, L, [(.1, z-.05), (.22, z), (.12, z+.35), (0, z+.5)], B, 1, 1, **K)
    for px, py in o:
        lathe(s, (px, py, z), [(.52, 0), (.5, .4), (.42, .5), (.42, 5.7), (.52, 5.85), (.3, 6.6), (.3, 8.5), (.4, 8.6), (.38, 8.75), (.06, 10.3)], B, 8); lathe(s, (px, py, z+10.2), [(.06, 0), (.2, .16), (.08, .3), (.2, .45), (.03, .75)], 'dark', 6)


def church(s):
    A, B = LO[0], LO[1]; f = edge(s, A, B, 0); c = LC; n = -NF; z0 = LS
    # the two sides of the front, set back beside the tower
    for a, b, m in ((0, c-TW, 3.85), (c+TW, LL, LL-3.85)):
        cells(f, a, b, 0, 5.5, CW, [(m, 1.12, z0, z0+3.4, 0)], n, .02); oak(f, m, 1.12, z0, 3.4, n); cells(f, a, b, 5.5, LE, CW, [(m, 1.2, 5.75, 9.4, 1.7)], n, .3, CB); lancet(f, m, 1.2, 5.75, 9.4, n); g = 1 if a == 0 else -1; za = LE+(LR-LE)*(c-TW)/c; e = a if g > 0 else b; i = b if g > 0 else a
        out(f, [f.pt(e, LE, n), f.pt(i, LE, n), f.pt(i, za, n), f.pt(e, LE+.02, n)], CW); quoins(f, e, z0, LE-.3, g, n); f.extrude(a, b, [(n, LE-.35), (n+.2, LE-.25), (n+.2, LE-.1), (n+.32, LE), (n+.32, LE+.12), (n, LE+.2)], CB, 1 if g > 0 else 0, 0 if g > 0 else 1, **K)
        out(f, [f.pt(e-g*.45, LE-.1, n+.36), f.pt(i, za-.02, n+.36), f.pt(i, za+.42, n+.36), f.pt(e-g*.45, LE+.3, n+.36)], CB); up(s, [f.pt(e-g*.45, LE+.3, n+.36), f.pt(i, za+.42, n+.36), f.pt(i, za+.42, n), f.pt(e-g*.45, LE+.3, n)], CB); u_ = [f.pt(e-g*.45, LE-.1, n+.36), f.pt(i, za-.02, n+.36), f.pt(i, za-.02, n), f.pt(e-g*.45, LE-.1, n)]; s.quad(u_ if np.cross(u_[1]-u_[0], u_[3]-u_[0])[2] < 0 else u_[::-1], CB, **K)
    for x, r in ((c-TW, False), (c+TW, True)): f.side(x, 0, 21, -2*TW, 0, CW, r, **K)
    # tower: door, tall window with an ogee hood, a carved band, a second window, cornice, belfry
    a, b = c-TW, c+TW; cells(f, a, b, 0, 5.5, CW, [(c, 1.2, z0, z0+3.5, 0)], 0, .02); oak(f, c, 1.2, z0, 3.5, 0); cells(f, a, b, 5.5, 13.55, CW, [(c, 1.3, 5.75, 9.45, 1.7)], 0, .3, CB); lancet(f, c, 1.3, 5.75, 9.45, 0, ogee=True); cells(f, a, b, 13.55, 20.6, CW, [(c, 1.2, 14.75, 17.35, 1.7)], 0, .3, CB); lancet(f, c, 1.2, 14.75, 17.35, 0, ogee=True)
    f.box(a, b, 13.3, 13.75, 0, .1, CB, 'flrtb', **K); [f.box(x-.2, x+.2, 13.38, 13.67, .1, .14, CB, 'flrtb', dens=.2) for x in np.arange(a+.35, b-.2, .54)]; quoins(f, a, z0, 13.2, 1); quoins(f, b, z0, 13.2, -1); quoins(f, a, 13.8, 20.4, 1); quoins(f, b, 13.8, 20.4, -1)
    T = LTOW
    for i, (p, q) in enumerate(zip(T, T[1:]+T[:1])):
        w = edge(s, p, q, 30+i*9)
        if i in (1, 3): quoins(w, 0 if i == 1 else 2*TW, z0, 20.4, 1 if i == 1 else -1); w.box(TW-.95, TW+.95, 17.2, 19.1, 0, .05, CB, 'flrtb', **K); ring(w, TW, 18.15, .16, .62, .12, .05, CB, n=16); rosette(w, TW, 18.15, .5, .06, CB)
        if i == 2: w.face(0, 2*TW, LE, 21, 0, CW, **Q)
        w.extrude(0, 2*TW, [(0, 20.3), (.15, 20.4), (.15, 20.6), (.45, 20.75), (.5, 21.0), (.5, 21.15), (-.7, 21.25)], 'dbrown', 1, 1, **K)
    belfry(s, c, TW, 21.2)
    # stone sides: tall lancets between downpipes
    so = edge(s, LO[7], LO[0], 90); LSO = math.dist(LO[7], LO[0]); R = 'bstoner'; no = edge(s, LO[1], LO[2], 140); LNO = math.dist(LO[1], LO[2]); ws = [LSO-NF-4.0-i*4.75 for i in range(6)]
    for w, l0, l1, cs in ((so, 0, LSO-NF, sorted(ws)), (no, NF, LNO, [NF+4.0+i*4.75 for i in range(8)])):
        cells(w, l0, l1, 0, LE, R, [(x, 1.12, 3.1, 8.6, 1.75) for x in cs], 0, .32, CB); [lancet(w, x, 1.12, 3.1, 8.6, 0, 3, 1.75) for x in cs]; w.extrude(l0, l1, [(0, LE-.3), (.15, LE-.22), (.15, LE-.05), (.5, LE), (.55, LE+.18), (-.1, LE+.24)], CB, 0, 0, **K); [w.box(x-.05, x+.05, 0, LE-.2, .02, .12, 'dark', 'flr', **K) for x in [(p+q)/2 for p, q in zip(cs[::2], cs[1::2])]]
    quoins(so, LSO-NF, z0, LE-.3, -1); quoins(no, NF, z0, LE-.3, 1)
    [rear(s, LO[i], LO[i+1], LE, R, 5+i, fh=4.4) for i in (2, 3, 4, 5, 6)]
    yb = LO[3][1]; e0, e1 = -.55, LL+.55; rg = lambda x, y: (x, y, LE+.2+(LR+.35-LE)*(1-abs(x-c)/(c+.55))); [up(s, [rg(x, NF-.3), rg(c, NF-.3), rg(c, yb), rg(x, yb)], 'slates', dens=.2) for x in (e0, e1)]; b_ = edge(s, (LL, yb), (0, yb)); out(b_, [(LL, yb, LE), (0, yb, LE), (c, yb, LR+.3), (c, yb, LR+.3)], R)
    # stone platform and steps
    f.box(-.4, LL+.4, 0, z0, n-.1, 1.7, 'bstone', 'flrt', **K); [f.box(-.4, LL+.4, 0, z0*(1-i/5), 1.7+(i-1)*.36, 1.7+i*.36, 'bstone', 'flrt', **K) for i in range(1, 5)]
    for x in (c-2.2, c+2.2, LL-6.2): tube(s, [f.pt(x, z0+.9, 1.2), f.pt(x, z0+.9, 1.6), f.pt(x, .9, 3.2), f.pt(x, .85, 3.5)], .025, 'black', 5); [tube(s, [f.pt(x, z, d), f.pt(x, z+.9, d)], .022, 'black', 5) for z, d in ((z0, 1.4), (0, 3.3))]
    f.box(c+2.0, c+3.0, 2.75, 4.2, .05, .1, 'trim', 'flrtb', **K); f.sign('stluke', c+2.5, 3.47, .115, .92, 1.3); f.box(.55, 1.95, z0+1.0, z0+2.9, n+.02, n+.12, 'black', 'flrtb', **K); lathe(s, f.pt(c, 5.0, .45), [(.1, 0), (.14, .1), (.14, .38), (.04, .55)], 'black', 6); skirt(s, [LO[7], LO[0], LO[1], LO[2]], 1.6, R)


# ------------------------------------------------------------------ Terminal Building (65 West Broad)
TP = [(-1430.505, 151.298), (-1434.896, 164.486), (-1481.771, 159.424), (-1475.644, 138.778), (-1466.62, 141.331), (-1467.196, 143.739), (-1441.231, 150.321), (-1440.497, 147.741)]; TO = local(TP, TP[0], TP[1]); TB, TH = 5.75, 29.3; T2, TF = 8.75, 3.09
NB = 'nbrick'


def casement(w, c, h, lo, hi, d=0., dep=.2):
    """Black two-leaf window with a bar across the top third."""
    e = d-dep; m = hi-.52; [sc.glass(w, a, b, z, y, e, 0, (c-h-.7, lo-.8), float(sc.rng.choice([0, 0, .3])), None) for a, b in ((c-h, c), (c, c+h)) for z, y in ((lo, m), (m, hi))]; [w.box(x-.035, x+.035, lo, hi, e, e+.06, 'black', 'flr', dens=.15) for x in (c-h+.035, c, c+h-.035)]; [w.box(c-h, c+h, z-.035, z+.035, e, e+.06, 'black', 'ftb', dens=.15) for z in (lo+.035, m, hi-.035)]


def shop(w, a, b, lo, hi, n, d=-.28, kind=2, bar=None):
    """Black metal glazing in n parts, with an optional cross bar."""
    e = (b-a)/n
    for i in range(n): [fixed(w, a+i*e, a+(i+1)*e, z, y, d, 'black', (a-.5, .1), kind, None, .07) for z, y in (((lo, bar), (bar, hi)) if bar else ((lo, hi),))]


def terminal(s):
    A, B, C = TO[0], TO[1], TO[2]; LF, LN = math.dist(A, B), math.dist(B, C); fz, br = edge(s, A, B, 0), edge(s, B, C, 40); S = 'tlime'
    grp = {0: ([(2.1, .95), (5.05, .7), (8.45, 1.6), (12.1, 1.35)], [(2.1, 1.05), (5.0, 1.1), (8.45, 1.62), (12.1, 1.4)]), 1: (None, None)}; nb = 11; e = (LN-1.0)/nb
    for w, L, k in ((fz, LF, 0), (br, LN, 1)):
        up2, low = grp[k] if k == 0 else ([(.5+(i+.5)*e, 1.62) for i in range(nb)],)*2; cells(w, 0, L, 0, 4.7, S, [(c, h, .55, 3.85, 0) for c, h in low if not (k == 0 and c == 2.1)]+([(2.1, 1.05, .55, 3.85, 0)] if k == 0 else []), dep=.35); cells(w, 0, L, 4.7, 8.1, S, [(c, h, 5.15, 7.45, 0) for c, h in up2], dep=.3)
        for c, h in up2: shop(w, c-h, c+h, 5.15, 7.45, 3 if h > 1.2 else 1 if h > .75 else 1, -.24, 0, 6.75)
        for c, h in low:
            if k == 0 and c == 2.1: continue
            shop(w, c-h, c+h, .55, 3.85, 3 if h > 1.2 else 2, -.28, 2, 3.05); w.box(c-h-.05, c+h+.05, .42, .55, 0, .08, S, 'flrtb', **K)
        edges_ = sorted({0., L}|{round((a[0]+a[1]+b[0]-b[1])/2, 2) for a, b in zip(low, low[1:])})
        for x in edges_:                                               # pilasters with a moulded cap
            q = min(max(x, .3), L-.3); w.box(q-.3, q+.3, .6, 7.7, 0, .12, S, 'flrt', **K); w.box(q-.36, q+.36, 7.55, 7.95, 0, .2, S, 'flrtb', **K); w.box(q-.36, q+.36, 0, .6, 0, .2, S, 'flrt', **K); [w.box(q-.3, q+.3, .6+j*.58-.012, .6+j*.58+.012, .12, .14, 'dark', 'f', dens=.3) for j in range(1, 12)]
        w.extrude(0, L, [(0, 8.0), (.14, 8.06), (.14, 8.3), (.34, 8.42), (.42, 8.6), (.42, 8.7), (-.02, 8.78)], S, 1 if k else 0, 0 if k else 1, **K); dentils(w, 0, L, 8.12, 8.3, .24, S, .24, .14)
        n = 6 if k == 0 else 20; p = (L-1.3)/n; cs = [.65+(i+.5)*p for i in range(n)]
        for f in range(6):
            z = T2+f*TF; lo, hi = z+.72, z+2.5; cells(w, 0, L, z, z+TF, NB, [(c, .62, lo, hi, 0) for c in cs], dep=.22)
            for c in cs: casement(w, c, .62, lo, hi); w.box(c-.72, c+.72, lo-.13, lo, 0, .09, S, 'flrtb', **K); w.box(c-.8, c+.8, hi, hi+.3, 0, .025, NB, 'flrtb', **K); [w.box(c+g*.74-.13, c+g*.74+.13, hi+.02, hi+.28, 0, .05, S, 'flrtb', **K) for g in (-1, 1)]
        zt = T2+6*TF; w.extrude(0, L, [(0, zt-.05), (.12, zt), (.12, zt+.18), (.3, zt+.28), (.3, zt+.42), (0, zt+.5)], S, 1 if k else 0, 0 if k else 1, **K); w.face(0, L, zt, TH-.2, 0, NB, **K); w.box(0, L, TH-.22, TH, -.35, .06, S, 'flrtb', **K)
        for x in ([.35, 1.0, 4.6, 5.5, 8.4, 9.3, LF-1.0, LF-.35] if k == 0 else [.35]+[q for i in range(1, 11) for q in (i*LN/11-.45, i*LN/11+.45)]+[LN-.35]): w.box(x-.13, x+.13, zt+.4, TH+.3, 0, .16, S, 'flrt', **K); w.box(x-.18, x+.18, zt+.3, zt+.55, 0, .26, S, 'flrtb', **K); lathe(s, w.pt(x, TH+.3, .03), [(.12, 0), (.17, .1), (.05, .2), (.13, .34), (.02, .5)], S, 7)
        for u, g in ((0, 1), (L, -1)):                                 # toothed limestone corners
            for j in range(int(6*TF/.62)): l = .72 if j % 2 else .42; a, b = (u, u+l) if g > 0 else (u-l, u); w.box(a, b, T2+j*.62, T2+(j+1)*.62-.01, 0, .035, S, 'flrtb', **Q)
        w.box(0, L, 0, .3, 0, .24, 'granite', 'flrt', **K)
    # Fitzhugh doorway in a stone arch
    c = 2.1; h = 1.05; fz.box(c-h, c+h, .05, 3.85, -.34, -.33, 'black', 'f', **K); [fixed(fz, x, x+h, .06, 2.65, -.28, 'black', (c-h, .1), 2, True, .16) for x in (c-h, c)]; p = [(x, 2.95+(y-2.95)*.85) for x, y in curve(c, 2.95, h, 1, 6)]; over(fz, p, 3.87, S, .02, .3); hood(fz, p, [(c+(x-c)*1.3, 2.95+(y-2.95)*1.35) for x, y in p], .12, 0, S); fz.box(c-.16, c+.16, 3.8, 4.3, 0, .24, S, 'flrtb', **K); fz.extrude(c-1.5, c+1.5, [(0, 4.25), (.3, 4.35), (.3, 4.5), (0, 4.6)], S, 0, 0, **K)
    a = 12.1; q = [fz.pt(a-1.55, 4.55, .05), fz.pt(a+1.55, 4.55, .05), fz.pt(a+1.55, 3.45, 1.2), fz.pt(a-1.55, 3.45, 1.2)]; up(s, q, 'awnblack'); s.quad([q[3], q[2], fz.pt(a+1.55, 3.2, 1.2), fz.pt(a-1.55, 3.2, 1.2)][::-1], 'awnblack', **K); s.quad([q[3], q[2], q[1], q[0]] if np.cross(q[2]-q[3], q[0]-q[3])[2] < 0 else [q[0], q[1], q[2], q[3]], 'awnblack', **K)
    for x, r in ((a-1.55, False), (a+1.55, True)): t = [fz.pt(x, 4.55, .05), fz.pt(x, 3.45, 1.2), fz.pt(x, 3.45, .05), fz.pt(x, 3.45, .05)]; s.quad(t, 'awnblack', **K); s.quad([t[1], t[0], t[2], t[2]], 'awnblack', **K)
    b0 = .5+5.5*e; br.box(b0-1.62, b0+1.62, 3.9, 4.6, 0, .9, 'black', 'flrtb', **K); br.sign('terminal', b0, 4.25, .915, 2.9, .42)
    [rear(s, TO[i], TO[(i+1) % 8], TH-.2, NB, 5+i, fh=TF, pitch=3.2) for i in (2, 3, 4, 5, 6)]; w = edge(s, TO[7], TO[0], 200); w.face(0, math.dist(TO[7], TO[0]), 0, TH-.2, 0, NB, dens=.2); flat_roof(s, TO, TH-.6); prism(s, box(3, 9, 9, 24), TH-.65, 33.4, NB, .4, 'roof'); skirt(s, [TO[0], TO[1], TO[2]], 1.6, S)


# ------------------------------------------------------------------ Ebenezer Watts House and the county tower behind it (47 South Fitzhugh)
WP = [(-1437.124, 116.843), (-1445.374, 146.137), (-1466.738, 140.168), (-1458.121, 114.008), (-1457.155, 110.276), (-1454.766, 110.679)]; WO = local(WP, WP[0], WP[1]); WB, WH = 5.1, 32.4
H0, H1, HF, HD, HE = 2.0, 11.8, 14.5, 3.6, 7.65; WHOUSE = box(H0, H1, -HF, -HD); WLINK = box(8.4, 12.6, -HD, 0.); WCOL = [14.9, 18.5, 22.1, 25.7]; WPOST = [box(u-.42, u+.42, -HF-.42, -HF+.42) for u in WCOL]


def watts(s):
    A, B, C, D, E, F = WO; m = edge(s, A, B, 0); L = math.dist(A, B); M = 'dconc'
    # the tower: smooth concrete panels, small square windows
    for i, (p, q) in enumerate(zip(WO, WO[1:]+WO[:1])):
        w = edge(s, p, q, i*31); l = math.dist(p, q); n = max(1, round(l/2.5)) if l > 5 else 0; e = l/n if n else 0; z = 5.3
        if not n: w.face(0, l, 0, WH, 0, M, dens=.2); continue
        for f in range(7):
            zt = z+3.72 if f < 6 else WH; cs = [(j+.5)*e for j in range(n)]; cells(w, 0, l, z, zt, M, [(x, .52, z+1.15, z+2.75, 0) for x in cs], dep=.12)
            for x in cs: glaze(w, x, .52, z+1.15, z+2.75, 0, 0, .14, 'panel', True); s.X[-1][:] = s.X[-1]
            z = zt
        [w.box(j*2*e-.02, j*2*e+.02, 5.3, WH, 0, .02, 'dconc', 'flr', dens=.4) for j in range(1, n//2)]; w.box(0, l, WH-.08, WH+.06, -.3, .05, 'dark', 'flrtb', **K); w.extrude(0, l, [(.02, 3.7), (.02, 5.3)], 'wtrim', 0, 0, **K); w.box(0, l, 0, .3, -.5, 0, 'granite', 'ft', **K)
        k = max(1, round(l/3.7)); g = l/k
        for j in range(k): w.box(j*g, j*g+.5, 0, 3.7, -.5, 0, M, 'flr', **K); (shop(w, j*g+.5, (j+1)*g, .3, 3.7, 2, -.45, 2, 2.6) if i == 0 else w.face(j*g+.5, (j+1)*g, .3, 3.7, -.4, M, **Q))
        w.flat(0, l, 3.7, -.5, 0, M, False, **K); tube(s, [w.pt(0, WH+1.0, -.3), w.pt(l, WH+1.0, -.3)], .025, 'steel', 5)
    flat_roof(s, WO, WH-.1); prism(s, box(8, 20, 6, 14), WH-.1, 37.2, M, .4, 'roof')
    # the house: yellow painted brick, three windows over two and a vestibule, wide bracketless eaves, a glazed cupola
    Y, T = 'ypaint', 'indiana'; hw = Wall(s, m.pt(H0, 0, HF), m.u); W = H1-H0; ns = Wall(s, m.pt(H1, 0, HF), -m.n, 60); ss = Wall(s, m.pt(H0, 0, HD), m.n, 80); DP = HF-HD; UP = [2.0, 4.6, 7.75]
    cells(hw, 0, W, 0, 4.0, Y, [(UP[0], .52, 1.0, 3.05, 0), (UP[1], .52, .35, 3.05, 0)]); cells(hw, 0, W, 4.0, HE, Y, [(x, .52, 4.55, 6.3, 0) for x in UP]); wins = [(hw, UP[0], 1.0, 3.05), (hw, UP[1], .35, 3.05)]+[(hw, x, 4.55, 6.3) for x in UP]
    for w, cs in ((ns, (2.4, 5.6, 8.7)), (ss, (2.4, 5.6, 8.7))): cells(w, 0, DP, 0, 4.0, Y, [(x, .52, 1.0, 3.05, 0) for x in cs]); cells(w, 0, DP, 4.0, HE, Y, [(x, .52, 4.55, 6.3, 0) for x in cs]); wins += [(w, x, a, b) for x in cs for a, b in ((1.0, 3.05), (4.55, 6.3))]
    for w, x, a, b in wins:
        glaze(w, x, .52, a, b, 0, 0, .24, 'indiana', False); w.box(x-.68, x+.68, b, b+.34, 0, .06, T, 'flrtb', **K); w.box(x-.66, x+.66, a-.14, a, 0, .1, T, 'flrtb', **K); [w.box(x+g*.17-.012, x+g*.17+.012, a+.1, b-.08, -.17, -.12, T, 'flr', dens=.3) for g in (-1, 1)]; [w.box(x-.46, x+.46, z-.012, z+.012, -.17, -.12, T, 'ftb', dens=.3) for z in (a+(b-a)*.27, a+(b-a)*.75)]
    bk = Wall(s, m.pt(H1, 0, HD), -m.u, 90); bk.face(0, W, 0, HE, 0, Y, dens=.2)
    for w, l in ((hw, W), (ns, DP), (bk, W), (ss, DP)):
        w.box(0, l, 0, .3, 0, .06, 'granite', 'flrt', **K); w.extrude(0, l, [(0, 6.72), (.07, 6.76), (.07, 6.9), (0, 6.95)], T, 1, 1, **K); w.extrude(0, l, [(0, 7.4), (.12, 7.48), (.95, 7.62), (.95, 7.8), (1.02, 7.86)], 'watrim', 1, 1, **K); k = round(l/3.1)
        for j in range(k): x = (j+.5)*l/k; w.box(x-.42, x+.42, 7.0, 7.36, .0, .03, 'black', 'f', **K); [ring(w, x+(i-1.5)*.21, 7.18, .05, .1, .05, .03, 'watrim', n=8) for i in range(4)]
    c = lambda u, d: m.pt(u, 0, d)[:2]; ey = [c(H0-1.02, HF+1.02), c(H1+1.02, HF+1.02), c(H1+1.02, HD-1.02), c(H0-1.02, HD-1.02)]; um, dm = (H0+H1)/2, (HF+HD)/2; tp = [c(um+a*1.3, dm+b*1.3) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    for a, b, p, q in zip(ey, ey[1:]+ey[:1], tp, tp[1:]+tp[:1]): up(s, [(*a, 7.86), (*b, 7.86), (*q, 8.95), (*p, 8.95)], 'copper', dens=.15)
    cu = [c(um+a*1.15, dm+b*1.15) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    for a, b in zip(cu, cu[1:]+cu[:1]): w = Wall(s, (*a, 0), (*(b-a), 0)); cells(w, 0, 2.3, 8.7, 11.0, 'watrim', [(1.15, .55, 9.35, 10.65, 0)], dep=.15); glaze(w, 1.15, .55, 9.35, 10.65, 0, 0, .15, 'indiana'); w.extrude(0, 2.3, [(0, 10.95), (.1, 11.0), (.4, 11.12), (.4, 11.25), (-.1, 11.4)], 'watrim', 1, 1, **K); [w.box(x-.12, x+.12, 8.95, 10.95, 0, .06, 'watrim', 'flr', **K) for x in (.12, 2.18)]
    up(s, [(*p, 11.38) for p in cu], 'copper')
    for u, d in ((H0+.55, dm-.5), (H1-.55, dm-.5)): p = [c(u+a*.45, d+b*.75) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; p = [tuple(v) for v in p][::-1]; prism(s, p if sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])) > 0 else p[::-1], 7.8, 10.3, Y, .15, 'dark')
    # panelled vestibule with the number over the door
    a, b, D, V = 5.35, 9.35, 1.25, 'watrim'; v = Wall(s, hw.pt(a, 0, D), hw.u); l = b-a; cells(v, 0, l, 0, 3.75, V, [(.62, .38, 1.05, 3.05, 0), (l-.62, .38, 1.05, 3.05, 0)], dep=.12); [glaze(v, x, .38, 1.05, 3.05, 0, 0, .12, V) for x in (.62, l-.62)]; hw.box(a, b, 0, 3.75, 0, D, V, 'lr', **K); [hw.box(q-.02, q+.02, 1.05, 3.05, .3, .95, 'glassframe', 'lr', **K) for q in (a, b)]
    [v.box(x-.13, x+.13, 0, 3.3, 0, .1, V, 'flr', **K) for x in (.13, 1.15, l-1.15, l-.13)]; v.box(l/2-.62, l/2+.62, .22, 2.5, 0, .04, V, 'flrt', **K); fixed(v, l/2-.5, l/2+.5, .26, 2.42, .1, V, (l/2-1, .2), 2, True, .16); v.box(l/2-.6, l/2+.6, 2.6, 3.2, 0, .06, V, 'flrtb', **K); v.sign('watts49', l/2, 2.9, .075, .6, .42); hw.box(a-.05, b+.05, 0, .22, 0, D+.5, 'granite', 'flrt', **K)
    v.extrude(0, l, [(0, 3.3), (.1, 3.35), (.1, 3.6), (.3, 3.75), (.38, 3.95), (.38, 4.05), (-D, 4.2)], V, 1, 1, **K); [hw.extrude(0, 0, [(0, 0), (0, 0)], V)]; [Wall(s, hw.pt(q, 0, o), n_).extrude(0, D, [(0, 3.3), (.1, 3.35), (.1, 3.6), (.3, 3.75), (.38, 3.95), (.38, 4.05)], V, g0, g1, **K) for q, o, n_, g0, g1 in ((a, 0, hw.n, 0, 1), (b, D, -hw.n, 1, 0))]
    P = [tuple(m.pt(u, 0, d)[:2]) for u, d in ((8.4, 0), (8.4, HD), (12.6, HD), (12.6, 0))]; P = P if sum(a_[0]*b_[1]-b_[0]*a_[1] for a_, b_ in zip(P, P[1:]+P[:1])) > 0 else P[::-1]; prism(s, P, 0, 4.4, Y, .15, 'dark')
    # plaza: four salvaged columns, globe lamps on brick walls, the iron fence
    for u in WCOL:
        o = m.pt(u, 0, HF); m.box(u-.55, u+.55, 0, .22, HF-.55, HF+.55, 'granite', 'flrt', **K); N = 40; r = lambda z, i: (.44-.08*z/6.6)-(.035 if i % 2 else 0); zz = [.22, 2.4, 4.6, 6.6]
        for z, y in zip(zz, zz[1:]):
            for i in range(N): t0, t1 = 2*math.pi*i/N, 2*math.pi*(i+1)/N; g = lambda t, z, i: (o[0]+r(z, i)*math.cos(t), o[1]+r(z, i)*math.sin(t), z); s.quad([g(t0, z, i), g(t1, z, i+1), g(t1, y, i+1), g(t0, y, i)], 'stmarble', dens=.2)
        lathe(s, (o[0], o[1], 6.6), [(.36, 0), (.4, .05), (.4, .14), (.01, .15)], 'stmarble', 16)
    for u in (13.2, 27.6):
        m.box(u-.25, u+.25, 0, .62, 3.5, HF-1.2, 'cobrick', 'flrt', **K); m.box(u-.32, u+.32, .62, .74, 3.4, HF-1.1, 'granite', 'flrtb', **K)
        for d in (5.2, 8.4, 11.6): lathe(s, m.pt(u, .74, d), [(.16, 0), (.12, .12), (.05, .25), (.05, 1.1), (.13, 1.25)], 'black', 8); lathe(s, m.pt(u, 1.98, d), [(.06, 0), (.2, .08), (.25, .24), (.2, .42), (.02, .5)], 'yellow', 10)
    for a, b in ((-2.2, 4.2), (6.6, 12.6), (27.4, 30.2)):
        f = HF+1.9; m.box(a, b, 0, .16, f-.14, f+.14, 'granite', 'flrt', **K); [m.box(a, b, z, z+.04, f-.02, f+.02, 'black', 'ftb', **K) for z in (.28, .98)]; n = int((b-a)/.34); e = (b-a)/n; bf = Wall(s, m.pt(b, 0, f), -m.u)
        for i in range(n): x = a+(i+.5)*e; [ring(w_, u_, z, .1, .125, .012, 0, 'black', n=8) for w_, u_ in ((Wall(s, m.pt(0, 0, f), m.u), x), (bf, b-x)) for z in (.48, .78)]; m.box(x-e/2-.012, x-e/2+.012, .3, 1.0, f-.012, f+.012, 'black', 'flr', dens=.4)
        for x in (a, b): m.box(x-.05, x+.05, 0, 1.3, f-.05, f+.05, 'black', 'flr', **K); lathe(s, m.pt(x, 1.3, f), [(.05, 0), (.09, .08), (.03, .16), (.07, .26), (.01, .4)], 'black', 6)
    skirt(s, [A, B], 1.6, M); [Wall(s, w.pt(0, 0), w.u).face(0, l, -1.6, 0, .05, Y, dens=.3) for w, l in ((hw, W), (ns, DP), (ss, DP))]


# ------------------------------------------------------------------ City Place, once Duffy-Powers (50 West Main)
DP_ = [(-1521.33, 307.567), (-1477.5, 319.905), (-1474.911, 325.916), (-1505.603, 377.767), (-1547.879, 352.119)]; DO = local(DP_, DP_[0], DP_[1]); DB, DH = 2.5, 36.7
Z1, Z2, Z3, DF = 13.3, 18.2, 18.55, 3.93                               # top of the two-storey base, top of the banded floor, first pilaster floor, storey


def triple(w, c, lo, hi, k=1., d=0., dep=.35, iron=True):
    """Three-part window: narrow, wide, narrow, between thin white posts."""
    G, S = 'gterra', 'gterra'; X = [(-2.0*k, -1.12*k), (-.9*k, .9*k), (1.12*k, 2.0*k)]; a, b = c-2.0*k, c+2.0*k; w.side(a, lo, hi, d-dep, d, S, True, **K); w.side(b, lo, hi, d-dep, d, S, False, **K); w.flat(a, b, hi, d-dep, d, S, False, **K); w.flat(a, b, lo, d-dep, d, S, True, dz=.03, **K)
    for p, q in X: w.s.lite = True; sc.sash(w, c+p, c+q, lo+.02, hi, d-dep+.12, (a-.8, lo-.9), True, float(sc.rng.choice([.4, .5, .55, .6])), None, .06, 'black'); w.s.lite = False
    for x in (-1.01*k, 1.01*k): w.box(c+x-.11*k, c+x+.11*k, lo, hi, d-dep, d-.04, S, 'flr', **K)
    if iron:                                                           # little wrought-iron balcony in front of the middle part
        w.box(c-.92*k, c+.92*k, lo+.02, lo+.06, d-.02, d+.3, 'black', 'flrtb', **K); w.box(c-.92*k, c+.92*k, lo+.6, lo+.65, d+.26, d+.3, 'black', 'flrtb', **K); [w.box(c+x-.012, c+x+.012, lo+.06, lo+.6, d+.265, d+.29, 'black', 'flr', dens=.4) for x in np.linspace(-.9*k, .9*k, 9)]; [ring(w, c+x, lo+.33, .1, .14, d+.29, d+.27, 'black', n=8) for x in (-.55*k, 0, .55*k)]


def dp_front(w, L, n, m0, m1):
    G = 'gterra'; mar = 1.15; e = (L-2*mar)/n; cs = [mar+(i+.5)*e for i in range(n)]; k = min(1., (e-1.45)/4.0); sh = (e-1.75)/2
    cells(w, 0, L, 0, 7.6, G, [(c, sh, .75, 6.5, 0) for c in cs], dep=.5); cells(w, 0, L, 7.6, Z1-.9, G, [(c, sh, 8.0, 11.5, 0) for c in cs], dep=.45)
    for c in cs:                                                       # bronze shop glass below, clear glass above
        for z0, z1, kind, parts in ((.75, 6.5, 4, 2), (8.0, 11.5, 0, 1)): q = 2*sh/parts; [fixed(w, c-sh+i*q, c-sh+(i+1)*q, z0, z1, -.38, 'dbronze', (c-sh-.5, z0-.6), kind, False if kind == 4 else None, .08) for i in range(parts)]
        w.box(c-sh, c+sh, 4.6, 4.75, -.4, -.3, 'dbronze', 'ftb', **K); w.box(c-sh, c+sh, 6.7, 7.75, -.06, .03, G, 'flrtb', **K)
    for i in range(n+1):                                               # rusticated piers with a scrolled cap and a wall lantern
        x = mar+i*e; a, b = max(0, x-.82), min(L, x+.82); [w.box(a, b, z, z+.62, 0, .16, G, 'flrtb', **K) for z in np.arange(1.0, 10.6, .68)]; w.box(a, b, 0, .95, 0, .24, 'castone', 'flrt', **K); w.box(a, b, 11.2, 11.55, 0, .3, G, 'flrtb', **K); w.box(a, b, 11.6, 12.0, 0, .2, G, 'flrtb', **K)
        for q in (a+.2, b-.2): ring(w, q, 11.35, .05, .22, .36, .28, G, n=10)
        lathe(w.s, w.pt(x, 5.2, .5), [(.05, 0), (.15, .12), (.19, .62), (.24, .66), (.05, .92)], 'black', 6); lathe(w.s, w.pt(x, 5.36, .5), [(.13, 0), (.165, .4)], 'wpaint', 6); w.box(x-.04, x+.04, 5.2, 5.3, .16, .5, 'black', 'flrtb', **K)
    w.extrude(0, L, [(0, 12.1), (.1, 12.15), (.1, 12.45), (.18, 12.5), (.18, 12.85), (.6, 12.98), (.7, 13.15), (.7, 13.3), (.8, 13.42), (0, 13.6)], G, m0, m1, **K); dentils(w, 0, L, 12.55, 12.82, .42, G, .34, .18)
    cells(w, 0, L, Z1-.9, Z2-.5, G, [(c, 2.0*k, 14.1, 16.9, 0) for c in cs], dep=.02)
    for c in cs: triple(w, c, 14.1, 16.9, k, iron=False)
    for i in range(n+1): x = mar+i*e; a, b = max(0, x-.68), min(L, x+.68); [w.box(a, b, z, z+.5, 0, .1, G, 'flrtb', **K) for z in np.arange(13.7, 16.9, .56)]
    w.extrude(0, L, [(0, 17.3), (.12, 17.36), (.12, 17.75), (.4, 17.9), (.45, 18.1), (.45, 18.2), (0, 18.35)], G, m0, m1, **K); f_ = np.arange(.3, L-.2, .52); [w.box(x-.17, x+.17, 17.44, 17.68, .12, .15, G, 'flrtb', dens=.2) for x in f_]; w.face(0, L, Z2-.5, Z3, 0, G, **K)
    for f in range(4):
        z = Z3+f*DF; lo, hi = z+.45, z+2.85; cells(w, 0, L, z, z+DF, G, [(c, 2.0*k, lo, hi, 0) for c in cs], dep=.02)
        for c in cs:
            triple(w, c, lo, hi, k); w.box(c-2.0*k, c+2.0*k, hi+.1, hi+.24, 0, .1, G, 'flrtb', **K)
            if f < 3: ring(w, c, z+DF-.38, .14, .3, .1, 0, G, n=12); [w.box(c+g*1.05*k-.5*k, c+g*1.05*k+.5*k, z+DF-.62, z+DF-.14, 0, .045, G, 'flrtb', **K) for g in (-1, 1)]; [w.box(c+g*.62-.11, c+g*.62+.11, z+DF-.52, z+DF-.24, .04, .1, G, 'flrtb', dens=.2) for g in (-1, 1)]
    zc = Z3+4*DF
    for i in range(n+1): x = mar+i*e; a, b = max(0, x-.64), min(L, x+.64); w.box(a, b, Z3, zc-.4, 0, .26, G, 'flrt', **K); w.box(a, b, zc-.45, zc-.1, 0, .36, G, 'flrtb', **K)
    w.face(0, L, zc-.01, DH-.5, 0, G, **K); w.extrude(0, L, [(0, zc-.1), (.14, zc), (.14, zc+.55), (.24, zc+.6), (.24, zc+.95), (.95, zc+1.1), (1.0, zc+1.4), (1.15, zc+1.6), (1.15, zc+1.72), (-.3, zc+1.95)], G, m0, m1, **K); dentils(w, 0, L, zc+.64, zc+.92, .5, G, .36, .24); dentils(w, 0, L, zc+.12, zc+.4, .2, G, .24, .14); w.box(0, L, DH-.12, DH, -.4, .1, 'dark', 'flrtb', **K)


def cityplace(s):
    A, B, C, D, E = DO; LM, LK, LF = math.dist(A, B), math.dist(B, C), math.dist(C, D); G = 'gterra'; mn, co, fz = edge(s, A, B, 0), edge(s, B, C, 60), edge(s, C, D, 90); an = lambda p, q: math.atan2(q[1]-p[1], q[0]-p[0]); t1, t2 = math.tan((an(B, C)-an(A, B))/2), math.tan((an(C, D)-an(B, C))/2)
    dp_front(mn, LM, 7, 0, t1); dp_front(fz, LF, 10, t2, 0)
    # the cut corner: a great arch between two round columns, one bay of windows above
    c = LK/2; r = 1.95; zs = 9.25; w = co; w.face(0, c-r, 0, 12.4, 0, G, **K); w.face(c+r, LK, 0, 12.4, 0, G, **K); p = curve(c, zs, r, 1, 9); over(w, p, 12.4, G, 0, .8); w.side(c-r, 0, zs, -.8, 0, G, True, **K); w.side(c+r, 0, zs, -.8, 0, G, False, **K); hood(w, p, curve(c, zs, r+.5, 1, 9), .1, 0, G); w.box(c-.2, c+.2, zs+r-.05, zs+r+.75, 0, .3, G, 'flrtb', **K)
    w.box(c-r, c+r, 7.6, 9.1, -.6, -.1, G, 'ftb', **K); w.box(c-r, c+r, 9.1, 9.3, -.6, .02, G, 'ftb', **K); sc.glass(w, c-r, c+r, 9.3, zs+r, -.62, 0, (c-r, 8.5), None, True); [w.box(x-.03, x+.03, 9.3, zs+r, -.62, -.56, 'dbronze', 'flr', **K) for x in (c-.7, c+.7)]
    q = 2*r/4; [fixed(w, c-r+i*q, c-r+(i+1)*q, 4.75, 7.6, -.6, 'dbronze', (c-r-.5, .1), 4, False, .06) for i in range(4)]; [fixed(w, c-r+i*q, c-r+(i+1)*q, .05, 3.0, -.7, 'dbronze', (c-r, .1), 2, True, .1) for i in range(4)]; w.box(c-r, c+r, 3.0, 3.6, -.7, -.6, 'dbronze', 'f', **K); w.box(c-r, c+r, 3.6, 4.75, -.7, .35, 'black', 'flrtb', **K); w.sign('cityplace', c+.1, 4.17, .37, 2.9, .85); w.flat(c-r, c+r, .05, -.8, .1, 'granite', True, **K)
    for x in (c-2.6, c+2.6):
        lathe(s, w.pt(x, 0, .3), [(.78, 0), (.78, .75), (.7, .85), (.68, 1.0)], 'castone', 20); [lathe(s, w.pt(x, 1.0+i*.72, .3), [(.6, 0), (.63, .03), (.625, .67), (.6, .7)], G, 20) for i in range(14)]; lathe(s, w.pt(x, 11.05, .3), [(.6, 0), (.66, .1), (.66, .3), (.72, .45)], G, 20); w.box(x-.75, x+.75, 11.7, 12.1, -.3, 1.05, G, 'flrtb', **K); [ring(w, x+g*.62, 11.45, .07, .3, 1.02, .5, G, n=12) for g in (-1, 1)]
        lathe(s, w.pt(x-math.copysign(.0, x-c), 5.2, 1.25), [(.06, 0), (.2, .14), (.26, .8), (.32, .85), (.06, 1.2)], 'black', 6); lathe(s, w.pt(x, 5.4, 1.25), [(.18, 0), (.225, .52)], 'wpaint', 6)
    w.extrude(0, LK, [(0, 12.1), (.1, 12.15), (.1, 12.45), (.18, 12.5), (.18, 12.85), (.6, 12.98), (.7, 13.15), (.7, 13.3), (.8, 13.42), (0, 13.6)], G, t1, t2, **K); dentils(w, 0, LK, 12.55, 12.82, .42, G, .34, .18); w.extrude(0, LK, [(0, 17.3), (.12, 17.36), (.12, 17.75), (.4, 17.9), (.45, 18.1), (.45, 18.2), (0, 18.35)], G, t1, t2, **K); cells(w, 0, LK, 12.4, Z2-.5, G, [(c, 2.0, 14.1, 16.9, 0)], dep=.02); triple(w, c, 14.1, 16.9, 1., iron=False); w.face(0, LK, Z2-.5, Z3, 0, G, **K)
    [w.box(a, b, z, z+.5, 0, .1, G, 'flrtb', **K) for z in np.arange(13.7, 16.9, .56) for a, b in ((0, .85), (LK-.85, LK))]; zc = Z3+4*DF
    for f in range(4): z = Z3+f*DF; cells(w, 0, LK, z, z+DF, G, [(c, 2.0, z+.45, z+2.85, 0)], dep=.02); triple(w, c, z+.45, z+2.85); w.box(c-2.1, c+2.1, z+2.95, z+3.1, 0, .12, G, 'flrtb', **K); f < 3 and (ring(w, c, z+DF-.38, .14, .3, .1, 0, G, n=12), [w.box(c+g*1.1-.5, c+g*1.1+.5, z+DF-.62, z+DF-.14, 0, .045, G, 'flrtb', **K) for g in (-1, 1)])
    for x in (.45, LK-.45): w.box(x-.45, x+.45, Z3, zc-.4, 0, .2, G, 'flrt', **K); ring(w, x, zc-1.3, .16, .34, .32, .2, G, n=12); w.box(x-.2, x+.2, zc-2.3, zc-1.6, .2, .28, G, 'flrtb', **K)
    w.face(0, LK, zc-.01, DH-.5, 0, G, **K); w.extrude(0, LK, [(0, zc-.1), (.14, zc), (.14, zc+.55), (.24, zc+.6), (.24, zc+.95), (.95, zc+1.1), (1.0, zc+1.4), (1.15, zc+1.6), (1.15, zc+1.72), (-.3, zc+1.95)], G, t1, t2, **K); dentils(w, 0, LK, zc+.64, zc+.92, .5, G, .36, .24); w.box(0, LK, DH-.12, DH, -.4, .1, 'dark', 'flrtb', **K)
    rear(s, D, E, DH-.2, 'ybrick', 7, fh=4.1); rear(s, E, A, DH-.2, 'ybrick', 9, fh=4.1); flat_roof(s, DO, DH-.5); prism(s, box(14, 24, 18, 30), DH-.55, 42.6, 'ybrick', .4, 'roof'); skirt(s, [A, B, C, D], 1.6, 'castone')


if __name__ == '__main__':
    for f in (church, terminal, watts, cityplace):
        q = sc.Scene(); f(q); P, N, T, UV, M, X_, D = sc.arrays(q); print(f.__name__, len(P), P.reshape(-1, 3).min(0).round(1), P.reshape(-1, 3).max(0).round(1), np.isfinite(P).all(), {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M, minlength=len(sc.MATS))) if c})
