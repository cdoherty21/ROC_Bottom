"""Crown geometry: pale projecting fins, dark recessed bays, front-mounted signs."""
import json
from pathlib import Path
import sys
import unittest
import numpy as np

PHOTOREAL = Path(__file__).resolve().parents[1] / 'tools' / 'photoreal'
sys.path.insert(0, str(PHOTOREAL))
try:
    import scene as sc
    from sites import fivestar as fs
finally:
    sys.path.remove(str(PHOTOREAL))


class FiveStarCrownTests(unittest.TestCase):
    def test_crown_profile_all_four_sides(self):
        # Same per-site registration as gamepack, without baking textures or
        # downloading map data on the ordinary Python CI runners.
        prior_mats, prior_mat = list(sc.MATS), dict(sc.MAT)
        prior_rng = sc.rng
        sc.rng = np.random.default_rng(1970)
        signed_widths = []
        try:
            for name in fs.TINT:
                if name not in sc.MAT:
                    sc.MAT[name] = len(sc.MATS)
                    sc.MATS.append(name)
            for side, (n, sign) in enumerate(((23, True), (30, False), (23, False), (30, True))):
                with self.subTest(side=side):
                    a, b = np.asarray(fs.O[side]), np.asarray(fs.O[(side + 1) % 4])
                    along = (b - a) / np.linalg.norm(b - a)
                    outward = np.array([along[1], -along[0]])
                    s = sc.Scene()
                    fs.face(s, a, b, n, sign, side * 5)
                    depth = lambda p: (p[:, :2] - a) @ outward
                    fronts = [(sc.MATS[m], depth(p)) for p, normals, m in zip(s.P, s.N, s.M)
                              if np.isclose(p[:, 2].min(), fs.ZT) and np.isclose(p[:, 2].max(), fs.TOP-.55)
                              and normals[0, :2] @ outward > .99]
                    self.assertEqual(len(fronts), n + 4) # one backing, n+1 fins, two edge trims
                    dark = [d for m, d in fronts if m == fs.DK]
                    pale = [d for m, d in fronts if m == fs.C]
                    self.assertEqual(len(dark), 1)
                    self.assertEqual(len(pale), n + 3)
                    self.assertTrue(np.allclose(dark[0], -.45, atol=1e-5))
                    self.assertTrue(all(np.allclose(d, .05, atol=1e-5) for d in pale))
                    self.assertEqual(len(s.signs), 2 * int(sign))
                    if sign:
                        return_sign, q = s.signs
                        self.assertEqual((return_sign['id'], q['id']), ('name_return', 'name'))
                        self.assertGreater((return_sign['at'][:2]-a) @ outward, .05)
                        self.assertLess((return_sign['at'][:2]-a) @ outward, (q['at'][:2]-a) @ outward)
                        self.assertGreater(return_sign['w'], q['w'])
                        self.assertGreater(return_sign['h'], q['h'])
                        self.assertLess(return_sign['w'], q['w'] * 1.04)
                        signed_widths.append((q['w'], q['h'], return_sign['w'], return_sign['h']))
                        self.assertGreater((q['at'][:2]-a) @ outward, .05)
                        self.assertGreater(q['at'][2]-q['h']/2, fs.ZT)
                        self.assertLess(q['at'][2]+q['h']/2, fs.TOP-.55)
            self.assertEqual(len(set(signed_widths)), 1, "both faces must share the two sign textures")
        finally:
            sc.rng = prior_rng
            sc.MATS[:] = prior_mats
            sc.MAT.clear()
            sc.MAT.update(prior_mat)

    def test_reference_sign_is_not_a_black_board(self):
        signs = json.loads((PHOTOREAL / 'sites' / 'fivestar.json').read_text(encoding='utf-8'))['place']['signs']
        sign = signs['name']
        dark = signs['name_return']
        self.assertEqual((dark['text'], dark['style'], dark['bg'], dark['font'], dark['lit']), (sign['text'], 'letters', '', 'sans', 0))
        self.assertEqual((sign['text'], sign['style'], sign['bg'], sign['font']), ('Five Star Bank', 'letters', '', 'sans'))
        self.assertGreater(sign['lit'], 0)
        self.assertLessEqual(sign['lit'], .6)
