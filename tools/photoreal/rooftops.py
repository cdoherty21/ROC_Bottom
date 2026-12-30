"""What stands on the flat roofs: air conditioners, rows of condensers, skylights, solar panels, light wells, ducts and vents, plus the colour of the roofing.

Places and sizes are in roofs.json, read by eye off New York State's public aerial photographs (NYS ITS Geospatial Services, "Latest"); the pictures themselves are never stored
or shipped. Heights of single units are estimates from their size and shadow. Everything is in the building's own frame, and each part finds the roof under it by itself."""
import json
import math
from pathlib import Path
import numpy as np
import scene as sc
from scene import tube, lathe
from towers import edge

ROOFS = json.load(open(Path(__file__).parent/'roofs.json'))
TINT = {'roofwhite': 'bdbdb7', 'roofsand': '8b8574', 'roofdark': '3b3e41', 'rooftin': '8f9391', 'roofgrille': '34373a', 'solarblue': '1c2942', 'solaredge': '7d858c', 'skylit': '8fa3a8', 'roofcopper': '6d8a82'}
ROUGH = {'roofwhite': .8, 'roofsand': .95, 'roofdark': .9, 'rooftin': .45, 'roofgrille': .7, 'solarblue': .25, 'solaredge': .4, 'skylit': .15}
KD = dict(dens=.3)


def box(s, a, b, c, d, z0, z1, side, top=None, rng=40):
    """Upright box from (a, c) to (b, d)."""
    q = [(a, c), (b, c), (b, d), (a, d)]
    for i in range(4): p, r = q[i], q[(i+1) % 4]; edge(s, p, r, rng+i).face(0, math.dist(p, r), z0, z1, 0, side, **KD)
    s.quad([(a, c, z1), (b, c, z1), (b, d, z1), (a, d, z1)], top or side, **KD)


def fan(s, x, y, z, r):
    n = 10; P = [(x+r*math.cos(2*math.pi*i/n), y+r*math.sin(2*math.pi*i/n)) for i in range(n)]
    lathe(s, (x, y, z), [(r, 0), (r, .16), (r*.9, .16)], 'rooftin', n, .3)
    for i in range(0, n, 2): s.quad([(x, y, z+.06), (*P[i], z+.06), (*P[(i+1) % n], z+.06), (*P[(i+2) % n], z+.06)], 'roofgrille', **KD)


def unit(s, a, b, c, d, z):
    """Packaged air conditioner on a curb: louvred ends, a fan or two on top."""
    w, l = b-a, d-c; m = min(w, l); h = min(max(.62*m, .7), 2.1); e = .08; box(s, a+e, b-e, c+e, d-e, z, z+.22, 'roofdark'); box(s, a, b, c, d, z+.2, z+h, 'rooftin')
    long = w >= l; r = min(m*.32, .75); k = 2 if max(w, l) > 2.2*m else 1; g = .02
    for i in range(k):
        t = (i+.5)/(2*k); fan(s, a+w*t if long else (a+b)/2, (c+d)/2 if long else c+l*t, z+h, r)
    for p, q in (((a, c), (b, c)), ((b, d), (a, d))) if long else (((b, c), (b, d)), ((a, d), (a, c))): v = edge(s, p, q, 60); L = math.dist(p, q); v.face(L*.08, L*.5, z+h*.3, z+h*.88, g, 'roofgrille', **KD)


def row(s, a, b, c, d, z):
    """Small condensers side by side."""
    w, l = b-a, d-c; nx, ny = max(1, round(w/1.25)), max(1, round(l/1.25))
    if nx*ny > 60: nx, ny = max(1, round(w/1.8)), max(1, round(l/1.8))
    for i in range(nx):
        for j in range(ny): x, y = a+w*(i+.5)/nx, c+l*(j+.5)/ny; q = .38; box(s, x-q, x+q, y-q, y+q, z+.12, z+.92, 'roofgrille', 'rooftin'); n = 6; s.quad([(x-.22, y-.22, z+.93), (x+.22, y-.22, z+.93), (x+.22, y+.22, z+.93), (x-.22, y+.22, z+.93)], 'roofgrille', **KD)


