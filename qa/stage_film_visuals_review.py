"""QA only: stage the previous visual director/art beside candidate runtime.
The production build is never altered; both use the native actor factory."""
import pathlib, subprocess, re, json
root=pathlib.Path.cwd(); out=root/'work/main-fixture'
version=json.load(open(out/'release.json'))['version']; known=set(json.load(open(root/'cloud/game_files.json')))
base='10ba02d3fd72950cf279bc1ed2664c40bf5f6762'
def old(src,dst):
 s=subprocess.check_output(['git','show',base+':'+src],text=True)
 s=re.sub(r'''(['"`])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['"`?])''',lambda a:a[1]+'./'+a[2][1:].replace('.mjs','.js') if a[2] in known else a[0],s)
 s=re.sub(r'''(['"`])\./([\w-]+)\.mjs\1''',r'\1./\2.js\1',s)
 s=s.replace("'./story_interior_art.js'","'./film-before-interior.js'")
 s=re.sub(r'''((?:\bfrom|\bimport)\s*\(?\s*|\b(?:src|href)=)(["'])(\.\.?/[\w./-]+\.(?:js|css|jpg|jpeg|webp|png))\2''',lambda m:m[1]+m[2]+m[3]+'?v='+version+m[2],s)
 (out/dst).write_text(s)
old('story_cinematics.js','film-before-director.js')
old('story_interior_art.mjs','film-before-interior.js')
p=out/'story3d.js';s=p.read_text();needle='const cinematic=createStoryCinematics({makeActor});';assert needle in s
if p.is_symlink():p.unlink()
p.write_text(s.replace(needle,needle+'window.__qaFilmNativeActor=makeActor;',1))
