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
    "lamp": "street_lamp_01",       # 3.9 m ornamental post lamp
    "lamp_wall": "street_lamp_02",  # wall-bracket lantern (hangs on a wall, never on the ground)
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
# Skinned humanoid with 46 animations: Quaternius "Universal Animation Library" (CC0 1.0), glTF copy
# pinned to one commit of github.com/J-Ponzo/gltf-universal-animation-library.
HUMANOID = {"asset": "ual_humanoid", "commit": "e24c23cf2a1323488a3faa226ea7ea21f644b73e",
            "files": ["AnimationLibrary_Godot_Standard.gltf", "AnimationLibrary_Godot_Standard.bin"]}
SAFE = re.compile(r"^[a-z0-9_]+$")
FILE = re.compile(r"^(textures/)?[A-Za-z0-9_.-]+\.(gltf|bin|jpg|png)$")


def root():
    return store.ROOT / "props"


def path_for(asset, rel):
    """Local file for a served prop path, or None for anything outside the prop library."""
    if (asset not in PROPS.values() and asset != HUMANOID["asset"]) or not SAFE.fullmatch(asset) or not FILE.fullmatch(rel) or ".." in rel:
        return None
    return root() / asset / rel


def ready(asset):
    return (root() / asset / (asset + "_1k.gltf")).is_file() and (root() / asset / ".complete").is_file()


def humanoid_ready():
    return (root() / HUMANOID["asset"] / ".complete").is_file()


def manifest():
    return {"provider": "Poly Haven", "license": "CC0",
            "roles": {role: "/api/prop/" + asset + "/" + asset + "_1k.gltf" for role, asset in PROPS.items() if ready(asset)},
            "humanoid": "/api/prop/" + HUMANOID["asset"] + "/" + HUMANOID["files"][0] if humanoid_ready() else None,
            "humanoid_credit": "Universal Animation Library by Quaternius (CC0)"}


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
    if not humanoid_ready():
        progress("downloading character animations", 0, 1)
        base = "https://raw.githubusercontent.com/J-Ponzo/gltf-universal-animation-library/" + HUMANOID["commit"] + "/glTF/"
        target = root() / HUMANOID["asset"]
        for name in HUMANOID["files"]:
            downloader.download(base + name, target / name, control=progress.control)
        (target / ".complete").write_text("ok", encoding="utf-8")
    progress("downloading street furniture", len(assets), len(assets))
    return {"props": len(assets), "provider": "Poly Haven", "license": "CC0"}
