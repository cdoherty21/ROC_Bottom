"""Photographic buildings for the game: python3 tools/photoreal/gamepack.py [sibley granite] [quick] [tex] [cells]

Writes photoreal/<name>/ (far.bin.gz, near.bin.gz, ao.webp, meta.json) and photoreal/tex/. Unchanged buildings are skipped. The bake is neutral: a white sky and no sun, with the
real neighbours standing around, so photoreal3d.js can light the building at any hour and in any weather.
Needs the real map for the neighbours (node tools/cloud.mjs map)."""
import functools, gzip, hashlib, importlib, shutil, json, math, os, subprocess, sys, cv2, numpy as np
from pathlib import Path
import scene as sc, pack, granite, downtown as dt, mainblock as mb, midtown as mt, fourcorners as fc, towers as tw, deco as de, westmain as wm, civic as cv, fitzhugh as fh, cityblock as cb
HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[1]; OUT = ROOT/'photoreal'; TMP = Path(os.environ.get('ROC_TMP', '/tmp/pr/game')); TMP.mkdir(parents=True, exist_ok=True); MAP = Path(os.environ.get('ROC_PREPARED_MAP', str(ROOT/'.cloud/map')))
QUICK = 'quick' in sys.argv; NEED = [] if 'plan' in sys.argv else None                # plan: only list what must be lit again
@functools.lru_cache(400)
def read(f): return json.load(gzip.open(f))
box = lambda x0, x1, y0, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
ang = lambda a, b: math.degrees(math.atan2(b[1]-a[1], b[0]-a[0]))
SITES = {
    'sibley': dict(id='osm-way-108356292', name='Sibley Square', origin=(-826.967, 507.279), deg=ang((-826.967, 507.279), (-734.126, 530.48)), base=11.72, build=sc.sibley, seed=1904,
                   solids=[(24.1, [(0, 0), (95.7, 0), (132, 46.6), (106.1, 112.2), (88.4, 105), (88, 94.8), (56.9, 93.7), (55.6, 103.1), (-3, 101.2), (-1.4, 62.9)]), (50.3, sc.TALL), (45., [(34.7, .65), (42.7, .65), (42.7, 8.65), (34.7, 8.65)])]),
    'granite': dict(id='osm-way-230270675', name='Granite Building', origin=(-1028.013, 447.665), deg=ang((-1028.013, 447.665), (-1001.629, 454.958)), base=8.42, build=granite.granite, seed=1893,
                    solids=[(49.1, [(0, 0), (granite.LM, 0), (granite.LM, granite.LS), (0, granite.LS)])]),
    'clinton': dict(id='osm-way-290747647', name="Harper's Corner", origin=(-867.238, 494.66), deg=ang((-867.238, 494.66), (-845.77, 500.906)), base=11.15, build=dt.harpers, seed=1871,
                    solids=[(8.6, [(0, 0), (dt.RL, 0), (dt.RL, dt.RD), (0, dt.RD)]), (13.7, [(0, 0), (dt.RL-2.06, 0), (dt.RL, 2.06), (dt.RL, 14.2), (0, 14.2)])]),
    'alliance': dict(id='osm-way-108356291', name='Alliance Building', origin=(-895.79, 457.208), deg=ang((-895.79, 457.208), (-916.767, 451.602)), base=10.19, build=dt.alliance, seed=1926,
                     solids=[(23.8, [(0, 0), (dt.AL, 0), (dt.AL, dt.AD), (0, dt.AD)]), (57., [(0, 0), (11.4, 0), (11.4, dt.AD), (0, dt.AD)])]+[(57., [(11.4, a), (dt.AL, a), (dt.AL, b), (11.4, b)]) for a, b in ((0, 14.2), (26.5, 41.), (52.5, dt.AD))]),
    'national': dict(id='osm-way-508444507', name='National Company Building', origin=(-928.433, 449.653), deg=ang((-928.433, 449.653), (-948.164, 444.087)), base=9.66, build=dt.national, seed=1924, solids=[(25.6, [(0, 0), (dt.NL, 0), (dt.NL, dt.ND), (0, dt.ND)])]),
    'main155': dict(id='osm-way-608019952', name='155 East Main Street', origin=(-948.164, 444.087), deg=ang((-948.164, 444.087), (-961.769, 440.253)), base=9.4, build=dt.main155, seed=1925, solids=[(13., [(0, 0), (14.1, 0), (14.1, 46.), (0, 46.)])]),
    'mainblock': dict(id='osm-way-655507285', also=['osm-way-655507287', 'osm-way-290747645'], name='East Main Street, Stone to Clinton', origin=(-932.325, 474.176), deg=ang((-932.325, 474.176), (-867.238, 494.66)), base=9.96, build=mb.mainblock, seed=1955,
                      solids=[(14.2, [(5.7, 0), (mb.BL, 0), (mb.BL, mb.BD), (5.7, mb.BD)]), (2.05, [(0, 0), (5.7, 0), (5.7, .6), (0, .6)]), (22.4, [(23.6, 0), (32.9, 0), (32.9, 44), (23.6, 44)])]),
    'oneeast': dict(id='osm-way-608182368', name='One East Avenue', origin=(-679.089, 513.115), deg=ang((-679.089, 513.115), (-668.652, 477.662)), base=12.41, build=mb.one_east, seed=1963,
                    solids=[(44., [(0, 0), (mb.EL, 0), (mb.EL, mb.EW), (0, mb.EW)]), (54., [(mb.EL, 1.87), (51.16, 1.87), (51.16, 12.13), (mb.EL, 12.13)]), (8., mb.LOW)]),
    'main245': dict(id='osm-way-530960616', name='245 East Main Street', origin=mt.DC[0], deg=ang(mt.DC[0], mt.DC[1]), base=11.45, build=mt.main245, seed=2016, solids=[(15.6, mt.DO)]),
    'seneca': dict(id='osm-way-293094659', name='Seneca Building', origin=mt.SB[0], deg=ang(mt.SB[0], mt.SB[1]), base=11.57, build=mt.seneca, seed=2013, solids=[(14.6, mt.SO), (20., [(12, 14), (44, 14), (44, 41), (12, 41)])]),
    'wilder': dict(id='osm-way-135715067', name='Wilder Building', origin=fc.WP[0], deg=ang(fc.WP[0], fc.WP[1]), base=1.78, build=fc.wilder, seed=1888, light='2', solids=[(44., fc.WO)]),
    'main17': dict(id='osm-way-136719300', name='17 East Main Street', origin=fc.MP[0], deg=ang(fc.MP[0], fc.MP[1]), base=1.58, build=fc.main17, seed=1960, light='2', solids=[(20.6, fc.MO)]),
    'powers': dict(id='osm-way-108360405', name='Powers Building', origin=fc.PP[0], deg=ang(fc.PP[0], fc.PP[1]), base=2.12, build=fc.powers, seed=1869, solids=[(38., fc.PQ), (57., [(13.5, 4.1), (21.7, 4.1), (21.7, 12.3), (13.5, 12.3)])]),
    'firstfed': dict(id='osm-way-108356814', name='First Federal Plaza', origin=tw.FP[0], deg=ang(tw.FP[0], tw.FP[1]), base=tw.BASE, build=tw.firstfed, seed=1976, solids=[(9.8, tw.FO), (79., tw.TO), (89.9, tw.RINGO)]),
    'crossroads': dict(id='osm-way-108360411', name='Crossroads Building', origin=tw.CP[0], deg=ang(tw.CP[0], tw.CP[1]), base=1.75, build=tw.crossroads, seed=1969, solids=[(58., tw.CO)]),
    'executive': dict(id='osm-relation-1538287', name='Executive Building', origin=tw.XP[0], deg=ang(tw.XP[0], tw.XP[1]), base=2.08, build=tw.executive, seed=1910, solids=[(32.6, tw.XO)]),
    'reynolds': dict(id='osm-way-108360412', name='Reynolds Arcade', origin=de.RP[0], deg=ang(de.RP[0], de.RP[1]), base=de.RB, build=de.reynolds, seed=1932, solids=[(8.2, de.RO), (34.5, de.RWING), (21.7, de.RREAR), (45., [(12.2, 11.8), (20.8, 11.8), (20., 20.), (13.2, 20.)])]),
    'talman': dict(id='osm-way-136719312', name='Talman Building', origin=wm.AP[0], deg=ang(wm.AP[0], wm.AP[1]), base=wm.AB, build=wm.talman, seed=1847, solids=[(21., wm.AO)]),
    'uniontrust': dict(id='osm-way-555606757', also=['osm-way-555606758'], name='Union Trust Building', origin=wm.VP[0], deg=ang(wm.VP[0], wm.VP[1]), base=wm.VB, build=wm.uniontrust, seed=1899, solids=[(40.7, wm.VO)]),
    'telesca': dict(id='osm-way-135714936', name='Telesca Center for Justice', origin=wm.JP[0], deg=ang(wm.JP[0], wm.JP[1]), base=wm.JB, build=wm.telesca, seed=2005, solids=[(39.8, wm.JO)]),
    'monroe': dict(id='osm-way-136715071', name='Monroe Building', origin=cv.EP[0], deg=ang(cv.EP[0], cv.EP[1]), base=cv.EB, build=cv.monroe, seed=1958, clear=[cv.EO], solids=[(15.2, cv.ELOW)]+[(5.3, q) for q in cv.EPOST]),
    'county': dict(id='osm-way-108352079', also=['osm-way-136716422'], name='Monroe County Office Building', origin=cv.CP[0], deg=ang(cv.CP[0], cv.CP[1]), base=cv.CB, build=cv.county, seed=1894, solids=[(27.6, cv.CO), (10.4, cv.XO)]+[(7., q) for q in cv.CPIER]),
    'cityhall': dict(id='osm-way-108356294', also=['osm-way-627669172'], name='Old City Hall', origin=cv.HP[0], deg=ang(cv.HP[0], cv.HP[1]), base=cv.HB, build=cv.cityhall, seed=1875, solids=[(28.2, cv.HO), (22., cv.HWING), (43.6, cv.HTOW)]),
    'academy': dict(id='osm-way-136715634', name='Academy Building', origin=cv.YP[0], deg=ang(cv.YP[0], cv.YP[1]), base=cv.YB, build=cv.academy, seed=1873, solids=[(20.8, cv.YO), (30., cv.YTOW)]),
    'church': dict(id='osm-way-136715906', name='St. Luke and St. Simon Cyrene', origin=fh.LP[0], deg=ang(fh.LP[0], fh.LP[1]), base=fh.LB, build=fh.church, seed=1824, solids=[(13.6, fh.LNAVE), (21., fh.LTOW), (29.5, box(fh.LC-2.6, fh.LC+2.6, fh.TW-2.6, fh.TW+2.6)), (1.85, box(-.4, fh.LL+.4, -1.7, fh.NF))]),
    'terminal': dict(id='osm-way-108352137', name='Terminal Building', origin=fh.TP[0], deg=ang(fh.TP[0], fh.TP[1]), base=fh.TB, build=fh.terminal, seed=1924, solids=[(29.2, fh.TO)]),
    'watts': dict(id='osm-way-108352146', name='Ebenezer Watts Building and House', origin=fh.WP[0], deg=ang(fh.WP[0], fh.WP[1]), base=fh.WB, build=fh.watts, seed=1825, solids=[(32.4, fh.WO), (8.2, fh.WHOUSE), (4.4, fh.WLINK)]+[(6.7, q) for q in fh.WPOST]),
    'cityplace': dict(id='osm-way-108352090', name='City Place (Duffy-Powers Building)', origin=fh.DP_[0], deg=ang(fh.DP_[0], fh.DP_[1]), base=fh.DB, build=fh.cityplace, seed=1906, solids=[(36.6, fh.DO)]),
    'newcityhall': dict(id='osm-way-108278437', also=['osm-way-136719301', 'osm-way-555604800'], name='Rochester City Hall', origin=cb.NP[0], deg=ang(cb.NP[0], cb.NP[1]), base=cb.NB, build=cb.newcityhall, seed=1889, solids=[(20.6, cb.NBODY), (37.5, cb.NTOW), (8.4, cb.NLINK), (16.6, cb.NANX)]+[(9., q) for q in cb.NPORT], clear=[cb.NCLEAR]),
    'garage': dict(id='osm-way-108278446', name='Sister Cities Garage', origin=cb.GP[0], deg=ang(cb.GP[0], cb.GP[1]), base=cb.GB, build=cb.garage, seed=1990, solids=[(18.9, cb.GO)]),
    'hoj': dict(id='osm-way-108352143', also=['osm-relation-7946081'], name='Hall of Justice', origin=cb.JP[0], deg=ang(cb.JP[0], cb.JP[1]), base=cb.JB, build=cb.hoj, seed=1963, solids=[(34.4, cb.JHIGH), (12.3, cb.JO), (21.9, cb.JMID), (21.9, cb.JBAND), (10.2, cb.JDRUM)]),
    'timessq': dict(id='osm-way-108360410', name='Times Square Building', origin=de.QP[0], deg=ang(de.QP[0], de.QP[1]), base=de.QB, build=de.timessq, seed=1929, solids=[(43.9, de.QO), (49., de.QT), (66., [(de.CX-5.8, de.CY-5.8), (de.CX+5.8, de.CY-5.8), (de.CX+5.8, de.CY+5.8), (de.CX-5.8, de.CY+5.8)])]),
}
# Newer buildings bring everything in two files of their own, so several can be written at the same time: sites/<key>.py (SITE, and optionally PAINT, ROUGH, TINT, PAVE)
# and sites/<key>.json (place, photos, views, evidence). See sites/README.md.
import rooftops, streetlife                                                     # units on the roofs, small things on the sidewalk: shared paints
pack.TINT.update(rooftops.TINT); pack.TINT.update(streetlife.TINT)
OWN = {f.stem: importlib.import_module('sites.'+f.stem) for f in sorted((HERE/'sites').glob('*.py')) if not f.stem.startswith('_')}; BASE = len(sc.MATS)
for k, m in OWN.items():
    assert k not in SITES, k+' twice'; SITES[k] = m.SITE
    for n, v in getattr(m, 'TINT', {}).items(): assert n.startswith(k) and n not in pack.TINT, n+': name new colours <key>_something'; pack.TINT[n] = v
    for n in sorted({*getattr(m, 'TINT', {}), *getattr(m, 'PAINT', {})}): sc.MAT[n] = len(sc.MATS); sc.MATS.append(n)
