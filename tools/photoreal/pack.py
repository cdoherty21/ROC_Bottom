"""Build everything the browser needs into web/sibley. Run: python3 tools/photoreal/pack.py [quick]
1 textures  2 sky  3 geometry + lightmap rectangles  4 light bake (C, about 5-10 minutes on 2 cores)  5 files"""
import subprocess, sys, json, cv2, numpy as np
from pathlib import Path
import scene as sc
HERE = Path(__file__).resolve().parent; WEB = HERE.parents[1]/'web'/'sibley'; TMP = Path('/tmp/pr'); TMP.mkdir(exist_ok=True); WEB.mkdir(parents=True, exist_ok=True)
QUICK = 'quick' in sys.argv; SUN = np.array([-.80, -.40, .45]); SUN /= np.linalg.norm(SUN); SUNC = np.array([2.95, 2.30, 1.58])   # radiance of a white wall facing the sun
hexl = lambda h: np.array([(lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2], 16)/255) for i in (0, 2, 4)])
# colour multipliers for the shared "plain" texture (its mean is .5) and for tinted brick
TINT = dict(concrete='a39d92', asphalt='6b6966', cornice='3f3c3d', frame='4d4237', dark='4a443e', granite='8e8b88', bark='463c34', black='1b1c1e', paint='c9c7bf', green='4c9a55',
            tan='7f6e5c', red='7e4436', white='d6d2c6', steel='9c9fa1', proxy='4a4a4a', terra='c3b69f', bronze='6b4e2c', awning='5e2329', pale='bcb5ab', buff='b39a76', yellow='d79a22', roof='6a6763', stucco='b3aa9a',
            rbrick='9c564b', trim='7c3b36', teal='76b0b1', wood='74675a', wpaint='dcd9d2', slate='575a60', dkgreen='26352f', cream='c9b78f',
            cbrick='84524a', ybrick='a28a68', cobrick='96664f', crbrick='b3a184',
            pink='bba295', brown='6e4c3c', rpink='8c7770', marble='4c3a3c', marblew='dcdbd6',
            pbrick='8a5b48', tbrick='7f6a58', mbrick='8f5547', mint='b4c8b6', blush='dcc3ba', salmon='c08d7e', panel='bcc0c3', gblock='a9b8b6', gravel='8d877d', obrick='95594a', wbrick='995643', wtrim='824b3c', rstone='96796b', iron='948b7b', bstone='8f7d66', slates='626c74', shopgrey='777d78', tower='bfa97e', sbrick='a8927a', longbrick='c0ab84', aggr='85796a', tmetal='a08a5c', dbronze='38322e', mtgreen='1a5c2e', gbrick='6b635d', gold='b08d4e', epaint='84463a', xtrim='bfa58f', dgranite='5b5550', castgreen='3b4541', pewter='5f625f', blackglass='202224', alum='6a7175', indiana='b3a692', verdi='20443e', talcream='b3a48d', talgreen='35463e', ubrick='99503a', ustone='936a55', gmarble='65553a', tconc='a89e8b', tpanel='6e6354', tfin='7d6c4c', cstone='c2bcae', gstone='a8a294', hstone='a39679', ochre='b39a6a', mmarble='cfc8ba', acream='c6b68f', abrick='8c5142', mgran='6f5750', hroof='5f8b8a', clockg='6f9a6c', hbrown='8d7050', hgreen='1f4f41', cwhite='cfc6b2', cbrown='7c4a3a', dbrown='4a2a24', tracery='c9b79a', oakdoor='4b2620', belfry='a9604f', bstoner='8d7a5c', nbrick='9a7d60', tlime='c4b394', awnblack='17181a', dconc='978c78', ypaint='cfae86', watrim='a3937a', glassframe='8f9da0', stmarble='d3d0c8', gterra='d6d1c2', castone='9b948a', brock='7d5341', bsmooth='85553f', ccbrown='9c8068', gorange='9a5f48', rustmetal='7d4a30', gteal='1f6f69', gblue='1d4f8f', hconc='b8a78d', hbase='a3906f', hgreenm='8ea38c', hgreend='5f7463')

