"""The Erie Canal at its summer level (pure numpy, works on finished map squares).

The LiDAR flight saw the canal drained for the winter: the grid held a stream at the bottom of a ditch, and its walls looked like waterfalls. In the
boating season the water is still. Level: the Historic American Engineering Record (HAER NY-456) gives 6 ft of clearance under the lowered Fairport lift
bridge; the LiDAR deck there is -6.7 m at the low end, so the water stands at about -9.0 m. The pool between the locks at Pittsford and Macedon is level.
"""
import base64

import numpy as np

POOLS = [(4000.0, 40000.0, -9.0)]            # game x from, to, water level in game metres (elevation - 150 m)
NONE = -32768


# Bridges with a hand-made model: the map draws only their decks. Widths: 36.7 ft of roadway (National Bridge Inventory), walks estimated from photographs.
MODELLED = {
    'osm-way-20120749': {'width': 11.8, 'look': {'deck': '#5f3a2e', 'bare': 1}},
    'osm-way-960916575': {'width': 2.8, 'look': {'deck': '#5f3a2e', 'top': '#6d4138', 'bare': 1}},
    'osm-way-960916576': {'width': 2.8, 'look': {'deck': '#5f3a2e', 'top': '#6d4138', 'bare': 1}},
}
REACH = 5.0                                  # metres the walks run on at each end, to meet the sidewalks (the mapped lines stop at the canal wall)


def dress(hydro, ground=None):
    """Marks the decks that belong to a hand-made bridge. Returns how many."""
    k = 0
    for b in (hydro or {}).get('bridges') or []:
        if b['id'] in MODELLED:
            p = b['points']
            if b['kind'] == 'path' and not (b.get('look') or {}).get('bare'):
                for q, r, at in ((p[0], p[1], 0), (p[-1], p[-2], len(p) + 1)):
                    d = float(np.hypot(q[0] - r[0], q[1] - r[1])) or 1.0
                    p.insert(at, [round(q[0] + (q[0] - r[0]) / d * REACH, 2), round(q[1] + (q[1] - r[1]) / d * REACH, 2), q[2]])
                    if ground:
                        p[at if at == 0 else -1][2] = round(min(q[2], ground(*p[at if at == 0 else -1][:2]) + .1), 2)
                        q[2] = round(min(q[2], max(ground(*q[:2]) + .3, r[2] - .25)), 2)
            b.update(MODELLED[b['id']], piers=[])
            k += 1
    return k


def ground_of(d):
    """Terrain height lookup for one square's detail record."""
    t, n, g, (x0, y0) = np.frombuffer(base64.b64decode(d['terrain_cm']), '<i2').reshape(d['n'], d['n']), d['n'], d['grid'], d['origin']
    return lambda x, y: float(t[min(n - 1, max(0, round((y - y0) / g))), min(n - 1, max(0, round((x - x0) / g)))]) / 100


def inside(X, Y, ring):
    hit = np.zeros(X.shape, bool)
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if ay == by:
            continue
        hit ^= ((ay > Y) != (by > Y)) & (X < (bx - ax) * (Y - ay) / (by - ay) + ax)
    return hit


def crosses(line, ring):
    """Does a canal centre line run through this outline?"""
    pts = []
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        n = max(2, int(np.hypot(bx - ax, by - ay) / 4))
        pts += [(ax + (bx - ax) * i / n, ay + (by - ay) * i / n) for i in range(n + 1)]
    P = np.array(pts)
    return inside(P[:, 0], P[:, 1], ring).mean() > .05


def calm(hydro, features):
    """Changes a square's 'hydro' in place. Returns the number of grid points that are now still canal water."""
    pool = next((q for q in POOLS if q[0] <= hydro['origin'][0] < q[1]), None) if hydro else None
    lines = [[p[:2] for p in f['points']] for f in features if f['kind'] == 'water' and (f.get('tags') or {}).get('waterway') == 'canal']
    if not pool or not lines:
        return 0
    rings = [[p[:2] for p in f['points']] for f in features if f['kind'] == 'water' and (f.get('tags') or {}).get('natural') == 'water' and len(f['points']) > 3]
    rings = [r[:-1] if r[0] == r[-1] else r for r in rings]
    rings = [r for r in rings if any(crosses(q, r) for q in lines)]
    if not rings:
        return 0
    n, g, (x0, y0) = hydro['n'], hydro['grid'], hydro['origin']
    X, Y = np.meshgrid(x0 + np.arange(n) * g, y0 + np.arange(n) * g)
    mask = np.zeros((n, n), bool)
    for r in rings:
        mask |= inside(X, Y, r)
    w = hydro.get('water')
    get = lambda k, t, s: np.frombuffer(base64.b64decode(w[k]), t).reshape(s).copy() if w else None      # noqa: E731
    level = get('level_cm', '<i2', (n, n)) if w else np.full((n, n), NONE, '<i2')
    bed = get('bed_cm', '<i2', (n, n)) if w else level.copy()
    flow = get('flow', 'i1', (n, n, 2)) if w else np.zeros((n, n, 2), 'i1')
    foam = get('foam', 'u1', (n, n)) if w else np.zeros((n, n), 'u1')
    steep = get('steep', 'u1', (n, n)) if w else np.zeros((n, n), 'u1')
    top = round(pool[2] * 100)
    near = mask.copy()
    for dj in range(-3, 4):                                       # stray "water" on the banks right beside the canal belongs to it
        for di in range(-3, 4):
            near |= np.roll(np.roll(mask, dj, 0), di, 1)
    stray = near & ~mask & (level != NONE)
    level[stray], bed[stray] = NONE, NONE
    bed[mask] = np.minimum(np.where(bed[mask] == NONE, top - 360, bed[mask]), top - 210)
    level[mask] = top
    for a in (flow, foam, steep):
        a[near] = 0
    enc = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')                   # noqa: E731
    hydro['water'] = {'level_cm': enc(level), 'bed_cm': enc(bed), 'flow': enc(flow), 'foam': enc(foam), 'steep': enc(steep), 'wet_nodes': int((level != NONE).sum())}
    at = lambda x, y: bool(near[min(n - 1, max(0, round((y - y0) / g))), min(n - 1, max(0, round((x - x0) / g)))])  # noqa: E731
    hydro['falls'] = [f for f in hydro['falls'] if not at(f['x'], f['y'])]
    hydro['plunges'] = [p for p in hydro['plunges'] if not at(p[0], p[1])]
    return int(mask.sum())


if __name__ == '__main__':
    # python canal_calm.py MAPDIR : brings an already published map up to date
    import glob
    import gzip
    import json
    import sys
    total = 0
    for f in sorted(glob.glob(sys.argv[1] + '/detail/*.json.gz')):
        d = json.load(gzip.open(f))
        if not d.get('hydro'):
            continue
        k = calm(d['hydro'], json.load(gzip.open(f.replace('/detail/', '/chunks/')))['features']) + dress(d['hydro'], ground_of(d))
        if k:
            total += k
            with open(f, 'wb') as h:
                h.write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 9, mtime=0))
            print(f.split('/')[-1], k)
    print('canal points', total)
