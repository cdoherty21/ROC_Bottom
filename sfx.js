// Sample-based game sound mixer. CC0 real field/foley recordings; see audio/field/sources.json.
// One AudioContext for the game, started on the first click or key press (browsers require a gesture).
// - Footsteps: a short noise burst shaped per surface (concrete, asphalt, grass, water, wet variants).
// - Thuds: body hitting the ground / a wall.
// Vehicle sounds (engine, tyres, horn) live in VehicleAudio below; positional sounds use a panner so
// they come from the right direction and fade with distance.
let ctx = null, master = null;
let unlocked=false, settings={effects:.8, ambience:.65, interface:.55}, worldQuiet=false, failureFilter=false;
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(+v)?+v:lo));
let worldFilter, ambientBus, uiBus, mainBus;
function refreshMix(){
  if(!ctx)return;const t=ctx.currentTime;
  master.gain.setTargetAtTime(worldQuiet?0:settings.effects,t,.045);
  ambientBus.gain.setTargetAtTime(worldQuiet?0:settings.ambience,t,.12);
  uiBus.gain.setTargetAtTime(settings.interface,t,.04);
  worldFilter.frequency.setTargetAtTime(failureFilter?470:20000,t,.08);
}
export function audio() {
  if (ctx) return ctx;
  if(!unlocked)return null; // do not create a suspended context while streaming the title
  const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return null;
  try{ctx=new AC();}catch{return null;}
  mainBus=ctx.createGain();mainBus.gain.value=globalThis.document?.hidden?0:.82;
  const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-15;compressor.knee.value=18;compressor.ratio.value=4;compressor.attack.value=.004;compressor.release.value=.17;
  mainBus.connect(compressor).connect(ctx.destination);
  worldFilter=ctx.createBiquadFilter();worldFilter.type='lowpass';worldFilter.frequency.value=20000;worldFilter.Q.value=.5;worldFilter.connect(mainBus);
  master=ctx.createGain();ambientBus=ctx.createGain();uiBus=ctx.createGain();master.gain.value=worldQuiet?0:settings.effects;ambientBus.gain.value=worldQuiet?0:settings.ambience;uiBus.gain.value=settings.interface;
  master.connect(worldFilter);ambientBus.connect(worldFilter);uiBus.connect(mainBus);

  refreshMix();preloadRecordings();return ctx;
}
function unlock(e){if(e?.isTrusted===false)return;unlocked=true;const a=audio();if(a?.state==='suspended')a.resume().catch(()=>{});}
if(globalThis.addEventListener){
  for(const ev of ['pointerdown','keydown','touchend'])globalThis.addEventListener(ev,unlock,{passive:true,capture:true});
  globalThis.document?.addEventListener('visibilitychange',()=>{if(ctx&&mainBus)mainBus.gain.setTargetAtTime(document.hidden?0:.82,ctx.currentTime,.05);});
  globalThis.addEventListener('pagehide',()=>{if(ctx?.state==='running')ctx.suspend().catch(()=>{});});
}
export const sfxOut=()=>{audio();return master;};
export const ambienceOut=()=>{audio();return ambientBus;};
export function setSfxVolume(v){settings.effects=clamp(v);refreshMix();}
export function configureSound(s){settings={effects:clamp(s.effects??.8),ambience:clamp(s.ambience??.65),interface:clamp(s.interface??.55)};refreshMix();}
export function quietWorld(quiet){if(worldQuiet===!!quiet)return;worldQuiet=!!quiet;refreshMix();}
export function failureLowPass(enabled){failureFilter=!!enabled;refreshMix();}
// The runtime uses recorded samples only: unsupported cues remain quiet rather
// than producing arcade chirps. The source recordings are local browser assets.
const RECORDINGS={
 'step-hard':Array.from({length:9},(_,i)=>'hard-'+i),
 'step-grass':Array.from({length:9},(_,i)=>'grass-'+i),
 'step-gravel':Array.from({length:8},(_,i)=>'gravel-'+i), 'step-metal':['metal'],
 'swim':['splash'],'water-entry':['splash'],'land':['land'],
 'door-open':['door-open'],'door-close':['door-close'],'room-door':['room-door'],
 'signal-tick':['gear'],'gear-shift':['gear'],'engine-stop':['engine-stop'],
 'traffic-pass':['pass'],'cat':['cat'],'ui-select':['gear'],'ui-open':['gear'],'ui-close':['gear'],
 'flatlined':['land'],'cuffed':['land'],'target-hit':['land'],
 'horn':['horn'],'horn-heavy':['horn-heavy'],'engine-start':['engine-start'],
 'engine-idle':['engine-idle'],'engine-heavy':['engine-heavy'],'engine-load':['engine-load'],'road':['road'],
 'city':['city'],'wind':['wind'],'rain':['rain'],'bin':['bin'],'bird-flap':['flap'],'seat':['wood'],'cloth':['wood'],'siren':['siren'],'underground':['train'],'train-open':['room-door'],'train-close':['room-door']
};
const decoded=new Map(),loading=new Map();
const recordingURL=name=>{const u=new URL('./audio/field/'+name+'.mp3',import.meta.url);u.search=new URL(import.meta.url).search;return u;};
function loadRecording(name){
 if(decoded.has(name))return Promise.resolve(decoded.get(name));
 if(loading.has(name))return loading.get(name);
 if(!ctx||!ctx.decodeAudioData)return Promise.resolve(null);
 const p=fetch(recordingURL(name)).then(r=>{if(!r.ok)throw Error('Audio HTTP '+r.status);return r.arrayBuffer();})
  .then(b=>ctx.decodeAudioData(b)).then(b=>{decoded.set(name,b);return b;})
  .catch(()=>null).finally(()=>loading.delete(name));loading.set(name,p);return p;
}
let preloadPromise=null;
export function preloadRecordings(){if(preloadPromise)return preloadPromise;preloadPromise=loadBank();return preloadPromise;}
async function loadBank(){
 // Small whole bank (<1 MiB compressed). Fetch batches so the tile streamer
 // isn't competing with dozens of simultaneous audio requests.
 const names=[...new Set(['hard-0','engine-idle','engine-load','road','door-open','door-close','city','horn','gear',...Object.values(RECORDINGS).flat()])];
 for(let i=0;i<names.length;i+=5)await Promise.all(names.slice(i,i+5).map(loadRecording));
 return decoded.size;
}
function recordingFor(name,variant=0){const files=RECORDINGS[name];if(!files)return null;const f=files[variant%files.length];if(!decoded.has(f)){loadRecording(f);return null;}return decoded.get(f);}
function recordedLoop(name,bus=master){
 const a=audio(),b=recordingFor(name);if(!a||!b)return null;
 const src=a.createBufferSource(),g=a.createGain();src.buffer=b;src.loop=true;g.gain.value=0;src.connect(g).connect(bus);src.start();return {src,g};
}
function finishLoop(v){if(!v||!ctx)return;const a=ctx;v.g.gain.setTargetAtTime(0,a.currentTime,.05);try{v.src.stop(a.currentTime+.25);}catch{}v.src.onended=()=>{v.src.disconnect();v.g.disconnect();};}
export class Footsteps {
 play(surface='concrete',strength=.7){
  cueCounts['legacy-footstep']=(cueCounts['legacy-footstep']||0)+1;
  const name=surface.startsWith('grass')?'step-grass':surface==='water'?'swim':surface==='metal'?'step-metal':'step-hard';
  soundCue(name,{gain:strength*.75,cooldown:.05});
  if(surface.endsWith('-wet'))soundCue('swim',{gain:strength*.12,cooldown:.18});
 }
 splash(strength){soundCue('swim',{gain:strength*.45});}
 thud(strength=1){soundCue('land',{gain:Math.min(1,strength)});}
}
export class VehicleAudio {
 constructor(){this.on=false;this.kind='car';this.loops={};this.hornNodes=null;this.hornHeld=false;}
 start(kind='car'){this.stop();this.kind=kind;this.on=true;cueCounts['legacy-engine-start']=(cueCounts['legacy-engine-start']||0)+1;}
 update(v,throttle){
  if(!this.on&&v.engine&&ctx?.state==='running')this.start(this.kind);
  if(!this.on||!ctx||ctx.state!=='running')return;
  const t=ctx.currentTime,r=clamp(v.rpm),load=clamp(throttle),sp=Math.hypot(v.vx||0,v.vy||0),running=v.engine?1:0;
  const apply=(slot,key,level,rate)=>{const n=this.loops[slot]||(this.loops[slot]=recordedLoop(key));if(!n)return;n.g.gain.setTargetAtTime(level,t,.14);n.src.playbackRate.setTargetAtTime(rate,t,.12);};
  apply('idle',this.kind==='heavy'?'engine-heavy':'engine-idle',running*(.42*(1-r)+.12),.88+r*.57);
  apply('load','engine-load',running*(.09+r*.28+load*.15),.85+r*.55);
  apply('road','road',Math.min(.3,sp*.009),.83+Math.min(.45,sp*.013));
 }
 stop(){this.horn(false);this.on=false;for(const n of Object.values(this.loops))finishLoop(n);this.loops={};}
 horn(down){if(down&&!this.hornHeld){this.hornHeld=true;cueCounts['legacy-horn']=(cueCounts['legacy-horn']||0)+1;soundCue(this.kind==='heavy'?'horn-heavy':'horn',{gain:.65,cooldown:.2});}if(!down)this.hornHeld=false;}
 crank(ok=true){if(ok)soundCue('engine-start',{gain:.6});else soundCue('gear',{gain:.4});cueCounts['legacy-ignition']=(cueCounts['legacy-ignition']||0)+1;}
 crash(strength){soundCue('land',{gain:Math.min(1,.2+strength*.05)});}
}
export function blip(kind,rel={x:0,y:0}){if(kind==='horn'||kind==='siren')soundCue(kind,{gain:kind==='horn'?.45:.2,rel,cooldown:kind==='siren'?3:.2});}
export class Siren {
 constructor(){this.on=false;this.loop=null;this.pan=null;}
 update(_dt,rel){const a=audio();if(!a||a.state!=='running')return;if(!rel){finishLoop(this.loop);this.loop=null;this.on=false;return;}if(!this.loop){this.pan=a.createStereoPanner();this.pan.connect(master);this.loop=recordedLoop('siren',this.pan);if(!this.loop){this.pan.disconnect();return;}const pan=this.pan;this.loop.src.addEventListener?.('ended',()=>pan.disconnect(),{once:true});}this.on=true;const d=Math.hypot(rel.x,rel.y);this.pan.pan.setTargetAtTime(clamp(rel.x/Math.max(5,d),-1,1),a.currentTime,.1);this.loop.g.gain.setTargetAtTime(Math.min(.44,5/Math.max(10,d)),a.currentTime,.12);}
}
export function pistolSound(kind){
 // Fictional foam dart equipment: use quiet mechanical handling, not an
 // exaggerated synthetic blast or a recording of a real firearm.
 if(kind==='shot'||kind==='dry'||kind==='magOut'||kind==='magIn'||kind==='rack'||kind==='clatter')soundCue('gear',{gain:kind==='shot'?.5:.25,cooldown:.035});
}
export const cueNames=Object.freeze(Object.keys(RECORDINGS));
export const recordedFiles=Object.freeze([...new Set(Object.values(RECORDINGS).flat())]);
const voices=new Set(),cueCounts=Object.create(null),lastCue=new Map();
let maximumVoices=20, loopVoices=new Map(),ambientClock=0;
export function soundCue(name,{gain=1,rel=null,bus='world',cooldown=.035}={}){
  const a=audio();if(!a||a.state!=='running'||!RECORDINGS[name]||(worldQuiet&&bus!=='ui'))return false;
  const t=a.currentTime;if((lastCue.get(name)??-Infinity)+cooldown>t||voices.size>=maximumVoices)return false;
  const d=rel?Math.hypot(rel.x,rel.y):0;if(d>85)return false;
  const attenuation=rel?1/(1+(d/9)**2):1,level=clamp(gain,0,1.5)*attenuation;
  if(level<.008)return false;
  const variant=cueCounts[name]||0;const buffer=recordingFor(name,variant);if(!buffer)return false;lastCue.set(name,t);cueCounts[name]=variant+1;
  const src=a.createBufferSource(),g=a.createGain();
  src.buffer=buffer;src.playbackRate.value=.98+(variant%3)*.02;g.gain.value=level*(bus==='ui'?.15:1);src.connect(g);
  const pan=rel&&a.createStereoPanner?a.createStereoPanner():null;
  if(pan){pan.pan.value=clamp(rel.x/Math.max(3,d),-1,1);g.connect(pan);}
  (pan||g).connect(bus==='ui'?uiBus:bus==='ambience'?ambientBus:master);
  voices.add(src);src.onended=()=>{voices.delete(src);src.disconnect();g.disconnect();pan?.disconnect();};src.start(t);return true;
}
let pendingUI=null;
export function uiSound(kind='ui-select'){
  const a=audio();if(!a)return false;
  if(a.state==='suspended'&&unlocked){pendingUI=kind;a.resume().then(()=>{const k=pendingUI;pendingUI=null;if(k)soundCue(k,{bus:'ui',cooldown:.065});}).catch(()=>{pendingUI=null;});return false;}
  return soundCue(kind,{bus:'ui',cooldown:.065});
}
export function setAudioQuality(low){maximumVoices=low?12:20;}
function loopVoice(name,frequency,type='bandpass'){
  if(loopVoices.has(name))return loopVoices.get(name);
  const a=audio();if(!a||a.state!=='running')return null;
  const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
  const buffer=recordingFor(name);if(!buffer)return null;src.buffer=buffer;src.loop=true;f.type='lowpass';f.frequency.value=frequency;f.Q.value=.5;g.gain.value=0;
  src.connect(f).connect(g).connect(ambientBus);src.start(0,Math.random()*Math.min(2,buffer.duration||1));
  const v={src,f,g};loopVoices.set(name,v);return v;
}
export function sceneAudio(dt,{active=true,rain=0,wind=.4,traffic=0,indoor=false,night=false,water=false,train=0,sewer=false}={}){
  const a=audio();if(!a||a.state!=='running')return;
  ambientClock+=Math.min(.25,Math.max(0,dt));if(ambientClock<.15)return;
  ambientClock=0;
  const apply=(name,f,volume,type)=>{const existing=loopVoices.get(name);if(volume<=.002&&!existing)return;const v=loopVoice(name,f,type);if(!v)return;v.f.frequency.setTargetAtTime(f,a.currentTime,.22);v.g.gain.setTargetAtTime(volume,a.currentTime,.22);};
  const exterior=active&&!indoor&&!sewer&&!train;
  apply('wind',4000+360*clamp(wind),exterior ? .24*clamp(wind):0,'lowpass');
  apply('rain',indoor?680:7000,active&&!sewer ? .4*clamp(rain)*(indoor ? .25:1):0);
  apply('city',2000+660*clamp(traffic),exterior ? .45*clamp(traffic):0,'lowpass');
  apply('underground',1800,active&&train ? .28*clamp(train):0,'lowpass');

}
export function audioDiagnostics(){return {state:ctx?.state||'locked',unlocked,worldQuiet,lowpass:failureFilter,settings:{...settings},recorded:true,activeVoices:voices.size,maxVoices:maximumVoices,bufferCount:decoded.size,loopCount:loopVoices.size,cues:{...cueCounts}};}
