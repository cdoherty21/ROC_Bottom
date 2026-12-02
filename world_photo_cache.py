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
        return math.isfinite(x) and math.isfinite(y) and abs(x-spawn[0]) <= RADIUS and abs(y-spawn[1]) <= RADIUS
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
                or not inside(meta, spawn)):
            return None
        if verify and digest_file(image) != meta.get("sha256"):
            return None
        return meta
    except (OSError, ValueError, TypeError, AttributeError):
        return None


def plan():
    snapshot = store.active()
    catalog = facades.catalog()
    if not snapshot or catalog.get("snapshot") != snapshot:
        raise ValueError("A downtown building catalog matching the active world is required. Prepare existing downtown assets first.")
    spawn = store.project(*detail.SPAWN)
    records = facades.spawn_candidates(list(catalog.get("buildings", {}).values()), spawn, RADIUS)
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
    batch = missing[:LIMIT]
    payload = {"snapshot": snapshot, "target": "Liberty Pole", "radius_m": RADIUS,
               "spawn_lonlat": list(detail.SPAWN), "chunks": sorted({b["owner_chunk"] for b in records}),
               "buildings": len(records), "candidate_ids": len(candidates),
               "saved": len(saved), "saved_bytes": sum(m["bytes"] for m in saved.values()),
               "missing": len(missing), "excluded_outside": len(outside),
               "coordinates_unverified": sum(key not in known for key in batch),
               "batch_count": len(batch), "max_batch_bytes": len(batch)*MAX_BYTES,
               "free_bytes": shutil.disk_usage(store.ROOT).free,
               "budget_remaining_bytes": max(0, store.BUDGET-store.used()),
               "batch": batch, "coverage": "Existing catalog candidates only; not all possible Mapillary images or verified wall coverage."}
    fingerprint = [snapshot, sorted(candidates), eligible, batch, list(detail.SPAWN), RADIUS]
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


def fetch_one(key, spawn, token):
    if cached(key, spawn):
        return 0
    entity = asset_sources.request_json("https://graph.mapillary.com/" + key,
        {"fields": "id,geometry,computed_geometry,captured_at,compass_angle,computed_compass_angle,creator,thumb_2048_url"}, token=token)
    if str(entity.get("id")) != key or not inside(entity, spawn):
        raise ValueError("Camera outside Liberty Pole boundary or location unavailable")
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
    meta.update(id=key, creator=creator["username"], license="CC BY-SA 4.0",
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
        token = asset_sources.mapillary_token()
        if not token:
            raise ValueError("Save the existing Mapillary token first")
        spawn = store.project(*detail.SPAWN)
        for key in p["batch"]:
            if store.active() != p["snapshot"]:
                raise ValueError("Active world changed; stopped safely")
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
        STATE.update(state="running", target="Liberty Pole", total=len(p["batch"]), done=0,
                     downloaded=0, reused=p["saved"], bytes=0, errors=[])
    threading.Thread(target=work, args=(p,), daemon=True, name="roc-spawn-photos").start()
    return status()
