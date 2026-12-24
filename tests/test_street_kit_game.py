"""Rochester street kit in the game (world_street_kit.py, world_props, props3d '#node' roles).

The kit's own geometry checks are in test_street_kit.py. The real Blender build runs when Blender is
installed or ROC_BPY_PYTHON names a Python with the bpy module (it takes about a minute).
"""
import io
import json
import os
import struct
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import world_store as store
import world_street_kit as kit


def tiny_glb(images):
    """A minimal GLB with two named prop nodes and the given (name, PIL image) pairs embedded."""
    blobs, views, imgs = [], [], []
    off = 0
    for name, pic in images:
        out = io.BytesIO(); pic.save(out, 'PNG'); raw = out.getvalue()
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(raw)})
        imgs.append({'bufferView': len(views) - 1, 'mimeType': 'image/png', 'name': name})
        raw += b'\0' * (-len(raw) % 4)
        blobs.append(raw); off += len(raw)
    pos = struct.pack('<9f', 0, 0, 0, 1, 0, 0, 0, 1, 0)
    views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(pos)})
    blobs.append(pos)
    gltf = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, 1]}],
            'nodes': [{'name': 'bench', 'mesh': 0, 'translation': [5, 0, 0]}, {'name': 'rack', 'mesh': 0}],
            'meshes': [{'primitives': [{'attributes': {'POSITION': 0}}]}],
            'accessors': [{'bufferView': len(views) - 1, 'componentType': 5126, 'count': 3, 'type': 'VEC3'}],
            'bufferViews': views, 'images': imgs, 'buffers': [{'byteLength': off + len(pos)}]}
    return kit.write_glb(gltf, b''.join(blobs))


