"""Canal level, bridge decks and roofs under trees: python -m unittest tests.test_map_fixes"""
import base64
import unittest

import numpy as np

import canal_calm
import roof_heights


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


class MapFixes(unittest.TestCase):
    def test_canal_is_level_and_banks_stay_dry(self):
        ring = [[5000 + x, y] for x, y in ((0, 4), (40, 4), (40, 16), (0, 16), (0, 4))]
        f = [{'kind': 'water', 'tags': {'waterway': 'canal'}, 'points': [[5000, 10], [5040, 10]]}, {'kind': 'water', 'tags': {'natural': 'water'}, 'points': ring}]
        h = {'n': 21, 'grid': 2.0, 'origin': [5000.0, 0.0], 'water': None, 'falls': [{'x': 5020, 'y': 10}], 'plunges': [[5020, 10]], 'bridges': []}
        self.assertGreater(canal_calm.calm(h, f), 0)
        lv = np.frombuffer(base64.b64decode(h['water']['level_cm']), '<i2').reshape(21, 21)
        self.assertEqual(set(np.unique(lv)), {-32768, -900})
        self.assertEqual(lv[0, 0], -32768)
        self.assertEqual((h['falls'], h['plunges']), ([], []))

    def test_other_water_is_left_alone(self):
        h = {'n': 3, 'grid': 2.0, 'origin': [0.0, 0.0], 'water': None, 'falls': [], 'plunges': [], 'bridges': []}
        self.assertEqual(canal_calm.calm(h, []), 0)
        self.assertIsNone(h['water'])

    def test_bridge_walks_reach_the_ground_once(self):
        def walk():
            return {'id': 'osm-way-960916575', 'kind': 'path', 'width': 7, 'points': [[0, 0, -4.5], [0, 10, -4.6], [0, 20, -4.7]], 'piers': [[0, 10, -11, 5]]}
        h = {'bridges': [walk()]}
        self.assertEqual(canal_calm.dress(h, lambda x, y: -5.0), 1)
        b = h['bridges'][0]
        self.assertEqual((len(b['points']), b['piers'], b['width']), (5, [], 2.8))
        self.assertAlmostEqual(b['points'][0][2], -4.9)
        canal_calm.dress(h, lambda x, y: -5.0)
        self.assertEqual(len(h['bridges'][0]['points']), 5)

    def test_roofs_under_trees(self):
        sq = lambda s: [[0, 0], [s, 0], [s, s], [0, s]]                    # noqa: E731
        f = [{'id': i, 'kind': 'building', 'tags': {'building': t}, 'points': sq(s)} for i, t, s in (('a', 'house', 10), ('b', 'garage', 6), ('c', 'house', 10), ('d', 'office', 10), ('e', 'yes', 12), ('f', 'house', 30))]
        d = {'heights': {'a': [21.0, 0, 'lidar'], 'b': [9.0, 0, 'lidar'], 'c': [8.4, 0, 'lidar'], 'd': [40.0, 0, 'lidar'], 'e': [18.0, 0, 'lidar'], 'f': [16.0, 0, 'lidar']}, 'roof_profiles': {'a': 1, 'c': 1}}
        self.assertEqual(roof_heights.tame(d, f), ['a', 'b'])
        self.assertLess(d['heights']['a'][0], 9.5)
        self.assertLess(d['heights']['b'][0], 5)
        self.assertEqual(d['heights']['c'], [8.4, 0, 'lidar'])
        self.assertEqual(d['roof_profiles'], {'c': 1})


if __name__ == '__main__':
    unittest.main()