def skylight(s, a, b, c, d, z):
    """Raised curb with sloping panes to a ridge along the longer side."""
    w, l = b-a, d-c; e = .1; box(s, a, b, c, d, z, z+.35, 'rooftin'); h = z+.35+min(w, l)*.25; f = z+.36
    A, B, C, D = (a+e, c+e, f), (b-e, c+e, f), (b-e, d-e, f), (a+e, d-e, f)
    if w >= l: y = (c+d)/2; p, q = (a+e, y, h), (b-e, y, h); F = [(A, B, q, p), (C, D, p, q), (B, C, q, q), (D, A, p, p)]; n = max(1, round(w/.9)); bars = [((a+e+(w-2*e)*i/n, c+e, f+.01), (a+e+(w-2*e)*i/n, y, h+.01), (a+e+(w-2*e)*i/n, d-e, f+.01)) for i in range(n+1)]
    else: x = (a+b)/2; p, q = (x, c+e, h), (x, d-e, h); F = [(B, C, q, p), (D, A, p, q), (A, B, p, p), (C, D, q, q)]; n = max(1, round(l/.9)); bars = [((a+e, c+e+(l-2*e)*i/n, f+.01), (x, c+e+(l-2*e)*i/n, h+.01), (b-e, c+e+(l-2*e)*i/n, f+.01)) for i in range(n+1)]
    for t in F: s.quad(t, 'skylit', **KD)
    for t in bars: tube(s, t, .03, 'roofwhite', 3, dens=.3)


def solar(s, a, b, c, d, z, tilt=.32, pitch=1.75):
    """Rows of dark panels leaning to the south side of the frame; a light edge round each run and a seam at every panel."""
    n = max(1, int((d-c)/pitch)); dy = (d-c)/n; p = min(1.05, dy*.66)
    for j in range(n):
        y = c+j*dy; s.quad([(a, y, z+.18), (b, y, z+.18), (b, y+p, z+.18+tilt), (a, y+p, z+.18+tilt)], 'solarblue', **KD); s.quad([(b, y+p, z+.1), (a, y+p, z+.1), (a, y+p, z+.18+tilt), (b, y+p, z+.18+tilt)], 'solaredge', **KD)
        for u in (0., p-.07): f = u/p*tilt; g = (u+.07)/p*tilt; s.quad([(a, y+u, z+.19+f), (b, y+u, z+.19+f), (b, y+u+.07, z+.19+g), (a, y+u+.07, z+.19+g)], 'solaredge', **KD)
        m = max(1, round((b-a)/2.)); [s.quad([(x-.03, y, z+.19), (x+.03, y, z+.19), (x+.03, y+p, z+.19+tilt), (x-.03, y+p, z+.19+tilt)], 'solaredge', **KD) for x in np.linspace(a, b, m+1)]


def well(s, a, b, c, d, z, h=.9, t=.3):
    """Low walls round an open yard or a plant deck; the floor inside is dark."""
    s.quad([(a, c, z+.03), (b, c, z+.03), (b, d, z+.03), (a, d, z+.03)], 'roofgrille', **KD)
    for q in ((a, b, c, c+t), (a, b, d-t, d), (a, a+t, c+t, d-t), (b-t, b, c+t, d-t)): box(s, *q, z, z+h, 'roofwhite')


def duct(s, a, b, c, d, z):
    box(s, a, b, c, d, z+.25, z+.25+min(b-a, d-c, .8), 'rooftin'); w, l = b-a, d-c; n = max(2, int(max(w, l)/3)+1); long = w >= l
    for i in range(n): t = (i+.5)/n; x, y = (a+w*t, (c+d)/2) if long else ((a+b)/2, c+l*t); box(s, x-.06, x+.06, y-.06, y+.06, z, z+.26, 'roofgrille')


