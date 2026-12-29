"""Attach historical architectural hints to unique, existing address matches.

Never publish source addresses, parcel identifiers, owner/financial data or
interior records. No geometry changes. A 2012 assessment is not a current survey.
"""
import argparse
import collections
import gzip
import hashlib
import json
import math
import re
from pathlib import Path

SOURCE = 'https://data.cityofrochester.gov/datasets/257c9a4d56214e61b6ef2b73b81de762_0'
SUFFIX = {'AV':'AVENUE','AVE':'AVENUE','ST':'STREET','RD':'ROAD','DR':'DRIVE','BLVD':'BOULEVARD','CT':'COURT','PL':'PLACE','LN':'LANE','TER':'TERRACE','CIR':'CIRCLE','PKWY':'PARKWAY','SQ':'SQUARE','N':'NORTH','S':'SOUTH','E':'EAST','W':'WEST','PK':'PARK'}
STYLE = {1:'ranch',4:'cape',5:'colonial',8:'old_style',13:'bungalow'}
HOUSE = {'house','detached','semidetached_house','residential','bungalow','yes','yes;house'}
COMMERCIAL = {421:'dining',422:'dining',423:'dining',425:'dining',426:'dining',453:'retail',454:'retail',456:'retail',457:'retail',464:'office',465:'office',481:'mixed',482:'mixed',484:'mixed',485:'mixed'}
def street(x):
    return ' '.join(SUFFIX.get(t,t) for t in re.findall('[A-Z0-9]+',str(x or '').upper()))
def key(n,s,z):
    if not re.fullmatch(r'\d+',str(n)) or not s or not re.fullmatch(r'\d{5}',str(z)):return None
    return (int(n),street(s),int(z)) if int(n)>0 else None
def integer_coordinates(v):
    return [integer_coordinates(x) for x in v] if isinstance(v,list) else math.floor(v*1000+.5)
def fingerprint(g):
    return hashlib.sha256(json.dumps([g['type'],integer_coordinates(g['coordinates'])],separators=(',',':')).encode()).hexdigest()
def area(points):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(points,points[1:]+points[:1])))/2
def record(r,f):
    t=f.get('tags') or {}; b=t.get('building')
    if not f.get('geometry') or f['geometry']['type']!='Polygon' or len(f['geometry']['coordinates'])!=1 or t.get('building:part') or t.get('addr:unit') or t.get('abandoned') or t.get('disused:building'):return None
    y=r.get('YEARBUILT'); st=r.get('STORIES'); sq=r.get('SQFT'); code=r.get('USECODE')
    if not isinstance(y,int) or not 1750<=y<=2012 or not isinstance(st,(int,float)) or not 1<=st<=50 or not isinstance(sq,(int,float)) or sq<=0:return None
    a=area(f['geometry']['coordinates'][0])
    # Parcel living area is NOT a footprint; only reject implausible matches.
    if a<40 or not .30<=sq*.092903/(a*st)<=2.0:return None
    if t.get('start_date') and str(t['start_date'])[:4].isdigit() and abs(int(str(t['start_date'])[:4])-y)>10:return None
    if t.get('building:levels'):
        try:
            if abs(float(t['building:levels'])-st)>1:return None
        except ValueError:return None
    if code in (210,220,230) and b in HOUSE and not f.get('name') and not any(t.get(k) for k in ('amenity','shop','office','tourism','industrial','building:use','historic','heritage','religion')) and a<=350 and st<=3:
        style=STYLE.get(r.get('STYLE'))
        if not style:return None
        return [fingerprint(f['geometry']),style,'residential',int(y//20*20),st]
    group=COMMERCIAL.get(code)
    if group and b in ('yes','commercial','retail','office','restaurant') and not any(t.get(k) for k in ('religion','historic','heritage','healthcare','government','military','craft','industrial')):
        # Explicit contemporary tags have precedence over dated use.
        if t.get('amenity') and t['amenity'] not in ('restaurant','cafe','bar','fast_food','pub'):return None
        if t.get('amenity') and group not in ('dining','mixed'):return None
        if t.get('shop') and group not in ('retail','mixed'):return None
        if t.get('office') and group not in ('office','mixed'):return None
        return [fingerprint(f['geometry']),None,group,int(y//20*20),st]
    return None
def run(mapdir,source,out):
    raw=source.read_bytes(); rows=json.loads(raw); byaddr=collections.defaultdict(list)
    for r in rows:
        if str(r['LOWADDNO'])==str(r['HIADDNO']):
            k=key(r['LOWADDNO'],r['STREET'],r['ZIPCODE'])
            if k:byaddr[k].append(r)
    chosen={}; conflicts=set()
    for p in (mapdir/'chunks').glob('*.json.gz'):
        for f in json.loads(gzip.decompress(p.read_bytes()))['features']:
            if f['kind']!='building' or not f.get('id'):continue
            if f['id'] in chosen and chosen[f['id']].get('geometry')!=f.get('geometry'):conflicts.add(f['id'])
            chosen[f['id']]=f
    addr=collections.defaultdict(list)
    for f in chosen.values():
        t=f.get('tags') or {}
        if str(t.get('addr:city','')).lower()!='rochester':continue
        k=key(t.get('addr:housenumber'),t.get('addr:street'),t.get('addr:postcode'))
        if k:addr[k].append(f)
    records={};counts=collections.Counter()
    for k,fs in addr.items():
        if len(fs)!=1 or len(byaddr[k])!=1 or fs[0]['id'] in conflicts:counts['ambiguous_or_absent']+=1;continue
        row=record(byaddr[k][0],fs[0])
        if not row:counts['incompatible_or_unsupported']+=1;continue
        records[fs[0]['id']]=row;counts[row[2]]+=1
    data={'version':1,'map_commit':json.loads((mapdir/'about.json').read_text())['commit'],'source':SOURCE,'source_date':'2012','attribution':'City of Rochester Bureau of Assessment','source_rows':len(rows),'source_sha256':hashlib.sha256(raw).hexdigest(),'counts':dict(counts),'records':records}
    out.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),compresslevel=9,mtime=0))
    print('Accepted:',len(records),counts)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('source',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.map,a.source,a.out)
