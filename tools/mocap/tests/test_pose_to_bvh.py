import unittest
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
from pose_to_bvh import BONES, REQUIRED, solve, repair_landmarks, bvh_text, between
from scipy.spatial.transform import Rotation

def fixture(frames=18):
    p=np.zeros((frames,33,3))
    # canonical BVH frontal figure, inverse axis conversion below
    coords={0:(0,.49,.06),7:(.065,.49,0),8:(-.065,.49,0),
           11:(.20,.34,0),12:(-.20,.34,0),13:(.49,.34,0),14:(-.49,.34,0),
           15:(.74,.34,0),16:(-.74,.34,0),19:(.82,.34,0),20:(-.82,.34,0),
           23:(.095,0,0),24:(-.095,0,0),25:(.095,-.47,0),26:(-.095,-.47,0),
           27:(.095,-.89,0),28:(-.095,-.89,0),31:(.095,-.935,.13),32:(-.095,-.935,.13)}
    for i,v in coords.items(): p[:,i]=v
    p*=np.array([1,-1,-1])
    return p,np.ones((frames,33))

class PoseTests(unittest.TestCase):
    def test_opposite_vector(self):
        np.testing.assert_allclose(between([1,0,0],[-1,0,0]).apply([1,0,0]),[-1,0,0],atol=1e-8)
    def test_gap_repair(self):
        p,c=fixture(); c[2:4,11]=0; p[2:4,11]=np.nan
        fixed,d=repair_landmarks(p,c,max_gap=2)
        self.assertEqual(d["interpolated_landmarks"],2)
        self.assertTrue(np.isfinite(fixed).all())
        with self.assertRaisesRegex(ValueError,"missing frames"):
            repair_landmarks(p,c,max_gap=1)
        c[0,11]=0
        with self.assertRaisesRegex(ValueError,"boundary"):
            repair_landmarks(p,c)
    def test_rest_and_motion(self):
        p,c=fixture()
        root,rot,d=solve(p,c,30)
        out=bvh_text(root,rot,30)
        self.assertIn("ROOT Hips",out)
        self.assertIn("JOINT LeftToeBase",out)
        self.assertIn("Frames: 18",out)
        rows=out.split("Frame Time: ")[1].splitlines()[1:]
        self.assertEqual(len(rows),18)
        for row in rows:
            self.assertEqual(len(row.split()),3+3*len(BONES))
            self.assertTrue(np.isfinite([float(x) for x in row.split()]).all())
        np.testing.assert_allclose(root[:,[0,2]],0)
        self.assertGreater(root[0,1],.8)
        self.assertAlmostEqual(d["candidate_foot_speed_after_m_s"],0)
        # Move left elbow/wrist/finger from T-pose toward forward/down.
        p[8:,13,2]=-.15; p[8:,15,2]=-.3; p[8:,19,2]=-.36
        _,r,_=solve(p,c,30)
        self.assertGreater((r[-1]["LeftArm"]*r[0]["LeftArm"].inv()).magnitude(),.2)
    def test_optional_missing(self):
        p,c=fixture()
        c[:,[0,7,8,19,20,31,32]]=0
        p[:,[7,8,19,20,31,32]]=np.nan
        _,rot,d=solve(p,c,30)
        self.assertEqual(d["optional_endpoint_fallbacks"],18*6)
        self.assertEqual(len(rot),18)
    def test_bounded_contact_lock(self):
        p,c=fixture(40)
        p[:,[25,26,27,28,31,32],0]+=np.linspace(0,.10,len(p))[:,None]
        root,rot,d=solve(p,c,30,foot_lock=True)
        self.assertLessEqual(d["horizontal_correction_max_m"],.080001)
        self.assertGreater(d["horizontal_correction_max_m"],0)
        self.assertLess(d["candidate_horizontal_speed_after_m_s"],d["candidate_horizontal_speed_before_m_s"])
        self.assertLessEqual(d["candidate_foot_speed_after_m_s"],d["candidate_foot_speed_before_m_s"]+1e-8)
        self.assertLessEqual(d["candidate_floor_residual_mean_m"],d["candidate_floor_residual_before_m"]+1e-8)
    def test_missing_clip(self):
        p,c=fixture(); c[:]=0
        with self.assertRaises(ValueError): solve(p,c,30)

if __name__=="__main__":
    unittest.main()
