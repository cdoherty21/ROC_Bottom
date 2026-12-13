"""Rectified facade textures from the owner's local downtown walk-through video.

The owner supplied a street-level walking video of downtown Rochester. This tool cuts
photographic facade material from its frames: for each entry in a spec file it takes
one frame, maps four image points (the corners of a whole number of window bays and
storeys, in the order top-left, top-right, bottom-right, bottom-left as seen from the
street) onto a rectangle of the stated size in metres, and writes a JPEG texture.

Two kinds of output, both local only under ``ROOT/facades`` (never committed):

* ``tiles``: seamless repeatable patches used by photo looks in reference_looks.js
  (``photo: '<name>'``). The patch is cross-faded across its right and bottom edges
  so it wraps without a visible seam.
* ``walls``: a rectified patch placed on one specific wall of one building
  (``region`` = [from, to] metres along the wall, [bottom, top] metres above base),
  recorded in ``facades/index.json`` like a reviewed facade photo.

The spec (``tools/video_facades.json``) holds only timestamps and pixel coordinates,
no imagery. The video itself stays where the owner keeps it (``ROC_REFERENCE_VIDEO``
or ``Walk Through Downtown Video.mp4`` in the repository folder, which is not
committed). Rectification assumes a flat wall and an undistorted lens; results are
photographic but approximate and are labelled as such.

Usage:
  py -3 tools/roc_video_facades.py frame 312            # cache a full-resolution frame
  py -3 tools/roc_video_facades.py grid 312 800 0 1300 500 [step]   # labelled pixel grid crop
  py -3 tools/roc_video_facades.py build [name ...]     # build tiles/walls from the spec
"""
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO))

import downloader  # noqa: E402
import world_facades  # noqa: E402
import world_store as store  # noqa: E402

SPEC = REPO / 'tools' / 'video_facades.json'
NAME = __import__('re').compile(r'[a-z0-9_]{1,60}')


def videos():
    """Spec key -> {file, source}: the local videos entries may cut from (entry 'video'; default 'walk')."""
    spec = json.loads(SPEC.read_text(encoding='utf-8')) if SPEC.is_file() else {}
    return spec.get('videos', {})


def video(key=None):
    if key in (None, 'walk'):
        path = Path(os.environ.get('ROC_REFERENCE_VIDEO', REPO / 'Walk Through Downtown Video.mp4'))
    else:
        info = videos().get(key)
        if not info:
            raise SystemExit(f'Unknown video {key!r}; add it under "videos" in {SPEC.name}.')
        path = REPO / info['file']
    if not path.is_file():
        raise SystemExit(f'Reference video not found: {path}.' + (' Set ROC_REFERENCE_VIDEO.' if key in (None, 'walk') else ''))
    return path


def work():
    path = store.ROOT / 'video-reference' / 'frames'
    path.mkdir(parents=True, exist_ok=True)
    return path


def frame(t, key=None):
    """Full-resolution PNG of the frame at t seconds (cached)."""
    prefix = '' if key in (None, 'walk') else f'{key}_'
    out = work() / f'{prefix}f{float(t):08.2f}.png'
    if not out.is_file():
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(t), '-i', str(video(key)), '-frames:v', '1', str(out)],
                       check=True)
    return out


