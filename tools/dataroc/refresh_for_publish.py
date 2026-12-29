"""When map-data advances, rebuild public evidence against the exact publish map.

Only the runner's local copy of the derived overlays is changed. A failed
source keeps the previous evidence strictly guarded; the release manifest
will show which overlays were withheld. No source fetch on ordinary pushes.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
def read(p):
    return json.loads(gzip.decompress(p.read_bytes()))
def required(map_dir,overlay_dir,fixture):
    about=json.loads((map_dir/'about.json').read_text());commit=about['commit']
    fixture_hash=hashlib.sha256(fixture.read_bytes()).hexdigest()
    stale=[]
    for kind in ('tree','road','zoning'):
        try:
            d=read(overlay_dir/(kind+'_overlay.json.gz'))
            if d['map_commit']==commit and d.get('map_built_at')==about.get('built_at') and (kind!='tree' or d.get('fixture_reference_sha256')==fixture_hash):
                continue
        except (OSError,ValueError,KeyError):
            pass
        stale.append(kind)
    return stale
def execute(script,*args):
    subprocess.run([sys.executable,str(HERE/script),*map(str,args)],check=True,timeout=240)
def refresh(map_dir,overlay_dir,raw,fixture):
    from fetch_sources import TREE,fetch_roads
    stale=required(map_dir,overlay_dir,fixture)
    raw.mkdir(parents=True,exist_ok=True)
    for kind in stale:
        target=overlay_dir/(kind+'_overlay.json.gz');tmp=target.with_name(target.name+'.tmp')
        try:
            if kind=='tree':
                src=raw/'trees.parquet'
                with urllib.request.urlopen(TREE,timeout=45) as r:src.write_bytes(r.read())
                if src.read_bytes()[:4]!=b'PAR1':raise ValueError('Invalid tree export')
                execute('reconcile_trees.py',map_dir,src,tmp)
            elif kind=='road':
                src=raw/'nys_streets.json';fetch_roads(map_dir,src)
                execute('reconcile_roads.py',map_dir,src,tmp)
            else:
                src=raw/'county_zones.geojson';execute('fetch_zoning.py',src)
                execute('reconcile_zoning.py',map_dir,src,tmp)
            data=read(tmp)
            if data['map_commit']!=json.loads((map_dir/'about.json').read_text())['commit']:raise ValueError('Wrong map revision')
            tmp.replace(target)
            print('Reconciled',kind,'for current map',flush=True)
        except Exception as exc:
            print(f'::warning::DataROC {kind} refresh failed: {type(exc).__name__}: {exc}. Existing evidence is still guarded; verify map/dataroc.json.',flush=True)
            tmp.unlink(missing_ok=True)
    remaining=required(map_dir,overlay_dir,fixture)
    if remaining:print('::warning::Unrefreshed DataROC evidence: '+', '.join(remaining),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('map',type=Path);p.add_argument('--check',action='store_true');p.add_argument('--overlay',type=Path,default=ROOT/'cloud/dataroc');p.add_argument('--raw',type=Path,default=ROOT/'.cloud/dataroc-raw')
    a=p.parse_args();fixture=ROOT/'mapillary_street_points.mjs'
    if a.check:
        stale=required(a.map,a.overlay,fixture);print('Stale evidence:',stale)
        sys.exit(1 if stale else 0)
    refresh(a.map,a.overlay,a.raw,fixture)
