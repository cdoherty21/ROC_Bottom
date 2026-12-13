import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
"""LiDAR stepped massing, video facade tiles/regions and the rectifier (synthetic data, no LiDAR or video)."""
import base64
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np
from shapely.geometry import Polygon, box

import world_facades
import world_massing as massing
import world_store as store

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import roc_video_facades as video  # noqa: E402

JPEG = b'\xff\xd8\xff\xe0' + b'0' * 64 + b'\xff\xd9'


class MassingTests(unittest.TestCase):
    def test_levels_find_store_and_tower(self):
        h = np.full((40, 40), np.nan)
        h[:30, :30] = 10.0 + np.random.default_rng(1).normal(0, .2, (30, 30))
        h[:12, :12] = 30.0
        levels = massing._levels(h)
        self.assertEqual(len(levels), 2)
        self.assertAlmostEqual(levels[0], 10, delta=1)
        self.assertAlmostEqual(levels[1], 30, delta=1)

    def test_tier_polygon_is_clipped_to_footprint(self):
        mask = np.zeros((30, 30), bool)
        mask[5:20, 5:20] = True
        footprint = box(0, 0, 18, 30)
        shape = massing._polygons(mask, 0, 0, footprint)
        self.assertIsNotNone(shape)
        self.assertTrue(footprint.buffer(1e-6).contains(shape))
        self.assertAlmostEqual(shape.area, 13 * 15, delta=25)

    def test_no_holes_splits_courts_without_losing_area(self):
        court = Polygon(box(0, 0, 40, 40).exterior, [box(15, 15, 25, 25).exterior.coords[::-1]])
        pieces = massing._no_holes(court)
        self.assertGreaterEqual(len(pieces), 2)
        self.assertTrue(all(not p.interiors for p in pieces))
        self.assertAlmostEqual(sum(p.area for p in pieces), court.area, places=6)
        rings = massing._rings(court)
        self.assertTrue(all(len(r) == 1 for r in rings))  # exterior only

    def test_spilled_neighbour_points_are_not_a_tier(self):
        piece = [[[3, 0], [8, 0], [8, 12], [3, 12]]]  # a 5 m strip along the neighbour
        tall = ('temple', box(9, 0, 40, 30), 57.0)
        low = ('shop', box(9, 0, 40, 30), 8.0)
        self.assertTrue(massing._spill(piece, 'bank', 29.0, [tall]))
        self.assertFalse(massing._spill(piece, 'bank', 29.0, [low]))
        self.assertFalse(massing._spill(piece, 'bank', 29.0, [('far', box(30, 0, 60, 30), 57.0)]))
        big = [[[0, 0], [30, 0], [30, 30], [0, 30]]]
        self.assertFalse(massing._spill(big, 'bank', 29.0, [tall]))

    def test_read_ignores_other_versions(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        with patch.object(massing, 'path', lambda: root / 'massing.json'):
            self.assertEqual(massing.read(), {})
            (root / 'massing.json').write_text(json.dumps({'version': massing.VERSION - 1, 'buildings': {'a': 1}}))
            self.assertEqual(massing.read(), {})
            (root / 'massing.json').write_text(json.dumps({'version': massing.VERSION, 'buildings': {'a': 1}}))
            self.assertEqual(massing.read()['buildings'], {'a': 1})


class FacadeRegionTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root)
        p.start()
        self.addCleanup(p.stop)
        self.b = {'id': 'osm-way-1', 'walls': [[0, 0, 14.4, 0, 'brick']], 'base': 12.0, 'top': 26.0}

    def test_tile_names_are_restricted(self):
        self.assertEqual(world_facades.tile_path('sibley_store_upper').name, 'sibley_store_upper.jpg')
        for bad in ('../x', 'A', '', 'a' * 61, None, 'a.b'):
            self.assertIsNone(world_facades.tile_path(bad), bad)

    def test_regions_are_validated_and_kept_apart(self):
        data = base64.b64encode(JPEG).decode()
        a = world_facades.save('s', '256:0:0', self.b, 0, data, 'video frame', region=[0, 7.2, 0, 10])
        b = world_facades.save('s', '256:0:0', self.b, 0, data, 'video frame', region=[7.2, 14.4, 0, 10], status='video patch')
        self.assertEqual(a['region'], [0, 7.2, 0, 10])
        self.assertEqual(b['status'], 'video patch')
        self.assertEqual(len(world_facades.index()), 2)
        self.assertEqual(len(world_facades.entries('s', '256:0:0')), 2)
        for bad in ([0, 30, 0, 10], [5, 2, 0, 10], [0, 5, 0, 40], [0, 5, 0], 'x', [0, float('nan'), 0, 1]):
            with self.assertRaises(ValueError, msg=str(bad)):
                world_facades.save('s', '256:0:0', self.b, 0, data, 'video frame', region=bad)


class RectifyTests(unittest.TestCase):
    def test_homography_maps_quad_corners(self):
        quad = [[350, 162], [1010, 260], [1026, 670], [325, 642]]
        rect = [(0, 0), (640, 0), (640, 568), (0, 568)]
        c = video.homography(quad, rect)
        for (x, y), (X, Y) in zip(rect, quad):
            px, py = video.apply(c, x, y)
            self.assertAlmostEqual(px, X, places=6)
            self.assertAlmostEqual(py, Y, places=6)

    def test_rectified_tile_is_seamless_and_sized(self):
        from PIL import Image, ImageDraw
        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        im = Image.new('RGB', (400, 300), (150, 80, 60))
        ImageDraw.Draw(im).rectangle((100, 50, 300, 250), fill=(200, 200, 200))
        im.save(root / 'f.png')
        entry = {'t': 1, 'ppm': 10, 'quad': [[100, 50], [300, 50], [300, 250], [100, 250]], 'size': [8.0, 8.0]}
        with patch.object(video, 'frame', lambda t, key=None: root / 'f.png'):
            out, W, H = video.rectify(entry, margin=.1)
        self.assertEqual((W, H), (80, 80))
        self.assertEqual(out.size, (88, 88))
        tile = np.asarray(video.seamless(out, W, H), dtype=float)
        self.assertEqual(tile.shape[:2], (80, 80))
        self.assertGreater(tile[40, 40].mean(), 190)  # the rectangle fills the rectified output

    def test_patch_tiles_clean_facade_over_a_sign(self):
        from PIL import Image
        a = np.zeros((40, 100, 3), np.uint8)
        a[:, 90:] = 200                 # clean strip at the right end of the band
        a[:, 10:80] = 255               # "sign" to cover
        entry = {'ppm': 10, 'patches': [{'to': [0, 0, 9.0, 4.0], 'from': [9.0, 0, 1.0, 4.0], 'feather': 0.1}]}
        out = np.asarray(video.patch(Image.fromarray(a), entry), dtype=float)
        self.assertAlmostEqual(out[20, 45].mean(), 200, delta=1)   # sign replaced by the clean strip
        self.assertAlmostEqual(out[20, 95].mean(), 200, delta=1)   # source left untouched
        self.assertEqual(video.patch(Image.fromarray(a), {'ppm': 10}).size, (100, 40))  # no patches: unchanged


if __name__ == '__main__':
    unittest.main()
