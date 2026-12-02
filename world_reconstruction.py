"""Draft facade textures from real local imagery; never activate them automatically.

Camera model: MapillaryJS/OpenSfM perspective [focal,k1,k2], world-to-camera
angle-axis in local east/north/up. Vertical alignment is deliberately a
proposal (camera height assumed 2m above wall base, not a surveyed altitude).
https://mapillary.github.io/mapillary-js/docs/extension/procedural-data-provider/
"""
import base64
import hashlib
import io
import json
import math
import re
import threading
from urllib.error import HTTPError, URLError

import world_store as store
import world_development as development
import world_photo_cache as photos
import world_facades as facades
from tools import asset_sources
from world_photo_migration import atomic_write, digest_file

LOCK = threading.RLock()
STATE = {"state": "idle"}
DRAFT_ID = re.compile(r"[0-9a-f]{64}")
MAX_DRAFTS = 40
MAX_WALLS = 1200
MAX_IMAGES = 128
MAX_ALTERNATIVES = 12
REASONS = {"alternative", "blur", "alignment", "color", "obstruction", "details", "wrong_building", "other"}


def folder():
    return store.ROOT / "development" / "facade-drafts"


def record_path(key):
    if not isinstance(key,str) or not DRAFT_ID.fullmatch(key):
        raise ValueError("Invalid draft ID")
    return folder() / (key + ".json")


def image_path(key):
    return record_path(key).with_suffix(".jpg")


def status():
    with LOCK:
        return dict(STATE, warnings=list(STATE.get("warnings", [])))


def note(message):
    with LOCK:
        if len(STATE["warnings"]) < 40:
            STATE["warnings"].append(str(message)[:400])


def stage(name, done=0, total=0):
    with LOCK:
        STATE.update(stage=name, done=done, total=total)


def require_scope(p):
    if development.current().get("revision") != p["area_revision"]:
        raise ValueError("Development area or snapshot changed; stopped safely.")


def geometry(p):
    root = store.ROOT / "exports" / "downtown"
    meta = root / "ue5" / "manifest.json"
    source = root / "blender" / "input.json"
    if not meta.is_file() or not source.is_file():
        raise ValueError("No saved downtown wall geometry. Prepare downtown building assets first.")
    if json.loads(meta.read_text(encoding="utf-8")).get("snapshot") != p["snapshot"]:
        raise ValueError("Downtown geometry belongs to another snapshot.")
    data = json.loads(source.read_text(encoding="utf-8"))
    available={c["id"] for c in data["chunks"]}
    missing=set(p["chunks"])-available
    if missing:
        raise ValueError(f"{len(missing)} selected chunks lack matching geometry. Prepare their assets before developing this area.")
    rows = []
    for chunk in data["chunks"]:
        if chunk["id"] not in p["chunks"]:
            continue
        for b in chunk["buildings"]:
            if not b.get("asset"):
                continue
            rows.append((chunk["id"], b))
    if not rows:
        raise ValueError("No building wall geometry for selected chunks. Reconstruction outside the prepared downtown area is not available yet.")
    return rows


def camera_xy(meta):
    g = meta.get("computed_geometry") or meta.get("geometry") or {}
    lon,lat = g["coordinates"][:2]
    return store.project(float(lon),float(lat))


def rank(wall, origin, meta):
    """Heuristic, not proof of visibility. Outward normal assumes CCW exterior."""
    ax,ay,bx,by = wall[:4]
    ax+=origin[0];bx+=origin[0];ay+=origin[1];by+=origin[1]
    dx,dy=bx-ax,by-ay
    length=math.hypot(dx,dy)
    try:
        x,y=camera_xy(meta)
        vx,vy=x-(ax+bx)/2,y-(ay+by)/2
        distance=math.hypot(vx,vy)
        heading=float(meta.get("computed_compass_angle",meta.get("compass_angle")))
        bearing=math.degrees(math.atan2(-vx,-vy))%360
        error=abs((bearing-heading+180)%360-180)
        facing=(vx*dy-vy*dx)/(length*distance)
    except (ValueError,TypeError,KeyError,IndexError,ZeroDivisionError):
        return 0
    if not (length>=1 and 3<distance<=80 and facing>.45 and error<40):
        return 0
    return facing*(1-error/60)/(1+distance/35)


