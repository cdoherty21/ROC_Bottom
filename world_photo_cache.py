"""Bounded Liberty Pole reference image acquisition. Local cache, not reconstructed facades."""
import hashlib
import json
import math
import re
import shutil
import threading
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

import world_store as store
import world_detail as detail
import world_facades as facades
import world_development as development
from tools import asset_sources
from world_photo_migration import atomic_write, digest_file

RADIUS = 160
LIMIT = 64
MAX_BYTES = 8 * 1024 * 1024
ID = re.compile(r"[0-9]{1,40}")
LOCK = threading.Lock()
STATE = {"state": "idle"}


def root():
    return store.ROOT / "photographic-cache" / "mapillary"


def paths(key):
    if not isinstance(key, str) or not ID.fullmatch(key):
        raise ValueError("Invalid image ID")
    return root() / (key + ".jpg"), root() / (key + ".json")


def inside(meta, spawn):
    geometry = meta.get("computed_geometry") or meta.get("geometry") or {}
    try:
        lon, lat = geometry["coordinates"][:2]
        lon, lat = float(lon), float(lat)
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            return False
        x, y = store.project(lon, lat)
        if not math.isfinite(x) or not math.isfinite(y):
            return False
        if isinstance(spawn, dict):
            return store.chunk_id(x, y) in spawn["chunks"]
        return abs(x-spawn[0]) <= RADIUS and abs(y-spawn[1]) <= RADIUS
    except (KeyError, TypeError, ValueError, IndexError):
        return False


def cached(key, spawn, verify=True):
    image, sidecar = paths(key)
    try:
        if image.is_symlink() or sidecar.is_symlink():
            return None
        meta = json.loads(sidecar.read_text(encoding="utf-8"))
        size = image.stat().st_size
        if (meta.get("id") != key or not meta.get("creator") or not meta.get("license")
                or size != meta.get("bytes") or not 5 <= size <= MAX_BYTES
                or (spawn is not None and not inside(meta, spawn))):
            return None
        if verify and digest_file(image) != meta.get("sha256"):
            return None
        return meta
    except (OSError, ValueError, TypeError, AttributeError):
        return None


def scope():
    d = development.current()
    area = d.get("active")
    if not area:
        raise ValueError("Select an available development area first.")
    if area["mode"] == "spawn":
        return d, store.project(*detail.SPAWN)
    return d, {"chunks": area["chunks"]}


def discovery_path(cid):
    if not development.CHUNK.fullmatch(cid):
        raise ValueError("Invalid chunk")
    return root() / "discovery" / (cid.replace(":", "_") + ".json")


def discovered(cid, include_legacy=True):
    paths = [discovery_path(cid)]
    if include_legacy:
        paths.append(store.ROOT / "building-assets" / "downtown" / "references" / (cid.replace(":", "_") + ".json"))
    for p in paths:
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except (OSError, ValueError):
            pass
    return None


def batch_cursor(revision):
    return root() / "batch-cursors" / (hashlib.sha256(revision.encode()).hexdigest() + ".json")


def select_batch(ordered, missing, revision):
    """Rotate over the stable candidate order, including already cached IDs."""
    try:
        last = json.loads(batch_cursor(revision).read_text(encoding="utf-8"))["last"]
        offset = ordered.index(last) + 1
    except (OSError, ValueError, KeyError, TypeError):
        offset = 0
    remaining = set(missing)
    return [key for key in ordered[offset:] + ordered[:offset] if key in remaining][:LIMIT]


def advance_batch(p, key):
    """Record an attempted image so unavailable candidates cannot starve later ones."""
    atomic_write(batch_cursor(p["area_revision"]), json.dumps({"last": key}).encode("utf-8"))


