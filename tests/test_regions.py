"""Planning-area layers: town coverage check, point lookup and world clipping (synthetic data, no network)."""
import os
import shutil
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from shapely.geometry import box, mapping

import world_acquire as acquire
import world_regions as regions
import world_store as store

def poly(b):
    return mapping(box(*b))['coordinates']

DATA = {'version': regions.VERSION, 'label': 'Test area',
        'towns': [{'label': 'West town', 'polygons': [poly((-500, -500, 0, 500))]},
                  {'label': 'East town', 'polygons': [poly((0, -500, 500, 500))]}],
        'centers': [{'label': 'Middle village', 'polygons': [poly((-100, -100, 100, 100))]}]}
ROAD_W = {'id': 'w', 'kind': 'road', 'points': [[-400, 10], [-300, 10]], 'tags': {'highway': 'residential'}}
ROAD_E = {'id': 'e', 'kind': 'road', 'points': [[300, 10], [400, 10]], 'tags': {'highway': 'residential'}}
LAKE_ROAD = {'id': 'lake', 'kind': 'road', 'points': [[-400, 2000], [400, 2000]], 'tags': {'highway': 'residential'}}


class RegionTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root); p.start(); self.addCleanup(p.stop)

    def test_locate_town_and_center(self):
        self.assertEqual(regions.locate(50, 0, DATA), ('East town', 'Middle village'))
        self.assertEqual(regions.locate(-300, 300, DATA), ('West town', None))
        self.assertEqual(regions.locate(0, 5000, DATA), (None, None))

    def test_world_is_clipped_to_land_area_and_every_town_checked(self):
        area = box(-500, -500, 500, 500)
        meta = store.build([ROAD_W, ROAD_E, LAKE_ROAD], {}, coverage=area, validate=regions.town_check(DATA), coverage_label='Test area')
        self.assertEqual(meta['coverage'], 'Test area')
        self.assertEqual(meta['feature_count'], 2)  # the road out in the "lake" is outside the area
        self.assertTrue(all(-2 <= c['y'] <= 1 for c in store.manifest(meta['id'])['chunks']))
        with self.assertRaisesRegex(regions.CoverageError, 'East town'):
            store.build([ROAD_W], {}, coverage=area, validate=regions.town_check(DATA))

    def test_packaged_owner_region(self):
        import json
        from shapely.geometry import Point, shape
        data = json.loads((Path(__file__).parents[1] / 'cloud' / 'roc_region.json').read_text())
        self.assertEqual(data['version'], regions.VERSION)
        self.assertEqual({t['name'] for t in data['towns']}, set(regions.TOWNS))
        self.assertEqual({c['name'] for c in data['centers']},
                         {'Rochester','East Rochester','Pittsford','Fairport','Webster'})
        outline = shape({'type':'MultiPolygon', 'coordinates':data['outline']})
        self.assertTrue(outline.is_valid)
        self.assertTrue(850 <= data['area_km2'] <= 900)
        for point in [(0,0),(12166,-6557),(6246,-7246),(13749,6290),(-6732,11814)]:
            self.assertTrue(outline.covers(Point(*point)), point)
        for point in [(-15497,15734),(-16699,4765),(-23579,-4714),(-13352,-14385),(-175,-21867),(-17000,-11500)]:
            self.assertFalse(outline.covers(Point(*point)), point)

    def test_region_mode_switch(self):
        with patch.dict(os.environ, {'ROC_REGION': 'osm-monroe'}):
            self.assertIsNone(acquire.region_coverage())
        with patch.dict(os.environ, {'ROC_REGION': ''}), patch.object(regions, 'load', return_value=DATA), patch.object(regions, 'area', return_value=box(0, 0, 1, 1)):
            cov = acquire.region_coverage()
        self.assertEqual(cov['data']['label'], 'Test area')


if __name__ == '__main__':
    unittest.main()
