"""Build display-only road tiles from US Census TIGER/Line 2026 Monroe roads.

Source: https://www2.census.gov/geo/tiger/TIGER2026/ROADS/tl_2026_36055_roads.zip
Public-domain data. Never used for gameplay geometry, collision, routing, traffic or addresses.
Usage: python tools/build_road_chart.py INPUT_ZIP [--out cloud/road_chart]
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
from collections import Counter, defaultdict

import numpy as np
from pyogrio.raw import read
from pyproj import Transformer
from shapely import from_wkb, transform, union_all, line_merge
from shapely.geometry import shape, box, LineString

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://www2.census.gov/geo/tiger/TIGER2026/ROADS/tl_2026_36055_roads.zip'
TILE = 4096
# Existing ROC game projection; use the actual world_store transform rather than
# changing coordinate conventions or writing GPS coordinates into render files.
import sys
sys.path.insert(0,str(ROOT))
import world_store as store


def rank(mtfcc, route):
    # Census classifications are observed, not inferred from name or street length.
    if mtfcc == 'S1100': return 4
    if mtfcc == 'S1200': return 3
    if mtfcc == 'S1400': return 2 if route in ('I','U','S','C') else 1
    return 0  # ramps, paths, service/private roads, trails, parking lanes etc.


def lines(geom):
    if geom.is_empty: return
    if geom.geom_type == 'LineString':
        if geom.length >= .75: yield geom
    elif hasattr(geom,'geoms'):
        for g in geom.geoms: yield from lines(g)


def pack(tier, name, line, tolerance):
    points=[]
    for x,y in line.simplify(tolerance,preserve_topology=False).coords:
        p=[round(x),round(y)]
        if not points or p!=points[-1]: points.append(p)
    return [tier,name,points] if len(points)>=2 else None


def save(path, doc):
    path.write_bytes(gzip.compress(json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode(),9,mtime=0))


def build(src, out, scope):
    raw=json.loads(scope.read_text());region=shape({'type':'MultiPolygon','coordinates':raw['outline']}).buffer(0)
    _,origin=store.projection();t=Transformer.from_crs(4269,store.CRS,always_xy=True)
    def to_world(points):
        x,y=t.transform(points[:,0],points[:,1])
        return np.column_stack((np.asarray(x)-origin[0],np.asarray(y)-origin[1]))
    m,_,geoms,fields=read('/vsizip/'+str(src.resolve()),columns=['FULLNAME','RTTYP','MTFCC'])
    cols=dict(zip(m['fields'],fields));assert {'FULLNAME','RTTYP','MTFCC'}<=set(cols)
    grouped=defaultdict(list);counts=Counter();dedup={}
    for i,g in enumerate(geoms):
        if not g: continue
        kind=cols['MTFCC'][i];name=cols['FULLNAME'][i] or '';tier=rank(kind,cols['RTTYP'][i])
        for line in lines(transform(from_wkb(g),to_world).intersection(region)):
            # All Roads contains aliases with spatially identical lines. Keep
            # the highest hierarchy and a deterministic name; avoid double strokes.
            coords=tuple((round(x,2),round(y,2)) for x,y in line.coords)
            key=min(coords,coords[::-1]);old=dedup.get(key)
            if old is None or (tier,bool(name),name)>(old[0],bool(old[1]),old[1]):
                dedup[key]=(tier,name,line,kind)
    for tier,name,line,kind in dedup.values():
        grouped[(tier,name)].append(line);counts[kind]+=1
    tiles=defaultdict(list);overview=[];major=[];by_tier=Counter()
    for (tier,name),parts in sorted(grouped.items()):
        # Merge touching segments with equal name/class so overview strokes
        # read as continuous routes. Tile edges are clipped, then quantized.
        merged=line_merge(union_all(parts))
        for line in lines(merged):
            by_tier[str(tier)]+=1
            if tier>=3 and (rec:=pack(tier,name,line,16)): overview.append(rec)
            if tier>=2 and (rec:=pack(tier,name,line,5)): major.append(rec)
            a,b,c,d=line.bounds
            for ix in range(math.floor(a/TILE),math.floor(c/TILE)+1):
                for iy in range(math.floor(b/TILE),math.floor(d/TILE)+1):
                    for clipped in lines(line.intersection(box(ix*TILE,iy*TILE,(ix+1)*TILE,(iy+1)*TILE))):
                        if rec:=pack(tier,name,clipped,.7): tiles[f'{ix}_{iy}'].append(rec)
    out.mkdir(parents=True,exist_ok=True)
    for f in out.glob('*.json.gz'): f.unlink()  # generated files only
    for ident,records in sorted(tiles.items()): save(out/(ident+'.json.gz'),records)
    meta={'schema':'roc-road-chart/1','region_version':raw['version'],'source':SOURCE,
          'source_sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'license':'U.S. Census Bureau TIGER/Line; U.S. public domain',
          'source_rows':len(geoms),'selected_unique_parts':len(dedup),'source_classes':dict(sorted(counts.items())),
          'merged_by_tier':dict(sorted(by_tier.items())),'tile_m':TILE,'tiles':sorted(tiles),
          'overview':overview,'major':major}
    save(out/'index.json.gz',meta)
    print({k:v for k,v in meta.items() if k not in ('overview','major','tiles')})
    print('tiles',len(tiles),'overview',len(overview),'major',len(major),'packed bytes',sum(f.stat().st_size for f in out.glob('*.json.gz')))


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('zip',type=Path);ap.add_argument('--out',type=Path,default=ROOT/'cloud'/'road_chart');ap.add_argument('--scope',type=Path,default=ROOT/'cloud'/'roc_region.json')
    a=ap.parse_args();build(a.zip,a.out,a.scope)