def compile_():
    for n in ('sky', 'bake'):
        subprocess.check_call(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', str(HERE/f'{n}.c'), '-lm', '-o', str(TMP/n)])

def means(tex):
    m = {}
    for n in ('brick', 'stone', 'concrete', 'asphalt', 'copper'):
        a = cv2.imread(str(tex/f'{n}_c.jpg'))[..., ::-1]/255.; m[n] = (np.where(a <= .04045, a/12.92, ((a+.055)/1.055)**2.4)).mean((0, 1))
    return m

def main():
    compile_()
    if not (WEB/'brick_c.jpg').exists() or 'tex' in sys.argv: subprocess.check_call([sys.executable, str(HERE/'textures.py'), str(WEB)])
    s3 = [str(x) for x in SUN]
    if not (TMP/'skybig.f32').exists() or 'sky' in sys.argv:
        subprocess.check_call([str(TMP/'sky'), str(TMP/'skybig.f32'), '4096', '1024', *s3])
    sky = np.fromfile(TMP/'skybig.f32', np.float32).reshape(1024, 4096, 3)
    cv2.imwrite(str(WEB/'sky.jpg'), (np.clip(sky[..., ::-1]/2., 0, 1)**(1/2.2)*255+.5).astype(np.uint8), [1, 92]); cv2.resize(sky, (512, 128), interpolation=cv2.INTER_AREA).tofile(TMP/'sky.f32')
    P, N, T, UV, M, X, D = sc.arrays(sc.build()); Q = len(P); print(Q, 'quads')
    S = 4096
    la = np.maximum(np.linalg.norm(P[:, 1]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 3], axis=1)); lb = np.maximum(np.linalg.norm(P[:, 3]-P[:, 0], axis=1), np.linalg.norm(P[:, 2]-P[:, 1], axis=1))
    k = 1.0
    for S in (2048, 3072, 4096):
        w = np.clip(np.ceil(la/D*k).astype(int)+1, 2, 512); h = np.clip(np.ceil(lb/D*k).astype(int)+1, 2, 512)
        order = np.lexsort((-w, -h)); R = np.zeros((Q, 4), np.int32); x = y = rh = 0
        for q in order:
            if x+w[q] > S: x = 0; y += rh; rh = 0
            if rh == 0: rh = h[q]
            R[q] = x, y, w[q], h[q]; x += w[q]
        if y+rh <= S: break
    assert y+rh <= S, (S, y+rh); HT = (y+rh+3)//4*4; print('atlas', S, 'x', HT, 'texels', int((w*h).sum()))
    mm = means(WEB); alb = np.zeros((Q, 4), np.float32)
    for i, n in enumerate(sc.MATS):
        c = mm['brick'] if n == 'brick' else mm['brick']*[1.30, 1.06, .74] if n == 'orange' else mm[n] if n in mm else np.array([.45, .3, .3]) if n == 'flag' else np.array([.75, .72, .62]) if n == 'dial' else np.array([.05, .055, .06]) if n == 'glass' else hexl(TINT[n])
        alb[M == i, :3] = c; alb[M == i, 3] = n in ('flag',)
    P.tofile(TMP/'P.f32'); N.tofile(TMP/'N.f32'); R.tofile(TMP/'rect.i32'); alb.tofile(TMP/'alb.f32')
    spp = ('1', '24', '48') if QUICK else ('1', '64', '220')
    subprocess.check_call([str(TMP/'bake'), str(TMP), str(S), *s3, *[str(v) for v in SUNC], '512', '128', *spp])
    L = np.fromfile(TMP/'light.f32', np.float32).reshape(S, S, 3)[:HT]; V = np.fromfile(TMP/'vis.f32', np.float32).reshape(S, S)[:HT]; LM = 1.6
    print('light mean', L[L.sum(2) > 0].mean(0), 'p99.5', np.percentile(L, 99.5))
    enc = (np.clip(L/LM, 0, 1)**(1/2.2)*255+.5).astype(np.uint8); cv2.imwrite(str(WEB/'light.png'), enc[..., ::-1], [cv2.IMWRITE_PNG_COMPRESSION, 9])
    cv2.imwrite(str(WEB/'vis.png'), (np.clip(V, 0, 1)*63+.5).astype(np.uint8)*4, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    # geometry, sorted by material: position f32x3, uv f32x2, normal i8x4, tangent i8x4, light uv u16x2, extra u8x4 = 36 bytes
    o = np.argsort(M, kind='stable'); o = o[M[o] != sc.MAT['proxy']]; P, N, T, UV, M, X, R = P[o], N[o], T[o], UV[o], M[o], X[o], R[o]
    dt = np.dtype([('p', '<f4', 3), ('uv', '<f4', 2), ('n', 'i1', 4), ('t', 'i1', 4), ('l', '<u2', 2), ('x', 'u1', 4)]); a = np.zeros((len(P), 4), dt)
    a['p'] = P; a['uv'] = UV; a['n'][..., :3] = np.round(N*127); a['t'][..., :3] = np.round(T*127)
    # tangent sign: does v grow along n x t?
    bt = np.cross(N[:, 0], T[:, 0]); vd = P[:, 3]-P[:, 0]; sg = np.sign((bt*vd).sum(1)*(UV[:, 3, 1]-UV[:, 0, 1])); a['t'][..., 3] = np.where(sg < 0, -127, 127)[:, None]
    cx = np.stack([R[:, 0]+.5, R[:, 0]+R[:, 2]-.5, R[:, 0]+R[:, 2]-.5, R[:, 0]+.5], 1); cy = np.stack([R[:, 1]+.5, R[:, 1]+.5, R[:, 1]+R[:, 3]-.5, R[:, 1]+R[:, 3]-.5], 1)
    a['l'][..., 0] = np.round(cx/S*65535); a['l'][..., 1] = np.round(cy/HT*65535); a['x'] = X; (WEB/'mesh.bin.gz').write_bytes(__import__('gzip').compress(a.tobytes(), 9, mtime=0)); (WEB/'mesh.bin').unlink(missing_ok=True)
    groups = [dict(mat=n, start=int(np.searchsorted(M, i)), count=int((M == i).sum())) for i, n in enumerate(sc.MATS) if (M == i).any()]; Q = len(P)
    json.dump(dict(quads=Q, stride=36, flagUVVersion=1, groups=groups, sun=SUN.tolist(), sunColor=SUNC.tolist(), lightMax=LM, skyMax=2., cars=[dict(zip(('body', 'paint', 'x', 'y', 'deg', 'wheel'), c)) for c in sc.CARS], tint={k: hexl(v).round(4).tolist() for k, v in TINT.items()}), open(WEB/'scene.json', 'w'))
    subprocess.call(['ls', '-la', str(WEB)])

if __name__ == '__main__':
    main()
