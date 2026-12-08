"""Update and restart: real temporary git repositories (origin + user checkout)."""
import os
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

    def test_old_side_branch_moves_to_main(self):
        g(self.user, 'checkout', '-q', '-b', 'old-feature')
        self.publish({'app.py': 'VALUE = 3\n'}, 'Newest work on main')
        info = updater.check(self.user)
        self.assertEqual((info.get('switch_to'), info['behind']), ('main', 1), info)
        r = updater.apply(self.user, sys.executable, self.smoke, log=lambda m: None)
        self.assertTrue(r['ok'] and r['updated'], r)
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 3\n')
        self.assertEqual(subprocess.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD'], cwd=self.user, capture_output=True, text=True).stdout.strip(), 'main')

    def test_side_branch_with_own_commits_is_left_alone(self):
        g(self.user, 'checkout', '-q', '-b', 'mine')
        (self.user / 'extra.py').write_text('X = 1\n'); g(self.user, 'add', '.'); g(self.user, 'commit', '-qm', 'local work')
        self.publish({'app.py': 'VALUE = 4\n'}, 'Main moves on')
        self.assertIsNone(updater.check(self.user).get('switch_to'))

    def test_requirements_change_is_deferred_while_a_job_runs(self):
        self.publish({'requirements-world.txt': 'osmium\nlaspy\n'}, 'New package')
        r = updater.apply(self.user, sys.executable, self.smoke, install=False)
        self.assertTrue(r['ok']); self.assertTrue(any('next update' in m for m in r['messages']))

    def test_conflicting_local_edit_is_saved_beside_and_update_applies(self):
        (self.user / 'app.py').write_text('VALUE = 99  # my edit\n')
        self.publish({'app.py': 'VALUE = 2\n'}, 'Change app')
        r = updater.apply(self.user, sys.executable, self.smoke)
        self.assertTrue(r['ok'] and r['updated'], r)
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 2\n')
        self.assertEqual((self.user / 'app.mine.py').read_text(), 'VALUE = 99  # my edit\n')
        self.assertTrue(any('app.mine.py' in m for m in r['messages']), r)

    def test_non_overlapping_local_edit_survives_update(self):
        (self.user / 'notes.txt').write_text('a\n'); g(self.user, 'add', 'notes.txt'); g(self.user, 'commit', '-qm', 'x')
        g(self.user, 'reset', '-q', '--hard', 'HEAD~1')  # keep history identical to origin
        (self.user / 'requirements-world.txt').write_text('osmium\n# mine\n')
        self.publish({'app.py': 'VALUE = 3\n'}, 'Change app')
        r = updater.apply(self.user, sys.executable, self.smoke)
        self.assertTrue(r['ok'] and r['updated'], r)
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 3\n')
        self.assertEqual((self.user / 'requirements-world.txt').read_text(), 'osmium\n# mine\n')

    def test_broken_update_rolls_back(self):
        self.publish({'app.py': 'VALUE = = 2\n'}, 'Broken')
        r = updater.apply(self.user, sys.executable, self.smoke)
        self.assertFalse(r['ok']); self.assertIn('rolled back', r['error'])
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 1\n')

    def test_smoke_failure_preserves_edits_made_during_update(self):
        self.publish({'app.py': 'VALUE = 2\n'}, 'New version')
        smoke = ['-c', "from pathlib import Path; Path('app.py').write_text('VALUE = 99'); raise SystemExit(1)"]
        r = updater.apply(self.user, sys.executable, smoke)
        self.assertFalse(r['ok'])
        self.assertIn('not rolled back', r['error'])
        self.assertEqual((self.user / 'app.py').read_text(), 'VALUE = 99')

    def test_busy_port_cancels_update_without_touching_checkout(self):
        import json
        from unittest.mock import patch
        root = self.tmp / 'world'
        with patch.object(updater, 'port_free', return_value=False), \
             patch.object(updater.time, 'monotonic', side_effect=[0, 61]), \
             patch.object(updater, 'apply') as apply, \
             patch.object(updater, 'relaunch') as relaunch:
            self.assertEqual(updater.main(['--root', str(root)]), 1)
            apply.assert_not_called()
            relaunch.assert_not_called()
        result = json.loads((root / 'update-status.json').read_text())
        self.assertFalse(result['ok'])
        self.assertIn('did not release its port', result['error'])

    def test_not_a_git_install(self):
        plain = self.tmp / 'zip'; plain.mkdir()
        info = updater.check(plain)
        self.assertFalse(info['available']); self.assertIn('git', info['error'])

    def test_relaunch_is_logged_and_console_free(self):
        from unittest.mock import patch
        app = self.tmp / 'launch'
        app.mkdir()
        root = self.tmp / 'world'
        (app / 'studio.py').write_text(
            "import os, sys\n"
            "print('Studio ready', os.environ.get('ROC_WORLD_ROOT'), sys.argv[1:])\n"
            "print('diagnostic error', file=sys.stderr)\n", encoding='utf-8')
        with patch.object(updater.subprocess, 'Popen', wraps=subprocess.Popen) as launch:
            child = updater.relaunch(app, sys.executable, 8765, str(root))
            try:
                self.assertEqual(child.wait(timeout=15), 0)
            finally:
                if child.poll() is None:
                    child.kill()
                    child.wait()
            options = launch.call_args.kwargs
            self.assertEqual(options['stdin'], subprocess.DEVNULL)
            self.assertEqual(options['stderr'], subprocess.STDOUT)
            self.assertTrue(options['stdout'].closed)
            if os.name == 'nt':
                self.assertEqual(options['creationflags'], subprocess.CREATE_NO_WINDOW)
            else:
                self.assertTrue(options['start_new_session'])
        log = (root / 'logs' / 'studio.log').read_text(encoding='utf-8')
        self.assertIn('Studio ready', log)
        self.assertIn(str(root), log)
        self.assertIn('--no-browser', log)
        self.assertIn('diagnostic error', log)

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
