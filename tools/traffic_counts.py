"""Offline match of historical NYSDOT AADT to named ROC map roads.

Fetch the public Rochester 2019 layer separately (no runtime requests):
https://services6.arcgis.com/DZHaqZm9cxOD4CWM/ArcGIS/rest/services/NYSDOT_TDV_AADT_2019_ROCHESTER/FeatureServer/47
Query where=1=1, outFields=RoadwayName,AADT,CalculationYear,RCStation,AE_Flag,FederalDirection,
returnGeometry=true, outSR=32618, f=json. Run this tool with that saved JSON and the
packed map directory. It intentionally rejects ambiguous, unmatched and partially
overlapping road ways. It does not estimate traffic counts for unseen roads.
"""
from collections import defaultdict
import argparse
import gzip
import json
import re
from pathlib import Path

from shapely.geometry import LineString
from shapely.ops import unary_union
from pyproj import Transformer

DIRECTIONS = dict(north='n', south='s', east='e', west='w')
ABBR = dict(street='st', avenue='ave', boulevard='blvd', road='rd', drive='dr',
            place='pl', parkway='pkwy', court='ct', terrace='ter', lane='ln')
SURFACE = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified',
           'service', 'living_street', 'primary_link', 'secondary_link', 'tertiary_link'}


def normalize(name):
    words = [DIRECTIONS.get(w, ABBR.get(w, w)) for w in re.findall(r'\w+', (name or '').lower())]
    if len(words) > 2 and words[-1] in DIRECTIONS.values():
        words.insert(0, words.pop())
    return ' '.join(words)


def match(map_dir, source):
    raw = json.loads(source.read_text())
    if raw.get('spatialReference', {}).get('wkid') != 32618 or raw.get('exceededTransferLimit'):
        raise ValueError('Expected a complete EPSG:32618 response')
    x0,y0 = Transformer.from_crs(4326, 32618, always_xy=True).transform(-77.596,43.153)
    by_station = defaultdict(list)
    for f in raw['features']:
        a = f['attributes']
        name = normalize(a['RoadwayName'])
        if not name or a['FederalDirection'] != 0 or not a['AADT'] or a['AADT'] < 1: continue
        key = (name, a['RCStation'], a['AADT'], a['CalculationYear'], a['AE_Flag'])
        for path in f['geometry']['paths']:
            if len(path)>1:
                by_station[key].append(LineString([(x-x0,y-y0) for x,y,*_ in path]))
    candidates = defaultdict(list)
    for key, lines in by_station.items():
        name,station,aadt,year,flag = key
        candidates[name].append((unary_union(lines).buffer(12, cap_style=2), [aadt,station,year,flag]))
    roads = {}
    for path in sorted((map_dir/'chunks').glob('*.json.gz')):
        with gzip.open(path,'rt') as stream:
            for f in json.load(stream)['features']:
                if f['kind'] != 'road' or f['id'] in roads: continue
                t = f['tags']; name = normalize(t.get('name'))
                if not name or t.get('highway') not in SURFACE or t.get('bridge') not in (None, 'no') or t.get('tunnel') not in (None, 'no'): continue
                if t.get('indoor') == 'yes' or t.get('layer') not in (None,'0',0): continue
                points = f.get('points',[])
                if len(points)>1: roads[f['id']] = (name,LineString(points))
    measured = {}
    for key,(name,line) in roads.items():
        if line.length < 10: continue
        results = []
        for region, attrs in candidates.get(name,[]):
            overlap=line.intersection(region).length/line.length
            if overlap>=.75: results.append((overlap,attrs))
        results.sort(key=lambda i: -i[0])
        # A close second station indicates a boundary or ambiguous source, not a match.
        if results and (len(results)==1 or results[0][0]-results[1][0]>.15
                        or results[0][1][0] == results[1][1][0]):
            measured[key] = results[0][1]
    print(f'Matched {len(measured)} of {len(roads)} named surface OSM roads using 2019 AADT')
    return measured


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('map',type=Path)
    ap.add_argument('source',type=Path)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    m=match(args.map,args.source)
    if not m: raise ValueError('No confidently matched roads')
    # Small factual count lookup, not a snapshot of the original GIS data.
    args.output.write_text('// NYSDOT 2019 historical AADT, combined directions. Values: [AADT, station, year, estimate flag].\n'
        '// See docs/WORLD_LIFE.md for source and matching limitations. Regenerate using tools/traffic_counts.py.\n'
        'export const TRAFFIC_COUNTS = '+json.dumps(m,sort_keys=True,separators=(',',':'))+';\n')


if __name__=='__main__': main()
