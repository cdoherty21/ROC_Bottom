import unittest
from world_native_plan import plan

class NativePlanTests(unittest.TestCase):
    def data(self):
        return {"size":48,"chunks":[{"id":"48:1:1","origin":[48,48],
            "terrain":{"n":2,"grid":48,"heights":[0,0,0,0]},
            "streets":[{"kind":"sidewalk","rings":[[[0,0],[48,0],[48,48],[0,48]]]},
                       {"kind":"road","rings":[[[10,0],[14,0],[14,48],[10,48]]]},
                       {"kind":"crosswalk","rings":[[[22,22],[26,22],[26,26],[22,26]]]}],
            "buildings":[{"roofs":[[[[34,34],[40,34],[40,40],[34,40]]]]}]}]}
    def test_deterministic_and_excludes_obstacles(self):
        d=self.data()
        rows=plan(d)["props"]
        self.assertEqual(rows,plan(d)["props"])
        self.assertTrue(rows)
        positions=[r["position_cm"] for r in rows]
        self.assertIn([7200,-6000,28],positions)
        self.assertNotIn([6000,-6000,28],positions)
        self.assertNotIn([7200,-7200,28],positions)
        self.assertNotIn([8400,-8400,28],positions)
        self.assertEqual(len({r["id"] for r in rows}),len(rows))
    def test_limit_and_missing_terrain(self):
        d=self.data()
        self.assertEqual(len(plan(d,1)["props"]),1)
        d["chunks"][0]["terrain"]=None
        self.assertEqual(plan(d)["props"],[])
