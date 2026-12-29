"""Synthetic cases only; do not query or export real utility network data in CI."""
import collections
import unittest
from shapely.geometry import Point
from tools.street_assets.osm_visible_poles import pole_eligible,reconcile,public_road

class Context:
    def check(self,x,y):
        return 'building_road_parking_or_water_conflict' if x>90 else None

class TestOSMVisiblePoles(unittest.TestCase):
    def test_ordinary_only(self):
        self.assertTrue(pole_eligible({'power':'pole'}))
        self.assertTrue(pole_eligible({'man_made':'utility_pole'}))
        for tags in ({'power':'tower'},{'power':'pole','access':'private'},{'power':'pole','voltage':'withheld'},{'power':'pole','location':'underground'},{'man_made':'utility_pole','railway':'withheld'}):
            self.assertFalse(pole_eligible(tags))
    def test_road_context(self):
        self.assertTrue(public_road({'kind':'road','tags':{'highway':'residential'}}))
        for tags in ({'highway':'motorway'},{'highway':'residential','access':'private'},{'highway':'residential','bridge':'yes'},{'highway':'residential','layer':'1'}):
            self.assertFalse(public_road({'kind':'road','tags':tags}))
    def test_immutable_source_dedup(self):
        points=[(1,10.,10.),(2,10.2,10.1),(3,50.,50.),(4,99.,99.),(5,70.,70.)]
        counts=collections.Counter()
        actual=reconcile(points,Context(),[Point(50,50)],counts)
        self.assertEqual(actual,[['1',10.,10.],['5',70.,70.]])
        self.assertEqual(counts['existing_photo_pole_overlap'],1)
        self.assertEqual(counts['near_duplicate_source'],1)
        self.assertEqual(counts['building_road_parking_or_water_conflict'],1)
