import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
"""One world, two renderers: the shared-world catalog, search, browser builds and the Unreal side.

Runs on a small synthetic downtown around the Liberty Pole spawn (no downloads, no real data)."""
import copy
import json
import math
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from shapely.geometry import Point, Polygon

import browser_build
import world_export
import world_shared as shared
import world_store as store

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'tools'))
import roc_shared_world  # noqa: E402

APP = Path(__file__).resolve().parent.parent
FIXTURE = Path(__file__).resolve().parent / 'shared_search_fixture.json'

# Synthetic downtown in game metres near the real spawn (-692.5, 499.5): East Main Street, Franklin Street,
# Sibley (with the real OSM id and address tags, so the real catalog attaches) and the D&C wall for the mural.
MAIN = {'id': 'osm-way-900001', 'kind': 'road', 'name': 'East Main Street', 'points': [[-860, 506], [-756, 510], [-699, 525], [-640, 541]],
        'tags': {'highway': 'secondary', 'name': 'East Main Street', 'lanes': '4'}}
FRANKLIN = {'id': 'osm-way-900002', 'kind': 'road', 'name': 'Franklin Street', 'points': [[-665, 534], [-703, 590], [-720, 640]],
            'tags': {'highway': 'tertiary', 'name': 'Franklin Street', 'lanes': '2'}}
SIBLEY = {'id': 'osm-way-108356292', 'kind': 'building', 'points': [[-850, 520], [-712, 528], [-716, 640], [-850, 640], [-850, 520]],
          'tags': {'building': 'yes', 'name': 'Sibley Square', 'addr:housenumber': '250', 'addr:street': 'Main Street East'}, 'height_m': 20}
DANDC = {'id': 'osm-way-530960616', 'kind': 'building', 'points': [[-810, 440], [-760, 440], [-760, 494], [-810, 494], [-810, 440]],
         'tags': {'building': 'yes', 'addr:housenumber': '245', 'addr:street': 'East Main Street'}, 'height_m': 30}


def world(root):
    with patch.object(store, 'ROOT', root):
        store.build([MAIN, FRANKLIN, SIBLEY, DANDC], {'source_date': 'fixture'})
        return store.active()


class CatalogTests(unittest.TestCase):
    def test_committed_catalog_is_valid(self):
        cat = shared.load_catalog()
        self.assertEqual(shared.validate(cat), [])
        ids = [p['id'] for p in cat['props']]
        self.assertEqual(len(ids), len(set(ids)))
        # Every placed parody object has an asset with both a browser recipe and an Unreal entry.
        for p in cat['props']:
            a = cat['assets'][p['asset']]
            self.assertIn('browser', a, p['asset'])
            self.assertIn('unreal', a, p['asset'])
        # Required ROC Bottom details are all there; some are interactive.
        assets = {p['asset'] for p in cat['props']}
        for need in ('roc.prop.cart.whitehot', 'roc.prop.sign.snow_emergency', 'roc.prop.mural.flower_city', 'roc.prop.pothole',
                     'roc.prop.sign.historic_marker', 'roc.prop.ringo', 'roc.prop.flyer_kiosk', 'roc.prop.sign.street_parody', 'roc.prop.storefront_sign'):
            self.assertIn(need, assets)
        self.assertGreaterEqual(sum(1 for p in cat['props'] if p.get('interact')), 8)

    def test_guesses_are_labelled(self):
        cat = shared.load_catalog()
        sibley = cat['buildings']['osm-way-108356292']
        self.assertTrue(any(v.startswith('guess') for v in sibley['evidence'].values()))
        # Every catalog building says what its facade is based on, side by side.
        for fid, b in cat['buildings'].items():
            self.assertTrue(b.get('evidence'), fid)

    def test_validation_catches_mistakes(self):
        cat = copy.deepcopy(shared.load_catalog())
        cat['props'].append(dict(cat['props'][0]))                      # duplicate id
        cat['props'].append({'id': 'lp.bad', 'asset': 'roc.nope', 'x': 0, 'y': 0, 'snap': 'walk'})  # unknown asset
        cat['props'].append({'id': 'lp.wall', 'asset': 'roc.prop.hydrant', 'x': 0, 'y': 0, 'snap': 'wall'})  # wall needs a building
        cat['props'].append({'id': 'lp.snap', 'asset': 'roc.prop.hydrant', 'x': 0, 'y': 0, 'snap': 'float'})
        problems = ' '.join(shared.validate(cat))
        for word in ('duplicate', 'roc.nope', 'lp.wall', 'lp.snap'):
            self.assertIn(word, problems)


