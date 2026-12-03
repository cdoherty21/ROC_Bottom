import io
import unittest
from PIL import Image, ImageDraw
from tools.roc_visual_features import describe
from tools.roc_visual_rank import distance,order
from unittest.mock import patch
from tools.roc_asset_match import Matcher
from tools import roc_visual_rank


class VisualMatchTests(unittest.TestCase):
    def sample(self,color):
        image=Image.new("RGB",(96,96),color)
        d=ImageDraw.Draw(image)
        for x in (12,48,72):
            d.rectangle((x,18,x+9,75),fill=(30,40,60))
        b=io.BytesIO()
        image.save(b,format="PNG")
        return b.getvalue()

    @patch("tools.roc_visual_features.model",return_value=None)
    def test_visual_ranking_overrides_names(self,_):
        red=describe(self.sample((180,50,40)))
        blue=describe(self.sample((40,80,180)))
        self.assertEqual(distance(red,red),0)
        self.assertGreater(distance(red,blue),0)
        self.assertEqual(order(["a","z","missing"],[{"descriptor":red}],{"a":[blue],"z":[red]}),
                         ["z","a","missing"])

    def test_invalid_descriptors_are_not_matches(self):
        self.assertIsNone(distance({},{}))
        self.assertEqual(order(["b","a"],[],{}),["a","b"])


    @patch("tools.roc_visual_features.model",return_value=None)
    def test_matcher_preserves_legacy_order_without_usable_preview(self,_):
        m=Matcher.__new__(Matcher)
        m.visual_rank={"score":roc_visual_rank.score,"order":roc_visual_rank.order}
        m.visual={}
        record={"style":"brick","visual_references":[{"descriptor":describe(self.sample((180,50,40)))}]}
        groups={"brick":["b","a"],"glass":["other"]}
        # With no scored candidates, keep the prior catalogue rather than switch style.
        self.assertEqual(m.choices(record,groups),["a","b"])
        m.visual={"other":[describe(self.sample((180,50,40)))]}
        self.assertEqual(m.choices(record,groups)[0],"other")
