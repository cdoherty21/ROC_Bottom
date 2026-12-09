"""Stepped building massing from cached USGS 3DEP LiDAR (public domain).

The downtown detail job stores one roof height per OSM building. Large downtown
blocks are often several buildings under one footprint (the Sibley block is a
12-storey tower, a 6-storey store and a clock tower), so one height turns them
into a single box. This module re-reads the LiDAR tiles already cached by
``world_detail`` and splits each footprint near the spawn into height tiers:
nested polygons, each with its measured roof height.

Output: ``ROOT/detail/massing.json`` (local derived data; never committed).
Tier outlines come from a 1 m surface raster, are clipped to the OSM footprint
so outer walls keep their mapped position, and are estimates from 2018 LiDAR,
not surveyed geometry.
"""
import json
import math
import time

import downloader
import world_detail as detail
import world_store as store

VERSION = 2
CELL = 1.0             # surface raster spacing (m)
MIN_TIER_AREA = 30.0   # smallest tier kept (m^2); a clock tower is ~60-90 m^2
MIN_STEP = 3.0         # smallest height difference between tiers (~one storey)
MAX_TIERS = 6
RADIUS = 320.0         # metres around the spawn
HOLE_AREA = 150.0      # interior gaps smaller than this are filled (real light wells are larger)
MERGE_SHARE = 0.8  # an upper tier covering >= 80% of the one below is merged into it
SPILL_NEAR = 4.0    # m: upper pieces this close to a taller neighbour may be its spilled points
SPILL_AREA = 250    # m2: only small pieces are tested (a real tower is larger)


def path():
    return detail.detail_root() / 'massing.json'


def read():
    file = path()
    if not file.is_file():
        return {}
    try:
        data = json.loads(file.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}
    return data if data.get('version') == VERSION else {}


def _surface(bounds, files):
    """1 m max-height surface (game Y) of non-ground, non-noise returns inside bounds."""
    import numpy as np
    from pyproj import Transformer
    to_world = Transformer.from_crs(3857, store.CRS, always_xy=True)
    to_web = Transformer.from_crs(store.CRS, 3857, always_xy=True)
    _, origin = store.projection()
    x0, y0, x1, y1 = bounds
    nx, ny = int((x1 - x0) / CELL) + 1, int((y1 - y0) / CELL) + 1
    dsm = np.full((ny, nx), -np.inf)
    wx, wy = to_web.transform([x0 + origin[0], x1 + origin[0], x0 + origin[0], x1 + origin[0]],
                              [y0 + origin[1], y0 + origin[1], y1 + origin[1], y1 + origin[1]])
    wb = (min(wx) - 5, min(wy) - 5, max(wx) + 5, max(wy) + 5)
    import laspy
    for f in files:
        try:
            with laspy.open(f) as r:
                lo, hi = r.header.mins, r.header.maxs
            if hi[0] < wb[0] or lo[0] > wb[2] or hi[1] < wb[1] or lo[1] > wb[3]:
                continue
        except Exception:  # noqa: BLE001 - unreadable header: read the whole file below
            pass
        x, y, z, cls = detail._read_las(f)
        keep = (x >= wb[0]) & (x <= wb[2]) & (y >= wb[1]) & (y <= wb[3]) & (cls == 1)
        if not keep.any():
            continue
        e, n = to_world.transform(x[keep], y[keep])
        e = np.asarray(e) - origin[0]; n = np.asarray(n) - origin[1]
        i = np.floor((e - x0) / CELL).astype(np.int64); j = np.floor((n - y0) / CELL).astype(np.int64)
        ok = (i >= 0) & (i < nx) & (j >= 0) & (j < ny)
        np.maximum.at(dsm, (j[ok], i[ok]), z[keep][ok] - detail.ELEV_REF)
    dsm[~np.isfinite(dsm)] = np.nan
    return dsm


def _median3(a):
    import numpy as np
    p = np.pad(a, 1, mode='edge')
    stack = np.stack([p[j:j + a.shape[0], i:i + a.shape[1]] for j in range(3) for i in range(3)])
    with np.errstate(all='ignore'):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter('ignore', RuntimeWarning)
            return np.nanmedian(stack, axis=0)


