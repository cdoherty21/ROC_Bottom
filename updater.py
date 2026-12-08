"""Update ROC Studio from GitHub and restart it.  Used by Studio's "Update and restart".

Flow (Studio stays responsive until it hands over):
1. Studio checks for updates with ``check()`` (``git fetch`` + commit counts).
2. On "Update and restart" Studio starts this script detached and shuts itself down.
3. This script waits for Studio's port to close, then ``apply()``:
   ``git pull --ff-only``; ``pip install -r requirements-world.txt`` only when that file
   changed; an import smoke test of the new code.  If the smoke test fails and the
   working tree was clean, it rolls back to the previous commit, so Studio always comes
   back up.  Local edits are never discarded.
4. It records the result in ``ROOT/update-status.json`` and relaunches Studio
   silently, with output saved to logs/studio.log; the open browser tab reloads itself.
5. On startup Studio reads the status; if the saved world predates the new pipeline it
   starts the rebuild automatically ("rebuild_if_outdated").

Background world jobs run in their own processes and are not interrupted.
"""
import argparse
import json
import os
import socket
import subprocess
import sys
import time
from pathlib import Path

APP = Path(__file__).resolve().parent
NO_WINDOW = subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
SMOKE = ['-c', 'import studio, world_acquire, world_job, world_store, world_regions, world_detail, downloader']


def _run(cmd, app, timeout=180):
    try:
        r = subprocess.run(cmd, cwd=str(app), capture_output=True, text=True, timeout=timeout, creationflags=NO_WINDOW,
                           stdin=subprocess.DEVNULL)
        return r.returncode, (r.stdout or '').strip(), (r.stderr or '').strip()
    except (OSError, subprocess.SubprocessError) as exc:
        return 1, '', str(exc)


def git(app, *args, timeout=120):
    return _run(['git', *args], app, timeout)


def check(app=APP, fetch=True):
    """Update availability.  Never raises; ``available`` is False when this copy is not a git checkout."""
    info = {'available': False, 'behind': 0, 'ahead': 0, 'dirty': [], 'error': None}
    if not (Path(app) / '.git').exists():
        info['error'] = 'This copy was not installed with git, so it cannot update itself. Download the latest version from GitHub or reinstall with git clone.'
        return info
    code, branch, err = git(app, 'rev-parse', '--abbrev-ref', 'HEAD')
    if code:
        info['error'] = 'Git is not available: ' + (err or 'unknown error')[:200] + '. Install Git for Windows and restart Studio.'
        return info
    info.update(available=True, branch=branch)
    info['current'] = git(app, 'rev-parse', '--short', 'HEAD')[1]
    info['current_message'] = git(app, 'log', '-1', '--format=%s')[1]
    info['current_date'] = git(app, 'log', '-1', '--format=%cI')[1]
    if fetch:
        code, _, err = git(app, 'fetch', '--quiet', 'origin', branch, timeout=90)
        if code:
            info['error'] = 'Could not reach GitHub: ' + (err.splitlines()[-1] if err else 'unknown error')[:200]
    upstream = f'origin/{branch}'
    # Finished work is merged into main. A copy left on an older side branch would otherwise report
    # "up to date" forever, so when main already contains everything on this branch, follow main instead.
    if branch not in ('main', 'HEAD'):
        if fetch:
            git(app, 'fetch', '--quiet', 'origin', 'main', timeout=90)
        merged = git(app, 'merge-base', '--is-ancestor', 'HEAD', 'origin/main')[0] == 0
        ahead_main = int(git(app, 'rev-list', '--count', 'HEAD..origin/main')[1] or 0) if merged else 0
        ahead_branch = int(git(app, 'rev-list', '--count', f'HEAD..{upstream}')[1] or 0) if git(app, 'rev-parse', '--verify', '--quiet', upstream)[0] == 0 else 0
        if merged and ahead_main and not ahead_branch:
            info['switch_to'] = 'main'; info['from_branch'] = branch; upstream = 'origin/main'
    code, behind, _ = git(app, 'rev-list', '--count', f'HEAD..{upstream}')
    if code == 0:
        info['behind'] = int(behind or 0)
        info['ahead'] = int(git(app, 'rev-list', '--count', f'{upstream}..HEAD')[1] or 0)
        if info['behind']:
            info['latest_message'] = git(app, 'log', '-1', '--format=%s', upstream)[1]
            info['changes'] = [line for line in git(app, 'log', '--format=%s', '-n', '8', f'HEAD..{upstream}')[1].splitlines()]
    # porcelain lines are "XY path"; split instead of slicing because _run strips leading spaces
    info['dirty'] = [line.split(None, 1)[1] for line in git(app, 'status', '--porcelain', '--untracked-files=no')[1].splitlines() if len(line.split(None, 1)) == 2]
    return info


