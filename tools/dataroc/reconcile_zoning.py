"""Attach dated public zoning evidence to existing footprints, not new geometry.

Count only full-footprint high-overlap matches. No raw zoning polygons are
distributed, no zoning rules become assertions of actual occupancy, and no
position, height, address, building tag, or collision polygon is changed.
"""
import argparse
import collections
import gzip
import hashlib
import json
import math
import re
from pathlib import Path
from pyproj import Transformer
from shapely import make_valid
from shapely.geometry import shape
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree

SOURCE='https://services3.arcgis.com/Ue34o2qxc9h430hV/arcgis/rest/services/Monroe_County_Municipal_Zoning/FeatureServer/0'
DATE='2020-11-11'
ATTRIBUTION='Monroe County Department of Planning and Development, Planning Division; hosted by University of Rochester'
def readgz(p):
    return json.loads(gzip.decompress(p.read_bytes()))
def integer_coordinates(v):
    return [integer_coordinates(x) for x in v] if isinstance(v,list) else math.floor(v*1000+.5)
def fingerprint(g):
    return hashlib.sha256(json.dumps([g['type'],integer_coordinates(g['coordinates'])],separators=(',',':')).encode()).hexdigest()
def zone_group(label):
    s=' '.join(re.sub(r'[^a-z0-9]+',' ',label.lower()).split())
    if not s or any(x in s for x in ('planned','renewal','overlay','mixed use','flexible','transitional','institutional','public land','open space','village center','village of','center city','agricultur','park district','parking','conservation')):return 'unknown'
    if any(x in s for x in ('industrial','manufacturing')) and 'office' not in s and 'business' not in s:return 'industrial'
    if any(x in s for x in ('residential','residence','apartments')):
        if any(x in s for x in ('multiple family','multi family','high density','apartments')):return 'residential_multi'
        if any(x in s for x in ('single family','low density','large lot','rural residential','suburban residential')):return 'residential_low'
        return 'residential'
    if 'commercial' in s or 'neighborhood center' in s or 'community center' in s or 'regional destination center' in s or 'business district' in s or 'general business' in s or 'neighborhood business' in s:return 'commercial'
    if 'office' in s:return 'office'
    return 'unknown'
def run(map_dir,source,out):
    raw=source.read_bytes(); doc=json.loads(raw); geometries=[]; labels=[]; counts=collections.Counter()
    tr=Transformer.from_crs(4326,32618,always_xy=True); ox,oy=tr.transform(-77.596,43.153)
    def project(x,y,z=None):
        a,b=tr.transform(x,y)
        return a-ox,b-oy
    for row in doc['features']:
        p=row['properties']; label=' '.join((p.get('ZONING') or '').split()); code=' '.join((p.get('ZONE_ABBR') or '').split()); muni=' '.join((p.get('MUNICIPALITY') or '').split())
        if not label or not muni or not row.get('geometry'):counts['unlabelled_source']+=1;continue
        g=make_valid(transform(project,shape(row['geometry'])))
        if g.is_empty or g.area<=0:counts['invalid_source']+=1;continue
        geometries.append(g);labels.append((muni,code,label,zone_group(label)))
    index=STRtree(geometries); buildings={}; conflicts=set()
    for p in sorted((map_dir/'chunks').glob('*.json.gz')):
        for f in readgz(p)['features']:
            if f['kind']!='building' or not f.get('id') or not f.get('geometry'):continue
            sig=fingerprint(f['geometry'])
            if f['id'] in buildings:
                if buildings[f['id']][0]!=sig:conflicts.add(f['id'])
                continue
            buildings[f['id']]=(sig,f['geometry'])
    records={}; groups=collections.Counter(); municipalities=collections.Counter()
    for bid,(sig,geom) in buildings.items():
        if bid in conflicts:counts['duplicate_geometry_conflict']+=1;continue
        g=make_valid(shape(geom))
        if g.is_empty or g.area<1:counts['invalid_footprint']+=1;continue
        by_label=collections.defaultdict(list)
        for ix in index.query(g,predicate='intersects'):
            part=g.intersection(geometries[ix])
            if part.area/g.area>=.005:by_label[labels[ix]].append(part)
        overlap=sorted([(unary_union(v).area/g.area,k) for k,v in by_label.items()],reverse=True)
        if not overlap:counts['unmatched']+=1;continue
        coverage,k=overlap[0]
        if coverage<.98 or any(a>.02 for a,_ in overlap[1:]):counts['boundary_or_uncertain']+=1;continue
        muni,code,label,group=k
        if len(label)>180 or len(muni)>100 or len(code)>80:counts['invalid_label']+=1;continue
        records[bid]=[sig,muni,code,label,group,round(coverage,4)]
        groups[group]+=1; municipalities[muni]+=1
    data={'version':1,'map_commit':json.loads((map_dir/'about.json').read_text())['commit'],'map_built_at':json.loads((map_dir/'about.json').read_text()).get('built_at'),'source':SOURCE,'source_date':DATE,'attribution':ATTRIBUTION,'source_sha256':hashlib.sha256(raw).hexdigest(),'source_rows':len(doc['features']),'counts':dict(counts),'groups':dict(groups),'municipalities':dict(municipalities),'records':records}
    out.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),compresslevel=9,mtime=0))
    print('zone assignments',len(records),'groups',groups,'municipalities',municipalities,'skips',counts)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('source',type=Path);p.add_argument('out',type=Path);a=p.parse_args();run(a.map,a.source,a.out)
