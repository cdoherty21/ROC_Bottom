import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import unreal_bridge as bridge


class UnrealBridgeTests(unittest.TestCase):
    def test_project_override_and_saved_preview(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / "ROC_Bottom.uproject"
            project.write_text("{}")
            (project.parent / "Content").mkdir()
            (project.parent / "Content" / "ROC_Bottom.umap").touch()
            with patch.dict("os.environ", {"ROC_UNREAL_PROJECT": str(project)}):
                self.assertEqual(bridge.project_path(), project.resolve())
                self.assertEqual(bridge.preview_map(project), "/Game/ROC_Bottom")

    def test_save_connection_persists_only_valid_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            project = folder / "ROC_Bottom.uproject"
            project.write_text("{}")
            editor = folder / "UnrealEditor.exe"
            editor.touch()
            with patch.object(bridge, "root", return_value=folder), patch.object(bridge, "STATE", {"state":"idle"}):
                bridge.save_connection("project", str(project))
                bridge.save_connection("editor", str(editor))
                self.assertEqual(bridge.project_path(), project.resolve())
                self.assertEqual(bridge.editor_path(project), editor.resolve())
                with self.assertRaises(ValueError):
                    bridge.save_connection("editor", str(project))
                self.assertEqual(bridge.editor_path(project), editor.resolve())

    def test_latest_requires_successful_map_on_disk(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            project = folder / "Game.uproject"
            record = {"project": str(project), "map": "/Game/ROCGenerated/Build_1/LibertyPole"}
            (folder / "latest.json").write_text(json.dumps(record))
            with patch.object(bridge, "root", return_value=folder):
                self.assertIsNone(bridge.latest(project))
                level = folder / "Content" / "ROCGenerated" / "Build_1" / "LibertyPole.umap"
                level.parent.mkdir(parents=True)
                level.touch()
                self.assertEqual(bridge.latest(project), record)

    def test_play_uses_fixed_project_map_and_flags(self):
        project = Path("/example/ROC_Bottom.uproject")
        editor = Path("/example/UnrealEditor.exe")
        with patch.object(bridge, "project_path", return_value=project), \
             patch.object(bridge, "editor_path", return_value=editor), \
             patch.object(bridge, "require_editor_closed"), \
             patch.object(bridge, "latest", return_value={"map":"/Game/ROCGenerated/Build_1/LibertyPole"}), \
             patch.object(bridge.subprocess, "Popen") as launch, \
             patch.object(bridge, "STATE", {"state":"idle"}), patch.object(bridge, "PROCESS", None):
            bridge.start("play")
            args = launch.call_args.args[0]
            self.assertEqual(args[:3], [str(editor), str(project), "/Game/ROCGenerated/Build_1/LibertyPole"])
            self.assertIn("-game", args)

