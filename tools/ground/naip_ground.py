"""What the ground is made of, metre by metre, read from public-domain USDA NAIP aerial photographs (4 bands, summer).

python3 tools/ground/naip_ground.py <map> <region-extension> <out> [x0 y0 x1 y1]     run by .github/workflows/ground.yml; the result lives on the `ground-cover` branch, never on main

One small grey picture for each 256 m square (258 x 388 pixels, a metre of overlap all round):
  rows 0-257      paved: 0 plants, 255 asphalt, concrete, gravel or bare earth; in between, where one breaks into the other      1 m
  rows 258-387    left half: how light the ground is; right half: how warm (dry grass, earth and gravel against green and asphalt)  2 m
Light and warmth are logarithms measured against the roads of the same photograph, so shadows of the day and camera settings cancel out.
Roofs, tree crowns and deep shadows hide the ground: there the value comes from the nearest ground that can be seen. Nothing is invented; at 1 m single cracks and potholes cannot be seen, and none are claimed.
Also overview.webp: the region in natural colour at 8 m, for ground seen from far away."""
import concurrent.futures as cf, gzip, io, json, math, sys, time, urllib.parse, urllib.request
from pathlib import Path
import numpy as np, tifffile
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage'
E0, N0 = Transformer.from_crs(4326, 32618, always_xy=True).transform(-77.596, 43.153); B, PAD = 1792, 64       # block of 7 x 7 squares, with a margin
rd = lambda f: json.load(gzip.open(f))


def piece(x, y, n, k):
    q = dict(bbox=f'{E0+x},{N0+y},{E0+x+n},{N0+y+n}', bboxSR=32618, imageSR=32618, size=f'{k*n},{k*n}', format='tiff', pixelType='U8', bandIds='0,1,2,3', interpolation='RSP_BilinearInterpolation', f='image')
    with urllib.request.urlopen(URL+'?'+urllib.parse.urlencode(q), timeout=75) as r: a = tifffile.imread(io.BytesIO(r.read()))
    a = a if a.shape[-1] == 4 else np.moveaxis(a, 0, -1)
    if a.shape != (k*n, k*n, 4): raise ValueError(f'shape {a.shape}')
    return a[::-1].astype(np.float32).reshape(n, k, n, k, 4).mean((1, 3))


def photo(x, y, n, m=480):
    """Bands red, green, blue, infrared, averaged from half a metre to a metre; row 0 is south. Asked for in pieces: the public server gives up on large ones."""
    out = np.zeros((n, n, 4), np.float32)
    for i in range(0, n, m):
        for j in range(0, n, m):
            for t in range(6):
                try: out[j:j+m, i:i+m] = piece(x+i, y+j, m, 2 if t < 4 else 1); break
                except Exception as e: err = e; time.sleep(2*2**t)
            else: raise RuntimeError(f'no photograph at {x+i} {y+j}: {err!r}')
    return out


def spread(v, w, sizes=(1.5, 4, 10, 26)):
    """Weighted mean of what can be seen, taken from as near as possible."""
    out = np.zeros_like(v); left = np.ones_like(v)
    for s in sizes: a = nd.gaussian_filter(w, s); m = nd.gaussian_filter(v*w, s)/np.maximum(a, 1e-6); k = np.clip((a-.12)/.3, 0, 1)*left; out += k*m; left -= k
    return out+left*nd.gaussian_filter(v*w, 14)/np.maximum(nd.gaussian_filter(w, 14), 1e-9)      # deep woods: what little shows between the crowns


def area(r): return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(r, r[1:]+r[:1])))/2


def home(d, r, x, y):
    """Ground within reach of a house-sized building is a yard."""
    if 35 < area(r) < 330: d.polygon([(p[0]-x-.5, p[1]-y-.5) for p in r], fill=1)


def poly(d, rings, x, y):
    for i, r in enumerate(rings):
        if len(r) > 2: d.polygon([(p[0]-x-.5, p[1]-y-.5) for p in r], fill=0 if i else 1)


def block(job):
    try: return read_block(job)
    except RuntimeError as e: print(e, flush=True); return None


