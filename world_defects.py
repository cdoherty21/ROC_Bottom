"""Street-surface imperfections found in Mapillary street photos: cracks, sealed cracks, slab joints.

Owner rule (December 21, 2026): imperfections must be found in real life, never random.  The
County LiDAR (world_relief) measures dips and standing water but cannot see cracks.  Street
photos can, and Mapillary holds thousands of CC BY-SA photos of Rochester's streets with
camera poses from its own structure-from-motion.  This module lays each photo onto the real
ground and keeps only what several photos agree on:

1. **Ground projection.**  Every 2 cm ground cell near the camera (County ground model from
   ``world_relief.ground``, street surfaces from ``world_streets``) is projected into the photo
   with Mapillary's computed pose and calibration (perspective, fisheye or 360), and sampled.
   Cells whose photo pixels are coarser than 3 cm are left unobserved.
2. **Camera height** is measured, not assumed: with a wrong height every photo's ground image
   is scaled about its own camera, so neighbouring photos disagree by a shift proportional to
   the distance between them.  Registering neighbours (masked cross-correlation of the
   asphalt texture) measures that shift, hence the true height, and then each photo's small
   position error.
3. **Detection.**  Thin dark lines (multi-scale Hessian valleys, darker than both sides) in
   each ground image.
4. **Confirmation.**  A cell is a crack only if at least two photos taken at least 2 m apart
   detect it and most photos that saw the cell agree.  Anything that is not on the ground
   (car body seams, kerb-side bikes, the capture car's own hood, people) lands somewhere else
   in each photo's ground image and is rejected by this parallax test.  Straight lines longer
   than 2 m must be confirmed by two separate captures, because a pole's shadow is also a
   straight line on the ground.
5. **Currency.**  Captures are processed newest first.  An older crack is dropped where newer
   photos saw the same spot and found nothing (repaved or sealed since); the date of the
   photos is kept with every crack.
6. **Pattern.**  Where confirmed lines are denser than 2.5 m per m2 the surface is a paver or
   brick pattern (the game textures those), not cracking; such areas are recorded, not drawn.

Output (local only, under ``ROOT/detail/defects/``; photos are deleted after use unless
``ROC_KEEP_PHOTOS=1``):

* ``<size_x_y>.json.gz``  per chunk: ``lines`` [{k: crack|seal|joint, w: width mm, p: [x, y, ...]
  in cm from the chunk's south-west corner, v: confirming views, s: captures, d: 'YYYY-MM',
  img: Mapillary image ids}], observed and paved areas, pattern areas
* ``defects.json``        manifest: method, limits, per-chunk statistics, contributor credits

Limits, stated wherever this is shown: positions inherit each capture's GPS (typically 1-3 m
absolute; consistent within a capture), crack widths under ~1 cm are not resolved, a shadow
that falls the same way in two captures can pass, and streets nobody photographed (or only
from far away) have no cracks rather than invented ones.  Nothing here is a verified survey.
"""
import gzip
import io
import json
import math
import os
import time

import numpy as np

import downloader
import world_detail as detail
import world_relief as relief
import world_store as store

VERSION = 1
CELL = .02           # m: ground image cell
NEAR, FAR = 2.0, 10.0
FAR_PANO = 7.0       # 360 photos have fewer pixels per degree
GSD = .03            # m: coarsest ground footprint of one photo pixel that counts as observed
SPACING = 2.0        # m between photos used from one capture
BASELINE = 2.0       # m: confirming photos must be this far apart (parallax test)
MIN_VIEWS = 2
AGREE = .5           # share of observing photos that must detect a cell
SEARCH = .6          # m: registration search between neighbouring photos
SEARCH_SEQ = 3.0     # m: registration search between captures
H0 = 2.0             # m: first guess of camera height above the road (measured per capture)
H_RANGE = (1.0, 3.5)
MIN_LEN = .3         # m: shorter confirmed lines are dropped
FAINT = .93          # a line must be at least 7 % darker than the pavement beside it in a full-resolution photo
SHADOW_BLUE = 1.04   # line/side blue-to-red ratio above which a dark line is a shadow (measured: shadows 1.05-1.3, cracks and joints 0.9-1.0)
MIN_CAPTURES = 1     # separate captures that must each confirm a line (shadows are also rejected by colour)
LONG = 2.0           # m: a straight line longer than this (not a sidewalk joint) needs a second capture: wires, poles
ALONG = 20           # degrees: a line this close to its capture's travel direction needs a second capture
APART = 2 * 3600 * 1000  # ms between captures that count as separate
PATTERN = 2.5        # m of line per m2: paver / brick joint pattern
PER_CHUNK = 300      # photos used per chunk
MIN_YEAR = 2015
SIDE = .25             # both sides of a valley must be this much brighter (normalised units)
RIDGE = .2             # detection threshold (normalised contrast units; tuned on synthetic photos, checked on real ones)
SCALES = (1.0, 1.6, 2.5)  # cells: Hessian scales (crack widths ~1.5 to 8 cm)
FIELDS = ('id,sequence,captured_at,computed_geometry,computed_compass_angle,computed_rotation,camera_type,'
          'camera_parameters,width,height,exif_orientation,creator,thumb_2048_url,thumb_original_url,quality_score')
PHOTO_BYTES = 40 * 1024 * 1024   # full-resolution originals (cracks need every pixel; 360 photos above all)
SOURCE = {'id': 'mapillary', 'label': 'Mapillary street photos (CC BY-SA 4.0), contributors credited in defects.json',
          'url': 'https://www.mapillary.com', 'license': 'CC BY-SA 4.0'}


def root():
    return detail.detail_root() / 'defects'


def chunk_path(cid):
    return root() / f'{detail.chunk_name(cid)}.json.gz'


def manifest():
    try:
        return json.loads((root() / 'defects.json').read_text(encoding='utf-8'))
    except (FileNotFoundError, ValueError):
        return None


def read(cid):
    try:
        return gzip.decompress(chunk_path(cid).read_bytes())
    except OSError:
        return None


# ---------------------------------------------------------------------------
# Small image filters (numpy only; the Windows install has no SciPy)

def _box(a, r, axis):
    """Mean over a window of 2r+1 along `axis`, edges extended (cumulative sums)."""
    pad = [(0, 0), (0, 0)]
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    if axis == 0:
        return ((c[2 * r + 1:2 * r + 1 + n] - c[:n]) / (2 * r + 1)).astype(np.float32)
    return ((c[:, 2 * r + 1:2 * r + 1 + n] - c[:, :n]) / (2 * r + 1)).astype(np.float32)


