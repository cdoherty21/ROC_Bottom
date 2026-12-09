"""Local Windows desktop launcher. No downloads or changes to world assets."""
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import time
import webbrowser

APP = Path(__file__).resolve().parent
PORT = 8765
UPDATE_MARKER = 'studio-update.pending'
# An abandoned marker must not permanently lock out startup. Normal updates
# remove it in a finally block; the long grace interval is a crash fallback.
UPDATE_GRACE = 30 * 60


def update_pending(root, now=None):
    try:
        age = (time.time() if now is None else now) - (Path(root) / UPDATE_MARKER).stat().st_mtime
        return age < UPDATE_GRACE
    except FileNotFoundError:
        return False


def healthy(port):
    connection = http.client.HTTPConnection('127.0.0.1', port, timeout=1)
    try:
        connection.request('GET', '/api/health')
        response = connection.getresponse()
        if response.status != 200:
            return False
        payload = json.loads(response.read(8192))
        return (isinstance(payload, dict) and payload.get('status') == 'ok'
                and payload.get('local_only') is True and bool(payload.get('version'))
                and isinstance(payload.get('started_at'), (float, int)))
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        connection.close()


def console_python(executable):
    path = Path(executable)
    candidate = path.with_name('python.exe')
    return str(candidate if path.name.lower() == 'pythonw.exe' and candidate.is_file() else path)


def start(root, port=PORT, timeout=90, clock=time.monotonic, sleep=time.sleep):
    """Reuse a healthy server; otherwise launch once and open only after health.
    Never terminate a process occupying the port or launch during an update.
    """
    import updater
    root = Path(root).resolve()
    deadline = clock() + timeout
    child = None
    while True:
        if not update_pending(root):
            if healthy(port):
                if not webbrowser.open(f'http://127.0.0.1:{port}/studio'):
                    raise RuntimeError(f'Studio is running, but the browser could not be opened. Open http://127.0.0.1:{port}/studio manually.')
                return
            if child is not None and child.poll() is not None:
                # A competing launcher may have won the bind. Check health
                # before reporting failure, but never keep spawning processes.
                if updater.port_free(port):
                    raise RuntimeError('Studio exited during startup. Check logs/studio.log.')
            elif child is None and updater.port_free(port):
                # Recheck marker immediately before starting a child.
                if not update_pending(root):
                    child = updater.relaunch(APP, console_python(sys.executable), port, str(root))
        if clock() >= deadline:
            raise RuntimeError('Studio is not responding yet. An update or another process may be active. No existing process was stopped. Check logs/studio.log and logs/update.log, then try again.')
        sleep(.35)


def install_shortcut(root, port=PORT):
    """Create/update our own shortcut using the current Windows user's Desktop."""
    if os.name != 'nt':
        return False
    exe = Path(console_python(sys.executable))
    pythonw = exe.with_name('pythonw.exe')
    if not pythonw.is_file():
        return False
    launcher = APP / 'studio_launcher.pyw'
    if not launcher.is_file():
        return False
    # Arguments are passed through the environment, never interpolated as
    # PowerShell source. Preserve custom storage and port across relaunches.
    env = dict(os.environ, ROC_SHORTCUT_EXE=str(pythonw),
               ROC_SHORTCUT_ARGS=subprocess.list2cmdline([str(launcher), '--root', str(Path(root).resolve()), '--port', str(port)]),
               ROC_SHORTCUT_CWD=str(APP))
    script = (
        "$ErrorActionPreference='Stop'; "
        "$shell=New-Object -ComObject WScript.Shell; "
        "$path=Join-Path ($shell.SpecialFolders.Item('Desktop')) 'ROC Studio.lnk'; "
        "$link=$shell.CreateShortcut($path); "
        "if ((Test-Path -LiteralPath $path) -and $link.Arguments -notlike '*studio_launcher.pyw*') { exit 3 }; "
        "$link.TargetPath=$env:ROC_SHORTCUT_EXE; $link.Arguments=$env:ROC_SHORTCUT_ARGS; "
        "$link.WorkingDirectory=$env:ROC_SHORTCUT_CWD; $link.Description='Open ROC Studio and ROC Bottom'; "
        "$link.Save()"
    )
    result = subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',script],
                            env=env, capture_output=True, timeout=15,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    return result.returncode == 0
