"""Inventory published file bytes and content-aware savings, without mutating input."""
import collections, gzip, hashlib, json, pathlib, re, subprocess, sys, zlib
root=pathlib.Path(sys.argv[1]); out=pathlib.Path('qa-storage-inventory.json')
files=[p for p in root.rglob('*') if p.is_file() and '.git' not in p.relative_to(root).parts]
sizes=collections.Counter(); ext=collections.Counter(); digests=collections.defaultdict(list)
for p in files:
 r=p.relative_to(root).as_posix(); n=p.stat().st_size; key='/'.join(r.split('/')[:2]) if r.startswith('map/') else r.split('/')[0]
 sizes[key]+=n;ext[p.suffix]+=n;digests[hashlib.sha256(p.read_bytes()).hexdigest()].append((r,n))
duplicates=sorted((v for v in digests.values() if len(v)>1),key=lambda v:(len(v)-1)*v[0][1],reverse=True)
source=subprocess.check_output(['git','ls-tree','-rlz','HEAD']).decode().split('\0')
src=collections.Counter()
for v in source:
 if not v:continue
 meta,p=v.split('\t',1);size=meta.split()[-1]
 if size.isdigit():src[p.split('/')[0]]+=int(size)
js=[(p.relative_to(root).as_posix(),p.read_text(errors='replace')) for p in files if p.suffix in ('.js','.mjs','.html','.css')]
def file_refs(name,basename=True):
 return [r for r,s in js if name in s or basename and name.split('/')[-1] in s]
photo=root/'photoreal';idx=json.loads((photo/'index.json').read_text()); keys={r['key'] for cell in idx['cells'] for r in json.loads((photo/'cells'/(cell+'.json')).read_text())}
photo_candidates=[]
for p in sorted(photo.iterdir()):
 if p.is_dir() and (p/'meta.json').exists() and p.name not in keys:
  photo_candidates.append({'name':p.name,'bytes':sum(f.stat().st_size for f in p.rglob('*') if f.is_file()),'directRefs':file_refs('photoreal/'+p.name+'/',False)})
props=json.loads(gzip.decompress((root/'map/props.json.gz').read_bytes()))
props_candidates=[]
for p in sorted((root/'map/props').iterdir()):
 if p.is_dir():props_candidates.append({'name':p.name,'bytes':sum(f.stat().st_size for f in p.rglob('*') if f.is_file()),'directRefs':file_refs(p.name,False)})
# Compute exact level-9 gzip improvements for deterministic sample of every map category.
bakes=[]
for folder in ('chunks','detail','far','ground','footprint_tiles'):
 paths=sorted((root/'map'/folder).glob('*.gz')); sample=paths[::max(1,len(paths)//180)]
 before=after=0; rawbytes=0; n=0
 for p in sample:
  old=p.read_bytes(); raw=gzip.decompress(old); packed=gzip.compress(raw,9,mtime=0)
  assert gzip.decompress(packed)==raw
  before+=len(old);after+=min(len(old),len(packed));rawbytes+=len(raw);n+=len(packed)<len(old)
 bakes.append({'folder':folder,'count':len(paths),'sample':len(sample),'smaller':n,'before':before,'after':after,'raw':rawbytes})
result={'sourceTrackedBytes':sum(src.values()),'sourceTop':dict(src.most_common(35)),'publishedBytes':sum(sizes.values()),'pagesTop':dict(sizes.most_common(30)),'extensionBytes':dict(ext.most_common()),'duplicates':duplicates,'indexedPhoto':len(keys),'unindexedPhoto':photo_candidates,'propsManifest':props,'propsCandidates':props_candidates,'gzipSamples':bakes}
out.write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
