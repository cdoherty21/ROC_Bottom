"""Pavement tone, warmth and paint wear measured from an aerial photo (world_pavement), on synthetic streets."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

import world_pavement as wp

S = 480


def srgb(lin):
    return np.clip(np.rint(np.clip(lin, 0, 1) ** (1 / 2.2) * 255), 0, 255).astype(np.uint8)


def street(seed=1):
    """120 m square: an 24 m wide street along x between pale sidewalks, with a darker overlay in its east half."""
    rng = np.random.default_rng(seed)
    paved = np.full((S, S), 2, np.uint8)
    paved[192:288] = 1
    lum = np.where(paved == 1, wp.REF, .75).astype(float)
    lum[192:288, 240:] *= .6
    lum *= 1 + rng.normal(0, .03, lum.shape)
    r = np.exp(wp.REF_WARM / 2)
    return np.stack([lum * r, lum, lum / r], -1), paved


class Tone(unittest.TestCase):
    def test_patches_are_kept_and_cars_paint_and_kerbs_are_not(self):
        lin, paved = street()
        lin[196:204, 100:118] = [.02, .02, .025]     # a black car
        lin[210:218, 60:78] = [.95, .95, .95]        # a white one
        lin[239:241, :240] = [.9, .9, .85]           # a lane line
        tone, warm, known = wp.measure(srgb(lin), paved)
        road = paved == 1
        self.assertTrue(known[road].all())
        self.assertLess(np.abs(tone[192:288, 4:225]).max(), .16)                       # old half: typical, nothing left of cars or paint
        self.assertAlmostEqual(float(np.median(tone[200:280, 260:470])), np.log(.6), delta=.04)
        edge = tone[270, 230:250]
        self.assertGreater(edge[5] - edge[14], .35)                                    # the overlay's edge stays sharp (2 m)
        self.assertLess(np.abs(np.median(warm[road])), .04)

    def test_a_building_shadow_is_not_dark_asphalt(self):
        lin, paved = street()
        lin[:, 60:160] *= [.10, .14, .24]
        tone, _, known = wp.measure(srgb(lin), paved)
        self.assertTrue(known[240, 110])
        self.assertLess(abs(float(np.median(tone[200:280, 70:150]))), .1)

    def test_no_road_measures_nothing(self):
        lin, paved = street()
        tone, warm, known = wp.measure(srgb(lin), np.full_like(paved, 2))
        self.assertFalse(known.any())


class Paint(unittest.TestCase):
    def left(self, strength, shift=0, shade=1.0):
        lin, paved = street()
        want = {k: np.zeros((S, S), np.float32) for k in wp.PAINT_GAIN}
        for x in range(80, 100, 4):                                                    # crosswalk bars 0.5 m wide, 1 m apart
            want['crosswalk'][200:280, x:x + 2] = 1
            lin[200:280, x + shift:x + 2 + shift] *= 1 + wp.PAINT_GAIN['crosswalk'] * strength
        lin *= shade
        rgb = srgb(lin)
        tone, _, _ = wp.measure(rgb, paved)
        return wp.paint_left(rgb, paved, want, tone)

    def test_share_of_paint_left(self):
        for strength in (1.0, .5, .1):
            got = float(np.nanmedian(self.left(strength)[210:270, 84:96]))
            self.assertAlmostEqual(got, strength, delta=.17, msg=str(strength))

    def test_a_marking_drawn_half_a_metre_off_still_counts(self):
        self.assertGreater(float(np.nanmedian(self.left(1.0, shift=2)[210:270, 84:96])), .75)

    def test_a_marking_the_street_does_not_have(self):
        self.assertLess(float(np.nanmax(self.left(0.0)[210:270, 84:96])), .08)

    def test_unknown_away_from_markings(self):
        self.assertTrue(np.isnan(self.left(1.0)[240, 300]))


class Store(unittest.TestCase):
    def test_round_trip(self):
        tone = np.full((wp.N, wp.N), -.3, np.float32)
        known = np.ones((wp.N, wp.N), bool)
        known[:4] = False
        left = np.full((wp.N, wp.N), np.nan)
        left[400:440, 400:440] = .25
        t, w, p = wp.decode(wp.encode(tone, np.full_like(tone, .1), known, left))
        self.assertAlmostEqual(float(t[500, 500]), -.3, delta=.004)
        self.assertEqual(float(t[0, 0]), 0)
        self.assertAlmostEqual(float(w[100, 100]), .1, delta=.004)
        self.assertAlmostEqual(float(p[105, 105]), .25, delta=.003)
        self.assertAlmostEqual(float(p[10, 10]), wp.PAINT_REST, delta=.003)

    def test_made_once_and_again_when_damaged_or_older_than_the_photo(self):
        with tempfile.TemporaryDirectory() as folder:
            src = Path(folder) / 'photo.jpg'
            src.write_bytes(b'x')
            flat = np.zeros((wp.N, wp.N), np.float32)
            packed = wp.encode(flat, flat, flat == 0)
            with mock.patch.object(wp, 'root', lambda: Path(folder) / 'pavement'), \
                 mock.patch.object(wp.detail, 'ortho_path', lambda cid: src if cid == '256:0:0' else None), \
                 mock.patch.object(wp, 'build', return_value=packed) as build:
                self.assertIsNone(wp.read('256:5:5'))
                self.assertEqual(len(wp.read('256:0:0')), wp.BYTES)
                wp.read('256:0:0')
                self.assertEqual(build.call_count, 1)
                wp.chunk_path('256:0:0').write_bytes(packed[:50])
                self.assertEqual(len(wp.read('256:0:0')), wp.BYTES)
                self.assertEqual(build.call_count, 2)


class Grain(unittest.TestCase):
    def test_the_tiled_stone_grain_holds_no_stain_or_crack_that_could_repeat(self):
        from PIL import Image
        path = Path(wp.__file__).with_name('vendor') / 'asphalt-grain.jpg'
        with Image.open(path) as im:
            a = np.asarray(im.convert('L'), np.float32) / 127.5
        n = a.shape[0] // 32
        blocks = a[:n * 32, :n * 32].reshape(n, 32, n, 32).mean((1, 3))                # 6 cm blocks
        self.assertLess(float(np.abs(blocks - blocks.mean()).max()), .16)
        lines = np.concatenate([a.mean(0), a.mean(1)])                                 # a seam across the tile would show here
        self.assertLess(float(np.abs(lines - lines.mean()).max()), .08)


if __name__ == '__main__':
    unittest.main()
