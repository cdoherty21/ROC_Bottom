"""Fetch only the published downtown facade models needed for this view.
The game already ships them; no external imagery or new assets are generated."""
import json,urllib.request,time,shutil
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
base='https://cdoherty21.github.io/ROC_Bottom/photoreal/'
out=Path('photoreal')
def read(url):
    for i in range(3):
        try:return urllib.request.urlopen(base+url,timeout=60).read()
        except Exception:
            if i==2:raise
            time.sleep(.7*(i+1))
def get(path):
    data=read(path);p=out/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data);return len(data)
try:
    index=json.loads(read('index.json'));assert index['format']==2 and '-2_0' in index['cells']
    raw=json.loads(read('cells/-2_0.json'))
    wanted={'telesca','powers','crossroads','wilder','uniontrust','firstfed','reynolds','main17','talman'}
    rows=[x for x in raw if x['key'] in wanted];assert {'telesca','powers','crossroads'}<={x['key'] for x in rows}
    normal={'painted':'common','flaked':'common','dial':None,'flag':None}
    files={'tex/macro.webp','tex/detail.webp'}
    for row in rows:
        files.update(f"{row['key']}/{name}" for name in ['far.bin.gz','near.bin.gz','ao.webp'])
        for g in {*[x[0] for x in row['far']['groups']],*[x[0] for x in row['near']['groups']]}-{'glass'}:
            files.add(f'tex/{g}_c.webp');n=normal.get(g,g)
            if n:files.add(f'tex/{n}_n.jpg')
    with ThreadPoolExecutor(max_workers=5) as p:byte_count=sum(p.map(get,sorted(files)))
    (out/'cells').mkdir(parents=True,exist_ok=True)
    (out/'cells/-2_0.json').write_text(json.dumps(rows,separators=(',',':')))
    (out/'index.json').write_text(json.dumps({'format':2,'cell':1024,'cells':['-2_0'],'count':len(rows)}))
    print('Actual published facade subset:',len(rows),'models,',len(files),'files,',byte_count,'bytes',flush=True)
except Exception:
    # A missing published asset must not turn the candidate into a black facade.
    shutil.rmtree(out,ignore_errors=True)
    raise
