"""Recover ground-level road elevations under mapped bridges in the browser map.
The public 3DEP bare-earth grid has interpolated deck-height humps under several Rochester
bridges. Use measured road approach samples, never excavate arbitrary roads. Bridge profiles,
classification and terrain are kept separate; source map branch / original LiDAR is not altered.
Run against a disposable packed map (node tools/cloud.mjs map) before assembling a release.
"""
import argparse, base64, collections, gzip, json, math, os, sys
from functools import lru_cache
from pathlib import Path
import numpy as np
import shapely
from shapely.geometry import LineString, Point
from shapely.ops import substring
from shapely.strtree import STRtree
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from world_trees import road_width

VERSION=1
PATHS={"footway","path","cycleway","pedestrian","steps","corridor","bridleway"}
# Current city reports confirm the Mortimer/Sibley enclosed pedestrian connection;
# other IDs have OSM level/covered/name evidence. Dimensions remain model estimates.
SIBLEY="osm-way-109160719"
CROSSING_SKYWAYS={SIBLEY,"osm-way-109160710","osm-way-608126057","osm-way-239209534","osm-way-109160709","osm-way-69906477","osm-way-309665622"}
def active(v):return v not in (None,"","no","0","false",0)
def ground_road(f):
    t=f.get("tags",{})
    return (f.get("kind")=="road" and len(f.get("points",[]))>1 and t.get("highway") not in PATHS|{"construction","proposed"}
            and not any(active(t.get(k)) for k in ("bridge","tunnel","layer")))
def read(p):return json.loads(gzip.decompress(p.read_bytes()))
def write(p,d):
    tmp=p.with_suffix(".tmp")
    tmp.write_bytes(gzip.compress(json.dumps(d,separators=(",",":"),allow_nan=False).encode(),9,mtime=0))
    os.replace(tmp,p)
def z_on(line,pts,s):
    run=0.
    for a,b in zip(pts,pts[1:]):
        le=math.dist(a[:2],b[:2])
        if run+le>=s-1e-6:
            return a[2]+max(0,min(1,(s-run)/(le or 1)))*(b[2]-a[2])
        run+=le
    return pts[-1][2]
def crosses(line, lower):
    if not line.crosses(lower):return []
    q=line.intersection(lower)
    return [p for p in (list(q.geoms) if hasattr(q,"geoms") else [q]) if p.geom_type=="Point"]
def profile(g,lower,s,deck,width,original):
    # sample below-grade carriageway on both sides, clear of the deck. Search the
    # near approach first; do not infer an excavation when the approaches are flat.
    for radius in (max(10,width/2+4),max(16,width/2+7),max(23,width/2+10),max(30,width/2+14)):
        if s-radius<0 or s+radius>lower.length:continue
        start,end=s-radius,s+radius
        z0=g(*lower.interpolate(start).coords[0]);z1=g(*lower.interpolate(end).coords[0])
        if z0 is None or z1 is None:continue
        z=(z0+z1)/2
        if deck-z>=4.55 and deck-max(z0,z1)>=3.4 and original-z>=1.8 and abs(z1-z0)<=max(2,2*radius*.12):
            return start,end,z0,z1,z
    return None

