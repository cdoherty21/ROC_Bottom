import unittest
from shapely.geometry import Polygon
from world_streets import generate, sidewalk_gap


class StreetsTests(unittest.TestCase):
    def test_invalid_sidewalk_repaired(self):
        # A self-crossing cutout otherwise breaks the entire chunk.
        block = Polygon([(0,0),(4,0),(4,4),(0,4)])
        bow = Polygon([(1,1),(3,3),(1,3),(3,1)])
        gap = sidewalk_gap(block, bow)
        self.assertTrue(gap.is_valid)
        self.assertGreater(gap.area, 0)
        self.assertLess(gap.area, block.area)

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

    def test_downtown_main_streets_have_room_for_parked_cars(self):
        import re
        from pathlib import Path
        import world_trees as trees
        tertiary = {'highway': 'tertiary'}
        self.assertEqual(trees.road_width(tertiary, [[-690, 560], [-697, 571], [-700, 580]]), 10)     # Franklin Street
        self.assertAlmostEqual(trees.road_width(tertiary, [[5000, 0], [5050, 0]]), 6.6)               # a town road
        self.assertAlmostEqual(trees.road_width({**tertiary, 'lanes': '3'}, [[-690, 560], [-697, 571]]), 9.9)
        self.assertAlmostEqual(trees.road_width({**tertiary, 'width': '8'}, [[-690, 560], [-697, 571]]), 8)
        self.assertAlmostEqual(trees.road_width({'highway': 'residential'}, [[-690, 560], [-697, 571]]), 6.6)
        # the browser parks cars against the same kerb
        js = (Path(__file__).resolve().parent.parent / 'street_detail.js').read_text(encoding='utf-8')
        m = re.search(r'CORE = \{center: \[([-.\d]+), ([-.\d]+)\], radius: (\d+), width: (\d+)\}', js)
        self.assertEqual([float(v) for v in m.groups()], [*trees.CORE_CENTER, trees.CORE_RADIUS, trees.CORE_MAIN_WIDTH])
        road = {'kind': 'road', 'points': [[-690, 560], [-690, 600]], 'tags': tertiary}
        kerbs = [Polygon(s['rings'][0]) for s in generate('256:-3:2', [road]) if s['kind'] == 'road']
        xs = [x for p in kerbs for x, _ in p.exterior.coords]
        self.assertAlmostEqual(max(xs) - min(xs), 10, places=1)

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

    def test_bike_lane_paint_ends_square_and_dashes_through_junctions(self):
        from shapely.geometry import Point, box
        from shapely.ops import unary_union
        tags = {'highway': 'primary', 'cycleway': 'lane', 'width': '14', 'name': 'Main'}
        # One street mapped as two ways meeting mid-block: the lane must not be cut where they meet.
        a = {'kind': 'road', 'points': [[20, 100], [100, 100]], 'tags': tags}
        b = {'kind': 'road', 'points': [[100, 100], [180, 100]], 'tags': tags}
        bike = unary_union([Polygon(s['rings'][0]) for s in generate('256:0:0', [a, b]) if s['kind'] == 'bike'])
        self.assertTrue(bike.covers(box(30, 105.5, 170, 106.5)))      # continuous green past the split at x=100
        # A cross street (10 m wide) at x=100: solid green stops 1 m before its kerb, square to it,
        # and carries on as dashes across the junction.
        cross = {'kind': 'road', 'points': [[100, 20], [100, 100], [100, 180]],
                 'tags': {'highway': 'secondary', 'width': '10', 'name': 'Cross'}}
        result = generate('256:0:0', [a, b, cross])
        pieces = [Polygon(s['rings'][0]) for s in result if s['kind'] == 'bike']
        solid = [p for p in pieces if p.area > 5]
        dashes = [p for p in pieces if p.area <= 5]
        self.assertEqual(len(solid), 4)
        for p in solid:
            x0, y0, x1, y1 = p.bounds
            near = x1 if x1 < 100 else x0
            self.assertAlmostEqual(abs(near - 100), 6.0, delta=.05)    # 5 m half width + 1 m set-back
            self.assertAlmostEqual(y1 - y0, 1.5, delta=.05)            # square end, no slanted or round cut
        self.assertGreaterEqual(len(dashes), 6)                        # both sides, across the 12 m gap
        self.assertTrue(all(abs(p.centroid.x - 100) < 6 for p in dashes))
        # Side street ending on the through road: only the near side's lane breaks; the far side stays whole.
        side = {'kind': 'road', 'points': [[100, 20], [100, 100]], 'tags': {'highway': 'residential', 'width': '8', 'name': 'Side'}}
        result = generate('256:0:0', [a, b, side])
        bike = unary_union([Polygon(s['rings'][0]) for s in result if s['kind'] == 'bike'])
        self.assertTrue(bike.covers(box(30, 105.5, 170, 106.5)))      # far (north) side unbroken
        self.assertFalse(bike.covers(box(95, 93.8, 105, 94.2)))        # near side breaks (dashed) across the mouth
        yellow = unary_union([Polygon(s['rings'][0]) for s in result if s['kind'] == 'yellow'])
        self.assertTrue(yellow.covers(Point(100, 100.15)))             # centre line continues past a T junction

    def test_lane_paint_stops_where_two_split_streets_cross(self):
        # Main Street and Cross Street are both mapped as two ways that meet at the junction.
        from shapely.geometry import Point
        from shapely.ops import unary_union
        def way(name, a, b):
            return {'kind': 'road', 'points': [a, b], 'tags': {'highway': 'secondary', 'width': '10', 'name': name}}
        result = generate('256:0:0', [way('Main Street', [40, 100], [100, 100]), way('Main Street', [100, 100], [160, 100]),
                                      way('Cross Street', [100, 40], [100, 100]), way('Cross Street', [100, 100], [100, 160])])
        paint = unary_union([Polygon(s['rings'][0], s['rings'][1:]) for s in result if s['kind'] in ('yellow', 'white')])
        self.assertTrue(paint.intersection(Point(100, 100).buffer(4.5)).is_empty)
        self.assertTrue(paint.buffer(.01).covers(Point(80, 100.15)))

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

class LibertyForecourtTests(unittest.TestCase):
    def test_triangle_approach_respects_mapped_lawn_and_road(self):
        from world_streets import core_fill
        from shapely.geometry import box, Point
        from shapely.ops import unary_union
        def feature(rect, **fields):
            return dict(points=list(rect.exterior.coords), **fields)
        block = feature(box(-630,526,-618,530),kind='building',id='osm-way-127291703')
        lawn = feature(box(-641,526,-639,530),tags={'landuse':'grass'})
        road = box(-660,534,-570,544)
        fill = unary_union(core_fill([block,lawn],[road],box(-768,512,-512,768)))
        self.assertTrue(fill.contains(Point(-636,528)))
        self.assertFalse(fill.contains(Point(-640,528)))
        self.assertFalse(fill.contains(Point(-628,528)))
        self.assertEqual(fill.intersection(road).area,0)
