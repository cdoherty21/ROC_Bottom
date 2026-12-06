import math
import unittest

from shapely.geometry import Polygon

from tools import roc_kit_assembly as ka
from world_asset_match import footprint


def kit(name, parents, width=325.0, height=300.0):
    return {"modules": [{"kind": "Wall", "index": 1, "path": f"/Game/K/{name}/SM_{name}_Wall_01",
                         "min": [-60.0, -width, 0.0], "max": [20.0, 0.0, height],
                         "slot_parents": parents}],
            "materials": sorted(parents)}


CATALOG = {"kits": {
    "Kit_Bldg_NYA_L5_E": kit("NYA", ["M_Bldg_brickOffset_brown", "M_Bldg_glass"]),
    "Kit_Bldg_CHF_L2_A": kit("CHF", ["M_Bldg_brickOffset_green"]),
    "Kit_Bldg_CHA_L10_A": kit("CHA", ["M_Bldg_paintedMetal_black", "M_Bldg_block_limestone_beige", "M_Bldg_glass"]),
    "Kit_Bldg_SFC_L2_A": kit("SFC", ["M_Bldg_glass"], width=400.0, height=350.0),
    "Kit_Bldg_Odd_L1_A": {"modules": [{"kind": "Wall", "index": 1, "path": "/Game/X", "min": [317, -183, 0],
                                       "max": [410, 184, 335]}], "materials": []},
}}
BOX = [[0, 0], [2000, 0], [2000, 1200], [0, 1200]]


def hist_for(rgb):
    r, g, b = rgb
    total = r + g + b
    u, v = min(3, int(r / total * 4)), min(3, int(g / total * 4))
    lum = min(3, int(total / 3 / 64))
    hist = [0.0] * 64
    hist[(u * 4 + v) * 4 + lum] = 1.0
    return hist


class KitAssemblyTests(unittest.TestCase):
    def setUp(self):
        self.kits = ka.candidates(CATALOG)

    def test_catalog_keeps_conventional_wall_kits_and_reads_wall_materials(self):
        names = {k["name"] for k in self.kits}
        self.assertNotIn("Kit_Bldg_Odd_L1_A", names)  # pivot does not follow the convention
        cha = next(k for k in self.kits if k["name"] == "Kit_Bldg_CHA_L10_A")
        self.assertEqual(cha["class"], "stone")  # body material, not trim or glass
        self.assertEqual(cha["color"], ka.COLORS["beige"])

    def test_style_without_photo_prefers_typical_colour(self):
        record = {"style": "brick", "footprint_cm": BOX, "base_cm": 0, "height_cm": 1500}
        chosen, status, detail = ka.choose(record, self.kits)
        self.assertEqual(chosen["name"], "Kit_Bldg_NYA_L5_E")  # brown brick over green brick
        self.assertEqual(status, "kit_style_match")
        self.assertIsNone(detail["photo_color"])

    def test_photo_colour_decides_between_same_class_kits(self):
        record = {"style": "brick", "footprint_cm": BOX, "base_cm": 0, "height_cm": 1500,
                  "visual_evidence": [{"features": {"hist": hist_for((80, 112, 80))}}]}
        chosen, status, detail = ka.choose(record, self.kits)
        self.assertEqual(chosen["name"], "Kit_Bldg_CHF_L2_A")
        self.assertEqual(status, "kit_photo_match")
        self.assertIsNotNone(detail["photo_color"])

    def test_unmatched_style_falls_back_to_best_dimension_fit(self):
        record = {"style": "unknown", "footprint_cm": [[0, 0], [1600, 0], [1600, 800], [0, 800]],
                  "base_cm": 0, "height_cm": 700}
        chosen, status, _ = ka.choose(record, self.kits)
        self.assertEqual(status, "kit_dimension_fallback")
        self.assertEqual(chosen["name"], "Kit_Bldg_SFC_L2_A")  # 400 cm modules tile 1600/800 exactly

    def test_placements_cover_each_wall_and_the_real_height(self):
        record = {"footprint_cm": BOX, "base_cm": 250, "height_cm": 1500}
        module = {"width": 325.0, "height": 300.0}
        poses = ka.placements(record, module)
        # 2000 cm -> 6 modules, 1200 cm -> 4 modules, 5 floors.
        self.assertEqual(len(poses), (6 + 4 + 6 + 4) * 5)
        top = max(p["location"][2] + module["height"] * p["scale"][2] for p in poses)
        self.assertAlmostEqual(top, 250 + 1500, places=3)
        first = poses[0]
        # Wall A->B runs +X, so local -Y follows +X: yaw 90; the module is pushed outward (-Y).
        self.assertAlmostEqual(first["yaw"], 90.0)
        self.assertAlmostEqual(first["location"][1], -ka.OUTSET_CM)
        wall = [p for p in poses if abs(p["yaw"] - 90.0) < 1e-6 and p["location"][2] == 250]
        self.assertAlmostEqual(sum(325.0 * p["scale"][1] for p in wall), 2000.0, places=3)

    def test_clockwise_rings_are_reoriented_and_large_buildings_are_capped(self):
        ccw = ka.placements({"footprint_cm": BOX, "base_cm": 0, "height_cm": 600}, {"width": 325.0, "height": 300.0})
        cw = ka.placements({"footprint_cm": BOX[::-1], "base_cm": 0, "height_cm": 600}, {"width": 325.0, "height": 300.0})
        self.assertEqual(sorted(round(p["yaw"]) % 360 for p in ccw), sorted(round(p["yaw"]) % 360 for p in cw))
        tower = {"footprint_cm": [[0, 0], [6000, 0], [6000, 6000], [0, 6000]], "base_cm": 0, "height_cm": 12000}
        self.assertLessEqual(len(ka.placements(tower, {"width": 325.0, "height": 300.0})), ka.MAX_MODULES_PER_BUILDING)

    def test_evidence_colour_round_trips_histogram_bins(self):
        rgb = ka.evidence_color({"visual_evidence": [{"features": {"hist": hist_for((150, 60, 45))}}]})
        self.assertLess(math.dist(rgb, (150, 60, 45)), 70)
        self.assertIsNone(ka.evidence_color({}))


class FootprintTests(unittest.TestCase):
    def test_footprint_is_unreal_centimetres_with_flipped_y(self):
        ring = footprint(Polygon([(10, 20), (30, 20), (30, 35), (10, 35)]))
        self.assertEqual(len(ring), 4)
        self.assertIn([1000.0, -2000.0], ring)
        self.assertIn([3000.0, -3500.0], ring)
        self.assertIsNone(footprint(None))


if __name__ == "__main__":
    unittest.main()
