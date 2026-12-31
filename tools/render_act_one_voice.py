#!/usr/bin/env python3
"""Offline authoring (never runs in the game). Render pinned Kokoro voices to Act I line assets.

Setup, licenses and model URLs: see docs/ACT_ONE_VOICE.md. Render both takes with
--takes; select the take index with --selection JSON (line ID -> 0 or 1).
Without --selection the first directed take is used. No private voice recordings.
"""
import argparse, hashlib, json, subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL_SHA = '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5'
VOICES_SHA = 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d'
# Original character casting, not impersonations. Voice blends are derived only
# from the built-in licensed American English synthesizer embeddings.
CAST = {
 'Connor':     {'blend': {'am_michael': .77,'am_puck': .23}, 'speed': 1.02, 'flavor':'dry, blunt and impatient'},
 'Anthony':    {'blend': {'am_puck': .83,'am_eric': .17}, 'speed': .97, 'flavor':'measured, dry humor'},
 'Lauren':     {'blend': {'af_heart': 1.0}, 'speed': .97, 'flavor':'warm, grounded'},
 'Wilkie':     {'blend': {'am_fenrir': .88,'am_echo': .12}, 'speed': 1.04, 'flavor':'energetic and direct'},
 'Pete':       {'blend': {'am_eric': .79,'am_fenrir': .21}, 'speed': 1.06, 'flavor':'fast talking, confident'},
 'Mario':      {'blend': {'am_liam': .75,'am_michael': .25}, 'speed': .92, 'flavor':'genial, comic timing'},
 'Ryan':       {'blend': {'am_onyx': .8,'am_michael': .2}, 'speed': .93, 'flavor':'lower and guarded'},
 'Waste Ninja':{'blend': {'am_echo': .85,'am_fenrir': .15}, 'speed': .94, 'flavor':'flat confrontation'},
 'Dispatcher': {'blend': {'am_michael': .45,'am_onyx': .55}, 'speed': 1.0, 'flavor':'businesslike'},
 'Receiver':   {'blend': {'am_puck': .45,'am_echo': .55}, 'speed': .95, 'flavor':'casual colleague'},
 'Client':     {'blend': {'am_echo': .35,'am_liam': .65}, 'speed': .91, 'flavor':'suspicious, short response'},
 'Narrator':   {'blend': {'af_bella': .85,'af_nicole': .15}, 'speed': .95, 'flavor':'quiet cinematic narration'},
}
# Lexical pronunciation guide only: subtitles remain the authored strings.
# These local names are recorded as approximate Rochester-area pronunciations.
PRONUNCIATION = {'11s':'elevens','$250,000':'two hundred and fifty thousand dollars', 'RSF':'R S F'}
# Keep proper names connected rather than generating three isolated words.
# Explicit IPA-style replacements match the Kokoro phoneme vocabulary.
PROPER_PHONEMES={'Irondequoit':'ɪɹˈɑːndəkwˌɔɪt', 'Genesee':'dʒˈɛnəsˌiː', 'DiLeo':'diːlˈeɪoʊ'}


