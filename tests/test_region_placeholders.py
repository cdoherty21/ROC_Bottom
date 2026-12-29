import unittest
from collections import Counter
from shapely.geometry import box, LineString
from tools.region_placeholders import tile_cells, add_aerial, tree_for, overlap, roads_conflict
class RegionPlaceholderTests(unittest.TestCase):
    def test_exact_tile_polygon_not_bbox(self):
        g=box(0,0,768,768).difference(box(200,200,730,730))
        self.assertNotIn((1,1),set(tile_cells(g)))
        self.assertIn((0,0),set(tile_cells(g)))
    def test_original_precedence_and_duplicate(self):
        old=[box(0,0,10,10)]
        rows=[(box(1,1,9,9),'old-overlap',4,'global'),
              (box(20,20,30,30),'large',None,'global'),
              (box(21,21,29,29),'duplicate',None,'global'),
              (box(40,40,50,50),'separate',5.4,'global'),
              (box(40,40,50,50),'nys-overlap',None,'nys')]
        c=Counter();features=list(add_aerial(rows,old,{'old-id'},[],set(),c))
        self.assertEqual({'large','separate'},{f['id'] for f,g in features})
        self.assertEqual(c['global_overlap_or_known'],1)
        self.assertEqual(c['global_duplicate'],1)
        self.assertEqual(c['nys_overlap_or_known'],1)
        by={f['id']:f for f,g in features}
        self.assertEqual(by['separate']['height_m'],5.4)
        self.assertIn('not measured',by['separate']['height_status'])
        self.assertIn('estimate',by['large']['height_status'])
    def test_roads_conflict_not_nearby_road(self):
        g=box(0,0,8,8)
        near=LineString([(-.5,-1),(-.5,9)])
        hit=LineString([(4,-1),(4,9)])
        self.assertFalse(roads_conflict(g,[near],tree_for([near])))
        self.assertTrue(roads_conflict(g,[hit],tree_for([hit])))
if __name__=='__main__':unittest.main()