def camera_rotation(vector):
    import numpy as np
    r=np.asarray(vector,dtype=float)
    if r.shape!=(3,) or not np.isfinite(r).all():
        raise ValueError("Invalid camera rotation")
    a=float(np.linalg.norm(r))
    if a<1e-10:
        return np.eye(3)
    x,y,z=r/a
    k=np.array([[0,-z,y],[z,0,-x],[-y,x,0]])
    return np.eye(3)+math.sin(a)*k+(1-math.cos(a))*(k@k)


def wall_enu(wall,origin,meta):
    """Convert horizontal grid coordinates to true local ENU via geodesic."""
    from pyproj import Geod
    g=meta.get("computed_geometry") or meta.get("geometry")
    lon,lat=map(float,g["coordinates"][:2])
    t,o=store.projection()
    geod=Geod(ellps="WGS84")
    points=[]
    for x,y in ((wall[0],wall[1]),(wall[2],wall[3])):
        a,b=t.transform(o[0]+origin[0]+x,o[1]+origin[1]+y,direction="INVERSE")
        az,_,distance=geod.inv(lon,lat,a,b)
        points.append((distance*math.sin(math.radians(az)),distance*math.cos(math.radians(az))))
    return points


def project(points,meta,width,height):
    import numpy as np
    if meta.get("camera_type")!="perspective" or meta.get("exif_orientation")!=1:
        raise ValueError("Only calibrated upright perspective imagery is supported")
    f,k1,k2=map(float,meta["camera_parameters"])
    if not (0.1<=f<=4 and abs(k1)<=2 and abs(k2)<=2):
        raise ValueError("Unsupported camera intrinsics")
    r=camera_rotation(meta["computed_rotation"])
    cam=np.asarray(points,dtype=float)@r.T
    if not np.isfinite(cam).all() or (cam[...,2]<=0.25).any():
        raise ValueError("Wall is behind or too close to camera")
    xy=cam[...,:2]/cam[...,2,None]
    radius=(xy**2).sum(axis=-1)
    factor=1+k1*radius+k2*radius**2
    if (factor<=0).any():
        raise ValueError("Invalid radial distortion")
    return xy*factor[...,None]*f*max(width,height)+np.array([(width-1)/2,(height-1)/2])


