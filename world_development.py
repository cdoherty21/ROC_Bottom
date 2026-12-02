"""Persistent, user-approved development scopes; separate from the main game spawn."""
import hashlib
import json
import re
import threading

import world_store as store
import world_detail as detail
from world_photo_migration import atomic_write

RADIUS = 160
MAX_CHUNKS = 36
LOCK = threading.RLock()
CHUNK = re.compile(r"256:-?\d{1,6}:-?\d{1,6}")


def path():
    return store.ROOT / "development" / "areas.json"


def default(world):
    x, y = store.project(*detail.SPAWN)
    size = world["size"]
    ids = sorted(c["id"] for c in world["chunks"]
                 if c["x"]*size <= x+RADIUS and (c["x"]+1)*size >= x-RADIUS
                 and c["y"]*size <= y+RADIUS and (c["y"]+1)*size >= y-RADIUS)
    return {"name": "Liberty Pole", "mode": "spawn", "chunks": ids}


def read():
    p = path()
    if not p.exists():
        return {"version": 1, "active": None, "history": []}
    data = json.loads(p.read_text(encoding="utf-8"))
    if data.get("version") != 1 or not isinstance(data.get("history"), list):
        raise ValueError("Development area file is invalid; original preserved.")
    return data


def validate(world, chunks):
    if not isinstance(chunks, list) or not 1 <= len(chunks) <= MAX_CHUNKS:
        raise ValueError(f"Select 1–{MAX_CHUNKS} chunks.")
    if any(not isinstance(c, str) or not CHUNK.fullmatch(c) for c in chunks):
        raise ValueError("Invalid chunk selection.")
    ids = sorted(set(chunks))
    available = {c["id"] for c in world["chunks"]}
    if not set(ids) <= available:
        raise ValueError("Selection contains chunks outside the saved world.")
    return ids


def revision(snapshot, area):
    return hashlib.sha256(store.encode([snapshot, area])).hexdigest()


def current(world=None):
    with LOCK:
        world = world or store.manifest()
        if not world:
            return {"active": None, "history": [], "snapshot": None, "max_chunks": MAX_CHUNKS}
        data = read()
        active = data["active"] or default(world)
        if active["mode"] == "spawn":
            active = default(world)
        else:
            try:
                validate(world, active["chunks"])
            except ValueError:
                # Do not silently change the saved target when snapshots differ.
                return {"active": None, "history": data["history"], "snapshot": world["id"],
                        "max_chunks": MAX_CHUNKS, "warning": "Saved selection is unavailable in this snapshot; explicitly restore Liberty Pole or select another area."}
        return {"active": active, "history": data["history"], "snapshot": world["id"],
                "revision": revision(world["id"], active), "max_chunks": MAX_CHUNKS}


def preview(chunks, name, mode="custom"):
    world = store.manifest()
    if not world:
        raise ValueError("Build or restore the world first.")
    if mode == "spawn":
        area = default(world)
    elif mode == "custom":
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 80:
            raise ValueError("Enter an area name (1–80 characters).")
        area = {"name": name.strip(), "mode": "custom", "chunks": validate(world, chunks)}
    else:
        raise ValueError("Invalid area mode.")
    if not area["chunks"]:
        raise ValueError("No chunks are available for this selection.")
    old = current(world)["active"] or {"chunks": []}
    chosen = set(area["chunks"])
    feature_memberships = sum(c["count"] for c in world["chunks"] if c["id"] in chosen)
    return {"area": area, "snapshot": world["id"], "revision": revision(world["id"], area),
            "new_chunks": len(chosen-set(old["chunks"])), "removed_chunks": len(set(old["chunks"])-chosen),
            "feature_memberships": feature_memberships,
            "note": "Counts include roads and other features, not unique buildings. Existing assets are not deleted; this is a scope checkpoint, not an asset backup."}


def save(chunks, name, mode, expected):
    with LOCK:
        p = preview(chunks, name, mode)
        if p["revision"] != expected:
            raise ValueError("Selection changed; preview it again.")
        data = read()
        old = current()["active"]
        if old and old != p["area"]:
            entry = dict(old, saved_at=store.now())
            data["history"] = [entry] + [x for x in data["history"] if
                (x["mode"], x["chunks"], x["name"]) != (old["mode"], old["chunks"], old["name"])]
        data["active"] = p["area"]
        atomic_write(path(), json.dumps(data, indent=1).encode("utf-8"))
        return current()
