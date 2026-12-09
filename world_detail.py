"""Downtown 3D detail: measured building heights, terrain, trees and aerial photos.

Sources (both free public data, cached locally only, never committed):

* USGS 3D Elevation Program LiDAR, project NY_FEMAR2_Central_3_2018, read from
  the public Entwine Point Tile (EPT) dataset on AWS.  USGS data is public
  domain.  Classes present: 1 unclassified (buildings + vegetation), 2 ground,
  7/18 noise, 9 water, 17 bridge deck, 20 ignored ground.
* New York State orthoimagery (NYS ITS Geospatial Services, 2022-2025
  composite, ~30 cm).  The program states the imagery is available at no cost;
  redistribution rights are not stated, so it is a local reference cache with a
  rights-review label, like the NYS footprints.

Output under ``ROOT/detail/`` keyed by stable OSM feature IDs (independent of
snapshot versions):

* ``detail.json``            manifest: area, sources, dates, counts, method
* ``chunks/<size_x_y>.json`` per-chunk terrain grid, building heights, trees
* ``ortho/<size_x_y>.jpg``   per-chunk aerial photo, exactly the chunk square

Nothing here is presented as survey-grade: heights are LiDAR-derived
estimates from 2018 (new construction may be missing), and facades remain
procedural until verified imagery exists.
"""
import base64
import io
import json
import math
import os
import time
from pathlib import Path

import downloader
import world_store as store
from downloader import DownloadError, Policy

# Downtown Rochester core: Inner Loop, Main St, High Falls, East End, Corn Hill edge.
AREAS = {'downtown': {'label': 'Downtown Rochester', 'bbox': (-77.6230, 43.1480, -77.5950, 43.1650)},
         # Downtown plus the neighbourhoods around it: Corn Hill, the Monroe County Jail, South Wedge,
         # Highland Hospital, Strong Memorial / U of R, Park Ave, Neighborhood of the Arts, the Public Market.
         'city': {'label': 'Rochester city centre', 'bbox': (-77.6450, 43.1220, -77.5750, 43.1750)},
         # The city centre plus a 1 km corridor out East Avenue and Fairport Road (NY 31F) to the Village of
         # Fairport. Route points are game metres (world projection) traced from the OSM roads of those names;
         # 'circles' add the village centres around them. bbox is the overall lon/lat extent, for display.
         'fairport': {'label': 'Rochester to Fairport', 'bbox': (-77.6450, 43.0850, -77.4250, 43.1750),
                      'include': 'city', 'width': 1000.0,
                      'route': [(-693, 500), (470, 96), (2031, -473), (3469, -1007), (3953, -1349), (4546, -1863),
                                (5584, -3270), (6290, -4250), (7138, -4944), (8087, -5398), (9191, -5879),
                                (10022, -5940), (11230, -6242), (12347, -6374)],
                      'circles': [(12347, -6374, 1300.0), (6400, -4400, 700.0)]}}
DEFAULT_AREA = 'fairport'
LIDAR = {'id': 'NY_FEMAR2_Central_3_2018', 'label': 'USGS 3DEP LiDAR, NY FEMA R2 Central 3 (2018)',
         'base': 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/NY_FEMAR2_Central_3_2018/',
         'license': 'USGS 3DEP; U.S. public domain', 'year': 2018}
ORTHO = {'label': 'NYS Orthoimagery Latest (2022-2025 composite, ~30 cm)',
         'url': 'https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer/export',
         'credit': 'NYS ITS Geospatial Services',
         'rights': 'Available at no cost from the NYS orthoimagery program; redistribution rights not reviewed. Local reference cache only.'}
SPAWN = (-77.6047, 43.1573)  # Liberty Pole, Main St & East Ave: 3D street-test start
GRID = 2.0            # terrain / surface raster spacing in metres
ELEV_REF = 150.0      # game Y = elevation - ELEV_REF (downtown ground is ~145-165 m)
VERSION = 3  # 3: measured bridge-deck heights (deck_cm)


