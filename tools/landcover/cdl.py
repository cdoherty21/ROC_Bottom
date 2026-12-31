"""Compact Rochester CDL identity + artistic row axes on the existing field mask.
Inputs are official annual CropScape county GeoTIFFs (30m). Source classes are
preserved; the 16m aligned grid is a nearest-neighbour representation, not a
higher-resolution crop survey. Axis estimates describe patch elongation only.
"""
import argparse, base64, gzip, hashlib, json, math, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import label

FIPS={'monroe2025':'36055','ontario-2025':'36069','wayne-2025':'36117','livingston-2025':'36051','orleans-2025':'36073','genesee-2025':'36037'}

def main():
 p=argparse.ArgumentParser();p.add_argument('landcover');p.add_argument('out');p.add_argument('tiffs',nargs='+');a=p.parse_args()
 s=json.load(gzip.open(a.landcover));w,h,step=s['w'],s['h'],s['step'];x0,y0=s['x0'],s['y0'];ox,oy=s['originUTM'];lc=np.frombuffer(base64.b64decode(s['data']),np.uint8).reshape(h,w,2)[...,0];valid=lc!=255;farm=np.isin(lc,[81,82]);sources=[]
 with tempfile.TemporaryDirectory() as tmp:
  vrt=Path(tmp)/'cdl.vrt';dest=Path(tmp)/'aligned.tif';subprocess.run(['gdalbuildvrt','-q','-srcnodata','0','-vrtnodata','0',str(vrt),*a.tiffs],check=True)
  subprocess.run(['gdalwarp','-q','-t_srs','EPSG:32618','-te',str(ox+x0),str(oy+y0),str(ox+x0+w*step),str(oy+y0+h*step),'-tr',str(step),str(step),'-r','near','-srcnodata','0','-dstnodata','0','-ot','Byte',str(vrt),str(dest)],check=True)
  raw=np.array(Image.open(dest))[::-1].copy();assert raw.shape==(h,w)
  for f in a.tiffs:
   pth=Path(f); info=json.loads(subprocess.check_output(['gdalinfo','-json',f]));gt=info['geoTransform'];assert abs(gt[1]-30)<.01 and abs(gt[5]+30)<.01,(f,gt)
   arr=np.array(Image.open(f));u,c=np.unique(arr,return_counts=True);assert len(u)>10 and np.any(arr==1) and np.any(arr==5),(f,u)
   fips=FIPS[pth.stem];sources.append({'countyFIPS':fips,'year':2025,'nativeMetres':30,'url':f'https://nassgeodata.gmu.edu/webservice/nass_data_cache/byfips/CDL_2025_{fips}.tif','sha256':hashlib.sha256(pth.read_bytes()).hexdigest(),'categories':{str(k):int(v) for k,v in zip(u,c)}})
 assert ((raw>0)&farm).sum()>farm.sum()*.92,'Incomplete CDL coverage of existing field mask'
 # Keep only existing NLCD agricultural cells; source 254/0 are unavailable.
 raw[~farm|(raw==254)]=0;axis=np.zeros((h,w),np.uint8)
 # Assign one quantized major axis to each connected class patch, crossing
 # arbitrary streaming boundaries. This is illustrative orientation, not surveyed rows.
 for cls in np.unique(raw):
  if not cls:continue
  ids,n=label(raw==cls)
  ys,xs=np.where(ids);lab=ids[ys,xs];size=np.bincount(lab,minlength=n+1);sx=np.bincount(lab,weights=xs,minlength=n+1);sy=np.bincount(lab,weights=ys,minlength=n+1);sxx=np.bincount(lab,weights=xs.astype(float)**2,minlength=n+1);syy=np.bincount(lab,weights=ys.astype(float)**2,minlength=n+1);sxy=np.bincount(lab,weights=xs.astype(float)*ys,minlength=n+1)
  cnt=np.maximum(size,1);vx=sxx/cnt-(sx/cnt)**2;vy=syy/cnt-(sy/cnt)**2;cov=sxy/cnt-sx*sy/cnt**2
  angle=(.5*np.arctan2(2*cov,vx-vy))%math.pi;quant=np.round(angle/math.pi*16).astype(int)%16
  # Small/isotropic patches cannot support a direction estimate. Zero is
  # explicit default axis, also used by the deterministic render fallback.
  quant[(size<5)|(np.hypot(vx-vy,2*cov)<.15*(vx+vy))]=0
  axis[ys,xs]=quant[lab]
 combined=np.stack((raw,axis),axis=2).tobytes();u,c=np.unique(raw[farm],return_counts=True);stats={str(k):int(v) for k,v in zip(u,c)}
 manifest={'schema':'roc-cdl-source/1','year':2025,'nativeMetres':30,'projection':s['projection'],'originUTM':s['originUTM'],'x0':x0,'y0':y0,'w':w,'h':h,'step':step,'landcoverSha256':s['dataSha256'],'dataSha256':hashlib.sha256(combined).hexdigest(),'data':base64.b64encode(combined).decode(),'sources':sources,'statistics':stats,'fieldCells':int(farm.sum()),'rowAxes':'illustrative principal axis of connected CDL class patch; not observed row directions'}
 Path(a.out).write_bytes(gzip.compress(json.dumps(manifest,separators=(',',':')).encode(),9,mtime=0));print('field cells',int(farm.sum()),'covered',int(np.count_nonzero(raw)),'categories',stats,'size',Path(a.out).stat().st_size)
if __name__=='__main__':main()
