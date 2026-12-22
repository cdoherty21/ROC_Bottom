"""Measured street relief: the real dips, sags, gutters and crowns of downtown pavement.

The game's street surfaces sit on a 2 m LiDAR terrain grid, so every road was perfectly
smooth and puddles were invented noise.  Monroe County's spring 2017 LiDAR survey (Xeos
Imaging; served as a 1 ft bare-earth elevation model by the County's public ArcGIS
ImageServer) resolves kerbs, road crowns, gutters, settled patches and the sags around
drain inlets.  This module turns it into two per-chunk maps on a 0.5 m grid:

* ``relief``  height of the pavement above its own local surface, in mm (int8).  Shapes
  wider than ~4.5 m (slopes, the crown's broad curve, kerb steps) are removed: the game
  already draws those.  What remains is what the eye reads as uneven pavement.
* ``pond``    depth of standing water if the surface filled up with rain, in mm (uint8):
  a priority-flood fill of the smoothed surface.  Puddles are drawn only there.

Both are measurements, not invented noise, and are limited by the survey: ~1 cm vertical
noise and ~40 cm point spacing mean features under ~1 m (cracks, single heaved slabs,
potholes smaller than a car tyre) are not resolved, and anything repaved since spring 2017
is out of date.  Only paved street surfaces (world_streets) get values; elsewhere both are 0.

Output (local only, under ``ROOT/detail/relief/``, never committed):

* ``<size_x_y>.bin.gz``  gzip of 512*512 int8 relief then 512*512 uint8 pond, rows south to
  north, cell (i, j) centred at (x0 + (i + .5) * .5, y0 + (j + .5) * .5) in game metres
* ``<size_x_y>.dem.gz``  the smoothed ground surface itself (uint16 mm above a base), used to
  lay street photos onto the real ground (world_defects)
* ``relief.json``       manifest: source, method, limits, per-chunk statistics
"""
import gzip
import heapq
import io
import json
import time

import numpy as np

import downloader
import world_detail as detail
import world_store as store
from downloader import DownloadError, Policy

VERSION = 1
SOURCE = {'id': 'monroe_lidar_2017', 'label': 'Monroe County LiDAR, spring 2017 (1 ft bare-earth DEM)',
          'url': 'https://maps.monroecounty.gov/server/rest/services/LiDAR/Elevation/ImageServer/exportImage',
          'collected': 'spring 2017, Xeos Imaging Inc. (Monroe County GIS)', 'year': 2017,
          'rights': 'Public Monroe County GIS service; derived measurements only, the elevation model itself is not redistributed.'}
AREA = 'downtown'      # the County survey covers all of Monroe County; measured here for downtown first
FETCH = .25            # metres per pixel requested (the service resamples its 1 ft cells bilinearly)
PAD = 16.0             # metres fetched around each chunk so filters and puddles agree across chunk edges
CELL = .5              # output grid
N = 512                # output cells per chunk side (256 m chunks)
SMOOTH = .6            # metres: gaussian that takes the survey's ~1 cm point noise down to ~1-2 mm
BASE = 9               # cells (4.5 m) median window: the local surface the relief is measured from
STEEP = .12            # slope (on a 0.25 m smoothing) above which a cell is a kerb face or ramp edge;
                       # downtown streets are graded under 10 %
LIMIT = 60             # mm: relief clamp (deeper is a drain inlet, ramp or a classification edge)
KERB = 3               # cells (1.5 m) around kerb faces left flat: the game draws its own kerbs there
POOL = 12.0            # m2: a hollow larger than this is a sag graded to a drain inlet (no inlet data here):
                       # it drains down to its lowest POOL square metres, where the inlet usually is.
DEEP = 40              # mm: water depth is clipped here (deeper hollows are ramps or loading docks)
ROADLIKE = ('road', 'parking', 'crosswalk', 'white', 'yellow', 'bike')
WALKLIKE = ('sidewalk', 'plaza')


def root():
    return detail.detail_root() / 'relief'


def chunk_path(cid):
    return root() / f'{detail.chunk_name(cid)}.bin.gz'


def manifest():
    return downloader.read_json(root() / 'relief.json', None)


