"""RealityScan photogrammetry for the Liberty Pole block (job kind ``reconstruct``).

What this does, in order (each stage is cached and resumable):

1. **Detect** RealityScan (``devtools.find_realityscan``) and check the hardware.  RealityScan aligns
   photos on the CPU and can make a coarse *preview* mesh without a GPU; normal/high meshing, vertex
   colours and texturing need an NVIDIA CUDA GPU (compute capability 3.5+).  The answer RealityScan
   itself gives ("could not find a usable NVIDIA graphics card") is recorded and always wins.
2. **Collect inputs** whose rights allow local derived models: cached Mapillary images (CC BY-SA 4.0,
   attribution and share-alike recorded), spherical Mapillary panoramas cut into perspective views,
   frames from the owner's own walk-through video, and owner-captured photos with a ``rights.json``.
   The owner's December 8 reference photos are *excluded*: several are stock or web captures.
3. **Group** photos by building: every posed photo casts rays across its field of view against the
   OSM footprints (LiDAR heights); the first wall hit counts.  Coverage per building = share of its
   street walls seen by 3+ photos from 2+ directions.
4. **Align** all block photos in one RealityScan project with Mapillary pose priors (XMP), then fit a
   similarity transform from RealityScan's frame to ROC world metres (x east, y north, z = elevation
   - 150 m, the game's datum) and report its residual.  Video frames get world poses this way.
5. **Reconstruct** each building that has enough coverage inside a region box cut from its footprint:
   normal mesh + texture on a CUDA machine, preview mesh otherwise.
6. **Blender** (``tools/blender_recon.py``): move the mesh into world metres, crop it to the footprint
   prism, clean it, make LOD0-2 and a collision hull, export GLB (browser) and FBX with UCX collision
   (Unreal).
7. **Quality gate**: textured, enough registered photos, georeference residual, footprint fit and
   LiDAR height agreement.  Only passing models replace the fallback in game; everything else keeps the
   existing asset-matching / procedural building.  Passing the gate is *not* visual approval.

Nothing is downloaded here and no paid service is used.  Every output stays under ``ROOT/reconstruction``
(``data/`` is never committed).
"""
from __future__ import annotations

import base64
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import time
from pathlib import Path

import devtools
import world_store as store
from downloader import atomic_write

VERSION = 1
APP = Path(__file__).resolve().parent
BLOCK_RADIUS = 110.0      # m: buildings whose footprint comes this close to the Liberty Pole spawn
SOURCE_RADIUS = 190.0     # m: photos taken this close to the spawn can see block walls
MAX_RAY = 70.0            # m: a wall further than this from the camera is too small in the photo
RAYS = 15                 # rays per photo across its horizontal field of view
FACE_SIZE = 1024          # px: perspective views cut from spherical panoramas
FACE_YAWS = (0, 90, 180, 270)
CAM_HEIGHT = 2.0          # m above LiDAR ground: Mapillary cameras are handheld or car roof (estimate)
VIDEO_FPS = 2
VIDEO_PAD = 12            # s each side of a frame the video spec ties to a block wall
MAX_IMAGES = 700
ALLOWED_LICENSES = ('CC BY-SA 4.0', 'CC BY 4.0', 'CC0 1.0', 'CC0', 'owner-captured')
CUDA_MISSING = re.compile(r'could not find a usable NVIDIA graphics card', re.I)
ERROR_LINE = re.compile(r'^(?:.*\b(?:error|failed|exception)\b.*)$', re.I | re.M)
ID = re.compile(r'^osm-(?:way|relation)-\d+(?:-part-\d+)?$')

# Coverage and acceptance thresholds.  A building is *eligible* for reconstruction with partial
# coverage; a model replaces the fallback only when the gate passes.
ELIGIBLE = {'images': 6, 'coverage': 0.25}
GATE = {'registered_images': 8, 'georef_rms_m': 2.5, 'footprint_fit': 0.7, 'height_error': 0.2, 'triangles': 1500}
MIN_TIE_POINTS = 60
LODS = ((0, 60000), (1, 15000), (2, 3000))   # (level, triangle budget)


# ---------------------------------------------------------------------------
# Paths and small helpers

def root():
    return store.ROOT / 'reconstruction'


def index_path():
    return root() / 'index.json'


def read_json(path, fallback=None):
    try:
        return json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return fallback


def write_json(path, data):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    atomic_write(path, json.dumps(data, indent=1, sort_keys=True).encode('utf-8'))


def digest(path, block=1 << 20):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(block), b''):
            h.update(chunk)
    return h.hexdigest()


def key_of(*parts):
    return hashlib.sha256(json.dumps(parts, sort_keys=True, default=str).encode('utf-8')).hexdigest()


def folder_bytes(path):
    total = 0
    for p in Path(path).rglob('*'):
        try:
            if p.is_file():
                total += p.stat().st_size
        except OSError:
            pass
    return total


# ---------------------------------------------------------------------------
# 1. Tool and hardware detection

def nvidia_gpus():
    """[{name, compute_cap, memory_mb}] from nvidia-smi; [] when there is none."""
    exe = shutil.which('nvidia-smi')
    if not exe and os.name == 'nt':
        cand = Path(os.environ.get('SystemRoot', r'C:\Windows')) / 'System32' / 'nvidia-smi.exe'
        exe = str(cand) if cand.is_file() else None
    if not exe:
        return []
    code, text = devtools._run([exe, '--query-gpu=name,compute_cap,memory.total', '--format=csv,noheader,nounits'], 30)
    out = []
    if code == 0:
        for line in text.splitlines():
            parts = [p.strip() for p in line.split(',')]
            if len(parts) >= 3:
                try:
                    out.append({'name': parts[0], 'compute_cap': float(parts[1]), 'memory_mb': int(float(parts[2]))})
                except ValueError:
                    out.append({'name': parts[0], 'compute_cap': None, 'memory_mb': None})
    return out


def memory_gb():
    try:
        import psutil
        return round(psutil.virtual_memory().total / 2**30, 1)
    except Exception:  # noqa: BLE001 - psutil is optional
        pass
    if os.name == 'nt':
        import ctypes

        class MS(ctypes.Structure):
            _fields_ = [('dwLength', ctypes.c_ulong), ('dwMemoryLoad', ctypes.c_ulong), ('ullTotalPhys', ctypes.c_ulonglong),
                        ('ullAvailPhys', ctypes.c_ulonglong), ('ullTotalPageFile', ctypes.c_ulonglong),
                        ('ullAvailPageFile', ctypes.c_ulonglong), ('ullTotalVirtual', ctypes.c_ulonglong),
                        ('ullAvailVirtual', ctypes.c_ulonglong), ('sullAvailExtendedVirtual', ctypes.c_ulonglong)]
        m = MS()
        m.dwLength = ctypes.sizeof(MS)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)):
            return round(m.ullTotalPhys / 2**30, 1)
    try:
        return round(os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 2**30, 1)
    except (ValueError, OSError, AttributeError):
        return None


def machine_id():
    import platform
    return hashlib.sha256((platform.node() or 'pc').encode('utf-8')).hexdigest()[:16]


def classify(rs, gpus, adapters, ram_gb, cores, free_gb, learned=None):
    """Which RealityScan stages this computer can run.  Pure: tested with made-up hardware."""
    problems, stages = [], {}
    if not rs:
        problems.append('RealityScan is not installed (Epic Games Launcher, free) or ROC_REALITYSCAN is not set.')
    if ram_gb is not None and ram_gb < 8:
        problems.append(f'{ram_gb} GB RAM: RealityScan needs 8 GB or more.')
    if free_gb is not None and free_gb < 15:
        problems.append(f'{free_gb} GB free disk: keep at least 15 GB free for RealityScan caches.')
    cuda = [g for g in gpus if (g.get('compute_cap') or 3.5) >= 3.5 and (g.get('memory_mb') or 1024) >= 1024]
    nvidia_named = any('nvidia' in a.lower() for a in adapters)
    gpu_ok = bool(cuda) or (nvidia_named and not gpus)
    forced = os.environ.get('ROC_GPU_MESHING')
    if forced in ('0', '1'):
        gpu_ok = forced == '1'
    if learned and learned.get('cuda_missing'):
        gpu_ok = False
    base = bool(rs) and not (ram_gb is not None and ram_gb < 8)
    stages['align'] = base
    stages['preview_mesh'] = base
    stages['mesh'] = base and gpu_ok
    stages['texture'] = base and gpu_ok
    if base and not gpu_ok:
        problems.append('No NVIDIA CUDA GPU (compute capability 3.5+): RealityScan can align photos and make preview '
                        'meshes here, but not normal-quality meshes or textures. Run this job on a CUDA PC for textured models.')
    return {'stages': stages, 'problems': problems, 'cuda_gpus': cuda}


