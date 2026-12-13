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
APP = Path(__file__).resolve().parent
OSM_MARGIN = 80.0  # metres; upstream pads its own OSM box by 60 m
FEATURE = re.compile(r"osm-(way|relation)-([0-9]+)(?:-part-([0-9]+))?")
SYNTHETIC = 1_000_000  # synthetic node/member-way ids start at -SYNTHETIC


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


def local_osm(bbox=BBOX, margin=OSM_MARGIN, snapshot=None):
    """Overpass-shaped buildings from ROC's own snapshot, so upstream never queries Overpass.

    Way and relation ids are the snapshot's real OSM ids, so upstream's wall keys
    match ROC building ids. Node ids and relation member-way ids are synthetic
    (negative): the snapshot keeps coordinates, not OSM node ids. Vertices at the
    same position share one id, as shared OSM nodes do. A multi-part relation
    becomes one relation with several outer rings (an occluder only: ROC has no
    single building with that id). A way split into parts is left out.
    """
    from pyproj.enums import TransformDirection
    snapshot = snapshot or store.active()
    if not snapshot:
        raise ValueError("Build or activate a world snapshot first.")
    meta = store.manifest(snapshot)
    min_lat, min_lon, max_lat, max_lon = map(float, bbox.split(","))
    x0, y0 = store.project(min_lon, min_lat)
    x1, y1 = store.project(max_lon, max_lat)
    x0, y0, x1, y1 = x0 - margin, y0 - margin, x1 + margin, y1 + margin
    size = int(meta["size"])
    chunks = [c["id"] for c in meta["chunks"]
              if c["x"] * size <= x1 and (c["x"] + 1) * size >= x0
              and c["y"] * size <= y1 and (c["y"] + 1) * size >= y0]
    found = {}
    for cid in chunks:
        for f in store.read_chunk(snapshot, cid)["features"]:
            if f.get("kind") == "building" and FEATURE.fullmatch(str(f.get("id"))):
                found.setdefault(f["id"], f)
    converter, origin = store.projection()
    nodes, ids = [], {}

    def ring(points):
        pts = [tuple(p[:2]) for p in points]
        if len(pts) > 1 and pts[0] == pts[-1]:
            pts = pts[:-1]
        lon, lat = converter.transform([p[0] + origin[0] for p in pts], [p[1] + origin[1] for p in pts],
                                       direction=TransformDirection.INVERSE)
        out = []
        for lo, la in zip(lon, lat):
            key = (round(la, 7), round(lo, 7))
            if key not in ids:
                ids[key] = -(SYNTHETIC + len(ids))
                nodes.append({"type": "node", "id": ids[key], "lat": key[0], "lon": key[1]})
            if not out or out[-1] != ids[key]:
                out.append(ids[key])
        if len(out) > 1 and out[0] == out[-1]:
            out.pop()
        return out + out[:1] if len(out) >= 3 else None

    groups = {}
    for fid, f in sorted(found.items()):
        kind, oid, part = FEATURE.fullmatch(fid).groups()
        g = f.get("geometry") or {}
        rings = g.get("coordinates") if g.get("type") == "Polygon" else [f.get("points") or []]
        bounds = [p for r in rings[:1] for p in r]
        if not bounds or max(p[0] for p in bounds) < x0 or min(p[0] for p in bounds) > x1 \
                or max(p[1] for p in bounds) < y0 or min(p[1] for p in bounds) > y1:
            continue
        groups.setdefault((kind, int(oid)), []).append((part, f, rings))
    ways, relations, member = [], [], [0]
    for (kind, oid), parts in sorted(groups.items()):
        tags = dict(parts[0][1].get("tags") or {})
        if kind == "way":
            if len(parts) != 1 or parts[0][0] is not None:
                continue
            nd = ring(parts[0][2][0])
            if nd:
                ways.append({"type": "way", "id": oid, "nodes": nd, "tags": tags})
            continue
        members = []
        for _, _, rings in parts:
            for i, r in enumerate(rings):
                nd = ring(r)
                if not nd:
                    continue
                member[0] += 1
                wid = -(SYNTHETIC + member[0])
                ways.append({"type": "way", "id": wid, "nodes": nd})
                members.append({"type": "way", "ref": wid, "role": "inner" if i else "outer"})
        if any(m["role"] == "outer" for m in members):
            relations.append({"type": "relation", "id": oid, "members": members, "tags": tags})
    return {"version": 0.6, "generator": "local world snapshot " + snapshot,
            "osm3s": {"copyright": "OpenStreetMap contributors, ODbL 1.0; node ids are synthetic"},
            "elements": nodes + ways + relations}


