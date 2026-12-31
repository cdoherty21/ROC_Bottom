"""Publication-only recovery of missing *mapped* road bridge decks.

The outer map extension intentionally carries native DEM and street polygons but
no hydro records. The street generator excludes bridge-tagged carriageways;
without a bridge profile those road trips run down the bare-earth embankment.
Do not infer new centre lines, bridges or road links. Preserve all previously
authored/LiDAR profiles and elevation samples. Only add explicitly estimated
decks for intact source ways with measured approach support and clearance.
"""
from collections import Counter, defaultdict
import argparse
import base64
import gzip
import json
import math
import os
from pathlib import Path
import sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from world_trees import road_width
from world_gps import ROAD_TYPES

def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))
def write(path, obj):
    tmp=path.with_suffix('.tmp');tmp.write_bytes(gzip.compress(json.dumps(obj,separators=(',',':'),allow_nan=False).encode(),5,mtime=0));os.replace(tmp,path)
def active(v):
    return v not in (None,'','no',0,'0','false')
def bridge_road(f):
    t=f.get('tags',{})
    return (f.get('kind')=='road' and t.get('highway') in ROAD_TYPES and active(t.get('bridge'))
            and not active(t.get('tunnel')) and t.get('indoor')!='yes' and len(f.get('points',[]))>1)
def ground_road(f):
    t=f.get('tags',{})
    return (f.get('kind')=='road' and t.get('highway') in ROAD_TYPES and
            not any(active(t.get(k)) for k in ('bridge','tunnel','layer')) and
            t.get('indoor')!='yes' and len(f.get('points',[]))>1)
def sample(terrain,x,y):
    # Native low/auto terrain triangles, not an elevation invented from a
    # neighbouring tile. All stored elevation samples stay unchanged.
    cx,cy=math.floor(x/256),math.floor(y/256)
    for i,j in [(cx,cy),(cx-1,cy),(cx,cy-1),(cx-1,cy-1)]:
        key=(i,j)
        if key not in terrain or not(i*256-1e-7<=x<=(i+1)*256+1e-7 and j*256-1e-7<=y<=(j+1)*256+1e-7):
            continue
        z,g,coarse=terrain[key];x0,y0=i*256,j*256
        X,Y=(x-x0)/g,(y-y0)/g
        k,l=min(len(z)-2,max(0,math.floor(X))),min(len(z)-2,max(0,math.floor(Y)))
        u,v=min(1,max(0,X-k)),min(1,max(0,Y-l))
        a,b,c,d=z[l,k],z[l,k+1],z[l+1,k],z[l+1,k+1]
        h=a+(b-a)*u+(d-b)*v if u>=v else a+(d-c)*u+(c-a)*v
        return float(h),coarse
    return None
def keypt(p,layer):
    return (round(p[0],3),round(p[1],3),str(layer))
def span_points(coords,z0,z1):
    cumulative=[0.]
    for a,b in zip(coords,coords[1:]):cumulative.append(cumulative[-1]+math.dist(a,b))
    length=cumulative[-1]
    out=[]
    for i,(a,b) in enumerate(zip(coords,coords[1:])):
        le=cumulative[i+1]-cumulative[i]
        if le<.00001:continue
        count=max(1,math.ceil(le/3))
        for k in range(0 if not out else 1,count+1):
            t=k/count;s=cumulative[i]+t*le
            if k==0:x,y=a
            elif k==count:x,y=b
            else:x,y=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
            out.append([x,y,round(z0+(z1-z0)*s/length,4)])
    return out,cumulative[-1]
