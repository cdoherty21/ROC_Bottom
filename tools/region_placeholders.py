"""Stage a source-backed, full story-region placeholder map alongside the existing published map.

Never replaces a live branch; command requires a separate output directory.
OSM mapped buildings/roads retain IDs and tags; public aerial footprints fill
holes after geometry checks. Original detailed feature records and detail
rasters are copied byte-for-byte (only additions to feature chunks).
"""
import argparse
import base64
from collections import Counter, defaultdict
import gzip
import hashlib
import json
import math
from pathlib import Path
import shutil
import sys
import time
from urllib.request import urlopen
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import numpy as np
from PIL import Image
from pyproj import Transformer
from shapely import force_2d, from_wkb, transform
from shapely.geometry import box, shape, mapping
from shapely.geometry.polygon import orient
from shapely.prepared import prep
from shapely.strtree import STRtree
import world_acquire
import world_store
import world_streets
import world_fill

SIZE=256
MS_DATE='2026-11-12'
MS_BASE='https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=UnitedStates/'
MS_FILES={
 '030232023':MS_BASE+'quadkey=030232023/part-00005-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz',
 '030232201':MS_BASE+'quadkey=030232201/part-00016-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz'}
OSM_URL=world_acquire.URL
NYS_URL='https://gisdata.ny.gov/GISData/State/Building_Footprints/Monroe_Building_Footprints.zip'
DEM_URL='https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
MS_LICENSE='https://cdla.dev/permissive-2-0/'
OSM_LICENSE='https://opendatacommons.org/licenses/odbl/1-0/'
CREDIT=[
 'OpenStreetMap contributors — ODbL 1.0',
 f'Microsoft GlobalMLBuildingFootprints {MS_DATE} — CDLA Permissive 2.0 ({MS_LICENSE})',
 'Microsoft US Building Footprints via NYS ITS Geospatial Services — ODbL 1.0',
 'USGS 3DEP elevation — public domain, 16 m sampled grid outside original LiDAR corridor'
]

def log(*a):
 print(*a,flush=True)

