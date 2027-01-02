// Connor: the player character, and the jointed human rig his walkers share.
//
// Original procedural animation, written from first principles of human movement (no clips copied
// from any game). The layers follow the classic walk-cycle breakdown (contact, down, passing, up)
// and the "secondary motion" approach used in procedural locomotion:
//   - gait: stride length and cadence grow with speed; walk blends into a run with a flight phase;
//     knees straight at heel contact, flexed in swing; feet kept roughly level;
//   - hips: bob twice per stride (low at contact when walking, low at mid-stance when running),
//     drop on the swing side and twist with the forward leg; shoulders counter-twist;
//   - arms swing against the legs, elbows bend more the faster you go;
//   - balance: lean into acceleration (and back when stopping), bank into turns, head stays level;
//   - idle: breathing, slow weight shifts from foot to foot, glancing around;
//   - air and landing: legs tuck, arms lift for balance, knees absorb the landing;
//   - swimming: front crawl with a high-elbow recovery and a breath every third stroke;
//   - stumble: bumping into something at speed throws the torso back and the arms out (a simple,
//     original take on physics-driven balance reactions).
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';

const TAU = Math.PI * 2;
// Critically damped spring towards a target (value, velocity), as in many procedural animation systems.
function spring(s, target, time, dt) {
  const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
  const change = s.x - target, temp = (s.v + w * change) * dt;
  s.v = (s.v - w * temp) * e; s.x = target + (change + temp) * e; return s.x;
}
const S = (x = 0) => ({x, v: 0});
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const CONNOR = {characterId: 'connor', name: 'Connor', hoodie: 0x394941, jeans: 0x37393d, skin: 0xe6b8a0, hair: 0x241c19, shoe: 0x8c5836, sole: 0x29211b, hairStyle: 'Hair_SimpleParted', beard: false,
  outfit: {top: 'fleece', bottom: 'sweats', feet: 'boots'}, build: 'stocky', iris: 0x80512f};

export const CIVILIANS = [
  {name:'Dre', height:1.79, skin:0x764329, hair:0x211914, hairStyle:'Hair_Buzzed', hoodie:0xe36928, jeans:0x212e41, shoe:0xe3ded4, outfit:{top:'hoodie',bottom:'chinos',feet:'sneakers'}},
  {name:'Luz', height:1.60, female:true, skin:0xb87952, hair:0x493126, hairStyle:'Hair_Buns', hoodie:0xe2cba8, jeans:0x452526, shoe:0x362822, outfit:{top:'crew',bottom:'slacks',feet:'boots'}},
  {name:'Hank', height:1.85, skin:0xe1af91, hair:0x99938a, beard:true, hoodie:0x245378, jeans:0x464a4e, shoe:0x734527, hat:0xbd4324, outfit:{top:'puffer',bottom:'jeans',feet:'boots',hat:'beanie'}},
  {name:'Nia', height:1.76, female:true, skin:0x653b28, hair:0x231720, hairStyle:'Hair_Buns', hoodie:0x864479, jeans:0x2f2235, shoe:0xeae2da, outfit:{top:'puffer',bottom:'chinos',feet:'sneakers'}},
  {name:'Ken', height:1.69, skin:0xd8a079, hair:0x77716c, hairStyle:'Hair_SimpleParted', hoodie:0x926135, jeans:0x34312b, shoe:0x40271c, outfit:{top:'crew',bottom:'slacks',feet:'boots'}},
  {name:'Val', height:1.73, female:true, skin:0xb37a5e, hair:0x3b2419, hairStyle:'Hair_BuzzedFemale', hoodie:0x186268, jeans:0x1b3041, shoe:0x1c2022, outfit:{top:'uniform',bottom:'slacks',feet:'boots'}},
  {name:'Mo', height:1.92, skin:0x895135, hair:0x221c18, beard:true, hairStyle:'Hair_Buzzed', hoodie:0x282832, jeans:0x161b22, shoe:0x201c1a, outfit:{top:'tee',bottom:'slacks',feet:'boots'}},
  {name:'June', height:1.64, female:true, skin:0xe3b294, hair:0xb7aea3, hairStyle:'Hair_Long', hoodie:0x913a36, jeans:0x58483a, shoe:0x503629, outfit:{top:'puffer',bottom:'chinos',feet:'boots'}},
  {name:'Rafi', height:1.77, skin:0x985c38, hair:0x271914, beard:true, hoodie:0xe7a829, sleeves:0x384052, jeans:0x374b59, shoe:0x875427, hat:0xe0a12c, outfit:{top:'vest',bottom:'jeans',feet:'boots',hat:'cap'}},
  {name:'Tess', height:1.62, female:true, skin:0xe4ad89, hair:0x713922, hoodie:0x2d7667, jeans:0x647993, shoe:0x722f2c, hat:0xe4aa45, outfit:{top:'hoodie',bottom:'jeans',feet:'sneakers',hat:'beanie'}},
];

