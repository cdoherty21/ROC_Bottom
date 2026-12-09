"""Download reliability tests against a local HTTP server with injected faults."""
import hashlib
import json
import os
import re
import shutil
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import downloader
from downloader import Cancelled, DownloadError, Policy

DATA = os.urandom(3 * 1024 * 1024 + 12345)
MD5 = hashlib.md5(DATA).hexdigest()


class Server:
    """Range-capable file server; `faults` is a list consumed one per GET request."""

    def __init__(self, data=DATA):
        self.data = data
        self.etag = '"v1"'
        self.faults = []
        self.requests = []
        self.lock = threading.Lock()
        server = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a):
                pass

            def headers_common(self, length):
                self.send_header('Content-Length', str(length))
                self.send_header('ETag', server.etag)
                self.send_header('Last-Modified', 'Tue, 01 Dec 2026 01:53:16 GMT')
                self.send_header('Accept-Ranges', 'bytes')

            def do_HEAD(self):
                if self.path.startswith('/redirect'):
                    self.send_response(302)
                    self.send_header('Location', '/file-261130.osm.pbf')
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
                self.send_response(200)
                self.headers_common(len(server.data))
                self.end_headers()

            def do_GET(self):
                if self.path.endswith('.md5'):
                    body = (hashlib.md5(server.data).hexdigest() + '  file.osm.pbf\n').encode()
                    self.send_response(200)
                    self.send_header('Content-Length', str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                with server.lock:
                    fault = server.faults.pop(0) if server.faults else None
                    server.requests.append((self.headers.get('Range'), self.headers.get('If-Range'), fault))
                if fault == '503':
                    body = b'busy'
                    self.send_response(503)
                    self.send_header('Retry-After', '0')
                    self.send_header('Content-Length', str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                if fault == '404':
                    self.send_response(404)
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
                data = server.data
                rng = self.headers.get('Range')
                if_range = self.headers.get('If-Range')
                m = re.match(r'bytes=(\d+)-(\d*)', rng or '')
                honour = m and fault != 'ignore-range' and (not if_range or if_range == server.etag)
                if honour:
                    start = int(m.group(1))
                    end = int(m.group(2)) if m.group(2) else len(data) - 1
                    end = min(end, len(data) - 1)
                    body = data[start:end + 1]
                    self.send_response(206)
                    self.send_header('Content-Range', f'bytes {start}-{end}/{len(data)}')
                else:
                    start, body = 0, data
                    self.send_response(200)
                self.headers_common(len(body))
                self.end_headers()
                if fault == 'drop':
                    self.wfile.write(body[:len(body) // 3])
                    self.wfile.flush()
                    self.connection.shutdown(2)
                    return
                if fault == 'stall':
                    self.wfile.write(body[:1000])
                    self.wfile.flush()
                    time.sleep(1.5)
                    return
                if fault == 'corrupt':
                    body = bytes(b ^ 0xFF for b in body[:10]) + body[10:]
                self.wfile.write(body)

        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base = f'http://127.0.0.1:{self.httpd.server_port}'

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def fast_policy(**kw):
    base = dict(connect_timeout=5, read_timeout=0.5, max_read_timeout=1, block_size=512 * 1024, min_block=256 * 1024,
                max_block=1024 * 1024, read_size=64 * 1024, commit_bytes=256 * 1024, backoff_base=0.001, backoff_max=0.01,
                give_up_after=20, sleep=lambda s: None, methods=('python',), max_retry_after=0.01, report_interval=0)
    base.update(kw)
    return Policy(**base)


class DownloaderTests(unittest.TestCase):
    def setUp(self):
        self.server = Server()
        self.addCleanup(self.server.close)
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.dest = self.tmp / 'file.osm.pbf'
        self.url = self.server.base + '/file.osm.pbf'

    def test_clean_download_in_blocks(self):
        statuses = []
        result = downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(), progress=lambda s: statuses.append(s.as_dict()))
        self.assertEqual(self.dest.read_bytes(), DATA)
        self.assertEqual(result['sha256'], hashlib.sha256(DATA).hexdigest())
        self.assertFalse(self.dest.with_name(self.dest.name + '.part').exists())
        self.assertFalse(self.dest.with_name(self.dest.name + '.part.json').exists())
        ranges = [r for r, _, _ in self.server.requests]
        self.assertTrue(all(r and r.startswith('bytes=') for r in ranges), ranges)
        self.assertGreater(len(ranges), 2)  # bounded blocks, not one long response
        # MD5-pinned: no If-Range (CDN validators vary by edge); the MD5 verifies the bytes instead.
        self.assertTrue(all(ir is None for _, ir, _ in self.server.requests))
        self.assertEqual(statuses[-1]['percent'], 100.0)

    def test_retries_dropped_connection_503_and_stall(self):
        self.server.faults = ['drop', '503', 'stall', 'drop']
        statuses = []
        result = downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(), progress=lambda s: statuses.append(s.as_dict()))
        self.assertEqual(self.dest.read_bytes(), DATA)
        self.assertGreaterEqual(result['retries'], 4)
        self.assertTrue(any(s['phase'] == 'waiting to retry' and s['hint'] for s in statuses))
        # Partial bytes from dropped responses were kept: a later request resumed mid-file.
        starts = [int(r.split('=')[1].split('-')[0]) for r, _, _ in self.server.requests]
        self.assertTrue(any(s % (512 * 1024) for s in starts), starts)

    def test_resume_after_crash_and_truncates_uncommitted_tail(self):
        seen = {'n': 0}

        def crash(status):
            if status.done > 1_200_000:
                raise KeyboardInterrupt  # simulates the app/computer going away
        with self.assertRaises(KeyboardInterrupt):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(), progress=crash)
        part = self.dest.with_name(self.dest.name + '.part')
        meta = json.loads(part.with_name(part.name + '.json').read_text())
        committed = meta['committed']
        self.assertGreater(committed, 0)
        # Power loss can leave garbage after the last fsync; it must be discarded.
        with part.open('ab') as f:
            f.write(b'\0' * 50000)
        self.server.requests.clear()
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA)
        first = self.server.requests[0][0]
        self.assertEqual(first, f'bytes={committed}-{min(len(DATA), committed + 512 * 1024) - 1}')

    def test_source_changed_discards_partial(self):
        with self.assertRaises(KeyboardInterrupt):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(),
                                progress=lambda s: (_ for _ in ()).throw(KeyboardInterrupt) if s.done > 600_000 else None)
        self.server.etag = '"v2"'
        self.server.data = DATA[::-1]
        new_md5 = hashlib.md5(self.server.data).hexdigest()
        # New remote identity (different ETag) -> stale partial is discarded up front.
        downloader.download(self.url, self.dest, md5=new_md5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA[::-1])

    def test_if_range_mismatch_mid_download_raises_source_changed(self):
        remote = downloader.probe(self.url, fast_policy())
        self.server.etag = '"v2"'  # file replaced after HEAD (no checksum known, so validators decide)
        with self.assertRaises(downloader.SourceChanged):
            downloader.download(self.url, self.dest, remote=remote, policy=fast_policy())

    def test_pinned_file_survives_cdn_etag_changes(self):
        # CDN edges report different ETags for identical bytes. With an MD5 the partial is kept and resumed.
        with self.assertRaises(KeyboardInterrupt):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(),
                                progress=lambda s: (_ for _ in ()).throw(KeyboardInterrupt) if s.done > 600_000 else None)
        self.server.etag = '"edge-2"'
        self.server.requests.clear()
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA)
        ranges = [r[0] for r in self.server.requests if r[0]]
        self.assertTrue(ranges and not ranges[0].startswith('bytes=0-'), ranges)

    def test_ignored_range_resumes_via_other_method_or_retries(self):
        with self.assertRaises(KeyboardInterrupt):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(),
                                progress=lambda s: (_ for _ in ()).throw(KeyboardInterrupt) if s.done > 600_000 else None)
        self.server.faults = ['ignore-range']
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA)

    def test_checksum_mismatch_restarts_once_then_succeeds(self):
        self.server.faults = ['corrupt']
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA)

    def test_checksum_failure_twice_is_reported(self):
        with self.assertRaises(DownloadError) as ctx:
            downloader.download(self.url, self.dest, md5='0' * 32, policy=fast_policy())
        self.assertIn('checksum', str(ctx.exception))
        self.assertTrue(ctx.exception.hint)

    def test_not_found_is_not_retried_forever(self):
        self.server.faults = ['404']
        with self.assertRaises(DownloadError) as ctx:
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(ctx.exception.status, 404)
        self.assertFalse(ctx.exception.retryable)

    def test_pause_closes_connection_and_resume_continues(self):
        state = {'v': 'run', 'paused_seen': False}
        statuses = []

        def control():
            return state['v']

        def progress(s):
            statuses.append(s.phase)
            if s.done > 700_000 and not state['paused_seen']:
                state['v'] = 'pause'
            if s.phase == 'paused':
                state['paused_seen'] = True
                n = len(self.server.requests)
                threading.Timer(0.3, lambda: state.update(v='run', requests_during_pause=len(self.server.requests) - n)).start()
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(sleep=time.sleep), control=control, progress=progress)
        self.assertIn('paused', statuses)
        self.assertEqual(state.get('requests_during_pause'), 0)
        self.assertEqual(self.dest.read_bytes(), DATA)

    def test_cancel_preserves_partial(self):
        state = {'v': 'run'}

        def progress(s):
            if s.done > 700_000:
                state['v'] = 'cancel'
        with self.assertRaises(Cancelled):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(), control=lambda: state['v'], progress=progress)
        part = self.dest.with_name(self.dest.name + '.part')
        self.assertGreater(part.stat().st_size, 600_000)

    def test_gives_up_when_network_down_with_actionable_error(self):
        url = 'http://127.0.0.1:9/nothing.pbf'  # discard port: connection refused
        with self.assertRaises(DownloadError) as ctx:
            downloader.probe(url, fast_policy(give_up_after=0.05, sleep=time.sleep))
        self.assertIn('Network', str(ctx.exception))
        self.assertIn('automatically', ctx.exception.hint)

    def test_legacy_v04_partial_without_sidecar_is_reused(self):
        part = self.dest.with_name(self.dest.name + '.part')
        part.write_bytes(DATA[:1_000_000])
        downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(self.dest.read_bytes(), DATA)
        first = self.server.requests[0][0]
        self.assertTrue(first.startswith('bytes=1000000-'), first)

    def test_existing_verified_file_not_downloaded_again(self):
        self.dest.write_bytes(DATA)
        result = downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy())
        self.assertEqual(result['method'], 'cache')
        self.assertEqual(self.server.requests, [])

    @unittest.skipUnless(shutil.which('curl'), 'curl not installed')
    def test_curl_fallback_resumes_same_partial(self):
        with self.assertRaises(KeyboardInterrupt):
            downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(),
                                progress=lambda s: (_ for _ in ()).throw(KeyboardInterrupt) if s.done > 600_000 else None)
        result = downloader.download(self.url, self.dest, md5=MD5, policy=fast_policy(methods=('curl',)))
        self.assertEqual(result['method'], 'curl')
        self.assertEqual(self.dest.read_bytes(), DATA)

    def test_switches_method_after_repeated_failures(self):
        self.server.faults = ['503'] * 4
        seen = []
        policy = fast_policy(methods=('python', 'curl') if shutil.which('curl') else ('python',), switch_after=2)
        downloader.download(self.url, self.dest, md5=MD5, policy=policy, progress=lambda s: seen.append(s.method))
        self.assertEqual(self.dest.read_bytes(), DATA)
        if shutil.which('curl'):
            self.assertIn('curl', seen)

    def test_classify_messages_are_actionable(self):
        import socket
        from urllib.error import URLError
        e = downloader.classify(TimeoutError('The read operation timed out'))
        self.assertTrue(e.retryable)
        self.assertIn('keeps its progress', e.hint)
        e = downloader.classify(URLError(socket.gaierror(11001, 'getaddrinfo failed')))
        self.assertIn('No internet', str(e))
        e = downloader.classify(OSError(28, 'No space left on device'))
        self.assertFalse(e.retryable)
        self.assertIn('ROC_WORLD_ROOT', e.hint)

    def test_speed_meter(self):
        t = [0.0]
        m = downloader.SpeedMeter(clock=lambda: t[0])
        m.add(0)
        for _ in range(20):
            t[0] += 1
            m.add(1_000_000)
        self.assertAlmostEqual(m.rate, 1_000_000, delta=50_000)


if __name__ == '__main__':
    unittest.main()
