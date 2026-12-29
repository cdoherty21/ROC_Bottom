"""Match NYSDOT historical AADT to the actual current game road geometry.

Source: NYSDOT Traffic Data Viewer downloadable GDB AADT 2024-2025,
https://dot.ny.gov/document/gdb-shapefile-aadt-2024-2025zip (published July 2026).
Extract selected factual fields, combined totals only (0/9), transform to 32618:
ogr2ogr -f GeoJSON aadt2025.geojson AADT_2024-2025.gdb AADT_2025 -spat 265000 4769000 300000 4800000 -t_srs EPSG:32618 -dim XY -select RdName,RCSTA,FEDERAL_DIRECTION,CALCULATION_YEAR,AE_FLAG,AADT,COUNTY_FIPS -where "AADT > 0 AND (FEDERAL_DIRECTION = 0 OR FEDERAL_DIRECTION = 9)"
Only matched counts, dates, source station and a game-geometry signature are
published. No source geometry is redistributed, and there is no runtime API.
"""
from collections import defaultdict, Counter
import argparse
import gzip
import json
import math
import re
from pathlib import Path

from shapely.geometry import LineString, shape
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


def signature(points):
    # JS Math.round semantics including negative coordinates; unchanged reversed
    # ways retain evidence. Full centimetre coordinates avoid hash collisions.
    terms = [f'{math.floor(x*100+.5)},{math.floor(y*100+.5)}' for x, y, *_ in points]
    return min(';'.join(terms), ';'.join(reversed(terms)))


def aligned_coverage(way, candidates):
    n=max(5,min(50,math.ceil(way.length/8)))
    matched=0
    for i in range(n):
        d=way.length*(i+.5)/n
        p=way.interpolate(d)
        a=way.interpolate(max(0,d-2)); b=way.interpolate(min(way.length,d+2))
        vx,vy=b.x-a.x,b.y-a.y
        v=math.hypot(vx,vy)
        if not v: continue
        for line in candidates:
            if line.distance(p)>10: continue
            q=line.project(p)
            c=line.interpolate(max(0,q-2)); z=line.interpolate(min(line.length,q+2))
            ux,uy=z.x-c.x,z.y-c.y
            u=math.hypot(ux,uy)
            if u and abs(vx*ux+vy*uy)/(u*v)>=.88:
                matched+=1
                break
    return matched/n


def match(map_dir, source):
    raw = json.loads(source.read_text())
    if raw.get('crs',{}).get('properties',{}).get('name')!='urn:ogc:def:crs:EPSG::32618':
        raise ValueError('Expected complete projected GeoJSON EPSG:32618')
    x0,y0 = Transformer.from_crs(4326, 32618, always_xy=True).transform(-77.596,43.153)
    by_station = defaultdict(list)
    for f in raw['features']:
        a=f['properties']; name = normalize(a.get('RdName'))
        station=a.get('RCSTA'); count=a.get('AADT'); year=a.get('CALCULATION_YEAR'); flag=a.get('AE_FLAG')
        if (not name or not station or a.get('COUNTY_FIPS')!=55 or a.get('FEDERAL_DIRECTION') not in (0,9)
                or not isinstance(count,int) or count<1 or year!=2025 or flag not in ('A','F') or not f.get('geometry')):continue
        key=(name,str(station), count,year,flag)
        g=shape(f['geometry'])
        for part in ([g] if g.geom_type=='LineString' else getattr(g,'geoms',[])):
            if part.geom_type=='LineString' and part.length>1:
                by_station[key].append(LineString([(x-x0,y-y0) for x,y,*_ in part.coords]))
    candidates=defaultdict(list)
    for (name,station,count,year,flag),lines in by_station.items():
        candidates[name].append((unary_union(lines).buffer(10,cap_style=2),lines,[count,station,year,flag]))
    roads={}; conflicts=set()
    for path in sorted((map_dir/'chunks').glob('*.json.gz')):
        with gzip.open(path,'rt') as stream:
            for f in json.load(stream)['features']:
                if f['kind']!='road':continue
                t=f['tags']; name=normalize(t.get('name'))
                if not name or t.get('highway') not in SURFACE or t.get('bridge') not in (None,'no') or t.get('tunnel') not in (None,'no'):continue
                if t.get('indoor')=='yes' or t.get('layer') not in (None,'0',0):continue
                points=f.get('points',[])
                if len(points)<2:continue
                val=(name,LineString(points),signature(points),t.get('highway'))
                if f['id'] in roads and roads[f['id']][2]!=val[2]:conflicts.add(f['id'])
                roads.setdefault(f['id'],val)
    measured={}; reason=Counter(); classes=Counter()
    for key,(name,line,sig,hw) in roads.items():
        if key in conflicts or line.length<10:continue
        results=[]
        for region,lines,attrs in candidates.get(name,[]):
            if line.intersection(region).length/line.length<.8:continue
            coverage=aligned_coverage(line,lines)
            if coverage>=.8:results.append((coverage,attrs))
        results.sort(key=lambda i:(-i[0],i[1]))
        if not results:reason['unmatched']+=1;continue
        if any(results[0][0]-cov<.16 and attrs!=results[0][1] for cov,attrs in results[1:]):
            reason['ambiguous']+=1;continue
        measured[key]=[*results[0][1],sig]
        classes[hw]+=1
    print(f'Matched {len(measured)} of {len(roads)} named surface OSM roads using 2025 AADT; {dict(reason)}; by class {dict(classes)}')
    return measured


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('map',type=Path)
    ap.add_argument('source',type=Path)
    ap.add_argument('output',type=Path)
    args=ap.parse_args()
    measured=match(args.map,args.source)
    if not measured:raise ValueError('No confidently matched roads')
    args.output.write_text('// NYSDOT 2025 historical AADT, combined total. Values: [AADT, station, year, A/F flag, exact game geometry signature].\n'
        '// See docs/WORLD_LIFE.md; derived factual values, no original source geometry.\n'
        'export const TRAFFIC_COUNTS = '+json.dumps(measured,sort_keys=True,separators=(',',':'))+';\n')


if __name__=='__main__':main()
