"""CPU-only, opt-in Orthofacade pilot; existing world and approved assets stay intact."""
from __future__ import annotations
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import quote, quote_plus

import downloader
import world_store as store
import world_facades as facades
from tools import asset_sources

UPSTREAM = "https://github.com/louis-e/orthofacade.git"
REVISION = "a24e4ca349a1ceecec5c64517e62b6828f4aebac"
BBOX = "43.1566,-77.6057,43.1580,-77.6037"
DEPS = ("numpy<3", "opencv-python<5", "scipy<2", "shapely<3", "pyproj<4",
        "Pillow<13", "requests<3", "matplotlib<4")
KEY = re.compile(r"[wr][0-9]+_[A-Za-z0-9_]+")
MIN_DISK = 2 * 1024**3


def home():
    return store.ROOT / "orthofacade-pilot" / REVISION


def python_path():
    return home() / "venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def checkout():
    return home() / "upstream"


def output():
    return checkout() / "out" / "liberty-pole"


def setup():
    home().mkdir(parents=True, exist_ok=True)
    if shutil.disk_usage(home()).free < MIN_DISK:
        raise ValueError("Need at least 2 GiB free for the pilot.")
    if not checkout().exists():
        subprocess.run(["git", "clone", "--no-checkout", UPSTREAM, str(checkout())], check=True)
    subprocess.run(["git", "-C", str(checkout()), "checkout", "--detach", REVISION], check=True)
    if not python_path().is_file():
        subprocess.run([sys.executable, "-m", "venv", str(home() / "venv")], check=True)
    subprocess.run([str(python_path()), "-m", "pip", "install", *DEPS], check=True)


def sanitize(text, token):
    for value in {token, quote(token, safe=""), quote_plus(token)}:
        if value:
            text = text.replace(value, "[redacted]")
    return re.sub(r"https?://[^\s\"']+", "[URL redacted]", text)


def scan(max_panos=24):
    if not 1 <= max_panos <= 80:
        raise ValueError("Choose 1–80 full-resolution panoramas.")
    if not python_path().is_file() or not (checkout() / "run.py").is_file():
        raise ValueError("Run setup first.")
    actual = subprocess.check_output(["git", "-C", str(checkout()), "rev-parse", "HEAD"], text=True).strip()
    if actual != REVISION:
        raise ValueError("Unexpected upstream revision. Run setup again.")
    if shutil.disk_usage(home()).free < MIN_DISK:
        raise ValueError("Need at least 2 GiB free for the pilot.")
    token = asset_sources.mapillary_token()
    if not token or token == "YOUR_TOKEN":
        raise ValueError("Save your Mapillary token in ROC Studio Settings.")
    env = dict(os.environ, MAPILLARY_TOKEN=token, PYTHONIOENCODING="utf-8")
    args = [str(python_path()), "run.py", "--run", "liberty-pole", "--bbox", BBOX,
            "--stage", "all", "--workers", "1", "--max-panos", str(max_panos)]
    # Upstream also downloads thumbnails and point clouds for panoramas in this
    # fixed small bbox. max-panos is NOT a total network or disk limit.
    try:
        p = subprocess.run(args, cwd=checkout(), env=env, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=3600)
    except subprocess.TimeoutExpired:
        raise ValueError("Scan timed out; cached inputs remain available.") from None
    downloader.atomic_write(home() / "scan.log", sanitize(p.stdout + "\n" + p.stderr, token).encode())
    if p.returncode or not (output() / "texture" / "index.tsv").is_file():
        raise ValueError("Scan did not produce complete output; see local scan.log.")
    print("Inspect:", output() / "sheets" / "index.html")


def endpoint_match(a, b, wall, tolerance=0.75):
    """Return flip flag, or None unless both endpoints uniquely agree."""
    p, q = wall[:2], wall[2:4]
    f = max(math.dist(a, p), math.dist(b, q))
    r = max(math.dist(a, q), math.dist(b, p))
    if min(f, r) > tolerance or abs(f-r) < 0.01:
        return None
    return r < f


def eligible(w):
    """Reject partial walls and poorly observed records; never equate score with approval."""
    try:
        length, height, confidence, unknown = map(float, (w["length_m"], w["height_used_m"],
                                                        w["confidence"], w["unknown_share"]))
        e = w["extent"]
        left, right = float(e["s_l"]), float(e["s_r"])
        return (all(math.isfinite(v) for v in (length,height,confidence,unknown,left,right))
                and w["tier"] in ("A", "B") and 0.65 <= confidence <= 1
                and 0 <= unknown <= .10 and length >= 3 and height > 0
                and w.get("n_pieces") == 1 and abs(left) <= .5 and abs(right-length) <= .5
                and not e.get("trimmed_a") and not e.get("trimmed_b") and bool(w["views"]))
    except (KeyError, TypeError, ValueError):
        return False


