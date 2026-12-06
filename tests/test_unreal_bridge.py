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
            with patch.dict("os.environ", {"ROC_UNREAL_PROJECT": str(project)}), patch.object(bridge, "settings", return_value={}):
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

    def test_retry_reuses_matching_completed_fbx_stage(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            stage = folder / "Build_123" / "ue5"
            stage.mkdir(parents=True)
            manifest = {"snapshot":"snap", "playtest_spawn":{"position_cm":[0,0,0]},
                        "chunks":[{"id":"256:-3:1","fbx":"256_m3_1.fbx"}],
                        "asset_matching":{"schema":1,"buildings":[]}}
            (stage / "manifest.json").write_text(json.dumps(manifest))
            (stage / "256_m3_1.fbx").write_bytes(b"fbx")
            scope = {"snapshot":"snap","active":{"mode":"spawn","chunks":["256:-3:1"]}}
            with patch.object(bridge, "root", return_value=folder):
                self.assertEqual(bridge.retry_source(scope), stage)
                result = bridge.stage_retry(stage, folder / "Build_retry")
                self.assertEqual((result / "256_m3_1.fbx").read_bytes(), b"fbx")
                self.assertTrue((result / "roc_import_ue5.py").is_file())
                self.assertTrue((result / "roc_asset_match.py").is_file())
                old = dict(manifest)
                old.pop("asset_matching")
                (stage / "manifest.json").write_text(json.dumps(old))
                # Both the original stage and its valid retry copy are discoverable.
                (result / "manifest.json").write_text(json.dumps(old))
                self.assertIsNone(bridge.retry_source(scope))
                (stage / "manifest.json").write_text(json.dumps(manifest))
                (result / "manifest.json").write_text(json.dumps(manifest))
                self.assertIsNone(bridge.retry_source(dict(scope, snapshot="other")))
                (stage / "256_m3_1.fbx").unlink()
                (result / "256_m3_1.fbx").unlink()
                self.assertIsNone(bridge.retry_source(scope))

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

    def test_play_on_integrated_gpu_turns_off_lumen(self):
        project = Path("/example/ROC_Bottom.uproject")
        editor = Path("/example/UnrealEditor.exe")
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp) / "unreal.log"
            log.write_text("LogD3D11RHI: Integrated GPU (iGPU): true")
            with patch.object(bridge, "project_path", return_value=project),                  patch.object(bridge, "editor_path", return_value=editor),                  patch.object(bridge, "require_editor_closed"),                  patch.object(bridge, "latest", return_value={"map":"/Game/ROCGenerated/Build_1/LibertyPole", "log": str(log)}),                  patch.object(bridge.subprocess, "Popen") as launch,                  patch.object(bridge, "STATE", {"state":"idle"}), patch.object(bridge, "PROCESS", None):
                bridge.start("play")
                args = launch.call_args.args[0]
                self.assertIn("-ExecCmds=" + bridge.LOW_SPEC_CVARS, args)
                self.assertIn("r.DynamicGlobalIlluminationMethod 0", bridge.LOW_SPEC_CVARS)
            log.write_text("LogD3D11RHI: Integrated GPU (iGPU): false")
            self.assertFalse(bridge.integrated_gpu({"log": str(log)}))
            self.assertFalse(bridge.integrated_gpu({}))

    def test_gpu_lost_detects_driver_timeout_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp) / "engine.log"
            log.write_text("x" * 300000 + "\nLogD3D11RHI: Error: Result failed with error "
                           "DXGI_ERROR_DEVICE_REMOVED DXGI_ERROR_DEVICE_HUNG\n")
            self.assertTrue(bridge.gpu_lost(log))
            log.write_text("LogPython: Error: Traceback\n")
            self.assertFalse(bridge.gpu_lost(log))
            self.assertFalse(bridge.gpu_lost(Path(tmp) / "missing.log"))
        self.assertIn("r.Shadow.Virtual.Enable 0", bridge.LOW_SPEC_CVARS)

    def test_kit_catalog_runs_headless_once_per_revision(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with patch.object(bridge.store, "ROOT", folder), patch.object(bridge.subprocess, "Popen") as launch,                  patch.object(bridge, "STATE", {"state": "running"}), patch.object(bridge, "PROCESS", None):
                target = bridge.kit_catalog(Path("/x/UnrealEditor-Cmd.exe"), Path("/x/P.uproject"), "abc", folder)
                args = launch.call_args.args[0]
                self.assertIn("-nullrhi", args)
                self.assertTrue(any(a.endswith("roc_kit_catalog.py") for a in args))
                self.assertEqual(launch.call_args.kwargs["env"]["ROC_KIT_CATALOG"], str(target))
                target.write_text("{}")
                launch.reset_mock()
                bridge.kit_catalog(Path("/x/UnrealEditor-Cmd.exe"), Path("/x/P.uproject"), "abc", folder)
                launch.assert_not_called()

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


