"""Build the offline Monroe County activity grid. See docs/WORLD_LIFE.md."""
import csv
import gzip
import json
import math
from pathlib import Path
import struct
import sys
from zipfile import ZipFile
from collections import defaultdict
from pyproj import Transformer


def blocks(path):
    with ZipFile(path) as archive, archive.open(next(n for n in archive.namelist() if n.endswith('.dbf'))) as f:
        count, header, size = struct.unpack_from('<IHH', f.read(32), 4)
        fields, start = {}, 1
        for _ in range((header - 33) // 32):
            desc = f.read(32)
            fields[desc[:11].rstrip(b'\0').decode()] = slice(start, start + desc[16])
            start += desc[16]
        assert f.read(1) == b'\r' and size == start
        for _ in range(count):
            row = f.read(size)
            assert len(row) == size
            key = row[fields['GEOID20']].decode()
            if key.startswith('36055'):
                yield key, int(row[fields['POP20']]), float(row[fields['INTPTLON20']]), float(row[fields['INTPTLAT20']])


def population(dbf, jobs, crosswalk):
    with gzip.open(jobs,'rt') as f:
        workers = {r['w_geocode']:int(r['C000']) for r in csv.DictReader(f) if r['w_geocode'].startswith('36055')}
    with gzip.open(crosswalk,'rt') as f:
        towns = {r['tabblk2020']:r['ctycsubname'].split(' (')[0] for r in csv.DictReader(f) if r['cty']=='36055'}
    project = Transformer.from_crs(4326,32618,always_xy=True).transform
    ox, oy = project(-77.596,43.153)
    cells, totals = defaultdict(lambda:[0,0]), defaultdict(lambda:[0,0])
    for key, pop, lon, lat in blocks(dbf):
        work = workers.pop(key,0)
        x,y = project(lon,lat)
        if pop or work:
            cell = f'{math.floor((x-ox)/200)}:{math.floor((y-oy)/200)}'
            for pair in (cells[cell],totals[towns[key]]):
                pair[0] += pop
                pair[1] += work
    assert not workers and sum(p for p,_ in totals.values()) == 759443
    print(dict(sorted(totals.items())), 'jobs', sum(w for _,w in totals.values()))
    return cells


def raster(rings):
    # Even-odd scanlines preserve holes. Sample 20 m cell centres.
    ys = [p[1] for p in rings[0]]
    for j in range(math.floor(min(ys)/20),math.floor(max(ys)/20)+1):
        y = 20*j+10
        xs = sorted(x+(y-a)*(z-x)/(b-a) for ring in rings
                    for (x,a),(z,b) in zip(ring,ring[1:]+ring[:1]) if (a>y)!=(b>y))
        for left,right in zip(xs[::2],xs[1::2]):
            for i in range(math.ceil((left-10)/20),math.ceil((right-10)/20)):
                yield i,j


def places(folder):
    parks, lots, shops = set(),set(),set()
    for path in sorted(Path(folder).glob('*.json.gz')):
        with gzip.open(path) as f:
            for feature in json.load(f)['features']:
                tags, geo = feature['tags'], feature['geometry']
                if geo['type'] != 'Polygon':
                    continue
                if tags.get('amenity')=='parking' and tags.get('parking','surface')=='surface':
                    lots.update(raster(geo['coordinates']))
                elif tags.get('leisure') in ('park','pitch','playground') or tags.get('landuse')=='recreation_ground':
                    parks.update(raster(geo['coordinates']))
                elif tags.get('amenity') in ('restaurant','cafe','fast_food','university') or tags.get('shop'):
                    shops.update(raster(geo['coordinates']))
    assert parks and lots
    print('park, lot, retail cells', len(parks),len(lots),len(shops))
    result = {}
    for points,kind in [(shops,3),(parks,1),(lots,2)]:
        for i,j in sorted(points):
            result[f'{i}:{j}'] = kind
    return result


if __name__ == '__main__':
    data = population(*sys.argv[1:4])
    uses = places(sys.argv[4])
    with open('street_activity.mjs','w') as out:
        for name,values in [('BLOCKS',data),('PLACES',uses)]:
            out.write(f'export const {name} = '+json.dumps(values,separators=(',',':'))+';\n')
