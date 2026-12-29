"""Bounded Rochester surface survey against the packed real map.
Only independently colour-confirmed line coordinates and attribution leave the worker.
Raw elevation and photos stay temporary. County relief is a derived measurement.
"""
import argparse, gzip, json, math, os, sys, time
from pathlib import Path
from collections import defaultdict
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import numpy as np
from PIL import Image, ImageDraw
import world_defects as wd
import world_relief as wr
import world_store as store
from downloader import Policy
from tools import asset_sources

FOCUS={'256:-3:2':(-640,538),'256:-3:1':(-716,500),'256:-2:2':(-430,595),
       '256:-5:1':(-1105,413),'256:-5:2':(-1084,625),'256:-4:1':(-900,367),
       '256:-4:2':(-884,684),'256:-2:1':(-391,426),'256:-3:3':(-664,888)}
POLICY=Policy(read_timeout=20,max_read_timeout=25,give_up_after=45,backoff_max=4)
def chunk_doc(mapdir,cid):
    with gzip.open(mapdir/'chunks'/f"{cid.replace(':','_')}.json.gz",'rt') as f:
        return json.load(f)

def mask(mapdir,cid,pad=0):
    size,cx,cy=map(int,cid.split(':'));n=round((size+2*pad)/wr.FETCH)
    x0,y0=cx*size-pad,cy*size-pad
    img=Image.new('L',(n,n),0)
    for kinds,value in ((('road','parking','crosswalk','white','yellow','bike'),1),(('sidewalk','plaza'),2)):
        for dx in (-1,0,1) if pad else (0,):
            for dy in (-1,0,1) if pad else (0,):
                a,b=cx+dx,cy+dy
                try:d=chunk_doc(mapdir,f'{size}:{a}:{b}')
                except FileNotFoundError:continue
                for s in d.get('streets',[]):
                    if s['kind'] not in kinds:continue
                    # Render holes per polygon to retain other overlapping valid surfaces.
                    layer=Image.new('L',(n,n),0);draw=ImageDraw.Draw(layer)
                    for i,ring in enumerate(s['rings']):
                        if len(ring)>=3:draw.polygon([((x+a*size-x0)/wr.FETCH,(y+b*size-y0)/wr.FETCH) for x,y in ring],fill=value if i==0 else 0)
                    img.paste(layer,mask=layer.point(lambda p:255 if p else 0))
    return np.asarray(img)

def county_dem(cid):
    return wr.fetch(cid,POLICY)

def candidate_caps(metas,focus,max_photos=42):
    groups=defaultdict(list)
    for m in metas:
        try:
            lon,lat=m['computed_geometry']['coordinates'][:2];x,y=store.project(float(lon),float(lat))
            if not m.get('computed_rotation') or (m.get('camera_type') not in ('spherical','equirectangular') and not m.get('camera_parameters')) or not m.get('thumb_original_url') or m.get('exif_orientation') not in (None,1):continue
            if time.gmtime(m['captured_at']/1000).tm_year<2015:continue
            if math.hypot(x-focus[0],y-focus[1])>85:continue
            groups[str(m.get('sequence') or m['id'])].append((m,x,y))
        except (KeyError,TypeError,ValueError,OverflowError):continue
    candidates=[]
    for seq,ms in groups.items():
        ms.sort(key=lambda m:m[0]['captured_at'])
        picks=[]
        for m,x,y in ms:
            if not picks or math.hypot(x-picks[-1][1],y-picks[-1][2])>=2:picks.append((m,x,y))
        if len(picks)<6:continue
        windows=[picks[i:i+14] for i in range(0,max(1,len(picks)-13))]
        best=min(windows,key=lambda w:sum(math.hypot(x-focus[0],y-focus[1]) for _,x,y in w)/len(w))
        score=sum(math.hypot(x-focus[0],y-focus[1]) for _,x,y in best)/len(best)
        candidates.append((score,-len(best),-best[-1][0]['captured_at'],seq,[m for m,_,_ in best]))
    out=[];used=0
    for _,_,_,seq,ms in sorted(candidates):
        if used+len(ms)>max_photos:continue
        out.append(ms);used+=len(ms)
    return out

