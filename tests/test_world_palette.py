import unittest
from unittest.mock import patch
import numpy as np

import world_palette as palette
import world_store as store
from world_survey import signature


class RoofPaletteTests(unittest.TestCase):
    def test_sparse_mixed_and_tree_samples(self):
        for rgb in ([20, 80, 40], [10, 10, 10], [255, 255, 255]):
            self.assertIsNone(palette.classify(np.tile(rgb, (18, 1))))
        self.assertIsNone(palette.classify(np.tile([110, 110, 110], (8, 1))))
        mixed = np.array([[45]*3]*10 + [[198]*3]*10)
        self.assertIsNone(palette.classify(mixed))
        self.assertIsNotNone(palette.classify(np.tile([110, 110, 110], (18, 1))))

    def test_preserve_snapshot_and_tag_precedence(self):
        f = dict(kind='building', id='roof', tags={}, geometry={
            'type': 'Polygon', 'coordinates': [[[1,1], [1,4], [4,1], [1,1]]]})
        with patch.object(palette, 'finishes', return_value={signature(f): 0}):
            self.assertEqual(next(store.render_features([f], '256:0:0'))['roof_swatch'], palette.SWATCHES[0])
            self.assertNotIn('roof_swatch', f)
            self.assertIsNone(palette.roof(dict(f, tags={'roof:colour': 'orange'})))
            self.assertIsNone(palette.roof(dict(f, geometry={'type': 'Polygon', 'coordinates': []})))

    def test_table(self):
        rows = palette.finishes()
        self.assertGreater(len(rows), 7000)
        for key, index in rows.items():
            self.assertEqual(len(key), 20)
            self.assertIn(index, range(len(palette.SWATCHES)))
