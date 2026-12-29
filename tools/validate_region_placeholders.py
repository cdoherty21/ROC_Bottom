"""Validate a staged preview without changing any production files."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

def read(p):
    with gzip.open(p,'rt') as f:return json.load(f)

def validate(base, out):
    report=json.loads((out/'region-placeholders.json').read_text())
    orig={p.name:p for p in (base/'detail').glob('*.json.gz')}
    for name,p in orig.items():
        assert p.read_bytes()==(out/'detail'/name).read_bytes(), f'Original detail changed: {name}'
    old_count=0
    changed=0
    for p in (base/'chunks').glob('*.json.gz'):
        target=out/'chunks'/p.name
        if p.read_bytes()==target.read_bytes():
            old_count+=1;continue
        a,b=read(p),read(target);assert a['streets']==b['streets'], p.name
        by={f['id']:f for f in b['features']}
        assert all(by[f['id']]==f for f in a['features']),p.name
        changed+=1
    snapshot=read(out/'snapshot.json.gz')
    ids={c['id'] for c in snapshot['world']['chunks']}
    assert len(ids)==len(snapshot['world']['chunks'])
    assert ids==set(snapshot['detail']['chunks'])
    observed=set()
    for c in ids:
        p=out/'chunks'/(c.replace(':','_')+'.json.gz')
        d=out/'detail'/(c.replace(':','_')+'.json.gz')
        assert p.is_file() and d.is_file(),c
        observed.update(f['id'] for f in read(p)['features'] if f['kind']=='building')
    assert len(observed)==report['unique_buildings'],(len(observed),report['unique_buildings'])
    files=[p for p in out.rglob('*') if p.is_file()]
    size=sum(p.stat().st_size for p in files)
    # Reserve at least 250 MB for code, modeled buildings and future verified assets.
    assert size <= 750_000_000, f'Map exceeds reserved 750 MB limit: {size}'
    idx=read(out/'footprint_tiles/index.json.gz')
    assert all((out/'footprint_tiles'/(id+'.json.gz')).is_file() for id in idx['tiles'])
    r={'fine_tiles_byte_identical':len(orig),'old_chunk_byte_identical':old_count,
       'old_chunk_additions_only':changed,'unique_observed_buildings':len(observed),
       'map_bytes':size,'map_files':len(files),'new_tiles':report['new_tiles'],
       'footprint_tile_count':len(idx['tiles'])}
    print(json.dumps(r,indent=2),flush=True)
    return r

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('base',type=Path);p.add_argument('out',type=Path)
    a=p.parse_args();validate(a.base,a.out)
