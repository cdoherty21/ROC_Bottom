import unittest
from shapely import box, union_all
from shapely.affinity import rotate
from world_interiors import fit, layout


class InteriorTests(unittest.TestCase):
    def test_courtyard(self):
        poly = rotate(box(0,0,40,30).difference(box(10,10,20,20)),33)
        rect, angle, origin = fit(poly)
        self.assertTrue(poly.covers(rotate(rect,angle,origin)))

    def test_narrow(self):
        self.assertIsNone(fit(box(0,0,7,50)))

    def test_room_access(self):
        for size in (8,19,34):
            floor = box(0,0,size,size)
            walls = [p for k,p,_,_ in layout(floor) if k != 'floor']
            solid = union_all(walls)
            self.assertTrue(all(floor.covers(w) for w in walls))
            self.assertTrue(floor.covers(solid))
            walk = floor.difference(solid).buffer(-.5)
            self.assertEqual(walk.geom_type,'Polygon')
            self.assertTrue(walk.intersects(box(size/2-.1,0,size/2+.1,.6)))
