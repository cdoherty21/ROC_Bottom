import unittest
from PIL import Image, ImageDraw
from tools.roc_visual_features import describe, distance, compare
from tools.roc_asset_match import panel_grid, Matcher
from tools.roc_unreal_previews import crop_bounds


class VisualTests(unittest.TestCase):
    def sample(self, color):
        image=Image.new("RGB",(80,80),color)
        draw=ImageDraw.Draw(image)
        for x in range(0,80,12):
            draw.line((x,0,x,79),fill=(45,45,45),width=2)
        return describe(image,semantic=False)

    def test_actual_pixels_rank_matching_color(self):
        red=self.sample((160,70,50))
        blue=self.sample((50,100,180))
        self.assertAlmostEqual(distance(red,red),0)
        self.assertLess(compare([red],[red]),compare([red],[blue]))

    def test_missing_evidence_is_not_a_match(self):
        self.assertIsNone(compare([],[]))
        self.assertIsNone(distance({},{}))
        with self.assertRaises(ValueError):
            describe(Image.new("RGB",(80,80),"white"),semantic=False)

    def test_panel_grid_rejects_bad_fit_or_excessive_count(self):
        self.assertEqual(panel_grid(600,600,300,300),(2,2,1,1))
        self.assertIsNone(panel_grid(1500,1500,100,100))
        self.assertIsNone(panel_grid(450,300,300,300))
        self.assertIsNone(panel_grid(600,600,0,300))


    def test_preview_crop_keeps_subject_and_rejects_invalid_bounds(self):
        crop=crop_bounds(200,100)
        self.assertAlmostEqual(crop[0]+crop[2],1)
        self.assertAlmostEqual(crop[1]+crop[3],1)
        self.assertAlmostEqual((crop[2]-crop[0])/(crop[3]-crop[1]),2)
        self.assertIsNone(crop_bounds(0,100))
        self.assertIsNone(crop_bounds(float("nan"),100))


    def test_no_evidence_cannot_switch_material_category(self):
        matcher=Matcher.__new__(Matcher)
        matcher.materials={"brick":["brick_asset"],"glass":["glass_asset"]}
        matcher.visual_score=lambda record,path:None
        record={"style":"brick","style_source":"estimated","visual_evidence":[{"features":{}}]}
        self.assertEqual(matcher.rank_materials(record),["brick_asset"])
        matcher.visual_score=lambda record,path:0.1 if path=="glass_asset" else None
        self.assertEqual(matcher.rank_materials(record),["glass_asset","brick_asset"])


    def test_partial_reference_crop_without_complete_wall(self):
        import tempfile
        from pathlib import Path
        from unittest.mock import patch
        import numpy as np
        from world_visual_match import reference_crop
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"street.png"
            Image.new("RGB",(200,120),"red").save(path)
            with patch("world_visual_match.crop",side_effect=ValueError("wall outside frame")), \
                 patch("world_visual_match.reconstruction.wall_enu",return_value=((0,0),(10,0))), \
                 patch("world_visual_match.reconstruction.project",return_value=np.array([[-20,10],[100,10],[100,100],[-20,100]])):
                view,method=reference_crop(path,[0,0,10,0],(0,0),10,{})
                self.assertEqual(method,"partial_projection")
                self.assertEqual(view.size,(100,90))