def run_step(args, env, token, timeout=3600):
    """Run one upstream step, echoing its output live (token and URLs redacted).

    Returns (exit code, redacted lines, timed out). A watchdog stops the step after
    `timeout` seconds; cached downloads stay for the next run.
    """
    import threading
    p = subprocess.Popen(args, cwd=checkout(), env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                         stdin=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace")
    expired = threading.Event()

    def stop():
        expired.set()
        p.kill()

    timer = threading.Timer(timeout, stop)
    timer.daemon = True
    timer.start()
    lines = []
    try:
        for line in p.stdout:
            clean = sanitize(line.rstrip("\r\n"), token)
            lines.append(clean)
            print("  " + clean, flush=True)
        code = p.wait()
    finally:
        timer.cancel()
        p.stdout.close()
    return code, lines, expired.is_set()


def texture_args(tex_ppb=8):
    """Upstream run.py arguments after fetch. tex_ppb = facade pixels per metre (upstream default 8).

    Higher values give sharper flattened photos where the source pixels exist: about
    20 px/m from 2048-wide previews and about 60 px/m from full-size originals at 15 m.
    Upstream scales with it (its other limits are in metres) but tests only the default.
    """
    if not 4 <= tex_ppb <= 32:
        raise ValueError("Choose 4–32 facade pixels per metre.")
    return ["run.py", "--run", "liberty-pole", "--bbox", BBOX, "--stage", "geometry,align,texture,sheet",
            "--workers", "1", "--param", f"tex_ppb={int(tex_ppb)}"]


def scan(max_panos=24, tex_ppb=8):
    if not 1 <= max_panos <= 80:
        raise ValueError("Choose 1–80 full-resolution panoramas.")
    stages = texture_args(tex_ppb)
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
    osm = home() / "local-osm.json"
    doc = local_osm()
    buildings = sum(1 for e in doc["elements"] if e["type"] in ("way", "relation") and e.get("tags"))
    if not buildings:
        raise ValueError("The active snapshot has no buildings around Liberty Pole.")
    downloader.atomic_write(osm, json.dumps(doc).encode())
    print(f"{buildings} OSM buildings around Liberty Pole from your saved world (no Overpass query).", flush=True)
    py = str(python_path())
    steps = [
        # Upstream's fetch stage, with ROC's own OSM buildings (no Overpass query) and a
        # plain user agent. It also downloads thumbnails and point clouds for panoramas
        # in this fixed small bbox: max-panos is NOT a total network or disk limit.
        [py, str(APP / "tools" / "orthofacade_fetch.py"), "--lab", str(checkout()), "--osm", str(osm),
         "--bbox", BBOX, "--max-panos", str(max_panos)],
        [py, *stages],
    ]
    log = [f"{buildings} OSM buildings from local snapshot"]
    failed = False
    titles = ("Step 1 of 2: downloading Mapillary panoramas and point clouds (the slow part)",
              "Step 2 of 2: fitting walls, flattening facades and drawing review sheets")
    env["PYTHONUNBUFFERED"] = "1"  # upstream prints as it goes; show it live
    for title, args in zip(titles, steps):
        print(title + " ...", flush=True)
        code, lines, timed_out = run_step(args, env, token)
        log += [title] + lines
        if timed_out:
            downloader.atomic_write(home() / "scan.log", sanitize("\n".join(log), token).encode())
            raise ValueError("Scan timed out; cached inputs remain available.")
        if code:
            failed = True
            break
    downloader.atomic_write(home() / "scan.log", sanitize("\n".join(log), token).encode())
    if failed or not (output() / "texture" / "index.tsv").is_file():
        raise ValueError("Scan did not produce complete output; see local scan.log.")
    print("Inspect:", output() / "sheets" / "index.html")


def along(a, b, wall, tolerance=0.75):
    """Where ROC wall [x1,y1,x2,y2] lies along upstream wall a->b, or None.

    Returns (s_start, s_end) in metres from a for the ROC wall's own start and end
    points, when both lie within `tolerance` of the upstream wall's line.
    """
    dx, dy = b[0] - a[0], b[1] - a[1]
    length = math.hypot(dx, dy)
    if length < 1e-6:
        return None
    tx, ty = dx / length, dy / length
    out = []
    for px, py in (wall[:2], wall[2:4]):
        vx, vy = px - a[0], py - a[1]
        if abs(vx * ty - vy * tx) > tolerance:
            return None
        out.append(vx * tx + vy * ty)
    return tuple(out)


def fill_gaps(rgb, valid, rounds=64):
    """Fill invalid pixels from valid 4-neighbours; returns (rgb, filled share)."""
    import numpy as np
    rgb = rgb.astype(np.float32)
    valid = valid.copy()
    share = float((~valid).mean())
    for _ in range(rounds):
        if valid.all():
            break
        total = np.zeros_like(rgb)
        count = np.zeros(valid.shape, np.float32)
        for axis, shift in ((0, 1), (0, -1), (1, 1), (1, -1)):
            v = np.roll(valid, shift, axis)
            c = np.roll(rgb, shift, axis)
            edge = [slice(None)] * 2
            edge[axis] = 0 if shift == 1 else -1
            v[tuple(edge)] = False  # no wrap-around
            total += c * v[..., None]
            count += v
        grow = ~valid & (count > 0)
        rgb[grow] = total[grow] / count[grow][:, None]
        valid = valid | grow
    return rgb.clip(0, 255).astype(np.uint8), share


MAX_FILL = 0.03  # at most 3% of a slice may be filled from neighbours (recorded per candidate)


def rejection(w):
    """Why an upstream wall record cannot supply photo slices, or None when it can.

    Judged as a photo, not as Minecraft blocks: upstream's unknown_share also counts
    blocks it could not classify as wall/window/door, so coverage uses observed_share.
    Pieces and partly covered walls are allowed here; collect() checks that each ROC
    wall it serves lies inside the photographed span. A score is never approval.
    """
    try:
        if not w.get("views"):
            reason = w.get("unreachable_reason") or ""
            return "no panorama saw this wall" + (f" ({reason})" if reason else "")
        length, height, confidence = map(float, (w["length_m"], w["height_used_m"], w["confidence"]))
        observed = float(w.get("observed_share", 1 - float(w["unknown_share"])))
        e = w["extent"]
        left, right = float(e["s_l"]), float(e["s_r"])
    except (KeyError, TypeError, ValueError):
        return "incomplete record"
    if not all(math.isfinite(v) for v in (length, height, confidence, observed, left, right)) or right <= left:
        return "incomplete record"
    if w.get("tier") not in ("A", "B"):
        return f"low quality (tier {w.get('tier')})"
    if not 0.65 <= confidence <= 1:
        return "confidence below 0.65"
    if observed < 0.9:
        return "over 10% of the wall never seen by a camera"
    if length < 3 or height <= 0:
        return "wall shorter than 3 m"
    return None


def eligible(w):
    return rejection(w) is None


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


SPAN_TOLERANCE = 0.6  # m; upstream rounds a wall's photo to whole metres around its centre


def usable_walls(out, reasons):
    """Eligible upstream walls with their flattened photo, in ROC coordinates."""
    import numpy as np
    from PIL import Image
    found = []
    for path in sorted((out / "facades").glob("*.json")):
        doc = json.loads(path.read_text(encoding="utf-8"))
        kind, oid = doc.get("kind"), doc.get("osm_id")
        if kind not in ("way","relation") or not isinstance(oid,int):
            continue
        for w in doc.get("walls", []):
            key = w.get("key","")
            why = rejection(w) if isinstance(key,str) and KEY.fullmatch(key) else "unrecognised wall key"
            if why:
                reasons[why] += 1
                continue
            image = out / "texture" / "tex" / (key + "_tex.png")
            if w.get("tex") != image.name or not image.is_file():
                reasons["no flattened facade image"] += 1
                continue
            try:
                a,b = [store.project(*w[k]) for k in ("a_lonlat","b_lonlat")]
                if not all(math.isfinite(v) for v in (*a,*b)):
                    raise ValueError
                s_l, s_r = float(w["extent"]["s_l"]), float(w["extent"]["s_r"])
                offset = float(w.get("s_offset") or 0)
            except (ValueError, TypeError, KeyError):
                reasons["incomplete record"] += 1
                continue
            panos = sorted({str(v.get("pano","")) for v in w["views"] if isinstance(v,dict)})
            if not panos or not all(p.isdigit() for p in panos):
                reasons["no Mapillary image id"] += 1
                continue
            raw = image.read_bytes()
            with Image.open(image) as im:
                rgba = np.asarray(im.convert("RGBA"))
            length = math.dist(a, b)
            t = ((b[0]-a[0])/length, (b[1]-a[1])/length)
            # a0: start of upstream's merged wall (pieces are cut from it at s_offset)
            a0 = (a[0]-t[0]*offset, a[1]-t[1]*offset)
            found.append({"key":key, "group":(kind, oid, w.get("idx", key)), "n_pieces":int(w.get("n_pieces") or 1),
                          "a0":a0, "t":t, "s_l":offset+s_l, "s_r":offset+s_r, "h":float(w["height_used_m"]),
                          "ppb":rgba.shape[1]/(s_r-s_l), "rgba":rgba, "confidence":float(w["confidence"]),
                          "observed":w.get("observed_share"), "panos":panos, "parts":[key],
                          "ground_edge":"GROUND_EDGE" in (w.get("flags") or []),
                          "sha256":hashlib.sha256(raw).hexdigest(), "kind":kind, "oid":oid})
    return found


SEAM_STRIP_M = 3.0     # width of each piece's edge compared at a seam
SEAM_MAX_M = 3.0       # largest ground disagreement searched for between neighbouring pieces
SEAM_MIN_NCC = 0.25    # weakest correlation of horizontal edges accepted as a match
SEAM_MIN_GAIN = 0.10   # how much better than no shift the match must be


def seam_offset(left, right, ppb):
    """Rows by which `right`'s bottom sits above `left`'s bottom, measured from the facade itself.

    Upstream renders each piece from its own wall foot (z_base in that view's SfM cluster), and
    neighbouring pieces can disagree by metres: Sibley Triangle's first piece starts 2.4 m below
    the pavement edge. Horizontal edges (sills, string courses, shop bands) cross the seam level,
    so the row profiles of the two edge strips are matched. Returns 0 when there is no clear match.
    """
    import numpy as np
    w = max(4, int(SEAM_STRIP_M * ppb))
    sigma = max(1.0, 0.15 * ppb)
    kernel = np.exp(-0.5 * (np.arange(-int(3 * sigma), int(3 * sigma) + 1) / sigma) ** 2)
    kernel /= kernel.sum()

    def edges(strip):
        a = strip.astype(float)
        seen = a[..., 3] >= 250
        n = seen.sum(axis=1)
        if not n.any():
            return None
        row = np.where(n > 0, (a[..., :3].mean(axis=2) * seen).sum(axis=1) / np.maximum(n, 1), np.nan)[::-1]
        row = np.where(np.isfinite(row), row, np.nanmean(row))
        return np.diff(np.convolve(row, kernel, "same"))

    gl, gr = edges(left[:, -w:]), edges(right[:, :w])
    if gl is None or gr is None:
        return 0
    span, scores = int(SEAM_MAX_M * ppb), {}
    for d in range(-span, span + 1):  # right row r shows what left shows at row r + d
        i0, i1 = max(0, -d), min(len(gr), len(gl) - d)
        if i1 - i0 < 4 * ppb:
            continue
        a, b = gl[i0 + d:i1 + d], gr[i0:i1]
        a, b = a - a.mean(), b - b.mean()
        norm = math.sqrt(float((a * a).sum() * (b * b).sum()))
        scores[d] = float((a * b).sum()) / norm if norm > 1e-6 else 0.0
    if not scores:
        return 0
    best = max(scores, key=lambda d: (scores[d], -abs(d)))
    if scores[best] < SEAM_MIN_NCC or scores[best] - scores.get(0, 0.0) < SEAM_MIN_GAIN:
        return 0
    return best


def stitch(pieces, reasons, details=None):
    """Join eligible pieces of one upstream wall into one photo on the merged wall's metres.

    Pieces keep their own measured heights (no vertical stretching). Their grounds are lined
    up by the facade's horizontal edges at each seam (seam_offset), then the joint ground is a
    piece's measured pavement edge (GROUND_EDGE) or else the highest piece bottom; rows under it
    are cut. Above a shorter piece and over uncovered stretches the canvas stays transparent,
    so slices there are cropped lower or fail the gap check.
    """
    import numpy as np
    pieces = sorted(pieces, key=lambda p: p["s_l"])
    ppb = pieces[0]["ppb"]
    s0, s1 = pieces[0]["s_l"], max(p["s_r"] for p in pieces)
    # bottom row of each piece in one frame, chained seam by seam from the first piece
    bottoms = [0]
    for left, right in zip(pieces, pieces[1:]):
        bottoms.append(bottoms[-1] + seam_offset(left["rgba"], right["rgba"], ppb))
    # the ground: a measured pavement edge (GROUND_EDGE) wins; otherwise the highest piece
    # bottom, so no piece paints pavement up the wall (a lower bottom is under the ground)
    measured = [b for b, p in zip(bottoms, pieces) if p["ground_edge"]]
    ground = max(measured or bottoms)
    bottoms = [b - ground for b in bottoms]   # rows above the joint ground (negative: below it)
    H = max(max(1, p["rgba"].shape[0] + b) for p, b in zip(pieces, bottoms))
    W = max(1, int(round((s1-s0)*ppb)))
    canvas = np.zeros((H, W, 4), np.uint8)
    for p, b in zip(pieces, bottoms):
        img = p["rgba"][:p["rgba"].shape[0] + b] if b < 0 else p["rgba"]  # drop rows under the ground
        if b > 0:
            img = np.concatenate([img, np.zeros((b,) + img.shape[1:], np.uint8)])  # unseen strip at its foot
        if not len(img):
            continue
        x = int(round((p["s_l"]-s0)*ppb))
        region = canvas[H-img.shape[0]:, x:x+img.shape[1]]
        img = img[:, :region.shape[1]]
        take = (img[..., 3] >= 250) & (region[..., 3] < 250)
        region[take] = img[take]
    if details is not None and len({round(p["h"], 1) for p in pieces}) > 1:
        details.append(f"{pieces[0]['key'].rsplit('p', 1)[0]}: {len(pieces)} pieces joined at the ground, heights "
                       + ", ".join(f"{p['h']:.1f}" for p in pieces) + " m")
    if details is not None and any(bottoms):
        details.append(f"{pieces[0]['key'].rsplit('p', 1)[0]}: grounds realigned at the seams (metres "
                       "below the joint ground cut, or unseen above it): "
                       + ", ".join(f"{b/ppb:+.1f}" for b in bottoms))
    first = pieces[0]
    return [dict(first, key=first["key"].rsplit("p", 1)[0], s_l=s0, s_r=s1, h=H/ppb, ppb=ppb, rgba=canvas,
                 confidence=min(p["confidence"] for p in pieces),
                 observed=min((p["observed"] for p in pieces if p["observed"] is not None), default=None),
                 panos=sorted({x for p in pieces for x in p["panos"]}), parts=[p["key"] for p in pieces],
                 sha256=hashlib.sha256("".join(p["sha256"] for p in pieces).encode()).hexdigest())]


def ground_band(valid, max_rows, max_gap=0.03, max_row_gap=0.10):
    """Rows (from the bottom) of the tallest band whose unseen share is at most max_gap.

    The band also stops at the first row (going up) that is more than max_row_gap
    unseen, so a concentrated unseen strip is never averaged away and then filled.
    """
    import numpy as np
    per_row = (~valid).sum(axis=1)[::-1]
    stop = np.nonzero(per_row > max_row_gap * valid.shape[1])[0]
    limit = int(stop[0]) if len(stop) else len(per_row)
    bad = per_row[:limit].cumsum()
    ok = np.nonzero(bad <= max_gap * np.arange(1, limit + 1) * valid.shape[1])[0]
    return int(min(ok[-1] + 1, max_rows)) if len(ok) else 0


MIN_SLICE_M = 3.0      # shortest stretch of a ROC wall worth a photo
MIN_BAND_M = 2.5       # lowest photo band worth keeping (about one storey)


def collect(out, snapshot, rows, dest, reasons=None, details=None):
    """Export review-only JPEG slices, one per ROC wall, with explicit OSM, chunk and wall identities.

    Upstream merges straight runs of OSM edges into one wall and cuts walls longer than
    30 m into pieces; ROC keeps one wall per footprint edge. Pieces of one wall are joined
    again, then each ROC wall of the same building that lies along a photographed wall,
    inside its covered span, gets the matching slice of the flattened photo. `reasons`
    (a Counter) receives why upstream walls or ROC walls were left out.
    """
    from collections import Counter
    import numpy as np
    from PIL import Image
    reasons = Counter() if reasons is None else reasons
    by_id = {}
    for cid,b in rows:
        by_id.setdefault(b["id"], []).append((cid,b))
    dest.mkdir(parents=True, exist_ok=True)
    groups = {}
    for wall in usable_walls(out, reasons):
        groups.setdefault(wall["group"], []).append(wall)
    photos = [w for g in groups.values() for w in (stitch(g, reasons, details) if g[0]["n_pieces"] > 1 else g)]
    note = details.append if details is not None else (lambda _line: None)
    best = {}
    for ph in photos:
        a0, t = ph["a0"], ph["t"]
        b0 = (a0[0]+t[0], a0[1]+t[1])  # one metre along: along() measures s in metres from a0
        lined_up = False
        note(f"{ph['key']} ({len(ph['parts'])} part{'s' if len(ph['parts']) > 1 else ''}): photo covers "
             f"{ph['s_l']:.1f}-{ph['s_r']:.1f} m, up to {ph['h']:.1f} m high, confidence {ph['confidence']:.2f}")
        for cid, building in by_id.get(f"osm-{ph['kind']}-{ph['oid']}", []):
            size,x,y = map(int,cid.split(":"))
            h = building["top"]-building["base"]
            for wi, wall in enumerate(building["walls"]):
                coords = [wall[0]+size*x,wall[1]+size*y,wall[2]+size*x,wall[3]+size*y]
                span = along(a0, b0, coords)
                if span is None or abs(span[1]-span[0]) < MIN_SLICE_M:
                    continue  # not on this photographed wall's line (or a sliver)
                lo, hi = min(span), max(span)
                c0, c1 = max(lo, ph["s_l"]), min(hi, ph["s_r"])
                if c1 - c0 <= 0:
                    continue  # same line, another stretch of it
                lined_up = True
                where = f"  ROC wall {wi}: {lo:.1f}-{hi:.1f} m, building height {h:.1f} m"
                if c1 - c0 < MIN_SLICE_M or h <= 0:
                    reasons[f"photo overlaps a ROC wall by under {MIN_SLICE_M:.0f} m"] += 1
                    note(where + f" -> overlap {c1-c0:.1f} m, too short")
                    continue
                slot = (cid, building["id"], wi)
                score = ph["confidence"] * (c1 - c0)
                if slot not in best or score > best[slot][0]:
                    best[slot] = (score, ph, building, span, (c0, c1), where)
        if not lined_up:
            reasons["no ROC wall lies along this photographed wall"] += 1
            near = by_id.get(f"osm-{ph['kind']}-{ph['oid']}", [])
            note("  no ROC wall on this line" + ("" if near else " (building not in ROC's prepared assets)"))
    records = []
    for (cid, fid, wi), (_, ph, building, span, (c0, c1), where) in sorted(best.items(), key=lambda kv: kv[0]):
        rgba, ppb = ph["rgba"], ph["ppb"]
        x0 = max(0, int(round((c0 - ph["s_l"]) * ppb)))
        x1 = min(rgba.shape[1], int(round((c1 - ph["s_l"]) * ppb)))
        piece = rgba[:, x0:x1]
        valid = piece[..., 3] >= 250
        h = building["top"] - building["base"]
        rows = ground_band(valid, int(h * ppb))
        if piece.shape[1] < 16 or rows < max(16, MIN_BAND_M * ppb):
            reasons["photo slice has gaps near the ground (unseen pixels)"] += 1
            note(where + " -> gaps near the ground")
            continue
        piece, valid = piece[-rows:], valid[-rows:]
        rgb, filled = fill_gaps(piece[..., :3], valid)
        forward = span[0] <= span[1]
        if not forward:
            rgb = rgb[:, ::-1]  # ROC wall runs against upstream's direction: left edge = ROC start
        u0, u1 = sorted((abs(c0 - span[0]), abs(c1 - span[0])))
        region = [round(u0, 3), round(u1, 3), 0.0, round(rows / ppb, 3)]
        note(where + f" -> OK: {u1-u0:.1f} m wide x {rows/ppb:.1f} m high from the ground"
             + (f", {filled:.1%} filled" if filled else ""))
        out_img = Image.fromarray(np.ascontiguousarray(rgb))
        out_img.thumbnail((2048,2048))
        filename = f"{ph['key']}_roc{wi}.jpg"
        out_img.save(dest / filename, quality=90)
        records.append({"snapshot":snapshot,"chunk":cid,"building":fid,
                        "wall_index":wi,"wall":building["walls"][wi][:4],
                        "base":building["base"],"top":building["top"],"file":filename,
                        "region":region,"covers":f"{u1-u0:.1f} of {abs(span[1]-span[0]):.1f} m, "
                                                 f"{rows/ppb:.1f} of {h:.1f} m high",
                        "upstream_walls":ph["parts"],"pixels_per_m":round(ppb,2),"filled_share":round(filled,4),
                        "source_sha256":ph["sha256"],"confidence":ph["confidence"],
                        "observed_share":ph["observed"],
                        "source_images":["https://www.mapillary.com/app/?pKey="+p for p in ph["panos"]],
                        "license":"CC BY-SA 4.0; OSM ODbL; photographer attribution still required",
                        "status":"unreviewed"})
    return records


def coverage(out=None, cache=None):
    """What upstream found: panoramas, clusters and walls by tier (for explaining results)."""
    out = out or output()
    cache = cache or checkout() / "cache"
    try:
        raw = json.loads((cache / "panos.json").read_text(encoding="utf-8"))
        found = len(raw["panos"] if isinstance(raw, dict) else raw)
    except (OSError, ValueError, KeyError, TypeError):
        found = 0
    tiers = {t: 0 for t in "ABCD"}
    for path in (out / "facades").glob("*.json"):
        try:
            for w in json.loads(path.read_text(encoding="utf-8")).get("walls", []):
                if w.get("tier") in tiers:
                    tiers[w["tier"]] += 1
        except (OSError, ValueError, AttributeError):
            continue
    count = lambda folder, pattern: len(list((cache / folder).glob(pattern))) if (cache / folder).is_dir() else 0
    return {"panoramas": found, "downloaded": count("panos", "*.jpg"),
            "thumbs": count("thumbs", "*.jpg"), "clusters": count("sfm", "*.json"),
            "buildings": len(list((out / "facades").glob("*.json"))), "tiers": tiers}


def explain(c, reasons, candidates):
    """Plain-language summary printed after every report."""
    t = c["tiers"]
    lines = [f"Mapillary 360-degree panoramas near Liberty Pole: {c['panoramas']} "
             f"(full size: {c['downloaded']}; previews: {c.get('thumbs', 0)}; point-cloud clusters: {c['clusters']})",
             f"Walls examined: {sum(t.values())} on {c['buildings']} buildings "
             f"(tier A {t['A']}, B {t['B']}, C {t['C']}, D {t['D']}; A and B are the usable ones)"]
    if reasons:
        lines.append("Why walls were left out (most common first):")
        lines += [f"  {n:4d}  {why}" for why, n in reasons.most_common()]
    if candidates:
        return lines
    if not c["panoramas"]:
        lines.append("Result: Mapillary has no 360-degree panoramas here, so this pilot cannot produce facades. "
                     "Coverage is the blocker, not the settings.")
    elif t["A"] or t["B"]:
        lines.append("Result: some walls were seen well, but no ROC wall passed the checks above.")
    elif not (c["downloaded"] or c["thumbs"]):
        lines.append(f"Result: Mapillary listed {c['panoramas']} panoramas, but none of their images downloaded. "
                     "The walls could not be examined; see scan.log.")
    elif not c["clusters"]:
        lines.append("Result: panoramas exist but none came with a Mapillary point cloud, which upstream needs to place them.")
    else:
        lines.append("Result: no wall was seen well enough (tier A/B). Usual causes: few or distant panoramas, "
                     "trees or vehicles in the way, or point clouds that do not line up.")
    return lines


def report(details=False):
    from collections import Counter
    if not (output() / "facades").is_dir():
        raise ValueError("Run scan first.")
    snapshot, rows = geometry()
    dest = home() / "review"
    reasons = Counter()
    lines = [] if details else None
    records = collect(output(), snapshot, rows, dest, reasons, lines)
    if details:
        print("Details (metres along each photographed wall from its start):")
        for line in lines:
            print("  " + line)
    downloader.atomic_write(dest / "candidates.json", json.dumps(records,indent=2).encode())
    for line in explain(coverage(), reasons, records):
        print(line)
    print(f"{len(records)} wall candidates (one photo slice per ROC wall). No game assets changed.")
    print("Review manifest:", dest / "candidates.json")
    return records


SAVED_STATUS = "Mapillary photo slice via Orthofacade, owner-reviewed (approximate, not verified)"


def credit(record, limit=500):
    """Source text for a saved slice: licence, links (as many as fit), tool and file."""
    head = "Mapillary 360-degree panoramas, CC BY-SA 4.0 (photographers credited on each image page): "
    tail = f"; flattened by Orthofacade {REVISION[:7]}; slice {record['file']}"
    links, used = [], len(head) + len(tail)
    images = record.get("source_images") or []
    for i, link in enumerate(images):
        more = f" +{len(images) - i - 1} more in candidates.json" if i < len(images) - 1 else ""
        if used + len(link) + 2 + len(more) > limit:
            links.append(f"+{len(images) - i} more in candidates.json")
            break
        links.append(link)
        used += len(link) + 2
    return (head + ", ".join(links) + tail)[:limit]


def cut_bottom(jpeg, region, above):
    """Drop the bottom `above` metres of a slice (parked cars, fences) and raise its region.

    The slice keeps its true size: rows are cut at the image's own pixels per metre and the
    region's bottom moves up by the same amount, so the rest of the photo stays where it was.
    Below the new bottom the wall keeps its existing look.
    """
    import io
    from PIL import Image
    s0, s1, z0, z1 = region
    if not (isinstance(above, (int, float)) and math.isfinite(above) and above > 0):
        raise ValueError("--above is a height in metres above the slice's bottom, e.g. --above 3")
    if z1 - z0 - above < MIN_BAND_M:
        raise ValueError(f"--above {above:g} leaves under {MIN_BAND_M} m of a {z1 - z0:.1f} m high slice.")
    with Image.open(io.BytesIO(jpeg)) as im:
        rows = int(round(above * im.height / (z1 - z0)))
        kept = im.convert("RGB").crop((0, 0, im.width, im.height - rows))
    out = io.BytesIO()
    kept.save(out, format="JPEG", quality=90)
    z0 = z0 + rows * (z1 - z0) / im.height  # exactly the rows cut
    return out.getvalue(), [s0, s1, round(z0, 3), z1]


def drop_earlier(snapshot, cid, building, wall_index):
    """Remove this wall's earlier Orthofacade slice, whatever its region (one slice per ROC wall).

    The facade index keys region records by their region, so a slice saved again with another
    --above would otherwise stay twice. Photos from other sources on the wall are kept.
    """
    records = facades.index()
    old = [k for k, item in records.items()
           if item.get("status") == SAVED_STATUS and facades.matches(item, snapshot, cid, building, wall_index)]
    for key in old:
        path = facades.image_path(key)
        if path is not None and path.is_file():
            path.unlink()
        del records[key]
    if old:
        downloader.atomic_write(facades.root() / "index.json", json.dumps(records, indent=1).encode())


def cut_span(jpeg, region, start, end):
    """Keep only metres `start`-`end` along the ROC wall of a slice (a smaller slice, true size kept).

    For a stretch the photo gets wrong (D&C: one glass bay washed out where upstream's pieces meet):
    save the good stretches on either side and leave the bad one to the wall's own look.
    """
    import io
    from PIL import Image
    s0, s1, z0, z1 = region
    if not (math.isfinite(start) and math.isfinite(end) and s0 - 1e-6 <= start < end <= s1 + 1e-6):
        raise ValueError(f"@{start:g}-{end:g} must lie inside the slice's {s0:g}-{s1:g} m along the wall.")
    if end - start < MIN_SLICE_M:
        raise ValueError(f"@{start:g}-{end:g} is under {MIN_SLICE_M:g} m wide.")
    with Image.open(io.BytesIO(jpeg)) as im:
        ppm = im.width / (s1 - s0)
        c0, c1 = int(round((start - s0) * ppm)), int(round((end - s0) * ppm))
        kept = im.convert("RGB").crop((c0, 0, c1, im.height))
    out = io.BytesIO()
    kept.save(out, format="JPEG", quality=90)
    return out.getvalue(), [round(s0 + c0 / ppm, 3), round(s0 + c1 / ppm, 3), z0, z1]


SPAN = re.compile(r"^(?P<name>[^@]+)@(?P<a>-?\d+(?:\.\d+)?)-(?P<b>-?\d+(?:\.\d+)?)$")


def save(files, source=None, above=None):
    """Store reviewed candidates in ROC's facade index at their true size (their region).

    Only for slices the owner has looked at. Each must belong to the active snapshot and
    to unchanged wall geometry; saving the same slice again replaces its earlier copy.
    `above` (metres) starts the slices that far above their bottom, for a strip of parked
    cars or fences in front of the wall. A name may end in @FROM-TO (metres along the ROC
    wall) to save only that stretch; several stretches of one wall may be saved together.
    """
    import base64
    manifest = home() / "review" / "candidates.json"
    if not manifest.is_file():
        raise ValueError("Run report first.")
    records = json.loads(manifest.read_text(encoding="utf-8"))
    if not files:
        raise ValueError("Name the reviewed JPEG(s) to save, e.g. save w530960616_5_roc5.jpg")
    snapshot, rows = geometry()
    saved, replaced = [], set()
    for spec in files:
        spec = Path(spec).name
        m = SPAN.match(spec)
        name, span = (m["name"], (float(m["a"]), float(m["b"]))) if m else (spec, None)
        rec = next((r for r in records if r.get("file") == name), None)
        if rec is None:
            raise ValueError(f"{name} is not in candidates.json; run report again.")
        if rec["snapshot"] != snapshot:
            raise ValueError(f"{name} belongs to another world snapshot; run report again.")
        building = next((b for cid, b in rows if cid == rec["chunk"] and b["id"] == rec["building"]), None)
        wi = rec["wall_index"]
        if (building is None or not 0 <= wi < len(building["walls"]) or building["walls"][wi][:4] != rec["wall"]
                or building["base"] != rec["base"] or building["top"] != rec["top"]):
            raise ValueError(f"{name}: the wall changed since the report; run report again.")
        jpeg, region = (home() / "review" / name).read_bytes(), rec["region"]
        if span is not None:
            jpeg, region = cut_span(jpeg, region, *span)
        if above is not None:
            jpeg, region = cut_bottom(jpeg, region, above)
        if (rec["chunk"], rec["building"], wi) not in replaced:  # once per wall in this call
            drop_earlier(snapshot, rec["chunk"], building, wi)
            replaced.add((rec["chunk"], rec["building"], wi))
        item = facades.save(snapshot, rec["chunk"], building, wi, base64.b64encode(jpeg).decode(),
                            (source or credit(rec)), region=region, status=SAVED_STATUS)
        rec["status"] = "saved after owner review"
        saved.append(item)
        print(f"Saved {spec}: {rec['building']} wall {wi}, "
              + (f"{region[0]:.1f}-{region[1]:.1f} m along the wall" if span else rec['covers'])
              + (f", from {region[2]:.1f} m up (below it the wall keeps its look)" if above is not None else "") + ".")
    downloader.atomic_write(manifest, json.dumps(records, indent=2).encode())
    print("Reopen the game to see them; remove one from Studio's facade review if it looks wrong.")
    return saved


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("setup","scan","report","all","save"))
    parser.add_argument("files", nargs="*", help="save: reviewed JPEG names from the review folder; "
                        "NAME@FROM-TO saves only metres FROM-TO along the ROC wall")
    parser.add_argument("--source", help="save: your own source/credit text instead of the automatic one")
    parser.add_argument("--above", type=float, help="save: start the slice this many metres above the ground "
                        "(cuts parked cars or fences; below it the wall keeps its existing look)")
    parser.add_argument("--max-panos", type=int, default=24,
                        help="full-size panoramas to download (1-80); near walls use them for sharper photos")
    parser.add_argument("--details", action="store_true",
                        help="report: list every photographed wall and the ROC walls along it")
    parser.add_argument("--tex-ppb", type=int, default=8,
                        help="facade pixels per metre (4-32, upstream default 8; 24 is sharper and slower)")
    args = parser.parse_args()
    try:
        with store.exclusive_build(wait=10):
            if args.action in ("setup","all"):
                setup()
            if args.action in ("scan","all"):
                scan(args.max_panos, args.tex_ppb)
            if args.action in ("report","all"):
                report(args.details)
            if args.action == "save":
                save(args.files, args.source, args.above)
    except (ValueError,OSError,subprocess.SubprocessError,store.BuildLocked) as exc:
        print("Orthofacade pilot failed:", type(exc).__name__, str(exc) if isinstance(exc,ValueError) else "See local logs and check prerequisites.",file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
