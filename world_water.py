"""Rivers, waterfalls and bridge decks from LiDAR terrain and OpenStreetMap (approximate).

Per detail chunk this derives, on the chunk's 2 m terrain grid (heights relative to
``world_detail.ELEV_REF`` like ``terrain_cm``):

* **water level**: inside mapped water polygons the LiDAR ground surface is the water
  surface (or an interpolation across it). A low-percentile filter over a 6 m window turns
  it into a level surface per reach; where the surface drops steeply between reaches (High
  Falls: ~25 m over a few metres) the same surface becomes the falling-water curtain.
* **bed**: a riverbed below the surface, deeper away from the shore (up to ``MAX_DEPTH``) so
  a player can swim; shallow over the crest of a fall.
* **flow**: downstream direction of the nearest mapped river/canal centreline (OSM ways are
  drawn downstream) at a typical speed; down the slope and fast on falling water.
* **foam**: white water on falling water and in the plunge pool below it.
* **falls / plunges**: each steep drop of at least ``MIN_DROP`` metres, and points along
  its foot where spray rises.
* **bridges**: decks for mapped bridges (``bridge=*`` ways, joined into spans), with end
  heights from the terrain on the rims and a straight deck between them.

All of this is an estimate from public data (USGS 3DEP LiDAR, OSM): levels, depths and flow
speeds are not surveyed. ``attach_bytes`` adds the result to a detail chunk payload once
(``water_version``), like ``world_trees`` does for trees.
"""
import base64
import json
import math

VERSION = 2  # 2: bridge profiles follow measured LiDAR deck heights
NONE = -32768          # int16 "no water" marker
WINDOW = 2             # nodes each side (2 m grid -> 10 m window) for the level median
STEEP = 0.45           # surface rise/run above which the water is falling
MIN_DROP = 2.0         # m: smaller steps are rapids, not falls
MAX_DEPTH = 3.5        # m
RIVER_SPEED = {'river': 0.7, 'canal': 0.45, 'stream': 0.5, 'ditch': 0.3, 'drain': 0.3}
FALL_SPEED = 4.0       # m/s on falling water (plus gravity in the game)
RIM_RADIUS = 6.0       # m around a bridge end used for the rim height
PIER_SPACING = 30.0    # m between piers/trestle bents where the deck stands high
PIER_CLEARANCE = 4.0   # m of deck height above ground before piers are drawn
PATH_WIDTH = 3.5       # m deck width of a footway/cycleway bridge without a width tag
FLOW_SCALE = 10        # flow stored as int8 in 0.1 m/s
FLOW_COLOR = 8.0       # m/s mapped to vertex colour 0..1 for Unreal

# Reference-matched bridge looks (approximations from Wikimedia Commons photographs, keyed
# by the OSM wikidata tag). Pont de Rennes: teal steel deck truss on lattice trestle bents,
# blue railings and lamp posts (photo: Pont_De_Rennes_Bridge_Rochester_NY.jpg, atlas #34).
BRIDGE_LOOKS = {
    'Q7228001': {'style': 'truss_trestle', 'steel': '#3e8a86', 'rail': '#2f5d93', 'deck': '#b9b4a8', 'lamps': 24.0,
                 'note': 'approximate: colours and member layout read from a Commons photo, not measured'},
}


def _b64(array):
    return base64.b64encode(array.tobytes()).decode('ascii')


def _water_polygons(features):
    from shapely.geometry import shape
    out = []
    for f in features:
        tags = f.get('tags') or {}
        if f.get('kind') != 'water' or not f.get('geometry'):
            continue
        if tags.get('waterway') in ('dam', 'weir', 'lock_gate') or tags.get('tunnel') not in (None, 'no') or tags.get('covered') == 'yes':
            continue
        try:
            g = shape(f['geometry'])
        except Exception:  # noqa: BLE001
            continue
        if g.geom_type in ('Polygon', 'MultiPolygon') and g.is_valid and not g.is_empty:
            out.append(g)
    return out


def _centrelines(features):
    from shapely.geometry import LineString
    out = []
    for f in features:
        tags = f.get('tags') or {}
        kind = tags.get('waterway')
        pts = f.get('points') or []
        if f.get('kind') == 'water' and kind in RIVER_SPEED and len(pts) > 1 and not f.get('geometry', {}).get('type', '').endswith('Polygon'):
            line = LineString(pts)
            if line.length > 1:
                out.append((line, RIVER_SPEED[kind]))
    return out


