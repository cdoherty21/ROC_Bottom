"""Verify full retained-map road readiness against immutable published data.
Run: python qa/verify_road_trip_map.py BASE_MAP CANDIDATE_MAP [OUTPUT.json]
Native elevation sample bytes and source road geometry must remain identical.
"""
import sys,json,gzip,base64,math,collections
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon,LineString,box
from shapely.ops import unary_union
sys.path.insert(0,'.')
from world_gps import open_road
from tools.pack_regional_bridges import flag_unresolved_routes
def read(p):return json.loads(gzip.decompress(p.read_bytes()))
base,candidate=map(Path,sys.argv[1:3]);receipt= json.loads((candidate/'regional-bridge-readiness.json').read_text())
rd=read(base/'roads.json.gz');files=sorted((base/'detail').glob('*.gz'))
assert len(files)==len(rd['chunks'])==receipt['retained_tiles']
terrain={};road_index={};old_bridges={};new_bridges={};bridge_repeats={};coverage=collections.Counter();unresolved_ids={r['id'] for r in receipt['unresolved']}
region=unary_union([Polygon(p[0],p[1:]) for p in read(base/'regions.json.gz')['outline']])
for i,p in enumerate(files):
    old=read(p);q=candidate/'detail'/p.name
    new=old if p.stat().st_ino==q.stat().st_ino and p.stat().st_dev==q.stat().st_dev else read(q)
    assert old['terrain_cm']==new['terrain_cm'] and old['grid']==new['grid'] and old['n']==new['n'],p.name
    a=old.get('hydro') or {};b=new.get('hydro') or {}
    assert a.get('water')==b.get('water') and a.get('falls')==b.get('falls',a.get('falls')) if a else True
    for r in a.get('bridges',[]):
        assert r in b.get('bridges',[]),r['id'];old_bridges.setdefault(r['id'],r)
    for r in b.get('bridges',[]):
        new_bridges.setdefault(r['id'],r)
        if 'evidence' in r:assert new_bridges[r['id']]==r
    _,cx,cy=map(int,old['id'].split(':'));raw=np.frombuffer(base64.b64decode(old['terrain_cm']),dtype='<i2').reshape(old['n'],old['n'])
    stride=1 if old.get('coarseTerrain') else 2
    terrain[cx,cy]=(raw[::stride,::stride],old['grid']*stride,new.get('fine_edge_samples',{}),raw,old['grid'])
    chunk=read(base/'chunks'/p.name)
    for f in chunk['features']:
        if f.get('kind')=='road' and len(f.get('points',[]))>1 and open_road(f['tags'],'drive'):road_index.setdefault(f['id'],f)
    if '--skip-pavement' in sys.argv:
        if i%2000==0:print('verified',i+1,'tile pairs (unchanged chunk geometry)',flush=True)
        continue
    # Exact ordinary centreline-pavement coverage, excluding intentionally
    # separate grade and tunnel/indoor geometry.
    polys=[]
    for row in chunk.get('streets',[]):
        if row['kind']!='road':continue
        rs=[[(cx*256+x,cy*256+y) for x,y in r] for r in row['rings']]
        q=Polygon(rs[0],rs[1:])
        if not q.is_valid:q=q.buffer(0)
        if not q.is_empty:polys.append(q)
    paved=(unary_union(polys) if polys else Polygon()).buffer(.025)
    footprint=box(cx*256,cy*256,(cx+1)*256,(cy+1)*256);retained=footprint if region.covers(footprint) else footprint.intersection(region)
    coverage['paved_tiles']+=bool(polys)
    for f in chunk['features']:
        t=f.get('tags',{})
        if f.get('kind')!='road' or not open_road(t,'drive') or len(f.get('points',[]))<2 or t.get('indoor')=='yes' or any(t.get(k) not in (None,'','0','no','false',0) for k in ('bridge','tunnel','layer')):continue
        line=LineString(f['points']).intersection(retained)
        if line.length<=.05:continue
        coverage['memberships']+=1;coverage['length_m']+=line.length
        missing=line.difference(paved)
        if missing.length>.1:coverage['uncovered_memberships']+=1;coverage['uncovered_length_m']+=missing.length
    if i%2000==0:print('verified',i+1,'tile pairs',flush=True)
