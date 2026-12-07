import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
"""Rivers, falls, swim volumes and bridge decks from terrain + OSM (synthetic data)."""
import math
import unittest

import numpy as np

import world_water as water

N, GRID = 129, 2.0
SIZE = (N - 1) * GRID  # 256 m chunk


def terrain(fn):
    """Stub terrain_of for chunk 256:0:0 only (neighbours missing)."""
    ys, xs = np.mgrid[0:N, 0:N] * GRID
    T = fn(xs, ys).astype('f4')

    def of(cid):
        return (T, {'n': N, 'grid': GRID}) if cid == '256:0:0' else None
    return of


# A river 60 m wide running north (x 100..160), falling 20 m at y = 128.
RIVER = {'id': 'osm-way-1', 'kind': 'water', 'tags': {'water': 'river'},
         'geometry': {'type': 'Polygon', 'coordinates': [[[100, -10], [160, -10], [160, 270], [100, 270], [100, -10]]]}}
CENTRE = {'id': 'osm-way-2', 'kind': 'water', 'tags': {'waterway': 'river'}, 'points': [[130, -10], [130, 270]]}


def gorge(xs, ys):
    bank = np.where((xs < 100) | (xs > 160), 15.0, 0.0)
    surface = np.where(ys < 128, 10.0, -10.0)   # upstream (south) 10 m, downstream -10 m
    return np.where(bank > 0, 30.0, surface)


class WaterModelTests(unittest.TestCase):
    def setUp(self):
        self.out = water.chunk('256:0:0', [RIVER, CENTRE], terrain(gorge))
        self.dec = water.decode(self.out)

    def test_falls_found_with_drop_and_plunge_points(self):
        self.assertEqual(len(self.out['falls']), 1)
        fall = self.out['falls'][0]
        self.assertAlmostEqual(fall['top'] - fall['bottom'], 20, delta=1)
        self.assertTrue(100 <= fall['x'] <= 160 and 118 <= fall['y'] <= 138, fall)
        self.assertTrue(self.out['plunges'])
        self.assertTrue(all(p[2] < -8 and p[1] > 120 for p in self.out['plunges']))

    def test_levels_bed_and_flow(self):
        d = self.dec
        j, i = int(60 / GRID), int(130 / GRID)  # mid upstream reach
        self.assertAlmostEqual(d['level'][j, i], 10, delta=.1)
        self.assertLess(d['bed'][j, i], d['level'][j, i] - 2)  # swimmable depth away from shore
        self.assertGreater(d['flow'][j, i, 1], .5)              # downstream = north
        self.assertAlmostEqual(d['flow'][j, i, 0], 0, delta=.1)
        self.assertFalse(d['wet'][j, int(60 / GRID)])           # bank stays dry
        steep = d['steep']
        self.assertTrue(steep[int(128 / GRID), i] or steep[int(128 / GRID) - 1, i])
        k = np.argwhere(steep)[0]
        self.assertGreater(d['flow'][k[0], k[1], 1], 3)         # falling water is fast

    def test_swim_volumes_per_reach_not_falls(self):
        vols = water.volumes(self.dec, 0, 0, GRID)
        self.assertEqual(len(vols), 2)
        surfaces = sorted(v[6] for v in vols)
        self.assertAlmostEqual(surfaces[0], -10, delta=.2)
        self.assertAlmostEqual(surfaces[1], 10, delta=.2)
        for cx, cy, yaw, L1, L2, bottom, top in vols:
            self.assertLess(bottom, top - 1)
            self.assertAlmostEqual(min(L1, L2), 60, delta=6)

    def test_export_carves_bed_and_colours_flow(self):
        T = terrain(gorge)('256:0:0')[0]
        t = {'n': N, 'grid': GRID, 'heights': [round(float(v), 2) for v in T.ravel()]}
        frag = water.export_chunk(self.out, (0, 0), t)
        k = int(60 / GRID) * N + int(130 / GRID)
        self.assertLess(t['heights'][k], 8)
        foam, steep, u, v = frag['water']['color'][k]
        self.assertEqual(steep, 0.0)
        self.assertGreater(v, .5)
        self.assertEqual(len(frag['volumes']), 2)

    def test_dry_chunk_has_no_water(self):
        out = water.chunk('256:0:0', [], terrain(gorge))
        self.assertIsNone(out['water'])
        self.assertIsNone(water.decode(out))


class BridgeTests(unittest.TestCase):
    @staticmethod
    def rims(x, y, radius=0):
        return 0.0 if 60 < x < 200 else 30.0  # a gorge between x 60 and 200; rims at 30 m

    def test_span_takes_rim_heights_and_piers_in_gorge(self):
        foot = {'id': 'w1', 'kind': 'road', 'points': [[40, 50], [220, 50]],
                'tags': {'highway': 'footway', 'bridge': 'trestle', 'layer': '1', 'wikidata': 'Q7228001'}}
        b, = water.bridges([foot], self.rims)
        self.assertEqual(b['style'], 'truss_trestle')
        self.assertEqual(b['width'], water.PATH_WIDTH)
        self.assertEqual((b['points'][0][2], b['points'][-1][2]), (30.0, 30.0))
        self.assertTrue(b['piers'])
        self.assertTrue(all(60 < p[0] < 200 and p[2] == 0.0 for p in b['piers']))

    def test_junction_out_on_the_deck_is_interpolated(self):
        a = {'id': 'a', 'kind': 'road', 'points': [[40, 50], [130, 50]], 'tags': {'highway': 'primary', 'bridge': 'yes'}}
        b = {'id': 'b', 'kind': 'road', 'points': [[130, 50], [220, 50]], 'tags': {'highway': 'primary', 'bridge': 'yes'}}
        c = {'id': 'c', 'kind': 'road', 'points': [[130, 50], [210, 10]], 'tags': {'highway': 'primary_link', 'bridge': 'yes'}}
        spans = water.bridges([a, b, c], self.rims)
        for s in spans:
            for x, y, z in s['points']:
                self.assertGreater(z, 20, (s['id'], x, y, z))  # never dips to the river at the junction

    def test_trees_on_decks_and_in_water_are_dropped(self):
        out = water.chunk('256:0:0', [RIVER, CENTRE], terrain(gorge))
        dec = water.decode(out)
        span = {'points': [[40, 200, 30], [220, 200, 30]], 'width': 4}
        ground = lambda x, y: 0.0  # noqa: E731
        self.assertFalse(water.keep_tree([130, 60, 8, 3], dec, (0, 0), GRID, [], ground))      # in the river
        self.assertFalse(water.keep_tree([80, 200, 30, 3], dec, (0, 0), GRID, [span], ground))  # steel on the deck
        self.assertTrue(water.keep_tree([80, 60, 10, 3], dec, (0, 0), GRID, [span], ground))


if __name__ == '__main__':
    unittest.main()
