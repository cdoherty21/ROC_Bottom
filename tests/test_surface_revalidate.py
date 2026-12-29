import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.surface_survey.revalidate import revalidate


class SurfaceRevalidateTest(unittest.TestCase):
    def test_real_map_revision_change_checks_paved_support(self):
        with TemporaryDirectory() as tmp:
            root=Path(tmp)
            source=root/'source';source.mkdir()
            mapdir=root/'map';mapdir.mkdir()
            (mapdir/'chunks').mkdir()
            cid='256:0:0';stem='256_0_0'
            old='1234567';new='abcdef0'
            about={'what':'ROC Bottom map for the web version, built by tools/cloud_map.py','commit':new}
            (mapdir/'about.json').write_text(json.dumps(about))
            (mapdir/'snapshot.json.gz').write_bytes(gzip.compress(json.dumps({'world':{'pipeline_version':3,'size':256}}).encode()))
            (mapdir/'chunks'/f'{stem}.json.gz').write_bytes(gzip.compress(json.dumps({'streets':[{'kind':'road','rings':[[[0,0],[10,0],[10,10],[0,10],[0,0]]]}]}).encode()))
            accepted={'k':'crack','w':12,'d':'2025-04','p':[100,100,300,300],'img':['123','456']}
            outside={**accepted,'p':[1500,1500,2000,2000]}
            images={k:{'creator':'source'} for k in ['123','456']}
            (source/'manifest.json').write_text(json.dumps({'source':'Mapillary contributors, image-derived surface lines','map_commit':old,'chunks':{cid:{'lines':2}}}))
            (source/f'{stem}.json').write_text(json.dumps({'chunk':cid,'lines':[accepted,outside],'images':images,'observed_m2':12,'captures':[1,2]}))
            output=root/'out'
            result=revalidate(mapdir,source,output)
            self.assertEqual(result['map_commit'],new)
            self.assertEqual(result['survey_map_commit'],old)
            self.assertEqual(result['chunks'][cid]['lines'],1)
            self.assertEqual(json.loads((output/f'{stem}.json').read_text())['lines'],[accepted])
            self.assertEqual(json.loads((source/f'{stem}.json').read_text())['lines'],[accepted,outside])
            (mapdir/'about.json').write_text(json.dumps({**about,'what':'proving ground'}))
            with self.assertRaises(ValueError):revalidate(mapdir,source,root/'synthetic')
            (mapdir/'about.json').write_text(json.dumps(about))
            (mapdir/'snapshot.json.gz').write_bytes(gzip.compress(json.dumps({'world':{'pipeline_version':4,'size':256}}).encode()))
            with self.assertRaises(ValueError):revalidate(mapdir,source,root/'other-projection')