def discover_focus(cid,token):
    x,y=FOCUS[cid];t,o=store.projection()
    pts=[t.transform(o[0]+x+dx,o[1]+y+dy,direction='INVERSE') for dx in (-75,75) for dy in (-75,75)]
    lon,lat=zip(*pts)
    q={'bbox':','.join(f'{a:.6f}' for a in (min(lon),min(lat),max(lon),max(lat))),'fields':wd.FIELDS,'limit':1000}
    data=asset_sources.request_json('https://graph.mapillary.com/images',q,token=token)
    return data.get('data',[])

def collect_defects(mapdir,cid,out,token):
    metas=discover_focus(cid,token);caps=candidate_caps(metas,FOCUS[cid])
    print(f'{cid}: {len(metas)} poses in search, {len(caps)} bounded sequences / {sum(map(len,caps))} originals',flush=True)
    used_metas={str(m['id']):m for seq in caps for m in seq}
    dem_cache={}
    def dem_for(cid):
        if cid not in dem_cache:dem_cache[cid]=wr.ground_grid(county_dem(cid))
        return dem_cache[cid]
    ground=wd.Ground(dem_for=dem_for,paved_for=lambda c:mask(mapdir,c))
    lines,notes,seen,used,creators=wd.process_chunk(cid,token,ground,log=lambda msg:print(str(msg).split('?')[0][:240],flush=True),selected_caps=caps,strict_evidence=True)
    raw,doc=wd.encode(cid,lines,notes,seen)
    images={i:{'creator':(used_metas[i].get('creator') or {}).get('username',''),'date':time.strftime('%Y-%m-%d',time.gmtime(used_metas[i]['captured_at']/1000)),
               'url':'https://www.mapillary.com/app/?pKey='+i} for i in sorted({str(i) for ln in doc['lines'] for i in ln['img']}) if i in used_metas}
    doc.update({'method':'separated, registered multi-view plus full-resolution colour confirmation; County 2017 ground; OSM pavement mask',
                'images':images,'license':'CC BY-SA 4.0 (image-derived line geometry); ODbL 1.0 for derived metadata','coverage':'bounded downtown pilot; inferred position, not surveyed','focus':list(FOCUS[cid])})
    out.mkdir(parents=True,exist_ok=True)
    (out/(cid.replace(':','_')+'.json')).write_text(json.dumps(doc,separators=(',',':')))
    print(f'{cid}: processed {len(used)} photos, {len(notes)} captures, {doc["observed_m2"]} m2 observed, {len(doc["lines"])} eligible lines',flush=True)

def collect_relief(mapdir,cid,out):
    dem=county_dem(cid);paved=mask(mapdir,cid,wr.PAD)
    if dem.shape!=paved.shape:raise ValueError(f'County raster {dem.shape}, shape expected {paved.shape}')
    r,p,stats=wr.measure(dem,paved)
    out.mkdir(parents=True,exist_ok=True)
    (out/(cid.replace(':','_')+'.bin.gz')).write_bytes(wr.encode(r,p))
    print(cid,stats,flush=True)
    return stats

def main():
    p=argparse.ArgumentParser();p.add_argument('mapdir',type=Path);p.add_argument('out',type=Path)
    p.add_argument('--chunk',required=True);p.add_argument('--mode',choices=('defects','relief'),required=True)
    args=p.parse_args()
    if args.mode=='relief':collect_relief(args.mapdir,args.chunk,args.out);return
    token=os.environ.get('MAPILLARY_ACCESS_TOKEN','').strip()
    if not token:raise SystemExit('Mapillary token unavailable')
    store.ROOT=Path(os.environ.get('RUNNER_TEMP','/tmp'))/'roc-surface-raw'
    try:collect_defects(args.mapdir,args.chunk,args.out,token)
    except HTTPError as exc:raise SystemExit(f'Mapillary/County HTTP {exc.code}; no result published') from None
if __name__=='__main__':main()
