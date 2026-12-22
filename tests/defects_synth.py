"""Synthetic street photos for tests/test_defects.py: a known ground with a known crack, photographed."""
import math

import numpy as np

import world_defects as wd

RES = .005   # m: texture cell
AREA = (-2.0, 40.0, -9.0, 9.0)  # x0, x1, y0, y1 (game metres)


def asphalt(seed=1):
    """Grey asphalt grain, a wavy 1.5 cm crack, and a bright 12 cm lane line, on a 5 mm grid."""
    rng = np.random.default_rng(seed)
    x0, x1, y0, y1 = AREA
    n, m = int((y1 - y0) / RES), int((x1 - x0) / RES)
    base = rng.normal(0, 1, (n // 2 + 1, m // 2 + 1)).astype(np.float32)
    grain = np.kron(base, np.ones((2, 2), np.float32))[:n, :m]
    grain = wd.blur(grain, .8)
    big = wd.blur(rng.normal(0, 1, (n // 40 + 1, m // 40 + 1)).astype(np.float32), 1.5)
    big = np.kron(big, np.ones((40, 40), np.float32))[:n, :m]
    tex = 105 + 22 * grain / grain.std() + 10 * big / max(big.std(), 1e-6)
    Y, X = np.mgrid[0:n, 0:m]
    X = x0 + (X + .5) * RES
    Y = y0 + (Y + .5) * RES
    crack = crack_line()
    d = distance_to(crack, X, Y)
    tex = np.where(d < .0075, tex - 55, tex)
    tex = np.where(np.abs(Y + 3.0) < .06, 205.0, tex)    # lane marking (bright, sharp edges)
    return np.clip(tex, 0, 255).astype(np.float32)


def crack_line():
    t = np.linspace(0, 1, 40)
    return np.stack([11 + 5 * t, -2.0 + 3.5 * t + .25 * np.sin(t * 9)], 1)


def distance_to(line, X, Y):
    d = np.full(X.shape, np.inf, np.float32)
    for (ax, ay), (bx, by) in zip(line[:-1], line[1:]):
        lo_x, hi_x = min(ax, bx) - .05, max(ax, bx) + .05
        lo_y, hi_y = min(ay, by) - .05, max(ay, by) + .05
        sel = (X[0] >= lo_x) & (X[0] <= hi_x)
        rows = (Y[:, 0] >= lo_y) & (Y[:, 0] <= hi_y)
        if not sel.any() or not rows.any():
            continue
        xs, ys = X[np.ix_(rows, sel)], Y[np.ix_(rows, sel)]
        vx, vy = bx - ax, by - ay
        t = np.clip(((xs - ax) * vx + (ys - ay) * vy) / (vx * vx + vy * vy), 0, 1)
        dd = np.hypot(xs - ax - t * vx, ys - ay - t * vy)
        d[np.ix_(rows, sel)] = np.minimum(d[np.ix_(rows, sel)], dd)
    return d


def looking(yaw_deg, pitch_deg):
    """World-to-camera rotation: forward along compass-free yaw (0 = east), pitched down."""
    y, p = math.radians(yaw_deg), math.radians(pitch_deg)
    f = np.array([math.cos(p) * math.cos(y), math.cos(p) * math.sin(y), -math.sin(p)])
    right = np.array([math.sin(y), -math.cos(y), 0.0])
    down = np.cross(f, right)
    return np.stack([right, down, f])


def car_side(px, pz):
    """A parked car's flank in the plane y = 3.5 m: panels with dark seams (not on the ground)."""
    tex = np.full(px.shape, 160.0)
    tex = np.where(np.abs(pz - .62) < .012, 40.0, tex)
    tex = np.where((np.abs(px - 16.3) < .012) | (np.abs(px - 17.6) < .012), 40.0, tex)
    return tex


def render(tex, cam_xy, h, R, w=800, ht=600, f=.9, kind='perspective', gain=1.0):
    """Photograph the synthetic street; returns a grayscale image."""
    x0, x1, y0, y1 = AREA
    u, v = np.meshgrid(np.arange(w), np.arange(ht))
    scale = max(w, ht)
    xn, yn = (u - (w - 1) / 2) / scale, (v - (ht - 1) / 2) / scale
    if kind == 'spherical':
        lon, lat = xn * 2 * math.pi, -yn * 2 * math.pi
        ray = np.stack([np.cos(lat) * np.sin(lon), -np.sin(lat), np.cos(lat) * np.cos(lon)], -1)
    else:
        ray = np.stack([xn / f, yn / f, np.ones_like(xn)], -1)
    d = ray @ R  # camera -> world (R is orthonormal)
    out = np.full(u.shape, 200.0, np.float32)  # sky / buildings: flat
    with np.errstate(divide='ignore', invalid='ignore'):
        t = np.where(d[..., 2] < -1e-6, -h / d[..., 2], np.inf)
        gx, gy = cam_xy[0] + t * d[..., 0], cam_xy[1] + t * d[..., 1]
        ok = np.isfinite(t) & (gx > x0) & (gx < x1 - .01) & (gy > y0) & (gy < y1 - .01)
        ix = np.clip(((gx - x0) / RES).astype(int), 0, tex.shape[1] - 1)
        iy = np.clip(((gy - y0) / RES).astype(int), 0, tex.shape[0] - 1)
        out = np.where(ok, tex[iy, ix], out)
        # The car flank (plane y = 3.5) hides the ground behind it.
        tc = np.where(d[..., 1] > 1e-6, (3.5 - cam_xy[1]) / d[..., 1], np.inf)
        cx, cz = cam_xy[0] + tc * d[..., 0], h + tc * d[..., 2]
        hit = np.isfinite(tc) & (tc < t) & (cx > 15.5) & (cx < 19.5) & (cz > .3) & (cz < 1.35)
        out = np.where(hit, car_side(cx, cz), out)
    return np.clip(out * gain, 0, 255).astype(np.float32)


class FlatGround(wd.Ground):
    def __init__(self):
        super().__init__(dem_for=lambda cid: np.zeros((512, 512)), paved_for=lambda cid: np.ones((1024, 1024), np.uint8))


def capture(tex, h=2.3, xs=None, noise=.08, seed=3, seq='synthetic', kind='perspective', year=2023):
    rng = np.random.default_rng(seed)
    xs = xs if xs is not None else np.arange(0.0, 16.1, 2.5)
    views = []
    for i, x in enumerate(xs):
        if kind == 'spherical':
            R, w, ht = looking(0, 0), 2048, 1024
        else:
            R, w, ht = looking(0, 22), 1600, 1200
        img = render(tex, (x, 0.0), h, R, w=w, ht=ht, kind=kind, gain=1 + .05 * rng.normal())
        meta = {'id': f'{seq}{i}', 'sequence': seq, 'captured_at': (year - 1970) * 31557600000 + i * 1000,
                'camera_type': kind, 'camera_parameters': [.9, 0.0, 0.0], 'computed_rotation': wd.rotation_vector(R),
                'exif_orientation': 1, 'creator': {'username': 'synthetic'}}
        gx, gy = x + rng.normal(0, noise), rng.normal(0, noise)
        views.append(wd.View(meta, img, x=gx, y=gy, north=0.0))
    return views
