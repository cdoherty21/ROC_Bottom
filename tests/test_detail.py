import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
"""Downtown 3D detail: LiDAR height/terrain/tree measurement and Studio routes (synthetic data)."""
import base64
import json
import shutil
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

import numpy as np

import world_detail as detail
import world_store as store

BUILDING = {'id': 'osm-way-1', 'kind': 'building', 'points': [[40, 40], [80, 40], [80, 80], [40, 80], [40, 40]],
            'tags': {'building': 'yes'}, 'height_m': 6, 'height_status': 'placeholder estimate'}
ROAD = {'id': 'osm-way-2', 'kind': 'road', 'points': [[0, 10], [250, 10]], 'tags': {'highway': 'residential'}}


def write_las(path, local_xy, z, cls, multi):
    import laspy
    from pyproj import Transformer
    _, origin = store.projection()
    to3857 = Transformer.from_crs(store.CRS, 3857, always_xy=True)
    x, y = to3857.transform(local_xy[:, 0] + origin[0], local_xy[:, 1] + origin[1])
    header = laspy.LasHeader(point_format=1, version='1.2')
    header.scales = [0.01, 0.01, 0.01]
    header.offsets = [float(np.min(x)), float(np.min(y)), 0.0]
    las = laspy.LasData(header)
    las.x, las.y, las.z = x, y, z
    las.classification = cls
    las.number_of_returns = np.where(multi, 3, 1)
    las.return_number = np.ones(len(z), dtype=np.uint8)
    las.write(path)


class DetailTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root)
        p.start()
        self.addCleanup(p.stop)
        store.build([ROAD, BUILDING], {'source_date': 'fixture'})

    def lidar(self):
        rng = np.random.default_rng(3)
        ground = rng.uniform(0, 256, (20000, 2))
        roof = rng.uniform(42, 78, (3000, 2))
        tree = rng.uniform(150, 160, (400, 2))
        xy = np.vstack([ground, roof, tree])
        z = np.concatenate([150 + ground[:, 0] * 0.02, np.full(len(roof), 172.0), np.full(len(tree), 162.0)])
        cls = np.concatenate([np.full(len(ground), 2), np.ones(len(roof)), np.ones(len(tree))]).astype(np.uint8)
        multi = np.concatenate([np.zeros(len(ground)), np.zeros(len(roof)), np.ones(len(tree))]).astype(bool)
        f = self.root / 'tile.las'
        write_las(f, xy, z, cls, multi)
        return f

    def test_heights_terrain_and_trees(self):
        stats = detail.process('downtown', [self.lidar()], ['256:0:0'], lambda *a: None)
        self.assertEqual(stats['measured'], 1)
        data = json.loads(detail.read_chunk('256:0:0'))
        h, base, src = data['heights']['osm-way-1']
        self.assertEqual(src, 'lidar')
        ground_under = 150 + 60 * 0.02  # sloped synthetic ground at the footprint
        self.assertAlmostEqual(h, 172 - ground_under, delta=1.5)
        self.assertAlmostEqual(base + detail.ELEV_REF, ground_under, delta=1.0)
        cm = np.frombuffer(base64.b64decode(data['terrain_cm']), dtype='<i2').reshape(data['n'], data['n'])
        self.assertAlmostEqual(cm[0, 100] / 100 + detail.ELEV_REF, 150 + 200 * 0.02, delta=0.3)  # x = 200 m
        self.assertTrue(data['trees'])
        self.assertTrue(all(148 <= t[0] <= 162 and 148 <= t[1] <= 162 for t in data['trees']))
        self.assertTrue(all(abs(t[2] - (162 - 150 - t[0] * 0.02)) < 1.5 for t in data['trees']))

    def test_flat_roofs_without_multiple_echoes_are_not_trees(self):
        rng = np.random.default_rng(5)
        ground = rng.uniform(0, 256, (20000, 2)); slab = rng.uniform(150, 200, (2500, 2))  # unmapped building
        xy = np.vstack([ground, slab]); z = np.concatenate([np.full(len(ground), 150.0), np.full(len(slab), 160.0)])
        cls = np.concatenate([np.full(len(ground), 2), np.ones(len(slab))]).astype(np.uint8)
        f = self.root / 'slab.las'; write_las(f, xy, z, cls, np.zeros(len(z), bool))
        detail.process('downtown', [f], ['256:0:0'], lambda *a: None)
        self.assertEqual(json.loads(detail.read_chunk('256:0:0'))['trees'], [])

    def test_area_chunks_cover_downtown(self):
        chunks = detail.area_chunks()
        self.assertIn(store.chunk_id(*store.project(*detail.SPAWN)), chunks)
        self.assertGreater(len(chunks), 50)

    def test_studio_routes(self):
        import studio
        detail.process('downtown', [self.lidar()], ['256:0:0'], lambda *a: None)
        (self.root / 'detail' / 'ortho').mkdir(parents=True, exist_ok=True)
        (self.root / 'detail' / 'ortho' / '256_0_0.jpg').write_bytes(b'\xff\xd8fake-jpeg')
        server = ThreadingHTTPServer(('127.0.0.1', 0), studio.Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        try:
            with urlopen(base + '/api/detail/chunk?id=256%3A0%3A0') as r:
                self.assertIn('osm-way-1', json.load(r)['heights'])
            with urlopen(base + '/api/detail/ortho?id=256%3A0%3A0') as r:
                self.assertEqual(r.headers['Content-Type'], 'image/jpeg')
            for bad in ('/api/detail/chunk?id=../../x', '/api/detail/ortho?id=256:9:9'):
                with self.assertRaises(HTTPError) as e:
                    urlopen(base + bad.replace(':', '%3A') if '..' not in bad else base + bad)
                self.assertIn(e.exception.code, (400, 404))
            for page, marker in (('/play3d', b'play3d.js'), ('/play3d.js', b'three.module.min.js'), ('/vendor/three.module.min.js', b'WebGLRenderer')):
                with urlopen(base + page) as r:
                    self.assertIn(marker, r.read())
            with urlopen(base + '/api/snapshot') as r:
                d = json.load(r)
            self.assertEqual(len(d['spawn3d']), 2)
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    unittest.main()
