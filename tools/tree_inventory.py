"""Match the City's published tree species to existing ROC LiDAR/OSM tree centres.

Input: arborary.world/cities/usroc.html municipal-source parquet (only
ROCHESTER_OPENDATA records; no prediction entries). City of Rochester Forestry
Division, DataROC public use, spatial/date accuracy not warranted. See docs/FOLIAGE.md.
Requires pyarrow and pyproj (offline generation only).
"""
import argparse
from collections import defaultdict, Counter
import gzip
import json
from math import floor, hypot
from pathlib import Path
from pyproj import Transformer
import pyarrow.parquet as pq

def habit(species):
    genus = species.split()[0].lower()
    if genus in {'abies','picea','pinus','thuja','juniperus','tsuga','taxus','pseudotsuga','chamaecyparis'}: return 4
    if genus in {'gleditsia','robinia','fraxinus','celtis','ulmus','zelkova','gymnocladus'}: return 1
    if genus in {'tilia','ginkgo','liriodendron','liquidambar','carpinus','fagus'}: return 2
    if genus in {'malus','prunus','syringa','pyrus','crataegus','amelanchier','cornus','magnolia','cercis','sorbus'}: return 3
    return 0

def key(x,y): return f'{floor(x*10+.5)},{floor(y*10+.5)}'

def match(map_dir, source):
    proj = Transformer.from_crs(4326,32618,always_xy=True)
    ox,oy = proj.transform(-77.596,43.153)
    rows = pq.read_table(source,columns=['tree_id','data_source','species','longitude','latitude','reported_missing']).to_pylist()
    grid = defaultdict(list)
    for r in rows:
        if r['data_source']!='ROCHESTER_OPENDATA' or r['reported_missing'] or not r['species'] or r['species'].lower() in ('unknown','unidentified') or r['latitude'] is None or r['longitude'] is None: continue
        x,y=proj.transform(float(r['longitude']),float(r['latitude']));x-=ox;y-=oy
        grid[floor(x/5),floor(y/5)].append((x,y,r['tree_id'],r['species']))
    # Existing tree centre may be a shifted crown rather than trunk. Refuse ambiguous
    # nearby records and require the chosen inventory record's closest map tree.
    hits=defaultdict(list); seen=set()
    for p in sorted((map_dir/'detail').glob('*.json.gz')):
        with gzip.open(p,'rt') as f: trees=json.load(f).get('trees',[])
        for x,y,*_ in trees:
            k=key(x,y)
            if k in seen:continue
            seen.add(k); ix,iy=floor(x/5),floor(y/5)
            candidates=[]
            for dx in (-1,0,1):
                for dy in (-1,0,1):
                    for a,b,i,s in grid[ix+dx,iy+dy]:
                        d=hypot(x-a,y-b)
                        if d<=4.5:candidates.append((d,i,s))
            candidates.sort()
            if not candidates or candidates[0][0]>3.5 or (len(candidates)>1 and candidates[1][0]-candidates[0][0]<.85): continue
            d,i,s=candidates[0]; hits[i].append((d,k,s))
    result={}
    for i,ls in hits.items():
        ls.sort()
        if len(ls)>1 and ls[1][0]-ls[0][0]<.85: continue
        d,k,s=ls[0]; result[k]=[habit(s),i,s,round(d,2)]
    print(len(result),'unique matched trees',Counter(v[0] for v in result.values()))
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    m=match(a.map,a.source)
    if not m:raise ValueError('No verified positional matches')
    a.output.write_text('// City Forestry Division (DataROC), approximate positional matching. Models are representative, not measured species geometry.\nexport const TREE_INVENTORY = '+json.dumps(m,sort_keys=True,separators=(',',':'))+';\n')
