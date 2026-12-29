import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
S=importlib.util.spec_from_file_location('refresh_for_publish',Path(__file__).resolve().parents[1]/'tools/dataroc/refresh_for_publish.py')
M=importlib.util.module_from_spec(S);S.loader.exec_module(M)

class DataROCRefreshTest(unittest.TestCase):
    def test_only_refresh_stale_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);(p/'about.json').write_text('{"commit":"new"}');fixture=p/'fixture';fixture.write_bytes(b'a')
            sig=hashlib.sha256(b'a').hexdigest()
            for k in ('tree','road','zoning'):
                (p/(k+'_overlay.json.gz')).write_bytes(gzip.compress(json.dumps({'map_commit':'new','fixture_reference_sha256':sig}).encode()))
            self.assertEqual(M.required(p,p,fixture),[])
            fixture.write_bytes(b'b')
            self.assertEqual(M.required(p,p,fixture),['tree'])
            (p/'about.json').write_text('{"commit":"new","built_at":"later"}')
            self.assertEqual(M.required(p,p,fixture),['tree','road','zoning'])
