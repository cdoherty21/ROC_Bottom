"""Explicit bulk acquisition; never imported by gameplay."""
import argparse
import hashlib
import json
import os
import re
import time
import tempfile
import shutil
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import world_store as store
import roc_engine as engine

URL='https://download.geofabrik.de/north-america/us/new-york-latest.osm.pbf'
LICENSE='ODbL 1.0; © OpenStreetMap contributors; https://www.openstreetmap.org/copyright'

def request(url, **headers):
    return Request(url, headers={'User-Agent':'ROCBottom bulk snapshot/0.4', **headers})

def hash_file(path, algorithm='sha256'):
    with path.open('rb') as f:
        h=hashlib.new(algorithm)
        for block in iter(lambda:f.read(1024*1024), b''): h.update(block)
    return h.hexdigest()

def acquire(progress=lambda *a:None):
    raw=store.ROOT/'raw'; raw.mkdir(parents=True,exist_ok=True)
    with urlopen(Request(URL,method='HEAD',headers={'User-Agent':'ROCBottom bulk snapshot/0.4'}),timeout=60) as res:
        url=res.geturl(); total=int(res.headers['Content-Length']); etag=res.headers.get('ETag'); date=res.headers.get('Last-Modified')
    if not re.search(r'new-york-\d{6}\.osm\.pbf$',url): raise ValueError('Unable to identify immutable dated source')
    with urlopen(request(url+'.md5'),timeout=60) as res:
        checksum=res.read(4096).decode().split()[0].lower()
    if not re.fullmatch('[0-9a-f]{32}',checksum): raise ValueError('Invalid provider checksum')
    final=raw/Path(url).name; part=final.with_suffix('.pbf.part')
    if final.exists() and final.stat().st_size==total and hash_file(final,'md5')==checksum:
        return final, {'url':url,'license':LICENSE,'source_date':date,'sha256':hash_file(final),'acquired_at':store.now()}
    offset=part.stat().st_size if part.exists() else 0
    if offset>total: part.unlink(); offset=0
    store.ensure_space(total-offset)
    progress('checking download size',offset,total)
    if offset<total:
        headers={'Range':f'bytes={offset}-'} if offset else {}
        if offset and etag: headers['If-Range']=etag
        with urlopen(request(url,**headers),timeout=90) as res:
            if offset and (res.status!=206 or not res.headers.get('Content-Range','').startswith(f'bytes {offset}-')):
                raise ValueError('Provider did not honor byte range; partial file retained')
            with part.open('ab' if offset else 'wb') as f:
                for block in iter(lambda:res.read(1024*1024),b''):
                    if offset+len(block)>total: raise ValueError('Unexpected download length')
                    f.write(block); offset+=len(block); progress('downloading',offset,total)
    if part.stat().st_size!=total: raise ValueError('Incomplete download; retry to resume')
    if hash_file(part,'md5')!=checksum:
        part.unlink(); raise ValueError('Provider checksum mismatch; corrupt partial removed')
    os.replace(part,final)
    return final, {'url':url,'license':LICENSE,'source_date':date,'sha256':hash_file(final),'acquired_at':store.now()}

def geometry_project(geom):
    from shapely import transform
    import numpy as np
    converter, origin=store.projection()
    def coordinates(points):
        x,y=converter.transform(points[:,0],points[:,1])
        return np.round(np.column_stack((x-origin[0],y-origin[1])),3)
    return transform(geom,coordinates)

def county_boundary(path, index_storage="sparse_file_array"):
    import osmium
    from shapely import wkb
    from shapely.geometry import Point
    factory=osmium.geom.WKBFactory()
    # Limit area assembly to the named administrative boundary.
    processor=osmium.FileProcessor(str(path)).with_locations(index_storage).with_areas(osmium.filter.TagFilter(('name','Monroe County')))
    processor.with_filter(osmium.filter.EntityFilter(osmium.osm.AREA)).with_filter(osmium.filter.TagFilter(('name','Monroe County')))
    for area in processor:
        if area.tags.get('boundary')=='administrative' and area.tags.get('admin_level')=='6':
            raw=wkb.loads(factory.create_multipolygon(area),hex=True)
            if raw.covers(Point(*store.ORIGIN)): return geometry_project(raw)
    raise ValueError('Monroe County administrative boundary missing from extract')

