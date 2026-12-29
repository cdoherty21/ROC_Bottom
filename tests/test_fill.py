import unittest


class FillTests(unittest.TestCase):
    def test_choice(self):
        try:
            from shapely.geometry import LineString, box
        except ImportError:
            self.skipTest('shapely not installed')
        import world_fill as fill
        roads = [(LineString([(0, 0), (200, 0)]), 'residential')]
        mapped = [box(10, 10, 22, 20)]
        got = fill.choose({'nys-1-0': box(11, 11, 21, 19), 'nys-2-0': box(40, 10, 54, 20), 'nys-3-0': box(58, 22, 63, 28), 'nys-4-0': box(80, -5, 95, 6),
                           'nys-5-0': box(120, 10, 160, 40), 'nys-6-0': box(170, 10, 172, 12)}, mapped, roads)
        self.assertEqual({k: v[1] for k, v in got.items()}, {'nys-2-0': 'house', 'nys-3-0': 'garage', 'nys-5-0': 'yes'})

    def test_licence(self):
        import world_fill as fill
        self.assertTrue(fill.usable('NYSERDA added Microsoft Building Footprints Release 1.1'))
        self.assertFalse(fill.usable('City of Rochester Department of Information Technology'))
        self.assertFalse(fill.usable(None))


if __name__ == '__main__':
    unittest.main()
