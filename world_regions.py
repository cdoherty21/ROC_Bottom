"""Game world area: the Rochester Metropolitan Planning Area, by town, city and village.

Design reference: Genesee Transportation Council, "Rochester Metropolitan Planning
Area" map (April 2015). Towns (white on that map) are the surrounding areas;
cities and villages (dark yellow) are the centres to develop first. The map image
itself is not stored in the repository; this module rebuilds the same layers from
public-domain U.S. Census Bureau cartographic boundary files (2024, 1:500,000),
which are clipped to the Lake Ontario shoreline, so no lake water becomes playable
area.

Lakes and bays come from Census TIGER/Line 2024 area-water files (public domain).

Output (local, ``ROOT/regions/``): ``regions.json`` for Studio and the games
(simplified rings in world metres), ``area.wkb`` (exact union used to clip the
world), and the downloaded Census ZIPs.
"""
import json

import downloader
import world_store as store
from downloader import Policy

CENSUS = {'year': 2024, 'license': 'U.S. Census Bureau cartographic boundary files; U.S. public domain',
          'cousub': 'https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_36_cousub_500k.zip',
          'place': 'https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_36_place_500k.zip',
          'water': 'https://www2.census.gov/geo/tiger/TIGER2024/AREAWATER/tl_2024_36{county}_areawater.zip'}
# County FIPS -> towns included (None = every town and city in the county).
PLAN = {'055': ('Monroe', None),
        '117': ('Wayne', ('Ontario', 'Williamson', 'Walworth', 'Marion', 'Macedon', 'Palmyra')),
        '069': ('Ontario', ('Victor', 'Farmington', 'Manchester', 'West Bloomfield', 'East Bloomfield', 'Canandaigua', 'Hopewell', 'Gorham')),
        '051': ('Livingston', ('Caledonia', 'Avon', 'Lima'))}
REFERENCE = 'Genesee Transportation Council, Rochester Metropolitan Planning Area map, April 2015'
LABEL = 'Rochester Metropolitan Planning Area'
VERSION = 2  # 2: county outlines


def folder():
    return store.ROOT / 'regions'


def load():
    """regions.json as a dict, or None when not prepared yet."""
    return downloader.read_json(folder() / 'regions.json', None)


def area():
    """Exact planning-area polygon (shapely, world metres) or None."""
    path = folder() / 'area.wkb'
    if not path.is_file():
        return None
    from shapely import wkb
    return wkb.loads(path.read_bytes())


def _polygons(geom):
    """Polygon parts of any geometry (intersections can return collections with lines/points)."""
    if geom.is_empty:
        return []
    if geom.geom_type == 'Polygon':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [p for g in geom.geoms for p in _polygons(g)]
    return []


def _rings(geom, tolerance):
    out = []
    for p in _polygons(geom.simplify(tolerance, preserve_topology=True)):
        out.append([[[round(x, 1), round(y, 1)] for x, y in p.exterior.coords]] +
                   [[[round(x, 1), round(y, 1)] for x, y in r.coords] for r in p.interiors])
    return out


