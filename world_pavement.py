"""Measured pavement tone: how light, dark and warm each street really is, from the state aerial photos.

Owner rule: imperfections must be found in real life, never random.  Real asphalt differs from
street to street and patch to patch: old streets are bleached and warm, new overlays and sealed
lots are dark and blue, utility cuts and overlays have edges, gutters are pale, wheel paths are
dark.  The NYS orthophotos already cached for the ground (``detail/ortho``, 25 cm pixels) show
all of that, so this module reads the tone of the street surface from them and leaves out what
is not the surface:

* only cells the game paves as road (``world_relief.paved_mask``), 0.75 m inside the edge;
* lane paint and cars: cells far from the median of the pavement around them;
* sun shadows (dark and blue): inside a large shadow the pavement is compared with the shadowed
  pavement around it, and the shadow's own edge is dropped.

Gaps are filled from the pavement around them.

How worn the lane paint is comes from the same photos: around every marking the game draws, the
brightness that paint adds to the pavement is compared with what a complete marking of that size
would add.  The comparison covers a 3 m window (6 m for thin lines), so a marking drawn
a metre off still counts, and a line drawn where the street has none comes out as 0.

Output per chunk: tone at 25 cm (natural log of the brightness relative to typical downtown
asphalt), and at 1 m warmth (log red/blue relative to the same) and paint left (0-1; typical
where it could not be measured).  Made on first use from local files and cached under
``ROOT/detail/pavement/``; nothing is downloaded, and like the photos it stays on this computer.

Limits: the aerial's position is within about 1 m of the street map; one sunny day; a car or a
branch shadow that resembles pavement can leave a faint mark; details under 25 cm are not here
(cracks come from ``world_defects``).
"""
import gzip
import threading

import numpy as np

import downloader
import world_detail as detail
import world_relief as relief

VERSION = 2
CELL = .25
N = 1024
PAD = 16.0
M = 256                 # 1 m cells per chunk side for warmth and paint
P = int(PAD / CELL)
REF = .42             # linear brightness of typical sunlit downtown asphalt in these photos (median, December 2026)
REF_WARM = .092       # its ln(red/blue)
SCALE = 160.0         # stored units per ln unit
PAINT_GAIN = {'crosswalk': 1.05, 'white': 1.0, 'yellow': .40}   # brightness a complete marking adds, as a share of the asphalt's own
PAINT_REST = .7        # paint left where the photo cannot tell (estimate)
PAINT_R, LINE_R = 6, 12   # cells: half of the window for crosswalks (3 m) and for thin lines (6 m)
INSET = 3             # cells left out along the edge of the paving (kerbs, gutters misplaced by up to ~1 m)
_lock = threading.Lock()


def root():
    return detail.detail_root() / 'pavement'


def chunk_path(cid):
    return root() / f'{detail.chunk_name(cid)}.v{VERSION}.bin.gz'


def box(a, r):
    """Mean over a (2r+1) square, edges repeated."""
    for axis in (0, 1):
        q = np.pad(a, [(r + 1, r) if i == axis else (0, 0) for i in (0, 1)], mode='edge')
        c = np.cumsum(q, axis=axis, dtype=np.float32)
        n = a.shape[axis]
        hi, lo = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis), np.take(c, np.arange(n), axis)
        a = ((hi - lo) / (2 * r + 1)).astype(np.float32)
    return a


