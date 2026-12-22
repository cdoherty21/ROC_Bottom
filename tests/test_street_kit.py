import unittest
from tools.roc_street.layout import Profile, Route, sockets


class Kit(unittest.TestCase):
    def test_road(self):
        self.assertEqual(Profile().lane,3.35)
        self.assertEqual(Profile(transit=False).lane,3.05)
        p=Profile()
        self.assertAlmostEqual(p.half,10.75)
        self.assertAlmostEqual(p.half-p.curb_at(1),2.4)
        for i in range(19):
            self.assertAlmostEqual(p.height(1.5,i*.1),i*.1/12)
        for kw in [dict(bike=1),dict(walk=2.4),dict(chunk=27),dict(length=23)]:
            with self.assertRaises(ValueError):
                Profile(**kw)

    def test_socket_envelopes(self):
        for length in range(15,166,15):
            for walk in [3.05,4.15,4.5]:
                p=Profile(length=length,walk=walk,chunk=15)
                rows=sockets(p)
                self.assertEqual(rows,sockets(p))
                for side in (1,-1):
                    items=[r for r in rows if r['side']==side]
                    lamps=[r['s'] for r in items if r['kind']=='lamp']
                    self.assertTrue(all(22<=b-a<=28 for a,b in zip(lamps,lamps[1:])))
                    hydrants=[r for r in items if r['kind']=='hydrant']
                    self.assertEqual(len(hydrants),2)
                    self.assertEqual(sum(r['kind']=='ped' for r in items),2)
                    for r in hydrants:
                        self.assertTrue(3<=min(r['s'],length-r['s'])<=5)
                        self.assertEqual(r['offset'],.5)
                    for i,r in enumerate(items):
                        self.assertGreaterEqual(walk-r['offset']-r['depth']/2,1.8-1e-7)
                        for other in items[i+1:]:
                            self.assertGreaterEqual(abs(other['s']-r['s']),(other['width']+r['width'])/2)
        self.assertEqual(sockets(Profile(chunk=15)),sockets(Profile(chunk=30)))

    def test_spline(self):
        p=Profile(length=30)
        spline=Route(p,[(0,0),(10,.68),(20,.68),(30,0)])
        self.assertGreater(spline.frame(15)[1],.45)
        self.assertAlmostEqual(Route(p).frame(30,1)[0],30)
        with self.assertRaises(ValueError):
            Route(p,[(0,0),(1,0),(2,0),(3,0)])
