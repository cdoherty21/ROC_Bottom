import unittest
import tempfile
import json
import time
from io import BytesIO
from urllib.error import HTTPError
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

    def test_starter_import_and_cache(self):
        a={"lat":43.153,"lon":-77.596}
        b={"lat":43.1531,"lon":-77.5961}
        payload={"elements":[{"type":"way","id":1,"tags":{"highway":"residential"},"geometry":[a,b]}]}
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            with patch.object(e,"DATA",path),patch.object(e,"CACHE",path/"world.json"),patch.object(e,"urlopen",return_value=BytesIO(json.dumps(payload).encode())) as request:
                world=e.download()
                self.assertEqual(world["coverage"],"starter")
                self.assertEqual(tuple(world["bbox"]),e.starter_area(e.BBOX))
                self.assertEqual(e.download()["coverage"],"starter")
                self.assertEqual(request.call_count,1)
                with self.assertRaisesRegex(ValueError,"cooldown"):
                    e.download(force=True)

    def test_timeout_backoff(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            with patch.object(e,"DATA",path),patch.object(e,"CACHE",path/"world.json"),patch.object(e,"urlopen",side_effect=TimeoutError("test")) as request:
                with self.assertRaisesRegex(ValueError,"timed out"):
                    e.download()
                remaining=json.loads(e.cooldown_path().read_text())["retry_at"]-time.time()
                self.assertGreater(remaining,0)
                self.assertLessEqual(remaining,e.FAIL_COOLDOWN)
                with self.assertRaisesRegex(ValueError,"cooldown"):
                    e.download()
                self.assertEqual(request.call_count,1)
                self.assertFalse(e.CACHE.exists())

    def test_rate_limit_respected(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            error=HTTPError(e.ENDPOINT,429,"Too many requests",{"Retry-After":"1800"},None)
            with patch.object(e,"DATA",path),patch.object(e,"CACHE",path/"world.json"),patch.object(e,"urlopen",side_effect=error):
                with self.assertRaisesRegex(ValueError,"HTTP 429"):
                    e.download()
                remaining=json.loads(e.cooldown_path().read_text())["retry_at"]-time.time()
                self.assertGreater(remaining,1790)

if __name__ == "__main__":
    unittest.main()