def _levels(h):
    """Height levels (relative to base) present in a footprint: histogram peaks >= MIN_TIER_AREA."""
    import numpy as np
    h = h[np.isfinite(h) & (h > 2.0)]
    if len(h) < MIN_TIER_AREA:
        return []
    bins = np.arange(0, h.max() + 1.0, 0.5)
    hist, edges = np.histogram(h, bins=bins)
    smooth = np.convolve(hist, np.ones(5), mode='same')
    peaks = []
    for k in np.argsort(-smooth):
        centre = (edges[k] + edges[k + 1]) / 2
        if smooth[k] * CELL * CELL / 5 < MIN_TIER_AREA * 0.25:
            break
        if all(abs(centre - p) >= MIN_STEP for p in peaks):
            near = h[np.abs(h - centre) < MIN_STEP / 2]
            if len(near) * CELL * CELL >= MIN_TIER_AREA:
                peaks.append(float(centre))
        if len(peaks) >= MAX_TIERS:
            break
    return sorted(peaks)


def _polygons(mask, x0, y0, footprint):
    from shapely.geometry import box
    from shapely.ops import unary_union
    import numpy as np
    cells = []
    for j, i in zip(*np.nonzero(mask)):
        cells.append(box(x0 + i * CELL, y0 + j * CELL, x0 + (i + 1) * CELL, y0 + (j + 1) * CELL))
    if not cells:
        return None
    # Close small gaps (no-return cells, dark skylights), then open to remove slivers.
    shape = unary_union(cells).buffer(1.5, join_style=2).buffer(-1.5, join_style=2)
    shape = shape.buffer(-1.0, join_style=2).buffer(1.0, join_style=2)
    shape = _fill_holes(shape, HOLE_AREA)
    # Snap to the mapped walls where the tier reaches them (within ~1.6 m), then simplify the
    # 1 m raster staircase into straight walls.
    edge = footprint.boundary.buffer(1.6, join_style=2)
    shape = shape.union(shape.buffer(1.6, join_style=2).intersection(edge)).intersection(footprint)
    shape = _fill_holes(shape.simplify(1.3, preserve_topology=True), HOLE_AREA)
    return shape if not shape.is_empty and shape.area >= MIN_TIER_AREA else None


def _fill_holes(shape, limit):
    from shapely.geometry import MultiPolygon, Polygon
    def fill(p):
        return Polygon(p.exterior, [r for r in p.interiors if Polygon(r).area >= limit])
    if shape.geom_type == 'Polygon':
        return fill(shape)
    if shape.geom_type == 'MultiPolygon':
        return MultiPolygon([fill(p) for p in shape.geoms])
    return shape


def _no_holes(poly):
    """Cut a polygon through each interior court so every piece is hole-free (the renderer's
    per-chunk roof triangulation cannot handle holes clipped by chunk edges)."""
    from shapely.geometry import LineString
    from shapely.ops import split
    todo, done = [poly], []
    while todo:
        p = todo.pop()
        if p.geom_type != 'Polygon' or p.is_empty:
            continue
        if not p.interiors:
            done.append(p)
            continue
        c = list(p.interiors[0].centroid.coords)[0]
        a, b, cc, d = p.bounds
        pieces = split(p, LineString([(c[0], b - 1), (c[0], d + 1)]))
        parts = [g for g in pieces.geoms if g.geom_type == 'Polygon']
        if len(parts) < 2:  # degenerate: fall back to filling the court
            from shapely.geometry import Polygon
            done.append(Polygon(p.exterior))
            continue
        todo.extend(parts)
    return done


def _rings(shape):
    parts = [shape] if shape.geom_type == 'Polygon' else [g for g in getattr(shape, 'geoms', []) if g.geom_type == 'Polygon']
    parts = [q for p in parts for q in _no_holes(p)]
    out = []
    for p in parts:
        if p.area < MIN_TIER_AREA:
            continue
        out.append([[[round(x, 2), round(y, 2)] for x, y in list(r.coords)[:-1]]
                    for r in [p.exterior, *p.interiors]])
    return out


def _spill(rings, key, height, others, near=SPILL_NEAR, limit=SPILL_AREA):
    """A small upper piece hugging a taller neighbour's footprint is that neighbour's LiDAR, not a tier."""
    from shapely.geometry import Polygon
    piece = Polygon(rings[0], rings[1:])
    if piece.area > limit:
        return False
    for other_key, other, other_height in others:
        if other_key != key and other_height >= height - 2 and piece.distance(other) < near                 and piece.intersection(other.buffer(near)).area >= .4 * piece.area:
            return True
    return False


