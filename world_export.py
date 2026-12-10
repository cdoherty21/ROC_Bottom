"""Blender, QGIS and Unreal Engine 5 export pipeline (job kind "export").

For one area (downtown or any planning-area city/village) this writes, under
``ROOT/exports/<area>/`` (local only; it can contain the NYS imagery cache):

gis/world.gpkg            buildings, roads, water, vegetation, trees, chunks, towns, centres (EPSG:32618)
terrain/dem.asc|.tif      LiDAR terrain (absolute metres) - .tif and hillshade.tif made by QGIS
terrain/heightmap_r16.png UE5 Landscape heightmap (16-bit) + scale values in ue5/manifest.json
textures/                 aerial photo per chunk (+ world files), ortho.tif mosaic (QGIS), facade textures
qgis/ROC_<area>.qgz       styled QGIS project (towns white, centres yellow, water blue, buildings by height)
blender/ROC_<area>.blend  terrain, buildings and trees per chunk collection
ue5/<chunk>.fbx           per-chunk meshes for Unreal (metres -> centimetres via FBX unit scale); .glb too with ROC_EXPORT_GLB=1
ue5/roc_import_ue5.py     run inside Unreal Editor to import with Nanite + complex collision and place chunks
ue5/manifest.json         coordinates, chunk origins, landscape scale, provenance and rights

Each external tool step is optional: without QGIS the GeoPackage, DEM grid and heightmap are still
written; without Blender the package and instructions are still written.
"""
import json
import math
import os
import shutil
import struct
import time
import zlib
from pathlib import Path

import devtools
import downloader
import world_detail as detail
import world_regions as regions
import world_store as store
import world_streets as streets
import world_streetscape as streetscape
import world_water as water
import world_buildings as buildings
import world_materials
import world_facades
import world_scans
import world_shared

APP = Path(__file__).resolve().parent
MAX_CHUNKS = 400
STYLES = ('glass', 'concrete', 'stone', 'brick', 'house')
BAY = {'glass': (3.0, 3.8), 'concrete': (4.0, 3.8), 'stone': (3.6, 4.0), 'brick': (3.4, 3.6), 'house': (4.5, 3.0)}
VERSION = 1


# ---------------------------------------------------------------------------
# areas

def areas():
    # These are optional export bounds within one continuous world, not separate maps.
    out = [{'id': 'downtown', 'label': 'Downtown Rochester — Liberty Pole and surrounding blocks',
            'detail': True, 'group': 'rochester'},
           {'id': 'park', 'label': 'Park Avenue (original neighborhood pilot)',
            'detail': False, 'group': 'rochester'}]
    data = regions.load()
    if data:
        for c in data['centers']:
            n = len(_center_chunks(c))
            if 0 < n <= MAX_CHUNKS:
                group = 'rochester' if c['name'].casefold() == 'rochester' else 'regional'
                out.append({'id': c['id'], 'label': f"{regions_title(c['label'])} ({n} chunks)",
                            'detail': False, 'group': group})
    return out


def regions_title(label):
    name, _, kind = label.rpartition(' ')
    return f'{kind.capitalize()} of {name}' if kind in ('city', 'village', 'town') else label


def _center_chunks(center, size=store.SIZE):
    from shapely.geometry import box, shape
    geom = shape({'type': 'MultiPolygon', 'coordinates': center['polygons']})
    a, b, c, d = geom.bounds
    out = []
    for x in range(math.floor(a / size), math.floor(c / size) + 1):
        for y in range(math.floor(b / size), math.floor(d / size) + 1):
            if geom.intersects(box(x * size, y * size, (x + 1) * size, (y + 1) * size)):
                out.append(f'{size}:{x}:{y}')
    return out


def area_chunks(area):
    if area == 'park':
        corners = [store.project(lon, lat) for lon in (-77.595, -77.580) for lat in (43.144, 43.153)]
        xs, ys = zip(*corners)
        return [f'{store.SIZE}:{x}:{y}' for x in range(math.floor(min(xs)/store.SIZE), math.floor(max(xs)/store.SIZE)+1)
                for y in range(math.floor(min(ys)/store.SIZE), math.floor(max(ys)/store.SIZE)+1)], 'Park Avenue, Rochester'
    if area == 'downtown':
        return detail.area_chunks('downtown'), 'Downtown Rochester'
    data = regions.load() or {}
    for c in data.get('centers', []):
        if c['id'] == area:
            chunks = _center_chunks(c)
            if len(chunks) > MAX_CHUNKS:
                raise ValueError(f'{c["label"]} needs {len(chunks)} chunks; exports are limited to {MAX_CHUNKS}.')
            return chunks, regions_title(c['label'])
    raise ValueError('Unknown export area ' + str(area))


def export_root(area):
    return store.ROOT / 'exports' / area.replace(':', '_')


# ---------------------------------------------------------------------------
# small binary writers (no extra dependencies)

