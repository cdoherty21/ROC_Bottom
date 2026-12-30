"""Validate generated native mesh files and public source asset boundaries."""
import json, struct, pathlib, hashlib, unittest
import numpy as np
ROOT=pathlib.Path(__file__).resolve().parents[2]
DIR=ROOT/'models/people'
class NativeAssets(unittest.TestCase):
 def test_models(self):
  manifest=json.loads((DIR/'manifest.json').read_text())
  self.assertEqual(set(manifest),{'native-male','native-female'})
  for key,s in manifest.items():
   b=(DIR/(key+'.glb')).read_bytes()
   self.assertEqual(hashlib.sha256(b).hexdigest(),s['sha256'])
   n=struct.unpack_from('<I',b,12)[0];d=json.loads(b[20:20+n]);start=28+n
   self.assertEqual(len(d['skins'][0]['joints']),65)
   self.assertLess(s['triangles'],35000)
   for image in d['images']:
    self.assertTrue((DIR/image['uri']).is_file())
    self.assertNotIn('/',image['uri'])
   for m in d['meshes']:
    a=m['primitives'][0]['attributes']
    ac=d['accessors'][a['WEIGHTS_0']];v=d['bufferViews'][ac['bufferView']]
    w=np.frombuffer(b,dtype='<f4',offset=start+v.get('byteOffset',0)+ac.get('byteOffset',0),count=ac['count']*4).reshape(-1,4)
    self.assertTrue(np.isfinite(w).all())
    self.assertTrue(np.allclose(w.sum(1),1,atol=1e-4))
    ac=d['accessors'][a['JOINTS_0']];v=d['bufferViews'][ac['bufferView']]
    j=np.frombuffer(b,dtype='<u2',offset=start+v.get('byteOffset',0)+ac.get('byteOffset',0),count=ac['count']*4)
    self.assertLess(j.max(),65)
   self.assertTrue({'skin','hoodie','jeans','shoe','eyes','hair','brows'}.issubset({m['name'] for m in d['materials']}))
  self.assertLess(sum(p.stat().st_size for p in DIR.iterdir() if p.is_file()),5_000_000)
if __name__=='__main__':unittest.main()
