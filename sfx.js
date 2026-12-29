// Game sound effects, synthesised with Web Audio (no recorded samples, nothing to license).
// One AudioContext for the game, started on the first click or key press (browsers require a gesture).
// - Footsteps: a short noise burst shaped per surface (concrete, asphalt, grass, water, wet variants).
// - Thuds: body hitting the ground / a wall.
// Vehicle sounds (engine, tyres, horn) live in VehicleAudio below; positional sounds use a panner so
// they come from the right direction and fade with distance.
let ctx = null, master = null, noiseBuf = null;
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
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  refreshMix();return ctx;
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
const SURFACE = { // band-pass centre (Hz), Q, decay (s), level
  concrete: [1900, 1.2, .07, .5], asphalt: [1300, 1.0, .08, .45], grass: [700, .7, .11, .35], water: [900, .6, .22, .55],
  'concrete-wet': [2300, 1.0, .1, .55], 'asphalt-wet': [1800, .9, .11, .5], 'grass-wet': [800, .7, .13, .4], metal: [3200, 4, .12, .5],
};
export class Footsteps {
  constructor() { this.alt = 0; }
  play(surface = 'concrete', strength = .7) {
    const a = audio(); if (!a || a.state !== 'running') return;
    const [f, q, decay, level] = SURFACE[surface] || SURFACE.concrete, t = a.currentTime;
    cueCounts['legacy-footstep']=(cueCounts['legacy-footstep']||0)+1;this.alt ^= 1; // left/right foot differ a little
    if(surface.startsWith('grass'))soundCue('step-grass',{gain:strength*.5});
    else if(surface==='metal')soundCue('step-metal',{gain:strength*.5});
    else if(surface==='water')soundCue('swim',{gain:strength*.4});
    else soundCue('step-hard',{gain:strength*.4});
    const src = a.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = .9 + Math.random() * .2;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (this.alt ? 1 : .88) * (.9 + Math.random() * .2); bp.Q.value = q;
    const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * strength * .5, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + decay * (.8 + strength * .4));
    src.connect(bp).connect(g).connect(master); src.start(t, Math.random() * .5); src.stop(t + decay * 2 + .05);
    if (surface.endsWith('-wet') || surface === 'water') this.splash(strength * (surface === 'water' ? 1 : .4));
  }
  splash(strength) {
    const a = audio(); if(!a||a.state!=='running')return; const t = a.currentTime, src = a.createBufferSource(); src.buffer = noiseBuf;
    const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
    const g = a.createGain(); g.gain.setValueAtTime(0, t + .015); g.gain.linearRampToValueAtTime(.12 * strength, t + .03); g.gain.exponentialRampToValueAtTime(.0005, t + .16);
    src.connect(hp).connect(g).connect(master); src.start(t, Math.random() * .5); src.stop(t + .2);
  }
  thud(strength = 1) {
    const a = audio(); if (!a || a.state !== 'running') return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(42, t + .18);
    g.gain.setValueAtTime(.5 * strength, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(g).connect(master); o.start(t); o.stop(t + .3);
    this.play('asphalt', strength);
  }
}