def _terrain(cid):
    """Terrain heights (n x n, metres relative to ELEV_REF, row = north index) or None."""
    import numpy as np
    import world_detail as detail
    path = detail.detail_root() / 'chunks' / f'{detail.chunk_name(cid)}.json'
    if not path.is_file():
        return None
    d = json.loads(path.read_bytes())
    n = d['n']
    return np.frombuffer(base64.b64decode(d['terrain_cm']), dtype='<i2').reshape(n, n).astype('f4') / 100.0, d


def mosaic(cid, terrain_of=_terrain, r=1, deck=False):
    """(2r+1)^2 chunk terrain around ``cid`` as one grid: (heights with NaN gaps, x0, y0, grid, n).
    With ``deck`` the grid holds measured bridge-deck heights (LiDAR class 17) instead, NaN elsewhere."""
    import numpy as np
    size, cx, cy = map(int, cid.split(':'))
    centre = terrain_of(cid)
    if centre is None:
        return None
    n, grid = centre[1]['n'], centre[1]['grid']
    m, w = n - 1, 2 * r + 1
    big = np.full((w * m + 1, w * m + 1), np.nan, dtype='f4')
    for dj in range(-r, r + 1):
        for di in range(-r, r + 1):
            t = centre if (di, dj) == (0, 0) else terrain_of(f'{size}:{cx + di}:{cy + dj}')
            if t is None or t[1]['n'] != n:
                continue
            if deck:
                raw = t[1].get('deck_cm')
                if not raw:
                    continue
                a = np.frombuffer(base64.b64decode(raw), dtype='<i2').reshape(n, n)
                vals = np.where(a == NONE, np.nan, a / 100.0).astype('f4')
            else:
                vals = t[0]
            sub = big[(dj + r) * m:(dj + r) * m + n, (di + r) * m:(di + r) * m + n]
            big[(dj + r) * m:(dj + r) * m + n, (di + r) * m:(di + r) * m + n] = np.where(np.isnan(vals), sub, vals)
    return big, cx * size - r * size, cy * size - r * size, grid, n


def _shift(a, dj, di):
    """out[r, c] = a[r + dj, c + di] (NaN beyond the edge)."""
    import numpy as np
    out = np.full(a.shape, np.nan, dtype='f4')
    H, W = a.shape
    out[max(0, -dj):H - max(0, dj), max(0, -di):W - max(0, di)] = a[max(0, dj):H - max(0, -dj), max(0, di):W - max(0, -di)]
    return out


def surface(T, wet):
    """Water level per wet node (NaN elsewhere) from terrain T and a wet mask."""
    import numpy as np
    from numpy.lib.stride_tricks import sliding_window_view
    vals = np.where(wet, T, np.nan)
    pad = np.pad(vals, WINDOW, constant_values=np.nan)
    win = sliding_window_view(pad, (2 * WINDOW + 1, 2 * WINDOW + 1))
    level = np.full(T.shape, np.nan, dtype='f4')
    rows, cols = np.nonzero(wet & ~np.isnan(T))
    if len(rows):
        # A median keeps the steps between reaches (falls, dams) sharp while removing
        # single-node LiDAR noise and rocks.
        level[rows, cols] = np.nanmedian(win[rows, cols].reshape(len(rows), -1), axis=1)
    return level


def slope(level, grid):
    """Largest surface drop to a wet neighbour per metre (0 where flat or dry)."""
    import numpy as np
    s = np.zeros(level.shape, dtype='f4')
    for dj, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
        d = grid * math.hypot(dj, di)
        for sign in (1, -1):
            nb = _shift(level, sign * dj, sign * di)
            diff = np.abs(level - nb) / d
            s = np.fmax(s, np.where(np.isnan(diff), 0, diff))
    return s


def _components(mask):
    """Connected components (8-neighbour) of a boolean grid: list of (rows, cols) arrays."""
    import numpy as np
    seen = np.zeros(mask.shape, dtype=bool)
    H, W = mask.shape
    out = []
    for r0, c0 in zip(*np.nonzero(mask)):
        if seen[r0, c0]:
            continue
        stack, rows, cols = [(r0, c0)], [], []
        seen[r0, c0] = True
        while stack:
            r, c = stack.pop()
            rows.append(r)
            cols.append(c)
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    rr, cc = r + dr, c + dc
                    if 0 <= rr < H and 0 <= cc < W and mask[rr, cc] and not seen[rr, cc]:
                        seen[rr, cc] = True
                        stack.append((rr, cc))
        out.append((np.array(rows), np.array(cols)))
    return out


