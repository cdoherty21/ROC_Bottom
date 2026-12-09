"""Resumable, verifiable bulk downloads for ROC Engine.

Design goals (see docs/WORLD_PIPELINE.md, "Download reliability"):

* Data is written to ``<name>.part`` and committed in small blocks.  After each
  committed block the file is flushed, fsynced and a JSON sidecar
  (``<name>.part.json``) records how many bytes are durable.  After a crash or
  power loss the partial file is truncated back to the last committed byte, so
  garbage written by an interrupted OS write is never trusted.
* Each HTTP request asks for one bounded byte range (``Range: bytes=a-b``) and
  validates ``Content-Range``.  ``If-Range`` (ETag or Last-Modified) detects a
  provider file that changed between requests; the partial is then discarded.
* There is no overall time limit.  Every socket operation has an adaptive idle
  timeout, a stall detector aborts connections that stop delivering data, and
  retryable failures back off exponentially (with jitter, honouring
  ``Retry-After``).  The failure counter resets whenever bytes arrive.
* After repeated failures the downloader switches method: Python (urllib) →
  native ``curl`` → Windows BITS (Windows only), and back again.
* One connection at a time per provider, a descriptive User-Agent and
  ``Retry-After`` support keep within public mirror usage policies.
* The final file must match the expected size and the provider MD5; a SHA-256
  is returned for provenance.  A checksum mismatch discards the partial and
  restarts once before failing.

Only the Python standard library is used.
"""
from __future__ import annotations

import email.utils
import hashlib
import http.client
import json
import os
import random
import re
import shutil
import socket
import ssl
import subprocess
import sys
import threading
import time
from dataclasses import dataclass, field, replace
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

USER_AGENT = 'ROCBottom/0.5 (+https://github.com/cdoherty21/ROC_Bottom; single-connection bulk extract client)'
MiB = 1024 * 1024


class Cancelled(Exception):
    """The user cancelled the job.  Partial data is preserved."""


class DownloadError(Exception):
    """A download failure with a user-facing hint.

    ``retryable`` failures are retried automatically by :func:`download`; a
    non-retryable failure means this source cannot be used right now (missing
    file, refused access, disk full, repeated checksum mismatch).
    """

    def __init__(self, message, hint='', retryable=False, retry_after=None, status=None):
        super().__init__(message)
        self.hint = hint
        self.retryable = retryable
        self.retry_after = retry_after
        self.status = status


class SourceChanged(DownloadError):
    """The provider replaced the file while we were downloading it."""

    def __init__(self, message='The provider published a new version of this file during the download'):
        super().__init__(message, 'The partial download was discarded and will restart from the new version.', retryable=True)


@dataclass
class Policy:
    """Tunable retry/timeout behaviour.  Defaults suit a home laptop on Wi-Fi."""
    connect_timeout: float = 30.0       # seconds to establish a connection
    read_timeout: float = 45.0          # initial idle timeout for a single socket read
    max_read_timeout: float = 180.0     # adaptive ceiling after repeated timeouts
    stall_seconds: float = 90.0         # abort if fewer than stall_bytes arrive in this window
    stall_bytes: int = 64 * 1024
    block_size: int = 8 * MiB           # initial bytes per HTTP range request
    min_block: int = 1 * MiB
    max_block: int = 32 * MiB
    read_size: int = 256 * 1024         # bytes per socket read
    commit_bytes: int = 4 * MiB         # fsync + sidecar update interval (bytes)...
    commit_seconds: float = 2.0         # ...or at least this often on slow connections
    backoff_base: float = 2.0
    backoff_max: float = 300.0          # never wait more than 5 minutes between attempts
    switch_after: int = 4               # consecutive failures before trying the next method
    give_up_after: float | None = 24 * 3600  # seconds without any progress before failing; None = never
    methods: tuple = ('python', 'curl', 'bits')
    max_retry_after: float = 3600.0     # cap on provider-requested Retry-After waits
    report_interval: float = 0.4        # progress callback throttle (seconds)
    sleep: object = time.sleep          # injectable for tests


@dataclass
class Remote:
    url: str
    size: int
    etag: str | None = None
    last_modified: str | None = None
    final_url: str | None = None
    accept_ranges: bool = True

    @property
    def validator(self):
        # Weak ETags are not valid for If-Range; fall back to Last-Modified.
        if self.etag and not self.etag.startswith('W/'):
            return self.etag
        return self.last_modified