def read(cid):
    """Raw (uncompressed) 2 * N * N bytes for the browser, or None."""
    path = chunk_path(cid)
    try:
        return gzip.decompress(path.read_bytes()) if path.is_file() else None
    except (OSError, EOFError):
        return None


# ---------------------------------------------------------------------------
# Measurement (pure numpy; tested with synthetic surfaces in tests/test_relief.py)

def gauss(a, sigma):
    """Separable gaussian blur, sigma in pixels, edges extended."""
    r = max(1, int(3 * sigma))
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    a = np.pad(a, r, mode='edge')
    a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, a)


def median_base(a, w=BASE):
    from numpy.lib.stride_tricks import sliding_window_view
    return np.median(sliding_window_view(np.pad(a, w // 2, mode='edge'), (w, w)), axis=(2, 3))


def fill(z):
    """Priority-flood depression filling (Barnes et al. 2014); the raster's border drains away."""
    n, m = z.shape
    out = z.copy()
    done = np.zeros(z.shape, bool)
    heap = []
    for i in range(n):
        for j in ((0, m - 1) if i not in (0, n - 1) else range(m)):
            heapq.heappush(heap, (float(z[i, j]), i, j))
            done[i, j] = True
    zz = z.tolist()
    while heap:
        h, i, j = heapq.heappop(heap)
        for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
            if 0 <= a < n and 0 <= b < m and not done[a, b]:
                done[a, b] = True
                v = zz[a][b] if zz[a][b] > h else h
                out[a, b] = v
                heapq.heappush(heap, (v, a, b))
    return out


def limit_pools(depth, bed, cell=CELL, pool=POOL, wet=.0005):
    """Each connected hollow keeps at most `pool` m2 of water, at its lowest cells (level lowered to fit)."""
    from collections import deque
    out = depth.copy()
    seen = depth <= wet
    keep = max(1, int(pool / (cell * cell)))
    n, m = depth.shape
    for i0, j0 in zip(*np.nonzero(~seen)):
        if seen[i0, j0]:
            continue
        seen[i0, j0] = True
        cells, todo = [], deque([(i0, j0)])
        while todo:
            i, j = todo.popleft()
            cells.append((i, j))
            for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                if 0 <= a < n and 0 <= b < m and not seen[a, b]:
                    seen[a, b] = True
                    todo.append((a, b))
        if len(cells) <= keep:
            continue
        ii, jj = np.array(cells).T
        level = np.sort(bed[ii, jj])[keep]
        out[ii, jj] = np.maximum(0.0, np.minimum(depth[ii, jj], level - bed[ii, jj]))
    return out


def dilate(mask, r):
    out = mask.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return out


def measure(dem, paved, fetch=FETCH, pad=PAD):
    """dem: elevation in metres on the padded fetch grid (row 0 = south), NaN where missing.
    paved: same grid, 0 none, 1 road-like, 2 walk-like. Returns (relief_mm int8, pond_mm uint8, stats)."""
    k = int(round(CELL / fetch))
    p = int(round(pad / CELL))
    valid = np.isfinite(dem)
    if not valid.any():
        raise ValueError('no elevation values')
    z = np.where(valid, dem, np.nanmedian(dem))
    s = gauss(z, SMOOTH / fetch)
    m = s.shape[0] // k
    s = s[:m * k, :m * k].reshape(m, k, m, k).mean((1, 3))
    ok = valid[:m * k, :m * k].reshape(m, k, m, k).all((1, 3))
    cls = paved[:m * k:k, :m * k:k]
    paved_ok = (cls > 0) & ok
    relief = s - median_base(s)
    # Kerb faces on a lightly smoothed copy (the 0.6 m smoothing spreads a 15 cm kerb below any slope limit).
    gy, gx = np.gradient(gauss(z, 1.0), fetch)
    steep = (np.hypot(gx, gy) > STEEP)[:m * k, :m * k].reshape(m, k, m, k).any((1, 3))
    steep = dilate(steep, KERB)
    relief = np.where(paved_ok & ~steep, np.clip(relief, -LIMIT / 1000, LIMIT / 1000), 0.0)
    pond = limit_pools(np.where(paved_ok, fill(s) - s, 0.0), s)
    pond = np.where(paved_ok, np.minimum(pond, DEEP / 1000), 0.0)
    cells_all = paved_ok
    crop = (slice(p, p + N), slice(p, p + N))
    relief_mm = np.clip(np.rint(relief[crop] * 1000), -127, 127).astype(np.int8)
    pond_mm = np.clip(np.rint(pond[crop] * 1000), 0, 255).astype(np.uint8)
    cells = cells_all[crop]
    area = CELL * CELL
    stats = {'paved_m2': round(float(cells.sum()) * area),
             'relief_p95_mm': int(np.percentile(np.abs(relief_mm[cells]), 95)) if cells.any() else 0,
             'pond_m2': round(float((pond_mm >= 3).sum()) * area, 1),
             'pond_max_mm': int(pond_mm.max()),
             'missing': int((~ok[crop]).sum())}
    return relief_mm, pond_mm, stats


def paved_mask(cid, snapshot=None, fetch=FETCH, pad=PAD):
    """Street surfaces of the chunk and its neighbours, rasterised on the padded fetch grid."""
    from PIL import Image, ImageDraw
    import world_streets as streets
    snapshot = snapshot or store.active()
    size, cx, cy = map(int, cid.split(':'))
    x0, y0 = cx * size - pad, cy * size - pad
    n = int(round((size + 2 * pad) / fetch))
    img = Image.new('L', (n, n), 0)
    draw = ImageDraw.Draw(img)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            nid = f'{size}:{cx + dx}:{cy + dy}'
            data = store.read_chunk(snapshot, nid, render=False) if snapshot else None
            if not data:
                continue
            surfaces = streets.cached(snapshot, data)
            ox, oy = (cx + dx) * size, (cy + dy) * size
            for kinds, value in ((ROADLIKE, 1), (WALKLIKE, 2)):
                for surf in surfaces:
                    if surf['kind'] not in kinds:
                        continue
                    for r, ring in enumerate(surf['rings']):
                        if len(ring) >= 3:
                            draw.polygon([((x + ox - x0) / fetch, (y + oy - y0) / fetch) for x, y in ring],
                                         fill=value if r == 0 else 0)
    return np.array(img)  # PIL row index grows with y: row 0 = south, like the flipped DEM


def ground_path(cid):
    return root() / f'{detail.chunk_name(cid)}.dem.gz'


def ground_grid(dem, fetch=FETCH, pad=PAD):
    """The smoothed County ground surface of the chunk square on the 0.5 m grid (NaN where unsurveyed)."""
    k = int(round(CELL / fetch))
    p = int(round(pad / fetch))
    valid = np.isfinite(dem)
    if not valid.any():
        raise ValueError('no elevation values')
    s = gauss(np.where(valid, dem, np.nanmedian(dem)), SMOOTH / 2 / fetch)
    s, valid = s[p:p + N * k, p:p + N * k], valid[p:p + N * k, p:p + N * k]
    s = s.reshape(N, k, N, k).mean((1, 3))
    return np.where(valid.reshape(N, k, N, k).all((1, 3)), s, np.nan)


def save_ground(cid, grid):
    base = float(np.nanmin(grid)) if np.isfinite(grid).any() else 0.0
    mm = np.where(np.isfinite(grid), np.clip(np.rint((grid - base) * 1000), 0, 65534), 65535).astype('<u2')
    downloader.atomic_write(ground_path(cid), gzip.compress(json.dumps({'base': base}).encode() + b'\n' + mm.tobytes(), 6, mtime=0))


def ground(cid, policy=None, control=None, fetcher=None):
    """County ground elevation (m) of the chunk on the 0.5 m grid, rows south to north; fetched once, then cached."""
    path = ground_path(cid)
    try:
        head, raw = gzip.decompress(path.read_bytes()).split(b'\n', 1)
        mm = np.frombuffer(raw, '<u2').reshape(N, N)
        return np.where(mm == 65535, np.nan, json.loads(head)['base'] + mm / 1000.0)
    except (OSError, ValueError, KeyError):
        pass
    grid = ground_grid((fetcher or fetch)(cid, policy or Policy(give_up_after=900), control))
    root().mkdir(parents=True, exist_ok=True)
    save_ground(cid, grid)
    return grid


def encode(relief_mm, pond_mm):
    return gzip.compress(relief_mm.astype(np.int8).tobytes() + pond_mm.astype(np.uint8).tobytes(), 6, mtime=0)


def decode(raw):
    raw = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
    a = np.frombuffer(raw, np.uint8)
    return a[:N * N].view(np.int8).reshape(N, N), a[N * N:2 * N * N].reshape(N, N)


# ---------------------------------------------------------------------------
# Download and job

def fetch(cid, policy, control=None):
    """The County elevation model for the padded chunk square, already in the game's UTM grid."""
    from urllib.parse import urlencode
    from PIL import Image
    size, cx, cy = map(int, cid.split(':'))
    _, origin = store.projection()
    e0, n0 = origin[0] + cx * size - PAD, origin[1] + cy * size - PAD
    px = int(round((size + 2 * PAD) / FETCH))
    query = urlencode({'bbox': f'{e0},{n0},{e0 + size + 2 * PAD},{n0 + size + 2 * PAD}', 'bboxSR': 32618, 'imageSR': 32618,
                       'size': f'{px},{px}', 'format': 'tiff', 'pixelType': 'F32', 'compression': 'LZ77',
                       'interpolation': 'RSP_BilinearInterpolation', 'f': 'image'})
    data = detail._fetch_bytes(SOURCE['url'] + '?' + query, policy, control)
    if not data.startswith((b'II*\x00', b'MM\x00*')):
        raise DownloadError('The Monroe County elevation service returned an error instead of an image',
                            'The County GIS server may be busy; press Resume later.', retryable=True)
    dem = np.array(Image.open(io.BytesIO(data)), dtype=np.float64)[::-1]  # row 0 = south
    dem[~np.isfinite(dem) | (dem < 0) | (dem > 1000)] = np.nan            # NoData outside the County
    return dem


def acquire(progress=lambda *a: None, control=None, area=AREA, chunks=None, fetcher=fetch):
    if not store.active():
        raise ValueError('Build the county world first; street relief is measured under its streets.')
    chunks = chunks or detail.area_chunks(area)
    root().mkdir(parents=True, exist_ok=True)
    old = manifest() or {}
    known = old.get('chunks', {}) if old.get('version') == VERSION else {}
    todo = [c for c in chunks if c not in known or not chunk_path(c).is_file()]
    store.ensure_space(300 * 1024 * len(todo) + 8 * 1024 ** 2)
    policy = Policy(give_up_after=3600)
    for i, cid in enumerate(todo, 1):
        progress('measuring street relief', i - 1, len(todo))
        paved = paved_mask(cid)
        if not paved.any():
            known[cid] = {'paved_m2': 0}
            continue
        dem = fetcher(cid, policy, control)
        relief, pond, stats = measure(dem, paved)
        downloader.atomic_write(chunk_path(cid), encode(relief, pond))
        save_ground(cid, ground_grid(dem))
        known[cid] = stats
        if i % 8 == 0 or i == len(todo):
            _write_manifest(area, known)
        time.sleep(.2)  # polite pacing for a public County service
    meta = _write_manifest(area, known)
    progress('street relief ready', len(todo), len(todo))
    return meta


def _write_manifest(area, chunks):
    meta = {'version': VERSION, 'area': area, 'created_at': store.now(), 'source': SOURCE, 'cell_m': CELL, 'n': N,
            'chunks': chunks,
            'method': f'{SMOOTH:g} m gaussian on the 1 ft model, relief = surface minus its {BASE * CELL:g} m median, '
                      f'kerb faces (slope > {STEEP:g}) excluded; ponding = priority-flood depth of the smoothed paved '
                      f'surface, each hollow drained down to its lowest {POOL:g} m2 (sags are graded to drain inlets)',
            'limits': 'Survey noise ~1 cm and ~40 cm point spacing: cracks, single heaved slabs and small potholes are not '
                      'resolved; streets repaved since spring 2017 are out of date. Measured, not invented; not survey-grade.'}
    downloader.atomic_write(root() / 'relief.json', json.dumps(meta, indent=1).encode())
    return meta


def status():
    meta = manifest()
    if not meta:
        return {'ready': False}
    measured = [c for c, s in meta['chunks'].items() if s.get('paved_m2')]
    return {'ready': True, 'version': meta['version'], 'chunks': len(measured), 'source': meta['source']['label'],
            'current': meta['version'] == VERSION}
