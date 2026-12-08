import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import world_furniture as wf  # noqa: E402
import world_store  # noqa: E402


def point(fid, x, y, **tags):
    return {'id': fid, 'kind': 'infrastructure', 'points': [[x, y]], 'tags': tags}


class PlacementTests(unittest.TestCase):
    def test_evidence_rules(self):
        features = [point('t1', 10, 10, natural='tree'), point('t2', 120, 120, natural='tree'),
                    point('b1', 50, 50, amenity='bench'), point('f1', 80, 20, man_made='flagpole')]
        mapillary = [{'k': 'lamp', 'x': 30, 'y': 30, 'id': 'm1', 'dir': 90}, {'k': 'bench', 'x': 51, 'y': 50.5, 'id': 'm2'}]
        lidar = [[11.5, 10.5, 12, 4, 9],    # crown next to a mapped tree: snaps to it
                 [30.5, 30.4, 8, 2, 6],     # a street light Mapillary saw: not a tree
                 [80.5, 21, 9, 2, 7],       # the mapped flagpole: not a tree
                 [60, 60, 4.5, 2, 6],       # too short to trust alone
                 [200, 200, 14, 4, 2],      # one or two cells wide: pole or sign
                 [150, 40, 15, 5, 12]]      # a wide, tall crown on its own: kept
        trees, furniture, stats = wf.place(lidar, features, mapillary, (0, 0, 256, 256))
        where = {(t[0], t[1]): t[4] for t in trees}
        self.assertEqual(where.get((10, 10)), 'osm+lidar')
        self.assertEqual(where.get((150, 40)), 'lidar')
        self.assertEqual(where.get((120, 120)), 'osm')  # mapped tree LiDAR missed is added
        self.assertEqual(len(trees), 3)
        self.assertEqual((stats['pole'], stats['short'], stats['narrow']), (2, 1, 1))
        kinds = sorted((f['k'], f['src']) for f in furniture)
        # The OSM bench and the Mapillary bench are the same object: Mapillary's position wins.
        self.assertEqual(kinds, [('bench', 'mapillary'), ('flagpole', 'osm'), ('lamp', 'mapillary')])

    def test_mapillary_fetch_caches_projected_points(self):
        reply = {'data': [{'id': '1', 'object_value': 'object--street-light', 'geometry': {'coordinates': [-77.61, 43.156]}, 'aligned_direction': 45},
                          {'id': '2', 'object_value': 'object--traffic-light--general-upright', 'geometry': {'coordinates': [-77.611, 43.157]}},
                          {'id': '3', 'object_value': 'object--banner', 'geometry': {'coordinates': [-77.612, 43.157]}}]}
        with tempfile.TemporaryDirectory() as folder, patch.object(world_store, 'ROOT', Path(folder)), \
                patch('tools.asset_sources.mapillary_token', return_value='token'), \
                patch('tools.asset_sources.request_json', return_value=reply) as req:
            n = wf.fetch_mapillary([-77.612, 43.155, -77.608, 43.158])
            self.assertEqual(n, 2)  # banners are ignored; repeated ids across tiles count once
            self.assertTrue(all(c.args[0] == 'https://graph.mapillary.com/map_features' for c in req.call_args_list))
            items = wf.load_mapillary()
            self.assertEqual(sorted(i['k'] for i in items), ['lamp', 'signal'])
            self.assertTrue(all(isinstance(i['x'], float) for i in items))
            self.assertIn('Mapillary', json.loads(wf.cache_path().read_text())['source'])

    def test_fetch_needs_token(self):
        with patch('tools.asset_sources.mapillary_token', return_value=''):
            with self.assertRaises(ValueError):
                wf.fetch_mapillary([-77.61, 43.15, -77.60, 43.16])


if __name__ == '__main__':
    unittest.main()
