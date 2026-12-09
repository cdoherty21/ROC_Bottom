"""Local ROC Studio -> Unreal Editor automation for the approved Liberty Pole scope."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import threading
import sys
import time
import uuid

import world_store as store
import world_development as development
import world_export as exporter
import world_detail as detail
import world_facades as facades
import world_asset_match
import world_visual_match
from downloader import atomic_write

APP = Path(__file__).resolve().parent
LOCK = threading.RLock()
STATE = {"state": "idle", "message": ""}
PROCESS = None
NO_WINDOW = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0


def root():
    return store.ROOT / "unreal-builds"


def settings():
    try:
        value = json.loads((root() / "connection.json").read_text(encoding="utf-8"))
        return value if isinstance(value, dict) else {}
    except (OSError, ValueError):
        return {}


def save_connection(kind, value):
    if kind not in ("project", "editor") or not isinstance(value, str):
        raise ValueError("Invalid Unreal connection setting.")
    path = Path(value.strip().strip('"')).expanduser().resolve()
    if not path.is_file() or (kind == "project" and path.suffix.lower() != ".uproject") or (
            kind == "editor" and path.name.lower() != "unrealeditor.exe"):
        raise ValueError("Select an existing .uproject or UnrealEditor.exe file.")
    with LOCK:
        if busy() or (PROCESS and PROCESS.poll() is None):
            raise ValueError("Close Unreal and wait for active builds first.")
        config = settings()
        config[kind] = str(path)
        root().mkdir(parents=True, exist_ok=True)
        atomic_write(root() / "connection.json", json.dumps(config).encode())
    return status()


def choose_file(kind):
    if kind not in ("project", "editor"):
        raise ValueError("Unknown file type.")
    code = """import sys, tkinter as tk