// The player's vehicle: engine (two detuned saw oscillators through a low-pass, pitch from revs, louder
// with throttle), tyre squeal (band-passed noise from slip), wind and road rumble with speed, a two-tone
// horn, an ignition crank. kind: 'small' | 'car' | 'heavy'.
export class VehicleAudio {
  constructor() { this.on = false; this.kind = 'car'; }
  start(kind = 'car') {
    this.kind=kind;const a = audio(); if (!a || a.state !== 'running') return; this.stop(); this.on = true;cueCounts['legacy-engine-start']=(cueCounts['legacy-engine-start']||0)+1;
    const t = a.currentTime, out = a.createGain(); out.gain.value = 0; out.connect(master); this.out = out;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2; lp.connect(out); this.lp = lp;
    this.o1 = a.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = a.createOscillator(); this.o2.type = 'square';
    const g1 = a.createGain(); g1.gain.value = .5; const g2 = a.createGain(); g2.gain.value = .22; this.o1.connect(g1).connect(lp); this.o2.connect(g2).connect(lp);
    this.o1.start(t); this.o2.start(t);
    const tyre = a.createBufferSource(); tyre.buffer = noiseBuf; tyre.loop = true; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 6;
    this.tg = a.createGain(); this.tg.gain.value = 0; tyre.connect(bp).connect(this.tg).connect(master); tyre.start(t); this.tyre = tyre;
    const road = a.createBufferSource(); road.buffer = noiseBuf; road.loop = true; const lp2 = a.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 380;
    this.rg = a.createGain(); this.rg.gain.value = 0; road.connect(lp2).connect(this.rg).connect(master); road.start(t); this.road = road;
    out.gain.linearRampToValueAtTime(.16, t + .4);
  }
  update(v, throttle) {
    if(!this.on&&v.engine&&ctx?.state==='running')this.start(this.kind);
    if (!this.on || !ctx) return; const t = ctx.currentTime, base = this.kind === 'heavy' ? 32 : this.kind === 'small' ? 58 : 44;
    const f = base + clamp(v.rpm) * base * 3.2;
    this.o1.frequency.setTargetAtTime(f, t, .05); this.o2.frequency.setTargetAtTime(f * .5 + 1.5, t, .05);
    this.lp.frequency.setTargetAtTime(500 + throttle * 1400 + v.rpm * 600, t, .08);
    this.out.gain.setTargetAtTime(v.engine ? .07 + throttle * .1 + v.rpm * .05 : 0, t, .1);
    const sp = Math.hypot(v.vx||0,v.vy||0);
    this.tg.gain.setTargetAtTime(Math.min(.22, Math.max(0, v.slip - .08) * sp * .05), t, .05);
    this.rg.gain.setTargetAtTime(Math.min(.25, sp * .006), t, .2);
  }
  stop() {
    this.horn(false); if (!this.on || !ctx) return; this.on = false; const t = ctx.currentTime;
    for (const g of [this.out, this.tg, this.rg]) g.gain.setTargetAtTime(0, t, .15);
    const nodes = [this.o1, this.o2, this.tyre, this.road]; setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch {} n.disconnect(); }), 900);
  }
  horn(down) {
    const a = audio(); if(!a)return;
    if (down && a.state==='running' && !this.hornNodes) {cueCounts['legacy-horn']=(cueCounts['legacy-horn']||0)+1;
      const g = a.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.18, a.currentTime, .01); g.connect(master);
      const f = this.kind === 'heavy' ? [220, 277] : [415, 494];
      this.hornNodes = {g, os: f.map(fr => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = fr; const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; o.connect(lp).connect(g); o.start(); return o; })};
    } else if (!down && this.hornNodes) { const h = this.hornNodes; this.hornNodes = null; h.g.gain.setTargetAtTime(0, a.currentTime, .02); setTimeout(() => h.os.forEach(o => {try{o.stop();}catch{}o.disconnect();}), 200); }
  }
  crank(ok = true) { // ignition: starter whirr then the engine catches
    const a = audio(); if (!a || a.state !== 'running') return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    cueCounts['legacy-ignition']=(cueCounts['legacy-ignition']||0)+1;o.type = 'sawtooth'; o.frequency.setValueAtTime(22, t); o.frequency.linearRampToValueAtTime(30, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.12, t + .05); g.gain.setValueAtTime(.12, t + .45); g.gain.exponentialRampToValueAtTime(.0005, t + (ok ? .6 : 1));
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; o.connect(lp).connect(g).connect(master); o.start(t); o.stop(t + 1.1);
  }
  crash(strength) {
    const a = audio(); if (!a || a.state !== 'running') return; const t = a.currentTime, src = a.createBufferSource(); src.buffer = noiseBuf;
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200 + strength * 120; const g = a.createGain();
    g.gain.setValueAtTime(Math.min(.9, .15 + strength * .04), t); g.gain.exponentialRampToValueAtTime(.001, t + .5 + strength * .02);
    src.connect(lp).connect(g).connect(master); src.start(t); src.stop(t + 1.2);
    new Footsteps().thud(Math.min(1.5, strength / 10));
  }
}
// One-shot positional sound from the world (a traffic horn, a siren burst): pan by bearing, fade by distance.
export function blip(kind, rel = {x: 0, y: 0}) {
  const a = audio(); if (!a || a.state !== 'running') return;
  const d = Math.hypot(rel.x, rel.y), vol = Math.min(1, 12 / Math.max(6, d)), t = a.currentTime, pan = a.createStereoPanner(); pan.pan.value = Math.max(-1, Math.min(1, rel.x / Math.max(4, d)));
  const g = a.createGain(); g.connect(pan).connect(master);
  const tone = (f, s, e, type = 'square') => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t + s); const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; o.connect(lp).connect(g); o.start(t + s); o.stop(t + e); return o; };
  if (kind === 'horn') { g.gain.setValueAtTime(.12 * vol, t); g.gain.setValueAtTime(.12 * vol, t + .35); g.gain.linearRampToValueAtTime(0, t + .4); tone(392, 0, .4); tone(466, 0, .4); }
  if (kind === 'siren') { g.gain.setValueAtTime(.1 * vol, t); g.gain.linearRampToValueAtTime(0, t + 1.6); const o = tone(700, 0, 1.6, 'sawtooth'); o.frequency.linearRampToValueAtTime(1300, t + .8); o.frequency.linearRampToValueAtTime(700, t + 1.6); }
}
// Police siren: a continuous wail (or yelp up close) from the nearest unit, panned and faded by distance.
export class Siren {
  constructor() { this.on = false; this.t = 0; }
  update(dt, rel) { // rel {x, y} from the listener (x right, y ahead), or null when no unit is running its siren
    const a = audio(); if (!a || a.state !== 'running') return;
    if (!rel) { if (this.on) { this.g.gain.setTargetAtTime(0, a.currentTime, .12); this.on = false;const o=this.o,g=this.g,pan=this.pan;setTimeout(()=>{if(!this.on&&this.o===o){try{o.stop();}catch{}o.disconnect();g.disconnect();pan.disconnect();this.o=null;}},650); } return; }
    if (!this.o) {
      this.o = a.createOscillator(); this.o.type = 'sawtooth'; const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      this.g = a.createGain(); this.g.gain.value = 0; this.pan = a.createStereoPanner(); this.o.connect(lp).connect(this.g).connect(this.pan).connect(master); this.o.start();
    }
    this.on = true; this.t += dt; const d = Math.hypot(rel.x, rel.y), t = a.currentTime;
    const yelp = d < 25, f = yelp ? 900 + 450 * Math.abs(Math.sin(this.t * Math.PI * 3.2)) : 760 + 560 * (.5 - .5 * Math.cos(this.t * Math.PI / 2.2));
    this.o.frequency.setTargetAtTime(f, t, .02);
    this.g.gain.setTargetAtTime(Math.min(.09, 1.4 / Math.max(10, d)), t, .1);
    this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, rel.x / Math.max(5, d))), t, .1);
  }
}
// Foam Dart Pistol (pistol3d.js), all synthesised: 'shot' (sharp pneumatic crack + slide clack), 'dry' (trigger
// click on an empty magazine), 'magOut', 'magIn', 'rack', 'draw', 'holster', 'clatter' (magazine on the ground).
export function pistolSound(kind) {
  const a = audio(); if (!a || a.state !== 'running') return;
  const t = a.currentTime;
  const burst = (at, dur, type, freq, q, level, attack = .001) => {
    const src = a.createBufferSource(); src.buffer = noiseBuf; const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(); g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(level, t + at + attack); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur);
    src.connect(f).connect(g).connect(master); src.start(t + at, Math.random() * .5); src.stop(t + at + dur + .02);
  };
  const click = (at, freq, level, dur = .012) => { burst(at, dur, 'bandpass', freq, 6, level); };
  const thump = (at, f0, f1, dur, level) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + dur);
    g.gain.setValueAtTime(level, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur); o.connect(g).connect(master); o.start(t + at); o.stop(t + at + dur + .02); };
  if (kind === 'shot') { burst(0, .05, 'highpass', 2500, .7, .55); burst(0, .16, 'bandpass', 1100, .9, .5); thump(0, 140, 55, .09, .35); click(.03, 2600, .25); click(.07, 1900, .22); }
  else if (kind === 'dry') click(0, 3200, .3, .01);
  else if (kind === 'magOut') { click(0, 2400, .25); burst(.02, .06, 'bandpass', 900, 2, .12); }
  else if (kind === 'magIn') { click(0, 1700, .35, .02); thump(0, 300, 120, .04, .15); }
  else if (kind === 'rack') { click(0, 2100, .3); burst(0, .05, 'bandpass', 1500, 3, .12); click(.06, 2700, .32); }
  else if (kind === 'draw') burst(0, .12, 'bandpass', 700, 1.2, .12, .03);
  else if (kind === 'holster') { burst(0, .08, 'bandpass', 800, 1.2, .1, .02); click(.07, 1500, .18); }
  else if (kind === 'clatter') { click(0, 1300, .2, .03); click(.09, 1600, .12, .02); }
}

