"""Offline candidate packing gate: geometry, skin, morphs and UV bytes stay exact."""
from pathlib import Path
import shutil
import tempfile
import unittest
from tools.characters.asset_budget import compact, report, pack_json, assess_static_candidate, pack_cast, CAST_FILES, verify

ROOT = Path(__file__).resolve().parents[1]


class AssetBudget(unittest.TestCase):
    def test_separate_generic_face_and_body(self):
        for sex in ("male", "female"):
            body = (ROOT / "models/cast" / f"human-body-{sex}.glb").read_bytes()
            head = (ROOT / "models/cast" / f"human-head-{sex}.glb").read_bytes()
            body_report = report(body)
            head_report = report(head)
            self.assertEqual(len(body_report["primitives"]), 1)
            self.assertTrue(all(p["protected"] for p in body_report["primitives"]))
            self.assertTrue(any(p["morphs"] >= 1 for p in head_report["primitives"]))
            self.assertTrue(all(p["uv"] and p["protected"] for p in head_report["primitives"]))
            self.assertGreater(body_report["bytes_saved"], 100000)
            candidate, changes = compact(body)
            verify(body, candidate, changes)
            self.assertEqual(compact(candidate), (candidate, []))
            self.assertLess(len(candidate), len(body))
            with self.assertRaises(ValueError):
                assess_static_candidate(body, head)
            candidate_head, changes_head = compact(head)
            self.assertGreaterEqual(len(head), len(candidate_head))
            if changes_head:
                verify(head, candidate_head, changes_head)

    def test_deployment_pack_only_staged_copies(self):
        source = ROOT / "models/cast"
        original = {name:(source/name).read_bytes() for name in CAST_FILES}
        with tempfile.TemporaryDirectory() as path:
            staged = Path(path)
            for name in CAST_FILES:
                shutil.copyfile(source/name, staged/name)
            result = pack_cast(source, staged)
            expected = sum(len(blob)-len(compact(blob)[0]) for blob in original.values())
            self.assertEqual(sum(v["bytes_saved"] for v in result.values()), expected)
            for name in CAST_FILES:
                self.assertEqual((source/name).read_bytes(), original[name])
                candidate, changes = compact(original[name])
                self.assertEqual((staged/name).read_bytes(), candidate)
                verify(original[name], candidate, changes)
            if expected:
                with self.assertRaises(ValueError):
                    pack_cast(source, staged)
        with self.assertRaises(ValueError):
            pack_cast(source, source)

    def test_static_candidate_requires_review(self):
        def fixture(triangles, uv=True):
            return pack_json({"asset":{"version":"2.0"},"buffers":[{}],
                "materials":[{"name":"stone"}],"meshes":[{"primitives":[{
                    "attributes":{"POSITION":0, **({"TEXCOORD_0":1} if uv else {})},
                    "indices":2, "material":0
                }]}], "accessors":[{"count":6},{"count":6},{"count":triangles*3}]}, b"")
        original, reduced = fixture(4), fixture(2)
        result = assess_static_candidate(original, reduced)
        self.assertEqual(result["triangles_saved"], 2)
        self.assertTrue(result["topology_review_required"])
        with self.assertRaises(ValueError):
            assess_static_candidate(original, fixture(2, uv=False))

    def test_already_quantized_static_asset_unchanged(self):
        for name in ("bench", "hydrant", "stop-sign"):
            blob = (ROOT / "models/street" / f"{name}.glb").read_bytes()
            self.assertEqual(compact(blob), (blob, []))
            for p in report(blob)["primitives"]:
                self.assertFalse(p["protected"])
                self.assertTrue(p["uv"])


if __name__ == "__main__":
    unittest.main()