import homes                                                                     # whole neighborhoods from public records: areas/*.json
HOMES, (_t, _p, _r) = homes.sites(); assert not set(HOMES) & set(SITES); SITES.update(HOMES); pack.TINT.update(_t)
CLAY = ('cbrick', 'ybrick', 'cobrick', 'crbrick', 'pbrick', 'tbrick', 'mbrick', 'obrick', 'wbrick', 'slates', 'sbrick', 'longbrick', 'gbrick', 'ubrick', 'abrick', 'nbrick', 'gorange')

def surroundings(site, reach=70):
    """Neighbour prisms from the map, in the building's own frame."""
    s = sc.Scene(); s.k = 12; c, k = math.cos(math.radians(site['deg'])), math.sin(math.radians(site['deg'])); o = np.array(site['origin']); own = np.array(site['solids'][0][1]); lo, hi = own.min(0)-reach, own.max(0)+reach; seen = {site['id'], *site.get('also', [])}; n = 0
    mass = read(MAP/'massing.json.gz')['buildings']; done = {i: q for q in SITES.values() for i in [q['id'], *q.get('also', [])]}
    def block(p, h):
        if sum(a[0]*q[1]-q[0]*a[1] for a, q in zip(p, np.roll(p, -1, 0))) < 0: p = p[::-1]
        for a, q in zip(p, np.roll(p, -1, 0)):
            L = float(np.linalg.norm(q-a))
            if L > .2: sc.Wall(s, (*a, 0), (*(q-a), 0)).face(0, L, -3, h, 0, 'proxy', dens=.5)
        m0 = p.mean(0)
        for a, q in zip(p, np.roll(p, -1, 0)): s.quad([(*a, h), (*q, h), (*m0, h), (*m0, h)], 'proxy', dens=.5)
    for f in MAP.glob('chunks/*.gz'):
        _, i, j = map(int, f.name.split('.')[0].split('_'))
        if math.hypot((i+.5)*256-o[0], (j+.5)*256-o[1]) > 420: continue
        for b in read(f)['features']:
            if b['kind'] != 'building' or b['id'] in seen: continue
            seen.add(b['id']); p = np.array(b['points'])-o; p = np.c_[p@[c, k], p@[-k, c]]
            if (p.max(0) < lo).any() or (p.min(0) > hi).any(): continue
            if b['id'] in done:                                            # a finished building: its own solids, not the raw LiDAR (which can catch a taller neighbour)
                q = done[b['id']]; e, g = math.cos(math.radians(q['deg'])), math.sin(math.radians(q['deg'])); seen.update([q['id'], *q.get('also', [])]); n += 1
                for h, pts, *_ in q['solids']: v = np.array(pts, float); v = np.c_[v@[e, -g], v@[g, e]]+np.array(q['origin'])-o; block(np.c_[v@[c, k], v@[-k, c]], h+q['base']-site['base'])
                continue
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
        for j in range(N): a, b = x0+(x1-x0)*i/N, x0+(x1-x0)*(i+1)/N; d, e = y0+(y1-y0)*j/N, y0+(y1-y0)*(j+1)/N; z = site.get('floor', -.05); s.quad([(a, d, z), (b, d, z), (b, e, z), (a, e, z)], 'proxy', dens=.2)
    print(n, 'neighbours'); return s