def rectify(source,wall,origin,height,meta):
    """Sample actual image pixels onto the entire wall; no synthesized pixels."""
    import numpy as np
    from PIL import Image
    if not 1<=height<=150:
        raise ValueError("Unsupported wall height")
    a,b=wall_enu(wall,origin,meta)
    length=math.hypot(b[0]-a[0],b[1]-a[1])
    if length<1:
        raise ValueError("Wall too short")
    # The right-hand exterior normal of a CCW wall faces the camera. From
    # outside, the second endpoint is on the viewer's right for this basis.
    # UV direction is checked against the existing wall plane's +X direction.
    with Image.open(source) as img:
        if img.width*img.height>24_000_000:
            raise ValueError("Image too large")
        pixels=np.asarray(img.convert("RGB"))
    h,w=pixels.shape[:2]
    # Existing facade plane uses A at u=0, B at u=1, top at v=1.
    corners=np.array([[a[0],a[1],height-2],[b[0],b[1],height-2],[b[0],b[1],-2],[a[0],a[1],-2]])
    uv=project(corners,meta,w,h)
    if (uv<2).any() or (uv[:,0]>w-3).any() or (uv[:,1]>h-3).any():
        raise ValueError("Entire wall does not fit in the source image")
    edges=np.linalg.norm(uv-np.roll(uv,1,axis=0),axis=1)
    if min(edges)<48:
        raise ValueError("Too few source pixels across wall")
    # Cap texture resolution, and never upscale beyond the smallest opposite
    # projected side. Radial distortion is applied for each output pixel.
    # With the rolled corner order, edges 0/2 are vertical and 1/3 horizontal.
    density=min(48, min(edges[1],edges[3])/length, min(edges[0],edges[2])/height,1024/max(length,height))
    tw,th=int(length*density),int(height*density)
    if min(tw,th)<32:
        raise ValueError("Insufficient wall pixel density")
    u,v=np.meshgrid(np.linspace(0,1,tw),np.linspace(0,1,th))
    pts=np.stack([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,height*(1-v)-2],axis=-1)
    uv=project(pts,meta,w,h)
    x,y=uv[...,0],uv[...,1]
    if (x<0).any() or (x>=w-1).any() or (y<0).any() or (y>=h-1).any():
        raise ValueError("Distorted wall leaves the image")
    ix,iy=np.floor(x).astype(int),np.floor(y).astype(int)
    dx,dy=(x-ix)[...,None],(y-iy)[...,None]
    rgb=(pixels[iy,ix]*(1-dx)*(1-dy)+pixels[iy,ix+1]*dx*(1-dy)+pixels[iy+1,ix]*(1-dx)*dy+pixels[iy+1,ix+1]*dx*dy)
    result=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    out=io.BytesIO()
    result.save(out,format="JPEG",quality=90,optimize=True)
    return out.getvalue(), [tw,th]


def key_for(p,cid,b,wi,meta):
    return hashlib.sha256(store.encode([1,p["snapshot"],cid,b["id"],wi,b["walls"][wi],b["base"],b["top"],meta["id"],meta["sha256"]])).hexdigest()


def drafts(p=None):
    p=p or photos.plan()
    out=[]
    for file in folder().glob("*.json"):
        try:
            d=json.loads(file.read_text(encoding="utf-8"))
            if d["snapshot"]==p["snapshot"] and d["chunk"] in p["chunks"] and image_path(d["key"]).is_file():
                out.append(d)
        except (OSError,ValueError,KeyError,TypeError):
            continue
    return sorted(out,key=lambda d:(d["building"],d["wall"],-d["score"]))


def wall_key(d):
    return (d["chunk"],d["building"],d["wall"])


def rejected_sources(records, target):
    return {d["image_id"] for d in records if wall_key(d)==target and d["status"]=="rejected"}


def quality(raw):
    """Conservative pixel checks, not a visual accuracy or occlusion classifier."""
    import numpy as np
    from PIL import Image
    with Image.open(io.BytesIO(raw)) as img:
        gray=np.asarray(img.convert("L"),dtype=float)
    if min(gray.shape)<32:
        raise ValueError("Texture is too small")
    p05,p95=np.percentile(gray,[5,95])
    clipped=float(((gray<=5)|(gray>=250)).mean())
    gradient=float((np.abs(np.diff(gray,axis=0)).mean()+np.abs(np.diff(gray,axis=1)).mean())/2)
    contrast=float(p95-p05)
    if clipped>.94 or (contrast<5 and gradient<.6):
        raise ValueError("Texture is nearly blank or severely clipped")
    return {"contrast":round(contrast,2),"edge_strength":round(gradient,2),"clipped_fraction":round(clipped,3),
            "warning":"Low edge strength; inspect blur" if gradient<1.2 else ""}


def feedback(key,reason,comment,mode):
    if reason not in REASONS or mode not in ("regenerate","improve") or not isinstance(comment,str) or len(comment)>500:
        raise ValueError("Invalid feedback")
    with LOCK:
        if STATE["state"]=="running":
            raise ValueError("Wait for the current pass")
        d=json.loads(record_path(key).read_text(encoding="utf-8"))
        current=development.current()
        area=current.get("active")
        if not area or d["snapshot"]!=current["snapshot"] or d["chunk"] not in area["chunks"]:
            raise ValueError("Draft is outside the active area or snapshot")
        if d["status"]=="user-reviewed wall photo":
            raise ValueError("Approved textures are protected; use manual facade review for replacements")
        if d["status"]!="rejected":
            d.update(status="rejected",feedback={"reason":reason,"comment":comment.strip(),"mode":mode})
            atomic_write(record_path(key),json.dumps(d,indent=1).encode())
        return d


