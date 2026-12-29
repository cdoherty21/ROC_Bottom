// Foam Dart Pistol: an original, lightweight compact-pistol model and its presentation on the hero.
// Gameplay is unchanged (gameplay.js Arsenal decides every shot); this module only shows it:
// - buildPistol(): slide, frame with trigger guard and stippled grip, sights, trigger, removable magazine,
//   orange safety tip (it is a foam dart blaster), muzzle flash cards and a puff. About 2k triangles.
// - PistolState: pure timing (draw, low-ready, aim, kick, reload, holster); tested in node.
// - PistolPresenter: places the gun in the right hand with two-bone arm IK, solves the left arm to the
//   support grip, curls the fingers from the CC0 Quaternius pistol clips, and layers this over whatever
//   the legs are doing (stand, walk, turn, crouch). The gun is always placed from the final right-hand
//   bone, so it can never float away from the hand.
// Hand offsets were measured from UAL1.glb Pistol_Aim_Neutral (CC0) in the body frame (x right, y up,
// -z forward, metres before the body scale).
import * as THREE from './vendor/three.module.min.js';

export const TIMING = {reach: .2, draw: .5, support: .58, holster: .45, stow: .25, aimHold: 1.4, flash: .05};
const Q_R = [-.638, .025, -.007, .77], Q_L = [.65, .389, -.156, -.634];
const WRIST_TO_LEFT = [-.088, -.062, .012];             // left wrist from right wrist, gun frame
export const MODEL_FROM_WRIST = [-.025, .083, -.07];   // slide rear (model origin) from the right wrist, gun frame
const SHOULDER_TO_WRIST = [.158, -.007, -.432];        // shoulder midpoint to right wrist in the clip
const HOLSTER = [.205, .99, .045], POUCH = [-.1, .97, -.1]; // body frame: gun on the right hip, spare magazine at the left front of the belt

// ---------------------------------------------------------------------------
// Pure timing and weights. step(dt, input) with input {equipped, away, busy, aim, reload (0..1 or null)}.
export class PistolState {
  constructor() { this.mode = 'stowed'; this.t = 0; this.aimW = 0; this.shotAge = Infinity; this.shotFrame = false; this.ik = 0; this.support = 0; this.events = []; this.wasReload = null; this.held = false; }
  shot() { if (this.mode === 'stowed' || this.mode === 'holster') { this.mode = 'ready'; this.t = 0; } else if (this.mode === 'draw') this.mode = 'ready'; this.shotAge = 0; this.shotFrame = true; this.events.push('shot'); }
  dry() { this.events.push('dry'); } // empty click: sound only, no kick or flash
  step(dt, i) {
    const ev = this.events; this.t += dt; this.shotAge += this.shotFrame ? 0 : dt;
    const wantOut = i.equipped && !i.away;
    if (i.away) { this.mode = i.equipped ? 'away' : 'stowed'; this.ik = 0; this.support = 0; this.aimW = 0; }
    else if (this.mode === 'away' || this.mode === 'stowed') { if (wantOut) { this.mode = 'draw'; this.t = 0; } }
    else if (!wantOut && (this.mode === 'ready' || this.mode === 'draw')) { this.mode = 'holster'; this.t = 0; }
    else if (wantOut && this.mode === 'holster') { this.mode = 'draw'; this.t = TIMING.reach; }
    let draw = 1, inHand = true; // draw: 0 = gun at the holster, 1 = at the ready position
    if (this.mode === 'draw') {
      if (this.t < TIMING.reach) { inHand = false; draw = 0; } else { draw = smooth((this.t - TIMING.reach) / (TIMING.draw - TIMING.reach)); }
      this.ik = smooth(Math.min(1, this.t / TIMING.reach)); this.support = smooth((this.t - TIMING.draw * .7) / (TIMING.support - TIMING.draw * .7));
      if (this.t >= TIMING.support) this.mode = 'ready';
    } else if (this.mode === 'holster') {
      draw = 1 - smooth(this.t / TIMING.stow); inHand = this.t < TIMING.stow;
      this.support = 1 - smooth(this.t / (TIMING.stow * .5)); this.ik = 1 - smooth((this.t - TIMING.stow) / (TIMING.holster - TIMING.stow));
      if (this.t >= TIMING.holster) this.mode = 'stowed';
    } else if (this.mode === 'ready') { this.ik = 1; this.support = 1; }
    else { draw = 0; inHand = false; }
    if (inHand !== this.held && (this.mode === 'draw' || this.mode === 'holster')) ev.push(inHand ? 'draw' : 'holster');
    this.held = inHand;
    // Busy (climb, vault, knockdown): arms follow the body clip, the gun stays in the hand.
    const ikW = i.busy ? 0 : this.ik, reload = this.mode === 'ready' && i.reload != null ? i.reload : null;
    if (reload != null && this.wasReload == null) ev.push('reload');
    this.wasReload = reload;
    const aimT = this.mode === 'ready' && !i.busy && reload == null && (i.aim || this.shotAge < TIMING.aimHold) ? 1 : 0;
    this.aimW += (aimT - this.aimW) * (1 - Math.exp(-dt * (aimT > this.aimW ? (this.shotAge < .05 ? 40 : 16) : 8)));
    const kick = this.shotAge < 1 ? recoil(this.shotAge) : 0, flash = this.shotFrame || this.shotAge < TIMING.flash;
    this.shotFrame = false; this.events = [];
    return {mode: this.mode, draw, inHand, ik: ikW, support: i.busy ? 0 : this.support, aim: this.aimW, reload, kick, flash, slide: slideTravel(this.shotAge), events: ev};
  }
}
export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function recoil(t) { return t < .022 ? t / .022 : Math.exp(-(t - .022) * 16); } // 0..1: rises in 22 ms, settles in about 0.2 s
export function slideTravel(t) { return t < .03 ? t / .03 : t < .085 ? 1 - (t - .03) / .055 : 0; }
// Which way a trigger pull goes, without changing Arsenal: 'shot' (accepted), 'dry' (empty, not reloading) or 'blocked'.
export function pullTrigger(arsenal) {
  const w = arsenal.weapon, empty = !!w?.mag && !arsenal.reloading && arsenal.cool <= 0 && arsenal.ammo[w.id] <= 0;
  const fired = arsenal.fire(); return {fired, result: fired ? 'shot' : empty ? 'dry' : 'blocked'};
}

// ---------------------------------------------------------------------------
// Model. Model space: x right, y up, -z forward along the bore; origin at the slide rear on the bore axis.
function canvasTex(w, h, draw) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null; if (!c) return null;
  c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Frame texture laid on the side profile: polymer, stippled grip panel, a moulded border and thumb rest.