from tkinter import filedialog
root = tk.Tk()
root.withdraw()
root.attributes('-topmost', True)
kind = sys.argv[1]
path = filedialog.askopenfilename(title='Select Unreal project' if kind == 'project' else 'Select UnrealEditor.exe', filetypes=[('Unreal project','*.uproject')] if kind == 'project' else [('Unreal Editor','UnrealEditor.exe')])
root.destroy()
print(path)
"""
    interpreter = Path(sys.executable)
    console = interpreter.with_name("python.exe")
    if interpreter.name.lower() == "pythonw.exe" and console.is_file():
        interpreter = console
    result = subprocess.run([str(interpreter), "-c", code, kind], capture_output=True,
                            text=True, timeout=180, creationflags=NO_WINDOW)
    if result.returncode:
        raise ValueError("File picker unavailable. Paste the full file path into Studio instead.")
    selected = result.stdout.strip()
    return save_connection(kind, selected) if selected else status()


def windows_registry(hive, key, value):
    if os.name != "nt":
        return None
    import winreg
    try:
        with winreg.OpenKey(getattr(winreg, hive), key) as handle:
            return winreg.QueryValueEx(handle, value)[0]
    except OSError:
        return None


def project_path():
    override = settings().get("project") or os.environ.get("ROC_UNREAL_PROJECT")
    documents = [Path.home() / "Documents", Path.home() / "OneDrive" / "Documents"]
    redirected = windows_registry("HKEY_CURRENT_USER",
        r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders", "Personal")
    if redirected:
        documents.insert(0, Path(os.path.expandvars(redirected)))
    candidates = [Path(override)] if override else [
        folder / "Unreal Projects" / "ROC_Bottom" / "ROC_Bottom.uproject" for folder in documents
    ]
    return next((p.resolve() for p in candidates if p.is_file() and p.suffix.lower() == ".uproject"), None)


def editor_path(project):
    override = settings().get("editor") or os.environ.get("ROC_UNREAL_EDITOR")
    if override:
        p = Path(override)
        return p.resolve() if p.is_file() and p.name.lower() == "unrealeditor.exe" else None
    if not project:
        return None
    association = str(json.loads(project.read_text(encoding="utf-8-sig")).get("EngineAssociation", ""))
    if os.name != "nt":
        return None
    base = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Epic Games"
    version = ".".join(association.split(".")[:2])
    folders = []
    registered = windows_registry("HKEY_LOCAL_MACHINE", r"SOFTWARE\EpicGames\Unreal Engine" + "\\" + version, "InstalledDirectory")
    custom = windows_registry("HKEY_CURRENT_USER", r"Software\Epic Games\Unreal Engine\Builds", association)
    folders.extend(Path(p) for p in (registered, custom) if p)
    installed = Path(os.environ.get("ProgramData", r"C:\ProgramData")) / "Epic" / "UnrealEngineLauncher" / "LauncherInstalled.dat"
    try:
        entries = json.loads(installed.read_text(encoding="utf-8-sig"))["InstallationList"]
        folders += [Path(entry["InstallLocation"]) for entry in entries
                    if entry.get("AppName", "").startswith("UE_") and
                    (not association or entry["AppName"].removeprefix("UE_") in (association, version)) and entry.get("InstallLocation")]
    except (OSError, ValueError, KeyError, TypeError):
        pass
    folders += [p for p in sorted(base.glob("UE_*"), reverse=True)
                if not association or p.name.removeprefix("UE_") in (association, version)]
    for folder in folders:
        exe = folder / "Engine" / "Binaries" / "Win64" / "UnrealEditor.exe"
        if exe.is_file():
            return exe.resolve()
    return None


def latest(project):
    try:
        data = json.loads((root() / "latest.json").read_text(encoding="utf-8"))
        if data["project"] != str(project) or not data["map"].startswith("/Game/ROCGenerated/"):
            return None
        if not (project.parent / "Content" / (data["map"].removeprefix("/Game/") + ".umap")).is_file():
            return None
        return data
    except (OSError, ValueError, KeyError, TypeError):
        return None


def preview_map(project):
    for name in ("ROC_Downtown_Preview", "ROC_Bottom"):
        if (project.parent / "Content" / (name + ".umap")).is_file():
            return "/Game/" + name
    return None


def retry_source(scope):
    """Find the newest complete Blender stage newer than the last successful build."""
    latest_file = root() / "latest.json"
    cutoff = latest_file.stat().st_mtime if latest_file.is_file() else 0
    if not scope.get("active") or scope["active"].get("mode") != "spawn":
        return None
    for manifest_file in sorted(root().glob("Build_*/ue5/manifest.json"),
                                key=lambda p: p.stat().st_mtime, reverse=True):
        try:
            if manifest_file.stat().st_mtime < cutoff:
                continue
            stage = manifest_file.parent
            if (stage / "unreal-success.json").is_file():
                continue
            manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
            if not manifest.get("asset_matching"):
                continue  # old stages lack the appearance manifest; rebuild once
            if manifest.get("snapshot") != scope["snapshot"] or not manifest.get("playtest_spawn"):
                continue
            chunks = manifest["chunks"]
            if {c["id"] for c in chunks} != set(scope["active"]["chunks"]):
                continue
            if all(c["fbx"] == c["id"].replace(":", "_").replace("-", "m") + ".fbx"
                   and (stage / c["fbx"]).is_file() and (stage / c["fbx"]).stat().st_size > 0 for c in chunks):
                return stage
        except (OSError, ValueError, TypeError, KeyError):
            continue
    return None


def stage_retry(source, folder):
    """Reuse exported FBX bytes, with current importer scripts and a fresh map."""
    ue = folder / "ue5"
    ue.mkdir(parents=True, exist_ok=False)
    manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
    for chunk in manifest["chunks"]:
        name = chunk["fbx"]
        try:
            os.link(source / name, ue / name)
        except OSError:
            shutil.copy2(source / name, ue / name)
    atomic_write(ue / "manifest.json", json.dumps(manifest).encode())
    for script in ("roc_import_ue5.py", "roc_native_playtest.py", "roc_asset_match.py", "roc_visual_features.py", "roc_unreal_previews.py", "roc_pbr_materials.py", "roc_kit_catalog.py", "roc_kit_assembly.py", "roc_streetscape.py", "roc_shared_world.py", "roc_water.py"):
        shutil.copyfile(APP / "tools" / script, ue / script)
    # Props and landmarks are placed by script, not baked into the FBX: refresh them from the
    # current shared world so a catalog edit carries over even when geometry is reused.
    try:
        import world_shared
        doc = world_shared.resolve_all(world_shared.DEFAULT_AREA, manifest.get("snapshot"))
        exporter.write_shared_world(doc, ue)
        manifest["shared_world"] = {"file": "shared_world.json", "hash": doc["hash"], "area": doc["area"]["id"]}
        atomic_write(ue / "manifest.json", json.dumps(manifest).encode())
    except Exception:  # noqa: BLE001 - the retry still works without shared props
        pass
    return ue


def retry_available():
    try:
        return bool(retry_source(development.current()))
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
        return False


def status():
    with LOCK:
        project = project_path()
        try:
            editor = editor_path(project)
        except (OSError, ValueError):
            editor = None
        active = bool(PROCESS and PROCESS.poll() is None)
        return {**STATE, "project": str(project) if project else None,
                "editor": str(editor) if editor else None,
                "last": latest(project) if project else None,
                "preview": preview_map(project) if project else None,
                "world_hash": current_world_hash(),
                "process_running": active, "retry_available": retry_available()}


def current_world_hash():
    """Hash of the shared world the next build would use (None when unavailable)."""
    try:
        import world_shared
        return world_shared.current()["hash"]
    except Exception:  # noqa: BLE001 - status must never fail because of the catalog
        return None


def busy():
    with LOCK:
        return STATE["state"] == "running"


def update(message):
    with LOCK:
        STATE["message"] = message


def require_editor_closed():
    if os.name != "nt":
        return
    result = subprocess.run(["tasklist", "/FO", "CSV", "/NH"],
                            capture_output=True, text=True, timeout=10, creationflags=NO_WINDOW)
    if result.returncode:
        raise ValueError("Could not check Unreal processes. Close Unreal and try again.")
    if any(name in result.stdout.lower() for name in ('"unrealeditor.exe"', '"unrealeditor-cmd.exe"')):
        raise ValueError("Save your work and close Unreal before building or launching.")


def prepare(scope, folder):
    """Use approved local textures and scoped native geometry. Never fetch Google tiles."""
    chunks = scope["active"]["chunks"]
    pkg = exporter.collect("downtown", lambda name, *_: update(name), chunk_ids=chunks)
    if pkg["snapshot"] != scope["snapshot"] or set(pkg["chunks"]) != set(chunks):
        raise ValueError("The active world changed or selected chunks are unavailable.")
    catalog = facades.catalog()
    records = catalog.get("buildings", {}) if catalog.get("snapshot") == pkg["snapshot"] else {}
    # Restrict existing ownership to the approved chunks; reconstruct missing records locally.
    bounded = {}
    for fid, solid in pkg["solids"].items():
        membership = [cid for cid, info in pkg["per_chunk"].items() if fid in info["features"]]
        if not membership:
            continue
        rec = records.get(fid, {})
        owner = rec.get("owner_chunk")
        if owner not in membership:
            owner = exporter.buildings.owner(solid["poly"], pkg["size"], membership)
        record = {"facade_status": "estimated", "references": [], "height_source": solid["src"],
                  "name": solid["name"]}
        record.update(rec)
        # Refresh known landmark metadata even when an older facade catalog is cached.
        landmark = exporter.buildings.landmark(solid["feature"])
        if landmark:
            record.update(landmark=landmark, style=landmark["style"])
            solid["style"] = landmark["style"]
        bounded[fid] = dict(record, id=fid, asset_id="ROC_" + fid, owner_chunk=owner)
    pkg["building_catalog"] = {"buildings": bounded}
    # One world, two renderers: the same shared-world catalog as the browser build (corrections,
    # landmarks, props). Its hash is recorded so Studio knows when this Unreal level is out of date.
    shared_doc = exporter.attach_shared_world(pkg)
    for name in ("blender", "textures", "ue5"):
        (folder / name).mkdir(parents=True, exist_ok=True)
    ortho = exporter.write_textures(pkg, folder / "textures")
    input_path = folder / "blender" / "input.json"
    blender_data = exporter.blender_input(pkg, ortho, folder / "textures", input_path)
    matching = world_asset_match.manifest(pkg, blender_data, exporter.buildings.landmark)
    from world_native_plan import plan
    native_plan = plan(blender_data)
    update("Matching saved Mapillary street photos to building facades")
    try:
        matching["visual_summary"] = world_visual_match.enrich(matching, blender_data, scope, update)
    except Exception:
        matching["visual_summary"] = {"warnings":["Visual references unavailable; using existing matcher."]}
    report = exporter.run_blender(folder, pkg, lambda name, *_: update(name))
    if report.get("status") != "ok":
        raise ValueError("Blender export failed. Check that Blender is installed.")
    spawn = exporter.playtest_spawn(input_path, store.project(*detail.SPAWN))
    if not spawn:
        raise ValueError("The selected chunks do not contain the Liberty Pole spawn.")
    ue = folder / "ue5"
    manifest = {"area": "downtown", "label": "Liberty Pole", "snapshot": pkg["snapshot"],
                "playtest_spawn": spawn, "chunks": [], "asset_matching": matching, "native_plan": native_plan}
    if shared_doc:
        exporter.write_shared_world(shared_doc, ue)
        manifest["shared_world"] = {"file": "shared_world.json", "hash": shared_doc["hash"], "area": shared_doc["area"]["id"]}
    chunk_props = exporter.props(blender_data)  # tree/lamp positions for optional library props
    for cid in chunks:
        size, x, y = map(int, cid.split(":"))
        fbx = cid.replace(":", "_").replace("-", "m") + ".fbx"
        if not (ue / fbx).is_file():
            raise ValueError("Blender did not create FBX for " + cid)
        manifest["chunks"].append({"id": cid, "fbx": fbx, "origin_m": [x * size, y * size],
                                   "props": chunk_props.get(cid, {})})
    atomic_write(ue / "manifest.json", json.dumps(manifest).encode())
    for script in ("roc_import_ue5.py", "roc_native_playtest.py", "roc_asset_match.py", "roc_visual_features.py", "roc_unreal_previews.py", "roc_pbr_materials.py", "roc_kit_catalog.py", "roc_kit_assembly.py", "roc_streetscape.py", "roc_shared_world.py", "roc_water.py"):
        shutil.copyfile(APP / "tools" / script, ue / script)
    return ue


def kit_catalog_path(revision):
    return store.ROOT / "visual-match" / "kits" / ((revision[:24] or "unversioned") + ".json")


def kit_catalog(cmd_editor, project, revision, folder, timeout=1800):
    """Catalogue CitySample kits once per installed-content revision in a headless -nullrhi
    editor (fast: no Nanite/mesh builds), so the rendering build only reads the result."""
    global PROCESS
    target = kit_catalog_path(revision)
    if target.is_file() or os.environ.get("ROC_KIT_ASSEMBLY", "1") == "0":
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    update("Cataloguing CitySample building kits (first build only)")
    env = dict(os.environ, ROC_KIT_CATALOG=str(target))
    log = folder / "kit-catalog.log"
    process = subprocess.Popen([str(cmd_editor), str(project),
                                "-ExecutePythonScript=" + str(APP / "tools" / "roc_kit_catalog.py"),
                                "-unattended", "-nop4", "-nosplash", "-nullrhi", "-abslog=" + str(log)],
                               env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                               stdin=subprocess.DEVNULL, creationflags=NO_WINDOW)
    with LOCK:
        PROCESS = process
    try:
        process.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        process.kill()
    with LOCK:
        PROCESS = None
    # A missing catalogue is not fatal: the build continues without kit assembly.
    return target


def work(project, editor, scope, build_id, source=None):
    global PROCESS
    folder = root() / build_id
    map_path = "/Game/ROCGenerated/" + build_id + "/LibertyPole"
    try:
        with store.exclusive_build():
            store.ensure_space(512 * 1024**2)
            if shutil.disk_usage(project.parent).free < 1024**3:
                raise ValueError("Free at least 1 GB on the Unreal project drive before building.")
            ue = stage_retry(source, folder) if source else prepare(scope, folder)
            require_editor_closed()
            update("Opening Unreal Editor to place meshes and save the new level")
            env = dict(os.environ, ROC_UNREAL_INPUT=str(ue), ROC_UNREAL_MAP=map_path,
                       ROC_UNREAL_ASSET_DEST="/Game/ROCGenerated/" + build_id + "/Assets",
                       ROC_VISUAL_PYTHON=sys.executable, ROC_VISUAL_ROOT=str(store.ROOT / "visual-match"),
                       ROC_VISUAL_PROJECT=str(project.parent),
                       # Cheap rendering for the headless build: each saved asset renders a thumbnail and
                       # heavy Lumen/VSM frames can exceed the Windows GPU timeout on laptop GPUs.
                       ROC_UNREAL_CVARS=LOW_SPEC_CVARS)
            # Fingerprint installed content and its dependencies for native preview reuse.
            import hashlib
            rev=hashlib.sha256(str(project).encode())
            for item in sorted((project.parent/"Content").rglob("*.uasset")):
                if "ROCGenerated" not in item.parts:
                    try:
                        stat=item.stat()
                        rev.update(str((item.relative_to(project.parent),stat.st_size,stat.st_mtime_ns)).encode())
                    except OSError:
                        continue
            env["ROC_VISUAL_PROJECT_REV"]=rev.hexdigest()
            cmd_editor = editor.with_name("UnrealEditor-Cmd.exe")
            if not cmd_editor.is_file():
                raise ValueError("UnrealEditor-Cmd.exe is missing from the engine installation.")
            kit_catalog(cmd_editor, project, env["ROC_VISUAL_PROJECT_REV"], folder)
            update("Opening Unreal Editor to place meshes and save the new level")
            log = folder / "unreal.log"
            engine_log = folder / "engine.log"
            with log.open("wb") as out:
                process = subprocess.Popen([str(cmd_editor), str(project),
                    "-ExecutePythonScript=" + str(APP / "tools" / "roc_build_unreal.py"),
                    "-unattended", "-nop4", "-nosplash", "-stdout", "-FullStdOutLogOutput", "-AllowCommandletRendering",
                    "-abslog=" + str(engine_log)], env=env,
                    stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=NO_WINDOW)
                with LOCK:
                    PROCESS = process
                code = process.wait()
            success = ue / "unreal-success.json"
            if code or not success.is_file() or json.loads(success.read_text())["map"] != map_path:
                if gpu_lost(engine_log):
                    raise ValueError("The graphics driver stopped responding (GPU timeout) while Unreal saved "
                                     "assets. This is a hardware/driver timeout, not a data error: close other "
                                     "graphics-heavy apps, then press 'Retry Unreal import' to reuse the Blender "
                                     "files. Details: " + str(engine_log))
                raise ValueError("Unreal build failed. Read " + str(engine_log if engine_log.is_file() else log))
            if not (project.parent / "Content" / (map_path.removeprefix("/Game/") + ".umap")).is_file():
                raise ValueError("Unreal did not save the generated map. Read " + str(log))
            try:
                shared_hash = json.loads((ue / "manifest.json").read_text(encoding="utf-8")).get("shared_world", {}).get("hash")
            except (OSError, ValueError):
                shared_hash = None
            atomic_write(root() / "latest.json", json.dumps({"project": str(project), "map": map_path,
                         "snapshot": scope["snapshot"], "revision": scope["revision"], "chunks": scope["active"]["chunks"],
                         "log": str(log), "build_id": build_id, "built_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
                         "world_hash": shared_hash}).encode())
        report_file = ue / "asset-matching.json"
        try:
            counts = json.loads(report_file.read_text(encoding="utf-8")).get("counts", {})
        except (OSError, ValueError, TypeError):
            counts = {}
        matched = counts.get("prefab_match", 0) + counts.get("material_match", 0)
        visual = counts.get("photo_prefab_match", 0) + counts.get("photo_material_match", 0) + counts.get("photo_modular_match", 0)
        kits = counts.get("kit_photo_match", 0) + counts.get("kit_style_match", 0)
        fallback = counts.get("kit_dimension_fallback", 0)
        visual += counts.get("kit_photo_match", 0)
        matched += visual - counts.get("kit_photo_match", 0) + kits + fallback
        try:
            native = json.loads((ue / "native-features.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            native = {}
        message = (f"Unreal level built. {matched} asset matches ({visual} photo-guided"
                   + (f"; {kits} CitySample kit style matches, {fallback} size-only kit fallbacks" if kits or fallback else "")
                   + "); visual review pending.")
        if native:
            message += (" World Partition: " + ("on" if native.get("world_partition") else "off")
                        + "; Nanite meshes: " + str(native.get("nanite", {}).get("enabled", 0))
                        + "; native props: " + str(native.get("props", 0)) + ".")
        if not matched:
            message += " Add compatible free assets to the project and rebuild."
        with LOCK:
            STATE.update(state="complete", message=message)
    except Exception as exc:
        with LOCK:
            STATE.update(state="failed", message=str(exc)[:600])
    finally:
        with LOCK:
            PROCESS = None


# Integrated GPUs (e.g. Intel UHD 620) run the default Lumen + virtual-shadow-map project at well
# under 1 fps, so a playtest there turns them off for that session only (project files unchanged).
LOW_SPEC_CVARS = ("r.DynamicGlobalIlluminationMethod 0,r.ReflectionMethod 2,r.Shadow.Virtual.Enable 0,"
                  "r.DistanceFieldAO 0,r.Lumen.DiffuseIndirect.Allow 0,sg.ShadowQuality 1,"
                  "sg.PostProcessQuality 1,sg.EffectsQuality 1,r.ScreenPercentage 75")


GPU_LOST_MARKERS = ("DXGI_ERROR_DEVICE_HUNG", "DXGI_ERROR_DEVICE_REMOVED", "D3D device being lost",
                    "TerminateOnDeviceRemoved", "GPU has crashed")


def gpu_lost(log):
    """True when an Unreal log ends with the GPU device lost (Windows TDR or driver reset)."""
    try:
        with open(log, "rb") as handle:
            handle.seek(0, os.SEEK_END)
            handle.seek(max(0, handle.tell() - 256 * 1024))
            tail = handle.read().decode("utf-8", errors="replace")
    except (OSError, TypeError):
        return False
    return any(marker in tail for marker in GPU_LOST_MARKERS)


def integrated_gpu(data=None):
    """True when the last Unreal build log says the renderer ran on an integrated GPU."""
    try:
        log = Path((data or {}).get("log") or "")
        if not log.is_file():
            return False
        with open(log, "r", encoding="utf-8", errors="replace") as handle:
            for i, line in enumerate(handle):
                if "Integrated GPU (iGPU): true" in line:
                    return True
                if i > 4000:
                    break
    except (OSError, TypeError):
        pass
    return False


def bring_to_front(pid, wait=180.0):
    """Raise the new Unreal window: a process started by a background server opens behind other windows."""
    if os.name != "nt" or not isinstance(pid, int):
        return
    import ctypes
    import time
    from ctypes import wintypes
    user32 = ctypes.windll.user32
    found = []
    callback_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

    def visit(hwnd, _):
        owner = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user32.IsWindowVisible(hwnd) and user32.GetWindowTextLengthW(hwnd):
            found.append(hwnd)
        return True
    callback = callback_type(visit)
    end = time.time() + wait
    while time.time() < end and not found:
        time.sleep(1.0)
        user32.EnumWindows(callback, 0)
    if found:
        hwnd = found[0]
        user32.ShowWindow(hwnd, 6)   # minimise then restore: Windows allows a restored window to take focus
        user32.ShowWindow(hwnd, 9)
        user32.SetForegroundWindow(hwnd)


def start(action):
    global PROCESS
    with LOCK:
        if busy() or (PROCESS and PROCESS.poll() is None):
            raise ValueError("An Unreal operation is already running.")
        project = project_path()
        editor = editor_path(project)
        if not project or not editor:
            raise ValueError("Unreal project or editor not found. See Settings / Unreal setup in the README.")
        require_editor_closed()
        if action in ("build", "retry"):
            scope = development.current()
            if not scope.get("active") or scope["active"]["mode"] != "spawn":
                raise ValueError("Select the Liberty Pole development area first.")
            source = retry_source(scope) if action == "retry" else None
            if action == "retry" and not source:
                raise ValueError("No matching prepared FBX files to retry. Build in Unreal first.")
            STATE.update(state="running", message="Reusing completed Blender export" if source else "Preparing approved Liberty Pole chunks")
            build_id = "Build_" + uuid.uuid4().hex[:12]
            threading.Thread(target=work, args=(project, editor, scope, build_id, source), daemon=True).start()
        elif action in ("play", "edit", "preview", "play_preview"):
            data = latest(project)
            map_path = preview_map(project) if action in ("preview", "play_preview") else data["map"] if data else None
            if not map_path:
                raise ValueError("Save your Cesium preview level or build the native game first.")
            args = [str(editor), str(project), map_path]
            low = integrated_gpu(data)
            if action in ("play", "play_preview"):
                args += ["-game", "-windowed", "-ResX=1280", "-ResY=720"]
                if low:
                    args.append("-ExecCmds=" + LOW_SPEC_CVARS)
            PROCESS = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                       stderr=subprocess.DEVNULL)
            threading.Thread(target=bring_to_front, args=(PROCESS.pid,), daemon=True).start()
            STATE.update(state="complete", message="Unreal launched in a separate window. It can take a few minutes "
                         "to appear the first time; look for 'ROC_Bottom' on the taskbar." +
                         (" Integrated graphics detected: Lumen and virtual shadows are off for this playtest."
                          if low and action in ("play", "play_preview") else ""))
        else:
            raise ValueError("Unknown Unreal action.")
    return status()


