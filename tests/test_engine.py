import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
import roc_engine as e

class EngineTests(unittest.TestCase):
    def test_center_and_scale(self):
        self.assertEqual(e.project(*e.CENTER), [0.0,0.0])
        self.assertAlmostEqual(e.project(e.CENTER[0]+0.001,e.CENTER[1])[1],111.2,delta=0.2)

    def test_height_provenance(self):
        self.assertEqual(e.height({"height":"12 m"})[0],12)
        self.assertEqual(e.height({"building:levels":"3"})[0],9)
        self.assertIn("placeholder",e.height({})[1])
        self.assertEqual(e.height({"height":"nan"})[0],6)

    def test_convert_and_cache(self):
        a={"lat":43.153,"lon":-77.596}
        b={"lat":43.1531,"lon":-77.596}
        c={"lat":43.1531,"lon":-77.5961}
        fixture={"elements":[{"type":"way","id":1,"tags":{"building":"house"},"geometry":[a,b,c,a]},
                            {"type":"way","id":2,"tags":{"highway":"residential"},"geometry":[a,b]},
                            {"type":"way","id":3,"tags":{"building":"yes"},"geometry":[a,b,c]}]}
        world=e.convert(fixture)
        self.assertEqual(len(world["features"]),2)
        self.assertEqual(world["features"][0]["accuracy"]["facade"],"unverified")
        self.assertIsNone(world["features"][0]["color"])
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            with patch.object(e,"DATA",path),patch.object(e,"CACHE",path/"world.json"):
                self.assertIsNone(e.load())
                e.save(world)
                self.assertEqual(e.load()["features"],world["features"])
                self.assertEqual(e.download()["source"],"OpenStreetMap")

    def test_storage_guard(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            with patch.object(e,"DATA",path),patch.object(e,"CACHE",path/"world.json"),patch.object(e,"CACHE_LIMIT",2):
                with self.assertRaises(ValueError):
                    e.save({"features":[]})
                self.assertFalse(e.CACHE.exists())

if __name__ == "__main__":
    unittest.main()