@dataclass
class Status:
    """Snapshot of transfer state passed to the progress callback."""
    phase: str = 'downloading'
    done: int = 0
    total: int = 0
    speed: float = 0.0
    eta: float | None = None
    retries: int = 0
    method: str = 'python'
    error: str | None = None
    hint: str | None = None
    next_retry_at: float | None = None
    url: str = ''
    extra: dict = field(default_factory=dict)

    def as_dict(self):
        pct = (100.0 * self.done / self.total) if self.total else None
        return {'phase': self.phase, 'done': self.done, 'total': self.total, 'percent': None if pct is None else round(pct, 2),
                'speed_bps': round(self.speed), 'eta_s': None if self.eta is None else round(self.eta), 'retries': self.retries,
                'method': self.method, 'error': self.error, 'hint': self.hint, 'next_retry_at': self.next_retry_at, 'url': self.url, **self.extra}


class SpeedMeter:
    """Exponentially weighted transfer rate over roughly the last 8 seconds."""

    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.rate = 0.0
        self.last = None
        self.pending = 0

    def add(self, n):
        now = self.clock()
        if self.last is None:
            self.last = now
        self.pending += n
        dt = now - self.last
        if dt >= 0.5:
            sample = self.pending / dt
            alpha = min(1.0, dt / 8.0)
            self.rate = sample if self.rate == 0 else self.rate + alpha * (sample - self.rate)
            self.pending = 0
            self.last = now
        return self.rate

    def reset(self):
        self.last = None
        self.pending = 0


# ---------------------------------------------------------------------------
# small helpers

def atomic_write(path: Path, data: bytes, attempts=20):
    """Write a small file atomically.  Retries os.replace for Windows sharing violations."""
    path = Path(path)
    tmp = path.with_name(path.name + '.tmp' + str(os.getpid()))
    with tmp.open('wb') as f:
        f.write(data)
        f.flush()
        try:
            os.fsync(f.fileno())
        except OSError:
            pass
    for i in range(attempts):
        try:
            os.replace(tmp, path)
            return
        except PermissionError:
            # Antivirus, indexers or a concurrent reader can briefly hold the file on Windows.
            if i == attempts - 1:
                tmp.unlink(missing_ok=True)
                raise
            time.sleep(0.05 * (i + 1))


def read_json(path: Path, default=None):
    try:
        return json.loads(Path(path).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return default


def hash_file(path, algorithm='sha256', block=4 * MiB):
    h = hashlib.new(algorithm)
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(block), b''):
            h.update(chunk)
    return h.hexdigest()


def hash_files(path, algorithms=('md5', 'sha256'), block=4 * MiB, progress=None):
    """Hash once, computing several digests."""
    hashes = {a: hashlib.new(a) for a in algorithms}
    total = os.path.getsize(path)
    done = 0
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(block), b''):
            for h in hashes.values():
                h.update(chunk)
            done += len(chunk)
            if progress:
                progress(done, total)
    return {a: h.hexdigest() for a, h in hashes.items()}


def retry_after_seconds(value):
    if not value:
        return None
    try:
        return max(0.0, float(value))
    except ValueError:
        try:
            return max(0.0, email.utils.parsedate_to_datetime(value).timestamp() - time.time())
        except (TypeError, ValueError, OverflowError):
            return None


def human_bytes(n):
    n = float(n or 0)
    for unit in ('B', 'KiB', 'MiB', 'GiB', 'TiB'):
        if n < 1024 or unit == 'TiB':
            return f'{n:.1f} {unit}' if unit != 'B' else f'{int(n)} B'
        n /= 1024


