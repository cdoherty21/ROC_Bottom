import unittest
from world_gps import RoadGraph, point

def road(points,name='Test Road',**tags):
    return {'points':points,'name':name,'tags':{'highway':'residential',**tags}}

class GPSTests(unittest.TestCase):
    def test_overview_cap_keeps_highways(self):
        g=RoadGraph([{'points':[[0,i],[10,i]],'tags':{'highway':'tertiary'}} for i in range(30)]+
                        [{'points':[[0,40],[10,40]],'tags':{'highway':'motorway'}}])
        roads=g.map((-2,-2,12,42),True,limit=4)
        self.assertEqual(len(roads),4)
        self.assertEqual(roads[0]['tags']['highway'],'motorway')
        self.assertTrue(any(r['points'][0][1]>=12 for r in roads[1:]))

    def test_route_follows_segments_and_snap(self):
        graph=RoadGraph([road([(0,0),(100,0),(100,100)]),road([(100,100),(200,100)],'Main Street')])
        route=graph.route((20,3),(180,103))
        self.assertEqual(route['points'],[(20,0),(100,0),(100,100),(180,100)])
        self.assertEqual(route['distance_m'],260)
        self.assertEqual(route['destination_name'],'Main Street')
        self.assertEqual(graph.search('main')[0]['name'],'Main Street')
        self.assertTrue(graph.map([-10,-10,210,110],False))
    def test_one_way(self):
        graph=RoadGraph([road([(0,0),(100,0)],oneway='yes')])
        self.assertEqual(graph.route((20,0),(80,0))['distance_m'],60)
        with self.assertRaises(ValueError):graph.route((80,0),(20,0))
    def test_respects_connectivity_and_access(self):
        graph=RoadGraph([road([(0,0),(100,0)]),road([(100,0),(200,0)],access='private'),road([(200,0),(300,0)])])
        with self.assertRaises(ValueError):graph.route((20,0),(280,0))
        with self.assertRaises(ValueError):graph.route((20,0),(30000,0))
    def test_overview_retains_primary_route_as_a_continuous_way(self):
        g=RoadGraph([road([[0,0],[400,1],[600,2],[850,0]],highway='primary'),
                     road([[0,50],[850,50]],highway='motorway_link')])
        roads=g.overview((-4,-5,900,70))
        self.assertEqual(len(roads),1)
        self.assertEqual(roads[0]['tags']['highway'],'primary')
        self.assertEqual(roads[0]['points'],[(0,0),(850,0)])

    def test_coverage(self):
        graph=RoadGraph([road([(0,0),(100,0),(200,0)])],covered=lambda p:p[0]<=100)
        self.assertEqual(len(graph.edges),1)
        self.assertEqual(point([1,2]),(1,2))
        with self.assertRaises(ValueError):point([float('nan'),0])
    def test_grade_separated_crossing_does_not_create_junction(self):
        # An OSM bridge crosses the highway between vertices, not at a shared node.
        upper=road([(-100,0),(100,0)],'Elevated avenue',bridge='yes',layer='1')
        lower=road([(0,-100),(0,100)],'Expressway',highway='motorway')
        graph=RoadGraph([upper,lower])
        self.assertEqual(graph.route((-80,0),(80,0))['distance_m'],160)
        self.assertEqual(graph.route((0,-80),(0,80))['distance_m'],160)
        with self.assertRaises(ValueError):graph.route((-80,0),(0,80))

    def test_ramp_joins_explicit_shared_vertices_across_layer_changes(self):
        upper=road([(-100,0),(100,0)],'Elevated avenue',bridge='yes',layer='1')
        lower=road([(0,-100),(0,100)],'Expressway',highway='motorway',oneway='no')
        ramp=road([(100,0),(100,100),(0,100)],'Ramp',highway='motorway_link',oneway='yes')
        graph=RoadGraph([upper,lower,ramp])
        self.assertEqual(graph.route((-80,0),(50,0))['distance_m'],130)
        # ramp starts at the elevated deck's endpoint and joins the lower road
        # at a mapped vertex; a route must traverse that ramp, not turn at the cross.
        self.assertEqual(graph.route((-80,0),(0,90))['distance_m'],390)
        with self.assertRaises(ValueError):graph.route((0,50),(-80,0))

    def test_walk_approach(self):
        roads=[road([(0,0),(100,0),(100,100),(200,100)]),road([(100,100),(100,150),(200,150)],highway='footway'),road([(200,100),(200,150)],highway='footway',access='private'),road([(100,100),(200,150)],highway='corridor',indoor='yes')]
        g=RoadGraph(roads,mode='walk');r=g.approach((10,0),(194,152))
        self.assertEqual(r['points'],[(10,0),(100,0),(100,100),(100,150),(194,150)])
        self.assertFalse(r['fast_travel']);self.assertEqual(r['offset_m'],2)
        self.assertTrue(RoadGraph(roads).approach((10,0),(194,152))['fast_travel'])
        with self.assertRaises(ValueError):g.approach((10,0),(9000,9000))

    def test_nearby_safe_fast_travel_arrival(self):
        public=road([(0,0),(100,0),(200,0)],'Public Road')
        path=road([(0,0),(100,10),(200,10)],highway='footway')
        r=RoadGraph([public,path],mode='walk').approach((0,0),(194,10))
        self.assertFalse(r['fast_travel']); self.assertEqual(r['destination'],(194,10))
        self.assertEqual(r['fast_travel_destination'],(194,0)); self.assertEqual(r['fast_travel_name'],'Public Road')
        for tags in ({'motor_vehicle':'private'},{'access':'permit'},{'bridge':'yes'},{'tunnel':'yes'},{'layer':'1'}):
            q=RoadGraph([road([(0,0),(100,0),(200,0)],'Restricted',**tags),path],mode='walk').approach((0,0),(194,10))
            self.assertFalse(q['fast_travel']);self.assertNotIn('fast_travel_destination',q)
        for candidate in (road([(0,0),(200,0)],highway='motorway'),road([(0,0),(200,-40)])):
            q=RoadGraph([candidate,path],mode='walk').approach((0,0),(194,10))
            self.assertNotIn('fast_travel_destination',q)

    def test_airport_public_approach(self):
        airport={'bounds':[0,0,1000,1000],'perimeter':[[200,200],[800,200],[800,800],[200,800]]}
        roads=[road([(-50,0),(100,0),(100,190)],'Brooks Avenue'),road([(100,190),(500,500)],'Private service',highway='service'),road([(100,190),(300,190)],'Airport Road')]
        for mode in ('drive','walk'):
            r=RoadGraph(roads,mode=mode,airport=airport).approach((-20,0),(500,500))
            self.assertEqual(r['approach'],'airport-public');self.assertTrue(all(p[1]<200 for p in r['points']))
            self.assertNotEqual(r['destination'],r['pin'])

    def test_unresolved_source_bridge_preserved_but_not_routed(self):
        roads=[road([(0,0),(100,0)]),road([(100,0),(200,0)],bridge='yes',roc_deck_unresolved='yes'),road([(200,0),(300,0)])]
        g=RoadGraph(roads)
        self.assertEqual(len(g.edges),3)
        self.assertEqual(len(g.map((-20,-20,320,20),False)),3)
        self.assertNotEqual(g.snap((150,0))[1],1)
        with self.assertRaises(ValueError):g.route((0,0),(300,0))
        self.assertEqual(RoadGraph(roads+[road([(100,0),(100,50),(200,50),(200,0)])]).route((0,0),(300,0))['distance_m'],400)

    def test_shortest_route(self):
        graph=RoadGraph([road([(0,0),(100,0),(200,0)]),road([(0,0),(0,100),(200,100),(200,0)])])
        self.assertEqual(graph.route((0,0),(200,0))['distance_m'],200)

if __name__=='__main__':unittest.main()
