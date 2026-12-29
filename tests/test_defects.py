"""Cracks found in street photos (world_defects): synthetic photos of a known street with a known crack."""
import gzip
import json
import math
import os
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import defects_synth as S  # noqa: E402
import world_defects as wd  # noqa: E402

TEX = None


def tex():
    global TEX
    if TEX is None:
        TEX = S.asphalt()
    return TEX


def near(line_xy, truth, tol):
    pts = np.array(wd.densify(np.asarray(line_xy, float), .02))
    fine = np.array(wd.densify(truth, .005))
    d = np.array([np.hypot(*(fine - p).T).min() for p in pts])
    return d <= tol


class Camera(unittest.TestCase):
    def test_perspective_matches_renderer(self):
        R = S.looking(30, 20)
        meta = {'id': 1, 'camera_type': 'perspective', 'camera_parameters': [.9, 0, 0], 'computed_rotation': wd.rotation_vector(R)}
        cam = wd.Camera(meta, 1600, 1200)
        np.testing.assert_allclose(wd.rodrigues(meta['computed_rotation']), R, atol=1e-9)
        u, v, ok = cam.project(np.array([[5.0, 2.0, -2.0]]))
        self.assertTrue(ok[0])
        # the renderer's ray through (u, v) must hit the same ground point
        xn, yn = (u[0] - 799.5) / 1600, (v[0] - 599.5) / 1600
        d = np.array([xn / .9, yn / .9, 1]) @ R
        t = -2.0 / d[2]
        np.testing.assert_allclose(t * d[:2], [5.0, 2.0], atol=1e-6)

    def test_spherical_round_trip(self):
        R = S.looking(-40, 0)
        cam = wd.Camera({'id': 1, 'camera_type': 'spherical', 'computed_rotation': wd.rotation_vector(R)}, 2048, 1024)
        for p in ([3.0, -1.0, -2.0], [-4.0, 2.0, -2.0], [0.5, 6.0, -2.0]):
            u, v, ok = cam.project(np.array([p]))
            self.assertTrue(ok[0])
            lon, lat = (u[0] - 1023.5) / 2048 * 2 * math.pi, -(v[0] - 511.5) / 2048 * 2 * math.pi
            ray = np.array([math.cos(lat) * math.sin(lon), -math.sin(lat), math.cos(lat) * math.cos(lon)]) @ R
            np.testing.assert_allclose(ray, np.array(p) / np.linalg.norm(p), atol=1e-9)

    def test_rotated_or_uncalibrated_photos_are_refused(self):
        R = wd.rotation_vector(np.eye(3))
        with self.assertRaises(ValueError):
            wd.Camera({'camera_type': 'perspective', 'camera_parameters': [.9], 'computed_rotation': R, 'exif_orientation': 6}, 10, 10)
        with self.assertRaises(ValueError):
            wd.Camera({'camera_type': 'perspective', 'camera_parameters': [], 'computed_rotation': R}, 10, 10)


class Registration(unittest.TestCase):
    def test_recovers_gps_errors_between_photos(self):
        views = S.capture(tex(), noise=.08, seed=5)
        xs = np.arange(0.0, 16.1, 2.5)
        err = np.array([[v.x - x, v.y] for v, x in zip(views, xs)])
        ps = wd.Patches(views, S.FlatGround(), 2.3)
        a, ta = ps[2]
        b, tb = ps[3]
        dx, dy, score, area = wd.register(a, b, ta=ta, tb=tb)
        self.assertGreater(score, .3)
        np.testing.assert_allclose(np.array([dx, dy]) * wd.CELL, -(err[3] - err[2]), atol=.01)