def textures():
    """Colour pictures are WebP at full size (Low shrinks them while loading); joints and relief stay 4:4:4 JPEG, because WebP blurs their colour channels."""
    import textures as tx
    T = OUT/'tex'; tmp = TMP/'tex'; tmp.mkdir(exist_ok=True); T.mkdir(parents=True, exist_ok=True); [f.unlink() for f in T.iterdir()]
    tx.brick(tmp, 'brick', [('a07c60', 5), ('937054', 4), ('ae8b6d', 3.5), ('85634a', 2.2), ('b99a7a', 1.5), ('775845', .7), ('a98164', 3)]); tx.stone(tmp); tx.pale(tmp); tx.buff(tmp); tx.copper(tmp); tx.plain(tmp); tx.macro(tmp); tx.dial(tmp); tx.flag(tmp); tx.common(tmp); tx.osb(tmp); tx.rust(tmp); tx.detail(tmp); tx.rubble(tmp); tx.rubble(tmp, name='rockface', courses=[430, 310, 430, 430, 310, 430, 430, 430])
    size = {'copper': 512, 'plain': 512, 'dial': 512}; web = lambda n, im, q=86: cv2.imwrite(str(T/f'{n}.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, q]); fit = lambda im, w: im if im.shape[1] <= w else cv2.resize(im, (w, w*im.shape[0]//im.shape[1]), interpolation=cv2.INTER_AREA)
    for f in sorted(tmp.glob('*_c.jpg')): n = f.name[:-6]; web(n+'_c', fit(cv2.imread(str(f)), size.get(n, 2048)))
    for f in sorted(tmp.glob('*_n.jpg')):
        n = f.name[:-6]; m = cv2.imread(str(f)).astype(np.float32)
        if n not in ('common', 'osb', 'rust'): v = m/255*2-1; v[..., 0] = np.sqrt(np.clip(1-v[..., 1]**2-v[..., 2]**2, .04, 1)); m = np.clip((v*.5+.5)*255, 0, 255)
        cv2.imwrite(str(T/f'{n}_n.jpg'), fit(m.astype(np.uint8), size.get(n, 2048 if n in ('brick', 'buff') else 1024)), [1, 84, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])
    web('macro', cv2.imread(str(tmp/'macro.png')), 92); web('detail', cv2.imread(str(tmp/'detail.png')), 92)

BAKE = 2                                                                       # raise when bake.c or the light settings change
def geometry(key):
    """The building's quads and a fingerprint of them: an unchanged building is never baked twice."""
    site = SITES[key]; sc.rng = np.random.default_rng(site['seed']); s = sc.Scene(); site['build'](s); rooftops.add(s, key); a = sc.arrays(s); h = hashlib.sha1((f'{BAKE} {site["origin"]} {site["deg"]:.4f}'+site.get('light', '')).encode())
    for v in (np.round(a[0], 3), np.round(a[3], 3), a[4].astype(np.uint8) if a[4].max() < BASE else np.array([hashlib.md5(n.encode()).digest()[0] if i >= BASE else i for i, n in enumerate(sc.MATS)], np.uint8)[a[4]], a[5]): h.update(np.ascontiguousarray(v+0).tobytes())
    if s.shrubs: h.update(json.dumps(s.shrubs, separators=(',', ':')).encode())
    return s, len(s.P), h.hexdigest()[:16]

TRIED = ROOT/'.cloud/preview/photoreal'                                          # what a trial run on another branch has already lit (branch preview-buildings)
def adopt(key, fits):
    """Take a building from the trial run when it is exactly this one, so nothing is lit twice."""
    f = TRIED/key/'meta.json'
    if not f.exists() or not (TRIED/key/'ao.webp').exists() or not fits(json.load(open(f))): return False
    shutil.rmtree(OUT/key, ignore_errors=True); shutil.copytree(TRIED/key, OUT/key); print(key, 'taken from the trial run', file=sys.stderr); return True

def one(key, force=False):
    site = SITES[key]; f = OUT/key/'meta.json'; old = json.load(open(f)) if f.exists() else {}
    if site.get('quick') and not force and old.get('quick') == site['quick'] and old.get('look') == HOMELOOK and (OUT/key/'ao.webp').exists(): return
    if site.get('quick') and not force and adopt(key, lambda m: m.get('quick') == site['quick'] and m.get('look') == HOMELOOK): return
    if NEED is not None and not old and not (TRIED/key).exists(): NEED.append(key); return
    s, own, digest = geometry(key)
    if not force and old.get('src') != digest and adopt(key, lambda m: m.get('src') == digest): old = json.load(open(f))
    same = not force and old.get('src') == digest and (OUT/key/'ao.webp').exists(); look = hashlib.sha1(repr((PAINT, ROUGH, sorted(OLD), TEX, sorted(pack.TINT.items()))).encode()).hexdigest()[:12] if not site.get('quick') else HOMELOOK
    if NEED is not None:
        if not same: NEED.append(key)
        return
    if same and old.get('look') == look: print(key, 'unchanged'); return
    if not all(np.isfinite(np.asarray(v, float)).all() for v in (s.P, s.UV)) or not math.isfinite(site['base']) or not np.isfinite(np.asarray(s.shrubs, float)).all(): raise SystemExit(f'{key}: broken numbers in the geometry')
    env = surroundings(site)
    for a in ('P', 'N', 'T', 'UV', 'M', 'X', 'D'): getattr(s, a).extend(getattr(env, a))
    P, N, T, UV, M, X, D = sc.arrays(s); Q = len(P); print(key, own, 'quads +', Q-own, 'around it')
    la = np.maximum(np.linalg.norm(P[:, 1]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 3], axis=1)); lb = np.maximum(np.linalg.norm(P[:, 3]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 1], axis=1)); S = 2048
    for k in np.arange(site.get('fine', 1.), .2, -.04):                                          # finest texels that still fit a phone-safe 2048 atlas
        w = np.clip(np.ceil(la/D*k).astype(int)+1, 2, 256); h = np.clip(np.ceil(lb/D*k).astype(int)+1, 2, 256); order = np.lexsort((-w, -h)); order = np.r_[order[order < own], order[order >= own]]; R = np.zeros((Q, 4), np.int32); x = y = rh = 0
        for q in order:
            if q == order[own]: y += rh; x = rh = 0; used = y
            if x+w[q] > S: x = 0; y += rh; rh = 0
            rh = max(rh, h[q]); R[q] = x, y, w[q], h[q]; x += w[q]
        if y+rh <= S: break
    used = (used+3)//4*4; print('atlas', S, 'x', used, 'scale', round(float(k), 2))
    if same and old.get('atlas') == [S, int(used)]: print(key, 'repainted, light kept'); write(key, site, P[:own], N[:own], UV[:own], M[:own], X[:own], R, used, digest, look, s.shrubs); return
    mm = {}
    for n in ('brick', 'stone', 'pale', 'buff', 'copper', 'flaked', 'osb', 'rust', 'rubble', 'rockface'): a = cv2.imread(str(OUT/'tex'/f'{n}_c.webp'))[..., ::-1]/255.; mm[n] = np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4).mean((0, 1))
    alb = np.zeros((Q, 4), np.float32)
    for i, n in enumerate(sc.MATS):
        c = mm['brick']*[1.3, 1.06, .74] if n == 'orange' else mm['stone']*1.25 if n == 'lime' else mm[n] if n in mm else np.array([.4, .35, .35]) if n in ('flag', 'dial') else np.array([.06]*3) if n == 'glass' else np.array([.3]*3) if n in ('concrete', 'asphalt', 'proxy') else pack.hexl(pack.TINT[n])
        alb[M == i, :3] = c; alb[M == i, 3] = n == 'flag'
    P.tofile(TMP/'P.f32'); N.tofile(TMP/'N.f32'); R.tofile(TMP/'rect.i32'); alb.tofile(TMP/'alb.f32'); np.ones((8, 16, 3), np.float32).tofile(TMP/'sky.f32')
    subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', str(HERE/'bake.c'), '-lm', '-o', str(TMP/'bake')])
    subprocess.check_call([str(TMP/'bake'), str(TMP), str(S), '0', '0', '1', '0', '0', '0', '16', '8', *(('1', '16', '32') if QUICK else site.get('rays', ('1', '64', '200')))])
    L = np.fromfile(TMP/'light.f32', np.float32).reshape(S, S, 3)[:used].mean(2); nz = np.zeros((used, S), np.float32)
    for q in range(own): x, y, a, b = R[q]; nz[y:y+b, x:x+a] = N[q, :, 2].mean()
    ao = np.clip(L/((1+nz)/2+(1-nz)/2*.28), 0, 1)**.62; d = OUT/key; d.mkdir(parents=True, exist_ok=True); cv2.imwrite(str(d/'ao.webp'), (ao*63+.5).astype(np.uint8)*4, [cv2.IMWRITE_WEBP_QUALITY, 80])
    write(key, site, P[:own], N[:own], UV[:own], M[:own], X[:own], R, used, digest, look, s.shrubs)

