import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_development as dev


class DevelopmentAreaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.world = {"id":"test-world","size":256,"chunks":[
            {"id":"256:0:0","x":0,"y":0,"count":10},
            {"id":"256:1:0","x":1,"y":0,"count":5},
            {"id":"256:20:20","x":20,"y":20,"count":7}]}
        for target,value in (("ROOT",Path(self.temp.name)),("manifest",lambda:self.world),("project",lambda *args:(120,120))):
            p=patch.object(dev.store,target,value);p.start();self.addCleanup(p.stop)

    def test_default_preview_and_explicit_save(self):
        self.assertEqual(dev.current()["active"]["name"],"Liberty Pole")
        original = dev.current()["active"]
        p=dev.preview(["256:20:20"],"Future area")
        self.assertEqual(p["feature_memberships"],7)
        self.assertEqual(dev.current()["active"],original)
        with self.assertRaises(ValueError):
            dev.save(["256:20:20"],"Future area","custom","wrong")
        current=dev.save(["256:20:20"],"Future area","custom",p["revision"])
        self.assertEqual(current["active"]["chunks"],["256:20:20"])
        self.assertEqual(current["history"][0]["name"],"Liberty Pole")
        self.assertEqual(dev.current()["active"],current["active"])
        restore=dev.preview([],"Liberty Pole","spawn")
        self.assertEqual(dev.save([],"Liberty Pole","spawn",restore["revision"])["active"],original)

    def test_invalid_chunks_rejected(self):
        for bad in ([],["256:99:99"],["../../bad"],["256:0:0"]*37):
            with self.assertRaises(ValueError):
                dev.preview(bad,"Invalid")

    def test_missing_scope_does_not_silently_retarget(self):
        p=dev.preview(["256:20:20"],"Future area")
        dev.save(["256:20:20"],"Future area","custom",p["revision"])
        self.world["chunks"].pop()
        self.assertIsNone(dev.current()["active"])
        self.assertIn("warning",dev.current())


if __name__ == "__main__":
    unittest.main()
