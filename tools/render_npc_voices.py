"""Offline original NPC voice production. Never run concurrently with cast Qwen.
Design fictional anchors; lock each persona to its accepted synthetic reference
using Qwen Base; preserve derived voice-reference/QA checkpoints separately.
Requires the same local Qwen3-TTS VoiceDesign and Base Q8 and tokenizer as cast.
No real recordings, model weights, anchor WAVs or embeddings in the game.
"""
import argparse,json,pathlib,subprocess,hashlib,time
import numpy as np
import soundfile as sf
from qwentts_cpp import QwenTTS,load_voice_ref
ROOT=pathlib.Path(__file__).resolve().parents[1]
def profiles():
 return json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {NPC_PROFILES} from './npc_voice_core.mjs';console.log(JSON.stringify(NPC_PROFILES));"],cwd=ROOT))
def atomic(path,data):
 tmp=path.with_suffix('.part.wav');sf.write(tmp,data,24000,subtype='PCM_16');tmp.rename(path)
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def run(m,text,kwargs):
 temperature=kwargs.pop('temperature',.82);frames=list(m.stream(text=text,lang='English',temperature=temperature,top_p=.95,repetition_penalty=1.05,max_new_tokens=min(270,max(65,len(text.split())*13+45)),**kwargs))
 assert frames and all(sr==24000 for _,sr in frames)
 x=np.concatenate([v for v,_ in frames]);assert np.isfinite(x).all() and len(x)>24000*.15
 return x
