import unittest
from PIL import Image, ImageDraw
from tools.roc_visual_features import describe, distance, compare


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