def hardware(refresh=False):
    tools = devtools.detect(refresh)
    rs = tools.get('realityscan')
    learned = read_json(root() / 'learned-hardware.json', {}) or {}
    learned = learned.get(machine_id()) or {}
    gpus = nvidia_gpus()
    try:
        free = round(shutil.disk_usage(store.ROOT if store.ROOT.exists() else APP).free / 2**30, 1)
    except OSError:
        free = None
    ram, cores = memory_gb(), os.cpu_count()
    adapters = (tools.get('gpu') or {}).get('adapters', [])
    out = classify(rs, gpus, adapters, ram, cores, free, learned)
    out.update(realityscan=rs, blender=tools.get('blender'), adapters=adapters, nvidia=gpus, ram_gb=ram, cpu_cores=cores,
               free_disk_gb=free, learned=learned, machine=machine_id())
    return out


def learn(cuda_missing):
    path = root() / 'learned-hardware.json'
    data = read_json(path, {}) or {}
    data[machine_id()] = {'cuda_missing': bool(cuda_missing), 'checked_at': time.time(),
                          'source': 'RealityScan run log'}
    write_json(path, data)


# ---------------------------------------------------------------------------
# Geometry: projections and rotations

def grid_convergence(lon, lat):
    """Angle (rad) that turns local ENU into the projected grid (UTM 18N here)."""
    x0, y0 = store.project(lon, lat)
    x1, y1 = store.project(lon, lat + 0.001)
    return math.atan2(-(x1 - x0), y1 - y0)


def rot_z(theta):
    import numpy as np
    c, s = math.cos(theta), math.sin(theta)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def rot_y(theta):
    import numpy as np
    c, s = math.cos(theta), math.sin(theta)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def angle_axis(vector):
    import numpy as np
    r = np.asarray(vector, dtype=float)
    a = float(np.linalg.norm(r))
    if a < 1e-12:
        return np.eye(3)
    x, y, z = r / a
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * (k @ k)


def world_rotation(meta):
    """World(grid)->camera rotation of a Mapillary image (OpenCV axes: x right, y down, z forward)."""
    import numpy as np
    g = meta.get('computed_geometry') or meta.get('geometry')
    lon, lat = map(float, g['coordinates'][:2])
    r_enu = angle_axis(meta['computed_rotation'])
    return r_enu @ rot_z(grid_convergence(lon, lat)).T


def heading_of(r):
    """Compass-style bearing (deg, grid north) of the camera's forward axis."""
    f = r[2]
    return math.degrees(math.atan2(f[0], f[1])) % 360


def hfov_of(meta_or_face):
    f = meta_or_face.get('focal')
    if f:
        return 2 * math.degrees(math.atan(0.5 / f))
    return 60.0


# ---------------------------------------------------------------------------
# 2. Inputs

def mapillary_root():
    return store.ROOT / 'photographic-cache' / 'mapillary'


def _position(meta):
    g = meta.get('computed_geometry') or meta.get('geometry')
    lon, lat = map(float, g['coordinates'][:2])
    return store.project(lon, lat)


def equirect_face(image, rotation_cam, yaw_deg, size=FACE_SIZE, fov=90.0):
    """Cut a pinhole view (``size`` px, ``fov`` deg) out of an equirectangular panorama.

    ``rotation_cam`` is the panorama's world->camera rotation; returns (PIL image, world->face rotation,
    focal normalised by image width).  The face looks ``yaw_deg`` to the right of the panorama centre.
    """
    import numpy as np
    from PIL import Image
    src = np.asarray(image.convert('RGB'))
    h, w = src.shape[:2]
    f = 0.5 / math.tan(math.radians(fov) / 2)
    ry = rot_y(math.radians(yaw_deg))
    j, i = np.mgrid[0:size, 0:size].astype(np.float64)
    d = np.stack([(i + 0.5) / size - 0.5, (j + 0.5) / size - 0.5, np.full_like(i, f)], axis=-1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    c = d @ ry.T                     # face camera -> panorama camera
    lon = np.arctan2(c[..., 0], c[..., 2])
    lat = np.arcsin(np.clip(c[..., 1], -1, 1))   # y down: positive = below the horizon
    u = (lon / (2 * math.pi) + 0.5) * w - 0.5
    v = (lat / math.pi + 0.5) * h - 0.5
    u0 = np.floor(u).astype(int)
    v0 = np.clip(np.floor(v).astype(int), 0, h - 2)
    fu, fv = (u - u0)[..., None], np.clip(v - v0, 0, 1)[..., None]
    u0 %= w
    u1 = (u0 + 1) % w
    out = (src[v0, u0] * (1 - fu) * (1 - fv) + src[v0, u1] * fu * (1 - fv) +
           src[v0 + 1, u0] * (1 - fu) * fv + src[v0 + 1, u1] * fu * fv)
    face = Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))
    return face, ry.T @ rotation_cam, f


def _ground():
    """z sampler (m above the 150 m datum) from the LiDAR detail chunks near the spawn."""
    import world_detail as detail
    import world_shared as shared
    size = store.SIZE
    sx, sy = store.project(*detail.SPAWN)
    chunks = {}
    for cid in shared._area_chunks(sx, sy, SOURCE_RADIUS + 60, size):
        raw = detail.read_chunk(cid)
        chunks[cid] = json.loads(raw) if raw else None
    return shared._ground_sampler(chunks, size), chunks


def collect_mapillary(spawn_xy, ground, progress=lambda *a: None, check=lambda: None):
    """Cached Mapillary images near the block, with world pose priors.  Panoramas become 4 views."""
    from PIL import Image
    out, skipped = [], {}
    faces_dir = root() / 'inputs' / 'mapillary-faces'
    files = sorted(mapillary_root().glob('*.json')) if mapillary_root().is_dir() else []
    for n, side in enumerate(files):
        check()
        meta = read_json(side)
        img = side.with_suffix('.jpg')
        if not meta or not img.is_file():
            skipped['missing image'] = skipped.get('missing image', 0) + 1
            continue
        lic = meta.get('license')
        if lic not in ALLOWED_LICENSES:
            skipped['licence not recorded'] = skipped.get('licence not recorded', 0) + 1
            continue
        try:
            x, y = _position(meta)
            r = world_rotation(meta)
        except (KeyError, TypeError, ValueError):
            skipped['no camera pose'] = skipped.get('no camera pose', 0) + 1
            continue
        if math.hypot(x - spawn_xy[0], y - spawn_xy[1]) > SOURCE_RADIUS:
            skipped['outside block'] = skipped.get('outside block', 0) + 1
            continue
        z0 = ground(x, y)
        z = (z0 if z0 is not None else 0.0) + CAM_HEIGHT
        common = {'source': 'mapillary', 'image_id': meta['id'], 'license': lic, 'creator': meta.get('creator'),
                  'attribution': f"{meta.get('creator') or 'Mapillary contributor'} / Mapillary, {lic}",
                  'url': meta.get('source'), 'captured_at': meta.get('captured_at'), 'share_alike': 'SA' in lic,
                  'z_prior': 'LiDAR ground + %.1f m (estimated camera height)' % CAM_HEIGHT}
        if meta.get('camera_type') == 'spherical':
            for yaw in FACE_YAWS:
                name = f"{meta['id']}_y{yaw:03d}.jpg"
                dest = faces_dir / name
                sidecar = dest.with_suffix('.json')
                src_hash = meta.get('sha256') or digest(img)
                saved = read_json(sidecar)
                if not (dest.is_file() and saved and saved.get('src_sha256') == src_hash and saved.get('version') == VERSION):
                    with Image.open(img) as pano:
                        face, rf, f = equirect_face(pano, r, yaw)
                    faces_dir.mkdir(parents=True, exist_ok=True)
                    tmp = dest.with_name(dest.name + '.tmp')
                    face.save(tmp, 'JPEG', quality=92)
                    os.replace(tmp, dest)
                    write_json(sidecar, {'src_sha256': src_hash, 'version': VERSION, 'rotation': rf.tolist(), 'focal': f})
                    saved = read_json(sidecar)
                out.append({**common, 'id': f"mly-{meta['id']}-y{yaw:03d}", 'path': str(dest), 'kind': 'panorama view',
                            'position': [x, y, z], 'rotation': saved['rotation'], 'focal': saved['focal'],
                            'width': FACE_SIZE, 'height': FACE_SIZE, 'calibration': 'exact'})
            progress('cutting panorama views', n + 1, len(files))
        elif meta.get('camera_type') == 'perspective' and meta.get('exif_orientation', 1) == 1:
            params = meta.get('camera_parameters') or [None]
            with Image.open(img) as im:
                width, height = im.size
            out.append({**common, 'id': f"mly-{meta['id']}", 'path': str(img), 'kind': 'photo', 'position': [x, y, z],
                        'rotation': r.tolist(), 'focal': params[0] * max(width, height) / width if params[0] else None,
                        'width': width, 'height': height, 'calibration': 'initial'})
        else:
            skipped['unsupported camera'] = skipped.get('unsupported camera', 0) + 1
    return out, skipped


