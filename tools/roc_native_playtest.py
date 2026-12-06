"""Add a third-person player to the independently exported downtown game level."""
import json
import math
import os

import unreal


GAME_MODES = ("/Game/ThirdPerson/Blueprints/BP_ThirdPersonGameMode",
              "/Game/ThirdPersonBP/Blueprints/ThirdPersonGameMode")


def use_template_game_mode(editor):
    """Use the Third Person template game mode for this level.

    UE 5.4+ templates add the WASD/mouse Enhanced Input mapping context in the template's
    player controller; with the bare GameModeBase the placed character cannot move.
    """
    for path in GAME_MODES:
        if unreal.EditorAssetLibrary.does_asset_exist(path):
            mode = unreal.EditorAssetLibrary.load_blueprint_class(path)
            if mode:
                editor.get_editor_world().get_world_settings().set_editor_property("default_game_mode", mode)
                return path
    unreal.log_warning("ROC Bottom: Third Person game mode not found; the character may not receive input.")
    return None


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(here, "manifest.json"), encoding="utf-8") as handle:
        manifest = json.load(handle)
    spawn = manifest.get("playtest_spawn")
    if not spawn:
        raise RuntimeError("Export downtown from ROC Studio again to prepare the Liberty Pole spawn.")
    subsystem = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    editor = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    actors = subsystem.get_all_level_actors()
    if any(a.get_class().get_name() == "Cesium3DTileset" for a in actors):
        raise RuntimeError("Open a separate native gameplay level and import the ROC Engine FBX chunks first.")
    folder = "ROCBottom/" + manifest["area"]
    terrain = [a for a in actors if str(a.get_folder_path()) == folder
               and "SM_ROC_Terrain" in a.get_actor_label()
               and spawn["chunk_name"] in a.get_actor_label()]
    if not terrain:
        raise RuntimeError("Import the downtown chunks using roc_import_ue5.py first. Spawn terrain is missing.")
    cls = None
    for path in ("/Game/ThirdPerson/Blueprints/BP_ThirdPersonCharacter",
                 "/Game/ThirdPersonBP/Blueprints/ThirdPersonCharacter"):
        if unreal.EditorAssetLibrary.does_asset_exist(path):
            cls = unreal.EditorAssetLibrary.load_blueprint_class(path)
            if cls:
                break
    if not cls:
        raise RuntimeError("Add the Third Person feature/content pack to this project first.")
    x, y, z = spawn["position_cm"]
    if not all(math.isfinite(v) for v in (x, y, z)):
        raise RuntimeError("Invalid exported spawn coordinates.")
    label = "ROC Liberty Pole - Native Character"
    tag = "ROCBottomNativePlaytest"
    managed = [a for a in actors if a.get_actor_label() == label]
    if len(managed) > 1 or (managed and tag not in [str(t) for t in managed[0].tags]):
        raise RuntimeError("Native character name conflict. Rename the existing actor.")
    # The independently exported terrain has collision from the normal FBX importer.
    start = unreal.Vector(x, y, z + 200)
    with unreal.ScopedEditorTransaction("ROC Bottom native downtown playtest"):
        if managed:
            pawn = managed[0]
            pawn.set_actor_location(start, False, True)
        else:
            pawn = subsystem.spawn_actor_from_class(cls, start, unreal.Rotator())
            if pawn is None:
                raise RuntimeError("Unable to create native playtest character.")
            pawn.set_actor_label(label)
            pawn.set_folder_path("ROCBottom/Playtest")
            pawn.set_editor_property("tags", [unreal.Name(tag)])
        pawn.set_editor_property("auto_possess_player", unreal.AutoReceiveInput.PLAYER0)
        use_template_game_mode(editor)
        if not os.environ.get("ROC_UNREAL_ASSET_DEST"):
            subsystem.set_selected_level_actors([pawn])
            editor.set_level_viewport_camera_info(
                start + unreal.Vector(-1200, 0, 800),
                unreal.Rotator(pitch=-20, yaw=0, roll=0))
    unreal.log("ROC Bottom: native Liberty Pole character placed. Save and Play to test actual exported terrain and buildings.")


if __name__ == "__main__":
    main()

