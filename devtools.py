"""Find Blender, QGIS, Unreal Engine and RealityScan on this computer.

Overrides: ROC_BLENDER (path to blender/blender.exe), ROC_QGIS (QGIS install folder or the
qgis_process executable), ROC_UNREAL (engine folder such as ...\\UE_5.8, or UnrealEditor-Cmd.exe),
ROC_REALITYSCAN (RealityScan install folder or RealityScan.exe).  Epic Games Launcher installs
are found through the Windows uninstall registry and the usual Epic Games folders.  Results are
cached for the life of the process; call ``detect(refresh=True)`` after installing a tool.
"""
import glob
import json
import os
import re
import shutil
import subprocess
from functools import lru_cache
from pathlib import Path

NO_WINDOW = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0


def _version_key(path):
    nums = re.findall(r'\d+', str(path))
    return [int(n) for n in nums[-3:]] if nums else [0]


def _run(cmd, timeout=60, env=None):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, creationflags=NO_WINDOW, env=env,
                           stdin=subprocess.DEVNULL)
        return r.returncode, (r.stdout or '') + (r.stderr or '')
    except (OSError, subprocess.SubprocessError) as exc:
        return 1, str(exc)


def find_blender():
    candidates = []
    if os.environ.get('ROC_BLENDER'):
        candidates.append(os.environ['ROC_BLENDER'])
    if os.name == 'nt':
        for base in (os.environ.get('ProgramFiles', r'C:\Program Files'), os.environ.get('ProgramFiles(x86)', r'C:\Program Files (x86)')):
            candidates += sorted(glob.glob(os.path.join(base, 'Blender Foundation', 'Blender*', 'blender.exe')), key=_version_key, reverse=True)
            candidates += glob.glob(os.path.join(base, 'Steam', 'steamapps', 'common', 'Blender', 'blender.exe'))
        local = os.environ.get('LOCALAPPDATA')
        if local:
            candidates += glob.glob(os.path.join(local, 'Programs', 'Blender Foundation', 'Blender*', 'blender.exe'))
    candidates += [shutil.which('blender') or '', '/opt/blender/blender', '/usr/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender']
    candidates += sorted(glob.glob('/opt/blender/blender-*/blender'), key=_version_key, reverse=True)
    for c in candidates:
        if c and Path(c).is_file():
            return str(Path(c))
    return None


def find_qgis():
    """Returns {'process': qgis_process, 'python': PyQGIS interpreter command list} or None."""
    hint = os.environ.get('ROC_QGIS')
    roots = []
    if hint:
        p = Path(hint)
        roots.append(p.parent.parent if p.is_file() else p)
    if os.name == 'nt':
        for base in (os.environ.get('ProgramFiles', r'C:\Program Files'),):
            roots += sorted((Path(x) for x in glob.glob(os.path.join(base, 'QGIS*'))), key=_version_key, reverse=True)
        roots += [Path(r'C:\OSGeo4W'), Path(r'C:\OSGeo4W64')]
        for root in roots:
            bin_ = root / 'bin'
            proc = next((bin_ / n for n in ('qgis_process-qgis-ltr.bat', 'qgis_process-qgis.bat', 'qgis_process.exe') if (bin_ / n).is_file()), None)
            py = next((bin_ / n for n in ('python-qgis-ltr.bat', 'python-qgis.bat') if (bin_ / n).is_file()), None)
            if proc:
                return {'process': [str(proc)], 'python': [str(py)] if py else None, 'root': str(root)}
        return None
    proc = shutil.which('qgis_process') or (str(Path(hint)) if hint and Path(hint).is_file() else None)
    if not proc:
        return None
    # Linux packages install PyQGIS for the system interpreter.
    py = None
    for cand in ['/usr/bin/python3', *sorted(glob.glob('/usr/bin/python3.[0-9]*'), key=_version_key, reverse=True), shutil.which('python3')]:
        if cand and not cand.endswith('-config') and _run([cand, '-c', 'import qgis.core'], 30, qgis_env())[0] == 0:
            py = [cand]
            break
    return {'process': [proc], 'python': py, 'root': str(Path(proc).parent.parent)}


def qgis_env():
    env = dict(os.environ)
    env.setdefault('QT_QPA_PLATFORM', 'offscreen')  # headless processing; no window appears
    return env