const streetPalette = [0x485c73,0x9b4430,0x354431,0xa97835,0x543e56,0x35696d,0x292e36];
export function streetLook(index, persona) {
  const base = CIVILIANS[index % CIVILIANS.length];
  const variant = Math.floor(index / CIVILIANS.length);
  const outfit = {...base.outfit};
  if(persona==='workCrew')return {...base,hoodie:0xe2a929,jeans:0x35424a,shoe:0x282829,hat:undefined,outfit:{top:'vest',bottom:'slacks',feet:'boots',hat:null}};
  if(persona==='cityWorker'||persona==='gardenWorker'||persona==='parcelCarrier')return {...base,hoodie:persona==='gardenWorker'?0x6a8f50:persona==='parcelCarrier'?0x47555d:0xe2a929,jeans:0x35424a,shoe:0x282829,hat:0x404c52,outfit:{top:persona==='cityWorker'?'vest':'crew',bottom:'slacks',feet:'boots',hat:'cap'}};
  if(persona==='mailCarrier')return {...base,hoodie:0x6b8da8,jeans:0x2b4055,shoe:0x22262c,hat:0x304e6b,outfit:{top:'crew',bottom:'slacks',feet:'boots',hat:'cap'}};
  if (persona === 'jogger') Object.assign(outfit,{top:'tee',bottom:'sweats',feet:'sneakers',hat:null});
  if (persona === 'commuter' && variant%2) Object.assign(outfit,{top:'crew',bottom:'chinos',hat:null});
  return {...base, outfit, hoodie:variant ? streetPalette[(index+variant)%streetPalette.length] : base.hoodie,
    glasses:variant%5 === 2 ? 'metal' : undefined, build:variant%4 === 1 ? 'stocky' : undefined};
}

// Stable campaign IDs follow the script even when two contacts share a pedestrian seed.
function castLook(base, height, hoodie, jeans, top, bottom, overrides = {}) {
  const source = CIVILIANS[base];
  return {...source, name:undefined, height, hoodie, jeans, ...overrides,
    outfit: {top, bottom, feet: overrides.feet ?? source.outfit.feet, hat: overrides.headwear}};
}

