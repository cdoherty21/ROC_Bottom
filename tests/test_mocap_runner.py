"""Validate category order and both-profile orchestration without paid services."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("mocap_runner", ROOT / "tools/mocap/run_pipeline.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class MocapRunnerTests(unittest.TestCase):
    def test_order_upstream_and_both_rigs(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td); inp = root / "input"; inp.mkdir()
            for category in ("npc-idles", "parkour", "combat", "locomotion"):
                folder = inp / category; folder.mkdir()
                (folder / "clip.MP4").touch()
            (inp / "flat.mp4").touch()
            q = root / "q.glb"; q.touch()
            m = root / "m.fbx"; m.touch()
            blender = root / "blender"; blender.touch()
            calls = []
            # Execute the production orchestration, replacing only expensive subprocesses.
            def fake(cmd, stage, results):
                cmd = list(map(str, cmd)); calls.append(stage)
                out = Path(cmd[cmd.index("--output") + 1])
                if stage.startswith("extract:"):
                    out.mkdir(parents=True, exist_ok=True)
                    (out / "clip.bvh").write_text("fixture", encoding="utf-8")
                else:
                    profile = cmd[cmd.index("--profile") + 1]
                    source = Path(cmd[cmd.index("--input") + 1])
                    for f in source.rglob("*.bvh"):
                        dest = out / profile / f.relative_to(source).with_suffix(".fbx")
                        dest.parent.mkdir(parents=True, exist_ok=True); dest.touch()
                results.append({"stage": stage, "exit_code": 0})
                return 0
            with patch.object(runner, "run_stage", side_effect=fake):
                result = runner.main(["--input", str(inp), "--work", str(root/"work"),
                                      "--output", str(root/"output"), "--model", str(root/"model.task"),
                                      "--blender", str(blender), "--quaternius-rig", str(q),
                                      "--manny-rig", str(m), "--offline"])
            self.assertEqual(result, 0)
            self.assertEqual(calls, ["extract:locomotion", "extract:combat", "extract:parkour",
                                     "extract:npc-idles", "extract:uncategorized", "retarget:quaternius", "retarget:manny"])
            manifest = json.loads(next((root/"output").glob("*/run_manifest.json")).read_text())
            self.assertEqual(manifest["source_bvh_count"], 5)
            self.assertEqual(manifest["output_fbx_count"], 10)
    def test_partial_extract_fails_and_never_runs_retarget_on_empty_input(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td); inp = root / "input"; inp.mkdir(); (inp / "clip.mp4").touch()
            def fail(cmd, stage, results):
                results.append({"stage": stage, "exit_code": 1})
                return 1
            with patch.object(runner, "run_stage", side_effect=fail) as mocked:
                result = runner.main(["--input", str(inp), "--work", str(root/"work"),
                                      "--output", str(root/"output"), "--extract-only"])
            self.assertEqual(result, 1)
            self.assertEqual(mocked.call_count, 1)
            manifest = json.loads(next((root/"output").glob("*/run_manifest.json")).read_text())
            self.assertFalse(manifest["ok"])


if __name__ == "__main__":
    unittest.main()
