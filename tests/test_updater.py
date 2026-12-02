"""Update and restart: real temporary git repositories (origin + user checkout)."""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import updater

GIT_ENV = ['-c', 'user.name=ROC Test', '-c', 'user.email=roc@example.invalid', '-c', 'commit.gpgsign=false']


def g(cwd, *args):
    subprocess.run(['git', *GIT_ENV, *args], cwd=cwd, check=True, capture_output=True, text=True)


@unittest.skipUnless(shutil.which('git'), 'git not installed')
class UpdaterTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, self.tmp, True)
        self.dev = self.tmp / 'dev'; self.dev.mkdir()
        g(self.dev, 'init', '-q', '-b', 'main')
        (self.dev / 'app.py').write_text('VALUE = 1\n'); (self.dev / 'requirements-world.txt').write_text('osmium\n')
        g(self.dev, 'add', '.'); g(self.dev, 'commit', '-qm', 'first')
        g(self.tmp, 'clone', '-q', str(self.dev), 'user')
        self.user = self.tmp / 'user'
        self.smoke = ['-c', 'import app']

    def publish(self, files, message):
        for name, text in files.items():
            (self.dev / name).write_text(text)
        g(self.dev, 'add', '.'); g(self.dev, 'commit', '-qm', message)

    def test_check_and_fast_forward_update(self):
        self.assertEqual(updater.check(self.user)['behind'], 0)
        self.publish({'app.py': 'VALUE = 2\n'}, 'Add GPS')
        info = updater.check(self.user)
        self.assertEqual((info['behind'], info['latest_message']), (1, 'Add GPS'))
        r = updater.apply(self.user, sys.executable, self.smoke, log=lambda m: None)
        self.assertTrue(r['ok'] and r['updated'], r)
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 2\n')
        self.assertEqual(updater.check(self.user)['behind'], 0)
        self.assertEqual(updater.apply(self.user, sys.executable, self.smoke)['messages'], ['Already up to date.'])

    def test_requirements_change_is_deferred_while_a_job_runs(self):
        self.publish({'requirements-world.txt': 'osmium\nlaspy\n'}, 'New package')
        r = updater.apply(self.user, sys.executable, self.smoke, install=False)
        self.assertTrue(r['ok']); self.assertTrue(any('next update' in m for m in r['messages']))

    def test_conflicting_local_edit_is_kept_and_explained(self):
        (self.user / 'app.py').write_text('VALUE = 99  # my edit\n')
        self.publish({'app.py': 'VALUE = 2\n'}, 'Change app')
        r = updater.apply(self.user, sys.executable, self.smoke)
        self.assertFalse(r['ok']); self.assertIn('app.py', r['error'])
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 99  # my edit\n')

    def test_broken_update_rolls_back(self):
        self.publish({'app.py': 'VALUE = = 2\n'}, 'Broken')
        r = updater.apply(self.user, sys.executable, self.smoke)
        self.assertFalse(r['ok']); self.assertIn('rolled back', r['error'])
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 1\n')

    def test_not_a_git_install(self):
        plain = self.tmp / 'zip'; plain.mkdir()
        info = updater.check(plain)
        self.assertFalse(info['available']); self.assertIn('git', info['error'])

    def test_port_free(self):
        import socket
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0)); s.listen()
            self.assertFalse(updater.port_free(s.getsockname()[1]))


if __name__ == '__main__':
    unittest.main()


class AfterUpdateTests(unittest.TestCase):
    def test_outdated_world_rebuilds_automatically_once(self):
        import json
        from unittest.mock import patch
        import studio
        import world_job as jobs
        import world_store as store
        root = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, root, True)
        with patch.object(store, 'ROOT', root):
            road = {'id': 'r', 'kind': 'road', 'points': [[0, 0], [10, 0]], 'tags': {'highway': 'residential'}}
            with patch.object(store, 'PIPELINE_VERSION', 1):
                store.build([road], {'source_id': 'osmfr-finger-lakes'})
            (root / 'update-status.json').write_text(json.dumps({'ok': True, 'messages': ['Updated a → b.'], 'rebuild_if_outdated': True}))
            calls = []
            with patch.object(jobs, 'spawn', side_effect=lambda *a: calls.append(a)), patch.object(jobs, 'worker_alive', return_value=False):
                status = studio.after_update()
                again = studio.after_update()
            self.assertEqual(calls, [('county', 'osmfr-finger-lakes')])  # same map source, started once
            self.assertTrue(any('rebuilt automatically' in m for m in status['messages']))
            self.assertNotIn('rebuild_if_outdated', json.loads((root / 'update-status.json').read_text()))
            self.assertEqual(again['ok'], True)