# ---- file format 2. Quads are grouped by picture, not by paint: the paint colour, roughness and weathering travel with each quad, so a building needs
# one draw per picture. Each building is two files: `far` (what can be seen from down the street, always loaded first) and `near` (sills, mouldings, sash bars).
# name: picture, colour multiplier or factor on the paint colour, roughness, weathering, metal
TEX = {'rockface': (4.8, 3.2), 'rubble': (4.8, 3.2), 'brick': (4.88, 3.2), 'stone': (4.8, 3.2), 'pale': (4.8, 3.3), 'buff': (4.88, 3.2), 'copper': (3, 3), 'dial': (1, 1), 'flag': (1, 1), 'plain': (2.5, 2.5), 'flaked': (4.88, 3.25), 'osb': (1.22, 1.22), 'rust': (3, 3), 'painted': (2.44, 1.625), 'common': (2.44, 1.625)}
PAINT = {'brock': ('rockface', [.88, .47, .33], .9, .7), 'bsmooth': ('pale', [.80, .44, .31], .88, .7), 'hconc': ('pale', [1.36, 1.18, .93], .85, .7), 'hbase': ('stone', [1.32, 1.12, .82], .86, .7),
         'cwhite': ('pale', [1.72, 1.62, 1.38], .8, 1), 'cbrown': ('pale', [.74, .47, .37], .9, .7), 'bstoner': ('rubble', [1.08, .90, .70], .92, .7), 'tlime': ('stone', [1.72, 1.58, 1.28], .84, 1), 'gterra': ('pale', [1.95, 1.9, 1.76], .42, .45), 'castone': ('pale', [1.05, 1.0, .93], .85, 1), 'ypaint': ('painted', 4.6, .75, .7),
         'cstone': ('pale', [1.56, 1.52, 1.40], .82, 1), 'gstone': ('rubble', [1.22, 1.21, 1.16], .9, .45), 'hstone': ('pale', [1.02, .93, .74], .88, 1), 'ochre': ('pale', [1.22, 1.03, .72], .88, 1), 'mmarble': ('stone', [2.3, 2.28, 2.18], .55, .45), 'acream': ('pale', [1.5, 1.38, 1.08], .85, 1),
         'ustone': ('pale', [1.16, .82, .64], .9, 1), 'indiana': ('stone', [1.5, 1.42, 1.26], .86, 1), 'brick': ('brick', [1.22, 1.20, 1.16], .88, 1), 'orange': ('brick', [1.58, 1.27, .86], .88, 1), 'stone': ('stone', [1.2]*3, .85, 1), 'lime': ('stone', [1.7, 1.72, 1.75], .85, .45), 'pale': ('pale', [1.3, 1.29, 1.28], .72, 1), 'brown': ('pale', [.62, .40, .30], .92, .7),
         'buff': ('buff', [1.62, 1.60, 1.52], .88, 1), 'copper': ('copper', [1.]*3, .7, 0), 'dial': ('dial', [1.]*3, .5, 0), 'flag': ('flag', [1.]*3, .8, 0), 'flaked': ('flaked', [1.3, 1.28, 1.26], .86, 1), 'osb': ('osb', [1.35]*3, .8, 0), 'rust': ('rust', [1.3]*3, .8, 0), 'rstone': ('pale', [.86, .63, .54], .92, 1), 'bstone': ('pale', [.98, .84, .66], .92, 1), 'rbrick': ('painted', 4.6, .75, 1), 'gbrick': ('painted', 4.6, .8, .7), **{k: ('common', 4.6, .88, 1) for k in CLAY}}