const U0 = -.05, US = .26, V0 = -.15, VS = .16, px = (u, W) => (u - U0) / US * W, py = (v, H) => (1 - (v - V0) / VS) * H;
function frameTexture() {
  return canvasTex(256, 160, (g, W, H) => {
    g.fillStyle = '#5a5d60'; g.fillRect(0, 0, W, H);
    const grip = [[.031, -.066], [.011, -.118], [-.03, -.118], [-.012, -.062], [-.008, -.05], [.024, -.05]];
    g.beginPath(); grip.forEach(([u, v], k) => g[k ? 'lineTo' : 'moveTo'](px(u, W), py(v, H))); g.closePath();
    g.fillStyle = '#4c4f52'; g.fill(); g.save(); g.clip();
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 2600; k++) { g.fillStyle = rnd() < .5 ? '#2e3133' : '#6e7276'; g.fillRect(rnd() * W, rnd() * H, 1.2, 1.2); }
    g.restore(); g.strokeStyle = '#3a3d40'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#4a4d50'; g.fillRect(px(.06, W), py(-.014, H), px(.15, W) - px(.06, W), 3); // accessory rail line
    g.font = 'bold 7px sans-serif'; g.fillStyle = '#6d7175'; g.fillText('ROC DART 12', px(.058, W), py(-.019, H));
  });
}
function slideTexture() { // side serrations at the rear and front, read through the slide's side-wall UVs
  return canvasTex(256, 32, (g, W, H) => {
    g.fillStyle = '#8a8d91'; g.fillRect(0, 0, W, H);
    for (const [a, b] of [[.02, .2], [.82, .93]]) for (let x = a * W; x < b * W; x += 5) { g.fillStyle = '#3c3e41'; g.fillRect(x, H * .2, 2, H * .62); }
    g.fillStyle = '#505357'; g.fillRect(.45 * W, H * .25, .17 * W, H * .5); // ejection port shadow line
  });
}
function radialTex(stops) {
  return canvasTex(64, 64, (g, W, H) => { const r = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, W, H); });
}
function basis(geo) { geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1)); return geo; } // shape (u fwd, v up, w across) -> model
export function buildPistol({low = false} = {}) {
  const group = new THREE.Group(); group.name = 'Foam Dart Pistol (original model)';
  const segs = low ? 1 : 2, curve = low ? 3 : 6;
  const steel = new THREE.MeshStandardMaterial({color: 0x34373b, roughness: .36, metalness: .82});
  const frameMap = frameTexture();
  const polymer = new THREE.MeshStandardMaterial({color: 0x3a3c3f, roughness: .82, metalness: 0, map: frameMap, bumpMap: frameMap, bumpScale: 2});
  if (frameMap) { frameMap.repeat.set(1 / US, 1 / VS); frameMap.offset.set(-U0 / US, -V0 / VS); frameMap.wrapS = frameMap.wrapT = THREE.ClampToEdgeWrapping; }
  const slideMap = slideTexture();
  const slideMat = new THREE.MeshStandardMaterial({color: 0x3a3d41, roughness: .34, metalness: .85, map: slideMap});
  const dark = new THREE.MeshStandardMaterial({color: 0x0d0e10, roughness: .55, metalness: .4});
  const orange = new THREE.MeshStandardMaterial({color: 0xff6a13, roughness: .55});
  const dot = new THREE.MeshBasicMaterial({color: 0xf4f1e6});
  const mesh = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !low; parent.add(m); return m; };
  // Frame: side profile with the trigger guard opening, extruded across 26 mm.
  const s = new THREE.Shape();
  s.moveTo(-.026, -.013); s.lineTo(.168, -.013); s.lineTo(.168, -.026); s.lineTo(.108, -.027);
  s.quadraticCurveTo(.104, -.058, .086, -.059); s.lineTo(.05, -.059); s.quadraticCurveTo(.038, -.058, .037, -.064);
  s.lineTo(.031, -.075); s.lineTo(.034, -.083); s.lineTo(.027, -.093); s.lineTo(.029, -.1); s.lineTo(.013, -.124); // finger grooves on the front strap
  s.lineTo(-.034, -.124); s.lineTo(-.014, -.062); s.quadraticCurveTo(-.017, -.032, -.03, -.022); s.quadraticCurveTo(-.034, -.016, -.026, -.013);
  const hole = new THREE.Path(); hole.moveTo(.095, -.031); hole.quadraticCurveTo(.094, -.052, .083, -.053); hole.lineTo(.053, -.053); hole.quadraticCurveTo(.046, -.05, .046, -.043); hole.lineTo(.047, -.031); hole.closePath();
  s.holes.push(hole);
  const frame = new THREE.ExtrudeGeometry(s, {depth: .022, bevelEnabled: true, bevelThickness: .002, bevelSize: .0018, bevelSegments: segs, curveSegments: curve});
  frame.translate(0, 0, -.011); mesh(basis(frame), polymer);
  // Slide: chamfered cross-section along the bore.
  const cs = new THREE.Shape(); cs.moveTo(-.0125, -.0125); cs.lineTo(.0125, -.0125); cs.lineTo(.0125, .011); cs.lineTo(.0075, .0175); cs.lineTo(-.0075, .0175); cs.lineTo(-.0125, .011); cs.closePath();
  const slideGeo = new THREE.ExtrudeGeometry(cs, {depth: .184, bevelEnabled: true, bevelThickness: .0015, bevelSize: .0012, bevelSegments: segs});
  slideGeo.translate(0, 0, -.184);
  const slide = new THREE.Group(); slide.name = 'slide'; group.add(slide); mesh(slideGeo, slideMat, slide);
  if (slideMap) { slideMap.wrapS = slideMap.wrapT = THREE.RepeatWrapping; }
  mesh(new THREE.BoxGeometry(.0012, .011, .032), dark, slide).position.set(.0128, .004, -.07); // ejection port
  mesh(new THREE.BoxGeometry(.004, .005, .007), steel, slide).position.set(0, .0195, -.172); // front sight
  mesh(new THREE.BoxGeometry(.0018, .0018, .001), dot, slide).position.set(0, .0205, -.1755);
  for (const x of [-.0055, .0055]) { mesh(new THREE.BoxGeometry(.005, .006, .008), steel, slide).position.set(x, .02, -.012); mesh(new THREE.BoxGeometry(.0016, .0016, .001), dot, slide).position.set(x, .0205, -.0165); } // rear sight posts
  mesh(new THREE.CylinderGeometry(.0068, .0068, .006, curve * 2).rotateX(Math.PI / 2), steel, slide).position.set(0, 0, -.185);
  mesh(new THREE.RingGeometry(.0042, .0075, curve * 2), orange, slide).position.set(0, 0, -.1885); // safety tip
  mesh(new THREE.CircleGeometry(.0042, curve * 2), dark, slide).position.set(0, 0, -.1878);
  mesh(new THREE.CylinderGeometry(.003, .003, .004, 8).rotateX(Math.PI / 2), dark).position.set(0, -.02, -.169); // spring guide
  // Trigger and slide stop.
  const tr = new THREE.Shape(); tr.moveTo(0, 0); tr.lineTo(.006, 0); tr.quadraticCurveTo(.004, -.012, .007, -.019); tr.lineTo(.002, -.02); tr.quadraticCurveTo(-.002, -.01, 0, 0);
  const trigger = new THREE.Group(); trigger.position.set(0, -.031, -.072); group.add(trigger);
  const tg = new THREE.ExtrudeGeometry(tr, {depth: .006, bevelEnabled: false, curveSegments: curve}); tg.translate(-.003, 0, -.003); mesh(basis(tg), dark, trigger);
  mesh(new THREE.BoxGeometry(.003, .004, .016), steel).position.set(-.0122, -.017, -.035);
  // Magazine along the grip axis (about 20 degrees back): steel body, polymer base plate, an orange dart on top.
  const mag = new THREE.Group(); mag.name = 'magazine'; mag.position.set(0, -.03, -.022); mag.rotation.x = -.344; group.add(mag);
  mesh(new THREE.BoxGeometry(.019, .098, .03), steel, mag).position.set(0, -.049, 0);
  mesh(new THREE.BoxGeometry(.026, .008, .046), polymer, mag).position.set(0, -.101, .002);
  mesh(new THREE.CylinderGeometry(.005, .005, .012, 8).rotateX(Math.PI / 2), orange, mag).position.set(0, .002, -.004);
  // Muzzle flash: three crossed cards, additive, shown on accepted shots only.
  const flashTex = radialTex([[0, 'rgba(255,250,225,1)'], [.25, 'rgba(255,214,140,.95)'], [.6, 'rgba(255,140,40,.35)'], [1, 'rgba(255,100,20,0)']]);
  const flashMat = new THREE.MeshBasicMaterial({map: flashTex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide});
  const flash = new THREE.Group(); flash.position.set(0, 0, -.2); flash.visible = false; group.add(flash);
  const card = new THREE.PlaneGeometry(.07, .13); card.translate(0, .045, 0); card.rotateX(-Math.PI / 2);
  for (const r of [0, Math.PI / 2]) { const m = new THREE.Mesh(card, flashMat); m.rotation.z = r; flash.add(m); }
  flash.add(new THREE.Mesh(new THREE.PlaneGeometry(.07, .07), flashMat));
  group.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return {group, slide, trigger, mag, flash, materials: {steel, polymer, orange}, puffTex: radialTex([[0, 'rgba(235,235,230,.55)'], [1, 'rgba(235,235,230,0)']])};
}

