"""ROC Engine v0.1: bounded OSM import and local map cache."""
import json
import math
import os
import time
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
CACHE = DATA / "world.json"
# Park Avenue / Alexander Street pilot, approximate bounding box.
BBOX = (43.1490, -77.6020, 43.1570, -77.5900)
CENTER = (43.1530, -77.5960)
# One small area per explicit request; common origin for future stitching.
REGIONS = {"park": ("Park Avenue area", BBOX),
           "downtown": ("Downtown / Genesee River", (43.1515,-77.6175,43.1595,-77.6055)),
           "highfalls": ("High Falls area", (43.1590,-77.6220,43.1670,-77.6100))}

def region_info(region):
    if region not in REGIONS:
        raise ValueError("Unknown pilot region")
    return REGIONS[region]

def cache_path(region):
    region_info(region)
    return CACHE if region == "park" else DATA / ("world-"+region+".json")
MAX_BYTES = 20 * 1024 * 1024
CACHE_LIMIT = 250 * 1024 * 1024
ENDPOINT = "https://overpass-api.de/api/interpreter"

def project(lat, lon):
    """Local tangent-plane approximation in meters, appropriate for pilot only."""
    return [round(math.radians(lon-CENTER[1])*6371000*math.cos(math.radians(CENTER[0])), 3),
            round(math.radians(lat-CENTER[0])*6371000, 3)]

def height(tags):
    try:
        h = float(str(tags.get("height", "")).removesuffix(" m"))
        if math.isfinite(h) and 0 < h < 500:
            return h, "OSM reported; not independently verified"
    except (ValueError, TypeError):
        pass
    try:
        h = float(tags.get("building:levels", ""))*3
        if math.isfinite(h) and 0 < h < 500:
            return h, "estimated from reported levels"
    except (ValueError, TypeError):
        pass
    return 6.0, "placeholder estimate"

def convert(payload, region="park"):
    label, bbox = region_info(region)
    features = []
    for e in payload.get("elements", []):
        if e.get("type") != "way":
            continue
        tags = e.get("tags", {})
        geom = e.get("geometry", [])
        kind = "building" if "building" in tags else "road" if "highway" in tags else None
        if not kind or len(geom) < (4 if kind == "building" else 2):
            continue
        if kind == "building" and geom[0] != geom[-1]:
            continue
        if any(not isinstance(p.get("lat"), (int,float)) or not isinstance(p.get("lon"), (int,float))
               or not math.isfinite(p["lat"]) or not math.isfinite(p["lon"]) for p in geom):
            continue
        h, status = height(tags) if kind == "building" else (0, "not applicable")
        features.append({"id": "osm-way-"+str(e["id"]), "kind":kind,
                         "points":[project(p["lat"],p["lon"]) for p in geom],
                         "height_m":h, "height_status":status,
                         "color":tags.get("building:colour"), "name":tags.get("name"),
                         "tags":{k:tags[k] for k in ("building","highway","building:levels","height","roof:shape") if k in tags},
                         "accuracy":{"footprint":"mapped OSM geometry; survey accuracy unknown",
                                     "facade":"unverified", "roof":"unverified", "texture":"unverified"}})
    return {"schema":1,"source":"OpenStreetMap","source_url":"https://www.openstreetmap.org/copyright",
            "license":"ODbL 1.0; attribution required", "fetched_at":datetime.now(timezone.utc).isoformat(),
            "center":CENTER,"bbox":bbox,"region":region,"region_label":label,"projection":"local approximate meters; pilot only",
            "features":features,"limitations":["Way geometry only; relations omitted","No survey verification",
            "No imagery or terrain imported", "Heights and colors may be estimated or absent"]}

def load(region="park"):
    path = cache_path(region)
    if not path.exists():
        return None
    if path.stat().st_size > MAX_BYTES:
        raise ValueError("Cache exceeds pilot limit")
    return json.loads(path.read_text(encoding="utf-8"))

def save(world, region="park"):
    path = cache_path(region)
    DATA.mkdir(exist_ok=True)
    raw = json.dumps(world, separators=(",",":"), allow_nan=False).encode()
    used = sum(p.stat().st_size for p in DATA.rglob("*") if p.is_file())
    if len(raw) > MAX_BYTES or used + len(raw) > CACHE_LIMIT:
        raise ValueError("Local pilot storage cap exceeded; old cache preserved")
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(raw)
    os.replace(tmp,path)

def download(force=False, region="park"):
    label, area = region_info(region)
    existing = load(region)
    if existing is not None and not force:
        return existing
    DATA.mkdir(exist_ok=True)
    stamp = DATA / "last_request.stamp"
    if stamp.exists() and time.time()-stamp.stat().st_mtime < 900:
        raise ValueError("Provider cooldown: wait 15 minutes between network requests; cached areas remain available")
    stamp.touch()
    bbox = ",".join(map(str,area))
    q = f"[out:json][timeout:45];(way[building]({bbox});way[highway]({bbox}););out geom;"
    req = Request(ENDPOINT, data=urlencode({"data":q}).encode(),
                  headers={"User-Agent":"ROCBottom/0.1 small geographic pilot","Accept":"application/json"})
    with urlopen(req, timeout=65) as res:
        raw = res.read(MAX_BYTES+1)
    if len(raw) > MAX_BYTES:
        raise ValueError("Import exceeded response limit")
    payload = json.loads(raw)
    if payload.get("remark"):
        raise ValueError("Provider returned an incomplete response: "+str(payload["remark"])[:200])
    world = convert(payload, region)
    if not world["features"]:
        raise ValueError("No usable geometry returned; cache unchanged")
    save(world, region)
    return world
