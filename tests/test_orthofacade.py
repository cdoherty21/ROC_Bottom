import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_orthofacade as ortho
import world_store as store
from world_detail import SPAWN


def square(x, y, s):
    return [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]


def building(fid, rings, **tags):
    return {'id': fid, 'kind': 'building', 'points': rings[0],
            'geometry': {'type': 'Polygon', 'coordinates': rings}, 'tags': {'building': 'yes', **tags}}


class OrthoFacadeTests(unittest.TestCase):
    def test_along(self):
        self.assertEqual(ortho.along((0, 0), (20, 0), [0, 0, 10, 0]), (0, 10))
        self.assertEqual(ortho.along((0, 0), (20, 0), [20, .3, 10, 0]), (20, 10))  # reversed, slightly off line
        self.assertIsNone(ortho.along((0, 0), (20, 0), [20, 0, 20, 10]))  # perpendicular
        self.assertIsNone(ortho.along((0, 0), (20, 0), [0, 2, 10, 2]))    # parallel but 2 m away

    def test_gate(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.6,observed_share=.97,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertTrue(ortho.eligible(w))  # unclassified blocks do not matter for a photo
        for ok in (dict(n_pieces=2), dict(extent=dict(s_l=2,s_r=10, trimmed_a=True))):
            self.assertTrue(ortho.eligible(dict(w,**ok)))  # pieces/partial: checked per ROC wall later
        for changes in (dict(tier="C"),dict(observed_share=.5),dict(confidence=float("nan")),
                        dict(views=[]),dict(extent=dict(s_l=5,s_r=5))):
            self.assertFalse(ortho.eligible(dict(w,**changes)))

    def test_rejection_reasons(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.01,observed_share=.99,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertIsNone(ortho.rejection(w))
        self.assertIn("behind building", ortho.rejection(dict(w, views=[], unreachable_reason="behind building")))
        self.assertIn("tier C", ortho.rejection(dict(w, tier="C")))
        self.assertIn("never seen", ortho.rejection(dict(w, observed_share=.8)))
        self.assertIn("never seen", ortho.rejection({k: v for k, v in dict(w, unknown_share=.4).items()
                                                     if k != "observed_share"}))  # old records fall back
        self.assertEqual(ortho.rejection({"views": [{"pano": "1"}]}), "incomplete record")

    def test_fill_gaps(self):
        import numpy as np
        rgb = np.full((10, 10, 3), 100, np.uint8)
        valid = np.ones((10, 10), bool)
        rgb[4, 4] = 0
        valid[4, 4] = False
        out, share = ortho.fill_gaps(rgb, valid)
        self.assertEqual(share, .01)
        self.assertEqual(out[4, 4].tolist(), [100, 100, 100])

    def test_explain(self):
        from collections import Counter
        none = dict(panoramas=0, downloaded=0, thumbs=0, clusters=0, buildings=12, tiers=dict(A=0, B=0, C=0, D=40))
        text = "\n".join(ortho.explain(none, Counter({"no panorama saw this wall": 40}), []))
        self.assertIn("no 360-degree panoramas here", text)
        self.assertIn("  40  no panorama saw this wall", text)
        listed = dict(panoramas=91, downloaded=0, thumbs=0, clusters=3, buildings=12, tiers=dict(A=0, B=0, C=0, D=40))
        self.assertIn("none of their images downloaded", ortho.explain(listed, Counter(), [])[-1])
        # the owner's real run: previews only counted, 19 good walls -> blame the checks, not downloads
        real = dict(panoramas=91, downloaded=0, thumbs=91, clusters=2, buildings=27, tiers=dict(A=19, B=0, C=1, D=234))
        self.assertIn("no ROC wall passed", ortho.explain(real, Counter(), [])[-1])
        seen = dict(panoramas=9, downloaded=9, thumbs=9, clusters=2, buildings=12, tiers=dict(A=0, B=0, C=5, D=35))
        self.assertIn("seen well enough", ortho.explain(seen, Counter(), [])[-1])
        good = dict(seen, tiers=dict(A=2, B=1, C=5, D=32))
        self.assertIn("no ROC wall passed", ortho.explain(good, Counter(), [])[-1])
        self.assertNotIn("Result", ortho.explain(good, Counter(), [{}])[-1])

    def test_coverage_counts(self):
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        (tmp / "cache" / "panos").mkdir(parents=True)
        (tmp / "cache" / "panos.json").write_text(json.dumps({"panos": [{"id": "1"}, {"id": "2"}]}))
        (tmp / "cache" / "panos" / "1.jpg").write_bytes(b"x")
        (tmp / "out" / "facades").mkdir(parents=True)
        (tmp / "out" / "facades" / "w1.json").write_text(json.dumps({"walls": [{"tier": "C"}, {"tier": "D"}, {"tier": "D"}]}))
        c = ortho.coverage(tmp / "out", tmp / "cache")
        self.assertEqual((c["panoramas"], c["downloaded"], c["thumbs"], c["clusters"], c["buildings"]), (2, 1, 0, 0, 1))
        self.assertEqual(c["tiers"], {"A": 0, "B": 0, "C": 1, "D": 2})

    def test_texture_args(self):
        self.assertEqual(ortho.texture_args()[-2:], ["--param", "tex_ppb=8"])
        self.assertIn("tex_ppb=24", ortho.texture_args(24))
        self.assertIn("geometry,align,texture,sheet", ortho.texture_args(24))
        for bad in (3, 33):
            with self.assertRaises(ValueError):
                ortho.texture_args(bad)

    def test_redaction(self):
        result = ortho.sanitize("MLY|123|abc https://example.test/?token=secret", "MLY|123|abc")
        self.assertNotIn("MLY",result)
        self.assertNotIn("secret",result)


def lonlat(x, y):
    from pyproj.enums import TransformDirection
    t, o = store.projection()
    return list(t.transform(x + o[0], y + o[1], direction=TransformDirection.INVERSE))


class CollectTests(unittest.TestCase):
    """One merged upstream wall feeds several ROC walls; gaps are filled only when tiny."""

    def test_slices_per_roc_wall(self):
        from collections import Counter
        import numpy as np
        from PIL import Image
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        x, y = store.project(*SPAWN)
        roc = [("256:0:0", {"id": "osm-way-11", "base": 0, "top": 12, "walls": [
                   [x, y, x + 10, y, 0], [x + 20, y, x + 10, y, 10], [x + 20, y, x + 20, y + 10, 20]]}),
               ("256:0:0", {"id": "osm-way-12", "base": 0, "top": 12, "walls": [[x, y + 50, x + 10, y + 50, 0]]}),
               ("256:0:0", {"id": "osm-way-13", "base": 0, "top": 12, "walls": [[x, y + 90, x + 10, y + 90, 0]]})]
        def wall(key, a, b, length):
            return dict(key=key, tex=key + "_tex.png", length_m=length, height_used_m=12, confidence=.9,
                        unknown_share=.5, observed_share=.98, tier="A", n_pieces=1, extent=dict(s_l=0, s_r=length),
                        views=[{"pano": "123"}], a_lonlat=lonlat(*a), b_lonlat=lonlat(*b))
        docs = {11: [wall("w11_0", (x, y), (x + 20, y), 20), dict(wall("w11_1", (x, y), (x, y + 9), 9), tier="C")],
                12: [wall("w12_0", (x, y + 50), (x + 10, y + 50), 10)],
                13: [wall("w13_0", (x, y + 90), (x + 10, y + 90), 10)]}
        (tmp / "facades").mkdir()
        for oid, walls in docs.items():
            (tmp / "facades" / f"w{oid}.json").write_text(json.dumps({"kind": "way", "osm_id": oid, "walls": walls}))
        tex = tmp / "texture" / "tex"
        tex.mkdir(parents=True)
        ramp = np.zeros((96, 160, 4), np.uint8)
        ramp[..., 0] = np.arange(160)[None, :]  # red rises along the 20 m wall (8 px/m)
        ramp[..., 3] = 255
        Image.fromarray(ramp).save(tex / "w11_0_tex.png")
        small = np.full((96, 80, 4), 200, np.uint8)
        small[..., 3] = 255
        small[0:3, 0:5, 3] = 0   # 15 px = 0.2%: filled and recorded
        Image.fromarray(small).save(tex / "w12_0_tex.png")
        big = np.full((96, 80, 4), 200, np.uint8)
        big[..., 3] = 255
        big[:, :30, 3] = 0       # 37%: rejected
        Image.fromarray(big).save(tex / "w13_0_tex.png")
        reasons = Counter()
        records = ortho.collect(tmp, "snap", roc, tmp / "review", reasons)
        got = {(r["building"], r["wall_index"]): r for r in records}
        self.assertEqual(sorted(got), [("osm-way-11", 0), ("osm-way-11", 1), ("osm-way-12", 0)])
        self.assertEqual(reasons, Counter({"low quality (tier C)": 1, "photo slice has gaps over 3% (unseen pixels)": 1}))
        first = np.asarray(Image.open(tmp / "review" / got[("osm-way-11", 0)]["file"]))
        second = np.asarray(Image.open(tmp / "review" / got[("osm-way-11", 1)]["file"]))
        self.assertEqual(first.shape[:2], (96, 80))
        self.assertLess(abs(int(first[50, 0, 0]) - 0), 6)      # starts at the wall's start
        self.assertLess(abs(int(second[50, 0, 0]) - 159), 6)   # reversed ROC wall: mirrored slice
        self.assertEqual(got[("osm-way-11", 1)]["span_m"], [10.0, 20.0])
        self.assertEqual(got[("osm-way-11", 0)]["upstream_walls"], ["w11_0"])
        self.assertGreater(got[("osm-way-12", 0)]["filled_share"], 0)
        self.assertEqual(got[("osm-way-11", 0)]["status"], "unreviewed")

    def test_pieces_are_joined(self):
        """Upstream cuts walls over 30 m into pieces; a 40 m ROC wall needs both."""
        from collections import Counter
        import numpy as np
        from PIL import Image
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        x, y = store.project(*SPAWN)
        roc = [("256:0:0", {"id": "osm-way-14", "base": 0, "top": 12, "walls": [[x, y, x + 40, y, 0]]})]
        def piece(k, h):
            return dict(key=f"w14_0p{k}", tex=f"w14_0p{k}_tex.png", idx=0, piece=k, n_pieces=2, s_offset=20.0 * k,
                        length_m=20, height_used_m=h, confidence=.9 - k * .1, unknown_share=.5, observed_share=.95,
                        tier="A", extent=dict(s_l=0, s_r=20), views=[{"pano": str(100 + k)}],
                        a_lonlat=lonlat(x + 20 * k, y), b_lonlat=lonlat(x + 20 * k + 20, y))
        (tmp / "facades").mkdir()
        (tmp / "facades" / "w14.json").write_text(json.dumps({"kind": "way", "osm_id": 14,
                                                              "walls": [piece(0, 12), piece(1, 12.5)]}))
        tex = tmp / "texture" / "tex"
        tex.mkdir(parents=True)
        for k, (shade, rows) in enumerate(((100, 96), (200, 100))):
            img = np.full((rows, 160, 4), shade, np.uint8)
            img[..., 3] = 255
            Image.fromarray(img).save(tex / f"w14_0p{k}_tex.png")
        reasons, details = Counter(), []
        records = ortho.collect(tmp, "snap", roc, tmp / "review", reasons, details)
        self.assertEqual(reasons, Counter())
        self.assertEqual(details, ["w14_0 (2 parts): photo covers 0.0-40.0 m, height 12.5 m, confidence 0.80",
                                   "  ROC wall 0: 0.0-40.0 m, building height 12.0 m -> OK"])
        self.assertEqual(len(records), 1)
        r = records[0]
        self.assertEqual((r["building"], r["wall_index"], r["upstream_walls"]), ("osm-way-14", 0, ["w14_0p0", "w14_0p1"]))
        self.assertEqual(r["span_m"], [0.0, 40.0])
        self.assertAlmostEqual(r["confidence"], .8)
        self.assertEqual(len(r["source_images"]), 2)
        img = np.asarray(Image.open(tmp / "review" / r["file"]))
        self.assertEqual(img.shape[1], 320)
        self.assertLess(abs(int(img[50, 40, 0]) - 100), 6)
        self.assertLess(abs(int(img[50, 280, 0]) - 200), 6)

    def test_details_explain_rejections(self):
        from collections import Counter
        import numpy as np
        from PIL import Image
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        x, y = store.project(*SPAWN)
        roc = [("256:0:0", {"id": "osm-way-15", "base": 0, "top": 30, "walls": [[x, y, x + 40, y, 0]]})]
        def piece(k, h):
            return dict(key=f"w15_0p{k}", tex=f"w15_0p{k}_tex.png", idx=0, piece=k, n_pieces=2, s_offset=20.0 * k,
                        length_m=20, height_used_m=h, confidence=.9, unknown_share=.5, observed_share=.95,
                        tier="A", extent=dict(s_l=0, s_r=20), views=[{"pano": "1"}],
                        a_lonlat=lonlat(x + 20 * k, y), b_lonlat=lonlat(x + 20 * k + 20, y))
        (tmp / "facades").mkdir()
        (tmp / "facades" / "w15.json").write_text(json.dumps({"kind": "way", "osm_id": 15,
                                                              "walls": [piece(0, 12), piece(1, 20)]}))
        (tmp / "texture" / "tex").mkdir(parents=True)
        for k in (0, 1):
            img = np.full((96, 160, 4), 255, np.uint8)
            Image.fromarray(img).save(tmp / "texture" / "tex" / f"w15_0p{k}_tex.png")
        reasons, details = Counter(), []
        self.assertEqual(ortho.collect(tmp, "snap", roc, tmp / "review", reasons, details), [])
        self.assertEqual(details[0], "w15_0: 2 pieces not joined, heights 12.0, 20.0 m")
        self.assertIn("  ROC wall 0: 0.0-40.0 m, building height 30.0 m -> partly inside", details)
        self.assertEqual(reasons["pieces of one wall disagree on height"], 2)


class RunStepTests(unittest.TestCase):
    """Upstream output is shown live, with the token and URLs redacted."""

    def run_child(self, code, timeout=60):
        lab = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, lab, True)
        with patch.object(ortho, 'checkout', return_value=lab), patch('builtins.print') as shown:
            result = ortho.run_step([sys.executable, '-c', code], dict(os.environ, PYTHONUNBUFFERED='1'),
                                    'MLY|9|zz', timeout)
        return result, ' '.join(str(c.args[0]) for c in shown.call_args_list)

    def test_live_redacted(self):
        (code, lines, timed_out), shown = self.run_child(
            "import sys; print('panos 3/24'); print('GET https://graph.mapillary.com/x?access_token=MLY|9|zz', file=sys.stderr); sys.exit(2)")
        self.assertEqual((code, timed_out), (2, False))
        self.assertEqual(lines[0], 'panos 3/24')
        self.assertIn('panos 3/24', shown)
        self.assertNotIn('MLY|9|zz', shown + ' '.join(lines))
        self.assertNotIn('graph.mapillary.com', shown)

    def test_timeout_stops_child(self):
        (code, lines, timed_out), _ = self.run_child("import time; print('start', flush=True); time.sleep(30)", timeout=1)
        self.assertTrue(timed_out)
        self.assertEqual(lines, ['start'])


class LocalOsmTests(unittest.TestCase):
    """Upstream gets ROC's own OSM buildings instead of querying Overpass."""

    def setUp(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, root, True)
        p = patch.object(store, 'ROOT', root)
        p.start()
        self.addCleanup(p.stop)
        x, y = store.project(*SPAWN)
        store.build([
            building('osm-way-11', [square(x + 5, y + 5, 20)], **{'building:levels': '4'}),
            building('osm-way-12', [square(x + 25, y + 5, 15)]),
            building('osm-relation-21', [square(x - 30, y - 30, 20), square(x - 25, y - 25, 6)]),
            building('osm-relation-31-part-0', [square(x + 40, y - 40, 8)]),
            building('osm-relation-31-part-1', [square(x + 55, y - 40, 8)]),
            building('osm-way-41-part-0', [square(x - 60, y + 30, 8)]),
            building('osm-way-99', [square(x + 900, y, 10)]),
            {'id': 'osm-way-5', 'kind': 'road', 'points': [[x - 50, y], [x + 50, y]], 'tags': {'highway': 'primary'}},
        ], {'source_date': 'fixture'})
        self.doc = ortho.local_osm()
        self.by = {(e['type'], e['id']): e for e in self.doc['elements']}

    def test_real_ids_synthetic_nodes(self):
        way = self.by[('way', 11)]
        self.assertEqual(way['tags'], {'building': 'yes', 'building:levels': '4'})
        self.assertEqual(len(way['nodes']), 5)
        self.assertEqual(way['nodes'][0], way['nodes'][-1])
        nodes = [e for e in self.doc['elements'] if e['type'] == 'node']
        self.assertTrue(all(n['id'] <= -ortho.SYNTHETIC for n in nodes))
        for nid in way['nodes']:
            n = self.by[('node', nid)]
            self.assertLess(abs(n['lat'] - SPAWN[1]), .001)
            self.assertLess(abs(n['lon'] - SPAWN[0]), .001)
        # neighbouring footprints share the vertex at the same position, as OSM nodes do
        self.assertEqual(len(set(way['nodes']) & set(self.by[('way', 12)]['nodes'])), 1)

    def test_relations_and_filters(self):
        rel = self.by[('relation', 21)]
        self.assertEqual([m['role'] for m in rel['members']], ['outer', 'inner'])
        self.assertTrue(all(('way', m['ref']) in self.by and m['ref'] < 0 for m in rel['members']))
        self.assertEqual([m['role'] for m in self.by[('relation', 31)]['members']], ['outer', 'outer'])
        self.assertNotIn(('way', 41), self.by)  # a way split into parts has no single ROC building
        self.assertNotIn(('way', 99), self.by)  # far outside the Liberty Pole box
        self.assertNotIn(('way', 5), self.by)   # roads are not buildings
        self.assertIn('ODbL', self.doc['osm3s']['copyright'])

    def test_no_snapshot(self):
        with patch.object(store, 'active', return_value=None):
            with self.assertRaises(ValueError):
                ortho.local_osm()


class FetchLauncherTests(unittest.TestCase):
    def test_launcher_replaces_overpass_and_user_agent(self):
        lab = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, lab, True)
        (lab / 'prefetch.py').write_text(
            "import json\n"
            "USER_AGENT = 'Arnis/3.1.0'\n"
            "OVERPASS_MIRRORS = ['https://overpass.invalid']\n"
            "def fetch_osm(bbox):\n    raise SystemExit('Overpass queried')\n"
            "def main(argv):\n"
            "    json.dump({'argv': argv, 'ua': USER_AGENT, 'mirrors': OVERPASS_MIRRORS,\n"
            "               'osm': fetch_osm((0, 0, 1, 1))}, open(argv[-1], 'w'))\n", encoding='utf-8')
        osm = lab / 'osm.json'
        osm.write_text(json.dumps({'elements': [{'type': 'way', 'id': 7}]}), encoding='utf-8')
        result = lab / 'result.json'
        subprocess.run([sys.executable, str(ortho.APP / 'tools' / 'orthofacade_fetch.py'), '--lab', str(lab),
                        '--osm', str(osm), '--bbox', ortho.BBOX, '--max-panos', '3', str(result)],
                       check=True, cwd=lab, timeout=60)
        got = json.loads(result.read_text(encoding='utf-8'))
        self.assertEqual(got['osm'], {'elements': [{'type': 'way', 'id': 7}]})
        self.assertEqual(got['mirrors'], [])
        self.assertNotIn('Arnis', got['ua'])
        self.assertEqual(got['argv'], ['--bbox', ortho.BBOX, '--max-panos', '3', str(result)])


if __name__ == "__main__":
    unittest.main()