// Original sound-design recipes. All sound is built locally from filtered
// noise, damped resonances and short foley envelopes. No third-party samples.
// Each layer: start seconds, duration, gain, filter centre, harmonic frequency,
// sweep ratio. Different layers represent transient, body, and texture.
const CUES={
 'step-hard': [[0,.055,.24,1400,98,.65],[.025,.085,.22,2600,0,1]],
 'step-grass': [[0,.105,.39,1700,0,1],[.032,.105,.12,650,95,.6]],
 'step-metal': [[0,.16,.25,3200,430,.98],[0,.065,.24,1900,118,.7]],
 'swim': [[0,.29,.27,2200,0,1],[.065,.22,.22,650,0,1],[.15,.12,.12,3900,0,1]],
 'cloth': [[0,.18,.18,1200,0,1],[.1,.08,.13,2300,0,1]],
 'land': [[0,.19,.35,650,80,.55],[.025,.08,.27,1900,0,1]],
 'door-open': [[0,.035,.32,2800,440,.6],[.037,.18,.17,950,160,.7],[.14,.055,.16,1400,225,.8]],
 'door-close': [[0,.025,.2,2200,0,1],[.02,.18,.55,450,75,.61],[.027,.07,.3,1800,210,.6]],
 'seat': [[0,.18,.22,900,0,1],[.09,.16,.17,2000,0,1]],
 'signal-tick': [[0,.025,.24,1600,940,.9],[.027,.016,.12,800,480,.9]],
 'paint-pop': [[0,.055,.36,1500,260,.65],[.02,.09,.18,1000,0,1]],
 'snow-toss': [[0,.14,.29,1150,0,1],[.04,.15,.13,750,0,1]],
 'flash-pop': [[0,.08,.24,2600,430,.65],[.055,.12,.1,1300,0,1]],
 'target-hit': [[0,.12,.32,900,125,.58],[.03,.08,.12,2200,0,1]],
 'traffic-pass': [[0,1.1,.22,550,87,.75],[.1,1.15,.34,1300,0,1]],
 'gear-shift': [[0,.095,.18,890,125,.75],[.02,.028,.16,1800,280,.65]],
 'engine-stop': [[0,.45,.34,480,77,.22],[.25,.12,.16,600,0,1]],
 'fuel': [[0,.04,.32,1800,400,.8],[.07,.55,.18,750,0,1],[.58,.08,.22,1900,330,.7]],
 'low-fuel': [[0,.13,.26,600,660,1],[.19,.13,.24,600,520,1]],
 'pickup': [[0,.08,.17,1200,650,1.1],[.10,.13,.14,1800,1050,1]],
 'purchase': [[0,.08,.18,1600,970,1],[.1,.15,.17,2200,1460,1]],
 'error': [[0,.13,.18,680,280,.6]],
 'talk': [[0,.045,.11,1400,620,.85],[.08,.04,.1,1100,440,.85]],
 'bin': [[0,.27,.4,1800,210,.91],[.07,.2,.26,1000,135,.8],[.23,.17,.2,1400,310,.9]],
 'cat': [[0,.36,.17,720,620,1.42],[.27,.28,.12,620,820,.55]],
 'bird': [[0,.085,.12,3100,1900,1.65],[.105,.12,.13,3000,2900,.74],[.25,.08,.08,2500,2200,1.2]],
 'bird-flap': [[0,.09,.25,1000,0,1],[.11,.08,.20,950,0,1],[.22,.08,.13,1500,0,1]],
 'ui-select': [[0,.044,.12,1100,820,.95]],
 'ui-open': [[0,.07,.14,1200,400,1.5],[.075,.085,.09,1600,710,1.13]],
 'ui-close': [[0,.09,.12,700,680,.64]],
 'phone': [[0,.08,.13,1600,880,1],[.10,.16,.12,1400,1150,.95]],
 'waypoint': [[0,.085,.13,1100,650,1.2],[.10,.12,.11,1700,980,1]],
 'travel': [[0,.36,.18,820,0,1],[.02,.31,.10,620,180,.5]],
 'flatlined': [[0,.48,.63,230,72,.35],[.02,.28,.25,750,0,1]],
 'cuffed': [[0,.34,.44,330,95,.66],[.06,.07,.28,2100,430,.9],[.13,.08,.15,1800,290,.75]],
 'train-close': [[0,.62,.27,800,0,1],[.16,.4,.15,560,110,1.2],[.57,.17,.36,380,83,.65]],
 'train-open': [[0,.08,.2,1600,330,.8],[.05,.6,.26,620,120,.6],[.55,.1,.17,1400,0,1]],
 'train-bell': [[0,.38,.18,2600,820,1],[.18,.37,.15,2800,1080,1]],
 'drip': [[0,.13,.13,1450,790,.55],[.1,.27,.07,700,220,.9]],
 'water-entry': [[0,.23,.42,900,0,1],[.08,.39,.26,1700,0,1],[.25,.3,.12,3300,0,1]]
};
export const cueNames=Object.freeze(Object.keys(CUES));
const sampleCache=new Map(),voices=new Set(),cueCounts=Object.create(null),lastCue=new Map();
let maximumVoices=20, loopVoices=new Map(),ambientClock=0, birdsIn=5,dripsIn=2;
export function cueSamples(name,variant=0,sr=24000){
  const layers=CUES[name];if(!layers)throw new RangeError('Unknown sound cue: '+name);
  const length=Math.ceil((Math.max(...layers.map(l=>l[0]+l[1]))+.012)*sr),out=new Float32Array(length);
  let seed=2166136261;for(const ch of name+':'+variant)seed=Math.imul(seed^ch.charCodeAt(0),16777619);
  const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return ((seed>>>0)/4294967296)*2-1;};
  for(const [start,dur,gain,hz,tone,sweep] of layers){
    const startN=Math.round(start*sr),n=Math.floor(dur*sr);let lo=0,slow=0,phase=0;
    const alpha=1-Math.exp(-2*Math.PI*Math.min(hz,sr*.4)/sr), slowAlpha=1-Math.exp(-2*Math.PI*Math.max(35,hz*.16)/sr);
    const vary=.94+variant*.06;
    for(let i=0;i<n&&startN+i<length;i++){
      const u=i/Math.max(1,n-1),r=rnd();lo+=alpha*(r-lo);slow+=slowAlpha*(lo-slow);
      const env=Math.min(1,i/(sr*.003))*Math.exp(-5*u)*Math.min(1,(n-i-1)/(sr*.006));
      const f=tone*vary*(1+(sweep-1)*u);phase+=2*Math.PI*f/sr;
      const resonance=tone?Math.sin(phase)*.65+Math.sin(phase*2.13)*.14+Math.sin(phase*3.08)*.07:0;
      out[i+startN]+=gain*env*(tone ? .55*(lo-slow)+resonance:1.75*(lo-slow));
    }
  }
  for(let i=0;i<length;i++)out[i]=Math.tanh(out[i]);
  return out;
}
function cueBuffer(a,name,variant){
  const key=name+':'+variant;if(sampleCache.has(key))return sampleCache.get(key);
  const d=cueSamples(name,variant),b=a.createBuffer(1,d.length,24000);b.getChannelData(0).set(d);sampleCache.set(key,b);return b;
}
export function soundCue(name,{gain=1,rel=null,bus='world',cooldown=.035}={}){
  const a=audio();if(!a||a.state!=='running'||!CUES[name])return false;
  const t=a.currentTime;if((lastCue.get(name)??-Infinity)+cooldown>t||voices.size>=maximumVoices)return false;
  const d=rel?Math.hypot(rel.x,rel.y):0;if(d>85)return false;
  const attenuation=rel?1/(1+(d/9)**2):1,level=clamp(gain,0,1.5)*attenuation;
  if(level<.008)return false;
  lastCue.set(name,t);const variant=(cueCounts[name]||0)%3;cueCounts[name]=(cueCounts[name]||0)+1;
  const src=a.createBufferSource(),g=a.createGain();
  src.buffer=cueBuffer(a,name,variant);src.playbackRate.value=.96+variant*.035;g.gain.value=level;src.connect(g);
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
  src.buffer=noiseBuf;src.loop=true;f.type=type;f.frequency.value=frequency;f.Q.value=.7;g.gain.value=0;
  src.connect(f).connect(g).connect(ambientBus);src.start(0,Math.random()*.7);
  const v={src,f,g};loopVoices.set(name,v);return v;
}
export function sceneAudio(dt,{active=true,rain=0,wind=.4,traffic=0,indoor=false,night=false,water=false,train=0,sewer=false}={}){
  const a=audio();if(!a||a.state!=='running')return;
  ambientClock+=Math.min(.25,Math.max(0,dt));if(ambientClock<.15)return;
  const elapsed=ambientClock;ambientClock=0;
  const apply=(name,f,volume,type)=>{const existing=loopVoices.get(name);if(volume<=.002&&!existing)return;const v=loopVoice(name,f,type);if(!v)return;v.f.frequency.setTargetAtTime(f,a.currentTime,.22);v.g.gain.setTargetAtTime(volume,a.currentTime,.22);};
  const exterior=active&&!indoor&&!sewer&&!train;
  apply('wind',550+360*clamp(wind),exterior ? .055*clamp(wind):0,'lowpass');
  apply('rain',indoor?680:3200,active&&!sewer ? .09*clamp(rain)*(indoor ? .25:1):0);
  apply('city',240+160*clamp(traffic),exterior ? .09*clamp(traffic):0,'lowpass');
  apply('underground',train?380:680,active?(train ? .11*clamp(train):sewer ? .055:0):0,'lowpass');
  birdsIn-=elapsed;if(!exterior||rain>.5||water||night)birdsIn=Math.max(birdsIn,2);
  if(exterior&&!water&&!night&&rain<.5&&birdsIn<=0){soundCue('bird',{bus:'ambience',gain:.4,rel:{x:(Math.random()-.5)*25,y:15}});birdsIn=7+Math.random()*14;}
  if(sewer&&active){dripsIn-=elapsed;if(dripsIn<=0){soundCue('drip',{bus:'ambience',gain:.7});dripsIn=2+Math.random()*5;}}else dripsIn=2;
}
export function audioDiagnostics(){return {state:ctx?.state||'locked',unlocked,worldQuiet,lowpass:failureFilter,settings:{...settings},activeVoices:voices.size,maxVoices:maximumVoices,bufferCount:sampleCache.size,loopCount:loopVoices.size,cues:{...cueCounts}};}