def mapped_wall_segments(rows):
    """Spatial index of mapped walls for geometric occlusion rejection."""
    from shapely.geometry import LineString
    from shapely.strtree import STRtree
    keys, lines = [], []
    for cid,b in rows:
        size,x,y = map(int,cid.split(":"))
        for i,w in enumerate(b["walls"]):
            a=(w[0]+x*size,w[1]+y*size); z=(w[2]+x*size,w[3]+y*size)
            if a!=z:
                keys.append((cid,b["id"],i));lines.append(LineString([a,z]))
    return keys,lines,STRtree(lines)


def blocked_view(wall,origin,meta,segments,target):
    """Reject rays crossing another mapped wall; cannot detect trees/cars or unknown objects."""
    from shapely.geometry import LineString
    keys,lines,tree=segments
    x,y=camera_xy(meta)
    for u in (.12,.5,.88):
        ax=origin[0]+wall[0]+(wall[2]-wall[0])*u
        ay=origin[1]+wall[1]+(wall[3]-wall[1])*u
        # Stop just before target; avoid touching the target/shared corner.
        ray=LineString([(x,y),(x+(ax-x)*.985,y+(ay-y)*.985)])
        for i in tree.query(ray,predicate="intersects"):
            if keys[int(i)]!=target and ray.crosses(lines[int(i)]):
                return True
    return False


def source_window(p):
    keys=p.get("saved_ids",[])
    if not keys:
        return []
    if p.get("retry_target"):
        # A single wall can rank all saved candidates without loading image pixels.
        return keys
    path=folder().parent / "cursors" / (p["area_revision"]+"-photos.json")
    try:
        offset=int(json.loads(path.read_text(encoding="utf-8"))["next"])%len(keys)
    except (OSError,ValueError,KeyError,TypeError):
        offset=0
    return (keys[offset:]+keys[:offset])[:MAX_IMAGES]


def advance_sources(p):
    keys=p.get("saved_ids",[])
    if not keys or p.get("retry_target"):
        return
    chosen=source_window(p)
    offset=(keys.index(chosen[0])+len(chosen))%len(keys)
    path=folder().parent / "cursors" / (p["area_revision"]+"-photos.json")
    atomic_write(path,json.dumps({"next":offset}).encode())


