"""Unreal Editor Python: catalogue CitySample modular building kits (read-only).

For every ``Kit_Bldg_*`` folder: the wall, corner, column and entrance module meshes with
their local bounds in centimetres, and the kit's own ``M_Bldg_*`` material names (body
material and colour words). Nothing in the project is modified. Run standalone with
ROC_KIT_CATALOG=<output.json>, or call ``build(unreal)`` from the asset matcher.
"""
import json
import os
import re

ROOT = "/Game/CitySampleBuildings/Building"


def role(name):
    m = re.search(r"_(Wall|CornerExL|CornerExR|CornerEx|CornerInL|CornerInR|CornerIn|Column|Entrance|Rotunda)_(\d+)", name)
    return (m.group(1), int(m.group(2))) if m else (None, None)


def build(u, root=ROOT):
    lib = u.EditorAssetLibrary
    kits = {}
    if not lib.does_directory_exist(root):
        return {"schema": 1, "kits": kits}
    for path in lib.list_assets(root, recursive=True, include_folder=False):
        parts = path.split("/")
        kit = next((p for p in parts if p.lower().startswith("kit_bldg_")), None)
        if not kit:
            continue
        entry = kits.setdefault(kit, {"folder": "/".join(parts[:parts.index(kit) + 1]),
                                      "modules": [], "materials": []})
        leaf = parts[-1].split(".")[0]
        if "/Material/" in path and leaf.startswith("M_Bldg_"):
            entry["materials"].append(leaf)
            continue
        if "/Mesh/" not in path:
            continue
        kind, index = role(leaf)
        if not kind or kind not in ("Wall", "CornerEx", "Entrance"):
            continue
        data = lib.find_asset_data(path)
        if str(data.asset_class_path.asset_name) != "StaticMesh":
            continue
        mesh = lib.load_asset(path.split(".")[0])
        box = mesh.get_bounding_box()
        module = {"path": mesh.get_path_name(), "kind": kind, "index": index,
                  "min": [box.min.x, box.min.y, box.min.z], "max": [box.max.x, box.max.y, box.max.z]}
        if kind == "Wall":
            # Each wall slot is a per-mesh instance of a kit M_Bldg_* material: the parent
            # names say what the wall is actually made of (brick colour, glass share).
            parents = []
            for slot in mesh.get_editor_property("static_materials"):
                mat = slot.material_interface
                while mat is not None and isinstance(mat, u.MaterialInstance) \
                        and not mat.get_name().startswith("M_Bldg_"):
                    mat = mat.get_editor_property("parent")
                parents.append(mat.get_name() if mat is not None else None)
            module["slot_parents"] = parents
        entry["modules"].append(module)
    for entry in kits.values():
        entry["materials"].sort()
    return {"schema": 1, "kits": kits}


if __name__ == "__main__":
    import unreal
    result = build(unreal)
    out = os.environ["ROC_KIT_CATALOG"]
    with open(out, "w", encoding="utf-8") as handle:
        json.dump(result, handle, indent=1)
    unreal.log(f"ROC kit catalog: {len(result['kits'])} kits written to {out}")
