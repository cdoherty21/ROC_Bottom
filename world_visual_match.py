"""Use existing Mapillary cache and wall projection for approximate asset selection."""
import hashlib
import json
from urllib.error import HTTPError
import world_store as store
import world_detail as detail
import world_development as development
import world_photo_cache as photos
import world_reconstruction as reconstruction
from tools import asset_sources
from tools import roc_visual_features as features
from world_photo_migration import atomic_write

MAX_NEW=12
MAX_DISCOVERY=4
MAX_PHOTOS=128
MAX_BUILDINGS=100


def same_scope(scope):
    return store.active()==scope["snapshot"] and development.current().get("revision")==scope["revision"]


def acquire(scope, rows, progress):
    spawn=store.project(*detail.SPAWN)
    report={"cached":0,"downloaded":0,"errors":[]}
    known={}
    def add(cid):
        for item in photos.discovered(cid) or []:
            if isinstance(item,dict) and photos.ID.fullmatch(str(item.get("id",""))) and photos.inside(item,spawn):
                known[str(item["id"])]=item
    for cid in scope["active"]["chunks"]:
        add(cid)
    for _,b in rows:
        for ref in b["asset"].get("references",[]):
            key=str(ref.get("image_id",""))
            if photos.ID.fullmatch(key):
                known.setdefault(key,{})
    saved={}
    for path in sorted(photos.root().glob("*.json")):
        if photos.ID.fullmatch(path.stem):
            meta=photos.cached(path.stem,spawn)
            if meta:
                saved[path.stem]=meta
    report["cached"]=len(saved)
    if not asset_sources.token_configured():
        return saved,report
    if not same_scope(scope):
        return saved,report
    with photos.LOCK:
        if photos.STATE.get("state")=="running":
            report["errors"].append("Another photo job is running; using cache.")
            return saved,report
        photos.STATE.clear()
        photos.STATE.update(state="running",kind="download",target="Liberty Pole visual matching",
                            total=MAX_NEW,done=0,downloaded=0,reused=len(saved),bytes=0,errors=[])
    try:
        token=asset_sources.mapillary_token()
        if len(saved)<MAX_NEW:
            n=0
            for cid in scope["active"]["chunks"]:
                if n>=MAX_DISCOVERY or not same_scope(scope):
                    break
                if photos.discovered(cid,include_legacy=False) is None:
                    progress("Discovering Mapillary references")
                    photos.discover_chunk(cid)
                    n+=1
                add(cid)
        def stamp(key):
            try:
                return float(known[key].get("captured_at") or 0)
            except (ValueError,TypeError):
                return 0
        for key in sorted(set(known)-set(saved),key=lambda k:(-stamp(k),k))[:MAX_NEW]:
            if not same_scope(scope):
                break
            progress("Caching Mapillary references")
            try:
                n=photos.fetch_one(key,spawn,token)
                meta=photos.cached(key,spawn)
                if meta:
                    saved[key]=meta
                report["downloaded"]+=bool(n)
                with photos.LOCK:
                    photos.STATE["done"]+=1
                    photos.STATE["downloaded"]+=bool(n)
                    photos.STATE["bytes"]+=n
            except HTTPError as exc:
                report["errors"].append("Mapillary HTTP "+str(exc.code))
                if exc.code in (401,403,429,503):
                    break
            except ValueError:
                report["errors"].append("Reference unavailable or outside scope.")
            except OSError:
                report["errors"].append("Network or disk unavailable.")
                break
    except HTTPError as exc:
        report["errors"].append("Mapillary HTTP "+str(exc.code))
    except Exception:
        report["errors"].append("Reference acquisition unavailable; reused cache.")
    finally:
        with photos.LOCK:
            photos.STATE["errors"]=[{"id":"","reason":e} for e in report["errors"]]
            photos.STATE["total"]=photos.STATE["done"]
            photos.STATE["state"]="needs_attention" if report["errors"] else "complete"
    return saved,report


