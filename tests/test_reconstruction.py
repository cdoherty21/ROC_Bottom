import math
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_reconstruction as recon


class ReconstructionTests(unittest.TestCase):
    def test_camera_projection(self):
        import numpy as np
        meta={"camera_type":"perspective","exif_orientation":1,
              "camera_parameters":[.5,0,0],"computed_rotation":[math.pi/2,0,0]}
        xy=recon.project([[0,10,0],[2,10,0],[0,10,2]],meta,800,600)
        np.testing.assert_allclose(xy,[[399.5,299.5],[479.5,299.5],[399.5,219.5]],atol=1e-6)
        with self.assertRaises(ValueError):
            recon.project([[0,-10,0]],meta,800,600)
        with self.assertRaises(ValueError):
            recon.project([[0,10,0]],dict(meta, camera_type="spherical"),800,600)

    def test_rectification_preserves_real_pixel_colors(self):
        import io
        import numpy as np
        from PIL import Image
        meta={"camera_type":"perspective","exif_orientation":1,
              "camera_parameters":[.5,0,0],"computed_rotation":[math.pi/2,0,0]}
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"input.jpg"
            arr=np.zeros((600,800,3),dtype=np.uint8)
            arr[:,:400]=[200,30,20]
            arr[:,400:]=[20,30,200]
            Image.fromarray(arr).save(path,quality=95)
            with patch.object(recon,"wall_enu",return_value=[(-4,10),(4,10)]):
                raw,dims=recon.rectify(path,[0,0,8,0],(0,0),5,meta)
                result=np.asarray(Image.open(io.BytesIO(raw)))
                self.assertEqual(list(result.shape[:2][::-1]),dims)
                self.assertGreater(result[20,20,0],150)
                self.assertGreater(result[20,-20,2],150)
                with self.assertRaises(ValueError):
                    recon.rectify(path,[0,0,8,0],(0,0),100,meta)

    def test_mapped_wall_occlusion(self):
        target={"id":"target","walls":[[0,10,10,10]]}
        blocker={"id":"block","walls":[[0,5,10,5]]}
        rows=[("256:0:0",target),("256:0:0",blocker)]
        with patch.object(recon,"camera_xy",return_value=(5,0)):
            self.assertTrue(recon.blocked_view(target["walls"][0],(0,0),{},recon.mapped_wall_segments(rows),("256:0:0","target",0)))
            self.assertFalse(recon.blocked_view(target["walls"][0],(0,0),{},recon.mapped_wall_segments(rows[:1]),("256:0:0","target",0)))

    def test_scope_and_review_guard(self):
        with patch.object(recon.development,"current",return_value={"revision":"new"}):
            with self.assertRaises(ValueError):
                recon.require_scope({"area_revision":"old"})
        with self.assertRaises(ValueError):
            recon.approve("not-an-id",False)


if __name__=="__main__":
    unittest.main()
