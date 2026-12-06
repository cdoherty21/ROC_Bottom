"""Local reviewed façade photographs associated with individual downtown building walls."""
import base64
import hashlib
import json
import math
import re
from pathlib import Path

import downloader
import world_store as store

ID = re.compile(r"[A-Za-z0-9_-]{1,100}")

def root():
    return store.ROOT / "facades"

def catalog():
    path = store.ROOT / "building-assets" / "downtown" / "catalog.json"
    if not path.is_file():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))

def index():
    path = root() / "index.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else {}

def image_path(key):
    if not ID.fullmatch(key):
        return None
    return root() / (key + ".jpg")

def entries(snapshot, cid):
    # A reviewed photograph belongs to the precise wall selected on the pinned snapshot.
    return [dict(item, key=key) for key,item in index().items()
            if item["snapshot"] == snapshot and item["chunk"] == cid and image_path(key).is_file()]

def matches(item, snapshot, cid, b, wall_index):
    return (item.get("snapshot") == snapshot and item.get("chunk") == cid
            and item.get("id") == b["id"] and item.get("wall") == b["walls"][wall_index][:4]
            and item.get("base") == b["base"] and item.get("top") == b["top"])


def wall_key(snapshot, cid, b, wall_index, records):
    """Keep matching legacy assets accessible; isolate all new wall identities."""
    legacy = f'{b["id"]}-{wall_index}'
    if matches(records.get(legacy, {}), snapshot, cid, b, wall_index):
        return legacy
    identity = [snapshot, cid, b["id"], wall_index,
                b["walls"][wall_index][:4], b["base"], b["top"]]
    return "wall-" + hashlib.sha256(store.encode(identity)).hexdigest()


def tile_path(name):
    """Seamless photo-look texture (rectified video/photo patch) used by reference_looks.js."""
    if not isinstance(name, str) or not re.fullmatch(r"[a-z0-9_]{1,60}", name):
        return None
    return root() / "tiles" / (name + ".jpg")


def _region(region, b, wall_index):
    if region is None:
        return None
    a = b["walls"][wall_index]
    length = math.hypot(a[2] - a[0], a[3] - a[1])
    if (not isinstance(region, (list, tuple)) or len(region) != 4
            or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in region)):
        raise ValueError("Region is [from, to, bottom, top] in metres.")
    s0, s1, z0, z1 = (float(v) for v in region)
    if not (-0.5 <= s0 < s1 <= length + 0.5 and -6 <= z0 < z1 <= b["top"] - b["base"] + 6):
        raise ValueError("Region lies outside the selected wall.")
    return [round(s0, 3), round(s1, 3), round(z0, 3), round(z1, 3)]


def save(snapshot, cid, b, wall_index, encoded, source, region=None, status=None):
    fid = b["id"]
    if not ID.fullmatch(fid) or not isinstance(wall_index, int) or not 0 <= wall_index < len(b["walls"]):
        raise ValueError("Select a building wall.")
    if not isinstance(source,str) or not source.strip() or len(source)>500:
        raise ValueError("Enter the photo source and permission information.")
    try:
        data = base64.b64decode(encoded, validate=True)
    except (ValueError, TypeError):
        raise ValueError("Select a valid JPEG facade image.") from None
    if len(data)>4*1024*1024 or not data.startswith(b'\xff\xd8\xff') or not data.endswith(b'\xff\xd9'):
        raise ValueError("Select a JPEG smaller than 4 MB.")
    region=_region(region,b,wall_index)
    root().mkdir(parents=True,exist_ok=True)
    records=index()
    key=wall_key(snapshot,cid,b,wall_index,records)
    if region is not None:  # several patches may share one wall; each region is its own record
        key="wall-"+hashlib.sha256(store.encode([key,region])).hexdigest()
    item={"snapshot":snapshot,"chunk":cid,"id":fid,"wall":b["walls"][wall_index][:4],
          "base":b["base"],"top":b["top"],"source":source.strip(),
          "status":status or "user-reviewed, local reference photo"}
    if region is not None:
        item["region"]=region
    downloader.atomic_write(image_path(key),data)
    records[key]=item
    downloader.atomic_write(root()/"index.json",json.dumps(records,indent=1).encode())
    return item


def spawn_candidates(buildings, spawn, radius=160):
    """Review workspace filter, not a claim of facade visibility or reconstruction coverage."""
    x, y = spawn
    result = []
    for building in buildings:
        try:
            size, cx, cy = map(int, building["owner_chunk"].split(":"))
            if size <= 0:
                continue
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
        if (cx * size <= x + radius and (cx + 1) * size >= x - radius
                and cy * size <= y + radius and (cy + 1) * size >= y - radius):
            result.append(building)
    return result
