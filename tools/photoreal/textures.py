"""Original tileable surfaces for the Sibley build. numpy + OpenCV only; the one outside input is the
CC0 asphalt grain already in vendor/. Each surface = <name>_c.jpg (colour) and <name>_n.jpg (normal xy, roughness)."""
import sys, cv2, numpy as np
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
R = np.random.default_rng(7)

def noise(h, w, fy, fx, octv=5, gain=.55, seed=0):
    """Tileable value noise, 0..1, mean .5"""
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1.; t = 0
    for i in range(octv):
        ny, nx = max(1, fy*2**i), max(1, fx*2**i)
        if ny > h or nx > w: break
        g = r.random((ny, nx)).astype(np.float32); p = 3
        g = np.pad(g, p, mode='wrap')
        my = (np.arange(h)+.5)*ny/h-.5+p; mx = (np.arange(w)+.5)*nx/w-.5+p
        o += a*cv2.remap(g, np.tile(mx.astype(np.float32), (h, 1)), np.tile(my.astype(np.float32)[:, None], (1, w)), cv2.INTER_CUBIC); t += a; a *= gain
    o /= t; return np.clip((o-o.mean())/(o.std()*5.2)+.5, 0, 1)

def lin(h):
    c = np.array([int(h[i:i+2], 16) for i in (0, 2, 4)])/255; return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)

