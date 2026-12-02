import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_photo_cache as photos


class PhotoScopeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        for target, value in (("ROOT", self.root), ("BUDGET", 1024**3)):
            p = patch.object(photos.store, target, value)
            p.start()
            self.addCleanup(p.stop)
        p = patch.object(photos.store, "project", side_effect=lambda lon, lat: (lon*10, lat*10))
        p.start()
        self.addCleanup(p.stop)

    def test_scope_boundary(self):
        self.assertTrue(photos.inside({"geometry": {"coordinates": [16, 16]}}, (0, 0)))
        self.assertFalse(photos.inside({"geometry": {"coordinates": [16.1, 0]}}, (0, 0)))
        self.assertFalse(photos.inside({}, (0, 0)))

    def test_outside_entity_never_downloads(self):
        with patch.object(photos.asset_sources, "request_json", return_value={
            "id": "123", "geometry": {"coordinates": [17, 0]}}), \
             patch.object(photos, "download_bytes") as download:
            with self.assertRaises(ValueError):
                photos.fetch_one("123", (0, 0), "fake-token")
            download.assert_not_called()

    def test_cache_reuses_bytes_and_detects_corruption(self):
        entity = {"id": "123", "geometry": {"coordinates": [1, 1]},
                  "creator": {"username": "test"}, "thumb_2048_url": "https://example.fbcdn.net/test"}
        jpeg = b"\xff\xd8\xfftest\xff\xd9"
        with patch.object(photos.asset_sources, "request_json", return_value=entity) as metadata, \
             patch.object(photos, "download_bytes", return_value=jpeg) as download, \
             patch.object(photos.store, "ensure_space"):
            self.assertEqual(photos.fetch_one("123", (0, 0), "fake-token"), len(jpeg))
            self.assertEqual(photos.fetch_one("123", (0, 0), "fake-token"), 0)
            metadata.assert_called_once()
            download.assert_called_once()
            self.assertEqual(photos.cached("123", (0, 0))["creator"], "test")
            photos.paths("123")[0].write_bytes(b"bad")
            self.assertIsNone(photos.cached("123", (0, 0)))

    def test_plan_requires_active_catalog_and_limits_candidates(self):
        catalog = {"snapshot": "s", "buildings": {
            "near": {"id": "near", "owner_chunk": "256:0:0",
                     "references": [{"image_id": str(i)} for i in range(1, 90)]},
            "far": {"id": "far", "owner_chunk": "256:100:100",
                    "references": [{"image_id": "999"}]}}}
        with patch.object(photos.store, "active", return_value="s"), \
             patch.object(photos.development, "current", return_value={"active":{"mode":"spawn","name":"Liberty Pole","chunks":["256:0:0"]},"snapshot":"s","revision":"r"}), \
             patch.object(photos.facades, "catalog", return_value=catalog), \
             patch.object(photos.store, "project", return_value=(0, 0)):
            p = photos.plan()
            self.assertEqual(p["buildings"], 1)
            self.assertEqual(p["candidate_ids"], 89)
            self.assertEqual(p["batch_count"], photos.LIMIT)
            self.assertNotIn("999", p["batch"])
            self.assertEqual(p["plan_id"], photos.plan()["plan_id"])
            with self.assertRaises(ValueError):
                photos.start("unapproved-plan")
            catalog["snapshot"] = "old"
            with self.assertRaises(ValueError):
                photos.plan()

    def test_empty_spawn_catalog_discovers_and_reuses_reference_ids(self):
        area = {"active":{"mode":"spawn","name":"Liberty Pole","chunks":["256:0:0"]},
                "snapshot":"s","revision":"r"}
        catalog = {"snapshot":"s","buildings":{"near":{"id":"near","owner_chunk":"256:0:0"}}}
        legacy = self.root / "building-assets" / "downtown" / "references" / "256_0_0.json"
        legacy.parent.mkdir(parents=True)
        legacy.write_text("[]")
        with patch.object(photos.development, "current", return_value=area), \
             patch.object(photos.facades, "catalog", return_value=catalog), \
             patch.object(photos.store, "project", return_value=(0,0)):
            p = photos.plan()
            self.assertEqual(p["undiscovered_chunks"], ["256:0:0"])
            self.assertEqual(p["max_batch_bytes"], photos.LIMIT * photos.MAX_BYTES)
            discovery = photos.discovery_path("256:0:0")
            discovery.parent.mkdir(parents=True)
            discovery.write_text('[{"id":"123","geometry":{"coordinates":[1,1]}}]')
            p = photos.plan()
            self.assertEqual(p["batch"], ["123"])
            self.assertEqual(p["undiscovered_chunks"], [])

    def test_failed_batch_does_not_starve_later_images(self):
        ordered = ["a", "b", "c", "d", "e"]
        with patch.object(photos, "LIMIT", 2):
            self.assertEqual(photos.select_batch(ordered, ordered, "area"), ["a", "b"])
            photos.advance_batch({"area_revision": "area"}, "b")
            self.assertEqual(photos.select_batch(ordered, ordered, "area"), ["c", "d"])
            self.assertEqual(photos.select_batch(ordered, ["a", "d", "e"], "area"), ["d", "e"])
            photos.advance_batch({"area_revision": "area"}, "e")
            self.assertEqual(photos.select_batch(ordered, ["a", "d"], "area"), ["a", "d"])
            self.assertEqual(photos.select_batch(ordered, ordered, "other"), ["a", "b"])

    def test_empty_download_requires_no_token(self):
        with patch.object(photos, "STATE", {"state":"running","errors":[],"done":0,"total":0}), \
             patch.object(photos.asset_sources, "mapillary_token", return_value=None) as token:
            photos.work({"batch":[]})
            self.assertEqual(photos.STATE["state"], "complete")
            token.assert_not_called()

    def test_cdn_host_allowlist(self):
        self.assertTrue(photos.safe_url("https://example.fbcdn.net/photo"))
        self.assertFalse(photos.safe_url("http://example.fbcdn.net/photo"))
        self.assertFalse(photos.safe_url("https://fbcdn.net.example.com/photo"))

    def test_custom_scope_camera_inside_exact_selected_chunks(self):
        selected = {"chunks":["256:1:0"]}
        self.assertTrue(photos.inside({"geometry":{"coordinates":[26,1]}}, selected))
        self.assertFalse(photos.inside({"geometry":{"coordinates":[1,1]}}, selected))
        self.assertFalse(photos.inside({"geometry":{"coordinates":[52,1]}}, selected))
        with patch.object(photos.asset_sources,"request_json",return_value={"id":"123","geometry":{"coordinates":[1,1]}}), patch.object(photos,"download_bytes") as fetch:
            with self.assertRaises(ValueError):
                photos.fetch_one("123",selected,"fake")
            fetch.assert_not_called()


if __name__ == "__main__":
    unittest.main()