def classify(exc):
    """Turn any exception from a transfer into a DownloadError with an actionable hint."""
    if isinstance(exc, DownloadError):
        return exc
    if isinstance(exc, HTTPError):
        code = exc.code
        after = retry_after_seconds(exc.headers.get('Retry-After') if exc.headers else None)
        if code in (429, 503):
            return DownloadError(f'Provider is busy or rate limiting (HTTP {code})',
                                 'Waiting for the provider; the download resumes automatically. No action needed.',
                                 retryable=True, retry_after=max(60.0, after or 0), status=code)
        if code in (500, 502, 504, 520, 521, 522, 523, 524):
            return DownloadError(f'Provider server error (HTTP {code})', 'Temporary server problem; retrying automatically.',
                                 retryable=True, retry_after=after, status=code)
        if code == 416:
            return DownloadError('Provider rejected the resume position (HTTP 416)',
                                 'The partial file no longer matches the provider file; it will restart.', retryable=True, status=code)
        if code in (401, 403):
            return DownloadError(f'Provider refused access (HTTP {code})',
                                 'A firewall, proxy or provider block is refusing this download. Try another network, or download the file in a browser and use "Use local file".',
                                 status=code)
        if code in (404, 410):
            return DownloadError(f'File not found at provider (HTTP {code})',
                                 'The provider moved the file. ROC Engine will try another mirror.', status=code)
        return DownloadError(f'Unexpected provider response (HTTP {code})', 'Retrying automatically.', retryable=True, status=code)
    if isinstance(exc, OSError) and getattr(exc, 'errno', None) in (28, 112):  # ENOSPC / ERROR_DISK_FULL
        return DownloadError('The disk is full', 'Free disk space or set ROC_WORLD_ROOT to a drive with more space, then press Resume.')
    if isinstance(exc, (socket.timeout, TimeoutError)):
        return DownloadError('The connection timed out while waiting for data',
                             'Slow or unstable network. The download keeps its progress and retries with a longer timeout.', retryable=True)
    if isinstance(exc, ssl.SSLError):
        return DownloadError(f'Secure connection failed: {exc}',
                             'Often caused by unstable Wi-Fi or antivirus HTTPS scanning; retrying. If it persists, check the system clock and antivirus web shield.',
                             retryable=True)
    if isinstance(exc, URLError):
        reason = exc.reason
        if isinstance(reason, (socket.timeout, TimeoutError)):
            return classify(reason)
        if isinstance(reason, socket.gaierror):
            return DownloadError('No internet connection (name lookup failed)',
                                 'Waiting for the network to come back; the download resumes automatically.', retryable=True)
        if isinstance(reason, ssl.SSLError):
            return classify(reason)
        return DownloadError(f'Network error: {reason}', 'Waiting for the network; the download resumes automatically.', retryable=True)
    if isinstance(exc, (ConnectionError, http.client.HTTPException, EOFError)):
        return DownloadError(f'Connection dropped: {exc.__class__.__name__}',
                             'The download keeps its progress and resumes automatically.', retryable=True)
    if isinstance(exc, OSError):
        return DownloadError(f'Network or file error: {exc}', 'Retrying automatically.', retryable=True)
    return DownloadError(f'{exc.__class__.__name__}: {exc}', 'Unexpected error; see logs/world-job.log.')


def _request(url, method='GET', headers=None):
    h = {'User-Agent': USER_AGENT, 'Accept-Encoding': 'identity'}
    h.update(headers or {})
    return Request(url, method=method, headers=h)


class _Control:
    """Cooperative pause/cancel and progress reporting shared by all methods."""

    def __init__(self, control, progress, policy, status):
        self.control = control or (lambda: 'run')
        self.progress = progress or (lambda status: None)
        self.policy = policy
        self.status = status
        self.meter = SpeedMeter()
        self.last_report = 0.0

    def state(self):
        value = self.control()
        if value == 'cancel':
            raise Cancelled('Cancelled by user; downloaded data is preserved')
        return value

    def report(self, force=False):
        now = time.monotonic()
        if force or now - self.last_report >= self.policy.report_interval:
            self.last_report = now
            s = self.status
            remaining = max(0, s.total - s.done)
            s.eta = remaining / s.speed if s.speed > 1 else None
            self.progress(s)

    def add(self, n):
        self.status.done += n
        self.status.speed = self.meter.add(n)
        self.report()

    def wait_while_paused(self):
        """Block (without holding a connection) while the user has paused the job."""
        if self.state() != 'pause':
            return
        previous = self.status.phase
        self.status.phase = 'paused'
        self.status.speed = 0
        self.report(force=True)
        while self.state() == 'pause':
            self.policy.sleep(0.5)
        self.status.phase = previous
        self.meter.reset()
        self.report(force=True)

    def sleep(self, seconds, reason):
        """Interruptible back-off wait that keeps the UI informed."""
        self.status.phase = 'waiting to retry'
        self.status.next_retry_at = time.time() + seconds
        self.status.speed = 0
        self.report(force=True)
        waited = 0.0
        while waited < seconds:  # counts requested sleep, so an injected test clock never busy-waits
            self.wait_while_paused()
            step = min(0.5, seconds - waited)
            self.policy.sleep(step)
            waited += step
        self.status.next_retry_at = None
        self.status.phase = 'downloading'
        self.meter.reset()


