import json
import struct
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile
from tools import roc_building_library as library


class BuildingLibraryTest(unittest.TestCase):
    def building(self):
        return dict(name='Brick Lab',height_m=9,height_status='mapped',
                    tags={'building':'retail','building:levels':'3','building:material':'brick',
                          'building:colour':'red','addr:housenumber':'100','addr:street':'Main Street'},
                    geometry={'type':'Polygon','coordinates':[
                        [[0,0],[20,0],[20,16],[0,16],[0,0]],
                        [[4,4],[4,9],[9,9],[9,4],[4,4]]]})

    def test_indexable_editable_repeatable_asset(self):
        b=self.building()
        meta,bin_data=library.asset_record('test','osm-way-42',[b])
        self.assertEqual(meta['addresses'],['100 Main Street'])
        self.assertGreater(meta['triangles'],100)
        self.assertEqual(meta['height_status'],['mapped'])
        self.assertEqual(bin_data,library.asset_record('test','osm-way-42',[b])[1])
        magic,version,size,json_len,chunk=struct.unpack('<4sIII4s',bin_data[:20])
        self.assertEqual((magic,version,size,chunk),(b'glTF',2,len(bin_data),b'JSON'))
        spec=json.loads(bin_data[20:20+json_len]); self.assertEqual(spec['nodes'][0]['extras']['id'],'osm-way-42')
        self.assertTrue({'Brick Wall 1','Glass','Trim','Roof','Foundation'}.issubset({n['name'] for n in spec['nodes']}))
        self.assertEqual(spec['materials'][-1]['pbrMetallicRoughness']['baseColorFactor'],[*library.rgb('#9e584b'),1])

    def test_wall_finishes_are_embedded_and_have_complete_uvs(self):
        b=self.building()
        other=self.building()
        other['tags']={**other['tags'],'building:material':'brick','building:colour':'blue'}
        meta,data=library.asset_record('test','osm-way-42',[b,other])
        self.assertEqual(meta['detail_revision'],'V2 procedural finish')
        json_size=struct.unpack_from('<I',data,12)[0]
        spec=json.loads(data[20:20+json_size])
        self.assertEqual(len(spec['images']),1)
        image=spec['images'][0]
        self.assertNotIn('uri',image)
        view=spec['bufferViews'][image['bufferView']]
        start=28+json_size+view['byteOffset']
        self.assertEqual(data[start:start+8],b'\x89PNG\r\n\x1a\n')
        for mesh in spec['meshes']:
            primitive=mesh['primitives'][0]
            if mesh['name'].startswith('Brick Wall'):
                attr=primitive['attributes']
                self.assertEqual(spec['accessors'][attr['POSITION']]['count'],
                                 spec['accessors'][attr['TEXCOORD_0']]['count'])
                self.assertEqual(spec['materials'][primitive['material']]['pbrMetallicRoughness']
                                 ['baseColorTexture']['index'],0)
        self.assertTrue(all(v['byteOffset']%4==0 for v in spec['bufferViews']))

    def test_service_frontage_does_not_get_storefront_glazing(self):
        b=self.building()
        b['tags']={'building':'warehouse','shop':'convenience'}
        _,data=library.asset_record('test','osm-way-42',[b])
        json_size=struct.unpack_from('<I',data,12)[0]
        spec=json.loads(data[20:20+json_size])
        names={m['name'] for m in spec['meshes']}
        self.assertIn('Door',names)
        self.assertIn('Hardware',names)
        self.assertNotIn('Glass',names)
        self.assertIn('Metal Wall 1',names)

    def test_roof_preserves_courtyard(self):
        b=self.building(); data,_=library.build_mesh('osm-way-42',[b],(0,0))
        roof=data.parts[1]
        self.assertEqual(len(roof)%9,0)
        areas=[]
        for i in range(0,len(roof),9):
            x1,_,z1,x2,_,z2,x3,_,z3=roof[i:i+9]
            twice=(z2-z1)*(x3-x1)-(x2-x1)*(z3-z1)
            self.assertGreater(twice,0)
            areas.append(twice/2)
        self.assertAlmostEqual(sum(areas),20*16-5*5)

    def test_coverage_preserves_authored_and_fails_closed(self):
        stats=dict(mapped_building_ids=2)
        candidates={'osm-way-42':dict(evidence=library.ESTIMATE),
                    'osm-way-43':dict(evidence='authored look assigned (fidelity varies)')}
        with tempfile.TemporaryDirectory() as d, patch.object(library,'inventory',return_value=(stats,candidates)), \
              patch.object(library,'inputs',return_value={'osm-way-42':[self.building()]}) as inputs:
            archive=Path(d)/'out.zip'
            with self.assertRaises(ValueError):
                library.export(archive,'test',expect=2)
            self.assertFalse(archive.exists())
            self.assertEqual(library.export(archive,'test',expect=1)['protected_building_ids'],['osm-way-43'])
            self.assertEqual(inputs.call_args.args[1],{'osm-way-42'})
            with ZipFile(archive) as z:
                self.assertEqual(sum(name.endswith('.glb') for name in z.namelist()),1)
                self.assertIn(b'100 Main Street',z.read('OPEN-ASSET-LIBRARY.html'))
            with self.assertRaises(FileExistsError):
                library.export(archive,'test')

    def test_opening_metadata_is_escaped(self):
        self.assertEqual(library.asset_record('test','a',[self.building()])[0]['id'],'a')
        with self.assertRaises(ValueError):
            library.asset_record('test','../a',[self.building()])
