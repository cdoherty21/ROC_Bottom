"""Regression for the Pages artifact propagation gate, without network or GitHub credentials."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

WORKFLOW = Path(__file__).resolve().parent.parent / ".github/workflows/pages.yml"


@unittest.skipUnless(shutil.which("bash") and os.name != "nt", "Bash gate runs on Ubuntu")
class PagesGate(unittest.TestCase):
    def run_gate(self, scenario):
        text = WORKFLOW.read_text()
        step = text.split("      - name: Wait for Pages artifact to become visible\n", 1)[1]
        code = step.split("        run: |\n", 1)[1].split("\n      - name:", 1)[0]
        code = "\n".join(line[10:] for line in code.splitlines())
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            for name, body in {
                "sleep": "#!/bin/bash\nexit 0\n",
                "gh": """#!/bin/bash
case "$*" in
  *"name=github-pages-test"*) echo 42 ;;
  *)
    n=$(cat "$COUNT_FILE" 2>/dev/null || echo 0)
    n=$((n+1)); echo "$n" > "$COUNT_FILE"
    case "$SCENARIO" in
      lag) if [ "$n" -ge 3 ]; then echo 42; fi ;;
      stale) echo 17 ;;
      flip) if [ "$((n % 2))" -eq 1 ]; then echo 42; fi ;;
    esac
    ;;
esac
""",
            }.items():
                file = root / name
                file.write_text(body)
                file.chmod(0o755)
            env = {**os.environ, "PATH": folder + os.pathsep + os.environ["PATH"],
                   "ARTIFACT_ID": "42", "ARTIFACT_NAME": "github-pages-test",
                   "GITHUB_REPOSITORY": "owner/repo", "GITHUB_RUN_ID": "1",
                   "SCENARIO": scenario, "COUNT_FILE": str(root / "count")}
            return subprocess.run(["bash", "-e", "-c", code], env=env,
                                  capture_output=True, text=True, timeout=10)

    def test_waits_until_both_listings_stable(self):
        result = self.run_gate("lag")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("twice in both listings", result.stdout)

    def test_wrong_or_flapping_artifact_fails(self):
        for scenario in ("stale", "flip"):
            with self.subTest(scenario=scenario):
                self.assertNotEqual(self.run_gate(scenario).returncode, 0)
