"""Airport features round ROC from Overture Maps (OpenStreetMap, ODbL) on its public AWS bucket.

    pip install pyarrow shapely && python tools/airport/fetch.py OVERTURE.json
"""
import json, os, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq, shapely, shapely.wkb
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'),tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
W,S,E,N=-77.705,43.098,-77.640,43.140
R='overturemaps-us-west-2/release/2026-12-16.0/'
def scan(path):
    out=[];f=pq.ParquetFile(s.open_input_file(path));m=f.metadata
    ix={m.schema.column(i).path:i for i in range(m.num_columns)}
    c=[ix[k] for k in ('bbox.xmin','bbox.xmax','bbox.ymin','bbox.ymax')]
    for g in range(m.num_row_groups):
        r=m.row_group(g);st=[r.column(i).statistics for i in c]
        if st[0].min>E or st[1].max<W or st[2].min>N or st[3].max<S: continue
        cols=[k for k in ('id','geometry','bbox','subtype','class','names','surface','height','num_floors','source_tags','sources','level','is_underground') if k in f.schema_arrow.names]
        t=f.read_row_group(g,columns=cols)
        b=t['bbox'].combine_chunks()
        k=lambda n:b.field(n)
        t=t.filter(pc.and_(pc.and_(pc.less(k('xmin'),E),pc.greater(k('xmax'),W)),pc.and_(pc.less(k('ymin'),N),pc.greater(k('ymax'),S))))
        for x in t.to_pylist():
            x['geometry']=json.loads(shapely.to_geojson(shapely.wkb.loads(x['geometry'])));out.append(x)
    return out
out = {}
for th in ['theme=base/type=infrastructure']:
    files = [x.path for x in s.get_file_info(fs.FileSelector(R+th))]
    with ThreadPoolExecutor(6) as p:
        out[th] = [y for r in p.map(scan, files) for y in r]
    print(th, len(files), 'files', len(out[th]), 'features')
json.dump(out, open(sys.argv[1], 'w'), default=str)
