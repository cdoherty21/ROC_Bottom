"""Extract only visible ordinary roadside pole positions from public OSM.

No utility connections, infrastructure routes, owners, service identities,
operator data or technical equipment attributes are retained. The staged map
is used read-only to reject ambiguous locations, never to move source points.
"""
import argparse
import collections
from functools import lru_cache
import gzip
import hashlib
import json
import math
from pathlib import Path

import osmium
from pyproj import Transformer
from shapely.geometry import Point, Polygon, LineString, shape
from shapely.prepared import prep
from shapely.strtree import STRtree

ROOT=Path(__file__).resolve().parents[2]
SIZE=256
SOURCE='https://download.openstreetmap.fr/extracts/north-america/us-northeast/new-york/finger_lakes.osm.pbf'
LICENSE='https://opendatacommons.org/licenses/odbl/1-0/'
PUBLIC_ROADS={'residential','living_street','unclassified','tertiary','secondary','primary'}
def readgz(path): return json.loads(gzip.decompress(path.read_bytes()))
def tile(x,y):return math.floor(x/SIZE),math.floor(y/SIZE)
def filename(c):return f'256_{c[0]}_{c[1]}.json.gz'
def geom(obj):
    try:
        g=shape(obj['geometry'])
        return g if g.is_valid and not g.is_empty else None
    except (KeyError,TypeError,ValueError):return None
def pole_eligible(tags):
    """Conservatively exclude explicit nonordinary/nonpublic tags; keep only a position."""
    if tags.get('power')!='pole' and tags.get('man_made')!='utility_pole':return False
    if tags.get('access') in {'private','no'} or tags.get('location') in {'underground','underwater','indoor'}:return False
    if tags.get('power') not in {None,'pole'} or tags.get('utility') not in {None,'power','telecom','communication','telephone','cable'}:return False
    if any(k in tags for k in ('voltage','voltage:primary','voltage:secondary','substation','transformer','railway','switch','disused','abandoned','construction','demolished','tower:type')):return False
    return True
def public_road(f):
    t=f.get('tags',{})
    return (f.get('kind')=='road' and t.get('highway') in PUBLIC_ROADS and t.get('access') not in {'private','no'} and t.get('vehicle') not in {'private','no'}
      and t.get('bridge') in {None,'no'} and t.get('tunnel') in {None,'no'} and str(t.get('layer','0')) in {'0','0.0'})
class Poles(osmium.SimpleHandler):
    def __init__(self,region):
        super().__init__();self.region=prep(region);self.points=[];self.counts=collections.Counter()
        self.tr=Transformer.from_crs(4326,32618,always_xy=True);self.ox,self.oy=self.tr.transform(-77.596,43.153)
    def node(self,n):
        t=n.tags
        if t.get('power')!='pole' and t.get('man_made')!='utility_pole':return
        if not n.location.valid():return
        x,y=self.tr.transform(n.location.lon,n.location.lat);x,y=round(x-self.ox,3),round(y-self.oy,3)
        if not self.region.covers(Point(x,y)):return
        self.counts['source_inside_region']+=1
        if not pole_eligible(t):self.counts['excluded_nonordinary_or_nonpublic_tags']+=1;return
        self.points.append((int(n.id),x,y))

def mapillary_poles(path):
    s=path.read_text();start=s.index('const rows=')+len('const rows=');end=s.index(';',start)
    return [Point(x,y) for _,k,x,y in json.loads(s[start:end]) if k=='power_pole']