TILE = 800.0  # metres; areas larger than this are measured tile by tile and merged
CITY_RADIUS = 3300.0  # covers the 'city' detail area (world_detail.AREAS) around the Liberty Pole


def build(spawn=None, radius=RADIUS, progress=lambda *a: None, chunks=None):
    """Measure tiers for buildings whose footprint lies within ``radius`` of the spawn or, with ``chunks``,
    for every building in the 800 m tiles that cover those chunks (the whole detail area)."""
    snapshot = store.active()
    if not snapshot:
        raise ValueError('No active world snapshot.')
    sx, sy = spawn or store.project(*detail.SPAWN)
    started = time.time()
    if chunks:
        size = store.SIZE
        keys = sorted({(math.floor((int(c.split(':')[1]) + .5) * size / TILE), math.floor((int(c.split(':')[2]) + .5) * size / TILE))
                       for c in chunks})
        result, radius = {}, 1e9
        for k, (i, j) in enumerate(keys, 1):
            progress('measuring building tiers', k, len(keys))
            result.update(_measure(sx, sy, radius, (i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE), lambda *a: None))
    elif radius <= TILE / 2:
        result = _measure(sx, sy, radius, None, progress)
    else:
        result, n = {}, math.ceil(2 * radius / TILE)
        tiles = [(sx - radius + (i + .5) * TILE, sy - radius + (j + .5) * TILE) for i in range(n) for j in range(n)]
        tiles = [t for t in tiles if math.hypot(max(0, abs(t[0] - sx) - TILE / 2), max(0, abs(t[1] - sy) - TILE / 2)) <= radius]
        for k, (cx, cy) in enumerate(tiles, 1):
            progress('measuring building tiers', k, len(tiles))
            result.update(_measure(sx, sy, radius, (cx - TILE / 2, cy - TILE / 2, cx + TILE / 2, cy + TILE / 2), lambda *a: None))
    data = {'version': VERSION, 'snapshot': snapshot, 'spawn': [round(sx, 2), round(sy, 2)], 'radius': radius,
            'cell_m': CELL, 'source': detail.LIDAR['label'], 'license': detail.LIDAR['license'],
            'method': 'Histogram height levels of a median-filtered 1 m LiDAR surface inside each OSM '
                      'footprint; nested tiers clipped to the footprint. Estimated, not surveyed.',
            'created': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'seconds': round(time.time() - started, 1),
            'buildings': result}
    downloader.atomic_write(path(), json.dumps(data, separators=(',', ':')).encode())
    return data


