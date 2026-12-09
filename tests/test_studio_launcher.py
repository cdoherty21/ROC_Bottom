import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, Mock

import studio_launcher as launcher
import updater


class LauncherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def test_marker_expires(self):
        path = self.root / launcher.UPDATE_MARKER
        self.assertFalse(launcher.update_pending(self.root))
        path.touch()
        os.utime(path, (100, 100))
        self.assertTrue(launcher.update_pending(self.root, now=101))
        self.assertFalse(launcher.update_pending(self.root, now=100 + launcher.UPDATE_GRACE))

    def test_existing_studio_not_restarted(self):
        with patch.object(launcher, 'healthy', return_value=True), \
             patch.object(launcher.webbrowser, 'open') as browser, \
             patch.object(updater, 'relaunch') as launch:
            launcher.start(self.root)
        launch.assert_not_called()
        browser.assert_called_once_with('http://127.0.0.1:8765/studio')

    def test_start_waits_for_health(self):
        child = Mock()
        child.poll.return_value = None
        with patch.object(launcher, 'healthy', side_effect=[False, True]), \
             patch.object(updater, 'port_free', return_value=True), \
             patch.object(updater, 'relaunch', return_value=child) as launch, \
             patch.object(launcher.webbrowser, 'open') as browser:
            launcher.start(self.root, sleep=lambda _: None)
        launch.assert_called_once()
        self.assertEqual(launch.call_args.args[-1], str(self.root.resolve()))
        browser.assert_called_once()

    def test_update_prevents_competing_launch(self):
        (self.root / launcher.UPDATE_MARKER).touch()
        with patch.object(launcher, 'healthy') as health, \
             patch.object(updater, 'relaunch') as launch, \
             patch.object(launcher.webbrowser, 'open') as browser:
            with self.assertRaisesRegex(RuntimeError, 'not responding'):
                launcher.start(self.root, timeout=1, clock=iter([0, 2]).__next__, sleep=lambda _: None)
        launch.assert_not_called()
        browser.assert_not_called()
        health.assert_not_called()

    def test_other_server_is_not_replaced(self):
        with patch.object(launcher, 'healthy', return_value=False), \
             patch.object(updater, 'port_free', return_value=False), \
             patch.object(updater, 'relaunch') as launch, \
             patch.object(launcher.webbrowser, 'open') as browser:
            with self.assertRaises(RuntimeError):
                launcher.start(self.root, timeout=1, clock=iter([0, 2]).__next__, sleep=lambda _: None)
        launch.assert_not_called()
        browser.assert_not_called()

    def test_health_rejects_wrong_service(self):
        with patch.object(launcher.http.client, 'HTTPConnection') as factory:
            c = factory.return_value
            response = c.getresponse.return_value
            response.status = 200
            response.read.return_value = b'{"status":"ok"}'
            self.assertFalse(launcher.healthy(8765))
            response.read.return_value = json.dumps({'status':'ok', 'local_only':True, 'version':'0.8', 'started_at':1.0}).encode()
            self.assertTrue(launcher.healthy(8765))
            response.status = 302
            self.assertFalse(launcher.healthy(8765))
            c.close.assert_called()

    def test_failed_update_releases_marker(self):
        path = self.root / launcher.UPDATE_MARKER
        path.touch()
        with patch.object(updater, '_main_update', side_effect=OSError('test failure')):
            with self.assertRaises(OSError):
                updater.main(['--root', str(self.root)])
        self.assertFalse(path.exists())


if __name__ == '__main__':
    unittest.main()