ROUGH = {'hgreenm': .45, 'hgreend': .5, 'rustmetal': .55, 'gteal': .5, 'gblue': .45, 'belfry': .6, 'oakdoor': .55, 'tracery': .6, 'awnblack': .75, 'watrim': .6, 'stmarble': .45, 'mgran': .3, 'hroof': .5, 'clockg': .35, 'hbrown': .6, 'hgreen': .5, 'iron': .58, 'tower': .6, 'marble': .28, 'marblew': .4, 'cornice': .6, 'frame': .55, 'black': .5, 'steel': .4, 'bronze': .45, 'yellow': .4, 'panel': .42, 'mint': .58, 'blush': .58, 'white': .58, 'salmon': .6, 'gblock': .12, 'gravel': .95, 'terra': .82}
ROUGH.update(rooftops.ROUGH)
for m in OWN.values(): PAINT.update(getattr(m, 'PAINT', {})); ROUGH.update(getattr(m, 'ROUGH', {}))
PAINT.update(_p); ROUGH.update(_r); _old = lambda d: sorted((k, v) for k, v in d.items() if k not in {'home_'+c for c in homes.CITY}); HOMELOOK = hashlib.sha1(repr((_old(_t), _old(_p), _old(_r), TEX)).encode()).hexdigest()[:12]
OLD = {'wtrim', 'tan', 'terra', 'wood', 'stucco', 'wpaint', 'trim', 'teal', 'pink'}
WEATHER = [0, .45, .7, 1]
def paint(n):
    t, c, r, w = PAINT.get(n) or ('plain', 4.4, ROUGH.get(n, .8), 1 if n in OLD else 0); c = np.array(c if isinstance(c, list) else pack.hexl(pack.TINT[n])*c)
    return t, [int(v) for v in np.round(255*np.sqrt(np.clip(c/2.6, 0, 1)))]+[round(r*31) | WEATHER.index(w) << 5 | (128 if n in ('steel', 'bronze') else 0)]