def apply(app=APP, python=sys.executable, smoke=SMOKE, install=True, log=print):
    """Pull, install changed requirements, smoke-test.  Returns a result dict (never raises)."""
    result = {'ok': False, 'updated': False, 'messages': [], 'at': time.time()}
    info = check(app, fetch=True)
    result['before'] = info.get('current')
    if not info['available']:
        result['error'] = info['error']
        return result
    if info['error'] and not info['behind']:
        result['error'] = info['error'] + '. Studio restarted without updating; try again when online.'
        return result
    if not info['behind']:
        result.update(ok=True, after=info.get('current'), messages=['Already up to date.'])
        return result
    old = git(app, 'rev-parse', 'HEAD')[1]
    clean = not info['dirty']
    # Local edits are set aside (git stash), the update is pulled, then the edits are put back on top.
    # Where an edit and the update changed the same lines, the update wins and the owner's version of
    # that file is saved beside it as NAME.mine.EXT (the stash entry is kept too). Nothing is discarded.
    stashed = False
    if not clean:
        label = 'roc-update ' + time.strftime('%Y-%m-%d %H:%M')
        code, out, err = git(app, '-c', 'user.name=ROC Updater', '-c', 'user.email=updater@localhost', 'stash', 'push', '--quiet', '-m', label)
        if code:
            result['error'] = f'Could not set aside your edits before updating ({(err or out)[:160]}). Commit or undo them, then try again.'
            return result
        stashed = True
    log(f'pulling {info["behind"]} update(s) onto {old[:8]}')
    if info.get('switch_to'):
        # The old branch is fully contained in main, so moving to main loses nothing.
        has_main = git(app, 'rev-parse', '--verify', '--quiet', 'refs/heads/main')[0] == 0
        code, out, err = git(app, 'checkout', '--quiet', 'main') if has_main else git(app, 'checkout', '--quiet', '-b', 'main', '--track', 'origin/main')
        if code == 0:
            result['messages'].append(f'Moved from the old branch {info["from_branch"]} to main, where the latest version is.')
            code, out, err = git(app, 'pull', '--ff-only', '--quiet', 'origin', 'main', timeout=300)
    else:
        code, out, err = git(app, 'pull', '--ff-only', '--quiet', 'origin', info['branch'], timeout=300)
    if code:
        if info.get('switch_to'):
            git(app, 'checkout', '--quiet', info['from_branch'])
        if stashed:
            git(app, 'stash', 'pop', '--quiet')
        detail = (err or out).splitlines()[-1] if (err or out) else 'unknown error'
        hint = 'Your copy has commits that are not on GitHub, so it cannot fast-forward. Ask Codex or Claude to reconcile it.'
        result['error'] = f'Update could not be applied ({detail[:160]}). {hint}'
        return result
    new = git(app, 'rev-parse', 'HEAD')[1]
    changed = git(app, 'diff', '--name-only', old, new)[1].splitlines()
    result.update(updated=True, after=new[:7], changed=len(changed), changes=info.get('changes', []))
    if stashed:
        code, out, err = git(app, 'stash', 'pop', '--quiet')
        if code == 0:
            result['messages'].append('Your local edits were kept: ' + ', '.join(info['dirty'][:5]) + '.')
        else:
            conflicted = [f for f in git(app, 'diff', '--name-only', '--diff-filter=U')[1].splitlines() if f]
            saved = []
            for name in conflicted:
                mine = subprocess.run(['git', 'show', f'stash@{{0}}:{name}'], cwd=str(app), capture_output=True, creationflags=NO_WINDOW, stdin=subprocess.DEVNULL)
                path = Path(app) / name
                if mine.returncode == 0:
                    side = path.with_name(path.stem + '.mine' + path.suffix)
                    side.write_bytes(mine.stdout); saved.append(str(side.relative_to(app)).replace(os.sep, '/'))
                git(app, 'checkout', 'HEAD', '--', name)
            git(app, 'reset', '--quiet')
            result['messages'].append('Updated. Some of your edits overlapped the update; your versions were saved as ' + ', '.join(saved[:5])
                                      + ' (also kept in git stash). Your other edits were kept in place.')
    if 'requirements-world.txt' in changed:
        if install:
            log('installing changed Python packages')
            code, out, err = _run([python, '-m', 'pip', 'install', '--disable-pip-version-check', '-r', 'requirements-world.txt'], app, 1200)
            if code:
                result['messages'].append('Package installation failed: ' + (err or out).splitlines()[-1][:200] if (err or out) else 'Package installation failed.')
            else:
                result['messages'].append('Installed updated Python packages.')
        else:
            result['messages'].append('New Python packages are needed; they install on the next update when no world job is running.')
    code, out, err = _run([python, *smoke], app, 180)
    if code:
        problem = (err or out).splitlines()[-1][:240] if (err or out) else 'unknown error'
        # A clean tree before pulling is not proof that it is still clean after
        # a potentially long installation or smoke test. Never force a reset.
        head_code, head, _ = git(app, 'rev-parse', 'HEAD')
        status_code, dirty, _ = git(app, 'status', '--porcelain', '--untracked-files=no')
        if clean and head_code == 0 and head == new and status_code == 0 and not dirty:
            rollback_code, _, rollback_error = (git(app, 'checkout', '--quiet', info['from_branch']) if info.get('switch_to')
                                                else git(app, 'reset', '--keep', '--quiet', old))
            if rollback_code == 0:
                result.update(updated=False, after=old[:7], error=f'The new version failed to start ({problem}); ROC Studio rolled back to the previous version.')
            else:
                result['error'] = f'The new version failed to start ({problem}); rollback failed or was unsafe ({rollback_error[:160]}). Check the local checkout.'
        else:
            result['error'] = f'The new version failed its start-up check ({problem}). The checkout changed or could not be verified, so it was not rolled back.'
        return result
    result['ok'] = True
    result['messages'].insert(0, f'Updated {old[:7]} → {new[:7]} ({len(changed)} files).')
    return result


