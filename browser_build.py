"""Versioned browser builds of the shared world (the lightweight, stylized way to play).

A build bakes the shared world document (``world_shared.resolve``) for one area into
``ROOT/browser-builds/<build id>/`` together with ``build.json`` (version, date, snapshot,
shared-world hash, counts). ``latest.json`` is replaced only after the new build is complete
and validated, so a failed build never hides the last playable one: Studio and the game show
the failure and keep offering the previous build.

Studio's "Play Browser Build" opens ``/play/latest``, which redirects (no-store) to
``/play3d?build=<id>`` for the newest ready build, so a new tab always gets the newest build,
never a bookmark of an old one or a cached copy.
"""
import datetime as dt
import json
import shutil
import subprocess
import threading
import time
import uuid
from pathlib import Path

import downloader
import world_shared as shared
import world_store as store

VERSION = '0.9'           # browser game line; each build adds a build number: 0.9.<n>
KEEP = 8                  # builds kept on disk (the latest is never pruned)
APP = Path(__file__).resolve().parent
_LOCK = threading.Lock()
_STATE = {'state': 'idle', 'message': '', 'started_at': None}
MAX_BUILD_BYTES = 12 * 1024 * 1024  # a browser build is data only; keep it small for laptops


def root():
    return store.ROOT / 'browser-builds'


def _read(path):
    try:
        return json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return None


def latest():
    rec = _read(root() / 'latest.json')
    if not rec or not (root() / rec.get('id', '') / 'build.json').is_file():
        return None
    return rec


def failed():
    rec = _read(root() / 'failed.json')
    good = latest()
    # A failure older than the newest good build is history, not news (build numbers only increase).
    if rec and good and rec.get('number', 0) < good.get('number', 0):
        return None
    return rec


def get(build_id):
    if not build_id or '/' in build_id or '\\' in build_id or build_id.startswith('.'):
        return None
    return _read(root() / build_id / 'build.json')


def world_file(build_id):
    if not get(build_id):
        return None
    f = root() / build_id / 'world.json'
    return f if f.is_file() else None


def builds():
    out = []
    if root().is_dir():
        for d in root().iterdir():
            rec = _read(d / 'build.json') if d.is_dir() else None
            if rec:
                out.append(rec)
    return sorted(out, key=lambda r: r['number'], reverse=True)


def status():
    with _LOCK:
        state = dict(_STATE)
    return {'version': VERSION, 'state': state, 'latest': latest(), 'failed': failed(), 'world_hash': current_hash(),
            'builds': [{k: b[k] for k in ('id', 'label', 'built_at', 'area')} for b in builds()[:KEEP]],
            'areas': [{'id': k, 'label': v['label']} for k, v in shared.AREAS.items()], 'default_area': shared.DEFAULT_AREA}