def span_profile(f,terrain,region,known_ends,degree,lowers,lower_tree):
    t=f['tags'];coords=[tuple(p[:2]) for p in f['points']]
    line=LineString(coords);length=line.length
    if length<.1 or not line.is_simple:return None,'invalid_source_span'
    if not region.covers(line):return None,'boundary_partial'
    layer=t.get('layer','1')
    heights=[]
    for p in (coords[0],coords[-1]):
        k=keypt(p,layer)
        if k in known_ends:
            heights.append(known_ends[k]);continue
        # Intersections of several missing spans must not be treated as a dry
        # abutment. Wait for a supported neighbouring profile or review them.
        if degree[k]>1:return None,'unanchored_span_junction'
        h=sample(terrain,*p)
        if h is None:return None,'missing_approach_elev'
        if not h[1]:return None,'fine_lidar_approach_requires_review'
        heights.append(h[0]+.16)
    z0,z1=heights
    if abs(z1-z0)/length>.16:return None,'steep_approach_profile'
    pts,length=span_points(coords,z0,z1)
    if len(pts)<2:return None,'invalid_source_span'
    # A buried bridge or unresolved overpass cannot be made sound by inventing
    # earthworks. Preserve source terrain and instead flag for further survey.
    buried=0
    for x,y,z in pts:
        h=sample(terrain,x,y)
        if h is None:return None,'missing_interior_elev'
        buried=max(buried,h[0]+.16-z)
    if buried>.25:return None,'terrain_obscures_deck'
    for i in lower_tree.query(line,predicate='crosses') if lower_tree is not None else ():
        cross=lowers[i].intersection(line)
        for p in getattr(cross,'geoms',[cross]):
            if p.geom_type!='Point':continue
            d=line.project(p)
            if min(d,length-d)<2:continue
            h=sample(terrain,p.x,p.y)
            if h is None or z0+(z1-z0)*d/length-h[0]-.16<4.2:return None,'unresolved_underpass_clearance'
    # Road width comes from the same source-tag rule as the surface generator.
    # Preserve each mapped carriageway independently; a parallel lane must not
    # be expanded to the entire bridge outline.
    width=road_width(t,coords)+.6
    if not (0<width<40):return None,'invalid_source_width'
    piers=[]
    for s in range(15,max(15,int(length-10)),30):
        p=line.interpolate(s);g=sample(terrain,p.x,p.y);deck=z0+(z1-z0)*s/length
        # Do not place a pier through another mapped road below. Bridge deck
        # and visible/collidable rail geometry are enough without guessed posts.
        if g and deck-g[0]>4 and (lower_tree is None or not len(lower_tree.query(p.buffer(width/2+3),predicate='intersects'))):
            piers.append([round(p.x,3),round(p.y,3),round(g[0],3),s])
    return {'id':f['id'],'name':f.get('name') or t.get('name'),'kind':'road','style':'beam',
            'layer':layer,'width':round(width,2),'points':pts,'piers':piers,
            'look':{'note':'Estimated deck from mapped OSM carriageway geometry and pinned USGS 3DEP native approach elevations; not surveyed'},
            'evidence':{'geometry':'mapped OSM','height':'estimated from 8m approach elevations','not_surveyed':True}},None

def fine_boundary_samples(native):
    """Actual fine grid border values at all 2m positions, stored separately.
    The coarse and fine native heights are untouched; shared 8m anchors must
    agree, otherwise do not silently change either authoritative sample.
    """
    sides={};unmatched=[]
    for (cx,cy),(raw,grid,coarse) in native.items():
        if not coarse or grid!=8:continue
        for name,dx,dy,own_slice,other_slice in (
            ('left',-1,0,(slice(None),0),(slice(None),-1)),
            ('right',1,0,(slice(None),-1),(slice(None),0)),
            ('bottom',0,-1,(0,slice(None)),(-1,slice(None))),
            ('top',0,1,(-1,slice(None)),(0,slice(None)))):
            other=native.get((cx+dx,cy+dy))
            if other is None or other[2] or other[1]!=2:continue
            fine=other[0][other_slice];coarse_edge=raw[own_slice]
            if not np.array_equal(fine[::4],coarse_edge):unmatched.append((cx,cy,name));continue
            sides.setdefault((cx,cy),{})[name]={'grid':2,'cm':fine.tolist()}
    return sides,unmatched