class SearchTests(unittest.TestCase):
    def test_words_and_addresses(self):
        self.assertEqual(shared.words("250 E. Main St"), ['250', 'east', 'main', 'street'])
        self.assertEqual(shared.address_of({'addr:housenumber': '250', 'addr:street': 'Main Street East'}), '250 East Main Street')
        self.assertIsNone(shared.address_of({'addr:street': 'Franklin Street'}))

    def test_fixture_cases(self):
        fx = json.loads(FIXTURE.read_text())
        for case in fx['cases']:
            got = [r['id'] for r in shared.search(fx['doc'], case['q'])]
            self.assertEqual(got, case['ids'], case['q'])

    def test_browser_search_matches_python(self):
        node = shutil.which('node')
        if not node:
            self.skipTest('node not installed')
        r = subprocess.run([node, 'tests/test_shared_search.mjs'], cwd=APP, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        tables = json.loads(r.stdout.strip().splitlines()[-1])
        self.assertEqual(tables['abbreviations'], shared.ABBREVIATIONS)
        self.assertEqual({k: tuple(v) for k, v in tables['synonyms'].items()}, shared.SYNONYMS)


class ResolveTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root)
        p.start()
        self.addCleanup(p.stop)
        shared._CACHE.update(key=None, doc=None)
        self.sid = world(self.root)

    def test_resolve_places_everything_with_stable_ids(self):
        doc = shared.resolve()
        self.assertEqual(doc['schema'], shared.SCHEMA)
        b = doc['buildings']['osm-way-108356292']
        self.assertEqual(b['address'], '250 East Main Street')
        self.assertTrue(b['landmarks'] and b['landmarks'][0]['id'] == 'lp.sibley-clock-tower')
        polys = [Polygon(SIBLEY['points']), Polygon(DANDC['points'])]
        for p in doc['props']:
            if p.get('snap') in ('walk', 'road'):
                self.assertFalse(any(poly.contains(Point(p['x'], p['y'])) for poly in polys), p['id'])
            if p.get('snap') == 'wall':
                self.assertIn(p['building'], doc['buildings'])
                self.assertEqual(p['placement'], 'on wall', p['id'])
        mural = next(p for p in doc['props'] if p['id'] == 'lp.mural-flower-city')
        # 12 cm proud of the wall, on the outside, reading along it.
        self.assertAlmostEqual(Polygon(DANDC['points']).exterior.distance(Point(mural['x'], mural['y'])), 0.12, delta=0.02)
        self.assertFalse(Polygon(DANDC['points']).contains(Point(mural['x'], mural['y'])))
        # Same input, same document and hash; ids never depend on order.
        again = shared.resolve()
        self.assertEqual(doc['hash'], again['hash'])
        self.assertEqual([p['id'] for p in doc['props']], [p['id'] for p in again['props']])
        # Search by address and by plain words.
        self.assertEqual(shared.search(doc, '250 E Main St')[0]['id'], 'osm-way-108356292')
        for q in ('hydrant', 'white hot', 'ringo', 'pothole', 'mural', 'clock'):
            self.assertTrue(shared.search(doc, q), q)

    def test_one_crown_found_twice_is_one_tree(self):
        """LiDAR found one crown twice 0.6 m apart near Fairport; the duplicate id broke every browser build."""
        import browser_build
        cid = shared.resolve()['area']['chunks'][0]
        size, i, j = map(int, cid.split(':'))
        x, y = i * size + 100.0, j * size + 100.0
        trees = {'trees': [[x, y, 16.7, 5.5], [x + .3, y + .5, 17.6, 5.4], [x + 9, y, 8, 3]]}
        shared._CACHE.update(key=None, doc=None)
        with patch.object(shared.detail, 'manifest', return_value={'chunks': [cid]}), \
                patch.object(shared.detail, 'read_chunk', side_effect=lambda c: json.dumps(trees) if c == cid else None):
            doc = shared.resolve()
        near = [t for t in doc['trees'] if abs(t['x'] - x) < 20 and abs(t['y'] - y) < 20]
        self.assertEqual(len(near), 2)
        self.assertEqual(len({t['id'] for t in doc['trees']}), len(doc['trees']))
        twice = next(t for t in near if t['id'] == shared._stable_id('tree', x, y))
        self.assertEqual((twice['height_m'], twice['x'], twice['y']), (17.6, round(x + .3, 2), round(y + .5, 2)))
        self.assertNotIn('duplicate object ids', ' '.join(browser_build.validate(doc)))

    def test_renderer_copies(self):
        doc = shared.resolve()
        b = shared.for_browser(doc)
        u = shared.for_unreal(doc)
        self.assertTrue(all('unreal' not in a for a in b['assets'].values()))
        self.assertTrue(all('browser' not in a for a in u['assets'].values()))
        self.assertNotIn('search', u)
        self.assertEqual(b['hash'], u['hash'])
        self.assertEqual([p['id'] for p in b['props']], [p['id'] for p in u['props']])


class BrowserBuildTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root)
        p.start()
        self.addCleanup(p.stop)
        shared._CACHE.update(key=None, doc=None)
        world(self.root)
        self.catalog = self.root / 'catalog.json'
        shutil.copyfile(shared.catalog_path(), self.catalog)
        p = patch.object(shared, 'catalog_path', lambda area=shared.DEFAULT_AREA: self.catalog)
        p.start()
        self.addCleanup(p.stop)

    def edit(self, fn):
        cat = json.loads(self.catalog.read_text())
        fn(cat)
        self.catalog.write_text(json.dumps(cat))

    def test_build_latest_and_failure_keeps_previous(self):
        first = browser_build.build()
        self.assertEqual(browser_build.latest()['id'], first['id'])
        self.assertEqual(first['label'], f'{browser_build.VERSION}.1')
        doc = json.loads(browser_build.world_file(first['id']).read_text())
        self.assertEqual(doc['build']['id'], first['id'])
        self.assertEqual(browser_build.validate(doc), [])
        with patch.object(shared, 'resolve', side_effect=RuntimeError('catalog broken')):
            with self.assertRaises(RuntimeError):
                browser_build.build()
        self.assertEqual(browser_build.latest()['id'], first['id'])          # still playable
        self.assertIn('catalog broken', browser_build.failed()['error'])
        self.assertFalse(list(browser_build.root().glob('.tmp-*')))         # staging cleaned up
        second = browser_build.build()
        self.assertGreater(second['number'], first['number'])               # the failed attempt keeps its own number
        self.assertIsNone(browser_build.failed())                             # old failure is history
        self.assertIsNone(browser_build.get('../etc'))

    def test_ensure_rebuilds_only_when_the_world_changed(self):
        first = browser_build.ensure()
        self.assertEqual(browser_build.ensure()['id'], first['id'])
        self.edit(lambda c: c['props'][0].update(x=c['props'][0]['x'] + 3))
        newer = browser_build.ensure()
        self.assertNotEqual(newer['id'], first['id'])
        self.assertNotEqual(newer['world_hash'], first['world_hash'])

    def test_prune_keeps_latest(self):
        for _ in range(browser_build.KEEP + 2):
            browser_build.build()
        kept = browser_build.builds()
        self.assertEqual(len(kept), browser_build.KEEP)
        self.assertEqual(kept[0]['id'], browser_build.latest()['id'])

    def test_shared_change_reaches_both_outputs_without_touching_unreal(self):
        """A catalog correction lands in the next browser build and the next Unreal export input;
        earlier Unreal builds and the project Content folder are left as they were."""
        project = self.root / 'UnrealProject'
        old_build = project / 'Content' / 'ROCGenerated' / 'Build_old'
        old_build.mkdir(parents=True)
        (old_build / 'LibertyPole.umap').write_bytes(b'existing level')
        mine = project / 'Content' / 'MyAssets' / 'Hero.uasset'
        mine.parent.mkdir(parents=True)
        mine.write_bytes(b'owner asset')
        before = {p: p.read_bytes() for p in project.rglob('*') if p.is_file()}

        def change(cat):
            cat['buildings']['osm-way-530960616']['height_m'] = 41.5
            hyd = next(p for p in cat['props'] if p['asset'] == 'roc.prop.hydrant')
            hyd['x'] += 2.0
        self.edit(change)
        shared._CACHE.update(key=None, doc=None)

        rec = browser_build.build()
        browser = json.loads(browser_build.world_file(rec['id']).read_text())
        self.assertEqual(browser['buildings']['osm-way-530960616']['height_m'], 41.5)

        pkg = world_export.collect('downtown')
        doc = world_export.attach_shared_world(pkg)
        self.assertIsNotNone(doc, pkg.get('shared_world_error'))
        self.assertEqual(doc['hash'], browser['hash'])
        self.assertEqual(pkg['solids']['osm-way-530960616']['height'], 41.5)
        ue = self.root / 'exports' / 'ue5'
        ue.mkdir(parents=True)
        world_export.write_shared_world(doc, ue)
        unreal = json.loads((ue / 'shared_world.json').read_text())
        self.assertTrue((ue / 'roc_shared_world.py').is_file())
        hyd_b = {p['id']: (p['x'], p['y']) for p in browser['props'] if p['asset'] == 'roc.prop.hydrant'}
        hyd_u = {p['id']: (p['x'], p['y']) for p in unreal['props'] if p['asset'] == 'roc.prop.hydrant'}
        self.assertEqual(hyd_b, hyd_u)
        self.assertTrue(all('mesh' in a['unreal'] for a in unreal['assets'].values() if 'unreal' in a))
        after = {p: p.read_bytes() for p in project.rglob('*') if p.is_file()}
        self.assertEqual(before, after)