def main():
 p=argparse.ArgumentParser();p.add_argument('stage',choices=['anchors','lines'])
 p.add_argument('--model-dir',required=True,type=pathlib.Path);p.add_argument('--out',required=True,type=pathlib.Path)
 p.add_argument('--start',type=int,default=0);p.add_argument('--stop',type=int,default=48);p.add_argument('--only',nargs='*');p.add_argument('--attempt',type=int,default=0)
 a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True);people=profiles()[a.start:a.stop]
 if a.only:people=[v for v in profiles() if v['id'] in a.only]
 refs=a.out/'refs';refs.mkdir(exist_ok=True);takes=a.out/'takes';takes.mkdir(exist_ok=True)
 if a.stage=='anchors':
  pending=[v for v in people if not (refs/(v['id']+f'-{a.attempt}.wav')).exists()]
  if not pending:return
  m=QwenTTS(a.model_dir/'voice.gguf',a.model_dir/'codec.gguf',codec_chunk_sec=2.0,log_level='warning')
  try:
   for v in pending:
    name=v['id']+f'-{a.attempt}';anchor=refs/(name+'.wav')
    line="It's a pretty ordinary day, isn't it? I just got here and I'm going to be on my way soon."
    prompt=v['prompt']+' Performance: ordinary natural conversation with a familiar person, relaxed and varied timing.'
    idx=int(v['id'][-2:])-1
    # Source identities are original and no accepted anchor ever changes. A
    # rejected near-duplicate receives sharper acoustic direction on retakes.
    varieties=[
     'A clear forward ringing resonance and quick precise cadence, mild Inland North vowels.',
     'A soft low rounded resonance, gentle measured speech, relaxed American vowels.',
     'Slightly nasal mid-high resonance, dry understated humor, quick conversational diction.',
     'A lower smoky alto with textured breath, short clipped units and measured pauses.',
     'Warm textured midrange, natural slight vocal fry and a soft rhythmic cadence.',
     'A brighter forward tone, round vowels, small gentle inflections and airy projection.',
     'Full chest resonance, mature gravel at the low end, careful unhurried articulation.',
     'Narrow light tone with firm consonants, crisp pacing and a light New England vowel pattern.',
     'An easy loping cadence, broad vowels and comfortable mid-low resonance.',
     'A distinctly hushed, slightly raspy voice, deliberate but spontaneous speech.',
     'A relaxed high-mid voice with gentle lilting intonation and soft consonants.',
     'A deep dry voice, close conversational projection, clear emphatic consonants.'
    ]
    if a.attempt or idx>=6:
     prompt+=' Distinctive acoustic direction: '+varieties[(idx+(a.attempt-1)*4)%len(varieties) if a.attempt else (idx+2*(idx//12))%len(varieties)]

    # A diverse Rochester crowd includes people with regional speech patterns.
    # Direct design can otherwise collapse onto one familiar narrator timbre.
    regional=['soft Scottish-influenced English','a light Canadian English lilt','natural Appalachian English','subtle New England vowels','a relaxed Southern US cadence','gentle Caribbean English rhythm','slight French-Canadian English vowels','a light Irish English lilt','the quick dry cadence of metropolitan New York','natural English with a subtle Spanish-influenced pronunciation','a mild Louisiana English inflection','a Pacific Northwest American cadence']
    if a.attempt>=3 or idx>=14:
     prompt+=' The speaker has '+regional[(idx+3*a.attempt)%len(regional)]+'. Keep it natural and understated, not a caricature. Their inflection and register should be particularly distinctive.'
    # Strongly differentiate rejected voices rather than adding conflicting
    # timbre adjectives to the same synthetic narrator style.
    if a.attempt>=5 and v['female']:
     timbre=['very low comfortable contralto, natural husky texture and broad measured phrasing','light high soprano with focused clear ringing resonance and lively quick phrasing','mature smoky alto with relaxed pauses and gently irregular pacing','bright high-mid nasal resonance with precise consonants and compact phrasing','warm mid-low speaking register, a quiet velvety resonance and careful diction','slightly dry older speaking register, clearly shaped vowels and a conversational tremor','low androgynous alto, firm chest resonance, unhurried clipped delivery','clear light high-mid tone, soft breath at phrase ends and buoyant intonation'][((idx//2)+3*a.attempt)%8]
     age=['young adult','middle-aged adult','older adult'][(idx//16+a.attempt)%3]
     prompt=f'Create an original fictional woman, {age}, with {timbre}. She speaks English with {regional[(idx+a.attempt*5)%len(regional)]}. Everyday warm spontaneous conversation in Rochester, New York, comfortably close to microphone. Not a presenter, no stage voice, no cartoon exaggeration.'
    seed=v['seed']+a.attempt*7919
    begin=time.monotonic();x=run(m,line,{'instruct':prompt,'seed':seed});atomic(anchor,x)
    (refs/(name+'.txt')).write_text(line);(refs/(name+'.json')).write_text(json.dumps({'id':v['id'],'attempt':a.attempt,'seed':seed,'prompt':prompt,'text':line,'sha256':digest(anchor)},indent=2))
    print(name,'anchor seconds',round(len(x)/24000,2),'render',round(time.monotonic()-begin,2),flush=True)
  finally:m.close()
 else:
  approved=json.loads((a.out/'approved-anchors.json').read_text());assert all(v['id'] in approved for v in people),'All selected NPC anchors must pass uniqueness and ASR QC first'
  qc=json.loads((a.out/'npc-voice-qc.json').read_text()) if (a.out/'npc-voice-qc.json').exists() else {}
  needed=lambda id,i:qc.get(f'{id}-{i}',{}).get('qa')!='exact' and not (takes/(id+f'-{i}-{a.attempt}.wav')).exists()
  pending=[v for v in people if any(needed(v['id'],i) for i in range(3))]
  if not pending:return
  m=QwenTTS(a.model_dir/'base.gguf',a.model_dir/'codec.gguf',codec_chunk_sec=2.0,log_level='warning')
  try:
   for v in pending:
    id=v['id'];anchor=refs/approved[id]['filename'];reftext=approved[id].get('reference_text',anchor.with_suffix('.txt').read_text());reftext=__import__('re').sub(r'(?:\.\s*){2,}$','.',reftext);assert digest(anchor)==approved[id]['sha256']
    spk=anchor.with_suffix('.spk');rvq=anchor.with_suffix('.rvq')
    if spk.exists() and rvq.exists():ref=load_voice_ref(spk,rvq,16)
    else:
     x,sr=sf.read(anchor,dtype='float32');assert sr==24000;ref=m.extract_voice_ref(x);ref.save(spk,rvq)
    for i,line in enumerate(v['lines']):
     name=id+f'-{i}-{a.attempt}';path=takes/(name+'.wav')
     if not needed(id,i):continue
     seed=v['seed']+i*3571+a.attempt*7919;begin=time.monotonic()
     speaker_only=a.attempt>=7 and a.attempt%2==1
     cond={'ref_spk_emb':ref.ref_spk_emb,'seed':seed,'temperature':.68 if a.attempt>=6 else .82}
     if not speaker_only:cond.update(ref_codes=ref.ref_codes,ref_text=reftext)
     x=run(m,line,cond);atomic(path,x)
     (takes/(name+'.json')).write_text(json.dumps({'voiceId':id,'index':i,'text':line,'reference_sha256':digest(anchor),'seed':seed,'attempt':a.attempt,'conditioning':'speaker-embedding-only' if speaker_only else 'speaker-embedding+codec-reference','take_sha256':digest(path)},indent=2))
     print(name,'line seconds',round(len(x)/24000,2),'render',round(time.monotonic()-begin,2),flush=True)
  finally:m.close()
if __name__=='__main__':main()