def blur(a, sigma):
    if sigma <= 0:
        return a
    if sigma >= 6:  # three box passes approximate a gaussian (variance 3 * ((2r+1)^2 - 1) / 12)
        r = max(1, int(round((math.sqrt(4 * sigma * sigma + 1) - 1) / 2)))
        for axis in (0, 1):
            for _ in range(3):
                a = _box(a, r, axis)
        return a
    r = max(1, int(math.ceil(3 * sigma)))
    k = np.exp(-.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    p = np.pad(a, ((r, r), (0, 0)), mode='edge')
    a = sum(k[i] * p[i:i + a.shape[0]] for i in range(2 * r + 1))
    p = np.pad(a, ((0, 0), (r, r)), mode='edge')
    return sum(k[i] * p[:, i:i + a.shape[1]] for i in range(2 * r + 1))


def masked_blur(a, valid, sigma):
    w = blur(valid.astype(np.float32), sigma)
    return blur(np.where(valid, a, 0).astype(np.float32), sigma) / np.maximum(w, 1e-6), w


def dilate(mask, r):
    out = mask.copy()
    p = np.pad(mask, r)
    n, m = mask.shape
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r and (dx or dy):
                out |= p[r + dy:r + dy + n, r + dx:r + dx + m]
    return out


def erode(mask, r):
    return ~dilate(~mask, r)


def normalise(g, valid, sigma=7.5):
    """Local contrast: (g - local mean) / local std; 0 outside `valid`.  Bright paint is clipped out of
    the mean and spread first, so the asphalt beside a lane line does not read as a dark valley."""
    m, w = masked_blur(g, valid, sigma)
    v, _ = masked_blur((g - m) ** 2, valid, sigma)
    plain = valid & (g < m + 1.5 * np.sqrt(v))      # leaves out paint and other bright marks
    m, w = masked_blur(g, plain, sigma)
    v, _ = masked_blur((g - m) ** 2, plain, sigma)
    n = (g - m) / np.sqrt(v + 1e-4)
    return np.where(plain & (w > .3), np.clip(n, -4, 4), 0).astype(np.float32)


# ---------------------------------------------------------------------------
# Cameras (Mapillary / OpenSfM conventions: x_cam = R * (X_enu - C), x right, y down, z forward)

def rodrigues(v):
    r = np.asarray(v, dtype=float)
    if r.shape != (3,) or not np.isfinite(r).all():
        raise ValueError('invalid camera rotation')
    a = float(np.linalg.norm(r))
    if a < 1e-12:
        return np.eye(3)
    x, y, z = r / a
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + math.sin(a) * k + (1 - math.cos(a)) * (k @ k)


def rotation_vector(m):
    """Inverse of rodrigues (tests build poses with it)."""
    m = np.asarray(m, float)
    a = math.acos(max(-1.0, min(1.0, (np.trace(m) - 1) / 2)))
    if a < 1e-12:
        return [0.0, 0.0, 0.0]
    v = np.array([m[2, 1] - m[1, 2], m[0, 2] - m[2, 0], m[1, 0] - m[0, 1]]) / (2 * math.sin(a))
    return list(v * a)


class Camera:
    def __init__(self, meta, width, height):
        kind = meta.get('camera_type') or 'perspective'
        self.kind = 'spherical' if kind in ('spherical', 'equirectangular') else kind
        if self.kind not in ('perspective', 'fisheye', 'spherical'):
            raise ValueError(f'unsupported camera type {kind}')
        if meta.get('exif_orientation') not in (None, 1):
            raise ValueError('rotated photo')
        self.R = rodrigues(meta['computed_rotation'])
        self.w, self.h = int(width), int(height)
        self.scale = max(self.w, self.h)
        if self.kind != 'spherical':
            p = [float(x) for x in (meta.get('camera_parameters') or [])]
            if len(p) < 1 or not .1 <= p[0] <= 4:
                raise ValueError('missing calibration')
            self.f, self.k1, self.k2 = (p + [0.0, 0.0])[:3]
            if abs(self.k1) > 2 or abs(self.k2) > 2:
                raise ValueError('unsupported distortion')

    def project(self, p):
        """p (..., 3) ENU metres relative to the camera -> pixel u, v and a validity mask."""
        c = p @ self.R.T
        x, y, z = c[..., 0], c[..., 1], c[..., 2]
        if self.kind == 'spherical':
            lon = np.arctan2(x, z)
            lat = np.arctan2(-y, np.hypot(x, z))
            xn, yn, ok = lon / (2 * np.pi), -lat / (2 * np.pi), np.ones(x.shape, bool)
        else:
            ok = z > .2
            zz = np.where(ok, z, 1.0)
            a, b = x / zz, y / zz
            if self.kind == 'perspective':
                r2 = a * a + b * b
                d = 1 + self.k1 * r2 + self.k2 * r2 * r2
                ok &= (r2 < 4) & (d > .2)
                xn, yn = self.f * d * a, self.f * d * b
            else:
                r = np.hypot(a, b)
                th = np.arctan(r)
                d = 1 + self.k1 * th ** 2 + self.k2 * th ** 4
                s = np.where(r > 1e-9, self.f * d * th / np.maximum(r, 1e-9), self.f)
                xn, yn = s * a, s * b
        u = xn * self.scale + (self.w - 1) / 2
        v = yn * self.scale + (self.h - 1) / 2
        ok = ok & (u >= 0) & (u <= self.w - 2) & (v >= 0) & (v <= self.h - 2)
        return u, v, ok


def bilinear(img, u, v):
    iu = np.clip(np.floor(u).astype(np.int64), 0, img.shape[1] - 2)
    iv = np.clip(np.floor(v).astype(np.int64), 0, img.shape[0] - 2)
    du, dv = u - iu, v - iv
    return (img[iv, iu] * (1 - du) * (1 - dv) + img[iv, iu + 1] * du * (1 - dv)
            + img[iv + 1, iu] * (1 - du) * dv + img[iv + 1, iu + 1] * du * dv)


def true_north(lon, lat):
    """Angle (rad) of true north measured clockwise from grid north at a point (UTM convergence)."""
    x0, y0 = store.project(lon, lat)
    x1, y1 = store.project(lon, lat + 1e-4)
    return math.atan2(x1 - x0, y1 - y0)


class View:
    """One photo with its pose in game metres."""

    CACHE = {}
    ORDER = []

    def __init__(self, meta, gray, x=None, y=None, north=None, static=None, mask=None):
        """`gray` is a 2-D array, or a callable returning one (photos are loaded only while needed).
        `mask`: Mapillary's segmentation of flat ground (any resolution); without it every pixel may be ground."""
        self.mask = mask
        self.path = None   # the colour JPEG on disk (shadow test), when there is one
        self.meta, self.id = meta, str(meta['id'])
        self.seq = str(meta.get('sequence') or self.id)
        self.time = float(meta.get('captured_at') or 0)
        self._gray = gray if callable(gray) else gray.astype(np.float32)
        w, h = (meta['width'], meta['height']) if callable(gray) else (gray.shape[1], gray.shape[0])
        self.cam = Camera(meta, w, h)
        if x is None:
            lon, lat = (meta.get('computed_geometry') or meta['geometry'])['coordinates'][:2]
            x, y = store.project(float(lon), float(lat))
            north = true_north(float(lon), float(lat))
        self.x, self.y, self.north = float(x), float(y), float(north or 0.0)
        self.static = static          # photo pixels that never change within the capture (hood, mount)
        self.far = FAR_PANO if self.cam.kind == 'spherical' else FAR

    @property
    def gray(self):
        if not callable(self._gray):
            return self._gray
        if self.id not in View.CACHE:
            View.CACHE[self.id] = np.asarray(self._gray())  # 8-bit: a 20 MP photo is 20 MB, not 80
            View.ORDER.append(self.id)
            while len(View.ORDER) > 4:
                View.CACHE.pop(View.ORDER.pop(0), None)
        return View.CACHE[self.id]

    def enu(self, x, y, z):
        dx, dy = x - self.x, y - self.y
        c, s = math.cos(self.north), math.sin(self.north)
        return np.stack([dx * c - dy * s, dx * s + dy * c, z], axis=-1)


class Ground:
    """County ground model (0.5 m) and street surfaces (0.25 m) around chunks, sampled in game metres."""

    def __init__(self, dem_for=None, paved_for=None, size=store.SIZE):
        self.dem_for = dem_for or relief.ground
        self.paved_for = paved_for or (lambda cid: relief.paved_mask(cid, pad=0.0))
        self.size, self.tiles = size, {}

    def _tile(self, cx, cy):
        key = (cx, cy)
        if key not in self.tiles:
            cid = f'{self.size}:{cx}:{cy}'
            try:
                dem = self.dem_for(cid)
            except Exception:  # noqa: BLE001 - an unsurveyed neighbour leaves its cells unobserved
                dem = None
            try:
                paved = self.paved_for(cid)
            except Exception:  # noqa: BLE001
                paved = None
            self.tiles[key] = (dem, paved)
        return self.tiles[key]

    def sample(self, x, y):
        """-> (z metres, NaN unknown; surface 0 none, 1 road-like, 2 walk-like)."""
        z = np.full(x.shape, np.nan)
        kind = np.zeros(x.shape, np.uint8)
        cx, cy = np.floor(x / self.size).astype(int), np.floor(y / self.size).astype(int)
        for a, b in set(zip(cx.ravel().tolist(), cy.ravel().tolist())):
            sel = (cx == a) & (cy == b)
            dem, paved = self._tile(a, b)
            lx, ly = x[sel] - a * self.size, y[sel] - b * self.size
            if dem is not None:
                n = dem.shape[0]
                c = self.size / n
                fx, fy = np.clip(lx / c - .5, 0, n - 1.001), np.clip(ly / c - .5, 0, n - 1.001)
                z[sel] = bilinear(dem, fx, fy)
            if paved is not None:
                n = paved.shape[0]
                c = self.size / n
                kind[sel] = paved[np.clip((ly / c).astype(int), 0, n - 1), np.clip((lx / c).astype(int), 0, n - 1)]
        return z, kind


# ---------------------------------------------------------------------------
# Mapillary's own segmentation of each photo: which pixels are road and sidewalk

GROUND_CLASSES = ('construction--flat--road', 'construction--flat--sidewalk', 'construction--flat--bike-lane',
                  'construction--flat--crosswalk-plain', 'construction--flat--parking', 'construction--flat--driveway',
                  'construction--flat--service-lane', 'construction--flat--curb-cut', 'construction--flat--pedestrian-area',
                  'construction--flat--road-shoulder', 'construction--flat--traffic-island')
MASK_SIZE = (640, 320)
PAINT = 128          # ground-mask value of paint and EDGE_CLASSES: no line is looked for on or next to them
# Kerbs (the game draws its own; the seam where asphalt meets a kerb is not a crack), covers and grates
# (their rims are dark rings) and rails.
EGO = 32             # ground-mask value of the capture car (never ground)
WALK = 200           # ground-mask value of sidewalk-like ground (255 is road-like)
WALK_CLASSES = {'construction--flat--sidewalk', 'construction--flat--pedestrian-area', 'construction--flat--curb-cut',
                'construction--flat--traffic-island'}
EDGE_CLASSES = {'construction--barrier--curb', 'object--manhole', 'object--catch-basin', 'object--water-valve',
                'construction--flat--rail-track'}
PAINT_CLEAR = 8      # cells (16 cm) around paint where no line is detected (the asphalt between bars)


def _varints(buf, i, end):
    out = []
    while i < end:
        v, shift = 0, 0
        while True:
            b = buf[i]
            i += 1
            v |= (b & 0x7f) << shift
            shift += 7
            if b < 0x80:
                break
        out.append(v)
    return out


def _fields(buf, i=0, end=None):
    """Minimal protobuf reader: yields (field number, wire type, value or (start, end))."""
    end = len(buf) if end is None else end
    while i < end:
        key, shift = 0, 0
        while True:
            b = buf[i]
            i += 1
            key |= (b & 0x7f) << shift
            shift += 7
            if b < 0x80:
                break
        num, wire = key >> 3, key & 7
        if wire == 0:
            v, shift = 0, 0
            while True:
                b = buf[i]
                i += 1
                v |= (b & 0x7f) << shift
                shift += 7
                if b < 0x80:
                    break
            yield num, wire, v
        elif wire == 2:
            n, shift = 0, 0
            while True:
                b = buf[i]
                i += 1
                n |= (b & 0x7f) << shift
                shift += 7
                if b < 0x80:
                    break
            yield num, wire, (i, i + n)
            i += n
        elif wire == 5:
            yield num, wire, buf[i:i + 4]
            i += 4
        elif wire == 1:
            yield num, wire, buf[i:i + 8]
            i += 8
        else:
            raise ValueError('unsupported protobuf wire type')


def mvt_rings(b64):
    """Rings of a Mapillary detection (base64 vector tile) in normalised image coordinates (0..1, y down)."""
    import base64
    buf = base64.b64decode(b64)
    rings = []
    for num, wire, val in _fields(buf):
        if num != 3 or wire != 2:
            continue
        extent, feats = 4096, []
        for n2, w2, v2 in _fields(buf, *val):
            if n2 == 5 and w2 == 0:
                extent = v2
            elif n2 == 2 and w2 == 2:
                for n3, w3, v3 in _fields(buf, *v2):
                    if n3 == 4 and w3 == 2:
                        feats.append(_varints(buf, *v3))
        for geom in feats:
            x = y = 0
            k, ring = 0, []
            while k < len(geom):
                cmd, count = geom[k] & 7, geom[k] >> 3
                k += 1
                if cmd == 1:
                    if ring:
                        rings.append(ring)
                    ring = []
                if cmd in (1, 2):
                    for _ in range(count):
                        dx, dy = geom[k], geom[k + 1]
                        k += 2
                        x += (dx >> 1) ^ -(dx & 1)
                        y += (dy >> 1) ^ -(dy & 1)
                        ring.append((x / extent, y / extent))
                elif cmd == 7:
                    if ring:
                        rings.append(ring)
                    ring = []
            if ring:
                rings.append(ring)
    return rings


def ground_mask(detections, size=MASK_SIZE):
    """Pixels Mapillary's segmentation calls road, sidewalk and other flat ground (holes cut out)."""
    from PIL import Image, ImageDraw
    img = Image.new('L', size, 0)
    d = ImageDraw.Draw(img)
    ego = [det for det in detections if det.get('value') == 'void--ego-vehicle']
    for det in [det for det in detections if det.get('value') != 'void--ego-vehicle'] + ego:  # the capture car last, on top
        value = det.get('value') or ''
        paint = value.startswith('marking--') or value in EDGE_CLASSES
        if not (value in GROUND_CLASSES or paint or value == 'void--ego-vehicle') or not det.get('geometry'):
            continue
        fill = EGO if value == 'void--ego-vehicle' else PAINT if paint else WALK if value in WALK_CLASSES else 255
        for ring in mvt_rings(det['geometry']):
            if len(ring) < 3:
                continue
            area = sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]))
            d.polygon([(x * size[0], y * size[1]) for x, y in ring], fill=fill if area > 0 else 0)
    m = np.asarray(img)
    ground = (m == 255) | (m == WALK) | (m == PAINT)
    return np.where(erode(ground, 1), m, np.where(m == EGO, EGO, 0)).astype(np.uint8)


