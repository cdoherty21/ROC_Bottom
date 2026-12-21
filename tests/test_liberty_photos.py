import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from PIL import Image

from tools import liberty_photos as lp


class LibertyTest(unittest.TestCase):
    def test_wraps_panorama_seam(self):
        im = Image.new('RGB',(512,256),'blue')
        for x in (0,492):
            im.paste('red',(x,0,x+20,256))
        tex = lp.rectify(im,[(500,90),(524,90),(524,170),(500,170)],(40,50))
        self.assertEqual(tex.getpixel((20,25)),(255,0,0))

    def test_missing_token_never_starts_download(self):
        with patch.object(lp,'mapillary_token',return_value=''), patch.object(lp.photos,'cached',return_value=None), \
                patch.object(lp.photos,'fetch_one') as fetch:
            with self.assertRaises(ValueError):
                lp.install()
            fetch.assert_not_called()

    def test_attribution_and_no_signed_urls(self):
        with TemporaryDirectory() as d, patch.object(lp.world_facades,'root',return_value=Path(d)), \
                patch.object(lp,'FRAMES',{'point':lp.FRAMES['point']}):
            key = lp.FRAMES['point'][0]
            Image.new('RGB',(2048,1536)).save(Path(d)/(key+'.jpg'))
            row = dict(image_id=key,creator='Lanka6359',captured_at_ms=1743722779660,
                       coordinates=list(lp.world_detail.SPAWN),thumb_2048_url='do-not-copy')
            (Path(d)/'attribution.json').write_text(json.dumps([row]))
            lp.install(d)
            self.assertEqual(lp.status()['state'],'installed')
            data = (Path(d)/'tiles'/'lp25_credits.json').read_text()
            self.assertIn(key,data)
            self.assertNotIn('do-not-copy',data)
            row['coordinates']=[0,0]
            (Path(d)/'attribution.json').write_text(json.dumps([row]))
            with self.assertRaises(ValueError):
                lp.install(d)
