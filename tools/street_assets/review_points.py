"""Gate public Mapillary derived locations against the current packed road and footprint geometry.
Never move a triangulated point to make it look right; withhold conflicts for manual review.
"""
import argparse, collections, gzip, json, math
from pathlib import Path
from functools import lru_cache
from shapely.geometry import Point, Polygon, shape
from shapely.ops import unary_union

@lru_cache(maxsize=128)
def context(root,cx,cy):
    f=root/'chunks'/f'256_{cx}_{cy}.json.gz'
    if not f.exists():return None
    doc=json.loads(gzip.decompress(f.read_bytes()))
    buildings=[]
    for r in doc['features']:
        if r.get('kind')=='building':
            try:
                g=shape(r['geometry'])
                if g.is_valid and not g.is_empty:buildings.append(g.buffer(-.4))
            except (ValueError,KeyError):continue
    roads=[]
    for s in doc.get('streets',[]):
        if s.get('kind')!='road':continue
        rings=[[(x+cx*256,y+cy*256) for x,y in ring] for ring in s['rings']]
        if not rings or len(rings[0])<3:continue
        p=Polygon(rings[0],rings[1:])
        if p.is_valid and not p.is_empty:roads.append(p)
    # Road interiors >1.2m from kerb. A source point in this area might be
    # geolocation error or suspended equipment, not a standing street prop.
    return unary_union(buildings),unary_union(roads).buffer(-1.2)

def review(doc,root):
    counts=collections.Counter(); accepted=[];cells=collections.defaultdict(list);ids=set()
    for f in doc['items']:
        x,y,k=f['x'],f['y'],f['k']; uid=f['id'];cx,cy=math.floor(x/256),math.floor(y/256)
        c=context(root,cx,cy)
        if c is None:counts['outside map']+=1;continue
        b,r=c;pt=Point(x,y)
        if b.contains(pt):counts['inside building']+=1;continue
        if k not in {'manhole','drain'} and r.contains(pt):counts['inside road']+=1;continue
        a,b=math.floor(x/2),math.floor(y/2)
        radius=.65 if k in {'manhole','drain'} else 1.25 if k in {'lamp','power_pole'} else .85
        peers=[p for i in range(a-1,a+2) for j in range(b-1,b+2) for p in cells[k,i,j]]
        if uid in ids or any(math.hypot(x-p['x'],y-p['y'])<radius for p in peers):counts['near duplicate']+=1;continue
        ids.add(uid);cells[k,a,b].append(f);accepted.append(f)
    return accepted,counts

def main():
    ap=argparse.ArgumentParser();ap.add_argument('raw',type=Path);ap.add_argument('map',type=Path);a=ap.parse_args()
    doc=json.loads(a.raw.read_text());rows,excluded=review(doc,a.map)
    if not rows:raise ValueError('No usable points')
    # Compact source data, not part of proprietary model code: derived public metadata under ODbL.
    text='// Mapillary contributors, https://www.mapillary.com/; derived metadata ODbL 1.0.\n// Dec 28 2026, triangulated coordinates retained; geometry-gated by review_points.py.\n'
    text+='const rows=[\n'+',\n'.join(json.dumps([f['id'].removeprefix('mapillary-'),f['k'],f['x'],f['y']],separators=(',',':')) for f in rows)+'\n];\n'
    text+="export const MAPILLARY_STREET_POINTS=rows.map(([id,k,x,y])=>({id:'mapillary-'+id,k,x,y,src:'mapillary'}));\n"
    Path('mapillary_street_points.mjs').write_text(text)
    print('accepted',len(rows),collections.Counter(f['k'] for f in rows),'withheld',excluded)
if __name__=='__main__':main()
