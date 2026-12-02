"""Windows-only integration checks (run by the windows-latest CI job)."""
import os
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).parent))
import downloader  # noqa: E402
import world_job as jobs  # noqa: E402
import world_store as store  # noqa: E402


@unittest.skipUnless(os.name == 'nt', 'Windows only')
class WindowsTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)

    def test_runonce_logon_resume_entry(self):
        import winreg
        path = r'Software\Microsoft\Windows\CurrentVersion\RunOnce'
        try:  # INSTALL.ps1 runs these tests: keep a real pending resume entry intact
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, path) as key:
                existing = winreg.QueryValueEx(key, jobs.RUNONCE_NAME)[0]
        except OSError:
            existing = None
        try:
            with patch.object(store, 'ROOT', self.tmp), patch.dict(os.environ, {'ROC_NO_LOGON_RESUME': ''}):
                self.assertTrue(jobs.register_runonce('county', 'osmfr-finger-lakes'))
                with winreg.OpenKey(winreg.HKEY_CURRENT_USER, path) as key:
                    value, _ = winreg.QueryValueEx(key, jobs.RUNONCE_NAME)
                self.assertIn('world_acquire.py', value)
                self.assertIn('--job county', value)
                self.assertIn('--source osmfr-finger-lakes', value)
                self.assertIn(str(self.tmp), value)
                self.assertTrue(jobs.unregister_runonce())
                self.assertFalse(jobs.unregister_runonce())
        finally:
            if existing is not None:
                with winreg.CreateKey(winreg.HKEY_CURRENT_USER, path) as key:
                    winreg.SetValueEx(key, jobs.RUNONCE_NAME, 0, winreg.REG_SZ, existing)

    def test_lock_is_exclusive_across_handles(self):
        with patch.object(store, 'ROOT', self.tmp):
            self.assertFalse(store.lock_held())
            with store.exclusive_build():
                self.assertTrue(store.lock_held())
            self.assertFalse(store.lock_held())

    def test_atomic_write_retries_while_a_reader_holds_the_file(self):
        import threading
        target = self.tmp / 'job.json'
        downloader.atomic_write(target, b'{"a":1}')
        reader = open(target, 'rb')  # Windows refuses replace while this handle is open
        threading.Timer(0.5, reader.close).start()
        downloader.atomic_write(target, b'{"a":2}')  # succeeds via retries once the reader closes
        self.assertEqual(target.read_bytes(), b'{"a":2}')

    def test_bits_method_against_local_server(self):
        from test_downloader import Server, DATA, MD5, fast_policy
        server = Server()
        self.addCleanup(server.close)
        dest = self.tmp / 'bits.osm.pbf'
        try:
            result = downloader.download(server.base + '/file.osm.pbf', dest, md5=MD5,
                                         policy=fast_policy(methods=('bits',), give_up_after=60, sleep=__import__('time').sleep))
        except downloader.DownloadError as exc:
            # BITS refuses jobs from non-interactive service sessions without a logged-on user.
            if any(code in str(exc) for code in ('0x800704DD', 'logged on', '0x80200010')):
                self.skipTest(f'BITS unavailable in this session: {exc}')
            raise
        self.assertEqual(result['method'], 'bits')
        self.assertEqual(dest.read_bytes(), DATA)


if __name__ == '__main__':
    unittest.main()
