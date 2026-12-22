"""Persistent, restartable world jobs shared by ROC Studio, the CLI and Windows logon.

A job (county snapshot build or NYS reference download) always runs in its own
worker process (``world_acquire.py --job <kind>``).  The worker holds the world
build lock for its whole life, so "lock held" means "a worker is alive" on every
platform, without relying on PIDs.

Files under ``ROC_WORLD_ROOT``:

* ``job.json`` — status written only by the worker (phase, bytes, speed, ETA,
  retries, errors).  Survives restarts; Studio displays it.
* ``job-control.json`` — the user's desired state (``run``, ``pause``,
  ``cancel``) written by Studio or the CLI and polled by the worker.
* ``logs/world-job.log`` — worker output, size-capped.

Automatic resume:

* Application restart: Studio calls :func:`resume_interrupted` at startup.  An
  unfinished job whose desired state is ``run`` is restarted from its
  checkpoints (partial download / committed SQLite features).
* Computer restart (Windows): while a job is unfinished, the worker registers a
  per-user ``RunOnce`` entry that relaunches it hidden at the next logon.  The
  entry is removed when the job completes, fails permanently or is cancelled.
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
import time
import traceback
import uuid
from pathlib import Path

import world_store as store
from downloader import Cancelled, atomic_write, read_json

APP = Path(__file__).resolve().parent
ACTIVE_STATES = ('starting', 'running', 'paused', 'waiting to retry')
FINAL_STATES = ('complete', 'failed', 'cancelled')
RUNONCE_NAME = 'ROCBottomWorldResume'
LOG_LIMIT = 2 * 1024 * 1024


def job_path():
    return store.ROOT / 'job.json'


def control_path():
    return store.ROOT / 'job-control.json'


def log_path():
    return store.ROOT / 'logs' / 'world-job.log'


def read_job():
    return read_json(job_path(), None)


def write_job(job):
    store.ROOT.mkdir(parents=True, exist_ok=True)
    job['updated_at'] = time.time()
    atomic_write(job_path(), json.dumps(job).encode())


def desired():
    value = (read_json(control_path(), {}) or {}).get('desired', 'run')
    return value if value in ('run', 'pause', 'cancel') else 'run'


def set_desired(value):
    store.ROOT.mkdir(parents=True, exist_ok=True)
    atomic_write(control_path(), json.dumps({'desired': value, 'at': time.time()}).encode())


def worker_alive():
    """True when some process holds the build lock (a job or snapshot activation)."""
    return store.lock_held()


def log(message):
    path = log_path()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists() and path.stat().st_size > LOG_LIMIT:
            old = path.with_suffix('.log.1')
            os.replace(path, old)
        with path.open('a', encoding='utf-8') as f:
            f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + message.rstrip() + '\n')
    except OSError:
        pass


def describe(job):
    """One-line human description (console and logs)."""
    from downloader import human_bytes
    parts = [job.get('state', ''), job.get('phase', '')]
    if job.get('total') and job.get('unit', 'bytes') == 'bytes':
        parts.append(f"{human_bytes(job.get('done', 0))} / {human_bytes(job['total'])}")
        if job.get('percent') is not None:
            parts.append(f"{job['percent']:.1f}%")
    elif job.get('total'):
        parts.append(f"{job.get('done', 0):,} / {job['total']:,}")
        if job.get('percent') is not None:
            parts.append(f"{job['percent']:.1f}%")
    elif job.get('done'):
        parts.append(f"{job['done']:,}")
    if job.get('speed_bps'):
        parts.append(human_bytes(job['speed_bps']) + '/s')
    if job.get('eta_s'):
        parts.append(f"ETA {int(job['eta_s'])//60}m{int(job['eta_s'])%60:02d}s")
    if job.get('retries'):
        parts.append(f"retries {job['retries']}")
    if job.get('error'):
        parts.append('last error: ' + job['error'])
    return ' | '.join(str(p) for p in parts if p)


# ---------------------------------------------------------------------------
# status as seen by Studio

def status():
    _reap()  # collect finished worker handles (avoids zombie processes on Linux/macOS)
    job = read_job()
    if not job:
        return {'state': 'idle'}
    job = dict(job)
    alive = worker_alive()
    job['alive'] = alive
    job['desired'] = desired()
    if job.get('state') in ACTIVE_STATES and not alive:
        # Worker died (app closed, crash, reboot).  It resumes from checkpoints.
        job['state'] = 'paused' if job['desired'] == 'pause' else 'interrupted'
        job['hint'] = ('Paused. Press Resume to continue from the saved progress.' if job['state'] == 'paused'
                       else 'Interrupted. Press Resume (or restart ROC Studio) to continue from the saved progress.')
    return job


# ---------------------------------------------------------------------------
# worker side

class Reporter:
    """Progress callback used by the worker; also implements pause/cancel."""

    def __init__(self, kind, job_id=None, write_interval=0.5):
        self.kind = kind
        self.interval = write_interval
        self.echo = bool(os.environ.get('ROC_JOB_ECHO'))
        self.last_echo = 0.0
        self.last_write = 0.0
        self.last_desired_check = 0.0
        self._desired = 'run'
        previous = read_job() or {}
        same = previous.get('kind') == kind and previous.get('state') not in FINAL_STATES
        self.job = {'id': job_id or (previous.get('id') if same else None) or uuid.uuid4().hex, 'kind': kind,
                    'state': 'running', 'phase': 'starting', 'started_at': previous.get('started_at') if same else time.time(),
                    'resumed': bool(same and (previous.get('state') != 'starting' or previous.get('resuming'))), 'retries': previous.get('retries', 0) if same else 0, 'pid': os.getpid(),
                    'error': None, 'hint': None, 'steps': STEPS.get(kind, []), 'source': previous.get('source') if same else None}
        if same and previous.get('phase'):
            self.job['resumed_phase'] = previous.get('phase')
        self._write(force=True)

    def control(self):
        now = time.monotonic()
        if now - self.last_desired_check > 0.3:
            self._desired = desired()
            self.last_desired_check = now
        return self._desired

    def _write(self, force=False):
        now = time.monotonic()
        if force or now - self.last_write >= self.interval:
            self.last_write = now
            try:
                write_job(self.job)
            except OSError:
                pass
            if self.echo and (force or now - self.last_echo >= 3):
                self.last_echo = now
                print(describe(self.job), flush=True)

    def check(self):
        """Cooperative checkpoint: raises on cancel, blocks while paused."""
        state = self.control()
        if state == 'cancel':
            raise Cancelled('Cancelled by user; downloaded data and completed work are preserved')
        if state == 'pause':
            previous = self.job.get('state')
            self.job.update(state='paused', speed_bps=0, eta_s=None)
            self._write(force=True)
            while self.control() == 'pause':
                time.sleep(0.4)
            if self.control() == 'cancel':
                raise Cancelled('Cancelled by user; downloaded data and completed work are preserved')
            self.job['state'] = previous if previous not in (None, 'paused') else 'running'
            self._write(force=True)

    def __call__(self, phase, *values, **info):
        """Legacy-compatible ``progress(phase, current, total)`` plus download status dicts."""
        self.check()
        step = (DETAIL_STEP.get(phase) if self.kind == 'detail' else EXPORT_STEP.get(phase) if self.kind == 'export' else
                {'collecting world data':0,'researching downtown buildings':1}.get(phase) if self.kind == 'research' else
                0 if self.kind in ('materials', 'relief', 'defects') else RECON_STEP.get(phase, self.job.get('step')) if self.kind == 'reconstruct' else STEP_OF.get(phase))
        update = {'phase': phase, 'state': 'running', 'current': list(values), 'speed_bps': 0, 'eta_s': None,
                  'error': None, 'hint': None, 'next_retry_at': None}
        if step is not None:
            update['step'] = step
        update['unit'] = 'bytes' if phase in BYTE_PHASES else 'items'
        if len(values) >= 2 and values[1]:
            update.update(done=values[0], total=values[1], percent=round(100 * values[0] / values[1], 2) if values[1] else None)
        elif values:
            update.update(done=values[0], total=info.get('total'), percent=None)
        if info:
            update.update(info)
        if update.get('phase') == 'waiting to retry':
            update['state'] = 'waiting to retry'
        self.job.update(update)
        self._write(force=phase != self.job.get('_last_phase'))
        self.job['_last_phase'] = phase

    def download_status(self, status):
        """Adapter for downloader.Status."""
        d = status.as_dict()
        phase = d.pop('phase')
        # downloader handles pausing itself (it closes the connection first).
        if phase == 'paused':
            self.job.update(state='paused', speed_bps=0, eta_s=None)
            self._write(force=True)
            return
        state = 'waiting to retry' if phase == 'waiting to retry' else 'running'
        retries = self.job.get('base_retries', 0) + d['retries']
        self.job.update(phase=phase, state=state, unit='bytes', step=STEP_OF.get('downloading'),
                        done=d['done'], total=d['total'], percent=d['percent'], speed_bps=d['speed_bps'], eta_s=d['eta_s'],
                        retries=retries, method=d['method'], error=d['error'], hint=d['hint'], next_retry_at=d['next_retry_at'])
        self._write(force=state != 'running')

    def finish(self, state, **fields):
        self.job.update(state=state, finished_at=time.time(), speed_bps=0, eta_s=None, next_retry_at=None, **fields)
        self.job.pop('_last_phase', None)
        self._write(force=True)


STEPS = {'reconstruct': ['Check RealityScan and hardware', 'Collect photos', 'Group photos by building', 'Align photos (RealityScan)',
                         'Reconstruct buildings', 'Blender clean-up, LODs and exports', 'Quality report'], 'research': ['Collect downtown buildings', 'Rank street references'], 'materials': ['Download photographic material maps'], 'relief': ['Measure street relief (Monroe County LiDAR 2017)'], 'defects': ['Find cracks in Mapillary street photos'], 'county': ['Check source', 'Download extract', 'Verify integrity', 'Find county boundary', 'Reconstruct features',
                    'Index chunks', 'Validate and activate'],
         'reference': ['Check source', 'Download archive', 'Verify archive'],
         'export': ['Collect world data', 'Write GeoPackage', 'Terrain and textures', 'QGIS processing', 'Blender build and UE5 export', 'Write manifest'],
         'detail': ['List LiDAR tiles', 'Download LiDAR', 'Download aerial photos', 'Measure terrain and buildings', 'Save 3D detail']}
RECON_STEP = {'checking RealityScan and hardware': 0, 'collecting photos': 1, 'cutting panorama views': 1, 'extracting video frames': 1,
              'grouping photos by building': 2, 'aligning photos in RealityScan': 3, 'RealityScan: aligning photos': 3, 'RealityScan: align': 3,
              'reconstructing buildings': 4, 'summarising': 6, 'reconstruction finished': 6}
BYTE_PHASES = ('downloading', 'NYS reference download', 'verifying download')
DETAIL_STEP = {'listing LiDAR tiles': 0, 'downloading LiDAR': 1, 'downloading aerial photos': 2, 'measuring terrain and buildings': 3,
               'filling terrain gaps': 3, 'measuring buildings': 3, 'detail ready': 4}
EXPORT_STEP = {'collecting world data': 0, 'researching downtown buildings': 0, 'writing GeoPackage': 1, 'writing terrain and textures': 2, 'QGIS: terrain GeoTIFF': 3,
               'QGIS: aerial photo mosaic': 3, 'QGIS: building project': 3, 'Blender: building meshes and exporting': 4, 'export ready': 5}
STEP_OF = {'checking source': 0, 'contacting provider': 0, 'downloading': 1, 'waiting to retry': 1, 'verifying download': 2,
           'download verified': 2, 'finding county boundary': 3, 'extracting': 4, 'scanning extract': 4, 'resuming committed features': 4,
           'reconstructing': 4, 'validating features': 5, 'indexing chunks': 5, 'activating snapshot': 6, 'already current': 6,
           'NYS reference download': 1, 'verifying NYS archive': 2}


def run_worker(kind, pbf=None, source=None, area=None):
    """Entry point of a worker process.  Returns a process exit code.

    The worker owns the build lock for its whole life.  Retryable failures
    (network down on every mirror) never end the job: it waits with
    exponential back-off and tries again until it succeeds or the user cancels.
    """
    store.ROOT.mkdir(parents=True, exist_ok=True)
    try:
        with store.exclusive_build(wait=10):
            return _worker(kind, pbf, source, area)
    except store.BuildLocked:
        print('Another ROC world job is already running; this request was ignored.', flush=True)
        return 3


def _worker(kind, pbf, source, area=None):
    import world_acquire as acquisition
    import world_reference as reference
    import world_detail as detail
    from downloader import DownloadError, _backoff, Policy
    if desired() == 'cancel':
        set_desired('run')
    reporter = Reporter(kind)
    reporter.job['source'] = source or reporter.job.get('source')
    reporter.job['pbf'] = str(pbf) if pbf else None
    reporter.job['area'] = area or reporter.job.get('area')
    log(f'worker start kind={kind} source={source} pid={os.getpid()} resumed={reporter.job.get("resumed")} root={store.ROOT}')
    register_runonce(kind, source, pbf, area)
    rounds = 0
    first_failure = None
    try:
        while True:
            try:
                if kind == 'research':
                    import world_export, world_buildings
                    meta = world_buildings.scene_catalog(world_export.collect('downtown',reporter),reporter)
                    reporter.finish('complete',phase='downtown research ready',result=meta['counts'])
                elif kind == 'reconstruct':
                    import world_realityscan
                    result = world_realityscan.run(reporter, check=reporter.check)
                    reporter.finish('complete', phase='reconstruction finished', error=None, hint=None, result=result.get('summary'))
                elif kind == 'relief':
                    import world_relief
                    meta = world_relief.acquire(reporter, control=reporter.control)
                    reporter.finish('complete', phase='street relief ready', error=None, hint=None,
                                    result={'chunks': sum(1 for v in meta['chunks'].values() if v.get('paved_m2'))})
                elif kind == 'defects':
                    import world_defects
                    meta = world_defects.acquire(reporter, control=reporter.control)
                    reporter.finish('complete', phase='street photo cracks ready', error=None, hint=None,
                                    result={'chunks': len(meta['chunks']), 'lines': sum(c.get('lines', 0) for c in meta['chunks'].values())})
                elif kind == 'materials':
                    import world_materials
                    result = world_materials.acquire(reporter)
                    reporter.finish('complete', phase='photographic materials ready', result=result)
                elif kind == 'export':
                    import world_export
                    meta = world_export.export(area or 'downtown', reporter, control=reporter.control, lock=False)
                    reporter.finish('complete', phase='export ready', error=None, hint=None,
                                    result={'area': meta['area'], 'label': meta['label'], 'counts': meta['counts'],
                                            'tools': {k: v.get('status') for k, v in meta['tools'].items()},
                                            'folder': str(world_export.export_root(meta['area']))})
                elif kind == 'detail':
                    meta = detail.acquire(reporter, control=reporter.control, on_status=reporter.download_status, lock=False,
                                         area=area if area in detail.AREAS else detail.DEFAULT_AREA)  # e.g. 'downtown' only
                    # Stepped building shapes (towers, setbacks) from the same LiDAR, over the whole detail area.
                    import world_massing
                    world_massing.build(progress=reporter, chunks=meta['chunks'])
                    reporter.finish('complete', phase='3D detail ready', error=None, hint=None,
                                    result={'measured': meta['stats']['measured'], 'buildings': meta['stats']['buildings'],
                                            'trees': meta['stats']['trees']})
                elif kind == 'reference':
                    record = reference.acquire(reporter, control=reporter.control, on_status=reporter.download_status, lock=False)
                    reporter.finish('complete', phase='NYS reference ready', error=None, hint=None,
                                    result={'feature_count': record.get('feature_count')})
                else:
                    meta = acquisition.run(path=pbf, progress=reporter, control=reporter.control, on_status=reporter.download_status,
                                           source_id=source, lock=False)
                    reporter.finish('complete', phase='world ready', snapshot=meta['id'], error=None, hint=None,
                                    result={'feature_count': meta.get('feature_count'), 'chunk_count': meta.get('chunk_count'),
                                            'reused': meta.get('reused', False)})
                break
            except DownloadError as exc:
                if not exc.retryable:
                    raise
                rounds += 1
                first_failure = first_failure or time.time()
                if time.time() - first_failure > JOB_PATIENCE:
                    raise
                delay = _backoff(rounds, Policy(backoff_max=600))
                log(f'all sources failed (round {rounds}); retrying in {delay:.0f}s: {exc}')
                reporter.job.update(state='waiting to retry', phase='waiting to retry', error=str(exc), hint=exc.hint,
                                    next_retry_at=time.time() + delay, speed_bps=0, eta_s=None,
                                    retries=reporter.job.get('retries', 0) + 1)
                reporter._write(force=True)
                deadline = time.time() + delay
                while time.time() < deadline:
                    reporter.check()
                    time.sleep(0.5)
                reporter.job.update(next_retry_at=None)
        log(f'worker complete kind={kind}')
        unregister_runonce()
        return 0
    except Cancelled as exc:
        reporter.finish('cancelled', error=None, hint=str(exc))
        log('worker cancelled')
        unregister_runonce()
        return 0
    except KeyboardInterrupt:
        reporter.job.update(state='running', hint='Interrupted by Ctrl+C; it resumes on the next start.')
        reporter._write(force=True)
        log('worker interrupted by Ctrl+C')
        return 130
    except BaseException as exc:  # noqa: BLE001 - recorded for the user
        hint = getattr(exc, 'hint', '') or hint_for(exc)
        reporter.finish('failed', error=str(exc) or exc.__class__.__name__, hint=hint)
        log('worker failed: ' + ''.join(traceback.format_exception(exc)))
        unregister_runonce()
        return 1


JOB_PATIENCE = 7 * 24 * 3600  # keep waiting for the network for up to a week


def hint_for(exc):
    text = str(exc).lower()
    if 'budget' in text or 'disk' in text or 'space' in text:
        return 'Free disk space or raise ROC_DISK_GIB / move ROC_WORLD_ROOT to a larger drive, then press Resume.'
    if 'boundary' in text:
        return 'The extract did not contain the complete Monroe County boundary. ROC Engine tries the next mirror automatically; press Resume to retry.'
    if 'another local world operation' in text:
        return 'Another world job is already running. Wait for it or cancel it first.'
    if 'memory' in text:
        return 'Close other applications to free RAM, then press Resume. Completed work is kept.'
    return 'See logs/world-job.log in the world folder for details. Press Resume to retry; completed work is kept.'


# ---------------------------------------------------------------------------
# supervisor side (ROC Studio)

_children = []
_spawn_lock = threading.Lock()


def worker_command(kind, extra=()):
    exe = Path(sys.executable)
    return [str(exe), str(APP / 'world_acquire.py'), '--job', kind, *extra]


def cleanup_temporary():
    """Delete osmium index folders left by a worker that exited (can exceed 1 GB statewide)."""
    if worker_alive():
        return
    import shutil
    for leftover in store.ROOT.glob('index-*'):
        if leftover.is_dir():
            shutil.rmtree(leftover, ignore_errors=True)


def spawn(kind, source=None, pbf=None, area=None):
    """Start a hidden worker.  Raises ValueError if one is already running."""
    extra = (('--source', source) if source else ()) + (('--pbf', str(pbf)) if pbf else ()) + (('--area', area) if area else ())
    with _spawn_lock:
        if worker_alive():
            raise ValueError('A world job is already running')
        cleanup_temporary()
        set_desired('run')
        store.ROOT.mkdir(parents=True, exist_ok=True)
        job = read_job() or {}
        if job.get('kind') != kind or job.get('state') in FINAL_STATES:
            write_job({'id': uuid.uuid4().hex, 'kind': kind, 'state': 'starting', 'phase': 'starting', 'started_at': time.time(),
                       'steps': STEPS.get(kind, []), 'source': source, 'pbf': str(pbf) if pbf else None, 'area': area})
        else:
            job.update(state='starting', error=None, hint='Resuming from saved progress', base_retries=job.get('retries', 0), resuming=True)
            write_job(job)
        env = dict(os.environ, ROC_WORLD_ROOT=str(store.ROOT), PYTHONUNBUFFERED='1')
        log_path().parent.mkdir(parents=True, exist_ok=True)
        out = open(log_path(), 'ab')
        flags = 0
        if os.name == 'nt':
            flags = subprocess.CREATE_NO_WINDOW | subprocess.CREATE_NEW_PROCESS_GROUP
        proc = subprocess.Popen(worker_command(kind, extra), cwd=str(APP), env=env, stdout=out, stderr=subprocess.STDOUT,
                                stdin=subprocess.DEVNULL, creationflags=flags)
        out.close()
        _children.append(proc)
        _reap()
        # Wait briefly until the worker owns the lock so status() never reports a false "interrupted".
        deadline = time.time() + 15
        while time.time() < deadline and proc.poll() is None and not worker_alive():
            time.sleep(0.05)
        return proc


def _reap():
    for p in list(_children):
        if p.poll() is not None:
            _children.remove(p)


def control(action):
    """Pause, resume or cancel.  Works whether or not a worker is alive."""
    job = read_job()
    if not job:
        raise ValueError('No world job to control')
    alive = worker_alive()
    if action == 'pause':
        if not alive:
            raise ValueError('No running job to pause')
        set_desired('pause')
    elif action == 'resume':
        set_desired('run')
        if not alive:
            if job.get('state') == 'complete':
                raise ValueError('The job already finished')
            spawn(job.get('kind', 'county'), job.get('source'), job.get('pbf'), job.get('area'))
    elif action == 'cancel':
        set_desired('cancel')
        if alive:
            threading.Thread(target=_ensure_stopped, args=(job.get('pid'),), daemon=True).start()
        else:
            job.update(state='cancelled', hint='Cancelled. Downloaded data and completed work are preserved.', speed_bps=0, eta_s=None)
            write_job(job)
            unregister_runonce()
    else:
        raise ValueError('Unknown action')
    return status()


def _ensure_stopped(pid, grace=25):
    """Cancellation is cooperative; terminate a worker that does not respond in time."""
    deadline = time.time() + grace
    while time.time() < deadline:
        if not worker_alive():
            return
        time.sleep(0.5)
    for p in list(_children):
        if p.poll() is None:
            p.terminate()
            try:
                p.wait(10)
            except subprocess.TimeoutExpired:
                p.kill()
    if worker_alive() and pid:
        _kill_pid(pid)
    time.sleep(1)
    if not worker_alive():
        job = read_job() or {}
        if job.get('state') not in FINAL_STATES:
            job.update(state='cancelled', hint='Cancelled. Downloaded data and completed work are preserved.')
            write_job(job)
        unregister_runonce()


def _kill_pid(pid):
    try:
        if os.name == 'nt':
            subprocess.run(['taskkill', '/PID', str(int(pid)), '/T', '/F'], capture_output=True, timeout=20,
                           creationflags=subprocess.CREATE_NO_WINDOW)
        else:
            import signal
            os.kill(int(pid), signal.SIGTERM)
    except (OSError, ValueError, subprocess.SubprocessError):
        pass


def resume_interrupted():
    """Called once at Studio startup.  Restarts an unfinished job unless the user paused or cancelled it."""
    cleanup_temporary()
    job = read_job()
    if not job or job.get('state') in FINAL_STATES or worker_alive():
        return None
    if desired() != 'run':
        return None
    log('studio auto-resume of interrupted job')
    try:
        return spawn(job.get('kind', 'county'), job.get('source'), job.get('pbf'), job.get('area'))
    except ValueError:
        return None


def shutdown_children():
    """Studio exit: leave workers running (they finish in the background) but reap handles."""
    _reap()


# ---------------------------------------------------------------------------
# Windows logon resume

def _runonce_command(kind, source=None, pbf=None, area=None):
    exe = Path(sys.executable)
    windowless = exe.with_name('pythonw.exe')
    if windowless.exists():
        exe = windowless
    extra = (f' --source {source}' if source else '') + (f' --pbf "{pbf}"' if pbf else '') + (f' --area {area}' if area else '')
    return f'"{exe}" "{APP / "world_acquire.py"}" --job {kind} --root "{store.ROOT}"{extra}'


def register_runonce(kind, source=None, pbf=None, area=None):
    if os.name != 'nt' or os.environ.get('ROC_NO_LOGON_RESUME'):
        return False
    try:
        import winreg
        with winreg.CreateKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\RunOnce') as key:
            winreg.SetValueEx(key, RUNONCE_NAME, 0, winreg.REG_SZ, _runonce_command(kind, source, pbf, area))
        return True
    except OSError:
        return False


def unregister_runonce():
    if os.name != 'nt':
        return False
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\RunOnce', 0, winreg.KEY_SET_VALUE) as key:
            winreg.DeleteValue(key, RUNONCE_NAME)
        return True
    except OSError:
        return False