class StreetKitGame(unittest.TestCase):
    def test_compact_glb_shrinks_and_repacks(self):
        from PIL import Image
        data = tiny_glb([('Hardware_Albedo', Image.new('RGB', (2048, 2048), (120, 60, 30))),
                         ('Hardware_Normal', Image.new('RGB', (2048, 1024), (128, 128, 255)))])
        packed, report = kit.compact_glb(data, 1024)
        gltf, binary = kit.read_glb(packed)
        self.assertEqual(report['Hardware_Albedo'][0], [1024, 1024])
        self.assertEqual(report['Hardware_Normal'][0], [1024, 512])
        self.assertEqual(gltf['images'][0]['mimeType'], 'image/jpeg')
        self.assertEqual(gltf['images'][1]['mimeType'], 'image/png')
        for v in gltf['bufferViews']:
            self.assertEqual(v['byteOffset'] % 4, 0)
            self.assertLessEqual(v['byteOffset'] + v['byteLength'], len(binary))
        last = gltf['bufferViews'][-1]
        self.assertEqual(struct.unpack('<9f', binary[last['byteOffset']:last['byteOffset'] + 36])[3], 1.0)
        pic = Image.open(io.BytesIO(binary[gltf['bufferViews'][0]['byteOffset']:][:gltf['bufferViews'][0]['byteLength']]))
        self.assertEqual(pic.format, 'JPEG')
        self.assertEqual(kit.prop_nodes(gltf), ['bench', 'rack'])
        self.assertEqual(struct.unpack_from('<I', packed, 8)[0], len(packed))

    def test_roles_served_only_after_a_build(self):
        import world_props
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(store, 'ROOT', Path(tmp)):
            self.assertEqual(kit.roles(), {})
            self.assertNotIn('bike_rack', world_props.manifest()['roles'])
            d = kit.kit_dir(); d.mkdir(parents=True)
            (d / 'props.glb').write_bytes(b'glTF')
            (d / 'kit.json').write_text(json.dumps({'props': ['bench', 'rack', 'lamp'], 'source': 'old'}))
            roles = kit.roles()
            self.assertEqual(roles['bench'], '/api/prop/rochester_street/props.glb#bench')
            self.assertEqual(roles['bike_rack'], '/api/prop/rochester_street/props.glb#rack')
            self.assertNotIn('hydrant', roles)  # not in this kit file
            self.assertFalse(kit.current())    # source changed: the materials job rebuilds it
            m = world_props.manifest()
            self.assertEqual(m['roles']['lamp'], roles['lamp'])
            self.assertIn('bike_rack', m['street_kit'])
            self.assertEqual(world_props.path_for('rochester_street', 'props.glb'), d / 'props.glb')
            self.assertIsNone(world_props.path_for('rochester_street', 'kit.json'))
            self.assertIsNone(world_props.path_for('rochester_street', '../x.glb'))

    def test_every_role_names_a_kit_prop(self):
        built = {'bench', 'bins', 'rack', 'hydrant', 'lamp', 'manhole0', 'manhole1', 'manhole2', 'utility', 'woodpole', 'drain', 'pay', 'tree', 'planter'}
        self.assertTrue(set(kit.ROLES.values()) <= built)
        src = (Path(kit.SOURCE) / 'build.py').read_text(encoding='utf-8')
        for node in set(kit.ROLES.values()) - {'manhole0', 'manhole1', 'manhole2'}:
            self.assertIn(f"'{node}'", src, node)

    def test_maps_without_scipy_match_the_grid_wrap_zoom(self):
        import numpy as np
        ns = {}
        code = (Path(kit.SOURCE) / 'maps.py').read_text(encoding='utf-8')
        start = code.index('    def zoom('); end = code.index('\nfrom PIL', start)
        exec('import numpy as np\n' + '\n'.join(l[4:] for l in code[start:end].splitlines()), ns)
        a = np.arange(16, dtype=np.float32).reshape(4, 4)
        z = ns['zoom'](a, 4)
        self.assertEqual(z.shape, (16, 16))
        self.assertAlmostEqual(float(z.mean()), float(a.mean()), places=4)  # periodic linear zoom keeps the mean
        # grid mode: output pixel 2 samples input coordinate (2 + .5) / 4 - .5 = .125
        self.assertAlmostEqual(float(z[2, 2]), float(a[0, 0] * .875 ** 2 + a[0, 1] * .875 * .125 + a[1, 0] * .125 * .875 + a[1, 1] * .125 ** 2), places=4)

    def test_update_builds_the_kit_once_when_blender_is_here(self):
        import devtools
        import studio
        for blender, ready, spawned in (('/x/blender', True, True), (None, True, False), ('/x/blender', False, False)):
            with tempfile.TemporaryDirectory() as tmp, mock.patch.object(store, 'ROOT', Path(tmp)):
                (Path(tmp) / 'update-status.json').write_text(json.dumps({'rebuild_if_outdated': True}))
                with mock.patch.object(studio.world_props, 'ready', return_value=ready), \
                        mock.patch.object(devtools, 'find_blender', return_value=blender), \
                        mock.patch.object(studio.jobs, 'worker_alive', return_value=False), \
                        mock.patch.object(studio.jobs, 'spawn') as spawn:
                    studio.after_update()
                self.assertEqual(spawn.call_args_list == [mock.call('materials')], spawned, (blender, ready))

    @unittest.skipUnless(os.environ.get('ROC_BPY_PYTHON') or __import__('devtools').find_blender(), 'needs Blender or ROC_BPY_PYTHON')
    def test_real_build(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(store, 'ROOT', Path(tmp)):
            meta = kit.build(force=True)
            self.assertTrue(kit.current())
            self.assertGreaterEqual(len(meta['props']), 30)
            self.assertTrue(set(kit.ROLES.values()) <= set(meta['props']))
            gltf, _ = kit.read_glb((kit.kit_dir() / 'props.glb').read_bytes())
            self.assertTrue(all(max(v[0]) <= kit.MAX_TEXTURE for v in meta['textures'].values()))
            self.assertLess(meta['bytes'], meta['blender_bytes'])
            self.assertFalse((kit.kit_dir() / 'work').exists())


if __name__ == '__main__':
    unittest.main()