def depth():
    """EPT depth: 10 (~1.7 m point spacing, ~40 MB downtown) on laptops, 11 (~0.8 m, ~220 MB) for workstations."""
    try:
        return max(8, min(12, int(os.environ.get('ROC_LIDAR_DEPTH', '10'))))
    except ValueError:
        return 10


def detail_root():
    return store.ROOT / 'detail'


def manifest():
    return downloader.read_json(detail_root() / 'detail.json', None)


def chunk_name(cid):
    return cid.replace(':', '_')


def area_chunks(area='downtown', size=store.SIZE):
    spec = AREAS[area]
    if 'route' in spec:
        from shapely.geometry import LineString, Point, box
        from shapely.ops import unary_union
        shape_ = unary_union([LineString(spec['route']).buffer(spec['width'] / 2)] +
                             [Point(x, y).buffer(r) for x, y, r in spec.get('circles', [])])
        a, b, c, d = shape_.bounds
        out = set(area_chunks(spec['include'], size)) if spec.get('include') else set()
        out |= {f'{size}:{x}:{y}' for x in range(math.floor(a / size), math.floor(c / size) + 1)
                for y in range(math.floor(b / size), math.floor(d / size) + 1)
                if shape_.intersects(box(x * size, y * size, (x + 1) * size, (y + 1) * size))}
        return sorted(out, key=lambda c: tuple(map(int, c.split(':')[1:])))
    west, south, east, north = spec['bbox']
    xs, ys = zip(*(store.project(lon, lat) for lon, lat in ((west, south), (east, south), (west, north), (east, north))))
    return [f'{size}:{x}:{y}' for x in range(math.floor(min(xs) / size), math.floor(max(xs) / size) + 1)
            for y in range(math.floor(min(ys) / size), math.floor(max(ys) / size) + 1)]


def _json(url, policy, control, on_status):
    return json.loads(downloader.fetch_text(url, policy, control, on_status, limit=8 * 1024 * 1024))


# ---------------------------------------------------------------------------
# LiDAR acquisition (EPT octree nodes intersecting the area, one file at a time)

_HIERARCHY = {}


def _web_box(area=None, world=None):
    """EPSG:3857 box of an area's lon/lat bbox, or of a world-metre box (x0, y0, x1, y1)."""
    from pyproj import Transformer
    if world is not None:
        _, origin = store.projection()
        t = Transformer.from_crs(store.CRS, 3857, always_xy=True)
        xs, ys = t.transform([world[0] + origin[0], world[2] + origin[0]] * 2,
                             [world[1] + origin[1]] * 2 + [world[3] + origin[1]] * 2)
        return min(xs), min(ys), max(xs), max(ys)
    west, south, east, north = AREAS[area]['bbox']
    t = Transformer.from_crs(4326, 3857, always_xy=True)
    (x0, y0), (x1, y1) = t.transform(west, south), t.transform(east, north)
    return x0, y0, x1, y1


def lidar_nodes(area, max_depth, policy, control=None, on_status=None, world=None):
    x0, y0, x1, y1 = _web_box(area, world)
    pad = 60.0
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    if 'ept' not in _HIERARCHY:
        _HIERARCHY['ept'] = _json(LIDAR['base'] + 'ept.json', policy, control, on_status)
    info = _HIERARCHY['ept']
    b = info['bounds']
    nodes, todo = [], ['0-0-0-0']
    while todo:
        key_ = todo.pop()
        if key_ not in _HIERARCHY:
            _HIERARCHY[key_] = _json(LIDAR['base'] + f'ept-hierarchy/{key_}.json', policy, control, on_status)
        h = _HIERARCHY[key_]
        for key, count in h.items():
            d, X, Y, _ = map(int, key.split('-'))
            if d > max_depth:
                continue
            w = (b[3] - b[0]) / 2 ** d
            if b[0] + (X + 1) * w < x0 or b[0] + X * w > x1 or b[1] + (Y + 1) * w < y0 or b[1] + Y * w > y1:
                continue
            if count == -1:
                todo.append(key)
            elif count > 0:
                nodes.append((key, count))
    return sorted(nodes), info


