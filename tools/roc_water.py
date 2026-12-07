"""Unreal Editor Python: rivers and falls for the ROC Bottom import (optional, non-fatal).

The Blender build exports, per chunk with water, ``SM_ROC_Water_<chunk>``: the estimated
water surface (world_water.py, from USGS LiDAR + OSM), with vertex colour R = foam,
G = falling water, B/A = flow east/north (0.5 = still, +-8 m/s). This step:

* builds one translucent master ``M_ROC_Water`` (silty Genesee brown, white water on foam and
  falls, two-phase flow-mapped ripples from the engine's example water normal map) and puts
  it on every water mesh;
* turns collision off on the water surfaces (the character falls into the water instead of
  walking on it) and keeps the riverbed (carved into the terrain mesh) as the floor;
* places a ``PhysicsVolume`` with ``water_volume`` set over each calm reach listed in
  manifest.json (``props.water_volumes``: rotated boxes from the riverbed to the surface), so
  the Character Movement component swims, floats with buoyancy and feels fluid friction. Falls
  have no volume: the character drops down them under gravity.

Reaches are boxes, so a volume can overlap a little bank below the water level; levels,
depths and speeds are estimates, not surveys. ROC_WATER=0 disables the step; the result is
written to ue5/water.json.
"""
import json
import os

MASTER = "/Game/ROCGenerated/Shared/M_ROC_Water"
NORMAL = "/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n"
DEEP = (0.10, 0.075, 0.045)    # linear: silty tea-brown (Commons photos of High Falls)
FOAM = (0.62, 0.56, 0.45)      # tan-white churned water
FLOW_COLOR = 8.0               # m/s mapped to vertex colour 0..1 (world_water.FLOW_COLOR)
TILE = 8.0                     # m per UV unit on the water mesh (tools/blender_build.py)
CYCLE = 4.0                    # s per flow-map phase


