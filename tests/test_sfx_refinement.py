import unittest,shutil,subprocess
from pathlib import Path
@unittest.skipUnless(shutil.which("node"),"Node.js required")
class SFXRefinement(unittest.TestCase):
    def test_refinements(self):
        subprocess.run(["node","tests/test_sfx_refinement.mjs"],cwd=Path(__file__).resolve().parents[1],check=True)
