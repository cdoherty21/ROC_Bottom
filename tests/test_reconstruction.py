import math
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import world_reconstruction as recon


class ReconstructionTests(unittest.TestCase):
    def test_develop_searches_empty_spawn_before_downloading(self):
        before = {"area_revision":"r","mode":"spawn","undiscovered_chunks":["256:0:0"],
                  "batch":[],"saved_ids":[]}
        after = dict(before, undiscovered_chunks=[], batch=["123"])
        saved = dict(after, batch=[], saved_ids=["123"])
        state = {"warnings":[],"downloaded":0,"bytes":0,"created":0}
        with patch.object(recon,"STATE",state), patch.object(recon,"require_scope"), \
             patch.object(recon,"geometry",return_value=[]), \
             patch.object(recon.photos,"scope",return_value=({"revision":"r"},(0,0))), \
             patch.object(recon.asset_sources,"mapillary_token",return_value="fake"), \
             patch.object(recon.photos,"discover_chunk") as discover, \
             patch.object(recon.photos,"plan",side_effect=[after,saved]), \
             patch.object(recon.photos,"fetch_one",return_value=123) as fetch, \
             patch.object(recon.photos,"advance_batch"), patch.object(recon.photos,"enrich"), \
             patch.object(recon,"source_window",return_value=["123"]), \
             patch.object(recon,"prepare") as prepare, patch.object(recon,"advance_sources"):
            recon.work(before)
            discover.assert_called_once_with("256:0:0")
            fetch.assert_called_once_with("123",(0,0),"fake")
            prepare.assert_called_once_with(saved,[])
            self.assertEqual(state["downloaded"],1)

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


    def test_rectification_density_matches_wall_axes(self):
        import numpy as np
        from PIL import Image
        meta={"camera_type":"perspective","exif_orientation":1,
              "camera_parameters":[.5,0,0],"computed_rotation":[math.pi/2,0,0]}
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"input.jpg"
            Image.fromarray(np.zeros((600,800,3),dtype=np.uint8)).save(path)
            with patch.object(recon,"wall_enu",return_value=[(-4,10),(4,10)]):
                _,dims=recon.rectify(path,[0,0,8,0],(0,0),2,meta)
                self.assertEqual(dims,[320,80])

    def test_photo_window_advances_and_retry_considers_later_sources(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(recon,"folder",return_value=Path(tmp)/"drafts"), patch.object(recon,"MAX_IMAGES",2):
            p={"area_revision":"test","saved_ids":["a","b","c","d","e"]}
            self.assertEqual(recon.source_window(p),["a","b"])
            recon.advance_sources(p)
            self.assertEqual(recon.source_window(p),["c","d"])
            recon.advance_sources(p)
            self.assertEqual(recon.source_window(p),["e","a"])
            self.assertEqual(recon.source_window(dict(p,retry_target=["chunk","building",0])),p["saved_ids"])

    def test_incomplete_geometry_not_counted_as_complete(self):
        import json
        with tempfile.TemporaryDirectory() as tmp, patch.object(recon.store,"ROOT",Path(tmp)):
            root=Path(tmp)/"exports"/"downtown"
            (root/"ue5").mkdir(parents=True)
            (root/"blender").mkdir()
            (root/"ue5"/"manifest.json").write_text(json.dumps({"snapshot":"snap"}))
            (root/"blender"/"input.json").write_text(json.dumps({"chunks":[{"id":"256:0:0","buildings":[{"asset":{"id":"a"}}]}]}))
            with self.assertRaisesRegex(ValueError,"lack matching geometry"):
                recon.geometry({"snapshot":"snap","chunks":["256:0:0","256:1:0"]})

    def test_rejected_source_is_wall_specific(self):
        records=[{"chunk":"c","building":"b","wall":0,"image_id":"a","status":"rejected"},
                 {"chunk":"c","building":"b","wall":1,"image_id":"b","status":"rejected"}]
        self.assertEqual(recon.rejected_sources(records,("c","b",0)),{"a"})

    def test_quality_rejects_blank(self):
        import io
        from PIL import Image
        out=io.BytesIO()
        Image.new("RGB",(80,80),(255,255,255)).save(out,format="JPEG")
        with self.assertRaises(ValueError):
            recon.quality(out.getvalue())


if __name__=="__main__":
    unittest.main()