def video_path():
    p = Path(os.environ.get('ROC_REFERENCE_VIDEO', APP / 'Walk Through Downtown Video.mp4'))
    return p if p.is_file() else None


def video_windows(block_ids):
    """(start, end, building) seconds from tools/video_facades.json entries near the block."""
    spec = read_json(APP / 'tools' / 'video_facades.json', {}) or {}
    entries = [e for k in ('walls', 'tiles') for e in spec.get(k, []) if isinstance(e, dict) and 't' in e]
    win = []
    for e in entries:
        b = e.get('building')
        if b and b not in block_ids:
            continue
        t = float(e['t'])
        win.append([max(0.0, t - VIDEO_PAD), t + VIDEO_PAD, b])
    win.sort()
    merged = []
    for a, b, bid in win:
        if merged and a <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], b)
            if bid:
                merged[-1][2].add(bid)
        else:
            merged.append([a, b, {bid} if bid else set()])
    return [(a, b, sorted(s)) for a, b, s in merged]


def collect_video(block_ids, progress=lambda *a: None, check=lambda: None):
    """Frames of the owner's own walk-through video around block walls (local only, never shipped)."""
    path = video_path()
    if not path:
        return [], {'video not found': 1}
    ff = shutil.which('ffmpeg')
    if not ff:
        return [], {'ffmpeg not installed': 1}
    st = path.stat()
    vid = key_of(path.name, st.st_size, int(st.st_mtime))[:16]
    folder = root() / 'inputs' / 'video' / vid
    out = []
    windows = video_windows(block_ids)
    for k, (a, b, bids) in enumerate(windows):
        check()
        marker = folder / f'window_{a:.0f}_{b:.0f}.json'
        if not marker.is_file():
            folder.mkdir(parents=True, exist_ok=True)
            pattern = folder / f'w{a:07.1f}_%04d.jpg'
            cmd = [ff, '-nostdin', '-loglevel', 'error', '-ss', f'{a:.2f}', '-i', str(path), '-t', f'{b - a:.2f}',
                   '-vf', f'fps={VIDEO_FPS}', '-q:v', '2', str(pattern)]
            code, text = devtools._run(cmd, 900)
            if code:
                return out, {'ffmpeg failed: ' + text.strip()[-200:]: 1}
            frames = sorted(p.name for p in folder.glob(f'w{a:07.1f}_*.jpg'))
            write_json(marker, {'start': a, 'end': b, 'frames': frames, 'buildings': bids})
        info = read_json(marker, {})
        for i, name in enumerate(info.get('frames', [])):
            out.append({'id': f'video-{vid}-{name[:-4]}', 'path': str(folder / name), 'kind': 'video frame', 'source': 'owner video',
                        'license': 'owner-captured', 'attribution': 'Owner walk-through video (local only)',
                        'time_s': round(a + i / VIDEO_FPS, 2), 'video_buildings': bids, 'position': None, 'rotation': None,
                        'share_alike': False, 'width': 1920, 'height': 1080, 'calibration': None})
        progress('extracting video frames', k + 1, len(windows))
    return out, {}


def collect_owner_photos(spawn_xy):
    """Owner-captured photos in ROOT/reconstruction/owner-photos/**/ with a rights.json that says so.

    rights.json: {"license": "owner-captured" | "CC BY 4.0" | ..., "author": "..."}.  Photos need EXIF GPS
    to be grouped before alignment; others still join the alignment.
    """
    from PIL import Image
    base = root() / 'owner-photos'
    out, skipped = [], {}
    if not base.is_dir():
        return out, skipped
    for rights_file in base.rglob('rights.json'):
        rights = read_json(rights_file, {}) or {}
        if rights.get('license') not in ALLOWED_LICENSES:
            skipped['rights.json licence not allowed'] = skipped.get('rights.json licence not allowed', 0) + 1
            continue
        for p in sorted(rights_file.parent.iterdir()):
            if p.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.tif', '.tiff'):
                continue
            pos = None
            try:
                with Image.open(p) as im:
                    gps = im.getexif().get_ifd(0x8825)
                    if gps and 2 in gps and 4 in gps:
                        def deg(v, ref):
                            d = float(v[0]) + float(v[1]) / 60 + float(v[2]) / 3600
                            return -d if ref in ('S', 'W') else d
                        x, y = store.project(deg(gps[4], gps.get(3, 'E')), deg(gps[2], gps.get(1, 'N')))
                        if math.hypot(x - spawn_xy[0], y - spawn_xy[1]) <= SOURCE_RADIUS:
                            pos = [x, y, None]
                    width, height = im.size
            except OSError:
                skipped['unreadable'] = skipped.get('unreadable', 0) + 1
                continue
            out.append({'id': 'owner-' + digest(p)[:16], 'path': str(p), 'kind': 'owner photo', 'source': 'owner photo',
                        'license': rights['license'], 'attribution': rights.get('author') or 'Owner',
                        'position': pos, 'rotation': None, 'share_alike': 'SA' in rights['license'],
                        'width': width, 'height': height, 'calibration': None})
    return out, skipped


def excluded_sources():
    """Local image folders deliberately left out, with the reason (reported in Studio)."""
    out = []
    ref = APP / 'data' / 'reference_photos'
    if ref.is_dir():
        out.append({'folder': str(ref), 'reason': 'Owner reference photos include stock/web captures; pixels never go into the game (docs/REFERENCE_PHOTOS.md).'})
    commons = store.ROOT / 'reference-photos'
    if commons.is_dir():
        out.append({'folder': str(commons), 'reason': 'Wikimedia Commons High Falls photos: no camera position and outside the Liberty Pole block.'})
    return out


# ---------------------------------------------------------------------------
# Buildings of the block

def block_buildings(snapshot=None):
    """Footprints (world metres), LiDAR base/height and walls of buildings near the Liberty Pole spawn."""
    import world_detail as detail
    import world_shared as shared
    from shapely.geometry import Point
    snapshot = snapshot or store.active()
    if not snapshot:
        raise ValueError('Build a world snapshot first.')
    g = shared._gather('liberty-pole', snapshot)
    sx, sy = store.project(*detail.SPAWN)
    spawn = Point(sx, sy)
    heights = {}
    for d in g['detail'].values():
        if d:
            heights.update(d.get('heights') or {})
    out = {}
    for fid, poly in g['polys'].items():
        if poly.distance(spawn) > SOURCE_RADIUS + 40:
            continue
        f = g['features'][fid]
        h = heights.get(fid) or [None, None, None]
        ring = [list(map(float, p[:2])) for p in poly.exterior.coords][:-1]
        if not poly.exterior.is_ccw:
            ring.reverse()
        out[fid] = {'id': fid, 'name': f.get('name') or (f.get('tags') or {}).get('name'), 'ring': ring,
                    'base': h[1], 'height': h[0] or f.get('height_m'), 'height_source': h[2] or 'osm/estimate',
                    'in_block': poly.distance(spawn) <= BLOCK_RADIUS, 'area_m2': round(poly.area, 1),
                    'centroid': [poly.centroid.x, poly.centroid.y]}
    return {'snapshot': snapshot, 'spawn': [sx, sy], 'buildings': out}


def walls_of(buildings):
    """Each wall with its outward normal; ``street`` when no neighbour's footprint sits right in front."""
    from shapely.geometry import Point, Polygon
    from shapely.strtree import STRtree
    polys = {fid: Polygon(b['ring']) for fid, b in buildings.items()}
    ids = list(polys)
    tree = STRtree([polys[i] for i in ids])
    walls = []
    for fid, b in buildings.items():
        r = b['ring']
        for k in range(len(r)):
            a, c = r[k], r[(k + 1) % len(r)]
            dx, dy = c[0] - a[0], c[1] - a[1]
            length = math.hypot(dx, dy)
            if length < 1.0:
                continue
            nx, ny = dy / length, -dx / length          # CCW ring: outward normal is to the right
            mx, my = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
            probe = Point(mx + nx * 1.2, my + ny * 1.2)
            street = not any(ids[i] != fid and polys[ids[i]].contains(probe) for i in tree.query(probe))
            walls.append({'building': fid, 'index': k, 'a': a, 'b': c, 'length': length, 'normal': (nx, ny), 'street': street})
    return walls


# ---------------------------------------------------------------------------
# 3. Grouping and coverage

def _wall_index(walls):
    from shapely.geometry import LineString
    from shapely.strtree import STRtree
    lines = [LineString([w['a'], w['b']]) for w in walls]
    return lines, STRtree(lines)