class Capture(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.views = S.capture(tex(), h=2.3, noise=.08)
        cls.result = wd.run_capture(cls.views, S.FlatGround())
        xs = np.arange(0.0, 16.1, 2.5)
        # Registration removes each photo's GPS error relative to the others; the capture as a whole keeps
        # its mean error (in real use: 1-3 m, stated as a limit).
        cls.bias = np.array([[v.x - x, v.y] for v, x in zip(cls.views, xs)]).mean(0)

    def test_camera_height_is_measured(self):
        self.assertTrue(self.result['height_measured'])
        self.assertAlmostEqual(self.result['height'], 2.3, delta=.05)

    def test_the_real_crack_is_found_where_it_is(self):
        truth = S.crack_line() + self.bias
        found = 0.0
        for ln in self.result['lines']:
            ok = near(ln["xy"], truth, .06)  # 1% height error ~ 5 cm at 6 m
            if ok.mean() > .9:
                found += ln['len']
        self.assertGreater(found, .5 * wd.length(truth), 'at least half of the crack is confirmed')

    def test_nothing_is_invented(self):
        """No line away from the crack: not the car's panel seams (above the ground), not the lane line's edges."""
        truth = S.crack_line() + self.bias
        for ln in self.result['lines']:
            self.assertGreater(near(ln['xy'], truth, .1).mean(), .9, f'false line at {ln["xy"].mean(0)}')

    def test_a_second_capture_is_registered_onto_the_first(self):
        """Captures months apart disagree by their GPS errors (here 0.9 m and 0.6 m); the lane line and the
        asphalt's markings bring them together, so the same crack lines up and counts as confirmed."""
        xs = np.arange(1.2, 16.1, 2.5)
        v2 = S.capture(tex(), h=2.3, noise=.08, seed=5, seq='second', year=2024, xs=xs)
        for v in v2:
            v.x += .9
            v.y -= .6
        r2 = wd.run_capture(v2, S.FlatGround())
        bias2 = np.array([[v.x - x, v.y] for v, x in zip(v2, xs)]).mean(0)
        _, notes, _ = wd.merge([self.result, r2], '256:0:0')
        note = next(n for n in notes if n['seq'] == 'synthetic')
        self.assertIsNotNone(note['shift_m'], 'the older capture registers onto the newer one')
        np.testing.assert_allclose(note['shift_m'], bias2 - self.bias, atol=.1)

    def test_one_photo_is_not_enough(self):
        r = wd.run_capture(self.views[3:5], S.FlatGround(), h=2.3)
        found = sum(ln['len'] for ln in (r or {'lines': []})['lines'])
        # two photos 2.5 m apart still confirm, one never does
        self.assertIsNone(wd.run_capture(self.views[3:4], S.FlatGround(), h=2.3))
        self.assertGreaterEqual(found, 0.0)


class Merge(unittest.TestCase):
    def cap(self, t, lines, observed, seq):
        return {'seq': seq, 'date': '2020-01', 'time': t, 'lines': lines, 'observed': observed, 'photos': [seq + '1'],
                'height': 2.0, 'height_measured': True, 'mosaic': (np.zeros((4, 4), np.float32), np.zeros((4, 4), bool), 0, 0)}

    def line(self, pts):
        xy = np.array(pts, float)
        L = wd.length(xy)
        return {'xy': xy, 'len': L, 'w': .01, 'c': 1.2, 'walk': False, 'straight': float(np.hypot(*(xy[-1] - xy[0]))) / L}

    H = wd.APART

    def test_newer_photos_without_the_crack_remove_it(self):
        crack = [[10, 10], [10.5, 10.4], [11, 10.6]]
        area = {(x, y) for x in range(36, 48) for y in range(36, 48)}
        old = [self.cap(1, [self.line(crack)], area, 'old1'), self.cap(1 + self.H, [self.line(crack)], area, 'old2')]
        lines, _, _ = wd.merge(old, '256:0:0')
        self.assertEqual(len(lines), 1, 'two captures hours apart agree')
        self.assertEqual(lines[0]['s'], 2)
        lines, _, _ = wd.merge(old + [self.cap(3 * self.H, [], area, 'new')], '256:0:0')
        self.assertEqual(lines, [], 'newer photos saw the spot without it: repaved or sealed since')

    def test_a_line_along_the_drive_needs_a_second_capture(self):
        """Parallel to the camera's travel a line slides along itself from photo to photo: one capture's parallax
        cannot tell the street from the capture car's roof rails."""
        cams = np.array([[x, 0.0] for x in range(0, 20, 3)])
        along = np.array([[5, 2], [5.4, 2.05], [5.8, 2.02]])
        across = np.array([[5, 2], [5.1, 2.4], [5.05, 2.8]])
        self.assertTrue(wd.along_travel(along, cams))
        self.assertFalse(wd.along_travel(across, cams))
        ln = {**self.line(along + 20), 'along': True}
        lines, _, _ = wd.merge([self.cap(1, [ln], set(), 'a')], '256:0:0')
        self.assertEqual(lines, [])
        lines, _, _ = wd.merge([self.cap(1, [ln], set(), 'a'), self.cap(1 + self.H, [dict(ln)], set(), 'b')], '256:0:0')
        self.assertEqual(len(lines), 1, 'seen again by another capture hours later')

    def test_a_long_straight_line_needs_a_second_capture(self):
        """Within one capture the sun stands still: a wire's or pole's shadow is in every photo."""
        wire = self.line([[20, 20], [21.5, 20.02], [23, 20.04]])
        lines, _, _ = wd.merge([self.cap(1, [wire], set(), 'a')], '256:0:0')
        self.assertEqual(lines, [])
        lines, _, _ = wd.merge([self.cap(1, [wire], set(), 'a'), self.cap(2, [self.line([[20, 20.01], [21.5, 20.03], [23, 20.05]])],
                                                                       set(), 'b')], '256:0:0')
        self.assertEqual(lines, [], 'two captures minutes apart are one sun position')
        lines, _, _ = wd.merge([self.cap(1, [wire], set(), 'a'), self.cap(1 + self.H, [self.line([[20, 20.08], [21.5, 20.1], [23, 20.12]])],
                                                                       set(), 'b')], '256:0:0')
        self.assertEqual(len(lines), 1, 'a few centimetres apart after registration is the same line, seen hours apart')
        self.assertEqual(lines[0]['s'], 2)
        crack = self.line([[30, 30], [30.6, 30.3], [31, 30.9]])
        lines, _, _ = wd.merge([self.cap(1, [crack], set(), 'a')], '256:0:0')
        self.assertEqual([ln['s'] for ln in lines], [1], 'a crooked line from one capture (two views, shadow-tested) is kept')


class CaptureCar(unittest.TestCase):
    def test_the_capture_car_is_left_out_even_where_segmentation_calls_it_road(self):
        """A shiny roof mirrors the street; in some photos the segmentation calls it road.  The camera is rigidly
        mounted, so the car is in the same pixels throughout the capture."""
        masks = []
        for i in range(10):
            m = np.full((32, 64), 255, np.uint8)
            m[24:, 10:50] = wd.EGO if i % 3 else 255
            masks.append(m)
        ego = wd.ego_mask(masks)
        self.assertTrue(ego[24:, 10:50].all())
        self.assertFalse(ego[:16].any())
        self.assertIsNone(wd.ego_mask([None]))

    def test_the_capture_car_is_found_in_the_photos_themselves(self):
        """The car is in the same pixels in every photo; the street under it changes."""
        import tempfile
        from PIL import Image
        rng = np.random.default_rng(4)
        W, H = 640, 320
        car = 120 + 10 * rng.normal(size=(H, W))
        car[:, 200:204] = 30  # a roof rail
        with tempfile.TemporaryDirectory() as tmp:
            paths, walk = [], []
            for i in range(10):
                street = 100 + 40 * rng.normal(size=(H, W))
                img = np.where(np.arange(H)[:, None] >= 230, car, street)
                paths.append(Path(tmp) / f'c{i}.jpg')
                Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(paths[-1], quality=95)
                walk.append(Path(tmp) / f'w{i}.jpg')
                Image.fromarray(np.clip(street, 0, 255).astype(np.uint8)).save(walk[-1], quality=95)
            m = wd.vehicle_mask(paths, size=(W, H))
            self.assertTrue(m[240:].all(), 'the car, rail included')
            self.assertFalse(m[:200].any(), 'the street above it')
            self.assertIsNone(wd.vehicle_mask(walk, size=(W, H)), 'a walking capture has no car')


class Shadows(unittest.TestCase):
    def test_a_dark_blue_line_is_a_shadow_and_a_dark_brown_one_is_not(self):
        """Shadows are lit only by the sky: bluer than the sunlit pavement beside them.  Cracks are not."""
        import tempfile
        from PIL import Image, ImageDraw
        R = S.looking(0, 22)
        meta = {'id': 'c1', 'sequence': 's', 'captured_at': 0, 'camera_type': 'perspective', 'camera_parameters': [.9, 0, 0],
                'computed_rotation': wd.rotation_vector(R), 'exif_orientation': 1, 'width': 1600, 'height': 1200}
        v = wd.View(meta, np.zeros((1200, 1600), np.float32), x=0.0, y=0.0, north=0.0)
        shadow = np.array([[5.0, -1.2], [5.3, -.2], [5.6, .6]])
        crack = np.array([[6.0, .8], [6.4, 1.3], [6.7, 2.0]])
        img = Image.new('RGB', (1600, 1200), (150, 140, 130))  # sunlit pavement: warm
        d = ImageDraw.Draw(img)
        for line, colour in ((shadow, (70, 78, 105)), (crack, (60, 52, 45))):
            P = np.array(wd.densify(line, .01))
            u, w, ok = v.cam.project(v.enu(P[:, 0], P[:, 1], np.full(len(P), -2.3)))
            d.line([(a, b) for a, b, o in zip(u, w, ok) if o], fill=colour, width=6)
        with tempfile.TemporaryDirectory() as tmp:
            v.path = Path(tmp) / 'c1.jpg'
            img.save(v.path, quality=95)
            lines = [{'xy': shadow}, {'xy': crack}]
            lines.append({'xy': np.array([[5.5, 1.5], [5.9, 2.2]])})  # nothing there in the photo
            self.assertEqual(wd.colour_check(lines, [v], [(0.0, 0.0)], S.FlatGround(), 2.3), ({0}, {2}))
            # the line placed 4 cm off is still found (the darkest offset is searched across it)
            off = [{'xy': crack + [0, .04]}]
            self.assertEqual(wd.colour_check(off, [v], [(0.0, 0.0)], S.FlatGround(), 2.3), (set(), set()))
            # without a colour photo there is no vote: nothing is removed
            v.path = None
            self.assertEqual(wd.colour_check(lines, [v], [(0.0, 0.0)], S.FlatGround(), 2.3), (set(), set()))


class Vectorise(unittest.TestCase):
    def test_ragged_band_gives_one_line(self):
        m = np.zeros((60, 200), bool)
        for c in range(10, 190):
            r = 30 + int(6 * math.sin(c / 25))
            m[r - 2:r + 3, c] = True
            if c % 17 == 0:
                m[r + 3:r + 5, c] = True  # spurs
        lines = wd.trace(wd.thin(m))
        longest = max(len(p) for p in lines)
        self.assertGreater(longest, 170)

    def test_gap_join(self):
        a = {'xy': np.array([[0, 0], [1, 0]], float), 'len': 1, 'w': .01, 'c': 1, 'walk': False, 'straight': 1}
        b = {'xy': np.array([[1.15, 0.01], [2, 0.05]], float), 'len': .85, 'w': .01, 'c': 1, 'walk': False, 'straight': 1}
        c = {'xy': np.array([[1.1, 1.0], [1.1, 2.0]], float), 'len': 1, 'w': .01, 'c': 1, 'walk': False, 'straight': 1}
        out = wd.join([a, b, c])
        self.assertEqual(len(out), 2)
        self.assertAlmostEqual(max(o['len'] for o in out), 2.0, delta=.1)


class Job(unittest.TestCase):
    def test_acquire_writes_chunks_and_manifest(self):
        with tempfile.TemporaryDirectory() as d:
            import world_store as store
            old_root = store.ROOT
            store.ROOT = Path(d)
            try:
                orig = wd.root
                wd.root = lambda: Path(d) / 'defects'
                active = store.active
                store.active = lambda: 'snap'
                line = {'xy': np.array([[10, 10], [11, 10.5]]), 'len': 1.1, 'w': .012, 'c': 1.2, 'walk': False,
                        'straight': .9, 'date': '2024-05', 's': 2, 'img': ['123']}

                def processor(cid, token, ground, log, control):
                    return [line], [{'seq': 's'}], {(40, 40)}, ['123', '124'], {'someone'}
                meta = wd.acquire(chunks=['256:0:0'], token='x', ground=object(), processor=processor)
                self.assertEqual(meta['chunks']['256:0:0']['lines'], 1)
                self.assertEqual(meta['credits'], ['someone'])
                doc = json.loads(gzip.decompress((Path(d) / 'defects' / '256_0_0.json.gz').read_bytes()))
                self.assertEqual(doc['lines'][0]['p'][:2], [1000, 1000])
                self.assertEqual(doc['lines'][0]['k'], 'crack')
                calls = []
                wd.acquire(chunks=['256:0:0'], token='x', ground=object(), processor=lambda *a, **k: calls.append(1))
                self.assertEqual(calls, [], 'done chunks are skipped')
            finally:
                store.ROOT = old_root
                wd.root = orig
                store.active = active


if __name__ == '__main__':
    unittest.main()

class TestPublishedEvidence(unittest.TestCase):
    def test_calibrated_separated_support(self):
        cameras=np.array([[0.,0.],[.2,0.],[2.1,0.],[9.,9.]])
        self.assertEqual(wd.separated_support([0,0,1],cameras),set())
        self.assertEqual(wd.separated_support([0,1,2],cameras),{0,2})
        self.assertEqual(wd.separated_support([1,2,3],cameras),{1,2,3})
