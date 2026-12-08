"""ROC Bottom -> Unreal Engine 5 importer.  Run inside the Unreal Editor:

    Edit > Plugins: enable "Python Editor Script Plugin" (restart the editor), then
    Tools > Execute Python Script... > choose this file (it sits next to manifest.json).

Imports every chunk FBX listed in manifest.json into /Game/ROCBottom/<area>/<chunk>/,
enables Nanite and complex-as-simple collision on the meshes, and places one actor per mesh
at the chunk's real position (1 m = 100 Unreal units; north = -Y).  Re-running skips assets
that already exist.  Written for UE 5.1+ (EditorActorSubsystem); falls back to
EditorLevelLibrary on 5.0.  Not yet validated inside Unreal - check the log for warnings.
"""
import json
import os
import runpy

import unreal

HERE = os.path.dirname(os.path.abspath(__file__))
manifest = json.load(open(os.path.join(HERE, 'manifest.json'), encoding='utf-8'))
AREA = manifest['area'].replace(':', '_').replace('place-', 'Place_')
DEST = os.environ.get('ROC_UNREAL_ASSET_DEST') or f'/Game/ROCBottom/{AREA}'
assets = unreal.EditorAssetLibrary


def import_fbx(path, dest):
    task = unreal.AssetImportTask()
    task.filename = path
    task.destination_path = dest
    task.automated = True
    task.replace_existing = False
    task.save = True
    ui = unreal.FbxImportUI()
    ui.import_mesh = True
    ui.import_as_skeletal = False
    ui.import_materials = True
    ui.import_textures = True
    ui.import_animations = False
    ui.mesh_type_to_import = unreal.FBXImportType.FBXIT_STATIC_MESH
    data = ui.static_mesh_import_data
    data.combine_meshes = False
    data.auto_generate_collision = False
    data.generate_lightmap_u_vs = True
    data.import_uniform_scale = 1.0  # FBX already carries centimetre unit scale
    try:
        # Explicit post-import optimization handles eligible architecture only.
        data.build_nanite = False if os.environ.get('ROC_UNREAL_ASSET_DEST') else True
    except Exception:  # noqa: BLE001 - older engine versions
        pass
    task.options = ui
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return [p for p in task.imported_object_paths]


def spawn(mesh, location):
    # Explicitly create the actor class, then attach the imported mesh. The
    # generic object actor factory failed in headless UE 5.8 imports.
    rotation = unreal.Rotator(0, 0, 0)
    try:
        actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
        actor = actors.spawn_actor_from_class(unreal.StaticMeshActor, location, rotation)
    except AttributeError:
        actor = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.StaticMeshActor, location, rotation)
    if actor:
        component = actor.get_component_by_class(unreal.StaticMeshComponent)
        if not component:
            raise RuntimeError("StaticMeshActor has no mesh component.")
        component.set_static_mesh(mesh)
        component.set_collision_profile_name("BlockAll")
        actor.set_actor_enable_collision(True)
        actor.set_actor_label(mesh.get_name())
        actor.set_folder_path(f'ROCBottom/{AREA}')
    return actor


def main():
    chunks = manifest['chunks']
    placed = 0
    swapped = 0
    strict = bool(os.environ.get("ROC_UNREAL_ASSET_DEST"))
    matcher = None
    if strict and manifest.get("asset_matching") and os.environ.get("ROC_ASSET_MATCH", "1") != "0":
        module = runpy.run_path(os.path.join(HERE, "roc_asset_match.py"))
        matcher = module["Matcher"](unreal, manifest["asset_matching"], HERE)
    surfaces = None
    helper = os.path.join(HERE, "roc_pbr_materials.py")
    if os.path.isfile(helper) and os.environ.get("ROC_PBR_MATERIALS", "1") != "0":
        try:
            surfaces = runpy.run_path(helper)["Surfaces"](unreal)
        except Exception as exc:  # noqa: BLE001 - keep the original imported materials
            unreal.log_warning(f'ROC PBR materials unavailable: {exc}')
    with unreal.ScopedSlowTask(len(chunks), f'Importing ROC Bottom: {manifest["label"]}') as slow:
        if not strict:
            slow.make_dialog(True)
        for ch in chunks:
            if slow.should_cancel():
                break
            slow.enter_progress_frame(1, ch['id'])
            fbx = os.path.join(HERE, ch['fbx'])
            if not os.path.isfile(fbx):
                if strict:
                    raise RuntimeError(f'Missing FBX: {ch["id"]}')
                unreal.log_warning(f'Missing {fbx}; run the ROC Studio export with Blender installed.')
                continue
            dest = f'{DEST}/{ch["fbx"][:-4]}'
            paths = import_fbx(fbx, dest) if not assets.does_directory_have_assets(dest) else assets.list_assets(dest, recursive=False)
            x, y = ch['origin_m']
            location = unreal.Vector(x * 100.0, -y * 100.0, 0.0)
            count = 0
            for p in paths:
                mesh = assets.load_asset(p.split('.')[0])
                if not isinstance(mesh, unreal.StaticMesh):
                    continue
                body = mesh.get_editor_property('body_setup')
                if body:
                    body.set_editor_property('collision_trace_flag', unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
                if surfaces:
                    try:
                        swapped += surfaces.apply(mesh)
                    except Exception as exc:  # noqa: BLE001
                        unreal.log_warning(f'ROC PBR materials skipped for {mesh.get_name()}: {exc}')
                assets.save_loaded_asset(mesh)
                actor = spawn(mesh, location)
                if actor:
                    if matcher:
                        matcher.apply(actor, mesh)
                    placed += 1
                    count += 1
                elif strict:
                    raise RuntimeError(f'Failed to place imported mesh {mesh.get_name()} in {ch["id"]}')
            if strict and not count:
                raise RuntimeError(f'No static mesh actors placed for {ch["id"]}')
    if matcher:
        matcher.finish()
    props = os.path.join(HERE, "roc_streetscape.py")
    if os.path.isfile(props):
        try:  # optional: library street lights/trees in place of the generated modules
            runpy.run_path(props)["Streetscape"](unreal, manifest, HERE, DEST).apply()
        except Exception as exc:  # noqa: BLE001 - the generated modules remain
            unreal.log_warning(f'ROC streetscape library props skipped: {exc}')
    shared = os.path.join(HERE, "roc_shared_world.py")
    if os.path.isfile(shared):
        try:  # optional: shared-world landmarks/props (same IDs and positions as the browser build)
            runpy.run_path(shared)["SharedWorld"](unreal, manifest, HERE, DEST).apply()
        except Exception as exc:  # noqa: BLE001 - the imported city stays
            unreal.log_warning(f'ROC shared world props skipped: {exc}')
    water = os.path.join(HERE, "roc_water.py")
    if os.path.isfile(water):
        try:  # optional: translucent flow-mapped water, no collision on the surface, swim volumes
            runpy.run_path(water)["Water"](unreal, manifest, HERE, DEST).apply()
        except Exception as exc:  # noqa: BLE001 - the flat imported water stays
            unreal.log_warning(f'ROC water step skipped: {exc}')
    if surfaces:
        unreal.log(f'ROC PBR materials: {swapped} imported material slots made matte PBR.')
    unreal.log(f'ROC Bottom: placed {placed} meshes for {manifest["label"]} under {DEST}. '
               f'Aerial photos are a local reference copy; do not ship them in a game build.')


if __name__ == "__main__":
    main()


