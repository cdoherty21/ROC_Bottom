"""Bounded Mapillary evidence for appearance selection, never texture projection into game."""
import hashlib
import io
import json
import math
import os
from urllib.error import HTTPError
import world_store as store
import world_photo_cache as photos
import world_reconstruction as reconstruction
import world_development as development
from tools import asset_sources
from tools.roc_visual_features import describe, VERSION
from world_photo_migration import atomic_write

MAX_NEW = 12
MAX_CACHED = 128
MAX_BUILDINGS = 200


def acquire(scope, progress):
    """Use the existing cache and token, only within the selected native build.
    This does not acquire or rebuild the geographic snapshot.
    """
    boundary = {"chunks": scope["active"]["chunks"]}
    token = asset_sources.mapillary_token()
    if not token or os.environ.get("ROC_VISUAL_OFFLINE") == "1":
        return 0, []
    errors = []
    count = 0
    # Coordinate with the existing photo acquisition job, including manual operations.
    with photos.LOCK:
        if photos.STATE.get("state") == "running":
            return 0, ["Existing photo job running; using cached evidence only."]
        photos.STATE.update(state="running", kind="asset_matching", target="Unreal build",
                            total=MAX_NEW, done=0, downloaded=0, reused=0, bytes=0, errors=[])
    try:
        known = {}
        for cid in boundary["chunks"]:
            rows = photos.discovered(cid, include_legacy=True)
            if rows is not None:
                for row in rows:
                    if isinstance(row, dict):
                        key=str(row.get("id",""))
                        if photos.ID.fullmatch(key) and photos.inside(row,boundary):
                            known[key]=row
        # Discover at most two missing chunks per build, nearest spawn first.
        missing = [c for c in boundary["chunks"] if photos.discovered(c,include_legacy=False) is None]
        for cid in missing[:2]:
            if development.current().get("revision") != scope["revision"]:
                return count, ["Development area changed; photo acquisition stopped."]
            try:
                photos.discover_chunk(cid)
                for row in photos.discovered(cid,include_legacy=False) or []:
                    if isinstance(row,dict):
                        key=str(row.get("id",""))
                        if photos.ID.fullmatch(key) and photos.inside(row,boundary):
                            known[key]=row
            except HTTPError as exc:
                errors.append("Mapillary HTTP "+str(exc.code))
                if exc.code in (401,403,429):
                    return count,errors
            except Exception:
                errors.append("Mapillary discovery unavailable")
                break
        # Prefer catalog-linked views and reuse all valid existing bytes.
        try:
            catalog=photos.facades.catalog()
            if catalog.get("snapshot")==scope["snapshot"]:
                for b in catalog.get("buildings",{}).values():
                    if b.get("owner_chunk") not in boundary["chunks"]:
                        continue
                    for ref in b.get("references",[]):
                        key=str(ref.get("image_id",""))
                        if photos.ID.fullmatch(key):
                            known.setdefault(key,{})
        except Exception:
            pass
        ordered=sorted(known,key=lambda k:(str(known[k].get("captured_at","")),k),reverse=True)
        missing=[k for k in ordered if not photos.cached(k,boundary)]
        batch=photos.select_batch(ordered,missing,"visual-"+scope["revision"])[:MAX_NEW]
        for key in batch:
            if development.current().get("revision") != scope["revision"]:
                break
            try:
                n=photos.fetch_one(key,boundary,token)
                count+=bool(n)
                with photos.LOCK:
                    photos.STATE["done"]+=1
                    photos.STATE["downloaded"]+=bool(n)
                    photos.STATE["bytes"]+=n
                photos.advance_batch({"area_revision":"visual-"+scope["revision"]},key)
                progress("Mapillary visual references: "+str(count)+" new")
            except HTTPError as exc:
                errors.append("Mapillary HTTP "+str(exc.code))
                if exc.code in (401,403,429):
                    break
                photos.advance_batch({"area_revision":"visual-"+scope["revision"]},key)
            except Exception:
                errors.append("Mapillary image unavailable or storage/network limit reached")
                photos.advance_batch({"area_revision":"visual-"+scope["revision"]},key)
                break
    finally:
        with photos.LOCK:
            photos.STATE.update(state="needs_attention" if errors else "complete",
                                errors=[{"id":"","reason":e} for e in errors])
    return count,errors


