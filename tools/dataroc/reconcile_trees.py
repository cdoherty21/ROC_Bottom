"""Reconcile City of Rochester public tree inventory with the existing playable map.

The input is the municipal-source subset of Arborary's DataROC export. No OSM-
merged or predicted records are imported. Never infer exact tree dimensions
from diameter. The output is a reversible, fingerprinted overlay for browser
publishing and future native export; the source map is never overwritten.
"""
import argparse
import collections
import gzip
import hashlib
import json
import math
from pathlib import Path
import sys

from pyproj import Transformer
from shapely import Point, Polygon
from shapely.geometry import shape
from shapely.ops import unary_union
import pyarrow.parquet as pq

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tree_inventory import habit

SIZE = 256
CELL = 8
SOURCE = "https://www.arcgis.com/home/item.html?id=4c209944e2984b4a908a14b0cbe48075"
EXPORT = "https://storage.googleapis.com/trilogy_public_models/duckdb/trees/usroc_tree_info_v2.parquet"
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
tile = lambda x, y: (math.floor(x / SIZE), math.floor(y / SIZE))
cell = lambda x, y: (math.floor(x / CELL), math.floor(y / CELL))
root_key = lambda x, y: f"256_{x}_{y}"

def tree_fingerprint(rows):
    text='\n'.join(','.join(str(math.floor(float(v)*1000+.5)) for v in t[:4])+','+str(t[4] if len(t)>4 else '') for t in rows)
    return hashlib.sha256(text.encode()).hexdigest()

def readgz(path):
    return json.loads(gzip.decompress(path.read_bytes()))

def nearby(grid, x, y, radius):
    a, b = cell(x, y)
    reach = math.ceil(radius / CELL)
    for i in range(a-reach, a+reach+1):
        for j in range(b-reach, b+reach+1):
            for rec in grid.get((i,j), ()):
                d = math.hypot(x-rec[0], y-rec[1])
                if d <= radius:
                    yield d, rec

def estimate(dbh, form):
    # No actual height or crown width is in this inventory export. A conservative
    # visual estimate from reported trunk diameter, smaller for ornamentals.
    d = max(1., min(70., dbh or 8.))
    h = max(4., min(19., 3.7 + 1.6 * math.sqrt(d)))
    r = max(1.6, min(6.0, .8 + .76 * math.sqrt(d)))
    if form == 3:
        h, r = max(4., min(9., h*.67)), min(3.8, r*.82)
    if form == 4:
        r *= .73
    return round(h, 1), round(r, 1)

def municipality(source):
    t = pq.read_table(source, columns=['tree_id','data_source','merged_sources','reported_missing','species','diameter_at_breast_height','latitude','longitude','usroc_published_data_updated_through'])
    proj=Transformer.from_crs(4326,32618,always_xy=True)
    ox,oy=proj.transform(-77.596,43.153)
    results=[]; counts=collections.Counter(); dates=collections.Counter(); seen=set()
    for a in t.to_pylist():
        if (a['data_source']!='ROCHESTER_OPENDATA' or 'OSM_' in (a['merged_sources'] or '') or a['reported_missing']):
            counts['excluded_nonmunicipal_merged_or_missing']+=1;continue
        s=str(a['species'] or '').strip()
        if not s or s.lower() in {'unknown','unidentified'} or a['latitude'] is None or a['longitude'] is None:
            counts['unknown_species_or_coordinate']+=1;continue
        uid=str(a['tree_id'])
        if uid in seen:counts['duplicate_source_id']+=1;continue
        seen.add(uid)
        lon,lat=float(a['longitude']),float(a['latitude'])
        if not (-78<lon<-77 and 42.7<lat<43.4):
            counts['invalid_coordinate']+=1;continue
        x,y=proj.transform(lon,lat);x,y=round(x-ox,2),round(y-oy,2)
        dbh=a['diameter_at_breast_height']
        dbh=round(float(dbh),1) if dbh is not None and math.isfinite(float(dbh)) and float(dbh)>0 else None
        results.append((x,y,uid,s,habit(s),dbh))
        dates[str(a['usroc_published_data_updated_through'])]+=1
    return sorted(results,key=lambda r:r[2]),counts,dates

def load_map(root):
    cells={};grid=collections.defaultdict(list)
    for p in sorted((root/'detail').glob('256_*.json.gz')):
        d=readgz(p);_,cx,cy=map(int,d['id'].split(':'))
        c=root/'chunks'/f'{root_key(cx,cy)}.json.gz'
        if not c.exists():continue
        cells[(cx,cy)]=(p,c,d)
        for i,t in enumerate(d.get('trees',[])):
            if len(t)<4:continue
            x,y=map(float,t[:2])
            grid[cell(x,y)].append((x,y,cx,cy,i,t))
    return cells,grid

def context(cx,cy,cells):
    _,c,d=cells[(cx,cy)];chunk=readgz(c)
    blocked=[];fixtures=[]
    for r in chunk['features']:
        if r.get('kind') not in {'building','water'}:continue
        try:
            g=shape(r['geometry'])
            if g.geom_type in {'Polygon','MultiPolygon'} and g.is_valid and not g.is_empty:
                blocked.append(g.buffer(.35))
        except (ValueError,KeyError):continue
    for s in chunk.get('streets',[]):
        if s.get('kind') not in {'road','parking'}:continue
        try:
            rings=[[(x+cx*SIZE,y+cy*SIZE) for x,y in ring] for ring in s['rings']]
            p=Polygon(rings[0],rings[1:])
            if p.is_valid and not p.is_empty:blocked.append(p.buffer(.2))
        except (ValueError,IndexError,KeyError):continue
    for f in d.get('furniture',[]):
        if f.get('k') in {'lamp','hydrant','power_pole','pole','signal','flagpole','mast','bench','bin','bike_rack','meter','utility_box','post_box','stop_sign'}:
            fixtures.append((float(f['x']),float(f['y'])))
    return unary_union(blocked),fixtures

