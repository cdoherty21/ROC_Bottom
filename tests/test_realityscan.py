"""RealityScan pipeline (world_realityscan.py, tools/blender_recon.py).

Pure geometry and bookkeeping run everywhere.  The Blender test runs real Blender when it is installed.
A real RealityScan run is opt-in (ROC_TEST_REALITYSCAN=1) because it needs the Windows application.
"""
import json
import math
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import numpy as np

import devtools
import world_realityscan as rs
import world_store as store


def rot(yaw_deg, pitch_deg=0.0):
    """World->camera (OpenCV axes) for a level camera looking at compass bearing ``yaw_deg``."""
    y = math.radians(yaw_deg)
    fwd = np.array([math.sin(y), math.cos(y), 0.0])
    right = np.array([math.cos(y), -math.sin(y), 0.0])
    down = np.cross(fwd, right)
    r = np.array([right, down, fwd])
    p = math.radians(pitch_deg)
    tilt = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    return tilt @ r


class Hardware(unittest.TestCase):
    RS = {'path': 'C:/x/RealityScan.exe', 'version': '2.2'}

    def test_intel_laptop_aligns_but_cannot_texture(self):
        out = rs.classify(self.RS, [], ['Intel(R) UHD Graphics 620'], 15.8, 8, 700)
        self.assertEqual(out['stages'], {'align': True, 'preview_mesh': True, 'mesh': False, 'texture': False})
        self.assertTrue(any('CUDA' in p for p in out['problems']))

    def test_cuda_workstation_runs_everything(self):
        out = rs.classify(self.RS, [{'name': 'RTX 3090', 'compute_cap': 8.6, 'memory_mb': 24576}], ['NVIDIA GeForce RTX 3090'], 64, 16, 900)
        self.assertTrue(all(out['stages'].values()))
        self.assertEqual(out['problems'], [])

    def test_old_gpu_low_ram_and_missing_tool(self):
        self.assertFalse(rs.classify(self.RS, [{'name': 'GT 610', 'compute_cap': 2.1, 'memory_mb': 1024}], ['NVIDIA'], 16, 4, 100)['stages']['texture'])
        self.assertFalse(rs.classify(self.RS, [], [], 4, 4, 100)['stages']['align'])
        self.assertFalse(rs.classify(None, [], [], 16, 4, 100)['stages']['align'])

    def test_what_realityscan_said_wins(self):
        out = rs.classify(self.RS, [{'name': 'RTX', 'compute_cap': 8.6, 'memory_mb': 8000}], ['NVIDIA'], 32, 8, 100, {'cuda_missing': True})
        self.assertFalse(out['stages']['texture'])


class Files(unittest.TestCase):
    def test_xmp_round_trip(self):
        r = rot(37, -5)
        text = rs.xmp_prior([10.5, -20.25, 3.0], r.tolist(), 0.85)
        back = rs.parse_xmp(text)
        self.assertTrue(np.allclose(back['position'], [10.5, -20.25, 3.0]))
        self.assertTrue(np.allclose(back['rotation'], r))
        self.assertAlmostEqual(back['focal35'], 0.85 * 36, places=4)
        self.assertIn('xcr:PosePrior="initial"', text)

    def test_parse_realityscan_export(self):
        text = ('<rdf:Description xcr:Version="4" xcr:PosePrior="initial" xcr:FocalLength35mm="33.0" '
                'xmlns:xcr="http://www.capturingreality.com/ns/xcr/1.1#"><xcr:Rotation>1 0 0 0 1 0 0 0 1</xcr:Rotation>'
                '<xcr:Position>-10.8 -48.39 8.9</xcr:Position></rdf:Description>')
        self.assertEqual(rs.parse_xmp(text)['position'], [-10.8, -48.39, 8.9])
        self.assertIsNone(rs.parse_xmp('<x/>'))

    def test_region_box_is_xyz_extents(self):
        # Verified against RealityScan 2.2: widthHeightDepth are the x, y, z extents in the component frame.
        box = rs.rsbox([1, 2, 3], [20, 40, 8])
        self.assertIn('<widthHeightDepth>20.000000 40.000000 8.000000</widthHeightDepth>', box)
        self.assertIn('<centre>1.000000 2.000000 3.000000</centre>', box)


