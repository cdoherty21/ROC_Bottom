"""Unreal Editor Python: swap generated street props for installed library meshes (optional).

The export always carries simple generated modules: one street-light mesh per chunk
(``SM_ROC_Lamps_<chunk>``) and one tree mesh per chunk (``SM_ROC_Trees_<chunk>``), placed at
the positions listed per chunk in manifest.json (``props``). If the Unreal project has a
licensed library with real street lights or trees (for example the full City Sample project
or Megascans/Fab trees), this places one actor of that mesh at every listed position, scaled
to the measured tree height or an 8 m light, and removes the generated module actor.
Nothing is downloaded or modified in the library; ROC_LIBRARY_PROPS=0 disables the swap.

The City Sample Buildings pack has no street lights or trees, so with only that pack the
generated modules stay. Choice is by asset name, not appearance: review the result.
"""
import json
import os
import re

KINDS = {
    "lamps": (re.compile(r"street_?light|street_?lamp|lamp_?post|light_?pole|streetlight", re.I),
              re.compile(r"wall|bldg|interior|ceiling|desk|decal|broken|destroy", re.I)),
    "trees": (re.compile(r"(^|_)(tree|maple|oak|elm|linden|honey_?locust|london_?plane|sycamore)(_|\d|$)", re.I),
              re.compile(r"stump|branch|leaf|leaves|log|bark|dead|fallen|card|impostor|billboard|street", re.I)),
}
SKIP_ROOTS = ("/Game/ROCGenerated", "/Game/ROCBottom", "/Engine", "/Game/CitySampleBuildings/Building")
LAMP_HEIGHT = 8.0  # m


def pick(names, kind):
    """Most specific matching object path for a prop kind (pure; unit-tested)."""
    want, avoid = KINDS[kind]
    found = []
    for path in names:
        if path.startswith(SKIP_ROOTS):
            continue
        name = path.rsplit("/", 1)[-1].split(".")[0]
        if want.search(name) and not avoid.search(name):
            found.append((not name.upper().startswith("SM_"), len(name), path))
    return sorted(found)[0][2] if found else None


class Streetscape:
    def __init__(self, u, manifest, here, dest):
        self.u, self.manifest, self.here, self.dest = u, manifest, here, dest
        self.report = {"lamps": None, "trees": None, "placed": {"lamps": 0, "trees": 0}, "replaced_actors": 0}

    def library(self):
        registry = self.u.AssetRegistryHelpers.get_asset_registry()
        assets = registry.get_assets_by_class(self.u.TopLevelAssetPath("/Script/Engine", "StaticMesh"))
        return [str(a.package_name) + "." + str(a.asset_name) for a in assets]

    def apply(self):
        u = self.u
        if os.environ.get("ROC_LIBRARY_PROPS", "1") == "0":
            return self.finish("disabled")
        names = self.library()
        meshes = {}
        # An owner-chosen streetlight (ROC_NATIVE_STREETLIGHT, placed by roc_native_environment
        # from the native plan) takes precedence: no name-based lamp pick, no generated lamps.
        explicit_lamp = bool(os.environ.get("ROC_NATIVE_STREETLIGHT"))
        if explicit_lamp:
            self.remove_generated("SM_ROC_Lamps_")
        for kind in KINDS:
            if kind == "lamps" and explicit_lamp:
                continue
            path = pick(names, kind)
            self.report[kind] = path
            if path:
                mesh = u.EditorAssetLibrary.load_asset(path.split(".")[0])
                if isinstance(mesh, u.StaticMesh):
                    meshes[kind] = mesh
        if not meshes:
            return self.finish("no library street lights or trees installed; generated modules kept")
        actors = u.get_editor_subsystem(u.EditorActorSubsystem)
        labels = {a.get_actor_label(): a for a in actors.get_all_level_actors()}
        for ch in self.manifest["chunks"]:
            props = ch.get("props") or {}
            name = ch["fbx"][:-4]
            x0, y0 = ch["origin_m"]
            for kind, module in (("lamps", "SM_ROC_Lamps_"), ("trees", "SM_ROC_Trees_")):
                mesh, items = meshes.get(kind), props.get(kind) or []
                generated = labels.get(module + name)
                if not mesh or not items or not generated:
                    continue
                height = self.height(mesh)
                for item in items:
                    x, y = x0 + item[0], y0 + item[1]
                    # Last value: ground height in metres (relative to elev_ref, like the meshes).
                    z = item[-1] * 100.0
                    if kind == "lamps":
                        scale, yaw = LAMP_HEIGHT / height, -item[2]
                    else:
                        scale, yaw = item[2] / height, (round(x) * 7919 + round(y) * 104729) % 360
                    scale = max(.3, min(3.0, scale))
                    actor = actors.spawn_actor_from_object(mesh, u.Vector(x * 100, -y * 100, z), u.Rotator(0, yaw, 0))
                    if actor:
                        actor.set_actor_scale3d(u.Vector(scale, scale, scale))
                        actor.set_folder_path(f"ROCBottom/Streetscape/{kind}")
                        self.report["placed"][kind] += 1
                actors.destroy_actor(generated)
                self.report["replaced_actors"] += 1
        return self.finish("library props placed")

    def remove_generated(self, prefix):
        actors = self.u.get_editor_subsystem(self.u.EditorActorSubsystem)
        for actor in actors.get_all_level_actors():
            if actor.get_actor_label().startswith(prefix):
                actors.destroy_actor(actor)
                self.report["replaced_actors"] += 1

    def height(self, mesh):
        box = mesh.get_bounding_box()
        return max(1.0, (box.max.z - box.min.z) / 100.0)

    def finish(self, status):
        self.report["status"] = status
        try:
            with open(os.path.join(self.here, "streetscape.json"), "w", encoding="utf-8") as fh:
                json.dump(self.report, fh, indent=1)
        except OSError:
            pass
        self.u.log(f"ROC streetscape: {status}; {self.report['placed']}")
        return self.report