// ---------------------------------------------------------------------------
// Presentation on a skinned hero (humanoid.js rig with the Unreal-style skeleton).
const V = (a, s = 1) => new THREE.Vector3(a[0] * s, a[1] * s, a[2] * s);
const wpos = (o, v = new THREE.Vector3()) => o.getWorldPosition(v), wquat = o => o.getWorldQuaternion(new THREE.Quaternion());
function setWorldQuat(bone, q) { bone.quaternion.copy(wquat(bone.parent).invert().multiply(q)); bone.updateMatrixWorld(true); }
function aimBone(bone, child, goal) {
  const p = wpos(bone), from = wpos(child).sub(p), to = goal.clone().sub(p);
  if (from.lengthSq() < 1e-8 || to.lengthSq() < 1e-8) return;
  setWorldQuat(bone, new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize()).multiply(wquat(bone)));
}
// Two-bone arm IK: shoulder stays, elbow bends toward `hint`, wrist reaches `target` (clamped to arm length),
// hand takes world rotation `rot` with half its twist taken by the forearm (so the wrist does not wring).
export function solveArm(arm, target, rot, hint) {
  const a = wpos(arm.upper), b = wpos(arm.fore), c = wpos(arm.hand);
  const u = a.distanceTo(b), v = b.distanceTo(c), d = Math.min(u + v - 1e-3, Math.max(Math.abs(u - v) + 1e-3, a.distanceTo(target)));
  const axis = target.clone().sub(a).normalize(), x = (u * u - v * v + d * d) / (2 * d), h = Math.sqrt(Math.max(0, u * u - x * x));
  const side = hint.clone().addScaledVector(axis, -hint.dot(axis)); if (side.lengthSq() < 1e-8) side.set(0, -1, 0); side.normalize();
  aimBone(arm.upper, arm.fore, a.clone().addScaledVector(axis, x).addScaledVector(side, h));
  aimBone(arm.fore, arm.hand, a.clone().addScaledVector(axis, d));
  if (!rot) return;
  setWorldQuat(arm.hand, rot);
  const ax = arm.hand.position.clone().normalize(), q = arm.hand.quaternion, p = new THREE.Vector3(q.x, q.y, q.z), pr = ax.multiplyScalar(p.dot(ax));
  const tw = new THREE.Quaternion(pr.x, pr.y, pr.z, q.w); if (tw.lengthSq() < 1e-8) return; tw.normalize();
  arm.fore.quaternion.multiply(new THREE.Quaternion().slerp(tw, .5)); arm.fore.updateMatrixWorld(true); setWorldQuat(arm.hand, rot);
}
const trackQ = (clip, name) => { const t = clip?.tracks.find(k => k.name === name + '.quaternion'); return t ? new THREE.Quaternion().fromArray(t.values, 0) : null; };

// Side outlines in millimetres, measured forward and down from the rear of the receiver.
// The wheel and the rig share these profiles, including moving parts.
function profiles(w) {
  const {id, length:L, stock:S, well:M, finish} = w, parts = [];
  const poly = (points, width, color=0, joint='body') => parts.push({points,width,color,joint});
  const rect = (x,y,l,h,width,color,joint) => poly([x,y,x+l,y,x+l,y+h,x,y+h],width,color,joint);
  const ak = id==='ak', wood = ak || id==='1911', tan = finish==='sand';
  if (['pump','launcher','scope'].includes(finish)) {
    const launcher = id==='m79', sniper = finish==='scope', heavy = id==='m82';
    const stain = launcher || id==='r870' ? 2 : 1;
    if (heavy) {
      rect(-S,-30,748,65,55); rect(-S,-25,20,133,44,1);
      rect(-S,86,S-80,18,30); rect(-92,21,18,80,30);
      poly([0,30,52,32,14,135,-27,129],32,1);
      rect(70,25,116,119,48,1,'mag'); rect(L-90,-25,90,50,48);
      for(let i=270;i<430;i+=28) rect(i,-20,15,17,58,1);
      for(let i=0;i<3;i++) rect(L-81+i*26,-19,15,38,50,1);
    } else {
      poly([-S,-6,-S+54,-5,-92,28,-44,25,0,4,174,5,163,45,42,44,-18,75,-56,62,-96,58,-S,114],46,stain);
      rect(-S-8,-6,12,119,49,1);
      rect(0,-23,181,59,42);
    }
    rect(39,38,7,24,11);rect(39,59,54,6,11);rect(88,36,6,28,11);
    rect(44,-15,112,21,44,1); rect(52,-13,88,15,46,0,'slide');
    if (sniper) {
      rect(38,-78,286,23,32,1); rect(24,-87,68,41,43,1); rect(288,-92,84,50,52,1);
      for (const x of [105,235]) rect(x,-65,22,48,32);
      rect(158,-100,30,42,32);
      if (!heavy) {rect(160,-8,281,40,46,1);rect(95,35,46,13,24,1,'mag');}
    } else {
      rect(174,10,L-230,19,20,0,'mag');
      rect(launcher?174:233,7,launcher?124:211,40,48,stain,'slide');
      rect(172,launcher?-24:-11,L-172,launcher?48:22,launcher?48:22,0);
      if (launcher) rect(195,-69,11,52,25);
      else for(let i=240;i<440;i+=13) rect(i,11,4,35,50,0,'slide');
    }
    return parts;
  }
  poly([-9,13,43,19,14,123,-32,119],32,wood?2:1);
  rect(18,53,62,6,12,1); rect(74,19,6,39,12,1);
  if (!S) {
    rect(-10,6,L*.8,19,27);
    poly([-6,-15,L-12,-15,L,-8,L,8,-6,8],30,id==='eagle'?4:0,'slide');
    if(id==='eagle') rect(90,-21,177,8,21,4,'slide');
    for(let x=3;x<45;x+=6) rect(x,-14,2,20,31,1,'slide');
  } else {
    const end = {m249:524,uzi:216,mp5:350,vector:293,ak:420,m4:421,scar:496,famas:425,fal:590}[id];
    if(id==='uzi') {
      rect(-S,0,S,10,14); rect(-S,65,S,10,14); rect(-S,0,14,86,25);
    } else if(id==='famas') {
      poly([-S,-26,0,-26,0,23,-S,74],55,1);
      rect(-160,-75,493,20,32); rect(-160,-56,24,33,32); rect(308,-56,25,34,32);
    } else {
      rect(-S,-10,S,27,30);
      poly([-S,-17,-S*.12,-10,-S*.28,27,-S*.77,46,-S*.84,98,-S,98],44,ak?2:tan?3:1);
      rect(-S-6,-18,10,118,47,1);
    }
    rect(0,-26,end*.57,59,47,tan?3:0);
    rect(end*.54,-21,end*.46,47,51,ak?2:tan?3:1);
    if (id==='vector') poly([55,7,211,7,185,114,76,114],50,3);
    if (id==='m4') {
      poly([2,-25,25,-63,175,-63,194,-25,175,-25,162,-49,36,-49,22,-25],22);
      poly([end,-10,end+25,-62,end+34,-62,end+42,0],15);
    }
    if (id==='uzi') {
      rect(13,-35,166,10,32); rect(72,-48,33,15,18);
      for(let i=0;i<6;i++) rect(117+i*15,6,7,26,54,0);
    }
    if (id==='mp5') rect(140,-33,206,15,22);
    if (ak) {
      poly([0,-24,18,-39,195,-39,217,-24],36);
      rect(220,-34,44,16,32); rect(254,-31,116,17,37,2);
      poly([370,-30,416,-30,462,0,397,0],21);
    }
    if (id==='scar' || id==='m4' || id==='vector') {
      for(let i=0;i<end-8;i+=13) rect(i,-32,9,7,24);
      if(id==='scar') rect(-236,-29,145,17,36,3);
    }
    if(ak || id==='fal') rect(end-80,-18,L-end+25,11,15);
    for(let x=end*.6;x<end-12;x+=17) rect(x,-14,9,11,53,0);
    rect(85,-14,87,13,49,1); rect(107,-10,49,6,52,4,'slide');
    rect(L-46,-13,46,26,26,1);
  }
  if (id==='m249') {
    rect(92,25,143,125,81,1,'mag'); rect(103,42,120,92,83,0,'mag');
    rect(210,-82,126,14,19); rect(326,-75,10,55,20);
    rect(0,-44,204,17,50);rect(33,-76,124,32,42,1);
    poly([509,8,530,8,581,192,565,195],17,1);
  } else if (M) {
    const curve = ak?65:id==='mp5'?35:14;
    poly([M-32,20,M+32,20,M+35,99,M+32+curve,191,M-29+curve,208,M-31,110],31,1,'mag');
    rect(M-38,17,76,34,43,tan?3:0);
    if (ak || id==='mp5') {
      for (const x of [-20,-4,12]) poly([M+x,54,M+x+4,54,M+x+9,102,M+x+curve+4,184,M+x+curve,184,M+x+4,103],33,0,'mag');
    }
  } else rect(-17,29,29,S?166:97,21,1,'mag');
  return parts;
}

