import json,pathlib,subprocess,re,sys
root=pathlib.Path.cwd();live=(root/'work/live').resolve();out=(root/'work/main-fixture').resolve();out.mkdir(exist_ok=True)
manifest=json.load(open(root/'cloud/game_files.json'));known=set(manifest);version=json.load(open(live/'release.json'))['version'];base=json.load(open(live/'release.json'))['commit'];changed=set(subprocess.check_output(['git','diff','--name-only',base,'HEAD'],text=True).splitlines());files={u:f for u,f in manifest.items() if f in changed and f.endswith(('.js','.mjs','.json','.css'))}
for p in live.iterdir():
 if p.name=='.git':continue
 q=out/p.name
 if not q.exists():q.symlink_to(p,target_is_directory=p.is_dir())
for u,f in files.items():
 p=out/u[1:].replace('.mjs','.js');p.parent.mkdir(exist_ok=True,parents=True)
 if p.is_symlink():p.unlink()
 s=(root/f).read_text();s=re.sub(r'''(['"`])(/[\w./-]+\.(?:js|mjs|json|css|jpg))(?=['"`?])''',lambda a:a[1]+('../' if u.startswith('/vendor/') else './')+a[2][1:].replace('.mjs','.js') if a[2] in known else a[0],s);s=re.sub(r'''(['"`])\./([\w-]+)\.mjs\1''',r'\1./\2.js\1',s);s=re.sub(r'''((?:\bfrom|\bimport)\s*\(?\s*|\b(?:src|href)=)(["'])(\.\.?/[\w./-]+\.(?:js|css|jpg|jpeg|webp|png))\2''',lambda m:m[1]+m[2]+m[3]+'?v='+version+m[2],s)
 if f=='play3d.js':s=s.replace(' · Aerial photos: ${detail.ortho.credit} (local reference copy) ','')
 if f=='story_menu.mjs':
  # The production build always bakes headings from the sole canonical mirror.
  catalog=subprocess.check_output(['node','--input-type=module','-e',"import fs from 'node:fs';import {parseStoryBible} from './story_menu.mjs';console.log(JSON.stringify(parseStoryBible(fs.readFileSync('docs/STORY_BIBLE.md','utf8'))));"],text=True).strip()
  s=re.sub(r'/\* CATALOG_START \*/.*?/\* CATALOG_END \*/',lambda _: '/* CATALOG_START */ '+catalog+' /* CATALOG_END */',s,flags=re.S)
 p.write_text(s)
# The static routing core is copied separately by tools/cloud.mjs, not in
# game_files.json. Stage it exactly when it changed.
if 'cloud/gps_core.js' in changed:
 p=out/'gps_core.js'
 if p.is_symlink():p.unlink()
 p.write_bytes((root/'cloud/gps_core.js').read_bytes())
if 'cloud/touch.js' in changed:
 p=out/'touch.js'
 if p.is_symlink():p.unlink()
 p.write_bytes((root/'cloud/touch.js').read_bytes())
print('exact source overlay',subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),len(files),list(files.values()))

# Voice MP3s are runtime manifest entries, not JS text overlays. Preserve the
# existing staged audio directory without writing into the pinned release.
voice=root/'audio'/'act1'
if voice.is_dir():
 import shutil
 audio=out/'audio'
 if audio.is_symlink():
  source=audio.resolve();audio.unlink();audio.mkdir()
  for child in source.iterdir():(audio/child.name).symlink_to(child,target_is_directory=child.is_dir())
 audio.mkdir(exist_ok=True)
 dest=audio/'act1'
 if dest.is_symlink():dest.unlink()
 shutil.copytree(voice,dest,dirs_exist_ok=True)
