"""Fetch only the documented public Rochester tree export and DataROC-catalogue
NYS street centreline fields needed for visual research. Save locally, not GitHub.
No tokens, no API subscriptions, no raw personal or operational data requested.
"""
import argparse
import gzip
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path
from pyproj import Transformer

TREE="https://storage.googleapis.com/trilogy_public_models/duckdb/trees/usroc_tree_info_v2.parquet"
ROAD="https://services6.arcgis.com/EbVsqZ18sv1kVJ3k/arcgis/rest/services/NYS_Streets/FeatureServer/0/query"
FIELDS="OBJECTID,NYSStreetID,CompleteStreetName,FromZlev,ToZlev,Status,GeometryAccuracy,DateModified"

def get(**params):
    url=ROAD+'?'+urllib.parse.urlencode({'f':'json',**params})
    with urllib.request.urlopen(url,timeout=45) as r:
        j=json.load(r)
    if j.get('error'):raise RuntimeError(j['error'])
    return j

def fetch_roads(map_dir,out):
    with gzip.open(map_dir/'snapshot.json.gz','rt') as f:data=json.load(f)
    cells=data['world']['chunks'];size=data['world']['size']
    if size!=256 or not cells:raise ValueError('Expected real ROC map')
    tr=Transformer.from_crs(4326,32618,always_xy=True);inv=Transformer.from_crs(32618,4326,always_xy=True)
    ox,oy=tr.transform(-77.596,43.153)
    a=inv.transform(ox+min(c['x'] for c in cells)*size-20,oy+min(c['y'] for c in cells)*size-20)
    b=inv.transform(ox+(max(c['x'] for c in cells)+1)*size+20,oy+(max(c['y'] for c in cells)+1)*size+20)
    bbox=','.join(map(str,[*a,*b]));p=dict(where='1=1',geometry=bbox,geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects')
    ids=get(**p,returnIdsOnly='true')['objectIds'];rows=[]
    if not ids:raise ValueError('No road centreline records')
    for i in range(0,len(ids),500):
        rows.extend(get(**p,outFields=FIELDS,outSR=4326,returnGeometry='true',resultRecordCount=500,resultOffset=i,orderByFields='OBJECTID')['features'])
        time.sleep(.2)
    if len(rows)!=len(ids) or {r['attributes']['OBJECTID'] for r in rows}!=set(ids):
        raise ValueError('Incomplete or changing street inventory; do not use partial output')
    tmp=out.with_suffix('.tmp')
    tmp.write_text(json.dumps(dict(source=ROAD,projection=4326,bbox=bbox,rows=rows),separators=(',',':')))
    tmp.replace(out);print('Downloaded',len(rows),'public street segments')

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('out',type=Path);args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);dest=args.out/'trees.parquet';tmp=dest.with_suffix('.tmp')
    with urllib.request.urlopen(TREE,timeout=60) as r:tmp.write_bytes(r.read())
    if tmp.read_bytes()[:4]!=b'PAR1':raise ValueError('Invalid tree export')
    tmp.replace(dest);fetch_roads(args.map,args.out/'nys_streets.json')
if __name__=='__main__':main()
