// Game sound effects, synthesised with Web Audio (no recorded samples, nothing to license).
// One AudioContext for the game, started on the first click or key press (browsers require a gesture).
// - Footsteps: a short noise burst shaped per surface (concrete, asphalt, grass, water, wet variants).
// - Thuds: body hitting the ground / a wall.
// Vehicle sounds (engine, tyres, horn) live in VehicleAudio below; positional sounds use a panner so
// they come from the right direction and fade with distance.
let ctx = null, master = null, noiseBuf = null;
export function audio() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = .8; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
if (globalThis.addEventListener) for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { audio(); if (ctx?.state === 'suspended') ctx.resume(); }, {once: false, passive: true});
export const sfxOut = () => (audio(), master);
export function setSfxVolume(v) { if (audio()) master.gain.value = Math.max(0, Math.min(1.5, v)); }

const SURFACE = { // band-pass centre (Hz), Q, decay (s), level
  concrete: [1900, 1.2, .07, .5], asphalt: [1300, 1.0, .08, .45], grass: [700, .7, .11, .35], water: [900, .6, .22, .55],
  'concrete-wet': [2300, 1.0, .1, .55], 'asphalt-wet': [1800, .9, .11, .5], 'grass-wet': [800, .7, .13, .4], metal: [3200, 4, .12, .5],
};
export class Footsteps {
  constructor() { this.alt = 0; }
  play(surface = 'concrete', strength = .7) {
    const a = audio(); if (!a || a.state !== 'running') return;
    const [f, q, decay, level] = SURFACE[surface] || SURFACE.concrete, t = a.currentTime;
    this.alt ^= 1; // left/right foot differ a little
    const src = a.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = .9 + Math.random() * .2;
    const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (this.alt ? 1 : .88) * (.9 + Math.random() * .2); bp.Q.value = q;
    const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * strength * .5, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + decay * (.8 + strength * .4));
    src.connect(bp).connect(g).connect(master); src.start(t, Math.random() * .5); src.stop(t + decay * 2 + .05);
    if (surface.endsWith('-wet') || surface === 'water') this.splash(strength * (surface === 'water' ? 1 : .4));
  }
  splash(strength) {
    const a = audio(), t = a.currentTime, src = a.createBufferSource(); src.buffer = noiseBuf;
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
    const a = audio(); if (!a) return; this.stop(); this.kind = kind; this.on = true;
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
    if (!this.on || !ctx) return; const t = ctx.currentTime, base = this.kind === 'heavy' ? 32 : this.kind === 'small' ? 58 : 44;
    const f = base + v.rpm * base * 3.2;
    this.o1.frequency.setTargetAtTime(f, t, .05); this.o2.frequency.setTargetAtTime(f * .5 + 1.5, t, .05);
    this.lp.frequency.setTargetAtTime(500 + throttle * 1400 + v.rpm * 600, t, .08);
    this.out.gain.setTargetAtTime(v.engine ? .07 + throttle * .1 + v.rpm * .05 : 0, t, .1);
    const sp = Math.abs(v.vx);
    this.tg.gain.setTargetAtTime(Math.min(.22, Math.max(0, v.slip - .08) * sp * .05), t, .05);
    this.rg.gain.setTargetAtTime(Math.min(.25, sp * .006), t, .2);
  }
  stop() {
    if (!this.on || !ctx) return; this.on = false; const t = ctx.currentTime;
    for (const g of [this.out, this.tg, this.rg]) g.gain.setTargetAtTime(0, t, .15);
    const nodes = [this.o1, this.o2, this.tyre, this.road]; setTimeout(() => nodes.forEach(n => { try { n.stop(); } catch {} }), 900);
  }
  horn(down) {
    const a = audio(); if (!a) return;
    if (down && !this.hornNodes) {
      const g = a.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.18, a.currentTime, .01); g.connect(master);
      const f = this.kind === 'heavy' ? [220, 277] : [415, 494];
      this.hornNodes = {g, os: f.map(fr => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = fr; const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; o.connect(lp).connect(g); o.start(); return o; })};
    } else if (!down && this.hornNodes) { const h = this.hornNodes; this.hornNodes = null; h.g.gain.setTargetAtTime(0, a.currentTime, .02); setTimeout(() => h.os.forEach(o => o.stop()), 200); }
  }
  crank(ok = true) { // ignition: starter whirr then the engine catches
    const a = audio(); if (!a || a.state !== 'running') return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(22, t); o.frequency.linearRampToValueAtTime(30, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.12, t + .05); g.gain.setValueAtTime(.12, t + .45); g.gain.exponentialRampToValueAtTime(.0005, t + (ok ? .6 : 1));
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
    if (!rel) { if (this.on) { this.g.gain.setTargetAtTime(0, a.currentTime, .3); this.on = false; } return; }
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