def geometry():
    from world_reconstruction import geometry as export_geometry
    from world_detail import SPAWN
    snapshot = store.active()
    catalog = facades.catalog()
    if not snapshot or catalog.get("snapshot") != snapshot:
        raise ValueError("Prepare downtown building assets for the active snapshot first.")
    nearby = facades.spawn_candidates(catalog.get("buildings", {}).values(), store.project(*SPAWN))
    chunks = sorted({b["owner_chunk"] for b in nearby})
    if not chunks:
        raise ValueError("No Liberty Pole building geometry.")
    ids = {b["id"] for b in nearby}
    return snapshot, [(cid,b) for cid,b in export_geometry({"snapshot":snapshot,"chunks":chunks})
                      if b["id"] in ids]


def collect(out, snapshot, rows, dest):
    """Export review-only JPEGs with explicit OSM, chunk and wall identities."""
    from PIL import Image, ImageOps
    by_id = {}
    for cid,b in rows:
        by_id.setdefault(b["id"], []).append((cid,b))
    dest.mkdir(parents=True, exist_ok=True)
    records = []
    for path in sorted((out / "facades").glob("*.json")):
        doc = json.loads(path.read_text(encoding="utf-8"))
        kind, oid = doc.get("kind"), doc.get("osm_id")
        if kind not in ("way","relation") or not isinstance(oid,int):
            continue
        for w in doc.get("walls", []):
            key = w.get("key","")
            if not isinstance(key,str) or not KEY.fullmatch(key) or not eligible(w):
                continue
            image = out / "texture" / "tex" / (key + "_tex.png")
            if w.get("tex") != image.name or not image.is_file():
                continue
            try:
                a,b = [store.project(*w[k]) for k in ("a_lonlat","b_lonlat")]
                if not all(math.isfinite(v) for v in (*a,*b)):
                    continue
            except (ValueError, TypeError, KeyError):
                continue
            matches = []
            for cid, building in by_id.get(f"osm-{kind}-{oid}", []):
                size,x,y = map(int,cid.split(":"))
                for wi, wall in enumerate(building["walls"]):
                    coords = [wall[0]+size*x,wall[1]+size*y,wall[2]+size*x,wall[3]+size*y]
                    flip = endpoint_match(a,b,coords)
                    h = building["top"]-building["base"]
                    if flip is not None and h > 0 and abs(h-float(w["height_used_m"])) <= max(1,h*.1):
                        matches.append((cid,building,wi,flip))
            if len(matches) != 1:
                continue
            cid,building,wi,flip = matches[0]
            panos = sorted({str(v.get("pano","")) for v in w["views"] if isinstance(v,dict)})
            if not panos or not all(p.isdigit() for p in panos):
                continue
            with Image.open(image) as im:
                rgba = im.convert("RGBA")
                # JPEG cannot preserve missing pixels: do not silently fill holes.
                if rgba.getchannel("A").getextrema() != (255,255) or min(rgba.size)<16:
                    continue
                rgb = rgba.convert("RGB")
                if flip:
                    rgb = ImageOps.mirror(rgb)
                rgb.thumbnail((2048,2048))
                filename = key + ".jpg"
                rgb.save(dest / filename, quality=88)
            records.append({"snapshot":snapshot,"chunk":cid,"building":building["id"],
                            "wall_index":wi,"wall":building["walls"][wi][:4],
                            "base":building["base"],"top":building["top"],"file":filename,
                            "source_sha256":hashlib.sha256(image.read_bytes()).hexdigest(),
                            "confidence":w["confidence"],"unknown_share":w["unknown_share"],
                            "source_images":["https://www.mapillary.com/app/?pKey="+p for p in panos],
                            "license":"CC BY-SA 4.0; OSM ODbL; photographer attribution still required",
                            "status":"unreviewed"})
    return records


def report():
    if not (output() / "facades").is_dir():
        raise ValueError("Run scan first.")
    snapshot, rows = geometry()
    dest = home() / "review"
    records = collect(output(), snapshot, rows, dest)
    downloader.atomic_write(dest / "candidates.json", json.dumps(records,indent=2).encode())
    print(f"{len(records)} full-wall candidates. No game assets changed.")
    print("Review manifest:", dest / "candidates.json")
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("setup","scan","report","all"))
    parser.add_argument("--max-panos", type=int, default=24)
    args = parser.parse_args()
    try:
        with store.exclusive_build(wait=10):
            if args.action in ("setup","all"):
                setup()
            if args.action in ("scan","all"):
                scan(args.max_panos)
            if args.action in ("report","all"):
                report()
    except (ValueError,OSError,subprocess.SubprocessError,store.BuildLocked) as exc:
        print("Orthofacade pilot failed:", type(exc).__name__, str(exc) if isinstance(exc,ValueError) else "See local logs and check prerequisites.",file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