class Georeference(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(4)
        a = rng.normal(size=(3, 3))
        q, _ = np.linalg.qr(a)
        if np.linalg.det(q) < 0:
            q[:, 0] *= -1
        self.q, self.s, self.t = q, 0.37, np.array([500.0, -300.0, 4.0])
        # Cameras in a straight line down a street (positions alone cannot fix the roll about the street).
        self.pairs = []
        for k in range(12):
            w_pos = np.array([k * 6.0, 0.0, 2.0])
            w_rot = rot(90 if k % 2 else 0)
            rs_pos = self.q.T @ (w_pos - self.t) / self.s
            rs_rot = w_rot @ self.q
            self.pairs.append({'rs_pos': rs_pos.tolist(), 'rs_rot': rs_rot.tolist(), 'w_pos': w_pos.tolist(), 'w_rot': w_rot.tolist()})

    def test_recovers_similarity_from_cameras_in_a_line(self):
        fit = rs.fit_similarity(self.pairs)
        self.assertLess(fit['rms_m'], 1e-6)
        self.assertAlmostEqual(fit['scale'], self.s, places=6)
        p = np.array([3.0, -7.0, 1.0])
        self.assertTrue(np.allclose(rs.apply(fit['matrix'], p), self.s * self.q @ p + self.t))

    def test_bad_gps_is_dropped(self):
        pairs = [dict(p) for p in self.pairs]
        pairs[3]['w_pos'] = [p + 40 for p in pairs[3]['w_pos']]
        fit = rs.fit_similarity(pairs)
        self.assertEqual(fit['inliers'], 11)
        self.assertLess(fit['rms_m'], 1e-6)

    def test_refuses_degenerate_input(self):
        with self.assertRaises(ValueError):
            rs.fit_similarity(self.pairs[:2])
        line = [{**p, 'w_rot': None} for p in self.pairs]
        with self.assertRaises(ValueError):
            rs.fit_similarity(line)

    def test_region_holds_the_footprint(self):
        fit = rs.fit_similarity(self.pairs)
        b = {'ring': [[0, 0], [20, 0], [20, 10], [0, 10]], 'base': 0.0, 'height': 12.0}
        centre, size = rs.region_for(b, fit['matrix'])
        inv = np.asarray(rs.inverse(fit['matrix']))
        for x, y, z in ((0, 0, 0), (20, 10, 12), (20, 0, 6)):
            p = inv[:3, :3] @ [x, y, z] + inv[:3, 3]
            self.assertTrue(np.all(np.abs(p - centre) <= np.array(size) / 2 + 1e-6))


class Panorama(unittest.TestCase):
    def test_face_looks_where_its_rotation_says(self):
        from PIL import Image
        w, h = 720, 360
        u = (np.arange(w) + 0.5) / w
        lon = (u - 0.5) * 360                      # -180..180 across the panorama
        img = np.zeros((h, w, 3), np.uint8)
        img[..., 0] = np.clip((lon + 180) / 360 * 255, 0, 255)[None, :]
        img[..., 1] = np.linspace(0, 255, h)[:, None]
        pano = Image.fromarray(img)
        r_cam = rot(0)
        for yaw in (0, 90, 180, 270):
            face, rf, f = rs.equirect_face(pano, r_cam, yaw, size=64)
            centre = np.asarray(face)[32, 32]
            expect = ((yaw + 180) % 360 - 180 + 180) / 360 * 255
            if yaw != 180:     # 180 sits on the panorama seam (wraps between 0 and 255)
                self.assertAlmostEqual(float(centre[0]), expect, delta=6)
            self.assertAlmostEqual(float(centre[1]), 127, delta=6)          # horizon row
            self.assertAlmostEqual(rs.heading_of(np.asarray(rf)), yaw % 360, delta=0.01)
            self.assertAlmostEqual(f, 0.5, places=6)                        # 90 degree field of view


class Grouping(unittest.TestCase):
    def setUp(self):
        self.buildings = {
            'osm-way-1': {'id': 'osm-way-1', 'ring': [[0, 0], [20, 0], [20, 15], [0, 15]], 'base': 0, 'height': 12},
            'osm-way-2': {'id': 'osm-way-2', 'ring': [[0, 30], [20, 30], [20, 45], [0, 45]], 'base': 0, 'height': 12},
        }
        self.walls = rs.walls_of(self.buildings)

    def test_photos_in_front_count_and_hidden_building_does_not(self):
        # Five cameras south of building 1 look north (building 2 hides behind it).
        images = [{'id': f'c{k}', 'position': [2 + k * 4, -15, 2], 'rotation': rot(0 + (k - 2) * 8).tolist(), 'focal': 0.8} for k in range(5)]
        per_b, per_w = rs.group(images, self.buildings, self.walls)
        self.assertEqual(per_b.get('osm-way-1'), {f'c{k}' for k in range(5)})
        self.assertNotIn('osm-way-2', per_b)
        cov = rs.coverage(self.buildings, self.walls, per_b, per_w)
        south = next(w for w in cov['osm-way-1']['walls'] if w['wall'] == 0)
        self.assertTrue(south['covered'])
        self.assertAlmostEqual(cov['osm-way-1']['covered_wall_m'], 20.0)
        self.assertEqual(cov['osm-way-2']['rating'], 'insufficient')

    def test_camera_behind_a_wall_sees_nothing_of_it(self):
        images = [{'id': 'in', 'position': [10, 7, 2], 'rotation': rot(180).tolist(), 'focal': 0.8}]
        per_b, _ = rs.group(images, self.buildings, self.walls)
        self.assertEqual(per_b, {})

    def test_video_frames_use_the_spec_building(self):
        images = [{'id': 'v1', 'position': None, 'rotation': None, 'video_buildings': ['osm-way-2', 'osm-way-99']}]
        per_b, _ = rs.group(images, self.buildings, self.walls)
        self.assertEqual(per_b, {'osm-way-2': {'v1'}})


class GateAndCache(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.old_root = store.ROOT
        store.ROOT = self.tmp

    def tearDown(self):
        store.ROOT = self.old_root
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_preview_never_passes(self):
        rec = {'quality': 'preview', 'textured': False, 'registered_images': 20, 'georef': {'rms_m': 1.0},
               'stats': {'footprint_fit': 0.9, 'height_error': 0.05, 'lod0_triangles': 40000}}
        g = rs.gate(rec)
        self.assertFalse(g['passed'])
        self.assertTrue(any('CUDA' in r for r in g['reasons']))
        rec.update(quality='normal', textured=True)
        self.assertTrue(rs.gate(rec)['passed'])
        rec['stats']['footprint_fit'] = 0.3
        self.assertFalse(rs.gate(rec)['passed'])

    def test_log_parsing_detects_missing_cuda_even_with_exit_0(self):
        def fake(cmd, log, timeout, check=None, poll=None, cwd=None, env=None):
            Path(log).parent.mkdir(parents=True, exist_ok=True)
            Path(log).write_text("Executing command 'calculateTexture'\nSuppressed message box with text: 'RealityScan could not "
                                 "find a usable NVIDIA graphics card. Some features require...'\nFinalizing 3 components\n")
            return 0
        with mock.patch.object(devtools, 'run_watched', fake):
            out = rs.run_realityscan('RealityScan.exe', ['-calculateTexture'], self.tmp / 'w', 'model')
        self.assertTrue(out['cuda_missing'])
        self.assertEqual(out['components'], 3)

    def test_failed_exit_code_raises(self):
        def fake(cmd, log, *a, **k):
            Path(log).parent.mkdir(parents=True, exist_ok=True)
            Path(log).write_text('Error: something broke\n')
            return 2181038335
        with mock.patch.object(devtools, 'run_watched', fake), self.assertRaises(rs.RealityScanError):
            rs.run_realityscan('RealityScan.exe', ['-align'], self.tmp / 'w', 'align')

    def test_alignment_is_cached_and_only_changed_xmps_count(self):
        src = self.tmp / 'src'
        src.mkdir()
        images = []
        for k in range(4):
            p = src / f'{k}.jpg'
            p.write_bytes(b'jpg' + bytes([k]))
            images.append({'id': f'img{k}', 'path': str(p), 'position': [k, 0, 2] if k < 3 else None,
                           'rotation': rot(0).tolist() if k < 3 else None, 'focal': 0.8})
        calls = []
        shift = np.array([-573.5, 549.9, 9.6])
        verts = np.array([[0, 0, 0], [4, 0, 1], [0, 6, 2], [3, 3, 9], [1, 5, 4]], float)

        def after(steps, flag):
            return [Path(steps[i + 1]) for i, s in enumerate(steps) if s == flag]

        def fake_run(exe, steps, work, name, check, progress):
            calls.append(name)
            folder = Path(work) / 'images'
            if name == 'align':
                # RealityScan registers img0 and img3 (rewrites their XMP); img1/img2 stay unregistered priors.
                for stem in ('img0', 'img3'):
                    (folder / f'{stem}.xmp').write_text(rs.xmp_prior([9, 9, 9], np.eye(3).tolist(), 1.0).replace('Version="3"', 'Version="4"'))
                (Path(work) / 'block.rsproj').write_text('<component name="Component 0"/><component name="Component 1"/>')
            elif name == 'components':
                lists = after(steps, '-exportRegistration')
                lists[0].write_text(str(folder / 'img0.jpg') + '\n')
                lists[1].write_text(str(folder / 'img3.jpg') + '\n')       # a video-only component: no prior
                for ply in after(steps, '-exportSparsePointCloud'):
                    ply.write_text('ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\n'
                                   'property float z\nend_header\n1 2 3\n')
            else:
                grid, proj = after(steps, '-exportSelectedModel')
                grid.write_text(''.join(f'v {x} {y} {z}\n' for x, y, z in verts))
                proj.write_text(''.join(f'v {x} {y} {z}\n' for x, y, z in verts + shift))
                self.assertIn('exportCoordinateSystemType="1"', Path(steps[-1]).read_text())
            return {'step': name, 'exit_code': 0, 'components': 2, 'cuda_missing': False}
        with mock.patch.object(rs, 'run_realityscan', fake_run):
            first = rs.align_block('x', images, self.tmp / 'block', lambda: None, lambda *a: None)
            second = rs.align_block('x', images, self.tmp / 'block', lambda: None, lambda *a: None)
        self.assertEqual(sorted(first['registered']), ['img0', 'img3'])
        self.assertTrue(second['reused'])
        self.assertEqual(calls, ['align', 'components', 'frame-c000'])     # the video-only component gets no frame
        self.assertTrue((self.tmp / 'block' / 'images' / 'img1.xmp').is_file())
        self.assertFalse((self.tmp / 'block' / 'images' / 'img3.jpg').with_suffix('.xmp').read_text().count('Version="3"'))
        self.assertTrue(second['registered']['img0']['georeferenced'])
        self.assertFalse(second['registered']['img3']['georeferenced'])
        c0 = second['component_clouds'][0]
        np.testing.assert_allclose(np.asarray(c0['to_project'])[:3, 3], shift, atol=1e-6)
        np.testing.assert_allclose(np.asarray(c0['to_project'])[:3, :3], np.eye(3), atol=1e-9)
        # Placing: a photo in the floating component is unplaced, not registered.
        fit = {'matrix': np.eye(4).tolist(), 'scale': 1.0}
        posed = {im['id']: im for im in rs.world_poses(images, second, fit)}
        self.assertTrue(posed['img0']['registered'])
        self.assertTrue(posed['img3'].get('unplaced'))
        self.assertFalse(posed['img3'].get('registered'))

    def test_similarity_from_points(self):
        a = np.random.default_rng(1).normal(size=(50, 3)) * 10
        r = rot(0.3)
        b = 1.5 * a @ r.T + [100, -40, 7]
        m, rms = rs.similarity_from_points(a, b)
        self.assertLess(rms, 1e-9)
        np.testing.assert_allclose(np.asarray(m)[:3, :3], 1.5 * r, atol=1e-9)
        # Region and placement use grid -> project -> world.
        world = rs.compose(np.diag([1, 1, 1, 1.0]).tolist(), m)
        np.testing.assert_allclose(rs.apply(world, a[0]), b[0], atol=1e-9)

    def test_asset_paths_are_confined(self):
        folder = rs.root() / 'buildings' / 'osm-way-5' / 'k' / 'blender'
        folder.mkdir(parents=True)
        (folder / 'lod0.glb').write_bytes(b'glTF')
        rs.write_json(rs.index_path(), {'buildings': {'osm-way-5': {'state': 'complete', 'folder': str(folder.parent),
                                                                    'gate': {'passed': True}}}})
        self.assertEqual(rs.asset_file('osm-way-5', 'lod0.glb'), folder / 'lod0.glb')
        self.assertIsNone(rs.asset_file('osm-way-5', '../index.json'))
        self.assertIsNone(rs.asset_file('../../x', 'lod0.glb'))
        self.assertIn('osm-way-5', rs.accepted())
        rs.review('osm-way-5', 'rejected', 'wrong roof')
        self.assertNotIn('osm-way-5', rs.accepted())


@unittest.skipUnless(devtools.detect()['blender'], 'Blender not installed')
class BlenderStage(unittest.TestCase):
    def test_crop_lods_collision_and_exports(self):
        tmp = Path(tempfile.mkdtemp())
        try:
            # A 20 x 12 x 10 m block (the building) plus a 'tree' 8 m outside its footprint that must be cut away;
            # coordinates are in a made-up RealityScan frame that the matrix turns into world metres.
            v, f = [], []

            def box(x0, y0, z0, x1, y1, z1, n=8):
                base = len(v)
                for i in range(n + 1):
                    for j in range(n + 1):
                        for k in range(n + 1):
                            v.append((x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / n, z0 + (z1 - z0) * k / n))
                idx = lambda i, j, k: base + (i * (n + 1) + j) * (n + 1) + k
                for a in range(n):
                    for b in range(n):
                        for fixed, quad in ((0, lambda c: (idx(0, a, b), idx(0, a + 1, b), idx(0, a + 1, b + 1), idx(0, a, b + 1))),
                                            (1, lambda c: (idx(n, a, b), idx(n, a, b + 1), idx(n, a + 1, b + 1), idx(n, a + 1, b))),
                                            (2, lambda c: (idx(a, 0, b), idx(a, 0, b + 1), idx(a + 1, 0, b + 1), idx(a + 1, 0, b))),
                                            (3, lambda c: (idx(a, n, b), idx(a + 1, n, b), idx(a + 1, n, b + 1), idx(a, n, b + 1))),
                                            (4, lambda c: (idx(a, b, n), idx(a + 1, b, n), idx(a + 1, b + 1, n), idx(a, b + 1, n)))):
                            f.append(quad(fixed))
            box(0, 0, 0, 10, 6, 5)          # building in RS units (scale 2 -> 20 x 12 x 10 m)
            box(14, 0, 0, 15, 1, 3, n=4)    # tree / neighbour, outside the footprint
            obj = tmp / 'model.obj'
            obj.write_text('\n'.join(['v %f %f %f 0.6 0.5 0.4' % p for p in v] + ['f ' + ' '.join(str(i + 1) for i in q) for q in f]))
            m = np.eye(4)
            m[:3, :3] *= 2
            m[:3, 3] = [100, 200, 1.5]
            b = {'id': 'osm-way-77', 'ring': [[100, 200], [120, 200], [120, 212], [100, 212]], 'base': 1.5, 'height': 10.0}
            stats = rs.blender_process({'mesh': str(obj), 'textured': False}, b, m.tolist(), tmp / 'out', 1.5)
            self.assertGreater(stats['footprint_fit'], 0.8)
            self.assertLess(stats['height_error'], 0.05)
            self.assertTrue(stats['vertex_colours'])
            self.assertLessEqual(stats['lod1_triangles'], 15000)
            self.assertLessEqual(stats['lod2_triangles'], stats['lod1_triangles'])
            self.assertTrue(np.allclose(stats['pivot'], [110, 206, 1.5]))
            lo, hi = stats['bounds_local']
            self.assertLess(hi[0], 10.6)        # the tree at +18..20 m was cut away
            for name in ('lod0.glb', 'lod1.glb', 'lod2.glb', 'collision.glb', 'osm-way-77_LOD0.fbx', 'osm-way-77_LOD2.fbx'):
                self.assertTrue((tmp / 'out' / name).is_file(), name)
            self.assertEqual((tmp / 'out' / 'lod0.glb').read_bytes()[:4], b'glTF')
            self.assertEqual(stats['collision_pieces'], 2)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


@unittest.skipUnless(os.environ.get('ROC_TEST_REALITYSCAN') == '1' and devtools.detect()['realityscan'], 'set ROC_TEST_REALITYSCAN=1')
class RealRealityScan(unittest.TestCase):
    def test_headless_run_reports_itself(self):
        tmp = Path(tempfile.mkdtemp())
        try:
            out = rs.run_realityscan(devtools.detect()['realityscan']['path'], ['-newScene'], tmp, 'smoke')
            self.assertEqual(out['exit_code'], 0)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    unittest.main()
