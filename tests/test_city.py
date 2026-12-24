"""City registry on a small world written straight into a snapshot database: no GIS packages, no network."""
import json
import sqlite3
import tempfile
import unittest
import zlib
from contextlib import closing
from pathlib import Path
from unittest import mock

import city_classify as classify
import city_registry as registry
import world_store as store

SNAP = 'a' * 32


def rect(x, y, w, d):
    return [[x, y], [x + w, y], [x + w, y + d], [x, y + d], [x, y]]


def house(ident, ring, tags=None, height=8, status='OSM reported; not independently verified', **extra):
    return {'id': ident, 'asset_key': ident, 'kind': 'building', 'points': ring, 'geometry': {'type': 'Polygon', 'coordinates': [ring]},
            'tags': {'building': 'yes', **(tags or {})}, 'name': None, 'height_m': height, 'height_status': status, **extra}


def road(ident, points, **tags):
    return {'id': ident, 'kind': 'road', 'points': points, 'tags': {'highway': 'residential', **tags}, 'name': tags.get('name')}


class CityTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        patch = mock.patch.object(store, 'ROOT', Path(self.tmp.name))
        patch.start()
        self.addCleanup(patch.stop)

    def world(self, features):
        folder = store.ROOT / 'snapshots' / SNAP
        folder.mkdir(parents=True, exist_ok=True)
        (folder / 'world.sqlite').unlink(missing_ok=True)
        with closing(sqlite3.connect(folder / 'world.sqlite')) as db:
            db.execute('CREATE TABLE features(id TEXT PRIMARY KEY, payload BLOB, hash TEXT, kind TEXT)')
            db.executemany('INSERT INTO features VALUES (?,?,?,?)', [(f['id'], zlib.compress(store.encode(f)), '', f['kind']) for f in features])
            db.commit()
        (store.ROOT / 'active.json').write_text(json.dumps({'id': SNAP}))
        return registry.build()

    def test_python_and_browser_rules_agree(self):
        cases = json.loads((Path(__file__).parent / 'city_cases.json').read_text(encoding='utf-8'))['cases']
        for case in cases:
            self.assertEqual(classify.classify(**case['in'])['family'], case['family'], case['in'])

    def test_projection_matches_the_game_spawn(self):
        x, y = registry.utm(-77.6047, 43.1573)
        self.assertAlmostEqual(x, -692.5, delta=.1)
        self.assertAlmostEqual(y, 499.5, delta=.1)

    def test_status_follows_evidence(self):
        self.world([house('osm-way-1', rect(0, 0, 10, 12), {'building': 'church'}),
                    house('osm-way-2', rect(50, 0, 10, 12), {'building': 'church'}, 6, 'placeholder estimate'),
                    house('osm-way-108356292', rect(100, 0, 40, 40)),
                    house('osm-way-4', rect(200, 0, 10, 12), height=400),
                    house('osm-way-5', [[300, 0], [310, 10], [310, 0], [300, 10], [300, 0]])])
        status = {i: registry.building(i)['status'] for i in ('osm-way-1', 'osm-way-2', 'osm-way-108356292', 'osm-way-4', 'osm-way-5')}
        self.assertEqual(list(status.values()), ['procedural', 'basic', 'matched', 'error', 'error'])
        self.assertEqual(registry.building('osm-way-1')['reference_confidence'], 0)
        self.assertLess(registry.building('osm-way-108356292')['reference_confidence'], 1)
        self.assertEqual(registry.summary()['statuses']['reviewed'], 0)

    def test_measured_heights_win(self):
        (store.ROOT / 'detail' / 'chunks').mkdir(parents=True)
        (store.ROOT / 'detail' / 'chunks' / 'c.json').write_text(json.dumps({'heights': {'osm-way-1': [17.5, 2, 'lidar']}}))
        (store.ROOT / 'detail' / 'massing.json').write_text(json.dumps({'buildings': {'osm-way-2': {'base': 3, 'tiers': [{'top': 9}, {'top': 33}]}}}))
        self.world([house('osm-way-1', rect(0, 0, 10, 12)), house('osm-way-2', rect(50, 0, 10, 12))])
        self.assertEqual([(r['height'], r['height_source']) for r in map(registry.building, ('osm-way-1', 'osm-way-2'))], [(17.5, 'lidar'), (30, 'lidar')])

    def test_neighbour_checks(self):
        meta = self.world([house('osm-way-1', rect(0, 0, 20, 20)), house('osm-way-2', rect(12, 5, 20, 10)), house('osm-way-3', rect(20, 0, 10, 4)),
                           house('osm-way-4', rect(100, 0, 20, 20)), house('osm-way-5', rect(200, 0, 9, 9)), house('osm-way-6', rect(200, 0, 9, 9)),
                           house('osm-way-7', rect(300, 0, 20, 20), {'building': 'roof'}),
                           road('osm-way-20', [[90, 10], [130, 10]], name='Test Street'), road('osm-way-21', [[290, 10], [330, 10]]),
                           road('osm-way-22', [[90, 9], [130, 9]], tunnel='yes'), road('osm-way-23', [[130, 11.5], [130, 60]]), road('osm-way-24', [[130, 60], [180, 60]])])
        problems = {i: registry.building(f'osm-way-{i}')['problems'] for i in range(1, 8)}
        self.assertIn('overlaps osm-way-1', problems[2])
        self.assertEqual((problems[1], problems[3], problems[7]), ('', '', ''))  # a shared wall and a canopy over a street are fine
        self.assertIn('stands on Test Street', problems[4])
        self.assertIn('same outline', problems[6])
        self.assertEqual([g['gap_m'] for g in meta['road_gaps'] if g['road'] == 'osm-way-23'], [1.5])
        self.assertEqual(meta['intersections'], 1)

    def test_reviews_survive_a_rebuild_and_never_hide_errors(self):
        features = [house('osm-way-1', rect(0, 0, 10, 12)), house('osm-way-2', rect(50, 0, 10, 12), height=900)]
        self.world(features)
        self.assertEqual(registry.act('osm-way-1', 'approve')['status'], 'reviewed')
        with self.assertRaises(ValueError):
            registry.act('osm-way-2', 'approve')
        self.world(features)
        self.assertEqual(registry.building('osm-way-1')['status'], 'reviewed')
        self.assertEqual(registry.summary()['matched_facades'], 0)  # approval is not photo evidence
        self.assertEqual(registry.act('osm-way-1', 'regenerate')['status'], 'procedural')
        registry.act('osm-way-1', 'approve')
        self.world([house('osm-way-1', rect(0, 0, 10, 12), height=900)])
        self.assertEqual(registry.building('osm-way-1')['status'], 'error')
        registry.act('osm-way-1', 'regenerate', 'wrong height')
        self.assertEqual([(q['asset'], q['reason']) for q in registry.queue_items()], [('osm-way-1', 'wrong height')])
        with self.assertRaises(ValueError):
            registry.act('osm-way-1', 'explode')

    def test_window_and_districts(self):
        self.world([house('osm-way-1', rect(-700, 480, 10, 12)), house('osm-way-2', rect(9000, 0, 10, 12))])
        self.assertEqual([b[0] for b in registry.window(-800, 400, -600, 600)], ['osm-way-1'])
        core = next(d for d in registry.summary()['districts'] if d['id'] == 'downtown-core')
        self.assertEqual((core['buildings'], core['percent']), (1, 45.0))

    def test_no_world_and_no_registry(self):
        self.assertFalse(registry.summary()['ready'])
        self.assertIsNone(registry.building('osm-way-1'))
        with self.assertRaises(ValueError):
            registry.build()

    def test_project_files(self):
        here = Path(registry.HERE)
        marks = json.loads((here / 'LANDMARK_REGISTRY.json').read_text(encoding='utf-8'))['landmarks']
        zones = {d['id'] for d in registry.districts()}
        self.assertEqual(len({m['id'] for m in marks}), len(marks))
        self.assertTrue(all(m['district'] in zones and not m['owner_reviewed'] for m in marks))
        self.assertTrue(all(classify.FAMILIES[r['family']] for r in classify.RULES))
        self.assertIn('osm-way-108356312', registry.matched_ids())


if __name__ == '__main__':
    unittest.main()
