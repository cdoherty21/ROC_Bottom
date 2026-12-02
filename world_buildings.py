"""Downtown building asset catalog. Local evidence, unique OSM IDs and deterministic owners."""
import json
import math
from urllib.error import URLError

import downloader
import world_store as store
from tools import asset_sources

VERSION = 1
LANDMARKS = (
    ("xerox tower", ("xerox tower", "innovation square", "xerox square tower"), "concrete",
     "Exposed aggregate concrete, vertical window bays; exact bay dimensions pending.",
     "https://www.icri.org/wp-content/uploads/2024/04/CRBNovDec06_XeroxSquareTower.pdf"),
    ("the metropolitan", ("the metropolitan", "chase tower", "lincoln first tower"), "concrete",
     "White vertical fins and outward curves at the base; dimensions pending.",
     "https://themetropolitanroc.com/the-building/"),
    ("legacy tower", ("legacy tower", "bausch & lomb place", "bausch and lomb place"), "stone",
     "Granite facade; upper roof geometry needs reference review.",
     "https://buckprop.com/property-listings/legacy-tower/"),
    ("times square building", ("times square building", "genesee valley trust building"), "stone",
     "Art Deco tower with four aluminum wings; ornament geometry needs review.",
     "https://www.loc.gov/pictures/item/2018700795/"),
)


def landmark(feature):
    name = (feature.get("name") or "").casefold().strip()
    for label, aliases, style, note, url in LANDMARKS:
        if name in aliases:
            return {"name": label, "style": style, "note": note, "source": url}
    return None


def owner(poly, size, candidates):
    center = poly.representative_point()
    cid = f"{size}:{math.floor(center.x / size)}:{math.floor(center.y / size)}"
    return cid if cid in candidates else sorted(candidates)[0]


def scene_catalog(pkg, progress):
    """Store each building once; query bounded Mapillary metadata per chunk, cached on disk."""
    from pyproj.enums import TransformDirection
    from shapely.geometry import Point

    root = store.ROOT / "building-assets" / "downtown"
    root.mkdir(parents=True, exist_ok=True)
    cache = root / "references"
    cache.mkdir(exist_ok=True)
    records = {}
    membership = {}
    for cid, item in pkg["per_chunk"].items():
        for fid in item["features"]:
            if fid in pkg["solids"]:
                membership.setdefault(fid, []).append(cid)

    for fid, solid in sorted(pkg["solids"].items()):
        if fid not in membership:
            continue
        f = solid["feature"]
        tags = f.get("tags") or {}
        match = landmark(f)
        if match:
            solid["style"] = match["style"]
        records[fid] = {
            "id": fid, "asset_id": f"ROC_{fid}", "name": f.get("name"),
            "address": {k: v for k, v in tags.items() if k.startswith("addr:")},
            "building_tags": {k: v for k, v in tags.items() if k.startswith(("building", "roof:", "shop", "amenity"))},
            "owner_chunk": owner(solid["poly"], pkg["size"], membership[fid]),
            "height_m": solid["height"], "height_source": solid["src"],
            "style": solid["style"], "landmark": match,
            "facade_status": "estimated", "roof_status": "estimated",
            "storefront_status": "unverified", "references": [],
        }
    # Mapped businesses/amenities inside a footprint are leads, not facade verification.
    from shapely.strtree import STRtree
    from shapely.geometry import shape
    ids = list(records)
    if ids:
        polygons = [pkg["solids"][fid]["poly"] for fid in ids]
        buildings_tree = STRtree(polygons)
        for feature in pkg["features"].values():
            tags = feature.get("tags") or {}
            if feature.get("kind") == "building" or not feature.get("name") or not (tags.get("shop") or tags.get("amenity")):
                continue
            try:
                point = shape(feature["geometry"]).representative_point()
            except (ValueError, KeyError, TypeError):
                continue
            for index in buildings_tree.query(point):
                if polygons[int(index)].covers(point):
                    record = records[ids[int(index)]]
                    record.setdefault("storefront_candidates", []).append({"name": feature["name"], "osm_id": feature["id"], "status": "mapped business; current storefront unverified"})
    transform, origin = store.projection()
    def lonlat(x, y):
        return transform.transform(x + origin[0], y + origin[1], direction=TransformDirection.INVERSE)

    online = asset_sources.token_configured()
    points = {}
    covered = 0
    failed = False
    for i, cid in enumerate(pkg["chunks"], 1):
        progress("researching downtown buildings", i, len(pkg["chunks"]))
        path = cache / (cid.replace(":", "_") + ".json")
        data = None
        if path.is_file():
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except (ValueError, OSError):
                pass
        if data is None and online and not failed:
            size, x, y = map(int, cid.split(":"))
            corners = [lonlat((x+dx)*size, (y+dy)*size) for dx in (0,1) for dy in (0,1)]
            bounds = [min(p[0] for p in corners), min(p[1] for p in corners),
                      max(p[0] for p in corners), max(p[1] for p in corners)]
            try:
                result = asset_sources.mapillary(bounds)
                data = result["data"]
                downloader.atomic_write(path, json.dumps(data).encode())
            except (URLError, TimeoutError, ValueError, KeyError, OSError):
                failed = True
        if not isinstance(data, list):
            continue
        covered += 1
        for image in data:
            g = image.get("geometry") or {}
            coord = g.get("coordinates")
            if not isinstance(coord, list) or len(coord) < 2 or not image.get("id"):
                continue
            try:
                point = Point(store.project(float(coord[0]), float(coord[1])))
            except (ValueError, TypeError):
                continue
            points[str(image["id"])] = (point, image)

    if points:
        from shapely.strtree import STRtree
        values = list(points.values())
        tree = STRtree([p for p, _ in values])
        for fid, record in records.items():
            poly = pkg["solids"][fid]["poly"]
            indices = tree.query(poly.buffer(35))
            adjacent = sorted(((poly.distance(values[int(i)][0]), values[int(i)][1]) for i in indices), key=lambda item: item[0])
            record["references"] = [{"image_id": str(img["id"]), "url": "https://www.mapillary.com/app/?pKey=" + str(img["id"]),
                                     "captured_at": img.get("captured_at"), "distance_m": round(distance, 1),
                                     "status": "nearby candidate; view and attribution must be reviewed"}
                                    for distance, img in adjacent[:5] if distance <= 35]
    catalog = {"version": VERSION, "snapshot": pkg["snapshot"], "area": "downtown",
               "counts": {"buildings": len(records), "landmarks": sum(bool(r["landmark"]) for r in records.values()),
                          "with_reference_candidates": sum(bool(r["references"]) for r in records.values()),
                          "reference_chunks": covered},
               "reference_request_failed": failed, "buildings": records,
               "rights": "OSM ODbL geometry; Mapillary CC BY-SA candidate metadata only; no imagery embedded."}
    downloader.atomic_write(root / "catalog.json", json.dumps(catalog, indent=1).encode())
    return catalog