def plan():
    d, spawn = scope()
    area, snapshot = d["active"], d["snapshot"]
    catalog = facades.catalog()
    records = list(catalog.get("buildings", {}).values()) if catalog.get("snapshot") == snapshot else []
    if area["mode"] == "spawn":
        if catalog.get("snapshot") != snapshot:
            raise ValueError("A downtown building catalog matching the active world is required. Prepare existing downtown assets first.")
        records = facades.spawn_candidates(records, spawn, RADIUS)
    else:
        records = [b for b in records if b.get("owner_chunk") in area["chunks"]]
    candidates = {}
    for b in records:
        for ref in b.get("references", []):
            key = str(ref.get("image_id", ""))
            if ID.fullmatch(key):
                candidates.setdefault(key, set()).add(b["id"])
    # Reuse known camera coordinates from the old metadata files, without querying the network.
    known = {}
    for path in sorted((store.ROOT / "building-assets" / "downtown" / "references").glob("*.json")):
        try:
            rows = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(rows, list):
                for item in rows:
                    if isinstance(item, dict) and str(item.get("id")) in candidates:
                        if item.get("computed_geometry") or item.get("geometry"):
                            known[str(item["id"])] = item
        except (OSError, ValueError):
            continue
    undiscovered = []
    for cid in area["chunks"]:
        # A legacy empty reference catalog is not proof that Mapillary has no
        # images. Use the dedicated discovery cache for the spawn fallback.
        rows = discovered(cid, include_legacy=area["mode"] == "custom")
        if rows is None:
            undiscovered.append(cid)
            continue
        for item in rows:
            if not isinstance(item, dict):
                continue
            key = str(item.get("id", ""))
            if ID.fullmatch(key) and inside(item, spawn):
                candidates.setdefault(key, set())
                known[key] = item
    # Recover previously saved photos even if the building catalog no longer
    # references their IDs. Scope and provenance are checked by cached().
    for sidecar in root().glob("*.json"):
        if ID.fullmatch(sidecar.stem) and cached(sidecar.stem, spawn):
            candidates.setdefault(sidecar.stem, set())
    outside = [key for key in candidates if key in known and not inside(known[key], spawn)]
    excluded = set(outside)
    eligible = sorted(set(candidates) - excluded)
    saved = {}
    missing = []
    for key in eligible:
        meta = cached(key, spawn)
        if meta:
            saved[key] = meta
        else:
            missing.append(key)
    # Prefer images associated with more buildings, then stable IDs; no duplicate downloads.
    ordered = sorted(eligible, key=lambda key: (-len(candidates[key]), key))
    batch = select_batch(ordered, missing, d["revision"])
    if area["mode"] == "spawn" and (batch or saved):
        undiscovered = []
    payload = {"snapshot": snapshot, "target": area["name"], "mode": area["mode"], "area_revision": d["revision"],
               "radius_m": RADIUS if area["mode"] == "spawn" else None,
               "spawn_lonlat": list(detail.SPAWN), "chunks": area["chunks"], "undiscovered_chunks": undiscovered,
               "buildings": len(records), "candidate_ids": len(candidates),
               "saved": len(saved), "saved_bytes": sum(m["bytes"] for m in saved.values()),
               "missing": len(missing), "excluded_outside": len(outside),
               "coordinates_unverified": sum(key not in known for key in batch),
               "batch_count": len(batch), "max_batch_bytes": (LIMIT if undiscovered and area["mode"] == "spawn" else len(batch))*MAX_BYTES,
               "free_bytes": shutil.disk_usage(store.ROOT).free,
               "budget_remaining_bytes": max(0, store.BUDGET-store.used()),
               "batch": batch, "saved_ids": sorted(saved), "coverage": "Catalog, cached photos and bounded chunk discovery; not verified wall coverage." if area["mode"] == "spawn" else "Chunk reference search is limited to one provider page per chunk; these photos are not assigned to verified building walls."}
    fingerprint = [snapshot, d["revision"], sorted(candidates), eligible, batch, undiscovered]
    payload["plan_id"] = hashlib.sha256(json.dumps(fingerprint, sort_keys=True).encode()).hexdigest()
    return payload


def safe_url(url):
    p = urlsplit(url)
    host = p.hostname or ""
    return (p.scheme == "https" and not p.username and not p.password and p.port in (None, 443)
            and any(host == d or host.endswith("." + d) for d in ("fbcdn.net", "mapillary.com", "fbsbx.com")))


class SafeRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not safe_url(newurl):
            raise ValueError("Image host not permitted")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download_bytes(url):
    if not safe_url(url):
        raise ValueError("Image host not permitted")
    opener = build_opener(SafeRedirect())
    with opener.open(Request(url, headers={"User-Agent": "ROC-Bottom-Reference/1.0", "Accept": "image/jpeg"}), timeout=25) as response:
        if response.headers.get_content_type() != "image/jpeg":
            raise ValueError("Provider did not return JPEG")
        data = response.read(MAX_BYTES+1)
    if not 5 <= len(data) <= MAX_BYTES or not data.startswith(b"\xff\xd8\xff") or not data.endswith(b"\xff\xd9"):
        raise ValueError("Invalid or oversized JPEG")
    return data


CAMERA_FIELDS = ("camera_type","camera_parameters","computed_rotation","exif_orientation","width","height","computed_altitude","quality_score")
BASE_FIELDS = ("id","geometry","computed_geometry","captured_at","compass_angle","computed_compass_angle","creator")


def camera_metadata(key, spawn, token, current=None):
    """Fetch pose fields separately from image bytes; preserve valid cached JPEGs."""
    fields = BASE_FIELDS + CAMERA_FIELDS
    endpoint = "https://graph.mapillary.com/" + key
    try:
        entity = asset_sources.request_json(endpoint,
            {"fields": ",".join(fields + (() if current else ("thumb_2048_url",)))}, token=token)
    except HTTPError as exc:
        # A provider field can be unavailable for a particular API version. Keep
        # source collection usable, but do not fabricate calibration for projection.
        if exc.code != 400:
            raise
        entity = asset_sources.request_json(endpoint,
            {"fields": ",".join(BASE_FIELDS + (() if current else ("thumb_2048_url",)))}, token=token)
    if str(entity.get("id")) != key or not inside(entity, spawn):
        raise ValueError("Camera outside approved development boundary or location unavailable")
    return entity


def enrich(key, spawn, token):
    meta = cached(key, spawn)
    if not meta or meta.get("camera_metadata_checked"):
        return meta
    entity = camera_metadata(key, spawn, token, current=meta)
    meta.update({k:entity[k] for k in CAMERA_FIELDS + ("geometry","computed_geometry","compass_angle","computed_compass_angle") if k in entity})
    meta["camera_metadata_checked"] = True
    _, sidecar = paths(key)
    atomic_write(sidecar, json.dumps(meta,indent=1).encode("utf-8"))
    return meta


def fetch_one(key, spawn, token):
    if cached(key, spawn):
        return 0
    entity = camera_metadata(key, spawn, token)
    creator = entity.get("creator") or {}
    if not isinstance(creator, dict) or not creator.get("username"):
        raise ValueError("Contributor attribution unavailable")
    url = entity.get("thumb_2048_url")
    if not isinstance(url, str):
        raise ValueError("Provider did not grant access to photo pixels")
    store.ensure_space(MAX_BYTES + 8192)
    data = download_bytes(url)
    image, sidecar = paths(key)
    meta = {k: entity[k] for k in ("geometry", "computed_geometry", "captured_at",
                                     "compass_angle", "computed_compass_angle") if k in entity}
    meta.update({k:entity[k] for k in CAMERA_FIELDS if k in entity})
    meta.update(camera_metadata_checked=True, id=key, creator=creator["username"], license="CC BY-SA 4.0",
                source="https://www.mapillary.com/app/?pKey=" + key,
                bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
                status="unreviewed reference image; not a game texture")
    atomic_write(image, data)
    atomic_write(sidecar, json.dumps(meta, indent=1).encode("utf-8"))
    return len(data)


def status():
    with LOCK:
        return dict(STATE, errors=list(STATE.get("errors", [])))