def encode(P, N, UV, X, R):
    """Columns of small differences, low bytes first: gzip packs that to about a third of raw vertices. Lengths in half millimetres, texture in 1/4096 tile."""
    out = []
    def col(v, bits):
        v = np.asarray(v, np.int64); z = ((v << 1) ^ (v >> 63)).astype(np.uint64)
        for k in range(0, bits, 8): out.append(((z >> np.uint64(k)) & np.uint64(255)).astype(np.uint8).tobytes())
    def run(v, bits): v = np.asarray(v, np.int64); col(np.diff(v, prepend=0), bits)
    for A, bits, k in ((np.round(P*2000), 24, 3), (np.round(UV*4096), 24, 2)):
        A = A.astype(np.int64)
        for c in range(k):
            run(A[:, 0, c], bits)
            for i in (1, 2, 3): col(A[:, i, c]-A[:, i-1, c], bits)
    n = np.round(N*127).astype(np.int64)
    for c in range(3):
        run(n[:, 0, c], 16)
        for i in (1, 2, 3): col(n[:, i, c]-n[:, i-1, c], 16)
    for c in range(4): run(R[:, c], 24)
    x = X.astype(np.int64)
    for c in range(4):
        run(x[:, 0, c], 16)
        for i in (1, 2, 3): col(x[:, i, c]-x[:, i-1, c], 16)
    return b''.join(out)