class Context:
    def __init__(self,map_root):
        self.root=map_root
    @lru_cache(maxsize=96)
    def chunk(self,c):
        path=self.root/'chunks'/filename(c)
        if not path.exists():return [],[],[]
        doc=readgz(path);x0,y0=SIZE*c[0],SIZE*c[1];roads=[];blocked=[];existing=[]
        for f in doc.get('features',[]):
            if public_road(f):
                g=geom(f)
                if g is not None and g.geom_type in {'LineString','MultiLineString'}:roads.append(g)
            elif f.get('kind') in {'building','water'}:
                g=geom(f)
                if g is not None and g.geom_type in {'Polygon','MultiPolygon'}:blocked.append(g.buffer(.28))
        for s in doc.get('streets',[]):
            if s.get('kind') not in {'road','parking'}:continue
            try:
                r=[[(x+x0,y+y0) for x,y in ring] for ring in s['rings']]
                g=Polygon(r[0],r[1:])
                if not g.is_empty and g.is_valid:blocked.append(g.buffer(.20))
            except (KeyError,ValueError,IndexError):continue
        detail=self.root/'detail'/filename(c)
        if detail.exists():
            data=readgz(detail)
            for f in data.get('furniture',[]):
                x,y=f.get('x'),f.get('y')
                if not isinstance(x,(float,int)) or not isinstance(y,(float,int)):continue
                if f.get('k') in {'power_pole','pole','lamp','signal','flagpole','mast'}:existing.append(Point(x,y).buffer(2.5 if f.get('k')=='power_pole' else .65))
            for row in data.get('trees',[]):
                if len(row)>=2 and isinstance(row[0],(int,float)) and isinstance(row[1],(int,float)):existing.append(Point(*row[:2]).buffer(.42))
        return roads,blocked,existing
    @lru_cache(maxsize=32)
    def near(self,c):
        a,b,d=[],[],[]
        for i in range(c[0]-1,c[0]+2):
            for j in range(c[1]-1,c[1]+2):
                rr,bb,dd=self.chunk((i,j));a.extend(rr);b.extend(bb);d.extend(dd)
        return tuple(STRtree(gs) if gs else None for gs in (a,b,d))
    def check(self,x,y):
        c=tile(x,y);cfile=self.root/'chunks'/filename(c);dfile=self.root/'detail'/filename(c)
        if not cfile.exists() or not dfile.exists():return 'unavailable_map_tile'
        road,blocked,existing=self.near(c);p=Point(x,y)
        if road is None or not len(road.query(p,predicate='dwithin',distance=14.0)):return 'no_ordinary_roadside_context'
        if blocked is not None and len(blocked.query(p,predicate='intersects')):return 'building_road_parking_or_water_conflict'
        if existing is not None and len(existing.query(p,predicate='intersects')):return 'existing_furniture_or_tree_conflict'
        return None

def reconcile(points,ctx,photo,counts):
    pidx=STRtree(photo) if photo else None
    # Stable dedup; source coordinates are not nudged.
    seen=collections.defaultdict(list);out=[]
    for uid,x,y in sorted(points,key=lambda r:(tile(r[1],r[2]),r[0])):
        if pidx is not None and len(pidx.query(Point(x,y),predicate='dwithin',distance=3.0)):
            counts['existing_photo_pole_overlap']+=1;continue
        k=(math.floor(x),math.floor(y))
        if any(math.hypot(x-a,y-b)<.8 for i in range(k[0]-1,k[0]+2) for j in range(k[1]-1,k[1]+2) for a,b in seen[(i,j)]):
            counts['near_duplicate_source']+=1;continue
        reason=ctx.check(x,y)
        if reason:counts[reason]+=1;continue
        seen[k].append((x,y));out.append([str(uid),x,y])
    counts['accepted']=len(out)
    return sorted(out,key=lambda r:int(r[0]))

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--pbf',type=Path,required=True);ap.add_argument('--map',type=Path,required=True,help='Read-only staged regional map with road/footprint/water/detail tiles')
    ap.add_argument('--region',type=Path,default=ROOT/'cloud/roc_region.json')
    ap.add_argument('--output',type=Path,default=ROOT/'osm_visible_poles.mjs')
    a=ap.parse_args();rd=json.loads(a.region.read_text());r=shape({'type':'MultiPolygon','coordinates':rd['outline']})
    if not r.is_valid:r=r.buffer(0)
    h=Poles(r);h.apply_file(str(a.pbf),locations=False)
    print(f"Found {h.counts['source_inside_region']} source observations; {len(h.points)} ordinary candidates",flush=True)
    ctx=Context(a.map);photo=mapillary_poles(ROOT/'mapillary_street_points.mjs')
    values=reconcile(h.points,ctx,photo,h.counts)
    sha=hashlib.sha256(a.pbf.read_bytes()).hexdigest()
    per_tile=collections.Counter(tile(x,y) for _,x,y in values)
    meta={'source':SOURCE,'sha256':sha,'license':LICENSE,'counts':dict(h.counts),'region_tiles_with_accepted':len(per_tile),'max_in_one_tile':max(per_tile.values(),default=0)}
    if not values:raise SystemExit('No eligible visible poles; refusing empty layer')
    a.output.write_text('// © OpenStreetMap contributors, ODbL 1.0; ordinary exterior points only.\n// No network topology, utility ownership or technical attributes.\nexport const OSM_POLE_SOURCE='+json.dumps(meta,separators=(',',':'))+';\nconst rows=[\n'+',\n'.join(json.dumps(row,separators=(',',':')) for row in values)+'\n];\nexport const OSM_VISIBLE_POLES=rows.map(([id,x,y])=>({id:"osm-node-"+id,x,y,k:"power_pole",src:"osm",regionalPole:true}));\n')
    print(json.dumps(meta,indent=2))

if __name__=='__main__':main()
