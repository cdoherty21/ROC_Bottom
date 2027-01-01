"""Original cinematic Act I score, played on isolated CC0 VSCO 2 CE samples.
Source: https://versilian-studios.com/vsco-community/ (CC0)
Pinned sample bank: https://github.com/sgossner/VSCO-2-CE/tree/52ceb8232052f43e60090dbdccc6eff7d0252ac2
Install Python NumPy/SciPy and ffmpeg. Set VSCO_SCORE_SAMPLES to checkout of sample bank.
No pre-existing melody or recordings of music used; only isolated instrumental notes.
"""
import os,json,hashlib,re,math,subprocess
from pathlib import Path
from functools import lru_cache
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly,butter,sosfilt
R=24000;root=Path(__file__).resolve().parents[1]
bank=Path(os.environ.get('VSCO_SCORE_SAMPLES',str(root.parent/'roc-score-samples')))
scores={}
def cue(name,duration,events):scores[name]={'seconds':duration,'notes':events}
# Events: time (seconds), held length, MIDI pitch, relative dynamic, instrument, pan.
# Main motif A-B-E: three loose notes representing the ordinary life that is lost.
# In discovery the B becomes Bb; in recognition the motif sinks an octave.
# Last scene brings back the A, B and E lower and unresolved.
cue('morning',22.0,[
[0.1,5.8,45,.26,'piano',-.12],[.28,4.7,57,.12,'piano',-.06],[.59,3.1,64,.14,'piano',.06],
[1.27,2.5,69,.22,'piano',.13],[3.38,1.5,71,.19,'piano',.13],[4.81,3.85,64,.16,'piano',.16],
[7.20,4.6,43,.21,'piano',-.12],[7.40,3.1,62,.12,'piano',.1],[9.73,2.45,67,.17,'piano',.12],
[11.75,5.15,41,.19,'piano',-.12],[12.03,4.3,60,.115,'piano',.08],[13.35,2.4,69,.15,'piano',.12],
[15.15,1.5,71,.12,'piano',.14],[16.28,4.7,64,.15,'piano',.15],
[16.35,4.5,45,.12,'piano',-.16],[13.0,5.0,57,.085,'bow',-.30]])
# Just a small rhythmic smile, no comic sound effects or wall-to-wall beat.
cue('junk',12.3,[
[.20,1.1,45,.20,'pizz',-.22],[.69,.7,57,.11,'pizz',.24],[1.82,.95,59,.14,'pizz',.24],
[3.16,1.35,52,.20,'pizz',-.12],[3.78,.9,64,.12,'piano',.12],
[5.14,.9,43,.18,'pizz',-.22],[6.33,.65,55,.12,'pizz',.24],[7.21,1.3,57,.12,'pizz',.25],
[8.7,2.0,45,.17,'pizz',-.15],[9.05,2.8,64,.13,'piano',.1]])
cue('discovery',19.2,[
[.75,6.2,45,.19,'bow',-.30],[1.85,4.8,57,.13,'piano',.02],
[4.68,5.1,58,.12,'bow',.21],[7.60,4.0,52,.12,'piano',.08],
[10.2,5.8,40,.15,'bow',-.25],[12.90,3.9,58,.13,'piano',.1],[15.2,3.5,52,.09,'piano',.12]])
cue('recognition',16.4,[
[0.14,5.9,40,.20,'bow',-.27],[.70,5.1,52,.16,'piano',-.09],
[3.8,4.5,57,.13,'piano',.12],[5.7,4.8,58,.11,'bow',.25],
[9.2,5.7,45,.10,'bow',-.24],[10.8,4.5,52,.15,'piano',.10]])
# Tightening spacing, stops on final callback (runtime early release).
e=[]
for t,n,g in [(0,45,.12),(2.5,45,.13),(4.7,47,.14),(6.7,45,.15),(8.4,46,.16),(9.9,45,.17),(11.2,47,.17),(12.3,45,.18),(13.3,46,.18),(14.2,45,.19),(15.0,47,.20)]:
 e+= [[t,.8,n,g,'pizz',-.17],[t+.25,.68,n+12,g*.42,'piano',.12]]