def write_png(path, array):
    """16-bit grayscale (2-D uint16) or 8-bit RGB (H x W x 3 uint8) PNG."""
    import numpy as np
    a = np.asarray(array)
    if a.ndim == 2:
        color, depth, rows = 0, 16, a.astype('>u2')
    else:
        color, depth, rows = 2, 8, a.astype('u1')
    h, w = a.shape[:2]
    raw = b''.join(b'\x00' + rows[i].tobytes() for i in range(h))

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, depth, color, 0, 0, 0)) + \
        chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b'')
    downloader.atomic_write(Path(path), png)


def utm_wkt():
    from pyproj import CRS
    return CRS.from_epsg(32618).to_wkt('WKT1_ESRI')


def facade_texture(style, size=256):
    """Tileable procedural facade (one window bay x one storey).  Placeholder, not a real facade."""
    import numpy as np
    rng = np.random.default_rng(abs(hash(style)) % 2**32)
    img = np.zeros((size, size, 3), dtype=np.float32)
    def rect(x0, y0, x1, y1, col):
        img[int(y0 * size):int(y1 * size), int(x0 * size):int(x1 * size)] = col
    base = {'glass': (110, 135, 156), 'concrete': (185, 181, 171), 'stone': (205, 187, 152), 'brick': (142, 74, 54), 'house': (217, 212, 199)}[style]
    img[:] = base
    if style == 'brick':
        for r in range(0, size, size // 16):
            off = (r // (size // 16)) % 2 * (size // 16)
            img[r:r + 2, :] = (200, 190, 175)
            for cidx in range(-off, size, size // 8):
                img[r:r + size // 16, max(0, cidx):max(0, cidx) + 2] = (200, 190, 175)
    img += rng.normal(0, 6, img.shape)
    window = {'glass': (0.04, 0.0, 0.96, 1.0), 'concrete': (0.11, 0.23, 0.89, 0.73), 'stone': (0.23, 0.2, 0.77, 0.8),
              'brick': (0.27, 0.22, 0.73, 0.78), 'house': (0.33, 0.28, 0.67, 0.67)}[style]
    rect(*window, (47, 58, 68) if style != 'glass' else (75, 97, 117))
    if style == 'glass':
        rect(0, 0, 1, 0.05, (169, 182, 191)); rect(0, 0, 0.04, 1, (169, 182, 191))
    else:
        x0, y0, x1, y1 = window
        rect(x0 - 0.03, y1, x1 + 0.03, y1 + 0.05, (216, 207, 192)); rect((x0 + x1) / 2 - 0.015, y0, (x0 + x1) / 2 + 0.015, y1, (216, 207, 192))
    return np.clip(img, 0, 255).astype('u1')[::-1]  # row 0 = top of the image


# ---------------------------------------------------------------------------
# package

def style_for(f, height):
    landmark = buildings.landmark(f)
    if landmark:
        return landmark['style']
    t = f.get('tags') or {}
    h = sum(ord(c) * (i + 1) for i, c in enumerate(f['id'])) & 0xffff
    if t.get('building') in ('house', 'detached', 'semidetached_house', 'garage', 'shed', 'residential') and height < 13:
        return 'house'
    if height > 45:
        return 'glass' if h % 3 else 'concrete'
    if height > 18:
        return ('stone', 'concrete', 'brick', 'glass')[h % 4]
    return ('brick', 'brick', 'stone', 'concrete')[h % 4]


def collect(area, progress=lambda *a: None, chunk_ids=None):
    from shapely.geometry import shape, Polygon, box, mapping
    from shapely.geometry.polygon import orient
    snapshot = store.active()
    if not snapshot:
        raise ValueError('Build the world first (Jobs > Build / update world).')
    chunks, label = area_chunks(area)
    if chunk_ids is not None:
        chunks = list(chunk_ids)
    meta = store.manifest(snapshot)
    have = {c['id'] for c in meta['chunks']}
    chunks = [c for c in chunks if c in have]
    if not chunks:
        raise ValueError('The saved world has no chunks in this area; rebuild the world.')
    size = meta['size']
    det = detail.manifest()
    detail_set = set(det['chunks']) if det else set()
    features, per_chunk = {}, {}
    for i, cid in enumerate(chunks, 1):
        data = store.read_chunk(snapshot, cid) or {'features': []}
        d = json.loads(detail.read_chunk(cid)) if cid in detail_set and detail.read_chunk(cid) else None
        per_chunk[cid] = {'hash': data.get('hash'), 'features': [f['id'] for f in data['features']], 'detail': d}
        for f in data['features']:
            features.setdefault(f['id'], f)
        if i % 20 == 0:
            progress('collecting world data', i, len(chunks))
    heights = {}
    roof_profiles = {}
    for c in per_chunk.values():
        if c['detail']:
            heights.update(c['detail']['heights'])
            roof_profiles.update(c['detail'].get('roof_profiles',{}))
    # Building solids (exact geometry, oriented: outer CCW / holes CW).
    solids = {}
    for fid, f in features.items():
        if f['kind'] != 'building':
            continue
        try:
            poly = shape(f['geometry']) if f.get('geometry') else Polygon(f['points'])
        except Exception:  # noqa: BLE001
            continue
        if poly.is_empty or not poly.is_valid or poly.geom_type != 'Polygon':
            continue
        m = heights.get(fid)
        h = float(m[0]) if m and m[0] is not None else float(f.get('height_m') or 6)
        base = float(m[1]) if m else 0.0
        solids[fid] = {'poly': orient(poly, 1.0), 'height': h, 'base': base, 'src': 'lidar' if m and m[2] == 'lidar' else 'osm',
                       'style': style_for(f, h), 'name': f.get('name'), 'feature': f, 'roof_profile': roof_profiles.get(fid)}
    return {'area': area, 'label': label, 'snapshot': snapshot, 'size': size, 'chunks': chunks, 'features': features,
            'per_chunk': per_chunk, 'solids': solids, 'detail': det}


def write_gpkg(pkg, path):
    import numpy as np
    from pyogrio.raw import write
    from shapely import to_wkb, transform
    from shapely.geometry import shape, Point, Polygon, LineString, box, MultiPolygon
    _, origin = store.projection()
    to_utm = lambda g: transform(g, lambda p: p + np.array(origin))  # noqa: E731
    path.unlink(missing_ok=True)
    layers = []
    rows = [(to_utm(MultiPolygon([s['poly']])), [fid, s['name'] or '', round(s['height'], 2), round(s['base'] + detail.ELEV_REF, 2), s['src'], s['style']])
            for fid, s in pkg['solids'].items()]
    layers.append(('buildings', 'MultiPolygon', ['osm_id', 'name', 'height_m', 'base_elev_m', 'height_source', 'facade_style'], rows))
    for kind, gtype in (('road', 'LineString'), ('water', None), ('vegetation', None), ('infrastructure', None)):
        rows_l, rows_p = [], []
        for f in pkg['features'].values():
            if f['kind'] != kind:
                continue
            g = shape(f['geometry']) if f.get('geometry') else (LineString(f['points']) if len(f['points']) > 1 else Point(f['points'][0]))
            attrs = [f['id'], f.get('name') or '', (f.get('tags') or {}).get('highway' if kind == 'road' else 'natural', '') or '']
            if g.geom_type in ('Polygon', 'MultiPolygon'):
                rows_p.append((to_utm(g if g.geom_type == 'MultiPolygon' else MultiPolygon([g])), attrs))
            elif g.geom_type == 'LineString':
                rows_l.append((to_utm(g), attrs))
        name = {'road': 'roads', 'water': 'water', 'vegetation': 'vegetation', 'infrastructure': 'infrastructure'}[kind]
        if rows_l:
            layers.append((name if kind == 'road' else name + '_lines', 'LineString', ['osm_id', 'name', 'class'], rows_l))
        if rows_p:
            layers.append((name + '_areas' if kind == 'road' else name, 'MultiPolygon', ['osm_id', 'name', 'class'], rows_p))
    trees = [(to_utm(Point(t[0], t[1])), [t[2], t[3]]) for c in pkg['per_chunk'].values() if c['detail'] for t in c['detail']['trees']]
    if trees:
        layers.append(('trees', 'Point', ['height_m', 'crown_radius_m'], trees))
    size = pkg['size']
    grid = []
    for cid in pkg['chunks']:
        _, x, y = map(int, cid.split(':'))
        grid.append((to_utm(MultiPolygon([box(x * size, y * size, (x + 1) * size, (y + 1) * size)])), [cid, bool(pkg['per_chunk'][cid]['detail'])]))
    layers.append(('chunks', 'MultiPolygon', ['chunk_id', 'has_lidar'], grid))
    reg = regions.load()
    if reg:
        for key in ('towns', 'centers'):
            rows_r = [(to_utm(MultiPolygon([Polygon(p[0], p[1:]) for p in it['polygons']])), [it['label'], it.get('county', ''), it['area_km2']]) for it in reg[key]]
            layers.append(('planning_' + key, 'MultiPolygon', ['label', 'county', 'area_km2'], rows_r))
        rows_w = [(to_utm(MultiPolygon([Polygon(p[0], p[1:]) for p in it['polygons']])), [it['name']]) for it in reg['water']]
        layers.append(('planning_water', 'MultiPolygon', ['name'], rows_w))
    for name, gtype, fields, data in layers:
        if not data:
            continue
        geoms = np.array([to_wkb(g) for g, _ in data], dtype=object)
        cols = [np.array([r[1][i] for r in data], dtype=object if isinstance(data[0][1][i], str) else None) for i in range(len(fields))]
        write(str(path), geoms, cols, fields, layer=name, driver='GPKG', crs='EPSG:32618', geometry_type=gtype,
              append=path.exists())
    return [l[0] for l in layers if l[3]]


def terrain_grid(pkg):
    """Mosaic the per-chunk LiDAR grids (shared edges) into one array; None without detail."""
    import numpy as np
    import base64
    tiles = {cid: c['detail'] for cid, c in pkg['per_chunk'].items() if c['detail']}
    if not tiles:
        return None
    size = pkg['size']
    any_tile = next(iter(tiles.values()))
    g, n = any_tile['grid'], any_tile['n']
    per = n - 1
    xs = [int(c.split(':')[1]) for c in tiles]; ys = [int(c.split(':')[2]) for c in tiles]
    x0, y0 = min(xs), min(ys)
    W, H = (max(xs) - x0 + 1) * per + 1, (max(ys) - y0 + 1) * per + 1
    dem = np.full((H, W), np.nan, dtype=np.float32)  # row 0 = south
    for cid, d in tiles.items():
        _, cx, cy = map(int, cid.split(':'))
        cm = np.frombuffer(base64.b64decode(d['terrain_cm']), dtype='<i2').reshape(n, n).astype(np.float32) / 100 + d['elev_ref']
        dem[(cy - y0) * per:(cy - y0) * per + n, (cx - x0) * per:(cx - x0) * per + n] = cm
    fill = float(np.nanmedian(dem))
    dem = np.where(np.isnan(dem), fill, dem)
    return {'dem': dem, 'x0': x0 * size, 'y0': y0 * size, 'grid': g, 'fill': fill}


def write_terrain(pkg, folder):
    """ESRI ASCII grid (absolute metres, EPSG:32618) and a UE5 Landscape heightmap."""
    import numpy as np
    t = terrain_grid(pkg)
    if t is None:
        return None
    folder.mkdir(parents=True, exist_ok=True)
    _, origin = store.projection()
    dem, g = t['dem'], t['grid']
    H, W = dem.shape
    with open(folder / 'dem.asc', 'w', encoding='ascii') as f:
        f.write(f'ncols {W}\nnrows {H}\nxllcenter {origin[0] + t["x0"]:.3f}\nyllcenter {origin[1] + t["y0"]:.3f}\ncellsize {g}\nNODATA_value -9999\n')
        for row in dem[::-1]:  # ASCII grids start at the north row
            f.write(' '.join(f'{v:.2f}' for v in row) + '\n')
    (folder / 'dem.prj').write_text(utm_wkt())
    # UE5 Landscape: square heightmap at a recommended size, 1 sample per grid cell where possible.
    sizes = (127, 253, 505, 1009, 2017, 4033, 8129)
    need = max(H, W)
    res = next((s for s in sizes if s >= need), sizes[-1])
    zmin, zmax = float(dem.min()), float(dem.max())
    span = max(zmax - zmin, 1.0)
    padded = np.full((res, res), zmin, dtype=np.float32)
    hh, ww = min(H, res), min(W, res)
    padded[:hh, :ww] = dem[:hh, :ww]
    img = np.clip(np.rint((padded - zmin) / span * 65535), 0, 65535).astype(np.uint16)[::-1]  # north at the top row
    write_png(folder / 'heightmap_r16.png', img)
    z_scale = span * 100 * 128 / 65535  # UE: height_cm = (value - 32768) / 128 * ZScale + LocationZ
    return {'cells': [W, H], 'grid_m': g, 'min_m': round(zmin, 2), 'max_m': round(zmax, 2),
            'landscape': {'heightmap': 'terrain/heightmap_r16.png', 'resolution': res,
                          'scale_cm': [round(g * 100, 3), round(g * 100, 3), round(z_scale, 5)],
                          'location_cm': [round(t['x0'] * 100, 1), round(-(t['y0'] + (res - 1) * g) * 100, 1),
                                          round((zmin - detail.ELEV_REF) * 100 + 256 * z_scale, 2)],
                          'note': 'Landscape > Import from File. Location/scale align it with the chunk meshes (Y is negated: north = -Y in Unreal).'}}


def write_textures(pkg, folder):
    folder.mkdir(parents=True, exist_ok=True)
    for s in STYLES:
        write_png(folder / f'T_ROC_Facade_{s}.png', facade_texture(s))
    ortho = []
    _, origin = store.projection()
    for cid in pkg['chunks']:
        src = detail.ortho_path(cid)
        if not src:
            continue
        _, x, y = map(int, cid.split(':'))
        name = f'T_ROC_Ortho_{cid.replace(":", "_").replace("-", "m")}'
        dest = folder / 'ortho' / f'{name}.jpg'
        dest.parent.mkdir(exist_ok=True)
        shutil.copyfile(src, dest)
        px = pkg['size'] / 1024
        (dest.with_suffix('.jgw')).write_text(f'{px}\n0\n0\n{-px}\n{origin[0] + x * pkg["size"] + px / 2}\n{origin[1] + (y + 1) * pkg["size"] - px / 2}\n')
        (dest.with_suffix('.prj')).write_text(utm_wkt())
        ortho.append((cid, dest))
    return ortho


def _ground(t):
    """Terrain height lookup (nearest grid sample) matching tools/blender_build.py."""
    if not t:
        return lambda x, y: 0.0
    n, g, h = t['n'], t['grid'], t['heights']
    return lambda x, y: h[min(n - 1, max(0, round(y / g))) * n + min(n - 1, max(0, round(x / g)))]


def props(blender_data):
    """Per chunk: trees [x, y, height, crown, ground] and lamps [x, y, heading, ground],
    chunk-local metres with ground relative to elev_ref (as in the meshes)."""
    out = {}
    for ch in blender_data['chunks']:
        ground = _ground(ch.get('terrain'))
        out[ch['id']] = {'trees': [[*t, round(ground(t[0], t[1]), 2)] for t in ch.get('trees', [])],
                         'lamps': [[*l, round(ground(l[0], l[1]) + .21, 2)] for l in ch.get('lamps', [])],
                         'water_volumes': ch.get('volumes', [])}
    return out


def blender_input(pkg, ortho, textures, path):
    from shapely.geometry import box
    size = pkg['size']
    ortho_map = dict(ortho)
    out = {'version': VERSION, 'area': pkg['area'], 'label': pkg['label'], 'size': size, 'chunks': [],
           'textures': {s: str(textures / f'T_ROC_Facade_{s}.png') for s in STYLES}, 'bay': BAY,
           'photographic_materials': {role: {channel: str(world_materials.path_for(role, channel))
                                            for channel in world_materials.MAPS if world_materials.path_for(role, channel).is_file()}
                                      for role in world_materials.ASSETS} if pkg['area']=='downtown' else {}}
    catalog = pkg.get('building_catalog', {}).get('buildings', {})
    scans = world_scans.index() if pkg['area']=='downtown' else {}
    reviewed = {}
    if pkg['area'] == 'downtown':
        for key, item in world_facades.index().items():
            image = world_facades.image_path(key)
            if item['snapshot'] == pkg['snapshot'] and image and image.is_file():
                reviewed.setdefault(item['id'], []).append(dict(item, image=str(image)))
    for cid in pkg['chunks']:
        _, cx, cy = map(int, cid.split(':'))
        x0, y0 = cx * size, cy * size
        cell = box(x0, y0, x0 + size, y0 + size)
        info = pkg['per_chunk'][cid]
        entry = {'id': cid, 'name': cid.replace(':', '_').replace('-', 'm'), 'origin': [x0, y0], 'ortho': str(ortho_map[cid]) if cid in ortho_map else None,
                 'terrain': None, 'buildings': [], 'trees': []}
        d = info['detail']
        if d:
            import base64
            import numpy as np
            cm = np.frombuffer(base64.b64decode(d['terrain_cm']), dtype='<i2')
            entry['terrain'] = {'n': d['n'], 'grid': d['grid'], 'heights': [round(v / 100, 2) for v in cm.tolist()]}
            entry['trees'] = [[round(t[0] - x0, 2), round(t[1] - y0, 2), t[2], t[3]] for t in d['trees']]
            # Rivers, falls and bridge decks (world_water): riverbed carved into the terrain,
            # water surface grid, swim volumes, bridges; LiDAR "trees" in the river or on decks dropped.
            hydro = d.get('hydro')
            entry.update(water.export_chunk(hydro, (x0, y0), entry['terrain']))
            if hydro:
                ground = _ground(entry['terrain'])
                dec = water.decode(hydro)
                entry['trees'] = [t for t in entry['trees'] if water.keep_tree(t, dec, (x0, y0), d['grid'], entry['bridges'], ground)]
        for fid in info['features']:
            s = pkg['solids'].get(fid)
            if not s:
                continue
            poly = s['poly']
            record = catalog.get(fid)
            if record and record['owner_chunk'] != cid:
                continue
            walls = []
            for ring in [poly.exterior, *poly.interiors]:
                pts = list(ring.coords)[:-1]
                run = 0.0
                for i in range(len(pts)):
                    a, b = pts[i], pts[(i + 1) % len(pts)]
                    L = math.hypot(b[0] - a[0], b[1] - a[1])
                    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                    if L > 0.01 and (record or (x0 <= mx < x0 + size and y0 <= my < y0 + size)):
                        walls.append([round(a[0] - x0, 3), round(a[1] - y0, 3), round(b[0] - x0, 3), round(b[1] - y0, 3), round(run, 3)])
                    run += L
            roofs = []
            piece = poly if record else poly.intersection(cell)
            profile=s.get('roof_profile')
            roof_pieces=[piece]
            if profile and profile.get('hinge'):
                from shapely.geometry import LineString
                from shapely.ops import split
                ox,oy=profile['origin']; nx,ny,ridge,_=profile['hinge']
                rx,ry=ox+nx*ridge,oy+ny*ridge
                extent=max(poly.bounds[2]-poly.bounds[0],poly.bounds[3]-poly.bounds[1])*4+10
                line=LineString([(rx-ny*extent,ry+nx*extent),(rx+ny*extent,ry-nx*extent)])
                if piece.geom_type=='Polygon':
                    roof_pieces=list(split(piece,line).geoms)
            for p in (p for roof_piece in roof_pieces for p in regions._polygons(roof_piece)):
                if p.area < 0.05:
                    continue
                from shapely.geometry.polygon import orient
                p = orient(p, 1.0)
                roofs.append([[[round(x - x0, 3), round(y - y0, 3)] for x, y in list(r.coords)[:-1]] for r in [p.exterior, *p.interiors]])
            if walls or roofs:
                entry['buildings'].append({'id': fid, 'base': round(s['base'], 2), 'top': round(s['base'] + s['height'], 2),
                                           'style': s['style'], 'walls': walls, 'roofs': roofs, 'asset': record,
                                           'shared': s.get('shared'),
                                           'roof_profile': dict(profile,origin=[profile['origin'][0]-x0,profile['origin'][1]-y0]) if profile else None,
                                           'reviewed_facades': reviewed.get(fid, []) if record else [],
                                           'scan': scans.get(fid) if record and scans.get(fid,{}).get('snapshot')==pkg['snapshot'] else None})
        entry['streets'] = streets.cached(pkg['snapshot'], {'id': cid, 'hash': info['hash'],
            'features': [pkg['features'][fid] for fid in info['features']]}) if info['hash'] else []
        streetscape.furnish(entry, size)  # curbs and repeatable street lights from the street surfaces
        if pkg.get('shared_world'):  # shared-world props/landmarks (same IDs and positions as the browser build)
            entry['shared_props'] = world_shared.chunk_props(pkg['shared_world'], cid, size)
        out['chunks'].append(entry)
    downloader.atomic_write(path, json.dumps(out, separators=(',', ':')).encode())
    return out


def run_qgis(root, pkg, terrain, ortho, progress):
    """Each QGIS step is independent: a bad photo tile must not block the terrain or the project."""
    q = devtools.detect()['qgis']
    if not q:
        return {'status': 'skipped', 'reason': 'QGIS not found (install from qgis.org or set ROC_QGIS)'}
    done, warnings = [], []

    def step(label, fn, outputs):
        progress(label, 0)
        try:
            fn()
            done.extend(outputs)
        except Exception as exc:  # noqa: BLE001
            warnings.append(f'{label}: {str(exc)[-300:]}')
    if terrain:
        step('QGIS: terrain GeoTIFF', lambda: (
            devtools.qgis_run('gdal:translate', {'INPUT': root / 'terrain' / 'dem.asc', 'TARGET_CRS': 'EPSG:32618', 'DATA_TYPE': 6,
                                                 'EXTRA': '-co COMPRESS=DEFLATE -co PREDICTOR=3', 'OUTPUT': root / 'terrain' / 'dem.tif'}),
            devtools.qgis_run('gdal:hillshade', {'INPUT': root / 'terrain' / 'dem.tif', 'BAND': 1, 'Z_FACTOR': 2, 'AZIMUTH': 315, 'ALTITUDE': 45,
                                                 'COMPUTE_EDGES': 'true', 'OUTPUT': root / 'terrain' / 'hillshade.tif'})),
             ['terrain/dem.tif', 'terrain/hillshade.tif'])
    if ortho:
        step('QGIS: aerial photo mosaic', lambda: (
            devtools.qgis_run('gdal:buildvirtualraster', {'INPUT': [str(p) for _, p in ortho], 'RESOLUTION': 1, 'SEPARATE': 'false',
                                                          'ASSIGN_CRS': 'EPSG:32618', 'OUTPUT': root / 'textures' / 'ortho.vrt'}),
            devtools.qgis_run('gdal:translate', {'INPUT': root / 'textures' / 'ortho.vrt', 'EXTRA': '-co COMPRESS=JPEG -co TILED=YES -co JPEG_QUALITY=88 -outsize 50% 50%',
                                                 'OUTPUT': root / 'textures' / 'ortho.tif'})),
             ['textures/ortho.tif'])
    if q.get('python'):
        name = f'ROC_{pkg["area"].replace(":", "_")}'
        step('QGIS: building project', lambda: devtools.qgis_python(APP / 'tools' / 'qgis_project.py', [root, pkg['label'], name]), [f'qgis/{name}.qgz'])
    else:
        warnings.append('PyQGIS not found, so no .qgz project was written; open gis/world.gpkg in QGIS directly.')
    return {'status': 'ok' if done else 'failed', 'version': q.get('version'), 'outputs': done, 'warnings': warnings}


def run_blender(root, pkg, progress):
    b = devtools.detect()['blender']
    if not b:
        return {'status': 'skipped', 'reason': 'Blender not found (install from blender.org or set ROC_BLENDER)'}
    progress('Blender: building meshes and exporting', 0)
    name = f'ROC_{pkg["area"].replace(":", "_")}'
    extra = ['--glb'] if os.environ.get('ROC_EXPORT_GLB') == '1' else []  # FBX is what Unreal uses; GLB embeds textures per chunk
    text = devtools.blender_run(APP / 'tools' / 'blender_build.py', ['--input', root / 'blender' / 'input.json', '--out', root, '--name', name, *extra])
    report = next((json.loads(l[len('ROC_REPORT '):]) for l in text.splitlines() if l.startswith('ROC_REPORT ')), {})
    return {'status': 'ok', 'version': b.get('version'), **report}


def playtest_spawn(input_path, xy):
    """Return the local native spawn on the independently generated terrain grid."""
    x, y = xy
    data = json.loads(input_path.read_text(encoding='utf-8'))
    for chunk in data['chunks']:
        size, cx, cy = map(int, chunk['id'].split(':'))
        ox, oy = cx * size, cy * size
        if not (ox <= x < ox + size and oy <= y < oy + size):
            continue
        terrain = chunk.get('terrain')
        z = 0.0
        if terrain:
            n, grid, heights = terrain['n'], terrain['grid'], terrain['heights']
            gx, gy = (x - ox) / grid, (y - oy) / grid
            i, j = min(n - 2, int(gx)), min(n - 2, int(gy))
            fx, fy = gx - i, gy - j
            a = heights[j * n + i] * (1 - fx) + heights[j * n + i + 1] * fx
            b = heights[(j + 1) * n + i] * (1 - fx) + heights[(j + 1) * n + i + 1] * fx
            z = a * (1 - fy) + b * fy
        return {'longitude_latitude': list(detail.SPAWN), 'chunk': chunk['id'],
                'chunk_name': chunk['name'], 'position_cm': [x * 100, -y * 100, z * 100],
                'terrain_source': 'LiDAR' if terrain else 'flat fallback'}
    return None


def attach_shared_world(pkg, area=None):
    """Apply the shared world catalog (world_shared) to an export package: height corrections,
    export styles and per-building shared records, plus props/landmarks per chunk. Non-fatal."""
    try:
        doc = world_shared.resolve_all(world_shared.DEFAULT_AREA, pkg['snapshot'])  # every area, as in the browser build
    except Exception as exc:  # noqa: BLE001 - an export without the catalog is still a valid export
        pkg['shared_world_error'] = str(exc)[:300]
        return None
    world_shared.apply_to_package(pkg, doc)
    return doc


def write_shared_world(doc, folder):
    """Unreal copy of the shared world + its placement script, next to manifest.json."""
    downloader.atomic_write(Path(folder) / 'shared_world.json', json.dumps(world_shared.for_unreal(doc), indent=1).encode())
    shutil.copyfile(APP / 'tools' / 'roc_shared_world.py', Path(folder) / 'roc_shared_world.py')


def export(area='downtown', progress=lambda *a: None, control=None, on_status=None, lock=True):
    if lock:
        with store.exclusive_build():
            return _export(area, progress)
    return _export(area, progress)


def _export(area, progress):
    started = time.time()
    progress('collecting world data', 0)
    pkg = collect(area, progress)
    if area == 'downtown':
        pkg['building_catalog'] = buildings.scene_catalog(pkg, progress)
        attach_shared_world(pkg)
    root = export_root(area)
    for sub in ('gis', 'terrain', 'textures', 'blender', 'ue5', 'qgis'):
        (root / sub).mkdir(parents=True, exist_ok=True)
    progress('writing GeoPackage', 0)
    layers = write_gpkg(pkg, root / 'gis' / 'world.gpkg')
    progress('writing terrain and textures', 0)
    terrain = write_terrain(pkg, root / 'terrain')
    ortho = write_textures(pkg, root / 'textures')
    blender_input(pkg, ortho, root / 'textures', root / 'blender' / 'input.json')
    steps = {}
    try:  # optional SUMO road network for traffic simulation (docs/EXTERNAL_SYSTEMS.md); never fatal
        import world_traffic
        steps['traffic'] = world_traffic.export(pkg, root / 'traffic', progress)
    except Exception as exc:  # noqa: BLE001
        steps['traffic'] = {'status': 'failed', 'error': str(exc)[-600:]}
    for key, fn in (('qgis', lambda: run_qgis(root, pkg, terrain, ortho, progress)), ('blender', lambda: run_blender(root, pkg, progress))):
        try:
            steps[key] = fn()
        except Exception as exc:  # noqa: BLE001 - one tool failing must not lose the rest of the package
            steps[key] = {'status': 'failed', 'error': str(exc)[-600:]}
    _, origin = store.projection()
    # Chunk-local positions of repeatable props, so Unreal can swap in installed library meshes
    # (for example full City Sample street lights or trees) without re-running Blender.
    try:
        chunk_props = props(json.loads((root / 'blender' / 'input.json').read_text(encoding='utf-8')))
    except (OSError, ValueError, KeyError):
        chunk_props = {}
    manifest = {
        'version': VERSION, 'area': area, 'label': pkg['label'], 'created_at': store.now(), 'snapshot': pkg['snapshot'],
        'crs': 'EPSG:32618 (WGS 84 / UTM 18N)', 'origin_utm_m': [round(origin[0], 3), round(origin[1], 3)], 'origin_lon_lat': list(store.ORIGIN),
        'elev_ref_m': detail.ELEV_REF, 'chunk_size_m': pkg['size'],
        'unreal': {'units': 'centimetres (FBX exported with unit scale; 1 Blender metre = 100 Unreal units)',
                   'axes': 'Unreal X = east, Unreal -Y = north, Z = up (Blender +Y becomes Unreal -Y)',
                   'chunk_location_cm': 'X = origin_east_m * 100, Y = -origin_north_m * 100, Z = 0 (meshes include elevation relative to elev_ref_m)',
                   'import_script': 'ue5/roc_import_ue5.py', 'nanite': True, 'collision': 'complex as simple'},
        'chunks': [{'id': c, 'fbx': f'{c.replace(":", "_").replace("-", "m")}.fbx', 'glb': f'{c.replace(":", "_").replace("-", "m")}.glb' if os.environ.get('ROC_EXPORT_GLB') == '1' else None,
                    'origin_m': [int(c.split(':')[1]) * pkg['size'], int(c.split(':')[2]) * pkg['size']],
                    'lidar': bool(pkg['per_chunk'][c]['detail']), 'props': chunk_props.get(c, {})} for c in pkg['chunks']],
        'terrain': terrain, 'gpkg_layers': layers, 'tools': steps,
        'building_assets': pkg.get('building_catalog', {}).get('counts'),
        'counts': {'chunks': len(pkg['chunks']), 'buildings': len(pkg['solids']),
                   'lidar_buildings': sum(1 for s in pkg['solids'].values() if s['src'] == 'lidar'), 'aerial_tiles': len(ortho), 'scans': steps.get('blender',{}).get('scans',0), 'roof_profiles': sum(bool(s.get('roof_profile')) for s in pkg['solids'].values())},
        'provenance': {'geometry': 'OpenStreetMap contributors, ODbL 1.0 (attribution and share-alike apply to derived databases)',
                       'heights_terrain_trees': 'USGS 3DEP LiDAR 2018 (public domain); estimates, not survey-verified' if pkg['detail'] else 'OpenStreetMap estimates',
                       'aerial_photos': 'NYS ITS Geospatial Services orthoimagery; local reference only, redistribution rights not reviewed - do not ship in a game build' if ortho else None,
                       'planning_area': 'U.S. Census Bureau 2024 boundaries (public domain)',
                       'streets': 'OSM centerlines and tagged parking geometry; inferred widths, sidewalks and markings; bridges/tunnels omitted',
                       'facades': 'Individual estimated building meshes; landmark source notes and nearby reference candidates in local catalog; facade/storefront geometry requires review' if area == 'downtown' else 'Procedural placeholders, not real building facades'},
        'seconds': round(time.time() - started, 1)}
    if area == 'downtown':
        spawn = playtest_spawn(root / 'blender' / 'input.json', store.project(*detail.SPAWN))
        if spawn:
            manifest['playtest_spawn'] = spawn
            shutil.copyfile(APP / 'tools' / 'roc_native_playtest.py', root / 'ue5' / 'roc_native_playtest.py')
    downloader.atomic_write(root / 'ue5' / 'manifest.json', json.dumps(manifest, indent=1).encode())
    shutil.copyfile(APP / 'tools' / 'roc_import_ue5.py', root / 'ue5' / 'roc_import_ue5.py')
    shutil.copyfile(APP / 'tools' / 'roc_pbr_materials.py', root / 'ue5' / 'roc_pbr_materials.py')
    shutil.copyfile(APP / 'tools' / 'roc_streetscape.py', root / 'ue5' / 'roc_streetscape.py')
    shutil.copyfile(APP / 'tools' / 'roc_water.py', root / 'ue5' / 'roc_water.py')
    if pkg.get('shared_world'):
        write_shared_world(pkg['shared_world'], root / 'ue5')
        manifest['shared_world'] = {'file': 'shared_world.json', 'hash': pkg['shared_world']['hash'], 'area': pkg['shared_world']['area']['id']}
        downloader.atomic_write(root / 'ue5' / 'manifest.json', json.dumps(manifest, indent=1).encode())
    (root / 'README.txt').write_text(README.format(label=pkg['label'], path=root), encoding='utf-8')
    progress('export ready', len(pkg['chunks']))
    return manifest


README = """ROC Bottom export: {label}
Folder: {path}

QGIS     qgis/*.qgz opens the styled project (towns, centres, buildings by height, roads,
         terrain hillshade, aerial mosaic). Data: gis/world.gpkg (EPSG:32618).
Blender  blender/*.blend - one collection per 256 m chunk (terrain, buildings, trees).
Unreal   1. Create or open a UE5 project, enable the "Python Editor Script Plugin".
         2. Tools > Execute Python Script... > ue5/roc_import_ue5.py
            (imports every chunk FBX into /Game/ROCBottom/<area>, enables Nanite and complex
            collision, and places each chunk at its real position).
         Optional terrain-only Landscape: terrain/heightmap_r16.png with the scale/location
         values in ue5/manifest.json ("terrain" > "landscape").

Rights: OpenStreetMap geometry is ODbL. The aerial photos are a local reference copy;
do not distribute them or ship them in a game build until their rights are reviewed.
Facades are procedural placeholders.
"""


