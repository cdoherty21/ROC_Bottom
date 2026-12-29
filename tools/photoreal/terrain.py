"""Ground heights from the downloaded map, without a browser (milliseconds instead of minutes).

    python3 tools/photoreal/terrain.py X Y [X Y ...]                     heights at points (game metres, elevation - 150 m)
    python3 tools/photoreal/terrain.py grid X0 Y0 X1 Y1 STEP             a table, north at the top
    python3 tools/photoreal/terrain.py wall <osm id>                     along every wall of an outline, 1.5 m outside it

This is the measured terrain; sidewalks and curbs in the game sit up to 15 cm higher. `ground.mjs` still gives the exact walking surface.
"""
import base64, functools, gzip, json, math, os, sys
from pathlib import Path
import numpy as np

MAP = Path(os.environ.get('ROC_MAP') or Path(__file__).resolve().parents[2]/'.cloud/map'); SIZE = 256


@functools.lru_cache(None)
def square(i, j):
    f = MAP/'detail'/f'{SIZE}_{i}_{j}.json.gz'
    if not f.exists(): return None
    d = json.load(gzip.open(f)); return d['origin'], d['grid'], d['n'], np.frombuffer(base64.b64decode(d['terrain_cm']), '<i2').reshape(d['n'], d['n'])


def height(x, y):
    q = square(math.floor(x/SIZE), math.floor(y/SIZE))
    if q is None: return float('nan')
    (x0, y0), g, n, t = q; a, b = min(max((x-x0)/g, 0), n-1.001), min(max((y-y0)/g, 0), n-1.001); i, j = int(b), int(a); u, v = a-j, b-i
    return float((t[i, j]*(1-u)+t[i, j+1]*u)*(1-v)+(t[i+1, j]*(1-u)+t[i+1, j+1]*u)*v)/100


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'grid':
        x0, y0, x1, y1, st = map(float, a[1:]); X = np.arange(x0, x1+.01, st); print(' '*9+''.join(f'{x:8.0f}' for x in X))
        for y in np.arange(y1, y0-.01, -st): print(f'{y:9.0f}'+''.join(f'{height(x, y):8.2f}' for x in X))
    elif a[0] == 'wall':
        for f in (MAP/'chunks').glob('*.json.gz'):
            p = next((q['points'] for q in json.load(gzip.open(f))['features'] if q['id'] == a[1]), None)
            if p: break
        else: sys.exit('not in the map')
        p = [q[:2] for q in p]; p = p[:-1] if p[0] == p[-1] else p; s = sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1])); p = p if s > 0 else p[::-1]
        for k, (b, c) in enumerate(zip(p, p[1:]+p[:1])):
            L = math.dist(b, c) or 1; nx, ny = (c[1]-b[1])/L*1.5, -(c[0]-b[0])/L*1.5; print(k, [round(v, 2) for v in b], f'{L:5.1f} m ', *[f'{height(b[0]+(c[0]-b[0])*t+nx, b[1]+(c[1]-b[1])*t+ny):.2f}' for t in (.04, .25, .5, .75, .96)])
    else:
        for x, y in zip(a[::2], a[1::2]): print(x, y, round(height(float(x), float(y)), 2))
