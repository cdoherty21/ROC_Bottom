"""Unreal Editor Python: place the shared-world landmarks and props (optional, non-fatal).

Reads ``shared_world.json`` next to ``manifest.json`` (written by ROC Studio from
``world_shared.resolve``: the same document the browser build uses) and places one actor per
prop/landmark at its shared position, labelled with its stable ID and tagged with its asset ID:

* if ``assets[<asset id>].unreal.mesh`` names an installed Unreal static mesh (for example a
  high-detail model you made for the workstation build), that mesh is placed;
* otherwise the asset's primitive ``parts`` (engine basic shapes with flat colours) are placed
  as a stand-in, so the prop is visible and findable by ID until a real asset is assigned.

Street lamps and LiDAR trees are left to ``roc_streetscape.py`` (they come from the same
positions). Everything is created under the build's own generated folder; existing project
assets are never modified. ``plan()`` is pure Python and unit-tested outside Unreal.
"""
import json
import math
import os

SHAPES = {"cube": "/Engine/BasicShapes/Cube", "cylinder": "/Engine/BasicShapes/Cylinder",
          "sphere": "/Engine/BasicShapes/Sphere", "cone": "/Engine/BasicShapes/Cone"}
BASE_MATERIAL = "/Engine/BasicShapes/BasicShapeMaterial"
SKIP_LIBRARY = ("streetlight", "tree")  # placed by roc_streetscape from the same positions


def _world(p, ox, oy):
    h = p.get("heading") or 0.0
    return p["x"] + ox * math.cos(h) - oy * math.sin(h), p["y"] + ox * math.sin(h) + oy * math.cos(h)


def plan(doc):
    """Placements for every shared prop and landmark: [{id, asset, label, mesh|None, parts:[...]}];
    each part has location_cm, yaw_deg, scale and colour in Unreal units/axes (X east, Y = -north, Z up)."""
    assets = doc.get("assets", {})
    items = [dict(p, kind="prop") for p in doc.get("props", [])]
    for b in doc.get("buildings", {}).values():
        items += [dict(lm, kind="landmark") for lm in b.get("landmarks", [])]
    out = []
    for p in items:
        a = assets.get(p["asset"], {})
        u = a.get("unreal") or {}
        if u.get("library") in SKIP_LIBRARY and not u.get("mesh"):
            continue
        z0 = p.get("roof_z") if p.get("roof_z") is not None else (p.get("z") or 0.0)
        yaw = -math.degrees(p.get("heading") or 0.0)
        entry = {"id": p["id"], "asset": p["asset"], "label": p.get("label") or a.get("label"), "mesh": u.get("mesh"),
                 "location_cm": [round(p["x"] * 100, 1), round(-p["y"] * 100, 1), round(z0 * 100, 1)], "yaw_deg": round(yaw, 2), "parts": []}
        for part in u.get("parts", []):
            ox, oy, oz = part.get("offset", [0, 0, 0])
            if p.get("snap") == "wall":
                oy -= part.get("size", [0, 0, 0])[1] / 2  # flush against the wall face, in front of it
            x, y = _world(p, ox, oy)
            sx, sy, sz = part["size"]
            entry["parts"].append({"shape": part["shape"], "location_cm": [round(x * 100, 1), round(-y * 100, 1), round((z0 + oz) * 100, 1)],
                                   "yaw_deg": round(yaw, 2), "scale": [sx, sy, sz], "color": part.get("color", "#888888")})
        out.append(entry)
    return out


def _rgb(hex_color):
    h = hex_color.lstrip("#")
    return [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]


class SharedWorld:
    def __init__(self, u, manifest, here, dest):
        self.u, self.manifest, self.here, self.dest = u, manifest, here, dest
        self.report = {"placed": 0, "unreal_meshes": 0, "stand_ins": 0, "missing_meshes": [], "file": None}
        self.materials = {}

    def material(self, color):
        u = self.u
        if color in self.materials:
            return self.materials[color]
        name = "MI_ROC_Shared_" + color.lstrip("#").upper()
        folder = self.dest + "/SharedWorld/Materials"
        path = folder + "/" + name
        lib = u.EditorAssetLibrary
        mi = lib.load_asset(path) if lib.does_asset_exist(path) else None
        if mi is None:
            tools = u.AssetToolsHelpers.get_asset_tools()
            mi = tools.create_asset(name, folder, u.MaterialInstanceConstant, u.MaterialInstanceConstantFactoryNew())
            mi.set_editor_property("parent", lib.load_asset(BASE_MATERIAL))
            r, g, b = _rgb(color)
            u.MaterialEditingLibrary.set_material_instance_vector_parameter_value(mi, "Color", u.LinearColor(r, g, b, 1.0))
            lib.save_loaded_asset(mi)
        self.materials[color] = mi
        return mi

    def spawn(self, mesh, location, yaw, scale, label, tags):
        u = self.u
        actors = u.get_editor_subsystem(u.EditorActorSubsystem)
        actor = actors.spawn_actor_from_class(u.StaticMeshActor, u.Vector(*location), u.Rotator(0, 0, yaw))
        comp = actor.get_component_by_class(u.StaticMeshComponent)
        comp.set_static_mesh(mesh)
        actor.set_actor_scale3d(u.Vector(*scale))
        actor.set_actor_label(label)
        actor.set_folder_path("ROCBottom/SharedWorld")
        actor.tags = [u.Name(t) for t in tags]
        return actor, comp

    def apply(self):
        u = self.u
        file = os.path.join(self.here, "shared_world.json")
        if not os.path.isfile(file) or os.environ.get("ROC_SHARED_WORLD", "1") == "0":
            return self.report
        self.report["file"] = file
        doc = json.load(open(file, encoding="utf-8"))
        lib = u.EditorAssetLibrary
        for item in plan(doc):
            tags = ["ROCShared", item["id"], item["asset"]]
            mesh = lib.load_asset(item["mesh"]) if item["mesh"] and lib.does_asset_exist(item["mesh"]) else None
            if item["mesh"] and mesh is None:
                self.report["missing_meshes"].append(item["mesh"])
            if mesh is not None:
                self.spawn(mesh, item["location_cm"], item["yaw_deg"], [1, 1, 1], item["id"], tags)
                self.report["unreal_meshes"] += 1
            else:
                for k, part in enumerate(item["parts"]):
                    shape = lib.load_asset(SHAPES[part["shape"]])
                    _, comp = self.spawn(shape, part["location_cm"], part["yaw_deg"], part["scale"], f'{item["id"]}#{k}', tags)
                    comp.set_material(0, self.material(part["color"]))
                self.report["stand_ins"] += 1
            self.report["placed"] += 1
        with open(os.path.join(self.here, "shared-world-report.json"), "w", encoding="utf-8") as out:
            json.dump(self.report, out, indent=1)
        u.log(f"ROC shared world: {self.report['placed']} props/landmarks "
              f"({self.report['unreal_meshes']} Unreal meshes, {self.report['stand_ins']} primitive stand-ins).")
        return self.report