# ---------------------------------------------------------------------------
# metadata

def probe(url, policy=None, control=None, progress=None) -> Remote:
    """HEAD the URL (following redirects) with retries; returns size and validators."""
    policy = policy or Policy()
    status = Status(phase='contacting provider', url=url)
    ctl = _Control(control, progress, policy, status)
    return _with_retries(lambda: _probe_once(url, policy), ctl, policy)


def _probe_once(url, policy):
    with urlopen(_request(url, 'HEAD'), timeout=policy.connect_timeout) as res:
        length = res.headers.get('Content-Length')
        if not length or not length.isdigit():
            raise DownloadError('Provider did not report the file size', 'Try another mirror.')
        return Remote(url=url, size=int(length), etag=res.headers.get('ETag'), last_modified=res.headers.get('Last-Modified'),
                      final_url=res.geturl(), accept_ranges=res.headers.get('Accept-Ranges', 'bytes').lower() != 'none')


def fetch_text(url, policy=None, control=None, progress=None, limit=64 * 1024) -> str:
    """Small text resource (checksum, state file) with the same retry policy."""
    policy = policy or Policy()
    ctl = _Control(control, progress, policy, Status(phase='contacting provider', url=url))

    def once():
        with urlopen(_request(url), timeout=policy.connect_timeout) as res:
            data = res.read(limit + 1)
        if len(data) > limit:
            raise DownloadError('Provider metadata file is unexpectedly large', 'Try another mirror.')
        return data.decode('utf-8', 'replace')
    return _with_retries(once, ctl, policy)


def _with_retries(fn, ctl, policy):
    failures = 0
    started = time.time()
    while True:
        ctl.wait_while_paused()
        try:
            return fn()
        except Cancelled:
            raise
        except Exception as exc:  # noqa: BLE001 - classified below
            err = classify(exc)
            if isinstance(exc, HTTPError):
                exc.close()
            if not err.retryable:
                raise err from exc
            failures += 1
            ctl.status.retries += 1
            ctl.status.error, ctl.status.hint = str(err), err.hint
            if policy.give_up_after is not None and time.time() - started > policy.give_up_after:
                raise DownloadError(f'{err} (still failing after {int(time.time()-started)} s)', err.hint) from exc
            ctl.sleep(_backoff(failures, policy, err.retry_after), str(err))


def _backoff(failures, policy, retry_after=None):
    delay = min(policy.backoff_max, policy.backoff_base * (2 ** min(failures - 1, 16)))
    delay = delay * (0.5 + random.random() / 2)
    if retry_after:
        delay = max(delay, min(retry_after, policy.max_retry_after))
    return delay


# ---------------------------------------------------------------------------
# persistent partial state