def grid(t, x0, y0, x1, y1, step=50, scale=None, key=None):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.open(frame(t, key)).convert('RGB').crop((x0, y0, x1, y1))
    scale = scale or max(1, min(3, 1400 // max(1, x1 - x0)))
    im = im.resize((im.width * scale, im.height * scale), Image.LANCZOS)
    draw = ImageDraw.Draw(im)
    font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13) if os.name == 'nt' else ImageFont.load_default()
    for x in range((x0 // step + 1) * step, x1, step):
        X = (x - x0) * scale
        draw.line([(X, 0), (X, im.height)], fill=(255, 255, 0) if x % (step * 2) == 0 else (0, 255, 255), width=1)
        draw.text((X + 2, 2), str(x), fill=(255, 255, 0), font=font)
    for y in range((y0 // step + 1) * step, y1, step):
        Y = (y - y0) * scale
        draw.line([(0, Y), (im.width, Y)], fill=(255, 255, 0) if y % (step * 2) == 0 else (0, 255, 255), width=1)
        draw.text((2, Y + 2), str(y), fill=(255, 255, 0), font=font)
    out = work() / f'grid_{key + "_" if key else ""}{float(t):.2f}_{x0}_{y0}_{x1}_{y1}.png'
    im.save(out)
    return out


def homography(src, dst):
    """Coefficients mapping output (dst) pixels to input (src) pixels for PIL PERSPECTIVE."""
    import numpy as np
    A, b = [], []
    for (x, y), (X, Y) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.append(X)
        A.append([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.append(Y)
    return [float(v) for v in np.linalg.solve(np.array(A, float), np.array(b, float))]


def rectify(entry, margin=0.0):
    """Rectified RGB image of entry['quad'] at entry['ppm'] pixels per metre; margin extends right/bottom."""
    from PIL import Image
    w_m, h_m = entry['size']
    ppm = entry.get('ppm', 40)
    W, H = round(w_m * ppm), round(h_m * ppm)
    mx, my = round(W * margin), round(H * margin)
    src = Image.open(frame(entry['t'], entry.get('video'))).convert('RGB')
    quad = entry['quad']
    # The quad spans size metres; crop = [x, y, w, h] metres relative to the quad's top-left
    # selects the output (e.g. starting mid-pier so tile seams fall on masonry, not glass).
    qw, qh = (round(v * ppm) for v in entry.get('quad_size', entry['size']))
    ox, oy = (round(v * ppm) for v in entry.get('offset', (0, 0)))
    # Rectangle corners TL, TR, BR, BL in output pixels; extra margin continues the same plane.
    corners = [(-ox, -oy), (qw - ox, -oy), (qw - ox, qh - oy), (-ox, qh - oy)]
    coeffs = homography(quad, corners)
    size = (W + mx, H + my)
    period = entry.get('period')  # [bay width, storey height] in metres: level rows and piers automatically
    for _ in range(3 if period else 0):
        out = src.transform(size, Image.PERSPECTIVE, coeffs, Image.BICUBIC)
        sx, sy = shear(out, period[0] * ppm, period[1] * ppm)
        if abs(sx) < 1e-3 and abs(sy) < 1e-3:
            break
        # New output (u, v) samples the old output at (u + sx*v, v + sy*u).
        targets = [(0, 0), (W, 0), (W, H), (0, H)]
        sources = [apply(coeffs, u + sx * v, v + sy * u) for u, v in targets]
        coeffs = homography(sources, targets)
    return src.transform(size, Image.PERSPECTIVE, coeffs, Image.BICUBIC), W, H


def apply(c, x, y):
    d = c[6] * x + c[7] * y + 1
    return ((c[0] * x + c[1] * y + c[2]) / d, (c[3] * x + c[4] * y + c[5]) / d)


def _shift(ref, sig, limit):
    import numpy as np
    ref = ref - ref.mean(); sig = sig - sig.mean()
    best, arg = -np.inf, 0
    for d in range(-limit, limit + 1):
        a = ref[max(0, -d):len(ref) - max(0, d)]; b = sig[max(0, d):len(sig) - max(0, -d)]
        score = float((a * b).sum() / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))
        if score > best:
            best, arg = score, d
    return arg


def shear(im, bay_px, storey_px):
    """Residual shear of a rectified grid facade: (piers drift in x per px of y, rows drift in y per px of x)."""
    import numpy as np
    g = np.asarray(im.convert('L'), dtype=np.float32)
    gy = np.abs(np.diff(g, axis=0))[:, :-1]; gx = np.abs(np.diff(g, axis=1))[:-1, :]
    h, w = gx.shape
    fits = []
    for edges, along, step, limit in ((gy, w, bay_px, storey_px / 2), (gx, h, storey_px, bay_px / 2)):
        strips = max(2, int(along // max(step, 1)))
        width = along / strips
        prof = [edges[:, int(k * width):int((k + 1) * width)].mean(axis=1) if edges is gy
                else edges[int(k * width):int((k + 1) * width), :].mean(axis=0) for k in range(strips)]
        centres = np.array([(k + .5) * width for k in range(strips)])
        shifts = np.array([_shift(prof[0], p, int(limit * .8)) for p in prof])
        fits.append(float(np.polyfit(centres, shifts, 1)[0]) if strips > 1 else 0.0)
    rows_per_x, piers_per_y = fits
    return piers_per_y, rows_per_x


def adjust(im, entry):
    from PIL import ImageEnhance
    if entry.get('gain'):
        im = ImageEnhance.Brightness(im).enhance(entry['gain'])
    if entry.get('saturation'):
        im = ImageEnhance.Color(im).enhance(entry['saturation'])
    return im


def patch(im, entry):
    """Cover watermarks, signs or occluders with other parts of the same facade.

    entry['patches'] = [{"to": [x, y, w, h], "from": [x, y, w, h]}, ...] in metres of the output from its
    top-left; the source rectangle is tiled over the target (so a clean two-bay strip can fill a whole band).
    The edges of the target are feathered over `feather` metres (default 0.3) to hide the seam.
    """
    import numpy as np
    from PIL import Image
    ppm = entry.get('ppm', 40)
    a = np.asarray(im, dtype=np.float32).copy()
    H, W = a.shape[:2]
    for p in entry.get('patches', []):
        tx, ty, tw, th = (round(v * ppm) for v in p['to'])
        sx, sy, sw, sh = (round(v * ppm) for v in p['from'])
        tx, ty = max(0, tx), max(0, ty)
        tw, th = min(tw, W - tx), min(th, H - ty)
        src = a[sy:sy + sh, sx:sx + sw].copy()
        if tw <= 0 or th <= 0 or src.size == 0:
            continue
        reps = (-(-th // src.shape[0]), -(-tw // src.shape[1]), 1)
        fill = np.tile(src, reps)[:th, :tw]
        f = max(1, round(p.get('feather', 0.3) * ppm))
        wy = np.clip(np.minimum(np.arange(th) + 1, th - np.arange(th)) / f, 0, 1)
        wx = np.clip(np.minimum(np.arange(tw) + 1, tw - np.arange(tw)) / f, 0, 1)
        w = np.minimum(wy[:, None], wx[None, :])[..., None]
        a[ty:ty + th, tx:tx + tw] = fill * w + a[ty:ty + th, tx:tx + tw] * (1 - w)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def seamless(im, W, H):
    """Cross-fade the margin beyond the right/bottom edge onto the left/top so the tile wraps."""
    import numpy as np
    a = np.asarray(im, dtype=np.float32)
    mx, my = a.shape[1] - W, a.shape[0] - H
    out = a[:H, :W].copy()
    if mx > 0:
        ramp = np.linspace(1, 0, mx)[None, :, None]
        out[:, :mx] = a[:H, W:W + mx] * ramp + out[:, :mx] * (1 - ramp)
    if my > 0:
        ramp = np.linspace(1, 0, my)[:, None, None]
        out[:my, :] = a[H:H + my, :W] * ramp + out[:my, :] * (1 - ramp)
    from PIL import Image
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def _jpeg(im):
    import io
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=88, optimize=True, progressive=True)
    return buf.getvalue()


def _source(entry):
    key = entry.get('video')
    if key in (None, 'walk'):
        return (f'Owner-supplied downtown walk-through video ({video().name}), frame at {entry["t"]} s; '
                'perspective-rectified flat-wall approximation; local reference only, not for redistribution.')
    return (f'{videos()[key]["source"]} ({video(key).name}), frame at {entry["t"]} s; '
            'perspective-rectified flat-wall approximation; local only, not for redistribution.')


def build_tile(entry):
    im, W, H = rectify(entry, margin=entry.get('seam', 0.08))
    im = seamless(adjust(im, entry), W, H)
    root = world_facades.root() / 'tiles'
    root.mkdir(parents=True, exist_ok=True)
    data = _jpeg(im)
    downloader.atomic_write(root / (entry['name'] + '.jpg'), data)
    return {'kind': 'tile', 'size_m': entry['size'], 'pixels': [im.width, im.height], 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(), 'source': _source(entry), 'note': entry.get('note', '')}


def build_wall(entry):
    """Place a rectified patch on one wall of the pinned downtown export."""
    sys.path.insert(0, str(REPO))
    import studio  # building_detail reads the Blender export the facade overlay is keyed to
    snapshot = store.active()
    im, _, _ = rectify(entry)
    im = patch(adjust(im, entry), entry)
    cid, bid, wall = entry['chunk'], entry['building'], entry['wall']
    building = next((b for b in studio.building_detail(snapshot, cid) if b['id'] == bid), None)
    if not building:
        raise SystemExit(f'{bid} is not in the downtown export for chunk {cid}.')
    data = _jpeg(im)
    import base64
    item = world_facades.save(snapshot, cid, building, wall, base64.b64encode(data).decode(), _source(entry)[:500],
                              region=entry['region'], status='video-rectified photo patch (approximate)')
    return {'kind': 'wall', 'building': bid, 'wall': wall, 'region': entry['region'], 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(), 'facade': item}


def build(names=()):
    spec = json.loads(SPEC.read_text(encoding='utf-8'))
    report = {}
    for entry in spec.get('tiles', []) + spec.get('walls', []):
        if not NAME.fullmatch(entry['name']) or (names and entry['name'] not in names):
            continue
        result = build_wall(entry) if 'wall' in entry else build_tile(entry)
        report[entry['name']] = result
        print(entry['name'], result['kind'], result['bytes'], 'bytes')
    index = world_facades.root() / 'tiles' / 'index.json'
    index.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(index.read_text(encoding='utf-8')) if index.is_file() else {}
    old.update({k: v for k, v in report.items() if v['kind'] == 'tile'})
    downloader.atomic_write(index, json.dumps(old, indent=1).encode())
    return report


if __name__ == '__main__':
    cmd, *args = sys.argv[1:] or ['build']
    key = None
    if '--video' in args:  # e.g. frame 291 --video drone_tour
        i = args.index('--video'); key = args[i + 1]; args = args[:i] + args[i + 2:]
    if cmd == 'frame':
        print(frame(float(args[0]), key))
    elif cmd == 'grid':
        t, *box = args
        print(grid(float(t), *map(int, box[:4]), *(map(int, box[4:6])), key=key))
    elif cmd == 'build':
        build(tuple(args))
    elif cmd == 'preview':  # rectified wall/tile image only, nothing saved to the facade index
        spec = json.loads(SPEC.read_text(encoding='utf-8'))
        entry = next(e for e in spec.get('tiles', []) + spec.get('walls', []) if e['name'] == args[0])
        im, _, _ = rectify(entry)
        out = work() / f'preview_{entry["name"]}.jpg'
        patch(adjust(im, entry), entry).save(out, quality=90)
        print(out)
    else:
        raise SystemExit(__doc__)
