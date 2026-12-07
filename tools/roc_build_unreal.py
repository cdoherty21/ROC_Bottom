"""Unreal Editor Python commandlet entry point for a new generated playtest."""
import json
import os
import runpy
from pathlib import Path

import unreal


def main():
    folder = Path(os.environ["ROC_UNREAL_INPUT"])
    map_path = os.environ["ROC_UNREAL_MAP"]
    for command in filter(None, (c.strip() for c in os.environ.get("ROC_UNREAL_CVARS", "").split(","))):
        unreal.SystemLibrary.execute_console_command(None, command)
    levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    if unreal.EditorAssetLibrary.does_asset_exist(map_path):
        raise RuntimeError("Generated build map already exists.")
    # Fresh generated map only. Never convert or overwrite an existing user level.
    partition = os.environ.get("ROC_WORLD_PARTITION", "1") != "0"
    if not levels.new_level(map_path, partition):
        raise RuntimeError("Could not create generated gameplay level.")
    world = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    settings = world.get_world_settings()
    wp = settings.get_editor_property("world_partition")
    if partition:
        if not wp:
            raise RuntimeError("World Partition requested but new level has no partition.")
        try:
            wp.set_editor_property("enable_streaming", True)
            if not wp.get_editor_property("enable_streaming"):
                raise RuntimeError("World Partition streaming could not be enabled.")
        except Exception as exc:  # noqa: BLE001 - UE 5.8 no longer exposes the property to Python
            if "Failed to find property" not in str(exc):
                raise
            # A new World Partition level streams by default; keep that default.
            unreal.log_warning("ROC: World Partition 'enable_streaming' is not scriptable in this engine; "
                               "using the new level's default streaming setting.")
    settings.set_editor_property("force_no_precomputed_lighting", True)
    runpy.run_path(str(folder / "roc_import_ue5.py"), run_name="__main__")
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    helper = runpy.run_path(str(Path(__file__).with_name("roc_native_environment.py")))
    report = helper["configure"](unreal, folder, world, partition)
    runpy.run_path(str(folder / "roc_native_playtest.py"), run_name="__main__")
    # The placed starting pawn and global lights must not depend on a streaming cell.
    if partition:
        for actor in actors.get_all_level_actors():
            if actor.get_actor_label() == "ROC Liberty Pole - Native Character":
                actor.set_editor_property("is_spatially_loaded", False)
    if not levels.save_current_level():
        raise RuntimeError("Could not save generated gameplay level.")
    if partition and not helper["save_external_actors"](unreal, map_path):
        raise RuntimeError("Could not save World Partition external actor packages.")
    (folder / "native-features.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    (folder / "unreal-success.json").write_text(json.dumps({"map": map_path}), encoding="utf-8")


if __name__ == "__main__":
    main()
