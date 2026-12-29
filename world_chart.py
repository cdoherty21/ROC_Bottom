"""Read the generated public road chart for retained desktop map screens only."""
import gzip
import json
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent / 'cloud' / 'road_chart'
TYPES = ('service','residential','tertiary','primary','motorway')


@lru_cache(maxsize=80)
def load(name):
    path=ROOT/(name+'.json.gz')
    if not path.is_file(): return None
    with gzip.open(path,'rt',encoding='utf-8') as f: return json.load(f)


def chart(bounds, level):
    idx=load('index')
    if not idx or idx.get('schema')!='roc-road-chart/1': return None
    if level<2: raw=idx['overview' if level==0 else 'major']
    else:
        size=idx['tile_m'];raw=[]
        for ident in idx['tiles']:
            x,y=map(int,ident.split('_'))
            if (x+1)*size<bounds[0] or x*size>bounds[2] or (y+1)*size<bounds[1] or y*size>bounds[3]:continue
            tile=load(ident)
            if tile is None: return None
            raw+=tile
    low=(3,2,1,0,0)[level]
    return [{'mapTier':tier,'name':name,'points':pts,'tags':{'highway':TYPES[tier]}}
            for tier,name,pts in raw if tier>=low and any(
                max(p[0],q[0])>=bounds[0] and min(p[0],q[0])<=bounds[2] and
                max(p[1],q[1])>=bounds[1] and min(p[1],q[1])<=bounds[3]
                for p,q in zip(pts,pts[1:]))]