def model(T, x0, y0, grid, features):
    """Water model on a terrain grid (T: rows north, metres). Returns dict of numpy arrays + lists."""
    import numpy as np
    import shapely
    from shapely.ops import unary_union
    polys = _water_polygons(features)
    H, W = T.shape
    xs = x0 + np.arange(W) * grid
    ys = y0 + np.arange(H) * grid
    X, Y = np.meshgrid(xs, ys)
    empty = {'level': np.full(T.shape, np.nan, 'f4')}
    if not polys:
        return empty
    water = unary_union(polys)
    wet = shapely.contains_xy(water.buffer(grid * .5), X, Y)
    if not wet.any():
        return empty
    level = surface(T, wet)
    wet = ~np.isnan(level)
    s = slope(level, grid)
    steep = wet & (s > STEEP)
    falls, plunges, keep_steep = [], [], np.zeros_like(steep)
    for rows, cols in _components(steep):
        top, bottom = float(np.nanmax(level[rows, cols])), float(np.nanmin(level[rows, cols]))
        if top - bottom < MIN_DROP:
            continue
        keep_steep[rows, cols] = True
        falls.append({'x': round(float(X[rows, cols].mean()), 1), 'y': round(float(Y[rows, cols].mean()), 1),
                      'top': round(top, 2), 'bottom': round(bottom, 2), 'cells': int(len(rows))})
        # Foot of the fall: steep nodes next to calm water at the bottom.
        for r, c in zip(rows, cols):
            if level[r, c] > bottom + 3:
                continue
            nb = [(r + a, c + b) for a in (-1, 0, 1) for b in (-1, 0, 1) if 0 <= r + a < H and 0 <= c + b < W]
            if any(wet[p] and not steep[p] and level[p] <= bottom + 1 for p in nb):
                plunges.append([round(float(X[r, c]), 1), round(float(Y[r, c]), 1), round(bottom, 2)])
    steep = keep_steep
    # Depth grows away from the shore; shallow on and just above falling water.
    pts = shapely.points(X[wet], Y[wet])
    shore = shapely.distance(water.boundary, pts)
    depth = np.zeros(T.shape, 'f4')
    depth[wet] = np.clip(.5 + .22 * shore, .5, MAX_DEPTH)
    near_fall = np.zeros(T.shape, bool)
    if steep.any():
        fall_pts = shapely.multipoints(np.column_stack([X[steep], Y[steep]]))
        d_fall = np.full(T.shape, np.inf, 'f4')
        d_fall[wet] = shapely.distance(fall_pts, pts)
        near_fall = wet & (d_fall < 4) & (level >= np.nanmin(level[steep]) + 2)
        bottom_of = np.nanmin(level[steep])
        foam = np.where(wet, np.clip(1 - d_fall / 35, 0, 1) ** 1.5, 0)
        foam = np.where(level > bottom_of + 3, np.where(d_fall < 3, .5, 0), foam)  # above the crest: only a lip
        foam = np.fmax(foam, np.where(steep, 1, 0))
    else:
        foam = np.zeros(T.shape, 'f4')
    depth[steep | near_fall] = .3
    bed = np.where(wet, np.fmin(T, level - depth), np.nan)
    # Flow: nearest centreline downstream; down the slope on falling water.
    u = np.zeros(T.shape, 'f4')
    v = np.zeros(T.shape, 'f4')
    lines = _centrelines(features)
    if lines:
        best = np.full(len(pts), np.inf)
        for line, speed in lines:
            dist = shapely.distance(line, pts)
            at = shapely.line_locate_point(line, pts)
            a = shapely.line_interpolate_point(line, np.clip(at - 1, 0, line.length))
            b = shapely.line_interpolate_point(line, np.clip(at + 1, 0, line.length))
            tx, ty = shapely.get_x(b) - shapely.get_x(a), shapely.get_y(b) - shapely.get_y(a)
            L = np.hypot(tx, ty)
            L[L == 0] = 1
            take = (dist < best) & (dist < 400)
            best = np.where(take, dist, best)
            uu, vv = u[wet], v[wet]
            uu[take] = (tx / L * speed)[take]
            vv[take] = (ty / L * speed)[take]
            u[wet], v[wet] = uu, vv
    if steep.any():
        gy, gx = np.gradient(np.where(wet, level, np.nanmean(level[wet])), grid)
        g = np.hypot(gx, gy)
        g[g == 0] = 1
        speed = FALL_SPEED + 2 * np.clip(s, 0, 3)
        u = np.where(steep, -gx / g * speed, u)
        v = np.where(steep, -gy / g * speed, v)
    return {'level': level, 'bed': bed, 'u': u, 'v': v, 'foam': foam, 'steep': steep, 'falls': falls, 'plunges': plunges}


