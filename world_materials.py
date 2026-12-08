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
    return {"street_props": props["props"], "material_maps": done, "environment": "urban_street_01", "provider": "Poly Haven", "license": "CC0"}