def prepare(p, rows):
    d, scope = photos.scope()
    if d["revision"] != p["area_revision"]:
        raise ValueError("Area changed.")
    saved=[]
    for key in source_window(p):
        meta=photos.cached(key,scope)
        if meta:
            saved.append(meta)
    if not saved:
        note("No valid cached source photographs. Collect images before preparing textures.")
    approved=facades.index()
    records=drafts(p)
    actual={(cid,b["id"],wi):(w,b["base"],b["top"]) for cid,b in rows for wi,w in enumerate(b["walls"])}
    records=[d for d in records if actual.get(wall_key(d))==(d.get("wall_geometry"),d.get("base"),d.get("top"))]
    existing={wall_key(d) for d in records if d["status"]!="rejected"}
    segments = mapped_wall_segments(rows)
    walls=[(cid,b,wi,w) for cid,b in rows for wi,w in enumerate(b["walls"])]
    walls.sort(key=lambda item:(item[0],item[1]["id"],item[2]))
    if p.get("retry_target"):
        walls=[item for item in walls if [item[0],item[1]["id"],item[2]]==p["retry_target"]]
        if not walls:
            raise ValueError("The selected wall no longer matches the saved geometry.")
    total=len(walls)
    cursor_path=folder().parent / "cursors" / (p["area_revision"]+".json")
    cursor=0
    if not p.get("retry_target") and total:
        try:
            cursor=int(json.loads(cursor_path.read_text(encoding="utf-8"))["next"])%total
        except (OSError,ValueError,KeyError,TypeError):
            pass
    stage("Ranking photos and rectifying walls",0,min(MAX_WALLS,total))
    done=created=uncovered=visited=0
    for offset in range(total):
        if done>=MAX_WALLS or created>=MAX_DRAFTS:
            break
        require_scope(p)
        cid,b,wi,wall=walls[(cursor+offset)%total]
        visited+=1
        size,cx,cy=map(int,cid.split(":"))
        origin=(cx*size,cy*size)
        key=facades.wall_key(p["snapshot"],cid,b,wi,approved)
        target=(cid,b["id"],wi)
        if key in approved or facades.image_path(key).exists() or target in existing:
            continue
        done+=1
        rejected=rejected_sources(records,target)
        ranked=sorted(((rank(wall,origin,m),m["id"],m) for m in saved if m["id"] not in rejected),key=lambda t:(-t[0],t[1]))
        made=False
        for score,_,meta in ranked[:MAX_ALTERNATIVES]:
            if score<=0:
                break
            try:
                if blocked_view(wall,origin,meta,segments,(cid,b["id"],wi)):
                    continue
                raw,dimensions=rectify(photos.paths(meta["id"])[0],wall,origin,b["top"]-b["base"],meta)
                metrics=quality(raw)
            except (ValueError,TypeError,KeyError,IndexError,OSError,ArithmeticError):
                continue
            draft=key_for(p,cid,b,wi,meta)
            store.ensure_space(len(raw)+8192)
            rec={"key":draft,"snapshot":p["snapshot"],"chunk":cid,"building":b["id"],
                 "name":b.get("asset",{}).get("name") or b["id"],"wall":wi,
                 "wall_geometry":wall,"base":b["base"],"top":b["top"],"score":round(score,4),
                 "image_id":meta["id"],"source":meta["source"],"creator":meta["creator"],"license":meta["license"],
                 "captured_at":meta.get("captured_at"),"source_sha256":meta["sha256"],
                 "sha256":hashlib.sha256(raw).hexdigest(),"dimensions":dimensions,"quality":metrics,
                 "status":"draft — unverified camera height, alignment and non-mapped occlusions",
                 "method":"perspective/radial projection with mapped-wall occlusion check; camera height assumed 2m above wall base"}
            atomic_write(image_path(draft),raw)
            atomic_write(record_path(draft),json.dumps(rec,indent=1).encode())
            existing.add(target);created+=1;made=True
            break
        if not made:
            uncovered+=1
            if p.get("retry_target"):
                note("No usable alternative among cached photographs. Collect missing images or provide a better source; rejected draft preserved.")
        stage("Ranking photos and rectifying walls",done,min(MAX_WALLS,total))
    if total and not p.get("retry_target"):
        atomic_write(cursor_path,json.dumps({"next":(cursor+visited)%total}).encode())
    with LOCK:
        STATE.update(created=created, unproposed=uncovered, walls_checked=done, total_walls=total)
    if uncovered:
        note("Some walls had no usable full-wall projection; use manual facade review or collect better views.")
    if visited<total:
        note("Bounded pass saved its position. Next pass will continue through the remaining walls.")


