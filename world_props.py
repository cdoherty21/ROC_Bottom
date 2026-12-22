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
# Asset packs: each file pinned to one commit of a public mirror and checked against its MD5.
# Kenney "Car Kit" 3.1 (CC0 1.0, www.kenney.nl), mirrored in github.com/rokasjasonas/openfire.
# Quaternius "Universal Base Characters", hair, outfits and "Universal Animation Library" (CC0 1.0,
# quaternius.com), mirrored in github.com/Dallolz/moorfall-assets. Same skeleton for bodies, outfits and clips.
PACKS = {
    "kenney_car_kit": {
        "credit": "Car Kit by Kenney (CC0)",
        "base": "https://raw.githubusercontent.com/rokasjasonas/openfire/7259140487946532af8310723392cca34a4fb0bb/assets/kenney/car-kit/Models/GLB%20format/",
        "files": {"sedan.glb": "5fc2f2353fb3b0963e069f8fa4ef7622", "sedan-sports.glb": "532f420ec60afae0cc89787b8cc9d6f8",
                  "hatchback-sports.glb": "9ac6adb5cca2d2fd0d9588599161e03f", "suv.glb": "11f3c8144d2cb19b77ba48bf8c8efd6d",
                  "suv-luxury.glb": "367a8300430005a9214729b3d39b5b0f", "truck.glb": "ce8bba5e93a24f4121da5c16d3a5aaec",
                  "taxi.glb": "d2dda9006c5f73cbda6da8488ca0f02f", "police.glb": "aec2c939b2c536682d3bcaf844ed5b2d", "van.glb": "00889789c79860cc4c5963756bbd84e4",
                  "delivery.glb": "724c89605eb495ea94df5b714ef1bf15", "Textures/colormap.png": "451b163d51d08b73f7d98244fef3f979"}},
    "quaternius_people": {
        "credit": "Universal Base Characters and Universal Animation Library by Quaternius (CC0)",
        "base": "https://raw.githubusercontent.com/Dallolz/moorfall-assets/1e83864f55ff8646e929ac9b73faa75df29161de/",
        "files": {"characters/Superhero_Male.glb": "612def86da07f04223a95e40285bea08", "characters/Superhero_Female.glb": "7c2d6ef1d8831a00b2f26febe9801eb7",
                  "outfits/Male_Peasant.glb": "74fed231f6481775b8cea2892b8a7b15", "outfits/Female_Peasant.glb": "993ba67ef87674e8e0154263cc1fec17",
                  "animations/UAL1.glb": "3c58e6b67e0c1ef7fa30eb5267becd86", "hair/Hair_Buzzed.glb": "2d456d423c9bbf901e0cd825bf611724",
                  "hair/Hair_SimpleParted.glb": "5d47c4c5d12484f34c7097297dbc9b32", "hair/Hair_Long.glb": "ea35194f18ad07328e43634ad9c9e186",
                  "hair/Hair_Buns.glb": "d5dd334a8035cacc837892b7bb115ebb", "hair/Hair_Beard.glb": "7115b40ed50584ddf87297d59b1a6113",
                  "hair/Hair_BuzzedFemale.glb": "53cd565d9127e615fff54fc3493b0c56"}},
}
SAFE = re.compile(r"^[a-z0-9_]+$")
FILE = re.compile(r"^((textures|Textures|characters|outfits|animations|hair)/)?[A-Za-z0-9_.-]+\.(gltf|glb|bin|jpg|png)$")


def root():
    return store.ROOT / "props"


def path_for(asset, rel):
    """Local file for a served prop path, or None for anything outside the prop library."""
    if asset == "rochester_street":  # built locally by world_street_kit.py, one file
        return root() / asset / rel if rel == "props.glb" else None
    if (asset not in PROPS.values() and asset != HUMANOID["asset"] and asset not in PACKS) or not SAFE.fullmatch(asset) or not FILE.fullmatch(rel) or ".." in rel:
        return None
    return root() / asset / rel


def ready(asset):
    return (root() / asset / (asset + "_1k.gltf")).is_file() and (root() / asset / ".complete").is_file()


def humanoid_ready():
    return (root() / HUMANOID["asset"] / ".complete").is_file()


def pack_ready(name):
    return (root() / name / ".complete").is_file()


def pack_urls(name):
    # Files added to a pack later (e.g. police.glb) are listed once present; acquire() fetches missing ones.
    return {rel: "/api/prop/" + name + "/" + rel for rel in PACKS[name]["files"] if (root() / name / rel).is_file()} if pack_ready(name) else None


def manifest():
    import world_street_kit
    roles = {role: "/api/prop/" + asset + "/" + asset + "_1k.gltf" for role, asset in PROPS.items() if ready(asset)}
    kit = world_street_kit.roles()  # the Rochester street kit, when built, replaces the scans for its roles
    return {"provider": "Poly Haven", "license": "CC0",
            "roles": {**roles, **kit}, "street_kit": sorted(kit),
            "street_kit_credit": world_street_kit.CREDIT if kit else None,
            "humanoid": "/api/prop/" + HUMANOID["asset"] + "/" + HUMANOID["files"][0] if humanoid_ready() else None,
            "humanoid_credit": "Universal Animation Library by Quaternius (CC0)",
            "cars": pack_urls("kenney_car_kit"), "people": pack_urls("quaternius_people"),
            "credits": [p["credit"] for p in PACKS.values()]}


def acquire_people(progress):
    """Character animations, characters and cars first: the in-game prompt is about these."""
    if not humanoid_ready():
        progress("downloading character animations", 0, 1)
        base = "https://raw.githubusercontent.com/J-Ponzo/gltf-universal-animation-library/" + HUMANOID["commit"] + "/glTF/"
        target = root() / HUMANOID["asset"]
        for name in HUMANOID["files"]:
            downloader.download(base + name, target / name, control=progress.control)
        (target / ".complete").write_text("ok", encoding="utf-8")
    for n, (name, pack) in enumerate(PACKS.items()):
        if pack_ready(name) and all((root() / name / rel).is_file() for rel in pack["files"]):
            continue
        progress("downloading cars and characters", n, len(PACKS))
        target = root() / name
        for rel, md5 in pack["files"].items():
            downloader.download(pack["base"] + rel, target / rel, md5=md5, control=progress.control)
        (target / ".complete").write_text("ok", encoding="utf-8")


def acquire(progress):
    acquire_people(progress)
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
