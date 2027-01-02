import {speechArbiter} from './speech_arbiter.js?v=5abae64f22';
import {tireEffect} from './tire_fx_core.js?v=5abae64f22';
// Sample-based game sound mixer. CC0 real field/foley recordings; see audio/field/sources.json.
// One AudioContext for the game, started on the first click or key press (browsers require a gesture).
// - Footsteps: recorded sole contact selected by surface, gait and wet conditions.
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
export function quietWorld(quiet){if(worldQuiet===!!quiet)return;worldQuiet=!!quiet;if(worldQuiet)speechArbiter.preemptBelow(100);refreshMix();}
export function failureLowPass(enabled){failureFilter=!!enabled;refreshMix();}
// The runtime uses recorded samples only: unsupported cues remain quiet rather
// than producing arcade chirps. The source recordings are local browser assets.
const BIRD_FILES=[
  'bird-robin-0','bird-cardinal-0','bird-chickadee-0','bird-robin-1','bird-cardinal-1','bird-chickadee-1',
  'bird-robin-2','bird-cardinal-2','bird-chickadee-2','bird-cardinal-3','bird-chickadee-3',
  'bird-0','bird-1','bird-2','bird-3'
];
const RECORDINGS={
 'step-hard':Array.from({length:9},(_,i)=>'hard-'+i),
 'step-snow':Array.from({length:8},(_,i)=>'snow-'+i),'step-wood':['wood'],
 'step-grass':Array.from({length:9},(_,i)=>'grass-'+i),
 'step-damp':Array.from({length:11},(_,i)=>'damp-'+i),
 'step-gravel':Array.from({length:8},(_,i)=>'gravel-'+i), 'step-metal':Array.from({length:8},(_,i)=>'grate-'+i),'step-asphalt':Array.from({length:12},(_,i)=>'asphalt-'+i),'step-wet':Array.from({length:8},(_,i)=>'wet-'+i),'step-mud':Array.from({length:8},(_,i)=>'mud-'+i),'step-run':Array.from({length:10},(_,i)=>'run-'+i),
 'swim':['splash'],'water-entry':['splash'],'land':['land'],'landing-hard':['landing-hard'],'soft-body-impact':Array.from({length:3},(_,i)=>'soft-impact-'+i),'body-impact':['body-impact'],'car-impact':Array.from({length:4},(_,i)=>'crumple-'+i),'meter-fall':['meter-fall'],'sapling-snap':['sapling-snap'],
 'door-open':['door-open'],'door-close':['door-close'],'room-door':['room-door'],
 'signal-tick':Array.from({length:6},(_,i)=>'indicator-'+i),'gear-shift':['gear'],'engine-stop':['engine-stop'],
 'traffic-pass':['pass'],'cat':['cat'],'ui-select':['click-0','click-1','click-2'],'ui-open':['click-1'],'ui-close':['click-2'],
 'flatlined':['land'],'cuffed':['land'],'target-hit':['land'],
 'horn':['horn'],'horn-heavy':['horn-heavy'],'engine-start':['engine-start'],
 'engine-idle':['engine-idle'],'engine-heavy':['engine-heavy'],'engine-load':['engine-load'],'road':['road-hiss'],'engine-sport-idle':['engine-sport-idle'],'engine-sport-load':['engine-sport-load'],'engine-heavy-load':['engine-heavy-load'],'engine-rev':['engine-rev'],'engine-sport-rev':['engine-sport-rev'],'tire-slip':['tire-slip'],
 'city':['city'],'wind':['wind'],'rain':['rain'],'bin':['bin'],'bird-flap':['flap'],'seat':['cloth-1','cloth-2'],'cloth':['cloth-0','cloth-1','cloth-2'],'siren':['siren'],'underground':['train'],'train-open':['room-door'],'train-close':['room-door'],'bird':BIRD_FILES,'drip':Array.from({length:6},(_,i)=>'drip-'+i),'river-flow':['river-flow'],'waterfall':['waterfall']
};
// Only sustained recordings are looped. Crossfade their original PCM once at
// decode time so the wrap is adjacent samples, not a click/pause on every cycle.
const LOOP_FILES=new Set(['engine-idle','engine-heavy','engine-load','engine-sport-idle','engine-sport-load','engine-heavy-load','road-hiss','tire-slip','city','wind','rain','siren','train','river-flow','waterfall']);
export function circularCrossfade(samples,fade){
 const n=samples.length,k=Math.min(Math.floor(fade),Math.floor(n/4));
 if(k<2)return samples.slice();
 const out=new Float32Array(n-k),start=n-2*k;
 out.set(samples.subarray(k,n-k));
 for(let i=0;i<k;i++){const t=i/(k-1);out[start+i]=samples[n-k+i]*(1-t)+samples[i]*t;}
 return out;
}
function seamlessRecording(name,buffer){
 if(!LOOP_FILES.has(name)||!buffer.getChannelData||!buffer.length||!buffer.sampleRate)return buffer;
 const k=Math.min(Math.round(buffer.sampleRate*(name==='tire-slip'?.035:.09)),Math.floor(buffer.length/4));
 if(k<2)return buffer;
 const b=ctx.createBuffer(buffer.numberOfChannels,buffer.length-k,buffer.sampleRate);
 for(let i=0;i<buffer.numberOfChannels;i++)b.getChannelData(i).set(circularCrossfade(buffer.getChannelData(i),k));
 return b;
}
const decoded=new Map(),loading=new Map(),unavailable=new Set();
const recordingURL=name=>{const u=new URL('./audio/field/'+name+'.mp3',import.meta.url);u.search=new URL(import.meta.url).search;return u;};
function loadRecording(name){
 if(decoded.has(name))return Promise.resolve(decoded.get(name));
 if(unavailable.has(name))return Promise.resolve(null);
 if(loading.has(name))return loading.get(name);
 if(!ctx||!ctx.decodeAudioData)return Promise.resolve(null);
 const p=fetch(recordingURL(name)).then(r=>{if(!r.ok)throw Error('Audio HTTP '+r.status);return r.arrayBuffer();})
  .then(b=>ctx.decodeAudioData(b)).then(b=>{const ready=seamlessRecording(name,b);decoded.set(name,ready);return ready;})
  .catch(()=>{unavailable.add(name);return null;}).finally(()=>loading.delete(name));loading.set(name,p);return p;
}
let preloadPromise=null;
export function preloadRecordings(){if(preloadPromise)return preloadPromise;preloadPromise=loadBank();return preloadPromise;}
async function loadBank(){
 // Small compressed bank; common interactions load first.. Fetch batches so the tile streamer
 // isn't competing with dozens of simultaneous audio requests.
 const names=[...new Set(['hard-0','asphalt-0','grass-0','damp-0','engine-idle','engine-load','door-open','door-close','city','horn','gear','click-0','road-hiss','bird-robin-0','bird-cardinal-0','bird-chickadee-0','bird-0',...BIRD_FILES,...Object.values(RECORDINGS).flat()])];
 for(let i=0;i<names.length;i+=5)await Promise.all(names.slice(i,i+5).map(loadRecording));
 return decoded.size;
}
function recordingFor(name,variant=0){const files=RECORDINGS[name];if(!files)return null;const f=files[variant%files.length];if(!decoded.has(f)){loadRecording(f);const alt=files.find(n=>decoded.has(n));return alt?decoded.get(alt):null;}return decoded.get(f);}
function recordedLoop(name,bus=master){
 const a=audio(),b=recordingFor(name);if(!a||!b)return null;
 const src=a.createBufferSource(),g=a.createGain();src.buffer=b;src.loop=true;g.gain.value=0;src.connect(g).connect(bus);src.start();return {src,g};
}
function finishLoop(v){if(!v||!ctx)return;const a=ctx;v.g.gain.setTargetAtTime(0,a.currentTime,.05);try{v.src.stop(a.currentTime+.25);}catch{}v.src.onended=()=>{v.src.disconnect();v.g.disconnect();};}
// A rain-soaked street is not standing water, and damp grass is not mud.
// Gait affects impact/stride, not the type of substrate.
// Match the renderer's snow cover, not merely a snow weather particle. Grass
// is largely covered first; the plowed asphalt material never becomes deep snow.
export function snowFootstepSurface(surface,cover=0){
 const base=surface.replace(/-wet$/,'');
 if(['grass','gravel','dirt','mud'].includes(base)&&cover>=.54)return 'snow';
 if(base==='concrete'&&cover>=.90)return 'snow';
 return surface;
}
export function footstepCue(surface='concrete',strength=.7){
 const wet=surface.endsWith('-wet'),base=surface.replace(/-wet$/,'');
 if(base==='water')return 'step-wet';
 if(base==='snow')return 'step-snow';
 if(base==='wood')return 'step-wood';
 if(base==='mud')return 'step-mud';
 if(base==='grass')return 'step-grass';
 if(base==='metal')return 'step-metal';
 if(base==='gravel'||base==='dirt')return 'step-gravel';
 if(wet)return 'step-damp';
 if(strength>=.85&&base==='concrete')return 'step-run';
 return base==='asphalt'?'step-asphalt':'step-hard';
}
export function landingCue(surface='concrete'){
 const base=surface.replace(/-wet$/,'');return base==='water'?'water-entry':['concrete','asphalt','metal'].includes(base)?'landing-hard':'land';
}
export class Footsteps {
 constructor(random=Math.random){this.step=0;this.random=random;this.bags=new Map();}
 nextVariant(name){const count=RECORDINGS[name].length;let bag=this.bags.get(name);if(!bag||!bag.queue.length){const previous=bag?.last??-1,queue=Array.from({length:count},(_,i)=>i);for(let i=count-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]];}if(count>1&&queue[0]===previous)[queue[0],queue[1]]=[queue[1],queue[0]];bag={queue,last:previous};this.bags.set(name,bag);}return bag.last=bag.queue.shift();}
 play(surface='concrete',strength=.7,rel=null){
  const name=footstepCue(surface,strength), variant=this.nextVariant(name),step=this.step++;
  // Tiny alternating contact weight (not a second sound) avoids an identical
  // repeated heel strike. No extra liquid cue on damp ground.
  const gain=strength*.68*(step%2?.93:1.04);
  if(soundCue(name,{gain,cooldown:.05,rel,variation:variant,rate:.95+strength*.10+(variant%3)*.012})){cueCounts['legacy-footstep']=(cueCounts['legacy-footstep']||0)+1;return true;}
  return false;
 }
 splash(strength){soundCue('swim',{gain:strength*.45});}
 land(surface,strength=1){soundCue(landingCue(surface),{gain:Math.min(.9,strength),cooldown:.1});}
 thud(strength=1){soundCue('soft-body-impact',{gain:Math.min(.9,strength)});}
}
export function vehicleSoundProfile(kind,spec={}){
 if(spec.electric)return 'electric';
 if(['bus','van','plow','pickup'].includes(kind))return 'heavy';
 if(spec.tune?.power>=265000||/^(seneca|strada)/.test(spec.base||''))return 'sport';
 return kind==='hatch'?'small':'car';
}
export function vehicleMix(kind,v,throttle,contacts=null,surface='asphalt'){
 const r=clamp(v.rpm),load=clamp(throttle),sp=Math.hypot(v.vx||0,v.vy||0),running=v.engine&&kind!=='electric'?1:0;
 // Load (not RPM alone) distinguishes an opening throttle from overrunning
 // on a lifted accelerator. Wheel contacts are authoritative when available.
 const effort=clamp((r-.15)*.45+load*.68),sport=kind==='sport',heavy=kind==='heavy';
 const contactSlip=Array.isArray(contacts)?contacts.reduce((m,c)=>Math.max(m,tireEffect(c)?.intensity||0),0):null;
 const legacySlip=sp>3.5?clamp((Math.abs(v.slip||0)-.045)*3.8):0;
 const skid=contactSlip===null?legacySlip:contactSlip;
 const paved=['concrete','asphalt'].includes(surface.replace(/-wet$/,''));
 const wet=surface.endsWith('-wet');

 return {idle:{key:sport?'engine-sport-idle':heavy?'engine-heavy':'engine-idle',gain:running*(.45*(1-effort)+.08),rate:(heavy?.78:kind==='small'?1.04:.90)+r*(heavy?.45:.68)},
 load:{key:sport?'engine-sport-load':heavy?'engine-heavy-load':'engine-load',gain:running*effort*(sport?.48:heavy?.38:.32),rate:(heavy?.72:.83)+r*(heavy?.8:.67)},
 road:{key:'road',gain:Math.min(.4,sp*.0105)*(kind==='electric'?1.15:1),rate:.82+Math.min(.55,sp*.016)},
 skid:{key:'tire-slip',gain:paved?skid*(wet?.12:.26):0,rate:.83+Math.min(.40,sp*.012)}};
}
let activeVehicleMix=null;
export class VehicleAudio {
 constructor(){this.on=false;this.kind='car';this.loops={};this.hornNodes=null;this.hornHeld=false;this.lastLoad=0;this.lastUpdate=-Infinity;}
 start(kind='car'){this.stop();this.kind=kind;this.on=true;this.lastLoad=0;this.lastUpdate=-Infinity;cueCounts['legacy-engine-start']=(cueCounts['legacy-engine-start']||0)+1;}
 update(v,throttle,contacts=null,surfaceAt=null){
  if(!this.on&&(v.engine||Math.hypot(v.vx||0,v.vy||0)>.2)&&ctx?.state==='running')this.start(this.kind);
  if(!this.on||!ctx||ctx.state!=='running')return;
  const t=ctx.currentTime;if(t-this.lastUpdate<.055)return;this.lastUpdate=t;
  const surface=contacts?.some(c=>tireEffect(c))?surfaceAt?.()||'asphalt':'asphalt';
  const mix=vehicleMix(this.kind,v,throttle,contacts,surface),load=clamp(throttle);
  activeVehicleMix={profile:this.kind,surface,...Object.fromEntries(Object.entries(mix).map(([key,value])=>[key,{...value}]))};
  const apply=(slot,{key,gain,rate})=>{let n=this.loops[slot];if(!n&&gain>.001)n=this.loops[slot]=recordedLoop(key);if(!n)return;n.g.gain.setTargetAtTime(gain,t,.14);n.src.playbackRate.setTargetAtTime(rate,t,.12);};
  for(const [slot,params] of Object.entries(mix))apply(slot,params);
  // Short actual acceleration transient only at a new strong throttle input;
  // the loop continues to track RPM after it. No repeating full pass-by loop.
  if(v.engine&&this.kind!=='electric'&&load>.8&&this.lastLoad<.45){
   soundCue(this.kind==='sport'?'engine-sport-rev':'engine-rev',{gain:this.kind==='heavy'?.055:this.kind==='sport'?.16:.09,cooldown:2.2});
  }
  this.lastLoad=load;
 }
 stop(){this.horn(false);this.on=false;activeVehicleMix=null;for(const n of Object.values(this.loops))finishLoop(n);this.loops={};}
 horn(down){if(down&&!this.hornHeld){this.hornHeld=true;cueCounts['legacy-horn']=(cueCounts['legacy-horn']||0)+1;soundCue(this.kind==='heavy'?'horn-heavy':'horn',{gain:.65,cooldown:.2});}if(!down)this.hornHeld=false;}
 crank(ok=true){if(ok&&this.kind!=='electric')soundCue('engine-start',{gain:.6});else if(!ok)soundCue('gear',{gain:.4});cueCounts['legacy-ignition']=(cueCounts['legacy-ignition']||0)+1;}
 crash(strength){soundCue('car-impact',{gain:Math.min(.85,.16+strength*.035),cooldown:.18});}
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
let maximumVoices=20, loopVoices=new Map(),ambientClock=0,dripTimer=2;
const FOOTSTEP_LEVEL=Object.freeze({'step-hard':1.55,'step-damp':1.25,'step-asphalt':.82,'step-grass':.92,'step-gravel':.92,'step-metal':.81,'step-run':.92,'step-snow':.92});
export function soundCue(name,{gain=1,rel=null,bus='world',cooldown=.035,variation=null,rate=null,emitter=null}={}){
  const a=audio();if(!a||a.state!=='running'||!RECORDINGS[name]||(worldQuiet&&bus!=='ui'))return false;
  const t=a.currentTime,key=emitter==null?name:name+':'+emitter;if((lastCue.get(key)??-Infinity)+cooldown>t||voices.size>=maximumVoices)return false;
  const d=rel?Math.hypot(rel.x,rel.y):0;if(d>85)return false;
  const attenuation=rel?1/(1+(d/9)**2):1;
  // Recorded family RMS differs >2.7x between concrete and asphalt. Preserve
  // each contact envelope, gently align families rather than compressing them.
  const level=clamp(gain*(FOOTSTEP_LEVEL[name]||1),0,1.5)*attenuation;
  if(level<.008)return false;
  const count=cueCounts[name]||0,variant=Number.isInteger(variation)&&variation>=0?variation:count;const buffer=recordingFor(name,variant);if(!buffer)return false;lastCue.set(key,t);if(lastCue.size>192)lastCue.delete(lastCue.keys().next().value);cueCounts[name]=count+1;
  const src=a.createBufferSource(),g=a.createGain();
  src.buffer=buffer;src.playbackRate.value=rate==null?.98+(variant%3)*.02:clamp(rate,.85,1.2);g.gain.value=level*(bus==='ui'?.15:1);src.connect(g);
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
function loopVoice(name,frequency){
  if(loopVoices.has(name))return loopVoices.get(name);
  const a=audio();if(!a||a.state!=='running')return null;
  const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
  const buffer=recordingFor(name);if(!buffer)return null;src.buffer=buffer;src.loop=true;f.type='lowpass';f.frequency.value=frequency;f.Q.value=.5;g.gain.value=0;
  src.connect(f).connect(g);
  const pan=name==='city'&&a.createStereoPanner?a.createStereoPanner():null;
  if(pan)g.connect(pan).connect(ambientBus);else g.connect(ambientBus);
  src.start(0,Math.random()*Math.min(2,buffer.duration||1));
  const v={src,f,g,pan};loopVoices.set(name,v);return v;
}
// Nearby vehicles, not the global traffic simulation population, determine
// how much pavement noise masks birds. Low/Auto both cap this read.
// Read the same nearby traffic simulation in listener coordinates. Only test
// the closest loud contributors against streamed solids (max 4 x 3 probes).
// This is an approximate acoustic screen, not a spatial impulse-response model.
export function trafficSoundField(cars=[],player={},right=null,blocked=null){
  if(!Number.isFinite(player.x)||!Number.isFinite(player.y))return {density:0,pan:0,screened:0,probes:0};
  const nearby=[];
  for(let i=0;i<Math.min(128,cars.length);i++){
    const c=cars[i];if(!Number.isFinite(c?.x)||!Number.isFinite(c?.y))continue;
    const dx=c.x-player.x,dy=c.y-player.y,d=Math.hypot(dx,dy);
    if(d>=70||d<.6)continue;
    const weight=(1-d/70)*(.28+.72*clamp(Math.abs(c.speed||0)/13));
    nearby.push({dx,dy,d,weight});
  }
  nearby.sort((a,b)=>b.weight-a.weight);
  let energy=0,lateral=0,screened=0,total=0,probes=0;
  for(let i=0;i<nearby.length;i++){
    const {dx,dy,d,weight}=nearby[i];
    let occluded=false;
    if(blocked && i<4 && d>5){
      for(const t of [.23,.5,.77]){
        probes++;
        if(blocked(player.x+dx*t,player.y+dy*t,(player.z||0)+1.45)){occluded=true;break;}
      }
    }
    const audible=weight*(occluded?.24:1);
    energy+=audible;total+=weight;screened+=occluded?weight:0;
    if(right)lateral+=audible*clamp((dx*right.x+dy*right.y)/Math.max(3,d),-1,1);
  }
  return {density:clamp(energy/4.5),pan:clamp(lateral/Math.max(energy,.02)*.68,-.68,.68),screened:clamp(screened/Math.max(total,.02)),probes};
}
export function nearTrafficDensity(cars=[],player={}){return trafficSoundField(cars,player).density;}
export function birdActivity({active=true,indoor=false,sewer=false,train=0,hour=null,night=false,rain=0,traffic=0,water=false}={}){
  if(!active||indoor||sewer||train||rain>=.72)return 0;
  const h=Number.isFinite(hour)?((hour%24)+24)%24:null;
  const dawn=h===null?(night?0:.78):h<4.5||h>=21.5?0:h<6.5?(h-4.5)/2:h<9.5?1:h<16?.82:h<19.5?.72:(21.5-h)/2*.35;
  return clamp(dawn*(1-clamp(rain))**1.6*(1-.27*clamp(traffic))*(water?.62:1));
}
// Natural, asynchronous single calls: no loops or synchronized chorus.
// Absolute AudioContext time keeps the cadence audible on slow phones/PCs.
export class BirdAmbience{
  constructor(random=Math.random){this.random=random;this.next=null;this.last=-1;this.played=0;}
  tick(now,env,play,available=null){
    const activity=birdActivity(env),random=this.random;
    if(activity<.055){this.next=null;return false;}
    if(this.next===null){this.next=now+.65+random()*1.1;return false;}
    if(now<this.next)return false;
    const choices=available||BIRD_FILES.map((_,i)=>i),different=choices.filter(i=>i!==this.last);
    if(!choices.length){this.next=now+1.1+random();return false;}
    const pool=different.length?different:choices,variation=pool[Math.floor(random()*pool.length)];
    const angle=random()*Math.PI*2,distance=4.5+random()*8;
    const params={variation,bus:'ambience',gain:(.52+random()*.20)*activity,rel:{x:Math.cos(angle)*distance,y:Math.sin(angle)*distance},cooldown:1.1};
    if(play(params)){
      this.last=variation;this.played++;
      this.next=now+(3.2+random()*5.8)/Math.max(.32,activity);
      return true;
    }
    // A late or missing sample does not silently consume a whole long call
    // interval. The bank caches terminal failures, so this cannot hammer HTTP.
    this.next=now+1.2+random()*1.1;return false;
  }
}
const birds=new BirdAmbience();
let ambienceMix={traffic:0,pan:0,screened:0,probes:0,cabin:false};
export function sceneAudio(dt,{active=true,rain=0,wind=.4,traffic=0,trafficCars=null,player=null,listenerRight=null,screenedBy=null,cabin=false,indoor=false,night=false,hour=null,water=false,train=0,sewer=false}={}){
  const a=audio();if(!a||a.state!=='running')return;
  ambientClock+=Math.min(.25,Math.max(0,dt));if(ambientClock<.15)return;
  const elapsed=ambientClock;ambientClock=0;
  const field=active&&!indoor&&!sewer&&!train&&trafficCars&&player?trafficSoundField(trafficCars,player,listenerRight,screenedBy):{density:clamp(traffic),pan:0,screened:0,probes:0};
  traffic=field.density;
  ambienceMix={traffic,pan:field.pan,screened:field.screened,probes:field.probes,cabin:!!cabin};
  const apply=(name,f,volume,pan=0)=>{const existing=loopVoices.get(name);if(volume<=.002&&!existing)return;const v=loopVoice(name,f);if(!v)return;v.f.frequency.setTargetAtTime(f,a.currentTime,.22);v.g.gain.setTargetAtTime(volume,a.currentTime,.22);v.pan?.pan.setTargetAtTime(pan,a.currentTime,.22);};
  const exterior=active&&!indoor&&!sewer&&!train;
  apply('wind',cabin?850:4000+360*clamp(wind),exterior ? .24*clamp(wind)*(cabin?.13:1):0);
  // The existing rain-on-concrete recording averages -35.2 dBFS, versus
  // -24 dBFS city/wind. A restrained 0.62 gain keeps it present without
  // approaching clipping; the global compressor and volume settings stay.
  apply('rain',indoor?680:cabin?1400:7000,active&&!sewer ? .62*clamp(rain)*(indoor?.25:cabin?.42:1):0);
  apply('city',(cabin?900:1800+900*clamp(traffic))*(1-.55*field.screened),exterior ? ((night?.018:.035)+.29*clamp(traffic))*(cabin?.28:1):0,cabin?field.pan*.5:field.pan);
  apply('underground',1800,active&&train ? .28*clamp(train):0,'lowpass');
  birds.tick(a.currentTime,{active:exterior&&!cabin&&!worldQuiet&&settings.ambience>.001,indoor,sewer,train,hour,night,rain,traffic,water},params=>soundCue('bird',params),BIRD_FILES.map((name,i)=>decoded.has(name)?i:-1).filter(i=>i>=0));
  if(active&&sewer){dripTimer-=elapsed;if(dripTimer<=0){soundCue('drip',{gain:.27,bus:'ambience'});dripTimer=2.2+Math.random()*5;}}else dripTimer=2;
}
export function waterAudio(fall=0,river=0){
 const a=audio();if(!a||a.state!=='running')return;
 // The existing mapped river/fall geometry sets the mix. The two local field
 // loops are created only on proximity and remain bounded; no procedural roar.
 for(const [name,level,freq] of [['waterfall',clamp(fall)*.62,6500],['river-flow',clamp(river)*.32,4200]]){
  if(level<.004&&!loopVoices.has(name))continue;
  const v=loopVoice(name,freq,'lowpass');if(v)v.g.gain.setTargetAtTime(level,a.currentTime,.35);
 }
}

export function audioDiagnostics(){return {state:ctx?.state||'locked',unlocked,worldQuiet,lowpass:failureFilter,settings:{...settings},recorded:true,vehicleMix:activeVehicleMix,ambienceMix:{...ambienceMix},birdCalls:birds.played,unavailableRecordings:unavailable.size,activeVoices:voices.size,maxVoices:maximumVoices,bufferCount:decoded.size,bufferBytes:[...decoded.values()].reduce((n,b)=>n+(b.length||0)*(b.numberOfChannels||1)*4,0),loopCount:loopVoices.size,cues:{...cueCounts}};}
