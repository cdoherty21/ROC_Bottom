"""Measured street relief (world_relief.py) on synthetic surfaces with known dips, kerbs and slopes."""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import world_relief as relief  # noqa: E402

F = relief.FETCH
SIDE = int(round((256 + 2 * relief.PAD) / F))   # padded fetch grid, as the County service returns it
P0 = int(round(relief.PAD / relief.CELL))


def grid():
    y, x = np.mgrid[0:SIDE, 0:SIDE].astype(float) * F - relief.PAD   # game metres relative to the chunk origin
    return x, y


def street(noise=0.0, seed=1, slope=.015):
    """A 12 m road (y 100..112) with a 2 % crown, 15 cm kerbs and sidewalks, on a 1.5 % slope to the east."""
    x, y = grid()
    z = 160 + slope * x
    road = (y >= 100) & (y < 112)
    z = z + np.where(road, .12 * (1 - ((y - 106) / 6) ** 2) * .5, .15)   # crown up to 6 cm, sidewalk 15 cm up
    cls = np.where(road, 1, 2).astype(np.uint8)
    if noise:
        z = z + np.random.default_rng(seed).normal(0, noise, z.shape)
    return x, y, z, cls


def cell(xm, ym):
    """Output cell index (row, column) of a game position relative to the chunk origin."""
    return int(ym / relief.CELL), int(xm / relief.CELL)


class ReliefTest(unittest.TestCase):
    def test_dip_holds_water_where_it_was_measured(self):
        x, y, z, cls = street(slope=.005)
        d = np.hypot(x - 80, y - 103)                             # a 5 cm settled patch, 3 m across, near the gutter
        z = z - np.where(d < 1.5, .05 * (1 - (d / 1.5) ** 2), 0)
        rel, pond, stats = relief.measure(z, cls)
        r, c = cell(80, 103)
        self.assertGreater(int(pond[r - 2:r + 3, c - 2:c + 3].max()), 5)  # mm of standing water in the dip (the
        # 0.6 m smoothing that removes survey noise also makes measured dips shallower than they are)
        self.assertLess(rel[r, c], -8)                             # and the dip is low in the relief map
        far = pond.copy(); far[r - 8:r + 9, c - 8:c + 9] = 0
        self.assertEqual(int(far.max()), 0)                        # nowhere else: the slope drains
        self.assertGreater(stats['pond_m2'], 1)
        self.assertLess(stats['pond_m2'], 8)

    def test_shallow_dip_on_a_slope_drains(self):
        x, y, z, cls = street()                                    # 3 cm, 2.4 m across, on the 1.5 % slope: runs off
        d = np.hypot(x - 80, y - 103)
        _, pond, _ = relief.measure(z - np.where(d < 1.2, .03 * (1 - (d / 1.2) ** 2), 0), cls)
        self.assertLess(int(pond.max()), 3)

    def test_kerbs_and_slopes_are_not_relief(self):
        x, y, z, cls = street()
        rel, pond, _ = relief.measure(z, cls)
        self.assertEqual(int(pond.max()), 0)
        # 1.5 m either side of the kerb is left flat (the game draws its kerbs); the sidewalk interior is flat too.
        for ym in (98.2, 113.8, 130.0, 60.0):
            r, c = cell(120, ym)
            self.assertLessEqual(abs(int(rel[r, c])), 2, ym)

    def test_crown_is_kept(self):
        x, y, z, cls = street()
        rel, _, _ = relief.measure(z, cls)
        top, edge = rel[cell(120, 106)], rel[cell(120, 102.2)]
        self.assertGreater(int(top) - int(edge), 3)               # the road centre stands above its gutters

    def test_survey_noise_makes_no_puddles(self):
        x, y, z, cls = street(noise=.01)
        rel, pond, stats = relief.measure(z, cls)
        self.assertLess(stats['pond_m2'], 2.0)
        self.assertLess(np.abs(rel[cls[::2, ::2][P0:P0 + relief.N, P0:P0 + relief.N] == 1]).mean(), 4)

    def test_wide_graded_sag_only_wets_its_bottom(self):
        # A parking lot graded 2 % toward an inlet at (150, 60): fill alone would flood ~20 m around it.
        x, y, _, _ = street()
        z = 160 + .02 * np.hypot(x - 150, y - 60)
        cls = np.ones_like(z, np.uint8)
        _, pond, stats = relief.measure(z, cls)
        self.assertLessEqual(stats['pond_m2'], relief.POOL)
        r, c = cell(150, 60)
        self.assertGreater(int(pond[r, c]), 3)                      # the wet patch is at the inlet
        self.assertLessEqual(int(pond.max()), relief.DEEP)

    def test_unpaved_cells_get_nothing(self):
        x, y, z, cls = street()
        z = z - np.where(np.hypot(x - 80, y - 103) < 1.2, .03, 0)
        rel, pond, _ = relief.measure(z, np.zeros_like(cls))
        self.assertEqual(int(np.abs(rel).max()), 0)
        self.assertEqual(int(pond.max()), 0)

    def test_encoding_round_trip_and_layout(self):
        rel = np.arange(relief.N * relief.N).reshape(relief.N, relief.N) % 255 - 127
        pond = (np.arange(relief.N * relief.N).reshape(relief.N, relief.N) * 7) % 256
        a, b = relief.decode(relief.encode(rel.astype(np.int8), pond.astype(np.uint8)))
        self.assertTrue((a == rel).all() and (b == pond).all())
        self.assertEqual(len(relief.encode(rel.astype(np.int8), pond.astype(np.uint8))[:2]), 2)

    def test_acquire_writes_chunks_and_manifest(self):
        x, y, z, cls = street()
        z = z - np.where(np.hypot(x - 80, y - 103) < 1.2, .03, 0)
        with tempfile.TemporaryDirectory() as tmp, \
                mock.patch.object(relief.detail, 'detail_root', return_value=Path(tmp)), \
                mock.patch.object(relief.store, 'active', return_value='snap'), \
                mock.patch.object(relief.store, 'ensure_space'), \
                mock.patch.object(relief, 'paved_mask', return_value=cls), \
                mock.patch.object(relief.time, 'sleep'):
            calls = []
            meta = relief.acquire(chunks=['256:0:0', '256:1:0'], fetcher=lambda cid, p, c: calls.append(cid) or z)
            self.assertEqual(calls, ['256:0:0', '256:1:0'])
            self.assertEqual(set(meta['chunks']), {'256:0:0', '256:1:0'})
            raw = relief.read('256:0:0')
            self.assertEqual(len(raw), 2 * relief.N * relief.N)
            on_disk = json.loads((Path(tmp) / 'relief' / 'relief.json').read_text())
            self.assertIn('2017', on_disk['source']['label'])
            self.assertIn('not resolved', on_disk['limits'])
            self.assertTrue(relief.status()['ready'])
            relief.acquire(chunks=['256:0:0', '256:1:0'], fetcher=lambda cid, p, c: calls.append(cid) or z)
            self.assertEqual(len(calls), 2)                        # finished chunks are not fetched again

    @unittest.skipUnless(os.environ.get('ROC_TEST_NETWORK') == '1', 'set ROC_TEST_NETWORK=1 to query the County service')
    def test_real_service_matches_game_grid(self):
        from downloader import Policy
        dem = relief.fetch('256:-3:2', Policy())
        self.assertEqual(dem.shape, (SIDE, SIDE))
        self.assertTrue(np.isfinite(dem).all())


if __name__ == '__main__':
    unittest.main()