def extract(path, boundary, progress=lambda *a:None, index_storage="sparse_file_array"):
    import osmium
    from shapely import wkb
    from shapely.geometry import LineString, Point, mapping
    from shapely.prepared import prep
    county=prep(boundary)
    from shapely import transform
    from pyproj.enums import TransformDirection
    import numpy as np
    converter,origin=store.projection()
    def inverse(points):
        x,y=converter.transform(points[:,0]+origin[0],points[:,1]+origin[1],direction=TransformDirection.INVERSE)
        return np.column_stack((x,y))
    west,south,east,north=transform(boundary,inverse).bounds
    factory=osmium.geom.WKBFactory()
    keys=('building','highway','waterway','natural','landuse','leisure','railway','amenity','man_made')
    processor=osmium.FileProcessor(str(path)).with_locations(index_storage).with_areas(osmium.filter.KeyFilter(*keys))
    processor.with_filter(osmium.filter.KeyFilter(*keys))
    # Conservative geographic envelope prefilter; precise intersection in SQLite builder.
    seen=0;scanned=0
    for obj in processor:
        scanned+=1
        if scanned%100000==0:progress('scanning New York extract',scanned)
        tags=dict(obj.tags)
        kind='building' if 'building' in tags else 'road' if 'highway' in tags else 'water' if 'waterway' in tags or tags.get('natural')=='water' else 'vegetation' if tags.get('natural') in ('tree','wood','scrub') or tags.get('landuse')=='forest' else 'infrastructure'
        try:
            if obj.is_area():
                if kind=='road' or 'waterway' in tags: continue
                raw=wkb.loads(factory.create_multipolygon(obj),hex=True)
                oid=('way' if obj.from_way() else 'relation')+'-'+str(obj.orig_id())
            elif obj.is_way():
                if kind=='building' or (obj.is_closed() and kind!='road' and 'waterway' not in tags): continue
                coords=[(n.lon,n.lat) for n in obj.nodes]
                if len(coords)<2: continue
                raw=LineString(coords); oid='way-'+str(obj.id)
            elif obj.is_node() and kind in ('vegetation','infrastructure'):
                raw=Point(obj.lon,obj.lat); oid='node-'+str(obj.id)
            else: continue
            a,b,c,d=raw.bounds
            if c < west or a > east or d < south or b > north: continue
            geom=geometry_project(raw)
            if not county.intersects(geom): continue
            parts=list(geom.geoms) if geom.geom_type=='MultiPolygon' else [geom]
            for i,part in enumerate(parts):
                points=list(part.exterior.coords) if part.geom_type=='Polygon' else list(part.coords)
                h,status=engine.height(tags) if kind=='building' else (0,'not applicable')
                yield {'id':'osm-'+oid+(f'-part-{i}' if len(parts)>1 else ''),'kind':kind,'points':points,'geometry':mapping(part),'tags':tags,'name':tags.get('name'),'height_m':h,'height_status':status,'color':tags.get('building:colour'),'accuracy':{'footprint':'mapped OSM geometry; survey accuracy unknown','height':status,'facade':'unknown','roof':'unknown','texture':'unknown','terrain':'unknown'},'asset_key':'osm-'+oid}
            seen+=1
        except (osmium.InvalidLocationError, RuntimeError, ValueError): continue
        if seen and seen%5000==0: progress('extracting',seen)

def run(path=None,size=store.SIZE,progress=lambda *a:None):
    with store.exclusive_build():
        return _run(path,size,progress)

def _run(path,size,progress):
    if path:
        path=Path(path); source={'url':str(path),'license':LICENSE,'source_date':None,'sha256':hash_file(path),'acquired_at':store.now()}
    else: path,source=acquire(progress)
    previous=store.manifest()
    if previous and previous['source'].get('sha256')==source['sha256'] and previous['size']==size and previous.get('pipeline_version')==store.PIPELINE_VERSION:
        progress('already current',previous['feature_count']);return previous
    for abandoned in store.ROOT.glob('index-*'):
        if abandoned.is_dir():shutil.rmtree(abandoned)
    store.ensure_space(path.stat().st_size*4)
    with tempfile.TemporaryDirectory(prefix='index-',dir=store.ROOT) as tmp:
        index=Path(tmp)/'boundary.idx'
        progress('finding county boundary',0)
        boundary=county_boundary(path,'sparse_file_array,'+str(index))
        index.unlink(missing_ok=True)
        progress('extracting',0)
        return store.build(extract(path,boundary,progress,'sparse_file_array,'+str(Path(tmp)/'features.idx')),source,size,progress,boundary)

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--pbf',type=Path); p.add_argument('--chunk-size',type=int,default=store.SIZE)
    args=p.parse_args(); print(json.dumps(run(args.pbf,args.chunk_size,lambda *a:print(*a,flush=True)),indent=2))