def _deck_width(f, tags, outlines):
    from shapely.geometry import LineString
    try:
        w = float(tags.get('width'))
        if 1 < w < 60:
            return w
    except (TypeError, ValueError):
        pass
    line = LineString(f['points'])
    hw = tags.get('highway')
    path = hw in ('footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway')
    for poly in outlines:
        if line.length > 5 and line.intersection(poly).length > .8 * line.length:
            # A sidewalk inside a road bridge outline is only part of that deck.
            return round(max(2.5, min(7 if path else 40, 2 * poly.area / poly.length)), 1)
    if path:
        return PATH_WIDTH
    if tags.get('railway'):
        return 5.0
    try:
        lanes = float(tags.get('lanes'))
    except (TypeError, ValueError):
        lanes = 2
    return round(min(10, max(1, lanes)) * 3.3 + 3.6, 1)  # carriageway plus two narrow sidewalks


DECK_STEP = 4.0       # m between profile points of a bridge with measured deck heights
DECK_SMOOTH = 5       # profile points averaged (about 20 m): decks are smooth curves, LiDAR has cars and rails


def _measured(part, z0, z1, deck_at):
    """Deck profile from LiDAR deck returns along ``part``: points every DECK_STEP m, ends held at the rims,
    gaps filled linearly, smoothed. None when too little of the span was measured."""
    total = part.length
    n = max(2, int(math.ceil(total / DECK_STEP)) + 1)
    ss = [total * k / (n - 1) for k in range(n)]
    meas = []
    for s_ in ss:
        p = part.interpolate(s_)
        meas.append(deck_at(p.x, p.y, 2.5))
    if sum(v is not None for v in meas) < max(2, .3 * n):
        return None
    # Ends: the road on land (rim); measured points next to the ends blend into them over ~12 m.
    zs = list(meas)
    zs[0], zs[-1] = z0, z1
    known = [k for k, v in enumerate(zs) if v is not None]
    for k in range(n):
        if zs[k] is None:
            a = max(i for i in known if i < k); b = min(i for i in known if i > k)
            zs[k] = zs[a] + (zs[b] - zs[a]) * (k - a) / (b - a)
    h = DECK_SMOOTH // 2
    sm = [zs[0]] + [sum(zs[max(0, k - h):k + h + 1]) / len(zs[max(0, k - h):k + h + 1]) for k in range(1, n - 1)] + [zs[-1]]
    pts = []
    for k, s_ in enumerate(ss):
        p = part.interpolate(s_)
        pts.append([round(p.x, 2), round(p.y, 2), round(sm[k], 2)])
    return pts


