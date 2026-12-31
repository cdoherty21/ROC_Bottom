"""Test the exact source dialogue, manifest, and bundled assets, no AI model needed."""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

@unittest.skipUnless(shutil.which("node"), "Node.js required")
class TestActOneVoice(unittest.TestCase):
    def test_voice_coverage(self):
        subprocess.run(["node", "tests/test_act_one_voice.mjs"], cwd=ROOT, check=True)
