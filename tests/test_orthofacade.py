import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_orthofacade as ortho
import world_store as store
from world_detail import SPAWN


def square(x, y, s):
    return [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]


def building(fid, rings, **tags):
    return {'id': fid, 'kind': 'building', 'points': rings[0],
            'geometry': {'type': 'Polygon', 'coordinates': rings}, 'tags': {'building': 'yes', **tags}}


class OrthoFacadeTests(unittest.TestCase):
    def test_along(self):
        self.assertEqual(ortho.along((0, 0), (20, 0), [0, 0, 10, 0]), (0, 10))
        self.assertEqual(ortho.along((0, 0), (20, 0), [20, .3, 10, 0]), (20, 10))  # reversed, slightly off line
        self.assertIsNone(ortho.along((0, 0), (20, 0), [20, 0, 20, 10]))  # perpendicular
        self.assertIsNone(ortho.along((0, 0), (20, 0), [0, 2, 10, 2]))    # parallel but 2 m away

    def test_gate(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.6,observed_share=.97,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertTrue(ortho.eligible(w))  # unclassified blocks do not matter for a photo
        for ok in (dict(n_pieces=2), dict(extent=dict(s_l=2,s_r=10, trimmed_a=True))):
            self.assertTrue(ortho.eligible(dict(w,**ok)))  # pieces/partial: checked per ROC wall later
        for changes in (dict(tier="C"),dict(observed_share=.5),dict(confidence=float("nan")),
                        dict(views=[]),dict(extent=dict(s_l=5,s_r=5))):
            self.assertFalse(ortho.eligible(dict(w,**changes)))

    def test_rejection_reasons(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.01,observed_share=.99,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertIsNone(ortho.rejection(w))
        self.assertIn("behind building", ortho.rejection(dict(w, views=[], unreachable_reason="behind building")))
        self.assertIn("tier C", ortho.rejection(dict(w, tier="C")))
        self.assertIn("never seen", ortho.rejection(dict(w, observed_share=.8)))
        self.assertIn("never seen", ortho.rejection({k: v for k, v in dict(w, unknown_share=.4).items()
                                                     if k != "observed_share"}))  # old records fall back
        self.assertEqual(ortho.rejection({"views": [{"pano": "1"}]}), "incomplete record")

    def test_fill_gaps(self):
        import numpy as np
        rgb = np.full((10, 10, 3), 100, np.uint8)
        valid = np.ones((10, 10), bool)
        rgb[4, 4] = 0
        valid[4, 4] = False
        out, share = ortho.fill_gaps(rgb, valid)
        self.assertEqual(share, .01)
        self.assertEqual(out[4, 4].tolist(), [100, 100, 100])

    def test_explain(self):
        from collections import Counter
        none = dict(panoramas=0, downloaded=0, thumbs=0, clusters=0, buildings=12, tiers=dict(A=0, B=0, C=0, D=40))
        text = "\n".join(ortho.explain(none, Counter({"no panorama saw this wall": 40}), []))
        self.assertIn("no 360-degree panoramas here", text)
        self.assertIn("  40  no panorama saw this wall", text)
        listed = dict(panoramas=91, downloaded=0, thumbs=0, clusters=3, buildings=12, tiers=dict(A=0, B=0, C=0, D=40))
        self.assertIn("none of their images downloaded", ortho.explain(listed, Counter(), [])[-1])
        # the owner's real run: previews only counted, 19 good walls -> blame the checks, not downloads
        real = dict(panoramas=91, downloaded=0, thumbs=91, clusters=2, buildings=27, tiers=dict(A=19, B=0, C=1, D=234))
        self.assertIn("no ROC wall passed", ortho.explain(real, Counter(), [])[-1])
        seen = dict(panoramas=9, downloaded=9, thumbs=9, clusters=2, buildings=12, tiers=dict(A=0, B=0, C=5, D=35))
        self.assertIn("seen well enough", ortho.explain(seen, Counter(), [])[-1])
        good = dict(seen, tiers=dict(A=2, B=1, C=5, D=32))
        self.assertIn("no ROC wall passed", ortho.explain(good, Counter(), [])[-1])
        self.assertNotIn("Result", ortho.explain(good, Counter(), [{}])[-1])

    def test_coverage_counts(self):
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        (tmp / "cache" / "panos").mkdir(parents=True)
        (tmp / "cache" / "panos.json").write_text(json.dumps({"panos": [{"id": "1"}, {"id": "2"}]}))
        (tmp / "cache" / "panos" / "1.jpg").write_bytes(b"x")
        (tmp / "out" / "facades").mkdir(parents=True)
        (tmp / "out" / "facades" / "w1.json").write_text(json.dumps({"walls": [{"tier": "C"}, {"tier": "D"}, {"tier": "D"}]}))
        c = ortho.coverage(tmp / "out", tmp / "cache")
        self.assertEqual((c["panoramas"], c["downloaded"], c["thumbs"], c["clusters"], c["buildings"]), (2, 1, 0, 0, 1))
        self.assertEqual(c["tiers"], {"A": 0, "B": 0, "C": 1, "D": 2})

    def test_texture_args(self):
        self.assertEqual(ortho.texture_args()[-2:], ["--param", "tex_ppb=8"])
        self.assertIn("tex_ppb=24", ortho.texture_args(24))
        self.assertIn("geometry,align,texture,sheet", ortho.texture_args(24))
        for bad in (3, 33):
            with self.assertRaises(ValueError):
                ortho.texture_args(bad)

    def test_ground_band(self):
        import numpy as np
        valid = np.ones((100, 50), bool)
        valid[:6, :25] = False          # top 6 rows half unseen: averaged it is under 3%, but it is a strip
        self.assertEqual(ortho.ground_band(valid, 1000), 94)
        self.assertEqual(ortho.ground_band(valid, 80), 80)   # capped at the building height
        valid[-1, :] = False            # unseen right at the ground: nothing usable
        self.assertEqual(ortho.ground_band(valid, 1000), 0)
        sparse = np.ones((100, 50), bool)
        sparse[::10, :2] = False        # scattered specks: kept (and filled later)
        self.assertEqual(ortho.ground_band(sparse, 1000), 100)

    def test_redaction(self):
        result = ortho.sanitize("MLY|123|abc https://example.test/?token=secret", "MLY|123|abc")
        self.assertNotIn("MLY",result)
        self.assertNotIn("secret",result)


def lonlat(x, y):
    from pyproj.enums import TransformDirection
    t, o = store.projection()
    return list(t.transform(x + o[0], y + o[1], direction=TransformDirection.INVERSE))


class CollectTests(unittest.TestCase):
    """Photo slices per ROC wall, placed at true size with a region (from, to, bottom, top)."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        (self.tmp / "facades").mkdir()
        (self.tmp / "texture" / "tex").mkdir(parents=True)
        self.x, self.y = store.project(*SPAWN)

    def wall(self, key, a, b, length, h, **extra):
        return dict(dict(key=key, tex=key + "_tex.png", length_m=length, height_used_m=h, confidence=.9,
                         unknown_share=.5, observed_share=.98, tier="A", n_pieces=1, extent=dict(s_l=0, s_r=length),
                         views=[{"pano": "123"}], a_lonlat=lonlat(*a), b_lonlat=lonlat(*b)), **extra)

    def image(self, key, rgba):
        from PIL import Image
        Image.fromarray(rgba).save(self.tmp / "texture" / "tex" / f"{key}_tex.png")

    def solid(self, rows, cols, shade=200):
        import numpy as np
        img = np.full((rows, cols, 4), shade, np.uint8)
        img[..., 3] = 255
        return img

    def run_collect(self, docs, roc):
        from collections import Counter
        for oid, walls in docs.items():
            (self.tmp / "facades" / f"w{oid}.json").write_text(json.dumps({"kind": "way", "osm_id": oid, "walls": walls}))
        reasons, details = Counter(), []
        records = ortho.collect(self.tmp, "snap", roc, self.tmp / "review", reasons, details)
        return {(r["building"], r["wall_index"]): r for r in records}, reasons, details

    def open(self, record):
        import numpy as np
        from PIL import Image
        return np.asarray(Image.open(self.tmp / "review" / record["file"]))

    def test_merged_wall_feeds_two_roc_walls(self):
        import numpy as np
        x, y = self.x, self.y
        roc = [("256:0:0", {"id": "osm-way-11", "base": 0, "top": 12, "walls": [
            [x, y, x + 10, y, 0], [x + 20, y, x + 10, y, 10], [x + 20, y, x + 20, y + 10, 20]]})]
        ramp = self.solid(96, 160)
        ramp[..., 0] = np.arange(160)[None, :]  # red rises along the 20 m wall (8 px/m)
        self.image("w11_0", ramp)
        got, reasons, _ = self.run_collect({11: [self.wall("w11_0", (x, y), (x + 20, y), 20, 12),
                                                 self.wall("w11_1", (x, y), (x, y + 9), 9, 12, tier="C")]}, roc)
        self.assertEqual(sorted(got), [("osm-way-11", 0), ("osm-way-11", 1)])
        self.assertEqual(reasons, {"low quality (tier C)": 1})
        self.assertEqual(got[("osm-way-11", 0)]["region"], [0.0, 10.0, 0.0, 12.0])
        self.assertEqual(got[("osm-way-11", 1)]["region"], [0.0, 10.0, 0.0, 12.0])
        first, second = self.open(got[("osm-way-11", 0)]), self.open(got[("osm-way-11", 1)])
        self.assertEqual(first.shape[:2], (96, 80))
        self.assertLess(abs(int(first[50, 0, 0]) - 0), 6)      # starts at the wall's start
        self.assertLess(abs(int(second[50, 0, 0]) - 159), 6)   # reversed ROC wall: mirrored slice
        self.assertEqual(got[("osm-way-11", 0)]["upstream_walls"], ["w11_0"])
        self.assertEqual(got[("osm-way-11", 0)]["status"], "unreviewed")

    def test_lobby_photo_on_a_tower_and_partial_frontage(self):
        """One East Avenue: 54 m tower, photo 7.6 m high. University Place: photo covers 38 of 40 m."""
        x, y = self.x, self.y
        roc = [("256:0:0", {"id": "osm-way-21", "base": 0, "top": 54, "walls": [[x, y, x + 16, y, 0]]}),
               ("256:0:0", {"id": "osm-way-22", "base": 0, "top": 23, "walls": [[x, y + 60, x + 40, y + 60, 0]]})]
        self.image("w21_0", self.solid(int(7.6 * 8), 128))
        self.image("w22_0", self.solid(15 * 8, 38 * 8))
        got, reasons, details = self.run_collect({
            21: [self.wall("w21_0", (x, y), (x + 16, y), 16, 7.6)],
            22: [self.wall("w22_0", (x, y + 60), (x + 40, y + 60), 40, 15, extent=dict(s_l=0, s_r=38))]}, roc)
        self.assertEqual(reasons, {})
        lobby, flats = got[("osm-way-21", 0)], got[("osm-way-22", 0)]
        self.assertEqual(lobby["region"][2:], [0.0, 7.5])  # bottom 7.5 m only; the tower keeps its look
        self.assertEqual(flats["region"], [0.0, 38.0, 0.0, 15.0])
        self.assertEqual(flats["covers"], "38.0 of 40.0 m, 15.0 of 23.0 m high")
        self.assertIn("  ROC wall 0: 0.0-16.0 m, building height 54.0 m -> OK: 16.0 m wide x 7.5 m high from the ground",
                      details)

    def test_pieces_joined_at_the_ground(self):
        """Upstream cuts walls over 30 m into pieces; they keep their own heights, no stretching."""
        x, y = self.x, self.y
        roc = [("256:0:0", {"id": "osm-way-14", "base": 0, "top": 30, "walls": [[x, y, x + 40, y, 0]]})]
        def piece(k, h):
            return self.wall(f"w14_0p{k}", (x + 20 * k, y), (x + 20 * k + 20, y), 20, h, idx=0, piece=k, n_pieces=2,
                             s_offset=20.0 * k, confidence=.9 - k * .1, views=[{"pano": str(100 + k)}])
        self.image("w14_0p0", self.solid(12 * 8, 160, 100))
        self.image("w14_0p1", self.solid(20 * 8, 160, 200))
        got, reasons, details = self.run_collect({14: [piece(0, 12), piece(1, 20)]}, roc)
        self.assertEqual(reasons, {})
        r = got[("osm-way-14", 0)]
        self.assertEqual(r["upstream_walls"], ["w14_0p0", "w14_0p1"])
        self.assertEqual(r["region"], [0.0, 40.0, 0.0, 12.0])  # tallest band photographed along the whole wall
        self.assertAlmostEqual(r["confidence"], .8)
        self.assertEqual(len(r["source_images"]), 2)
        self.assertEqual(details[0], "w14_0: 2 pieces joined at the ground, heights 12.0, 20.0 m")
        img = self.open(r)
        self.assertEqual(img.shape[:2], (96, 320))
        self.assertLess(abs(int(img[50, 40, 0]) - 100), 6)
        self.assertLess(abs(int(img[50, 280, 0]) - 200), 6)  # same scale as its neighbour: not stretched

    def test_pieces_realigned_where_their_grounds_disagree(self):
        """Sibley Triangle: upstream rendered the first piece from a foot 2.4 m under the pavement.

        The facade's horizontal bands must continue across the seam, and the pavement under the
        first piece (below the second piece's measured GROUND_EDGE) must not go up the wall.
        """
        import numpy as np
        x, y = self.x, self.y
        roc = [("256:0:0", {"id": "osm-way-15", "base": 0, "top": 30, "walls": [[x, y, x + 40, y, 0]]})]

        def facade(rows, below):
            img = self.solid(rows, 160, 120)
            for r in range(rows):       # r rows from the top; height above the real ground in metres:
                hgt = (rows - 1 - r - below) / 8
                if hgt < 0:
                    img[r, :, :3] = 40  # pavement
                elif int(hgt * 2) % 5 == 0 or (3.2 < hgt < 3.6) or (7.9 < hgt < 8.6):
                    img[r, :, :3] = 230  # irregular sills and string courses
            return img

        def piece(k, h, flags):
            return self.wall(f"w15_0p{k}", (x + 20 * k, y), (x + 20 * k + 20, y), 20, h, idx=0, piece=k, n_pieces=2,
                             s_offset=20.0 * k, flags=flags, views=[{"pano": str(200 + k)}])
        self.image("w15_0p0", facade(14 * 8, 16))   # starts 2 m below the pavement
        self.image("w15_0p1", facade(12 * 8, 0))
        got, reasons, details = self.run_collect(
            {15: [piece(0, 14, ["GROUND_CLOUD"]), piece(1, 12, ["GROUND_EDGE"])]}, roc)
        self.assertEqual(reasons, {})
        r = got[("osm-way-15", 0)]
        self.assertEqual(r["region"], [0.0, 40.0, 0.0, 12.0])
        self.assertIn("w15_0: grounds realigned at the seams (metres below the joint ground cut, or unseen above it): "
                      "-2.0, +0.0", details)
        img = self.open(r).astype(int)[..., 0]
        self.assertGreater(img[-1, 40], 100)                      # no pavement at the foot of the first piece
        left, right = img[:, 40], img[:, 280]
        self.assertLess(np.abs(left - right).mean(), 12)          # bands line up across the seam

    def test_seam_offset_needs_a_clear_match(self):
        import numpy as np
        flat = self.solid(96, 80)
        self.assertEqual(ortho.seam_offset(flat, flat, 8), 0)
        noise = np.random.default_rng(1).integers(0, 255, (96, 80, 4), dtype=np.uint8)
        noise[..., 3] = 255
        other = np.random.default_rng(2).integers(0, 255, (96, 80, 4), dtype=np.uint8)
        other[..., 3] = 255
        self.assertEqual(ortho.seam_offset(noise, other, 8), 0)

    def test_gaps(self):
        x, y = self.x, self.y
        roc = [("256:0:0", {"id": "osm-way-12", "base": 0, "top": 12, "walls": [[x, y, x + 10, y, 0]]}),
               ("256:0:0", {"id": "osm-way-13", "base": 0, "top": 12, "walls": [[x, y + 40, x + 10, y + 40, 0]]})]
        small = self.solid(96, 80)
        small[0:3, 0:5, 3] = 0   # 15 px near the top: filled and recorded
        big = self.solid(96, 80)
        big[:, :30, 3] = 0       # a third of the wall unseen from top to bottom
        self.image("w12_0", small)
        self.image("w13_0", big)
        got, reasons, _ = self.run_collect({12: [self.wall("w12_0", (x, y), (x + 10, y), 10, 12)],
                                            13: [self.wall("w13_0", (x, y + 40), (x + 10, y + 40), 10, 12)]}, roc)
        self.assertEqual(sorted(got), [("osm-way-12", 0)])
        self.assertGreater(got[("osm-way-12", 0)]["filled_share"], 0)
        self.assertEqual(reasons, {"photo slice has gaps near the ground (unseen pixels)": 1})


class SaveTests(unittest.TestCase):
    def setUp(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        p = patch.object(store, 'ROOT', root)
        p.start()
        self.addCleanup(p.stop)

    def test_save_keeps_region_and_refuses_changed_walls(self):
        import world_facades
        from PIL import Image
        x, y = store.project(*SPAWN)
        building = {"id": "osm-way-21", "base": 0, "top": 54, "walls": [[x, y, x + 16, y, 0]]}
        rows = [("256:0:0", building)]
        review = ortho.home() / "review"
        review.mkdir(parents=True)
        Image.new("RGB", (128, 60), (90, 80, 70)).save(review / "w21_0_roc0.jpg")
        record = {"snapshot": "snap", "chunk": "256:0:0", "building": "osm-way-21", "wall_index": 0,
                  "wall": building["walls"][0][:4], "base": 0, "top": 54, "file": "w21_0_roc0.jpg",
                  "region": [0.0, 16.0, 0.0, 7.5], "covers": "16.0 of 16.0 m, 7.5 of 54.0 m high",
                  "source_images": [f"https://www.mapillary.com/app/?pKey={100000000000000 + i}" for i in range(30)],
                  "status": "unreviewed"}
        (review / "candidates.json").write_text(json.dumps([record]))
        with patch.object(ortho, "geometry", return_value=("snap", rows)), patch("builtins.print"):
            ortho.save(["w21_0_roc0.jpg"])
            ortho.save(["w21_0_roc0.jpg"])  # again: replaces, never duplicates
            saved = list(world_facades.index().values())
            self.assertEqual(len(saved), 1)
            self.assertEqual(saved[0]["region"], [0.0, 16.0, 0.0, 7.5])
            self.assertEqual(saved[0]["status"], ortho.SAVED_STATUS)
            self.assertLessEqual(len(saved[0]["source"]), 500)
            self.assertIn("CC BY-SA 4.0", saved[0]["source"])
            self.assertIn("more in candidates.json", saved[0]["source"])
            self.assertEqual(json.loads((review / "candidates.json").read_text())[0]["status"], "saved after owner review")
            moved = dict(building, walls=[[x, y, x + 17, y, 0]])
            with patch.object(ortho, "geometry", return_value=("snap", [("256:0:0", moved)])):
                with self.assertRaises(ValueError):
                    ortho.save(["w21_0_roc0.jpg"])
            with self.assertRaises(ValueError):
                ortho.save(["not_a_candidate.jpg"])

    def test_save_above_cuts_the_bottom_and_keeps_true_size(self):
        """D&C: parked cars in the bottom 3 m of a 16.5 m slice; the facade above keeps its place."""
        import numpy as np
        import world_facades
        from PIL import Image
        x, y = store.project(*SPAWN)
        building = {"id": "osm-way-31", "base": 0, "top": 16.5, "walls": [[x, y, x + 20, y, 0]]}
        rows = [("256:0:0", building)]
        review = ortho.home() / "review"
        review.mkdir(parents=True)
        img = np.full((396, 480, 3), 200, np.uint8)
        img[-72:] = 20                      # cars: the bottom 3 m at 24 px/m
        Image.fromarray(img).save(review / "w31_0_roc0.jpg")
        record = {"snapshot": "snap", "chunk": "256:0:0", "building": "osm-way-31", "wall_index": 0,
                  "wall": building["walls"][0][:4], "base": 0, "top": 16.5, "file": "w31_0_roc0.jpg",
                  "region": [0.0, 20.0, 0.0, 16.5], "covers": "20.0 of 20.0 m, 16.5 of 16.5 m high",
                  "source_images": ["https://www.mapillary.com/app/?pKey=1"], "status": "unreviewed"}
        (review / "candidates.json").write_text(json.dumps([record]))
        other = world_facades.save("snap", "256:0:0", building, 0, __import__("base64").b64encode(
            (review / "w31_0_roc0.jpg").read_bytes()).decode(), "owner photo", region=[0.0, 5.0, 0.0, 3.0])
        with patch.object(ortho, "geometry", return_value=("snap", rows)), patch("builtins.print"):
            ortho.save(["w31_0_roc0.jpg"])
            ortho.save(["w31_0_roc0.jpg"], above=3)   # again with a cut: replaces the first slice
            mine = [(k, v) for k, v in world_facades.index().items() if v["status"] == ortho.SAVED_STATUS]
            self.assertEqual(len(mine), 1)
            key, item = mine[0]
            self.assertEqual(item["region"], [0.0, 20.0, 3.0, 16.5])
            with Image.open(world_facades.image_path(key)) as im:
                self.assertEqual(im.size, (480, 324))
                self.assertGreater(np.asarray(im)[-2, 240, 0], 150)   # no cars left at the new bottom
            self.assertIn(other, list(world_facades.index().values()))  # another source's photo stays
            with self.assertRaises(ValueError):
                ortho.save(["w31_0_roc0.jpg"], above=15)      # would leave under one storey
            with self.assertRaises(ValueError):
                ortho.save(["w31_0_roc0.jpg"], above=-1)

    def test_save_spans_leave_out_a_bad_bay(self):
        """D&C: the bay where upstream's pieces meet is washed out; save the stretches either side."""
        import numpy as np
        import world_facades
        from PIL import Image
        x, y = store.project(*SPAWN)
        building = {"id": "osm-way-32", "base": 0, "top": 16.5, "walls": [[x, y, x + 60, y, 0]]}
        review = ortho.home() / "review"
        review.mkdir(parents=True)
        img = np.zeros((396, 1360, 3), np.uint8)
        img[..., 0] = np.repeat(np.arange(1360) // 6, 1)[None, :].clip(0, 255)  # red counts metres*4 along the wall
        Image.fromarray(img).save(review / "w32_0_roc0.jpg", quality=98)
        record = {"snapshot": "snap", "chunk": "256:0:0", "building": "osm-way-32", "wall_index": 0,
                  "wall": building["walls"][0][:4], "base": 0, "top": 16.5, "file": "w32_0_roc0.jpg",
                  "region": [1.0, 57.667, 0.0, 16.5], "covers": "56.7 of 60.0 m, 16.5 of 16.5 m high",
                  "source_images": ["https://www.mapillary.com/app/?pKey=1"], "status": "unreviewed"}
        (review / "candidates.json").write_text(json.dumps([record]))
        with patch.object(ortho, "geometry", return_value=("snap", [("256:0:0", building)])), patch("builtins.print"):
            ortho.save(["w32_0_roc0.jpg"])                      # the whole slice first
            ortho.save(["w32_0_roc0.jpg@1-25.14", "w32_0_roc0.jpg@33.66-57.667"], above=3.5)
            mine = sorted((v["region"], k) for k, v in world_facades.index().items() if v["status"] == ortho.SAVED_STATUS)
            self.assertEqual([r for r, _ in mine], [[1.0, 25.125, 3.5, 16.5], [33.667, 57.667, 3.5, 16.5]])
            for (r, key), first_px in zip(mine, (0, 784)):
                with Image.open(world_facades.image_path(key)) as im:
                    self.assertEqual(im.size, (int(round((r[1] - r[0]) * 24)), 312))  # 24 px/m kept, 3.5 m cut
                    self.assertLess(abs(int(np.asarray(im)[100, 2, 0]) - (first_px + 2) // 6), 4)
            for bad in ("w32_0_roc0.jpg@30-31", "w32_0_roc0.jpg@0-20", "w32_0_roc0.jpg@50-70"):
                with self.assertRaises(ValueError):
                    ortho.save([bad])


class RunStepTests(unittest.TestCase):
    """Upstream output is shown live, with the token and URLs redacted."""

    def run_child(self, code, timeout=60):
        lab = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, lab, True)
        with patch.object(ortho, 'checkout', return_value=lab), patch('builtins.print') as shown:
            result = ortho.run_step([sys.executable, '-c', code], dict(os.environ, PYTHONUNBUFFERED='1'),
                                    'MLY|9|zz', timeout)
        return result, ' '.join(str(c.args[0]) for c in shown.call_args_list)

    def test_live_redacted(self):
        (code, lines, timed_out), shown = self.run_child(
            "import sys; print('panos 3/24'); print('GET https://graph.mapillary.com/x?access_token=MLY|9|zz', file=sys.stderr); sys.exit(2)")
        self.assertEqual((code, timed_out), (2, False))
        self.assertEqual(lines[0], 'panos 3/24')
        self.assertIn('panos 3/24', shown)
        self.assertNotIn('MLY|9|zz', shown + ' '.join(lines))
        self.assertNotIn('graph.mapillary.com', shown)

    def test_timeout_stops_child(self):
        (code, lines, timed_out), _ = self.run_child("import time; print('start', flush=True); time.sleep(30)", timeout=1)
        self.assertTrue(timed_out)
        self.assertEqual(lines, ['start'])


class LocalOsmTests(unittest.TestCase):
    """Upstream gets ROC's own OSM buildings instead of querying Overpass."""

    def setUp(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        p = patch.object(store, 'ROOT', root)
        p.start()
        self.addCleanup(p.stop)
        x, y = store.project(*SPAWN)
        store.build([
            building('osm-way-11', [square(x + 5, y + 5, 20)], **{'building:levels': '4'}),
            building('osm-way-12', [square(x + 25, y + 5, 15)]),
            building('osm-relation-21', [square(x - 30, y - 30, 20), square(x - 25, y - 25, 6)]),
            building('osm-relation-31-part-0', [square(x + 40, y - 40, 8)]),
            building('osm-relation-31-part-1', [square(x + 55, y - 40, 8)]),
            building('osm-way-41-part-0', [square(x - 60, y + 30, 8)]),
            building('osm-way-99', [square(x + 900, y, 10)]),
            {'id': 'osm-way-5', 'kind': 'road', 'points': [[x - 50, y], [x + 50, y]], 'tags': {'highway': 'primary'}},
        ], {'source_date': 'fixture'})
        self.doc = ortho.local_osm()
        self.by = {(e['type'], e['id']): e for e in self.doc['elements']}

    def test_real_ids_synthetic_nodes(self):
        way = self.by[('way', 11)]
        self.assertEqual(way['tags'], {'building': 'yes', 'building:levels': '4'})
        self.assertEqual(len(way['nodes']), 5)
        self.assertEqual(way['nodes'][0], way['nodes'][-1])
        nodes = [e for e in self.doc['elements'] if e['type'] == 'node']
        self.assertTrue(all(n['id'] <= -ortho.SYNTHETIC for n in nodes))
        for nid in way['nodes']:
            n = self.by[('node', nid)]
            self.assertLess(abs(n['lat'] - SPAWN[1]), .001)
            self.assertLess(abs(n['lon'] - SPAWN[0]), .001)
        # neighbouring footprints share the vertex at the same position, as OSM nodes do
        self.assertEqual(len(set(way['nodes']) & set(self.by[('way', 12)]['nodes'])), 1)

    def test_relations_and_filters(self):
        rel = self.by[('relation', 21)]
        self.assertEqual([m['role'] for m in rel['members']], ['outer', 'inner'])
        self.assertTrue(all(('way', m['ref']) in self.by and m['ref'] < 0 for m in rel['members']))
        self.assertEqual([m['role'] for m in self.by[('relation', 31)]['members']], ['outer', 'outer'])
        self.assertNotIn(('way', 41), self.by)  # a way split into parts has no single ROC building
        self.assertNotIn(('way', 99), self.by)  # far outside the Liberty Pole box
        self.assertNotIn(('way', 5), self.by)   # roads are not buildings
        self.assertIn('ODbL', self.doc['osm3s']['copyright'])

    def test_no_snapshot(self):
        with patch.object(store, 'active', return_value=None):
            with self.assertRaises(ValueError):
                ortho.local_osm()


class FetchLauncherTests(unittest.TestCase):
    def test_launcher_replaces_overpass_and_user_agent(self):
        lab = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, lab, True)
        (lab / 'prefetch.py').write_text(
            "import json\n"
            "USER_AGENT = 'Arnis/3.1.0'\n"
            "OVERPASS_MIRRORS = ['https://overpass.invalid']\n"
            "def fetch_osm(bbox):\n    raise SystemExit('Overpass queried')\n"
            "def main(argv):\n"
            "    json.dump({'argv': argv, 'ua': USER_AGENT, 'mirrors': OVERPASS_MIRRORS,\n"
            "               'osm': fetch_osm((0, 0, 1, 1))}, open(argv[-1], 'w'))\n", encoding='utf-8')
        osm = lab / 'osm.json'
        osm.write_text(json.dumps({'elements': [{'type': 'way', 'id': 7}]}), encoding='utf-8')
        result = lab / 'result.json'
        subprocess.run([sys.executable, str(ortho.APP / 'tools' / 'orthofacade_fetch.py'), '--lab', str(lab),
                        '--osm', str(osm), '--bbox', ortho.BBOX, '--max-panos', '3', str(result)],
                       check=True, cwd=lab, timeout=60)
        got = json.loads(result.read_text(encoding='utf-8'))
        self.assertEqual(got['osm'], {'elements': [{'type': 'way', 'id': 7}]})
        self.assertEqual(got['mirrors'], [])
        self.assertNotIn('Arnis', got['ua'])
        self.assertEqual(got['argv'], ['--bbox', ortho.BBOX, '--max-panos', '3', str(result)])


if __name__ == "__main__":
    unittest.main()
