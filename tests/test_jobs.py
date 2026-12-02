"""End-to-end persistent job tests with real worker processes and a throttled local mirror."""
import hashlib
import json
import os
import shutil
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import fixtures  # noqa: E402
import world_job as jobs  # noqa: E402
import world_store as store  # noqa: E402


class SlowMirror:
    def __init__(self, data, rate=40_000):
        self.data, self.rate, self.ranges = data, rate, []
        mirror = self

        class H(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a):
                pass

            def do_HEAD(self):
                self.send_response(200)
                self.send_header('Content-Length', str(len(mirror.data)))
                self.send_header('ETag', '"fixture"')
                self.send_header('Accept-Ranges', 'bytes')
                self.end_headers()

            def do_GET(self):
                if self.path.endswith('.md5'):
                    body = (hashlib.md5(mirror.data).hexdigest() + '  x\n').encode()
                    self.send_response(200)
                    self.send_header('Content-Length', str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                rng = self.headers.get('Range', 'bytes=0-')
                a, b = rng.split('=')[1].split('-')
                start, end = int(a), int(b) if b else len(mirror.data) - 1
                end = min(end, len(mirror.data) - 1)
                mirror.ranges.append(start)
                body = mirror.data[start:end + 1]
                self.send_response(206)
                self.send_header('Content-Range', f'bytes {start}-{end}/{len(mirror.data)}')
                self.send_header('Content-Length', str(len(body)))
                self.send_header('ETag', '"fixture"')
                self.end_headers()
                step = 4096
                try:
                    for i in range(0, len(body), step):
                        self.wfile.write(body[i:i + step])
                        self.wfile.flush()
                        time.sleep(step / mirror.rate)
                except (BrokenPipeError, ConnectionResetError):
                    pass

        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), H)
        self.httpd.daemon_threads = True
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.httpd.server_port}/region.osm.pbf'

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


def wait_for(predicate, timeout=60, step=0.1):
    deadline = time.time() + timeout
    while time.time() < deadline:
        value = predicate()
        if value:
            return value
        time.sleep(step)
    raise AssertionError('timed out waiting; job=' + json.dumps(jobs.status()))


class JobTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture_dir = Path(tempfile.mkdtemp())
        cls.pbf = fixtures.write_county_pbf(cls.fixture_dir / 'region.osm.pbf')

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.fixture_dir, True)

    def setUp(self):
        self.root = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.root, True)
        p = patch.object(store, 'ROOT', self.root)
        p.start()
        self.addCleanup(p.stop)
        self.mirror = SlowMirror(self.pbf.read_bytes())
        self.addCleanup(self.mirror.close)
        env = patch.dict(os.environ, {'ROC_WORLD_SOURCE_URL': self.mirror.url, 'ROC_NO_LOGON_RESUME': '1', 'ROC_REGION': 'osm-monroe'})
        env.start()
        self.addCleanup(env.stop)
        self.addCleanup(self._stop_workers)

    def _stop_workers(self):
        for p in list(jobs._children):
            if p.poll() is None:
                p.kill()
                p.wait()
        jobs._children.clear()

    def test_crash_resume_pause_cancel_and_reuse(self):
        proc = jobs.spawn('county')
        # Crash (like a power cut) after some bytes have been durably committed.
        wait_for(lambda: (jobs.read_job() or {}).get('done', 0) > 50_000)
        part_meta = self.root / 'raw'
        wait_for(lambda: any(json.loads(p.read_text()).get('committed', 0) > 0 for p in part_meta.glob('*.part.json')))
        proc.kill()  # SIGKILL on POSIX, TerminateProcess on Windows: an abrupt crash
        proc.wait()
        st = jobs.status()
        self.assertEqual(st['state'], 'interrupted')
        self.assertFalse(st['alive'])
        committed = max(json.loads(p.read_text())['committed'] for p in part_meta.glob('*.part.json'))
        # Studio restart: resumes automatically from the committed byte.
        self.mirror.ranges.clear()
        jobs.resume_interrupted()
        wait_for(lambda: self.mirror.ranges)
        self.assertEqual(self.mirror.ranges[0], committed)
        # Pause: the worker stops downloading without holding a connection.
        wait_for(lambda: jobs.status().get('state') == 'running')
        jobs.control('pause')
        wait_for(lambda: jobs.status().get('state') == 'paused')
        done_at_pause = jobs.read_job().get('done')
        time.sleep(1.5)
        self.assertEqual(jobs.read_job().get('done'), done_at_pause)
        jobs.control('resume')
        final = wait_for(lambda: jobs.status() if jobs.status().get('state') in ('complete', 'failed') else None, timeout=120)
        self.assertEqual(final['state'], 'complete', final)
        self.assertGreaterEqual(final['resumed'], True)
        meta = store.manifest()
        self.assertEqual(meta['id'], final['snapshot'])
        self.assertEqual(meta['feature_count'], 2)
        self.assertEqual(meta['source']['md5'], hashlib.md5(self.pbf.read_bytes()).hexdigest())
        self.assertIn(meta['id'], store.snapshots())
        # Second build: provider checksum unchanged, so the saved world is reused without downloading.
        self.mirror.ranges.clear()
        jobs.spawn('county')
        again = wait_for(lambda: jobs.status() if jobs.status().get('state') in ('complete', 'failed') else None)
        self.assertEqual(again['state'], 'complete', again)
        self.assertTrue(again['result']['reused'])
        self.assertEqual(self.mirror.ranges, [])
        self.assertEqual(store.active(), meta['id'])

    def test_cancel_keeps_partial_and_does_not_auto_resume(self):
        jobs.spawn('county')
        wait_for(lambda: (jobs.read_job() or {}).get('done', 0) > 20_000)
        jobs.control('cancel')
        st = wait_for(lambda: jobs.status() if jobs.status().get('state') == 'cancelled' else None, timeout=40)
        self.assertFalse(st['alive'])
        self.assertTrue(list((self.root / 'raw').glob('*.part')))
        self.assertIsNone(jobs.resume_interrupted())
        self.assertIsNone(store.active())
        # Resume after cancel restarts from saved bytes.
        self.mirror.ranges.clear()
        jobs.control('resume')
        wait_for(lambda: self.mirror.ranges)
        self.assertGreater(self.mirror.ranges[0], 0)
        jobs.control('cancel')
        wait_for(lambda: jobs.status().get('state') == 'cancelled', timeout=40)

    def test_second_worker_refuses_to_start(self):
        jobs.spawn('county')
        with self.assertRaises(ValueError):
            jobs.spawn('county')
        jobs.control('cancel')
        wait_for(lambda: not jobs.worker_alive(), timeout=40)


if __name__ == '__main__':
    unittest.main()
