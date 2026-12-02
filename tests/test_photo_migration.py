import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_photo_migration as migration


class PhotoMigrationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.legacy = self.root / "building-assets" / "downtown"
        self.target = self.root / "photographic-cache" / "legacy-index-v1.json"

    def write(self, path, data):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data), encoding="utf-8")

    def test_metadata_only_and_repeat(self):
        token = self.root / "mapillary-token"
        token.write_text("private-token", encoding="utf-8")
        snapshot = self.root / "snapshot.sqlite"
        snapshot.write_bytes(b"existing world")
        self.write(self.legacy / "references" / "256_0_0.json", [
            {"id": "123", "geometry": {"coordinates": [-77.6, 43.1]},
             "captured_at": 1234, "thumb_2048_url": "https://example.invalid/private-token"}])
        self.write(self.legacy / "catalog.json", {"snapshot": "old", "buildings": {
            "osm-1": {"owner_chunk": "256:0:0", "references": [
                {"image_id": "123", "wall_index": 0}, {"image_id": "456", "captured_at": 1235}]},
            "osm-2": {"references": [{"image_id": "123", "wall_index": 1}]}}})
        original = (self.legacy / "catalog.json").read_bytes()
        with patch("urllib.request.urlopen", side_effect=AssertionError("network forbidden")):
            first = migration.migrate(self.root)
            before = self.target.stat().st_mtime_ns
            second = migration.migrate(self.root)
        self.assertTrue(first["changed"])
        self.assertFalse(second["changed"])
        self.assertEqual(before, self.target.stat().st_mtime_ns)
        self.assertEqual(first["image_metadata"], 2)
        self.assertEqual(first["download_bytes"], 0)
        self.assertEqual(first["buildings_with_candidates"], 2)
        result = json.loads(self.target.read_text())
        self.assertEqual(result["images"]["123"]["captured_at"], 1234)
        self.assertEqual(result["buildings"]["osm-1"]["candidates"][0]["status"], "candidate_unverified")
        self.assertNotIn("private-token", self.target.read_text())
        self.assertEqual(token.read_text(), "private-token")
        self.assertEqual(snapshot.read_bytes(), b"existing world")
        self.assertEqual((self.legacy / "catalog.json").read_bytes(), original)

    def test_existing_wall_photo_stays_separate(self):
        self.write(self.root / "facades" / "index.json", {
            "osm-1-0": {"source": "original photo", "snapshot": "s", "id": "osm-1"},
            "osm-2-0": {"source": "original photo"}})
        path = self.root / "facades" / "osm-1-0.jpg"
        # Minimal marker fixture; migration checks format markers and hash, not decode quality.
        original = b"\xff\xd8\xfftest\xff\xd9"
        path.write_bytes(original)
        counts = migration.migrate(self.root)
        self.assertEqual(counts["reviewed_wall_photos"], 1)
        self.assertEqual(counts["wall_photo_bytes_reused"], len(original))
        self.assertEqual(counts["warnings"], 1)
        manifest = json.loads(self.target.read_text())
        self.assertEqual(manifest["images"], {})
        self.assertEqual(manifest["reviewed_wall_photos"]["osm-1-0"]["sha256"], migration.digest_file(path))
        self.assertEqual(path.read_bytes(), original)

    def test_corrupt_catalog_preserves_previous_index(self):
        migration.migrate(self.root)
        old = self.target.read_bytes()
        self.legacy.mkdir(parents=True)
        (self.legacy / "catalog.json").write_text("invalid json")
        with self.assertRaises(ValueError):
            migration.migrate(self.root)
        self.assertEqual(self.target.read_bytes(), old)

    def test_malformed_reference_file_reported(self):
        self.write(self.legacy / "references" / "bad.json", {"unexpected": True})
        self.assertEqual(migration.migrate(self.root)["warnings"], 1)


if __name__ == "__main__":
    unittest.main()