def save(out, name, col, height, rough, mm, strength=1., q=90):
    """height in mm, mm = (mm per px x, y)"""
    p = np.pad(height, 1, mode='wrap'); dx = (p[1:-1, 2:]-p[1:-1, :-2])/(2*mm[0])*strength; dy = (p[2:, 1:-1]-p[:-2, 1:-1])/(2*mm[1])*strength
    n = np.dstack([-dx, dy, np.ones_like(dx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    c = np.clip(col, 0, 1); s = np.where(c <= .0031308, c*12.92, 1.055*np.power(np.maximum(c, 1e-6), 1/2.4)-.055)
    cv2.imwrite(str(out/f'{name}_c.jpg'), (s[..., ::-1]*255+.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q])
    m = np.dstack([rough, n[..., 1]*.5+.5, n[..., 0]*.5+.5]); cv2.imwrite(str(out/f'{name}_n.jpg'), (np.clip(m, 0, 1)*255+.5).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    m = np.power(c, 1).mean((0, 1)); print(name, 'mean linear', m.round(3)); return m

def brick(out, name, pal, S=2048):
    """Roman brick: 305 mm x 50 mm courses, running bond, wire-cut faces, raked pale joints. Tile 4.88 x 3.2 m."""
    W, H, bl, ch = 4880., 3200., 305., 50.; mmx, mmy = W/S, H/S
    y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x+.5)*mmx; y = (S-1-y+.5)*mmy
    x += (noise(S, S, 40, 40, 3, seed=1)-.5)*5; y += (noise(S, S, 24, 30, 3, seed=2)-.5)*4.5
    row = np.floor(y/ch).astype(int) % 64; xs = x+(row % 2)*bl/2+R.normal(0, 2.4, 64)[row]
    c = np.floor(xs/bl).astype(int) % 16; fx = (xs/bl) % 1*bl; fy = (y/ch) % 1*ch
    J = 7.5; jw = J/2+R.normal(0, .7, (64, 16))[row, c]
    ex = np.minimum(fx, bl-fx)-jw; ey = np.minimum(fy, ch-fy)-jw*.95
    edge = np.minimum(ex, ey)+(noise(S, S, 256, 256, 2, seed=3)-.5)*3.2
    face = np.clip(edge/2.2, 0, 1); face = face*face*(3-2*face)
    P = np.array([lin(h) for h, _ in pal]); w = np.array([k for _, k in pal], float); w /= w.sum()
    pick = R.choice(len(P), size=(64, 16), p=w); val = np.exp(R.normal(0, .115, (64, 16)))
    base = P[pick][row, c]*val[row, c][..., None]
    gr = noise(S, S, 512, 512, 2, seed=4)-.5; mid = noise(S, S, 60, 24, 4, seed=5)-.5; streak = noise(S, S, 640, 20, 2, seed=6)-.5
    flash = np.clip((np.abs(fx/bl-.5)-.32)*4, 0, 1)*(R.random((64, 16)) < .35)[row, c]     # darker burnt ends
    col = base*(1+.55*gr+.42*mid+.35*streak)[..., None]*(1-.30*flash)[..., None]
    pits = np.clip((noise(S, S, 600, 600, 2, seed=8)-.80)*9, 0, 1); col *= (1-.28*pits*face)[..., None]
    mort = lin('8f7f6c')*(1+.5*gr+.45*(noise(S, S, 30, 40, 4, seed=9)-.5))[..., None]
    shade = .60+.40*np.clip(1-(-edge)/4.5, 0, 1)                                             # joints sit back and stay dirtier
    col = col*face[..., None]+mort*(shade*.86)[..., None]*(1-face)[..., None]
    lime = np.clip((noise(S, S, 5, 6, 5, seed=10)-.62)*4, 0, 1); col = col*(1-.16*lime[..., None])+lin('c9bba6')*(.16*lime[..., None])
    h = face*4.6+gr*.9*face+streak*.9*face-pits*1.1*face+R.normal(0, .55, (64, 16))[row, c]*face+(1-face)*gr*1.1
    tilt = R.normal(0, .010, (64, 16))[row, c]*(fy-ch/2)+R.normal(0, .0028, (64, 16))[row, c]*(fx-bl/2); h += tilt*face
    return save(out, name, col, h, np.clip(.80+.25*gr+.10*(1-face)-.08*(val[row, c]-1), .5, 1), (mmx, mmy), .85, 91)

def stone(out, S=2048):
    """Indiana-type limestone ashlar, 2.4 x 0.8 m blocks, thin joints. Tile 4.8 x 3.2 m."""
    W, H = 4800., 3200.; mm = (W/S, H/S); y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x+.5)*mm[0]; y = (S-1-y+.5)*mm[1]
    row = np.floor(y/800).astype(int) % 4; xs = x+(row % 2)*1200; c = np.floor(xs/2400).astype(int) % 2
    fx, fy = xs % 2400, y % 800; e = np.minimum(np.minimum(fx, 2400-fx), np.minimum(fy, 800-fy))-2.6+(noise(S, S, 256, 256, 2, seed=20)-.5)*2.5
    f = np.clip(e/2.5, 0, 1); P = np.array([lin(h) for h in ('b9ac97', 'b2a48e', 'c0b4a0', 'aea08a', 'bbad96', 'b5a996', 'c2b6a3', 'b0a490')]).reshape(4, 2, 3)
    g = noise(S, S, 640, 640, 2, seed=21)-.5; m = noise(S, S, 12, 16, 6, .62, seed=22)-.5; v = noise(S, S, 3, 90, 4, seed=23)-.5; b = noise(S, S, 90, 8, 4, seed=24)-.5
    col = P[row, c]*(1+.26*g+.34*m+.20*v+.10*b)[..., None]
    pits = np.clip((noise(S, S, 700, 700, 2, seed=25)-.82)*8, 0, 1); col *= (1-.18*pits)[..., None]
    st = np.clip((noise(S, S, 4, 40, 5, seed=26)-.60)*3.2, 0, 1); col = col*(1-.22*st[..., None])+lin('6f665a')*(.22*st[..., None])
    col = col*f[..., None]+lin('6d6457')*(1-f)[..., None]
    return save(out, 'stone', col, f*2.4+g*.55+m*1.2-pits*.9, np.clip(.78+.2*g+.1*m, .4, 1), mm, .8)

def pale(out, S=2048):
    """Light granite ashlar, 1.6 x 0.55 m blocks, fine speckle. Tile 4.8 x 3.3 m."""
    W, H = 4800., 3300.; mm = (W/S, H/S); y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x+.5)*mm[0]; y = (S-1-y+.5)*mm[1]
    row = np.floor(y/550).astype(int) % 6; xs = x+(row % 2)*800; c = np.floor(xs/1600).astype(int) % 3
    fx, fy = xs % 1600, y % 550; e = np.minimum(np.minimum(fx, 1600-fx), np.minimum(fy, 550-fy))-3.2+(noise(S, S, 256, 256, 2, seed=120)-.5)*2.5; f = np.clip(e/3, 0, 1)
    tone = np.exp(R.normal(0, .045, (6, 3)))[row, c]; sp = noise(S, S, 900, 900, 1, seed=121)-.5; sp2 = noise(S, S, 420, 420, 2, seed=122)-.5; m = noise(S, S, 8, 10, 6, .62, seed=123)-.5; v = noise(S, S, 3, 70, 5, seed=124)-.5
    col = lin('bdb4a9')*(tone*(1+.55*sp+.25*sp2+.22*m+.16*v))[..., None]; pink = np.clip(sp2*2.4, 0, 1)[..., None]; col = col*(1-.18*pink)+lin('b99a8a')*.18*pink
    st = np.clip((noise(S, S, 3, 46, 5, seed=125)-.60)*3, 0, 1)[..., None]; col = col*(1-.20*st)+lin('6f675d')*.20*st
    return save(out, 'pale', col*f[..., None]+lin('6a6259')*(1-f)[..., None], f*3+sp*.35+m*.8, np.clip(.62+.2*sp, .3, 1), mm, .8)

def buff(out, S=2048):
    """Buff Roman brick laid in rusticated bands: a deep groove every eighth course. Tile 4.88 x 3.2 m (8 bands of 0.4 m)."""
    m = brick(out, 'buff', [('b79c76', 5), ('ab8f69', 4), ('c2a883', 3), ('9f8360', 2), ('c9b190', 1.2), ('927654', .7)])
    c = cv2.imread(str(out/'buff_c.jpg')).astype(np.float32); n = cv2.imread(str(out/'buff_n.jpg')).astype(np.float32); y = (S-1-np.arange(S)+.5)*3200/S % 400
    g = np.clip((26-np.minimum(y, 400-y))/7, 0, 1)[:, None, None]; c = c*(1-.62*g); up = np.exp(-((y-27)/7)**2)[:, None]; dn = np.exp(-((400-y-27)/7)**2)[:, None]
    n[..., 1] = np.clip(n[..., 1]+95*(dn-up), 0, 255); cv2.imwrite(str(out/'buff_c.jpg'), c.astype(np.uint8), [1, 91]); cv2.imwrite(str(out/'buff_n.jpg'), n.astype(np.uint8), [1, 90]); return m

def common(out):
    """Ordinary 203 x 67.7 mm brick in running bond. common = neutral clay (tinted per building), painted = one coat of paint over it, both 2.44 x 1.625 m;
    flaked = old white paint coming off red brick, 4.88 x 3.25 m. All three share common_n."""
    def field(S, W, H, seed):
        bl, ch = 203.33, 67.708; nx, ny = round(W/bl), round(H/ch); y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x+.5)*W/S; y = (S-1-y+.5)*H/S; r = np.random.default_rng(seed)
        row = np.floor(y/ch).astype(int) % ny; xs = x+(row % 2)*bl/2; c = np.floor(xs/bl).astype(int) % nx; e = np.minimum(np.minimum(xs % bl, bl-xs % bl), np.minimum(y % ch, ch-y % ch))-4.6+(noise(S, S, 200, 200, 2, seed=seed+1)-.5)*3
        f = np.clip(e/2.4, 0, 1); return r, row, c, nx, ny, f*f*(3-2*f), xs % bl, y % ch
    S = 1024; W, H = 2440., 1625.; r, row, c, nx, ny, f, fx, fy = field(S, W, H, 300); g = noise(S, S, 400, 400, 2, seed=301)-.5; m = noise(S, S, 40, 24, 4, seed=302)-.5
    val = np.exp(r.normal(0, .16, (ny, nx)))[row, c]; warm = r.normal(0, .022, (ny, nx))[row, c]; col = np.dstack([.42*(1+warm), np.full((S, S), .40), .38*(1-warm)])*(val*(1+.5*g+.35*m))[..., None]
    mort = .36*(1+.4*g)[..., None]*np.array([1., .97, .92]); h = f*5+g*1.0*f+r.normal(0, .5, (ny, nx))[row, c]*f+(r.normal(0, .010, (ny, nx))[row, c]*(fy-34)+r.normal(0, .003, (ny, nx))[row, c]*(fx-100))*f
    save(out, 'common', col*f[..., None]+mort*(1-f)[..., None]*.72, h, np.clip(.84+.2*g, .5, 1), (W/S, H/S), .8, 90)
    v = (noise(S, S, 5, 5, 6, .6, seed=303)-.5); col = .5*(1+.10*(val-1)+.16*v+.10*g)*(.70+.30*f); np.save('/tmp/pr/_p.npy', f); c8 = np.dstack([col]*3); cs = np.where(c8 <= .0031308, c8*12.92, 1.055*c8**(1/2.4)-.055); cv2.imwrite(str(out/'painted_c.jpg'), (cs*255+.5).astype(np.uint8), [1, 88])
    S = 2048; W, H = 4880., 3250.; r, row, c, nx, ny, f, fx, fy = field(S, W, H, 310); g = noise(S, S, 800, 800, 2, seed=311)-.5; val = np.exp(r.normal(0, .17, (ny, nx)))[row, c]
    clay = lin('8a4632')*(val*(1+.6*g+.4*(noise(S, S, 60, 40, 4, seed=312)-.5)))[..., None]; clay = clay*f[..., None]+lin('8c8174')*(.75*(1-f))[..., None]
    big = noise(S, S, 3, 3, 5, .55, seed=313); fine = noise(S, S, 60, 34, 5, .62, seed=314); per = r.normal(0, .12, (ny, nx))[row, c]; keep = big*.75+fine*.55+per*f+(1-f)*.10; k = np.clip((keep-.62)*9, 0, 1)
    edge = np.clip(1-np.abs(keep-.62)*22, 0, 1); paint = lin('cbc4ba')*(1+.16*g+.30*(noise(S, S, 6, 50, 5, seed=315)-.5))[..., None]*(.72+.28*f)[..., None]; col = clay*(1-k)[..., None]+paint*k[..., None]; col *= (1-.22*edge)[..., None]
    s = np.clip(col, 0, 1); s = np.where(s <= .0031308, s*12.92, 1.055*np.maximum(s, 1e-6)**(1/2.4)-.055); cv2.imwrite(str(out/'flaked_c.jpg'), (s[..., ::-1]*255+.5).astype(np.uint8), [1, 86])

