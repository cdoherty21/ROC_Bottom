import json
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from unittest.mock import patch
from http.server import ThreadingHTTPServer
import roc_engine as e
import nys_reference as n
import studio
import export_world

class PhaseTwoTests(unittest.TestCase):
    def test_region_isolation(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)
            with patch.object(e,"DATA",p),patch.object(e,"CACHE",p/"world.json"):
                e.save({"region":"park"},"park")
                e.save({"region":"downtown"},"downtown")
                self.assertEqual(e.load("park")["region"],"park")
                self.assertEqual(e.load("downtown")["region"],"downtown")
                self.assertIsNone(e.load("highfalls"))
                with self.assertRaises(ValueError):
                    e.load("../secret")

    def test_nys_geojson_holes_and_provenance(self):
        outer=[[-77.596,43.153],[-77.595,43.153],[-77.595,43.154],[-77.596,43.153]]
        payload={"features":[{"properties":{"OBJECTID":9,"SourceDate":"2023"},"geometry":{"type":"Polygon","coordinates":[outer,outer]}}]}
        result=n.convert(payload,"park")
        self.assertEqual(len(result["features"][0]["rings"]),2)
        self.assertEqual(result["features"][0]["source_date"],"2023")
        self.assertIn("Reference only",result["rights_status"])
        with self.assertRaises(ValueError): n.convert({"exceededTransferLimit":True},"park")

    def test_geometry_export(self):
        world={"source":"OpenStreetMap","region":"park","features":[
            {"id":"osm-way-1","kind":"building","points":[[0,0],[10,0],[10,10],[0,0]],"height_m":6},
            {"id":"osm-way-2","kind":"road","points":[[0,0],[5,5]],"name":"=test","tags":{"highway":"residential"}}]}
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)
            info=export_world.export(world,dest)
            self.assertEqual(info["building_mesh_count"],1)
            self.assertIn("v 0.000 0.000 6.000",(dest/"buildings.obj").read_text())
            self.assertIn("'=test",(dest/"roads.csv").read_text())
            self.assertFalse(json.loads((dest/"manifest.json").read_text())["nys_reference_exported"])

    def test_local_http_routes(self):
        with ThreadingHTTPServer(("127.0.0.1",0),studio.Handler) as server:
            t=threading.Thread(target=server.serve_forever,daemon=True)
            t.start()
            base=f"http://127.0.0.1:{server.server_port}"
            try:
                with urlopen(base+"/api/health",timeout=3) as res:
                    self.assertTrue(json.load(res)["local_only"])
                with urlopen(base+"/play",timeout=3) as res:
                    self.assertIn(b"Street test",res.read())
                with urlopen(base+"/play.js",timeout=3) as res:
                    self.assertIn(b"requestAnimationFrame",res.read())
                with urlopen(base+"/api/regions",timeout=3) as res:
                    self.assertEqual(len(json.load(res)["regions"]),3)
                req=Request(base+"/api/import",data=b"{}",headers={"Content-Type":"application/json","Origin":"https://unrelated.example"})
                with self.assertRaises(HTTPError) as exc: urlopen(req,timeout=3)
                self.assertEqual(exc.exception.code,403)
                # DNS rebinding: a foreign hostname resolving to 127.0.0.1 must not read local data.
                for path in ("/api/health","/api/snapshot","/api/studio/source-photo?id=1"):
                    req=Request(base+path,headers={"Host":f"attacker.example:{server.server_port}"})
                    with self.assertRaises(HTTPError) as exc: urlopen(req,timeout=3)
                    self.assertEqual(exc.exception.code,403)
                with urlopen(Request(base+"/api/health",headers={"Host":f"localhost:{server.server_port}"}),timeout=3) as res:
                    self.assertTrue(json.load(res)["local_only"])
            finally:
                server.shutdown()
                t.join(timeout=3)

