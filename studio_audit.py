"""Local, non-repairing ROC Studio diagnostics. No downloads or paid services."""
import ast
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from contextlib import closing

import world_store as store

APP = Path(__file__).resolve().parent
LOCK = threading.Lock()
STATE = {"state": "idle", "checks": []}
JS_TESTS = ("test_stream.js", "test_controls.js", "test_controls_menu.js",
            "test_play.js", "test_panel.js", "test_region_map.js", "test_play3d_syntax.js")


def status():
    with LOCK:
        return dict(STATE, checks=[dict(c) for c in STATE["checks"]])


def _record(name, state, detail):
    with LOCK:
        STATE["checks"].append({"name": name, "state": state, "detail": str(detail)[:1800]})


def _run(name, args, env, stdin=None, timeout=60):
    try:
        result = subprocess.run(args, cwd=APP, env=env, input=stdin,
                                capture_output=True, text=True, errors="replace", timeout=timeout)
        output = (result.stdout + "\n" + result.stderr).strip()
        _record(name, "pass" if result.returncode == 0 else "fail",
                output[-1500:] or ("Exit code " + str(result.returncode)))
    except subprocess.TimeoutExpired:
        _record(name, "fail", "Timed out; test stopped.")
    except OSError:
        _record(name, "skip", "Required executable unavailable.")


def _audit():
    try:
        with tempfile.TemporaryDirectory(prefix="roc-audit-") as temp:
            env = dict(os.environ, ROC_WORLD_ROOT=temp, ROC_NO_LOGON_RESUME="1",
                       PYTHONDONTWRITEBYTECODE="1")
            errors = []
            paths = [*APP.glob("*.py"), *(APP / "tools").glob("*.py"),
                     *(APP / "tests").glob("*.py")]
            for path in paths:
                try:
                    ast.parse(path.read_text(encoding="utf-8-sig"), filename=path.name)
                except (OSError, SyntaxError, UnicodeError) as exc:
                    errors.append(path.name + ": " + str(exc))
            _record("Python syntax", "fail" if errors else "pass",
                    "\n".join(errors) or f"{len(paths)} source files parsed.")
            html = (APP / "studio.html").read_text(encoding="utf-8")
            panel = (APP / "world_panel.js").read_text(encoding="utf-8")
            ids = re.findall(r'\bid="([^"]+)"', html)
            missing = set(re.findall(r"(?:el|getElementById)\('([^']+)'\)", panel)) - set(ids)
            duplicates = {i for i in ids if ids.count(i) > 1}
            _record("Studio control wiring", "fail" if missing or duplicates else "pass",
                    f"Missing IDs: {sorted(missing)}; duplicate IDs: {sorted(duplicates)}"
                    if missing or duplicates else f"{len(ids)} unique Studio controls.")
            _run("Studio backend import", [sys.executable, "-c", "import studio; print('Backend imports OK')"], env)
            workbench=(APP / "studio_workbench.html").read_text(encoding="utf-8")
            workbench_js=(APP / "studio_workbench.js").read_text(encoding="utf-8")
            wb_ids=re.findall(r'\bid="([^"]+)"',workbench)
            wb_missing=set(re.findall(r"\$\('([^']+)'\)",workbench_js))-set(wb_ids)
            wb_duplicates={i for i in wb_ids if wb_ids.count(i)>1}
            _record("Asset workbench control wiring","fail" if wb_missing or wb_duplicates else "pass",
                    f"Missing IDs: {sorted(wb_missing)}; duplicate IDs: {sorted(wb_duplicates)}" if wb_missing or wb_duplicates else f"{len(wb_ids)} unique workbench controls.")
            _run("Full Python regression suite", [sys.executable,"-m","unittest","discover","-s","tests","-v"],env,timeout=240)
            node = shutil.which("node")
            if node:
                for name in ("world_panel.js", "world.js", "controls.js", "play.js", "play3d.js", "studio_workbench.js"):
                    source = APP / name
                    if source.is_file():
                        _run("JavaScript: " + name, [node, "--input-type=module", "--check"],
                             env, source.read_text(encoding="utf-8"))
                for name in JS_TESTS:
                    _run("Regression: " + name, [node, str(Path("tests") / name)], env)
            else:
                _record("JavaScript and browser logic tests", "skip", "Node.js is not installed. Python and storage checks still ran.")
        snapshot = store.active()
        if snapshot:
            with closing(store.database(snapshot)) as db:
                rows = db.execute("PRAGMA quick_check").fetchall()
            _record("Active world database", "pass" if rows == [("ok",)] else "fail",
                    "SQLite integrity check passed." if rows == [("ok",)] else "SQLite reported integrity errors.")
        else:
            _record("Active world database", "warn", "No valid active snapshot found.")
        root = store.ROOT / "exports" / "downtown"
        manifest = root / "ue5" / "manifest.json"
        if manifest.is_file():
            data = json.loads(manifest.read_text(encoding="utf-8"))
            current = bool(snapshot and data.get("snapshot") == snapshot)
            ok = data.get("tools", {}).get("blender", {}).get("status") == "ok"
            _record("Downtown export compatibility", "pass" if current and ok else "warn",
                    "Matches active snapshot; Blender export reported success." if current and ok
                    else "Export missing a successful Blender result or belongs to a different snapshot.")
        else:
            _record("Downtown export compatibility", "warn", "No downtown export manifest; no exported mesh validation.")
        _record("Photographic accuracy", "skip", "Requires real reference images and matched in-game visual review. This audit cannot certify photorealism.")
    except Exception as exc:
        _record("Audit execution", "fail", type(exc).__name__ + ": " + str(exc))
    finally:
        with LOCK:
            STATE["state"] = "complete"
            STATE["finished_at"] = time.time()


def start():
    with LOCK:
        if STATE["state"] == "running":
            return False
        STATE.clear()
        STATE.update(state="running", checks=[], started_at=time.time())
    threading.Thread(target=_audit, daemon=True, name="roc-audit").start()
    return True
