"""Activate only a complete verified 48-persona bank with all 144 audio clips."""
import argparse,pathlib,json,hashlib,subprocess,shutil
root=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('source',type=pathlib.Path);p.add_argument('--check',action='store_true');a=p.parse_args()
people=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {NPC_PROFILES} from './npc_voice_core.mjs';console.log(JSON.stringify(NPC_PROFILES));"],cwd=root))
bank=json.loads((a.source/'npc-voice-assets.json').read_text());assert len(bank)==48
anchors={};files=[];runtime={}
for p in people:
 id=p['id'];entries=bank[id];assert len(entries)==3;runtime[id]=[]
 for i,v in enumerate(entries):
  url='/audio/npc-v1/'+id+f'-{i}.mp3';src=a.source/url.lstrip('/')
  assert v['voiceId']==id and v['text']==p['lines'][i] and v['url']==url and v['qa']=='exact' and v['identity_qc'] in ('matched','reference-locked-short')
  assert anchors.setdefault(id,v['reference_sha256'])==v['reference_sha256'];assert hashlib.sha256(src.read_bytes()).hexdigest()==v['sha256'];assert 0<v['duration']<15
  runtime[id].append({k:v[k] for k in ('voiceId','text','url','duration','sha256','reference_sha256','identity_qc')});files.append((src,url,v['sha256']))
assert len(set(anchors.values()))==48 and len(set(v[2] for v in files))==144
if not a.check:
 routes=root/'cloud/game_files.json';registry=json.loads(routes.read_text())
 for src,url,sha in files:
  dst=root/url.lstrip('/');dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst);registry[url]=url.lstrip('/')
 routes.write_text(json.dumps(registry,indent=2)+'\n')
 (root/'npc_voice_bank.mjs').write_text('// Complete verified original synthetic NPC bank.\nexport const NPC_VOICE_BANK=Object.freeze('+json.dumps(runtime,ensure_ascii=False,indent=2)+');\n')
print('Validated 48 distinct anchor hashes, 144 clips, all registered file hashes.')