def bridges(features, height_at, deck_at=None):
    """Bridge spans in world metres: [{id, name, points:[[x, y, z]], width, kind, look}]."""
    from shapely.geometry import LineString, shape
    from shapely.ops import linemerge
    outlines = []
    for f in features:
        if (f.get('tags') or {}).get('man_made') == 'bridge' and f.get('geometry'):
            try:
                g = shape(f['geometry'])
                if g.geom_type == 'Polygon' and g.is_valid:
                    outlines.append(g)
            except Exception:  # noqa: BLE001
                pass
    groups = {}
    for f in features:
        tags = f.get('tags') or {}
        pts = f.get('points') or []
        rail = tags.get('railway') in ('rail', 'light_rail', 'subway', 'tram', 'narrow_gauge')
        if tags.get('bridge') in (None, 'no') or len(pts) < 2 or not (f.get('kind') == 'road' or rail):
            continue
        if tags.get('highway') in ('construction', 'proposed') or tags.get('railway') in ('abandoned', 'razed', 'disused'):
            continue
        key = (tags.get('layer', '1'), 'path' if tags.get('highway') in ('footway', 'path', 'cycleway', 'pedestrian', 'steps') else 'rail' if tags.get('railway') else 'road')
        groups.setdefault(key, []).append(f)
    spans = []
    for (layer, kind), members in groups.items():
        lines = {f['id']: LineString(f['points']) for f in members}
        merged = linemerge(list(lines.values()))
        for part in (list(merged.geoms) if hasattr(merged, 'geoms') else [merged]):
            owners = [f for f in members if lines[f['id']].within(part.buffer(.05))]
            if owners:
                spans.append((layer, kind, part, owners))
    # A span end shared with another span (a junction out on the bridge) has no rim of its
    # own: it takes the mean of the anchored far ends of the spans meeting there.
    key = lambda p: (round(p[0], 1), round(p[1], 1))  # noqa: E731
    degree = {}
    for _, _, part, _ in spans:
        for p in (part.coords[0], part.coords[-1]):
            degree[key(p)] = degree.get(key(p), 0) + 1
    height = {}
    for _, _, part, _ in spans:
        for p in (part.coords[0], part.coords[-1]):
            if degree[key(p)] == 1:
                height[key(p)] = height_at(p[0], p[1], RIM_RADIUS)
    for _ in range(3):
        for j in [k for k, d in degree.items() if d > 1]:
            far = []
            for _, _, part, _ in spans:
                a, b = key(part.coords[0]), key(part.coords[-1])
                other = b if a == j else a if b == j else None
                if other is not None and height.get(other) is not None:
                    far.append(height[other])
            if far:
                height[j] = sum(far) / len(far)
    out = []
    for layer, kind, part, owners in spans:
        main = max(owners, key=lambda f: len(f['points']) and LineString(f['points']).length)
        tags = main.get('tags') or {}
        coords = list(part.coords)
        ends = [height.get(key(coords[0])), height.get(key(coords[-1]))]
        if ends[0] is None and ends[1] is None:
            continue
        z0 = ends[0] if ends[0] is not None else ends[1]
        z1 = ends[1] if ends[1] is not None else ends[0]
        total, run, pts = part.length or 1, 0.0, []
        measured = _measured(part, z0, z1, deck_at) if deck_at and kind != 'path' or deck_at and part.length > 30 else None
        if measured:
            pts = measured
        else:
            for i, (x, y) in enumerate(coords):
                if i:
                    run += math.hypot(x - coords[i - 1][0], y - coords[i - 1][1])
                pts.append([round(x, 2), round(y, 2), round(z0 + (z1 - z0) * run / total, 2)])
        profile = LineString([p[:2] for p in pts])
        zs = [p[2] for p in pts]
        cum = [0.0]
        for i in range(1, len(pts)):
            cum.append(cum[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))

        def deck_z(s_):
            for i in range(1, len(cum)):
                if cum[i] >= s_:
                    t = (s_ - cum[i - 1]) / ((cum[i] - cum[i - 1]) or 1)
                    return zs[i - 1] + (zs[i] - zs[i - 1]) * t
            return zs[-1]
        look = BRIDGE_LOOKS.get(tags.get('wikidata'))
        style = look['style'] if look else 'trestle' if tags.get('bridge') == 'trestle' else 'beam'
        spacing = PIER_SPACING * (.85 if style == 'truss_trestle' else 1)
        piers, s = [], spacing / 2 if total > spacing else total + 1
        while s < total - spacing / 3:
            p = part.interpolate(s)
            ground = height_at(p.x, p.y, 0)
            deck = deck_z(s)
            if ground is not None and deck - ground > PIER_CLEARANCE:
                piers.append([round(p.x, 2), round(p.y, 2), round(ground, 2), round(s, 1)])
            s += spacing
        out.append({'id': '+'.join(sorted(f['id'] for f in owners)), 'name': tags.get('name'), 'kind': kind,
                    'style': style, 'width': _deck_width(main, tags, outlines), 'layer': layer,
                    'points': pts, 'piers': piers, 'look': look})
    return out


def _grid_sampler(big, gx0, gy0, grid, mean=False):
    import numpy as np

    def at(x, y, radius=0.0):
        r = max(0, int(math.ceil(radius / grid)))
        c, rr = int(round((x - gx0) / grid)), int(round((y - gy0) / grid))
        H, W = big.shape
        win = big[max(0, rr - r):min(H, rr + r + 1), max(0, c - r):min(W, c + r + 1)]
        if win.size == 0 or np.all(np.isnan(win)):
            return None
        return float(np.nanmedian(win)) if mean else float(np.nanmax(win)) if r else float(np.nanmean(win))
    return at