def photo_fixtures():
    p=Path(__file__).resolve().parents[2]/'mapillary_street_points.mjs'
    grid=collections.defaultdict(list)
    if not p.exists():return grid
    text=p.read_text(); start=text.index('const rows=')+len('const rows='); end=text.index(';',start)
    for uid,k,x,y in json.loads(text[start:end]):
        if k in {'lamp','hydrant','power_pole','pole','signal','flagpole','mast','bench','bin','bike_rack','meter','utility_box','post_box','stop_sign'}:
            grid[cell(x,y)].append((x,y,uid))
    return grid

def reconcile(map_dir,source):
    rows, counts, dates=municipality(source)
    photo=photo_fixtures()
    cells, trees=load_map(map_dir)
    inventory_grid=collections.defaultdict(list)
    for r in rows:inventory_grid[cell(*r[:2])].append(r)
    contexts={};claims=collections.defaultdict(list);possible_add=[]
    for r in rows:
        x,y,uid,s,form,dbh=r;xy=tile(x,y)
        if xy not in cells:counts['outside_streamed_map']+=1;continue
        if any(q[2]!=uid and dist<1.0 for dist,q in nearby(inventory_grid,x,y,1.0)):
            counts['ambiguous_inventory_cluster']+=1;continue
        if xy not in contexts:contexts[xy]=context(*xy,cells)
        blocked,fixtures=contexts[xy]
        if blocked.covers(Point(x,y)):
            counts['road_parking_water_or_building_conflict']+=1;continue
        if any(math.hypot(x-a,y-b)<1.4 for a,b in fixtures) or any(True for _ in nearby(photo,x,y,1.4)):
            counts['fixture_conflict']+=1;continue
        near=sorted(nearby(trees,x,y,5.5),key=lambda q:q[0])
        if not near:possible_add.append(r);continue
        dist,old=near[0]
        if dist>3.5 or (len(near)>1 and near[1][0]-dist<.85):
            counts['ambiguous_or_near_existing']+=1;continue
        claims[(old[2],old[3],old[4])].append((dist,r,old))
    edits=collections.defaultdict(lambda:{'moves':[],'adds':[]})
    for key,ls in sorted(claims.items()):
        ls.sort(key=lambda a:(a[0],a[1][2]))
        dist,r,old=ls[0]
        if len(ls)>1 and ls[1][0]-dist<.85:
            counts['competing_inventory_matches']+=len(ls);continue
        if len(ls)>1:counts['competing_inventory_matches']+=len(ls)-1
        x,y,uid,s,form,dbh=r
        ox,oy,cx,cy,index,t=old
        if tile(x,y)!=(cx,cy):
            counts['cross_chunk_match_withheld']+=1;continue
        # Municipal point is a reported trunk vs approximate LiDAR crown. Never
        # relocate an existing independently mapped OSM tree; enrich it instead.
        move=len(t)>4 and t[4]=='lidar' and dist>.10
        nx,ny=(x,y) if move else (ox,oy)
        # Preserve independently measured h/r; attach the city ID and species.
        rec=[nx,ny,t[2],t[3], 'dataroc_lidar' if move else (t[4] if len(t)>4 else 'mapped'),[form,uid,s,round(dist,2),dbh]]
        edits[(cx,cy)]['moves'].append([index,t,rec])
        counts['trunk_relocated' if move else 'existing_enriched']+=1
    # New tree at a city-reported location only, no nearby existing canopy centre.
    added=collections.defaultdict(list)
    for r in possible_add:
        x,y,uid,s,form,dbh=r;cx,cy=tile(x,y)
        if any(True for _ in nearby(added,x,y,2.0)):
            counts['new_tree_duplicate']+=1;continue
        if dbh is None:counts['new_tree_missing_diameter']+=1;continue
        h,rad=estimate(dbh,form)
        rec=[x,y,h,rad,'dataroc_estimated_size',[form,uid,s,0,dbh]]
        edits[(cx,cy)]['adds'].append(rec);added[cell(x,y)].append(r);counts['inventory_tree_added']+=1
    chunks={}
    for xy,e in sorted(edits.items()):
        p,c,d=cells[xy]
        chunks[root_key(*xy)]={**e,'detail_sha256':sha(p),'tree_fingerprint':tree_fingerprint(d.get('trees',[])),'geometry_sha256':sha(c)}
    about=json.loads((map_dir/'about.json').read_text())
    return {'version':1,'map_commit':about['commit'],'map_built_at':about.get('built_at'),'source':SOURCE,'export':EXPORT,'source_sha256':sha(source),'fixture_reference_sha256':sha(Path(__file__).resolve().parents[2]/'mapillary_street_points.mjs'),
            'source_dates':dict(dates),'municipal_rows':len(rows),'counts':dict(counts),'chunks':chunks}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('source',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
    doc=reconcile(args.map,args.source)
    if not doc['chunks']:raise ValueError('No safely reconciled municipal records')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_bytes(gzip.compress(json.dumps(doc,separators=(',',':'),ensure_ascii=True).encode(),compresslevel=9,mtime=0))
    print(json.dumps({k:v for k,v in doc.items() if k!='chunks'},indent=2),len(doc['chunks']),'chunks',args.output.stat().st_size,'bytes')
if __name__=='__main__': main()