def first_hits(position, rotation, focal, walls, index, rays=RAYS, max_dist=MAX_RAY):
    """Walls first hit by rays spread across the photo's horizontal field of view.

    Returns [(wall number, distance, ray bearing)].  Only walls whose outside faces the camera count.
    """
    import numpy as np
    from shapely.geometry import LineString
    lines, tree = index
    r = np.asarray(rotation, dtype=float)
    f = focal or 0.85
    half = math.atan(0.5 / f)
    x, y = position[0], position[1]
    out = []
    for k in range(rays):
        a = -half + 2 * half * (k + 0.5) / rays
        d_cam = np.array([math.tan(a), 0.0, 1.0])
        d = r.T @ d_cam
        horiz = math.hypot(d[0], d[1])
        if horiz < 0.3:      # looking at the sky or the ground
            continue
        dx, dy = d[0] / horiz, d[1] / horiz
        ray = LineString([(x, y), (x + dx * max_dist, y + dy * max_dist)])
        best = None
        for i in tree.query(ray):
            i = int(i)
            inter = ray.intersection(lines[i])
            if inter.is_empty:
                continue
            pts = [inter] if inter.geom_type == 'Point' else list(getattr(inter, 'geoms', [])) or [inter.centroid]
            dist = min(math.hypot(p.x - x, p.y - y) for p in pts)
            if best is None or dist < best[1]:
                best = (i, dist)
        if best and best[1] > 1.0:
            w = walls[best[0]]
            if w['normal'][0] * dx + w['normal'][1] * dy < -0.2:     # sees the outside of the wall
                out.append((best[0], best[1], math.degrees(math.atan2(dx, dy)) % 360))
    return out


def group(images, buildings, walls):
    """Assign posed images to the building walls they see.  Unposed video frames use the video spec."""
    index = _wall_index(walls)
    per_building, per_wall = {}, {}
    for im in images:
        seen = set()
        if im.get('position') and im.get('rotation'):
            for wi, dist, bearing in first_hits(im['position'], im['rotation'], im.get('focal'), walls, index):
                w = walls[wi]
                per_wall.setdefault(wi, []).append({'image': im['id'], 'distance': round(dist, 1), 'bearing': round(bearing, 1)})
                seen.add(w['building'])
        else:
            seen.update(b for b in im.get('video_buildings') or [] if b in buildings)
        im['buildings'] = sorted(seen)
        for b in seen:
            per_building.setdefault(b, set()).add(im['id'])
    return per_building, per_wall


def coverage(buildings, walls, per_building, per_wall):
    """Per building: images, street-wall length seen by 3+ photos from 2+ directions, rating."""
    out = {}
    for fid, b in buildings.items():
        mine = [(i, w) for i, w in enumerate(walls) if w['building'] == fid]
        street = [(i, w) for i, w in mine if w['street']]
        total = sum(w['length'] for _, w in street) or 0.0
        covered, wall_rows = 0.0, []
        for i, w in street:
            views = per_wall.get(i, [])
            images = {v['image'] for v in views}
            spread = 0.0
            if views:
                bs = sorted(v['bearing'] for v in views)
                gaps = [(bs[(k + 1) % len(bs)] - bs[k]) % 360 for k in range(len(bs))]
                spread = 360 - max(gaps) if len(bs) > 1 else 0.0
            ok = len(images) >= 3 and spread >= 10
            covered += w['length'] if ok else 0
            wall_rows.append({'wall': w['index'], 'length_m': round(w['length'], 1), 'images': len(images),
                              'angle_spread_deg': round(spread, 1), 'covered': ok})
        n = len(per_building.get(fid, ()))
        share = covered / total if total else 0.0
        rating = ('good' if share >= 0.6 and n >= 12 else 'partial' if share >= ELIGIBLE['coverage'] and n >= ELIGIBLE['images']
                  else 'insufficient')
        out[fid] = {'images': n, 'street_wall_m': round(total, 1), 'covered_wall_m': round(covered, 1),
                    'coverage': round(share, 3), 'rating': rating, 'walls': wall_rows}
    return out


# ---------------------------------------------------------------------------
# RealityScan XMP and region files

XMP_TEMPLATE = '''<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description xcr:Version="3" xcr:PosePrior="{pose}" xcr:Coordinates="absolute" xcr:CalibrationPrior="{calib}"
       xcr:DistortionModel="brown3" {focal}xcr:Skew="0" xcr:AspectRatio="1" xcr:PrincipalPointU="0" xcr:PrincipalPointV="0"
       xcr:InTexturing="1" xcr:InMeshing="1" xmlns:xcr="http://www.capturingreality.com/ns/xcr/1.1#">
      <xcr:Rotation>{rotation}</xcr:Rotation>
      <xcr:Position>{position}</xcr:Position>
      <xcr:DistortionCoeficients>0 0 0 0 0 0</xcr:DistortionCoeficients>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
'''


def xmp_prior(position, rotation, focal_norm_width=None, calibration='initial'):
    """XMP sidecar: world->camera rotation (row-major, OpenCV axes) and camera centre in world metres."""
    focal = f'xcr:FocalLength35mm="{focal_norm_width * 36:.6f}" ' if focal_norm_width else ''
    rot = ' '.join(f'{v:.12g}' for row in rotation for v in row)
    pos = ' '.join(f'{v:.6f}' for v in position)
    return XMP_TEMPLATE.format(pose='initial', calib='exact' if calibration == 'exact' and focal else 'initial' if focal else 'unknown',
                               focal=focal, rotation=rot, position=pos)


def parse_xmp(text):
    """{'position': [x,y,z], 'rotation': 3x3, 'focal35': f} from a RealityScan XMP; None without a pose."""
    pos = re.search(r'<xcr:Position>([^<]+)</xcr:Position>', text) or re.search(r'xcr:Position="([^"]+)"', text)
    rot = re.search(r'<xcr:Rotation>([^<]+)</xcr:Rotation>', text) or re.search(r'xcr:Rotation="([^"]+)"', text)
    if not pos or not rot:
        return None
    p = [float(v) for v in pos.group(1).split()]
    r = [float(v) for v in rot.group(1).split()]
    if len(p) != 3 or len(r) != 9 or not all(map(math.isfinite, p + r)):
        return None
    f = re.search(r'xcr:FocalLength35mm="([^"]+)"', text)
    prior = re.search(r'xcr:PosePrior="([^"]+)"', text)
    return {'position': p, 'rotation': [r[0:3], r[3:6], r[6:9]], 'focal35': float(f.group(1)) if f else None,
            'pose_prior': prior.group(1) if prior else None}


def rsbox(centre, size):
    """Axis-aligned reconstruction region (RealityScan component frame): size = x, y, z extents."""
    c = ' '.join(f'{v:.6f}' for v in centre)
    s = ' '.join(f'{v:.6f}' for v in size)
    return ('<ReconstructionRegion globalCoordinateSystem="NONE" globalCoordinateSystemWkt="NONE" globalCoordinateSystemName="NONE"\n'
            '   isGeoreferenced="0" isLatLon="0" yawPitchRoll="0 -0 -0">\n'
            f'  <widthHeightDepth>{s}</widthHeightDepth>\n  <Header magic="5395016" version="2"/>\n'
            f'  <CentreEuclid>\n    <centre>{c}</centre>\n  </CentreEuclid>\n'
            '  <Residual R="1 0 0 0 1 0 0 0 1" t="0 0 0" s="1"/>\n</ReconstructionRegion>\n')


# ---------------------------------------------------------------------------
# 4. Georeferencing: RealityScan frame -> world metres

def nearest_rotation(m):
    import numpy as np
    u, _, vt = np.linalg.svd(m)
    d = np.sign(np.linalg.det(u @ vt))
    return u @ np.diag([1, 1, d]) @ vt