def prepare(progress=lambda *a: None, control=None, on_status=None, policy=None):
    """Download (once) and build the planning-area layers.  Cheap to call again."""
    from pyogrio.raw import read
    from pyproj import Transformer
    from shapely import from_wkb, transform, union_all, wkb
    import numpy as np
    policy = policy or Policy(give_up_after=3600)
    folder().mkdir(parents=True, exist_ok=True)
    progress('preparing planning area', 0)
    files = {}
    for kind in ('cousub', 'place'):
        dest = folder() / f'census-{CENSUS["year"]}-{kind}.zip'
        if not dest.is_file():
            downloader.download(CENSUS[kind], dest, policy=policy, control=control, progress=lambda st: None)
        files[kind] = dest
    t = Transformer.from_crs(4269, store.CRS, always_xy=True)
    _, origin = store.projection()

    def to_world(points):
        x, y = t.transform(points[:, 0], points[:, 1])
        return np.column_stack((np.asarray(x) - origin[0], np.asarray(y) - origin[1]))

    def rows(path):
        meta, _, geoms, fields = read('/vsizip/' + str(path.resolve()), return_fids=True)
        names = list(meta['fields'])
        for i, g in enumerate(geoms):
            if g is not None:
                yield {n: fields[k][i] for k, n in enumerate(names)}, transform(from_wkb(g), to_world)

    towns = []
    for attrs, geom in rows(files['cousub']):
        county, allowed = PLAN.get(attrs['COUNTYFP'], (None, ()))
        if county is None or (allowed is not None and attrs['NAME'] not in allowed):
            continue  # e.g. Geneva city/town and other towns outside the planning area stay out
        towns.append({'id': 'cousub-' + attrs['GEOID'], 'name': attrs['NAME'], 'label': attrs['NAMELSAD'],
                      'kind': 'city' if attrs['LSAD'] == '25' else 'town', 'county': county, 'geom': geom})
    if len(towns) < 30:
        raise ValueError(f'Census file is missing planning-area towns (found {len(towns)})')
    region = union_all([x['geom'] for x in towns]).buffer(0)
    centers = []
    for attrs, geom in rows(files['place']):
        if attrs['LSAD'] not in ('25', '47'):  # incorporated cities and villages only (no CDPs)
            continue
        if not geom.intersects(region) or geom.intersection(region).area < 0.25 * geom.area:
            continue
        centers.append({'id': 'place-' + attrs['GEOID'], 'name': attrs['NAME'], 'label': attrs['NAMELSAD'],
                        'kind': 'city' if attrs['LSAD'] == '25' else 'village', 'geom': geom.intersection(region)})

    # Lakes and bays for map display (Lake Ontario, Irondequoit/Sodus Bay, Canandaigua Lake...).
    from shapely.geometry import box
    frame = box(*region.bounds).buffer(8000, join_style=2)
    water = []
    for fips in PLAN:
        dest = folder() / f'census-{CENSUS["year"]}-water-{fips}.zip'
        if not dest.is_file():
            downloader.download(CENSUS['water'].format(county=fips), dest, policy=policy, control=control, progress=lambda st: None)
        for attrs, geom in rows(dest):
            if not geom.intersects(frame):
                continue
            clipped = geom.intersection(frame)
            if clipped.area >= 300_000:
                water.append({'name': attrs.get('FULLNAME'), 'geom': clipped})
    lakes = {}
    for w in water:  # merge pieces of the same named water body across counties
        lakes.setdefault(w['name'] or id(w), []).append(w['geom'])
    water = [{'name': (k if isinstance(k, str) else None), 'geom': union_all(v)} for k, v in lakes.items()]

    def entry(x, tol):
        p = x['geom'].representative_point()
        return {k: v for k, v in x.items() if k != 'geom'} | {'area_km2': round(x['geom'].area / 1e6, 2),
                                                            'label_at': [round(p.x), round(p.y)], 'polygons': _rings(x['geom'], tol)}
    data = {'version': VERSION, 'label': LABEL, 'reference': REFERENCE, 'source': {k: CENSUS[k] for k in ('year', 'license', 'cousub', 'place')},
            'note': 'Towns are surrounding areas; cities and villages are the centres to develop first. Shoreline-clipped: no Lake Ontario water.',
            'bounds': [round(v) for v in region.bounds], 'area_km2': round(region.area / 1e6, 1),
            'towns': sorted((entry(x, 8.0) for x in towns), key=lambda e: (e['county'], e['name'])),
            'centers': sorted((entry(x, 4.0) for x in centers), key=lambda e: e['name']),
            'water': [{'name': _water_name(w['name']), 'polygons': _rings(w['geom'], 20.0)} for w in water],
            'counties': [{'name': name, 'polygons': _rings(union_all([t['geom'] for t in towns if t['county'] == name]), 10.0)}
                         for name in sorted({t['county'] for t in towns})],
            'outline': _rings(region, 15.0), 'created_at': store.now()}
    downloader.atomic_write(folder() / 'area.wkb', wkb.dumps(region))
    downloader.atomic_write(folder() / 'regions.json', json.dumps(data, separators=(',', ':')).encode())
    progress('planning area ready', len(towns))
    return data


def _water_name(name):
    words = {'Lk': 'Lake', 'Riv': 'River', 'Crk': 'Creek', 'Cnl': 'Canal'}
    return ' '.join(words.get(w, w) for w in (name or '').split())


class CoverageError(ValueError):
    """The map extract does not cover every planning-area town."""


def town_check(data):
    """store.build validator: every planning-area town must contain mapped roads (detects clipped extracts)."""
    from shapely.geometry import shape
    import math

    def check(db, size):
        missing = []
        for town in data['towns']:
            geom = shape({'type': 'MultiPolygon', 'coordinates': town['polygons']})
            a, b, c, d = geom.bounds
            ids = [f'{size}:{x}:{y}' for x in range(math.floor(a / size), math.floor(c / size) + 1)
                   for y in range(math.floor(b / size), math.floor(d / size) + 1)]
            found = False
            for i in range(0, len(ids), 500):
                part = ids[i:i + 500]
                q = 'SELECT 1 FROM membership m JOIN features f ON f.id=m.feature WHERE f.kind=\'road\' AND m.chunk IN (%s) LIMIT 1' % ','.join('?' * len(part))
                if db.execute(q, part).fetchone():
                    found = True
                    break
            if not found:
                missing.append(town['label'])
        if missing:
            raise CoverageError('Map extract has no roads in: ' + ', '.join(missing))
    return check


def locate(x, y, data=None):
    """(town, center) names containing a world point, using the simplified layers."""
    data = data or load()
    if not data:
        return None, None
    from shapely.geometry import Point, shape
    pt = Point(x, y)
    def hit(items):
        for it in items:
            for poly in it['polygons']:
                if shape({'type': 'Polygon', 'coordinates': poly}).covers(pt):
                    return it['label']
        return None
    return hit(data['towns']), hit(data['centers'])
