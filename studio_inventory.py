"""Inventory of existing local ROC assets, without new downloads."""
from urllib.parse import urlencode

import world_store as store
import world_detail as detail
import world_facades as facades
import world_materials as materials
import world_photo_cache as photos


def url(path, **params):
    return path + "?" + urlencode(params)


def inventory(focus=True):
    catalog = facades.catalog()
    records = list(catalog.get("buildings", {}).values())
    active = store.active()
    area_state = photos.development.current() if active else {}
    area = area_state.get("active")
    if focus:
        if not area:
            records = []
        elif area["mode"] == "spawn":
            records = facades.spawn_candidates(records, store.project(*detail.SPAWN))
        else:
            records = [b for b in records if b.get("owner_chunk") in area["chunks"]]
        if catalog.get("snapshot") != active:
            records = []
    ids = {b["id"] for b in records}
    chunks = area["chunks"] if focus and area else sorted({b["owner_chunk"] for b in records if b.get("owner_chunk")})
    images = []
    for key, item in facades.index().items():
        if focus and item.get("id") not in ids:
            continue
        file = facades.image_path(key)
        if file and file.is_file():
            images.append({"name": item.get("id", key) + " · wall photo", "kind": "Reviewed wall photo",
                           "url": url("/api/facade/photo", key=key), "bytes": file.stat().st_size,
                           "credit": item.get("source", "Source not recorded"),
                           "current": item.get("snapshot") == active})
    for role in materials.ASSETS:
        for channel in materials.MAPS:
            file = materials.path_for(role, channel)
            if file and file.is_file():
                images.append({"name": role + " · " + channel, "kind": "Reusable material",
                               "url": url("/api/material", role=role, channel=channel),
                               "bytes": file.stat().st_size, "credit": "Poly Haven (CC0); not building-specific"})
    for cid in chunks:
        file = detail.ortho_path(cid)
        if file and file.is_file():
            images.append({"name": cid, "kind": "Aerial photo", "url": url("/api/detail/ortho", id=cid),
                           "bytes": file.stat().st_size, "credit": "NYS imagery; local reference only"})
    candidates = {}
    for building in records:
        for ref in building.get("references", []):
            key = str(ref.get("image_id", ""))
            if key.isdigit():
                entry = candidates.setdefault(key, {"id": key, "captured_at": ref.get("captured_at"),
                    "url": "https://www.mapillary.com/app/?pKey=" + key, "buildings": []})
                if building["id"] not in entry["buildings"]:
                    entry["buildings"].append(building["id"])
    if chunks:
        for cid in chunks:
            for item in photos.discovered(cid) or []:
                if not isinstance(item,dict):
                    continue
                key = str(item.get("id",""))
                if photos.ID.fullmatch(key) and photos.inside(item, {"chunks":chunks}):
                    candidates.setdefault(key, {"id":key,"captured_at":item.get("captured_at"),
                        "url":"https://www.mapillary.com/app/?pKey="+key,"buildings":[]})
    # Native builds can cache photos without catalog-linked building records.
    # Display actual valid cached street-photo files in the selected chunk area.
    if chunks:
        for file in sorted(photos.root().glob("*.json")):
            if photos.ID.fullmatch(file.stem):
                meta=photos.cached(file.stem,{"chunks":chunks})
                if meta:
                    candidates.setdefault(file.stem,{"id":file.stem,
                        "captured_at":meta.get("captured_at"),"url":meta["source"],"buildings":[]})
    for key, entry in candidates.items():
        meta = photos.cached(key, None)
        entry["downloaded"] = bool(meta)
        if meta:
            images.append({"name": "Mapillary " + key, "kind": "Mapillary source photo",
                           "url": url("/api/studio/source-photo", id=key), "bytes": meta["bytes"],
                           "credit": meta["creator"] + " / Mapillary · " + meta["license"],
                           "source": meta["source"], "buildings": entry["buildings"]})
    return {"scope": "spawn" if focus else "downtown", "area_name": area["name"] if focus and area else "All downtown", "snapshot": catalog.get("snapshot"),
            "active_snapshot": active, "buildings": records, "chunks": chunks,
            "images": images, "references": list(candidates.values()),
            "note": "Downloaded Mapillary source photos are separate from reviewed wall photos and materials."}
