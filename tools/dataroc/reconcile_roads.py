"""Compare public NYS Streets centreline names (DataROC catalog) to the playable map.

Only add missing names after a strong geometric and directional match. Existing
names, routing, grades, lane count, speeds and collisions are not modified.
"""
import argparse, collections, gzip, hashlib, json, math, re
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import LineString, Point, shape
from shapely import STRtree, box

ALLOWED={'residential','unclassified','living_street','road','primary','secondary','tertiary','trunk'}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def readgz(p):return json.loads(gzip.decompress(p.read_bytes()))
def normalized(s):
    s=re.sub(r'[^A-Z0-9 ]',' ',(s or '').upper()).split()
    m={'ST':'STREET','RD':'ROAD','AVE':'AVENUE','BLVD':'BOULEVARD','DR':'DRIVE','LN':'LANE','CT':'COURT','PL':'PLACE','CIR':'CIRCLE','PKWY':'PARKWAY','N':'NORTH','S':'SOUTH','E':'EAST','W':'WEST'}
    return ' '.join(m.get(x,x) for x in s)
def tangent(l,d):
    a=l.interpolate(max(0,d-3));b=l.interpolate(min(l.length,d+3));x,y=b.x-a.x,b.y-a.y;n=math.hypot(x,y)
    return (x/n,y/n) if n else (0,0)
def lines(doc):
    proj=Transformer.from_crs(4326,32618,always_xy=True);ox,oy=proj.transform(-77.596,43.153)
    rows=[]
    for r in doc['rows']:
        a=r['attributes'];name=(a.get('CompleteStreetName') or '').strip()
        if a.get('Status')!='Active' or not name or normalized(name) in {'UNKNOWN','UNNAMED','NONE'}:continue
        for coords in (r.get('geometry') or {}).get('paths',[]):
            if len(coords)<2:continue
            l=LineString([(x-ox,y-oy) for x,y in (proj.transform(p[0],p[1]) for p in coords)])
            if l.length<1:continue
            rows.append((l,name,str(a['NYSStreetID']),a.get('FromZlev'),a.get('ToZlev')))
    return rows
def analyze(l,geos,rows):
    n=max(3,min(18,math.ceil(l.length/14)));samples=[]
    for i in range(n):
        d=l.length*(i+.5)/n;p=l.interpolate(d);vx,vy=tangent(l,d)
        candidates=[]
        for j in geos.query(box(p.x-5,p.y-5,p.x+5,p.y+5)):
            q,name,id,z1,z2=rows[j];ds=q.distance(p)
            if ds>5:continue
            ux,uy=tangent(q,q.project(p))
            if abs(ux*vx+uy*vy)<.92:continue
            candidates.append((ds,normalized(name),name,id,z1,z2))
        candidates.sort()
        if not candidates:continue
        best=candidates[0]
        if any(c[1]!=best[1] and c[0]-best[0]<1.25 for c in candidates[1:]):continue
        samples.append(best)
    counts=collections.Counter(x[1] for x in samples)
    if not counts:return None
    name,k=counts.most_common(1)[0]
    if k/n<.80 or len(counts)>1:return None
    result=[x for x in samples if x[1]==name]
    return dict(name=collections.Counter(x[2] for x in result).most_common(1)[0][0],ids=sorted({x[3] for x in result}),coverage=round(k/n,2),max_offset=round(max(x[0] for x in result),2),grade=sorted({(x[4],x[5]) for x in result}))
def signature(points):
    # JS can reproduce exact canonical geometry using rounded millimetres.
    return ';'.join(f'{round(x*1000)},{round(y*1000)}' for x,y,*_ in points)
def reconcile(root,source):
    doc=json.loads(source.read_text());rows=lines(doc);index=STRtree([x[0] for x in rows]);roads={};paths={}
    for p in sorted((root/'chunks').glob('*.json.gz')):
        d=readgz(p)
        for f in d['features']:
            if f.get('kind')!='road' or f.get('tags',{}).get('highway') not in ALLOWED:continue
            try:l=shape(f['geometry'])
            except (KeyError,ValueError):continue
            if l.geom_type!='LineString' or l.length<12:continue
            id=f['id']; roads.setdefault(id,(f,l));paths.setdefault(id,[]).append(p)
    counts=collections.Counter();changes={};conflicts=[];grade_review=[]
    for id,(f,l) in sorted(roads.items()):
        m=analyze(l,index,rows)
        if not m:counts['unmatched_or_ambiguous']+=1;continue
        counts['strong_matches']+=1
        name=(f.get('name') or f.get('tags',{}).get('name') or '').strip()
        if not name:
            # A confirmed named public centreline must not be private/parking service.
            if f.get('tags',{}).get('access') in {'private','no'}:
                counts['private_unchanged']+=1;continue
            changes[id]={**m,'signature':signature(f['geometry']['coordinates'])};counts['named_missing']+=1
        elif normalized(name)==normalized(m['name']):counts['existing_agrees']+=1
        else:counts['name_disagreement_review']+=1;conflicts.append({'osm':id,'existing':name,'nys':m['name'],'sources':m['ids']})
        elevated=any(a or b for a,b in m['grade'])
        recorded=(f.get('tags',{}).get('bridge') not in {None,'no'} or f.get('tags',{}).get('tunnel') not in {None,'no'} or str(f.get('tags',{}).get('layer','0'))!='0')
        if elevated and not recorded:
            grade_review.append({'osm':id,'nys':m['ids'],'name':m['name'],'zlevels':m['grade']});counts['grade_review']+=1
    chunks={}
    for id,m in changes.items():
        for p in paths[id]:
            k=p.name.removesuffix('.json.gz');entry=chunks.setdefault(k,{'sha256':sha(p),'names':{}})
            entry['names'][id]=m['name']
    about=json.loads((root/'about.json').read_text())
    return dict(version=1,map_commit=about['commit'],map_built_at=about.get('built_at'),source=doc['source'],source_sha256=sha(source),source_rows=len(doc['rows']),counts=dict(counts),roads_sha256=sha(root/'roads.json.gz'),changes=changes,chunks=chunks,name_conflicts=conflicts,grade_review=grade_review)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args();d=reconcile(a.map,a.source)
    a.output.write_bytes(gzip.compress(json.dumps(d,separators=(',',':'),ensure_ascii=True).encode(),mtime=0))
    print(d['counts'],'source segments:',d['source_rows'],'affected chunks:',len(d['chunks']))
if __name__=='__main__':main()
