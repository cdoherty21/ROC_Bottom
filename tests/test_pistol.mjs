// Foam Dart Pistol presentation timing (pistol3d.js PistolState) and the trigger rules against the real Arsenal.
import assert from 'node:assert/strict';
import {PistolState, PistolPresenter, weaponIcon, pullTrigger, recoil, slideTravel, TIMING} from '../pistol3d.js';
import {Arsenal, WEAPONS} from '../gameplay.js';

import * as THREE from '../vendor/three.module.min.js';
import {WeaponAssets, weaponMount, installWeapon} from '../weapon_models.js';
import {WEAPON_MODELS} from '../weapon_config.js';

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

for (const weapon of WEAPONS.filter(w=>w.length)) {
  assert.ok(WEAPON_MODELS[weapon.id]);
  assert.match(weaponIcon(weapon), /polygon/);
  assert.doesNotMatch(weaponIcon(weapon), /NaN|undefined/);
}
const loads = [];
let complete;
const waiting = new Promise(resolve => { complete = resolve; });
const assets = new WeaponAssets(async () => new Set(['pistol.glb','pistol.fbx','rifle.fbx']), async file => {
  loads.push(file);
  if (file==='pistol.glb') await waiting;
  const mesh = new THREE.Mesh();
  mesh.name = file;
  const part = new THREE.Mesh(new THREE.BoxGeometry(.03,.08,.04));
  part.name = file==='rifle.fbx' ? 'Magazine' : 'Slide';
  part.position.set(0,-.03,-.12);
  mesh.add(part);
  return mesh;
});
const scene = new THREE.Scene();
const presenter = new PistolPresenter({parent:scene,assets});
const rig = {model:new THREE.Group()};
const hand = new THREE.Group();
hand.name = 'RightHand';
rig.model.add(hand);
const equip = id => {
  presenter.select({id});
  presenter.update(.01,{...base,rig});
  presenter.update(.7,{...base,rig});
  return presenter.model;
};
const pistol = equip('g17');
assert.equal(pistol.ready,false);
assert.equal(pistol.group.getObjectByName('MissingWeapon'),undefined);
const rifle = equip('m4');
complete();
await presenter.ready;
assert.equal(presenter.model,rifle);
assert.equal(rifle.group.parent,hand);
assert.equal(pistol.group.parent,null);
assert.ok(rifle.group.getObjectByName('rifle.fbx'));
assert.ok(rifle.magRest.length()>.01);
presenter.update(.01,{...base,rig,reload:.18});
assert.ok(rifle.mag.position.y < rifle.magRest.y);
presenter.update(.01,{...base,rig,reload:.4});
assert.equal(rifle.mag.visible,false);
presenter.update(.01,{...base,rig,reload:.75});
assert.equal(rifle.mag.visible,true);
assert.deepEqual(rifle.mag.position,rifle.magRest);
assert.ok(equip('m590').group.getObjectByName('MissingWeapon'));
assert.equal(equip('g17'),pistol);
assert.ok(pistol.group.getObjectByName('pistol.glb'));
presenter.state.shot();
presenter.update(.01,{...base,rig});
presenter.update(.03,{...base,rig});
assert.ok(pistol.slide.position.z>.02);
presenter.update(.1,{...base,rig});
assert.equal(pistol.slide.position.z,0);
assert.equal(pistol.flash.parent,pistol.muzzlePoint);
assert.deepEqual(loads.sort(),['pistol.glb','rifle.fbx']);
assert.equal(assets.get('pistol'),assets.get('pistol'));
const socket = new THREE.Group();
socket.name='WeaponSocket';
hand.add(socket);
presenter.attach(rig);
assert.equal(equip('m4').group.parent,socket);

const config = {...WEAPON_MODELS.ak,positionOffset:[.02,.03,.04],rotationOffset:[90,0,0],scale:2};
const startup = {armR:{hand:new THREE.Group()}};
presenter.update(.1,{...base,rig:startup});
assert.equal(presenter.model.group.parent.parent,startup.armR.hand);
const upgraded = {model:new THREE.Group(),root:new THREE.Group(),skinned:true};
const wrist = new THREE.Bone();
wrist.name='hand_r';
upgraded.root.add(upgraded.model);
upgraded.model.scale.setScalar(.01);
upgraded.model.add(wrist);
presenter.update(.1,{...base,rig:upgraded});
assert.equal(presenter.model.group.parent.parent,wrist);
assert.ok(Math.abs(presenter.model.group.getWorldScale(new THREE.Vector3()).x-1)<.001);

