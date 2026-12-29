"""Look at a model in a second, without baking: python3 tools/photoreal/peek.py <key> out.jpg <view name | x y yaw pitch [height fov]> [next view...]

Map coordinates and angles as in qa/views.json (yaw 0 = north, positive = left). Flat colours and simple shading. A surface seen from behind is
painted bright magenta, because the game does not draw it: any magenta that shows is a hole. Ends with the number of quads and their colours."""
import json, math, subprocess, sys, tempfile, cv2, numpy as np
from pathlib import Path
import gamepack as gp, scene as sc
W, H = 1280, 800

def shoot(P, col, site, v, f, tmp):
    c, k = math.cos(math.radians(site['deg'])), math.sin(math.radians(site['deg'])); X = np.stack([site['origin'][0]+P[..., 0]*c-P[..., 1]*k-v['x'], site['origin'][1]+P[..., 0]*k+P[..., 1]*c-v['y'], P[..., 2]-v.get('h', 1.7)], -1)
    y, p = math.radians(v.get('yaw', 0)), math.radians(v.get('pitch', 0)); fw = np.array([-math.sin(y)*math.cos(p), math.cos(y)*math.cos(p), math.sin(p)]); r = np.array([math.cos(y), math.sin(y), 0]); u = np.cross(r, fw)
    n = np.cross(X[:, 2]-X[:, 0], X[:, 3]-X[:, 1]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; back = (n*X.mean(1)).sum(1) > 0; shade = .62+.38*np.clip(n@np.array([-.45, -.62, .64]), 0, 1); q = np.clip(col*shade[:, None], 0, 255); q[back] = 255, 0, 255
    C = np.stack([X@r, X@u, X@fw], -1); T = np.concatenate([np.c_[C[:, [0, 1, 2]].reshape(-1, 9), q], np.c_[C[:, [0, 2, 3]].reshape(-1, 9), q]]).astype(np.float32); T.tofile(tmp/'t.f32')
    subprocess.check_call([str(tmp/'peek'), str(tmp/'t.f32'), str(tmp/'o.raw'), str(W), str(H), str(H/2/math.tan(math.radians(v.get('fov', 60))/2))]); return np.fromfile(tmp/'o.raw', np.uint8).reshape(H, W, 3)[..., ::-1]

if __name__ == '__main__':
    key, out, a = sys.argv[1], sys.argv[2], sys.argv[3:]; site = gp.SITES[key]; views = {**json.load(open(gp.ROOT/'qa/views.json'))['views'], **{n: v for f in (gp.HERE/'sites').glob('*.json') for n, v in json.load(open(f)).get('views', {}).items()}}; vs = []
    if a and a[0].lstrip('-').replace('.', '').isdigit(): n = [float(x) for x in a]; vs = [dict(x=n[0], y=n[1], yaw=n[2], pitch=n[3], h=n[4] if len(n) > 4 else 1.7, fov=n[5] if len(n) > 5 else 62)]
    else: vs = [views[x] for x in a]
    if site['base'] < 0:                                                   # Fairport: the ground there is far from the model's zero, so stand on the real terrain
        import terrain; vs = [{**v, 'h': (g if (g := terrain.height(v['x'], v['y'])) == g else site['base'])+v.get('h', 1.7)-site['base']} for v in vs]
    s, own, _ = gp.geometry(key); P, N, T, UV, M, X, D = sc.arrays(s); lin = np.zeros((len(sc.MATS), 3))
    for i in np.unique(M):
        n = sc.MATS[i]
        if n == 'glass': lin[i] = .05, .07, .09; continue
        t, x = gp.paint(n); lin[i] = (np.array(x[:3])/255.)**2*2.6*(.21 if t == 'plain' else .32)
    rgb = 255*np.clip(lin, 0, 1)**(1/2.2)
    with tempfile.TemporaryDirectory() as d:
        d = Path(d); subprocess.check_call(['gcc', '-O2', str(gp.HERE/'peek.c'), '-lm', '-o', str(d/'peek')]); im = [shoot(P, rgb[M], site, v, out, d) for v in vs]
    cv2.imwrite(out, np.vstack(im)); print(own, 'quads (limit 60000 each for far and near; aim below 25000)', {sc.MATS[i]: int(c) for i, c in enumerate(np.bincount(M)) if c})
