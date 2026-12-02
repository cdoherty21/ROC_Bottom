"""Blender/QGIS/UE5 export package (synthetic world; real tools only when installed)."""
import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')
import json
import shutil
import struct
import tempfile
import unittest
import zlib
from pathlib import Path
from unittest.mock import patch

import numpy as np

import devtools
import world_detail as detail
import world_export as exporter
import world_store as store
from test_detail import BUILDING, ROAD, write_las

TALL = {'id': 'osm-way-9', 'kind': 'building', 'points': [[240, 100], [270, 100], [270, 130], [240, 130], [240, 100]],
        'tags': {'building': 'office'}, 'height_m': 30, 'height_status': 'OSM reported'}  # crosses into chunk 256:1:0


class ExportTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root); p.start(); self.addCleanup(p.stop)
        store.build([ROAD, BUILDING, TALL], {'source_date': 'fixture'})
        rng = np.random.default_rng(1)
        ground = rng.uniform(0, 512, (30000, 2)); roof = rng.uniform(42, 78, (3000, 2))
        xy = np.vstack([ground, roof]); z = np.concatenate([150 + ground[:, 0] * 0.01, np.full(len(roof), 170.0)])
        cls = np.concatenate([np.full(len(ground), 2), np.ones(len(roof))]).astype(np.uint8)
        las = self.root / 't.las'; write_las(las, xy, z, cls, np.zeros(len(z), bool))
        detail.process('downtown', [las], ['256:0:0', '256:1:0'], lambda *a: None)
        (self.root / 'detail' / 'ortho').mkdir(parents=True)
        (self.root / 'detail' / 'ortho' / '256_0_0.jpg').write_bytes(b'\xff\xd8fake')
        downloader_manifest = {'chunks': ['256:0:0', '256:1:0'], 'stats': {}, 'lidar': {'year': 2018}}
        (self.root / 'detail' / 'detail.json').write_text(json.dumps(downloader_manifest))
        p2 = patch.object(detail, 'area_chunks', return_value=['256:0:0', '256:1:0']); p2.start(); self.addCleanup(p2.stop)

    def test_package_contents_without_tools(self):
        with patch.object(devtools, 'detect', return_value={'blender': None, 'qgis': None}):
            m = exporter.export('downtown', lock=False)
        out = exporter.export_root('downtown')
        self.assertEqual(m['counts']['buildings'], 2)
        self.assertEqual(m['counts']['lidar_buildings'], 1)
        self.assertEqual(m['tools']['qgis']['status'], 'skipped')
        self.assertEqual(m['tools']['blender']['status'], 'skipped')
        from pyogrio import list_layers, read_info
        layers = dict(list_layers(out / 'gis' / 'world.gpkg'))
        self.assertIn('buildings', layers); self.assertIn('roads', layers); self.assertIn('chunks', layers)
        self.assertEqual(read_info(out / 'gis' / 'world.gpkg', layer='buildings')['features'], 2)
        self.assertIn('32618', read_info(out / 'gis' / 'world.gpkg', layer='buildings')['crs'])
        head = (out / 'terrain' / 'dem.asc').read_text().splitlines()[:5]
        self.assertTrue(head[0].startswith('ncols 257') and head[4] == 'cellsize 2.0')
        png = (out / 'terrain' / 'heightmap_r16.png').read_bytes()
        w, h, depth, color = struct.unpack('>IIBB', png[16:26])
        self.assertEqual((w, h, depth, color), (505, 505, 16, 0))  # UE-recommended size, 16-bit grayscale
        land = m['terrain']['landscape']
        span_cm = (m['terrain']['max_m'] - m['terrain']['min_m']) * 100
        self.assertAlmostEqual(land['scale_cm'][2] * 65535 / 128, span_cm, delta=1)
        self.assertTrue((out / 'textures' / 'T_ROC_Facade_brick.png').is_file())
        jgw = (out / 'textures' / 'ortho' / 'T_ROC_Ortho_256_0_0.jgw').read_text().split()
        self.assertEqual(float(jgw[0]), 0.25)
        self.assertTrue((out / 'ue5' / 'roc_import_ue5.py').is_file())
        self.assertIn('do not ship', m['provenance']['aerial_photos'])

    def test_blender_input_splits_walls_and_clips_roofs_per_chunk(self):
        pkg = exporter.collect('downtown')
        data = exporter.blender_input(pkg, [], self.root, self.root / 'input.json')
        by = {c['id']: {b['id']: b for b in c['buildings']} for c in data['chunks']}
        tall0, tall1 = by['256:0:0']['osm-way-9'], by['256:1:0']['osm-way-9']
        # 16 m of the 30 m roof lies in chunk 0 (x 240-256), 14 m in chunk 1; local coordinates.
        xs0 = [p[0] for p in tall0['roofs'][0][0]]; xs1 = [p[0] for p in tall1['roofs'][0][0]]
        self.assertAlmostEqual(max(xs0), 256, delta=0.01); self.assertAlmostEqual(min(xs1), 0, delta=0.01)
        walls = len(tall0['walls']) + len(tall1['walls'])
        self.assertEqual(walls, 4)  # every wall exported exactly once
        lidar = by['256:0:0']['osm-way-1']
        self.assertAlmostEqual(lidar['top'] - lidar['base'], 170 - 150.6, delta=1.5)
        self.assertIsNotNone(data['chunks'][0]['terrain'])

    def test_png_writer_round_trip(self):
        img = (np.arange(12, dtype=np.uint16).reshape(3, 4) * 1000)
        exporter.write_png(self.root / 'x.png', img)
        raw = (self.root / 'x.png').read_bytes()
        idat = raw[raw.index(b'IDAT') + 4:raw.index(b'IEND') - 8]
        rows = zlib.decompress(idat)
        self.assertEqual(int.from_bytes(rows[1 + 2 * 3:1 + 2 * 4], 'big'), 3000)

    def test_tool_detection_override(self):
        fake = self.root / 'blender.exe'; fake.write_text('')
        with patch.dict(os.environ, {'ROC_BLENDER': str(fake)}):
            self.assertEqual(devtools.find_blender(), str(fake))

    @unittest.skipUnless(devtools.detect()['blender'] and devtools.detect()['qgis'], 'Blender and QGIS not installed')
    def test_real_tools(self):
        with patch.dict(os.environ, {'ROC_EXPORT_GLB': '1'}):
            m = exporter.export('downtown', lock=False)
        out = exporter.export_root('downtown')
        self.assertEqual(m['tools']['blender']['status'], 'ok', m['tools'])
        self.assertEqual(m['tools']['qgis']['status'], 'ok', m['tools'])
        self.assertTrue((out / 'ue5' / '256_0_0.fbx').stat().st_size > 1000)
        self.assertTrue((out / 'ue5' / '256_1_0.glb').is_file())
        self.assertTrue(list((out / 'blender').glob('*.blend')))
        self.assertTrue((out / 'terrain' / 'dem.tif').is_file())
        self.assertTrue(list((out / 'qgis').glob('*.qgz')))
        self.assertTrue(any('photo mosaic' in w for w in m['tools']['qgis']['warnings']))  # fake tile reported, not fatal


if __name__ == '__main__':
    unittest.main()