def read(p):return json.loads(gzip.decompress(p.read_bytes()))
def put(p,d):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_bytes(gzip.compress(json.dumps(d,separators=(',',':'),allow_nan=False).encode(),5,mtime=0))
def file_hash(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  while b:=f.read(4*1024**2):h.update(b)
 return h.hexdigest()
def polygon(g):
 return g.geom_type=='Polygon' and g.is_valid and not g.is_empty and g.area>0
def parts(g):
 if g.geom_type=='Polygon':yield g
 elif g.geom_type=='MultiPolygon':yield from g.geoms
def chunk(x,y,s=SIZE):return f'{s}:{x}:{y}'
def chunk_file(root,cid):return root/'chunks'/(cid.replace(':','_')+'.json.gz')
def detail_file(root,cid):return root/'detail'/(cid.replace(':','_')+'.json.gz')
def tile_cells(g,s=SIZE,halo=0):
 a,b,c,d=g.bounds
 pg=prep(g)
 for x in range(math.floor((a-halo)/s),math.floor((c+halo)/s)+1):
  for y in range(math.floor((b-halo)/s),math.floor((d+halo)/s)+1):
   if pg.intersects(box(x*s-halo,y*s-halo,(x+1)*s+halo,(y+1)*s+halo)):yield (x,y)
def source_geom(g, source_crs):
 tr=Transformer.from_crs(source_crs,world_store.CRS,always_xy=True)
 _,origin=world_store.projection()
 def convert(points):
  x,y=tr.transform(points[:,0],points[:,1])
  return np.round(np.column_stack((x-origin[0],y-origin[1])),3)
 return transform(force_2d(g),convert)
def projector(source_crs):
 tr=Transformer.from_crs(source_crs,world_store.CRS,always_xy=True)
 _,origin=world_store.projection()
 def convert(points):
  x,y=tr.transform(points[:,0],points[:,1])
  return np.round(np.column_stack((x-origin[0],y-origin[1])),3)
 return lambda g:transform(force_2d(g),convert)
def valid_geom(f):
 try:
  g=shape(f['geometry'])
  if g.is_valid and not g.is_empty:return g
 except (ValueError,KeyError,TypeError):pass
 return None

def overlap(g,known,tree,threshold=.08):
 if tree is None:return False
 return any(g.intersection(known[i]).area > threshold*min(g.area,known[i].area) for i in tree.query(g))
def tree_for(gs):return STRtree(gs) if gs else None

def aerial_rows(files,nys,region,counts):
 # Strict spatial prefilter before expensive reprojection.
 _,origin=world_store.projection();inv=Transformer.from_crs(world_store.CRS,4326,always_xy=True)
 a,b,c,d=region.bounds
 corners=[inv.transform(x+origin[0],y+origin[1]) for x in [a,c] for y in [b,d]]
 west,south,east,north=min(x for x,y in corners)-.01,min(y for x,y in corners)-.01,max(x for x,y in corners)+.01,max(y for x,y in corners)+.01
 project=projector(4326); pr=prep(region)
 rows=[]
 for path in files:
  with gzip.open(path,'rt') as f:
   for line in f:
    rec=json.loads(line);raw=rec.get('geometry') or {};coords=raw.get('coordinates')
    counts['global_rows_read']+=1
    if raw.get('type')!='Polygon' or not coords or not coords[0]:continue
    x,y=coords[0][0][:2]
    if not(west<=x<=east and south<=y<=north):continue
    g=project(shape(raw))
    if not polygon(g) or not pr.covers(g.representative_point()):continue
    counts['global_inside']+=1
    props=rec.get('properties') or {};h=props.get('height');conf=props.get('confidence')
    # Heights are model estimates (not LiDAR surveys). Reject invalid/sentinel values.
    if not isinstance(h,(float,int)) or not math.isfinite(h) or not 1<=h<=150:h=None
    if isinstance(conf,(float,int)) and math.isfinite(conf) and conf<.5:
     counts['global_low_confidence_withheld']+=1;continue
    key='msft-global-'+hashlib.sha256(g.normalize().wkb).hexdigest()[:20]
    rows.append((g,key,h,'global'))
 log('Regional global Microsoft candidates:',len(rows))
 if nys:
  from pyogrio.raw import read as ogr_read
  location='/vsizip/{'+str(nys.resolve())+'}/Monroe_Building_Footprints.gdb'
  meta,fids,geometries,fields=ogr_read(location,columns=['Source'],return_fids=True)
  project=projector(meta['crs'])
  for fid,raw,source in zip(fids,geometries,fields[0]):
   counts['nys_rows_read']+=1
   if not raw or not world_fill.usable(source):
    counts['nys_non_ms_excluded']+=1;continue
   for i,g in enumerate(parts(project(from_wkb(raw)))):
    if not polygon(g) or not pr.covers(g.representative_point()):continue
    counts['nys_ms_inside']+=1
    rows.append((g,f'msft-{fid}-{i}',None,'nys'))
 return rows

def aerial_feature(g,key,h,src,roads,roadtree):
 # Preserve holes and exact projected outline. Labels describe model estimates only.
 g=orient(g,sign=1.)
 tag='garage' if g.area<55 else 'house' if g.area<420 else 'yes'
 hstatus='Microsoft ML height estimate; not measured' if h is not None else 'placeholder estimate from footprint size'
 h=round(h,2) if h is not None else 3.2 if tag=='garage' else 6.0 if tag=='house' else 8.0
 source='Microsoft GlobalMLBuildingFootprints '+MS_DATE if src=='global' else 'Microsoft US Building Footprints via NYS ITS'
 return {'id':key,'asset_key':key,'kind':'building','name':None,'points':list(g.exterior.coords),'geometry':mapping(g),
         'height_m':h,'height_status':hstatus,'color':None,'tags':{'building':tag},
         'accuracy':{'footprint':source+'; aerial inferred outline','use':'inferred from footprint area',
                     'height':hstatus,'facade':'unknown','roof':'unknown','terrain':'coarse USGS outside LiDAR corridor','texture':'unknown'},
         'regional_placeholder':True,'footprint_source':src}

def roads_conflict(g,roads,roadtree):
 if roadtree is None:return False
 core=g.buffer(-.65)
 return not core.is_empty and any(roads[i].intersects(core) for i in roadtree.query(g))

def add_aerial(rows,known,used,road_geom,removed,counts):
 # Global release gets first pass. State MS footprints only add residual gaps.
 for source in ('global','nys'):
  candidates=[r for r in rows if r[3]==source];known_tree=tree_for(known);roadtree=tree_for(road_geom)
  passed=[]
  for g,key,h,src in candidates:
   if key in used or key in removed or overlap(g,known,known_tree):
    counts[source+'_overlap_or_known']+=1;continue
   if roads_conflict(g,road_geom,roadtree):
    counts[source+'_road_conflict']+=1;continue
   passed.append((g,key,h,src))
  # Within-source duplicates: bigger footprint wins, stable ID breaks equal-area ties.
  passed.sort(key=lambda r:(-r[0].area,r[1]))
  gs=[r[0] for r in passed];pt=tree_for(gs);accepted=set()
  for i,(g,key,h,src) in enumerate(passed):
   if key in used or any(j in accepted and g.intersection(gs[j]).area>.30*min(g.area,gs[j].area) for j in pt.query(g)):
    counts[source+'_duplicate']+=1;continue
   used.add(key);accepted.add(i);known.append(g)
   counts[source+'_added']+=1;counts[source+'_with_height']+=h is not None
   yield aerial_feature(g,key,h,src,road_geom,roadtree),g

def collect(base,region,pbf,files,nys,work):
 counts=Counter()
 snap=read(base/'snapshot.json.gz')
 base_ids={c['id'] for c in snap['world']['chunks']}
 old_features={};old_build={};old_road={};removed=set()
 for p in sorted((base/'chunks').glob('*.json.gz')):
  for f in read(p)['features']:
   old_features.setdefault(f['id'],f)
 for key,f in old_features.items():
  if f['kind']=='building':
   g=valid_geom(f)
   if g is not None and polygon(g):old_build[key]=g
  elif f['kind']=='road':old_road[key]=f
 for p in sorted((base/'detail').glob('*.json.gz')):
  for k,v in (read(p).get('heights') or {}).items():
   if k.startswith('msft-') and (v[0] or 0)<2 and k not in old_build:removed.add(k)
 counts['existing_buildings']=len(old_build);counts['existing_roads']=len(old_road)
 geom=[];new=[];all_roads=dict(old_road)
 used=set(old_features);known=list(old_build.values());old_tree=tree_for(known);pr=prep(region)
 log('Existing',counts['existing_buildings'],'buildings; scanning OSM extract...')
 for f in world_acquire.extract(pbf,region,lambda *a:None,'sparse_file_array,'+str(work/'osm-index.idx')):
  if f['id'] in used:continue
  if f['kind'] not in ('building','road','water','vegetation'):continue
  g=valid_geom(f)
  if g is None:continue
  if f['kind']=='building':
   if not polygon(g) or not pr.covers(g.representative_point()) or f['tags'].get('building') in ('no','demolished','ruins'):continue
   counts['osm_building_candidates']+=1
   if overlap(g,known,old_tree): # old_tree indexes only first len(old_build) records
    counts['osm_overlaps_existing']+=1;continue
   f['regional_placeholder']=True;counts['osm_added']+=1;known.append(g)
   if f.get('height_status')!='placeholder estimate':counts['osm_tagged_height_or_levels']+=1
  elif f['kind']=='road':
   all_roads[f['id']]=f;counts['osm_road_added']+=1
  else:
   # Large landuse/water source geometry will be clipped per tile.
   g=g.intersection(region)
   if g.is_empty:continue
   if g.geom_type not in ('Polygon','MultiPolygon','LineString','Point'):continue
   f['geometry']=mapping(g)
   if g.geom_type=='Polygon':f['points']=list(g.exterior.coords)
   elif g.geom_type=='MultiPolygon':f['points']=list(max(g.geoms,key=lambda x:x.area).exterior.coords)
   else:f['points']=list(g.coords)
  new.append((f,g));used.add(f['id'])
 log('OSM new features:',len(new),dict(counts))
 # An independently mapped building takes priority over inferred aerial outlines.
 road_geom=[]
 for f in all_roads.values():
  t=f.get('tags') or {}
  if t.get('highway') not in ('primary','secondary','tertiary','residential','unclassified','living_street','motorway','trunk') or t.get('bridge') not in (None,'no') or t.get('tunnel') not in (None,'no'):continue
  g=valid_geom(f)
  if g is not None:road_geom.append(g)
 rows=aerial_rows(files,nys,region,counts)
 new.extend(add_aerial(rows,known,used,road_geom,removed,counts))
 log('Accepted new buildings:',counts['osm_added']+counts['global_added']+counts['nys_added'])
 # A small separate visual-only OSM pole count: no network topology retained.
 import osmium
 from shapely.geometry import Point
 project=projector(4326);poles=0
 for obj in osmium.FileProcessor(str(pbf)).with_filter(osmium.filter.EntityFilter(osmium.osm.NODE)).with_filter(osmium.filter.TagFilter(('power','pole'),('man_made','utility_pole'))):
  try:
   if pr.covers(project(Point(obj.lon,obj.lat))):poles+=1
  except osmium.InvalidLocationError:pass
 counts['osm_visible_pole_count']=poles
 return snap,base_ids,old_features,old_build,all_roads,new,counts

def dem_request(region,work):
 s=256;step=16
 w,south,e,n=region.bounds
 a,b,c,d=math.floor(w/s)*s,math.floor(south/s)*s,math.ceil(e/s)*s,math.ceil(n/s)*s
 _,(ox,oy)=world_store.projection()
 bounds=[ox+a-step/2,oy+b-step/2,ox+c+step/2,oy+d+step/2]
 W,H=int((c-a)/step+1),int((d-b)/step+1)
 url=DEM_URL+'?'+urlencode({'bbox':','.join(map(str,bounds)),'bboxSR':32618,'imageSR':32618,'size':f'{W},{H}','format':'tiff','pixelType':'F32','interpolation':'RSP_BilinearInterpolation','f':'image'})
 meta={'bounds':[a,b,c,d],'step':step,'width':W,'height':H,'source':url}
 return url,meta

def dem_tiles(base,region,work):
 url,meta=dem_request(region,work);d=work/'dem.tiff'
 if not d.exists():fetch(url,d)
 im=Image.open(d);a=np.array(im)
 if im.size!=(meta['width'],meta['height']) or not np.isfinite(a).all() or a.min()<-100 or a.max()>600:raise ValueError('Invalid elevation raster')
 tie=im.tag_v2.get(33922);scale=im.tag_v2.get(33550)
 _,(ox,oy)=world_store.projection()
 if not tie or not scale or abs(scale[0]-16)>.001 or abs(scale[1]-16)>.001 or abs(tie[3]-(ox+meta['bounds'][0]-8))>.01 or abs(tie[4]-(oy+meta['bounds'][3]+8))>.01:raise ValueError('Unexpected elevation raster georeferencing')
 # Convert north-first TIFF to the terrain API's south-first grid.
 a=np.rint((a[::-1]-150)*100).astype('<i2')
 from functools import lru_cache
 @lru_cache(maxsize=16)
 def old(cid):
  p=detail_file(base,cid)
  if not p.exists():return None
  d=read(p);raw=d.get('terrain_cm')
  if not raw:return None
  arr=np.frombuffer(base64.b64decode(raw),dtype='<i2').reshape((d['n'],d['n']))
  return arr,d
 def tile(x,y):
  x0,y0=x*SIZE,y*SIZE
  col=(x0-meta['bounds'][0])//16;row=(y0-meta['bounds'][1])//16
  z=a[row:row+17,col:col+17].copy()
  if z.shape!=(17,17):raise ValueError('Elevation grid does not cover tile')
  # Meet existing 2 m terrain at its actual sampled shared edge. Interior remains DEM.
  for dx,dy in ((-1,0),(1,0),(0,-1),(0,1)):
   q=old(chunk(x+dx,y+dy))
   if q is None:continue
   arr,d=q;stride=round(16/d['grid'])
   if stride<1 or 16%d['grid'] or arr.shape[0]!=SIZE/d['grid']+1:continue
   if dx==-1:z[:,0]=arr[::stride,-1]
   elif dx==1:z[:,-1]=arr[::stride,0]
   elif dy==-1:z[0,:]=arr[-1,::stride]
   else:z[-1,:]=arr[0,::stride]
  return {'id':chunk(x,y),'grid':16,'n':17,'origin':[x0,y0],'terrain_cm':base64.b64encode(z.tobytes()).decode(),
          'heights':{},'coarseTerrain':True,'terrain_source':'USGS 3DEP National Map, 16m sample; outer placeholder region'}
 return tile,meta,d

def fetch(url,p):
 if p.exists():return
 p.parent.mkdir(parents=True,exist_ok=True)
 tmp=p.with_suffix(p.suffix+'.part')
 try:
  with urlopen(url,timeout=120) as r, tmp.open('wb') as f:shutil.copyfileobj(r,f,1024*1024)
  tmp.replace(p)
 finally:tmp.unlink(missing_ok=True)

def stage(base,out,region_path,work):
 if out.exists() or base.resolve()==out.resolve() or base.resolve() in out.resolve().parents:raise ValueError('Choose a new output folder separate from input')
 r=json.loads(region_path.read_text());region=shape({'type':'MultiPolygon','coordinates':r['outline']})
 if not region.is_valid:region=region.buffer(0)
 cells=set(tile_cells(region));work.mkdir(parents=True,exist_ok=True)
 pbf=work/'finger_lakes.osm.pbf';fetch(OSM_URL,pbf)
 files=[work/f'ms-{k}.csv.gz' for k in MS_FILES]
 for p,url in zip(files,MS_FILES.values()):fetch(url,p)
 nys=work/'Monroe_Building_Footprints.zip';fetch(NYS_URL,nys)
 snap,base_ids,old_features,old_build,all_roads,new,counts=collect(base,region,pbf,files,nys,work)
 tile_elevation,dem_meta,demfile=dem_tiles(base,region,work)
 # Add original features to adjoining new cells only when their geometry reaches them.
 by=defaultdict(list);new_buildings={}
 for f,g in new:
  if f['kind']=='building':new_buildings[f['id']]=g
  for x,y in tile_cells(g,halo=12):
   cid=chunk(x,y)
   if (x,y) in cells and (cid not in base_ids or f['kind']=='building'):by[cid].append(f)
 for f in old_features.values():
  if f['kind'] not in ('building','road'):continue
  g=valid_geom(f)
  if g is None:continue
  for x,y in tile_cells(g,halo=12):
   cid=chunk(x,y)
   if (x,y) in cells and cid not in base_ids:by[cid].append(f)
 log('Writing',len(cells),'regional tiles, preserving',len(base_ids),'existing detail tiles...')
 shutil.copytree(base,out)
 metadata={c['id']:c for c in snap['world']['chunks']}
 prev_details=set(snap.get('detail',{}).get('chunks') or [])
 max_json=0;max_bytes=0;new_tiles=0
 for i,(x,y) in enumerate(sorted(cells)):
  cid=chunk(x,y);p=chunk_file(out,cid);added=by.get(cid,[])
  if cid in base_ids:
   if not added:continue
   d=read(p);old={f['id'] for f in d['features']};d['features']+=sorted([f for f in added if f['id'] not in old],key=lambda f:f['id'])
   # Keep original road surfaces/features. New placeholders can be distinguished by flag.
  else:
   new_tiles+=1;unique={f['id']:f for f in added}
   fs=list(world_store.render_features(list(unique.values()),cid));fs.sort(key=lambda f:f['id'])
   # Existing procedural street engine remains authoritative.
   streets=world_streets.generate(cid,fs) if any(f['kind']=='road' for f in fs) else []
   d={'id':cid,'features':fs,'streets':streets}
   put(detail_file(out,cid),tile_elevation(x,y));prev_details.add(cid)
  d['hash']=hashlib.sha256(world_store.encode(d['features'])).hexdigest()
  put(p,d);metadata[cid]={'id':cid,'x':x,'y':y,'count':len(d['features']),'hash':d['hash']}
  max_json=max(max_json,len(world_store.encode(d)));max_bytes=max(max_bytes,p.stat().st_size)
  if i%1000==0:log('Packed',i,'/',len(cells), 'new',new_tiles)
 snap['world']['chunks']=sorted(metadata.values(),key=lambda c:(c['x'],c['y']))
 snap['detail']['chunks']=sorted(prev_details)
 snap['detail']['coarse_region']={'grid_m':16,'source':'USGS 3DEP DEM','tiles':new_tiles,'original_lidar_tiles':len(base_ids)}
 put(out/'snapshot.json.gz',snap)
 # Existing road graph stays intact; append only new roads not already represented by a mapped ID.
 road_index=read(base/'roads.json.gz');old_road_ids={f['id'] for f in old_features.values() if f['kind']=='road'}
 keep=('highway','oneway','junction','motor_vehicle','vehicle','access','ref','bridge','tunnel','layer','indoor')
 road_index['roads'] += [{'name':f.get('name'),'points':[[round(v,3) for v in p[:2]] for p in f['points']],
                           'tags':{k:v for k,v in (f.get('tags') or {}).items() if k in keep}} for k,f in all_roads.items() if k not in old_road_ids]
 road_index['chunks']=[c['id'] for c in snap['world']['chunks']];put(out/'roads.json.gz',road_index)
 # Spatial index for close-zoom building outlines: no giant global download.
 footprint_index=defaultdict(list);ft=2048
 footprints={**old_build,**new_buildings}
 for key,g in footprints.items():
  rings=[[[round(x,2),round(y,2)] for x,y in ring.coords] for ring in (g.exterior,*g.interiors)]
  for x,y in tile_cells(g,s=ft):footprint_index[f'{x}_{y}'].append([key,rings])
 for key,rows in footprint_index.items():put(out/'footprint_tiles'/f'{key}.json.gz',rows)
 put(out/'footprint_tiles'/'index.json.gz',{'schema':'roc-building-tiles/1','tile_m':ft,'tiles':sorted(footprint_index)})
 # For existing UI compatibility retain original footprints file, not a global giant JSON.
 about=json.loads((out/'about.json').read_text());report={
  'schema':'roc-region-placeholder/1','base_map_commit':about.get('commit'),'base_map_built_at':about.get('built_at'),
  'boundary_area_km2':round(region.area/1e6,2),'region_tiles':len(cells),'prior_tiles':len(base_ids),'new_tiles':new_tiles,
  'unique_buildings':len(footprints),'new_buildings':len(new_buildings),'source_counts':dict(counts),'roads':len(road_index['roads']),
  'max_changed_tile_json_bytes':max_json,'max_changed_tile_gzip_bytes':max_bytes,'footprint_index_tiles':len(footprint_index),
  'sources':[{'name':'OSM Finger Lakes','url':OSM_URL,'sha256':file_hash(pbf),'license':OSM_LICENSE},
             {'name':'Microsoft GlobalMLBuildingFootprints','release':MS_DATE,'license':MS_LICENSE,'files':[{ 'url':u,'sha256':file_hash(p)}for p,u in zip(files,MS_FILES.values())]},
             {'name':'NYS Microsoft footprint rows','url':NYS_URL,'sha256':file_hash(nys),'license':OSM_LICENSE},
             {'name':'USGS 3DEP DEM','url':dem_meta['source'],'sha256':file_hash(demfile),'license':'US public domain'}],
  'caveats':['Not a survey of every existing building. Gaps and false positives in OSM/aerial imagery remain possible.','ML heights/fallback placeholders are not measured; excludes non-MS NYS rows.','Outer region is coarse terrain with estimated road details; original measured corridor retained.','Preview only: never published automatically.']}
 (out/'region-placeholders.json').write_text(json.dumps(report,indent=2))
 about['region_placeholders']=report;about['area']='Rochester story region (detailed corridor + source-backed placeholders)'
 about['buildings']=len(footprints);about['squares']=len(metadata);about['roads']=len(road_index['roads']);about['credits']=list(dict.fromkeys(about.get('credits',[])+CREDIT));(out/'about.json').write_text(json.dumps(about,indent=2))
 log(json.dumps(report,indent=2))
 return report

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__)
 p.add_argument('base',type=Path);p.add_argument('out',type=Path);p.add_argument('--work',type=Path,required=True)
 p.add_argument('--region',type=Path,default=ROOT/'cloud/roc_region.json');a=p.parse_args()
 stage(a.base,a.out,a.region,a.work)