class Water:
    def __init__(self, u, manifest, here, dest):
        self.u, self.manifest, self.here, self.dest = u, manifest, here, dest
        self.report = {"material": None, "water_meshes": 0, "volumes": 0, "volume_errors": [], "status": None}

    def apply(self):
        u = self.u
        if os.environ.get("ROC_WATER", "1") == "0":
            return self.finish("disabled")
        actors = u.get_editor_subsystem(u.EditorActorSubsystem)
        water = [a for a in actors.get_all_level_actors() if a.get_actor_label().startswith("SM_ROC_Water_")]
        mat = None
        try:
            mat = self.master()
            self.report["material"] = MASTER
        except Exception as exc:  # noqa: BLE001 - keep the imported flat material
            u.log_warning(f"ROC water material skipped: {exc}")
            self.report["material"] = f"failed: {exc}"
        for actor in water:
            comp = actor.get_component_by_class(u.StaticMeshComponent)
            if not comp:
                continue
            comp.set_collision_profile_name("NoCollision")
            comp.set_collision_enabled(u.CollisionEnabled.NO_COLLISION)
            actor.set_actor_enable_collision(False)
            comp.set_editor_property("cast_shadow", False)
            if mat:
                mesh = comp.static_mesh
                for i, slot in enumerate(mesh.get_editor_property("static_materials")):
                    if slot.material_interface and slot.material_interface.get_name().startswith("M_ROC_Water"):
                        comp.set_material(i, mat)
            actor.set_folder_path("ROCBottom/Water")
            self.report["water_meshes"] += 1
        for ch in self.manifest["chunks"]:
            x0, y0 = ch["origin_m"]
            for k, vol in enumerate((ch.get("props") or {}).get("water_volumes") or []):
                try:
                    self.volume(actors, ch, x0, y0, k, vol)
                except Exception as exc:  # noqa: BLE001
                    self.report["volume_errors"].append(f"{ch['id']}#{k}: {exc}")
        return self.finish("water placed")

    def volume(self, actors, ch, x0, y0, k, vol):
        u = self.u
        cx, cy, yaw, length, width, bottom, surface = vol
        centre = u.Vector((x0 + cx) * 100.0, -(y0 + cy) * 100.0, (bottom + surface) / 2 * 100.0)
        actor = actors.spawn_actor_from_class(u.PhysicsVolume, centre, u.Rotator(0, 0, -yaw))
        if not actor:
            raise RuntimeError("PhysicsVolume could not be spawned")
        # The volume actor factory gives a 200 uu cube brush; scale it to the reach.
        origin, extent = actor.get_actor_bounds(False)
        if extent.x < 1 or extent.z < 1:
            actors.destroy_actor(actor)
            raise RuntimeError("PhysicsVolume has no brush (volume factory unavailable)")
        actor.set_actor_scale3d(u.Vector(length * 50.0 / extent.x, width * 50.0 / extent.y, (surface - bottom) * 50.0 / extent.z))
        actor.set_editor_property("water_volume", True)
        actor.set_editor_property("fluid_friction", 0.3)
        actor.set_editor_property("priority", 1)
        actor.set_actor_label(f"ROC_Water_Volume_{ch['fbx'][:-4]}_{k}")
        actor.set_folder_path("ROCBottom/Water")
        self.report["volumes"] += 1

    # -- material -----------------------------------------------------------------------
    def master(self):
        u = self.u
        lib = u.EditorAssetLibrary
        if lib.does_asset_exist(MASTER):
            return lib.load_asset(MASTER)
        edit = u.MaterialEditingLibrary
        folder, name = MASTER.rsplit("/", 1)
        mat = u.AssetToolsHelpers.get_asset_tools().create_asset(name, folder, u.Material, u.MaterialFactoryNew())
        mat.set_editor_property("blend_mode", u.BlendMode.BLEND_TRANSLUCENT)
        mat.set_editor_property("two_sided", True)
        try:
            mat.set_editor_property("translucency_lighting_mode", u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
        except Exception:  # noqa: BLE001 - older engines
            pass
        def node(cls, x, y, **props):
            n = edit.create_material_expression(mat, getattr(u, cls), x, y)
            for k, v in props.items():
                n.set_editor_property(k, v)
            return n

        def link(a, out, b, inp):
            edit.connect_material_expressions(a, out, b, inp)

        def binop(cls, a, b, x, y, a_out="", b_out=""):
            n = node(cls, x, y)
            link(a, a_out, n, "A")
            link(b, b_out, n, "B")
            return n

        def const(v, x, y):
            return node("MaterialExpressionConstant", x, y, r=v)

        vc = node("MaterialExpressionVertexColor", -1800, 0)
        uv = node("MaterialExpressionTextureCoordinate", -1800, 300)
        time = node("MaterialExpressionTime", -1800, 500)
        # flow (UV per second) = (vertex colour B, A * 2 - 1) * FLOW_COLOR / TILE
        flow_raw = node("MaterialExpressionComponentMask", -1600, 100, r=False, g=False, b=True, a=True)
        link(vc, "", flow_raw, "")
        flow = binop("MaterialExpressionMultiply", binop("MaterialExpressionSubtract", flow_raw, const(.5, -1600, 220), -1450, 100),
                     const(2 * FLOW_COLOR / TILE, -1450, 220), -1300, 100)
        # Unreal V runs south on our mesh (Y is flipped): negate the north component.
        flow = binop("MaterialExpressionMultiply", flow, node("MaterialExpressionConstant2Vector", -1300, 220, r=1.0, g=-1.0), -1150, 100)
        cycle = binop("MaterialExpressionMultiply", time, const(1.0 / CYCLE, -1650, 560), -1500, 500)
        phase0 = node("MaterialExpressionFrac", -1350, 480)
        link(cycle, "", phase0, "")
        phase1 = node("MaterialExpressionFrac", -1350, 600)
        link(binop("MaterialExpressionAdd", cycle, const(.5, -1500, 650), -1420, 620), "", phase1, "")
        tex = u.EditorAssetLibrary.load_asset(NORMAL)
        samples = []
        for i, (phase, offset) in enumerate(((phase0, 0.0), (phase1, .37))):
            shift = binop("MaterialExpressionMultiply", flow, binop("MaterialExpressionMultiply", phase, const(CYCLE, -1200, 700 + 100 * i), -1100, 650 + 100 * i), -950, 150 + 250 * i)
            coord = binop("MaterialExpressionSubtract", binop("MaterialExpressionAdd", uv, const(offset, -950, 400 + 250 * i), -850, 300 + 250 * i), shift, -750, 200 + 250 * i)
            smp = node("MaterialExpressionTextureSample", -550, 200 + 250 * i, texture=tex, sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
            link(coord, "", smp, "UVs")
            samples.append(smp)
        # Blend weight between the two phases: |phase0 - 0.5| * 2 (each sample fades out as it resets).
        absn = node("MaterialExpressionAbs", -1050, 1000)
        link(binop("MaterialExpressionSubtract", phase0, const(.5, -1250, 1060), -1150, 1000), "", absn, "")
        weight = binop("MaterialExpressionMultiply", absn, const(2.0, -950, 1060), -900, 1000)
        normal = node("MaterialExpressionLinearInterpolate", -300, 300)
        link(samples[0], "RGB", normal, "A")
        link(samples[1], "RGB", normal, "B")
        link(weight, "", normal, "Alpha")
        # Calmer ripples on white water: flatten toward (0, 0, 1) where foam is high.
        foam = node("MaterialExpressionComponentMask", -1600, -200, r=True, g=False, b=False, a=False)
        link(vc, "", foam, "")
        steep = node("MaterialExpressionComponentMask", -1600, -320, r=False, g=True, b=False, a=False)
        link(vc, "", steep, "")
        white = binop("MaterialExpressionMax", foam, steep, -1400, -250)
        color = node("MaterialExpressionLinearInterpolate", -300, -250)
        link(node("MaterialExpressionConstant3Vector", -600, -350, constant=u.LinearColor(*DEEP, 1)), "", color, "A")
        link(node("MaterialExpressionConstant3Vector", -600, -250, constant=u.LinearColor(*FOAM, 1)), "", color, "B")
        link(white, "", color, "Alpha")
        edit.connect_material_property(color, "", u.MaterialProperty.MP_BASE_COLOR)
        opacity = node("MaterialExpressionLinearInterpolate", -300, -100)
        link(const(.86, -500, -120), "", opacity, "A")
        link(const(1.0, -500, -60), "", opacity, "B")
        link(white, "", opacity, "Alpha")
        edit.connect_material_property(opacity, "", u.MaterialProperty.MP_OPACITY)
        rough = node("MaterialExpressionLinearInterpolate", -300, 50)
        link(const(.04, -500, 30), "", rough, "A")
        link(const(.55, -500, 90), "", rough, "B")
        link(white, "", rough, "Alpha")
        edit.connect_material_property(rough, "", u.MaterialProperty.MP_ROUGHNESS)
        flat = node("MaterialExpressionLinearInterpolate", -100, 300)
        link(normal, "", flat, "A")
        link(node("MaterialExpressionConstant3Vector", -300, 450, constant=u.LinearColor(0, 0, 1, 1)), "", flat, "B")
        link(binop("MaterialExpressionMultiply", white, const(.6, -500, 520), -300, 520), "", flat, "Alpha")
        edit.connect_material_property(flat, "", u.MaterialProperty.MP_NORMAL)
        edit.recompile_material(mat)
        lib.save_loaded_asset(mat)
        return mat

    def finish(self, status):
        self.report["status"] = status
        try:
            with open(os.path.join(self.here, "water.json"), "w", encoding="utf-8") as fh:
                json.dump(self.report, fh, indent=1)
        except OSError:
            pass
        self.u.log(f"ROC water: {status}; meshes {self.report['water_meshes']}, volumes {self.report['volumes']}, "
                   f"volume errors {len(self.report['volume_errors'])}")
        return self.report
