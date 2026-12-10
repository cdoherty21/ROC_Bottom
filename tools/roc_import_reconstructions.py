"""Place RealityScan building models (world_realityscan.py) in the open Unreal level.

Run inside the Unreal Editor (Python Editor Script Plugin enabled):

    Tools > Execute Python Script... > tools/roc_import_reconstructions.py

or headless: ``UnrealEditor-Cmd <project> -ExecutePythonScript="tools/roc_import_reconstructions.py"``.
The reconstruction index is read from ROC_RECON_INDEX, else ROC_WORLD_ROOT/reconstruction/index.json, else
data/world/reconstruction/index.json next to this repository.

Only models that passed the automated quality gate and were not rejected in visual review are imported
(ROC_RECON_SHOW_PREVIEW=1 imports every complete model, for review).  LOD0 carries UCX_ convex collision
pieces cut from the footprint; LOD1 and LOD2 are added as mesh LODs.  Actors stand at the footprint centroid
on the LiDAR ground (1 m = 100 Unreal units; X east, Y = -north, Z up), tagged ``roc_recon`` and the OSM ID.
Every other building keeps its asset-matched or procedural Unreal mesh.  Re-running skips existing assets.
"""
import json
import os
from pathlib import Path

import unreal

REPO = Path(__file__).resolve().parents[1]
DEST = os.environ.get('ROC_RECON_UNREAL_DEST', '/Game/ROCBottom/RealityScan')


def index_path():
    if os.environ.get('ROC_RECON_INDEX'):
        return Path(os.environ['ROC_RECON_INDEX'])
    root = Path(os.environ.get('ROC_WORLD_ROOT', REPO / 'data' / 'world'))
    return root / 'reconstruction' / 'index.json'


def chosen(index):
    show = os.environ.get('ROC_RECON_SHOW_PREVIEW') == '1'
    for fid, rec in sorted((index.get('buildings') or {}).items()):
        if rec.get('state') != 'complete' or rec.get('review') == 'rejected':
            continue
        if show or (rec.get('gate') or {}).get('passed'):
            yield fid, rec


def import_fbx(path, dest, name):
    task = unreal.AssetImportTask()
    task.filename = str(path)
    task.destination_path = dest
    task.destination_name = name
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
    data.combine_meshes = True
    data.auto_generate_collision = False      # UCX_ pieces in the file are the collision
    data.generate_lightmap_u_vs = True
    data.import_uniform_scale = 1.0
    task.options = ui
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    return list(task.imported_object_paths)


def add_lod(mesh, level, path):
    try:
        sub = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
        return sub.import_lod(mesh, level, str(path))
    except AttributeError:
        return unreal.EditorStaticMeshLibrary.import_lod(mesh, level, str(path))


def spawn(mesh, location, label, fid):
    try:
        actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
        actor = actors.spawn_actor_from_class(unreal.StaticMeshActor, location, unreal.Rotator(0, 0, 0))
    except AttributeError:
        actor = unreal.EditorLevelLibrary.spawn_actor_from_class(unreal.StaticMeshActor, location, unreal.Rotator(0, 0, 0))
    comp = actor.get_component_by_class(unreal.StaticMeshComponent)
    comp.set_static_mesh(mesh)
    comp.set_collision_profile_name('BlockAll')
    actor.set_actor_label(label)
    actor.tags = [unreal.Name('roc_recon'), unreal.Name(fid)]
    return actor


def main():
    path = index_path()
    if not path.is_file():
        unreal.log_warning(f'ROC: no reconstruction index at {path}; run the RealityScan job in ROC Studio first.')
        return
    index = json.loads(path.read_text(encoding='utf-8'))
    placed = 0
    for fid, rec in chosen(index):
        folder = Path(rec['folder']) / 'blender'
        pivot = (rec.get('stats') or {}).get('pivot')
        lod0 = folder / f'{fid}_LOD0.fbx'
        if not pivot or not lod0.is_file():
            unreal.log_warning(f'ROC: {fid} has no FBX/pivot; skipped')
            continue
        name = 'SM_' + fid.replace('-', '_')
        asset = f'{DEST}/{name}'
        if not unreal.EditorAssetLibrary.does_asset_exist(asset):
            import_fbx(lod0, DEST, name)
        mesh = unreal.EditorAssetLibrary.load_asset(asset)
        if not mesh:
            unreal.log_warning(f'ROC: import of {lod0} failed')
            continue
        for level in (1, 2):
            f = folder / f'{fid}_LOD{level}.fbx'
            if f.is_file() and mesh.get_num_lods() <= level:
                add_lod(mesh, level, f)
        unreal.EditorAssetLibrary.save_loaded_asset(mesh)
        x, y, z = pivot
        spawn(mesh, unreal.Vector(x * 100.0, -y * 100.0, z * 100.0), f'RealityScan {rec.get("name") or fid}', fid)
        placed += 1
    unreal.log(f'ROC: placed {placed} RealityScan building models from {path}')


main()
