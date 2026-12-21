"""Conservative height fallback from local USGS EPT points. No runtime downloads."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path

SOURCE = 'NY_FEMAR2_Central_3_2018'
LABEL = 'USGS 3DEP 2018 roof estimate'
TABLE = Path(__file__).with_name('rochester_heights.json')


def signature(f):
    geometry = f.get('geometry') or {'type': 'Polygon', 'coordinates': [f['points']]}
    raw = json.dumps(geometry, sort_keys=True, separators=(',', ':')).encode()
    return hashlib.sha256(raw).hexdigest()[:20]


@lru_cache(maxsize=1)
def records():
    if not TABLE.exists():
        return {}
    return json.loads(TABLE.read_text(encoding='utf8'))['buildings']


def fallback(f):
    if f.get('height_status') != 'placeholder estimate':
        return None
    row = records().get(f.get('id'))
    if not row or row['shape'] != signature(f):
        return None
    tags = f.get('tags') or {}
    if any(tags.get(k) for k in ('height', 'building:levels', 'start_date', 'construction')):
        return None
    if tags.get('building') in ('construction', 'roof', 'ruins', 'demolished'):
        return None
    return row['m']


def resolve(f, local):
    if local and local[0] is not None:
        return float(local[0]), 'lidar' if local[2] == 'lidar' else 'osm'
    height = fallback(f)
    if height is not None:
        return height, LABEL
    return float(f.get('height_m') or 6), 'osm'


def estimate(poly, samples):
    """Require a solid, spatially distributed roof above nearby classified ground."""
    import numpy as np
    import shapely
    x, y, z, classification, single = samples.T
    ground = z[(classification == 2) & ~shapely.contains_xy(poly, x, y)]
    if len(ground) < 10 or np.ptp(np.percentile(ground, [10, 90])) > 2.5:
        return None
    base = np.median(ground)
    core = poly.buffer(-.85)
    if core.is_empty or core.area < 15:
        return None
    inside = shapely.contains_xy(core, x, y)
    roof = inside & (classification == 1) & (single == 1) & (z > base + 2)
    count = int(roof.sum())
    if count < max(12, .66 * inside.sum(), .055 * core.area):
        return None
    cover = shapely.convex_hull(shapely.multipoints(np.column_stack((x[roof], y[roof]))))
    if cover.intersection(core).area < .51 * core.area:
        return None
    low, med, high = np.percentile(z[roof], [10, 50, 90]) - base
    if not 2.6 <= high <= 160 or high - low > 5 or high - med > 2.6:
        return None
    return dict(m=round(float(high), 1), roof=count, ground=len(ground))


def build(features, paths):
    """Process local LAZ files in Web Mercator, one tile in memory at a time."""
    import laspy
    import numpy as np
    import pyproj
    import shapely
    import world_store as store
    from shapely.geometry import shape
    origin = store.projection()[1]
    convert = pyproj.Transformer.from_crs(3857, store.CRS, always_xy=True)
    polys = [shape(f['geometry']) for f in features]
    tree = shapely.STRtree(polys)
    hits = {}
    for path in paths:
        tile = laspy.read(path)
        x, y = convert.transform(np.asarray(tile.x), np.asarray(tile.y))
        x -= origin[0]
        y -= origin[1]
        points = np.column_stack((x, y, tile.z, tile.classification, tile.number_of_returns == 1))
        for i in tree.query(shapely.box(x.min(), y.min(), x.max(), y.max()).buffer(9)):
            poly = polys[i]
            if not poly.is_valid or features[i].get('height_status') != 'placeholder estimate':
                continue
            a, b, c, d = poly.bounds
            near = points[(x >= a-9) & (x <= c+9) & (y >= b-9) & (y <= d+9)]
            near = near[shapely.contains_xy(poly.buffer(9), near[:, 0], near[:, 1])]
            if len(near):
                hits.setdefault(i, []).append(near)
    rows = {}
    for i in sorted(hits):
        row = estimate(polys[i], np.concatenate(hits[i]))
        if row:
            f = features[i]
            rows[f['id']] = dict(shape=signature(f), **row)
    return {'source': SOURCE, 'credit': 'USGS 3DEP public domain. Footprints © OpenStreetMap contributors (ODbL).',
            'tiles': [p.stem for p in paths], 'buildings': rows}


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description='Build fallback heights from cached Rochester EPT tiles')
    parser.add_argument('footprints', type=Path, help='Mapped input features, one JSON object per line')
    parser.add_argument('directory', type=Path, help='Local NY_FEMAR2_Central_3_2018 EPT .laz directory')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    with args.footprints.open(encoding='utf8') as src:
        result = build([json.loads(line) for line in src], sorted(args.directory.glob('*.laz')))
    if not result['buildings']:
        parser.error('No supported measurements')
    args.output.write_text(json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n', encoding='utf8')
    print(len(result['buildings']), 'height estimates')
