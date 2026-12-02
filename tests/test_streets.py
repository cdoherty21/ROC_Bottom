import unittest
from shapely.geometry import Polygon
from world_streets import generate


class StreetsTests(unittest.TestCase):
    def test_adjacent_chunks_and_parking(self):
        road = {'kind': 'road', 'points': [[230, 100], [280, 100]],
                'tags': {'highway': 'primary', 'width': '8'}}
        parking = {'kind': 'infrastructure', 'points': [[240,110],[270,110],[270,125],[240,125],[240,110]],
                   'tags': {'amenity': 'parking'}}
        for cid, edge in [('256:0:0', 256), ('256:1:0', 0)]:
            result = generate(cid, [road, parking])
            self.assertEqual({s['kind'] for s in result}, {'parking','sidewalk','road','white','yellow'})
            for s in result:
                self.assertTrue(all(0 <= x <= 256 and 0 <= y <= 256 for r in s['rings'] for x,y in r))
            r = next(s for s in result if s['kind']=='road')
            self.assertTrue(any(x==edge for x,y in r['rings'][0]))
            self.assertGreater(Polygon(r['rings'][0], r['rings'][1:]).area, 100)

    def test_intersection_and_explicit_sidewalk(self):
        a = {'kind':'road','points':[[20,100],[100,100],[180,100]],'tags':{'highway':'primary','sidewalk':'no'}}
        b = {'kind':'road','points':[[100,20],[100,100],[100,180]],'tags':{'highway':'primary','sidewalk':'no'}}
        result = generate('256:0:0',[a,b])
        self.assertNotIn('sidewalk', {s['kind'] for s in result})
        from shapely.geometry import Point
        for s in result:
            if s['kind'] in ('white','yellow'):
                self.assertFalse(Polygon(s['rings'][0],s['rings'][1:]).covers(Point(100,100)))
