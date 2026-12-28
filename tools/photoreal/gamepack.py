"""Photographic buildings for the game: python3 tools/photoreal/gamepack.py [sibley granite] [quick] [tex]

Writes photoreal/<name>/ (mesh.bin.gz, ao.png, meta.json) and photoreal/tex/. The bake is neutral: a white sky and no sun, with the
real neighbours standing around, so photoreal3d.js can light the building at any hour and in any weather.
Needs the real map for the neighbours (node tools/cloud.mjs map)."""
import gzip, json, math, subprocess, sys, cv2, numpy as np
from pathlib import Path
import scene as sc, pack, granite, downtown as dt, mainblock as mb
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[1]; OUT = ROOT/'photoreal'; TMP = Path('/tmp/pr/game'); TMP.mkdir(parents=True, exist_ok=True); MAP = ROOT/'.cloud/map'
QUICK = 'quick' in sys.argv
ang = lambda a, b: math.degrees(math.atan2(b[1]-a[1], b[0]-a[0]))
SITES = {
    'sibley': dict(id='osm-way-108356292', name='Sibley Square', origin=(-826.967, 507.279), deg=ang((-826.967, 507.279), (-734.126, 530.48)), base=11.72, build=sc.sibley, seed=1904,
                   solids=[(24.1, [(0, 0), (95.7, 0), (132, 46.6), (106.1, 112.2), (88.4, 105), (88, 94.8), (56.9, 93.7), (55.6, 103.1), (-3, 101.2), (-1.4, 62.9)]), (50.3, sc.TALL), (45., [(34.7, .65), (42.7, .65), (42.7, 8.65), (34.7, 8.65)])]),
    'granite': dict(id='osm-way-230270675', name='Granite Building', origin=(-1028.013, 447.665), deg=ang((-1028.013, 447.665), (-1001.629, 454.958)), base=8.42, build=granite.granite, seed=1893,
                    solids=[(49.1, [(0, 0), (granite.LM, 0), (granite.LM, granite.LS), (0, granite.LS)])]),
    'clinton': dict(id='osm-way-290747647', name='Main and Clinton corner row', origin=(-867.238, 494.66), deg=ang((-867.238, 494.66), (-845.77, 500.906)), base=11.15, build=dt.clinton_row, seed=1871, dark=True,
                    solids=[(8.6, [(0, 0), (dt.RL, 0), (dt.RL, dt.RD), (0, dt.RD)]), (13.7, [(0, 0), (dt.RL-2.06, 0), (dt.RL, 2.06), (dt.RL, 14.2), (0, 14.2)])]),
    'alliance': dict(id='osm-way-108356291', name='Alliance Building', origin=(-895.79, 457.208), deg=ang((-895.79, 457.208), (-916.767, 451.602)), base=10.19, build=dt.alliance, seed=1926,
                     solids=[(23.8, [(0, 0), (dt.AL, 0), (dt.AL, dt.AD), (0, dt.AD)]), (57., [(0, 0), (11.4, 0), (11.4, dt.AD), (0, dt.AD)])]+[(57., [(11.4, a), (dt.AL, a), (dt.AL, b), (11.4, b)]) for a, b in ((0, 14.2), (26.5, 41.), (52.5, dt.AD))]),
    'national': dict(id='osm-way-508444507', name='National Company Building', origin=(-928.433, 449.653), deg=ang((-928.433, 449.653), (-948.164, 444.087)), base=9.66, build=dt.national, seed=1924, solids=[(25.6, [(0, 0), (dt.NL, 0), (dt.NL, dt.ND), (0, dt.ND)])]),
    'main155': dict(id='osm-way-608019952', name='155 East Main Street', origin=(-948.164, 444.087), deg=ang((-948.164, 444.087), (-961.769, 440.253)), base=9.4, build=dt.main155, seed=1925, solids=[(13., [(0, 0), (14.1, 0), (14.1, 46.), (0, 46.)])]),
    'mainblock': dict(id='osm-way-655507285', also=['osm-way-655507287', 'osm-way-290747645'], name='East Main Street, Stone to Clinton', origin=(-932.325, 474.176), deg=ang((-932.325, 474.176), (-867.238, 494.66)), base=9.96, build=mb.mainblock, seed=1955,
                      solids=[(14.2, [(5.7, 0), (mb.BL, 0), (mb.BL, mb.BD), (5.7, mb.BD)]), (5.8, [(0, 0), (5.7, 0), (5.7, mb.BD), (0, mb.BD)]), (22.4, [(23.6, 0), (32.9, 0), (32.9, 44), (23.6, 44)])]),
    'oneeast': dict(id='osm-way-608182368', name='One East Avenue', origin=(-679.089, 513.115), deg=ang((-679.089, 513.115), (-668.652, 477.662)), base=12.41, build=mb.one_east, seed=1963,
                    solids=[(44., [(0, 0), (mb.EL, 0), (mb.EL, mb.EW), (0, mb.EW)]), (54., [(mb.EL, 1.87), (51.16, 1.87), (51.16, 12.13), (mb.EL, 12.13)]), (8., mb.LOW)]),
}
CLAY = ('cbrick', 'ybrick', 'cobrick', 'crbrick')

