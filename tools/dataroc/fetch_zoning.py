"""Download dated Monroe County zoning geography locally for reconciliation; do not redistribute raw polygons."""
import urllib.request as u, urllib.parse as p, json, concurrent.futures, time
from pathlib import Path
import argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("output",type=Path)
args=parser.parse_args()
args.output.parent.mkdir(parents=True,exist_ok=True)
BASE='https://services3.arcgis.com/Ue34o2qxc9h430hV/arcgis/rest/services/Monroe_County_Municipal_Zoning/FeatureServer/0/query'
def get(params):
 for n in range(3):
  try:
   with u.urlopen(BASE+'?'+p.urlencode(params),timeout=45) as r:
    v=json.load(r)
    if 'error' in v:raise ValueError(v['error'])
    return v
  except Exception:
   if n==2:raise
   time.sleep(n+1)
ids=get(dict(where='1=1',returnIdsOnly='true',f='json'))['objectIds']
print('source IDs',len(ids),flush=True)
def batch(batch):
 v=get(dict(objectIds=','.join(map(str,batch)),outFields='OBJECTID_12,ZONE_ABBR,ZONING,MUNICIPALITY',returnGeometry='true',outSR=4326,f='geojson'))
 fs=v['features']; v_ids=[x['properties']['OBJECTID_12'] for x in fs]
 if sorted(v_ids)!=sorted(batch):raise RuntimeError('missing or truncated IDs')
 return fs
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
 rows=[x for part in pool.map(batch,[ids[i:i+250] for i in range(0,len(ids),250)]) for x in part]
args.output.write_text(json.dumps({'type':'FeatureCollection','features':rows},separators=(',',':')))
print('Downloaded',len(rows), 'zones',flush=True)