def fit_similarity(pairs):
    """Similarity x_w = s * Q @ x_rs + t from registered cameras matched to world priors.

    pairs: [{'rs_pos', 'rs_rot', 'w_pos', 'w_rot' (or None)}].  Rotation from camera orientations when
    available (robust when cameras stand in a line along a street), else Kabsch on positions.  Outliers
    (bad GPS) are dropped iteratively.  Returns dict with matrix (4x4), scale, rms_m, inliers, used.
    """
    import numpy as np
    if len(pairs) < 3:
        raise ValueError('Fewer than 3 registered photos with a world pose prior')
    a = np.array([p['rs_pos'] for p in pairs], float)
    b = np.array([p['w_pos'] for p in pairs], float)
    rot_pairs = [(np.asarray(p['rs_rot'], float), np.asarray(p['w_rot'], float)) for p in pairs if p.get('w_rot') is not None]
    keep = np.ones(len(pairs), bool)
    q = None
    if len(rot_pairs) >= 2:
        qs = [rw.T @ rr for rr, rw in rot_pairs]            # R_rs = R_w @ Q  ->  Q = R_w^T R_rs
        q = nearest_rotation(sum(qs))
        for _ in range(3):
            ang = [math.degrees(math.acos(max(-1, min(1, (np.trace(q.T @ x) - 1) / 2)))) for x in qs]
            good = [x for x, g in zip(qs, ang) if g < max(15.0, 3 * float(np.median(ang)))]
            if len(good) < 2:
                break
            q = nearest_rotation(sum(good))
    for _ in range(5):
        ai, bi = a[keep], b[keep]
        if len(ai) < 3:
            raise ValueError('Too few consistent camera positions to georeference')
        ac, bc = ai - ai.mean(0), bi - bi.mean(0)
        spread = np.linalg.svd(bc, compute_uv=False)
        if spread[0] < 3.0:
            raise ValueError('Registered cameras span less than 3 m; cannot fix the scale')
        qq = q
        if qq is None:
            if spread[1] < 0.5:
                raise ValueError('Cameras stand in a line and have no orientation prior; rotation is undetermined')
            u, _, vt = np.linalg.svd(ac.T @ bc)
            qq = nearest_rotation(vt.T @ u.T)
        ra = ac @ qq.T
        s = float((ra * bc).sum() / (ra * ra).sum())
        if not (s > 0 and math.isfinite(s)):
            raise ValueError('Invalid scale in georeference fit')
        t = bi.mean(0) - s * ai.mean(0) @ qq.T
        res = np.linalg.norm(s * a @ qq.T + t - b, axis=1)
        limit = max(3.0, 3 * float(np.median(res[keep])))
        new = res <= limit
        if (new == keep).all():
            break
        keep = new
    m = np.eye(4)
    m[:3, :3] = s * qq
    m[:3, 3] = t
    rms = float(np.sqrt(np.mean(res[keep] ** 2)))
    return {'matrix': m.tolist(), 'scale': s, 'rms_m': round(rms, 3), 'inliers': int(keep.sum()), 'used': len(pairs),
            'rotation_from': 'camera orientations' if q is not None else 'camera positions',
            'max_residual_m': round(float(res[keep].max()), 3)}


def apply(matrix, p):
    import numpy as np
    m = np.asarray(matrix, float)
    return (m[:3, :3] @ np.asarray(p, float) + m[:3, 3]).tolist()


def inverse(matrix):
    import numpy as np
    return np.linalg.inv(np.asarray(matrix, float)).tolist()


def region_for(building, matrix, margin=2.0, roof_margin=3.0):
    """Axis-aligned box in the RealityScan frame that holds the footprint prism (world)."""
    import numpy as np
    inv = np.asarray(inverse(matrix))
    base = building['base'] if building['base'] is not None else 0.0
    top = base + (building['height'] or 15.0) + roof_margin
    xs = [p[0] for p in building['ring']]
    ys = [p[1] for p in building['ring']]
    corners = [(x, y, z) for x in (min(xs) - margin, max(xs) + margin) for y in (min(ys) - margin, max(ys) + margin)
               for z in (base - 1.0, top)]
    pts = np.array([inv[:3, :3] @ np.array(c) + inv[:3, 3] for c in corners])
    lo, hi = pts.min(0), pts.max(0)
    return ((lo + hi) / 2).tolist(), (hi - lo).tolist()


# ---------------------------------------------------------------------------
# RealityScan runner

class RealityScanError(RuntimeError):
    pass


def run_realityscan(exe, steps, work, name, check=lambda: None, progress=lambda *a: None, timeout=6 * 3600):
    """Run one RealityScan command sequence headless; parse what it really did from its own log."""
    work = Path(work)
    log = work / 'logs' / f'{name}.log'
    prog = work / 'logs' / f'{name}.progress'
    crash = work / 'logs' / 'crash'
    crash.mkdir(parents=True, exist_ok=True)
    start = log.stat().st_size if log.is_file() else 0
    cmd = [exe, '-headless', '-silent', str(crash), '-set', 'appQuitOnError=true', '-stdConsole',
           '-writeProgress', str(prog), '1', *[str(s) for s in steps], '-quit']

    def poll():
        try:
            last = prog.read_text(encoding='utf-8', errors='replace').strip().splitlines()[-1].split()
            progress(f'RealityScan: {name}', round(float(last[1]) * 100), 100)
        except (OSError, IndexError, ValueError):
            pass

    t0 = time.time()
    code = devtools.run_watched(cmd, log, timeout, check=check, poll=poll, cwd=str(work))
    with open(log, 'rb') as f:
        f.seek(start)
        text = f.read().decode('utf-8', 'replace')
    result = {'step': name, 'exit_code': code, 'seconds': round(time.time() - t0, 1), 'cuda_missing': bool(CUDA_MISSING.search(text)),
              'errors': [l.strip() for l in ERROR_LINE.findall(text) if 'appQuitOnError' not in l][-8:], 'log': str(log)}
    m = re.findall(r'Finalizing (\d+) components', text)
    if m:
        result['components'] = int(m[-1])
    if code not in (0, None):
        raise RealityScanError(f'RealityScan {name} failed (exit {code}): ' + '; '.join(result['errors'][-3:] or [devtools.log_tail(log, 300)]))
    return result


# ---------------------------------------------------------------------------
# Block alignment (one project for the whole block, cached by its exact inputs)

def staged_name(im):
    return re.sub(r'[^A-Za-z0-9_.-]', '_', im['id']) + Path(im['path']).suffix.lower()


def has_prior(im):
    return bool(im.get('position') and im.get('rotation') and im['position'][2] is not None)


def stage_images(images, folder):
    """Copy (or hard-link) inputs into one RealityScan folder with XMP pose priors next to them."""
    folder.mkdir(parents=True, exist_ok=True)
    names = {}
    for im in images:
        src = Path(im['path'])
        name = staged_name(im)
        dest = folder / name
        if not dest.is_file():
            try:
                os.link(src, dest)
            except OSError:
                shutil.copyfile(src, dest)
        xmp = folder / (dest.stem + '.xmp')
        if has_prior(im):
            xmp.write_text(xmp_prior(im['position'], im['rotation'], im.get('focal'), im.get('calibration') or 'initial'), encoding='utf-8')
        elif xmp.is_file():
            xmp.unlink()      # a pose RealityScan exported in an earlier run is not a prior
        names[name] = im['id']
    return names


ALIGN_VERSION = 2


def component_names(project):
    try:
        text = Path(project).read_text(encoding='utf-8', errors='replace')
    except OSError:
        return []
    return re.findall(r'<component name="([^"]+)"', text)


def read_ply_points(path):
    """x, y, z of an ASCII PLY point cloud (RealityScan sparse export)."""
    import numpy as np
    with open(path, 'rb') as f:
        n, line = 0, b''
        while line.strip() != b'end_header':
            line = f.readline()
            if not line:
                return np.zeros((0, 3))
            if line.startswith(b'format') and b'ascii' not in line:
                raise ValueError('Only ASCII PLY point clouds are supported')
            if line.startswith(b'element vertex'):
                n = int(line.split()[2])
        rows = [f.readline().split()[:3] for _ in range(n)]
    return np.array([[float(v) for v in r] for r in rows if len(r) == 3]).reshape(-1, 3)


def read_obj_vertices(path):
    """x, y, z of every ``v`` line of an OBJ (vertex order is RealityScan's, identical between exports)."""
    import numpy as np
    rows = []
    with open(path, 'rb') as f:
        for line in f:
            if line.startswith(b'v '):
                rows.append([float(v) for v in line.split()[1:4]])
    return np.array(rows, float).reshape(-1, 3)


def similarity_from_points(a, b):
    """Umeyama: 4x4 matrix M with b ~= M(a) for paired points; returns (matrix, rms metres)."""
    import numpy as np
    a, b = np.asarray(a, float), np.asarray(b, float)
    if len(a) != len(b) or len(a) < 3:
        raise ValueError('Need at least 3 paired points')
    ma, mb = a.mean(0), b.mean(0)
    ac, bc = a - ma, b - mb
    var = (ac ** 2).sum() / len(a)
    if var < 1e-9:
        raise ValueError('Points are degenerate')
    u, d, vt = np.linalg.svd(bc.T @ ac / len(a))
    sgn = np.diag([1, 1, np.sign(np.linalg.det(u @ vt)) or 1])
    r = u @ sgn @ vt
    s = float(np.trace(np.diag(d) @ sgn) / var)
    t = mb - s * r @ ma
    m = np.eye(4)
    m[:3, :3] = s * r
    m[:3, 3] = t
    rms = float(np.sqrt(((a @ m[:3, :3].T + t - b) ** 2).sum(1).mean()))
    return m.tolist(), rms


