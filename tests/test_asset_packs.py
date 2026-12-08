import re
import unittest

import world_props


class AssetPackTests(unittest.TestCase):
    def test_pack_files_are_pinned_and_servable(self):
        for name, pack in world_props.PACKS.items():
            self.assertRegex(pack["base"], r"^https://raw\.githubusercontent\.com/[^/]+/[^/]+/[0-9a-f]{40}/")
            for rel, md5 in pack["files"].items():
                self.assertRegex(md5, r"^[0-9a-f]{32}$")
                self.assertIsNotNone(world_props.path_for(name, rel), rel)

    def test_path_for_rejects_outside_files(self):
        for asset, rel in [("kenney_car_kit", "../secrets.glb"), ("kenney_car_kit", "a/b/c.glb"), ("other_pack", "sedan.glb"),
                           ("quaternius_people", "characters/x.exe"), ("kenney_car_kit", "Textures/../../x.png")]:
            self.assertIsNone(world_props.path_for(asset, rel), (asset, rel))

    def test_manifest_lists_packs_only_when_complete(self):
        m = world_props.manifest()
        for key, name in (("cars", "kenney_car_kit"), ("people", "quaternius_people")):
            if world_props.pack_ready(name):
                self.assertTrue(all(re.match(r"^/api/prop/" + name + "/", u) for u in m[key].values()))
            else:
                self.assertIsNone(m[key])


if __name__ == "__main__":
    unittest.main()
