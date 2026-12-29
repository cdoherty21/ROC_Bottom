"""Conservative gate for published multi-view line candidates.
Reject lines not on existing paved surfaces. Keep actual source IDs only;
never move or invent a line. Input JSON is the survey workflow artifact.
"""
import argparse,gzip,json,sys
from pathlib import Path
from shapely.geometry import Polygon,LineString
from shapely.affinity import translate
from shapely.ops import unary_union

def review(mapdir,inputs,out):
    manifest={'source':'Mapillary contributors, image-derived surface lines','source_url':'https://www.mapillary.com/',
              'license':'CC BY-SA 4.0 (derived line geometry), ODbL 1.0 derived metadata',
              'map_commit':json.loads((mapdir/'about.json').read_text())['commit'],
              'method':'multi-view projection on Monroe County LiDAR; calibrated camera height, separated registered views and colour checks; mapped-pavement gate',
              'limits':'Historical inferred lines, not engineering survey; locations can be off by a few metres. Unknown areas have no lines.','chunks':{},'images':{}}
    out.mkdir(parents=True,exist_ok=True)
    # Inputs may include multiple runs of the same tile. Latest dated evidence wins; if equal prefer more eligible lines.
    latest={}
    for f in inputs:
        d=json.loads(f.read_text());key=d['chunk'];score=(max((ln['d'] for ln in d['lines']),default=''),len(d['lines']))
        if key not in latest or score>latest[key][0]:latest[key]=(score,d)
    for cid,(_,d) in sorted(latest.items()):
        size,cx,cy=map(int,cid.split(':'))
        support=[]
        for x in range(cx-1,cx+2):
            for y in range(cy-1,cy+2):
                f=mapdir/'chunks'/f'{size}_{x}_{y}.json.gz'
                if not f.exists():continue
                with gzip.open(f,'rt') as r:data=json.load(r)
                for s in data.get('streets',[]):
                    if s['kind'] not in ('road','parking','sidewalk'):continue
                    p=Polygon(s['rings'][0],s['rings'][1:]).buffer(0)
                    if not p.is_empty:support.append(translate(p,x*size,y*size))
        paved=unary_union(support);accepted=[]
        for ln in d['lines']:
            if len(set(ln['img']))<2 or any(not d['images'].get(i,{}).get('creator') for i in ln['img']):continue
            line=LineString([(cx*size+x/100,cy*size+y/100) for x,y in zip(ln['p'][::2],ln['p'][1::2])])
            if line.length<.25 or line.intersection(paved).length/line.length<.95:continue
            accepted.append(ln)
        if not accepted:continue
        d['lines']=accepted;d['images']={i:d['images'][i] for i in {i for ln in accepted for i in ln['img']}}
        manifest['images'].update(d['images'])
        manifest['chunks'][cid]={'lines':len(accepted),'observed_m2':d['observed_m2'],'captures':len(d['captures'])}
        (out/(cid.replace(':','_')+'.json')).write_text(json.dumps(d,separators=(',',':')))
    (out/'manifest.json').write_text(json.dumps(manifest,indent=1))
    print(len(manifest['chunks']),'chunks',sum(v['lines'] for v in manifest['chunks'].values()),'lines',len(manifest['images']),'supporting images')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('mapdir',type=Path);p.add_argument('out',type=Path);p.add_argument('inputs',nargs='+',type=Path)
    a=p.parse_args();review(a.mapdir,a.inputs,a.out)
