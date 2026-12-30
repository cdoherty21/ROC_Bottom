"""Build compact source-backed roof-colour hints from public-domain NAIP imagery.
Never publishes or stores aerial photographs in the game. Only a quantized color
keyed by hashed existing building ID. The result is an appearance hint, not a
measured roofing material, facade photograph, or claim about a current building.
"""
from argparse import ArgumentParser
from pathlib import Path
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import gzip, hashlib, json, math, time
from urllib.request import urlopen
from urllib.parse import urlencode
import numpy as np
from PIL import Image
from shapely.geometry import Polygon
from shapely import contains_xy
from pyproj import Transformer

SOURCE="https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage"
LICENSE="https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-national-agriculture-imagery-program-naip"
ORIGIN=Transformer.from_crs(4326,32618,always_xy=True).transform(-77.596,43.153)
STEP=3; N=2048; SPAN=STEP*N
def read(p):
    with gzip.open(p,'rt') as f:return json.load(f)
def sha(b):return hashlib.sha256(b).hexdigest()
def key(id):return hashlib.sha256(id.encode()).digest()[:8]
def sample(g,img,x0,y0):
    # Strict interior pixel centres only; erode footprint to reject edge mixing.
    interior=g.buffer(-.85)
    if interior.is_empty:return None,'small_interior'
    a,b,c,d=interior.bounds
    left=max(0,math.floor((a-x0)/STEP));right=min(N-1,math.floor((c-x0)/STEP))
    bottom=max(0,math.floor((b-y0)/STEP));top=min(N-1,math.floor((d-y0)/STEP))
    if left>right or bottom>top:return None,'off_tile'
    # Bound sampling on very large roofs; deterministic regular 1..N pixel grid.
    stride=max(1,math.ceil(max(right-left+1,top-bottom+1)/40))
    columns=np.arange(left,right+1,stride);rows=np.arange(bottom,top+1,stride)
    xx,yy=np.meshgrid(x0+(columns+.5)*STEP,y0+(rows+.5)*STEP)
    mask=contains_xy(interior,xx,yy)
    pixels=img[N-1-rows[:,None],columns[None,:]][mask].astype(np.float32)
    # Reject tree canopies, dark shadows, and saturated nonroof observations.
    if len(pixels)<3:return None,'small_sample'
    r,gc,b=pixels.T;light=pixels.mean(1);spread=np.max(pixels,1)-np.min(pixels,1)
    good=(light>42)&(light<235)&(spread<90)&~((gc>r*1.09)&(gc>b*1.10))
    valid=pixels[good]
    if len(valid)<3 or len(valid)<.65*len(pixels):return None,'vegetation_shadow_or_mixed'
    # The image is sun/shadow dependent. A conservative color hint is darkened
    # and softly neutralized to avoid passing aerial illumination into albedo.
    q=np.quantile(valid.mean(1),[.25,.75])
    if q[1]-q[0]>48:return None,'variable_sample'
    med=np.median(valid,axis=0);tone=np.clip((med*.87+np.array([100,98,95])*.13)*.83,36,200)
    color=tuple(int(round(v/4)*4) for v in tone)
    return color,None