def osb(out, S=1024):
    """Strand board: overlapping pressed flakes. Tile 1.22 x 1.22 m."""
    r = np.random.default_rng(320); im = np.full((S, S, 3), (92, 140, 176), np.uint8); hh = np.full((S, S), 128, np.uint8); P = [lin(h) for h in ('c79a5b', 'b98847', 'd6ad6e', 'a8773b', 'c9a066', 'dcb97f', '96683a')]
    for _ in range(9000):
        x, y = r.integers(0, S, 2); a = r.normal(0, .55); L, w = r.uniform(26, 75), r.uniform(5, 15); q = np.array([(-L, -w*.7), (-L*.7, -w), (L*.8, -w*.8), (L, w*.5), (L*.6, w), (-L*.8, w*.9)])/2*r.uniform(.8, 1.2, (6, 2)); q = q@np.array([[math_c(a), math_s(a)], [-math_s(a), math_c(a)]]); c = P[r.integers(7)]*r.uniform(.85, 1.12); c = tuple(int(v) for v in (np.clip(c, 0, 1)**(1/2.2)*255)[::-1]); hv = int(r.integers(90, 170))
        for ox in (0, -S, S):
            for oy in (0, -S, S):
                if -80 < x+ox < S+80 and -80 < y+oy < S+80: z = np.int32((q+[x+ox, y+oy])*16); cv2.fillPoly(im, [z], c, cv2.LINE_AA, 4); cv2.polylines(im, [z], True, tuple(int(v*.86) for v in c), 1, cv2.LINE_AA, 4); cv2.fillPoly(hh, [z], hv, cv2.LINE_AA, 4)
    c = (im[..., ::-1]/255.)**2.2*(1+.5*(noise(S, S, 500, 500, 2, seed=321)-.5)+.35*(noise(S, S, 3, 4, 5, seed=322)-.5))[..., None]
    return save(out, 'osb', c, hh/255.*1.4, np.full((S, S), .75), (1220/S,)*2, .8, 86)

