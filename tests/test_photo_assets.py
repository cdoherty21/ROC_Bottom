import base64
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np
import world_store
import world_facades
import world_materials
import world_scans
import world_roofs
import world_buildings

class PhotoAssetTests(unittest.TestCase):
    def test_local_material_cache(self):
        class Reporter:
            def __call__(self,*args): pass
            def control(self): return 'run'
        def fetch(url,target,**kwargs):
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_bytes(b'fixture')
        # Current Poly Haven key names (2026): Diffuse, nor_gl, Rough.
        files={key:{'1k':{'jpg':{'url':'https://example.invalid/'+key+'.jpg'}}} for key in ('Diffuse','nor_gl','Rough')}
        hdr={'hdri':{'1k':{'hdr':{'url':'https://example.invalid/env.hdr'}}}}
        with tempfile.TemporaryDirectory() as folder, patch.object(world_store,'ROOT',Path(folder)), \
             patch.object(world_materials.asset_sources,'poly_haven',side_effect=lambda asset: hdr if asset=='urban_street_01' else files), \
             patch('world_props.acquire',return_value={'props':0}), patch('world_props.acquire_people'), \
             patch.object(world_materials.downloader,'download',side_effect=fetch) as download:
            world_materials.acquire(Reporter())
            expected= len(world_materials.ASSETS)*len(world_materials.MAPS)+1
            self.assertEqual(download.call_count,expected)
            world_materials.acquire(Reporter())
            self.assertEqual(download.call_count,expected)

    def test_reviewed_facades_are_snapshot_scoped(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(world_store,'ROOT',Path(folder)):
            b={'id':'osm-way-1','walls':[[1,2,3,4,0]],'base':2,'top':12}
            jpeg=base64.b64encode(b'\xff\xd8\xff\xd9').decode()
            world_facades.save('snap','256:0:0',b,0,jpeg,'Original photograph')
            self.assertEqual(len(world_facades.entries('snap','256:0:0')),1)
            self.assertEqual(world_facades.entries('other','256:0:0'),[])
            with self.assertRaises(ValueError):
                world_facades.save('snap','256:0:0',b,1,jpeg,'Original photograph')

    def test_reviewed_wall_survives_new_snapshot_and_geometry(self):
        import json
        with tempfile.TemporaryDirectory() as folder, patch.object(world_store,'ROOT',Path(folder)):
            b={'id':'osm-way-1','walls':[[1,2,3,4,0]],'base':2,'top':12}
            raw=b'\xff\xd8\xffold\xff\xd9'
            legacy='osm-way-1-0'
            root=world_facades.root()
            root.mkdir()
            (root/(legacy+'.jpg')).write_bytes(raw)
            record={'snapshot':'old','chunk':'256:0:0','id':b['id'],'wall':b['walls'][0][:4],
                    'base':2,'top':12,'source':'Legacy original'}
            (root/'index.json').write_text(json.dumps({legacy:record}),encoding='utf-8')
            self.assertEqual(world_facades.wall_key('old','256:0:0',b,0,world_facades.index()),legacy)
            new=b'\xff\xd8\xffnew\xff\xd9'
            world_facades.save('new','256:0:0',b,0,base64.b64encode(new).decode(),'New original')
            key=world_facades.wall_key('new','256:0:0',b,0,world_facades.index())
            self.assertNotEqual(key,legacy)
            self.assertEqual(world_facades.image_path(key).read_bytes(),new)
            self.assertEqual(world_facades.image_path(legacy).read_bytes(),raw)
            self.assertEqual(len(world_facades.entries('old','256:0:0')),1)
            self.assertEqual(len(world_facades.entries('new','256:0:0')),1)
            moved=dict(b,top=14)
            self.assertNotEqual(world_facades.wall_key('new','256:0:0',moved,0,world_facades.index()),key)

    def test_scan_alignment(self):
        _,error=world_scans.solve([{'scan':[0,0,0],'world':[10,20,3]},
            {'scan':[1,0,0],'world':[10,22,3]},{'scan':[0,1,0],'world':[8,20,3]},
            {'scan':[0,0,1],'world':[10,20,5]}])
        self.assertLess(error,1e-8)
        with self.assertRaises(ValueError):
            world_scans.solve([{'scan':[i,0,0],'world':[i,0,0]} for i in range(3)])

    def test_lidar_roof_fit(self):
        x,y=np.meshgrid(np.arange(-8,9,2),np.arange(-6,7,2))
        p=world_roofs.fit(x,y,12-.5*np.abs(x),0)
        self.assertEqual(p['kind'],'gable')
        self.assertAlmostEqual(world_roofs.evaluate(p,0,0),12,places=2)
        self.assertEqual(world_roofs.fit(x,y,10+.25*x+.2*y,0)['kind'],'plane')
        self.assertIsNone(world_roofs.fit(x,y,np.full_like(x,10),0))

    def test_mapillary_camera_bearing(self):
        obj=SimpleNamespace
        poly=obj(exterior=obj(coords=[(0,0),(10,0),(10,10),(0,10),(0,0)]))
        self.assertEqual(max(world_buildings.score_wall_references(poly,obj(x=5,y=-10),{'compass_angle':0}))[1],0)
        self.assertFalse(world_buildings.score_wall_references(poly,obj(x=5,y=-10),{'compass_angle':180}))

if __name__=='__main__':
    unittest.main()