class Partial:
    """A ``.part`` file plus a sidecar recording the durable byte count."""

    def __init__(self, dest: Path, remote: Remote, md5=None):
        self.dest = Path(dest)
        self.part = self.dest.with_name(self.dest.name + '.part')
        self.meta_path = self.dest.with_name(self.dest.name + '.part.json')
        self.remote = remote
        self.md5 = md5
        self.committed = 0
        self.meta = {}
        self._load()

    def identity(self):
        return {'url': self.remote.url, 'size': self.remote.size, 'etag': self.remote.etag,
                'last_modified': self.remote.last_modified, 'md5': self.md5}

    def _load(self):
        meta = read_json(self.meta_path, {}) or {}
        ident = self.identity()
        # A checksum-pinned file is proven by its MD5 at the end, so CDN validators (which differ between
        # edge servers for the same bytes) must not throw its progress away.
        keys = ('url', 'size', 'md5') if self.md5 else tuple(ident)
        same = meta and all(meta.get(k) == ident[k] for k in keys if k != 'md5' or ident[k])
        if not same:
            # Different file (new provider version, other mirror) or legacy partial without a sidecar.
            legacy_ok = (not meta and self.part.exists() and self.md5 and self.remote.size
                         and self.part.stat().st_size <= self.remote.size)
            if legacy_ok:
                # v0.4 partials had no sidecar; keep their bytes because the final MD5 still verifies them.
                self.committed = self.part.stat().st_size
            else:
                self.part.unlink(missing_ok=True)
                self.committed = 0
            self.meta = {**ident, 'committed': self.committed, 'created_at': time.time(), 'checksum_failures': 0}
            self.save()
            return
        self.meta = meta
        self.committed = int(meta.get('committed', 0))
        actual = self.part.stat().st_size if self.part.exists() else 0
        if actual < self.committed:
            # Sidecar claims more than exists (e.g. file restored from elsewhere): trust only the file.
            self.committed = actual
        if actual > self.committed:
            # Bytes after the last fsync may be garbage after a power loss: drop them.
            with self.part.open('r+b') as f:
                f.truncate(self.committed)
        if self.committed > self.remote.size:
            self.reset()

    def save(self):
        self.meta.update(committed=self.committed, updated_at=time.time())
        self.dest.parent.mkdir(parents=True, exist_ok=True)
        atomic_write(self.meta_path, json.dumps(self.meta).encode())

    def reset(self):
        self.part.unlink(missing_ok=True)
        self.committed = 0
        self.save()

    def commit(self, f=None, size=None):
        if f is not None:
            f.flush()
            try:
                os.fsync(f.fileno())
            except OSError:
                pass
        self.committed = size if size is not None else self.part.stat().st_size
        self.save()

    def discard(self):
        self.part.unlink(missing_ok=True)
        self.meta_path.unlink(missing_ok=True)


# ---------------------------------------------------------------------------
# public entry point