def work(p):
    try:
        require_scope(p)
        rows=geometry(p)
        stage("Checking saved photo coverage")
        # Only the previewed batch is fetched. Never silently expand to another chunk.
        d,scope=photos.scope()
        token=asset_sources.mapillary_token()
        if p.get("undiscovered_chunks") and p["mode"] == "spawn":
            if not token:
                raise ValueError("Save a Mapillary token before searching for Liberty Pole photographs.")
            chunks = p["undiscovered_chunks"]
            stage("Finding Liberty Pole photographs", 0, len(chunks))
            for i, cid in enumerate(chunks, 1):
                require_scope(p)
                try:
                    photos.discover_chunk(cid)
                except HTTPError as exc:
                    raise ValueError("Mapillary reference search failed: HTTP " + str(exc.code)) from None
                except (OSError, ValueError, TypeError):
                    raise ValueError("Mapillary reference search failed; check access or network.") from None
                stage("Finding Liberty Pole photographs", i, len(chunks))
            revision = p["area_revision"]
            p = photos.plan()
            if p["area_revision"] != revision:
                raise ValueError("Development area changed; stopped safely.")
            require_scope(p)
        if not p["batch"] and not p["saved_ids"]:
            raise ValueError("No in-scope Mapillary photos found. Check imagery coverage or add local reference photos.")
        if p["batch"] and not token:
            raise ValueError("Save a Mapillary token before collecting missing source images.")
        stage("Collecting missing images",0,len(p["batch"]))
        for i,key in enumerate(p["batch"],1):
            require_scope(p)
            try:
                n=photos.fetch_one(key,scope,token)
                with LOCK:
                    STATE["downloaded"]+=bool(n)
                    STATE["bytes"]+=n
            except HTTPError as e:
                note("Mapillary image "+key+": HTTP "+str(e.code))
                if e.code in (401,403,429):
                    break
            except (ValueError,OSError,URLError) as e:
                note("Image "+key+" unavailable or storage/coverage rejected.")
                if (isinstance(e,ValueError) and "budget" in str(e).lower()) or (isinstance(e,OSError) and not isinstance(e,URLError)):
                    break
            photos.advance_batch(p,key)
            stage("Collecting missing images",i,len(p["batch"]))
        original_revision=p["area_revision"]
        p=photos.plan()
        if p["area_revision"]!=original_revision:
            raise ValueError("Development area changed; stopped safely.")
        require_scope(p)
        keys=source_window(p)
        stage("Checking camera calibration",0,len(keys))
        for i,key in enumerate(keys,1):
            require_scope(p)
            if token:
                try:
                    photos.enrich(key,scope,token)
                except HTTPError as e:
                    note("Camera metadata unavailable: HTTP "+str(e.code))
                    if e.code in (401,403,429):
                        break
                except (ValueError,OSError,URLError):
                    note("Calibration metadata unavailable for "+key)
            stage("Checking camera calibration",i,len(keys))
        require_scope(p)
        prepare(p,rows)
        advance_sources(p)
        with LOCK:
            STATE["state"]="review_required" if STATE["created"] else "needs_attention"
    except Exception as e:
        note(str(e) if isinstance(e,ValueError) else "Reconstruction preparation stopped: "+type(e).__name__)
        with LOCK:
            STATE["state"]="needs_attention"


def start(plan_id):
    with LOCK:
        if STATE["state"]=="running":
            raise ValueError("Development pass already running")
        p=photos.plan()
        if p["plan_id"]!=plan_id:
            raise ValueError("Check coverage again; the plan changed")
        if p.get("undiscovered_chunks") and p["mode"] != "spawn":
            raise ValueError("Find references in the new chunks first.")
        STATE.clear()
        STATE.update(state="running",target=p["target"],stage="Starting",done=0,total=0,created=0,
                     downloaded=0,bytes=0,warnings=[])
    threading.Thread(target=work,args=(p,),daemon=True,name="roc-develop").start()
    return status()


