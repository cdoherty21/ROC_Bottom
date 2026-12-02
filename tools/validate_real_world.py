"""Real-data end-to-end check (manual; used by the "Real data (Windows)" workflow).

Downloads the real Monroe County source, interrupts reconstruction with an
abrupt kill, resumes, verifies the snapshot, confirms a second build reuses
the saved world, and reads chunks through the Studio HTTP API.

    py -3 tools/validate_real_world.py [--source osmfr-finger-lakes] [--root DIR]
"""
import argparse
import json
import os
import sys
import tempfile
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', default='osmfr-finger-lakes')
    ap.add_argument('--root')
    args = ap.parse_args()
    root = Path(args.root or tempfile.mkdtemp(prefix='roc-real-')).resolve()
    os.environ['ROC_WORLD_ROOT'] = str(root)
    os.environ.setdefault('ROC_NO_LOGON_RESUME', '1')
    import world_store as store
    store.ROOT = root
    import world_job as jobs

    def log(*a):
        print(time.strftime('%H:%M:%S'), *a, flush=True)

    def fail(message):
        log_file = jobs.log_path()
        if log_file.exists():
            print('--- worker log tail ---\n' + log_file.read_text(encoding='utf-8', errors='replace')[-6000:], flush=True)
        raise SystemExit(message)

    def wait(pred, timeout, what):
        end = time.time() + timeout
        while time.time() < end:
            st = jobs.status()
            if pred(st):
                return st
            if st.get('state') == 'failed':
                fail('job failed: ' + json.dumps(st))
            time.sleep(0.5)
        fail(f'timeout waiting for {what}: ' + json.dumps(jobs.status()))

    log('root', root)
    t0 = time.time()
    proc = jobs.spawn('county', args.source)
    st = wait(lambda s: s.get('phase') == 'reconstructing' and (s.get('done') or 0) >= 60000, 1800, 'reconstruction')
    log('download + boundary ok; killing worker during reconstruction at', st.get('done'))
    proc.kill()
    proc.wait()
    st = wait(lambda s: s.get('state') == 'interrupted', 30, 'interrupted state')
    log('state after kill:', st['state'])
    jobs.resume_interrupted()
    st = wait(lambda s: s.get('state') == 'complete', 1800, 'completion')
    result = st['result']
    log('complete in', round(time.time() - t0), 's', result)
    meta = store.manifest()
    assert meta['id'] == st['snapshot'], 'active snapshot mismatch'
    assert result['feature_count'] > 150000, result
    assert result['chunk_count'] > 50000, result
    assert meta['source']['md5'] and meta['source']['sha256'], meta['source']
    area = meta['coverage']
    log('source', meta['source']['source_label'], meta['source']['source_date'], 'coverage', area)
    # Second build must reuse the saved world without downloading.
    jobs.spawn('county', args.source)
    st = wait(lambda s: s.get('state') == 'complete', 600, 'reuse')
    if st['result']['reused'] is not True:
        fail('second build did not reuse the saved world: ' + json.dumps(st))
    assert store.active() == meta['id']
    log('second build reused the saved world')
    # Studio API serves chunks from disk.
    import studio
    server = ThreadingHTTPServer(('127.0.0.1', 0), studio.Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        base = f'http://127.0.0.1:{server.server_port}'
        counts = {}
        for cid in ('256:0:0', '256:0:-1', '256:-1:-1', '256:-1:0'):
            with urlopen(f'{base}/api/chunk?snapshot={meta["id"]}&id={cid.replace(":", "%3A")}') as r:
                data = json.load(r)
            counts[cid] = len(data['features'])
        from world_export import area_chunks
        pilot, label = area_chunks('park')
        street_counts = {}
        from urllib.parse import urlencode
        for cid in pilot:
            url = base + '/api/chunk?' + urlencode({'snapshot': meta['id'], 'id': cid, 'streets': 1})
            with urlopen(url) as response:
                data = json.load(response)
            for surface in data['streets']:
                street_counts[surface['kind']] = street_counts.get(surface['kind'], 0) + 1
                assert all(0 <= x <= store.SIZE and 0 <= y <= store.SIZE
                           for ring in surface['rings'] for x, y in ring), cid
            with urlopen(url) as response:
                assert json.load(response)['streets'] == data['streets'], cid
        assert all(street_counts.get(k, 0) > 0 for k in ('road', 'sidewalk', 'parking', 'white', 'yellow')), street_counts
        log(label, 'streetscape surface counts', street_counts)
        log('downtown chunk feature counts', counts)
        assert all(v > 50 for v in counts.values()), counts
    finally:
        server.shutdown()
    leftovers = list(root.glob('index-*'))
    log('leftover index folders', len(leftovers), '(removed by the next Studio start)')
    log('REAL DATA VALIDATION PASSED')


if __name__ == '__main__':
    main()
