import json
import tempfile
import unittest
from pathlib import Path

from world_export import playtest_spawn


class UnrealSpawnTests(unittest.TestCase):
    def test_native_spawn_uses_exported_terrain_and_axis_conversion(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "input.json"
            path.write_text(json.dumps({"chunks": [
                {"id": "256:1:-1", "name": "256_1_m1",
                 "terrain": {"n": 2, "grid": 256, "heights": [0, 4, 8, 12]}}
            ]}))
            spawn = playtest_spawn(path, (384, -128))
            self.assertEqual(spawn["chunk"], "256:1:-1")
            self.assertEqual(spawn["position_cm"], [38400, 12800, 600])
            self.assertIsNone(playtest_spawn(path, (0, 0)))