def write(key, site, P, N, UV, M, X, R, used, digest, look, shrubs=()):
    d = OUT/key; own = len(P); names = np.array(sc.MATS)[M]; P = np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1); N = np.stack([N[..., 0], N[..., 2], -N[..., 1]], -1); UV = UV.astype(np.float64).copy(); X = X.copy(); tex = np.empty(own, object)   # x east, y up, z south
    for n in np.unique(names):
        q = names == n
        if n == 'glass': tex[q] = 'glass'; continue
        t, x = paint(n); tex[q] = t; UV[q] /= TEX[t]; X[q] = x
    e = np.linalg.norm(P-np.roll(P, -1, 1), axis=2); la, lb = np.maximum(e[:, 0], e[:, 2]), np.maximum(e[:, 1], e[:, 3]); big = (tex == 'glass') | ((np.maximum(la, lb) > .35) & (np.minimum(la, lb) > .075)); T = sorted(set(tex)); parts = {}; h = hashlib.sha1()
    for f in ('mesh.bin.gz', 'ao.png'): (d/f).unlink(missing_ok=True)
    for part, sel in (('far', big), ('near', ~big)):
        ix = [np.flatnonzero(sel & (tex == t)) for t in T]; o = np.concatenate(ix); raw = gzip.compress(encode(P[o], N[o], UV[o], X[o], R[o]), 9, mtime=0); (d/f'{part}.bin.gz').write_bytes(raw); h.update(raw); parts[part] = dict(quads=len(o), groups=[[t, len(i)] for t, i in zip(T, ix) if len(i)])
    h.update((d/'ao.webp').read_bytes())
    if shrubs: h.update(json.dumps(shrubs, separators=(',', ':')).encode())
    c, k = math.cos(math.radians(site['deg'])), math.sin(math.radians(site['deg'])); W = lambda p: [round(site['origin'][0]+p[0]*c-p[1]*k, 3), round(site['origin'][1]+p[0]*k+p[1]*c, 3)]
    area = la*lb*(tex != 'glass'); tone = [round(float(v), 3) for v in np.average(((X[:, 0, :3]/255.)**2*2.6)*np.where((tex == 'plain')[:, None], .5, .32), axis=0, weights=area)]
    json.dump(dict(key=key, id=site['id'], also=site.get('also', []), name=site['name'], v=h.hexdigest()[:10], src=digest, look=look, origin=site['origin'], deg=round(site['deg'], 4), base=site['base'], dark=bool(site.get('dark')), atlas=[2048, int(used)], tone=tone, **({'shrubs': shrubs} if shrubs else {}),
                   solids=[dict(top=t, ring=[W(p) for p in r]+[W(r[0])], **({'low': low[0]} if low else {})) for t, r, *low in site['solids']], **({'quick': site['quick'], 'clear': [[*map(W, c), W(c[0])] for c in site['clear']()]} if site.get('quick') else {}), **parts), open(d/'meta.json', 'w'), separators=(',', ':'))
    print(key, own, 'quads', parts['far']['quads'], 'far', [f'{f.name} {f.stat().st_size//1024} KB' for f in sorted(d.iterdir())])

PAVE = {'county': 14, 'cityhall': 8, 'monroe': 16, 'church': 17, 'terminal': 9, 'watts': 28, 'cityplace': 8, 'newcityhall': 9, 'garage': 9, 'hoj': 24}   # metres of paved forecourt: photographs show paving where the map says nothing and the game would grow grass
PAVE.update({k: m.PAVE for k, m in OWN.items() if getattr(m, 'PAVE', 0)})
def paving():
    """The gaps between those buildings and the mapped sidewalks, cut into map squares; the game treats them as sidewalk."""
    out = {}; N = 2048; ring = lambda q, r: [(q['origin'][0]+x*math.cos(r)-y*math.sin(r), q['origin'][1]+x*math.sin(r)+y*math.cos(r)) for x, y in q['solids'][0][1]]
    for f in sorted(MAP.glob('chunks/*.gz')):
        size, i, j = map(int, f.name.split('.')[0].split('_')); k_ = N/size; px = lambda p: np.round((np.array(p, float))*k_*16).astype(np.int32); hard = None
        for k in PAVE:
            P = np.array(ring(SITES[k], math.radians(SITES[k]['deg'])))-[i*size, j*size]
            if (P.max(0) < -25).any() or (P.min(0) > size+25).any(): continue
            if hard is None:
                hard = np.zeros((N, N), np.uint8)
                for q in json.load(gzip.open(f))['streets']:
                    if q['kind'] in ('sidewalk', 'road', 'parking'): m = np.zeros((N, N), np.uint8); cv2.fillPoly(m, [px(r) for r in q['rings']], 1, shift=4); hard |= m
            m = np.zeros((N, N), np.uint8); own = SITES[k].get('forecourt')               # an exact outline when the model has one, otherwise a band round the building
            if own: cv2.fillPoly(m, [px(np.array(ring(dict(origin=SITES[k]['origin'], solids=[(0, own)]), math.radians(SITES[k]['deg'])))-[i*size, j*size])], 1, shift=4)
            else: cv2.fillPoly(m, [px(P)], 1, shift=4); cv2.polylines(m, [px(P)], True, 1, max(1, round(2*PAVE[k]*k_)), shift=4)
            if own:                                                                    # no slivers of lawn between an exact forecourt and the sidewalks beside it
                e = np.ones((3, 3), np.uint8); r = max(1, round(1.4*k_)); both = cv2.dilate(m, e, iterations=round(4*k_)) & (m | hard); m |= cv2.morphologyEx(both, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2*r+1, 2*r+1)))
            m &= 1-hard
            m = cv2.dilate(cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)), np.ones((3, 3), np.uint8)); C, H = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
            for n, c in enumerate(C):
                if H[0][n][3] >= 0 or cv2.contourArea(c) < 1.5*k_*k_: continue
                rs = [c]; h = H[0][n][2]
                while h >= 0: cv2.contourArea(C[h]) > k_*k_ and rs.append(C[h]); h = H[0][h][0]
                rs = [cv2.approxPolyDP(r, 1.1, True)[:, 0] for r in rs]; out.setdefault(k, {}).setdefault(f'{size}:{i}:{j}', []).append([[[round(float(x+.5)/k_, 2), round(float(y+.5)/k_, 2)] for x, y in [*r, r[0]]] for r in rs if len(r) > 2])
    return out

