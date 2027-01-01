"""Import complete verified original fictional Act I dialogue. Fail closed."""
import argparse,json,pathlib,shutil,hashlib,subprocess
root=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument('source',type=pathlib.Path);p.add_argument('--check',action='store_true')
a=p.parse_args()
script="import {ACT_ONE_SCREENPLAY,ACT_ONE_DRIVE} from './act_one_screenplay.mjs';console.log(JSON.stringify([...Object.values(ACT_ONE_SCREENPLAY).flat(),...ACT_ONE_DRIVE]));"
canon=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=root))
entries=json.loads((a.source/'voice-assets.json').read_text());actual={v['id']:v for v in entries};assert len(actual)==len(entries)==len(canon)==321,'Require 321 verified unique clips'
bank={};files=[];anchors={}
for c in canon:
 v=actual[c['id']]
 assert v['speaker']==c['speaker'] and v['text']==c['text'],c['id']
 assert v['qa']=='exact' and v.get('identity_qc') in ('matched','reference-locked-short'),c['id']
 assert isinstance(v.get('reference_sha256'),str) and len(v['reference_sha256'])==64,c['id']
 assert anchors.setdefault(v['speaker'],v['reference_sha256'])==v['reference_sha256'],c['id']
 assert 0<v['duration']<45,c['id']
 src=a.source/v['url'].lstrip('/')
 assert hashlib.sha256(src.read_bytes()).hexdigest()==v['sha256'],c['id']
 bank[c['id']]={**c,'voiceId':'cast-'+c['speaker'].lower().replace(' ','-'),'url':'/audio/act1-v2/'+c['id']+'.mp3','duration':v['duration'],'sha256':v['sha256']}
 files.append((src,bank[c['id']]['url']))
assert len(anchors)==len(set(anchors.values()))==12,'Twelve unique stable actor anchor hashes required'
if not a.check:
 routes=root/'cloud/game_files.json';registry=json.loads(routes.read_text())
 for src,url in files:
  dst=root/url.lstrip('/');dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);registry[url]=url.lstrip('/')
 routes.write_text(json.dumps(registry,indent=2)+'\n')
 (root/'act_one_voice_v2.mjs').write_text('// Generated from verified original synthetic voices.\nexport const ACT_ONE_VOICE_V2=Object.freeze('+json.dumps(bank,ensure_ascii=False,indent=2)+');\n')
print('Verified exact 321 original synthetic files and canonical texts.')
