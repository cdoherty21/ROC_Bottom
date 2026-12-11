import unittest
import world_orthofacade as ortho


class OrthoFacadeTests(unittest.TestCase):
    def test_exact_and_reverse(self):
        self.assertIs(ortho.endpoint_match((0,0),(10,0),[0,0,10,0]),False)
        self.assertIs(ortho.endpoint_match((10,0),(0,0),[0,0,10,0]),True)
        self.assertIsNone(ortho.endpoint_match((0,0),(5,0),[0,0,10,0]))
        self.assertIsNone(ortho.endpoint_match((0,2),(10,2),[0,0,10,0]))

    def test_gate(self):
        w = dict(length_m=10,height_used_m=5,confidence=.9,unknown_share=.01,
                 tier="A",n_pieces=1,extent=dict(s_l=0,s_r=10),views=[{"pano":"1"}])
        self.assertTrue(ortho.eligible(w))
        for changes in (dict(tier="C"),dict(unknown_share=.5),dict(n_pieces=2),
                        dict(confidence=float("nan")),dict(extent=dict(s_l=2,s_r=10)),
                        dict(views=[])):
            self.assertFalse(ortho.eligible(dict(w,**changes)))

    def test_redaction(self):
        result = ortho.sanitize("MLY|123|abc https://example.test/?token=secret", "MLY|123|abc")
        self.assertNotIn("MLY",result)
        self.assertNotIn("secret",result)


if __name__ == "__main__":
    unittest.main()
