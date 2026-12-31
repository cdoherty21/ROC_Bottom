#!/usr/bin/env python3
"""Optional authoring QA: local ASR scoring for directed takes or finished clips.
No network inference; pass a predownloaded local CTranslate2 Whisper model.
Scores are intelligibility indicators, not human listening or proof of acting quality.
"""
import argparse,json,re,subprocess,time,unicodedata
from pathlib import Path
from render_act_one_voice import ROOT,source_lines,parse_line,line_id


def norm(text):
    t=unicodedata.normalize('NFKD',text).lower().replace('’',"'")
    # ASR commonly writes card and currency vocabulary numerically. Compare spoken equivalence.
    t=re.sub(r'\$?250,?000(?:\s+dollars)?','two hundred and fifty thousand dollars',t)
    t=re.sub(r'\b250\s*(?:grand|k)\b','two hundred and fifty grand',t)
    t=re.sub(r'\b250\b','two hundred and fifty',t)
    t=re.sub(r'\b21\b','twenty one',t)
    t=re.sub(r"\b11'?s\b",'elevens',t)
    t=re.sub(r'\b11\b','eleven',t)
    # No penalty for contracted surface forms or conventional compound spelling.
    t=t.replace('clean out','cleanout').replace('all right','alright').replace('fuckin\'','fucking').replace('fuckin ','fucking ')
    for form in ["i'm","i've","i'd","i'll","we're","we've","it's","that's","they'd","he's","what's","don't","won't","can't","let's","there's","pete's","you'll","you've","somebody's","who's"]: t=t.replace(form,form.replace("'",''))
    return re.findall(r'[a-z0-9]+',t)


def distance(a,b):
    dp=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        cur=[i]+[0]*len(b)
        for j,y in enumerate(b,1):cur[j]=min(cur[j-1]+1,dp[j]+1,dp[j-1]+(x!=y))
        dp=cur
    return dp[-1]


def read_audio(p):
    import numpy as np
    return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-ac','1','-ar','16000','-f','f32le','-']),np.float32)

def transcribe(model,p):
    import numpy as np
    a=read_audio(p)
    segments,info=model.transcribe(a,language='en',beam_size=3,condition_on_previous_text=False,vad_filter=False)
    s=' '.join(x.text.strip() for x in segments)
    return {'transcript':s,'seconds':len(a)/16000,'rms_db':20*float(np.log10(max(float(np.sqrt(np.mean(a*a))),1e-9))),'peak_db':20*float(np.log10(max(float(np.max(np.abs(a))),1e-9)))}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--model',type=Path,required=True);p.add_argument('--takes',type=Path);p.add_argument('--report',type=Path,required=True);p.add_argument('--selection',type=Path);p.add_argument('--wait',type=int,default=0);p.add_argument('--cpu-threads',type=int,default=2);a=p.parse_args()
    from faster_whisper import WhisperModel
    model=WhisperModel(str(a.model),device='cpu',compute_type='int8',cpu_threads=a.cpu_threads,local_files_only=True)
    records=json.loads(a.report.read_text()) if a.report.exists() else {};selected={};lines=source_lines()
    for i,line in enumerate(lines,1):
        speaker,text=parse_line(line);id=line_id(line);ref=norm(text);entry=records.get(id,{'line':line,'takes':{}})
        options=[(str(t),a.takes/f'{id}-{t}.wav') for t in [0,1]] if a.takes else [('mp3',ROOT/f'audio/act1/{id}.mp3')]
        for take,path in options:
            deadline=time.monotonic()+a.wait
            while not path.exists() and time.monotonic()<deadline:time.sleep(2)
            if not path.exists(): print('pending',path,flush=True);continue
            stamp=str(path.stat().st_mtime_ns)
            if entry['takes'].get(take,{}).get('stamp')!=stamp:
                try:
                    item=transcribe(model,path);item['errors']=distance(ref,norm(item['transcript']));item['words']=len(ref);item['stamp']=stamp
                    entry['takes'][take]=item
                except subprocess.CalledProcessError:
                    # Wave may be in flight; rerun only that file after render terminates.
                    print('unreadable',path,flush=True);continue
            print(f'{i}/{len(lines)} {speaker} {take}: {entry["takes"][take]["errors"]}/{len(ref)} {entry["takes"][take]["transcript"]}',flush=True)
        records[id]=entry;a.report.write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
        if a.takes and entry['takes']:
            selected[id]=int(min(entry['takes'],key=lambda t:(entry['takes'][t]['errors'],int(t))))
    if a.selection:a.selection.write_text(json.dumps(selected,indent=2)+'\n',encoding='utf-8')
if __name__=='__main__':main()
