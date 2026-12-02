"""Local CC0 photographic material library for downtown.
The public Poly Haven API is credited in Studio and gameplay.
"""
import downloader
import world_store as store
from tools import asset_sources

ASSETS = {"road": "asphalt_02", "walk": "concrete_pavement_02",
          "brick": "red_brick", "concrete": "concrete_wall_009", "stone": "concrete_brick_wall_001", "bark": "tree_bark_03"}
MAPS = {"color": "diff", "normal": "nor_gl", "rough": "rough"}

def path_for(role, channel):
    if role not in ASSETS or channel not in MAPS:
        return None
    return store.ROOT / "materials" / (role + "-" + channel + ".jpg")

def acquire(progress):
    total = len(ASSETS) * len(MAPS)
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
                entry = by_name[key]["1k"]["jpg"]
                # API supplies a checksum and CDN URL for the selected JPEG.
                downloader.download(entry["url"], target, md5=entry.get("md5"), control=progress.control)
            done += 1
            progress("downloading photographic materials", done, total)
    return {"material_maps": done, "provider": "Poly Haven", "license": "CC0"}
