"""Source-backed missing regional deck recovery: no terrain/route mutation."""
import base64
import gzip
import json
import tempfile
import unittest
from pathlib import Path
import numpy as np
from shapely.geometry import LineString,box
from shapely.strtree import STRtree
from collections import Counter
from tools.pack_regional_bridges import pack, span_profile, sample, keypt

def write(p,d):p.write_bytes(gzip.compress(json.dumps(d).encode()))
def read(p):return json.loads(gzip.decompress(p.read_bytes()))
def road(id,pts,**tags):
    return {'id':id,'kind':'road','points':pts,'tags':{'highway':'residential',**tags}}
class RegionalBridgeTest(unittest.TestCase):
    def test_exact_geometry_native_approach_and_clearance(self):
        # A mapped road span crosses two terrain tiles at the native border.
        # Approach endpoint support is identical to road lift. Lower road clear.
        z=np.zeros((33,33),dtype=float);z[:,0:10]=5;z[:,19:]=5
        terrain={(0,0):(z,8,True)}
        f=road('mapped',[[48,120],[100,121],[176,120]],bridge='yes',layer='1',lanes='2')
        # The source DEM lies at 0 beneath the span except at the abutments.
        low=[LineString([(124,70),(124,180)])]
        result,why=span_profile(f,terrain,box(0,0,256,256),{},Counter(),low,STRtree(low))
        self.assertIsNone(why);self.assertIsNotNone(result)
        self.assertEqual(result['points'][0],[48,120,5.16]);self.assertEqual(result['points'][-1],[176,120,5.16])
        self.assertIn([100,121,5.16],result['points'])
        self.assertEqual(result['evidence']['geometry'],'mapped OSM')
        self.assertTrue(result['evidence']['not_surveyed'])

    def test_reject_unsupported_underpass_and_boundary(self):
        terrain={(0,0):(np.zeros((33,33)),8,True)}
        f=road('mapped',[[48,120],[176,120]],bridge='yes',layer='1')
        low=[LineString([(124,70),(124,180)])]
        self.assertEqual(span_profile(f,terrain,box(0,0,256,256),{},Counter(),low,STRtree(low))[1],'unresolved_underpass_clearance')
        self.assertEqual(span_profile(f,terrain,box(0,0,100,256),{},Counter(),[],None)[1],'boundary_partial')
        degree=Counter({keypt(f['points'][0],'1'):2})
        self.assertEqual(span_profile(f,terrain,box(0,0,256,256),{},degree,[],None)[1],'unanchored_span_junction')

    def test_publication_only_stable_memberships(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);(p/'detail').mkdir();(p/'chunks').mkdir()
            write(p/'regions.json.gz',{'outline':[[[[0,0],[512,0],[512,256],[0,256],[0,0]]]]})
            f=road('mapped',[[230,128],[260,129],[282,128]],bridge='yes',layer='1',lanes='2')
            existing={'id':'hand-authored','kind':'road','points':[[10,20,1],[20,20,1]],'width':7}
            for cx in (0,1):
                tid=f'256:{cx}:0';fn=f'256_{cx}_0.json.gz'
                raw=base64.b64encode(np.zeros((33,33),dtype='<i2').tobytes()).decode()
                data={'id':tid,'grid':8,'n':33,'origin':[cx*256,0],'terrain_cm':raw,'coarseTerrain':True,
                      'hydro':{'version':2,'grid':8,'n':33,'origin':[cx*256,0],'water':None,'bridges':[existing] if cx==0 else []}}
                write(p/'detail'/fn,data);write(p/'chunks'/fn,{'id':tid,'features':[f],'streets':[]})
            original={f:read(f)['terrain_cm'] for f in (p/'detail').glob('*.gz')}
            chunks={f:f.read_bytes() for f in (p/'chunks').glob('*.gz')}
            r=pack(p);self.assertEqual(r['estimated_decks_added'],1);self.assertEqual(r['tiles_enriched'],2)
            d0=read(p/'detail'/'256_0_0.json.gz');d1=read(p/'detail'/'256_1_0.json.gz')
            self.assertIn(existing,d0['hydro']['bridges'])
            b=next(b for b in d0['hydro']['bridges'] if b['id']=='mapped')
            self.assertIn(b,d1['hydro']['bridges'])
            self.assertEqual(b['points'][0],[230,128,.16]);self.assertEqual(b['points'][-1],[282,128,.16])
            self.assertEqual(original,{f:read(f)['terrain_cm'] for f in original})
            self.assertEqual(chunks,{f:f.read_bytes() for f in chunks})
            hashes={f:f.read_bytes() for f in original}
            self.assertEqual(pack(p),r);self.assertEqual(hashes,{f:f.read_bytes() for f in hashes})

if __name__=='__main__':unittest.main()

class UnresolvedRouteTest(unittest.TestCase):
    def test_only_exact_source_grade_separated_records_flagged(self):
        from tools.pack_regional_bridges import flag_unresolved_routes
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp);way=road('bridge',[[0,0],[10,0]],bridge='yes',layer='1')
            other=road('road',[[0,0],[10,0]])
            far=road('bridge-other',[[0,1],[10,1]],bridge='yes',layer='1')
            rows={'roads':[way,other,far]};write(p/'roads.json.gz',rows)
            flags=flag_unresolved_routes(p,{'bridge':way},[{'id':'bridge'}])
            actual=read(p/'roads.json.gz')['roads']
            self.assertEqual(flags,{'flagged_records':1,'unmatched_ids':[]})
            self.assertEqual([x['points'] for x in actual],[x['points'] for x in rows['roads']])
            self.assertEqual(actual[0]['tags']['roc_deck_unresolved'],'yes')
            self.assertEqual(actual[1:],rows['roads'][1:])
