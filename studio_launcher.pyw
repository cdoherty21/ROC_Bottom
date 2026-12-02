"""Desktop entry point; pythonw.exe runs this without a command window."""
import argparse
import ctypes
import os
from pathlib import Path
import sys
import traceback

import studio_launcher

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--root', default=os.environ.get('ROC_WORLD_ROOT', str(studio_launcher.APP / 'data' / 'world')))
    parser.add_argument('--port', type=int, default=studio_launcher.PORT)
    args = parser.parse_args()
    try:
        studio_launcher.start(args.root, args.port)
    except Exception as exc:
        try:
            logs = Path(args.root) / 'logs'
            logs.mkdir(parents=True, exist_ok=True)
            with (logs / 'launcher.log').open('a', encoding='utf-8') as log:
                traceback.print_exc(file=log)
        except OSError:
            pass
        if os.name == 'nt':
            ctypes.windll.user32.MessageBoxW(None, str(exc) + '\n\nWorld files were not deleted. Logs: ' + str(Path(args.root) / 'logs'), 'ROC Studio startup', 0x10)
        else:
            print(str(exc), file=sys.stderr)
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())