PLACES = {**json.load(open(HERE/'places.json'))['buildings'], **{k: json.load(open(HERE/f'sites/{k}.json'))['place'] for k in OWN if (HERE/f'sites/{k}.json').exists()}, **homes.places()}
def lettering(key):
    """Where the signs of a building hang, in its own frame (x east, y up, z south), joined with what they say."""
    site = SITES[key]; sc.rng = np.random.default_rng(site['seed']); s = sc.Scene(); site['build'](s); text = PLACES.get(key, {}).get('signs', {}); out = []; r = lambda v: [round(float(v[0]), 3), round(float(v[2]), 3), round(-float(v[1]), 3)]
    for q in s.signs:
        if q['id'] in text: out.append(dict(at=r(q['at']), n=r(q['n']), w=q['w'], h=q['h'], **text[q['id']]))
        else: print('  no lettering for', key, q['id'])
    return dict(signs=out)

CELL = 1024                                                                     # metres; the game loads the list of buildings one square at a time
SKYLINE = {'xerox', 'metropolitan', 'legacy', 'firstfed', 'fivestar', 'hyatt', 'timessq', 'casino'}   # the towers that make the city recognizable from the river and the highways


def cells():
    """photoreal/cells/<i>_<j>.json: everything the game must know about a building before it draws one, by map square."""
    C = {}; paved = paving() if (MAP/'chunks').exists() else {}; (OUT/'cells').mkdir(exist_ok=True); [f.unlink() for f in (OUT/'cells').glob('*.json')]
    for k in SITES:
        f = OUT/k/'meta.json'
        if not f.exists(): continue
        m = json.load(open(f)); m.pop('src', None); m.pop('look', None); m.pop('quick', None); m.update(dict(signs=[]) if k in HOMES else lettering(k)); k in paved and m.update(paved=paved[k]); q = SITES[k]; e, g = math.cos(math.radians(q['deg'])), math.sin(math.radians(q['deg']))
        if q.get('clear') and k not in HOMES: m['clear'] = [[[round(q['origin'][0]+x*e-y*g, 2), round(q['origin'][1]+x*g+y*e, 2)] for x, y in [*c, c[0]]] for c in q['clear']]   # porches and drive-throughs: open to walk in, but no tree may stand there
        for s, z in zip(m['solids'], q.get('feet', ())): s['foot'] = z                       # homes on a slope each start at their own ground, not at the first home's
        if q.get('unmapped'): m['unmapped'] = True                                    # not in OpenStreetMap: the game adds the outline itself
        if q.get('landmark') or k in SKYLINE: m['landmark'] = True                                    # part of the skyline: its plain version is drawn much farther out
        own = PLACES.get(k)
        if own is None: raise SystemExit(f'{k}: write what is in this building in places.json first')
        m['place'] = {n: v for n, v in own.items() if n != 'signs'}; xs, ys = zip(*[p for q in m['solids'] for p in q['ring']]); C.setdefault((math.floor(sum(xs)/len(xs)/CELL), math.floor(sum(ys)/len(ys)/CELL)), []).append(m)
    for (i, j), v in C.items(): json.dump(v, open(OUT/f'cells/{i}_{j}.json', 'w'), separators=(',', ':'))
    json.dump(dict(format=2, cell=CELL, cells=[f'{i}_{j}' for i, j in sorted(C)], landmarks=[f'{i}_{j}' for i, j in sorted(C) if any(m.get('landmark') for m in C[i, j])], count=sum(map(len, C.values()))), open(OUT/'index.json', 'w'), separators=(',', ':')); print('cells', len(C), 'buildings', sum(map(len, C.values())))

if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if a in SITES]; force = bool(names) or QUICK
    if NEED is None and ('tex' in sys.argv or not (OUT/'tex/rockface_c.webp').exists()): textures()
    if NEED is not None:                                                        # how the publishing job shares the work out: one line of JSON, a list of lists
        [one(k) for k in SITES]; n = max(1, math.ceil(len(NEED)/max(4, math.ceil(len(NEED)/18)))); print(json.dumps([' '.join(NEED[i::n]) for i in range(n)] if NEED else [])); sys.exit()
    if 'cells' not in sys.argv: [one(k, force) for k in names or SITES]
    if 'nocells' not in sys.argv: cells()
