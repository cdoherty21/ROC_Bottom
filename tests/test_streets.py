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

    def test_pedestrian_area_is_paved_whole(self):
        # Liberty Pole Plaza is mapped as highway=pedestrian + area=yes: the inside must be paved, not just a path
        # along the outline; a road crossing it keeps its own surface.
        ring = [[50, 50], [120, 50], [120, 110], [50, 110], [50, 50]]
        square = {'kind': 'road', 'points': ring, 'tags': {'highway': 'pedestrian', 'area': 'yes', 'surface': 'concrete'}}
        road = {'kind': 'road', 'points': [[30, 80], [140, 80]], 'tags': {'highway': 'residential', 'sidewalk': 'no', 'width': '6'}}
        result = generate('256:0:0', [square, road])
        from shapely.geometry import Point
        walks = [Polygon(s['rings'][0], s['rings'][1:]) for s in result if s['kind'] == 'sidewalk']
        self.assertTrue(any(w.covers(Point(85, 100)) for w in walks))   # middle of the square, away from the edge
        self.assertFalse(any(w.covers(Point(85, 80)) for w in walks))   # the road stays road
        self.assertGreater(sum(w.area for w in walks), 70 * 60 - 6 * 70 - 50)

    def test_downtown_gaps_paved_suburbs_left(self):
        # A separate 2 m footway 3 m from the kerb: downtown the 3 m strip between them is paved, a mapped lawn is not;
        # the same layout far from downtown (a grass verge) is left as ground.
        from shapely.geometry import Point
        import world_streets as ws
        def layout(ox, oy):
            road = {'kind': 'road', 'points': [[ox, oy], [ox + 200, oy]], 'tags': {'highway': 'primary', 'sidewalk': 'separate', 'width': '10'}}
            walk = {'kind': 'road', 'points': [[ox, oy + 9], [ox + 200, oy + 9]], 'tags': {'highway': 'footway', 'footway': 'sidewalk'}}
            lawn = {'kind': 'infrastructure', 'points': [[ox + 150, oy + 5], [ox + 190, oy + 5], [ox + 190, oy + 8], [ox + 150, oy + 8], [ox + 150, oy + 5]], 'tags': {'landuse': 'grass'}}
            return [road, walk, lawn]
        cx, cy = ws.CORE_CENTER
        x0, y0 = (int(cx) // 256) * 256, (int(cy) // 256) * 256
        cid = f'256:{x0 // 256}:{y0 // 256}'
        walks = [Polygon(s['rings'][0], s['rings'][1:]) for s in generate(cid, layout(x0 + 20, y0 + 100)) if s['kind'] == 'sidewalk']
        self.assertTrue(any(w.covers(Point(70, 106.5)) for w in walks))       # strip between kerb and footway
        self.assertFalse(any(w.covers(Point(190, 106.5)) for w in walks))     # mapped lawn stays lawn
        far = [Polygon(s['rings'][0], s['rings'][1:]) for s in generate('256:40:-20', layout(40 * 256 + 20, -20 * 256 + 100)) if s['kind'] == 'sidewalk']
        self.assertFalse(any(w.covers(Point(70, 106.5)) for w in far))        # suburbs: verge left alone

    def test_intersection_and_explicit_sidewalk(self):
        a = {'kind':'road','points':[[20,100],[100,100],[180,100]],'tags':{'highway':'primary','sidewalk':'no'}}
        b = {'kind':'road','points':[[100,20],[100,100],[100,180]],'tags':{'highway':'primary','sidewalk':'no'}}
        result = generate('256:0:0',[a,b])
        self.assertNotIn('sidewalk', {s['kind'] for s in result})
        from shapely.geometry import Point
        for s in result:
            if s['kind'] in ('white','yellow'):
                self.assertFalse(Polygon(s['rings'][0],s['rings'][1:]).covers(Point(100,100)))

    def test_bike_lanes_follow_cycleway_tags(self):
        two_way = {'kind':'road','points':[[20,100],[180,100]],'tags':{'highway':'primary','cycleway':'lane','width':'14'}}
        result = generate('256:0:0',[two_way])
        lanes = [Polygon(s['rings'][0], s['rings'][1:]) for s in result if s['kind']=='bike']
        self.assertEqual(len(lanes), 2)                        # both sides, inside the road edges
        for lane in lanes:
            self.assertTrue(5.5 <= abs(lane.centroid.y - 100) <= 6.5)
            self.assertGreater(lane.area, 150)
        one_way = {'kind':'road','points':[[20,100],[180,100]],'tags':{'highway':'primary','cycleway':'lane','oneway':'yes','width':'10'}}
        lanes = [Polygon(s['rings'][0]) for s in generate('256:0:0',[one_way]) if s['kind']=='bike']
        self.assertEqual(len(lanes), 1)
        self.assertLess(lanes[0].centroid.y, 100)              # right-hand side of travel (east-bound)
        plain = {'kind':'road','points':[[20,100],[180,100]],'tags':{'highway':'primary','cycleway':'no'}}
        self.assertNotIn('bike', {s['kind'] for s in generate('256:0:0',[plain])})

    def test_crosswalk_markings_follow_osm_tags(self):
        road = {'kind':'road','points':[[100,20],[100,180]],'tags':{'highway':'residential','width':'8','sidewalk':'no'}}
        def walk(markings):
            return {'kind':'road','points':[[90,100],[110,100]],
                    'tags':{'highway':'footway','footway':'crossing','crossing:markings':markings}}
        def marks(markings):
            return [Polygon(s['rings'][0]) for s in generate('256:0:0',[road, walk(markings)]) if s['kind']=='crosswalk']
        lines = marks('lines')
        self.assertEqual(len(lines), 2)                         # two edge lines 3 m apart, only on the road
        self.assertAlmostEqual(abs(lines[0].centroid.y - lines[1].centroid.y), 3.0, places=1)
        for m in lines:
            self.assertTrue(96 - 1e-6 <= m.bounds[0] and m.bounds[2] <= 104 + 1e-6)
        zebra = marks('zebra')
        self.assertGreaterEqual(len(zebra), 6)                  # bars parallel to traffic across 8 m of road
        self.assertTrue(all(m.bounds[3] - m.bounds[1] > 2.9 for m in zebra))
        self.assertEqual(marks('no'), [])
