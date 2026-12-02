"""Non-destructive, offline migration of legacy downtown photographic references."""
import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path

VERSION = 1
IMAGE_ID = re.compile(r"[0-9]{1,40}")
FACADE_KEY = re.compile(r"[A-Za-z0-9_-]{1,100}")
METADATA_FIELDS = ("geometry", "computed_geometry", "captured_at", "compass_angle",
                   "computed_compass_angle", "width", "height", "camera_type",
                   "camera_parameters", "computed_rotation", "sequence", "is_pano")


def read_json(path, fallback):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return fallback


def image_id(value):
    value = str(value)
    return value if IMAGE_ID.fullmatch(value) else None


def digest_file(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def atomic_write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(prefix=".migration-", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def metadata(item):
    # Copy only known metadata, never URLs or authorization headers.
    return {k: item[k] for k in METADATA_FIELDS if k in item and item[k] is not None}


def migrate(root):
    """Create a versioned index from local evidence, with zero network requests.

    Existing data remains in place. Candidate associations are not verified walls.
    Reviewed wall photos are not interchangeable with original Mapillary images.
    """
    root = Path(root)
    legacy = root / "building-assets" / "downtown"
    target = root / "photographic-cache" / "legacy-index-v1.json"
    catalog = read_json(legacy / "catalog.json", {})
    if not isinstance(catalog, dict) or not isinstance(catalog.get("buildings", {}), dict):
        raise ValueError("Invalid legacy building catalog; original data preserved")
    refs = {}
    warnings = []
    cached_metadata_bytes = 0
    for path in sorted((legacy / "references").glob("*.json")):
        try:
            data = read_json(path, [])
            if not isinstance(data, list):
                raise ValueError("Expected image list")
            for item in data:
                if isinstance(item, dict) and (key := image_id(item.get("id"))):
                    refs.setdefault(key, {}).update(metadata(item))
            cached_metadata_bytes += path.stat().st_size
        except (OSError, ValueError):
            warnings.append("Unreadable reference cache: " + path.name)
    buildings = {}
    for fid, building in sorted(catalog.get("buildings", {}).items()):
        if not isinstance(building, dict):
            warnings.append("Invalid building record: " + fid)
            continue
        candidates = []
        for candidate in building.get("references") or []:
            if not isinstance(candidate, dict) or not (key := image_id(candidate.get("image_id"))):
                continue
            record = refs.setdefault(key, {})
            if candidate.get("captured_at") is not None:
                record.setdefault("captured_at", candidate["captured_at"])
            association = {"image_id": key, "status": "candidate_unverified"}
            for field in ("wall_index", "distance_m", "bearing_error_deg"):
                if field in candidate:
                    association[field] = candidate[field]
            candidates.append(association)
        if candidates:
            buildings[fid] = {"owner_chunk": building.get("owner_chunk"),
                              "candidates": candidates}
    reviewed = {}
    index = read_json(root / "facades" / "index.json", {})
    if not isinstance(index, dict):
        raise ValueError("Invalid reviewed facade index; original data preserved")
    for key, item in sorted(index.items()):
        if not FACADE_KEY.fullmatch(key) or not isinstance(item, dict):
            warnings.append("Invalid reviewed facade entry")
            continue
        path = root / "facades" / (key + ".jpg")
        try:
            if path.is_symlink() or not path.is_file() or not item.get("source"):
                raise ValueError("Missing source or file")
            size = path.stat().st_size
            if not 5 <= size <= 4 * 1024 * 1024:
                raise ValueError("Invalid size")
            with path.open("rb") as f:
                if f.read(3) != b"\xff\xd8\xff":
                    raise ValueError("Invalid JPEG")
                f.seek(-2, 2)
                if f.read() != b"\xff\xd9":
                    raise ValueError("Invalid JPEG")
            reviewed[key] = {"path": path.relative_to(root).as_posix(),
                             "sha256": digest_file(path), "bytes": size,
                             "snapshot": item.get("snapshot"), "building_id": item.get("id"),
                             "status": "existing_reviewed_wall_photo_not_raw_source"}
        except (OSError, ValueError):
            warnings.append("Reviewed facade needs attention: " + key)
    manifest = {"version": VERSION, "catalog_snapshot": catalog.get("snapshot"),
                "images": refs, "buildings": buildings, "reviewed_wall_photos": reviewed,
                "warnings": warnings,
                "counts": {"image_metadata": len(refs), "buildings_with_candidates": len(buildings),
                           "reviewed_wall_photos": len(reviewed),
                           "metadata_bytes_reused": cached_metadata_bytes,
                           "wall_photo_bytes_reused": sum(x["bytes"] for x in reviewed.values()),
                           "download_bytes": 0},
                "raw_image_status": "not_assessed_by_legacy_migration"}
    encoded = json.dumps(manifest, sort_keys=True, indent=1, allow_nan=False).encode("utf-8")
    changed = not target.is_file() or target.read_bytes() != encoded
    if changed:
        atomic_write(target, encoded)
    return {"changed": changed, **manifest["counts"], "warnings": len(warnings)}


def main():
    import world_store
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=world_store.ROOT)
    args = parser.parse_args()
    print(json.dumps(migrate(args.root), indent=2))


if __name__ == "__main__":
    main()