const photos = {
  'uzi': ['./vendor/weapon-uzi.jpg', 'Uziel Galishto · BY-SA 3.0'],
  'mp5': ['./vendor/weapon-mp5.jpg', 'Samuli Silvennoinen & Hic et nunc · BY-SA 3.0'],
  'ak': ['./vendor/weapon-ak.png', 'Nemo5576 · BY-SA 4.0'],
  'g17': ['./vendor/weapon-g17.jpg', 'Askild Antonsen · BY 2.0'],
  'm4': ['./vendor/weapon-m4.png', 'PEO Soldier · PD'],
  '1911': ['./vendor/weapon-1911.jpg', 'Dkamm · PD'],
  'vector': ['./vendor/weapon-vector.png', 'Cristian Sánchez Reus · BY-SA 3.0'],
  'eagle': ['./vendor/weapon-eagle.jpg', 'Bobbfwed · BY-SA 3.0'],
  'scar': ['./vendor/weapon-scar.png', 'USSOCOM · PD'],
  'famas': ['./vendor/weapon-famas.jpg', 'Joe Loong · BY-SA 2.0'],
  'fal': ['./vendor/weapon-fal.jpg', 'Esquerroa · BY-SA 3.0'],
  'm249': ['./vendor/weapon-m249.jpg', 'US Army · PD'],
  'm79': ['./vendor/weapon-m79.jpg', 'US Air Force · PD'],
  'm590': ['./vendor/weapon-m590.jpg', 'US Army · PD'],
  'm24': ['./vendor/weapon-m24.png', 'MathKnight, Bukvoed & PEO Soldier · BY-SA 3.0'],
  'm82': ['./vendor/weapon-m82.jpg', 'MathKnight & Zachi Evenor · BY-SA 4.0'],
  'r870': ['./vendor/weapon-r870.jpg', 'Burnyburnout · BY-SA 4.0'],
};

export function weaponPhoto(w) {
  const photo = photos[w.id];
  if (!photo) return '';
  return `<figure><img src="${photo[0]}" alt="${w.label}"><figcaption>${photo[1]}</figcaption></figure>`;
}

// UV windows on the public-domain M79 stock and M249 receiver.
const surfaces = new Map();
function photoSurface(wood) {
  if (typeof document === 'undefined') return null;
  if (!surfaces.has(wood)) {
    const tex = new THREE.TextureLoader().load(photos[wood?'m79':'m249'][0], undefined, undefined,
      error => console.error('Weapon surface unavailable', error));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    surfaces.set(wood,tex);
  }
  return surfaces.get(wood);
}

function surfaceUV(geo, wood) {
  geo.computeBoundingBox();
  const {min,max} = geo.boundingBox, {position,uv,normal} = geo.attributes;
  for (let i=0;i<position.count;i++) {
    const side = Math.abs(normal.getX(i))>.8, top = Math.abs(normal.getY(i))>.8;
    const u = side ? (position.getZ(i)-min.z)/(max.z-min.z) : (position.getX(i)-min.x)/(max.x-min.x);
    const v = top ? (position.getZ(i)-min.z)/(max.z-min.z) : (position.getY(i)-min.y)/(max.y-min.y);
    if (wood) uv.setXY(i,.065+.21*u,.205+.14*v);
    else uv.setXY(i,.26+.135*u,.477+.121*v+.04*u);
  }
}

export function weaponIcon(w) {
  if (!w.length) {
    const marks = {bat:'M24 49L31 42L28 39L64 6Q77 1 78 15L37 45L34 42L27 52Z',
      grenade:'M42 14H59L65 25V42L58 51H42L35 42V25ZM45 14V5H63L73 23M36 29H64M36 39H64M50 15V51',
      smoke:'M36 14H64V51H36ZM43 14V5H62L72 21M36 26H64M36 40H64',
      unarmed:'M30 44V21Q34 15 38 21V32V12Q42 6 46 12V29V8Q50 2 54 8V29V12Q58 6 62 12V34L70 25Q78 24 74 33L59 52H38Z',
      snowball:'M50 5V51M30 17L70 39M30 39L70 17M40 10L50 18L60 10M40 46L50 38L60 46',
      flash:'M21 15H38L42 8H58L62 15H79V48H21ZM63 31A13 13 0 1 1 37 31A13 13 0 1 1 63 31',
      dart:'M15 12H83V25H44L35 46H18L25 25H15Z',paint:'M5 21H95V29H45L35 49H22L29 29H5ZM33 4H71L54 20H44Z'};
    return `<svg viewBox="0 0 100 56"><path d="${marks[w.id]}" fill="none" stroke="currentColor" stroke-width="4"/></svg>`;
  }
  const left = -Math.max(w.stock+10,35);
  return `<svg viewBox="${left} ${w.stock?-79:-34} ${w.length-left} ${w.stock?290:170}" fill="currentColor"><rect x="0" y="-9" width="${w.length}" height="18"/>${profiles(w).map(p=>`<polygon opacity="${p.color===1?.76:1}" points="${p.points}"/>`).join('')}</svg>`;
}

