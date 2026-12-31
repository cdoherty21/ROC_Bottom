"""Store 1 byte of public NAIP-derived green/brown tone per 16m agricultural cell.
No raw aerial imagery or inferred crop species/row directions are published.
Usage: python field_tone.py landcover.gz directory-of-four-8m-NAIP-jpegs
"""
import sys,gzip,json,base64,hashlib
from pathlib import Path
import numpy as np
from PIL import Image
p=Path(sys.argv[1]);d=json.load(gzip.open(p));folder=Path(sys.argv[2]);w,h=d['w'],d['h']
lc=np.frombuffer(base64.b64decode(d['data']),dtype='u1').reshape(h,w,2)[:,:,0];out=np.zeros((h,w),np.uint8);sources=[]
for j in range(2):
 for i in range(2):
  f=folder/f'field-tone-{i}-{j}.jpg'
  a=np.array(Image.open(f).convert('RGB'))[::-1].astype(np.float32)
  assert a.shape==(h,w,3),a.shape # 8m output on half of region; 16m half = w/2,h/2
  a=a.reshape(h//2,2,w//2,2,3).mean(axis=(1,3))
  # Relative visible reflectance distinguishes green vegetation vs brown/gold
  # fields. It is an imagery tone estimate, not NDVI or a species classification.
  rg=a[:,:,0]/np.maximum(a[:,:,1],1)
  tone=np.clip((rg-.73)/.42,0,1)
  iy=slice(j*h//2,(j+1)*h//2);ix=slice(i*w//2,(i+1)*w//2)
  crop=np.isin(lc[iy,ix],[81,82]);valid=crop&(a.mean(axis=2)>25)&(a.mean(axis=2)<245)
  out[iy,ix][valid]=1+np.round(tone[valid]*254).astype(np.uint8)
  sources.append({'tile':[i,j],'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'size':list(a.shape[:2]),'source':'USDA NAIP via USGS National Map, 8m response sampling, historical imagery'})
raw=out.tobytes();d['fieldTone']={'data':base64.b64encode(raw).decode(),'sha256':hashlib.sha256(raw).hexdigest(),'sources':sources,'description':'0=no valid aerial color, 1–255 green-to-brown source color estimate'}
p.write_bytes(gzip.compress(json.dumps(d,separators=(',',':')).encode(),compresslevel=9,mtime=0))
v=out[out>0];print('color observations',v.size,'green-ish',int((v<=85).sum()),'intermediate',int(((v>85)&(v<=170)).sum()),'brown-ish',int((v>170).sum()),'compressed source bytes',p.stat().st_size)