def bridge_components(source,terrain,existing_ends,degree):
    # Shared endpoints only, same mapped layer. Solve internal heights along
    # connected source spans by weighted linear interpolation between two or
    # more measured outer abutments (or existing known deck endpoint values).
    # A detached cycle with no such support is not a guessed deck.
    by_node=defaultdict(list);links={}
    for id,f in source.items():
        a,b=[keypt(p,f['tags'].get('layer','1')) for p in (f['points'][0],f['points'][-1])]
        links[id]=(a,b,max(.1,LineString(f['points']).length))
        by_node[a].append(id);by_node[b].append(id)
    unseen=set(links)
    while unseen:
        first=min(unseen);queue=[first];unseen.remove(first);members=[];nodes=set()
        while queue:
            id=queue.pop();members.append(id);a,b,_=links[id]
            for n in (a,b):
                nodes.add(n)
                for other in by_node[n]:
                    if other in unseen:unseen.remove(other);queue.append(other)
        anchors={}
        for n in nodes:
            if n in existing_ends:anchors[n]=existing_ends[n];continue
            # Existing hydro profiles may use centimetre coordinates; match
            # a unique same-layer endpoint within the source rounding tolerance.
            near=[v for k,v in existing_ends.items() if k[2]==n[2] and math.dist(k[:2],n[:2])<=.015]
            if near and max(near)-min(near)<.03:anchors[n]=sum(near)/len(near);continue
            if degree[n]==1:
                h=sample(terrain,*n[:2])
                if h is not None and h[1]:anchors[n]=h[0]+.16
        if len(members)==1:
            yield members,anchors;continue
        if len(anchors)<2:
            yield members,None;continue
        unknown=sorted(nodes-anchors.keys());idx={n:i for i,n in enumerate(unknown)}
        A=np.zeros((len(unknown),len(unknown)));rhs=np.zeros(len(unknown))
        for id in members:
            a,b,L=links[id]
            for n,m in ((a,b),(b,a)):
                if n not in idx:continue
                i=idx[n];weight=1/L;A[i,i]+=weight
                if m in idx:A[i,idx[m]]-=weight
                else:rhs[i]+=weight*anchors[m]
        try:
            solved=np.linalg.solve(A,rhs) if unknown else []
        except np.linalg.LinAlgError:
            yield members,None;continue
        yield members,{**anchors,**dict(zip(unknown,map(float,solved)))}

def flag_unresolved_routes(mapdir,source,unresolved):
    """Keep exactly matched source road geometry visible and in the catalog;
    a road with no support deck must not be offered as a traversable route.
    Match exact mapped polyline+class only; never snap or fabricate a closure.
    """
    path=mapdir/'roads.json.gz'
    if not path.exists():return {'flagged_records':0,'unmatched_ids':[]} # synthetic unit fixture only
    def key(f):
        pts=tuple(tuple(round(v,3) for v in p[:2]) for p in f['points'])
        t=f['tags']
        return min(pts,pts[::-1]),t.get('highway'),t.get('bridge'),str(t.get('layer','1'))
    bad=defaultdict(set)
    for row in unresolved:
        id=row['id'];bad[key(source[id])].add(id)
    packed=read(path);flagged=0;found=set()
    for f in packed['roads']:
        ids=bad.get(key(f))
        if not ids:continue
        f['tags']['roc_deck_unresolved']='yes'
        flagged+=1;found.update(ids)
    if flagged:write(path,packed)
    return {'flagged_records':flagged,'unmatched_ids':sorted({r['id'] for r in unresolved}-found)}