// Each row describes a cross-section [distance, centre height, half height, half width].
// Sweep rounded sections along the bore, or down a curved grip or magazine.
function contour(rows, vertical=false, power=.6, sides=16) {
  const positions=[], indices=[];
  const curve = x => Math.sign(x)*Math.pow(Math.abs(x),power);
  for (const [i,[d,c,h,b]] of rows.entries()) {
    for (let j=0;j<sides;j++) {
      const angle = 2*Math.PI*j/sides;
      const y = c+h*curve(Math.cos(angle)), x = b*curve(Math.sin(angle));
      positions.push(x/1000,(vertical?-d:y)/1000,-(vertical?y:d)/1000);
      if (i) {
        const a=(i-1)*sides+j, next=(i-1)*sides+(j+1)%sides;
        indices.push(a,next,a+sides,next,next+sides,a+sides);
      }
    }
  }
  const last=(rows.length-1)*sides;
  const geo=new THREE.BufferGeometry();
  // Duplicate the end rings for crisp caps without faceting the curved sides.
  positions.push(...positions.slice(0,sides*3),...positions.slice(last*3,(last+sides)*3));
  const start=last+sides,end=start+sides;
  for(let j=1;j<sides-1;j++) indices.push(start,start+j+1,start+j,end,end+j,end+j+1);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(positions.length/3*2),2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Keep separate batches for moving parts so adding surface detail doesn't add draw calls.
function batchParts(parent) {
  const batches=new Map();
  for(const part of [...parent.children]) {
    if (!part.isMesh) continue;
    part.updateMatrix();
    const geo=part.geometry.applyMatrix4(part.matrix);
    if(!batches.has(part.material)) batches.set(part.material,[]);
    batches.get(part.material).push(geo);
    parent.remove(part);
  }
  for(const [material,geometries] of batches) {
    const merged=new THREE.BufferGeometry();
    const count=geometries.reduce((n,g)=>n+g.attributes.position.count,0);
    for(const [name,size] of [['position',3],['normal',3],['uv',2]]) {
      const values=new Float32Array(count*size);
      let offset=0;
      for(const g of geometries) {
        values.set(g.attributes[name].array,offset);
        offset+=g.attributes[name].array.length;
      }
      merged.setAttribute(name,new THREE.BufferAttribute(values,size));
    }
    const indices=[];
    let base=0;
    for(const g of geometries) {
      const n=g.index?.count ?? g.attributes.position.count;
      for(let i=0;i<n;i++) indices.push(base+(g.index?g.index.getX(i):i));
      base+=g.attributes.position.count;
    }
    merged.setIndex(indices);
    parent.add(new THREE.Mesh(merged,material));
  }
}

export function buildFirearm(w, base) {
  const group=new THREE.Group(), slide=new THREE.Group(), mag=new THREE.Group(), trigger=new THREE.Group();
  const flash=base.flash.clone();
  group.add(slide,mag,trigger,flash);
  const {id,stock:S,length:L,well:M,finish}=w;
  const ak=id==='ak', mp=id==='mp5', pump=finish==='pump', launcher=id==='m79', scoped=finish==='scope';
  const metal=(color,roughness,metalness,map=null)=>new THREE.MeshStandardMaterial({color,roughness,metalness,map});
  const steel=metal(0xbfc7ce,.39,.44,photoSurface(false));
  const dark=metal(0x202329,.62,.18), edge=metal(0x505860,.34,.57), inset=metal(0x0c1014,.73,.04);
  const wood=metal(0xffcb91,.37,.08,photoSurface(true));
  const skin=finish==='sand'?metal(0xb0946d,.58,.19):dark;
  const silver=id==='eagle'?metal(0xc3c6c7,.28,.6):steel;
  const amber=new THREE.MeshBasicMaterial({color:0xffbc62});
  const put=(geo,mat,parent=group,x=0,y=0,z=0)=>{
    if(mat.map) surfaceUV(geo,mat===wood);
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x/1000,y/1000,-z/1000);
    parent.add(mesh);
    return mesh;
  };
  const sweep=(rows,mat,parent=group,power=.6)=>put(contour(rows,false,power),mat,parent);
  const down=(rows,mat,parent=group,power=.65)=>put(contour(rows,true,power),mat,parent);
  const tube=(a,b,r,y,mat,parent=group)=>put(new THREE.CylinderGeometry(r/1000,r/1000,(b-a)/1000,20).rotateX(Math.PI/2),mat,parent,0,y,(a+b)/2);
  const box=(z,y,length,height,width,mat,parent=group,x=0)=>put(new THREE.BoxGeometry(width/1000,height/1000,length/1000),mat,parent,x,y,z);
  const pin=(z,y,width,r,mat,parent=group)=>put(new THREE.CylinderGeometry(r/1000,r/1000,width/1000,12).rotateZ(Math.PI/2),mat,parent,0,y,z);
  const ring=(z,y,r,t,mat,parent=group)=>put(new THREE.TorusGeometry(r/1000,t/1000,6,24),mat,parent,0,y,z);
  const rib=(z,y,h,width,mat,parent=group)=>box(z,y,3,h,width,mat,parent);
  const classic=pump||launcher||id==='m24';
  const stain=launcher||id==='r870'?wood:dark;

  if (classic) {
    sweep([[-S,-52,54,18],[-S+16,-51,57,23],[-S+65,-46,47,22],[-105,-41,25,17],[-64,-45,21,16],[-30,-48,28,17],[-12,-43,33,19],[14,-23,24,20],[142,-20,20,21],[172,-21,15,18]],stain);
    sweep([[-S-9,-52,51,17],[-S,-52,55,20]],inset);
  } else {
    const grip=id==='vector'?inset:dark;
    down([[12,17,28,14],[27,15,25,16],[39,10,21,15],[55,7,21,15],[77,0,23,16],[100,-6,23,16],[116,-8,24,15],[121,-8,22,13]],grip);
    for(let j=0;j<10;j++) {
      const y=58+j*5;
      box(6-j*1.5,-y,30,1.6,32.6,inset);
    }
    pin(4,-64,33,3,edge); pin(-7,-105,33,3,edge);
    if(S && id!=='uzi' && id!=='m82') {
      const fixed=ak||mp||id==='fal'||id==='famas';
      if(!fixed) {
        tube(-S+12,4,15,5,dark);
        tube(-20,0,18,5,edge);
      }
      const front=fixed?8:-95;
      sweep([[-S,-39,57,18],[-S+13,-38,57,23],[-S+42,-24,44,23],[-S+70,-12,32,22],[(front-S+70)/2,-6,25,20],[front-16,-4,21,17],[front,-3,18,16]],ak?wood:skin);
      sweep([[-S-10,-39,53,17],[-S-4,-39,57,21],[-S+2,-39,56,21]],inset);
      for(let j=0;j<8;j++) box(-S-10,6-j*12,2,4,28,dark);
      if(!fixed) {
        box(-S+87,-28,92,9,25,skin).rotation.x=.16;
        pin(-S+67,-22,47,5,edge);
      }
    }
  }
  // Rounded guard and curved trigger, independent of the sliding assembly.
  const guard=classic?12:0;
  sweep([[21+guard,-48,5,6],[32+guard,-56,3,6],[65+guard,-56,3,6],[74+guard,-51,4,6]],dark);
  down([[19,78+guard,4,6],[43,78+guard,3,6],[53,73+guard,4,6]],dark);
  trigger.position.set(0,-.022,-(.058+guard/1000));
  down([[0,0,4,4],[10,-5,3,4],[19,-4,2.6,4],[25,1,2,4]],edge,trigger);

  if(!S) {
    sweep([[-11,0,9,10],[-6,-6,17,14],[44,-9,15,15],[82,-12,14,15],[100,-9,10,14],[L-15,-9,8,12]],dark);
    sweep([[-6,4,9,12],[0,5,12,15],[L*.6,5,12,15],[L-14,5,id==='eagle'?16:12,15],[L-3,5,10,13],[L,5,9,12]],silver,slide,id==='1911' ? .75 : .37);
    for(const x of [-15,15]) {
      for(let i=0;i<9;i++) box(6+i*4,4,1.7,16,1.5,inset,slide,x).rotation.x=-.18;
      box(75,7,41,10,1.8,inset,slide,x);
      box(74,7,31,7,2,edge,slide,x);
    }
    pin(35,-17,32,3,edge);
    box(30,-11,35,4,32,dark);
    if(id==='1911') {
      sweep([[-11,11,5,8],[-2,12,8,11],[L-12,12,8,11],[L,12,6,9]],edge,slide,1);
      ring(-13,12,5,2,edge,slide).rotation.y=Math.PI/2;
      for(const x of [-16,16]) {
        const panel=down([[41,10,13,3],[49,10,17,4],[100,-6,17,4],[112,-8,13,3]],wood);
        panel.position.x=x/1000;
      }
      pin(8,-52,42,3,edge); pin(-6,-100,42,3,edge);
    }
    if(id==='eagle') for(let i=0;i<8;i++) box(125+i*16,19,11,5,20,edge,slide);
    sweep([[-34,-124,4,13],[-29,-124,5,16],[11,-124,5,16],[15,-124,3,13]],inset,mag);
  } else if(classic) {
    sweep([[0,0,16,17],[20,0,22,21],[157,0,22,21],[181,0,16,16]],steel,group,.65);
    if(scoped) {
      sweep([[145,-14,19,20],[342,-12,19,23],[435,-10,14,21]],dark);
      box(113,-39,49,10,31,inset,mag);
      pin(49,8,65,6,edge,slide);
    } else {
      tube(170,L-48,10,-23,edge,mag);
      const a=launcher?175:221,b=launcher?312:432;
      sweep([[a,-22,14,17],[a+12,-22,23,23],[b-15,-22,22,23],[b,-22,14,18]],stain,slide,.84);
      if(pump) for(let z=a+18;z<b-14;z+=10) ring(z,-22,22,1.35,inset,slide);
      if(launcher) tube(161,L,24,0,steel);
    }
  } else {
    const end={m249:524,uzi:216,mp5:350,vector:293,ak:420,m4:421,scar:496,famas:425,fal:590,m82:544}[id];
    const split=mp?183:Math.round(end*.54);
    const body=finish==='sand'?skin:steel;
    sweep([[0,0,22,18],[13,0,27,22],[split-15,0,27,22],[split,0,22,20]],body,group,.42);
    tube(2,split,mp?20:17,mp?9:14,steel);
    sweep([[split-6,-4,19,19],[split+10,-4,25,24],[end-20,0,mp?17:24,22],[end,0,16,17]],ak?wood:skin,group,mp ? .9 : .62);
    if(ak) {
      for(const z of [60,106,153]) pin(z,18,42,3,edge);
      box(95,-6,122,7,48,edge).rotation.x=-.11;
      tube(210,395,11,21,edge);
      sweep([[245,21,9,15],[255,21,13,19],[344,21,13,19],[354,21,9,16]],wood);
      down([[-32,374,10,12],[-4,397,14,13]],steel);
      for(const z of [229,355,414]) tube(z,z+8,26,0,steel);
    } else if(id==='m4') {
      sweep([[9,33,6,12],[28,60,8,12],[42,62,7,12],[149,62,7,12],[165,59,7,12],[191,33,5,12]],dark);
      pin(43,45,34,5,edge);
      tube(split,end,25,-2,dark);
      for(let z=split+12;z<end-10;z+=11) ring(z,-2,25,1.5,edge);
      box(327,-29,163,7,14,dark);
      for(let z=253;z<402;z+=12) box(z,-34,7,5,21,edge);
      down([[-61,443,6,7],[0,418,7,8]],steel);
      down([[-61,446,5,7],[0,461,7,8]],steel);
    } else if(id==='uzi') {
      for(const y of [0,-61]) tube(-S,4,5,y,edge);
      down([[-8,-S,7,13],[36,-S+9,7,12],[84,-S,7,13]],dark);
      sweep([[103,-11,17,21],[114,-13,22,23],[182,-13,22,23],[196,-11,17,21]],dark);
      for(let i=0;i<6;i++) rib(114+i*13,-14,31,48,edge);
      tube(16,182,6,30,edge); pin(87,38,41,7,dark);
    } else if(id==='famas') {
      sweep([[-159,16,8,14],[-142,61,11,16],[-116,67,10,16],[291,67,10,16],[319,61,10,16],[335,14,8,14]],dark);
    } else if(id==='m82') {
      tube(-S,4,19,10,steel);box(-S,-34,16,127,45,dark);box(-S/2,-89,S,13,27,dark);
      down([[0,-78,11,13],[90,-92,12,13]],edge);
    } else if(id==='vector') {
      down([[8,137,72,26],[72,137,54,27],[115,119,40,23]],skin);
    }
    if(['m4','scar','vector','m82','m249'].includes(id)) {
      box(end/2,30,end,6,17,edge);
      for(let z=8;z<end;z+=12) box(z,35,7,5,22,dark);
    }
    if(!ak && !mp) for(let z=split+18;z<end-20;z+=19) box(z,7,11,8,47,inset);
    if (id==='m249') {
      down([[18,162,64,40],[121,162,69,42],[148,162,61,38]],dark,mag);
      for(let z=111;z<220;z+=25) rib(z,-87,91,85,edge,mag);
      for(const side of [-1,1]) {
        const leg=tube(-85,103,5,0,edge);
        leg.position.set(side*.042,-.091,-.54);leg.rotation.x=-1.33;leg.rotation.z=side*.35;
      }
    } else if(M) {
      const curve=ak?73:mp?39:id==='m82'?0:13;
      const half=id==='m82'?54:mp?21:31, height=id==='m82'?129:id==='scar'?150:201;
      const path=(offset,width,depth)=>Array.from({length:10},(_,i)=>{
        const t=i/9;
        return [29+(height-29)*t,M+offset+curve*t*t,width,depth];
      });
      down(path(0,half,16),dark,mag,.38);
      for(const k of [-.6,0,.6]) down(path(k*half,2,16.8),edge,mag,.4);
      box(M+curve,-height,half*2+4,7,35,inset,mag);
      down([[16,M,half+9,24],[46,M,half+6,22]],body);
    } else down([[28,2,16,11],[172,-9,16,11],[180,-9,18,13]],dark,mag,.38);
  }
  if(S) {
    for(const z of [17,39,104,159]) pin(z,-16,46,3.4,edge);
    box(104,5,108,14,46,inset);
    box(102,5,82,9,47,steel,slide);
    pin(76,5,64,4,edge,slide);
  }
  const muzzle=L/1000, sight=scoped ? .067 : ['m249','famas'].includes(id) ? .09 : id==='m4' ? .078 : S ? .055 : .032;
  const radius=launcher?24:id==='m82'?15:S?10:7;
  tube(S?150:L-30,L-.5,radius,0,edge);
  if(S && !launcher) {
    tube(L-72,L-60,radius+3,0,dark);
    if(id==='m82') {
      box(L-43,0,86,48,55,steel);
      for(let i=0;i<3;i++) box(L-16-25*i,0,14,35,56,inset);
    } else {
      tube(L-42,L-1,radius+3,0,steel);
      for(let z=L-33;z<L-6;z+=8) ring(z,0,radius+3,1,inset);
    }
  }
  tube(L-.7,L,radius*.77,0,inset);ring(L,0,radius*.86,.8,edge);
  flash.position.z=-muzzle-.01;
  if(id==='m249') {
    const optic=new THREE.CylinderGeometry(.023,.023,.109,32,1,true).rotateX(Math.PI/2);
    put(optic,dark,group,0,90,107);
    put(new THREE.CylinderGeometry(.022,.022,.109,32,1,true).rotateX(Math.PI/2).scale(-1,1,1),inset,group,0,90,107);
    for(const z of [52,61,153,162]) ring(z,90,23,3,edge);
    for(const z of [75,136]) box(z,49,18,39,25,dark);
    pin(109,118,24,7,edge);
    box(157,90,1,2,2,amber);
  } else if(scoped) {
    const y=sight*1000;
    const glass=metal(0x184658,.14,.5);
    sweep([[18,y,22,22],[82,y,22,22],[113,y,14,14],[248,y,14,14],[299,y,27,27],[370,y,27,27]],dark,group,1);
    for(const z of [105,229]) {
      box(z,y/2,20,y,28,dark);ring(z,y,16,3,edge);
    }
    for(const z of [20,27,34,41,305,353,368]) ring(z,y,z>100?27:22,1.6,edge);
    tube(16,18,19,y,glass);tube(370,371,24,y,glass);
    pin(166,y,46,12,edge);
    down([[-y-29,166,13,13],[-y-12,166,13,13]],edge,group,1);
  } else {
    const y=sight*1000, front=id==='m4'?445:L-(S?51:19), rear=S?25:11;
    if(mp || id==='uzi' || ak) ring(front,y,17,2.4,edge);
    down([[12-y,front,3,3],[S?-13:-14,front,6,6],[0,front,10,9]],dark);
    box(front,y-7,6,11,4,dark);
    box(front-3,y-3,2,5,3,amber);
    down([[9-y,rear,7,15],[0,rear,10,17]],dark);
    for(const x of [-11,11]) {
      box(rear,y-3,12,13,8,dark,group,x);
      box(rear-6.2,y-2,1,3,3,amber,group,x);
    }
  }
  for(const parent of [group,slide,mag,trigger]) batchParts(parent);
  return {group,slide,mag,trigger,flash,sight,fixedTube:pump||launcher,pump,muzzle,well:M/1000,stock:S/1000};
}