class UnrealPlanTests(unittest.TestCase):
    DOC = {'assets': {
        'a.box': {'unreal': {'mesh': None, 'parts': [{'shape': 'cube', 'size': [2, 0.2, 1], 'offset': [0, 0, 0.5], 'color': '#ff0000'}]}},
        'a.lamp': {'unreal': {'mesh': None, 'library': 'streetlight', 'parts': []}},
        'a.mesh': {'unreal': {'mesh': '/Game/ROC/Hero/SM_Thing', 'parts': []}}},
        'props': [{'id': 'p.wall', 'asset': 'a.box', 'x': 10, 'y': 20, 'z': 1, 'heading': math.pi / 2, 'snap': 'wall'},
                  {'id': 'p.lamp', 'asset': 'a.lamp', 'x': 0, 'y': 0, 'z': 0},
                  {'id': 'p.mesh', 'asset': 'a.mesh', 'x': -5, 'y': 3, 'z': 2, 'heading': 0}],
        'buildings': {'b1': {'landmarks': [{'id': 'lm.top', 'asset': 'a.box', 'x': 1, 'y': 2, 'z': 0, 'roof_z': 30, 'heading': 0}]}}}

    def test_plan_units_axes_and_skips(self):
        plan = {p['id']: p for p in roc_shared_world.plan(self.DOC)}
        self.assertNotIn('p.lamp', plan)                          # placed by roc_streetscape instead
        self.assertEqual(plan['p.mesh']['mesh'], '/Game/ROC/Hero/SM_Thing')
        self.assertEqual(plan['p.mesh']['location_cm'], [-500.0, -300.0, 200.0])   # Y = -north, cm
        wall = plan['p.wall']
        self.assertEqual(wall['yaw_deg'], -90.0)
        # heading pi/2: reading direction north, front faces east (+x); the part sits flush, in front of the wall.
        x_cm, y_cm, z_cm = wall['parts'][0]['location_cm']
        self.assertAlmostEqual(x_cm, 1010.0, delta=0.2)
        self.assertAlmostEqual(y_cm, -2000.0, delta=0.2)
        self.assertAlmostEqual(z_cm, 150.0, delta=0.2)
        self.assertEqual(plan['lm.top']['location_cm'][2], 3000.0)   # landmarks sit on the roof tier


if __name__ == '__main__':
    unittest.main()
