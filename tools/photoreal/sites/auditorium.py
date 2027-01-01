"""Auditorium Theatre and the former Masonic Temple, 875-885 East Main Street (dedicated 1930): brown brick piers stepping up to stone-ribbed center bays, one for the theater, a taller one for the temple.

Read by eye off a drone photograph and the dedication photograph on the theater's own site (rbtl.org) and a straight-on photograph of the theater front (michaelminn.net); all looked at only. Outlines OpenStreetMap, heights LiDAR.
Carved figures and panels are left plain. West side, back and the lower parts hidden by the copper beech are estimates.
Frame: origin at the theater's street corner on the east, x west along East Main Street, y south into the lot.
"""
import math
import scene as sc
import terrain
from scene import tube, lathe
from downtown import K
from towers import edge
from deco import prism
from civic import Q, box
from fitzhugh import flat_roof, up
from village import frame_of, cut, arched

P0, P1 = (641.25, 850.62), (607.54, 841.04); DEG, AT = frame_of(P0, P1); BASE = 3.7; G = -1.3
BR, BD, ST, SD, WH, DK, BZ, CU, RE, CO = ('auditorium_'+n for n in ('brick', 'shade', 'stone', 'stained', 'roof', 'dark', 'bronze', 'copper', 'red', 'paving'))
T, W, Y0 = 35.05, 83.1, -6.45                                                  # theater width, west end, temple front


def coping(s, x0, x1, y0, y1, z, mat=None): prism(s, box(x0-.14, x1+.14, y0-.14, y1+.1), z-.62, z+.1, ST, .12, ST)


def block(s, x0, x1, y0, y1, z0, z1, top=None): prism(s, box(x0, x1, y0, y1), z0, z1, BR, .1, top or WH); coping(s, x0, x1, y0, y0+.9, z1)


def gabled(s, x0, x1, y0, y1, z0, ze, zp, front=True):
    """Brick block under a low white gable running back from the street."""
    c = (x0+x1)/2; n = edge(s, (x0, y0), (x1, y0), 7); m = edge(s, (x1, y1), (x0, y1), 8); L = x1-x0
    for w in (n, m):
        if w is n and not front: continue
        w.face(0, L, z0, ze, 0, BR, **Q); w.s.quad([w.pt(0, ze, 0), w.pt(L, ze, 0), w.pt(L/2, zp, 0), w.pt(L/2, zp, 0)], BR, uv=[(0, ze), (L, ze), (L/2, zp), (L/2, zp)], **K)
    for p, q in (((x0, y1), (x0, y0)), ((x1, y0), (x1, y1))): e = edge(s, p, q, 9); e.face(0, y1-y0, z0, ze, 0, BR, **Q)
    up(s, [(x0-.1, y0, ze), (c, y0, zp), (c, y1, zp), (x0-.1, y1, ze)], WH, dens=.05); up(s, [(c, y0, zp), (x1+.1, y0, ze), (x1+.1, y1, ze), (c, y1, zp)], WH, dens=.05)
    for a, b in (((0, ze), (L/2, zp)), ((L/2, zp), (L, ze))):                  # stone coping up the slopes
        q = [n.pt(a[0], a[1]-.5, .14), n.pt(b[0], b[1]-.5, .14), n.pt(b[0], b[1]+.14, .14), n.pt(a[0], a[1]+.14, .14)]; s.quad(q, ST, **K); up(s, [n.pt(a[0], a[1]+.14, .14), n.pt(b[0], b[1]+.14, .14), n.pt(b[0], b[1]+.14, -.5), n.pt(a[0], a[1]+.14, -.5)], ST, **K)


def segment(w, c, r, sp, rise, top, mat, dep, n=18):
    """Wall above a low arch, with the arch's own underside."""
    P = [(c-r+2*r*i/n, sp+rise*(1-((2*i/n)-1)**2)) for i in range(n+1)]
    for (a, y), (b, z) in zip(P, P[1:]): w.s.quad([w.pt(a, y, 0), w.pt(b, z, 0), w.pt(b, top, 0), w.pt(a, top, 0)], mat, uv=[(a, y), (b, z), (b, top), (a, top)], **K); w.s.quad([w.pt(a, y, -dep), w.pt(b, z, -dep), w.pt(b, z, 0), w.pt(a, y, 0)], mat, dens=.12)
    return P


