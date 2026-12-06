import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
"""Street trees kept off the carriageway, curbs and street lights from street surfaces,
library prop selection and street materials for Unreal (synthetic data)."""
import json
import math
import sys
import unittest
from pathlib import Path

from shapely.geometry import LineString, Point, box

import world_export
import world_streets
import world_streetscape as streetscape
import world_trees as trees

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import roc_streetscape  # noqa: E402
import roc_pbr_materials  # noqa: E402

MAIN = {'id': 'osm-way-1', 'kind': 'road', 'points': [[0, 50], [256, 50]],
        'tags': {'highway': 'secondary', 'lanes': '4'}}  # 13.2 m wide: half 6.6
BLOCK = {'id': 'osm-way-2', 'kind': 'building', 'points': [[20, 70], [60, 70], [60, 100], [20, 100]]}


class TreeTests(unittest.TestCase):
    def settle(self, items):
        return trees.settle(items, trees.carriageways([MAIN]), trees.footprints([BLOCK]))

    def test_curbside_crown_moves_to_tree_pit(self):
        out, stats = self.settle([[100, 55.5, 10, 3]])  # crown top over the outer lane
        self.assertEqual(stats['moved'], 1)
        (x, y, h, r), = out
        self.assertAlmostEqual(y, 50 + 6.6 + trees.SETBACK, places=1)
        self.assertEqual((x, h, r), (100, 10, 3))

    def test_tree_deep_in_lanes_is_dropped(self):
        out, stats = self.settle([[100, 51, 9, 3], [150, 50.1, 9, 3]])
        self.assertEqual(out, [])
        self.assertEqual(stats['dropped_road'], 2)

    def test_sidewalk_park_and_building_trees(self):
        out, stats = self.settle([[120, 60, 8, 3], [200, 120, 15, 4], [40, 85, 12, 4]])
        self.assertEqual(sorted(t[:2] for t in out), [[120, 60], [200, 120]])
        self.assertEqual(stats['dropped_building'], 1)

    def test_pushed_crowns_merge_but_woodland_keeps_density(self):
        out, stats = self.settle([[100, 55, 10, 3], [101.5, 56, 8, 3]])
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0][2], 10)
        wood = [[150 + 3 * i, 150 + 3 * j, 12, 3] for i in range(3) for j in range(3)]
        out, stats = self.settle(wood)
        self.assertEqual(len(out), 9)

    def test_paths_do_not_push_trees(self):
        path = {'id': 'p', 'kind': 'road', 'points': [[0, 120], [256, 120]], 'tags': {'highway': 'footway'}}
        self.assertEqual(trees.carriageways([path]), [])

    def test_payload_is_idempotent_and_keeps_raw(self):
        payload = {'trees': [[100, 55.5, 10, 3]]}
        self.assertTrue(trees.settle_payload(payload, [MAIN]))
        self.assertEqual(payload['trees_raw'], [[100, 55.5, 10, 3]])
        settled = payload['trees']
        self.assertFalse(trees.settle_payload(payload, [MAIN]))
        self.assertEqual(payload['trees'], settled)


class StreetscapeTests(unittest.TestCase):
    def setUp(self):
        self.streets = world_streets.generate('256:0:0', [MAIN])

    def test_curbs_follow_both_sidewalk_edges(self):
        curbs = streetscape.curbs(self.streets, 256)
        self.assertEqual(len(curbs), 2)
        for line in curbs:
            ys = {round(p[1], 1) for p in line}
            self.assertTrue(ys <= {43.4, 56.6}, ys)
            self.assertGreater(LineString(line).length, 200)

    def test_lamps_stand_on_sidewalk_facing_the_road(self):
        curbs = streetscape.curbs(self.streets, 256)
        lamps = streetscape.lamps(self.streets, curbs)
        self.assertGreaterEqual(len(lamps), 14)
        for x, y, heading in lamps:
            gap = abs(y - 50) - 6.6
            self.assertAlmostEqual(gap, streetscape.LAMP_SETBACK, places=1)
            toward = math.degrees(math.atan2(50 - y, 0))
            self.assertAlmostEqual((heading - toward + 180) % 360 - 180, 0, delta=1)
        xs = sorted(x for x, y, _ in lamps if y > 50)
        self.assertTrue(all(abs(b - a - streetscape.LAMP_SPACING) < .5 for a, b in zip(xs, xs[1:])))

    def test_props_carry_ground_height(self):
        data = {'chunks': [{'id': '256:0:0', 'terrain': {'n': 2, 'grid': 256, 'heights': [1, 1, 1, 1]},
                            'trees': [[10, 10, 8, 3]], 'lamps': [[5, 5, 90]]}]}
        p = world_export.props(data)['256:0:0']
        self.assertEqual(p['trees'], [[10, 10, 8, 3, 1]])
        self.assertEqual(p['lamps'], [[5, 5, 90, 1.21]])


class UnrealLibraryTests(unittest.TestCase):
    def test_picks_street_light_and_tree_not_building_props(self):
        names = ['/Game/CitySampleBuildings/Building/CH/A/Kit_Prop_CHA/Mesh/SM_BLDG_Prop_Lamp_CHA_A01_N1.SM_BLDG_Prop_Lamp_CHA_A01_N1',
                 '/Game/City/Props/SM_WallLight_StreetLight.SM_WallLight_StreetLight',
                 '/Game/City/Props/SM_StreetLight_Double_01.SM_StreetLight_Double_01',
                 '/Game/City/Props/StreetLight_A.StreetLight_A',
                 '/Game/Trees/SM_Tree_Maple_01.SM_Tree_Maple_01',
                 '/Game/Trees/SM_Tree_Stump_01.SM_Tree_Stump_01',
                 '/Game/ROCGenerated/Build_x/SM_ROC_Trees_256_m3_1.SM_ROC_Trees_256_m3_1']
        self.assertEqual(roc_streetscape.pick(names, 'lamps'), '/Game/City/Props/SM_StreetLight_Double_01.SM_StreetLight_Double_01')
        self.assertEqual(roc_streetscape.pick(names, 'trees'), '/Game/Trees/SM_Tree_Maple_01.SM_Tree_Maple_01')
        self.assertIsNone(roc_streetscape.pick(names[:1], 'lamps'))

    def test_street_materials_use_city_sample_textures(self):
        for name in ('M_ROC_road', 'M_ROC_parking', 'M_ROC_sidewalk', 'M_ROC_curb'):
            color, normal, tint, rough, tiling = roc_pbr_materials.LIBRARY[name]
            self.assertTrue(color.startswith('/Game/CitySampleBuildings/Textures/'))
            self.assertTrue(normal.startswith('/Game/CitySampleBuildings/Textures/'))
            self.assertIn(name, roc_pbr_materials.FLAT)  # flat fallback without the pack
        self.assertIn('M_ROC_street_metal', roc_pbr_materials.FLAT)


if __name__ == '__main__':
    unittest.main()
