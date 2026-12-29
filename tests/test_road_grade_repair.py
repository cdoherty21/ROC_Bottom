import base64, gzip, json, tempfile, unittest
from pathlib import Path
import numpy as np
from shapely.geometry import LineString
from tools.road_grade_repair import profile,repair

class GradeRepairTest(unittest.TestCase):
    def test_real_valley_required(self):
        road=LineString([(0,0),(100,0)])
        # Measured approaches outside a bad plateau, but not an arbitrary flat road.
        self.assertIsNotNone(profile(lambda x,y:0 if abs(x-50)>8 else 6,road,50,6,12,6))
        self.assertIsNone(profile(lambda x,y:6,road,50,6,12,6))
        self.assertIsNone(profile(lambda x,y:0,road,1,6,12,6))
    def test_packed_correction_is_idempotent(self):
        def put(p,d):p.write_bytes(gzip.compress(json.dumps(d).encode()))
        with tempfile.TemporaryDirectory() as tmp:
            r=Path(tmp);(r/'chunks').mkdir();(r/'detail').mkdir()
            f=[{'id':'upper','kind':'road','tags':{'highway':'primary','bridge':'yes','layer':'1','lanes':'2'},'points':[[100,100],[156,100]]},
               {'id':'lower','kind':'road','tags':{'highway':'motorway','lanes':'2'},'points':[[128,0],[128,256]]},
               {'id':'osm-way-109160719','kind':'road','tags':{'highway':'footway','bridge':'yes','layer':'1'},'points':[[112,190],[144,190]]}]
            put(r/'chunks/256_0_0.json.gz',{'id':'256:0:0','features':f,'streets':[]})
            grid=np.zeros((129,129),dtype='<i2')
            grid[47:54,:]=600
            hydro={'bridges':[{'id':'upper','kind':'road','width':9,'name':'upper','points':[[100,100,6],[156,100,6]],'piers':[]},
                              {'id':'osm-way-109160719','kind':'path','width':3.5,'name':'skyway','points':[[112,190,0],[144,190,0]],'piers':[]}]}
            d={'id':'256:0:0','n':129,'grid':2,'terrain_cm':base64.b64encode(grid.tobytes()).decode(),'hydro':hydro}
            p=r/'detail/256_0_0.json.gz';put(p,d)
            report=repair(r);self.assertGreater(report['terrain_cells_corrected'],0);self.assertEqual(len(report['crossings']),1)
            out=json.loads(gzip.decompress(p.read_bytes()))
            a=np.frombuffer(base64.b64decode(out['terrain_cm']),dtype='<i2').reshape(129,129)
            self.assertLess(a[50,64],50)
            self.assertEqual(a[50,12],600) # unaffected terrain outside the lower road
            self.assertEqual(out['hydro']['bridges'][0]['points'][0][2],6)
            self.assertEqual(out['hydro']['bridges'][1]['kind'],'skyway')
            self.assertEqual(out['hydro']['bridges'][1]['points'][0][2],18.67)
            check=p.read_bytes();self.assertEqual(repair(r),report);self.assertEqual(p.read_bytes(),check)