def _git_commit():
    try:
        r = subprocess.run(['git', '-C', str(APP), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, timeout=5)
        return r.stdout.strip() or None
    except (OSError, subprocess.SubprocessError):
        return None


def _next_number():
    counter = root() / 'counter.json'
    n = (_read(counter) or {}).get('last', 0)
    n = max([n] + [b['number'] for b in builds()]) + 1
    downloader.atomic_write(counter, json.dumps({'last': n}).encode())
    return n


def validate(doc):
    """Problems that make a build unplayable (empty list = OK)."""
    problems = []
    if doc.get('schema') != shared.SCHEMA:
        problems.append('wrong schema')
    if not doc.get('area', {}).get('chunks'):
        problems.append('the area has no chunks in the active world')
    ids = [p['id'] for p in doc.get('props', [])] + [x['id'] for x in doc.get('lamps', [])] + [t['id'] for t in doc.get('trees', [])]
    ids += [lm['id'] for b in doc.get('buildings', {}).values() for lm in b.get('landmarks', [])]
    if len(ids) != len(set(ids)):
        dup = sorted({i for i in ids if ids.count(i) > 1})[:5]
        problems.append('duplicate object ids: ' + ', '.join(dup))
    for a in doc.get('assets', {}).values():
        if 'unreal' in a:
            problems.append('Unreal-only asset data leaked into the browser build')
            break
    return problems


def build(area=shared.DEFAULT_AREA, progress=lambda *a: None):
    """Create a new browser build. Returns its build.json record; raises on failure (latest untouched)."""
    root().mkdir(parents=True, exist_ok=True)
    started = time.time()
    number = _next_number()
    now = dt.datetime.now(dt.timezone.utc).astimezone()
    build_id = f'b{number:04d}-{now:%Y%m%d-%H%M%S}'
    label = f'{VERSION}.{number}'
    stage = root() / ('.tmp-' + uuid.uuid4().hex[:8])
    try:
        progress('resolving shared world')
        doc = shared.for_browser(shared.resolve_all(area, progress=progress))  # every area: one continuous world
        problems = validate(doc)
        if problems:
            raise ValueError('; '.join(problems))
        record = {'id': build_id, 'number': number, 'version': VERSION, 'label': label,
                  'built_at': now.isoformat(timespec='seconds'), 'area': area, 'area_label': doc['area']['label'],
                  'snapshot': doc['snapshot'], 'world_hash': doc['hash'], 'catalog_hash': doc['catalog_hash'],
                  'commit': _git_commit(), 'counts': doc['counts'], 'detail': doc['detail'], 'massing': doc['massing'],
                  'seconds': None}
        doc['build'] = {k: record[k] for k in ('id', 'label', 'built_at', 'area', 'commit')}
        body = json.dumps(doc, separators=(',', ':')).encode()
        if len(body) > MAX_BUILD_BYTES:
            raise ValueError(f'browser world is {len(body) // 1024} KiB; limit {MAX_BUILD_BYTES // 1024} KiB')
        stage.mkdir(parents=True)
        downloader.atomic_write(stage / 'world.json', body)
        record['bytes'] = len(body)
        record['seconds'] = round(time.time() - started, 2)
        downloader.atomic_write(stage / 'build.json', json.dumps(record, indent=1).encode())
        final = root() / build_id
        stage.rename(final)
        # Only now does the new build become the one Studio opens.
        downloader.atomic_write(root() / 'latest.json', json.dumps(record, indent=1).encode())
        _prune()
        return record
    except Exception as exc:
        shutil.rmtree(stage, ignore_errors=True)
        downloader.atomic_write(root() / 'failed.json', json.dumps({
            'at': dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec='seconds'), 'label': label, 'number': number,
            'area': area, 'error': str(exc)[:600]}, indent=1).encode())
        raise


def _prune():
    keep = latest()
    for b in builds()[KEEP:]:
        if keep and b['id'] == keep['id']:
            continue
        shutil.rmtree(root() / b['id'], ignore_errors=True)


def start(area=shared.DEFAULT_AREA):
    """Build in a background thread (Studio button). Raises if one is already running."""
    if area not in shared.AREAS:
        raise ValueError('Unknown area')
    with _LOCK:
        if _STATE['state'] == 'running':
            raise ValueError('A browser build is already running.')
        _STATE.update(state='running', message='Starting browser build', started_at=time.time())

    def run():
        def progress(message, *_):
            with _LOCK:
                _STATE['message'] = message
        try:
            rec = build(area, progress)
            with _LOCK:
                _STATE.update(state='complete', message=f'Browser build {rec["label"]} ready ({rec["built_at"]}).')
        except Exception as exc:  # noqa: BLE001 - reported to Studio; the previous build stays playable
            good = latest()
            with _LOCK:
                _STATE.update(state='failed', message=f'Browser build failed: {str(exc).rstrip(". ")}.'[:600] +
                              (f' Build {good["label"]} ({good["built_at"]}) is still ready to play.' if good else ' No earlier build is available.'))
    threading.Thread(target=run, daemon=True).start()
    return status()


def current_hash():
    try:
        return shared.current()['hash']
    except Exception:  # noqa: BLE001 - no active world or catalog problem; status still works
        return None


def ensure(area=shared.DEFAULT_AREA):
    """Newest build for /play/latest. Builds first (synchronously, about a second) when there is
    no build yet or the shared world changed since the latest one, so a catalog or map
    correction is in the very next browser session. If that build fails, the previous build is
    returned and the failure is recorded for Studio."""
    rec = latest()
    if not store.active():
        return rec
    if rec and rec.get('world_hash') == current_hash():
        return rec
    with _LOCK:
        if _STATE['state'] == 'running':
            return rec
    try:
        return build(area)
    except Exception:  # noqa: BLE001 - keep playing the last good build (or the plain 3D view)
        return rec


def main():
    import argparse
    ap = argparse.ArgumentParser(description='ROC Bottom browser build')
    ap.add_argument('--area', default=shared.DEFAULT_AREA, choices=sorted(shared.AREAS))
    ap.add_argument('--status', action='store_true')
    a = ap.parse_args()
    if a.status:
        print(json.dumps(status(), indent=1))
        return
    rec = build(a.area, lambda m, *x: print(m, flush=True))
    print(json.dumps(rec, indent=1))


if __name__ == '__main__':
    main()
