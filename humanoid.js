// Skinned humanoid with real animation clips for Connor and pedestrians.
// Model and clips: "Universal Animation Library" by Quaternius (CC0 1.0), downloaded by ROC Studio
// (world_props.py). Clothing colours are painted per body region from the skin weights, so every
// person shares one model and one set of clips. When the library is not downloaded, the game keeps
// the procedural rig in connor.js.
//
// ClipAnimator blends the clips the way third-person games do (our own blend logic, no clips copied
// from any game): idle / walk / jog / sprint weighted by speed with their cycles kept in phase and
// played at the speed the character actually moves (no foot sliding); jump start, airborne and landing;
// swimming; aiming; a short hit reaction when running into something.
import * as THREE from '/vendor/three.module.min.js';
import {GLTFLoader, SkeletonUtils} from '/vendor/three_addons.js';

let base = null;
const NATIVE = {Walk_Loop: 1.45, Jog_Fwd_Loop: 3.5, Sprint_Loop: 6.2}; // m/s each loop is authored for (estimated)
const MODEL_HEIGHT = 1.83;

export async function loadHumanoid() {
  try {
    const m = await (await fetch('/api/props')).json();
    if (!m.humanoid) return false;
    const gltf = await new GLTFLoader().loadAsync(m.humanoid);
    // In-place locomotion: drop the root's own translation (the game moves the character).
    for (const clip of gltf.animations) clip.tracks = clip.tracks.filter(t => t.name !== 'root.position');
    base = {scene: gltf.scene, clips: Object.fromEntries(gltf.animations.map(c => [c.name, c]))};
    return true;
  } catch (e) { console.warn('Humanoid unavailable, using the procedural rig', e); return false; }
}
export const humanoidReady = () => !!base;

// look: {hoodie, jeans, skin, hair, shoe} colours (hex), height in metres.
export function makeSkinned(look, {height = 1.78, shadows = true} = {}) {
  const model = SkeletonUtils.clone(base.scene);
  const colors = {top: new THREE.Color(look.hoodie), legs: new THREE.Color(look.jeans), skin: new THREE.Color(look.skin),
    hair: new THREE.Color(look.hair), shoe: new THREE.Color(look.shoe)};
  model.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.castShadow = shadows; o.receiveShadow = true; o.frustumCulled = false;
    o.geometry = o.geometry.clone(); paint(o, colors);
    o.material = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .78, metalness: 0});
  });
  model.rotation.y = Math.PI; // glTF faces +z; the game's characters face local -z
  const root = new THREE.Group(); root.add(model); root.scale.setScalar(height / MODEL_HEIGHT);
  const mixer = new THREE.AnimationMixer(model);
  return {root, model, mixer, skinned: true};
}

