"""Local CC0 photographic material library for downtown.
The public Poly Haven API is credited in Studio and gameplay.
"""
import downloader
import world_store as store
from tools import asset_sources

ASSETS = {"road": "asphalt_02", "walk": "concrete_pavement_02",
          "brick": "red_brick", "concrete": "concrete_wall_009", "stone": "concrete_brick_wall_001", "bark": "tree_bark_03"}
MAPS = {"color": ("diff", "diffuse"), "normal": ("nor_gl",), "rough": ("rough",)}  # Poly Haven renamed diff -> Diffuse in 2026

def path_for(role, channel):
    if role == "lighting" and channel == "hdr":
        return store.ROOT / "materials" / "urban-lighting.hdr"
    if role not in ASSETS or channel not in MAPS:
        return None
    return store.ROOT / "materials" / (role + "-" + channel + ".jpg")

def acquire(progress):
    import world_props
    world_props.acquire_people(progress)  # characters and cars first (small; what the game asks for)
    total = len(ASSETS) * len(MAPS) + 1
    done = 0
    for role, asset in ASSETS.items():
        progress("downloading photographic materials", done, total)
        if all(path_for(role, channel).is_file() for channel in MAPS):
            done += len(MAPS)
            continue
        files = asset_sources.poly_haven(asset)
        for channel, key in MAPS.items():
            target = path_for(role, channel)
            if not target.is_file():
                by_name = {name.lower(): value for name, value in files.items()}
                entry = next(by_name[k] for k in key if k in by_name)["1k"]["jpg"]
                # API supplies a checksum and CDN URL for the selected JPEG.
                downloader.download(entry["url"], target, md5=entry.get("md5"), control=progress.control)
            done += 1
            progress("downloading photographic materials", done, total)
    target=path_for("lighting","hdr")
    if not target.is_file():
        files=asset_sources.poly_haven("urban_street_01")
        entry=files["hdri"]["1k"]["hdr"]
        downloader.download(entry["url"],target,md5=entry.get("md5"),control=progress.control)
    progress("downloading photographic materials",total,total)
    import world_props
    props = world_props.acquire(progress)
    # Street lights, hydrants, benches, bins, poles and signals that Mapillary detected in street photos
    # (positions only). Needs the saved Mapillary token; refreshed every 30 days; skipped without a token.
    mapped = None
    try:
        import time
        import world_detail
        import world_furniture
        cache = world_furniture.cache_path()
        if not cache.is_file() or time.time() - cache.stat().st_mtime > 30 * 86400:
            mapped = world_furniture.fetch_mapillary(world_detail.AREAS['downtown']['bbox'], progress)
    except Exception as exc:  # noqa: BLE001 - photo materials are still useful without Mapillary
        mapped = 'skipped: ' + str(exc)[:160]
    # Rochester street kit (tools/roc_street): modelled once in Blender when it is installed.
    try:
        import world_street_kit
        kit = world_street_kit.build(progress)
        kit = {"props": len(kit["props"]), "bytes": kit["bytes"]}
    except Exception as exc:  # noqa: BLE001 - the Poly Haven props remain without Blender
        kit = "skipped: " + str(exc)[:160]
    return {"street_props": props["props"], "street_kit": kit, "mapillary_features": mapped, "material_maps": done, "environment": "urban_street_01", "provider": "Poly Haven", "license": "CC0"}
