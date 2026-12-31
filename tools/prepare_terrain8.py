"""One-shot authoritative USGS 3DEP 8m raster archive, exact spatial/hash gate.

No paid service or runtime dependency. Source GeoTIFFs are fetched once, their
exact reviewed content hashes and spatial metadata checked, then compact
signed-centimeter little-endian grids are recorded with their source receipt.
"""
import argparse, gzip, hashlib, json, pathlib, urllib.request
import numpy as np
from PIL import Image

def sha(data): return hashlib.sha256(data).hexdigest()

def create_archive(plan_path, cache, out):
    plan=json.loads(plan_path.read_bytes())
    if plan['schema']!='roc-terrain8-source-plan/1' or plan['grid_m']!=8 or plan['crs']!='EPSG:32618': raise ValueError('Unexpected terrain plan')
    cache.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
    records=[]
    for row in plan['blocks']:
        p=cache/row['tiff'];x,y,w,h=row['bounds_game_m']
        if not p.exists():
            with urllib.request.urlopen(row['url'],timeout=120) as res: raw=res.read()
            if sha(raw)!=row['raster_sha256']: raise ValueError(f'USGS raster changed for {p.name}; review source before updating pin')
            p.write_bytes(raw)
        raw=p.read_bytes()
        if sha(raw)!=row['raster_sha256']: raise ValueError(f'Raster checksum mismatch {p.name}')
        im=Image.open(p);a=np.asarray(im)
        width,height=w//8+1,h//8+1;scale=im.tag_v2.get(33550);tie=im.tag_v2.get(33922)
        ox,oy=plan['projection_origin_m']
        if im.size!=(width,height) or a.shape!=(height,width) or not scale or not tie or abs(scale[0]-8)>.000001 or abs(scale[1]-8)>.000001 or abs(tie[3]-(ox+x-4))>.001 or abs(tie[4]-(oy+y+h+4))>.001 or not np.isfinite(a).all() or a.min()<-100 or a.max()>450:
            raise ValueError(f'Invalid georeferencing or elevation range for {p.name}')
        # north-first source pixels -> game south-first nodes, centimeter offset
        cm=np.rint((a[::-1]-plan['elev_ref_m'])*100).astype('<i2')
        binary=cm.tobytes()
        if sha(binary)!=row['grid_sha256']:raise ValueError(f'Grid checksum mismatch {p.name}')
        fname=f'grid8_{x}_{y}_{w}_{h}.bin.gz';(out/fname).write_bytes(gzip.compress(binary,compresslevel=6,mtime=0))
        records.append({**row,'file':fname,'width':width,'height':height})
    manifest={**plan,'schema':'roc-terrain8-archive/1','blocks':records}
    (out/'manifest.json').write_text(json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n',encoding='utf-8')
    print('Verified source archive:',len(records),'blocks; manifest SHA256',sha((out/'manifest.json').read_bytes()))
    return manifest

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--plan',type=pathlib.Path,default=pathlib.Path('cloud/terrain8/source-plan.json'));p.add_argument('--cache',type=pathlib.Path,required=True);p.add_argument('--output',type=pathlib.Path,required=True);args=p.parse_args();create_archive(args.plan,args.cache,args.output)