export const STORY_LOOKS = {
  nico: castLook(4, 1.6764, 0x386ba1, 0xdac5a1, 'tee', 'shorts', {hair:0x29201a}),
  lena: castLook(7, 1.67, 0xcf848a, 0x302d31, 'crew', 'slacks', {hair:0x513527, feet:'sneakers'}),
  rae: castLook(3, 1.71, 0x197a76, 0x252f40, 'crew', 'jeans', {feet:'boots',hair:0x743b29,hairStyle:'Hair_Long'}),
  wes: castLook(0, 1.81, 0x192e49, 0x1a2535, 'crew', 'slacks', {build:'stocky',hair:0x503422,beard:true,glasses:'square',shoe:0x211c19, feet:'boots'}),
  broker: castLook(4, 1.76, 0xeadac0, 0x26232b, 'crew', 'slacks', {hair:0x533832,glasses:'red'}),
  brick: castLook(2, 1.91, 0x202328, 0x88b8dc, 'tee', 'shorts', {build:'stocky',hair:0xa44f24,headwear:'cap',hat:0x252d39,feet:'sneakers'}),
  mick: castLook(8, 1.77, 0x83272a, 0x465b77, 'tee', 'jeans', {feet:'sneakers',hairStyle:'Hair_SimpleParted',glasses:'smoke'}),
  jules: castLook(0, 1.84, 0x99c7de, 0x1d2c42, 'tee', 'slacks', {shoe:0x382820,glasses:'metal',hair:0x55321e,beard:true}),
  hank: castLook(2, 1.88, 0x86532c, 0x3a3932, 'puffer', 'chinos', {build:'stocky',hair:0xd4b273,hairStyle:'Hair_SimpleParted'}),
  zeke: castLook(4, 1.8, 0xedece7, 0x1b2029, 'contrast', 'slacks', {hair:0x201813,glasses:'square',sleeves:0x18191b,feet:'sneakers'}),
  cal: castLook(6, 1.83, 0xe46923, 0x277590, 'tee', 'shorts', {build:'stocky',feet:'sneakers',beard:false}),
  noa: castLook(1, 1.81, 0x213b59, 0x363238, 'puffer', 'chinos', {hair:0xd6b477,hairStyle:'Hair_Long'}),
  callahan: castLook(4, 1.86, 0x343438, 0x202028, 'puffer', 'slacks'),
  brass: castLook(6, 1.87, 0x313232, 0x252427, 'puffer', 'slacks'),
  rival: castLook(8, 1.78, 0xe06b21, 0x454539, 'vest', 'chinos', {headwear:'cap'}),
  customer: castLook(5, 1.7, 0x447368, 0x383331, 'crew', 'jeans'),
};

