"""Native UE editor integration, scoped to a new ROC-generated map.
No Python runtime gameplay, paid assets, or modifications to source library meshes.
"""
import json
import os
from pathlib import Path

def save_external_actors(u, map_path):
    helper = u.EditorLoadingAndSavingUtils
    relative = map_path.removeprefix("/Game/")
    prefixes = ("/Game/__ExternalActors__/" + relative + "/",
                "/Game/__ExternalObjects__/" + relative + "/")
    packages = [p for p in list(helper.get_dirty_content_packages())+list(helper.get_dirty_map_packages())
                if p.get_name().startswith(prefixes)]
    return not packages or helper.save_packages(packages, True)

def configure(u, folder, world, partition):
    report = {"schema":1,"world_partition":partition,"streaming_validated_in_game":False,
              "nanite":{"enabled":0,"failed":0,"skipped":0},"props":0,"pcg":"not_configured",
              "gameplay_module":"not_installed","warnings":[],"visual_review":"unverified"}
    actors = u.get_editor_subsystem(u.EditorActorSubsystem)
    manifest = json.loads((folder/"manifest.json").read_text(encoding="utf-8"))
    def warn(message):
        if len(report["warnings"]) < 40:
            report["warnings"].append(str(message)[:300])
        u.log_warning("ROC native: "+str(message)[:300])
    def place(cls, label, location=None, rotation=None, global_actor=False):
        actor = actors.spawn_actor_from_class(cls, location or u.Vector(), rotation or u.Rotator())
        if not actor:
            raise RuntimeError("Unable to place "+label)
        actor.set_actor_label(label)
        actor.set_folder_path("ROCBottom/Native")
        if partition and global_actor:
            actor.set_editor_property("is_spatially_loaded",False)
        return actor
    sun = place(u.DirectionalLight,"ROC Sun",rotation=u.Rotator(pitch=-45,yaw=35,roll=0),global_actor=True)
    sky = place(u.SkyLight,"ROC Skylight",global_actor=True)
    place(u.SkyAtmosphere,"ROC Atmosphere",global_actor=True)
    # Use movable dynamic lighting. Low-spec launch retains the existing cheap CVars.
    for actor, klass in ((sun,u.DirectionalLightComponent),(sky,u.SkyLightComponent)):
        try:
            actor.get_component_by_class(klass).set_editor_property("mobility",u.ComponentMobility.MOVABLE)
        except Exception as exc:
            warn("Dynamic light setting: "+str(exc))
    try:
        sky.get_component_by_class(u.SkyLightComponent).set_editor_property("real_time_capture",True)
    except Exception as exc:
        warn("Skylight real-time capture: "+str(exc))
    # Opt-in expensive mesh rebuild (workstation); only new generated opaque building meshes.
    if os.environ.get("ROC_NANITE","0") == "1":
        dest = os.environ.get("ROC_UNREAL_ASSET_DEST","") + "/"
        try:
            editor = u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
            seen = set()
            for actor in actors.get_all_level_actors():
                comp = actor.get_component_by_class(u.StaticMeshComponent)
                mesh = comp.get_editor_property("static_mesh") if comp else None
                if not mesh or not mesh.get_path_name().startswith(dest) or mesh.get_path_name() in seen:
                    continue
                seen.add(mesh.get_path_name())
                if "roc_osm" not in mesh.get_name().lower() or mesh.get_name().lower().startswith("sm_roc_"):
                    report["nanite"]["skipped"] += 1
                    continue
                try:
                    if not all(comp.get_material(i) and comp.get_material(i).get_base_material().get_editor_property("blend_mode")
                               == u.BlendMode.BLEND_OPAQUE for i in range(comp.get_num_materials())):
                        report["nanite"]["skipped"] += 1
                        continue
                    settings = editor.get_nanite_settings(mesh)
                    if not settings.get_editor_property("enabled"):
                        settings.set_editor_property("enabled",True)
                        editor.set_nanite_settings(mesh,settings,True)
                    if not editor.get_nanite_settings(mesh).get_editor_property("enabled"):
                        raise RuntimeError("Nanite setting did not persist")
                    if not u.EditorAssetLibrary.save_loaded_asset(mesh):
                        raise RuntimeError("Could not save Nanite mesh")
                    report["nanite"]["enabled"] += 1
                except Exception as exc:
                    report["nanite"]["failed"] += 1
                    warn(exc)
        except Exception as exc:
            warn("Nanite unavailable: "+str(exc))
    else:
        report["nanite"]["mode"]="disabled for laptop; set ROC_NANITE=1 on GPU workstation"
    # Local explicit opt-in only; source assets and the existing geography are untouched.
    path = os.environ.get("ROC_NATIVE_STREETLIGHT","")
    if path.startswith("/Game/ROCAssetLibrary/") and not "/ROCGenerated/" in path:
        mesh = u.EditorAssetLibrary.load_asset(path)
        if isinstance(mesh,u.StaticMesh):
            for item in manifest.get("native_plan",{}).get("props",[])[:160]:
                actor = None
                try:
                    actor = place(u.StaticMeshActor,"ROC_Prop_"+item["id"],u.Vector(*item["position_cm"]))
                    actor.get_component_by_class(u.StaticMeshComponent).set_static_mesh(mesh)
                    actor.set_actor_enable_collision(False)
                    report["props"] += 1
                except Exception as exc:
                    if actor:
                        actors.destroy_actor(actor)
                    warn(exc)
        else:
            warn("Configured streetlight is not a StaticMesh.")
    # Optional owner-authored PCG Blueprint with a real graph and bounded generation.
    # Do not invent a graph or claim that an empty volume produced assets.
    pcg_path = os.environ.get("ROC_PCG_BLUEPRINT","")
    if pcg_path.startswith("/Game/ROCAssetLibrary/"):
        actor = None
        try:
            cls = u.EditorAssetLibrary.load_blueprint_class(pcg_path)
            if not cls or not hasattr(u,"PCGComponent"):
                raise RuntimeError("Enable PCG plugin and supply a Blueprint with a PCG component.")
            x,y,z = manifest["playtest_spawn"]["position_cm"]
            actor = place(cls,"ROC_PCG_LibertyPole",u.Vector(x,y,z))
            component = actor.get_component_by_class(u.PCGComponent)
            if not component:
                raise RuntimeError("Configured Blueprint has no PCG component")
            # The Blueprint owns its graph, bounds and generation trigger. Generation may be asynchronous.
            report["pcg"]="configured_actor_placed; generation requires editor/runtime verification"
        except Exception as exc:
            if actor:
                actors.destroy_actor(actor)
            report["pcg"]="blocked"
            warn(exc)
    try:
        cls = u.load_class(None,"/Script/ROCNative.ROCGameplayDirector")
        if cls:
            actor = place(cls,"ROC Gameplay Director",global_actor=True)
            actor.set_editor_property("sun",sun)
            report["gameplay_module"]="director_placed; runtime test pending"
    except Exception as exc:
        warn("Optional ROCNative runtime plugin: "+str(exc))
    return report