def _epic_roots():
    """Install folders the Epic Games Launcher recorded (Windows only)."""
    found = []
    if os.name == 'nt':
        try:
            import winreg
            for hive, path in ((winreg.HKEY_LOCAL_MACHINE, r'Software\Microsoft\Windows\CurrentVersion\Uninstall'),
                               (winreg.HKEY_LOCAL_MACHINE, r'Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall'),
                               (winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Uninstall')):
                try:
                    with winreg.OpenKey(hive, path) as key:
                        for i in range(winreg.QueryInfoKey(key)[0]):
                            try:
                                with winreg.OpenKey(key, winreg.EnumKey(key, i)) as sub:
                                    loc = winreg.QueryValueEx(sub, 'InstallLocation')[0]
                                    if loc:
                                        found.append(loc)
                            except OSError:
                                continue
                except OSError:
                    continue
        except ImportError:
            pass
        launcher = Path(os.environ.get('ProgramData', r'C:\ProgramData')) / 'Epic' / 'UnrealEngineLauncher' / 'LauncherInstalled.dat'
        try:
            found += [x.get('InstallLocation', '') for x in json.loads(launcher.read_text(encoding='utf-8')).get('InstallationList', [])]
        except (OSError, ValueError, AttributeError):
            pass
        for base in (Path.home() / 'Epic Games', Path(os.environ.get('ProgramFiles', r'C:\Program Files')) / 'Epic Games'):
            found += glob.glob(str(base / '*'))
    return [str(Path(p)) for p in dict.fromkeys(found) if p]


def find_unreal():
    """UnrealEditor-Cmd of the newest UE5 install (headless editor with Python)."""
    hint = os.environ.get('ROC_UNREAL')
    roots = [hint] if hint else []
    roots += sorted((r for r in _epic_roots() if re.search(r'UE_5\.\d+', r)), key=_version_key, reverse=True)
    roots += sorted(glob.glob('/opt/UnrealEngine*') + glob.glob(str(Path.home() / 'UnrealEngine*')), key=_version_key, reverse=True)
    for r in roots:
        p = Path(r)
        cands = [p] if p.is_file() else [p / 'Engine' / 'Binaries' / sub / n for sub in ('Win64', 'Linux', 'Mac')
                                          for n in ('UnrealEditor-Cmd.exe', 'UnrealEditor-Cmd')]
        for c in cands:
            if c.is_file():
                return str(c)
    return None


def unreal_info(exe):
    engine = Path(exe).resolve().parents[2]  # .../Engine/Binaries/Win64/x.exe -> .../Engine
    version = None
    try:
        b = json.loads((engine / 'Build' / 'Build.version').read_text(encoding='utf-8'))
        version = f"{b['MajorVersion']}.{b['MinorVersion']}.{b['PatchVersion']}"
    except (OSError, ValueError, KeyError):
        pass
    python = any((engine / 'Plugins' / d / 'PythonScriptPlugin').is_dir() for d in ('Experimental', 'Editor'))
    return {'path': str(exe), 'engine': str(engine), 'version': version, 'python_plugin': python,
            'ok': bool(version and version.startswith('5.') and python)}


def find_realityscan():
    hint = os.environ.get('ROC_REALITYSCAN')
    roots = [hint] if hint else []
    roots += sorted((r for r in _epic_roots() if re.search(r'RealityScan', r, re.I)), key=_version_key, reverse=True)
    for r in roots:
        p = Path(r)
        c = p if p.is_file() else p / 'RealityScan.exe'
        if c.is_file():
            return str(c)
    return None


def gpu():
    """Graphics adapters and whether a CUDA (NVIDIA) or HIP (AMD) device is present.

    RealityScan aligns photos on the CPU; meshing and texturing need CUDA or HIP.
    ROC_GPU_MESHING=1/0 overrides the guess.
    """
    names = []
    if os.name == 'nt':
        code, text = _run(['powershell', '-NoProfile', '-Command',
                           'Get-CimInstance Win32_VideoController | ForEach-Object { $_.Name }'], 60)
        if code == 0:
            names = [l.strip() for l in text.splitlines() if l.strip()]
    else:
        code, text = _run(['sh', '-c', 'lspci 2>/dev/null | grep -Ei "vga|3d"'], 30)
        names = [l.split(': ', 1)[-1].strip() for l in text.splitlines() if l.strip()]
    cuda = any('nvidia' in n.lower() for n in names) or bool(shutil.which('nvidia-smi'))
    hip = any(re.search(r'radeon|\bamd\b', n, re.I) for n in names)
    meshing = cuda or hip
    if os.environ.get('ROC_GPU_MESHING') in ('0', '1'):
        meshing = os.environ['ROC_GPU_MESHING'] == '1'
    return {'adapters': names, 'cuda': cuda, 'hip': hip, 'meshing': meshing}


@lru_cache(maxsize=1)
def _detect():
    out = {'blender': None, 'qgis': None, 'unreal': None, 'realityscan': None, 'gpu': gpu()}
    u = find_unreal()
    if u:
        out['unreal'] = unreal_info(u)
    r = find_realityscan()
    if r:
        m = re.search(r'(\d+\.\d+(?:\.\d+)?)', Path(r).parent.name)
        out['realityscan'] = {'path': r, 'version': m.group(1) if m else None, 'ok': True,
                              'meshing': out['gpu']['meshing']}
    b = find_blender()
    if b:
        code, text = _run([b, '--version'], 60)
        m = re.search(r'Blender (\d+\.\d+(?:\.\d+)?)', text)
        out['blender'] = {'path': b, 'version': m.group(1) if m else None, 'ok': code == 0 and bool(m)}
    q = find_qgis()
    if q:
        code, text = _run(q['process'] + ['--version'], 120, qgis_env())
        m = re.search(r'QGIS (\d+\.\d+(?:\.\d+)?)', text)
        out['qgis'] = {**q, 'version': m.group(1) if m else None, 'ok': bool(m), 'pyqgis': bool(q.get('python'))}
    return out


def detect(refresh=False):
    if refresh:
        _detect.cache_clear()
    return _detect()


def qgis_run(algorithm, params, timeout=1800):
    """Run a QGIS Processing algorithm headlessly.  params: dict -> --NAME=value."""
    q = detect()['qgis']
    if not q:
        raise RuntimeError('QGIS is not installed (or set ROC_QGIS to its folder).')
    cmd = q['process'] + ['run', algorithm, '--']
    for k, v in params.items():  # multi-layer parameters are passed by repeating the argument
        cmd += [f'{k}={x}' for x in v] if isinstance(v, (list, tuple)) else [f'{k}={v}']
    code, text = _run(cmd, timeout, qgis_env())
    if code:
        raise RuntimeError(f'QGIS {algorithm} failed: ' + text.strip().splitlines()[-1][:300] if text.strip() else f'QGIS {algorithm} failed')
    return text


def qgis_python(script, args, timeout=1800):
    q = detect()['qgis']
    if not q or not q.get('python'):
        raise RuntimeError('PyQGIS is not available; install QGIS from qgis.org (the standalone installer includes it).')
    code, text = _run(q['python'] + [str(script), *map(str, args)], timeout, qgis_env())
    if code:
        raise RuntimeError('QGIS project script failed: ' + text.strip()[-400:])
    return text


def blender_run(script, args, timeout=7200):
    b = detect()['blender']
    if not b:
        raise RuntimeError('Blender is not installed (or set ROC_BLENDER to blender.exe).')
    code, text = _run([b['path'], '--background', '--factory-startup', '--python-exit-code', '1', '--python', str(script), '--', *map(str, args)], timeout)
    if code:
        raise RuntimeError('Blender script failed: ' + text.strip()[-600:])
    return text


def run_watched(cmd, log, timeout, check=lambda: None, poll=lambda: None, cwd=None, env=None):
    """Run a long external tool with its output in ``log``.

    ``check()`` is the job's cooperative pause/cancel checkpoint: if it raises, the whole
    process tree is stopped and the exception propagates (completed outputs stay on disk).
    ``poll()`` is called about once a second so callers can report progress.
    Returns the exit code; raises RuntimeError on timeout.
    """
    import time
    Path(log).parent.mkdir(parents=True, exist_ok=True)
    with open(log, 'ab') as out:
        proc = subprocess.Popen(cmd, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, cwd=cwd, env=env,
                                creationflags=NO_WINDOW)
        deadline = time.monotonic() + timeout
        try:
            while proc.poll() is None:
                check()
                poll()
                if time.monotonic() > deadline:
                    raise RuntimeError(f'{Path(cmd[0]).name} did not finish within {timeout // 60} minutes')
                time.sleep(1)
        except BaseException:
            stop_tree(proc)
            raise
    poll()
    return proc.returncode


def stop_tree(proc):
    if proc.poll() is not None:
        return
    if os.name == 'nt':
        subprocess.run(['taskkill', '/PID', str(proc.pid), '/T', '/F'], capture_output=True, timeout=30, creationflags=NO_WINDOW)
    else:
        proc.kill()
    try:
        proc.wait(30)
    except subprocess.TimeoutExpired:
        pass


def log_tail(log, size=1200):
    try:
        with open(log, 'rb') as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - size))
            return f.read().decode('utf-8', 'replace').strip()
    except OSError:
        return ''


if __name__ == '__main__':
    import json
    print(json.dumps(detect(), indent=2))