def chunk(cid, features, terrain_of=_terrain):
    """Water and bridges for one detail chunk (payload fragment) or None without terrain."""
    import numpy as np
    m = mosaic(cid, terrain_of)
    if m is None:
        return None
    big, gx0, gy0, grid, n = m
    size, cx, cy = map(int, cid.split(':'))
    x0, y0 = cx * size, cy * size
    out = {'version': VERSION, 'n': n, 'grid': grid, 'origin': [x0, y0], 'water': None, 'falls': [], 'plunges': [], 'bridges': []}
    k = n - 1
    sl = (slice(k, k + n), slice(k, k + n))
    inside = lambda x, y: x0 <= x < x0 + size and y0 <= y < y0 + size  # noqa: E731
    res = model(big, gx0, gy0, grid, features)
    level = res['level'][sl]
    if not np.all(np.isnan(level)):
        wet = ~np.isnan(level)
        enc = lambda a: np.where(wet, np.round(a[sl] * 100), NONE).astype('<i2')  # noqa: E731
        flow = np.stack([np.clip(np.round(res[c][sl] * FLOW_SCALE), -127, 127) for c in ('u', 'v')], axis=-1).astype('i1')
        out['water'] = {'level_cm': _b64(np.where(wet, np.round(level * 100), NONE).astype('<i2')), 'bed_cm': _b64(enc(res['bed'])),
                        'flow': _b64(flow), 'foam': _b64(np.round(np.clip(res['foam'][sl], 0, 1) * 255).astype('u1')),
                        'steep': _b64(res['steep'][sl].astype('u1')), 'wet_nodes': int(wet.sum())}
        out['falls'] = [f for f in res['falls'] if inside(f['x'], f['y'])]
        out['plunges'] = [p for p in res['plunges'] if inside(p[0], p[1])]
    # Bridges are measured on a 5 x 5 chunk window so every chunk a bridge crosses computes the same profile.
    wide = mosaic(cid, terrain_of, r=2)
    sample = _grid_sampler(wide[0], wide[1], wide[2], grid) if wide else _grid_sampler(big, gx0, gy0, grid)
    dm = mosaic(cid, terrain_of, r=2, deck=True)
    deck_at = _grid_sampler(dm[0], dm[1], dm[2], grid, mean=True) if dm is not None and not np.all(np.isnan(dm[0])) else None
    from shapely.geometry import LineString, box
    cell = box(x0, y0, x0 + size, y0 + size)
    for b in bridges(features, sample, deck_at):
        if LineString([p[:2] for p in b['points']]).buffer(b['width'] / 2 + 1).intersects(cell):
            out['bridges'].append(b)
    return out


def attach_payload(payload, cid, features, terrain_of=_terrain):
    if payload.get('water_version') == VERSION:
        return False
    w = chunk(cid, features, terrain_of)
    payload['hydro'] = w
    payload['water_version'] = VERSION
    return True


def attach_bytes(raw, cid):
    """Detail chunk bytes with the water/bridge model; unchanged when present or no snapshot."""
    import world_store as store
    import world_trees
    if raw is None or f'"water_version":{VERSION}'.encode() in raw:
        return raw, False
    snapshot = store.active()
    if not snapshot:
        return raw, False
    payload = json.loads(raw)
    if not attach_payload(payload, cid, world_trees.neighbourhood_features(snapshot, cid)):
        return raw, False
    return json.dumps(payload, separators=(',', ':')).encode(), True


def decode(hydro):
    """numpy arrays from a chunk's 'hydro' fragment (for exports and tests)."""
    import numpy as np
    if not hydro or not hydro.get('water'):
        return None
    n, w = hydro['n'], hydro['water']
    arr = lambda key, dt: np.frombuffer(base64.b64decode(w[key]), dtype=dt)  # noqa: E731
    level = arr('level_cm', '<i2').reshape(n, n)
    wet = level != NONE
    return {'wet': wet, 'level': np.where(wet, level / 100.0, np.nan), 'bed': np.where(wet, arr('bed_cm', '<i2').reshape(n, n) / 100.0, np.nan),
            'flow': arr('flow', 'i1').reshape(n, n, 2) / FLOW_SCALE, 'foam': arr('foam', 'u1').reshape(n, n) / 255.0,
            'steep': arr('steep', 'u1').reshape(n, n).astype(bool)}