def surroundings(site, reach=70):
    """Neighbour prisms from the map, in the building's own frame."""
    s = sc.Scene(); s.k = 12; c, k = math.cos(math.radians(site['deg'])), math.sin(math.radians(site['deg'])); o = np.array(site['origin']); own = np.array(site['solids'][0][1]); lo, hi = own.min(0)-reach, own.max(0)+reach; seen = {site['id'], *site.get('also', [])}; n = 0
    mass = json.load(gzip.open(MAP/'massing.json.gz'))['buildings']
    for f in MAP.glob('chunks/*.gz'):
        _, i, j = map(int, f.name.split('.')[0].split('_'))
        if math.hypot((i+.5)*256-o[0], (j+.5)*256-o[1]) > 420: continue
        for b in json.load(gzip.open(f))['features']:
            if b['kind'] != 'building' or b['id'] in seen: continue
            seen.add(b['id']); p = np.array(b['points'])-o; p = np.c_[p@[c, k], p@[-k, c]]
            if (p.max(0) < lo).any() or (p.min(0) > hi).any(): continue
            m = mass.get(b['id']); h = m['tiers'][-1]['top']-m['base'] if m else float(b.get('height_m') or 6); p = p[:-1] if np.allclose(p[0], p[-1]) else p
            if sum(a[0]*q[1]-q[0]*a[1] for a, q in zip(p, np.roll(p, -1, 0))) < 0: p = p[::-1]
            for a, q in zip(p, np.roll(p, -1, 0)):
                L = float(np.linalg.norm(q-a))
                if L > .2: sc.Wall(s, (*a, 0), (*(q-a), 0)).face(0, L, -3, h, 0, 'proxy', dens=.5)
            m0 = p.mean(0)
            for a, q in zip(p, np.roll(p, -1, 0)): s.quad([(*a, h), (*q, h), (*m0, h), (*m0, h)], 'proxy', dens=.5)
            n += 1
    x0, y0 = lo-60; x1, y1 = hi+60; N = 14
    for i in range(N):
        for j in range(N): a, b = x0+(x1-x0)*i/N, x0+(x1-x0)*(i+1)/N; d, e = y0+(y1-y0)*j/N, y0+(y1-y0)*(j+1)/N; s.quad([(a, d, -.05), (b, d, -.05), (b, e, -.05), (a, e, -.05)], 'proxy', dens=.2)
    print(n, 'neighbours'); return s

