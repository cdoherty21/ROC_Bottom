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
    def test_exact_and_reverse(self):
        self.assertIs(ortho.endpoint_match((0,0),(10,0),[0,0,10,0]),False)
        self.assertIs(ortho.endpoint_match((10,0),(0,0),[0,0,10,0]),True)
        self.assertIsNone(ortho.endpoint_match((0,0),(5,0),[0,0,10,0]))
        self.assertIsNone(ortho.endpoint_match((0,2),(10,2),[0,0,10,0]))

    def test_gate(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.01,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertTrue(ortho.eligible(w))
        for changes in (dict(tier="C"),dict(unknown_share=.5),dict(n_pieces=2),
                        dict(confidence=float("nan")),dict(extent=dict(s_l=2,s_r=10)),
                        dict(views=[])):
            self.assertFalse(ortho.eligible(dict(w,**changes)))

    def test_redaction(self):
        result = ortho.sanitize("MLY|123|abc https://example.test/?token=secret", "MLY|123|abc")
        self.assertNotIn("MLY",result)
        self.assertNotIn("secret",result)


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