def descriptor(b,wall,origin,meta):
    height=min(12.,b["top"]-b["base"])
    if height<2:
        return None
    key=hashlib.sha256(json.dumps([features.fingerprint(),meta["sha256"],
        meta.get("computed_rotation"),meta.get("camera_parameters"),meta.get("computed_geometry"),
        meta.get("geometry"),meta.get("exif_orientation"),wall,origin,height],sort_keys=True).encode()).hexdigest()
    p=store.ROOT/"visual-matching"/"references"/(key+".json")
    try:
        row=json.loads(p.read_text(encoding="utf-8"))
        if row.get("key")==key and row.get("descriptor"):
            return row["descriptor"]
    except (OSError,ValueError,TypeError):
        pass
    image,_=photos.paths(meta["id"])
    raw,_=reconstruction.rectify(image,wall,origin,height,meta)
    reconstruction.quality(raw)
    desc=features.describe(raw)
    store.ensure_space(32768)
    atomic_write(p,json.dumps({"key":key,"descriptor":desc}).encode())
    return desc


def attach(scope,data,manifest,progress=lambda *_:None):
    report={"guided":0,"errors":[]}
    if scope["active"].get("mode")!="spawn":
        return report
    rows=[(ch["id"],b) for ch in data["chunks"] for b in ch["buildings"] if b.get("asset")]
    try:
        saved,stats=acquire(scope,rows,progress)
        report.update(stats)
        if not saved:
            return report
        def stamp(m):
            try:
                return float(m.get("captured_at") or 0)
            except (ValueError,TypeError):
                return 0
        candidates=sorted(saved.values(),key=lambda m:(-stamp(m),m["id"]))[:MAX_PHOTOS]
        segments=reconstruction.mapped_wall_segments(rows)
        lookup={r["id"]:r for r in manifest["buildings"]}
        spawn=store.project(*detail.SPAWN)
        def distance(row):
            cid,b=row
            size,x,y=map(int,cid.split(":"))
            if not b["walls"]:
                return float("inf")
            w=b["walls"][0]
            return (x*size+w[0]-spawn[0])**2+(y*size+w[1]-spawn[1])**2
        for cid,b in sorted(rows,key=distance)[:MAX_BUILDINGS]:
            if not same_scope(scope):
                break
            record=lookup.get(b["id"])
            if not record or record.get("protected"):
                continue
            size,x,y=map(int,cid.split(":"))
            origin=(x*size,y*size)
            ranked=[]
            for wi,wall in sorted(enumerate(b["walls"]),key=lambda t:-((t[1][2]-t[1][0])**2+(t[1][3]-t[1][1])**2))[:6]:
                for meta in candidates:
                    score=reconstruction.rank(wall,origin,meta)
                    if score>0:
                        ranked.append((score,wi,meta))
            visual=[]
            used=set()
            for score,wi,meta in sorted(ranked,key=lambda r:(-r[0],r[1],r[2]["id"]))[:8]:
                if wi in used:
                    continue
                try:
                    wall=b["walls"][wi]
                    if reconstruction.blocked_view(wall,origin,meta,segments,(cid,b["id"],wi)):
                        continue
                    desc=descriptor(b,wall,origin,meta)
                    if not desc:
                        continue
                    visual.append({"wall":wi,"descriptor":desc,"image_id":meta["id"],"source":meta.get("source"),
                                   "creator":meta.get("creator"),"license":meta.get("license"),
                                   "captured_at":meta.get("captured_at"),"sha256":meta.get("sha256")})
                    used.add(wi)
                    if len(visual)>=2:
                        break
                except (ValueError,TypeError,KeyError,OSError,IndexError):
                    continue
            if visual:
                record["visual_references"]=visual
                report["guided"]+=1
                progress("Analyzing Mapillary building appearance")
    except Exception:
        report["errors"].append("Visual analysis unavailable; using existing matching.")
    return report
