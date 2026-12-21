#!/usr/bin/env python3
"""Read-only footprint/evidence inventory for a pinned ROC world; no network calls."""
import argparse
from collections import Counter
from contextlib import closing
import hashlib
import json
from pathlib import Path
import re
import sys
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import world_facades
import world_regions
import world_shared
import world_store as store
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union
from shapely.prepared import prep


def inventory(snapshot, place):
    boundary = None
    if place:
        regions = world_regions.load() or {}
        named = [c for c in regions.get("centers", []) if c["name"].casefold() == place.casefold()]
        if len(named) != 1:
            raise ValueError(f"Expected exactly one prepared Census place named {place!r}; use --whole-snapshot for all mapped areas.")
        boundary = prep(unary_union([Polygon(p[0], p[1:]) for p in named[0]["polygons"]]))
    look_file = Path(__file__).resolve().parents[1] / "reference_looks.js"
    named_looks = set(re.findall(r"""^\s*['"](osm-[^'"]+)['"]\s*:""", look_file.read_text(encoding="utf-8"), re.M))
    for area in world_shared.AREAS:
        named_looks.update(k for k, b in world_shared.load_catalog(area).get("buildings", {}).items() if b.get("look"))
    references = {_["id"] for key, _ in world_facades.index().items()
                  if _.get("id") and _.get("snapshot") == snapshot and world_facades.image_path(key) is not None
                  and world_facades.image_path(key).is_file()}
    rows = {}
    with closing(store.database(snapshot)) as db:
        for fid, payload, sha in db.execute("SELECT id,payload,hash FROM features WHERE kind='building'"):
            raw = zlib.decompress(payload)
            if hashlib.sha256(raw).hexdigest() != sha:
                raise ValueError(f"Corrupt building record: {fid}")
            b = json.loads(raw)
            geometry = b.get("geometry")
            polygon = shape(geometry) if geometry else Polygon(b["points"])
            if boundary and not boundary.covers(polygon.representative_point()):
                continue
            key = b.get("asset_key") or fid
            tags = b.get("tags") or {}
            record = rows.setdefault(key, {"id":key, "name":b.get("name"), "mapped_material":tags.get("building:material"),
                                           "mapped_colour":tags.get("building:colour"), "footprint_parts":0,
                                           "evidence":"automatic estimate"})
            record["footprint_parts"] += 1
            if fid in references or key in references:
                record["evidence"] = "local wall photo registered (partial)"
            elif record["evidence"] == "automatic estimate" and key in named_looks:
                record["evidence"] = "authored look assigned (fidelity varies)"
    return {"snapshot":snapshot, "place":place, "mapped_building_ids":len(rows),
            "building_parts":sum(r["footprint_parts"] for r in rows.values()),
            "evidence":dict(Counter(x["evidence"] for x in rows.values()))}, rows


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--snapshot")
    areas = ap.add_mutually_exclusive_group()
    areas.add_argument("--place", default="Rochester")
    areas.add_argument("--whole-snapshot", action="store_true")
    ap.add_argument("--jsonl", type=Path, help="Optional per-building inspection backlog")
    a = ap.parse_args()
    snapshot = a.snapshot or store.active()
    if not snapshot:
        ap.error("No active world snapshot.")
    summary, rows = inventory(snapshot, None if a.whole_snapshot else a.place)
    if a.jsonl:
        with a.jsonl.open("w", encoding="utf-8") as out:
            for key in sorted(rows):
                out.write(json.dumps(rows[key], ensure_ascii=False) + "\n")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