def work(p):
    try:
        if not p["batch"]:
            return
        token = asset_sources.mapillary_token()
        if not token:
            raise ValueError("Save the existing Mapillary token first")
        d, spawn = scope()
        for key in p["batch"]:
            if store.active() != p["snapshot"] or development.current()["revision"] != p["area_revision"] or d["revision"] != p["area_revision"]:
                raise ValueError("Active development area changed; stopped safely")
            stop = False
            try:
                n = fetch_one(key, spawn, token)
                with LOCK:
                    STATE["downloaded"] += bool(n)
                    STATE["reused"] += not n
                    STATE["bytes"] += n
            except HTTPError as exc:
                with LOCK:
                    STATE["errors"].append({"id": key, "reason": "Provider HTTP " + str(exc.code)})
                stop = exc.code in (401, 403, 429)
            except (ValueError, URLError, OSError, TimeoutError) as exc:
                reason = str(exc) if isinstance(exc, ValueError) else "Network or disk error"
                with LOCK:
                    STATE["errors"].append({"id": key, "reason": reason})
                stop = "budget" in reason.lower() or isinstance(exc, OSError) and not isinstance(exc, URLError)
            with LOCK:
                STATE["done"] += 1
            if stop:
                break
            advance_batch(p, key)
    except Exception:
        with LOCK:
            STATE["errors"].append({"id": "", "reason": "Acquisition stopped; verify token, active snapshot and local storage."})
    finally:
        with LOCK:
            STATE["state"] = "complete" if not STATE["errors"] and STATE["done"] == STATE["total"] else "needs_attention"


def start(plan_id):
    with LOCK:
        if STATE["state"] == "running":
            raise ValueError("Photo download already running")
        p = plan()
        if p["plan_id"] != plan_id:
            raise ValueError("Plan changed. Check coverage again before downloading.")
        if p["batch_count"] and not asset_sources.token_configured():
            raise ValueError("Mapillary token is not configured")
        STATE.clear()
        STATE.update(state="running", kind="download", target=p["target"], total=len(p["batch"]), done=0,
                     downloaded=0, reused=p["saved"], bytes=0, errors=[])
    threading.Thread(target=work, args=(p,), daemon=True, name="roc-spawn-photos").start()
    return status()

def discover_chunk(cid):
    size, cx, cy = map(int, cid.split(":"))
    transform, origin = store.projection()
    corners = [transform.transform(origin[0]+x*size, origin[1]+y*size, direction="INVERSE")
               for x in (cx,cx+1) for y in (cy,cy+1)]
    lon, lat = zip(*corners)
    result = asset_sources.mapillary([min(lon),min(lat),max(lon),max(lat)])
    rows = result.get("data")
    if not isinstance(rows,list):
        raise ValueError("Invalid provider result")
    filtered = []
    for item in rows:
        if isinstance(item,dict) and ID.fullmatch(str(item.get("id",""))) and inside(item, {"chunks":[cid]}):
            filtered.append({k:item[k] for k in ("id","geometry","computed_geometry","captured_at","compass_angle") if k in item})
    atomic_write(discovery_path(cid), json.dumps(filtered,indent=1).encode("utf-8"))


def discovery_work(p):
    try:
        for cid in p["undiscovered_chunks"]:
            if development.current().get("revision") != p["area_revision"]:
                raise ValueError("Development area changed; stopped safely")
            try:
                if discovered(cid, include_legacy=p["mode"] == "custom") is None:
                    discover_chunk(cid)
                with LOCK:
                    STATE["done"] += 1
            except HTTPError as exc:
                with LOCK:
                    STATE["errors"].append({"id":cid,"reason":"Provider HTTP " + str(exc.code)})
                break
            except (OSError,ValueError,TypeError):
                with LOCK:
                    STATE["errors"].append({"id":cid,"reason":"Reference search failed; check access or network."})
                break
    except Exception:
        with LOCK:
            STATE["errors"].append({"id":"","reason":"Reference search stopped safely."})
    finally:
        with LOCK:
            STATE["state"] = "complete" if not STATE["errors"] and STATE["done"] == STATE["total"] else "needs_attention"


def start_discovery(plan_id):
    with LOCK:
        if STATE["state"] == "running":
            raise ValueError("Photo operation already running")
        p = plan()
        if p["plan_id"] != plan_id:
            raise ValueError("Preview the selected area first.")
        if not p["undiscovered_chunks"]:
            raise ValueError("All selected chunks have an existing reference search.")
        if not asset_sources.token_configured():
            raise ValueError("Mapillary token is not configured")
        STATE.clear()
        STATE.update(state="running",kind="discovery",target=p["target"],total=len(p["undiscovered_chunks"]),
                     done=0,downloaded=0,reused=0,bytes=0,errors=[])
    threading.Thread(target=discovery_work,args=(p,),daemon=True,name="roc-chunk-discovery").start()
    return status()