def approve(key,confirmed):
    if confirmed is not True:
        raise ValueError("Explicit visual review and permission confirmation required")
    with LOCK:
        if STATE["state"]=="running":
            raise ValueError("Wait for development pass to finish")
        p=photos.plan()
        d=json.loads(record_path(key).read_text(encoding="utf-8"))
        if d["status"]=="rejected":
            raise ValueError("Rejected drafts cannot be approved; generate a replacement first.")
        if d["snapshot"]!=p["snapshot"] or d["chunk"] not in p["chunks"]:
            raise ValueError("Draft is outside the active area or snapshot")
        b=next((b for cid,b in geometry(p) if cid==d["chunk"] and b["id"]==d["building"]),None)
        wi=d["wall"]
        if not b or not 0<=wi<len(b["walls"]) or b["walls"][wi]!=d["wall_geometry"] or b["base"]!=d["base"] or b["top"]!=d["top"]:
            raise ValueError("Geometry changed. Prepare a new draft.")
        approved=facades.index()
        wall_id=facades.wall_key(p["snapshot"],d["chunk"],b,wi,approved)
        if wall_id in approved or facades.image_path(wall_id).exists():
            raise ValueError("A reviewed texture already exists. It will not be overwritten.")
        source=photos.cached(d["image_id"],None)
        if not source or source["sha256"]!=d["source_sha256"] or digest_file(image_path(key))!=d["sha256"]:
            raise ValueError("Source or draft integrity check failed")
        credit=f'{d["creator"]} / Mapillary, {d["license"]}, {d["source"]}; perspective rectification, capture {d.get("captured_at")}'
        result=facades.save(p["snapshot"],d["chunk"],b,wi,base64.b64encode(image_path(key).read_bytes()).decode(),credit)
        d["status"]="user-reviewed wall photo";atomic_write(record_path(key),json.dumps(d,indent=1).encode())
        return result


def retry(key,reason,comment,mode):
    """One wall, saved photos only; never launches a new area-wide download."""
    with LOCK:
        if STATE["state"]=="running":
            raise ValueError("Wait for the current pass")
        p=photos.plan()
        d=feedback(key,reason,comment,mode)
        p["retry_target"]=list(wall_key(d))
        p["batch"]=[]
        STATE.clear()
        STATE.update(state="running",target=p["target"],stage="Trying alternative saved photographs",done=0,total=1,
                     created=0,downloaded=0,bytes=0,warnings=[])
    def run():
        try:
            require_scope(p)
            rows=geometry(p)
            prepare(p,rows)
            with LOCK:
                STATE["state"]="review_required" if STATE["created"] else "needs_attention"
        except Exception as e:
            note(str(e) if isinstance(e,ValueError) else "Alternative preparation failed: "+type(e).__name__)
            with LOCK:
                STATE["state"]="needs_attention"
    threading.Thread(target=run,daemon=True,name="roc-retry-wall").start()
    return status()


def coverage():
    """Derived from persistent wall assets and drafts; never call a download completion developed."""
    current=development.current()
    area=current.get("active")
    if not area:
        return {"status":"unavailable","detail":"No active area"}
    p={"snapshot":current["snapshot"],"chunks":area["chunks"]}
    try:
        rows=geometry(p)
    except (ValueError,OSError,KeyError,TypeError):
        return {"status":"unavailable","detail":"Matching building geometry is unavailable"}
    records=drafts(p)
    approved=facades.index()
    valid=set()
    for cid,b in rows:
        for wi,w in enumerate(b["walls"]):
            k=facades.wall_key(p["snapshot"],cid,b,wi,approved)
            a=approved.get(k,{})
            f=facades.image_path(k)
            if facades.matches(a,p["snapshot"],cid,b,wi) and f and f.is_file():
                valid.add((cid,b["id"],wi))
    actual={(cid,b["id"],wi):(w,b["base"],b["top"]) for cid,b in rows for wi,w in enumerate(b["walls"])}
    current_records=[d for d in records if actual.get(wall_key(d))==(d.get("wall_geometry"),d.get("base"),d.get("top"))]
    pending={wall_key(d) for d in current_records if d["status"] not in ("rejected","user-reviewed wall photo")}-valid
    rejected={wall_key(d) for d in current_records if d["status"]=="rejected"}-valid-pending
    total=len(actual)
    state="reviewed_facades" if total and len(valid)==total else "needs_review" if pending else "partially_developed" if valid or rejected else "not_developed"
    return {"status":state,"total":total,"approved":len(valid),"pending":len(pending),"rejected":len(rejected),
            "remaining":max(0,total-len(valid)-len(pending)),"detail":"Mapped facade coverage only; not a photorealism or entire-area completion certificate."}

