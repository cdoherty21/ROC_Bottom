"""Detect crown peaks from aligned 1m Meta/WRI CHMv2. Candidate peaks are not trunk surveys.
Usage: /usr/bin/python3 tools/landcover/crowns.py CHM.tif landcover.gz crowns.gz
"""
import base64,gzip,json,hashlib,sys
import numpy as np
from osgeo import gdal
from scipy.ndimage import gaussian_filter,maximum_filter,label,distance_transform_edt
gdal.UseExceptions()
CELL=256;HALO=16
OX,OY=288925.3201323707,4781077.059462476
def maxima(a):
 valid=(a!=255)&(a>=4)&(a<=70)
 sm=gaussian_filter(np.where(valid,a,0).astype(np.float32),1.2)
 peaks=(sm>=4)&(sm==maximum_filter(sm,size=7))&valid
 lbl,_=label(peaks);chosen={}
 for y,x in np.argwhere(peaks):
  k=lbl[y,x]
  if k not in chosen or a[y,x]>a[chosen[k]]:chosen[k]=(y,x)
 dist=distance_transform_edt(valid)
 for y,x in chosen.values():
  h=float(a[y,x]);r=float(np.clip(min(dist[y,x]+1,h*.28),1.5,6.5))
  yield y,x,h,r
def main():
 p,source,out=sys.argv[1:4];s=json.load(gzip.open(source));raw=np.frombuffer(base64.b64decode(s['data']),dtype='u1').reshape(s['h'],s['w'],2);ds=gdal.Open(p)
 gt=ds.GetGeoTransform();assert abs(gt[1]-1)<1e-5 and abs(gt[5]+1)<1e-5 and abs(gt[0]-OX-s['x0'])<1e-3 and abs(gt[3]-OY-(s['y0']+s['h']*16))<1e-3,gt
 band=ds.GetRasterBand(1);rows,cols=ds.RasterYSize,ds.RasterXSize;assert (cols,rows)==(s['w']*16,s['h']*16)
 tiles={};total=0;covered=0;valid_pixels=0
 for j in range(0,rows,CELL):
  for i in range(0,cols,CELL):
   y0=s['y0']+rows-j-CELL;x0=s['x0']+i;yi=(y0-s['y0'])//16;xi=i//16;lc=raw[yi:yi+16,xi:xi+16,0];tcc=raw[yi:yi+16,xi:xi+16,1]
   if not np.any((lc!=255)&(lc!=11)):continue
   a0=max(0,i-HALO);b0=max(0,j-HALO);a1=min(cols,i+CELL+HALO);b1=min(rows,j+CELL+HALO);a=band.ReadAsArray(a0,b0,a1-a0,b1-b0)
   own=a[j-b0:j-b0+CELL,i-a0:i-a0+CELL];valid_pixels+=int(np.count_nonzero(own!=255))
   valid=(lc!=255)&(lc!=11)
   if np.count_nonzero((own!=255)&np.repeat(np.repeat(valid[::-1],16,axis=0),16,axis=1))<np.count_nonzero(valid)*256*.8:continue
   key=f'{x0//CELL}:{y0//CELL}';points=[]
   for y,x,h,r in maxima(a):
    xx=x+a0-i;yy=CELL-1-(y+b0-j)
    if not (0<=xx<CELL and 0<=yy<CELL):continue
    cls=lc[yy//16,xx//16]
    if cls in [255,11,95]:continue
    if cls in [81,82]:
     # Preserve observed tall crown peaks along actual agricultural margins
     # or source canopy patches; do not scatter trees through active fields.
     u,v=xx//16,yy//16;near=raw[max(0,yi+v-1):yi+v+2,max(0,xi+u-1):xi+u+2,0]
     edge=np.any((near!=81)&(near!=82)&(near!=255)&(near!=11))
     if h<8 or r<2 or not (edge or 15<=tcc[v,u]<=100):continue
    points.extend([int(xx),int(yy),int(h),round(r*10)])
   tiles[key]=base64.b64encode(bytes(points)).decode();total+=len(points)//4;covered+=1
  if j%2048==0:print('rows',j,'of',rows,'candidate crowns',total,flush=True)
 digest=hashlib.sha256()
 with open(p,'rb') as f:
  for b in iter(lambda:f.read(1<<20),b''):digest.update(b)
 m={'schema':'roc-crown-source/1','source':'Meta/WRI High Resolution Canopy Height Maps v2 (CC BY 4.0; satellite model estimates)','sourceURL':'https://registry.opendata.aws/dataforgood-fb-forestsv2/','rasterSha256':digest.hexdigest(),'sourceGridSha256':s['dataSha256'],'metres':1,'tiles':tiles,'counts':{'coveredTiles':covered,'candidateCrowns':total,'validTilePixels':valid_pixels}}
 with open(out,'wb') as f:f.write(gzip.compress(json.dumps(m,separators=(',',':')).encode(),compresslevel=9,mtime=0))
 print(m['counts'],flush=True)
if __name__=='__main__':main()