const adjusted = weaponMount(WEAPONS.find(w=>w.id==='ak'),new THREE.Group(),config);
const asset = new THREE.Group(), magazine=new THREE.Mesh();
magazine.name='Magazine';
asset.add(magazine);
installWeapon(adjusted,asset);
assert.equal(magazine.parent,adjusted.mag);
assert.equal(asset.parent.rotation.x,Math.PI/2);
assert.equal(asset.parent.scale.x,2);
assert.deepEqual(adjusted.aim.toArray(),adjusted.aimPoint.getWorldPosition(new THREE.Vector3()).toArray());
assert.equal(adjusted.muzzlePoint.getWorldPosition(new THREE.Vector3()).z,.04+config.muzzlePoint[2]);
console.log('Weapon timing, socket selection, markers, cache, late loads and fallback passed');

// The bundled decorative assets are the reviewed CC0 binaries, not external URLs.
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const verified = {
  scout:['scout','5a5928dff7e7c9688dd6670cf5e2e729f4703b3972e715cef6c9e1b56c2bd762'],
  revolver:['revolver','d4f1e62ed05575719b526866d8f59e4c6e509cec13b764ebbcedbd8c93f0c9cd'],
  aks:['aks','19ce7d3e3f76845b4632fe32e4fe14ea4b68ec55883da07d6dcfcab3a8240ac1'],
  compact:['compact','a865d57b42e71dbd9342aa8d8295126c8f9e41504e40b517255789ead394a591'],
  '1911':['1911','8675b0f82031aafec7688c50eee63c174a357e38899031b130f45d9e675e569a'],
  'r870':['r870','378ab7a0a84d19c1b008339fe0d9dfdc640bd2c256fd0e16ffb47238d49b39a1'],
  'famas':['famas','b3c466da8084f4a4bfe1bcdc08b85d16a91dfcc8909dcc48d24002390ba5e64e'],
  'eagle':['eagle','152733070079053ca1c9c5cfaad203c1d9a2471a3c3b9f700cdcf07b6a7d91d4'],
  'm24':['m24','578d3bc61c42d156aa41adf222c11ea2e227e5f3be4b1f4428721008282cd030'],
  'ak':['ak','17c5eb38e1174c54c1e406b8687d92c1c5fc7d955ef7910d4fc4ca1831533ca9'],
  'm82':['m82','82a73606eba6d4aceee5e35f5e89772a8d04e8ae170630db5bac407e5d0789fc'],
  'uzi':['uzi','bfc00d8b83e17becca471edbc523bac4d17e0dcf9f60beda979fdeab0c473318'],
  'mp5':['mp5','7bca92103a146500d42288770bfc57079086f42e396e915785e0705ac176ab1a'],
  g17:['pistol','550f6bb8e061de3ea390604002691a4ef4360d767d40b530da8e27f367a4e906'],
  m4:['rifle','5b6e8655952ad484f8cbab700b7f6f20ed3da4abcaa7c4ae0eda562857d894c2'],
  m590:['shotgun','9caec58e4f6e057cafcdfca12a6c3545c960d6a2f49b09692ec9835d0b7b158b'],
};
for (const [id,[file,sha]] of Object.entries(verified)) {
  const bytes = readFileSync(new URL('../models/weapons/'+file+'.glb',import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
  assert.equal(bytes.readUInt32LE(0),0x46546c67,'GLB magic');
  assert.equal(bytes.readUInt32LE(4),2,'GLB version');
  assert.equal(bytes.readUInt32LE(8),bytes.length,'GLB byte length');
  const json = JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.ok(json.meshes.length && json.images.length);
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) {
    for (const attr of ['NORMAL','TEXCOORD_0','COLOR_0']) {
      assert.ok(Number.isInteger(primitive.attributes[attr]), file+' missing '+attr);
    }
  }
  assert.ok(json.buffers.every(b=>!b.uri) && (json.images||[]).every(i=>!i.uri),'fully embedded binary assets');
  const joint = ['ak','aks','rifle','mp5','uzi'].includes(file) ? 'Magazine'
    : ['1911','eagle','pistol'].includes(file) ? 'Slide' : null;
  if (joint) assert.ok(json.nodes.some(n=>n.name===joint && Number.isInteger(n.mesh)),file+' '+joint);
  const config = WEAPON_MODELS[id];
  assert.equal(config.file,file);
  assert.ok(config.scale>0 && config.scale<1);
  const forward = new THREE.Vector3(1,0,0).applyEuler(new THREE.Euler(...config.rotationOffset.map(THREE.MathUtils.degToRad)));
  assert.ok(forward.distanceTo(new THREE.Vector3(0,0,-1)) <1e-5,'model forward aligns with the existing visual socket');
  const mounted=weaponMount(WEAPONS.find(w=>w.id===id),new THREE.Group(),config);
  assert.equal(mounted.flash.parent,mounted.muzzlePoint);
  assert.ok(mounted.muzzlePoint.position.z<0);
}
console.log('Verified bundled CC0 model hashes, embedded resources, configuration, and visual socket orientation');
