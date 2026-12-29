// Foam Dart Pistol presentation timing (pistol3d.js PistolState) and the trigger rules against the real Arsenal.
import assert from 'node:assert/strict';
import {PistolState, buildFirearm, buildPistol, weaponIcon, pullTrigger, recoil, slideTravel, TIMING} from '../pistol3d.js';
import {Arsenal, WEAPONS} from '../gameplay.js';

const run = (st, secs, input, dt = 1 / 60) => { let out, ev = []; for (let t = 0; t < secs - 1e-9; t += dt) { out = st.step(dt, input); ev.push(...out.events); } return {out, ev}; };
const base = {equipped: true, away: false, busy: false, aim: false, reload: null};

for (const dt of [1 / 60, 1 / 20, 1 / 12]) { // normal and reduced frame rates
  const st = new PistolState();
  let r = run(st, .05, base, dt); assert.equal(r.out.mode, 'draw'); assert.equal(r.out.inHand, false, 'hand reaches the holster first');
  r = run(st, TIMING.support + .1, base, dt); assert.equal(r.out.mode, 'ready'); assert.ok(r.ev.includes('draw'), 'draw sound once the grip is taken');
  assert.equal(r.out.draw, 1); assert.equal(r.out.ik, 1); assert.equal(r.out.support, 1); assert.ok(r.out.aim < .05, 'low-ready by default');
  r = run(st, .4, {...base, aim: true}, dt); assert.ok(r.out.aim > .95, 'aims within 0.4 s at ' + Math.round(1 / dt) + ' fps');
  // Accepted shot: kick and flash, shown at least on the next frame even at low frame rates.
  st.shot(); const f = st.step(dt, base); assert.ok(f.flash, 'flash on the shot frame'); assert.ok(f.events.includes('shot'));
  r = run(st, .3, base, dt); assert.equal(r.out.flash, false); assert.ok(r.out.kick < .1, 'kick recovers');
  // Empty click: sound event only, no kick or flash.
  const quiet = new PistolState(); run(quiet, 1, base, dt); quiet.dry(); const d = quiet.step(dt, base);
  assert.ok(d.events.includes('dry')); assert.equal(d.flash, false); assert.equal(d.kick, 0);
  // Reload: aim drops, holster returns the gun.
  r = run(st, .5, {...base, aim: true, reload: .5}, dt); assert.ok(r.out.aim < .2, 'no aiming during a reload'); assert.ok(r.ev.includes('reload'));
  r = run(st, .6, {...base, equipped: false}, dt); assert.equal(r.out.mode, 'stowed'); assert.ok(r.ev.includes('holster')); assert.equal(r.out.inHand, false);
  // Driving or swimming: straight to the holster, drawn again afterwards.
  run(st, 1, base, dt); r = run(st, .1, {...base, away: true}, dt); assert.equal(r.out.mode, 'away'); assert.equal(r.out.ik, 0);
  r = run(st, .1, base, dt); assert.equal(r.out.mode, 'draw');
}
assert.equal(recoil(0), 0); assert.ok(recoil(.022) > .99 && recoil(.25) < .05);
assert.equal(slideTravel(0), 0); assert.ok(slideTravel(.03) > .99 && slideTravel(.1) === 0);

// Trigger pulls: only accepted shots count; reloading is blocked (no click); an empty magazine clicks.
const a = new Arsenal(); a.equip('dart'); a.update(1);
let shots = 0;
for (let i = 0; i < 12; i++) { const p = pullTrigger(a); assert.equal(p.result, 'shot'); shots++; a.update(.2); }
assert.equal(shots, 12); assert.ok(a.reloading > 0, 'last dart starts the reload');
assert.equal(pullTrigger(a).result, 'blocked', 'no click during a reload');
a.update(2); assert.equal(a.ammo.dart, 12);
a.ammo.dart = 0; a.reloading = 0; a.cool = 0; // e.g. weapon swapped mid-reload
assert.equal(pullTrigger(a).result, 'dry'); assert.ok(a.reloading > 0, 'the click starts a reload, as before');
const b = new Arsenal(); b.equip('dart'); assert.equal(pullTrigger(b).result, 'blocked', 'cooldown after equipping');


const baseModel = buildPistol({low:true});
for (const weapon of WEAPONS.filter(w => w.length)) {
  const model = buildFirearm(weapon, baseModel);
  assert.equal(model.flash.position.z, -weapon.length/1000-.01);
  assert.ok(model.mag.children.length && model.slide.children.length);
  let meshes = 0, triangles = 0;
  model.group.traverse(o => {
    if (!o.isMesh) return;
    meshes++;
    const {attributes, index} = o.geometry;
    triangles += (index || attributes.position).count / 3;
    for (const attr of [attributes.position, attributes.normal, attributes.uv]) {
      assert.equal(attr.count, attributes.position.count, weapon.id);
      assert.ok(attr.array.every(Number.isFinite), weapon.id);
    }
    if (index) assert.ok(index.array.every(i => i < attributes.position.count), weapon.id);
  });
  assert.ok(meshes <= 16 && triangles <= 12000, weapon.id + ' mesh budget');
  for (const part of model.mag.children) {
    part.geometry.computeBoundingBox();
    assert.ok(part.geometry.boundingBox.max.y < 0, weapon.id + ' magazine above bore');
  }
  assert.match(weaponIcon(weapon), /polygon/);
}
console.log('pistol ok');