def download(url, dest, *, md5=None, remote: Remote | None = None, policy: Policy | None = None,
             control=None, progress=None) -> dict:
    """Download ``url`` to ``dest`` resumably.  Returns provenance info.

    ``control()`` returns ``'run'``, ``'pause'`` or ``'cancel'``; ``progress(status)``
    receives a :class:`Status`.  Raises :class:`Cancelled` or a non-retryable
    :class:`DownloadError`.  Partial data is always preserved on failure.
    """
    policy = policy or Policy()
    dest = Path(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    status = Status(url=url)
    ctl = _Control(control, progress, policy, status)
    if remote is None:
        remote = probe(url, policy, control, progress)
    if md5 or _PINNED.search(url):
        # Immutable content (MD5-pinned, or a URL at a fixed git commit): ignore ETag/Last-Modified. CDN
        # edges report different validators for identical bytes, which looked like "the provider published a
        # new version" and restarted the download forever. The MD5 (when known) still verifies the result.
        remote = replace(remote, etag=None, last_modified=None)
    if dest.exists() and dest.stat().st_size == remote.size and (not md5 or hash_file(dest, 'md5') == md5.lower()):
        status.done = status.total = remote.size
        status.phase = 'already downloaded'
        ctl.report(force=True)
        return {'path': str(dest), 'sha256': hash_file(dest), 'md5': md5, 'size': remote.size, 'resumed_from': remote.size, 'method': 'cache'}
    partial = Partial(dest, remote, md5.lower() if md5 else None)
    resumed_from = partial.committed
    status.total = remote.size
    status.done = partial.committed
    checksum_failures = int(partial.meta.get('checksum_failures', 0))
    methods = [m for m in policy.methods if _method_available(m)] or ['python']
    method_index = 0
    failures = 0
    last_progress = time.time()
    timeout = policy.read_timeout
    block = policy.block_size
    while True:
        ctl.wait_while_paused()
        if partial.committed >= remote.size:
            status.phase = 'verifying download'
            status.speed = 0
            ctl.report(force=True)
            digests = hash_files(partial.part, ('md5', 'sha256'), progress=lambda d, t: (ctl.state(), None))
            if partial.part.stat().st_size != remote.size:
                partial.reset()
                status.done = 0
                continue
            if md5 and digests['md5'] != md5.lower():
                checksum_failures += 1
                partial.reset()
                partial.meta['checksum_failures'] = checksum_failures
                partial.save()
                status.done = 0
                if checksum_failures >= 2:
                    raise DownloadError('Downloaded file failed the provider checksum twice',
                                        'The mirror may be serving a corrupt file. ROC Engine will try another mirror.')
                status.error = 'Checksum mismatch; restarting the download once'
                status.hint = 'Corruption detected (possibly an unstable connection or proxy); downloading again.'
                ctl.report(force=True)
                continue
            _replace(partial.part, dest)
            partial.meta_path.unlink(missing_ok=True)
            status.phase = 'download verified'
            status.error = status.hint = None
            ctl.report(force=True)
            return {'path': str(dest), 'sha256': digests['sha256'], 'md5': digests['md5'], 'size': remote.size,
                    'resumed_from': resumed_from, 'method': status.method, 'retries': status.retries}
        method = methods[method_index % len(methods)]
        status.method = method
        status.phase = 'downloading'
        before = partial.committed
        try:
            if method == 'curl':
                _curl_fetch(remote, partial, ctl, policy, timeout)
            elif method == 'bits':
                _bits_fetch(remote, partial, ctl, policy)
            else:
                ok_blocks = _python_fetch(remote, partial, ctl, policy, timeout, block)
                if ok_blocks >= 2:
                    block = min(policy.max_block, block * 2)
                    timeout = max(policy.read_timeout, timeout * 0.8)
            failures = 0
            status.error = status.hint = None
        except Cancelled:
            raise
        except _PauseRequested:
            continue
        except Exception as exc:  # noqa: BLE001
            err = classify(exc)
            if isinstance(exc, HTTPError):
                exc.close()
            if partial.committed > before:
                last_progress = time.time()
                failures = 0
            if isinstance(err, SourceChanged):
                partial.reset()
                status.done = 0
                raise
            if err.status == 416:
                partial.reset()
                status.done = 0
            if not err.retryable:
                raise err from exc
            failures += 1
            status.retries += 1
            status.error, status.hint = str(err), err.hint
            if isinstance(exc, (socket.timeout, TimeoutError)) or 'timed out' in str(err):
                timeout = min(policy.max_read_timeout, timeout * 1.5)
            block = max(policy.min_block, block // 2)
            if failures % policy.switch_after == 0 and len(methods) > 1:
                method_index += 1
                status.hint = (err.hint + f' Switching download method to {methods[method_index % len(methods)]}.').strip()
            if policy.give_up_after is not None and time.time() - last_progress > policy.give_up_after:
                raise DownloadError(f'{err} — no progress for {int(time.time()-last_progress)} s',
                                    'Check the internet connection, then press Resume. Downloaded data is kept.') from exc
            status.done = partial.committed
            ctl.sleep(_backoff(failures, policy, err.retry_after), str(err))
        else:
            last_progress = time.time()


class _PauseRequested(Exception):
    pass


def _replace(src, dst, attempts=40):
    for i in range(attempts):
        try:
            os.replace(src, dst)
            return
        except PermissionError:
            if i == attempts - 1:
                raise
            time.sleep(0.1 * (i + 1))


def _method_available(method):
    if method == 'python':
        return True
    if method == 'curl':
        return shutil.which('curl') is not None
    if method == 'bits':
        return os.name == 'nt' and shutil.which('powershell') is not None
    return False


# ---------------------------------------------------------------------------
# method 1: Python ranged requests

_PINNED = re.compile(r'/[0-9a-f]{40}/')
_RANGE = re.compile(r'bytes (\d+)-(\d+)/(\d+|\*)')


def _python_fetch(remote, partial, ctl, policy, timeout, block):
    """Download sequential bounded ranges until complete.  Returns blocks completed."""
    blocks = 0
    with partial.part.open('ab') as _:
        pass
    with partial.part.open('r+b') as f:
        while partial.committed < remote.size:
            if ctl.state() == 'pause':
                partial.commit(f)
                raise _PauseRequested()
            start = partial.committed
            end = min(remote.size, start + block) - 1
            headers = {'Range': f'bytes={start}-{end}'}
            if remote.validator:
                headers['If-Range'] = remote.validator
            res = urlopen(_request(remote.final_url or remote.url, headers=headers), timeout=min(timeout, policy.connect_timeout * 2))
            try:
                sock_timeout(res, timeout)
                if res.status == 206:
                    m = _RANGE.match(res.headers.get('Content-Range', ''))
                    if not m or int(m.group(1)) != start:
                        raise DownloadError('Provider returned the wrong byte range', 'Retrying.', retryable=True)
                    if m.group(3) != '*' and int(m.group(3)) != remote.size:
                        raise SourceChanged()
                    want = int(m.group(2)) - start + 1
                elif res.status == 200:
                    length = int(res.headers.get('Content-Length') or -1)
                    etag, modified = res.headers.get('ETag'), res.headers.get('Last-Modified')
                    if length != remote.size or (remote.etag and etag and etag != remote.etag) or \
                            (not remote.etag and remote.last_modified and modified and modified != remote.last_modified):
                        raise SourceChanged()
                    if start != 0:
                        # Server ignored Range: cannot resume here; keep data and let another method try.
                        raise DownloadError('Provider ignored the resume request', 'Trying another download method.', retryable=True)
                    want = remote.size  # whole body, streamed sequentially
                else:
                    raise DownloadError(f'Unexpected HTTP status {res.status}', 'Retrying.', retryable=True)
                f.seek(start)
                got = 0
                uncommitted = 0
                last_commit = time.monotonic()
                window_start = time.monotonic()
                window_bytes = 0
                while got < want:
                    if ctl.state() == 'pause':
                        partial.commit(f, start + got)
                        raise _PauseRequested()
                    data = res.read1(min(policy.read_size, want - got))  # returns as soon as any data arrives
                    if not data:
                        raise http.client.IncompleteRead(b'', want - got)
                    f.write(data)
                    got += len(data)
                    uncommitted += len(data)
                    window_bytes += len(data)
                    ctl.add(len(data))
                    now = time.monotonic()
                    if uncommitted >= policy.commit_bytes or now - last_commit >= policy.commit_seconds:
                        partial.commit(f, start + got)
                        uncommitted = 0
                        last_commit = now
                    if now - window_start >= policy.stall_seconds:
                        if window_bytes < policy.stall_bytes:
                            raise DownloadError('Download stalled (almost no data received)',
                                                'The connection stopped delivering data; reconnecting.', retryable=True)
                        window_start, window_bytes = now, 0
                partial.commit(f, start + got)
                blocks += 1
            except BaseException:
                # Keep whatever arrived intact before the failure.
                try:
                    pos = f.tell()
                    if pos > partial.committed:
                        partial.commit(f, pos)
                except (OSError, ValueError):
                    pass
                ctl.status.done = partial.committed
                raise
            finally:
                res.close()
    return blocks


def sock_timeout(res, timeout):
    """Apply an idle read timeout to an open urllib response's socket."""
    for path in (('fp', 'raw', '_sock'), ('fp', '_sock')):
        obj = res
        try:
            for attr in path:
                obj = getattr(obj, attr)
            obj.settimeout(timeout)
            return
        except AttributeError:
            continue


# ---------------------------------------------------------------------------
# method 2: native curl (bundled with Windows 10 1803+ as curl.exe)

def _curl_fetch(remote, partial, ctl, policy, timeout):
    exe = shutil.which('curl')
    if not exe:
        raise DownloadError('curl is not available', '', retryable=True)
    start = partial.committed
    with partial.part.open('ab'):
        pass
    cmd = [exe, '--location', '--fail', '--silent', '--show-error', '--connect-timeout', str(int(policy.connect_timeout)),
           '--speed-limit', str(max(1, int(policy.stall_bytes / policy.stall_seconds))), '--speed-time', str(int(policy.stall_seconds)),
           '--user-agent', USER_AGENT, '--continue-at', str(start), '--output', str(partial.part), remote.final_url or remote.url]
    flags = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, creationflags=flags)
    last = start
    paused = False
    try:
        while proc.poll() is None:
            time.sleep(0.5)
            size = partial.part.stat().st_size if partial.part.exists() else 0
            if size > last:
                ctl.add(size - last)
                last = size
            if size > remote.size:
                break
            state = ctl.state()
            if state == 'pause':
                paused = True
                break
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
        stderr = ''
        if proc.stderr:
            stderr = (proc.stderr.read() or b'').decode('utf-8', 'replace').strip()
            proc.stderr.close()
        size = partial.part.stat().st_size if partial.part.exists() else 0
        if size > remote.size:
            with partial.part.open('r+b') as f:
                f.truncate(start)
            size = start
        with partial.part.open('r+b') as f:
            partial.commit(f, size)
        ctl.status.done = size
    if paused:
        raise _PauseRequested()
    if proc.returncode not in (0, None):
        code = proc.returncode
        if code == 22:
            status = re.search(r'error: (\d{3})', stderr)
            n = int(status.group(1)) if status else 0
            raise classify(HTTPError(remote.url, n or 500, stderr, {}, None))
        if code == 33:
            raise DownloadError('curl: provider does not support resume', 'Trying another method.', retryable=True)
        if code == 23:
            raise DownloadError('curl could not write the file (disk full or locked)',
                                'Free disk space, close programs that may lock the file, then press Resume.')
        raise DownloadError(f'curl failed (exit {code}): {stderr[:200]}', 'Retrying automatically.', retryable=True)
    if partial.committed < remote.size:
        raise DownloadError('curl ended before the file was complete', 'Resuming.', retryable=True)


# ---------------------------------------------------------------------------
# method 3: Windows Background Intelligent Transfer Service

_BITS_SCRIPT = r'''
$ErrorActionPreference = 'Stop'
$name = $env:ROC_BITS_NAME; $url = $env:ROC_BITS_URL; $dest = $env:ROC_BITS_DEST
$job = Get-BitsTransfer -Name $name -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $job) { $job = Start-BitsTransfer -Source $url -Destination $dest -DisplayName $name -Asynchronous -Priority Foreground -RetryInterval 60 -RetryTimeout 86400 }
elseif ($job.JobState -eq 'Suspended') { Resume-BitsTransfer -BitsJob $job -Asynchronous | Out-Null }
while ($true) {
  $job = Get-BitsTransfer -Name $name | Select-Object -First 1
  $state = "$($job.JobState)"
  Write-Output ("{0}|{1}|{2}" -f $state, $job.BytesTransferred, $job.BytesTotal)
  [Console]::Out.Flush()
  if ($state -eq 'Transferred') { Complete-BitsTransfer -BitsJob $job; Write-Output 'DONE'; break }
  if ($state -eq 'Error' -or $state -eq 'Cancelled') { Write-Output ("ERROR|" + $job.ErrorDescription); break }
  Start-Sleep -Seconds 1
}
'''


def _bits_fetch(remote, partial, ctl, policy):
    """Let Windows BITS download the whole file (it survives reboots by itself)."""
    name = 'ROCBottom-' + hashlib.sha1((remote.url + str(remote.size)).encode()).hexdigest()[:12]
    target = partial.dest.with_name(partial.dest.name + '.bits')
    cmd = ['powershell', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', _BITS_SCRIPT]
    # Values go through the environment: PowerShell -Command does not pass trailing arguments as $args.
    env = dict(os.environ, ROC_BITS_NAME=name, ROC_BITS_URL=remote.final_url or remote.url, ROC_BITS_DEST=str(target))
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, env=env,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    base = ctl.status.done
    last = 0
    reader_lines = []

    def reader():
        for line in proc.stdout:
            reader_lines.append(line.strip())
    t = threading.Thread(target=reader, daemon=True)
    t.start()
    paused = False
    try:
        while proc.poll() is None or reader_lines:
            while reader_lines:
                line = reader_lines.pop(0)
                if line == 'DONE':
                    break
                if line.startswith('ERROR|'):
                    raise DownloadError('Windows BITS failed: ' + line[6:], 'Retrying with another method.', retryable=True)
                parts = line.split('|')
                if len(parts) == 3 and parts[1].isdigit():
                    done = int(parts[1])
                    ctl.status.method = 'bits'
                    ctl.status.done = done
                    ctl.status.speed = ctl.meter.add(max(0, done - last))
                    last = done
                    ctl.report()
            if ctl.state() == 'pause':
                paused = True
                subprocess.run(['powershell', '-NoProfile', '-Command', f"Get-BitsTransfer -Name '{name}' | Suspend-BitsTransfer"],
                               capture_output=True, creationflags=subprocess.CREATE_NO_WINDOW, timeout=60)
                break
            time.sleep(0.5)
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
        t.join(5)
        errors = ''
        if proc.stderr:
            errors = proc.stderr.read() or ''
            proc.stderr.close()
        if proc.stdout:
            proc.stdout.close()
    if paused:
        ctl.status.done = base
        raise _PauseRequested()
    if proc.returncode not in (0, None) or errors.strip():
        raise DownloadError('Windows BITS helper failed: ' + errors.strip()[:300], 'Retrying with another method.', retryable=True)
    if not target.exists() or target.stat().st_size != remote.size:
        raise DownloadError('Windows BITS result is incomplete', 'Retrying.', retryable=True)
    # Hand the complete file to the normal verification path.
    _replace(target, partial.part)
    partial.commit(None, remote.size)
    ctl.status.done = remote.size
