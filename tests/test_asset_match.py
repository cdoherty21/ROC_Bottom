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


class PngExportGuardTests(unittest.TestCase):
    def test_float_and_virtual_textures_are_not_force_exported(self):
        from tools.roc_asset_match import png_exportable

        class Tex:
            def __init__(self, setting, vt=False):
                self.props = {"compression_settings": setting, "virtual_texture_streaming": vt}

            def get_editor_property(self, name):
                return self.props[name]

        self.assertTrue(png_exportable(None, Tex("TextureCompressionSettings.TC_DEFAULT")))
        self.assertFalse(png_exportable(None, Tex("TextureCompressionSettings.TC_HDR")))
        self.assertFalse(png_exportable(None, Tex("TextureCompressionSettings.TC_HALF_FLOAT")))
        self.assertFalse(png_exportable(None, Tex("TextureCompressionSettings.TC_DEFAULT", vt=True)))
        self.assertFalse(png_exportable(None, object()))


class StandaloneMaterialTests(unittest.TestCase):
    def test_citysample_kit_and_emissive_materials_are_not_candidates(self):
        from tools.roc_asset_match import kit_material, material_candidates
        kit = "/Game/CitySampleBuildings/Building/CH/F/Kit_Bldg_CHF_L1_A/Material/M_Bldg_brickOffset_white.M_Bldg_brickOffset_white"
        loose = "/Game/Megascans/Surfaces/Red_Brick/MI_Red_Brick.MI_Red_Brick"
        glow = "/Game/Megascans/Surfaces/Brick/MI_Brick_Emissive.MI_Brick_Emissive"
        self.assertTrue(kit_material(kit))
        self.assertFalse(kit_material(loose))
        self.assertEqual(material_candidates([kit, loose, glow], "brick"), [loose])


class PbrSurfaceTests(unittest.TestCase):
    def test_imported_roc_materials_get_matte_blender_values(self):
        from tools.roc_pbr_materials import FLAT, color_texture, surface
        tint, rough, metal, _ = surface("M_ROC_road")
        self.assertEqual(tint, (0.10, 0.10, 0.10))
        self.assertGreaterEqual(rough, 0.9)
        self.assertEqual(surface("M_ROC_Facade_glass")[1:3], (0.3, 0.3))
        self.assertEqual(surface("M_ROC_Ortho_256_m3_1")[1], 0.95)
        self.assertIn("M_ROC_Tree", FLAT)

        class Tex:
            def __init__(self, name):
                self.name = name

            def get_name(self):
                return self.name

        picked = color_texture([Tex("T_ROC_road_normal"), Tex("T_ROC_road_rough"), Tex("T_ROC_road_color")])
        self.assertEqual(picked.get_name(), "T_ROC_road_color")
        self.assertIsNone(color_texture([Tex("T_Brick_N")]))

class TwinmotionTests(unittest.TestCase):
    def test_role_and_approved_folder(self):
        from tools.roc_asset_match import twin_candidates, surface_role
        root = "/Game/ROCAssetLibrary/Twinmotion/"
        brown = root + "MI_Brown_Roman_Brick.MI_Brown_Roman_Brick"
        plain = root + "MI_Brick.MI_Brick"
        glow = root + "MI_Brick_Glow.MI_Brick_Glow"
        self.assertEqual(twin_candidates([plain, brown, glow, "/Game/Other/MI_Brick.MI_Brick"], "brick", {"roman","brown"}), [brown,plain])
        self.assertEqual(surface_role("M_ROC_Facade_brick", {"style":"brick"}), "brick")
        self.assertEqual(surface_role("M_ROC_sidewalk"), "concrete")
        self.assertIsNone(surface_role("M_ROC_crosswalk"))
        self.assertIsNone(surface_role("M_ROC_Ortho_1"))
        self.assertEqual(surface_role("M_ROC_Roof", {"profile":"sibley"}), "roof")

    def test_sibley_profile_preserves_geometry_and_reviewed_evidence(self):
        from world_buildings import landmark
        b = {"id":"s","style":"glass","asset":{"asset_id":"ROC_s","facade_status":"estimated"}}
        solid = {"feature":{"name":"Sibley Square"},"poly":box(0,0,20,10),"base":0,"height":20,"src":"lidar"}
        data = {"chunks":[{"buildings":[b]}]}
        pkg = {"solids":{"s":solid}}
        row = manifest(pkg,data,landmark)["buildings"][0]
        self.assertEqual(row["profile"],"sibley")
        self.assertEqual(row["style"],"brick")
        self.assertTrue(row["protected"])
        self.assertTrue(row["material_only"])
        self.assertIsNone(row["rectangle"])
        b["reviewed_facades"] = [{"image":"local"}]
        self.assertFalse(manifest(pkg,data,landmark)["buildings"][0]["material_only"])
