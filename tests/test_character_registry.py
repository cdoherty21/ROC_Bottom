"""Character-production contract and negative mutation regression tests."""
import copy
import importlib.util
import pathlib
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("registry_validation", ROOT / "tools/validate_character_registry.py")
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)

class CharacterRegistry(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = v.strict_load(ROOT / "characters.json")
        cls.schema = v.strict_load(ROOT / "docs/characters.schema.json")

    def candidate(self):
        return copy.deepcopy(self.data)

    def errors(self, d):
        return v.validate(d, ROOT, self.schema)

    def test_valid_and_all_live_roles_covered(self):
        self.assertEqual(self.errors(self.data), [])
        ids = {c["id"] for c in self.data["characters"]}
        cast = v.js_object_keys(ROOT / "story_campaign.mjs","CAST")
        self.assertEqual(len(cast), 15)
        self.assertTrue(cast.issubset(ids))
        self.assertTrue(v.js_object_keys(ROOT / "world_sim.js","PERSONAS").issubset(ids))
        self.assertTrue({"connor","ringo","sammy","lola","callahan"}.issubset(ids))

    def test_authoritative_roster_matches_source_and_bible(self):
        named = [c for c in self.data["characters"] if c["sourceKind"] == "script-character"]
        self.assertEqual(len(named),16)
        self.assertEqual({c["name"] for c in named},v.script_character_names(ROOT))
        self.assertEqual({c["id"]:c["name"] for c in named},v.SCRIPT_CHARACTER_IDS)
        bible = (ROOT / "docs/CHARACTER_PRODUCTION_BIBLE.md").read_text(encoding="utf-8")
        for c in named:
            self.assertIn(f"### {c['name']} (`{c['id']}`)",bible)
        old_placeholders = {"Nico “Ledger”","Lena","Rae","Wes","The Broker","Brick","Mick","Jules","Hank","Zeke","Cal","Noa","Rival Foreman"}
        self.assertFalse(old_placeholders & {c["name"] for c in self.data["characters"]})
        self.assertFalse(any(f"### {name} (" in bible for name in old_placeholders))
        self.assertIn("## 3. Runtime-only templates",bible)
        self.assertIn("## 2. Script factions and unnamed story roles",bible)

    def test_source_origin_and_exact_name_not_placeholder(self):
        d=self.candidate()
        nico=next(c for c in d["characters"] if c["id"]=="nico")
        nico["name"]="Nico"
        self.assertIn("exact authoritative display name", " ".join(self.errors(d)))
        d=self.candidate()
        ringo=next(c for c in d["characters"] if c["id"]=="ringo")
        ringo["sourceKind"]="script-character"
        self.assertIn("runtime-only profile", " ".join(self.errors(d)))

    def test_script_relationships_and_no_identity_guess(self):
        by_id={c["id"]:c for c in self.data["characters"]}
        self.assertIn("Connor brother",by_id["rae"]["narrative"]["relationships"])
        self.assertIn("Anthony DiLeo husband",by_id["rae"]["narrative"]["relationships"])
        self.assertIn("Lex wife",by_id["nico"]["narrative"]["relationships"])
        self.assertIn("5 ft 6 in",by_id["nico"]["evidence"])
        self.assertIn("Jimmy partner",by_id["noa"]["narrative"]["relationships"])
        self.assertIn("Mario childhood friends",by_id["brick"]["narrative"]["relationships"])
        self.assertEqual(by_id["brass"]["sourceKind"],"script-role")
        self.assertEqual(by_id["customer"]["sourceKind"],"runtime-only")

    def test_missing_cast_role_rejected(self):
        d = self.candidate()
        d["characters"] = [c for c in d["characters"] if c["id"] != "nico"]
        self.assertIn("nico", " ".join(self.errors(d)))

    def test_duplicate_casefold_alias_rejected(self):
        d = self.candidate()
        d["characters"][1]["aliases"].append(" coNNor ")
        self.assertIn("ambiguous", " ".join(self.errors(d)))

    def test_duplicate_id_rejected(self):
        d = self.candidate()
        d["characters"][1]["id"] = d["characters"][0]["id"]
        self.assertIn("Duplicate character id", " ".join(self.errors(d)))

    def test_bad_motion_values_rejected(self):
        for key, val in [("walkMps",True),("leanDegrees",-1),("jogMps", float("nan")),("lookAtRadiusM",1000)]:
            with self.subTest(key=key):
                d = self.candidate()
                d["characters"][0]["motion"][key] = val
                self.assertTrue(self.errors(d))

    def test_motion_order_rejected(self):
        d = self.candidate()
        motion = d["characters"][0]["motion"]
        # Keep both values inside their schema ranges while violating the strict order.
        motion["walkMps"] = motion["jogMps"] = 2.0
        self.assertIn("walk < jog < sprint", " ".join(self.errors(d)))

    def test_inverted_blink_rejected(self):
        d = self.candidate()
        d["characters"][0]["motion"]["blinkSeconds"] = {"min":9,"max":1}
        self.assertIn("inverted blink", " ".join(self.errors(d)))

    def test_unknown_unsupported_property_rejected(self):
        d = self.candidate()
        d["characters"][0]["realPersonAddress"] = "not authorized"
        self.assertIn("unexpected", " ".join(self.errors(d)))

    def test_bad_source_path_rejected(self):
        d = self.candidate()
        d["characters"][0]["sourceRefs"].append("../../not-in-repo")
        self.assertIn("invalid local source", " ".join(self.errors(d)))

    def test_lod_and_rig_mismatch_rejected(self):
        d = self.candidate()
        d["characters"][0]["performance"]["web"]["lodTriangles"] = [500,1000,400]
        self.assertIn("decreasing", " ".join(self.errors(d)))
        d = self.candidate()
        ringo = next(c for c in d["characters"] if c["id"] == "ringo")
        ringo["performance"]["web"]["rig"] = "biped rig"
        self.assertIn("quadruped cannot", " ".join(self.errors(d)))

    def test_json_duplicate_key_and_nonfinite_rejected(self):
        for malformed in ('{"x":1,"x":2}', '{"x":NaN}'):
            with self.subTest(malformed=malformed), tempfile.TemporaryDirectory() as tmp:
                p = pathlib.Path(tmp) / "bad.json"
                p.write_text(malformed)
                with self.assertRaises(ValueError):
                    v.strict_load(p)

if __name__ == "__main__":
    unittest.main()
