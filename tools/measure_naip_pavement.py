"""Produce conservative public-domain NAIP pavement tone, 4m cells, for web.
Road interiors only. Paint, vegetation, unusually dark shadows and unusually
bright pixels withheld. No cracks, puddles, road elevations or precise patch
boundaries are inferred. Input comes from the actual assembled map geometry.
"""
import argparse, base64, gzip, io, json, time, urllib.request, urllib.parse
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer

URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage'
ORIGIN = (-77.596,43.153)
BOX=(-2048,-512,0,1536)  # Downtown pilot, game metres, 64 chunks.
CELL=4
N=256//CELL
REF=128
SCALE=160

def get_image():
    e,n=Transformer.from_crs(4326,32618,always_xy=True).transform(*ORIGIN)
    west,south,east,north=BOX
    params={'bbox':f'{e+west},{n+south},{e+east},{n+north}', 'bboxSR':32618,'imageSR':32618,
            'size':f'{east-west},{north-south}','format':'jpg','f':'image',
            'renderingRule':'{"rasterFunction":"NaturalColor"}'}
    with urllib.request.urlopen(URL+'?'+urllib.parse.urlencode(params),timeout=90) as r:
        im=Image.open(io.BytesIO(r.read())).convert('RGB')
    if im.size!=(east-west,north-south): raise ValueError(f'unexpected image {im.size}')
    return np.asarray(im)[::-1].copy() # world y/south-to-north

def road_mask(chunk):
    # Rings are chunk-local world coordinates, not latitude/longitude.
    road=Image.new('L',(256,256),0)
    exclusion=Image.new('L',(256,256),0)
    for s in chunk['streets']:
        if s['kind'] not in ('road','parking','white','yellow','crosswalk','bike'): continue
        target=road if s['kind'] in ('road','parking') else exclusion
        pen=ImageDraw.Draw(target)
        for i,r in enumerate(s['rings']): pen.polygon([(float(x)-.5,float(y)-.5) for x,y in r],fill=255 if i==0 else 0)
    road=road.filter(ImageFilter.MinFilter(3))
    exclusion=exclusion.filter(ImageFilter.MaxFilter(3))
    return (np.asarray(road)>0)&(np.asarray(exclusion)==0)

def valid_pixels(rgb,mask):
    v=rgb.astype(np.float32)/255.
    lin=v**2.2
    lum=lin@np.array([.2126,.7152,.0722],dtype=np.float32)
    # Reject visibly coloured material, shadows, white markings and car pixels.
    # Absolute cutoffs conservative; local cell median further reduces isolated outliers.
    return lum,mask &(lum>.16)&(lum<.60)&(v.max(2)-v.min(2)<.15)&(v[...,2]-v[...,0]<.055)

def summarize(lum,ok):
    cells=lum.reshape(N,CELL,N,CELL).transpose(0,2,1,3).reshape(N,N,CELL*CELL)
    valid=ok.reshape(N,CELL,N,CELL).transpose(0,2,1,3).reshape(N,N,CELL*CELL)
    out=np.full((N,N),np.nan,np.float32)
    for j,i in zip(*np.where(valid.sum(2)>=4)):
        a=cells[j,i,valid[j,i]]
        if np.max(a)<=np.min(a)*2.2: out[j,i]=np.median(a)
    return out

def smooth_fill(a):
    # Fill the nearest few cells only where an observation exists nearby. No
    # extrapolation from one street to another at district scale.
    ok=np.isfinite(a)
    val=np.where(ok,a,0)
    weight=ok.astype(np.float32)
    for r in (1,2):
        p=np.pad(val,r); w=np.pad(weight,r)
        v=sum(p[i:i+N,j:j+N] for i in range(2*r+1) for j in range(2*r+1))
        n=sum(w[i:i+N,j:j+N] for i in range(2*r+1) for j in range(2*r+1))
        fill=(weight==0)&(n>=2)
        val[fill]=v[fill]/n[fill]; weight[fill]=1
    return np.where(weight>0,val,np.nan)

def main():
    ap=argparse.ArgumentParser();ap.add_argument('map',type=Path);ap.add_argument('out',type=Path);args=ap.parse_args()
    im=get_image();w,s,e,n=BOX
    chunks={}
    for cx in range(w//256,e//256):
        for cy in range(s//256,n//256):
            f=args.map/'chunks'/f'256_{cx}_{cy}.json.gz'
            if not f.exists(): continue
            with gzip.open(f,'rt') as fp:d=json.load(fp)
            rgb=im[cy*256-s:(cy+1)*256-s,cx*256-w:(cx+1)*256-w]
            lum,ok=valid_pixels(rgb,road_mask(d))
            a=summarize(lum,ok)
            if np.isfinite(a).sum()>=10: chunks[f'256_{cx}_{cy}']=a
    observed=sum(int(np.isfinite(a).sum()) for a in chunks.values())
    if observed<100:raise ValueError('no meaningful asphalt measurements')
    median=float(np.median(np.concatenate([a[np.isfinite(a)] for a in chunks.values()])))
    out={}
    for k,a in sorted(chunks.items()):
        ratio=np.log(smooth_fill(a)/median)
        q=np.where(np.isfinite(ratio),np.clip(np.rint(REF+SCALE*np.clip(ratio,-.36,.36)),1,255),0).astype('uint8')
        out[k]=base64.b64encode(q.tobytes()).decode('ascii')
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps({'source':'USGS NAIP Imagery (public domain)','sourceUrl':URL,'retrieved':'2026-12-28','box':BOX,'cellMetres':CELL,'samples':observed,'medianLinear':median,'chunks':out},separators=(',',':'))+'\n')
    print('chunks',len(out),'actual observed 4m cells',observed,'median',median,'bytes',args.out.stat().st_size)
if __name__=='__main__':main()