def win(w, c, h, lo, hi, d=-.22, sill=True):
    sc.glass(w, c-h, c+h, lo, hi, d, 0, (c-h-.8, lo-1.), None, None); m = (lo+hi)/2; [w.box(*q, d, d+.05, DK, 'f', dens=.25) for q in ((c-.03, c+.03, lo, hi), (c-h, c+h, m-.04, m+.04))]
    if sill: w.box(c-h-.12, c+h+.12, lo-.22, lo, -.1, .1, ST, 'flrtb', dens=.2); w.box(c-h-.08, c+h+.08, hi, hi+.26, -.1, .05, ST, 'flrb', dens=.2)


def drop(w, c, z, h=2.1):
    """Plain stand-in for the carved drop at the head of a pier."""
    w.box(c-.16, c+.16, z-h*.35, z+h*.55, 0, .16, ST, 'flrtb', **K); w.box(c-.62, c+.62, z-h*.5, z+h*.2, 0, .1, ST, 'flrtb', **K); w.box(c-.4, c+.4, z-h*.85, z-h*.5, 0, .1, ST, 'flrb', **K)


def post(s, x, y, z, h=3.6):
    prism(s, box(x-.5, x+.5, y-.5, y+.5), G, z+.3, ST, .2, ST); lathe(s, (x, y, 0), [(.3, z+.3), (.22, z+.6), (.2, z+h*.72), (.36, z+h*.76), (.36, z+h*.95), (.1, z+h), (0, z+h+.2)], CU, 8, dens=.25)


def plinth(w, a, b, d=0.): w.box(a, b, G, 2.5, d, d+.2, ST, 'flr', **Q); w.box(a, b, 2.5, 2.75, d, d+.3, ST, 'flrt', **K); w.box(a, b, 3.25, 3.45, d, d+.1, ST, 'flrtb', **K)