def compose(outer, inner):
    import numpy as np
    return (np.asarray(outer, float) @ np.asarray(inner, float)).tolist()


# RealityScan writes models and sparse clouds in each component's "grid plane" frame unless told otherwise
# (verified December 9, 2026: the points of every component sat around 0, 0, 0).  exportCoordinateSystemType="1"
# ("Project output") writes the frame of the exported XMP poses.  The keys are RealityScan's own (.rsInfo of a
# default export); only the coordinate system type differs from the defaults.
PROJECT_OUTPUT_PARAMS = '''<ModelExport exportBinary="1" exportInfoFile="0" exportVertices="1" exportVertexColors="0"
   exportVertexColorSpace="1" exportVertexNormals="0" exportTriangles="1"
   exportTriangleStrips="0" meshColor="1 1 1" tileType="0" exportTextureAlpha="0"
   exportToOneTexture="0" embedTextures="0" shrinkTextures="0" oneTextureMaxSide="8192"
   oneTextureUsePow2TexSide="1" exportCoordinateSystemType="1" settingsAnchor="0 0 0"
   settingsRotation="0 0 0" settingsScale="1 1 1" normalSpace="2" normalRange="0"
   normalFlip="0 0 0" formatAndVersionUID="obj 000 " exportModelByParts="0"
   exportRandomPartColor="0" exportCameras="0" exportCamerasAsModelPart="0"
   exportMaterials="0" numberAsciiFormatting="5" authorComment="" exportedLayerCount="0"
   classificationLayer="-1" moreDetails="">
  <Header magic="5786949" version="6"/>
</ModelExport>
'''
COMPONENT_VERSION = 1


