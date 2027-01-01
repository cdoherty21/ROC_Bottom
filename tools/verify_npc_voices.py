"""Local synthetic voice QC: distinct anchor identities, exact text, conditioned
takes, bounded levels and file hashes. Speaker embedding/ASR are QA proxies,
not a claim of human listening or guaranteed absolute perceptual uniqueness.
Only the accepted MP3/metadata bank may enter the game."""
import argparse,json,pathlib,subprocess,hashlib,re
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
import torch
from safetensors.torch import load_file
from chatterbox.models.voice_encoder import VoiceEncoder
ROOT=pathlib.Path(__file__).resolve().parents[1]
def profiles():return json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {NPC_PROFILES} from './npc_voice_core.mjs';console.log(JSON.stringify(NPC_PROFILES));"],cwd=ROOT))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def words(s):return re.findall(r"[a-z0-9]+(?:'[a-z]+)?",s.lower().replace('’',"'"))
def equivalent_words(s):
 # Only ordinary spoken contractions are interchangeable, never extra/missing content.
 expansions={"alright":('all','right'),"gonna":('going','to'),"wanna":('want','to'),"i'm":('i','am'),"it's":('it','is'),"isn't":('is','not'),"what's":('what','is'),"how's":('how','is'),"you're":('you','are'),"we're":('we','are'),"don't":('do','not'),"can't":('can','not')}
 return [w for token in words(s) for w in expansions.get(token,(token,))]
def read(p):
 x,sr=sf.read(p,dtype='float32');assert sr==24000 and x.ndim==1 and len(x)>3600 and np.isfinite(x).all(),p;return x
def resample(x):return resample_poly(x,2,3).astype(np.float32)
def transcribe(m,x):
 seg,_=m.transcribe(resample(x),language='en',beam_size=5,condition_on_previous_text=False,vad_filter=False);return ' '.join(s.text.strip() for s in seg)
def emb(e,x):
 with torch.no_grad():
  a=np.asarray(e.embeds_from_wavs([resample(x)],sample_rate=16000,batch_size=1))[0]
 return a/np.linalg.norm(a)
def dump(p,v):
 t=p.with_suffix('.part.json');t.write_text(json.dumps(v,indent=2));t.rename(p)
def process(a):
 people=profiles();who={p['id']:p for p in people};root=a.out;refs=root/'refs';takes=root/'takes'
 torch.set_num_threads(2)
 enc=VoiceEncoder().eval();enc.load_state_dict(load_file(a.encoder))
 asr=WhisperModel(str(a.asr_model),device='cpu',compute_type='int8',cpu_threads=3,local_files_only=True)
 named=np.load(a.named_embeddings);cast_ids=named['roles'].tolist();cast=np.asarray(named['embeddings']);cast=cast/np.linalg.norm(cast,axis=1,keepdims=True)
 approved_path=root/'approved-anchors.json';approved=json.loads(approved_path.read_text()) if approved_path.exists() else {}
 emb_path=root/'npc-embeddings.npz';identities={k:v for k,v in zip(cast_ids,cast)}
 # Recompute only 48 short references if recovering the JSON after reset.
 for id,v in approved.items():
  p=refs/v['filename'];assert digest(p)==v['sha256'];identities[id]=emb(enc,read(p))
 if a.stage=='anchors':
  report_path=root/'anchor-qa.json';report=json.loads(report_path.read_text()) if report_path.exists() else {}
  for p in sorted(refs.glob('npc-*.wav')):
   meta=json.loads(p.with_suffix('.json').read_text());id=meta['id'];name=p.stem
   if id in approved or name in report and not a.recheck_review:continue
   x=read(p);spoken=transcribe(asr,x);v=emb(enc,x)
   scores=sorted(((float(v@other),k) for k,other in identities.items()),reverse=True)
   nearest=scores[0];exact=equivalent_words(spoken)==equivalent_words(meta['text']);distinct=nearest[0]<.86
   q={'id':id,'filename':p.name,'sha256':digest(p),'expected':meta['text'],'asr':spoken,'nearest':nearest[1],'cross_cosine':nearest[0],'equivalent_contraction':exact and words(spoken)!=words(meta['text']),'reference_text':spoken if exact else meta['text'],'qa':'exact-distinct' if exact and distinct else 'review'}
   report[name]=q;dump(report_path,report)
   if exact and distinct:
    approved[id]=q;identities[id]=v;dump(approved_path,approved)
   print('ANCHOR',name,q['qa'],nearest,flush=True)
  if approved:
   ids=list(approved);np.savez(emb_path,roles=np.asarray(ids),embeddings=np.asarray([identities[id] for id in ids]))
  print('NPC anchor status',len(approved),'/48; retry review candidates with --attempt increased.',flush=True);return
 assert len(approved)==48,'Need all 48 independently accepted synthetic anchors'
 report_path=root/'npc-voice-qc.json';report=json.loads(report_path.read_text()) if report_path.exists() else {}
 audio=root/'audio/npc-v1';audio.mkdir(parents=True,exist_ok=True)
 for p in sorted(takes.glob('npc-*.wav')):
  meta=json.loads(p.with_suffix('.json').read_text());id=meta['voiceId'];idx=meta['index'];key=f'{id}-{idx}'
  if report.get(key,{}).get('qa')=='exact' and (audio/(key+'.mp3')).exists():continue
  assert meta['reference_sha256']==approved[id]['sha256'] and meta['take_sha256']==digest(p) and meta['text']==who[id]['lines'][idx]
  x=read(p);duration=len(x)/24000;spoken=transcribe(asr,x);v=emb(enc,x);scores=sorted(((float(v@other),k) for k,other in identities.items()),reverse=True)
  own=float(v@identities[id]);other=max(q for q,k in scores if k!=id);ident='reference-locked-short' if duration<1.4 else 'matched' if scores[0][1]==id else 'review'
  exact=equivalent_words(spoken)==equivalent_words(meta['text']) and ident!='review'
  q={**meta,'qa':'exact' if exact else 'review','asr':spoken,'equivalent_contraction':exact and words(spoken)!=words(meta['text']),'nearest':scores[0][1],'identity_qc':ident,'own_cosine':own,'identity_margin':own-other}
  if exact:
   # Preserve natural dynamics with a modest level match and a -1.9dB cap.
   n=len(x)//240;lev=np.sqrt(np.mean(x[:n*240].reshape(-1,240)**2,axis=1));active=np.flatnonzero(lev>max(.0018,lev.max()*.022))
   if active.size:x=x[max(0,active[0]*240-1080):min(len(x),(active[-1]+1)*240+1800)]
   pk=float(np.max(np.abs(x)));rms=float(np.sqrt(np.mean(x*x)));x*=min(.075/max(rms,1e-7),.8/max(pk,1e-7),4)
   tmp=audio/(key+'.part.wav');dst=audio/(key+'.mp3');sf.write(tmp,x,24000)
   subprocess.run(['ffmpeg','-v','error','-y','-i',str(tmp),'-c:a','libmp3lame','-b:a','64k',str(dst)],check=True);tmp.unlink()
   q.update(duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(dst)])),url='/audio/npc-v1/'+dst.name,sha256=digest(dst),peak=float(np.max(np.abs(x))),rms=float(np.sqrt(np.mean(x*x))))
  report[key]=q;dump(report_path,report);print('TAKE',key,q['qa'],ident,repr(spoken),flush=True)
 bank={p['id']:[report.get(f"{p['id']}-{i}") for i in range(3)] for p in people}
 if all(v and v['qa']=='exact' for arr in bank.values() for v in arr):
  assert len(set(v['sha256'] for arr in bank.values() for v in arr))==144
  dump(root/'npc-voice-assets.json',bank);print('Full 48-profile / 144-clip bank verified.')
 else:print('Incomplete; no runtime bank emitted.')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('stage',choices=['anchors','lines']);p.add_argument('--out',required=True,type=pathlib.Path);p.add_argument('--encoder',required=True,type=pathlib.Path);p.add_argument('--asr-model',required=True,type=pathlib.Path);p.add_argument('--named-embeddings',required=True,type=pathlib.Path);p.add_argument('--recheck-review',action='store_true');process(p.parse_args())