def crop(source,wall,origin,height,meta):
    """Use projected lower facade pixels, even when a tall building does not fit.
    Reject uncertain camera calibration instead of treating an entire street image
    as a building. No image pixels are exported to Unreal.
    """
    import numpy as np
    from PIL import Image
    a,b=reconstruction.wall_enu(wall,origin,meta)
    with Image.open(source) as image:
        if image.width*image.height>24_000_000:
            raise ValueError("Oversized photo")
        w,h=image.size
        top=min(height,12)
        if top<2:
            raise ValueError("Short wall")
        points=[]
        for u,z in ((.12,top),(.88,top),(.88,.5),(.12,.5)):
            points.append([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,z-2])
        uv=reconstruction.project(points,meta,w,h)
        if not np.isfinite(uv).all() or (uv<1).any() or (uv[:,0]>=w-1).any() or (uv[:,1]>=h-1).any():
            raise ValueError("Projected crop outside photo")
        if min(np.linalg.norm(uv-np.roll(uv,1,axis=0),axis=1))<32:
            raise ValueError("Insufficient pixels")
        # Perspective quadrilateral, lower street-facing wall only.
        quad=tuple(float(x) for i in (0,3,2,1) for x in uv[i])
        image=image.convert("RGB").transform((192,192),Image.Transform.QUAD,quad,Image.Resampling.BILINEAR)
        return image


def enrich(matching, blender_data, scope, progress=lambda *_:None):
    result={"new_photos":0,"cached_photos":0,"buildings_with_evidence":0,"warnings":[]}
    if os.environ.get("ROC_ASSET_MATCH","1")=="0" or os.environ.get("ROC_VISUAL_MATCH","1")=="0":
        return result
    boundary={"chunks":scope["active"]["chunks"]}
    try:
        result["new_photos"],result["warnings"]=acquire(scope,progress)
    except Exception:
        result["warnings"].append("Photo collection unavailable; continuing with existing cache")
    saved=[]
    for path in sorted(photos.root().glob("*.json")):
        if not photos.ID.fullmatch(path.stem):
            continue
        meta=photos.cached(path.stem,boundary)
        if meta:
            saved.append(meta)
    saved.sort(key=lambda m:(str(m.get("captured_at","")),m["id"]),reverse=True)
    saved=saved[:MAX_CACHED]
    result["cached_photos"]=len(saved)
    if not saved:
        return result
    rows=[(c["id"],b) for c in blender_data["chunks"] for b in c["buildings"] if b.get("asset")]
    by_id={b["id"]:(cid,b) for cid,b in rows}
    segments=reconstruction.mapped_wall_segments(rows)
    cache=store.ROOT/"visual-match"/"facades"
    checkpoint=os.environ.get("ROC_OPENCLIP_CHECKPOINT","")
    model_stamp=""
    if checkpoint:
        from pathlib import Path
        p=Path(checkpoint)
        if p.is_file():
            model_stamp=str((p.stat().st_size,p.stat().st_mtime_ns,os.environ.get("ROC_OPENCLIP_ARCH","ViT-B-32")))
    count=0
    for record in sorted(matching["buildings"],key=lambda r:(not bool(by_id.get(r["id"])),r["id"])):
        if record.get("protected") or count>=MAX_BUILDINGS or record["id"] not in by_id:
            continue
        count+=1
        cid,b=by_id[record["id"]]
        size,x,y=map(int,cid.split(":"))
        origin=(x*size,y*size)
        ranked=[]
        for wi,wall in enumerate(b["walls"]):
            for meta in saved:
                score=reconstruction.rank(wall,origin,meta)
                if score>0:
                    ranked.append((score,wi,meta["id"],meta,wall))
        ranked.sort(key=lambda r:(-r[0],r[1],r[2]))
        evidence=[]
        used=set()
        for score,wi,key,meta,wall in ranked[:20]:
            if key in used:
                continue
            try:
                if reconstruction.blocked_view(wall,origin,meta,segments,(cid,b["id"],wi)):
                    continue
                fingerprint=hashlib.sha256(json.dumps([VERSION,model_stamp,meta["sha256"],meta.get("computed_rotation"),
                    meta.get("camera_parameters"),meta.get("computed_geometry"),meta.get("geometry"),origin,wall,b["base"],b["top"]],
                    sort_keys=True).encode()).hexdigest()
                path=cache/(fingerprint+".json")
                if path.is_file():
                    feature=json.loads(path.read_text(encoding="utf-8"))
                else:
                    feature=describe(crop(photos.paths(key)[0],wall,origin,b["top"]-b["base"],meta))
                    raw=json.dumps(feature).encode()
                    store.ensure_space(len(raw)+8192)
                    atomic_write(path,raw)
                evidence.append({"features":feature,"image_id":key,"wall":wi,
                                 "capture":meta.get("captured_at"),"source":meta["source"],
                                 "creator":meta["creator"],"license":meta["license"],
                                 "source_sha256":meta["sha256"],"score":round(score,4)})
                used.add(key)
                if len(evidence)>=3:
                    break
            except Exception:
                continue
        if evidence:
            record["visual_evidence"]=evidence
            result["buildings_with_evidence"]+=1
    return result