def component_frames(exe, project, work, names, prior_files, check, progress):
    """Members, sparse cloud and grid->project transform of every component.  Cached in components.json.

    names: staged file name -> image id; prior_files: staged names that carried an absolute pose prior.
    A component without a prior photo floats in its own frame and gets no transform (it is never used).
    """
    path = work / 'components.json'
    stamp = Path(project).stat().st_mtime if Path(project).is_file() else None
    saved = read_json(path)
    if saved and saved.get('version') == COMPONENT_VERSION and saved.get('project_mtime') == stamp:
        return saved['components']
    folder = work / 'components'
    folder.mkdir(exist_ok=True)
    names_c = component_names(project)
    steps = []
    for k, name in enumerate(names_c):
        steps += ['-selectComponent', name, '-exportRegistration', folder / f'c{k:03d}.txt',
                  '-exportSparsePointCloud', folder / f'c{k:03d}.ply']
    if steps:
        run_realityscan(exe, ['-load', project, *steps], work, 'components', check, progress)
    params = folder / 'project-output.xml'
    params.write_text(PROJECT_OUTPUT_PARAMS, encoding='utf-8')
    out = []
    for k, name in enumerate(names_c):
        check()
        listing = folder / f'c{k:03d}.txt'
        files = [Path(l.strip()).name for l in listing.read_text(encoding='utf-8', errors='replace').splitlines()
                 if l.strip()] if listing.is_file() else []
        c = {'name': name, 'ply': str(folder / f'c{k:03d}.ply'), 'members': [names.get(f, f) for f in files],
             'priors': sum(1 for f in files if f in prior_files)}
        if c['priors']:
            grid, proj = folder / f'c{k:03d}-grid.obj', folder / f'c{k:03d}-project.obj'
            try:
                progress(f'RealityScan: frame of {name}', k, len(names_c))
                run_realityscan(exe, ['-load', project, '-selectComponent', name, '-calculatePreviewModel',
                                      '-exportSelectedModel', grid, '-exportSelectedModel', proj, params],
                                work, f'frame-c{k:03d}', check, progress)
                a, b = read_obj_vertices(grid), read_obj_vertices(proj)
                if len(a) != len(b):
                    raise ValueError(f'grid and project exports differ ({len(a)} vs {len(b)} vertices)')
                m, rms = similarity_from_points(a[::max(1, len(a) // 5000)], b[::max(1, len(b) // 5000)])
                if rms > 0.05:
                    raise ValueError(f'grid->project transform does not fit ({rms:.3f} m)')
                c.update(to_project=m, frame_rms_m=round(rms, 5))
            except (RealityScanError, OSError, ValueError) as exc:
                c['frame_error'] = str(exc)[:300]
            for p in folder.glob(f'c{k:03d}-*.*'):
                if p.suffix.lower() in ('.obj', '.mtl', '.png', '.jpg'):
                    p.unlink()
        out.append(c)
    write_json(path, {'version': COMPONENT_VERSION, 'project_mtime': stamp, 'components': out})
    return out


def tie_points(points, building, margin=1.0):
    """Sparse points (world metres) on the building: inside the footprint + margin, base..top."""
    from shapely.geometry import Polygon
    from shapely import contains_xy
    if not len(points):
        return 0
    poly = Polygon(building['ring']).buffer(margin)
    base = building['base'] if building['base'] is not None else -50
    top = base + (building['height'] or 30) + 3
    m = (points[:, 2] > base + 0.5) & (points[:, 2] < top)
    return int(contains_xy(poly, points[m, 0], points[m, 1]).sum())


def align_block(exe, images, work, check, progress):
    """Align all block photos.  Cached: returns the saved result when nothing changed.

    The pose priors are absolute world metres, so RealityScan places every component it can tie to a
    Mapillary camera in the world frame (verified December 9, 2026: median 0.18 m / 0.4 deg from the priors).
    Components are kept apart (``-mergeComponents`` did not join them); each one's sparse cloud is exported so
    each building is meshed from the component that really holds it.
    """
    result_path = work / 'alignment.json'
    saved = read_json(result_path)
    folder = work / 'images'
    if saved and saved.get('state') == 'aligned' and saved.get('version') == ALIGN_VERSION and (work / 'block.rsproj').is_file():
        saved['reused'] = True
        return _with_components(exe, saved, images, work, check, progress)
    names = stage_images(images, folder)
    names_prior = {}
    for name in names:
        x = folder / (Path(name).stem + '.xmp')
        if x.is_file():
            names_prior[name] = x.read_text(encoding='utf-8', errors='replace')
    progress('RealityScan: aligning photos', 0, 100)
    # -exportXMP rewrites the sidecar of every registered photo in place (-exportXMPForSelectedComponent writes
    # index-named copies with undistorted images instead, which cannot be matched back to the photos).
    run = run_realityscan(exe, ['-newScene', '-addFolder', folder, '-align', '-save', work / 'block.rsproj', '-exportXMP'],
                          work, 'align', check, progress)
    registered = {}
    for name, iid in names.items():
        x = folder / (Path(name).stem + '.xmp')
        if x.is_file():
            text = x.read_text(encoding='utf-8', errors='replace')
            # RealityScan rewrites the sidecar of every photo it registered; an unchanged prior is no registration.
            if text != names_prior.get(name):
                info = parse_xmp(text)
                if info:
                    registered[iid] = info
    out = {'state': 'aligned', 'version': ALIGN_VERSION, 'run': run, 'images': len(images), 'registered': registered,
           'components': run.get('components'), 'project': str(work / 'block.rsproj'), 'reused': False}
    write_json(result_path, out)
    return _with_components(exe, out, images, work, check, progress)


def _with_components(exe, alignment, images, work, check, progress):
    """Attach component membership and frames; a photo in a component with no prior photo is not placed."""
    names = {staged_name(im): im['id'] for im in images}
    priors = {staged_name(im) for im in images if has_prior(im)}
    comps = component_frames(exe, alignment['project'], work, names, priors, check, progress)
    member_of = {iid: c for c in comps for iid in c['members']}
    for iid, reg in (alignment.get('registered') or {}).items():
        c = member_of.get(iid)
        reg['component'] = c['name'] if c else None
        reg['georeferenced'] = bool(c and c.get('to_project'))
    alignment['component_clouds'] = comps
    return alignment


def georeference(images, alignment):
    by_id = {im['id']: im for im in images}
    pairs = []
    for iid, reg in alignment['registered'].items():
        im = by_id.get(iid)
        if reg.get('georeferenced') is False:
            continue
        if im and im.get('position') and im['position'][2] is not None:
            pairs.append({'id': iid, 'rs_pos': reg['position'], 'rs_rot': reg['rotation'], 'w_pos': im['position'], 'w_rot': im.get('rotation')})
    fit = fit_similarity(pairs)
    return fit


def world_poses(images, alignment, fit, spawn=None, ground=None):
    """Registered cameras in world metres; video frames get their first world pose here.

    A component holding only video frames has no prior and floats in its own frame: its photos are ``unplaced``.
    Poses far from the block or far off the LiDAR ground are not trusted either (``pose_rejected``).
    """
    import numpy as np
    m = np.asarray(fit['matrix'])
    s = fit['scale']
    q = m[:3, :3] / s
    out = []
    for im in images:
        reg = alignment['registered'].get(im['id'])
        im = dict(im)
        if reg and reg.get('georeferenced') is False:
            im['unplaced'] = True
        elif reg:
            pos = apply(fit['matrix'], reg['position'])
            g = ground(pos[0], pos[1]) if ground else None
            if spawn and (math.hypot(pos[0] - spawn[0], pos[1] - spawn[1]) > SOURCE_RADIUS + 60 or (g is not None and abs(pos[2] - g) > 15)):
                im['pose_rejected'] = True
                out.append(im)
                continue
            im['position'] = pos
            im['rotation'] = (np.asarray(reg['rotation']) @ q.T).tolist()
            if reg.get('focal35'):
                im['focal'] = reg['focal35'] / 36 * max(im.get('width') or 1, im.get('height') or 1) / (im.get('width') or 1)
            im['registered'] = True
        out.append(im)
    return out


# ---------------------------------------------------------------------------
# 5./6. Per-building reconstruction and Blender processing

def reconstruct_building(exe, building, alignment, matrix, hw, work, check, progress, component='Component 0'):
    """RealityScan model of one building inside its footprint region.  Returns the raw mesh record.

    matrix: the component's grid-plane frame -> world metres (the frame of the region box and of the export).
    """
    work.mkdir(parents=True, exist_ok=True)
    centre, size = region_for(building, matrix)
    (work / 'region.rsbox').write_text(rsbox(centre, size), encoding='utf-8')
    textured = bool(hw['stages'].get('texture'))
    mesh = work / ('model.obj')
    steps = ['-load', alignment['project'], '-selectComponent', component, '-setReconstructionRegion', work / 'region.rsbox']
    if textured:
        steps += ['-calculateNormalModel', '-simplify', '250000', '-calculateTexture', '-exportSelectedModel', mesh]
    else:
        steps += ['-calculatePreviewModel', '-exportSelectedModel', mesh]
    run = run_realityscan(exe, steps, work, 'model', check, progress)
    if run['cuda_missing']:
        learn(True)
    if not mesh.is_file():
        raise RealityScanError('RealityScan exported no model' + (' (no CUDA GPU)' if run['cuda_missing'] else ''))
    textures = sorted(p.name for p in work.iterdir() if p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.tif', '.tiff')
                      and p.stem.startswith('model'))
    really_textured = textured and not run['cuda_missing'] and bool(textures)
    return {'mesh': str(mesh), 'quality': 'normal' if textured and not run['cuda_missing'] else 'preview',
            'textured': really_textured, 'textures': textures, 'run': run}


def blender_process(raw, building, matrix, out_dir, ground_z):
    """tools/blender_recon.py: world placement, crop, clean, LODs, collision, GLB + FBX."""
    out_dir.mkdir(parents=True, exist_ok=True)
    spec = {'mesh': raw['mesh'], 'matrix': matrix, 'ring': building['ring'], 'base': building['base'] if building['base'] is not None else ground_z,
            'height': building['height'] or 15.0, 'id': building['id'], 'lods': LODS, 'out': str(out_dir), 'textured': raw['textured']}
    spec_path = out_dir / 'spec.json'
    write_json(spec_path, spec)
    devtools.blender_run(APP / 'tools' / 'blender_recon.py', [spec_path], timeout=3600)
    stats = read_json(out_dir / 'stats.json')
    if not stats:
        raise RuntimeError('Blender wrote no stats.json')
    return stats


def gate(record):
    """Automated acceptance for game use.  Never visual approval."""
    reasons = []
    s = record.get('stats') or {}
    if not record.get('textured'):
        reasons.append('untextured (RealityScan texturing needs an NVIDIA CUDA GPU)' if record.get('quality') == 'preview'
                       else 'untextured')
    if record.get('registered_images', 0) < GATE['registered_images']:
        reasons.append(f"{record.get('registered_images', 0)} registered photos (< {GATE['registered_images']})")
    if (record.get('georef') or {}).get('rms_m', 99) > GATE['georef_rms_m']:
        reasons.append(f"georeference residual {(record.get('georef') or {}).get('rms_m')} m (> {GATE['georef_rms_m']} m)")
    if s.get('footprint_fit', 0) < GATE['footprint_fit']:
        reasons.append(f"{round(100 * s.get('footprint_fit', 0))}% of the mesh inside the footprint (< {round(100 * GATE['footprint_fit'])}%)")
    if s.get('height_error') is None or s['height_error'] > GATE['height_error']:
        reasons.append(f"height differs from LiDAR by {round(100 * (s.get('height_error') or 1))}% (> {round(100 * GATE['height_error'])}%)")
    if s.get('lod0_triangles', 0) < GATE['triangles']:
        reasons.append(f"{s.get('lod0_triangles', 0)} triangles after cropping (< {GATE['triangles']})")
    return {'passed': not reasons, 'reasons': reasons,
            'note': 'Automated checks only; a passing model still needs visual review in the real game.'}


# ---------------------------------------------------------------------------
# The job

def _index():
    return read_json(index_path(), {}) or {}


def status():
    idx = _index()
    try:
        hw = hardware()
    except Exception as exc:  # noqa: BLE001 - status must never fail
        hw = {'problems': [str(exc)], 'stages': {}}
    idx['hardware'] = hw
    idx['disk_bytes'] = folder_bytes(root()) if root().is_dir() else 0
    return idx


def accepted():
    """Models the game may draw instead of the fallback: {fid: record}."""
    out = {}
    for fid, rec in (_index().get('buildings') or {}).items():
        if (rec.get('gate') or {}).get('passed') and rec.get('state') == 'complete':
            out[fid] = rec
    if os.environ.get('ROC_RECON_SHOW_PREVIEW') == '1':     # review aid: show failing models too
        out.update({fid: rec for fid, rec in (_index().get('buildings') or {}).items() if rec.get('state') == 'complete'})
    return out


def asset_file(fid, name):
    """Path of a cached asset file (lod0.glb ...) of a complete model; None otherwise."""
    if not ID.fullmatch(fid or '') or not re.fullmatch(r'(?:lod[0-2]|collision)\.glb', name or ''):
        return None
    rec = (_index().get('buildings') or {}).get(fid)
    if not rec or rec.get('state') != 'complete':
        return None
    p = Path(rec['folder']) / 'blender' / name
    # Resolve both paths: Windows temporary roots may use DOS short names,
    # whereas resolve() expands them. Keep the resolved containment check
    # so symlinks and junctions cannot escape the reconstruction cache.
    try:
        if not p.is_file() or root().resolve() not in p.resolve().parents:
            return None
    except (OSError, RuntimeError):
        return None
    return p


def run(progress=lambda *a, **k: None, check=lambda: None, only=None, force=False):
    """The ``reconstruct`` job.  ``only``: limit to these building IDs.  ``force``: ignore caches."""
    import world_detail as detail
    t0 = time.time()
    progress('checking RealityScan and hardware', 0, 7)
    hw = hardware(refresh=True)
    idx = _index()
    idx.update(version=VERSION, hardware=hw, started_at=t0, errors=[])
    idx.setdefault('buildings', {})
    if not hw['stages'].get('align'):
        idx.update(state='blocked', finished_at=time.time())
        write_json(index_path(), idx)
        raise RuntimeError('; '.join(hw['problems']) or 'RealityScan cannot run on this computer')
    exe = hw['realityscan']['path']

    progress('collecting photos', 1, 7)
    blk = block_buildings()
    buildings = blk['buildings']
    in_block = {k: v for k, v in buildings.items() if v['in_block'] and (not only or k in only)}
    ground, _ = _ground()
    spawn = blk['spawn']
    images, skipped = collect_mapillary(spawn, ground, progress, check)
    vids, vskip = collect_video(set(in_block), progress, check)
    owners, oskip = collect_owner_photos(spawn)
    images = (images + vids + owners)[:MAX_IMAGES]
    for d in (vskip, oskip):
        for k, v in d.items():
            skipped[k] = skipped.get(k, 0) + v
    for im in images:
        im['sha256'] = digest(im['path'])

    progress('grouping photos by building', 2, 7)
    walls = walls_of(buildings)
    per_b, per_w = group(images, buildings, walls)
    prior_cov = coverage(in_block, walls, per_b, per_w)

    sources = {}
    for im in images:
        sources[im['kind']] = sources.get(im['kind'], 0) + 1
    idx['inputs'] = {'images': len(images), 'by_kind': sources, 'skipped': skipped, 'excluded_folders': excluded_sources(),
                     'licences': sorted({im['license'] for im in images}),
                     'attribution': sorted({im['attribution'] for im in images if im.get('source') == 'mapillary'})[:200],
                     'share_alike': any(im.get('share_alike') for im in images)}
    idx['block'] = {'snapshot': blk['snapshot'], 'spawn_xy': spawn, 'radius_m': BLOCK_RADIUS,
                    'buildings': sorted(in_block), 'source_radius_m': SOURCE_RADIUS}

    progress('aligning photos in RealityScan', 3, 7)
    block_key = key_of(VERSION, sorted((im['id'], im['sha256'], im.get('position'), im.get('rotation')) for im in images))
    work = root() / 'block' / block_key[:20]
    if force and work.exists():
        shutil.rmtree(work, ignore_errors=True)
    alignment = align_block(exe, images, work, check, progress)
    try:
        fit = georeference(images, alignment)
        idx['georef'] = fit
    except ValueError as exc:
        fit = None
        idx['georef'] = {'error': str(exc)}
    idx['alignment'] = {'key': block_key, 'registered': len(alignment['registered']), 'images': len(images),
                        'components': alignment.get('components'), 'reused': alignment.get('reused'),
                        'seconds': (alignment.get('run') or {}).get('seconds'), 'folder': str(work)}
    write_json(index_path(), idx)

    # Re-group with RealityScan's camera poses (more accurate, and video frames now have poses).
    posed = world_poses(images, alignment, fit, spawn, ground) if fit else images
    clouds, frames = [], {}
    comps = alignment.get('component_clouds') or []
    if fit:
        import numpy as np
        for c in comps:
            if not c.get('to_project'):
                continue
            m = np.asarray(compose(fit['matrix'], c['to_project']))
            frames[c['name']] = m.tolist()
            try:
                pts = read_ply_points(c['ply'])
                clouds.append((c['name'], pts @ m[:3, :3].T + m[:3, 3] if len(pts) else pts))
            except (OSError, ValueError):
                pass
    idx['alignment'].update(pose_rejected=sum(1 for im in posed if im.get('pose_rejected')),
                            unplaced=sum(1 for im in posed if im.get('unplaced')),
                            registered_in_block=sum(1 for im in posed if im.get('registered')),
                            component_sizes=sorted((len(c['members']) for c in comps), reverse=True),
                            georeferenced_components=len(frames),
                            frame_errors=[f"{c['name']}: {c['frame_error']}" for c in comps if c.get('frame_error')][:10])
    per_b, per_w = group(posed, buildings, walls)
    cov = coverage(in_block, walls, per_b, per_w)
    registered_ids = {im['id'] for im in posed if im.get('registered')}

    progress('reconstructing buildings', 4, 7)
    todo = sorted(in_block, key=lambda f: -cov[f]['coverage'])
    for n, fid in enumerate(todo):
        check()
        b = in_block[fid]
        c = cov[fid]
        reg_n = len(per_b.get(fid, set()) & registered_ids)
        ties = sorted(((tie_points(pts, b), name) for name, pts in clouds), reverse=True)
        best_ties, best_component = ties[0] if ties and ties[0][0] else (0, None)
        rec = {'id': fid, 'name': b['name'], 'coverage': c, 'coverage_before_alignment': prior_cov[fid],
               'registered_images': reg_n, 'georef': {k: idx['georef'].get(k) for k in ('rms_m', 'inliers', 'error') if k in idx['georef']},
               'lidar_height_m': b['height'], 'height_source': b['height_source'], 'fallback': 'asset matching / procedural look',
               'tie_points': best_ties, 'component': best_component}
        used = sorted(per_b.get(fid, set()))
        bkey = key_of(VERSION, ALIGN_VERSION, COMPONENT_VERSION, block_key, fid, b['ring'], b['base'], b['height'], used, best_component,
                      hw['stages'].get('texture'), LODS, GATE)
        old = idx['buildings'].get(fid) or {}
        if not force and old.get('key') == bkey and old.get('state') in ('complete', 'skipped', 'failed') \
                and (old.get('state') != 'complete' or (Path(old['folder']) / 'blender' / 'lod0.glb').is_file()):
            old['reused'] = True
            idx['buildings'][fid] = old
            continue
        folder = root() / 'buildings' / fid / bkey[:20]
        rec.update(key=bkey, folder=str(folder), reused=False, updated_at=time.time())
        if not fit:
            rec.update(state='skipped', reason='Block photos could not be georeferenced: ' + idx['georef'].get('error', ''))
        elif c['rating'] == 'insufficient' or reg_n < 3:
            rec.update(state='skipped', reason=f"Photo coverage {c['rating']}: {c['images']} photos, "
                                               f"{round(100 * c['coverage'])}% of street walls seen by 3+ photos; {reg_n} registered.")
        elif best_ties < MIN_TIE_POINTS:
            rec.update(state='skipped', reason=f'Only {best_ties} RealityScan tie points on the footprint (< {MIN_TIE_POINTS}); '
                                               'the photos did not match each other on this building.')
        else:
            try:
                progress(f'RealityScan: {b["name"] or fid}', n + 1, len(todo))
                raw = reconstruct_building(exe, b, alignment, frames[best_component], hw, folder / 'rs', check, progress,
                                           best_component)
                ground_z = ground(*b['centroid']) or 0.0
                stats = blender_process(raw, b, frames[best_component], folder / 'blender', ground_z)
                rec.update(state='complete', quality=raw['quality'], textured=raw['textured'], stats=stats, realityscan=raw['run'],
                           files={k: str(folder / 'blender' / k) for k in ('lod0.glb', 'lod1.glb', 'lod2.glb', 'collision.glb',
                                                                       f'{fid}_LOD0.fbx', f'{fid}_LOD1.fbx', f'{fid}_LOD2.fbx')
                                  if (folder / 'blender' / k).is_file()})
                rec['disk_bytes'] = folder_bytes(folder)
            except (RealityScanError, RuntimeError, OSError, ValueError) as exc:
                if exc.__class__.__name__ == 'Cancelled':
                    raise
                rec.update(state='failed', reason=str(exc)[:600])
                idx['errors'].append(f'{fid}: {str(exc)[:200]}')
        rec['gate'] = gate(rec) if rec.get('state') == 'complete' else {'passed': False, 'reasons': [rec.get('reason', '')]}
        idx['buildings'][fid] = rec
        write_json(index_path(), idx)

    progress('summarising', 6, 7)
    recs = [idx['buildings'][f] for f in in_block if f in idx['buildings']]
    idx['summary'] = {
        'buildings_in_block': len(in_block),
        'coverage': {r: sum(1 for x in recs if x['coverage']['rating'] == r) for r in ('good', 'partial', 'insufficient')},
        'reconstructed': sum(1 for x in recs if x.get('state') == 'complete'),
        'textured': sum(1 for x in recs if x.get('textured')),
        'passed_gate': sum(1 for x in recs if (x.get('gate') or {}).get('passed')),
        'skipped': sum(1 for x in recs if x.get('state') == 'skipped'),
        'failed': sum(1 for x in recs if x.get('state') == 'failed'),
        'visually_reviewed': sum(1 for x in recs if x.get('review') == 'approved'),
        'fallback': sum(1 for x in recs if not (x.get('gate') or {}).get('passed')),
    }
    idx.update(state='complete', finished_at=time.time(), seconds=round(time.time() - t0, 1),
               disk_bytes=folder_bytes(root()))
    write_json(index_path(), idx)
    progress('reconstruction finished', 7, 7)
    return idx


def review(fid, verdict, note=''):
    """Owner's visual review of a model seen in the real game: approved / rejected."""
    if verdict not in ('approved', 'rejected'):
        raise ValueError('verdict must be approved or rejected')
    idx = _index()
    rec = (idx.get('buildings') or {}).get(fid)
    if not rec or rec.get('state') != 'complete':
        raise ValueError('No reconstructed model for this building')
    rec.update(review=verdict, review_note=str(note)[:500], reviewed_at=time.time())
    if verdict == 'rejected':
        rec['gate'] = {**(rec.get('gate') or {}), 'passed': False,
                       'reasons': list((rec.get('gate') or {}).get('reasons', [])) + ['rejected in visual review']}
    write_json(index_path(), idx)
    return rec


def main(argv=None):
    import argparse
    p = argparse.ArgumentParser(description='RealityScan reconstruction of the Liberty Pole block (foreground run)')
    p.add_argument('--hardware', action='store_true', help='print tool and hardware check and exit')
    p.add_argument('--only', nargs='*', help='building IDs')
    p.add_argument('--force', action='store_true', help='ignore caches')
    p.add_argument('--root', help='world storage folder')
    a = p.parse_args(argv)
    if a.root:
        store.ROOT = Path(a.root).resolve()
    if a.hardware:
        print(json.dumps(hardware(refresh=True), indent=2))
        return 0

    def show(phase, *v, **k):
        print(phase, *v, flush=True)
    out = run(show, only=set(a.only) if a.only else None, force=a.force)
    print(json.dumps(out.get('summary'), indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