assert len(new_bridges)-len(old_bridges)==receipt['estimated_decks_added']
assert len(rd['roads'])==76284
# Original map is read-only. A candidate may already have publication flags.
road_path=candidate/'roads.json.gz'
if not road_path.exists():
    road_path.write_bytes((base/'roads.json.gz').read_bytes())
    # Some private/disallowed service bridge IDs aren't in drive road_index.
    all_unresolved={k:v for k,v in road_index.items() if k in unresolved_ids}
    if len(all_unresolved)!=len(unresolved_ids):
        for p in (base/'chunks').glob('*.gz'):
            for f in read(p)['features']:
                if f['id'] in unresolved_ids:all_unresolved.setdefault(f['id'],f)
            if len(all_unresolved)==len(unresolved_ids):break
    flags=flag_unresolved_routes(candidate,all_unresolved,receipt['unresolved'])
else:flags=receipt.get('route_readiness_flags',{})
candidate_roads=read(road_path);assert candidate_roads['chunks']==rd['chunks'] and len(candidate_roads['roads'])==len(rd['roads'])
flagcount=0
for old,new in zip(rd['roads'],candidate_roads['roads']):
    tags=dict(new['tags']);flagcount+=tags.pop('roc_deck_unresolved',None)=='yes'
    assert {**new,'tags':tags}==old
print('route metadata',flags,'actual',flagcount,flush=True)
def side(t,name,high=False,refined=True):
    z,g,edges,raw,grid=t
    if refined and name in edges:
        edge=edges[name];return np.asarray(edge['cm'][::1 if high else 2]),edge['grid']*(1 if high else 2)
    a=raw if high else z;g=grid if high else g
    return {'left':a[:,0],'right':a[:,-1],'bottom':a[0,:],'top':a[-1,:]}[name],g
def eval_side(t,name,v,high=False,refined=True):
    a,g=side(t,name,high,refined);return float(np.interp(v,np.arange(len(a))*g,a))/100
cross=collections.Counter();worst={};pair=collections.Counter()
for k,t in terrain.items():
    for dx,dy,a,b in ((1,0,'right','left'),(0,1,'top','bottom')):
        u=terrain.get((k[0]+dx,k[1]+dy))
        if u is None:continue
        pair['count']+=1
        for high in (False,True):
            for refined in (False,True):
                X=np.arange(257);x,g=side(t,a,high,refined);y,h=side(u,b,high,refined)
                gap=abs(np.interp(X,np.arange(len(x))*g,x)-np.interp(X,np.arange(len(y))*h,y))/100
                label=f'{high}_{refined}';pair[label]+=float(gap.max())>.01
                worst[label]=max(worst.get(label,0.),float(gap.max()))
for f in road_index.values():
    if any(f['tags'].get(k) not in (None,'','0','no','false',0) for k in ('bridge','tunnel','layer')):continue
    for p,q in zip(f['points'],f['points'][1:]):
        for axis in (0,1):
            lo,hi=sorted((p[axis],q[axis]))
            if hi-lo<1e-8:continue
            for n in range(math.floor(lo/256)+1,math.floor(hi/256)+1):
                t=(n*256-p[axis])/(q[axis]-p[axis])
                if not 0<t<1:continue
                v=p[1-axis]+(q[1-axis]-p[1-axis])*t;j=math.floor(v/256)
                a,b,n1,n2=((n-1,j),(n,j),'right','left')if axis==0 else((j,n-1),(j,n),'top','bottom')
                if a not in terrain or b not in terrain:continue
                cross['count']+=1
                for refined in (False,True):
                    gap=abs(eval_side(terrain[a],n1,v-j*256,refined=refined)-eval_side(terrain[b],n2,v-j*256,refined=refined))
                    for threshold in (.01,.1,.3,1):cross[f'{refined}_{threshold}']+=gap>threshold
                    worst[f'road_{refined}']=max(worst.get(f'road_{refined}',0.),gap)
report={'catalog_records':len(rd['roads']),'tiles':len(files),'terrain_bytes_changed':0,'source_road_geometry_changes':0,'original_bridge_profiles':len(old_bridges),'new_bridge_profiles':len(new_bridges)-len(old_bridges),'route_flag_count':flagcount,'flags':flags,'coverage':dict(coverage),'seam_pairs':dict(pair),'road_crossings':dict(cross),'max_disagreement_m':worst}
print(json.dumps(report,indent=2),flush=True)
if len(sys.argv)>3 and not sys.argv[3].startswith('--'):Path(sys.argv[3]).write_text(json.dumps(report,indent=2))
assert worst['road_True']<.011,report