def theater(s):
    c = T/2; f = 1.0; w = edge(s, (0, 0), (T, 0), 1)
    gabled(s, 6.3, T-6.3, 1.25, 47., 20.6, 24.2, 25.9, False)
    for a, b in ((0, 10.3), (T-10.3, T)): prism(s, box(a, b, 0, 1.9), G, 21.2, BR, .1, WH); coping(s, a, b, 0, 1.9, 21.2); drop(w, a+5.2 if a == 0 else b-5.2, 19.2); plinth(w, a, b if a else c-5.6) if a == 0 else plinth(w, a, 31.5)
    for a, b in ((3.5, c-5.), (c+5., T-3.5)): prism(s, box(a, b, .62, 2.6), G, 22.7, BR, .1, WH); coping(s, a, b, .62, 2.6, 22.7)
    q = edge(s, (0, 1.25), (T, 1.25), 2); a, b = c-5., c+5.; X = [c+1.64*k for k in (-2, -1, 0, 1, 2)]; arched(q, a, b, 9.9, 20.9, [(x, .62, 10., 19.6) for x in X], BR, .28, 10); [q.face(x-.64, x+.64, 9.9, 20.4, -.28, BR, **Q) for x in X]; q.face(a, b, 9., 24., -.3, BR, **Q)
    k = lambda u: 24.2+(25.9-24.2)*(1-abs(u-T/2)/(T/2-6.3))
    for l, r in ((6.3, a), (a, c), (c, b), (b, T-6.3)): q.s.quad([q.pt(l, 20.9, 0), q.pt(r, 20.9, 0), q.pt(r, k(r), 0), q.pt(l, k(l), 0)], BR, uv=[(l, 20.9), (r, 20.9), (r, k(r)), (l, k(l))], **K)
    for l, r in ((6.3, c), (c, T-6.3)): q.s.quad([q.pt(l, k(l)-.45, .14), q.pt(r, k(r)-.45, .14), q.pt(r, k(r)+.14, .14), q.pt(l, k(l)+.14, .14)], ST, **K); up(s, [q.pt(l, k(l)+.14, .14), q.pt(r, k(r)+.14, .14), q.pt(r, k(r)+.14, -.5), q.pt(l, k(l)+.14, -.5)], ST, **K)
    for i in range(6): x = c+1.64*(i-2.5); q.box(x-.14, x+.14, 9.9, k(x)+.1, 0, .32, ST, 'flr', dens=.14); q.box(x-.2, x+.2, k(x)+.1, k(x)+.75, 0, .36, ST, 'flrt', dens=.2)
    [q.box(x-.66, x+.66, 20.55, 22.5, 0, .1, ST, 'flrtb', **K) for x in X]
    # stone screen with two rows of small windows over the wide, low arch
    e = edge(s, (0, .35), (T, .35), 3); o = [(c+g*(1.45+.92*j)-.33, c+g*(1.45+.92*j)+.33, 7.0, 8.35) for g in (-1, 1) for j in range(4)]; cut(e, a, b, 6.35, 9.9, o, ST, .3); [sc.glass(e, l, r, lo, hi, -.3, 0, (l-.5, lo-.5), None, None) for l, r, lo, hi in o]; [e.box(x-.3, x+.3, 6.9, 8.5, 0, .05, SD, 'flrtb', **K) for x in (c-.4, c+.4)]
    segment(e, c, 4.55, 4.55, 1.55, 6.35, ST, 1.3); [e.face(l, r, G, 6.35, 0, ST, **Q) for l, r in ((a, c-4.55), (c+4.55, b))]; e.side(c-4.55, G, 4.55, -1.3, 0, ST, True, **K); e.side(c+4.55, G, 4.55, -1.3, 0, ST, False, **K)
    P = [(c-4.55+9.1*i/18, 4.55+1.55*(1-((2*i/18)-1)**2)) for i in range(19)]; [e.box(l, r, (y+z)/2-.02, (y+z)/2+.34, 0, .22, SD, 'flrtb', dens=.2) for (l, y), (r, z) in zip(P, P[1:])]
    [e.box(u-.3, u+.3, 2.6, 10.9, 0, .34, ST, 'flrt', **K) for u in (a+.15, b-.15)]; e.box(a, b, 9.75, 10.0, 0, .12, ST, 'flrtb', **K); [e.box(a+.5+i*.75, a+.72+i*.75, 10., 10.25, -.1, .1, ST, 'flrtb', dens=.2) for i in range(13)]; s.quad([e.pt(a, 9.95, 0), e.pt(b, 9.95, 0), e.pt(b, 9.95, -1.), e.pt(a, 9.95, -1.)], ST, **K)
    e.face(c-4.6, c+4.6, G, 6.2, -1.3, BZ, **Q); z = .45
    for j in range(8): l = c-4.5+9.*j/8; e.box(l, l+1.125, z, 3.55, -1.38, -1.3, BZ, 'f', **K); [sc.glass(e, l+.14, l+.985, lo, hi, -1.27, 0, (l-.5, z), None, True) for lo, hi in ((z+1.05, 2.5), (2.75, 3.4))]; e.box(l-.05, l+.05, z, 6.1, -1.3, -1.2, BZ, 'flr', dens=.2)
    e.box(c-2.3, c+2.3, 10.25, 11.25, .25, .5, RE, 'flrtb', **K); e.sign('name', c, 10.75, .515, 4.1, .62)
    for i in range(3): prism(s, box(c-5.4, c+5.4, -1.4-.45*i, 1.6), G, z-.15*i, CO, .1, CO)
    [post(s, c+g*6.6, -1.2, .3) for g in (-1, 1)]
    # small stone doorway in the corner by the temple
    l, r = 31.7, T; d = 33.35; arched(edge(s, (0, -.3), (T, -.3), 5), l, r, G, 5.4, [(d, .85, .15, 2.5)], ST, .5, 10); p = edge(s, (0, -.3), (T, -.3), 5); p.face(d-.85, d+.85, .15, 3.4, -.5, BZ, **K); prism(s, box(l, r, -.29, .1), 5.38, 5.55, ST, .2, ST); p.side(l, G, 5.4, -.3, 0, ST, False, **K)
    # east side, roof and stage house
    v = edge(s, (0, 67.), (0, 0), 20); o = [(y-.55, y+.55, zz, zz+1.9) for y in (22., 30., 38., 46., 54.) for zz in (5., 10., 15.)]; cut(v, 0, 67., G, 20.6, o, BR, .25); [win(v, (l+r)/2, .55, lo, hi) for l, r, lo, hi in o]; [v.box(y-.7, y+.7, G, 19.8, 0, .5, BR, 'flrt', **Q) for y in (18., 26., 34., 42., 50., 58.)]; v.box(0, 66., 20.1, 20.7, 0, .14, ST, 'flrtb', **K); v.box(0, 65., G, 2.5, 0, .2, ST, 'flrt', **Q)
    flat_roof(s, box(0, T, 1.9, 67.), 20.6, WH); block(s, .0, T, 49., 67., 20.5, 25.8); b = edge(s, (T, 67.), (0, 67.), 21); b.face(0, T, G, 20.6, 0, BR, **Q)


