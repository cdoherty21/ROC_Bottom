import unittest
from PIL import Image
from tools.sibley_photos import SOURCES, bake, project


class SibleyTest(unittest.TestCase):
    def test_unreviewed_bytes_rejected(self):
        for side in SOURCES:
            with self.assertRaises(ValueError):
                bake(side, b'changed source')

    def test_perspective_orientation(self):
        im = Image.new('RGB', (100, 100))
        im.paste('red', (0,0,50,50))
        im.paste('blue', (50,50,100,100))
        tile = project(im, [(20,10),(80,10),(95,90),(5,90)], (48,64))
        self.assertEqual(tile.getpixel((8,8)), (255,0,0))
        self.assertEqual(tile.getpixel((40,56)), (0,0,255))

    def test_install_deduplicates_and_survives_restart(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from unittest.mock import patch
        from io import BytesIO
        from tools import sibley_photos as site
        with TemporaryDirectory() as root, patch.object(site.world_facades, 'root', return_value=Path(root)), \
                patch.object(site, 'urlopen', side_effect=lambda *a,**k: BytesIO(b'photo')) as fetch, \
                patch.object(site, 'bake', return_value=Image.new('RGB',(20,20))):
            self.assertEqual(site.status()['state'], 'available')
            site.install()
            self.assertEqual(fetch.call_count, 3)
            self.assertEqual(site.status()['state'], 'installed')
            self.assertTrue((Path(root)/'tiles'/'sibley_credits.json').is_file())