def _measure(sx, sy, radius, square, progress):
    """Tiers for buildings within ``radius`` of (sx, sy) and, when given, whose centroid lies in ``square``."""
    import numpy as np
    from shapely import contains_xy
    from shapely.geometry import shape as to_shape
    snapshot = store.active()
    files = sorted((detail.detail_root() / 'lidar').rglob('*.laz'))
    if not files:
        raise ValueError('Download downtown 3D detail first; no cached LiDAR tiles.')
    bounds = (sx - radius - 60, sy - radius - 60, sx + radius + 60, sy + radius + 60) if square is None else \
        (square[0] - 60, square[1] - 60, square[2] + 60, square[3] + 60)
    progress('reading LiDAR', 0, len(files))
    dsm = _surface(bounds, files)
    surface = _median3(dsm)
    x0, y0 = bounds[0], bounds[1]
    gx = x0 + (np.arange(dsm.shape[1]) + .5) * CELL
    gy = y0 + (np.arange(dsm.shape[0]) + .5) * CELL
    size = store.SIZE
    chunks = {f'{size}:{i}:{j}' for i in range(math.floor(bounds[0] / size), math.floor(bounds[2] / size) + 1)
              for j in range(math.floor(bounds[1] / size), math.floor(bounds[3] / size) + 1)}
    heights, features = {}, {}
    for cid in chunks:
        raw = detail.read_chunk(cid)
        d = json.loads(raw) if isinstance(raw, (bytes, str)) else (raw or {})
        heights.update(d.get('heights') or {})
        for f in (store.read_chunk(snapshot, cid) or {}).get('features', []):
            if f.get('kind') == 'building' and f.get('geometry'):
                features.setdefault(f.get('asset_key') or f['id'], f)
    # Neighbouring footprints and their measured heights: OSM outlines are offset from the LiDAR by a
    # metre or two, so a tall neighbour's points spill into the edge of a low building as a fake tier.
    others = []
    for key, f in features.items():
        try:
            other = to_shape(f['geometry'])
        except Exception:  # noqa: BLE001
            continue
        h = heights.get(f['id']) or heights.get(key)
        if other.is_valid and not other.is_empty and h and h[0] is not None:
            others.append((key, other, float(h[0])))
    result = {}
    for n, (key, f) in enumerate(sorted(features.items()), 1):
        try:
            poly = to_shape(f['geometry'])
        except Exception:  # noqa: BLE001
            continue
        if poly.is_empty or not poly.is_valid or poly.area < 150 or poly.geom_type != 'Polygon':
            continue
        c = poly.centroid
        if math.hypot(c.x - sx, c.y - sy) > radius:
            continue
        if square is not None and not (square[0] <= c.x < square[2] and square[1] <= c.y < square[3]):
            continue
        measured = heights.get(f['id']) or heights.get(key)
        if not measured or measured[1] is None:
            continue
        base = float(measured[1])
        a, b, cc, d = poly.bounds
        i0, i1 = max(0, int((a - x0) // CELL)), min(dsm.shape[1] - 1, int((cc - x0) // CELL) + 1)
        j0, j1 = max(0, int((b - y0) // CELL)), min(dsm.shape[0] - 1, int((d - y0) // CELL) + 1)
        if i0 >= i1 or j0 >= j1:
            continue
        XX, YY = np.meshgrid(gx[i0:i1 + 1], gy[j0:j1 + 1])
        inside = contains_xy(poly.buffer(-0.6), XX, YY)
        rel = surface[j0:j1 + 1, i0:i1 + 1] - base
        rel = np.where(inside, rel, np.nan)
        levels = _levels(rel)
        if len(levels) < 2:
            continue
        # Assign each cell to the nearest level; tier k = cells at level >= k (nested massing).
        lv = np.array(levels)
        with np.errstate(invalid='ignore'):
            idx = np.where(np.isfinite(rel), np.abs(rel[..., None] - lv).argmin(axis=-1), -1)
        tiers = []
        for k, level in enumerate(levels):
            mask = idx >= k if k else (idx >= 0) | inside
            shape = poly if k == 0 else _polygons(mask, gx[i0] - CELL / 2, gy[j0] - CELL / 2, poly)
            if shape is None:
                continue
            vals = rel[idx == k]
            top = float(np.percentile(vals, 85)) if len(vals) else level
            rings = _rings(shape)
            if rings:
                tiers.append({'top': round(base + top, 2), 'height': round(top, 1),
                              'area': round(shape.area), 'polygons': rings})
        for tier in tiers[1:]:
            tier['polygons'] = [r for r in tier['polygons'] if not _spill(r, key, tier['height'], others)]
        tiers = [t for t in tiers if t['polygons']]
        # A tier covering most of the one below it is the same walls (roof clutter and LiDAR noise
        # split them): raise the lower tier to its height and drop the upper one, so outer walls run
        # continuously instead of showing a parapet every few metres.
        k = 0
        while k + 1 < len(tiers):
            if tiers[k + 1]['area'] >= MERGE_SHARE * tiers[k]['area']:
                upper = tiers.pop(k + 1)
                tiers[k]['top'], tiers[k]['height'] = upper['top'], upper['height']
            else:
                k += 1
        # Each upper polygon starts on the highest lower tier under it (a clock tower that the
        # opening step separated from the tower tier stands on the store roof, not in the air).
        from shapely.geometry import Polygon as P
        for k, tier in enumerate(tiers[1:], 1):
            lows = []
            for rings in tier['polygons']:
                point = P(rings[0], rings[1:]).representative_point()
                under = [t['top'] for t in tiers[:k] if any(P(r[0], r[1:]).buffer(1.0).contains(point) for r in t['polygons'])]
                lows.append(round(max(under, default=tiers[0]['top']), 2))
            tier['lows'] = lows
        if len(tiers) >= 2:
            result[key] = {'base': round(base, 2), 'tiers': tiers}
        if n % 50 == 0:
            progress('measuring tiers', n, len(features))
    return result


if __name__ == '__main__':
    out = build(progress=lambda *a: print(*a, flush=True))
    print(len(out['buildings']), 'buildings with tiers in', out['seconds'], 's')