def textures():
    import textures as tx
    T = OUT/'tex'; tmp = TMP/'tex'; tmp.mkdir(exist_ok=True); T.mkdir(parents=True, exist_ok=True)
    tx.brick(tmp, 'brick', [('a07c60', 5), ('937054', 4), ('ae8b6d', 3.5), ('85634a', 2.2), ('b99a7a', 1.5), ('775845', .7), ('a98164', 3)]); tx.stone(tmp); tx.pale(tmp); tx.buff(tmp); tx.copper(tmp); tx.plain(tmp); tx.macro(T); tx.common(T); tx.osb(T); tx.rust(T); tx.dial(T); tx.flag(T)
    for n in ('brick', 'stone', 'pale', 'buff', 'copper', 'plain'):
        big = n in ('brick', 'buff'); c = cv2.imread(str(tmp/f'{n}_c.jpg')); m = cv2.imread(str(tmp/f'{n}_n.jpg')).astype(np.float32)/255*2-1; m[..., 0] = np.sqrt(np.clip(1-m[..., 1]**2-m[..., 2]**2, .04, 1))
        if not big: c, m = (cv2.resize(v, (1024, 1024) if n != 'copper' and n != 'plain' else (512, 512), interpolation=cv2.INTER_AREA) for v in (c, m))
        cv2.imwrite(str(T/f'{n}_c.jpg'), c, [1, 86]); cv2.imwrite(str(T/f'{n}_n.jpg'), np.clip((m*.5+.5)*255, 0, 255).astype(np.uint8), [1, 84])
    d = cv2.imread(str(T/'dial_c.jpg')); cv2.imwrite(str(T/'dial_c.jpg'), cv2.resize(d, (512, 512), interpolation=cv2.INTER_AREA), [1, 88])