def mean_near(a, ok, r):
    """Masked local mean -> (mean, share of cells that counted).  Wide windows work on 1 m cells."""
    if r >= 8 and not (a.shape[0] % 4 or a.shape[1] % 4):
        small = lambda x: x.reshape(a.shape[0] // 4, 4, a.shape[1] // 4, 4).mean((1, 3))
        up = lambda x: box(np.repeat(np.repeat(x, 4, 0), 4, 1), 2)
        w = box(small(ok.astype(np.float32)), r // 4)
        m = box(small(np.where(ok, a, 0).astype(np.float32)), r // 4)
        w, m = up(w), up(m)
        return m / np.maximum(w, 1e-6), w
    w = box(ok.astype(np.float32), r)
    return box(np.where(ok, a, 0).astype(np.float32), r) / np.maximum(w, 1e-6), w


def grow(mask, r):
    return box(mask.astype(np.float32), r) > .5 / (2 * r + 1) ** 2


def fill(a, ok):
    """Holes take the mean of the nearest pavement, from ever wider windows."""
    out, have = np.where(ok, a, 0).astype(np.float32), ok.copy()
    for r in (2, 5, 12, 30, 64):
        if have.all():
            break
        m, w = mean_near(a, ok, r)
        use = ~have & (w > .02)
        out[use] = m[use]
        have |= use
    soft = box(box(out, 3), 3) / np.maximum(box(box(have.astype(np.float32), 3), 3), 1e-6)
    return np.where(ok | ~have, out, soft), have                      # filled places are smooth, never square


def measure(rgb, paved):
    """rgb: uint8 aerial (rows south to north), paved: 1 = road.  -> tone, warmth (ln units), known."""
    lin = (rgb.astype(np.float32) / 255) ** 2.2
    lum = lin @ np.array([.2126, .7152, .0722], np.float32)
    t = np.log(np.maximum(lum, 1e-3) / REF)
    warm = np.log((lin[..., 0] + .004) / (lin[..., 2] + .004)) - REF_WARM
    green = lin[..., 1] > 1.10 * (lin[..., 0] + lin[..., 2]) / 2         # painted bike lanes, grass over the edge
    road = ~grow(paved != 1, INSET) & ~grow(green, 1)
    if road.sum() < 50:
        return np.zeros_like(t), np.zeros_like(t), np.zeros(t.shape, bool)
    shade = road & (t < -.95) & (warm < -.22)
    big = road & (box(shade.astype(np.float32), 4) > .7)              # inside a building's shadow
    edge = grow(shade, 3) & ~big | grow(big, 3) & ~big                # penumbra, thin shadows of poles and branches
    tone, ok = np.zeros_like(t), np.zeros(t.shape, bool)
    lit = road & ~edge & ~big
    for part, lo, hi in ((lit, .30, .22), (big & ~grow(road & ~big, 3), .22, .16)):
        keep = part.copy()
        for r in (10, 6, 4):                                          # drop cars and paint, then look again
            m, _ = mean_near(t, keep, r)
            c, _ = mean_near(warm, keep, r)
            keep &= (t - m > -lo) & (t - m < hi) & (np.abs(warm - c) < .16)
        keep &= ~grow(part & ~keep, 1)
        if part is lit:
            tone[keep], ok[keep] = t[keep], True
        elif keep.any():                                              # shadow: only differences within it
            m, _ = mean_near(t, keep, 40)
            shadow_tone, shadow_ok = np.where(keep, (t - m) * .8, 0), keep
            base, _ = fill(tone, ok)
            tone = np.where(shadow_ok, base + shadow_tone, tone)
            ok = ok | shadow_ok
    if not ok.any():
        return np.zeros_like(t), np.zeros_like(t), ok
    tone, have = fill(tone, ok)
    lit_ok = ok & ~big
    w, whave = fill(warm, lit_ok) if lit_ok.any() else (np.zeros_like(t), have)
    return tone, box(np.where(whave, w, 0), 2), have


def paint_left(rgb, paved, paint, tone):
    """Share of the drawn paint the photo shows, 0-1 (NaN: no marking, or not measurable).

    paint: coverage (0-1) of each cell by the markings the game draws, per kind in PAINT_GAIN."""
    lum = ((rgb.astype(np.float32) / 255) ** 2.2) @ np.array([.2126, .7152, .0722], np.float32)
    road = paved == 1
    dark = lum < .45 * REF * np.exp(np.minimum(tone, 0))               # in shadow: compare with shadowed asphalt
    base = np.zeros_like(lum)
    for part in (road & ~dark, road & dark):
        near = part.copy()
        for _ in range(2):
            m, w = mean_near(lum, near, 5)
            near = part & (lum < m * 1.12) & (lum > m * .7)            # bare pavement only
        m, w = mean_near(lum, near, 5)
        base = np.where(part & (w > .02), m, base)
    ok = road & (base > .02)
    extra = np.where(ok, lum / np.maximum(base, .02) - 1, 0)
    ok &= extra < 2.2                                                  # white cars and glints
    extra = np.where(ok, np.maximum(extra, 0), 0)
    want = sum(paint[k] * PAINT_GAIN[k] for k in PAINT_GAIN)
    inside = ~grow(paved != 1, INSET)
    noise, w = mean_near(extra, ok & inside & ~grow(want > .02, 6), 40)   # what unpainted pavement nearby shows
    floor = np.where(ok, np.where(w > .02, noise, .06), 0)
    def share_left(r, least, k, fit):
        due = box(np.where(ok, want, 0).astype(np.float32), r)
        return np.where((due > least) & (box(fit.astype(np.float32), r) > .3), np.clip(box(extra - k * floor, r) / np.maximum(due, least), 0, 1), np.nan)
    return np.where(box(paint['crosswalk'], PAINT_R) > .08, share_left(PAINT_R, .02, 1, ok),
                    share_left(LINE_R, .008, .75, ok & ~dark))  # thin lines: not readable in shadow; .75 keeps faint ones


def markings(cid, snapshot=None, fine=4):
    """Coverage (0-1) of each 25 cm cell by the markings of the street generator."""
    from PIL import Image, ImageDraw
    import world_store as store
    import world_streets as streets
    snapshot = snapshot or store.active()
    size, cx, cy = map(int, cid.split(':'))
    n, k = N + 2 * P, fine / CELL
    out = {}
    imgs = {c: Image.new('L', (n * fine, n * fine), 0) for c in PAINT_GAIN}
    pens = {c: ImageDraw.Draw(im) for c, im in imgs.items()}
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            data = store.read_chunk(snapshot, f'{size}:{cx + dx}:{cy + dy}', render=False) if snapshot else None
            for surf in streets.cached(snapshot, data) if data else ():
                if surf['kind'] in pens:
                    for r, ring in enumerate(surf['rings']):
                        if len(ring) >= 3:
                            pens[surf['kind']].polygon([((x + dx * size + PAD) * k, (y + dy * size + PAD) * k) for x, y in ring], fill=0 if r else 255)
    for c, im in imgs.items():
        out[c] = np.asarray(im.reduce(fine), np.float32) / 255
    return out


def encode(tone, warm, known, paint=None):
    q = lambda a: np.clip(np.rint(a * SCALE + 128), 1, 255).astype(np.uint8)
    metre = lambda a: a.reshape(M, N // M, M, N // M)
    w = metre(np.where(known, warm, 0)).mean((1, 3))
    left = np.full((M, M), PAINT_REST, np.float32)
    if paint is not None:
        good = np.isfinite(paint)
        c, s = metre(good.astype(np.float32)).sum((1, 3)), metre(np.where(good, paint, 0)).sum((1, 3))
        have = c > 0
        left, _ = fill(np.where(have, s / np.maximum(c, 1), 0).astype(np.float32), have) if have.any() else (left, have)
        left = np.where(grow(have, 2), left, PAINT_REST)
    return gzip.compress(q(np.where(known, tone, 0)).tobytes() + q(w).tobytes()
                         + np.rint(np.clip(left, 0, 1) * 255).astype(np.uint8).tobytes(), 6)


BYTES = N * N + 2 * M * M


def decode(raw):
    """-> tone (N x N), warmth and paint left (M x M)."""
    a = np.frombuffer(gzip.decompress(raw), np.uint8).astype(np.float32)
    return ((a[:N * N].reshape(N, N) - 128) / SCALE, (a[N * N:N * N + M * M].reshape(M, M) - 128) / SCALE,
            a[N * N + M * M:].reshape(M, M) / 255)


def photo(cid):
    """The chunk's aerial with a margin from its neighbours, rows south to north, 25 cm cells."""
    from PIL import Image
    size, cx, cy = map(int, cid.split(':'))
    if size != N * CELL or not detail.ortho_path(cid):
        return None
    out = np.zeros((N + 2 * P, N + 2 * P, 3), np.uint8)
    seen = np.zeros(out.shape[:2], bool)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            path = detail.ortho_path(f'{size}:{cx + dx}:{cy + dy}')
            if not path:
                continue
            with Image.open(path) as im:
                im = im.convert('RGB')
                a = np.asarray(im if im.size == (N, N) else im.resize((N, N), Image.BOX))[::-1]
            y0, x0 = P + dy * N, P + dx * N
            ys, xs = slice(max(y0, 0), min(y0 + N, len(out))), slice(max(x0, 0), min(x0 + N, len(out)))
            out[ys, xs] = a[ys.start - y0:ys.stop - y0, xs.start - x0:xs.stop - x0]
            seen[ys, xs] = True
    return out, seen


def build(cid, snapshot=None):
    got = photo(cid)
    if got is None:
        return None
    rgb, seen = got
    paved = np.where(seen, relief.paved_mask(cid, snapshot=snapshot, fetch=CELL, pad=PAD), 0)
    inner = (slice(P, P + N),) * 2
    tone, warm, known = measure(rgb, paved)
    left = paint_left(rgb, paved, markings(cid, snapshot), tone)
    return encode(*(a[inner] for a in (tone, warm, known, left)))


def saved(path, src):
    try:
        if path.stat().st_mtime >= src.stat().st_mtime:
            raw = gzip.decompress(path.read_bytes())
            return raw if len(raw) == BYTES else None
    except (OSError, EOFError):  # missing or cut short: make it again
        pass
    return None


def read(cid):
    """Raw BYTES of a chunk (made on first use), or None where there is no aerial photo."""
    path, src = chunk_path(cid), detail.ortho_path(cid)
    if not src:
        return None
    raw = saved(path, src)
    if raw is None:
        with _lock:  # one at a time: a new world asks for many at once
            raw = saved(path, src)
            if raw is None:
                packed = build(cid)
                if packed is None:
                    return None
                path.parent.mkdir(parents=True, exist_ok=True)
                downloader.atomic_write(path, packed)
                raw = gzip.decompress(packed)
    return raw