// Build a jointed human. Forward is local -z, right is +x, up is +y (the root is turned to face the heading).
export function makeHuman(look = CONNOR, {shadows = true, detail = true} = {}) {
  const mat = (c, r = .85, part = 'cloth') => { const m = new THREE.MeshStandardMaterial({color: c, roughness: r}); m.userData.person = part; return m; };
  const top = mat(look.hoodie), legs = mat(look.jeans), skin = mat(look.skin, .7, 'skin'), hair = mat(look.hair, .95), shoe = mat(look.shoe, .6), sole = mat(look.sole ?? CONNOR.sole, .8);
  const trimMats=[],trim=factor=>{const m=mat(new THREE.Color(look.hoodie).multiplyScalar(factor));trimMats.push([m,factor]);return m;};
  const G = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const M = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadows; parent.add(o); return o; };
  const seg = (parent, len, r0, r1, m) => { const g = new THREE.CylinderGeometry(r1, r0, len, 10); g.translate(0, -len / 2, 0); M(parent, g, m); const j = new THREE.SphereGeometry(Math.max(r0, r1) * 1.02, 10, 8); M(parent, j, m); };

  const root = new THREE.Group(), lean = G(root), pelvis = G(lean, 0, .95, 0);
  M(pelvis, new THREE.CapsuleGeometry(.15, .1, 4, 10), legs, 0, 0, 0).scale.set(1.25, .9, .85);
  const spine = G(pelvis, 0, .06, 0);
  const chest = M(spine, new THREE.CapsuleGeometry(.19, .3, 4, 12), top, 0, .3, 0); chest.scale.set(1.12, 1, .72);
  M(spine, new THREE.CylinderGeometry(.2, .16, .12, 12), top, 0, .06, 0).scale.set(1.15, 1, .78);          // hoodie hem
  if (detail) {
    const hood = M(spine, new THREE.TorusGeometry(.1, .045, 6, 14, Math.PI), top, 0, .53, .07); hood.rotation.set(-.4, 0, Math.PI); // hood folded at the nape
    M(spine, new THREE.BoxGeometry(.24, .1, .02), trim(.82), 0, .16, -.145);            // front pocket
    for (const s of [-1, 1]) M(spine, new THREE.CylinderGeometry(.006, .006, .14, 4), mat(0xe8e4da), s * .04, .42, -.15);          // drawstrings
  }
  const neck = G(spine, 0, .55, 0);
  M(neck, new THREE.CylinderGeometry(.055, .065, .1, 10), skin, 0, .04, 0);
  const head = G(neck, 0, .1, 0);
  M(head, new THREE.SphereGeometry(.115, 18, 14), skin, 0, .1, 0).scale.set(.92, 1.08, 1);
  M(head, new THREE.SphereGeometry(.121, 18, 10, 0, TAU, 0, Math.PI * .5), hair, 0, .125, .012).scale.set(.95, 1.05, 1.02);
  if (detail) {
    M(head, new THREE.BoxGeometry(.03, .05, .03), skin, 0, .08, -.115);                                   // nose
    for (const s of [-1, 1]) { M(head, new THREE.SphereGeometry(.014, 8, 6), mat(0x1b1410, .4), s * .04, .115, -.103); M(head, new THREE.SphereGeometry(.025, 8, 6), skin, s * .112, .095, 0); } // eyes, ears
  }
  const arm = side => {
    const shoulder = G(spine, side * .23, .48, 0), upper = G(shoulder);
    seg(upper, .29, .055, .048, top);
    const fore = G(upper, 0, -.29, 0); seg(fore, .26, .046, .038, top);
    M(fore, new THREE.CylinderGeometry(.042, .046, .04, 10), trim(.8), 0, -.25, 0); // cuff
    const hand = G(fore, 0, -.27, 0); M(hand, new THREE.BoxGeometry(.06, .1, .035), skin, 0, -.04, 0);
    return {shoulder, upper, fore, hand};
  };
  const leg = side => {
    const thigh = G(pelvis, side * .095, -.04, 0); seg(thigh, .44, .085, .065, legs);
    const shin = G(thigh, 0, -.44, 0); seg(shin, .42, .06, .05, legs);
    const foot = G(shin, 0, -.43, 0);
    M(foot, new THREE.BoxGeometry(.1, .07, .25), shoe, 0, -.01, -.06);
    M(foot, new THREE.BoxGeometry(.105, .025, .26), sole, 0, -.05, -.06);
    return {thigh, shin, foot};
  };
  const rig = {root, lean, pelvis, spine, neck, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1)};
  // Only the unique cloth materials belonging to this rig change. The joint
  // hierarchy, animation state, geometry, skin and hair remain untouched.
  rig.setWardrobeColors=palette=>{
    if(!palette||![palette.hoodie,palette.jeans,palette.shoe].every(Number.isInteger))return false;
    top.color.setHex(palette.hoodie);legs.color.setHex(palette.jeans);shoe.color.setHex(palette.shoe);
    for(const [m,factor] of trimMats)m.color.copy(top.color).multiplyScalar(factor);
    return true;
  };
  rig.wardrobeColors=()=>({hoodie:top.color.getHex(),jeans:legs.color.getHex(),shoe:shoe.color.getHex()});
  rig.body = lean; // compatibility: old code moved `body`
  return rig;
}

// Two-bone reaching for timed environmental interactions. Works for both
// bone-based and joint-group rigs. The hand tracks the actual moving handle;
// if it is just out of reach the elbow straightens instead of stretching.
export function reachArmTo(arm,point,weight){
  if(!arm?.upper||!arm.fore||!arm.hand||!point||weight<.001)return;
  const U=arm.upper,F=arm.fore,H=arm.hand;
  U.updateWorldMatrix(true,true);
  const shoulder=U.getWorldPosition(new THREE.Vector3()),elbow=F.getWorldPosition(new THREE.Vector3()),hand=H.getWorldPosition(new THREE.Vector3());
  const target=new THREE.Vector3(point.x,point.y,point.z),delta=target.clone().sub(shoulder),len=delta.length();
  const a=shoulder.distanceTo(elbow),b=elbow.distanceTo(hand);if(len<1e-4||a<1e-4||b<1e-4)return;
  const d=clamp(len,Math.abs(a-b)+.001,a+b-.001),dir=delta.normalize(),along=(a*a-b*b+d*d)/(2*d);
  let pole=new THREE.Vector3(0,-1,0);pole.addScaledVector(dir,-pole.dot(dir));
  if(pole.lengthSq()<.001){pole=elbow.clone().sub(shoulder);pole.addScaledVector(dir,-pole.dot(dir));}
  if(pole.lengthSq()<.001)pole.set(1,0,0);pole.normalize();
  const wantElbow=shoulder.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  const wantHand=shoulder.clone().addScaledVector(dir,d);
  const turn=(joint,child,want)=>{
    const base=joint.getWorldPosition(new THREE.Vector3()),from=child.getWorldPosition(new THREE.Vector3()).sub(base).normalize(),to=want.clone().sub(base).normalize();
    const q=new THREE.Quaternion().setFromUnitVectors(from,to),parent=joint.parent.getWorldQuaternion(new THREE.Quaternion()),world=joint.getWorldQuaternion(new THREE.Quaternion());
    joint.quaternion.copy(parent.invert().multiply(q.multiply(world)));joint.updateMatrixWorld(true);
  };
  const u0=U.quaternion.clone(),f0=F.quaternion.clone();
  turn(U,F,wantElbow);turn(F,H,wantHand);
  U.quaternion.slerp(u0,1-weight); F.quaternion.slerp(f0,1-weight);U.updateMatrixWorld(true);
}