def one(key):
    site = SITES[key]; sc.rng = np.random.default_rng(site['seed']); s = sc.Scene(); site['build'](s); own = len(s.P); env = surroundings(site)
    for a in ('P', 'N', 'T', 'UV', 'M', 'X', 'D'): getattr(s, a).extend(getattr(env, a))
    P, N, T, UV, M, X, D = sc.arrays(s); Q = len(P); print(key, own, 'quads +', Q-own, 'around it')
    la = np.maximum(np.linalg.norm(P[:, 1]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 3], axis=1)); lb = np.maximum(np.linalg.norm(P[:, 3]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 1], axis=1)); S = 2048
    for k in np.arange(1., .2, -.04):                                          # finest texels that still fit a phone-safe 2048 atlas
        w = np.clip(np.ceil(la/D*k).astype(int)+1, 2, 256); h = np.clip(np.ceil(lb/D*k).astype(int)+1, 2, 256); order = np.lexsort((-w, -h)); order = np.r_[order[order < own], order[order >= own]]; R = np.zeros((Q, 4), np.int32); x = y = rh = 0
        for q in order:
            if q == order[own]: y += rh; x = rh = 0; used = y
            if x+w[q] > S: x = 0; y += rh; rh = 0
            rh = max(rh, h[q]); R[q] = x, y, w[q], h[q]; x += w[q]
        if y+rh <= S: break
    used = (used+3)//4*4; print('atlas', S, 'x', used, 'scale', round(float(k), 2))
    mm = {n: v for n, v in pack.means(OUT/'tex_means').items()} if False else {}
    for n in ('brick', 'stone', 'pale', 'buff', 'copper', 'flaked', 'osb', 'rust'): a = cv2.imread(str(OUT/'tex'/f'{n}_c.jpg'))[..., ::-1]/255.; mm[n] = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4).mean((0, 1))
    alb = np.zeros((Q, 4), np.float32)
    for i, n in enumerate(sc.MATS):
        c = mm['brick']*[1.3, 1.06, .74] if n == 'orange' else mm['stone']*1.25 if n == 'lime' else mm[n] if n in mm else np.array([.4, .35, .35]) if n in ('flag', 'dial') else np.array([.06]*3) if n == 'glass' else np.array([.3]*3) if n in ('concrete', 'asphalt', 'proxy') else pack.hexl(pack.TINT[n])
        alb[M == i, :3] = c; alb[M == i, 3] = n == 'flag'
    P.tofile(TMP/'P.f32'); N.tofile(TMP/'N.f32'); R.tofile(TMP/'rect.i32'); alb.tofile(TMP/'alb.f32'); np.ones((8, 16, 3), np.float32).tofile(TMP/'sky.f32')
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', str(HERE/'bake.c'), '-lm', '-o', str(TMP/'bake')])
    subprocess.check_call([str(TMP/'bake'), str(TMP), str(S), '0', '0', '1', '0', '0', '0', '16', '8', *(('1', '16', '32') if QUICK else ('1', '64', '200'))])
    L = np.fromfile(TMP/'light.f32', np.float32).reshape(S, S, 3)[:used].mean(2); nz = np.zeros((used, S), np.float32)
    for q in range(own): x, y, a, b = R[q]; nz[y:y+b, x:x+a] = N[q, :, 2].mean()
    ao = np.clip(L/((1+nz)/2+(1-nz)/2*.28), 0, 1)**.62; d = OUT/key; d.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(d/'ao.png'), (ao*63+.5).astype(np.uint8)*4, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    big = (M[:own] == sc.MATS.index('glass')) | ((np.maximum(la, lb)[:own] > .35) & (np.minimum(la, lb)[:own] > .075)); o = np.lexsort((~big, M[:own])); far = big[o]      # small parts go last in each group: far away they are not drawn
    P, N, UV, M, X, R = P[o], N[o], UV[o], M[o], X[o], R[o]
    dt = np.dtype([('p', '<f4', 3), ('uv', '<f4', 2), ('n', 'i1', 4), ('l', '<u2', 2), ('x', 'u1', 4)]); a = np.zeros((own, 4), dt)          # 32 bytes; axes as in the game: x east, y up, z south
    a['p'] = np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); a['uv'] = UV; a['n'][..., :3] = np.round(np.stack([N[..., 0], N[..., 2], -N[..., 1]], -1)*127)
    cx = np.stack([R[:, 0]+.5, R[:, 0]+R[:, 2]-.5, R[:, 0]+R[:, 2]-.5, R[:, 0]+.5], 1); cy = np.stack([R[:, 1]+.5, R[:, 1]+.5, R[:, 1]+R[:, 3]-.5, R[:, 1]+R[:, 3]-.5], 1); a['l'][..., 0] = np.round(cx/S*65535); a['l'][..., 1] = np.round(cy/used*65535); a['x'] = X
    (d/'mesh.bin.gz').write_bytes(gzip.compress(a.tobytes(), 9, mtime=0)); c, k = math.cos(math.radians(site['deg'])), math.sin(math.radians(site['deg'])); W = lambda p: [round(site['origin'][0]+p[0]*c-p[1]*k, 3), round(site['origin'][1]+p[0]*k+p[1]*c, 3)]
    json.dump(dict(id=site['id'], name=site['name'], origin=site['origin'], deg=round(site['deg'], 4), base=site['base'], quads=own, dark=bool(site.get('dark')), also=site.get('also', []), groups=[dict(mat=n, start=int(np.searchsorted(M, i)), count=int((M == i).sum()), far=int((far & (M == i)).sum())) for i, n in enumerate(sc.MATS) if (M == i).any()],
                   solids=[dict(top=t, ring=[W(p) for p in r]+[W(r[0])]) for t, r in site['solids']], tint={n: pack.hexl(v).round(4).tolist() for n, v in pack.TINT.items()}), open(d/'meta.json', 'w'), separators=(',', ':'))
    print(key, [f'{f.name} {f.stat().st_size//1024} KB' for f in d.iterdir()])

if __name__ == '__main__':
    if 'tex' in sys.argv or not (OUT/'tex/common_c.jpg').exists(): textures()
    for k in [a for a in sys.argv[1:] if a in SITES] or SITES: one(k)
    json.dump([dict(key=k, id=v['id']) for k, v in SITES.items() if (OUT/k/'meta.json').exists()], open(OUT/'index.json', 'w'))