# ---------------------------------------------------------------------------
# Export (Blender/Unreal): chunk-local water grid, swim volumes, bridges, riverbed carving.
SWIM_MIN_NODES = 12


def volumes(dec, x0, y0, grid):
    """Swim volumes per level reach (calm water, not falls): [cx, cy, yaw_deg, length, width,
    z_bottom, z_surface] in chunk-local metres; a rotated box around each reach."""
    import numpy as np
    from shapely.geometry import MultiPoint
    out = []
    for rows, cols in _components(dec['wet'] & ~dec['steep']):
        if len(rows) < SWIM_MIN_NODES:
            continue
        pts = MultiPoint([(c * grid, r * grid) for r, c in zip(rows, cols)])
        rect = pts.minimum_rotated_rectangle.buffer(grid * .75, join_style=2).minimum_rotated_rectangle
        xy = list(rect.exterior.coords)[:4]
        e1 = (xy[1][0] - xy[0][0], xy[1][1] - xy[0][1])
        e2 = (xy[2][0] - xy[1][0], xy[2][1] - xy[1][1])
        L1, L2 = math.hypot(*e1), math.hypot(*e2)
        yaw = math.degrees(math.atan2(e1[1], e1[0]))
        c = rect.centroid
        surface = float(np.nanmedian(dec['level'][rows, cols]))
        bottom = float(np.nanmin(dec['bed'][rows, cols])) - .5
        out.append([round(c.x, 2), round(c.y, 2), round(yaw, 2), round(L1, 2), round(L2, 2), round(bottom, 2), round(surface, 2)])
    return out


def export_chunk(hydro, origin, terrain):
    """Blender input fragment for a chunk; lowers ``terrain['heights']`` to the riverbed in place.
    water: {n, grid, level: [float|None], color: [[foam, steep, u, v]]} (flow mapped 0..1 from
    +-FLOW_COLOR m/s), volumes (see ``volumes``), bridges in chunk-local metres."""
    x0, y0 = origin
    out = {'water': None, 'volumes': [], 'bridges': []}
    if not hydro:
        return out
    dec = decode(hydro)
    if dec is not None:
        n, grid = hydro['n'], hydro['grid']
        if terrain and terrain['n'] == n:
            h = terrain['heights']
            for k, b in enumerate(dec['bed'].ravel().tolist()):
                if b == b:
                    h[k] = round(min(h[k], b), 2)
        lv = dec['level'].ravel().tolist()
        fl = dec['flow'].reshape(-1, 2).tolist()
        fo, st = dec['foam'].ravel().tolist(), dec['steep'].ravel().tolist()
        out['water'] = {'n': n, 'grid': grid, 'level': [round(v, 2) if v == v else None for v in lv],
                        'color': [[round(fo[k], 3), 1.0 if st[k] else 0.0, round(min(1, max(0, .5 + fl[k][0] / (2 * FLOW_COLOR))), 3),
                                   round(min(1, max(0, .5 + fl[k][1] / (2 * FLOW_COLOR))), 3)] for k in range(n * n)]}
        out['volumes'] = volumes(dec, x0, y0, grid)
    for b in hydro.get('bridges') or []:
        out['bridges'].append(dict(b, points=[[round(p[0] - x0, 2), round(p[1] - y0, 2), p[2]] for p in b['points']],
                                   piers=[[round(p[0] - x0, 2), round(p[1] - y0, 2), *p[2:]] for p in b.get('piers', [])]))
    return out


def keep_tree(tree, hydro_dec, origin, grid, bridges, ground):
    """False for LiDAR "trees" in the river or on a bridge deck (spray, rapids, bridge steel)."""
    from shapely.geometry import LineString, Point
    x, y, h = tree[0], tree[1], tree[2]
    if hydro_dec is not None:
        n = hydro_dec['wet'].shape[0]
        i, j = round(x / grid), round(y / grid)
        if 0 <= i < n and 0 <= j < n and hydro_dec['wet'][j, i]:
            return False
    for b in bridges:
        line = LineString([p[:2] for p in b['points']])
        if line.distance(Point(x, y)) <= b['width'] / 2 + 2:
            s = line.project(Point(x, y)) / (line.length or 1)
            deck = b['points'][0][2] + (b['points'][-1][2] - b['points'][0][2]) * s
            if ground(x, y) + h >= deck - 6:
                return False
    return True