function paint(mesh, c) {
  const g = mesh.geometry, idx = g.attributes.skinIndex, wt = g.attributes.skinWeight, pos = g.attributes.position;
  const bones = mesh.skeleton.bones.map(b => b.name), n = pos.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let best = 0, bw = -1;
    for (let k = 0; k < 4; k++) { const w = wt.getComponent(i, k); if (w > bw) { bw = w; best = idx.getComponent(i, k); } }
    const name = bones[best] || '', y = pos.getY(i);
    let color = c.top;
    if (/thigh|shin/.test(name) || (/hips/.test(name) && y < .98)) color = c.legs;
    else if (/foot|toe/.test(name)) color = c.shoe;
    else if (/hand|f_|thumb/.test(name)) color = c.skin;
    else if (/head/.test(name)) color = y > 1.7 || (y > 1.62 && pos.getZ(i) < -.02) ? c.hair : c.skin;
    else if (/neck/.test(name)) color = y > 1.5 ? c.skin : c.top;
    col.set([color.r, color.g, color.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

const LOCO = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop'];
export class ClipAnimator {
  constructor(rig, {seed = 0} = {}) {
    this.rig = rig; this.mixer = rig.mixer; this.a = {};
    for (const name of [...LOCO, 'Jump_Loop', 'Swim_Fwd_Loop', 'Swim_Idle_Loop', 'Pistol_Aim_Neutral', 'Driving_Loop', 'Sitting_Idle_Loop']) {
      const clip = base.clips[name]; if (!clip) continue;
      const act = this.mixer.clipAction(clip); act.play(); act.setEffectiveWeight(0); this.a[name] = act;
    }
    this.once = {};
    for (const name of ['Jump_Start', 'Jump_Land', 'Hit_Chest', 'Interact']) {
      const clip = base.clips[name]; if (!clip) continue;
      const act = this.mixer.clipAction(clip); act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; this.once[name] = act;
    }
    this.w = Object.fromEntries(Object.keys(this.a).map(k => [k, k === 'Idle_Loop' ? 1 : 0]));
    this.phase = (seed * .37) % 1; this.air = 0; this.wasGrounded = true; this.minVz = 0; this.shot = null; this.shotT = 0; this.wasBlocked = false;
    this.a.Idle_Loop?.setEffectiveWeight(1);
  }
  play(name, dur) { const act = this.once[name]; if (!act) return; act.reset().play(); this.shot = act; this.shotT = dur ?? act.getClip().duration; }
  update(dt, o) {
    const speed = Math.max(0, o.speed || 0), target = Object.fromEntries(Object.keys(this.a).map(k => [k, 0]));
    // Air: jump start on take-off, loop while airborne, landing absorb scaled by the fall speed.
    if (!o.grounded && !o.swimming) { this.air += dt; this.minVz = Math.min(this.minVz, o.vz || 0); if (this.wasGrounded && (o.vz || 0) > 1.5) this.play('Jump_Start', .35); }
    else { if (!this.wasGrounded && this.air > .25 && this.minVz < -3) this.play('Jump_Land', Math.min(.7, .25 + -this.minVz * .05)); this.air = 0; this.minVz = 0; }
    this.wasGrounded = o.grounded || o.swimming;
    if (o.blocked && !this.wasBlocked && speed > 3) this.play('Hit_Chest', .45);
    this.wasBlocked = !!o.blocked;
    let lead = null, rate = 1;
    if (o.swimming) target[speed > .3 ? 'Swim_Fwd_Loop' : 'Swim_Idle_Loop'] = 1;
    else if (o.driving) target.Driving_Loop = 1;
    else if (o.sitting) target.Sitting_Idle_Loop = 1;
    else if (this.air > .12) target.Jump_Loop = 1;
    else if (o.aiming && speed < 1.2) target.Pistol_Aim_Neutral = 1;
    else {
      // Speed bands blend into each other; the heaviest loop leads and the others follow its phase.
      const bands = [['Idle_Loop', 0], ['Walk_Loop', NATIVE.Walk_Loop], ['Jog_Fwd_Loop', NATIVE.Jog_Fwd_Loop], ['Sprint_Loop', NATIVE.Sprint_Loop]];
      if (speed <= .15) target.Idle_Loop = 1;
      else {
        let i = 1; while (i < bands.length - 1 && speed > bands[i][1]) i++;
        const [loN, lo] = bands[i - 1], [hiN, hi] = bands[i], t = Math.min(1, Math.max(0, (speed - lo) / (hi - lo)));
        target[loN] = 1 - t; target[hiN] = t;
        lead = t >= .5 ? hiN : loN === 'Idle_Loop' ? hiN : loN;
        rate = Math.min(1.7, Math.max(.55, speed / NATIVE[lead]));
      }
    }
    const k = 1 - Math.exp(-dt * 10);
    for (const name of Object.keys(this.a)) this.w[name] += (target[name] - this.w[name]) * k;
    // Locomotion cycles share one phase so feet stay in step while blending; playback speed follows real speed.
    if (lead) {
      this.phase = (this.phase + dt * rate / this.a[lead].getClip().duration) % 1;
      for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) { this.a[n].time = this.phase * this.a[n].getClip().duration; this.a[n].timeScale = 0; }
    } else for (const n of ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop']) if (this.a[n]) this.a[n].timeScale = 0;
    // One-shots override the base layers while they run, fading in and out.
    let shotW = 0;
    if (this.shot) { this.shotT -= dt; const d = this.shot.getClip().duration; shotW = Math.min(1, Math.max(0, this.shotT / .15), (d - this.shotT + .001) / .08); if (this.shotT <= 0) { this.shot.stop(); this.shot = null; shotW = 0; } else this.shot.setEffectiveWeight(shotW); }
    for (const name of Object.keys(this.a)) this.a[name].setEffectiveWeight(this.w[name] * (1 - shotW));
    this.mixer.update(dt);
  }
}
