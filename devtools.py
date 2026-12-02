"""Find Blender and QGIS on this computer (Windows installers, OSGeo4W, Linux packages).

Overrides: ROC_BLENDER (path to blender/blender.exe), ROC_QGIS (QGIS install folder or the
qgis_process executable).  Results are cached for the life of the process; call
``detect(refresh=True)`` after installing a tool.
"""
import glob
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


@lru_cache(maxsize=1)
def _detect():
    out = {'blender': None, 'qgis': None}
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


if __name__ == '__main__':
    import json
    print(json.dumps(detect(), indent=2))