def vent(s, a, b, c, d, z):
    r = min(b-a, d-c, .8)/2; lathe(s, ((a+b)/2, (c+d)/2, z), [(r*.6, 0), (r*.6, .45), (r, .47), (r, .62), (0, .78)], 'rooftin', 8, .3)


def fans(s, a, b, c, d, z):
    """Cooling towers: one long casing with big fans."""
    w, l = b-a, d-c; h = 2.6; box(s, a, b, c, d, z, z+h, 'rooftin'); k = max(1, round(max(w, l)/min(w, l))); [fan(s, a+w*(i+.5)/k if w >= l else (a+b)/2, (c+d)/2 if w >= l else c+l*(i+.5)/k, z+h, min(w/k, l)*.38 if w >= l else min(w, l/k)*.38) for i in range(k)]


def table(s, a, b, c, d, z):
    from streetlife import umbrella
    umbrella(s, (a+b)/2, (c+d)/2, z, min(b-a, d-c, 3.)/2, 'cream')


KIND = dict(w=lambda s, a, b, c, d, z: box(s, a, b, c, d, z, z+.95, 'roofsand'), a=unit, c=row, s=skylight, p=solar, q=well, d=duct, v=vent, f=fans, u=table, h=lambda s, a, b, c, d, z: box(s, a, b, c, d, z, z+.75, 'roofdark'), r=lambda s, a, b, c, d, z: box(s, a, b, c, d, z, z+2.7, 'rooftin', 'roofsand'))


TONE = {'white': 'roofwhite', 'sand': 'roofsand', 'dark': 'roofdark', 'copper': 'roofcopper'}


def flats(s):
    """All level faces that look up, for finding the roof under a point."""
    P = np.array(s.P); N = np.array(s.N)[:, 0, 2]; ok = (N > .98) & (np.ptp(P[..., 2], axis=1) < .05); return P[ok]


def ground(F, x, y, reach=None):
    """Highest level face over (x, y)."""
    a = F[..., :2]; b = np.roll(a, -1, 1); c = (b[..., 0]-a[..., 0])*(y-a[..., 1])-(b[..., 1]-a[..., 1])*(x-a[..., 0]); q = (c >= -1e-6).all(1); return float(F[q][:, 0, 2].max()) if q.any() else None


def add(s, key):
    """Called after a building is modelled: repaints its flat roofs and puts the units on them."""
    r = ROOFS.get(key)
    if not r: return []
    tone = TONE.get(r.get('tone')); lost = []
    old = sc.MAT['roof']
    for z, t in r.get('tones', {}).items():                                    # roofs of one building in different colours: by height
        for i, m in enumerate(s.M):
            if m == old and abs(float(np.mean([p[2] for p in s.P[i]]))-float(z)) < .15: s.M[i] = sc.MAT[TONE[t]]
    if tone: s.M[:] = [sc.MAT[tone] if m == old else m for m in s.M]
    F = flats(s); low = r.get('low', 3.)
    todo = [list(u) for u in r.get('units', [])]
    while todo:
        k, x, y, w, l = todo.pop(0)
        a, b, c, d = x-w/2, x+w/2, y-l/2, y+l/2; e = .12; Z = [ground(F, *p) for p in ((x, y), (a+e, c+e), (b-e, c+e), (b-e, d-e), (a+e, d-e))]
        if None in Z or min(Z) < low or max(Z)-min(Z) > .12:
            if k in 'pc' and max(w, l) > 5: todo += [[k, x-w/4, y, w/2, l], [k, x+w/4, y, w/2, l]] if w >= l else [[k, x, y-l/4, w, l/2], [k, x, y+l/4, w, l/2]]   # part of the field is in the way of something: lay the rest
            else: lost.append((k, x, y, w, l, Z))
            continue
        KIND[k](s, a, b, c, d, Z[0])
    return lost
