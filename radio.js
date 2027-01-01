// ROC Bottom radio: four fictional stations. Music is generated live with Web Audio (original, procedural:
// no recordings), the DJs talk with the browser's speech voices, and every station runs parody ads and
// Rochester jokes between songs. V turns it on/off; , and . change station.
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);

export const STATIONS = [
  {id: 'falls', name: 'WFLS 101.7 The Falls', style: 'rock', bpm: 132, voice: {pitch: .9, rate: 1.05},
    songs: ['Pothole Heart — The Inner Loopers', 'Lake Effect (On My Feelings) — Snowbelt', 'Thruway Exit 45 — Cold Plate', 'Main & Clinton at 2 AM — The Night Shift', 'Hundred Inches — Plow Kings'],
    dj: ['That was loud, and so is the guy plowing your street at 4 AM.', 'You are listening to The Falls. Like the actual falls, we are mostly noise and mist.', 'Traffic: the Inner Loop is still filled in. Please stop driving into it.', 'Coming up: more guitars than a Park Avenue yard sale.', 'This one goes out to Connor, who we are told is downtown right now with a cat. Not on a leash. The cat is in charge.']},
  {id: 'lounge', name: 'Lake Effect Lounge 88.3', style: 'lofi', bpm: 78, voice: {pitch: .8, rate: .9},
    songs: ['Gloom Study No. 4 — Overcast', 'Slow Snow on East Ave — The Quiet Plows', 'Cobbs Hill at Dusk — Reservoir Dogs (not those ones)', 'Warm Plate, Cold Hands — Kodachrome Kid'],
    dj: ['Lake Effect Lounge. Sixty-one days without sun, and counting. Breathe in. Breathe out. Scrape your windshield.', 'Here is something smooth, like the one stretch of road the city repaved.', 'The forecast: gray, then a different gray, then a surprise gray.']},
  {id: 'funk', name: 'Flower City Funk 94.1', style: 'funk', bpm: 104, voice: {pitch: 1.15, rate: 1.08},
    songs: ['Lilac Festival Slide — The Bloomers', 'Get Down on the Genesee — Aqueduct Allstars', 'White Hot (Not Red Hot) — Mustard Brothers', 'Seabreeze Shuffle — Coaster Crew'],
    dj: ['Flower City Funk! The only thing in this town smoother than the funk is the ice on your driveway.', 'Shout out to everybody who parallel parked on Park Ave on the first try. Both of you.', 'If you can hear this, you are funky. If you cannot, check your radio. Or your soul.', 'Connor, if you are listening: the white-hot guy says you still owe him for the onions.']},
  {id: 'talk', name: 'ROC Talk 1180 AM', style: 'talk', bpm: 0, voice: {pitch: .95, rate: 1},
    songs: [],
    dj: ['Welcome back to ROC Talk. Today\'s topic: is it a plate if there is no meat sauce? Phones are lit.',
      'Caller from Greece says the best plate is the one you eat at two in the morning and never speak of again. Strong take.',
      'Caller from Irondequoit wants to know why we call it a subway if it has no trains. Sir, we call it history.',
      'Breaking: a pigeon was seen jaywalking on East Main. Police say they are, quote, too tired for this.',
      'Our weather guy is here. He says snow. He always says snow. He has said snow since 1987.',
      'Hot take hour: white hots are better than red hots. Callers, you have thirty seconds. Go.',
      'Reminder: the Lilac Festival is not a place to propose. Unless you are sure. Be sure.',
      'Caller says Ringo the cat stole his sandwich. Sir, Ringo has an alibi. Ringo has many alibis.', 'Next caller, Connor from downtown. Connor, you are on the air. Connor? Line\'s dead. The cat hung up.']},
];
const ADS = ['This hour is brought to you by Lake-Effect Insurance. We cover you. The snow covers everything else.',
  'Pothole Pals Body Shop. See you every spring! And every summer. And, let us be honest, fall.',
  'Snow Day Futures. Invest in tomorrow\'s cancellations. Past snow is no guarantee of future snow.',
  'River Swim Club. Members: zero. Regrets: also zero.',
  'Late Night Plate Shack. Open till four. Judgement-free since forever.'];