def read_block(job):
    x, y, ids, M, X = job; n = B+2*PAD; ox, oy = x-PAD, y-PAD; a = photo(ox, oy, n); R, G, Bl, N = (a[..., i]+1 for i in range(4)); roof, road = Image.new('L', (n, n)), Image.new('L', (n, n)); dr, dw = ImageDraw.Draw(roof), ImageDraw.Draw(road); crown = Image.new('L', (n, n)); dc = ImageDraw.Draw(crown); yard = Image.new('L', (n, n)); dy = ImageDraw.Draw(yard); lot = Image.new('L', (n, n)); dl = ImageDraw.Draw(lot)
    for i in range(math.floor(ox/256), math.floor((ox+n)/256)+1):
        for j in range(math.floor(oy/256), math.floor((oy+n)/256)+1):
            nm = f'256_{i}_{j}.json.gz'
            for f in (M/'chunks'/nm, X/'chunks'/nm):
                if not f.exists(): continue
                d = rd(f)
                for q in d.get('features') or []:
                    if q.get('kind') == 'building': g = (q.get('geometry') or {}).get('coordinates') if (q.get('geometry') or {}).get('type') == 'Polygon' else [q['points']]; poly(dr, g, ox, oy); home(dy, g[0], ox, oy)
                for s in d.get('streets') or []:
                    if s.get('kind') == 'parking': [dl.polygon([(p[0]+i*256-ox-.5, p[1]+j*256-oy-.5) for p in r], fill=0 if k else 1) for k, r in enumerate(s['rings']) if len(r) > 2]
                    if s.get('kind') == 'road': [dw.polygon([(p[0]+i*256-ox-.5, p[1]+j*256-oy-.5) for p in r], fill=0 if k else 1) for k, r in enumerate(s['rings']) if len(r) > 2]
            f = X/'additions'/nm
            if f.exists(): [(poly(dr, [q['points']], ox, oy), home(dy, q['points'], ox, oy)) for q in rd(f) if q.get('kind') == 'building']
            for f in (M/'detail'/nm, X/'detail'/nm):
                if f.exists():
                    for t in rd(f).get('trees') or []: r = min(9, max(1.5, (t[3] if len(t) > 3 else 3))); dc.ellipse((t[0]-ox-r, t[1]-oy-r, t[0]-ox+r, t[1]-oy+r), fill=1)
    roof = nd.binary_dilation(np.asarray(roof) > 0, iterations=2); road = nd.binary_erosion(np.asarray(road) > 0); crown = np.asarray(crown) > 0; yard = (nd.distance_transform_edt(np.asarray(yard) == 0) < 21) & ~(np.asarray(lot) > 0) & ~road
    light = .3*R+.45*G+.25*Bl; ndvi = (N-R)/(N+R); warm = np.log(R/Bl); seen = road & ~crown & ~roof & (ndvi < .12); ok = seen.sum() > 3000
    ref = float(np.median(light[seen])) if ok else 135.; w0 = float(np.median(warm[seen])) if ok else .05; p0 = float(np.median(ndvi[seen])) if ok else -.03; ref = min(175, max(95, ref)); p0 = min(.06, max(-.12, p0))
    dark = light < .40*ref; W = np.where(roof, 1e-4, np.where(crown, np.where(dark, .004, .03), np.where(dark, .12, 1.))).astype(np.float32)
    paved = 1-np.clip((ndvi-p0-.055)/.13, 0, 1); T = np.where(roof, 1e-4, np.where(dark, 1e-3, np.where(crown, .05, 1.))).astype(np.float32)
    # Beside a house, ground in the shade or under a crown is taken for grass unless pavement in plain sight says otherwise: shade makes grass look grey.
    dim = np.clip((light/ref-.45)/.25, 0, 1); W = np.where(yard, W*(.06+.94*np.where(ndvi > .1, 1, dim)), W).astype(np.float32); paved = np.where(yard & (dim < 1), paved*(.25+.75*dim), paved); paved = np.where((np.asarray(lot) > 0) & ~crown, 1-(1-paved)*dim, paved)      # and a mapped lot in deep shade is still a lot
    hide = 1-np.clip(W, 0, 1); fill = spread(paved, W); near = nd.gaussian_filter(W, 2.5); open_ = ~(np.asarray(lot) > 0) & ~road & (yard | (nd.uniform_filter(crown.astype(np.float32), 9) > .3)); fill = np.where(open_, fill*np.clip(near/.45, 0, 1), fill); P = paved*(1-hide)+fill*hide; tone = np.log(nd.median_filter(light, 5)/ref); tone = spread(tone, T, (1., 4, 10, 26)); hue = spread(nd.uniform_filter(warm, 3)-w0, T, (1.2, 4, 10, 26))
    P8 = np.clip(P*255+.5, 0, 255).astype(np.uint8); two = lambda v, k: np.clip(128+k*v, 0, 255); t8, h8 = two(tone, 90), two(hue, 150); out = []
    for i, j in ids:
        c, r = i*256-ox, j*256-oy; im = np.zeros((388, 258), np.uint8); im[:258] = P8[r-1:r+257, c-1:c+257]; h = lambda v: v[r-2:r+258, c-2:c+258].reshape(130, 2, 130, 2).mean((1, 3)); im[258:, :129] = h(t8)[:, :129]; im[258:, 129:] = h(h8)[:, :129]
        b = io.BytesIO(); Image.fromarray(im).save(b, 'WEBP', quality=46, method=6); out.append((f'{i}_{j}', b.getvalue()))
    s = a[PAD:PAD+B, PAD:PAD+B, :3].reshape(B//8, 8, B//8, 8, 3).mean((1, 3)); return x, y, out, s.astype(np.uint8), dict(ref=round(ref), warm=round(w0, 3), ndvi=round(p0, 3), roads=bool(ok))


def main():
    M, X, O = map(Path, sys.argv[1:4]); box = [float(v) for v in sys.argv[4:8]] or None; t = json.load(open(Path(__file__).parents[2]/'cloud/trimmed-release.json')); O.mkdir(parents=True, exist_ok=True)
    ids = {tuple(map(int, f.name[4:].split('.')[0].split('_'))) for d in (M, X) for f in (d/'chunks').glob('256_*.json.gz')}
    x0, y0, x1, y1 = box or (t['west'], t['south'], t['east'], 1e9); ids = {q for q in ids if (q[0]+1)*256 > x0 and q[0]*256 < x1 and (q[1]+1)*256 > y0 and q[1]*256 < y1}; by = {}
    for q in sorted(ids): by.setdefault((q[0]//7, q[1]//7), []).append(q)
    print(len(ids), 'squares,', len(by), 'photographs', flush=True); index, parts, cur, size, notes, seen = {}, 0, open(O/'ground-0.bin', 'wb'), 0, {}, {}
    with cf.ProcessPoolExecutor(8) as ex:
        jobs = [(a*B, b*B, v, M, X) for (a, b), v in by.items()]; todo, late = {ex.submit(block, j): j for j in jobs}, []; k = 0; again = False
        while todo:
            f = next(cf.as_completed(todo)); j = todo.pop(f); r = f.result()
            if r is None: late.append(j)
            if not todo and late and not again: again = True; todo = {ex.submit(block, q): q for q in late}; late = []
            if r is None: continue
            x, y, out, small, note = r; k += 1
            for q, b in out:
                if size+len(b) > 40e6: cur.close(); parts += 1; cur = open(O/f'ground-{parts}.bin', 'wb'); size = 0
                cur.write(b); index[q] = [parts, size, len(b)]; size += len(b)
            seen[x, y] = small; notes[f'{x}_{y}'] = note; print(k, x, y, note, sum(v[2] for v in index.values())//1000, 'kB', flush=True)
    cur.close(); print('missing:', [q[:2] for q in late], flush=True); assert len(late) <= len(jobs)*.02, 'too many photographs missing'; ax, ay = min(p[0] for p in seen), min(p[1] for p in seen); w, h = (max(p[0] for p in seen)-ax+B)//8, (max(p[1] for p in seen)-ay+B)//8; big = np.zeros((h, w, 3), np.uint8)
    for (x, y), s in seen.items(): big[(y-ay)//8:(y-ay)//8+B//8, (x-ax)//8:(x-ax)//8+B//8] = s
    Image.fromarray(big).save(O/'overview.webp', quality=72, method=6)
    json.dump(dict(schema='roc-ground/1', source='USDA NAIP via USGS The National Map (public domain)', url=URL, fetched=time.strftime('%Y-%m-%d'), parts=parts+1, overview=dict(origin=[ax, ay], metres=8, size=[w, h]), blocks=notes, squares=index), open(O/'index.json', 'w'), separators=(',', ':'))


if __name__ == '__main__': main()
