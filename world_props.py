"""Photo-scanned CC0 street furniture from Poly Haven for the browser game.

Each role (lamp, hydrant, bin, ...) maps to one Poly Haven model. ``acquire`` downloads the 1k glTF
with its buffer and textures into ``<world>/props/<asset>/`` (kept out of git with the rest of
``data/``); Studio serves the files at ``/api/prop/<asset>/<file>`` and ``manifest()`` tells the game
which roles are ready. Roles that are not downloaded fall back to the game's own simple models.
"""
import re

import downloader
import world_store as store
from tools import asset_sources

PROPS = {
    "lamp": "street_lamp_02",
    "lamp_tall": "street_lamp_01",
    "hydrant": "fire_hydrant",
    "bin": "metal_trash_can",
    "bench": "painted_wooden_bench",
    "planter": "planter_box_01",
    "utility_box": "utility_box_01",
    "trashbag": "trashbag",
    "rat": "street_rat",
    "manhole": "water_manhole_cover",
    "shutter": "rollershutter_door",
    "fire_escape": "modular_fire_escape",
    "power_pole": "modular_electricity_poles",
}
SAFE = re.compile(r"^[a-z0-9_]+$")
FILE = re.compile(r"^(textures/)?[A-Za-z0-9_.-]+\.(gltf|bin|jpg|png)$")


def root():
    return store.ROOT / "props"


def path_for(asset, rel):
    """Local file for a served prop path, or None for anything outside the prop library."""
    if asset not in PROPS.values() or not SAFE.fullmatch(asset) or not FILE.fullmatch(rel) or ".." in rel:
        return None
    return root() / asset / rel


def ready(asset):
    return (root() / asset / (asset + "_1k.gltf")).is_file() and (root() / asset / ".complete").is_file()


def manifest():
    return {"provider": "Poly Haven", "license": "CC0",
            "roles": {role: "/api/prop/" + asset + "/" + asset + "_1k.gltf" for role, asset in PROPS.items() if ready(asset)}}


def acquire(progress):
    assets = sorted(set(PROPS.values()))
    for n, asset in enumerate(assets):
        progress("downloading street furniture", n, len(assets))
        if ready(asset):
            continue
        entry = asset_sources.poly_haven(asset)["gltf"]["1k"]["gltf"]
        target = root() / asset
        downloader.download(entry["url"], target / (asset + "_1k.gltf"), md5=entry.get("md5"), control=progress.control)
        for rel, inc in (entry.get("include") or {}).items():
            if not FILE.fullmatch(rel):
                continue
            downloader.download(inc["url"], target / rel, md5=inc.get("md5"), control=progress.control)
        (target / ".complete").write_text("ok", encoding="utf-8")
    progress("downloading street furniture", len(assets), len(assets))
    return {"props": len(assets), "provider": "Poly Haven", "license": "CC0"}