def vehicle_mask(paths, size=MASK_SIZE, change=1.0, win=16, smooth=31, margin=4, reach=30):
    """Pixels the capture vehicle covers in every photo of a capture, found from the photos themselves.

    The camera is rigidly mounted, so the car (roof, rails, hood, stickers) sits in the same pixels in every
    photo: its fine detail hardly changes from photo to photo, while the street's does (the pavement moves
    under the camera).  Each column is followed up from the bottom of the image while most of the 16 rows above
    are unchanging or a fixed edge (a rail); the car's outline is then smoothed across columns and widened.
    A hand-held or walking capture has changing ground at the bottom, and nothing is masked."""
    from PIL import Image
    if len(paths) < 6:
        return None
    W, H = size
    hp, grays = [], []
    for path in paths:
        try:
            with Image.open(path) as im:
                im.draft('L', (W * 2, H * 2))
                g = np.asarray(im.convert('L').resize((W, H), Image.BILINEAR), np.float32)
        except OSError:
            continue
        hp.append(g - blur(g, 2.0))
        grays.append(g)
    if len(hp) < 6:
        return None
    hp = np.array(hp)
    chg = blur(np.median(np.abs(np.diff(hp, axis=0)), 0), 2.0)
    gy, gx = np.gradient(blur(np.median(np.array(grays), 0), 1.0))  # the median photo keeps only fixed edges
    edge = np.hypot(gx, gy)
    strong = edge > max(np.percentile(edge[H // 2:], 90), 12.0)  # rails ~20, street ~8 (grey levels per px)
    low = ((chg < change) | dilate(strong, 2)).astype(np.float32)
    top = np.full(W, H)
    for x in range(W):
        y = H - 1 - H // 25
        while y > H // 2 + win and low[y - win:y, x].mean() >= .6:
            y -= 1
        # A shiny roof's edge mirrors the moving street; the car's silhouette is the fixed edge just above.
        above = np.nonzero(strong[max(y - reach, H // 2):y, x])[0]
        top[x] = max(y - reach, H // 2) + above.min() if len(above) else y
    if np.median(top) >= H - 1 - H // 25:
        return None  # the bottom of the photos changes: no vehicle in view
    idx = (np.arange(W)[:, None] + np.arange(-(smooth // 2), smooth // 2 + 1)[None]) % W
    top = np.median(top[idx], 1).astype(int) - margin
    return np.arange(H)[:, None] >= top[None, :]


def ego_mask(masks, share=.15, grow=4):
    """Pixels where the capture car is, in every photo of a capture: the camera is rigidly mounted, so the car
    sits in the same pixels throughout.  Mapillary's segmentation finds it in most photos but calls its shiny
    roof 'road' in others (it mirrors the street)."""
    masks = [m for m in masks if m is not None]
    if not masks or len({m.shape for m in masks}) != 1:
        return None
    frac = np.mean([m == EGO for m in masks], axis=0)
    return dilate(frac >= share, grow)


# ---------------------------------------------------------------------------
# Ground images

class Patch:
    """Ground image on the global 2 cm lattice: cell (i, j) covers x in [(ix0+j)*CELL, ...), rows south to north."""

    def __init__(self, ix0, iy0, gray, valid, surface, dist):
        self.ix0, self.iy0, self.gray, self.valid, self.surface, self.dist = ix0, iy0, gray, valid, surface, dist
        self.ox = self.oy = 0  # registration offset in cells
        self.paint = None

    @property
    def shape(self):
        return self.gray.shape


def ground_patch(view, ground, h, far=None, near=NEAR):
    far = far or view.far
    # Coarse pass (25 cm): where the photo sees the ground finely enough.
    step = .25
    g = np.arange(-far, far + step / 2, step)
    cxs, cys = np.meshgrid(view.x + g, view.y + g)
    zc, _ = ground.sample(np.array([view.x]), np.array([view.y]))
    if not np.isfinite(zc[0]):
        return None
    eye = float(zc[0]) + h
    z, _ = ground.sample(cxs, cys)
    d = np.hypot(cxs - view.x, cys - view.y)
    zz = np.where(np.isfinite(z), z, zc[0]) - eye
    u, v, ok = view.cam.project(view.enu(cxs, cys, zz))
    e = .05
    u1, v1, ok1 = view.cam.project(view.enu(cxs + e, cys, zz))
    u2, v2, ok2 = view.cam.project(view.enu(cxs, cys + e, zz))
    # Pixels per metre along the worst ground direction = smallest singular value of the Jacobian.
    a, b, c, dd = (u1 - u) / e, (u2 - u) / e, (v1 - v) / e, (v2 - v) / e
    s1 = a * a + b * b + c * c + dd * dd
    s2 = np.sqrt(np.maximum(s1 * s1 - 4 * (a * dd - b * c) ** 2, 0))
    smin = np.sqrt(np.maximum((s1 - s2) / 2, 0))
    coarse = ok & ok1 & ok2 & np.isfinite(z) & (d >= near) & (d <= far) & (smin >= 1 / GSD)
    if not coarse.any():
        return None
    rows, cols = np.nonzero(coarse)
    x0, x1 = view.x + g[cols.min()] - step, view.x + g[cols.max()] + step
    y0, y1 = view.y + g[rows.min()] - step, view.y + g[rows.max()] + step
    ix0, iy0 = int(math.floor(x0 / CELL)), int(math.floor(y0 / CELL))
    nx, ny = int(math.ceil(x1 / CELL)) - ix0, int(math.ceil(y1 / CELL)) - iy0
    fx = (ix0 + np.arange(nx) + .5) * CELL
    fy = (iy0 + np.arange(ny) + .5) * CELL
    X, Y = np.meshgrid(fx, fy)
    z, surface = ground.sample(X, Y)
    dist = np.hypot(X - view.x, Y - view.y)
    u, v, ok = view.cam.project(view.enu(X, Y, np.where(np.isfinite(z), z, zc[0]) - eye))
    cr = np.clip(((Y - view.y + far) / step + .5).astype(int), 0, len(g) - 1)
    cc = np.clip(((X - view.x + far) / step + .5).astype(int), 0, len(g) - 1)
    valid = ok & coarse[cr, cc] & np.isfinite(z) & (surface > 0) & (dist >= near) & (dist <= far)
    paint = np.zeros(valid.shape, bool)
    if view.mask is not None:
        mh, mw = view.mask.shape
        mv = view.mask[np.clip((v * mh / view.cam.h).astype(int), 0, mh - 1), np.clip((u * mw / view.cam.w).astype(int), 0, mw - 1)]
        valid &= (mv == 255) | (mv == WALK) | (mv == PAINT)
        paint = mv == PAINT
        surface = np.where(mv == WALK, 2, np.where(mv == 255, 1, surface)).astype(np.uint8)  # the photo's own say
    if view.static is not None:
        sh, sw = view.static.shape
        su = np.clip((u * sw / view.cam.w).astype(int), 0, sw - 1)
        sv = np.clip((v * sh / view.cam.h).astype(int), 0, sh - 1)
        valid &= ~view.static[sv, su]
    if valid.sum() < 2000:
        return None
    gray = np.where(valid, bilinear(view.gray, np.where(ok, u, 0), np.where(ok, v, 0)), 0).astype(np.float32)
    p = Patch(ix0, iy0, gray, valid, surface, dist.astype(np.float32))
    p.paint = paint & valid
    return p


def static_mask(grays, size=(64, 48)):
    """Photo regions that stay the same through a capture: the car's hood, mounts, watermarks."""
    if len(grays) < 6:
        return None
    from PIL import Image
    small = np.stack([np.asarray(Image.fromarray(np.asarray(g).astype(np.uint8)).resize(size, Image.BILINEAR), np.float32)
                      for g in grays])
    sd = small.std(0)
    return sd < .25 * np.median(sd)


# ---------------------------------------------------------------------------
# Registration

def _overlap(a, ax, ay, b, bx, by):
    """Index windows of two lattice arrays at the given cell origins (rows y, cols x)."""
    x0, y0 = max(ax, bx), max(ay, by)
    x1, y1 = min(ax + a.shape[1], bx + b.shape[1]), min(ay + a.shape[0], by + b.shape[0])
    if x1 <= x0 or y1 <= y0:
        return None
    return ((slice(y0 - ay, y1 - ay), slice(x0 - ax, x1 - ax)), (slice(y0 - by, y1 - by), slice(x0 - bx, x1 - bx)))


def _ncc(a, va, b, vb):
    w = va & vb
    n = int(w.sum())
    if n < 50:
        return -1.0, n
    x, y = a[w], b[w]
    x = x - x.mean()
    y = y - y.mean()
    d = math.sqrt(float((x * x).sum()) * float((y * y).sum()))
    return (float((x * y).sum()) / d if d > 0 else -1.0), n


def _down(a, valid, k):
    n, m = a.shape[0] // k, a.shape[1] // k
    if n == 0 or m == 0:
        return np.zeros((0, 0), np.float32), np.zeros((0, 0), bool)
    w = valid[:n * k, :m * k].reshape(n, k, m, k).mean((1, 3))
    s = np.where(valid, a, 0)[:n * k, :m * k].reshape(n, k, m, k).mean((1, 3))
    return np.where(w > .5, s / np.maximum(w, 1e-6), 0).astype(np.float32), w > .5


def _search(a, va, ax, ay, b, vb, bx, by, rng, centre=(0, 0), subcell=False):
    best, scores = (-2.0, 0, 0, 0), {}
    for dy in range(centre[1] - rng, centre[1] + rng + 1):
        for dx in range(centre[0] - rng, centre[0] + rng + 1):
            o = _overlap(a, ax, ay, b, bx + dx, by + dy)
            if not o:
                continue
            (sa, sb) = o
            s, n = _ncc(a[sa], va[sa], b[sb], vb[sb])
            scores[dx, dy] = s
            if s > best[0]:
                best = (s, dx, dy, n)
    if subcell:  # parabola through the peak and its neighbours, per axis
        s, dx, dy, n = best
        fx, fy = float(dx), float(dy)
        for axis in (0, 1):
            lo = scores.get((dx - 1, dy) if axis == 0 else (dx, dy - 1))
            hi = scores.get((dx + 1, dy) if axis == 0 else (dx, dy + 1))
            if lo is not None and hi is not None and lo + hi - 2 * s < 0:
                d = .5 * (lo - hi) / (lo + hi - 2 * s)
                if axis == 0:
                    fx += max(-.5, min(.5, d))
                else:
                    fy += max(-.5, min(.5, d))
        best = (s, fx, fy, n)
    return best


def texture(p):
    """What registration matches: the asphalt's own grain and markings, contrast-normalised."""
    return normalise(blur(p.gray, .7), p.valid & (p.dist > 3.0), sigma=10)


def landmarks(p, k=None):
    """What captures are registered to each other with (months or years apart): lane paint, manhole covers,
    patch and kerb edges, at 16 cm.  Brightness against its 1 m surroundings, paint kept, block-averaged
    (fine asphalt grain changes with light and wear and is averaged away)."""
    k = k or MOSAIC
    g = np.asarray(p.gray, np.float32)
    m, w = masked_blur(g, p.valid, 50)
    v, _ = masked_blur((g - m) ** 2, p.valid, 50)
    L = np.where(p.valid & (w > .3), np.clip((g - m) / np.sqrt(v + 1.0), -3, 3), 0).astype(np.float32)
    n = blur(L, k / 2)
    wt = blur(p.valid.astype(np.float32), k / 2)
    return np.where(wt > .5, n / np.maximum(wt, 1e-3), 0).astype(np.float32), wt > .5


def register(a, b, search=SEARCH, ta=None, tb=None):
    """Shift (cells) to add to patch b's position so that it matches patch a: (dx, dy, score, overlap m2)."""
    ta = texture(a) if ta is None else ta
    tb = texture(b) if tb is None else tb
    va, vb = a.valid & (a.dist > 3.0), b.valid & (b.dist > 3.0)
    k = 4
    ca, cva = _down(ta, va, k)
    cb, cvb = _down(tb, vb, k)
    ax, ay = (a.ix0 + a.ox) // k, (a.iy0 + a.oy) // k
    bx, by = (b.ix0 + b.ox) // k, (b.iy0 + b.oy) // k
    rng = int(math.ceil(search / (CELL * k)))
    s, dx, dy, n = _search(ca, cva, ax, ay, cb, cvb, bx, by, rng)
    if s < .1:
        return 0, 0, s, 0.0
    # The coarse grid origin rounding is re-absorbed by the fine search around it.
    rx = (a.ix0 + a.ox) - ax * k - ((b.ix0 + b.ox) - bx * k)
    ry = (a.iy0 + a.oy) - ay * k - ((b.iy0 + b.oy) - by * k)
    s, fx, fy, n = _search(ta, va, a.ix0 + a.ox, a.iy0 + a.oy, tb, vb, b.ix0 + b.ox, b.iy0 + b.oy, k,
                           centre=(dx * k + rx, dy * k + ry), subcell=True)
    return fx, fy, s, n * CELL * CELL


# ---------------------------------------------------------------------------
# Detection

def crack_map(p):
    """Thin dark valleys in a ground image -> (mask, width in cells).

    Per scale: Hessian valley strength where both sides are brighter, then averaged along the
    valley's own direction over ~25 cm, so asphalt grain (short, random) falls away and lines stay.
    """
    n = normalise(p.gray, p.valid)
    best = np.zeros(n.shape, np.float32)
    width = np.zeros(n.shape, np.float32)
    rows, cols = np.indices(n.shape)
    H, W = n.shape
    for s in SCALES:
        L = blur(n, s)
        Lyy, Lyx = np.gradient(np.gradient(L, axis=0), axis=(0, 1))
        Lxx = np.gradient(np.gradient(L, axis=1), axis=1)
        tr, det = Lxx + Lyy, Lxx * Lyy - Lyx * Lyx
        root_ = np.sqrt(np.maximum(tr * tr / 4 - det, 0))
        l1, l2 = tr / 2 + root_, tr / 2 - root_
        r = s * s * (l1 - np.abs(l2))
        th = .5 * np.arctan2(2 * Lyx, Lxx - Lyy)       # across the valley
        cy, cx = np.sin(th), np.cos(th)
        k = 2 * s + 1
        oy, ox = np.rint(cy * k).astype(int), np.rint(cx * k).astype(int)
        side = np.minimum(L[np.clip(rows + oy, 0, H - 1), np.clip(cols + ox, 0, W - 1)],
                          L[np.clip(rows - oy, 0, H - 1), np.clip(cols - ox, 0, W - 1)]) - L
        r = np.where((l1 > 0) & (side > SIDE), np.minimum(r, side), 0).astype(np.float32)
        acc = r.copy()
        for t in (2, 4, 6, 8, 10, 12):                  # along the valley: (-sin, cos) of the across direction
            ty, tx = np.rint(cx * t).astype(int), np.rint(-cy * t).astype(int)
            acc += r[np.clip(rows + ty, 0, H - 1), np.clip(cols + tx, 0, W - 1)]
            acc += r[np.clip(rows - ty, 0, H - 1), np.clip(cols - tx, 0, W - 1)]
        acc /= 13
        up = acc > best
        best = np.where(up, acc, best)
        width = np.where(up, 2.0 * s, width)
    mask = (best > RIDGE) & erode(p.valid, 6)   # away from mask edges (cars, kerbs, photo borders)
    if p.paint is not None and p.paint.any():
        mask &= ~dilate(p.paint, PAINT_CLEAR)
    p.norm = n
    return mask, width


# ---------------------------------------------------------------------------
# Vectorising

def thin(mask):
    """Zhang-Suen thinning to one-cell-wide centrelines (on the occupied box only)."""
    if not mask.any():
        return mask.copy()
    rows, cols = np.nonzero(mask)
    r0, r1, c0, c1 = rows.min(), rows.max() + 1, cols.min(), cols.max() + 1
    out = np.zeros_like(mask, dtype=bool)
    out[r0:r1, c0:c1] = _thin(mask[r0:r1, c0:c1])
    return out


def _thin(mask):
    m = np.pad(mask.astype(np.uint8), 1)
    while True:
        changed = False
        for step in (0, 1):
            p2, p3, p4 = m[:-2, 1:-1], m[:-2, 2:], m[1:-1, 2:]
            p5, p6, p7 = m[2:, 2:], m[2:, 1:-1], m[2:, :-2]
            p8, p9 = m[1:-1, :-2], m[:-2, :-2]
            nb = [p2, p3, p4, p5, p6, p7, p8, p9]
            b = sum(x.astype(int) for x in nb)
            a = sum(((nb[i] == 0) & (nb[(i + 1) % 8] == 1)).astype(int) for i in range(8))
            c = m[1:-1, 1:-1] == 1
            if step == 0:
                kill = c & (b >= 2) & (b <= 6) & (a == 1) & (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                kill = c & (b >= 2) & (b <= 6) & (a == 1) & (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            if kill.any():
                m[1:-1, 1:-1][kill] = 0
                changed = True
        if not changed:
            return m[1:-1, 1:-1].astype(bool)


def trace(skel, min_cells=6):
    """Centreline pixels -> polylines (lists of (row, col)).

    Each connected piece gives its longest path (the crack), then whatever long branches remain;
    the short spurs thinning leaves on a ragged band are dropped instead of cutting the line up.
    """
    from collections import deque
    pts = set(zip(*(a.tolist() for a in np.nonzero(skel))))
    nb = lambda q: [(q[0] + a, q[1] + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if (a or b) and (q[0] + a, q[1] + b) in pts]  # noqa: E731

    def farthest(start, allowed):
        prev, todo, last = {start: None}, deque([start]), start
        while todo:
            q = todo.popleft()
            last = q
            for r in nb(q):
                if r in allowed and r not in prev:
                    prev[r] = q
                    todo.append(r)
        return last, prev

    lines, seen = [], set()
    for start in list(pts):
        if start in seen:
            continue
        comp = set(farthest(start, pts)[1])
        seen |= comp
        while len(comp) >= min_cells:
            a, _ = farthest(next(iter(comp)), comp)
            b, prev = farthest(a, comp)
            path, q = [], b
            while q is not None:
                path.append(q)
                q = prev[q]
            if len(path) < min_cells:
                break
            lines.append(path)
            near = set(path)
            for q in path:
                near.update(nb(q))
            comp -= near
            # what remains splits into separate branches; trace each on its own
            rest, comp = comp, set()
            while rest:
                piece = set(farthest(next(iter(rest)), rest)[1])
                rest -= piece
                if len(piece) >= min_cells:
                    lines.extend(trace_piece(piece, farthest, min_cells))
    return lines


def trace_piece(comp, farthest, min_cells):
    out = []
    while len(comp) >= min_cells:
        a, _ = farthest(next(iter(comp)), comp)
        b, prev = farthest(a, comp)
        path, q = [], b
        while q is not None:
            path.append(q)
            q = prev[q]
        if len(path) < min_cells:
            break
        out.append(path)
        comp = comp - set(path)
        comp = {q for q in comp if not any((q[0] + a, q[1] + b) in set(path) for a in (-1, 0, 1) for b in (-1, 0, 1))}
    return out


def simplify(pts, tol):
    """Ramer-Douglas-Peucker on an (n, 2) array."""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    d = b - a
    L = math.hypot(*d)
    if L < 1e-9:
        dist = np.hypot(*(pts - a).T)
    else:
        dist = np.abs(d[0] * (pts[:, 1] - a[1]) - d[1] * (pts[:, 0] - a[0])) / L
    i = int(np.argmax(dist))
    if dist[i] <= tol:
        return np.array([a, b])
    return np.vstack([simplify(pts[:i + 1], tol)[:-1], simplify(pts[i:], tol)])


def length(p):
    return float(np.hypot(*np.diff(p, axis=0).T).sum()) if len(p) > 1 else 0.0


def vectorise(confirmed, width, contrast, surface, ix0, iy0):
    """Confirmed cells -> polylines in game metres with width (m), contrast and surface kind."""
    out = []
    for line in trace(thin(confirmed)):
        rc = np.array(line)
        xy = np.stack([(ix0 + rc[:, 1] + .5) * CELL, (iy0 + rc[:, 0] + .5) * CELL], axis=1)
        L = length(xy)
        if L < MIN_LEN:
            continue
        w = float(np.median(width[rc[:, 0], rc[:, 1]])) * CELL
        k = np.bincount(surface[rc[:, 0], rc[:, 1]].astype(int), minlength=3)
        out.append({'xy': simplify(xy, .015), 'len': L, 'w': w,
                    'c': float(np.median(contrast[rc[:, 0], rc[:, 1]])),
                    'walk': bool(k[2] > k[1]), 'straight': float(math.hypot(*(xy[-1] - xy[0])) / L)})
    return out


def along_travel(xy, cams, angle=ALONG):
    """True when most of the line runs within `angle` degrees of the camera's travel near it.

    Such a line slides along itself from photo to photo, so parallax cannot tell whether it lies on the
    ground or on the capture car (roof rails, reflections in a shiny roof): one capture cannot confirm it."""
    if len(cams) < 2 or len(xy) < 2:
        return False
    cos = math.cos(math.radians(angle))
    seg = np.diff(xy, axis=0)
    L = np.hypot(*seg.T)
    mids = (xy[:-1] + xy[1:]) / 2
    k = np.argmin(np.hypot(cams[None, :, 0] - mids[:, None, 0], cams[None, :, 1] - mids[:, None, 1]), axis=1)
    t = cams[np.minimum(k + 1, len(cams) - 1)] - cams[np.maximum(k - 1, 0)]
    t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]
    c = np.abs((seg * t).sum(1)) / np.maximum(L, 1e-9)
    return bool(L[c >= cos].sum() >= .7 * L.sum())


def classify(line):
    if line['straight'] > .97 and line['len'] >= .4 and line['walk']:
        return 'joint'
    if line['w'] >= .025 and line['c'] >= 1.6:
        return 'seal'
    return 'crack'


# ---------------------------------------------------------------------------
# One capture (Mapillary sequence) through a chunk

def chain(views, spacing=SPACING):
    """Photos of one capture in time order, at least `spacing` apart."""
    out = []
    for v in sorted(views, key=lambda v: v.time):
        if not out or math.hypot(v.x - out[-1].x, v.y - out[-1].y) >= spacing:
            out.append(v)
    return out


def solve_offsets(n, pairs, prior=.05):
    """Least squares o[i+1] - o[i] = t (reliable pairs) with a weak pull of every o towards 0."""
    if n == 0:
        return np.zeros((0, 2))
    rows, rhs = [], []
    for i, j, t, w in pairs:
        r = np.zeros(n)
        r[j], r[i] = w, -w
        rows.append(r)
        rhs.append(np.array(t, float) * w)
    for i in range(n):
        r = np.zeros(n)
        r[i] = prior
        rows.append(r)
        rhs.append(np.zeros(2))
    sol, *_ = np.linalg.lstsq(np.array(rows), np.array(rhs), rcond=None)
    return sol


WINDOW = 12            # photos accumulated together (a ground cell is seen by at most ~10 consecutive photos)
MOSAIC = 8             # cells: coarse mosaic for registering captures to each other (16 cm)


class Patches:
    """Ground images of a capture, computed on demand and kept for a few photos only."""

    def __init__(self, views, ground, h):
        self.views, self.ground, self.h, self.cache = views, ground, h, {}

    def __getitem__(self, i):
        if i not in self.cache:
            p = ground_patch(self.views[i], self.ground, self.h)
            self.cache[i] = (p, texture(p) if p is not None else None)
            for k in [k for k in self.cache if k < i - 3 or k > i + WINDOW + 2]:
                del self.cache[k]
        return self.cache[i]


def fit_scale(pairs):
    """Least squares s in t = -(1 - s) D (plus per-pair GPS noise), dropping pairs far off the fit.

    With a wrong height every ground image is scaled about its own camera by s = h_assumed / h_true,
    so two photos D apart disagree by (s - 1) D.  Pairs further apart weigh more (noise does not grow).
    """
    t = np.array([p[0] for p in pairs], float)
    D = np.array([p[1] for p in pairs], float)
    keep = np.ones(len(pairs), bool)
    s = 1.0
    for _ in range(3):
        if keep.sum() < 3:
            return None
        s = 1 + float((t[keep] * D[keep]).sum()) / float((D[keep] * D[keep]).sum())
        res = np.hypot(*(t + (1 - s) * D).T)
        mad = float(np.median(res[keep])) + 1e-3
        keep = res <= 3 * mad
    return s


def measure_height(views, ground, log=lambda *a: None):
    ps, pairs = Patches(views, ground, H0), []
    step = max(1, (len(views) - 1) // 24)  # up to ~24 photos spread through the capture
    for i in range(0, len(views) - 1, step):
        a, ta = ps[i]
        for j in (i + 1, i + 2):
            if j >= len(views) or a is None:
                continue
            D = np.array([views[j].x - views[i].x, views[j].y - views[i].y])
            b, tb = ps[j]
            if b is None or not 1.0 <= np.hypot(*D) <= 9:
                continue
            dx, dy, score, area = register(a, b, ta=ta, tb=tb)
            if score > .25 and area > 1:
                pairs.append(((dx * CELL, dy * CELL), D))
    scale = fit_scale(pairs) if len(pairs) >= 3 else None
    if scale is None:
        return H0, None
    return float(np.clip(H0 / scale, *H_RANGE)), scale


def separated_support(indices, cameras, baseline=BASELINE):
    """A line needs at least two different camera locations, not repeated frames."""
    return {a for a in indices for b in indices if math.hypot(*(cameras[a] - cameras[b])) >= baseline}


def run_capture(views, ground, h=None, log=lambda *a: None, strict_evidence=False):
    """Ground images, height, registration, detection and confirmation for one capture.

    Returns a dict with confirmed lines (game metres), the observed area as 25 cm cell keys,
    the capture's coarse texture mosaic for registering other captures, and diagnostics.
    """
    views = chain(views)
    if len(views) < 2:
        return None
    measured = h is None
    h = h or H0
    scale = None
    if measured:
        h, scale = measure_height(views, ground, log)
    ps = Patches(views, ground, h)
    pairs = []
    for i in range(len(views) - 1):
        a, ta = ps[i]
        for j in (i + 1, i + 2):
            if j >= len(views) or a is None:
                continue
            b, tb = ps[j]
            if b is None:
                continue
            dx, dy, score, area = register(a, b, ta=ta, tb=tb)
            if score > .25 and area > 2:
                pairs.append((i, j, (dx, dy), min(1.0, score * 2)))
    if strict_evidence and (scale is None or len(pairs) < 2):
        log(f'capture {views[0].seq}: uncalibrated or insufficient registered pairs; not used as negative evidence')
        return None
    off = np.rint(solve_offsets(len(views), pairs)).astype(int)
    cam = np.array([[v.x, v.y] for v in views])
    # Capture-wide coarse mosaic (for registering other captures) and observed 25 cm cells.
    k = MOSAIC
    pad = max(v.far for v in views) + 1
    MX0, MY0 = int(math.floor((cam[:, 0].min() - pad) / (CELL * k))), int(math.floor((cam[:, 1].min() - pad) / (CELL * k)))
    mshape = (int(math.ceil((cam[:, 1].max() + pad) / (CELL * k))) - MY0, int(math.ceil((cam[:, 0].max() + pad) / (CELL * k))) - MX0)
    mos, mosw = np.zeros(mshape, np.float32), np.zeros(mshape, np.float32)
    observed, found = set(), []
    for s0 in range(0, max(1, len(views) - WINDOW // 2), WINDOW // 2):
        idx = [i for i in range(s0, min(len(views), s0 + WINDOW)) if ps[i][0] is not None]
        if len(idx) < 2:
            continue
        items = []
        for i in idx:
            p, t = ps[i]
            p.ox, p.oy = int(off[i][0]), int(off[i][1])
            items.append((i, p, t))
        X0 = min(p.ix0 + p.ox for _, p, _ in items)
        Y0 = min(p.iy0 + p.oy for _, p, _ in items)
        shape = (max(p.iy0 + p.oy + p.shape[0] for _, p, _ in items) - Y0,
                 max(p.ix0 + p.ox + p.shape[1] for _, p, _ in items) - X0)
        det, obs = np.zeros(shape, np.uint8), np.zeros(shape, np.uint8)
        first, last = np.full(shape, -1, np.int16), np.full(shape, -1, np.int16)
        wsum, csum = np.zeros(shape, np.float32), np.zeros(shape, np.float32)
        surf = np.zeros(shape, np.uint8)
        for i, p, t in items:
            m, w = crack_map(p)
            n = p.norm
            md = dilate(m, 2)
            cnt = np.maximum(blur(m.astype(np.float32), 1.0), 1e-3)
            wd = np.where(md, blur(np.where(m, w, 0), 1.0) / cnt, 0)
            cd = np.where(md, -blur(np.where(m, n, 0), 1.0) / cnt, 0)
            o = erode(p.valid, 3)
            sl = (slice(p.iy0 + p.oy - Y0, p.iy0 + p.oy - Y0 + p.shape[0]), slice(p.ix0 + p.ox - X0, p.ix0 + p.ox - X0 + p.shape[1]))
            det[sl] += md
            obs[sl] += o
            first[sl] = np.where(md & (first[sl] < 0), i, first[sl])
            last[sl] = np.where(md, i, last[sl])
            wsum[sl] += wd
            csum[sl] += cd
            surf[sl] = np.maximum(surf[sl], np.where(p.valid, p.surface, 0))
            if i < s0 + WINDOW // 2 or s0 + WINDOW >= len(views):  # each photo enters the mosaic once
                lm, lv = landmarks(p, k)
                yy, xx = np.nonzero(lv[k // 2::k, k // 2::k])
                gx = (p.ix0 + p.ox + k // 2 + xx * k) // k - MX0
                gy = (p.iy0 + p.oy + k // 2 + yy * k) // k - MY0
                ok = (gx >= 0) & (gx < mshape[1]) & (gy >= 0) & (gy < mshape[0])
                np.add.at(mos, (gy[ok], gx[ok]), lm[k // 2::k, k // 2::k][yy, xx][ok])
                np.add.at(mosw, (gy[ok], gx[ok]), 1)
                q = int(.25 / CELL)
                rr, cc = np.nonzero(o[::q, ::q])
                observed |= {(int((p.ix0 + p.ox + c * q) * CELL // .25), int((p.iy0 + p.oy + r * q) * CELL // .25))
                             for r, c in zip(rr.tolist(), cc.tolist())}
        cand = (det >= MIN_VIEWS) & (det >= AGREE * np.maximum(obs, 1)) & (first >= 0)
        rr, cc = np.nonzero(cand)
        base = np.hypot(*(cam[last[rr, cc]] - cam[first[rr, cc]]).T)
        ok = base >= BASELINE
        rr, cc = rr[ok], cc[ok]
        d = np.maximum(det[rr, cc], 1)
        found.append(np.stack([X0 + cc, Y0 + rr, wsum[rr, cc] / d * 20, csum[rr, cc] / d * 40, surf[rr, cc]], 1))
    lines = lines_from_cells(np.concatenate(found) if found else np.zeros((0, 5)))
    for ln in lines:
        ln['along'] = along_travel(ln['xy'], cam)
    pattern = paver_pattern(lines, observed)
    lines = [ln for ln in lines if (int(ln['xy'][:, 0].mean()), int(ln['xy'][:, 1].mean())) not in pattern]
    evidence = {} if strict_evidence else None
    shadows, faint = colour_check(lines, views, [(float(o[0]) * CELL, float(o[1]) * CELL) for o in off], ground, h, evidence) if lines else (set(), set())
    if strict_evidence:
        # Published derived features need full-resolution colour confirmation
        # in separated views with calibrated camera height and registration.
        for i, ln in enumerate(lines):
            ids = evidence.get(i, [])
            support = separated_support(ids,cam)
            if len(support) < 2 or scale is None or len(pairs) < 2:
                faint.add(i)
            else:
                ln['img'] = [views[j].id for j in sorted(support)]
    lines = [ln for i, ln in enumerate(lines) if i not in shadows | faint]
    when = time.strftime('%Y-%m', time.gmtime(min(v.time for v in views) / 1000)) if views[0].time else ''
    log(f'capture {views[0].seq}: {len(views)} photos, camera height {h:.2f} m ({"measured" if scale else "assumed"}), '
        f'{len(pairs)} registered pairs, {len(lines)} lines ({len(shadows)} shadows and {len(faint)} too faint at full size left out)')
    return {'seq': views[0].seq, 'date': when, 'time': max(v.time for v in views), 'lines': lines,
            'observed': observed, 'pattern': pattern, 'height': h, 'height_measured': scale is not None,
            'mosaic': (np.where(mosw > 0, mos / np.maximum(mosw, 1), 0).astype(np.float32), mosw > 0, MX0, MY0),
            'photos': [v.id for v in views],
            'offsets': {v.id: (float(off[i][0]) * CELL, float(off[i][1]) * CELL) for i, v in enumerate(views)},
            'creators': sorted({(v.meta.get('creator') or {}).get('username', '') for v in views} - {''})}


def lines_from_cells(cells, tile=2048, margin=24):
    """Confirmed 2 cm cells (gx, gy, width*20, contrast*40, surface) -> polylines, traced tile by tile."""
    if not len(cells):
        return []
    key = cells[:, 0].astype(np.int64) * 4_000_003 + cells[:, 1].astype(np.int64)
    order = np.argsort(key)
    cells = cells[order]
    _, first = np.unique(key[order], return_index=True)
    cells = cells[first]
    gx, gy = cells[:, 0].astype(np.int64), cells[:, 1].astype(np.int64)
    out = []
    for tx in range(int(gx.min()) // tile, int(gx.max()) // tile + 1):
        for ty in range(int(gy.min()) // tile, int(gy.max()) // tile + 1):
            x0, y0 = tx * tile - margin, ty * tile - margin
            sel = (gx >= x0) & (gx < x0 + tile + 2 * margin) & (gy >= y0) & (gy < y0 + tile + 2 * margin)
            if not sel.any():
                continue
            n = tile + 2 * margin
            conf = np.zeros((n, n), bool)
            width, contrast, surface = np.zeros((n, n), np.float32), np.zeros((n, n), np.float32), np.zeros((n, n), np.uint8)
            r, c = gy[sel] - y0, gx[sel] - x0
            conf[r, c] = True
            width[r, c], contrast[r, c], surface[r, c] = cells[sel, 2] / 20, cells[sel, 3] / 40, cells[sel, 4]
            for ln in vectorise(conf, width, contrast, surface, x0, y0):
                mx, my = ln['xy'].mean(0) / CELL
                if tx * tile <= mx < (tx + 1) * tile and ty * tile <= my < (ty + 1) * tile:
                    out.append(ln)
    return join(out)


def join(lines, gap=.25, bend=35):
    """Join pieces of one crack across small gaps (a photo or two missed a few centimetres of it).

    Ends are kept in a grid of `gap` cells, so each merge looks only at nearby ends (thousands of pieces stay fast)."""
    lines = [dict(ln) for ln in lines]
    cos = math.cos(math.radians(bend))

    def inward(p, d=.15):
        """The point about `d` metres along the line from its first point (end direction over 15 cm)."""
        run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        return p[min(int(np.searchsorted(run, d)), len(p) - 1)]

    def ends(ln):
        p = ln['xy']
        a = p[0] - inward(p)
        b = p[-1] - inward(p[::-1])
        return ((p[0], a / max(np.hypot(*a), 1e-9)), (p[-1], b / max(np.hypot(*b), 1e-9)))

    grid, info, alive = {}, {}, set(range(len(lines)))

    def cell(pt):
        return int(math.floor(pt[0] / gap)), int(math.floor(pt[1] / gap))

    def add(i):
        info[i] = ends(lines[i])
        for e, (pt, _) in enumerate(info[i]):
            grid.setdefault(cell(pt), set()).add((i, e))

    def remove(i):
        for e, (pt, _) in enumerate(info.pop(i)):
            grid.get(cell(pt), set()).discard((i, e))

    for i in range(len(lines)):
        add(i)
    work = list(range(len(lines)))
    while work:
        i = work.pop()
        if i not in alive:
            continue
        found = None
        for ei, (pi, di) in enumerate(info[i]):
            cx, cy = cell(pi)
            for nx in (cx - 1, cx, cx + 1):
                for ny in (cy - 1, cy, cy + 1):
                    for j, ej in grid.get((nx, ny), ()):
                        if j == i:
                            continue
                        pj, dj = info[j][ej]
                        gap_v = pj - pi
                        L = float(np.hypot(*gap_v))
                        if L > gap or float(np.dot(di, -dj)) < cos:
                            continue
                        if L > 1e-6 and float(np.dot(di, gap_v / L)) < cos:
                            continue
                        found = (ei, j, ej)
                        break
                    if found:
                        break
                if found:
                    break
            if found:
                break
        if not found:
            continue
        ei, j, ej = found
        a = lines[i]['xy'] if ei == 1 else lines[i]['xy'][::-1]
        b = lines[j]['xy'] if ej == 0 else lines[j]['xy'][::-1]
        la, lb = lines[i]['len'], lines[j]['len']
        xy = np.vstack([a, b])
        merged = {k: (lines[i][k] * la + lines[j][k] * lb) / (la + lb) for k in ('w', 'c')}
        merged.update(xy=xy, len=length(xy), walk=lines[i]['walk'] if la >= lb else lines[j]['walk'],
                      straight=float(math.hypot(*(xy[-1] - xy[0])) / max(length(xy), 1e-9)))
        remove(i)
        remove(j)
        alive.discard(j)
        lines[i] = merged
        add(i)
        work.append(i)
    return [lines[i] for i in sorted(alive)]


def colour_check(lines, views, offsets, ground, h, evidence=None):
    """Look at each line again in up to three full-resolution colour photos 3-8 m away, only where
    Mapillary's segmentation sees ground there, and return (shadows, faint): indices of lines to leave out.

    Across the line the darkest offset within +-6 cm is found (the line may sit a few cm off in one photo),
    then compared with the pavement 12 cm either side of it:
    - a line that no photo shows clearly darker (FAINT) is not confirmed at full resolution: left out;
    - a shadow is lit only by the blue sky, so it is darker *and bluer* (SHADOW_BLUE) than its sides;
      a crack is darker and neutral or browner (dirt, damp).
    Lines without any colour photo (tests, missing files) get no vote and are kept."""
    from PIL import Image
    by_view = {}
    for li, ln in enumerate(lines):
        mid = ln['xy'].mean(0)
        cands = []
        for vi, v in enumerate(views):
            if getattr(v, 'path', None) is None:
                continue
            d = math.hypot(v.x + offsets[vi][0] - mid[0], v.y + offsets[vi][1] - mid[1])
            if 3 <= d <= 8:
                cands.append((abs(d - 5), vi))
        for _, vi in sorted(cands)[:(8 if evidence is not None else 3)]:
            by_view.setdefault(vi, []).append(li)
    looked, votes = set(), {}
    across = np.arange(-.06, .061, .01)
    for vi, lis in by_view.items():
        v, (ox, oy) = views[vi], offsets[vi]
        try:
            with Image.open(v.path) as im:
                rgb = np.asarray(im.convert('RGB'))
        except OSError:
            continue
        zc, _ = ground.sample(np.array([v.x + ox]), np.array([v.y + oy]))
        if not np.isfinite(zc[0]):
            continue
        eye = zc[0] + h

        def sample(Q):
            z, _ = ground.sample(Q[:, 0], Q[:, 1])
            u, w, ok = v.cam.project(v.enu(Q[:, 0] - ox, Q[:, 1] - oy, z - eye))  # camera at GPS + offset
            ok = ok & np.isfinite(z) & np.isfinite(u) & np.isfinite(w)
            ui = np.clip(np.nan_to_num(u).astype(int), 0, rgb.shape[1] - 1)
            wi = np.clip(np.nan_to_num(w).astype(int), 0, rgb.shape[0] - 1)
            if v.mask is not None:
                mh, mw = v.mask.shape
                mv = v.mask[np.clip(wi * mh // rgb.shape[0], 0, mh - 1), np.clip(ui * mw // rgb.shape[1], 0, mw - 1)]
                ok &= (mv == 255) | (mv == WALK) | (mv == PAINT)
            return rgb[wi, ui].astype(np.float32), ok

        for li in lis:
            P = np.array(densify(lines[li]['xy'], .02))
            if len(P) < 3:
                continue
            t = np.gradient(P, axis=0)
            t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]
            nrm = np.stack([-t[:, 1], t[:, 0]], 1)
            rows = [sample(P + o * nrm) for o in across]
            ok = np.all([r[1] for r in rows], axis=0)
            if ok.sum() < max(5, .5 * len(P)):
                continue  # not on visible ground in this photo
            lum = [np.median(r[0][ok].mean(1)) for r in rows]
            o = across[int(np.argmin(lum))]
            inside, ok_in = sample(P + o * nrm)
            s1, ok1 = sample(P + (o + .12) * nrm)
            s2, ok2 = sample(P + (o - .12) * nrm)
            ok = ok_in & ok1 & ok2
            if ok.sum() < 5:
                continue
            looked.add(li)
            inside, side = inside[ok], (s1[ok] + s2[ok]) / 2
            dark = float(np.median(inside.mean(1) / (side.mean(1) + 1)))
            blue = float(np.median(((inside[:, 2] + 1) / (inside[:, 0] + 1)) / ((side[:, 2] + 1) / (side[:, 0] + 1))))
            votes.setdefault(li, []).append((dark, blue))
            if evidence is not None and dark < FAINT and blue <= SHADOW_BLUE:
                evidence.setdefault(li, []).append(vi)
    shadows, faint = set(), set()
    for li in looked:
        vs = votes.get(li, [])
        seen = [b for d, b in vs if d < FAINT]
        if not seen:
            faint.add(li)
        elif np.median(seen) > SHADOW_BLUE:
            shadows.add(li)
    return shadows, faint


def paver_pattern(lines, observed):
    """1 m blocks where confirmed lines are denser than PATTERN m per observed m2: paver or brick joints."""
    dens, area = {}, {}
    for ln in lines:
        for (x0, y0), (x1, y1) in zip(ln['xy'][:-1], ln['xy'][1:]):
            key = (int((x0 + x1) // 2), int((y0 + y1) // 2))
            dens[key] = dens.get(key, 0.0) + math.hypot(x1 - x0, y1 - y0)
    for qx, qy in observed:
        key = (int(qx * .25 // 1), int(qy * .25 // 1))
        if key in dens:
            area[key] = area.get(key, 0.0) + .0625
    return {k for k, L in dens.items() if area.get(k, 0) > .3 and L / area[k] > PATTERN}


# ---------------------------------------------------------------------------
# Combining captures

def _fft_ncc(a, va, b, vb, rng):
    """Masked normalised cross-correlation of b against a for shifts within +-rng cells (Padfield 2012)."""
    H, W = a.shape[0] + b.shape[0], a.shape[1] + b.shape[1]
    F = lambda x: np.fft.rfft2(x, (H, W))  # noqa: E731
    C = lambda x, y: np.fft.irfft2(F(x) * np.conj(F(y)), (H, W))  # noqa: E731
    ma, mb = va.astype(float), vb.astype(float)
    a, b = np.where(va, a, 0).astype(float), np.where(vb, b, 0).astype(float)
    n = np.maximum(np.rint(C(ma, mb)), 1)
    sab, sa, sb = C(a, b), C(a, mb), C(ma, b)
    saa, sbb = C(a * a, mb), C(ma, b * b)
    num = sab - sa * sb / n
    den = np.sqrt(np.maximum(saa - sa * sa / n, 1e-9) * np.maximum(sbb - sb * sb / n, 1e-9))
    ncc = np.where(n > 400, num / den, -1)
    best = (-2.0, 0, 0)
    for dy in range(-rng, rng + 1):
        for dx in range(-rng, rng + 1):
            v = ncc[dy % H, dx % W]
            if v > best[0]:
                best = (float(v), dx, dy)
    return best  # shift of a relative to b in cells: a[y + dy, x + dx] ~ b[y, x]


def register_capture(ref, cap, search=SEARCH_SEQ):
    """Shift (m) that moves capture `cap` onto the accumulated reference mosaic, or None if they do not overlap well."""
    ra, rva, rx, ry = ref
    cm, cv, cx, cy = cap['mosaic']
    k = MOSAIC
    rng = int(math.ceil(search / (CELL * k)))
    # Reference window around the capture, padded by the search range.
    y0, x0 = cy - ry - rng, cx - rx - rng
    h, w = cm.shape[0] + 2 * rng, cm.shape[1] + 2 * rng
    win = np.zeros((h, w), np.float32)
    wv = np.zeros((h, w), bool)
    sy, sx = slice(max(y0, 0), max(min(y0 + h, ra.shape[0]), 0)), slice(max(x0, 0), max(min(x0 + w, ra.shape[1]), 0))
    if sy.stop <= sy.start or sx.stop <= sx.start:
        return None
    win[sy.start - y0:sy.stop - y0, sx.start - x0:sx.stop - x0] = ra[sy, sx]
    wv[sy.start - y0:sy.stop - y0, sx.start - x0:sx.stop - x0] = rva[sy, sx]
    if (wv[rng:rng + cm.shape[0], rng:rng + cm.shape[1]] & cv).sum() < 400:
        return None
    pad = np.zeros_like(win)
    pv = np.zeros_like(wv)
    pad[rng:rng + cm.shape[0], rng:rng + cm.shape[1]] = cm
    pv[rng:rng + cm.shape[0], rng:rng + cm.shape[1]] = cv
    score, dx, dy = _fft_ncc(win, wv, pad, pv, rng)
    if score < .2 or max(abs(dx), abs(dy)) >= rng:
        return None  # weak, or at the edge of the search (the true shift lies beyond it)
    return dx * CELL * k, dy * CELL * k, score


def merge(captures, cid, size=store.SIZE):
    """Newest capture first; older lines survive only where no newer capture saw the spot without them."""
    caps = sorted([c for c in captures if c], key=lambda c: -c['time'])
    cx, cy = (int(v) for v in cid.split(':')[1:])
    x0, y0 = cx * size, cy * size
    k = MOSAIC
    n = int(math.ceil((size + 40) / (CELL * k)))
    ref = (np.zeros((n, n), np.float32), np.zeros((n, n), bool), int(math.floor((x0 - 20) / (CELL * k))),
           int(math.floor((y0 - 20) / (CELL * k))))
    seen, claimed, kept, notes = set(), {}, [], []
    for cap in caps:
        shift = register_capture(ref, cap) if ref[1].any() else None
        sx, sy = (shift[0], shift[1]) if shift else (0.0, 0.0)
        notes.append({'seq': cap['seq'], 'date': cap['date'], 'photos': len(cap['photos']), 'height_m': round(cap['height'], 2),
                      'height_measured': cap['height_measured'], 'shift_m': [round(sx, 2), round(sy, 2)] if shift else None,
                      'lines': len(cap['lines'])})
        for ln in cap['lines']:
            xy = ln['xy'] + [sx, sy]
            keys = [(int(math.floor(x / .25)), int(math.floor(y / .25))) for x, y in densify(xy, .1)]
            newer = [q for q in keys if q in seen]
            hit = [q for q in keys if q in claimed]
            if len(newer) >= .6 * len(keys) and len([q for q in newer if q in claimed]) < .3 * len(newer):
                continue  # newer photos saw this spot and found no line: repaved or sealed since
            if len(hit) >= .5 * len(keys):
                for rec in {id(claimed[q]): claimed[q] for q in hit}.values():
                    rec['times'].add(cap['time'])
                    rec['img'] = rec['img'] + [i for i in ln.get('img', cap['photos'][:2]) if i not in rec['img']]
                continue  # the same line, already kept from a newer capture: one more capture saw it
            rec = {**ln, 'xy': xy, 'seq': cap['seq'], 'date': cap['date'], 'times': {cap['time']}, 'img': ln.get('img', cap['photos'][:2])}
            kept.append(rec)
            for q in keys:  # with the cells around it: captures disagree by a few centimetres after registration
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        claimed.setdefault((q[0] + dx, q[1] + dy), rec)
        seen |= {(x + int(round(sx / .25)), y + int(round(sy / .25))) for x, y in cap['observed']}
        cm, cv, mx, my = cap['mosaic']
        r0, c0 = my - ref[3] + int(round(sy / (CELL * k))), mx - ref[2] + int(round(sx / (CELL * k)))
        a = ref[0][max(r0, 0):r0 + cm.shape[0], max(c0, 0):c0 + cm.shape[1]]
        sub = (slice(max(-r0, 0), max(-r0, 0) + a.shape[0]), slice(max(-c0, 0), max(-c0, 0) + a.shape[1]))
        fill = cv[sub] & ~ref[1][max(r0, 0):r0 + cm.shape[0], max(c0, 0):c0 + cm.shape[1]]
        a[fill] = cm[sub][fill]
        ref[1][max(r0, 0):r0 + cm.shape[0], max(c0, 0):c0 + cm.shape[1]] |= cv[sub]
    out = []
    for ln in kept:
        ln['s'] = captures_apart(ln['times'])
        if ln['s'] < MIN_CAPTURES:
            continue
        if ln['s'] < 2 and ln['straight'] > .97 and ln['len'] > LONG and classify(ln) != 'joint':
            continue  # within one capture the sun stands still: a long straight line may be a wire's or pole's shadow
        if ln['s'] < 2 and ln.get('along'):
            continue  # parallel to the drive: one capture's parallax cannot place it on the ground
        inside = (ln['xy'][:, 0] >= x0) & (ln['xy'][:, 0] < x0 + size) & (ln['xy'][:, 1] >= y0) & (ln['xy'][:, 1] < y0 + size)
        if inside.mean() < .5:
            continue  # belongs to the neighbouring chunk
        out.append(ln)
    return out, notes, seen


def captures_apart(times, gap=APART):
    """Number of captures at least `gap` apart (ms timestamps): the sun, and its shadows, moved between them."""
    n, last = 0, None
    for t in sorted(times):
        if last is None or t - last >= gap:
            n += 1
            last = t
    return n


def densify(xy, step):
    pts = [xy[0]]
    for a, b in zip(xy[:-1], xy[1:]):
        n = max(1, int(math.ceil(math.hypot(*(b - a)) / step)))
        pts.extend(a + (b - a) * (i / n) for i in range(1, n + 1))
    return pts


def encode(cid, lines, notes, seen, size=store.SIZE):
    cx, cy = (int(v) for v in cid.split(':')[1:])
    x0, y0 = cx * size, cy * size
    inside = {q for q in seen if x0 <= q[0] * .25 < x0 + size and y0 <= q[1] * .25 < y0 + size}
    doc = {'v': VERSION, 'chunk': cid, 'source': SOURCE['label'],
           'observed_m2': round(len(inside) * .0625), 'captures': notes,
           'lines': [{'k': classify(ln), 'w': int(round(ln['w'] * 1000)), 'v': 2, 's': ln['s'], 'd': ln['date'],
                      'p': [int(round(c)) for xy in ln['xy'] for c in ((xy[0] - x0) * 100, (xy[1] - y0) * 100)],
                      'img': ln['img']} for ln in lines]}
    return gzip.compress(json.dumps(doc, separators=(',', ':')).encode(), 6, mtime=0), doc


# ---------------------------------------------------------------------------
# Mapillary download and the job

def _bbox(cid, margin=12.0, size=store.SIZE):
    t, o = store.projection()
    cx, cy = (int(v) for v in cid.split(':')[1:])
    pts = [t.transform(o[0] + cx * size + dx, o[1] + cy * size + dy, direction='INVERSE')
           for dx in (-margin, size + margin) for dy in (-margin, size + margin)]
    lons, lats = zip(*pts)
    return min(lons), min(lats), max(lons), max(lats)


def discover(cid, token, request=None):
    """Mapillary photos with computed poses around the chunk."""
    from tools import asset_sources
    request = request or asset_sources.request_json
    w, s, e, n = _bbox(cid)
    data = request('https://graph.mapillary.com/images', {'bbox': f'{w:.6f},{s:.6f},{e:.6f},{n:.6f}', 'fields': FIELDS,
                                                          'limit': 2000}, token=token)
    out = []
    for m in data.get('data', []):
        if not m.get('computed_rotation') or not (m.get('computed_geometry') or {}).get('coordinates'):
            continue
        if time.gmtime((m.get('captured_at') or 0) / 1000).tm_year < MIN_YEAR:
            continue
        if m.get('exif_orientation') not in (None, 1) or not (m.get('thumb_original_url') or m.get('thumb_2048_url')):
            continue
        out.append(m)
    return out


def select(metas, limit=PER_CHUNK):
    """Newest captures first, spaced photos, up to `limit` photos in all."""
    by = {}
    for m in metas:
        by.setdefault(str(m.get('sequence') or m['id']), []).append(m)
    # 360 photos see the ground all round at walking pace: they confirm the most.  Then newest first.
    caps = sorted(by.values(), key=lambda ms: (ms[0].get('camera_type') != 'spherical', -max(m.get('captured_at') or 0 for m in ms)))
    chosen, total = [], 0
    for ms in caps:
        ms = sorted(ms, key=lambda m: m.get('captured_at') or 0)
        pick, last = [], None
        for m in ms:
            lon, lat = m['computed_geometry']['coordinates'][:2]
            xy = store.project(float(lon), float(lat))
            if last is None or math.hypot(xy[0] - last[0], xy[1] - last[1]) >= SPACING:
                pick.append(m)
                last = xy
        if len(pick) < 3:
            continue
        if total + len(pick) > limit:
            continue  # a smaller capture may still fit
        chosen.append(pick)
        total += len(pick)
    return chosen


def photo_dir():
    return store.ROOT / 'mapillary' / 'ground-photos'


def download(url):
    """A Mapillary photo from its CDN (same host checks as world_photo_cache, larger size limit)."""
    from urllib.request import Request, build_opener
    import world_photo_cache as cache
    if not cache.safe_url(url):
        raise ValueError('Image host not permitted')
    with build_opener(cache.SafeRedirect()).open(Request(url, headers={'User-Agent': 'ROC-Bottom-Reference/1.0', 'Accept': 'image/jpeg'}), timeout=60) as r:
        if r.headers.get_content_type() != 'image/jpeg':
            raise ValueError('Provider did not return JPEG')
        data = r.read(PHOTO_BYTES + 1)
    if not 5 <= len(data) <= PHOTO_BYTES or not data.startswith(b'\xff\xd8\xff'):
        raise ValueError('Invalid or oversized JPEG')
    return data


def load_mask(meta, token):
    """Mapillary's segmentation of the photo as a ground mask (cached next to the photo)."""
    from PIL import Image
    from tools import asset_sources
    path = photo_dir() / f'{meta["id"]}.ground.png'
    if not path.is_file():
        data = asset_sources.request_json(f'https://graph.mapillary.com/{meta["id"]}/detections',
                                          {'fields': 'value,geometry', 'limit': 2000}, token=token)
        m = ground_mask(data.get('data', []))
        path.parent.mkdir(parents=True, exist_ok=True)
        buf = io.BytesIO()
        Image.fromarray(m).save(buf, format='PNG')
        downloader.atomic_write(path, buf.getvalue())
    with Image.open(path) as im:
        return np.asarray(im), path


def read_gray(path):
    from PIL import Image
    with Image.open(path) as im:
        return np.asarray(im.convert('L'))


def load_photo(meta):
    """Download the photo once to the local cache -> (a loader of its grayscale pixels, a small preview, size, path)."""
    from PIL import Image
    path = photo_dir() / f'{meta["id"]}.jpg'
    if not path.is_file():
        url = meta.get('thumb_original_url') if os.environ.get('ROC_PHOTO_SIZE') != '2048' else None
        data = download(url or meta['thumb_2048_url'])
        path.parent.mkdir(parents=True, exist_ok=True)
        downloader.atomic_write(path, data)
    with Image.open(path) as im:
        size = im.size
        im.draft('L', (256, 256))
        small = np.asarray(im.convert('L').resize((64, 48), Image.BILINEAR))
    return (lambda: read_gray(path)), small, size, path


def wait(control):
    """Between captures: stay put while paused, stop (keeping finished chunks) when cancelled."""
    while control:
        state = control()
        if state == 'cancel':
            raise downloader.Cancelled('Stopped; chunks already finished are kept.')
        if state != 'pause':
            return
        time.sleep(1)


def process_chunk(cid, token, ground, log=lambda *a: None, control=None, discoverer=discover, loader=load_photo,
                  masker=load_mask, selected_caps=None, strict_evidence=False):
    caps = selected_caps if selected_caps is not None else select(discoverer(cid, token))
    results, used, creators = [], [], set()
    for ms in caps:
        wait(control)
        views, paths = [], []
        for m in ms:
            try:
                gray, small, (w, h), path = loader(m)
                m = {**m, 'width': w, 'height': h}  # the pixels actually used (original or thumbnail)
                paths.append(path)
                mask = None
                if masker:
                    mask, mpath = masker(m, token)
                    paths.append(mpath)
                    if ((mask == 255) | (mask == WALK) | (mask == PAINT)).mean() < .02:
                        continue  # Mapillary sees (almost) no road or sidewalk in this photo
                views.append((m, gray, mask, small, path))
            except Exception as exc:  # noqa: BLE001 - one bad photo never stops the chunk
                log(f'photo {m.get("id")}: {exc}')
        static = static_mask([sm for _, _, _, sm, _ in views]) if views else None
        ego = ego_mask([mask for _, _, mask, _, _ in views])
        car = vehicle_mask([path for *_, path in views])
        if car is not None:
            ego = dilate(car, 3) if ego is None or ego.shape != car.shape else dilate(car | ego, 3)
        vs = []
        for m, gray, mask, _, path in views:
            try:
                if ego is not None and mask is not None and mask.shape == ego.shape:
                    mask = np.where(ego, 0, mask).astype(np.uint8)
                vs.append(View(m, gray, mask=mask, static=static))
                vs[-1].path = path
            except (ValueError, KeyError, TypeError) as exc:
                log(f'photo {m.get("id")}: {exc}')
        if len(vs) >= 2:
            r = run_capture(vs, ground, log=log, strict_evidence=strict_evidence)
            if r:
                results.append(r)
                used.extend(r['photos'])
                creators |= set(r['creators'])
        if not os.environ.get('ROC_KEEP_PHOTOS'):
            for p in paths:
                try:
                    p.unlink()
                except OSError:
                    pass
    if os.environ.get('ROC_KEEP_CAPTURES'):
        import pickle
        downloader.atomic_write(photo_dir() / f'{cid.replace(":", "_")}.captures.pkl', pickle.dumps(results))
    lines, notes, seen = merge(results, cid)
    return lines, notes, seen, used, creators


def acquire(progress=lambda *a: None, control=None, area='downtown', chunks=None, token=None, ground=None, processor=None):
    from tools import asset_sources
    if not store.active():
        raise ValueError('Build the county world first.')
    token = token or asset_sources.mapillary_token()
    if not token and processor is None:
        raise ValueError('Save a Mapillary token in Studio first (Settings → Mapillary).')
    chunks = chunks or detail.area_chunks(area)
    sx, sy = store.project(*detail.SPAWN)
    chunks = sorted(chunks, key=lambda c: math.hypot((int(c.split(':')[1]) + .5) * store.SIZE - sx,
                                                     (int(c.split(':')[2]) + .5) * store.SIZE - sy))
    root().mkdir(parents=True, exist_ok=True)
    old = manifest() or {}
    known = old.get('chunks', {}) if old.get('version') == VERSION else {}
    credits = set(old.get('credits', [])) if old.get('version') == VERSION else set()
    todo = [c for c in chunks if c not in known]
    ground = ground or Ground()
    processor = processor or process_chunk
    for i, cid in enumerate(todo, 1):
        progress('finding cracks in street photos', i - 1, len(todo))
        store.ensure_space(200 * 1024 ** 2)
        lines, notes, seen, used, creators = processor(cid, token, ground, log=lambda m: progress(m, i - 1, len(todo)),
                                                       control=control)
        raw, doc = encode(cid, lines, notes, seen)
        downloader.atomic_write(chunk_path(cid), raw)
        credits |= creators
        known[cid] = {'lines': len(lines), 'observed_m2': doc['observed_m2'], 'photos': len(used),
                      'captures': len(notes), 'by_kind': {k: sum(1 for ln in doc['lines'] if ln['k'] == k) for k in ('crack', 'seal', 'joint')}}
        _write_manifest(area, known, credits)
    meta = _write_manifest(area, known, credits)
    progress('street photo cracks ready', len(todo), len(todo))
    return meta


def _write_manifest(area, chunks, credits):
    meta = {'version': VERSION, 'area': area, 'created_at': store.now(), 'source': SOURCE, 'chunks': chunks,
            'credits': sorted(credits),
            'method': 'Mapillary photos laid on the County ground model at 2 cm with their computed poses, only where '
                      'Mapillary\'s segmentation sees road or sidewalk (cars, the capture car, paint, kerbs and covers '
                      'left out); camera height measured from neighbouring photos; thin dark valleys confirmed by >= 2 '
                      'photos >= 2 m apart (parallax rejects anything above the ground) and by most photos that saw the '
                      'spot; dark lines bluer than the pavement beside them are shadows and left out; long straight lines '
                      'need a second capture hours apart; captures registered to each other on paint and covers; newest '
                      'captures win.',
            'limits': 'Positions follow each capture\'s GPS (1-3 m absolute). Cracks under ~1 cm wide, and streets not '
                      'photographed up close, are missing rather than invented. Kinds (crack, sealed crack, slab joint) are '
                      'estimated from shape and darkness. Not a pavement survey.'}
    downloader.atomic_write(root() / 'defects.json', json.dumps(meta, indent=1).encode())
    return meta


def status():
    meta = manifest()
    if not meta:
        return {'ready': False}
    chunks = meta.get('chunks', {})
    return {'ready': meta.get('version') == VERSION and any(c.get('lines') for c in chunks.values()),
            'version': meta.get('version'), 'chunks': len(chunks),
            'lines': sum(c.get('lines', 0) for c in chunks.values()), 'source': meta.get('source', {}).get('label')}
