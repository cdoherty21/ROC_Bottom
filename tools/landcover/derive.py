"""Prepare aligned compact 16m grid from 2025 NLCD and TCC official rasters."""
import argparse,base64,gzip,hashlib,json,subprocess,tempfile
from pathlib import Path
from PIL import Image
import numpy as np
OX,OY=288925.3201323707,4781077.059462476
STEP=16
def main():
 p=argparse.ArgumentParser();p.add_argument('--region',required=True);p.add_argument('--nlcd',required=True);p.add_argument('--canopy',required=True);p.add_argument('--out',required=True);a=p.parse_args()
 region=json.load(gzip.open(a.region));outline=region['outline'];pts=[p for poly in outline for ring in poly for p in ring];loX,loY,hiX,hiY=min(p[0] for p in pts),min(p[1] for p in pts),max(p[0] for p in pts),max(p[1] for p in pts);x0,y0=int(loX//256*256),int(loY//256*256);x1,y1=int(-(-hiX//256)*256),int(-(-hiY//256)*256);w,h=(x1-x0)//STEP,(y1-y0)//STEP
 sources=[];layers=[]
 with tempfile.TemporaryDirectory() as tmp:
  gj=Path(tmp)/'region.geojson';mask=Path(tmp)/'mask.tif'
  coords=[[[[x+OX,y+OY] for x,y in r] for r in poly] for poly in outline]
  gj.write_text(json.dumps({'type':'FeatureCollection','features':[{'type':'Feature','properties':{},'geometry':{'type':'MultiPolygon','coordinates':coords}}]}))
  subprocess.run(['gdal_rasterize','-q','-a_srs','EPSG:32618','-te',str(OX+x0),str(OY+y0),str(OX+x1),str(OY+y1),'-tr',str(STEP),str(STEP),'-burn','1','-ot','Byte',str(gj),str(mask)],check=True)
  valid=np.array(Image.open(mask))[::-1]==1
  for name,source in [('nlcd',a.nlcd),('canopy',a.canopy)]:
   dst=Path(tmp)/(name+'.tif')
   subprocess.run(['gdalwarp','-q','-t_srs','EPSG:32618','-te',str(OX+x0),str(OY+y0),str(OX+x1),str(OY+y1),'-tr',str(STEP),str(STEP),'-r','near','-dstnodata','255','-ot','Byte',source,str(dst)],check=True)
   arr=np.array(Image.open(dst))[::-1].copy();assert arr.shape==(h,w)
   if name=='nlcd':assert len(np.unique(arr))>10 and np.any(arr==81) and np.any(arr==82)
   if name=='canopy':assert len(np.unique(arr))>30 and np.nanmax(arr[arr!=255])<=100
   arr[~valid]=255;layers.append(arr);sources.append({'layer':name,'sha256':hashlib.sha256(Path(source).read_bytes()).hexdigest(),'year':2025,'nativeMetres':30})
 data=np.stack(layers,axis=2).tobytes()
 manifest={'schema':'roc-landcover-source/1','projection':'EPSG:32618','originUTM':[OX,OY],'x0':x0,'y0':y0,'w':w,'h':h,'step':STEP,'sources':sources,'outline':outline,'regionSha256':hashlib.sha256(Path(a.region).read_bytes()).hexdigest(),'dataSha256':hashlib.sha256(data).hexdigest(),'data':base64.b64encode(data).decode()}
 Path(a.out).write_bytes(gzip.compress(json.dumps(manifest,separators=(',',':')).encode(),compresslevel=9,mtime=0))
 print('valid cells',int(valid.sum()),'km2',int(valid.sum())*STEP**2/1e6,'bytes',Path(a.out).stat().st_size)
if __name__=='__main__':main()
