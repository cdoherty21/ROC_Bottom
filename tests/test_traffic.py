import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import xml.etree.ElementTree as ET
import world_traffic

def road(points, **tags):
    return {'kind': 'road', 'points': points, 'tags': {'highway': 'residential', **tags}}

class TrafficExportTests(unittest.TestCase):
    def test_directions_access_and_bounds(self):
        features = [road([(1, 2), (10, 2)], oneway='yes'),
                    road([(10, 2), (20, 2)], oneway='-1'),
                    road([(20, 2), (30, 2)]),
                    road([(30, 2), (40, 2)], access='private'),
                    road([(250, 2), (270, 2)])]
        nodes, edges = world_traffic.network_xml(features, ['256:0:0'], 256)
        self.assertEqual(len(nodes), 4)
        self.assertEqual(len(edges), 4)
        self.assertEqual([(e.get('from'), e.get('to')) for e in edges],
                         [('n0','n1'), ('n2','n1'), ('n2','n3'), ('n3','n2')])
        self.assertEqual(nodes[0].get('x'), '1.000')

    def test_missing_tool_still_exports(self):
        pkg = {'features': {'a': road([(1, 2), (20, 2)])}, 'chunks': ['256:0:0'],
               'size': 256, 'snapshot': 'test'}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'roc.net.xml').write_text('old')
            with patch.object(world_traffic, 'executable', return_value=None), patch.object(world_traffic.world_store, 'ensure_space'):
                result = world_traffic.export(pkg, root)
            self.assertEqual(result['status'], 'inputs_ready')
            self.assertEqual(result['directed_edges'], 2)
            self.assertEqual(ET.parse(root / 'roc.edg.xml').getroot().tag, 'edges')
            self.assertFalse((root / 'roc.net.xml').exists())
