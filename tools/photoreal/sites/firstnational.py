"""First National Bank of Rochester, 35 State Street: the Monroe County Savings Bank of 1924, by Mowbray & Uffinger.

The front was measured off one straight-on photograph (Wikimedia Commons) and scaled to the mapped width; the roof with its long skylight cover follows a photograph
from above. Outline: OpenStreetMap; heights: LiDAR. The north and south walls touch the neighbours. The low part behind the hall and the rear block are estimates.
The eagle in the gable is only suggested (a wreath and wings), and the words on the small tablet over the door cannot be read, so it stays blank.
"""
import math
import numpy as np
import scene as sc
from scene import Wall, lathe
from downtown import K
from towers import edge
from deco import prism
from fitzhugh import flat_roof
from granite import lathe_dir
from village import frame_of, walk, cut, up

P0, P1 = (-1382.682, 397.141), (-1394.55, 415.331); BASE = 1.74; DEG, AT = frame_of(P0, P1); G = walk(AT, BASE)
M, MS, GR, BZ, GO, BK, OLD = ('firstnational_'+n for n in ('marble', 'smooth', 'granite', 'bronze', 'gold', 'black', 'oldbrick'))
L = 21.72; C = L/2; F = G(10, -.6)+.02; D = 2.6; REAR = 21.4; O = [(0, 0), (L, 0), (L, 44.2), (-.3, 44.5)]
z = lambda v: F+v
FL, CB, CT, CO, APEX, TOP = z(1.1), z(11.86), z(13.57), z(16.45), z(20.95), z(21.3)      # portico floor, capitals from and to, top of the cornice, gable, attic
COL = [C-5.37, C-2.01, C+2.01, C+5.37]; ANTA = [C-8.72, C+8.72]; IN0, IN1 = C-7.95, C+7.95


def fluted(s, c, z0, z1, r, n=20):
    """Marble shaft on its base: n hollow flutes, slimmer towards the top."""
    lathe(s, (*c, z0), [(r*1.38, 0), (r*1.38, .16), (r*1.3, .18), (r*1.36, .27), (r*1.3, .36), (r*1.1, .41), (r*1.17, .5), (r*1.12, .57), (r*1.02, .6), (r*1.02, .7)], MS, 24, dens=.1)
    H = [(z0+.7, 1.), (z0+.35*(z1-z0), .985), (z0+.7*(z1-z0), .93), (z1, .86)]; P = lambda t, k, v: (c[0]+r*k*math.cos(t), c[1]+r*k*math.sin(t), v); st = 2*math.pi/n
    for i in range(n):
        A = [(i*st, 1.), (i*st+.22*st, 1.), (i*st+.42*st, .925), (i*st+.80*st, .925), ((i+1)*st, 1.)]
        for (t0, k0), (t1, k1) in zip(A, A[1:]):
            for (a, p), (b, q) in zip(H, H[1:]): s.quad([P(t0, k0*p, a), P(t1, k1*p, a), P(t1, k1*q, b), P(t0, k0*q, b)], MS, uv=[(t0*r, a), (t1*r, a), (t1*r, b), (t0*r, b)], dens=.16)


def leaf(s, o, e, g, r, h, a, b, wd, curl): s.grid(lambda u, t: tuple(o+e*(r+curl*t**2.3+.05*math.cos((u-.5)*3))+g*(u-.5)*wd*(1-.5*t*t)+np.array([0, 0, h*(a+(b-a)*t)])), 2, 4, MS, dens=.12)


def capital(s, c, z0, z1, r):
    """Round Corinthian capital: bell, two rows of leaves, corner scrolls, square slab."""
    h = z1-z0; o = np.array([*c, z0]); lathe(s, (*c, z0), [(r*.95, 0), (r*.95, .08), (r*.84, .1), (r*.92, h*.5), (r*1.35, h*.88)], MS, 20, dens=.1)
    for q, (a, b, curl) in enumerate(((.05, .44, .2), (.3, .74, .3))):
        for i in range(8): t = math.pi/4*(i+.5*q); e = np.array([math.cos(t), math.sin(t), 0]); leaf(s, o, e, np.array([-e[1], e[0], 0]), r*.93, h, a, b, r*.74, curl)
    for i in range(4): t = math.pi/4+math.pi/2*i; e = np.array([math.cos(t), math.sin(t), 0]); lathe_dir(s, o+[0, 0, h*.78]+e*r*1.42, [-e[1], e[0], 0], .19, .1, 10, MS)
    q = r*1.36; prism(s, [(c[0]-q, c[1]-q), (c[0]+q, c[1]-q), (c[0]+q, c[1]+q), (c[0]-q, c[1]+q)], z1-h*.12, z1, MS, .1, MS); s.quad([(c[0]-q, c[1]+q, z1-h*.12), (c[0]+q, c[1]+q, z1-h*.12), (c[0]+q, c[1]-q, z1-h*.12), (c[0]-q, c[1]-q, z1-h*.12)], MS, dens=.12)