export class PistolPresenter {
  // parent: the scene; ground(x, y, z) -> walk height for a dropped magazine (game coordinates); sound(kind).
  constructor({parent, low = false, ground = null, sound = null} = {}) {
    this.parent = new THREE.Group(); this.parent.name = 'pistol'; parent.add(this.parent); this.low = low; this.ground = ground; this.sound = sound;
    this.model = buildPistol({low}); this.parent.add(this.model.group); this.model.group.visible = false;
    this.base = this.model; this.models = new Map();
    this.state = new PistolState(); this.rig = null; this.p = {pitch: -.8, yaw: 0, roll: 0, reach: .84};
    this.G = {pos: new THREE.Vector3(), rot: new THREE.Quaternion()}; this.dropped = []; this.magIn = true; this.carried = false; this.racked = false;
    const pm = new THREE.SpriteMaterial({map: this.model.puffTex, transparent: true, depthWrite: false}); this.puff = new THREE.Sprite(pm); this.puff.visible = false; this.parent.add(this.puff); this.puffT = 9;
    this.stance = null; this.muzzleWorld = new THREE.Vector3();
  }
  select(w) {
    if (!w.length && w.id !== 'dart' || this.selected === w.id) return;
    this.selected = w.id;
    this.parent.remove(this.model.group);
    if (w.length && !this.models.has(w.id)) this.models.set(w.id, buildFirearm(w,this.base));
    this.model = this.models.get(w.id) || this.base;
    this.parent.add(this.model.group);
    this.state = new PistolState();
    this.magIn = true; this.racked = false;
  }
  shot() { this.state.shot(); }
  dry() { this.state.dry(); }
  attach(rig) {
    this.rig = rig; this.arms = null; if (!rig?.skinned || !rig.model) return;
    const named = {}; rig.model.traverse(o => { if (o.isBone) named[o.name] = o; });
    const arm = s => ({upper: named['upperarm_' + s], fore: named['lowerarm_' + s], hand: named['hand_' + s]});
    this.arms = {r: arm('r'), l: arm('l')}; this.pelvis = named.pelvis || named.thigh_r?.parent; this.shoulders = [named.upperarm_r, named.upperarm_l];
    if (![this.arms.r, this.arms.l].every(a => a.upper && a.fore && a.hand) || !this.pelvis) { this.arms = null; return; }
    // Finger grip from the CC0 pistol clip (index and thumb), the closed fist from the idle clip (the rest).
    const clips = rig.clips || {}, order = [clips.Pistol_Aim_Neutral, clips.Pistol_Idle_Loop, clips.Idle_Loop, clips.Punch_Jab];
    this.fingers = {r: [], l: []};
    for (const s of ['r', 'l']) for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const k of ['01', '02', '03']) {
      const b = named[`${f}_${k}_${s}`]; if (!b) continue; let q = null; for (const c of order) if ((q = trackQ(c, b.name))) break;
      const fist = trackQ(clips.Idle_Loop, b.name) || trackQ(clips.Punch_Jab, b.name);
      if (q) this.fingers[s].push({b, q, squeeze: f === 'index' && s === 'r' ? fist : null});
    }
  }
  update(dt, input) {
    const rig = input.rig; if (rig !== this.rig) this.attach(rig);
    const m = this.model, st = this.state.step(dt, input);
    if (m.pump) st.slide = 3.5*Math.sin(Math.PI*Math.min(1,Math.max(0,(this.state.shotAge-.12)/.38)));
    for (const e of st.events) this.sound?.(e === 'reload' ? 'magOut' : e);
    this.updateDropped(dt);
    // Drawn once, the pistol stays in its holster while unarmed; another weapon takes its place.
    this.carried = input.equipped || (this.carried && input.unarmed);
    const show = !!this.arms && input.visible !== false && (input.equipped || st.mode === 'holster' || (this.carried && st.mode === 'stowed'));
    m.group.visible = show; this.stance = !this.arms || !input.equipped ? null : st.aim > .5 ? 'aim' : 'low';
    if (!show) { m.flash.visible = false; return st; }
    rig.root.updateMatrixWorld(true);
    const s = rig.root.getWorldScale(new THREE.Vector3()).x, body = wquat(rig.root), feet = wpos(rig.root);
    const toWorld = (a, k = s) => V(a, k).applyQuaternion(body).add(feet);
    // Stance parameters ease toward low-ready, aim (toward the camera's aim point) or the reload position.
    let aimYaw = 0, aimPitch = 0;
    if (input.aimPoint) {
      const S0 = wpos(this.shoulders[0]).add(wpos(this.shoulders[1])).multiplyScalar(.5), d = input.aimPoint.clone().sub(S0).applyQuaternion(body.clone().invert()).normalize();
      aimYaw = Math.max(-.9, Math.min(.9, Math.atan2(-d.x, -d.z))); aimPitch = Math.max(-1.1, Math.min(1.1, Math.asin(Math.max(-1, Math.min(1, d.y)))));
    }
    const r = st.reload, crouch = input.crouch ? 1 : 0;
    const goal = r != null ? {pitch: -.3, yaw: .35, roll: -.55, reach: .62} : {pitch: aimPitch * st.aim + (-.72 - .1 * crouch) * (1 - st.aim), yaw: aimYaw * st.aim, roll: 0, reach: .84 + .16 * st.aim};
    const k = 1 - Math.exp(-dt * (r != null ? 9 : st.aim > .5 ? 20 : 11));
    for (const key in goal) this.p[key] += (goal[key] - this.p[key]) * k;
    const P = this.p, S = wpos(this.shoulders[0]).add(wpos(this.shoulders[1])).multiplyScalar(.5);
    const rel = new THREE.Quaternion().setFromEuler(new THREE.Euler(P.pitch, P.yaw, 0, 'YXZ'));
    const ready = {pos: V(SHOULDER_TO_WRIST, s * P.reach).applyQuaternion(rel).applyQuaternion(body).add(S),
      rot: body.clone().multiply(rel).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(st.kick * .17, st.kick * .015, P.roll, 'YXZ')))};
    ready.pos.add(new THREE.Vector3(0, 0, st.kick * .028 * s).applyQuaternion(ready.rot)); // kick back into the arms
    const hRot = body.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + .12, 0, 0)));
    const holster = {rot: hRot, pos: toWorld(HOLSTER).sub(V(MODEL_FROM_WRIST, s).applyQuaternion(hRot))};
    // The gun's goal frame: holster, ready, or on the draw path between them (an arc forward and up).
    const G = {pos: holster.pos.clone().lerp(ready.pos, st.draw), rot: holster.rot.clone().slerp(ready.rot, st.draw)};
    if (st.draw > 0 && st.draw < 1) G.pos.add(new THREE.Vector3(0, .05, -.06).multiplyScalar(Math.sin(Math.PI * st.draw) * s).applyQuaternion(body));
    const qR = new THREE.Quaternion().fromArray(Q_R), qL = new THREE.Quaternion().fromArray(Q_L);
    const hintR = new THREE.Vector3(.7, -1, .35).applyQuaternion(body), hintL = new THREE.Vector3(-.7, -1, .25).applyQuaternion(body);
    this.blendArm(this.arms.r, G.pos, G.rot.clone().multiply(qR), hintR, st.ik);
    // The gun follows the final right hand (or sits in the holster).
    const F = st.inHand ? {rot: wquat(this.arms.r.hand).multiply(qR.clone().invert()), pos: wpos(this.arms.r.hand)} : holster;
    m.group.quaternion.copy(F.rot); m.group.position.copy(F.pos).add(V(MODEL_FROM_WRIST, s).applyQuaternion(F.rot)); m.group.updateMatrixWorld(true);
    // Support hand: the grip, or the reload path (mag release, belt pouch, magazine well, slide, back to the grip).
    const grip = m.stock ? m.group.localToWorld(new THREE.Vector3(-.023,-.055,m.pump ? -.32+st.slide*.024 : -Math.min(.25,m.muzzle*.55))) : F.pos.clone().add(V(WRIST_TO_LEFT, s).applyQuaternion(F.rot)), gripRot = F.rot.clone().multiply(qL);
    let target = grip, rot = gripRot, lw = st.support, magHand = false;
    m.slide.position.z = st.slide * .024;
    if (r != null) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(F.rot), well = m.group.localToWorld(new THREE.Vector3(0, -.15, -(m.well ?? -.012))).addScaledVector(up, -.03);
      const pouch = toWorld(POUCH), rack = m.group.localToWorld(new THREE.Vector3(-.03, .03, .05));
      const path = [[0, grip], [.1, grip], [.38, pouch], [.6, well.clone().addScaledVector(up, -.05)], [.7, well], [.8, rack], [.88, rack.clone().add(new THREE.Vector3(0, 0, .05).applyQuaternion(F.rot))], [1, grip]];
      let j = 1; while (j < path.length - 1 && r > path[j][0]) j++;
      const [t0, a] = path[j - 1], [t1, b] = path[j]; target = a.clone().lerp(b, smooth((r - t0) / Math.max(1e-3, t1 - t0)));
      rot = r < .1 || r > .92 ? gripRot : null; lw = 1;
      if (!m.fixedTube && this.magIn && r > .06 && r < .7) { this.magIn = false; this.drop(); }
      if (!this.magIn && r >= .7) { this.magIn = true; this.sound?.('magIn'); }
      if (r > .8 && r < .88) m.slide.position.z = Math.max(m.slide.position.z, (r - .8) / .08 * .024);
      if (r >= .88 && !this.racked) { this.racked = true; this.sound?.('rack'); }
      magHand = !m.fixedTube && r > .36 && r < .7;
    } else { if (!this.magIn) { this.magIn = true; } this.racked = false; }
    this.blendArm(this.arms.l, target, rot, hintL, lw);
    m.mag.visible = this.magIn || magHand;
    if (magHand) { // carry the fresh magazine in the left hand, parallel to the gun
      const hp = wpos(this.arms.l.hand), local = m.group.worldToLocal(hp.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(F.rot), .06));
      m.mag.position.copy(local); } else if (m.sight) m.mag.position.set(0,0,0); else m.mag.position.set(0, -.03, -.022);
    // Fingers: wrapped grip on the right (index squeezes on the shot), support grip on the left.
    const wr = st.inHand ? 1 : st.ik, squeeze = Math.max(0, 1 - this.state.shotAge / .09);
    for (const f of this.fingers.r) { f.b.quaternion.slerp(f.q, wr); if (f.squeeze && squeeze > 0) f.b.quaternion.slerp(f.squeeze, .35 * squeeze); }
    const wl = r != null ? (magHand ? .8 : r < .1 || r > .92 ? 1 : .3) : lw; for (const f of this.fingers.l) f.b.quaternion.slerp(f.q, wl);
    this.arms.r.hand.updateMatrixWorld(true); this.arms.l.hand.updateMatrixWorld(true);
    m.trigger.rotation.x = .25 * squeeze;
    // Flash and puff at the muzzle.
    m.flash.visible = st.flash && st.inHand;
    this.muzzleWorld.copy(m.group.localToWorld(new THREE.Vector3(0, 0, -(m.muzzle || .19))));
    if (m.flash.visible) { m.flash.rotation.z = Math.random() * 6; m.flash.scale.setScalar(.8 + Math.random() * .5); if (this.state.shotAge < 1e-6 || this.puffT > .05) { this.puffT = 0; this.puff.position.copy(this.muzzleWorld); } }
    this.puffT += dt; this.puff.visible = this.puffT < .45; if (this.puff.visible) { const a = this.puffT / .45; this.puff.scale.setScalar(.05 + a * .35); this.puff.material.opacity = .5 * (1 - a); this.puff.position.y += dt * .15; }
    return st;
  }
  blendArm(arm, target, rot, hint, w) {
    if (w <= 1e-3) return;
    const q0 = w < 1 ? [arm.upper.quaternion.clone(), arm.fore.quaternion.clone(), arm.hand.quaternion.clone()] : null;
    solveArm(arm, target, rot, hint);
    if (q0) { arm.upper.quaternion.copy(q0[0].slerp(arm.upper.quaternion, w)); arm.fore.quaternion.copy(q0[1].slerp(arm.fore.quaternion, w)); arm.hand.quaternion.copy(q0[2].slerp(arm.hand.quaternion, w)); arm.upper.updateMatrixWorld(true); }
  }
  drop() { // the empty magazine falls from the grip and stays on the ground for a few seconds
    const m = this.model, c = m.mag.clone(); c.traverse(o => { if (o.isMesh) o.frustumCulled = true; });
    m.mag.getWorldPosition(c.position); m.mag.getWorldQuaternion(c.quaternion); this.parent.add(c);
    this.dropped.push({o: c, v: new THREE.Vector3(0, -.4, 0), spin: (Math.random() - .5) * 8, t: 0, rest: false}); if (this.dropped.length > 4) this.removeDropped(this.dropped.shift());
  }
  updateDropped(dt) {
    for (const d of [...this.dropped]) {
      d.t += dt; if (d.t > 6) { this.removeDropped(d); this.dropped.splice(this.dropped.indexOf(d), 1); continue; }
      if (d.rest) continue;
      d.v.y -= 9.8 * dt; d.o.position.addScaledVector(d.v, dt); d.o.rotateX(d.spin * dt);
      const g = this.ground?.(d.o.position.x, -d.o.position.z, d.o.position.y + .5);
      if (Number.isFinite(g) && d.o.position.y < g + .015) { d.o.position.y = g + .015; d.rest = true; d.o.rotation.set(Math.PI / 2, d.o.rotation.y, 0); this.sound?.('clatter'); }
    }
  }
  removeDropped(d) { this.parent.remove(d.o); }
}