e += [[1.3,5.5,52,.075,'bow',-.25],[6.8,5.2,53,.092,'bow',.20],[11.9,3.8,52,.09,'bow',-.21]]
cue('blackjack',17.4,e)
cue('stinger',5.8,[[.40,4.5,40,.16,'piano',-.14],[.75,4.8,52,.105,'bow',-.22],[2.25,3.2,58,.095,'piano',.14]])
cue('loss',24.0,[
[.7,5.8,45,.18,'piano',-.12],[1.36,3.8,57,.15,'piano',.12],
[4.05,3.1,59,.13,'piano',.12],[6.05,5.2,52,.13,'piano',.1],
[8.1,5.7,41,.14,'bow',-.30],[10.2,4.5,45,.115,'piano',-.15],
[11.82,3.2,57,.13,'piano',.15],[14.62,3.1,58,.11,'piano',.14],
[16.42,5.5,52,.12,'piano',.12],[17.1,5.8,40,.13,'bow',-.25],
[20.3,3.2,57,.065,'piano',.14]])
sources={}
notes={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
for p in sorted(bank.glob('Keys/Upright Piano/Player_dyn1_rr1_*.wav')):
 m=int(p.stem[-3:]);sources.setdefault('piano',[]).append((21+2*m,p))
for kind,art in [('bow','susvib'),('pizz','pizzT')]:
 for p in sorted(bank.glob(f'Strings/Cello Section/{art}/*_v1_*.wav')):
  m=re.search(r'_([A-G])(\d)_',p.stem)
  if m:sources.setdefault(kind,[]).append((12*(int(m[2])+2)+notes[m[1]],p))
assert all(sources.get(k) for k in ('piano','bow','pizz')),f'Sample bank missing: {bank}'
used={}
@lru_cache(maxsize=40)
def load(p):
 sr,x=wavfile.read(p);x=x.astype(np.float64)
 if x.ndim==1:x=np.repeat(x[:,None],2,axis=1)
 if x.shape[1]>2:x=x[:,:2]
 peak=np.max(abs(x));x/=max(peak,1)
 x=x[:sr*9] # only isolated recorded notes
 idx=np.flatnonzero(np.max(abs(x),axis=1)>.004)
 if len(idx):x=x[max(0,idx[0]-round(sr*.016)):]
 d=math.gcd(sr,R);x=resample_poly(x,R//d,sr//d,axis=0)
 # The input includes authentic note attacks and room, not synthesized instrument.
 # Calibrate peak to preserve relative soft dynamics and leave natural tails.
 return x/max(.08,np.max(abs(x)))
def sample(kind,n,dur,pan):
 midi,p=min(sources[kind],key=lambda m:abs(m[0]-n));used[str(p.relative_to(bank))]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'midi':midi,'instrument':kind}
 x=load(p);rate=2**((n-midi)/12);end=min(len(x)-1,(dur+.6)*R*rate)
 t=np.arange(0,end,rate);v=np.stack([np.interp(t,np.arange(len(x)),x[:,i]) for i in range(2)],axis=-1)
 # soft dynamics, note-off release according to instrument; natural attack kept.
 fade=min(len(v),round(R*(.60 if kind=='bow' else .36)));v[-fade:]*=np.linspace(1,0,fade)[:,None]**1.5
 if kind=='bow':
  attack=min(len(v),round(R*.32));v[:attack]*=np.linspace(0,1,attack)[:,None]**1.5
  v*=((.84+.16*np.sin(np.linspace(0,np.pi,len(v))))[:,None])
 v[:,0]*=np.sqrt(1-pan);v[:,1]*=np.sqrt(1+pan)
 return v
def render(name,s):
 y=np.zeros((round(R*s['seconds']),2))
 for at,d,n,g,k,pan in s['notes']:
  i=round(at*R);v=sample(k,n,d,pan)*g;v=v[:len(y)-i];y[i:i+len(v)]+=v
 # Subtle darkening of soft piano/cello, no canned reverb; authentic recordings carry ambience.
 y=sosfilt(butter(2,6800,fs=R,btype='lowpass',output='sos'),y,axis=0)
 fade=min(round(.85*R),len(y));y[-fade:]*=np.linspace(1,0,fade)[:,None]**2
 y*=min(.65/max(np.max(abs(y)),1e-6),.061/max(np.sqrt(np.mean(y*y)),1e-6))
 path=root/'audio/score'/f'{name}.mp3'
 subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(R),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','96k',str(path)],input=(y*32767).astype('<i2').tobytes(),check=True)
 print(name,round(np.sqrt(np.mean(y*y)),4),round(np.max(abs(y)),4),path.stat().st_size,flush=True)
if __name__=='__main__':
 (root/'audio/score').mkdir(exist_ok=True)
 (root/'audio/score/act-one-notes.json').write_text(json.dumps(scores,indent=2)+'\n')
 for k,s in scores.items():render(k,s)
 (root/'audio/score/sample-sources.json').write_text(json.dumps({'license':'CC0-1.0','license_url':'https://versilian-studios.com/vsco-community/','revision':'52ceb8232052f43e60090dbdccc6eff7d0252ac2','repo':'https://github.com/sgossner/VSCO-2-CE','samples':used},indent=2)+'\n')
