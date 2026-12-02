import os
os.environ.setdefault('ROC_REGION', 'osm-monroe')  # unit tests never download Census boundaries
import tempfile
import hashlib
import io
import sqlite3
import threading
from http.server import ThreadingHTTPServer
from urllib.request import urlopen
import studio
import export_world
import json
from urllib.error import URLError
import unittest
from pathlib import Path
from unittest.mock import patch
from shapely.geometry import box
import world_store as store
import world_acquire as acquire
import downloader

ROAD={'id':'road1','kind':'road','points':[[-100,10],[300,10]],'tags':{'highway':'residential'}}
BUILDING={'id':'building1','kind':'building','points':[[250,50],[270,50],[270,70],[250,70],[250,50]],'tags':{},'height_m':6}

class WorldTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(ignore_cleanup_errors=True); self.addCleanup(self.temp.cleanup)  # osmium may hold index files on Windows
        self.root=Path(self.temp.name); self.patch=patch.object(store,'ROOT',self.root); self.patch.start(); self.addCleanup(self.patch.stop)
    def test_crossing_and_dedup(self):
        meta=store.build([ROAD,BUILDING,ROAD],{'source_date':'fixture'},coverage=box(-200,-100,400,100))
        self.assertEqual(meta['feature_count'],2)
        for cid in ['256:0:0','256:1:0']:
            data=store.read_chunk(meta['id'],cid)
            self.assertEqual({f['id'] for f in data['features']},{'road1','building1'})
        self.assertIsNone(store.read_chunk(meta['id'],'256:9:9'))
    def test_update_and_rollback(self):
        a=store.build([ROAD,BUILDING],{}); b=store.build([ROAD,BUILDING],{})
        self.assertEqual(b['changed_chunks'],0)
        c=store.build([ROAD],{})
        self.assertGreater(c['changed_chunks'],0)
        self.assertEqual(store.active(),c['id']); store.activate(a['id']); self.assertEqual(store.active(),a['id'])
        self.assertEqual(store.read_chunk(a['id'],'256:1:0')['features'][0]['id'],'building1')
    def test_interrupted_preserves_active(self):
        a=store.build([ROAD],{})
        def fail():
            yield ROAD
            raise RuntimeError('interrupted')
        with self.assertRaises(RuntimeError): store.build(fail(),{})
        self.assertEqual(store.active(),a['id']); self.assertEqual(len(store.snapshots()),1)
    def test_budget(self):
        with patch.object(store,'BUDGET',1):
            with self.assertRaises(ValueError): store.build([ROAD],{})
        self.assertIsNone(store.active())
    def test_projection(self):
        self.assertEqual(store.project(*store.ORIGIN),[0,0]); self.assertAlmostEqual(store.project(-77.596,43.154)[1],111,delta=1)
    def test_failed_source_retains_active(self):
        a=store.build([ROAD],{})
        quick=downloader.Policy(give_up_after=0.01,sleep=lambda s:None,backoff_max=0.001)
        with patch.object(downloader,'urlopen',side_effect=URLError('offline')),patch.object(acquire,'POLICY',quick):
            with self.assertRaises(downloader.DownloadError) as ctx:acquire.run()
        self.assertTrue(ctx.exception.retryable)
        self.assertIn('Resume',ctx.exception.hint)
        self.assertEqual(store.active(),a['id'])
    def test_unchanged_source_reuses_saved_world_without_download(self):
        a=store.build([ROAD],{'md5':'a'*32,'sha256':'x'})
        info={'remote':None,'md5':'a'*32,'local':'x.osm.pbf','url':'https://example.test/x.osm.pbf','source_date':None,'size':1}
        with patch.object(acquire,'resolve',return_value=info),patch.object(acquire,'fetch',side_effect=AssertionError('downloaded')):
            result=acquire.run()
        self.assertTrue(result['reused']);self.assertEqual(result['id'],a['id'])
    def test_fallback_mirror_with_older_data_never_downgrades(self):
        a=store.build([ROAD],{'md5':'a'*32,'source_date':'2026-12-01T21:20:00Z'})
        def resolve(source,*args):
            if source['id']=='geofabrik-new-york':raise downloader.DownloadError('Provider is busy (HTTP 429)','wait')
            return {'remote':None,'md5':'b'*32,'local':'f','url':'u','source_date':'2026-12-01T01:49:10Z','size':1}
        with patch.object(acquire,'resolve',side_effect=resolve),patch.object(acquire,'fetch',side_effect=AssertionError('downloaded older data')):
            result=acquire.run()
        self.assertTrue(result['reused']);self.assertEqual(store.active(),a['id'])
    def test_quick_world_upgrades_to_statewide_with_same_date(self):
        store.build([ROAD],{'md5':'a'*32,'source_date':'2026-12-01T01:49:10Z','caveat':'regional'})
        info={'remote':None,'md5':'b'*32,'local':'f','url':'u','source_date':'2026-12-01T01:49:10Z','size':1}
        with patch.object(acquire,'resolve',return_value=info),patch.object(acquire,'fetch',return_value=(self.root/'f.pbf',{'sha256':'c','md5':'b'*32})),patch.object(acquire,'reconstruct',return_value={'id':'upgraded'}),patch.object(acquire,'prune_raw'):
            self.assertEqual(acquire.run()['id'],'upgraded')
    def test_mirror_fallback_after_incomplete_boundary(self):
        calls=[]
        def resolve(source,*a):
            calls.append(source['id']);return {'remote':None,'md5':source['id'][:1]*32,'local':'f','url':'u','source_date':None,'size':1}
        def fetch(info,source,*a):
            return self.root/'f.pbf',{'sha256':source['id'],'md5':info['md5']}
        def reconstruct(path,source,size,progress,coverage=None):
            if source['sha256']=='geofabrik-new-york':raise acquire.BoundaryError('incomplete')
            return {'id':'built','source':source}
        with patch.object(acquire,'resolve',side_effect=resolve),patch.object(acquire,'fetch',side_effect=fetch),patch.object(acquire,'reconstruct',side_effect=reconstruct),patch.object(acquire,'prune_raw'):
            result=acquire.run()
        self.assertEqual(result['id'],'built');self.assertEqual(calls,['geofabrik-new-york','osmfr-new-york'])
    def test_missing_active_snapshot_is_ignored(self):
        (self.root/'active.json').write_text('{"id":"'+'0'*32+'"}')
        self.assertIsNone(store.active());self.assertIsNone(store.manifest())
        meta=store.build([ROAD],{});self.assertEqual(store.active(),meta['id'])
    def test_corrupt_membership_is_rejected(self):
        a=store.build([ROAD,BUILDING],{})
        path=self.root/'snapshots'/a['id']/'world.sqlite'
        from contextlib import closing
        with closing(sqlite3.connect(path)) as db:
            db.execute('DELETE FROM membership WHERE chunk=?',('256:1:0',));db.commit()
        with self.assertRaisesRegex(ValueError,'integrity'):store.read_chunk(a['id'],'256:1:0')
    def test_local_snapshot_http_and_pinned_version(self):
        a=store.build([ROAD,BUILDING],{}); b=store.build([ROAD],{})
        with ThreadingHTTPServer(('127.0.0.1',0),studio.Handler) as server:
            thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
            try:
                base=f'http://127.0.0.1:{server.server_port}'
                with urlopen(base+'/api/snapshot') as response: self.assertEqual(json.load(response)['world']['id'],b['id'])
                with urlopen(base+'/api/chunk?snapshot='+a['id']+'&id=256%3A1%3A0') as response: self.assertEqual(len(json.load(response)['features']),2)
            finally:server.shutdown();thread.join()
    def test_export_chunk_has_canonical_dependencies(self):
        a=store.build([ROAD,BUILDING],{})
        result=export_world.export_chunk(a['id'],'256:1:0',self.root/'export')
        self.assertEqual(result['building_mesh_count'],0)
        self.assertIn('building1',result['dependencies']['256:0:0'])
        self.assertEqual(result['meters_to_unreal_centimeters'],100)
    def test_membership_limited_to_county(self):
        huge={**ROAD,'points':[[-100000,0],[100000,0]]}
        a=store.build([huge],{},coverage=box(-100,-100,100,100))
        self.assertLess(a['chunk_count'],20)
        self.assertIsNone(store.read_chunk(a['id'],'256:100:0'))
    def test_resume_source_checkpoint(self):
        source={'sha256':'test'}
        def interrupt(*args):
            if args[0]=='validating features':raise RuntimeError('interrupted')
        with self.assertRaises(RuntimeError):store.build([ROAD],source,progress=interrupt)
        resumed=store.build([ROAD,BUILDING],source)
        self.assertEqual(resumed['feature_count'],2)
        self.assertEqual(len(store.snapshots()),1)
    def test_large_scenery_render_fragments(self):
        from shapely.geometry import mapping
        water=box(-2000,-2000,2000,2000)
        f={'id':'water','kind':'water','points':list(water.exterior.coords),'geometry':mapping(water)}
        result=store.build([ROAD,f],{},coverage=box(-300,-300,400,400))
        a=store.read_chunk(result['id'],'256:0:0',render=True)
        b=store.read_chunk(result['id'],'256:1:0',render=True)
        wa=next(v for v in a['features'] if v['kind']=='water');wb=next(v for v in b['features'] if v['kind']=='water')
        self.assertNotEqual(wa['id'],wb['id']);self.assertEqual(wa['source_id'],wb['source_id'])
        self.assertTrue(all(0<=x<=256 and 0<=y<=256 for x,y in wa['points']))
        self.assertEqual(next(v for v in store.read_chunk(result['id'],'256:0:0')['features'] if v['kind']=='water')['id'],'water')
    def test_process_lock(self):
        with store.exclusive_build():
            with self.assertRaisesRegex(ValueError,'Another local'):
                with store.exclusive_build(): pass
    def test_parser_fixture(self):
        p=self.root/'fixture.osm'
        p.write_text('''<osm version="0.6" generator="test"><node id="1" lat="43.15" lon="-77.60"/><node id="2" lat="43.15" lon="-77.59"/><node id="3" lat="43.16" lon="-77.59"/><node id="4" lat="43.16" lon="-77.60"/><way id="10"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/></way><way id="11"><nd ref="1"/><nd ref="2"/><tag k="highway" v="residential"/></way><relation id="20"><member type="way" ref="10" role="outer"/><tag k="type" v="boundary"/><tag k="boundary" v="administrative"/><tag k="name" v="Monroe County"/><tag k="admin_level" v="6"/></relation></osm>''')
        b=acquire.county_boundary(p); self.assertTrue(b.is_valid)
        features=list(acquire.extract(p,b)); self.assertEqual([f['id'] for f in features],['osm-way-11'])
        with self.assertRaises(acquire.BoundaryError):acquire.run(p)  # 1 km2 is not a plausible county
        with patch.object(acquire,'COUNTY_AREA_KM2',(0,10**6)):
            result=acquire.run(p); self.assertEqual(result['feature_count'],1)
            self.assertTrue(list((self.root/'work').glob('boundary-*.wkb')))
            again=acquire.run(p); self.assertTrue(again['reused']); self.assertEqual(again['id'],result['id'])

if __name__=='__main__': unittest.main()