def rows(w, c, h, Z): return [(c-h, c+h, z, z+1.75) for z in Z]


def temple(s):
    L = W-T; w = edge(s, (T, Y0), (W, Y0), 31); c = 10.8; Z = (5.6, 9.9, 14.1, 18.2)
    gabled(s, T+2.6, T+2*c-2.6, Y0+.9, 30., 25., 28.9, 31.6, False); g = edge(s, (T, Y0+.9), (W, Y0+.9), 32); a, b = c-2.75, c+2.75; k = lambda u: 28.9+2.7*(1-abs(u-c)/(c-2.6))
    for l, r in ((0, a-.35), (b+.35, 2*c)):                                    # the two tall piers beside the stone bay
        m = l+3.15 if l == 0 else r-3.15; o = rows(w, m, .55, Z); cut(w, l, r, G, 27., o, BR, .25); [win(w, m, .55, lo, hi) for *_, lo, hi in o]; prism(s, box(T+l, T+r, Y0+.01, Y0+2.4), 26.9, 27.02, BR, .1, WH); coping(s, T+l, T+r, Y0, Y0+2.4, 27.); w.side(r if l == 0 else l, G, 27., -.9, 0, BR, l == 0, **Q); drop(w, m, 24.6, 2.6); plinth(w, l, r)
        arched(edge(s, (T, Y0-.06), (W, Y0-.06), 33), m-1., m+1., 1.0, 3.3, [(m, .5, 1.3, 2.2)], ST, .3, 8); w.face(m-.5, m+.5, 1.3, 2.7, .03, DK, **K)
    for l, r in ((2.6, c), (c, 2*c-2.6)): s.quad([g.pt(l, 26.9, 0), g.pt(r, 26.9, 0), g.pt(r, k(r), 0), g.pt(l, k(l), 0)], BR, uv=[(l, 26.9), (r, 26.9), (r, k(r)), (l, k(l))], **K); s.quad([g.pt(l, k(l)-.5, .14), g.pt(r, k(r)-.5, .14), g.pt(r, k(r)+.14, .14), g.pt(l, k(l)+.14, .14)], ST, **K); up(s, [g.pt(l, k(l)+.14, .14), g.pt(r, k(r)+.14, .14), g.pt(r, k(r)+.14, -.5), g.pt(l, k(l)+.14, -.5)], ST, **K)
    X = [c-1.75, c, c+1.75]; o = [(x-.6, x+.6, z, z+2.1) for x in X for z in (8.7, 12.6, 16.5)]; cut(g, a-.35, b+.35, G, 20.1, o, ST, .3); [win(g, (l+r)/2, .6, lo, hi, -.3, False) for l, r, lo, hi in o]; arched(g, a-.35, b+.35, 20.1, 24.3, [(x, .6, 20.5, 22.7) for x in X], ST, .3, 8); [(sc.glass(g, x-.6, x+.6, 20.5, 22.7, -.3, 0, (x-1.2, 19.6), None, None), g.face(x-.6, x+.6, 22.7, 23.3, -.3, DK, **K)) for x in X]; g.face(a-.35, b+.35, 24.2, 27.1, 0, ST, **Q); g.face(a-.35, b+.35, 19.5, 28., -.34, ST, **Q)
    [g.box(x-.16, x+.16, 7.8, k(x)+.5, 0, .36, ST, 'flrt', dens=.14) for x in (c-2.62, c-.88, c+.88, c+2.62)]; [g.box(x-.6, x+.6, z, z+1.2, 0, .06, SD, 'flrtb', **K) for x in X for z in (11.05, 14.95, 18.85)]
    # portal
    p = edge(s, (T, Y0-1.5), (W, Y0-1.5), 36); l, r = c-4.9, c+4.9; segment(p, c, 2.3, 3.2, 1.9, 7.3, ST, 1.6); [p.face(u, v, G, 7.3, 0, ST, **Q) for u, v in ((c-3.2, c-2.3), (c+2.3, c+3.2))]; [prism(s, box(T+u, T+v, Y0-1.5+e, Y0+1.), G, h, ST, .12, ST) for u, v, e, h in ((l, c-4.0, .5, 5.9), (c-4.0, c-3.2, .2, 6.7), (c+3.2, c+4.0, .2, 6.7), (c+4.0, r, .5, 5.9))]
    p.side(c-2.3, G, 3.2, -1.6, 0, ST, True, **K); p.side(c+2.3, G, 3.2, -1.6, 0, ST, False, **K); prism(s, box(T+c-3.2, T+c+3.2, Y0-1.49, Y0+1.), 7.28, 7.5, ST, .2, ST); [p.box(x-.11, x+.11, 5.3, 8.1, 0, .16, ST, 'flrt', dens=.2) for x in (c-2.9, c-1.9, c-.95, c, c+.95, c+1.9, c+2.9)]
    p.face(c-2.3, c+2.3, G, 5.2, -1.6, BZ, **Q); z = .45; [(p.box(u, u+1.1, z, 3., -1.68, -1.56, BZ, 'f', **K), sc.glass(p, u+.13, u+.97, z+.9, 2.85, -1.53, 0, (u-.4, z), None, True)) for u in (c-2.25, c-1.12, c+.01, c+1.14)]
    for i in range(3): prism(s, box(T+c-3.9, T+c+3.9, Y0-2.6-.45*i, Y0+.1), G, z-.15*i, CO, .1, CO)
    [post(s, T+c+h*5.4, Y0-3., .3) for h in (-1, 1)]
    # hall: three bays of arched windows under a stone parapet, and the end pier
    h0, h1 = 2*c, 41.6; B = [25., 31.3, 37.8]; H = edge(s, (T, Y0+.55), (W, Y0+.55), 38); O = [(x-.56, x+.56, 7.6, 9.1) for m in B for x in (m-1.25, m, m+1.25)]; cut(H, h0, h1, 7.0, 17.6, O, BR, .25); [win(H, (q_+r_)/2, .56, lo, hi, -.25, False) for q_, r_, lo, hi in O]
    A = [(x, .56, 17.9, 19.3) for m in B for x in (m-1.25, m, m+1.25)]; arched(H, h0, h1, 17.6, 20.6, A, BR, .25, 8); [(sc.glass(H, x-.56, x+.56, 17.9, 19.3, -.25, 0, (x-1, 17), None, None), H.face(x-.56, x+.56, 19.3, 19.9, -.25, DK, **K)) for x, *_ in A]; H.box(h0, h1, 20.6, 24.6, 0, .25, ST, 'flrtb', **Q); H.box(h0, h1, 20.45, 20.7, 0, .4, SD, 'flrtb', **K); [H.box(h0+(h1-h0)*i/24-.1, h0+(h1-h0)*i/24+.1, 21.2, 24.2, .25, .34, SD, 'flr', dens=.2) for i in range(1, 24)]
    for m in B: [H.box(x-.12, x+.12, 7., 20.5, 0, .24, ST, 'flr', dens=.15) for x in (m-1.88, m-.63, m+.63, m+1.88)]; segment(H, m, 1.7, 4.3, .75, 7., BR, .3); H.face(m-1.7, m+1.7, G, 1.4, 0, BR, **Q); H.side(m-1.7, 1.4, 4.3, -.3, 0, BR, True, **K); H.side(m+1.7, 1.4, 4.3, -.3, 0, BR, False, **K); sc.glass(H, m-1.7, m+1.7, 1.4, 4.3, -.3, 0, (m-2.4, .4), None, None); H.face(m-1.7, m+1.7, 4.3, 5.05, -.3, DK, **K); [H.box(x-.05, x+.05, 1.4, 4.9, -.3, -.2, DK, 'flr', dens=.2) for x in (m-.57, m+.57)]
    for u, v in ((h0, B[0]-1.7), (B[0]+1.7, B[1]-1.7), (B[1]+1.7, B[2]-1.7), (B[2]+1.7, h1)): H.face(u, v, G, 7., 0, BR, **Q)
    plinth(H, h0, h1); [H.box((u+v)/2-.55, (u+v)/2+.55, 2.7, 20.4, 0, .3, BR, 'flr', **Q) for u, v in ((B[0], B[1]), (B[1], B[2]))]; l, r = h1, L; m = 44.9; o = rows(w, m, .55, (1.5, *Z)); cut(w, l, r, G, 25.2, o, BR, .25); [win(w, m, .55, lo, hi) for *_, lo, hi in o]; w.side(l, G, 25.2, -.55, 0, BR, False, **Q); drop(w, m, 22.9, 2.4); plinth(w, l, r); w.side(h0, G, 27., -.55, 0, BR, True, **Q)
    # west side, backs, roofs
    D = 35.4-Y0; v = edge(s, (W, Y0), (W, 35.4), 50); N = [5.4+6.25*i for i in range(6)]; o = [(y-.6, y+.6, z, z+1.8) for y in N for z in (1.5, *Z)]; cut(v, 0, D, G, 25.2, o, BR, .25); [win(v, (q_+r_)/2, .6, lo, hi) for q_, r_, lo, hi in o]; [v.box(y-.7, y+.7, G, 24.4, 0, .55, BR, 'flrt', **Q) for y in (2.2, *[8.5+6.25*i for i in range(5)])]; v.box(0, D, 24.6, 25.3, 0, .16, ST, 'flrtb', **K); plinth(v, 0, D)
    flat_roof(s, box(T, W, Y0+.6, 35.4), 24.6, WH); e = edge(s, (T, 1.9), (T, Y0), 51); e.face(0, 1.9-Y0, G, 27., 0, BR, **Q); prism(s, box(T+.01, T+2.6, Y0+2.3, 30.), 24.5, 27., BR, .1, WH); prism(s, box(T+2*c-2.6, T+2*c, Y0+2.3, 30.), 24.5, 27., BR, .1, WH); coping(s, W-6.5, W, Y0, Y0+.9, 25.2)
    prism(s, box(T+h0+1., W-4., 1., 29.), 24.5, 29.4, BR, .1, WH); b = edge(s, (W, 35.4), (T+22.9, 35.4), 52); l = W-T-22.9; o = [(u-.6, u+.6, z, z+1.8) for u in (4., 9., 14., 19.) for z in Z]; cut(b, 0, l, G, 24.6, o, BR, .25); [win(b, (q_+r_)/2, .6, lo, hi) for q_, r_, lo, hi in o]
    x = T+22.9; y = edge(s, (x, 35.4), (x, 67.), 53); o = [(u-.6, u+.6, z, z+1.8) for u in (5., 11., 17., 23.) for z in Z]; cut(y, 0, 31.6, G, 26.3, o, BR, .25); [win(y, (q_+r_)/2, .6, lo, hi) for q_, r_, lo, hi in o]; edge(s, (x, 67.), (T, 67.), 54).face(0, 22.9, G, 26.3, 0, BR, **Q); flat_roof(s, box(T, x, 35.4, 67.), 26.2, WH); edge(s, (T, 67.), (T, 30.), 55).face(0, 37., 20.5, 26.3, 0, BR, **Q); edge(s, (x, 35.4), (T, 35.4), 56).face(0, 22.9, 24.5, 26.3, 0, BR, **Q)
    edge(s, (T, 31.), (T, 1.8), 58).face(0, 29.2, 20.4, 24.7, 0, BR, **Q); prism(s, box(W-.55, W-.01, Y0+.5, 35.4), 24.4, 25.3, BR, .1, ST); edge(s, (T, 35.4), (x, 35.4), 57).face(0, 22.9, 24.5, 26.3, 0, BR, **Q); prism(s, box(T+2., x-.3, 50., 66.), 26.1, 33.6, BR, .1, WH); prism(s, box(x-2.3, x-.2, 46., 48.1), 26., 37.5, BR, .12, ST); [prism(s, box(*q), 29.3 if q[0] > T+h0 else 26.1, 31. if q[0] > T+h0 else 27.9, SD, .15, SD) for q in ((68., 70.5, 12., 15.), (74., 75.5, 20., 21.5), (T+10., T+12.5, 42., 45.))]


def build(s): theater(s); temple(s)


TINT = {BR: '75603f', BD: '4f4029', ST: 'aaa08b', SD: '857c69', WH: 'b9b8b2', DK: '24272a', BZ: '5d4526', CU: '48796c', RE: '9c201c', CO: '9a9384'}
PAINT = {BR: ('common', 4.1, .85, .7), ST: ('pale', 2.2, .7, .45)}
PAVE = 1                                                                       # the two wide front walks
ROUGH = {CU: .6, BZ: .45, RE: .5}
SITE = dict(id='osm-way-134651920', also=['osm-way-551543421'], name='Auditorium Theatre', origin=P0, deg=DEG, base=BASE, build=build, seed=1930, solids=[(21.2, box(0, T, 0, 67.)), (27., box(T, W, Y0, 35.4)), (26.3, box(T, T+22.9, 35.4, 67.))], clear=[box(7, 28, -14, 0), box(T+4, T+17.5, -20, Y0)],
            forecourt=[(11.9, -.2), (11.9, -17.5), (T+14.7, -17.5), (T+14.7, Y0-1.6), (T+6.9, Y0-1.6), (T+6.9, -15.6), (23.1, -15.6), (23.1, -.2)])