def _read_las(path, returns=False):
    import laspy
    import numpy as np
    las = laspy.read(path)
    out = (np.asarray(las.x), np.asarray(las.y), np.asarray(las.z), np.asarray(las.classification))
    if returns:
        out += (np.asarray(las.return_number) < np.asarray(las.number_of_returns),)
    return out


def fetch_lidar(area, progress, control, on_status, policy, world=None):
    folder = detail_root() / 'lidar' / LIDAR['id']
    folder.mkdir(parents=True, exist_ok=True)
    progress('listing LiDAR tiles', 0)
    nodes, info = lidar_nodes(area, depth(), policy, control, on_status, world)
    total = sum(c for _, c in nodes)
    done_points = 0
    for i, (key, count) in enumerate(nodes, 1):
        dest = folder / f'{key}.laz'
        if dest.exists():
            try:
                if len(_read_las(dest)[3]) == count:
                    done_points += count
                    progress('downloading LiDAR', i, len(nodes))
                    continue
            except Exception:  # noqa: BLE001 - corrupt cache is downloaded again
                pass
            dest.unlink(missing_ok=True)
        downloader.download(LIDAR['base'] + f'ept-data/{key}.laz', dest, policy=policy, control=control,
                            progress=lambda st: None)
        if len(_read_las(dest)[3]) != count:
            dest.unlink(missing_ok=True)
            raise DownloadError(f'LiDAR tile {key} has the wrong point count', 'It will be downloaded again on Resume.', retryable=True)
        done_points += count
        progress('downloading LiDAR', i, len(nodes))
    return [folder / f'{k}.laz' for k, _ in nodes], total


# ---------------------------------------------------------------------------
# Aerial photos: one exact chunk square per request, in the world's UTM grid

def fetch_ortho(chunks, progress, control, policy, pixels):
    folder = detail_root() / 'ortho'
    folder.mkdir(parents=True, exist_ok=True)
    _, origin = store.projection()
    from urllib.parse import urlencode
    for i, cid in enumerate(chunks, 1):
        dest = folder / f'{chunk_name(cid)}.jpg'
        if not (dest.exists() and dest.stat().st_size > 2000):
            size, x, y = map(int, cid.split(':'))
            e0, n0 = origin[0] + x * size, origin[1] + y * size
            query = urlencode({'bbox': f'{e0},{n0},{e0 + size},{n0 + size}', 'bboxSR': 32618, 'imageSR': 32618,
                               'size': f'{pixels},{pixels}', 'format': 'jpg', 'f': 'image', 'transparent': 'false'})
            data = _fetch_bytes(ORTHO['url'] + '?' + query, policy, control)
            if not data.startswith(b'\xff\xd8'):
                raise DownloadError('Aerial photo service returned an error instead of an image',
                                    'The NYS imagery service may be busy; press Resume later.', retryable=True)
            downloader.atomic_write(dest, data)
            time.sleep(0.25)  # polite pacing for a public state service
        progress('downloading aerial photos', i, len(chunks))


def _fetch_bytes(url, policy, control):
    from urllib.request import urlopen
    ctl = downloader._Control(control, None, policy, downloader.Status(url=url))

    def once():
        with urlopen(downloader._request(url), timeout=policy.read_timeout) as res:
            return res.read(16 * 1024 * 1024)
    return downloader._with_retries(once, ctl, policy)


# ---------------------------------------------------------------------------
# Processing

def _fill(grid, iterations=400):
    """Fill NaN cells by repeated neighbour averaging (building interiors, gaps)."""
    import numpy as np
    g = grid.copy()
    for _ in range(iterations):
        nan = np.isnan(g)
        if not nan.any():
            break
        p = np.pad(g, 1, constant_values=np.nan)
        stack = np.stack([p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]])
        cnt = (~np.isnan(stack)).sum(0)
        s = np.nansum(stack, 0)
        upd = nan & (cnt > 0)
        g[upd] = s[upd] / cnt[upd]
    g[np.isnan(g)] = np.nanmedian(g) if (~np.isnan(g)).any() else ELEV_REF
    return g