def pack(mapdir):
    # This command runs against disposable publication output after the
    # approved owner trim and verified native 8m terrain overlay.
    marker=mapdir/'regional-bridge-readiness.json'
    if marker.exists():return json.loads(marker.read_text())
    r=read(mapdir/'regions.json.gz')
    region=unary_union([Polygon(p[0],p[1:]) for p in r['outline']])
    terrain={};native={};detail_files={};existing={}
    for p in sorted((mapdir/'detail').glob('*.json.gz')):
        d=read(p);_,cx,cy=map(int,d['id'].split(':'))
        stride=1 if d.get('coarseTerrain') else 2
        raw=np.frombuffer(base64.b64decode(d['terrain_cm']),dtype='<i2').reshape(d['n'],d['n'])
        native[cx,cy]=(raw,d['grid'],bool(d.get('coarseTerrain')));terrain[cx,cy]=(raw[::stride,::stride].astype('f4')/100,d['grid']*stride,bool(d.get('coarseTerrain')))
        detail_files[cx,cy]=p
        for b in (d.get('hydro') or {}).get('bridges',[]):existing.setdefault(b['id'],b)
    existing_ids={s for b in existing.values() for s in b['id'].split('+')}
    source={};ground={};all_bridge_road={}
    for p in sorted((mapdir/'chunks').glob('*.json.gz')):
        for f in read(p)['features']:
            if bridge_road(f):
                all_bridge_road.setdefault(f['id'],f)
                if f['id'] not in existing_ids:source.setdefault(f['id'],f)
            elif ground_road(f):ground.setdefault(f['id'],f)
    existing_ends={}
    for b in existing.values():
        if b['kind']!='road':continue
        for p in (b['points'][0],b['points'][-1]):existing_ends[keypt(p,b.get('layer','1'))]=p[2]
    degree=Counter(keypt(p,f['tags'].get('layer','1')) for f in source.values() for p in (f['points'][0],f['points'][-1]))
    lowers=[LineString(f['points']) for f in ground.values()]
    lower_tree=STRtree(lowers) if lowers else None
    records=[];unresolved=[];members=defaultdict(list);counts=Counter()
    for ids,anchored in bridge_components(source,terrain,existing_ends,degree):
        decks=[];reasons={}
        if anchored is None:reasons={id:'unanchored_span_junction' for id in ids}
        else:
            for id in ids:
                deck,reason=span_profile(source[id],terrain,region,anchored,degree,lowers,lower_tree)
                if not deck:reasons[id]=reason
                else:decks.append(deck)
        # Never publish only one half of a disconnected bridge chain when
        # the adjoining source span could not establish physical continuity.
        if reasons:
            for id in ids:
                f=source[id];reason=reasons.get(id,'connected_span_withheld')
                counts[reason]+=1;unresolved.append({'id':id,'name':f.get('name') or f['tags'].get('name'),'reason':reason})
            continue
        for deck in decks:
            line=LineString([p[:2] for p in deck['points']])
            x0,y0,x1,y1=line.buffer(deck['width']+1).bounds;area=line.buffer(deck['width']+1)
            for cx in range(math.floor(x0/256),math.floor(x1/256)+1):
                for cy in range(math.floor(y0/256),math.floor(y1/256)+1):
                    if (cx,cy) in detail_files and area.intersects(box(cx*256,cy*256,(cx+1)*256,(cy+1)*256)):members[cx,cy].append(deck)
            records.append(deck)
    fine_edges,unmatched=fine_boundary_samples(native)
    for cell in sorted(set(members)|set(fine_edges)):
        p=detail_files[cell];d=read(p);bridges=members.get(cell,[])
        if bridges:
            hydro=d.get('hydro')
            if hydro is None:hydro={'version':2,'origin':d['origin'],'n':d['n'],'grid':d['grid'],'water':None,'falls':[],'plunges':[],'bridges':[]}
            # Do not modify water grid, original heights or existing bridge record.
            hydro['bridges']=hydro.get('bridges',[])+sorted(bridges,key=lambda b:b['id']);d['hydro']=hydro
        if cell in fine_edges:d['fine_edge_samples']=fine_edges[cell]
        write(p,d)
    route_flags=flag_unresolved_routes(mapdir,source,unresolved)
    report={'schema':'roc-regional-bridge-readiness/1','retained_tiles':len(terrain),
            'mapped_road_bridge_ways':len(all_bridge_road),'road_bridge_ways_with_existing_record':len(all_bridge_road)-len(source),
            'previously_missing_road_bridge_ways':len(source),'estimated_decks_added':len(records),
            'tiles_enriched':len(members),'estimated_length_m':round(sum(LineString([p[:2] for p in r['points']]).length for r in records),2),
            'unresolved_reasons':dict(counts),'unresolved':unresolved,
            'new_decks':[{'id':b['id'],'name':b['name'],'start':b['points'][0],'end':b['points'][-1],'width':b['width']} for b in records],
            'fine_edge_tiles':len(fine_edges),'fine_edge_sides':sum(map(len,fine_edges.values())),'fine_edge_unmatched':unmatched,'terrain_changes':0,'routing_geometry_changes':0,'route_readiness_flags':route_flags,'evidence':'Mapped OSM centreline, native elevation approaches; estimated deck, no measured deck LiDAR outside original corridor'}
    marker.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print({k:(len(v) if isinstance(v,list) else v) for k,v in report.items()},flush=True)
    return report

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument('map',type=Path);pack(cli.parse_args().map)