def port_free(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if os.name != 'nt':  # match http.server (allow_reuse_address): lingering TIME_WAIT connections do not block Studio
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind(('127.0.0.1', port))
            return True
        except OSError:
            return False


def relaunch(app, python, port, root):
    env = dict(os.environ)
    if root:
        env['ROC_WORLD_ROOT'] = root
    cmd = [python, '-u', str(Path(app) / 'studio.py'), '--no-browser', '--port', str(port)]
    log_dir = Path(root or (Path(app) / 'data' / 'world')) / 'logs'
    log_dir.mkdir(parents=True, exist_ok=True)
    # CREATE_NO_WINDOW runs the console Python executable without a visible console.
    # Keep the standard streams usable, and close our copy of the log handle after
    # launching; the child retains its own redirected handle.
    options = {'creationflags': NO_WINDOW} if os.name == 'nt' else {'start_new_session': True}
    env['PYTHONIOENCODING'] = 'utf-8'
    with (log_dir / 'studio.log').open('ab') as log:
        log.write(('\n--- Studio restart ' + time.strftime('%Y-%m-%d %H:%M:%S') + ' ---\n').encode('utf-8'))
        log.flush()
        return subprocess.Popen(cmd, cwd=str(app), env=env, stdout=log,
                                stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, **options)


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument('--port', type=int, default=8765)
    p.add_argument('--root', help='world storage folder (ROC_WORLD_ROOT)')
    p.add_argument('--python', default=sys.executable)
    p.add_argument('--no-install', action='store_true', help='defer pip installs (a world job is running)')
    args = p.parse_args(argv)
    root = Path(args.root) if args.root else APP / 'data' / 'world'
    # The parent Studio creates this marker before handing off its port.
    # Always release it, including failed updates; stale crash markers expire.
    try:
        return _main_update(args, root)
    finally:
        try:
            (root / 'studio-update.pending').unlink(missing_ok=True)
        except OSError:
            pass


def _main_update(args, root):
    (root / 'logs').mkdir(parents=True, exist_ok=True)
    logfile = root / 'logs' / 'update.log'

    def log(msg):
        with open(logfile, 'a', encoding='utf-8') as f:
            f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + msg + '\n')
    log('update requested')
    deadline = time.monotonic() + 60
    while not port_free(args.port):
        if time.monotonic() >= deadline:
            result = {'ok': False, 'updated': False, 'messages': [], 'at': time.time(),
                      'error': 'Studio did not release its port. Update cancelled without changing files. Reopen Studio or check the running process before retrying.'}
            log('result: ' + json.dumps(result))
            tmp = root / 'update-status.json.tmp'
            tmp.write_text(json.dumps(result), encoding='utf-8')
            os.replace(tmp, root / 'update-status.json')
            return 1
        time.sleep(0.25)
    try:
        result = apply(APP, args.python, install=not args.no_install, log=log)
    except Exception as exc:  # noqa: BLE001 - Studio must always come back
        result = {'ok': False, 'updated': False, 'error': f'Unexpected update error: {exc}', 'messages': [], 'at': time.time()}
    result['rebuild_if_outdated'] = True
    log('result: ' + json.dumps(result))
    tmp = root / 'update-status.json.tmp'
    tmp.write_text(json.dumps(result), encoding='utf-8')
    os.replace(tmp, root / 'update-status.json')
    relaunch(APP, args.python, args.port, str(root))
    log('studio relaunched')
    return 0


if __name__ == '__main__':
    sys.exit(main())
