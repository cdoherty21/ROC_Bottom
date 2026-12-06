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
    if not levels.new_level(map_path):
        raise RuntimeError("Could not create generated gameplay level.")
    runpy.run_path(str(folder / "roc_import_ue5.py"), run_name="__main__")
    actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    # Standard lighting for the independent local test environment.
    actors.spawn_actor_from_class(unreal.DirectionalLight, unreal.Vector(),
                                  unreal.Rotator(pitch=-45, yaw=35, roll=0))
    actors.spawn_actor_from_class(unreal.SkyLight, unreal.Vector(), unreal.Rotator())
    actors.spawn_actor_from_class(unreal.SkyAtmosphere, unreal.Vector(), unreal.Rotator())
    runpy.run_path(str(folder / "roc_native_playtest.py"), run_name="__main__")
    if not levels.save_current_level():
        raise RuntimeError("Could not save generated gameplay level.")
    (folder / "unreal-success.json").write_text(json.dumps({"map": map_path}), encoding="utf-8")


if __name__ == "__main__":
    main()
