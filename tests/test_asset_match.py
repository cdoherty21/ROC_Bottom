import math
import unittest
from tools.roc_asset_match import approved, fit, material_candidates, prefab_candidates, protected
from world_asset_match import rectangle, manifest
from shapely.geometry import Polygon, box


class MatchingTests(unittest.TestCase):
    def test_catalog_excludes_generated_and_parts(self):
        paths = ["/Game/CitySampleBuildings/SM_BrickBuilding.SM_BrickBuilding",
                 "/Game/CitySampleBuildings/SM_BrickWall.SM_BrickWall",
                 "/Game/ROCGenerated/CitySampleBuildings/SM_BrickBuilding.SM_BrickBuilding",
                 "/Game/Other/SM_BrickBuilding.SM_BrickBuilding"]
        self.assertEqual(prefab_candidates(paths, "brick"), paths[:1])
        self.assertFalse(approved(paths[2]))
        self.assertEqual(material_candidates(["/Game/Megascans/MI_RedBrick.MI_RedBrick"], "brick"),
                         ["/Game/Megascans/MI_RedBrick.MI_RedBrick"])

    def test_fit_checks_all_axes_and_rotation(self):
        self.assertEqual(fit((10,20,30),(20,10,30)), (0.0,90,(1,1,1)))
        self.assertIsNone(fit((10,20,30),(10,20,50)))
        self.assertIsNone(fit((10,20,30),(10,0,30)))
        self.assertIsNone(fit((10,20,30),(10,20,math.nan)))

    def test_rectangle_preserves_orientation_and_position(self):
        r = rectangle(box(10,20,30,40), 5, 8)
        self.assertEqual(r["center_base_cm"], [2000,-3000,500])
        self.assertEqual(r["height_cm"],800)
        self.assertIsNone(rectangle(Polygon([(0,0),(10,0),(10,5),(5,5),(5,10),(0,10)]),0,8))
        self.assertIsNone(rectangle(Polygon([(0,0),(10,0),(10,10),(0,10)],
                                    [[(2,2),(4,2),(4,4),(2,4)]]),0,8))

    def test_protected_evidence_and_missing_status(self):
        self.assertTrue(protected({"facade_status":"estimated","scan":True}))
        self.assertTrue(protected({"facade_status":"reviewed"}))
        self.assertTrue(protected({}))
        self.assertFalse(protected({"facade_status":"estimated"}))

    def test_manifest_uses_material_tag_and_deduplicates(self):
        b = {"id":"x", "style":"concrete", "asset":{"asset_id":"ROC_x","facade_status":"estimated"}}
        solid = {"feature":{"tags":{"building:material":"brick"}}, "poly":box(0,0,20,10),
                 "base":0,"height":10,"src":"lidar"}
        data = {"chunks":[{"buildings":[b,b]}]}
        rows = manifest({"solids":{"x":solid}},data,lambda f:None)["buildings"]
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["style"],"brick")
        self.assertEqual(rows[0]["style_source"],"osm_building_material")
        self.assertIsNotNone(rows[0]["rectangle"])
        self.assertTrue(manifest({"solids":{"x":solid}},data,lambda f:True)["buildings"][0]["protected"])
        solid["src"]="osm"
        self.assertIsNone(manifest({"solids":{"x":solid}},data,lambda f:None)["buildings"][0]["rectangle"])