math_c, math_s = np.cos, np.sin

def rust(out, S=1024):
    """Sheet steel sign face: old cream enamel lost to rust. Tile 3 x 3 m."""
    m = noise(S, S, 5, 5, 7, .66, seed=330); v = noise(S, S, 5, 60, 5, seed=331); g = noise(S, S, 500, 500, 2, seed=332)-.5; f = noise(S, S, 30, 30, 5, .7, seed=333)
    k = np.clip((.5*m+.25*v+.35*f-.44)*7, 0, 1)[..., None]; a = np.clip((f-.35)*2, 0, 1)[..., None]; ru = (lin('7a4526')*(1-a)+lin('9c6234')*a)*(1+.6*g+.5*(m-.5))[..., None]; dark = np.clip((noise(S, S, 24, 24, 5, seed=334)-.62)*5, 0, 1)[..., None]; ru = ru*(1-.6*dark)
    cr = lin('b9ab90')*(1+.3*(v-.5)+.2*g)[..., None]; col = ru*k+cr*(1-k); return save(out, 'rust', col, -k[..., 0]*.6+g*.5*k[..., 0], np.clip(.55+.35*k[..., 0], 0, 1), (3000/S,)*2, .8, 87)

def concrete(out, S=2048):
    """Sidewalk flags 1.5 m square with tooled edges, gum, stains. Tile 6 x 6 m."""
    W = 6000.; mm = (W/S, W/S); y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x+.5)*mm[0]; y = (y+.5)*mm[1]
    i, j = (x//1500).astype(int) % 4, (y//1500).astype(int) % 4; fx, fy = x % 1500, y % 1500; e = np.minimum(np.minimum(fx, 1500-fx), np.minimum(fy, 1500-fy))
    g = noise(S, S, 700, 700, 2, seed=30)-.5; m = noise(S, S, 7, 7, 7, .62, seed=31)-.5; a = noise(S, S, 300, 300, 3, seed=32)-.5; broom = noise(S, S, 512, 14, 2, seed=33)-.5
    tone = np.exp(R.normal(0, .055, (4, 4)))[j, i]; col = lin('a39d92')*(tone*(1+.30*g+.42*m+.22*a+.10*broom))[..., None]
    band = np.clip((62-e)/14, 0, 1)*np.clip((e-5)/3, 0, 1); col *= (1+.05*band)[..., None]
    jn = np.clip((6.5-e)/3, 0, 1); col = col*(1-jn[..., None])+lin('3b3732')*jn[..., None]
    rim = np.exp(-np.maximum(e-6, 0)/26); col *= (1-.20*rim)[..., None]
    gum = np.zeros((S, S), np.float32)
    for _ in range(150): cv2.ellipse(gum, (int(R.integers(20, S-20)), int(R.integers(20, S-20))), (int(R.integers(3, 8)), int(R.integers(3, 7))), 0, 0, 360, float(R.uniform(.3, .9)), -1, cv2.LINE_AA)
    col *= (1-.52*cv2.GaussianBlur(gum, (0, 0), .8))[..., None]
    st = np.clip((noise(S, S, 5, 5, 6, seed=34)-.63)*4, 0, 1); col *= (1-.26*st)[..., None]
    return save(out, 'concrete', col, -jn*7+g*.9+a*.7+broom*.7*(1-band), np.clip(.84+.2*g-.12*st, .4, 1), mm, .75)

def asphalt(out, S=2048):
    a = cv2.imread(str(ROOT/'vendor/asphalt-grain.jpg')); a = cv2.resize(a, (S, S), interpolation=cv2.INTER_AREA).astype(np.float32)/255
    l = (a.mean(2))**2.2; l /= l.mean(); m = noise(S, S, 5, 5, 6, .6, seed=40)-.5; p = noise(S, S, 2, 2, 3, seed=41)-.5
    l = np.clip(1+(l-1)*.9, .15, 3.2)*(1+.45*m+.25*p); col = lin('6b6966')[None, None]*l[..., None]
    n = cv2.imread(str(ROOT/'vendor/asphalt-normal.jpg')); n = cv2.resize(n, (S, S), interpolation=cv2.INTER_AREA)
    c = np.clip(col, 0, 1)**(1/2.2); cv2.imwrite(str(out/'asphalt_c.jpg'), (c[..., ::-1]*255).astype(np.uint8), [1, 88])
    n = n.copy(); n[..., 0] = np.clip(205+30*m*2, 0, 255); cv2.imwrite(str(out/'asphalt_n.jpg'), n, [1, 88]); print('asphalt', col.mean((0, 1)).round(3)); return col.mean((0, 1))

def copper(out, S=1024):
    """Verdigris over brown copper with vertical run-off. Tile 3 x 3 m."""
    m = noise(S, S, 5, 7, 7, .62, seed=50); v = noise(S, S, 3, 70, 4, seed=51); g = noise(S, S, 300, 300, 2, seed=52)-.5; f = noise(S, S, 40, 40, 4, seed=53)-.5
    k = np.clip((.62*m+.38*v-.40)*3.4, 0, 1)[..., None]; col = lin('4b4a3a')*(1-k)+(lin('86b79c')*(1+.5*f)[..., None])*k; col *= (1+.35*g)[..., None]
    wh = np.clip((noise(S, S, 4, 90, 4, seed=54)-.63)*4, 0, 1)[..., None]; col = col*(1-.3*wh)+lin('a9c9b4')*.3*wh
    return save(out, 'copper', col, m*5+g*.7+f*2, np.clip(.62+.25*k[..., 0]+.3*g, .3, 1), (3000/S,)*2, .5)

def plain(out, S=1024):
    """Shared weathered-paint / plaster / metal detail around mid grey (multiplied by each material's colour). Tile 2.5 m."""
    m = noise(S, S, 6, 6, 7, .62, seed=60)-.5; v = noise(S, S, 3, 60, 5, seed=61)-.5; g = noise(S, S, 400, 400, 2, seed=62)-.5
    c = .5*(1+.34*m+.24*v+.18*g); spots = np.clip((noise(S, S, 60, 60, 4, seed=63)-.70)*6, 0, 1); c *= 1-.25*spots
    return save(out, 'plain', np.dstack([c]*3), g*.6+m*1.6, np.clip(.5+.5*g+.5*m, 0, 1), (2500/S,)*2, .6)

def macro(out, S=512):
    a = np.dstack([noise(S, S, 4, 4, 7, .6, seed=70), noise(S, S, 3, 48, 5, .6, seed=71), noise(S, S, 24, 24, 5, .7, seed=72)]); cv2.imwrite(str(out/'macro.png'), (a[..., ::-1]*255).astype(np.uint8))

def detail(out, S=512):
    """Fine surface grain for close range, .42 m per tile, mean .5: sand grains, pinholes, trowel and saw marks. Laid over every wall so nothing goes soft up close."""
    g = noise(S, S, 256, 256, 1, seed=400)-.5; f = noise(S, S, 90, 90, 3, .7, seed=401)-.5; m = noise(S, S, 14, 14, 4, .6, seed=402)-.5; h = .5*g+.7*f+.45*m; pit = np.clip((noise(S, S, 70, 70, 3, .7, seed=403)-.74)*8, 0, 1); h -= .55*pit
    q = np.pad(h, 1, mode='wrap'); dx = q[1:-1, 2:]-q[1:-1, :-2]; dy = q[2:, 1:-1]-q[:-2, 1:-1]; c = np.dstack([.5+.55*h/h.std()*.22, .5-dx*.9, .5+dy*.9]); cv2.imwrite(str(out/'detail.png'), (np.clip(c, 0, 1)[..., ::-1]*255+.5).astype(np.uint8))

def dial(out, S=1024):
    im = np.full((S, S, 3), (206, 224, 232), np.uint8); c = S//2; k = (38, 38, 40)
    n = noise(S, S, 5, 5, 6, seed=80); im = np.clip(im*(.86+.24*n)[..., None], 0, 255).astype(np.uint8)
    cv2.circle(im, (c, c), int(c*.985), k, 12, cv2.LINE_AA); cv2.circle(im, (c, c), int(c*.86), k, 5, cv2.LINE_AA); cv2.circle(im, (c, c), int(c*.55), k, 6, cv2.LINE_AA)
    P = lambda a, r: (int(c+r*c*np.sin(a)), int(c-r*c*np.cos(a)))
    for i in range(60): cv2.line(im, P(i*np.pi/30, .87), P(i*np.pi/30, .965), k, 9 if i % 5 == 0 else 4, cv2.LINE_AA)
    rom = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for i, t in enumerate(rom):
        a = i*np.pi/6; w = {'I': .042, 'V': .085, 'X': .085}; tot = sum(w[q] for q in t); s = -tot/2
        def L(x0, r0, x1, r1, th): cv2.line(im, P(a+x0/.70, r0), P(a+x1/.70, r1), k, th, cv2.LINE_AA)
        for q in t:
            m = s+w[q]/2
            if q == 'I': L(m, .58, m, .83, 13)
            if q == 'V': L(m-.03, .83, m, .58, 15); L(m+.03, .83, m, .58, 6)
            if q == 'X': L(m-.03, .83, m+.03, .58, 15); L(m+.03, .83, m-.03, .58, 6)
            s += w[q]
    cv2.imwrite(str(out/'dial_c.jpg'), im, [1, 90])

def flag(out, W=1024, H=616):
    im = np.zeros((H, W, 3), np.uint8)
    for i in range(13): im[H*i//13:H*(i+1)//13] = (62, 34, 178) if i % 2 == 0 else (236, 238, 240)
    ch, cw = H*7//13, int(W*.4); im[:ch, :cw] = (98, 44, 40)
    for r in range(9):
        for q in range(6 if r % 2 == 0 else 5):
            x = cw*(2*q+1+(r % 2))/12; y = ch*(r+1)/10; p = [(x+(19 if j % 2 == 0 else 7.4)*np.sin(j*np.pi/5), y-(19 if j % 2 == 0 else 7.4)*np.cos(j*np.pi/5)) for j in range(10)]
            cv2.fillPoly(im, [np.array(p, np.int32)], (240, 240, 240), cv2.LINE_AA)
    cv2.imwrite(str(out/'flag_c.jpg'), im, [1, 90])

def rubble(out, S=2048, name='rubble', courses=None):
    """courses = [heights in mm]: regular rock-faced ashlar in those courses instead. Rock-faced grey limestone laid in broken courses of mixed heights and lengths, as on Old City Hall and the older churches. Tile 4.8 x 3.2 m."""
    r = np.random.default_rng(4242); W, H = 4800., 3200.; mm = (W/S, H/S); X = lambda v: int(round(v/mm[0])); Y = lambda v: int(round(v/mm[1])); idm = np.zeros((S, S), np.int32); ed = np.zeros((S, S), np.float32); up = np.zeros((S, S), np.float32); k = 0
    y, x = np.mgrid[0:S, 0:S].astype(np.float32); wx = (noise(S, S, 36, 24, 3, seed=401)-.5)*14; wy = (noise(S, S, 36, 24, 3, seed=402)-.5)*12
    def stone_(x0, x1, y0, y1):
        nonlocal k
        k += 1; a, b, c, d = X(x0), X(x1), Y(y0), Y(y1); cols = np.arange(a, b) % S; e = np.minimum(np.minimum(np.arange(a, b)-a+.5, b-np.arange(a, b)-.5)*mm[0], np.minimum(np.arange(c, d)-c+.5, d-np.arange(c, d)-.5)[:, None]*mm[1])
        idm[c:d, cols] = k; ed[c:d, cols] = e; up[c:d, cols] = ((np.arange(c, d)-c)/(d-c))[:, None]
    hs = r.uniform(210, 400, 11); hs *= H/hs.sum(); z = 0.
    if courses: hs = np.array(courses, float)*H/sum(courses)
    for h in hs:
        ws = []
        while sum(ws) < W-420: ws.append(r.uniform(260, 780))
        ws = np.array(ws)*W/sum(ws); p = r.uniform(0, W)
        for w in ws:
            if not courses and h > 270 and r.random() < .55:                              # two thin stones in place of one tall one
                f = r.uniform(.38, .62); g = r.uniform(.35, .65); stone_(p, p+w, z, z+h*f)
                if w > 480: stone_(p, p+w*g, z+h*f, z+h); stone_(p+w*g, p+w, z+h*f, z+h)
                else: stone_(p, p+w, z+h*f, z+h)
            else: stone_(p, p+w, z, z+h)
            p += w
        z += h
    mp = lambda im, i: cv2.remap(im, ((x+wx/mm[0]) % S).astype(np.float32), ((y+wy/mm[1]) % S).astype(np.float32), i, borderMode=cv2.BORDER_WRAP)
    idm = mp(idm.astype(np.float32), cv2.INTER_NEAREST).astype(int); ed = mp(ed, cv2.INTER_NEAREST); up = mp(up, cv2.INTER_NEAREST); g = noise(S, S, 520, 520, 2, seed=403)-.5; m = noise(S, S, 60, 44, 5, .62, seed=404)-.5; big = noise(S, S, 5, 6, 5, seed=405)-.5; lay = noise(S, S, 150, 26, 4, .6, seed=406)-.5
    P = np.array([lin(h) for h in ('a9a496', 'b4ad9b', '9b968a', 'bdb5a1', 'a59d8b', '8f8b82', 'b0a68f', 'c2bba9')]); n = k+1; pick = P[r.integers(0, len(P), n)]*np.exp(r.normal(0, .10, (n, 1))); f = np.clip((ed-7)/5, 0, 1); f = f*f*(3-2*f); bulge = np.clip((ed-7)/70, 0, 1)**.6
    rel = m*22+lay*13+g*3; col = pick[idm]*(1+.30*g+.42*m+.30*lay+.18*big)[..., None]*(1-.16*(up-.5))[..., None]; st = np.clip((noise(S, S, 4, 40, 5, seed=407)-.60)*3, 0, 1)[..., None]; col = col*(1-.2*st)+lin('5f5a50')*.2*st
    col = col*(.72+.28*np.clip(bulge*1.6, 0, 1))[..., None]; mort = lin('a89f8c')*(1+.4*g+.3*m)[..., None]; col = col*f[..., None]+mort*.72*(1-f)[..., None]
    return save(out, name, col, f*(6+26*bulge+rel*np.clip(bulge*1.5, 0, 1)), np.clip(.84+.2*g, .5, 1), mm, .62)

if __name__ == '__main__':
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); m = {}
    m['brick'] = brick(out, 'brick', [('a07c60', 5), ('937054', 4), ('ae8b6d', 3.5), ('85634a', 2.2), ('b99a7a', 1.5), ('775845', .7), ('a98164', 3)])
    m['stone'] = stone(out); m['concrete'] = concrete(out); m['pale'] = pale(out); m['buff'] = buff(out); m['asphalt'] = asphalt(out); m['copper'] = copper(out); m['plain'] = plain(out); macro(out); dial(out); flag(out)
