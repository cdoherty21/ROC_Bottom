"""Download only the allowed architectural fields from the public 2012 snapshot."""
import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

BASE='https://services2.arcgis.com/yoz1ZtATTCokO9nU/arcgis/rest/services/City_of_Rochester_Tax_Parcel_Records_Snapshot_2012/FeatureServer/0/query'
FIELDS='ObjectId,LOWADDNO,HIADDNO,STREET,ZIPCODE,USECODE,YEARBUILT,SQFT,STYLE,STORIES'
def fetch(**q):
    with urllib.request.urlopen(BASE+'?'+urllib.parse.urlencode({'f':'json','where':'1=1',**q}),timeout=30) as r:
        d=json.load(r)
    if 'error' in d:raise ValueError(d['error'])
    return d
def page(offset):
    return [f['attributes'] for f in fetch(returnGeometry='false',outFields=FIELDS,orderByFields='ObjectId',resultRecordCount=2000,resultOffset=offset)['features']]
def run(out):
    count=fetch(returnCountOnly='true')['count']
    with ThreadPoolExecutor(max_workers=4) as e: rows=[r for p in e.map(page,range(0,count,2000)) for r in p]
    if len(rows)!=count or len({r['ObjectId'] for r in rows})!=count:raise ValueError('Incomplete or duplicate records')
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(rows,separators=(',',':')),encoding='utf-8');print('source rows',count)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);run(p.parse_args().out)
