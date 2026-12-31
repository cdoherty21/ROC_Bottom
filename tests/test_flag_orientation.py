"""All American flag cloth paths share the same hoist/top coordinates."""
import gzip
import json
from pathlib import Path
import sys
import unittest

from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools' / 'photoreal'))
import scene
import deco
import streetlife
from sites import keating, liftbridge


class FlagOrientationTests(unittest.TestCase):
    def corners(self, make, expected_top, expected_bottom, expected_fly):
        s = scene.Scene()
        make(s)
        selected = [i for i, m in enumerate(s.M) if m == scene.MAT['flag']]
        self.assertTrue(selected)
        p = np.concatenate([s.P[i] for i in selected]); uv = np.concatenate([s.UV[i] for i in selected])
        for u, v, expect in ((0, 1, expected_top), (0, 0, expected_bottom), (1, 1, expected_fly)):
            actual = p[np.isclose(uv[:, 0], u) & np.isclose(uv[:, 1], v)]
            self.assertGreater(len(actual), 0)
            self.assertTrue(np.allclose(actual.mean(0), expect, atol=.02), (actual, expect))
        # Reverse face is the same physical cloth; its canton mirrors naturally,
        # not a second upside-down graphic. All authored UV values are in range.
        self.assertTrue((uv >= 0).all() and (uv <= 1).all())
        return p, uv

    def test_wall_mounted_flag(self):
        d = np.array([0, -.72, .69]); a = np.array([10., 20., 30.]); top = a+d*2.62
        p, uv = self.corners(lambda s: scene.flag(s, *a), top, top-d*1.25,
            top+np.array([.16+.13*np.sin(7)+.05*np.sin(17), -.10+.25*2.1*.25+.05*np.sin(9), -2.1*.93]))
        self.assertGreater(p[uv[:, 1] == 1, 2].mean(), p[uv[:, 1] == 0, 2].mean())

    def test_deco_wall_flags(self):
        s = scene.Scene(); w = scene.Wall(s, (0, 0, 0), (1, 0, 0))
        a, b = w.pt(3., 4., .3), w.pt(3., 7.1, 3.)
        top = a+(b-a)*.98; bottom = a+(b-a)*.5+w.u*(.12*np.sin(7))
        fly = top+np.array([0, 0, -1.9])+w.u*(.12*np.sin(1))
        self.corners(lambda s: deco.flags(scene.Wall(s, (0, 0, 0), (1, 0, 0)), [3.], 4.), top, bottom, fly)

    def test_vertical_flagpole(self):
        f = lambda i, j: np.array([1+.08+3*i*.95, 2+.16*np.sin(i*12*.9+j*4*.35)*min(1, i*4), 18-.25-1.75*j-.35*i**1.5+.05*np.sin(i*12*.8)])
        self.corners(lambda s: keating.flagpole(s, 1, 2), f(0, 0), f(0, 1), f(1, 0))

    def test_fairport_liftbridge(self):
        f = lambda i, j: np.array([1+.03+1.7*i*.93, 2-.35*i+.11*np.sin(i*8*1.3)*min(1, i*4), 3-1.*j-.16*i**1.5])
        self.corners(lambda s: liftbridge.banner(s, 1, 2, 3), f(0, 0), f(0, 1), f(1, 0))

    def test_murphys_american_and_irish_flags(self):
        s = scene.Scene(); w = scene.Wall(s, (0, 0, 0), (1, 0, 0)); a=w.pt(3, 4, .02); d=w.n*.66+np.array([0,0,.72]); d/=np.linalg.norm(d)
        f=lambda h,u:a+d*(1.65*(.4+.57*h))+w.u*(.07*np.sin(u*6+h*5)*u)-w.n*.16*u*(1-h)+np.array([0,0,-u*(.86+.1*np.sin(h*4))])
        self.corners(lambda s: streetlife.flag(scene.Wall(s, (0,0,0), (1,0,0)), 3, 4, 'us'), f(1,0), f(0,0), f(1,1))
        streetlife.flag(w, 3, 4, 'ie')
        for m in ('green','white','conered'): self.assertEqual(s.M.count(scene.MAT[m]), 32)
        self.assertNotIn(scene.MAT['flag'], s.M)

    def test_original_bitmap_has_thirteen_stripes_fifty_stars(self):
        im = np.asarray(Image.open(ROOT/'web'/'sibley'/'flag_c.jpg').convert('RGB'))[..., ::-1]
        h,w=im.shape[:2]; stripes=im[(np.arange(13)*h/13+h/26).astype(int), int(w*.75)]
        red = stripes[:,2].astype(int) > stripes[:,0].astype(int)+30
        self.assertEqual(red.tolist(), [i % 2 == 0 for i in range(13)])
        # Isolate the white star components within the blue canton, excluding
        # the outer borders to keep JPEG transition pixels out of the count.
        canton = im[:h*7//13, :int(w*.4)]
        white = np.all(canton > 185, axis=2).astype('uint8')
        points=set(map(tuple, np.argwhere(white))); sizes=[]
        while points:
            todo=[points.pop()]; size=0
            while todo:
                y,x=todo.pop(); size+=1
                for p in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)):
                    if p in points: points.remove(p); todo.append(p)
            sizes.append(size)
        self.assertEqual(sum(a > 50 for a in sizes), 50)

    def test_legacy_static_mesh_needs_versioned_fix(self):
        base=ROOT/'web'/'sibley'; meta=json.loads((base/'scene.json').read_text()); self.assertNotIn('flagUVVersion', meta)
        data=np.frombuffer(gzip.decompress((base/'mesh.bin.gz').read_bytes()), dtype=np.dtype([('p','<f4',3),('uv','<f4',2),('rest','V16')]))
        g=next(g for g in meta['groups'] if g['mat']=='flag'); a=data[g['start']*4:(g['start']+g['count'])*4]
        p,uv=a['p'],a['uv']; top=p[np.all(np.isclose(uv,[0,0]),axis=1),2]; bottom=p[np.all(np.isclose(uv,[0,1]),axis=1),2]
        self.assertGreater(top.mean(),bottom.mean())
        self.assertIn('if (!meta.flagUVVersion)', (ROOT/'web/app.js').read_text())

if __name__ == '__main__': unittest.main()
