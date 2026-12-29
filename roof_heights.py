"""Houses under trees (pure standard library, works on finished map squares).

The height of a building is the top of the LiDAR points inside its outline. Where a tree hangs over a small house that is the tree, so a bungalow became a
four-storey tower. A house, garage or shed that comes out taller than its kind can be gets a typical height instead, marked as an estimate. Real tall
buildings are not touched: only outlines tagged as homes or outbuildings, plus untagged outlines smaller than a two-car garage.
"""
HOMES = {'house', 'detached', 'semidetached_house', 'bungalow', 'terrace', 'residential', 'cabin'}
SMALL = {'garage', 'garages', 'carport', 'shed', 'hut'}


def area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def chance(name):
    """0..1, always the same for the same building."""
    h = 2166136261
    for c in name.encode():
        h = (h ^ c) * 16777619 & 0xffffffff
    return (h >> 7) % 1000 / 999


def typical(feature, height):
    """A believable height for a feature whose measured one is a tree, or None when the measured height can stand."""
    kind, a = (feature.get('tags') or {}).get('building'), area(feature['points'])
    if a > 420:
        return None
    r = chance(feature['id'])
    if kind in SMALL or (kind == 'yes' and a < 55):
        return round(3.4 + min(a, 60) / 60 + .4 * r, 1) if height > 5.6 else None
    if kind in HOMES:
        return round((6.2 if a < 90 else 7.2) + 1.9 * r, 1) if height > 10.8 else None
    return None


def tame(detail, features):
    """Changes the 'heights' of one square's detail record in place. Returns the ids that changed."""
    out, heights = [], (detail or {}).get('heights') or {}
    for f in features:
        v = heights.get(f['id'])
        if f['kind'] != 'building' or not v or not v[0]:
            continue
        h = typical(f, v[0])
        if h is not None:
            heights[f['id']] = [h, v[1], 'estimated: a tree covers the roof']
            (detail.get('roof_profiles') or {}).pop(f['id'], None)
            out.append(f['id'])
    return out


if __name__ == '__main__':
    # python roof_heights.py MAPDIR : brings an already published map up to date
    import glob
    import gzip
    import json
    import os
    import sys
    n = set()
    for f in sorted(glob.glob(sys.argv[1] + '/chunks/*.json.gz')):
        g = f.replace('/chunks/', '/detail/')
        if not os.path.exists(g):
            continue
        d = json.load(gzip.open(g))
        k = tame(d, json.load(gzip.open(f))['features'])
        if k:
            n.update(k)
            with open(g, 'wb') as h:
                h.write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 9, mtime=0))
    m = sys.argv[1] + '/massing.json.gz'
    if n and os.path.exists(m):
        d = json.load(gzip.open(m))
        for k in n:
            (d.get('buildings') or {}).pop(k, None)
        with open(m, 'wb') as h:
            h.write(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 9, mtime=0))
    print('roofs under trees', len(n))