def flatcap(w, u, hw, d, z0, z1):
    h = z1-z0; w.box(u-hw, u+hw, z0, z1, 0, d, MS, 'flr', **K); w.box(u-hw-.03, u+hw+.03, z0, z0+.08, 0, d+.04, MS, 'flrtb', **K); w.box(u-hw-.2, u+hw+.2, z1-h*.12, z1, 0, d+.22, MS, 'flrb', **K)
    for a, b, n, curl in ((.05, .44, 4, .16), (.3, .74, 3, .24)):
        for i in range(n): x = u-hw+(i+.5)*2*hw/n; leaf(w.s, w.pt(x, z0, d-.02), w.n, w.u, 0, h, a, b, 2*hw/n*.92, curl)
    for g in (-1, 1): lathe_dir(w.s, w.pt(u+g*(hw+.04), z0+h*.78, d+.12), w.n+w.u*g*.8, .19, .08, 10, MS)


def rake(w, a, za, b, zb, prof, mat):
    """Moulding on a slope, plumb profile [(out, up)...]."""
    n = 3
    for (d0, h0), (d1, h1) in zip(prof, prof[1:]):
        for i in range(n):
            f, g = i/n, (i+1)/n; u0, u1 = a+(b-a)*f, a+(b-a)*g; y0, y1 = za+(zb-za)*f, za+(zb-za)*g
            w.s.quad([w.pt(u0, y0+h0, d0), w.pt(u1, y1+h0, d0), w.pt(u1, y1+h1, d1), w.pt(u0, y0+h1, d1)], mat, uv=[(u0, h0), (u1, h0), (u1, h1+.1), (u0, h1+.1)], **K)


def grille(w, u, hw, lo, hi, d):
    """Bronze window with a gilded lattice."""
    sc.glass(w, u-hw, u+hw, lo, hi, d-.16, 0, (u-1.5, lo-.6), None, False); w.side(u-hw, lo, hi, d-.35, d, MS, True, **K); w.side(u+hw, lo, hi, d-.35, d, MS, False, **K); w.flat(u-hw, u+hw, lo, d-.35, d, MS, True, **K); w.flat(u-hw, u+hw, hi, d-.35, d, MS, False, **K)
    for i in range(4): x = u-hw+.03+(2*hw-.06)*i/3; w.box(x-.022, x+.022, lo, hi, d-.1, d-.06, GO, 'flr', dens=.15)
    for i in range(7): y = lo+.03+(hi-lo-.06)*i/6; w.box(u-hw, u+hw, y-.02, y+.02, d-.1, d-.055, GO, 'ftb', dens=.15)
    for i in range(3):
        for j in range(6): x = u-hw+.03+(2*hw-.06)*(i+.5)/3; y = lo+.03+(hi-lo-.06)*(j+.5)/6; w.face(x-.07, x+.07, y-.07, y+.07, d-.065, GO, dens=.2)