def process(area, files, chunks, progress, size=store.SIZE, pad=0):
    import numpy as np
    from pyproj import Transformer
    from shapely import contains_xy
    from shapely.geometry import shape, Polygon
    to_world = Transformer.from_crs(3857, store.CRS, always_xy=True)
    _, origin = store.projection()
    xs_c = [int(c.split(':')[1]) for c in chunks]
    ys_c = [int(c.split(':')[2]) for c in chunks]
    x0, y0 = min(xs_c) * size - pad * GRID, min(ys_c) * size - pad * GRID
    nx = int((max(xs_c) + 1 - min(xs_c)) * size / GRID) + 1 + 2 * pad
    ny = int((max(ys_c) + 1 - min(ys_c)) * size / GRID) + 1 + 2 * pad
    # Accumulators on the area grid (node centres at x0 + i*GRID).
    gsum = np.zeros((ny, nx)); gcnt = np.zeros((ny, nx))
    dsm = np.full((ny, nx), -np.inf)
    s_all = np.zeros((ny, nx)); s_multi = np.zeros((ny, nx))  # vegetation: pulses that return several echoes
    dk_sum = np.zeros((ny, nx)); dk_cnt = np.zeros((ny, nx))  # LiDAR class 17: bridge decks as surveyed
    for k, f in enumerate(files, 1):
        x, y, z, cls, multi = _read_las(f, returns=True)
        keep = ~np.isin(cls, (7, 18))
        x, y, z, cls, multi = x[keep], y[keep], z[keep], cls[keep], multi[keep]
        e, n = to_world.transform(x, y)
        e = e - origin[0]; n = n - origin[1]
        i = np.rint((e - x0) / GRID).astype(np.int64); j = np.rint((n - y0) / GRID).astype(np.int64)
        ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny)
        i, j, z, cls, multi = i[ok], j[ok], z[ok], cls[ok], multi[ok]
        ground = np.isin(cls, (2, 9, 20))
        np.add.at(gsum, (j[ground], i[ground]), z[ground])
        np.add.at(gcnt, (j[ground], i[ground]), 1)
        surf = cls == 1
        np.maximum.at(dsm, (j[surf], i[surf]), z[surf])
        np.add.at(s_all, (j[surf], i[surf]), 1)
        np.add.at(s_multi, (j[surf], i[surf]), multi[surf])
        deck = cls == 17
        np.add.at(dk_sum, (j[deck], i[deck]), z[deck])
        np.add.at(dk_cnt, (j[deck], i[deck]), 1)
        if k % 20 == 0:
            progress('measuring terrain and buildings', k, len(files))
    with np.errstate(invalid='ignore', divide='ignore'):
        dem = np.where(gcnt > 0, gsum / np.maximum(gcnt, 1), np.nan)
    progress('filling terrain gaps', 0)
    dem = _fill(dem)
    ndsm = np.where(np.isfinite(dsm), dsm - dem, np.nan)
    # Buildings from the active snapshot (stable OSM IDs).
    snapshot = store.active()
    if not snapshot:
        raise ValueError('Build the county world first; downtown detail is attached to its buildings.')
    buildings = {}
    reach = math.ceil(pad * GRID / size)  # neighbouring chunks inside the padding: their buildings straddle the edge
    around = {f'{size}:{x}:{y}' for c in chunks for x in range(int(c.split(':')[1]) - reach, int(c.split(':')[1]) + reach + 1)
              for y in range(int(c.split(':')[2]) - reach, int(c.split(':')[2]) + reach + 1)}
    for cid in sorted(around):
        data = store.read_chunk(snapshot, cid)
        for f in (data or {}).get('features', []):
            if f['kind'] == 'building' and f['id'] not in buildings:
                buildings[f['id']] = f
    gx = x0 + np.arange(nx) * GRID; gy = y0 + np.arange(ny) * GRID
    heights = {}
    roof_profiles = {}
    from world_roofs import fit, evaluate
    footprint_mask = np.zeros((ny, nx), dtype=bool)
    measured = 0
    for n_b, (fid, f) in enumerate(buildings.items(), 1):
        try:
            poly = shape(f['geometry']) if f.get('geometry') else Polygon(f['points'])
        except Exception:  # noqa: BLE001
            continue
        if poly.is_empty or not poly.is_valid:
            continue
        a, b_, c, d = poly.bounds
        i0, i1 = max(0, int((a - x0) // GRID)), min(nx - 1, int((c - x0) // GRID) + 1)
        j0, j1 = max(0, int((b_ - y0) // GRID)), min(ny - 1, int((d - y0) // GRID) + 1)
        if i0 > i1 or j0 > j1:
            continue
        XX, YY = np.meshgrid(gx[i0:i1 + 1], gy[j0:j1 + 1])
        inside = contains_xy(poly, XX, YY)
        footprint_mask[j0:j1 + 1, i0:i1 + 1] |= contains_xy(poly.buffer(2.0), XX, YY)
        core = contains_xy(poly.buffer(-1.0), XX, YY) if poly.area > 60 else inside
        if not core.any():
            core = inside
        base = float(np.percentile(dem[j0:j1 + 1, i0:i1 + 1][inside], 10)) if inside.any() else None
        vals = ndsm[j0:j1 + 1, i0:i1 + 1][core]
        vals = vals[np.isfinite(vals)]
        if base is None:
            continue
        if len(vals) >= 2 and np.percentile(vals, 90) >= 2.5:
            roof = float(np.percentile(vals, 90))
            heights[fid] = [round(roof, 1), round(base - ELEV_REF, 2), 'lidar']
            measured += 1
            elevations=dsm[j0:j1+1,i0:i1+1][core]-ELEV_REF
            profile=fit(XX[core],YY[core],elevations,base-ELEV_REF)
            if profile:
                corners=[evaluate(profile,x,y) for x,y in poly.exterior.coords] if poly.geom_type=='Polygon' else []
                if corners and min(corners)>=base-ELEV_REF+2 and max(corners)<=base-ELEV_REF+roof+3:
                    roof_profiles[fid]=profile
        else:
            heights[fid] = [None, round(base - ELEV_REF, 2), 'osm']
        if n_b % 500 == 0:
            progress('measuring buildings', n_b, len(buildings))
    # Trees: tall unclassified returns away from building footprints whose pulses split into
    # several echoes (foliage); flat roofs missing from OSM return single echoes.  Thinned to ~6 m.
    with np.errstate(invalid='ignore', divide='ignore'):
        porous = (s_multi / np.maximum(s_all, 1)) >= 0.3
    canopy = np.where(footprint_mask | ~porous, np.nan, ndsm)
    # Crown width: tall canopy cells (>= 3 m) in the 5 x 5 cells (10 m) around each peak. A lamp, sign or
    # pole fills one or two 2 m cells; a real crown four or more. world_furniture uses this to tell them apart.
    tall = (np.isfinite(canopy) & (canopy >= 3.0)).astype(np.int32)
    cs = np.pad(tall, ((3, 2), (3, 2))).cumsum(0).cumsum(1)
    crown_cells = cs[5:, 5:] - cs[:-5, 5:] - cs[5:, :-5] + cs[:-5, :-5]
    trees_by_chunk = {}
    step = 3  # grid cells (6 m)
    for j in range(0, ny - step, step):
        for i in range(0, nx - step, step):
            block = canopy[j:j + step, i:i + step]
            if not np.isfinite(block).any():
                continue
            h = float(np.nanmax(block))
            if 4.0 <= h <= 35.0 and np.isfinite(block).sum() >= 3:
                bj, bi = np.unravel_index(np.nanargmax(block), block.shape)
                tx, ty = float(gx[i + bi]), float(gy[j + bj])
                cid = store.chunk_id(tx, ty, size)
                cells = int(crown_cells[j + bj, i + bi])
                radius = min(6.0, max(1.5, math.sqrt(cells * GRID * GRID / math.pi)))
                trees_by_chunk.setdefault(cid, []).append([round(tx, 1), round(ty, 1), round(h, 1), round(radius, 1), cells])
    # Per-chunk files.
    out = detail_root() / 'chunks'
    out.mkdir(parents=True, exist_ok=True)
    per = int(size / GRID)
    for cid in chunks:
        _, cx, cy = map(int, cid.split(':'))
        i0, j0 = int((cx * size - x0) / GRID), int((cy * size - y0) / GRID)
        tile = dem[j0:j0 + per + 1, i0:i0 + per + 1]
        cm = np.clip(np.rint((tile - ELEV_REF) * 100), -32768, 32767).astype('<i2')
        dk = dk_cnt[j0:j0 + per + 1, i0:i0 + per + 1]
        deck_cm = None
        if dk.any():
            dz = np.where(dk > 0, np.rint((dk_sum[j0:j0 + per + 1, i0:i0 + per + 1] / np.maximum(dk, 1) - ELEV_REF) * 100), -32768)
            deck_cm = base64.b64encode(np.clip(dz, -32768, 32767).astype('<i2').tobytes()).decode()
        owned = {fid: v for fid, v in heights.items() if _owner(buildings[fid], size) == cid}
        payload = {'id': cid, 'version': VERSION, 'grid': GRID, 'n': per + 1, 'origin': [cx * size, cy * size],
                   'elev_ref': ELEV_REF, 'terrain_cm': base64.b64encode(cm.tobytes()).decode(), **({'deck_cm': deck_cm} if deck_cm else {}), 'trees': trees_by_chunk.get(cid, []),
                   'heights': {fid: v for fid, v in heights.items() if _touches(buildings[fid], cid, size)}, 'owned': len(owned), 'roof_profiles': {fid:v for fid,v in roof_profiles.items() if _touches(buildings[fid],cid,size)}}
        downloader.atomic_write(out / f'{chunk_name(cid)}.json', json.dumps(payload, separators=(',', ':')).encode())
    return {'buildings': len(buildings), 'measured': measured, 'roof_profiles': len(roof_profiles), 'trees': sum(len(v) for v in trees_by_chunk.values()),
            'ground_min': round(float(dem.min()), 2), 'ground_max': round(float(dem.max()), 2),
            'ground_median': round(float(np.median(dem)), 2)}


def _owner(f, size):
    pts = f['points']
    return store.chunk_id(sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), size)


def _touches(f, cid, size):
    _, cx, cy = map(int, cid.split(':'))
    xs = [p[0] for p in f['points']]; ys = [p[1] for p in f['points']]
    return not (max(xs) < cx * size or min(xs) > (cx + 1) * size or max(ys) < cy * size or min(ys) > (cy + 1) * size)


def acquire(progress=lambda *a: None, control=None, on_status=None, area=DEFAULT_AREA, lock=True):
    if lock:
        with store.exclusive_build():
            return _acquire(progress, control, on_status, area)
    return _acquire(progress, control, on_status, area)


BLOCK = 8   # chunks per block side (2 km): LiDAR is fetched and measured one block at a time
PAD = 32    # grid cells (64 m) of extra LiDAR around each block, so neighbouring blocks agree at their edges


def blocks(chunks, size=store.SIZE):
    out = {}
    for c in chunks:
        _, x, y = map(int, c.split(':'))
        out.setdefault((x // BLOCK, y // BLOCK), []).append(c)
    return [out[k] for k in sorted(out)]


def _done(cid):
    try:
        return json.loads((detail_root() / 'chunks' / f'{chunk_name(cid)}.json').read_bytes()).get('version') == VERSION
    except (OSError, ValueError):
        return False


def _acquire(progress, control, on_status, area):
    if not store.active():
        raise ValueError('Build the county world first (Build / update county); 3D detail is attached to its buildings.')
    policy = Policy(give_up_after=6 * 3600)
    chunks = area_chunks(area)
    todo = [b for b in blocks(chunks) if not all(_done(c) for c in b)]
    store.ensure_space((150 + 2 * len(todo)) * 1024 ** 2)
    pixels = 1024  # ~25 cm per pixel, close to the source resolution
    totals, points, tiles = {}, 0, set()
    size = store.SIZE
    for k, block in enumerate(todo, 1):
        label = f'block {k} of {len(todo)}'
        xs = [int(c.split(':')[1]) for c in block]; ys = [int(c.split(':')[2]) for c in block]
        world = (min(xs) * size - PAD * GRID, min(ys) * size - PAD * GRID,
                 (max(xs) + 1) * size + PAD * GRID, (max(ys) + 1) * size + PAD * GRID)
        sub = lambda phase, *a, label=label: progress(f'{phase} ({label})', *a)  # noqa: E731
        files, pts = fetch_lidar(area, sub, control, on_status, policy, world)
        points += pts; tiles |= set(files)
        fetch_ortho(block, sub, control, policy, pixels)
        sub('measuring terrain and buildings', 0, len(files))
        stats = process(area, files, block, sub, pad=PAD)
        for key, v in stats.items():
            if key.startswith('ground_'):
                totals[key] = v if key not in totals else (min if key.endswith('min') else max)(totals[key], v)
            else:
                totals[key] = totals.get(key, 0) + v
    old = manifest() or {}
    stats = {**(old.get('stats') or {}), **{k: v for k, v in totals.items() if not k.startswith('ground_')}} if todo else old.get('stats', {})
    if not todo and not stats:
        stats = {'buildings': 0, 'measured': 0, 'roof_profiles': 0, 'trees': 0}
    stats.setdefault('measured', 0); stats.setdefault('buildings', 0); stats.setdefault('trees', 0)
    meta = {'version': VERSION, 'area': area, 'label': AREAS[area]['label'], 'bbox': AREAS[area]['bbox'], 'chunks': chunks,
            'created_at': store.now(), 'snapshot': store.active(), 'grid_m': GRID, 'elev_ref': ELEV_REF, 'lidar_depth': depth(),
            'lidar': {**LIDAR, 'points': points or (old.get('lidar') or {}).get('points', 0),
                      'tiles': len(tiles) or (old.get('lidar') or {}).get('tiles', 0)}, 'ortho': {**ORTHO, 'pixels': pixels},
            'stats': stats,
            'accuracy': {'heights': f"LiDAR-derived (USGS {LIDAR['year']}), 90th percentile of returns inside the OSM footprint; not survey verified; buildings newer than {LIDAR['year']} keep OSM estimates",
                         'terrain': f'LiDAR ground and water returns averaged on a {GRID:g} m grid',
                         'trees': 'Tall LiDAR returns outside building footprints; positions approximate, species unknown',
                         'roofs': 'LiDAR-fitted single planes and gables where the sample fit passes a holdout test; remaining roofs flat estimates',
                         'facades': 'Procedural placeholder; real facades not yet verified'}}
    downloader.atomic_write(detail_root() / 'detail.json', json.dumps(meta, indent=1).encode())
    progress('detail ready', stats['measured'])
    return meta


def read_chunk(cid):
    path = detail_root() / 'chunks' / f'{chunk_name(cid)}.json'
    if not path.is_file():
        return None
    raw = path.read_bytes()
    # Trees detected over the carriageway move to the curbside tree pit (or are dropped) once,
    # against the active snapshot's roads; the settled payload is written back (raw kept).
    try:
        import world_trees
        raw, changed = world_trees.settle_bytes(raw, cid)
        if changed:
            downloader.atomic_write(path, raw)
    except Exception as exc:  # noqa: BLE001 - an unsettled chunk is still playable
        print(f'Tree settling skipped for {cid}: {exc}')
    # Trees and street furniture from evidence (Mapillary, OSM, LiDAR), see world_furniture.
    try:
        import world_furniture
        raw, changed = world_furniture.apply_bytes(raw, cid)
        if changed:
            downloader.atomic_write(path, raw)
    except Exception as exc:  # noqa: BLE001 - LiDAR trees alone are still playable
        print(f'Furniture placement skipped for {cid}: {exc}')
    # Rivers, falls and bridge decks (world_water), computed once and written back.
    try:
        import world_water
        raw, changed = world_water.attach_bytes(raw, cid)
        if changed:
            downloader.atomic_write(path, raw)
    except Exception as exc:  # noqa: BLE001 - a chunk without water is still playable
        print(f'Water model skipped for {cid}: {exc}')
    return raw


def ortho_path(cid):
    path = detail_root() / 'ortho' / f'{chunk_name(cid)}.jpg'
    return path if path.is_file() else None