export class Radio {
  constructor() { this.on = false; this.station = 0; this.volume = .6; this.cinematicMuted=false; this.ctx = null; this.timer = 0; this.nextTalk = 20; this.bar = 0; this.listeners = []; this.now = ''; }
  get current() { return STATIONS[this.station]; }
  ensure() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.cinematicMuted?0:this.volume * .35;
    // A little room: a short delay feedback for a "broadcast" feel.
    const delay = this.ctx.createDelay(), fb = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
    delay.delayTime.value = .18; fb.gain.value = .18; lp.type = 'lowpass'; lp.frequency.value = 6500;
    this.master.connect(lp); lp.connect(this.ctx.destination); lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(this.ctx.destination);
    return true;
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = this.cinematicMuted?0:v * .35; }
  setCinematicMuted(muted) {
    if (this.cinematicMuted===muted) return;
    this.cinematicMuted=muted;this.setVolume(this.volume);
    if (muted) { if(this.on) globalThis.speechSynthesis?.cancel(); }
    else if(this.ctx&&this.song) { const barLen=240/this.current.bpm;this.t0=this.ctx.currentTime+.1-this.bar*barLen; }
  }
  toggle(force) { this.on = force ?? !this.on; if (this.on && this.ensure()) { this.ctx.resume?.(); this.newSong(); } else { speechSynthesis?.cancel(); } this.emit(); return this.on; }
  tune(step) { this.station = (this.station + step + STATIONS.length) % STATIONS.length; speechSynthesis?.cancel(); this.newSong(); this.nextTalk = 2; this.emit(); }
  emit() { for (const f of this.listeners) f(this); }
  newSong() {
    const st = this.current; this.bar = 0; this.t0 = this.ctx ? this.ctx.currentTime + .1 : 0;
    const roots = [40, 43, 45, 38, 41], minor = Math.random() < .5;
    this.song = {title: st.songs.length ? rnd(st.songs) : 'ROC Talk', root: rnd(roots), prog: rnd([[0, 5, 3, 4], [0, 3, 5, 4], [0, 7, 5, 0], [0, 5, 7, 5]]), minor, bars: 24 + Math.floor(Math.random() * 16)};
    this.now = st.style === 'talk' ? st.name : `${st.name} · ${this.song.title}`;
  }
  say(text) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text), v = this.current.voice;
    u.pitch = v.pitch; u.rate = v.rate; u.volume = Math.min(1, this.volume * 1.4);
    const voices = speechSynthesis.getVoices().filter(x => /en/i.test(x.lang)); if (voices.length) u.voice = voices[(this.station * 3) % voices.length];
    speechSynthesis.speak(u);
  }
  // Schedule notes one bar ahead (called every frame while on).
  tick(dt) {
    if (!this.on || !this.ctx || this.cinematicMuted) return;
    const st = this.current;
    if ((this.nextTalk -= dt) <= 0) {
      this.nextTalk = st.style === 'talk' ? 9 + Math.random() * 5 : 50 + Math.random() * 40;
      this.say(Math.random() < .3 ? rnd(ADS) : rnd(st.dj)); if (st.style !== 'talk' && Math.random() < .5) this.newSong();
    }
    if (st.style === 'talk') return;
    const spb = 60 / st.bpm, barLen = spb * 4, ahead = this.ctx.currentTime + .3;
    while (this.t0 + this.bar * barLen < ahead) { this.playBar(this.t0 + this.bar * barLen, spb); if (++this.bar >= this.song.bars) { this.newSong(); this.t0 = this.ctx.currentTime + barLen; } }
  }
  tone(type, freq, start, dur, gain, filter = 0) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(gain, start + .01); g.gain.exponentialRampToValueAtTime(.0005, start + dur);
    let node = o; if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
    node.connect(g); g.connect(this.master); o.start(start); o.stop(start + dur + .05);
  }
  noise(start, dur, gain, hp = 5000) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * dur, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(start);
  }
  playBar(t, spb) {
    const st = this.current, s = this.song, deg = s.prog[this.bar % 4], root = s.root + deg, third = s.minor && deg === 0 ? 3 : 4;
    const chord = [root + 24, root + 24 + third, root + 31];
    for (let beat = 0; beat < 4; beat++) {
      const b = t + beat * spb;
      // drums
      this.tone('sine', 55, b, .25, st.style === 'lofi' ? .5 : .9);                       // kick on every beat (four on the floor)
      if (beat % 2) this.noise(b, .18, st.style === 'lofi' ? .15 : .35, 1500);             // snare
      for (const h of [0, .5]) this.noise(b + h * spb, .05, st.style === 'rock' ? .12 : .07); // hats
      // bass
      const bn = st.style === 'funk' ? root + (beat % 2 ? 12 : 0) : root;
      this.tone(st.style === 'rock' ? 'sawtooth' : 'triangle', NOTE(bn), b, spb * .9, .35, 900);
      if (st.style === 'funk') this.tone('triangle', NOTE(root + 7), b + spb * .5, spb * .3, .25, 900);
    }
    // chords
    if (st.style === 'rock') for (const n of [root + 24, root + 31, root + 36]) for (let k = 0; k < 8; k++) this.tone('sawtooth', NOTE(n), t + k * spb / 2, spb * .45, .045, 2200);
    if (st.style === 'lofi') for (const n of chord.concat(root + 34)) this.tone('sine', NOTE(n), t, spb * 3.8, .07);
    if (st.style === 'funk') for (let k = 0; k < 8; k++) if (Math.random() < .6) for (const n of chord) this.tone('square', NOTE(n + 12), t + k * spb / 2, .08, .03, 3000);
    // melody
    const scale = s.minor ? [0, 3, 5, 7, 10, 12] : [0, 2, 4, 7, 9, 12];
    for (let k = 0; k < 4; k++) if (Math.random() < (st.style === 'lofi' ? .4 : .55)) this.tone(st.style === 'lofi' ? 'sine' : 'square', NOTE(s.root + 36 + rnd(scale)), t + k * spb + (Math.random() < .3 ? spb / 2 : 0), spb * .6, st.style === 'lofi' ? .05 : .035, 2600);
  }
}