def tall(w, a, b, lo, hi, d, cols, rows, door=None):
    """Great metal window: dark frame, many small panes."""
    w.side(a, lo, hi, d-.45, d, MS, True, **K); w.side(b, lo, hi, d-.45, d, MS, False, **K); w.flat(a, b, hi, d-.45, d, MS, False, **K); w.flat(a, b, lo, d-.45, d, MS, True, **K); e = d-.3
    nx, nz = 1, 3
    for j in range(nz): y0, y1 = lo+(hi-lo)*j/nz, lo+(hi-lo)*(j+1)/nz; sc.glass(w, a, b, y0, y1, e-.05, 0, (a-2, lo-3), None, False)
    for x in (a, b-.1): w.box(x, x+.1, lo, hi, e-.06, e+.04, BK, 'flr', dens=.15)
    for y in (lo, hi-.1): w.box(a, b, y, y+.1, e-.06, e+.04, BK, 'ftb', dens=.15)
    for i in range(1, cols): x = a+(b-a)*i/cols; t = .05 if i in (cols//4 if cols > 5 else 1, cols-(cols//4 if cols > 5 else 1)) else .02; w.box(x-t, x+t, lo, hi, e-.05, e+(.03 if t > .03 else 0), BK, 'flr', dens=.2)
    for i in range(1, rows): y = lo+(hi-lo)*i/rows; t = .06 if i % 4 == 0 else .02; w.box(a, b, y-t, y+t, e-.05, e+(.03 if t > .03 else 0), BK, 'ftb', dens=.2)


def portico(s, w):
    b = -D                                                                          # the wall behind the columns
    sty = [(IN0-.6, C-1.32), (C+1.32, IN1+.6)]
    w.box(0, C-1.32, 0, FL, 0, .1, GR, 'fr', **K); w.box(C+1.32, L, 0, FL, 0, .1, GR, 'fl', **K); w.flat(0, C-1.32, FL, -.3, .1, GR, True, **K); w.flat(C+1.32, L, FL, -.3, .1, GR, True, **K)
    for a, e in sty: w.flat(max(a, IN0), min(e, IN1), FL, b, -.3, GR, True, **K)
    w.side(C-1.32, 0, FL, -1.6, .1, GR, True, **K); w.side(C+1.32, 0, FL, -1.6, .1, GR, False, **K); n = 7
    for i in range(n): r = (FL-F)/n; w.face(C-1.32, C+1.32, F+i*r if i else 0, F+(i+1)*r, .02-i*.26, GR, **K); w.flat(C-1.32, C+1.32, F+(i+1)*r, .02-(i+1)*.26 if i < n-1 else b, .02-i*.26, GR, True, **K)
    for a, e in ((C-2.55, C-1.4), (C+1.4, C+2.55)): w.box(a, e, FL-.24, FL-.02, .1, .112, 'yellow', 'f', dens=.2)
    W = [(C-4.33, C-2.62, z(5.25), z(12.3)), (C-1.27, C+1.27, z(5.0), z(12.3)), (C+2.62, C+4.33, z(5.25), z(12.3))]; g = [C-6.55, C-3.45, C+3.45, C+6.55]; gz = (z(1.65), z(3.45)); dz = z(3.95)
    cut(w, IN0, IN1, FL, CT, [(x-.45, x+.45, *gz) for x in g]+W+[(C-.92, C+.92, FL, dz)], M, .3, b, MS)
    for x in g[1:]: grille(w, x, .45, *gz, b)
    x = g[0]; sc.glass(w, x-.45, x+.45, *gz, b-.16, 0, (x-1.5, 0), None, False)
    for q in ((x-.45, x-.38, *gz), (x+.38, x+.45, *gz), (x-.45, x+.45, gz[0], gz[0]+.08), (x-.45, x+.45, gz[1]-.08, gz[1]), (x-.03, x+.03, *gz)): w.box(*q, b-.2, b-.1, BK, 'flrtb', dens=.2)
    tall(w, *W[0], b, 6, 14); tall(w, *W[2], b, 6, 14); tall(w, *W[1], b, 8, 14)
    for a, e, *_ in (W[0], W[2]):                                                    # balustrades under the side windows
        w.box(a-.1, e+.1, z(4.35), z(4.5), b, b+.2, MS, 'flrtb', **K); w.box(a-.1, e+.1, z(5.1), z(5.27), b, b+.22, MS, 'flrtb', **K); m = 7
        for i in range(m): u = a+(e-a)*(i+.5)/m; q = w.pt(u, 0, b+.1); lathe(s, (q[0], q[1], z(4.5)), [(.07, 0), (.045, .06), (.085, .22), (.045, .46), (.07, .6)], MS, 7, dens=.2)
    for a, e in ((IN0, C-1.75), (C+1.75, IN1)):                                      # carved belt
        w.box(a, e, z(4.1), z(4.32), b, b+.1, MS, 'flrtb', **K); k = round((e-a)/.24)
        for i in range(k): u = a+(e-a)*(i+.5)/k; w.box(u-.07, u+.07, z(4.14), z(4.28), b+.1, b+.13, MS, 'flrtb', dens=.2)
    for a, e in ((IN0+.05, C-4.75), (C+4.75, IN1-.05)):                              # key-pattern panels at the top of the side walls
        for q in ((a, e, z(12.75), z(12.82)), (a, e, z(11.95), z(12.02)), (a, a+.07, z(12.02), z(12.75)), (e-.07, e, z(12.02), z(12.75)), (a+.3, e-.3, z(12.52), z(12.58)), (a+.3, e-.3, z(12.2), z(12.26))): w.box(*q, b, b+.045, MS, 'flrtb', dens=.2)
    # doorway: carved frame, gilded transom, bronze doors, small gable
    w.box(C-1.32, C-.92, FL, z(4.45), b, b+.3, MS, 'flr', **K); w.box(C+.92, C+1.32, FL, z(4.45), b, b+.3, MS, 'flr', **K); w.box(C-.92, C+.92, dz, z(4.45), b-.4, b+.3, MS, 'fb', **K)
    for g_ in (-1, 1): w.box(C+g_*1.12-.05, C+g_*1.12+.05, FL+.3, z(4.1), b+.3, b+.33, MS, 'flrtb', dens=.2)
    w.box(C-1.5, C+1.5, z(4.45), z(4.92), b, b+.36, MS, 'flrtb', **K); w.box(C-.62, C+.62, z(4.52), z(4.85), b+.36, b+.38, MS, 'flrtb', dens=.2); w.extrude(C-1.55, C+1.55, [(b+.36, z(4.92)), (b+.6, z(5.04)), (b+.62, z(5.12)), (b+.1, z(5.14))], MS, .0, .0, **K)
    for g_ in (-1, 1):
        w.side(C+g_*1.55, z(4.92), z(5.14), b, b+.6, MS, g_ > 0, **K); a, e = (C-1.62, C) if g_ < 0 else (C, C+1.62); ya, ye = (z(5.12), z(5.86)) if g_ < 0 else (z(5.86), z(5.12))
        rake(w, a, ya, e, ye, [(b+.3, 0), (b+.55, .06), (b+.62, .2), (b+.0, .24)], MS); s.quad([w.pt(C-1.5, z(5.12), b+.3), w.pt(C, z(5.12), b+.3), w.pt(C, z(5.88), b+.3), w.pt(C, z(5.88), b+.3)] if g_ < 0 else [w.pt(C, z(5.12), b+.3), w.pt(C+1.5, z(5.12), b+.3), w.pt(C, z(5.88), b+.3), w.pt(C, z(5.88), b+.3)], MS, **K)
        s.quad([w.pt(C, z(5.86), b+.0), w.pt(C+g_*1.62, z(5.12), b+.0), w.pt(C+g_*1.62, z(5.12), b-.02), w.pt(C, z(5.86), b-.02)], MS, **K)
    e = b-.35; tz = z(3.2); w.box(C-.92, C+.92, tz-.14, tz, e-.1, e+.05, BZ, 'ftb', **K); w.box(C-.92, C+.92, tz, dz, e-.1, e, GO, 'f', **K)
    for i in range(9):
        for j in range(4): u = C-.8+1.6*i/8; y = tz+.12+(dz-tz-.24)*j/3; w.face(u-.07, u+.07, y-.06, y+.06, e+.006, BK, dens=.3)
    for a, q in ((C-.92, C-.02), (C+.02, C+.92)): sc.sash(w, a, q, FL, tz-.14, e, (a-1, FL-.1), False, 0., False, .15, BZ, 0); w.box((a+q)/2+(.28 if a < C-.5 else -.31), (a+q)/2+(.31 if a < C-.5 else -.28), FL+.9, FL+1.35, e, e+.06, GO, 'flrtb', dens=.2)
    w.face(C-.03, C+.03, FL, tz-.14, e-.02, BK, **K); w.sign('number', C, tz-.07, e+.06, .5, .13); w.flat(C-.92, C+.92, FL+.001, b-.4, b, GR, True, **K)
    w.side(IN0, FL, CT, b, 0, M, True, **K); w.side(IN1, FL, CT, b, 0, M, False, **K)
    w.flat(IN0, IN1, CT, b, .06, MS, False, **K)
    for i in range(1, 4): w.box(COL[i-1]+.6, COL[i]-.6, CT-.001, CT+.0, b+.3, -.3, MS, 'b', **K)


def build(s):
    w = edge(s, O[0], O[1], 0); w.box(0, IN0, FL, CT, 0, 0, M, 'f', **K); w.box(IN1, L, FL, CT, 0, 0, M, 'f', **K); w.face(0, L, CT, TOP-.95, 0, M, **K)
    portico(s, w)
    for u in ANTA: w.box(u-.95, u+.95, FL, FL+.3, 0, .22, MS, 'flrt', **K); w.extrude(u-.86, u+.86, [(.2, FL+.3), (.2, FL+.42), (.14, FL+.55)], MS, 0, 0, **K); w.box(u-.78, u+.78, FL+.3, CB, 0, .13, MS, 'flr', **K); flatcap(w, u, .78, .13, CB, CT)
    for u in (.0, L-.5): w.box(u, u+.5, FL, z(19.9), 0, .09, M, 'flrt', **K)
    for u in COL: c = w.pt(u, 0, -.62)[:2]; fluted(s, c, FL, CB, .59); capital(s, c, CB, CT, .53)
    # entablature: beam, carved frieze with the black name panel, brackets, cornice
    a, e = ANTA[0]-.86, ANTA[1]+.86; w.box(a, e, CT, z(14.0), 0, .14, MS, 'flrb', **K); w.box(a, e, z(14.0), z(14.32), 0, .19, MS, 'flrb', **K); w.extrude(a, e, [(.19, z(14.32)), (.3, z(14.4)), (.3, z(14.46)), (.14, z(14.47))], MS, .5, .5, **K); w.box(a, e, z(14.46), z(15.26), 0, .14, MS, 'flr', **K)
    p, q = C-5.8, C+5.8; w.box(p, q, z(14.5), z(15.22), .14, .17, GO, 'flrtb', **K); w.box(p+.05, q-.05, z(14.55), z(15.17), .17, .175, BK, 'f', **K)
    for l, r in ((a+.15, p-.1), (q+.1, e-.15)):
        n = 5
        for i in range(n):
            u = l+(r-l)*(i+.5)/n; sc.ring(w, u, z(14.86), .13, .27, .2, .14, MS, n=12); sc.disc(w, u, z(14.86), .09, .2, MS, n=8)
            if i < n-1: x = u+(r-l)/n/2; [leaf(s, w.pt(x, z(14.86)-.24*g, .14), w.n, w.u, 0, .5*g, 0, .5, .2, .08) for g in (1,)]
    w.extrude(a, e, [(.14, z(15.26)), (.24, z(15.36)), (.24, z(15.62)), (.3, z(15.64))], MS, .4, .4, **K); k = 32
    for i in range(k): u = a+.1+(e-a-.2)*i/(k-1); w.box(u-.13, u+.13, z(15.62), z(15.88), .2, .86, MS, 'flrb', **K); w.box(u-.13, u+.13, z(15.5), z(15.62), .2, .5, MS, 'flrb', dens=.15)
    ca, ce = .95, L-.95; w.flat(ca, ce, z(15.88), 0, .9, MS, False, **K); w.extrude(ca, ce, [(.9, z(15.88)), (.92, z(16.1)), (1.05, z(16.28)), (1.08, CO), (.0, CO+.05)], MS, .9, .9, **K)
    for u, f in ((ca, False), (ce, True)): w.side(u, z(15.64), z(15.88), 0, .3, MS, f, **K)
    # gable: sunk field with the wreath, brackets along the slope, sloping cornice
    e0, e1 = ca-.95, ce+.95; h = 1.2; ya = CO+.02; yb = APEX-.42; w.s.quad([w.pt(ca+.3, CO, .1), w.pt(C, CO, .1), w.pt(C, yb, .1), w.pt(C, yb, .1)], M, uv=[(0, 0), (C, 0), (C, 4), (C, 4)], **K); w.s.quad([w.pt(C, CO, .1), w.pt(ce-.3, CO, .1), w.pt(C, yb, .1), w.pt(C, yb, .1)], M, uv=[(0, 0), (C, 0), (0, 4), (0, 4)], **K)
    sl = (APEX-.42-ya)/(C-e0); prof = [(.1, -.95), (.22, -.9), (.25, -.72), (.3, -.6), (.92, -.52), (.94, -.25), (1.07, -.02), (1.1, .16), (0, .26)]
    rake(w, e0, ya, C, ya+sl*(C-e0), prof, MS); rake(w, C, ya+sl*(C-e0), e1, ya, prof, MS)
    for u, f in ((e0, False), (e1, True)): w.side(u, ya-.02, ya+.24, 0, 1.08, MS, f, **K)
    for i in range(2, 15):
        for g in (-1, 1): u = C+g*(i-.5)*.655 if i else C; y = ya+sl*(C-e0-abs(u-C))-.55; (abs(u-C) < 8.1) and w.box(u-.13, u+.13, y-.26, y-.02, .15, .84, MS, 'flrb', **K)
    for g in (-1, 1): u = C+g*.33; y = ya+sl*(C-e0-.33)-.55; w.box(u-.13, u+.13, y-.26, y, .15, .84, MS, 'flrb', **K)
    y = z(17.62); sc.ring(w, C, y, .62, .84, .26, .1, MS, n=28); sc.disc(w, C, y, .6, .13, MS, n=24)
    for i in range(18): t = 2*math.pi*i/18; o = w.pt(C+.73*math.cos(t), y+.73*math.sin(t), .24); lathe_dir(s, o, w.n, .085, .03, 6, MS)
    leaf(s, w.pt(C, y-.45, .13), w.n, w.u, 0, 1., 0, .85, .5, .12)
    for g in (-1, 1):
        for i in range(4): t = .15+.24*i; q_ = [w.pt(C+g*.8, y-.35+.2*i, .16), w.pt(C+g*(.95+.55*math.cos(t)), y-.32+.3*i, .13), w.pt(C+g*(.95+.55*math.cos(t)), y-.17+.3*i, .13), w.pt(C+g*.8, y-.15+.2*i, .16)]; s.quad(q_ if g > 0 else [q_[1], q_[0], q_[3], q_[2]], MS, dens=.15)
    # attic: panel lines, dentils, cornice, raised middle
    w.box(0, 2.45, z(18.7), z(19.9), 0, .1, M, 'frb', **K); w.box(L-2.45, L, z(18.7), z(19.9), 0, .1, M, 'flb', **K); y = z(19.9); k = 106
    w.box(0, L, y, y+.12, 0, .16, MS, 'flrb', **K); w.box(0, L, y+.12, y+.34, 0, .14, MS, 'flr', **K)
    for i in range(k): u = .12+(L-.24)*i/(k-1); w.box(u-.055, u+.055, y+.14, y+.32, .14, .23, MS, 'flrb', dens=.2)
    w.extrude(0, L, [(.14, y+.34), (.3, y+.4), (.42, y+.56), (.44, y+.66), (.06, y+.7)], MS, 0, 0, **K); [w.side(u, y+.34, y+.7, 0, .4, MS, f, **K) for u, f in ((0, False), (L, True))]
    w.box(0, L, y+.68, TOP, -.7, .06, MS, 'flrt', **K); a, e = C-6.8, C+6.8; w.box(a, e, TOP, z(21.68), -.7, .1, MS, 'flrt', **K); bk = Wall(s, w.pt(L, 0, -.7), -w.u); bk.face(0, L, z(19.4), TOP, 0, 'stucco', **K); bk.face(L-e, L-a, TOP, z(21.68), 0, 'stucco', **K)
    for g in (-1, 1): lathe_dir(s, w.pt(C+g*7.0, TOP+.2, -.05), w.n, .22, .16, 12, MS)
    # hall roof with the long metal cover over the skylight, low part, rear block
    rf = z(20.1); flat_roof(s, [(0, .7), (L, .7), (L, REAR), (-.15, REAR)], rf); P = [(L, 0), (L, REAR), (-.15, REAR), (0, 0)]
    for i in range(3): p, q = P[i], P[i+1]; v = edge(s, p, q, 50+i); v.face(0, math.dist(p, q), 0, rf+.45, 0, 'cobrick', **K); v.box(0, math.dist(p, q), rf+.45, rf+.53, -.3, .03, 'steel', 'flrtb', **K); b_ = edge(s, q, p); b_.face(0, math.dist(p, q), rf, rf+.45, .3, 'cobrick', **K)
    x0, x1, y0, y1, h = 3.4, 17.6, 4.6, 14.8, 2.5; m = (y0+y1)/2; zz = rf+.55
    for a_, b_ in (((x0, y0), (x1, y0)), ((x1, y1), (x0, y1))):
        n = 24; ed = edge(s, a_, b_); up(s, [(*a_, zz), (*b_, zz), (b_[0], m, zz+h), (a_[0], m, zz+h)], 'steel', dens=.2); ed.face(0, x1-x0, rf, zz, 0, 'steel', **K)
        for i in range(1, n): u = a_[0]+(b_[0]-a_[0])*i/n; f = lambda dx, dz: [(u-dx, a_[1], zz+dz), (u+dx, a_[1], zz+dz), (u+dx, m, zz+h+dz), (u-dx, m, zz+h+dz)]; up(s, f(.025, .04), 'steel', dens=.4)
    for x, f in ((x0, 1), (x1, 0)): v = edge(s, (x, y1), (x, y0)) if f else edge(s, (x, y0), (x, y1)); v.face(0, y1-y0, rf, zz, 0, 'cream', **K); q = [v.pt(0, zz, 0), v.pt(y1-y0, zz, 0), v.pt((y1-y0)/2, zz+h, 0)]; s.quad([*q, q[2]], 'cream', **K); v.box((y1-y0)/2-.4, (y1-y0)/2+.4, zz+.3, zz+1.5, 0, .03, BK, 'f', **K)
    c = w.pt(C, 0, -1.2); sc.tube(s, [(c[0], c[1], rf), (c[0], c[1], rf+9.5)], .05, 'steel', 6, .025); lathe(s, (c[0], c[1], rf+9.5), [(.02, 0), (.09, .08), (.09, .14), (0, .22)], GO, 8)
    lo = z(5.6); Y = 38.4; flat_roof(s, [(-.15, REAR), (L, REAR), (L, Y), (-.25, Y)], lo); v = edge(s, (L, REAR), (L, Y)); v.face(0, Y-REAR, 0, lo+.3, 0, OLD, **K); v = edge(s, (-.25, Y), (-.15, REAR)); v.face(0, Y-REAR, 0, lo+.3, 0, OLD, **K)
    R = [(-.25, Y), (L, Y), O[2], O[3]]; hr = z(20.4)
    for i in range(4):
        p, q = R[i], R[(i+1) % 4]; v = edge(s, p, q, 80+i); l = math.dist(p, q); ops = [(u-.5, u+.5, f, f+1.9) for u in np.arange(1.8, l-1.4, 2.6) for f in [z(g) for g in (6.6, 9.9, 13.2, 16.5)]] if i in (0, 2) else []
        cut(v, 0, l, 0, hr, ops, OLD, .2)
        for u0, u1, f, g in ops: sc.sash(v, u0, u1, f, g, -.12, (u0-1, f-.9), True, .2, False, .06, BK); v.box(u0-.08, u1+.08, f-.12, f, -.02, .06, 'stucco', 'flrtb', **K)
        v.box(0, l, hr, hr+.1, -.3, .05, 'stucco', 'flrtb', **K)
    flat_roof(s, R, hr-.3)


PAVE = 1
TINT = {M: 'c9c7bf', MS: 'cbc5b6', GR: '8a8781', BZ: '45443a', GO: 'b58d3a', BK: '17191d', OLD: '8b7e74'}
PAINT = {M: ('pale', [1.74, 1.71, 1.58], .7, .45), OLD: ('common', 1.7, .92, .7)}
ROUGH = {MS: .72, GR: .85, BZ: .45, GO: .35, BK: .35}
SITE = dict(id='osm-way-136719302', name='First National Bank Building', origin=P0, deg=DEG, base=BASE, build=build, seed=1924,
            solids=[(z(21), [(0, D), (L, D), (L, REAR), (-.15, REAR)]), (FL, [(0, 0), (L, 0), (L, D), (0, D)]), (z(21), [(0, 0), (IN0, 0), (IN0, D), (0, D)]), (z(21), [(IN1, 0), (L, 0), (L, D), (IN1, D)]), (z(21), [(0, 0), (L, 0), (L, D), (0, D)], CT)]
            +[(CT, [(u-.6, .05), (u+.6, .05), (u+.6, 1.25), (u-.6, 1.25)]) for u in COL]+[(z(5.8), [(-.15, REAR), (L, REAR), (L, 38.4), (-.25, 38.4)]), (z(20.4), [(-.25, 38.4), (L, 38.4), (L, 44.2), (-.3, 44.5)])])
