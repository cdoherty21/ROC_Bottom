"""Owner-approved browser publication trim; immutable source map and extension stay unchanged.
Run after the full pinned extension and far pack, only on a disposable site/map.
All completely retained detailed tiles and geometry stay byte-for-byte; boundary tiles keep
intact intersecting features and their source coordinates, not invented cut façades.
"""
import argparse, gzip, hashlib, json, math, os, re
from collections import Counter
from pathlib import Path
from shapely import make_valid
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box, shape
from shapely.ops import unary_union
from shapely.prepared import prep

def read(p):
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def write(p,obj):
    data=json.dumps(obj,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
    p.write_bytes(gzip.compress(data,compresslevel=5,mtime=0) if p.suffix=='.gz' else data)
def size(p):return sum(f.stat().st_size for f in p.rglob('*') if f.is_file())
def polygons(g):
    if g.is_empty:return []
    if g.geom_type=='Polygon':return [g]
    return [p for q in getattr(g,'geoms',[]) for p in polygons(q)]
def geom_of(polys):
    return unary_union([q for p in polys if p and len(p[0])>=3 for q in polygons(make_valid(Polygon(p[0],p[1:])))])
def rings_of(g):
    def ring(r):return [[round(x,4),round(y,4)] for x,y,*_ in r.coords]
    return [[ring(p.exterior),*(ring(r) for r in p.interiors)] for p in polygons(g) if p.area>.001]
def clipped_region(original,plan):
    r=dict(original);old=geom_of(original['outline']);cut=box(plan['west'],plan['south'],plan['east'],old.bounds[3]+1)
    region=old.intersection(cut);assert not region.is_empty
    r['version']=max(4,original['version']+1);r['label']=plan['label'];r['reference']=original['reference']+'; '+plan['approval'];r['note']='Approved smaller playable area; original municipal outline and shoreline clipped, source geometry preserved. Far scenery is not playable.'
    r['outline']=rings_of(region);r['bounds']=[math.floor(region.bounds[0]),math.floor(region.bounds[1]),math.ceil(region.bounds[2]),math.ceil(region.bounds[3])];r['area_km2']=round(region.area/1e6,5)
    if abs(r['area_km2']-plan['expected_area_km2'])>.05:raise ValueError('Trim area differs from the approved boundary')
    for key in ['towns','centers','water','counties']:
        items=[]
        for item in original.get(key,[]):
            if not item.get('polygons'):continue
            g=geom_of(item['polygons']).intersection(region)
            if g.is_empty or g.area<.001:continue
            v=dict(item);v['polygons']=rings_of(g)
            if 'area_km2' in v:v['area_km2']=round(g.area/1e6,5)
            if 'label_at' in v and not g.covers(Point(v['label_at'])):
                q=max(polygons(g),key=lambda p:p.area).representative_point();v['label_at']=[round(q.x,1),round(q.y,1)]
            items.append(v)
        r[key]=items
    # Separate air-only near-shore corridor. The original playable land outline
    # remains the walking/driving/parachute/fast-travel authority.
    lake=region.buffer(plan['lake_flight_buffer_m']).intersection(box(plan['west'],plan['lake_flight_south'],plan['east'],region.bounds[3]+plan['lake_flight_buffer_m'])).difference(old)
    flight=region.union(lake);r['flight_outline']=rings_of(flight)
    r['flight_note']='Bounded scenic air-only Lake Ontario shoreline corridor; no additional ground detail or walking/driving/fast travel.'
    return r,region,flight

def feature_geom(f):
    try:
        g=f.get('geometry')
        if g:return make_valid(shape(g))
        pts=f.get('points') or []
        if len(pts)==1:return Point(pts[0][:2])
        if len(pts)>1:
            if f.get('kind') in ('road','rail','waterway','barrier','powerline') or len(pts)==2:return LineString([p[:2] for p in pts])
            return make_valid(Polygon([p[:2] for p in pts]))
        if isinstance(f.get('x'),(int,float)) and isinstance(f.get('y'),(int,float)):return Point(f['x'],f['y'])
    except (ValueError,TypeError):pass
    return None

def line_parts(g):
    if g.is_empty:return []
    if g.geom_type=='LineString':return [g] if g.length>.01 else []
    return [p for q in getattr(g,'geoms',[]) for p in line_parts(q)]

def trim_roads(source,region,chunk_ids):
    P=prep(region);out=[];crossed=0;removed=0
    for r in source['roads']:
        pts=r.get('points') or []
        if len(pts)<2:continue
        line=LineString([p[:2] for p in pts])
        if P.covers(line):out.append(r);continue
        if not P.intersects(line):removed+=1;continue
        crossed+=1
        for p in line_parts(line.intersection(region)):
            # Keep original vertices/order on unchanged roads; exact clipped
            # endpoints only where the approved region actually cuts the line.
            coords=list(p.coords);
            if line.project(Point(coords[0]))>line.project(Point(coords[-1])):coords.reverse()
            q=dict(r);q['points']=[[round(x,5),round(y,5)] for x,y,*_ in coords];out.append(q)
    return {**source,'roads':out,'chunks':chunk_ids},dict(roads_before=len(source['roads']),roads_after=len(out),roads_outside_removed=removed,roads_crossing_clipped=crossed)

def ensure_shared_inside(m,region):
    P=prep(region)
    w=read(m/'world.json.gz')
    for k in ['buildings','props','lamps','trees','search']:
        rows=w.get(k,{});rows=rows.values() if isinstance(rows,dict) else rows
        for row in rows:
            pos=row.get('centroid') if k=='buildings' else [row.get('x'),row.get('y')]
            if pos and all(isinstance(v,(int,float)) for v in pos[:2]) and not P.covers(Point(pos[:2])):raise ValueError('Approved trim would remove a shared authored location: '+str(row.get('id')))
    for row in read(m/'interiors.json.gz'):
        if row.get('center') and not P.covers(Point(row['center'])):raise ValueError('Approved trim would remove an interior: '+str(row.get('id')))

def trim_far(m,region,flight,plan):
    idx=m/'far/index.json.gz'
    if not idx.exists():return {'far_tiles':0}
    f=read(idx);before=len(f['tiles']);scenic=prep(region.union(flight).buffer(plan['far_buffer_m']));T=f['tile'];kept=[]
    for x,y in f['tiles']:
        if scenic.intersects(box(x*T,y*T,(x+1)*T,(y+1)*T)):kept.append([x,y])
        else:(m/f'far/{x}_{y}.bin.gz').unlink(missing_ok=True)
    f['tiles']=kept;f['note']=f.get('note','')+' Bounded coarse visual-only buffer outside approved playable land; original ultra-coarse horizon overview retained.'
    # The existing mask/overview retain original coordinates, never alter source
    # heights or positions for the visible scenery around the trim edge.
    write(idx,f);return {'far_tiles_before':before,'far_tiles':len(kept),'far_buffer_m':plan['far_buffer_m']}

def trim_photoreal(root,region,ids):
    p=root/'photoreal';index=p/'index.json'
    if not index.exists():return {'photo_models':0}
    P=prep(region);keys=set();seen=set();cells=[]
    for path in sorted((p/'cells').glob('*.json')):
        rows=read(path);keep=[]
        for f in rows:
            key=f['key'];seen.add(key);linked=[f.get('id'),*f.get('also',[])];inside=any(i in ids for i in linked)
            if not inside and f.get('origin'):inside=P.covers(Point(f['origin']))
            if not inside:inside=any(P.intersects(make_valid(Polygon(s['ring']))) for s in f.get('solids',[]) if len(s.get('ring',[]))>=3)
            if inside:keep.append(f);keys.add(key)
        if keep:
            cells.append(path.stem)
            if keep!=rows:write(path,keep)
        else:path.unlink()
    # All current baked model sites are expected to be inside the approved
    # high-detail corridor. Do not discard retained authoring cache; a future
    # out-of-area indexed model needs an explicit immutable archive first.
    if seen-keys:raise ValueError('Approved trim would remove indexed photo models; archive required before pruning: '+str(sorted(seen-keys)[:5]))
    old=read(index);
    if set(old['cells'])!=set(cells) or old['count']!=len(keys):old['cells']=cells;old['count']=len(keys);write(index,old)
    return {'photo_models_before':len(seen),'photo_models':len(keys)}

def trim_site(site,plan,pin):
    m=site/'map';original=read(m/'regions.json.gz');report=read(m/'region-placeholders.json');about=read(m/'about.json');snap=read(m/'snapshot.json.gz')
    if report['unique_buildings']!=pin['expected_buildings'] or len(snap['world']['chunks'])!=pin['expected_tiles']:raise ValueError('Untrimmed immutable regional inventory not verified')
    r,region,flight=clipped_region(original,plan);P=prep(region);ensure_shared_inside(m,region);before=size(m);site_before=size(site);S=snap['world']['size'];ids=set();roof_ids=set();stats=Counter();retained=[];original_base=0
    for c in snap['world']['chunks']:
        tile=box(c['x']*S,c['y']*S,(c['x']+1)*S,(c['y']+1)*S);filename=c['id'].replace(':','_')+'.json.gz';path=m/'chunks'/filename;detail=m/'detail'/filename
        # Keep touching boundary tiles because their geometry/height may support
        # an intact feature that crosses the cut. No new playable extent.
        if not P.intersects(tile):
            if not read(detail).get('coarseTerrain'):raise ValueError('Approved trim would remove an original high-detail tile')
            path.unlink();detail.unlink();stats['removed_tiles']+=1;continue
        d=read(path);features=d['features'];streets=d.get('streets',[])
        if not P.covers(tile):
            keep=[]
            for f in features:
                g=feature_geom(f)
                if g is None or P.intersects(g):keep.append(f)
                else:stats['outside_features_removed']+=1
            streetkeep=[]
            for f in streets:
                try:g=make_valid(Polygon([[x+c['x']*S,y+c['y']*S] for x,y in f['rings'][0]],[[[x+c['x']*S,y+c['y']*S] for x,y in z] for z in f['rings'][1:]]))
                except (KeyError,IndexError,ValueError,TypeError):g=None
                if g is None or P.intersects(g):streetkeep.append(f)
                else:stats['outside_street_polygons_removed']+=1
            if keep!=features or streetkeep!=streets:
                d['features']=features=keep;d['streets']=streetkeep;d['hash']=hashlib.sha256(json.dumps(keep,separators=(',',':'),ensure_ascii=False).encode()).hexdigest();write(path,d);c={**c,'count':len(keep),'hash':d['hash']};stats['boundary_tiles_rewritten']+=1
            else:stats['tiles_byte_preserved']+=1
        else:stats['tiles_byte_preserved']+=1
        if not read(detail).get('coarseTerrain'):original_base+=1
        for f in features:
            if f.get('kind')=='building':
                ids.add(f['id']);stats['building_memberships']+=1
                if f.get('roof_photo_swatch'):roof_ids.add(f['id'])
        retained.append(c)
    chunk_ids=[c['id'] for c in retained];keep_chunks=set(chunk_ids);snap['world']['chunks']=retained;snap['detail']['chunks']=[c for c in snap['detail']['chunks'] if c in keep_chunks];snap['detail']['coarse_region']['tiles']=len(retained)-original_base;snap['detail']['coarse_region']['original_lidar_tiles']=original_base
    write(m/'snapshot.json.gz',snap);write(m/'regions.json.gz',r)
    roads,rstats=trim_roads(read(m/'roads.json.gz'),region,chunk_ids);write(m/'roads.json.gz',roads)
    for f in (m/'footprint_tiles').glob('*.gz'):
        rows=read(f);keep=[row for row in rows if row[0] in ids]
        if not keep:f.unlink()
        elif keep!=rows:write(f,keep)
    fp=m/'footprints.json.gz';rows=read(fp);keep=[p for p in rows if P.intersects(geom_of([p]))];
    if keep!=rows:write(fp,keep)
    mass=m/'massing.json.gz';rows=read(mass);keep={k:v for k,v in rows['buildings'].items() if k in ids or any(P.intersects(geom_of(t.get('polygons',[]))) for t in v.get('tiers',[]))};
    if keep!=rows['buildings']:rows['buildings']=keep;write(mass,rows)
    far=trim_far(m,region,flight,plan);photo=trim_photoreal(site,region,ids)
    if plan.get('expected_buildings') is not None and len(ids)!=plan['expected_buildings']:raise ValueError('Trimmed unique building inventory changed')
    if len(retained)!=plan['expected_tiles']:raise ValueError(f'Trimmed tile inventory changed: {len(retained)}')
    if original_base!=report.get('prior_tiles',report.get('original_lidar_tiles',original_base)):raise ValueError('Original detailed corridor changed')
    trimmed={'schema':'roc-trimmed-publication/1','source_map_data_sha':pin['map_data_sha'],'source_extension_sha':pin['extension_sha'],'source_buildings':report['unique_buildings'],'source_tiles':pin['expected_tiles'],'area_km2':r['area_km2'],'bounds':r['bounds'],'buildings':len(ids),'tiles':len(retained),'original_detail_tiles':original_base,'roof_photo_hints':len(roof_ids),**dict(stats),**rstats,**far,**photo,'map_bytes_before':before,'site_bytes_before_trim':site_before}
    if about.get('roof_photo_evidence'):about['roof_photo_evidence']['retained_in_approved_map']=len(roof_ids)
    about['area']='ROC Bottom — approved smaller Rochester story region';about['buildings']=len(ids);about['squares']=len(retained);about['roads']=len(roads['roads']);about['trimmed_region']=trimmed;about['region_placeholders']={**about.get('region_placeholders',{}),'unique_buildings':len(ids),'region_tiles':len(retained),'full_source_inventory':'region-placeholders.json'};write(m/'about.json',about)
    trimmed['map_bytes_after']=size(m);trimmed['site_bytes_after_trim']=size(site);write(m/'trimmed-region.json',trimmed)
    print(json.dumps(trimmed,indent=2));return trimmed

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('site',type=Path);p.add_argument('plan',type=Path);p.add_argument('pin',type=Path);a=p.parse_args();trim_site(a.site,read(a.plan),read(a.pin))
