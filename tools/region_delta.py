"""Create an immutable extension containing only new/added data, never the assembled old map."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import shutil

def read(p):
    with gzip.open(p,'rt') as f:return json.load(f)
def put(p,d):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(gzip.compress(json.dumps(d,separators=(',',':')).encode(),5,mtime=0))
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def delta(base,expanded,out,base_map_git_sha):
    if len(base_map_git_sha)!=40 or any(c not in "0123456789abcdef" for c in base_map_git_sha):raise ValueError("Expected exact map-data Git commit")
    if out.exists():raise ValueError('Output must be new')
    out.mkdir(parents=True)
    report=json.loads((expanded/'region-placeholders.json').read_text())
    old=read(base/'snapshot.json.gz');new=read(expanded/'snapshot.json.gz')
    old_ids={c['id'] for c in old['world']['chunks']}
    new_ids=[c['id'] for c in new['world']['chunks'] if c['id'] not in old_ids]
    for name in ('chunks','detail'):
        (out/name).mkdir()
        for cid in new_ids:
            p=cid.replace(':','_')+'.json.gz'
            shutil.copy2(expanded/name/p,out/name/p)
    added=0
    for cid in sorted(old_ids):
        p=cid.replace(':','_')+'.json.gz';a=base/'chunks'/p;b=expanded/'chunks'/p
        if a.read_bytes()==b.read_bytes():continue
        old_features={f['id'] for f in read(a)['features']}
        additions=[f for f in read(b)['features'] if f['id'] not in old_features]
        if additions:
            put(out/'additions'/p,additions);added+=len(additions)
    # Keep source counts and only the new road rows; original road records stay intact.
    oldroads=read(base/'roads.json.gz')['roads'];newroads=read(expanded/'roads.json.gz')['roads']
    assert oldroads==newroads[:len(oldroads)]
    put(out/'roads-additions.json.gz',newroads[len(oldroads):])
    shutil.copytree(expanded/'footprint_tiles',out/'footprint_tiles')
    (out/'manifest.json').write_text(json.dumps({'schema':'roc-region-extension/1',
      'base_map_commit':report['base_map_commit'],'base_map_git_sha':base_map_git_sha,'base_world_id':old['world']['id'],
      'base_ids':sorted(old_ids),'new_chunks':[c for c in new['world']['chunks'] if c['id'] not in old_ids],
      'coarse_region':new['detail']['coarse_region'],'region_hash':sha(base/'regions.json.gz'),
      'report':report,'added_chunk_records':added},indent=2))
    shutil.copyfile(expanded/'region-placeholders.json',out/'region-placeholders.json')
    shutil.copyfile(Path(__file__).resolve().parents[1]/'docs/licenses/Microsoft-GlobalMLBuildingFootprints-CDLA-2.0.txt',out/'Microsoft-GlobalMLBuildingFootprints-CDLA-2.0.txt')
    print('Extension bytes:',sum(p.stat().st_size for p in out.rglob('*') if p.is_file()))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for v in ('base','expanded','out'):p.add_argument(v,type=Path)
    p.add_argument('--base-map-git-sha',required=True);a=p.parse_args();delta(a.base,a.expanded,a.out,a.base_map_git_sha)