// The animator. Call update(dt, s) once per frame with the character's state:
// {speed, run (0..1 target), grounded, vz, swimming, heading, blocked, aiming}
export class Animator {
  constructor(rig, {seed = 1, walk = 2.1, run = 6.2} = {}) {
    this.r = rig; this.walk = walk; this.runSpeed = run; this.p = seed % TAU; this.t = seed * 3.1;
    this.s = {speed: S(), lean: S(), bank: S(), land: S(), runMix: S(), idleLook: S(), stumble: S(), swim: S(), air: S()};
    this.lastSpeed = 0; this.lastHeading = null; this.wasGrounded = true; this.lookTimer = 2; this.lookTarget = 0; this.fallV = 0;
  }
  update(dt, st) {
    if (dt <= 0) return;
    const r = this.r, s = this.s; this.t += dt;
    const speed = spring(s.speed, st.speed, .12, dt);
    const accel = clamp((st.speed - this.lastSpeed) / dt, -20, 20); this.lastSpeed = st.speed;
    let turn = 0; if (this.lastHeading != null) { let d = st.heading - this.lastHeading; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = d / dt; } this.lastHeading = st.heading;
    const runMix = spring(s.runMix, clamp((speed - this.walk * 1.15) / (this.runSpeed * .6 - this.walk), 0, 1), .25, dt);
    const move = clamp(speed / this.walk, 0, 1);                                     // 0 standing .. 1 walking
    // Gait: steps per second from stride length (walk ~0.7 m per step, run ~1.5 m per step).
    const stepLen = .62 + .1 * move + .85 * runMix, cadence = speed / stepLen;      // steps per second
    this.p = (this.p + dt * cadence * Math.PI) % TAU;                                // one cycle = two steps
    const p = this.p, sinP = Math.sin(p), cosP = Math.cos(p);
    // Air and landing.
    const inAir = !st.grounded && !st.swimming;
    if (inAir) this.fallV = Math.min(this.fallV, st.vz);
    if (st.grounded && !this.wasGrounded) { s.land.v -= clamp(-this.fallV * .07, .05, .9); this.fallV = 0; }
    this.wasGrounded = st.grounded || st.swimming;
    const land = spring(s.land, 0, .18, dt);                                          // negative = crouched by an impact
    const air = spring(s.air, inAir ? 1 : 0, .12, dt);
    // Balance: lean into acceleration and running, bank into turns; stumble when blocked at speed.
    if (st.blocked && speed > 1.6 && s.stumble.x < .2) s.stumble.v += 4 * clamp(speed / 6, .4, 1);
    const stumble = spring(s.stumble, 0, .35, dt);
    const leanT = clamp(-.05 * move - .2 * runMix - accel * .03, -.45, .3) + stumble * .5;
    const leanA = spring(s.lean, leanT, .22, dt);
    const bank = spring(s.bank, clamp(turn * speed * .045, -.32, .32), .2, dt);
    const swim = spring(s.swim, st.swimming ? 1 : 0, .3, dt);

    // Legs. Walking: thigh swing ±(.32..), knee flexes in swing (max at passing), small stance flex.
    const A = (.18 + .2 * move) * (1 - runMix) + .62 * runMix;                     // thigh amplitude
    const legPose = (L, ph) => {
      const sP = Math.sin(ph), cP = Math.cos(ph);
      const swingPhase = Math.max(0, cP);                                             // thigh moving forward
      const stance = Math.max(0, -cP);
      let thigh = A * sP * move + (runMix * .12);
      let knee = -(.06 + (.55 * (1 - runMix) + 1.5 * runMix) * swingPhase ** 1.6 * move + .18 * stance * Math.sin(ph * 2) ** 2 * move);
      // standing: a relaxed, slightly bent knee; idle weight shift loads one leg
      // air: tuck; landing: both knees absorb
      thigh = thigh * (1 - air) + air * (L ? .55 : .2) + land * -1.0;
      knee = knee * (1 - air) + air * (L ? -1.1 : -.55) + land * 2.0;
      // swimming: flutter kick, legs trailing straight behind
      thigh = thigh * (1 - swim) + swim * (Math.sin(this.t * 7 + (L ? 0 : Math.PI)) * .28);
      knee = knee * (1 - swim) + swim * (-.12 - .12 * Math.max(0, Math.sin(this.t * 7 + (L ? .6 : Math.PI + .6))));
      return [thigh, knee];
    };
    // Idle weight shift: every ~7 s the weight moves onto one leg (that knee locks, the other relaxes).
    const idle = 1 - move, shift = Math.sin(this.t * .9) * idle;
    const [tL, kL] = legPose(true, p), [tR, kR] = legPose(false, p + Math.PI);
    const legs = [[r.legL, tL, kL + idle * (-.05 - .1 * Math.max(0, -shift))], [r.legR, tR, kR + idle * (-.05 - .1 * Math.max(0, shift))]];
    for (const [l, th, kn] of legs) {
      l.thigh.rotation.x = th; l.shin.rotation.x = kn;
      l.foot.rotation.x = clamp(-(th + kn) * (1 - swim) + swim * .9, -1, 1.2); // feet level; pointed when swimming
    }
    r.legL.thigh.rotation.z = -.03 - idle * .02 * shift; r.legR.thigh.rotation.z = .03 - idle * .02 * shift;
    // Pelvis: bob (walk: low at contact; run: low at mid-stance), side drop, twist; idle sway.
    const bobAmp = (.025 * move) * (1 - runMix) + .05 * runMix;
    const bob = bobAmp * ((1 - runMix) * Math.cos(2 * p) - runMix * Math.cos(2 * p)) - .03 * move - .05 * runMix;
    r.pelvis.position.y = .95 + bob * (1 - swim) + land * .35 - air * .05;
    r.pelvis.position.x = idle * .035 * shift;
    r.pelvis.rotation.z = (.06 * cosP * move * (1 - .5 * runMix)) + idle * .035 * shift;
    r.pelvis.rotation.y = (.1 * move + .12 * runMix) * sinP;
    r.pelvis.rotation.x = 0;
    // Spine: counter-twist, lean, breathing.
    const breathe = Math.sin(this.t * (1.6 + 2.2 * runMix));
    r.spine.rotation.y = -r.pelvis.rotation.y * 1.4;
    r.spine.rotation.x = leanA * (1 - swim) - air * .1;
    r.spine.rotation.z = -r.pelvis.rotation.z * .6;
    r.spine.scale.set(1, 1 + .012 * breathe * (.5 + idle), 1 + .02 * breathe * idle);
    r.lean.rotation.z = bank * (1 - swim);
    r.lean.rotation.x = -1.4 * swim;                                                 // lying in the water
    // Arms: opposite to the legs, elbows bend with speed; idle hang with a slight forward bend.
    const armA = (.22 + .18 * move) * move * (1 - runMix) + .75 * runMix;
    const armPose = (a, side, ph) => {
      const sP = Math.sin(ph);
      let sh = -armA * sP + .05 + .15 * runMix;
      let el = .18 + .2 * move + 1.15 * runMix + Math.max(0, -sP) * (.2 + .3 * runMix) * move;
      let ab = side * (.08 + .05 * runMix);
      // air: arms rise outward for balance; stumble: arms flung out
      sh = sh * (1 - air) + air * .35; ab = ab + side * air * .55 + side * stumble * 1.4; el = el * (1 - air) + air * .5 + stumble * .4;
      // swimming: front crawl, full circle with a high-elbow recovery
      if (swim > .01) {
        const c = (this.t * 2.2 + (side > 0 ? Math.PI : 0)) % TAU;                  // stroke phase
        const crawlSh = Math.PI - c, crawlEl = c > Math.PI ? .9 * Math.sin(c - Math.PI) : .15;
        sh = sh * (1 - swim) + swim * crawlSh; el = el * (1 - swim) + swim * crawlEl; ab = ab * (1 - swim) + swim * side * .25;
      }
      a.upper.rotation.set(sh, 0, ab); a.fore.rotation.x = el; a.hand.rotation.x = .1 + .2 * runMix;
      a.shoulder.position.y = .48 + .006 * breathe * idle;
    };
    armPose(r.armL, -1, p + Math.PI); armPose(r.armR, 1, p);
    if (st.aiming) { r.armR.upper.rotation.set(1.45, 0, .05); r.armR.fore.rotation.x = .1; r.armL.upper.rotation.set(1.25, 0, .45); r.armL.fore.rotation.x = .6; r.spine.rotation.y += .15; }
    // Original fallback pose: reach toward the handle, lift the outside
    // leg, fold at the hips, sit and turn with the vehicle trajectory.
    if(st.carAction){
      const c=st.carAction,reach=Math.max(c.reach,c.pull)*(1-c.seat), bend=Math.min(1,c.bend), sit=c.seat;
      r.pelvis.position.y-=.53*sit+.24*bend*(1-sit);
      r.legL.thigh.rotation.x+=1.24*sit+.70*c.step*(1-sit);
      r.legR.thigh.rotation.x+=1.24*sit+.2*bend*(1-sit);
      r.legL.shin.rotation.x-=1.38*sit+.84*c.step*(1-sit);
      r.legR.shin.rotation.x-=1.38*sit+.4*bend*(1-sit);
      r.spine.rotation.x-=.42*bend;
      r.armR.upper.rotation.x=1.15*reach+.52*sit;r.armR.fore.rotation.x=.24+.45*sit;
      r.armL.upper.rotation.x=.52*sit+.22*bend+.6*c.pull;r.armL.fore.rotation.x=.24+.45*sit;
    }else if(st.equipProgress!=null&&!st.swimming&&st.grounded){
      const t=Math.sin(Math.PI*st.equipProgress);
      r.armR.upper.rotation.x=r.armR.upper.rotation.x*(1-t)-.30*t;
      r.armR.upper.rotation.z=.3*t;r.armR.fore.rotation.x=.2+1.20*t;
      r.armL.upper.rotation.x+=.42*t;r.spine.rotation.y+=.16*t;
    }
    // Head: stays level (counters the lean and bank); glances around when standing.
    if ((this.lookTimer -= dt) <= 0) { this.lookTimer = 3 + (Math.sin(this.t * 12.9898) * .5 + .5) * 5; this.lookTarget = idle > .8 ? (Math.sin(this.t * 78.233) * .55) : 0; }
    const look = spring(s.idleLook, idle > .8 ? this.lookTarget : 0, .45, dt);
    r.neck.rotation.x = -(r.spine.rotation.x) * .75 * (1 - swim) + swim * .9 + .04;
    r.neck.rotation.z = -(r.lean.rotation.z + r.pelvis.rotation.z + r.spine.rotation.z) * .8;
    const breath = swim > .5 && Math.floor(this.t * 2.2 / TAU) % 3 === 0 ? Math.sin(((this.t * 2.2) % TAU) / 2) * .9 : 0; // breathe every third stroke
    r.neck.rotation.y = -r.spine.rotation.y * .7 + look + breath;
    if(st.carAction?.handle){
      const c=st.carAction;reachArmTo(r.armR,c.handle,c.reach*(1-c.seat));reachArmTo(r.armL,c.handle,c.pull);
    }
    // The root only needs vertical placement from the caller; swimming tips the whole body forward.
    return {swim, cadence};
  }
}