def source_lines():
    js = """import {ACT_ONE,ACT_ONE_CINEMATICS} from './story_act_one.mjs';
    const lines=ACT_ONE.flatMap(m=>m.steps.flatMap(s=>s.lines||[]));
    for(const p of Object.values(ACT_ONE_CINEMATICS).flat())lines.push(...p.lines);
    console.log(JSON.stringify([...new Set(lines)]));"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=ROOT,text=True))

def parse_line(line):
    if ': ' in line:
        speaker,text=line.split(': ',1)
        if speaker not in CAST: raise ValueError(f'Unknown speaker {speaker}')
    else: speaker,text='Narrator',line
    return speaker,text

def line_id(line):return hashlib.sha256(line.encode('utf-8')).hexdigest()[:16]

def speech_text(text):
    for k,v in PRONUNCIATION.items():text=text.replace(k,v)
    return text.replace('’',"'")


def directed_speed(speaker,text):
    speed=CAST[speaker]['speed']
    if speaker=='Connor' and ('What the fuck?' in text or 'Never say' in text or 'fifty fucking' in text):speed-=.09
    if speaker=='Pete' and ('Seriously' in text or 'somebody' in text):speed-=.08
    if speaker=='Anthony' and ('gone' in text or 'What are we going' in text):speed-=.08
    if speaker=='Ryan':speed-=.02
    return speed


def file_sha(p):
    with open(p,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()


def render_take(k,speaker,text,take):
    import numpy as np
    profile=CAST[speaker]
    style=sum(k.get_voice_style(name)*coef for name,coef in profile['blend'].items()).astype(np.float32)
    speed=round(directed_speed(speaker,text)+(.055 if take==1 else 0),3)
    spoken=speech_text(text)
    if text == "I won’t. See you tonight.":
        # Preserve important semantic pause; otherwise a synthetic voice can
        # imply "I won't see you tonight," contradicting the scene.
        first,sr=k.create("I won't.",voice=style,speed=speed,lang='en-us',trim=True)
        second,sr=k.create("See you tonight.",voice=style,speed=speed,lang='en-us',trim=True)
        a=np.concatenate((first,np.zeros(int(sr*.32),dtype=np.float32),second))
    elif text == "Always double your 11s!":
        # The inside joke needs a clear initial vowel on "elevens" and
        # punchline emphasis. Give the final word a tiny natural beat.
        first,sr=k.create("Always double your",voice=style,speed=speed,lang='en-us',trim=True)
        second,sr=k.create("elevens!",voice=style,speed=speed-.05,lang='en-us',trim=True)
        a=np.concatenate((first,np.zeros(int(sr*.095),dtype=np.float32),second))
    elif any(name in text for name in PROPER_PHONEMES):
        phones=k.tokenizer.phonemize(spoken,'en-us')
        for name,correction in PROPER_PHONEMES.items():
            if name in text:
                original=k.tokenizer.phonemize(name,'en-us')
                if original not in phones: raise ValueError(f'Phoneme override failed for {name}: {phones}')
                phones=phones.replace(original,correction)
        a,sr=k.create(phones,voice=style,speed=speed,lang='en-us',is_phonemes=True,trim=True)
    else:
        a,sr=k.create(spoken,voice=style,speed=speed,lang='en-us',trim=True)
    a=np.asarray(a,dtype=np.float32)
    if a.ndim!=1 or not np.isfinite(a).all() or len(a)<sr*.15:raise ValueError('Invalid generated utterance')
    # DC removal, gentle normalization, bounded peaks and clean clip borders.
    a-=a.mean(); rms=float(np.sqrt(np.mean(a*a)));peak=float(np.max(np.abs(a)))
    a*=min(10**(.6),.115/max(rms,1e-9),.82/max(peak,1e-9))
    fade=min(int(sr*.008),len(a)//5);a[:fade]*=np.linspace(0,1,fade);a[-fade:]*=np.linspace(1,0,fade)
    a=np.pad(a,(int(.075*sr),int(.18*sr)))
    return a,sr,speed


def write_wav(path,a,sr):
    import soundfile as sf
    sf.write(path,a,sr,subtype='PCM_16')

def mp3_encode(wav,out):
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=65,lowpass=f=10500','-ac','1','-ar','24000','-codec:a','libmp3lame','-b:a','80k','-map_metadata','-1',str(out)],check=True)

def metadata(mp3):
    d=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(mp3)],text=True));s=d['streams'][0]
    return float(d['format']['duration']),int(s['sample_rate']),int(s['channels'])

def write_manifest(lines,selection):
    entries={}
    for line in lines:
        sp,text=parse_line(line);id=line_id(line);rel=f'audio/act1/{id}.mp3';out=ROOT/rel
        dur,sr,ch=metadata(out)
        entries[line]={'id':id,'speaker':sp,'text':text,'url':'/'+rel,'duration':round(dur,3),'take':int(selection.get(id,0))}
    # stable, exact authored line lookup; no dynamic network dependency for the text.
    js='// Generated by tools/render_act_one_voice.py. Original synthetic dialogue; see docs/ACT_ONE_VOICE.md.\n'
    js+='export const ACT_ONE_VOICE = Object.freeze('+json.dumps(entries,ensure_ascii=False,indent=2)+');\n'
    js+='export const voiceFor = line => typeof line === "string" && Object.prototype.hasOwnProperty.call(ACT_ONE_VOICE,line) ? ACT_ONE_VOICE[line] : null;\n'
    (ROOT/'act_one_voice.mjs').write_text(js,encoding='utf-8')
    # Only finished commercial-safe clips/manifest are in the offline package.
    routes=ROOT/'cloud/game_files.json';d=json.loads(routes.read_text(encoding='utf-8'))
    d['/act_one_voice.mjs']='act_one_voice.mjs'
    for e in entries.values():d[e['url']]=e['url'][1:]
    routes.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return entries


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--model',type=Path,required=True);p.add_argument('--voices',type=Path,required=True);p.add_argument('--work',type=Path,required=True);p.add_argument('--takes',action='store_true');p.add_argument('--start-index',type=int,default=1);p.add_argument('--stop-index',type=int,default=10000);p.add_argument('--selection',type=Path);p.add_argument('--finalize',action='store_true',help='Encode existing selected raw WAV takes, do not run model')
    a=p.parse_args();a.work.mkdir(parents=True,exist_ok=True)
    lines=source_lines();selection=json.loads(a.selection.read_text()) if a.selection else {}
    if not a.finalize:
        if file_sha(a.model)!=MODEL_SHA or file_sha(a.voices)!=VOICES_SHA:raise ValueError('Model SHA mismatch; use exact pinned model')
        import onnxruntime as rt
        from kokoro_onnx import Kokoro
        opts=rt.SessionOptions();opts.intra_op_num_threads=3;opts.inter_op_num_threads=1
        k=Kokoro.from_session(rt.InferenceSession(str(a.model),sess_options=opts,providers=['CPUExecutionProvider']),str(a.voices))
    dest=ROOT/'audio'/'act1';dest.mkdir(parents=True,exist_ok=True)
    for i,line in enumerate(lines,1):
        if not a.start_index <= i <= a.stop_index: continue
        speaker,text=parse_line(line);id=line_id(line);choice=int(selection.get(id,0));
        takes=(0,1) if a.takes else (choice,)
        if not a.finalize:
            for take in takes:
                wav=a.work/f'{id}-{take}.wav'
                if not wav.exists():
                    audio,sr,speed=render_take(k,speaker,text,take);write_wav(wav,audio,sr)
                print(f'{i}/{len(lines)} {speaker}: take {take} -> {wav.name}',flush=True)
        if not a.takes or a.finalize:mp3_encode(a.work/f'{id}-{choice}.wav',dest/f'{id}.mp3')
    if not a.takes or a.finalize:
        if a.start_index != 1 or a.stop_index < len(lines): raise ValueError('Finalize requires complete line set')
        entries=write_manifest(lines,selection);print(f'{len(entries)} clips, {sum(e["duration"] for e in entries.values()):.2f}s')
if __name__=='__main__':main()