def repair(root):
    marker=root/"road_grade_repair.json"
    if marker.exists():
        record=json.loads(marker.read_text())
        if record.get("version")==VERSION:return record
        raise ValueError("Repair version changed: start from an untouched map-data checkout")
    features={};chunks={}
    for p in sorted((root/"chunks").glob("*.json.gz")):
        data=read(p);chunks[p]=data
        for f in data["features"]:features[f["id"]]=f
    detail_paths={};bridges={}
    for p in sorted((root/"detail").glob("*.json.gz")):
        d=read(p);detail_paths[d["id"]]=p
        for b in (d.get("hydro") or {}).get("bridges",[]):
            # stable source order; multiple chunks repeat the same physical bridge
            bridges.setdefault(b["id"],b)
    @lru_cache(maxsize=200)
    def terrain(cx,cy):
        file=detail_paths.get(f"256:{cx}:{cy}")
        if not file:return None
        d=read(file);n=d["n"];g=d["grid"]
        return np.frombuffer(base64.b64decode(d["terrain_cm"]),dtype="<i2").reshape(n,n).astype(float)/100,g
    def ground(x,y):
        cx,cy=math.floor(x/256),math.floor(y/256)
        data=terrain(cx,cy)
        if data is None:return None
        a,g=data;xx=(x-cx*256)/g;yy=(y-cy*256)/g
        i=min(a.shape[1]-2,int(xx));j=min(a.shape[0]-2,int(yy));u=xx-i;v=yy-j
        return float((a[j,i]*(1-u)+a[j,i+1]*u)*(1-v)+(a[j+1,i]*(1-u)+a[j+1,i+1]*u)*v)
    roads=[f for f in features.values() if ground_road(f)]
    lines=[LineString(f["points"]) for f in roads];tree=STRtree(lines)
    edits=collections.defaultdict(list); revised={};proof=[];skies=[];widths=[];unresolved=[];path_heights=[]
    for bid,b in sorted(bridges.items()):
        pts=b["points"];line=LineString([q[:2] for q in pts])
        if line.length<1:continue
        members=[features[i] for i in bid.split("+") if i in features]
        candidate=dict(b)
        # Individual lanes must not each inherit the width of a shared outline.
        if b["kind"]=="road" and members:
            f=max(members,key=lambda f:LineString(f["points"]).length);t=f["tags"]
            desired=road_width(t,f["points"])+.6
            if (t.get("oneway") in ("yes","1","true","-1") or t.get("sidewalk:both")=="separate") and b["width"]>desired+2:
                candidate["width"]=round(desired,2);widths.append({"id":bid,"from":b["width"],"to":candidate["width"]})
        sky=b["kind"]=="path" and any(f["id"] in CROSSING_SKYWAYS or (f["tags"].get("covered")=="yes" and f["tags"].get("level")) or "skyway" in str(f["tags"].get("name","")).lower() for f in members)
        street_hits=[]
        for j in tree.query(line,predicate="crosses"):
            lower=lines[j];f=roads[j]
            for cross in crosses(line,lower):
                s=line.project(cross); d=lower.project(cross)
                if min(s,line.length-s)<2:continue
                z=z_on(line,pts,s);g=ground(cross.x,cross.y)
                if g is None:continue
                street_hits.append((z,g,cross))
                if sky or b["kind"]=="path" or z-g>=4.3:continue
                width=road_width(f["tags"],f["points"])
                fix=profile(ground,lower,d,z,b["width"],g)
                if fix is None:
                    unresolved.append({"id":bid,"lower":f["id"],"clearance":round(z-g,2)})
                    continue
                a,e,z0,z1,interp=fix;seg=substring(lower,a,e)
                area=seg.buffer(width/2+4,cap_style=2)
                if area.is_empty:continue
                x0,y0,x1,y1=area.bounds
                for cx in range(math.floor(x0/256),math.floor(x1/256)+1):
                    for cy in range(math.floor(y0/256),math.floor(y1/256)+1):
                        edits[(cx,cy)].append((seg,width,z0,z1))
                proof.append({"upper":bid,"upper_name":b["name"],"lower":f["id"],"lower_name":f["tags"].get("name"),"point":[round(cross.x,2),round(cross.y,2)],"deck":round(z,2),"ground_before":round(g,2),"estimated_under_deck":round(interp,2),"evidence":"LiDAR approaches on both sides"})
        if sky:
            # Enclosed pedestrian connection, not a road. Use current Sibley model's
            # second-floor level (parking garage third floor is separately documented).
            if any(f["id"]==SIBLEY for f in members):floor=18.67
            elif street_hits:floor=max(max(g+6.0,z) for z,g,_ in street_hits)
            else:
                # No crossing: preserve already placed elevations and explicit source.
                floor=None
            candidate["kind"]="skyway";candidate["style"]="enclosed";candidate["piers"]=[]
            candidate["look"]={"variant":"sibley" if any(f["id"]==SIBLEY for f in members) else "glazed",
                "note":"OSM pedestrian skyway/covered connection; enclosure dimensions estimated, not surveyed"}
            if floor is not None:candidate["points"]=[[p[0],p[1],round(floor,2)] for p in pts]
            skies.append({"id":bid,"name":b.get("name"),"floor":floor})
        elif b["kind"]=="path":
            # An OSM pedestrian overpass is above the roadway even if bare-earth
            # sampling has flattened it. Where a road crossing is below normal
            # clearance, correct the deck profile smoothly without changing XY.
            needs=[(line.project(cp),max(0,g+5.25-z)) for z,g,cp in street_hits if z-g<4.8]
            if needs:
                # Retain every original profile vertex and add 2m samples to
                # resolve the transition. Extend the correction toward landings
                # where their bare-earth elevations are also suspect.
                ss={0.,line.length}
                run=0.
                for a,c in zip(pts,pts[1:]):
                    run+=math.dist(a[:2],c[:2]);ss.add(run)
                ss.update(np.linspace(0,line.length,max(2,math.ceil(line.length/2)+1)))
                candidate["points"]=[]
                for d in sorted(ss):
                    xy=line.interpolate(d)
                    up=max(max(0,h-abs(d-at)*.15) for at,h in needs)
                    candidate["points"].append([round(xy.x,2),round(xy.y,2),round(z_on(line,pts,d)+up,2)])
                candidate["look"]={**(candidate.get("look") or {}),"note":"OSM pedestrian grade separation; deck clearance estimated from mapped road and LiDAR, not surveyed"}
                path_heights.append({"id":bid,"crossings":len(needs),"maximum_lift":round(max(h for _,h in needs),2)})
        if candidate!=b:revised[bid]=candidate
    # Join short named skyway connectors to adjoining modeled floors instead
    # of leaving a dangling ground-level segment.
    sky_by_id={q["id"]:q for q in skies}
    for bid,q in sky_by_id.items():
        if q["floor"] is not None:continue
        b=revised[bid];ends=[b["points"][0],b["points"][-1]]
        options=[other["floor"] for other in skies if other["floor"] is not None and any(
            math.dist(a[:2],c[:2])<.3 for a in ends for c in [revised[other["id"]]["points"][0],revised[other["id"]]["points"][-1]])]
        if options:
            floor=max(options);q["floor"]=floor
            b["points"]=[[p[0],p[1],round(floor,2)] for p in b["points"]]
    changed=0;cells=0
    for cid,p in detail_paths.items():
        _,cx,cy=map(int,cid.split(":"));ops=edits.get((cx,cy),[])
        d=read(p);h=d.get("hydro") or {};old=h.get("bridges",[]); new=[revised.get(b["id"],b) for b in old];same=(new==old)
        if not same:h["bridges"]=new
        changed_terrain=False
        if ops:
            src,grid=terrain(cx,cy);out=src.copy()
            n=len(src);X,Y=np.meshgrid(cx*256+np.arange(n)*grid,cy*256+np.arange(n)*grid);P=shapely.points(X.ravel(),Y.ravel())
            for seg,width,z0,z1 in ops:
                distance=shapely.distance(seg,P);along=shapely.line_locate_point(seg,P)
                # constant full correction within the actual lower carriageway, fade across shoulder and measured approach.
                lateral=np.clip((width/2+4-distance)/3,0,1)
                longitudinal=np.clip(np.minimum(along,seg.length-along)/4,0,1)
                weight=lateral*longitudinal
                target=z0+(z1-z0)*along/max(.001,seg.length)
                corrected=src.ravel()-np.maximum(0,src.ravel()-target)*weight
                out=np.minimum(out,corrected.reshape(src.shape))
            mask=src-out>.011
            if mask.any():
                d["terrain_cm"]=base64.b64encode(np.round(out*100).astype("<i2").tobytes()).decode();changed_terrain=True;cells+=int(mask.sum())
        if changed_terrain or not same:write(p,d);changed+=1
    # Remove explicitly lower/indoor pedestrian paths from the ground surface.
    # Rebuild only affected chunks using the exact world_streets generator, retaining actual street data and mapped plazas.
    from world_streets import generate
    wrong=[]
    for file,data in chunks.items():
        def keep(f):
            t=f.get("tags",{});hw=t.get("highway");layer=t.get("layer")
            return not (f.get("kind")=="road" and not active(t.get("bridge")) and not active(t.get("tunnel")) and
                        ((hw in PATHS and active(layer)) or t.get("indoor")=="yes" or str(layer).startswith("-")))
        filtered=[f for f in data["features"] if keep(f)]
        if len(filtered)!=len(data["features"]):
            data["streets"]=generate(data["id"],filtered);write(file,data);wrong.append(data["id"])
    record={"version":VERSION,"terrain_cells_corrected":cells,"detail_chunks_changed":changed,"crossings":proof,"width_corrections":widths,"skyways":skies,"pedestrian_overpasses":path_heights,"ground_surface_chunks":wrong,"unresolved":unresolved}
    marker.write_text(json.dumps(record,indent=2))
    return record

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("map",type=Path);a=p.parse_args();r=repair(a.map)
    print({k:len(v) if isinstance(v,list) else v for k,v in r.items()})