def fetch(tile,work,offline=False):
    x,y=tile; p=work/f'{x}_{y}.jpg';bbox=[ORIGIN[0]+x*SPAN,ORIGIN[1]+y*SPAN,ORIGIN[0]+(x+1)*SPAN,ORIGIN[1]+(y+1)*SPAN]
    args={'bbox':','.join(map(str,bbox)),'bboxSR':32618,'imageSR':32618,'size':f'{N},{N}','format':'jpg','pixelType':'U8','interpolation':'RSP_BilinearInterpolation','f':'image'}
    url=SOURCE+'?'+urlencode(args)
    if not p.exists() and not offline:
        for attempt in range(1):
            try:
                with urlopen(url,timeout=40) as r:b=r.read()
                from io import BytesIO
                im=Image.open(BytesIO(b));im.load()
                if im.size!=(N,N):raise ValueError('unexpected NAIP dimensions')
                p.write_bytes(b);break
            except Exception as e:
                print('Tile fetch error',tile,type(e).__name__,str(e)[:120],flush=True)
                time.sleep(2+attempt*3)
    if not p.exists():return None,None
    try:
        image=np.array(Image.open(p).convert('RGB'))
        if image.shape!=(N,N,3) or image.std()<10:return None,None
        return image,{'tile':list(tile),'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size,'url':url}
    except Exception:return None,None

def run(mapdir,photos,out,work,offline=False):
    work.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
    index=json.loads((photos/'index.json').read_text());protected=set()
    for cell in index.get('cells',[]):
        for r in json.loads((photos/'cells'/f'{cell}.json').read_text()):protected.update([r['id'],*r.get('also',[])])
    # Dedupe on stable building ID using the verified map footprint index, not addresses.
    groups=defaultdict(list);seen=set();protected_found=set()
    counts=Counter()
    keys=set()
    for p in sorted((mapdir/'footprint_tiles').glob('*.json.gz')):
        if p.name=='index.json.gz':continue
        for id,rings in read(p):
            if id in seen:continue
            seen.add(id);k=key(id);assert k not in keys,'ID hash collision';keys.add(k)
            if id in protected or id.split('-part-')[0] in protected:protected_found.add(id);continue
            g=Polygon(rings[0],rings[1:])
            if g.is_empty or not g.is_valid:counts['invalid_geometry']+=1;continue
            pt=g.representative_point();tile=(-.5,-.5) if -SPAN/2<=pt.x<SPAN/2 and -SPAN/2<=pt.y<SPAN/2 else (math.floor(pt.x/SPAN),math.floor(pt.y/SPAN));groups[tile].append((id,g))
    groups=dict(sorted(groups.items(),key=lambda kv:(kv[0]!=(-.5,-.5),-len(kv[1]))))
    print('Footprints:',len(seen),'protected:',len(protected_found),'tiles for imagery:',len(groups),flush=True)
    results={};sources=[]
    def one(item):
        tile,rows=item;img,source=fetch(tile,work,offline); c=Counter(); colors={}
        if img is None:c['source_unavailable']+=len(rows);return source,c,colors
        for id,g in rows:
            tone,reason=sample(g,img,tile[0]*SPAN,tile[1]*SPAN)
            if tone is None:c[reason]+=1
            else:colors[key(id)]=bytes(tone);c['sampled']+=1
        return source,c,colors
    # Only occupied cells; two concurrent bounded requests. No per-home requests.
    with ThreadPoolExecutor(max_workers=2) as pool:
        for tile,(source,c,colors) in zip(groups,pool.map(one,groups.items())):
            counts.update(c);results.update(colors)
            if source:sources.append(source)
            print('Processed tile',tile,dict(c),'cumulative',len(results),flush=True)
    shard=defaultdict(list)
    for k,color in sorted(results.items()):shard[k[0]>>4].append(k+color)
    files=[]
    for i,rows in sorted(shard.items()):
        name=f'roof-{i:x}.bin.gz';payload=gzip.compress(b''.join(rows),9,mtime=0);(out/name).write_bytes(payload);files.append({'file':name,'records':len(rows),'sha256':sha(payload)})
    about=json.loads((mapdir/'about.json').read_text())
    counts['protected_photo_or_records']=len(protected_found);counts['total_building_ids']=len(seen)
    report={'schema':'roc-roof-tone/1','base_map_commit':about['commit'],'world_id':read(mapdir/'snapshot.json.gz')['world']['id'],
            'source':SOURCE,'license':'USDA NAIP public domain via USGS National Map','license_url':LICENSE,'resolution_m':STEP,'pixels_per_image':N,
            'source_images':len(sources),'offline_cache_only':offline,'image_acquisition':'rolling NAIP image service; exact imagery capture date varies and not asserted','sources':sources,
            'counts':dict(counts),'files':files,'format':'fixed 11-byte rows: SHA256(building id)[0:8], quantized RGB; gzip',
            'limitations':'Interior aerial pixel colour hint only, not measured surface material; withheld for small, mixed, vegetated or shadowed samples. No photos, addresses or private reference images distributed. Source-mapped roof colors and prior matches remain authoritative.'}
    (out/'roof-tones.json').write_text(json.dumps(report,indent=2));print(json.dumps(report['counts'],indent=2),flush=True)
    return report
if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('--map',type=Path,required=True);p.add_argument('--photoreal',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--work',type=Path,required=True);p.add_argument('--offline',action='store_true');a=p.parse_args();run(a.map,a.photoreal,a.out,a.work,a.offline)
