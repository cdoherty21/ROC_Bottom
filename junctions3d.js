// Traffic lights and stop signs drawn at the junctions that Traffic (gameplay.js) controls: mapped
// municipal supports take priority, otherwise one representative post per
// approach, on the right-hand corner before the junction, facing oncoming traffic. Only junctions near
// the player are built (pooled by junction + approach); lamp states follow signalFor() every frame, so
// what the player sees is exactly what traffic obeys. Generic shapes and colours (US-style 3-lamp heads,
// red octagon stop signs); municipal pole positions are surveyed; unsupported head geometry is estimated. Street-name blades carry the
// OSM names of the streets that meet there (mast arms: the cross street, facing the driver; stop posts: both
// streets, crossed on top). Blue downtown and green everywhere else (the owner, December 31, 2026), with a white border; the
// sign positions, sizes and lettering are estimates, not a survey of the real signs. Pedestrian heads (white
// walking figure, flashing orange hand with a countdown, steady hand) follow walkSignal(), the same phase the
// game's pedestrians cross on: one faces across the cross street, one across the approach. ONE WAY and DO NOT
// ENTER signs stand where OSM one-way streets meet a junction (onewaySigns()).
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {junction, signalFor, crossName, bladeText, walkSignal, axisOf, onewaySigns, stopsApproach, approachControl} from './gameplay.js?v=5abae64f22';
import {PROPS} from './reference_looks.js?v=5abae64f22';
import {observedAt} from './street_asset_core.js?v=5abae64f22';
import {FINISH, armLayout, chance, downtown, routePlate, signsFor, planLocalSigns, localSignMount, LOCAL_SIGN_MOUNT} from './signal_detail.js?v=5abae64f22';
import {NIGHT} from './weather.js?v=5abae64f22';

const POLE = new THREE.MeshStandardMaterial({color: 0x2b2e31, metalness: .6, roughness: .45});
const LAMP = {red: [0xff2a1a, 0x3a0b08], yellow: [0xffb020, 0x3a2a08], green: [0x2dff8a, 0x08301c]};
const lampMat = {};
for (const [k, [on, off]] of Object.entries(LAMP)) {
  lampMat[k + 'On'] = new THREE.MeshStandardMaterial({color: on, emissive: on, emissiveIntensity: 3.2, roughness: .3});
  lampMat[k + 'Off'] = new THREE.MeshStandardMaterial({color: off, emissive: 0x000000, roughness: .3});
}
const STOP = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#b5121b'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); } g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 38px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const stopMat = new THREE.MeshStandardMaterial({map: STOP, transparent: true, alphaTest: .5, roughness: .5, side: THREE.DoubleSide});
const yieldMat=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  g.fillStyle='#bb2025';g.beginPath();g.moveTo(2,9);g.lineTo(126,9);g.lineTo(64,124);g.closePath();g.fill();
  g.fillStyle='#f4f2ee';g.beginPath();g.moveTo(22,21);g.lineTo(106,21);g.lineTo(64,99);g.closePath();g.fill();
  g.fillStyle='#b51c23';g.textAlign='center';g.font='bold 23px Arial';g.fillText('YIELD',64,52);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,transparent:true,alphaTest:.5,roughness:.5,side:THREE.DoubleSide});})();
const GEO = {pole: new THREE.CylinderGeometry(.07, .09, 1, 8), lamp: new THREE.CircleGeometry(.12, 14), sign: new THREE.PlaneGeometry(.76, .76)};


const BLADE = new THREE.MeshStandardMaterial({color: 0x9ea2a6, metalness: .5, roughness: .5}); // plain aluminium back
const bladeMats = new Map();
// A blade of height h metres with `text`; returns {mat, w} (width fitted to the lettering, like real blades).
function bladeFace(text, h, blue = true) {
  const w = Math.max(.6, Math.min(h > .3 ? 3.6 : 1.8, (.8 + .42 * text.length) * h)); // about one cap height per letter; mast-arm blades longer
  const key = text + '|' + w.toFixed(2) + (blue ? '' : '|green');
  if (!bladeMats.has(key)) {
    const c = document.createElement('canvas'); c.height = 96; c.width = Math.min(2048, Math.round(96 * w / h)); const g = c.getContext('2d');
    g.fillStyle = blue ? '#1b4e9b' : '#0c6b45'; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(5, 5, c.width - 10, c.height - 10);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 62; do { g.font = `600 ${size}px Arial, Helvetica, sans-serif`; size -= 2; } while (g.measureText(text).width > c.width - 30 && size > 24);
    g.fillText(text, c.width / 2, c.height / 2 + 3);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    bladeMats.set(key, new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1}));
  }
  return {mat: bladeMats.get(key), w};
}
// A blade group centred on its origin, lettering on local +z; double-sided shows the name on both faces.
function blade(text, h, double, blue = true) {
  const g = new THREE.Group(), {mat, w} = bladeFace(text, h, blue);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); front.position.z = .012; g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), double ? mat : BLADE); back.position.z = -.012; back.rotation.y = Math.PI; g.add(back);
  g.userData.text = text; g.name = 'street-blade'; return g;
}

// Pedestrian signal faces: one canvas per shown state ('walk', 'dont', 'off', or a countdown number with the hand).
const pedMats = new Map();
function pedFace(key) {
  if (pedMats.has(key)) return pedMats.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#0b0b0a'; g.fillRect(0, 0, 128, 128);
  const n = Number(key), hand = key === 'dont' || n > 0, walk = key === 'walk';
  if (walk) { // walking figure, lunar white
    g.fillStyle = '#eef3f2'; g.beginPath(); g.arc(64, 26, 10, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#eef3f2'; g.lineCap = 'round'; g.lineWidth = 11;
    g.beginPath(); g.moveTo(62, 42); g.lineTo(58, 76); g.moveTo(58, 76); g.lineTo(42, 108); g.moveTo(58, 76); g.lineTo(76, 106); g.moveTo(61, 50); g.lineTo(42, 70); g.moveTo(61, 50); g.lineTo(82, 66); g.stroke();
  }
  if (n < 0) { g.fillStyle = '#ff7a1a'; g.font = 'bold 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(-n), 94, 68); } // countdown while the hand blinks off
  else if (hand) { // raised hand, Portland orange; the countdown beside it when flashing
    const x = n > 0 ? 34 : 64; g.fillStyle = '#ff7a1a';
    g.beginPath(); g.roundRect(x - 20, 52, 40, 46, 10); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(x - 20 + i * 10.5, 22 + (i === 0 || i === 3 ? 8 : 0), 8.5, 40, 4); g.fill(); }
    g.beginPath(); g.roundRect(x + 14, 58, 18, 9, 4); g.fill();
    if (n > 0) { g.font = 'bold 64px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 94, 68); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const lit = key !== 'off'; // the face texture is its own glow (black where unlit)
  const m = new THREE.MeshStandardMaterial({map: t, emissiveMap: lit ? t : null, emissive: lit ? 0xffffff : 0, emissiveIntensity: lit ? 1.6 : 0, roughness: .4});
  pedMats.set(key, m); return m;
}
const PED_FACE = new THREE.PlaneGeometry(.3, .3);

// ONE WAY (black plate, white arrow, arrow = local +x) and DO NOT ENTER (red disc, white bar), drawn once.
const regMats = {};
// Committed one-way plates (reference_looks.js PROPS, placed from a reference view) win over generated ones nearby.
const PLACED_ONEWAY = PROPS.filter(p => p.kind === 'street_sign' && p.oneway);
const nearPlaced = sg => sg.kind === 'one_way' && PLACED_ONEWAY.some(p => Math.hypot(p.x - sg.x, p.y - sg.y) < 6);
function regMat(kind) {
  if (regMats[kind]) return regMats[kind];
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (kind === 'do_not_enter') {
    c.width = c.height = 128; g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#c8102e'; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.fillRect(20, 56, 88, 16); g.font = 'bold 15px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('DO NOT', 64, 42); g.fillText('ENTER', 64, 97);
  } else { // one_way_r: arrow to the right; one_way_l: to the left (the back face, so both point the same way in the world)
    c.width = 256; c.height = 86; g.fillStyle = '#111'; g.fillRect(0, 0, 256, 86); g.fillStyle = '#fff';
    g.save(); if (kind === 'one_way_l') { g.translate(256, 0); g.scale(-1, 1); }
    g.beginPath(); g.moveTo(10, 24); g.lineTo(186, 24); g.lineTo(186, 8); g.lineTo(248, 43); g.lineTo(186, 78); g.lineTo(186, 62); g.lineTo(10, 62); g.closePath(); g.fill(); g.restore();
    g.fillStyle = '#111'; g.font = 'bold 31px Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('ONE WAY', kind === 'one_way_l' ? 140 : 116, 44);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return regMats[kind] = new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1});
}
const collarGeometry=new THREE.CylinderGeometry(.86,1,.135,12);
const concrete=new THREE.MeshStandardMaterial({color:0x87857c,roughness:.87});
function collar(group,radius){
  const seat=new THREE.Mesh(collarGeometry,concrete);
  seat.scale.set(radius,1,radius);
  seat.receiveShadow=true;
  group.add(seat);
}
const REG = {pole: new THREE.CylinderGeometry(.035, .035, 1, 6), oneway: new THREE.PlaneGeometry(.9, .3), dne: new THREE.CircleGeometry(.38, 24)};
// sign: one of onewaySigns(); returns a group placed in three.js space.
function regSign(sign, groundAt) {
  const g = new THREE.Group(), pole = new THREE.Mesh(REG.pole, POLE); pole.scale.y = 2.6; pole.position.y = 1.3; g.add(pole); collar(g,.12);
  if (sign.kind === 'one_way') {
    const f = new THREE.Mesh(REG.oneway, regMat('one_way_r')); f.position.set(0, 2.35, .03); g.add(f);
    const b = new THREE.Mesh(REG.oneway, regMat('one_way_l')); b.position.set(0, 2.35, -.03); b.rotation.y = Math.PI; g.add(b);
    g.rotation.y = sign.heading;                                       // local +x (the arrow) along the one-way
  } else {
    const f = new THREE.Mesh(REG.dne, regMat('do_not_enter')); f.position.set(0, 2.2, .03); g.add(f);
    const b = new THREE.Mesh(REG.dne, BLADE); b.position.set(0, 2.2, -.03); b.rotation.y = Math.PI; g.add(b);
    g.rotation.y = Math.atan2(Math.cos(sign.heading), -Math.sin(sign.heading)); // local +z (the face) looks along heading
  }
  for (const o of g.children) o.castShadow = true;
  g.position.set(sign.x, groundAt(sign.x, sign.y), -sign.y); g.name = sign.kind; return g;
}
// ---- Signal hardware, merged: everything on a pole that never changes is one mesh with painted vertices.
const KITMAT = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .52, metalness: .18});
const BULB = new THREE.MeshStandardMaterial({color: 0xe9e6d8, emissive: 0xffdca0, emissiveIntensity: 0, roughness: .2});
const flatOf = new Map(), tint = new THREE.Color(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, m, hex) {
    if (!flatOf.has(geo)) flatOf.set(geo, geo.index ? geo.toNonIndexed() : geo);
    const g = flatOf.get(geo), P = g.attributes.position, N = g.attributes.normal, v = new THREE.Vector3(), k = new THREE.Matrix3().getNormalMatrix(m); tint.set(hex);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(k).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(tint.r, tint.g, tint.b); }
  }
  box(x, y, z, w, h, d, hex, base = null) { const m = new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z); this.add(UNIT.box, base ? base.clone().multiply(m) : m, hex); }
  rod(a, b, r0, r1, hex, base = null) { // round bar from a to b, r0 at a
    const d = b.clone().sub(a), L = d.length(); if (L < .001) return;
    const g = rodGeo(r1 / r0), m = new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(r0, L, r0)); this.add(g, base ? base.clone().multiply(m) : m, hex);
  }
  mesh(mat = KITMAT) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); if (mat === KITMAT) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, mat); m.castShadow = mat === KITMAT; m.receiveShadow = true; m.userData.own = true; return m;
  }
}
const UNIT = {box: new THREE.BoxGeometry(1, 1, 1), visor: new THREE.CylinderGeometry(.14, .14, .2, 12, 1, true, Math.PI * .78, Math.PI * 1.44).rotateX(Math.PI / 2).rotateZ(Math.PI), bell: new THREE.CylinderGeometry(.055, .19, .3, 10), bulb: new THREE.SphereGeometry(.15, 10, 7).scale(1, 1.35, 1)};
UNIT.visor = (() => { const a = UNIT.visor.toNonIndexed(), P = a.attributes.position.array, N = a.attributes.normal.array, p = [...P], n = [...N]; // seen from inside too
  for (let i = 0; i < P.length; i += 9) for (const k of [0, 2, 1]) { p.push(P[i + k * 3], P[i + k * 3 + 1], P[i + k * 3 + 2]); n.push(-N[i + k * 3], -N[i + k * 3 + 1], -N[i + k * 3 + 2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
const rods = new Map(), rodGeo = k => { const q = Math.round(k * 20) / 20; if (!rods.has(q)) rods.set(q, new THREE.CylinderGeometry(q, 1, 1, 9)); return rods.get(q); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Three-lamp head in frame `m` (faces +z, centred): yellow body on a black plate with a yellow edge, long black visors.
function headParts(kit, m, plate = true) {
  if (plate) { kit.box(0, 0, -.16, .75, 1.41, .02, FINISH.edge, m); kit.box(0, 0, -.146, .6, 1.26, .022, FINISH.plate, m); }
  for (const y of [.3, 0, -.3]) { kit.box(0, y, -.02, .33, .285, .24, FINISH.yellow, m); kit.add(UNIT.visor, m.clone().multiply(M4.makeTranslation(0, y, .2)), FINISH.plate); }
  kit.box(0, 0, -.2, .05, 1.5, .05, FINISH.grey, m);
}
// Lamp discs of one or more heads that change together: one mesh per colour. frames: head matrices.
function lampMeshes(parent, frames) {
  const lamps = {};
  ['red', 'yellow', 'green'].forEach((k, i) => { const c = new Kit(); for (const m of frames) c.add(GEO.lamp, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, .3 - i * .3, .106)), 0xffffff); const l = c.mesh(lampMat[k + 'Off']); l.castShadow = false; parent.add(l); lamps[k] = [l]; });
  return lamps;
}
// Walk signal: yellow box with a black hood; the lit face is separate because it changes.
function walkHead(kit, parent, m) {
  kit.box(0, 0, .25, .4, .4, .2, FINISH.yellow, m); kit.box(0, .19, .4, .38, .03, .12, FINISH.plate, m); for (const s of [-1, 1]) kit.box(s * .185, 0, .4, .025, .36, .12, FINISH.plate, m); kit.box(0, 0, .12, .09, .09, .12, FINISH.plate, m);
  const f = new THREE.Mesh(PED_FACE, pedFace('off')); f.applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, .356))); parent.add(f); return f;
}
// Push button and its instruction plate, on the pole face that looks along +z of `m` (m at ground level).
function pushButton(kit, m, r) {
  kit.box(0, 1.06, r + .035, .11, .17, .07, FINISH.button, m); kit.box(0, 1.05, r + .078, .05, .05, .02, FINISH.plate, m); kit.box(0, 1.36, r + .012, .2, .36, .012, FINISH.white, m);
  for (const y of [1.47, 1.39, 1.31]) { kit.box(-.055, y, r + .02, .045, .045, .004, y > 1.45 ? FINISH.grey : 0xd8702a, m); kit.box(.035, y, r + .02, .09, .02, .004, FINISH.plate, m); }
}
// Small detector camera under an arm, with the loop of cable the photographs show.
function camera(kit, m) {
  kit.box(0, .02, 0, .1, .1, .1, FINISH.grey, m); kit.box(0, -.1, 0, .05, .14, .05, FINISH.plate, m); kit.box(0, -.2, .05, .1, .1, .26, FINISH.plate, m); kit.box(0, -.14, .06, .13, .015, .32, FINISH.plate, m);
  let a = V(0, -.2, -.08); for (let i = 1; i <= 8; i++) { const t = i / 8, b = V(.46 * t, -.2 - .28 * Math.sin(Math.PI * t) + .16 * t, -.08); kit.rod(a, b, .011, .011, FINISH.plate, m); a = b; }
}
// Curved davit with a teardrop lamp, from the pole top; reaches along local -x.
function davit(kit, bulbs, m, y, reach = 1.9) {
  let a = V(0, y - .35, 0); const at = t => V(-reach * t, y - .35 + .95 * Math.sin(t * Math.PI / 2), 0);
  for (let i = 1; i <= 7; i++) { const b = at(i / 7); kit.rod(a, b, .045, .04, FINISH.black, m); a = b; }
  a = V(0, y - 1.05, 0); for (let i = 1; i <= 4; i++) { const t = i / 4, b = V(-reach * .52 * t, y - 1.05 + 1.33 * Math.sin(t * Math.PI / 2 * .93), 0); kit.rod(a, b, .028, .028, FINISH.black, m); a = b; }
  kit.rod(V(-reach, y + .6, 0), V(-reach, y + .42, 0), .035, .035, FINISH.black, m); kit.add(UNIT.bell, m.clone().multiply(new THREE.Matrix4().makeTranslation(-reach, y + .28, 0)), FINISH.black);
  bulbs.add(UNIT.bulb, m.clone().multiply(new THREE.Matrix4().makeTranslation(-reach, y + .06, 0)), 0xffffff);
}
const bulbMesh = b => { const m = b.mesh(BULB); m.castShadow = false; return m; };

// LEFT / RIGHT turn ONLY sign and the TO 490 route plates, drawn once.
function onlyMat(side) {
  const key = 'only_' + side; if (regMats[key]) return regMats[key];
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 160; g.fillStyle = '#f2f3f1'; g.fillRect(0, 0, 128, 160); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(6, 6, 116, 148); g.fillStyle = '#111';
  g.save(); if (side === 'right') { g.translate(128, 0); g.scale(-1, 1); } g.lineWidth = 15; g.beginPath(); g.moveTo(86, 112); g.lineTo(86, 78); g.quadraticCurveTo(84, 50, 52, 46); g.stroke(); g.beginPath(); g.moveTo(22, 42); g.lineTo(58, 20); g.lineTo(54, 70); g.closePath(); g.fill(); g.restore();
  g.font = 'bold 32px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ONLY', 64, 144); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return regMats[key] = new THREE.MeshStandardMaterial({map: t, roughness: .45, metalness: .1});
}
function routeMat(route) {
  const key = 'route_' + route; if (regMats[key]) return regMats[key];
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 256; g.clearRect(0, 0, 128, 256); g.fillStyle = '#1b4e9b'; g.fillRect(24, 4, 80, 42); g.fillRect(28, 190, 72, 62); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 32px Arial, sans-serif'; g.fillText('TO', 64, 26);
  g.fillStyle = '#fff'; const shield = k => { g.beginPath(); g.moveTo(64 - 58 * k, 78); g.quadraticCurveTo(64 - 62 * k, 150, 64, 118 + 66 * k); g.quadraticCurveTo(64 + 62 * k, 150, 64 + 58 * k, 78); g.lineTo(64 + 50 * k, 118 - 64 * k); g.quadraticCurveTo(64, 118 - 48 * k, 64 - 50 * k, 118 - 64 * k); g.closePath(); g.fill(); }; shield(1); g.fillStyle = '#1b4e9b'; shield(.92); g.save(); g.beginPath(); g.rect(0, 50, 128, 30); g.clip(); g.fillStyle = '#b3202c'; shield(.92); g.restore();
  g.fillStyle = '#fff'; g.font = 'bold 48px Arial, sans-serif'; g.fillText(route, 64, 122); g.fillRect(58, 212, 12, 32); g.beginPath(); g.moveTo(42, 220); g.lineTo(64, 196); g.lineTo(86, 220); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return regMats[key] = new THREE.MeshStandardMaterial({map: t, transparent: true, alphaTest: .4, roughness: .45, metalness: .1});
}
const PLATE = {only: new THREE.PlaneGeometry(.62, .78), route: new THREE.PlaneGeometry(.62, 1.24)};
function plate(parent, geo, mat, m, back) { const f = new THREE.Mesh(geo, mat); f.applyMatrix4(m); parent.add(f); if (back) back.box(0, 0, -.012, geo.parameters.width, geo.parameters.height, .008, FINISH.grey, m); return f; }

function signalPost(armLen, cross = '', edge = null, at = null) {
  const g = new THREE.Group(), kit = new Kit(), bulbs = new Kit(), I = new THREE.Matrix4(), town = at && downtown(at.x, at.y), col = town ? FINISH.black : 0x2b2e31, arm = 5.75, lit = town && chance(at.x, at.y, 1) < .75, top = lit ? 8.1 : arm + .55;
  kit.rod(V(0, 0, 0), V(0, top, 0), .135, .085, col); kit.rod(V(0, .04, 0), V(0, .42, 0), .235, .16, col); kit.box(0, .03, 0, .46, .05, .46, col); kit.box(0, arm, 0, .26, .3, .26, col); collar(g, .3);
  const w = cross ? bladeFace(cross, .4).w : 0, lay = armLayout(armLen, w), only = edge ? signsFor(edge, cross) : {}, end = only.left ? lay.tip : lay.far + .35;
  kit.rod(V(0, arm, 0), V(-end, arm + .16, 0), .085, .05, col); const on = x => arm + .16 * x / end;
  const frames = [V(-lay.far, on(lay.far), .24), lay.near ? V(-lay.near, on(lay.near), .24) : V(-.02, 3.75, .32)].map(p => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)); frames.forEach(m => headParts(kit, m)); g.userData.lamps = lampMeshes(g, frames);
  if (cross) { const b = blade(cross, .4, false, !at || town); b.position.set(-lay.name.x, on(lay.name.x) + (lay.name.between ? 0 : .98), .12); g.add(b); if (!lay.name.between) for (const s of [-1, 1]) kit.rod(V(-lay.name.x + s * w * .3, on(lay.name.x), 0), V(-lay.name.x + s * w * .3, on(lay.name.x) + 1.1, .06), .02, .02, FINISH.grey); }
  if (only.left) plate(g, PLATE.only, onlyMat('left'), new THREE.Matrix4().makeTranslation(-lay.only, on(lay.only) + .1, .12), kit);
  if (only.right) plate(g, PLATE.only, onlyMat('right'), new THREE.Matrix4().makeTranslation(0, 3., .2), kit);
  camera(kit, new THREE.Matrix4().makeTranslation(-Math.max(.55, (lay.near || 1.4) - .75), on(.7) - .06, 0)); if (at && chance(at.x, at.y, 2) < .3) { kit.box(.02, top - .9, .17, .16, .2, .16, FINISH.white); kit.box(.02, top - 1.1, .2, .12, .16, .12, FINISH.white); }
  const route = edge && routePlate(edge, cross); if (route) plate(g, PLATE.route, routeMat(route.route), new THREE.Matrix4().makeTranslation(0, 3.05, .17), null);
  if (lit) { davit(kit, bulbs, I, top); g.add(bulbMesh(bulbs)); }
  // Walk signals: local -z looks across the cross street (people walking along this approach), -x across the approach.
  g.userData.ped = [Math.PI, -Math.PI / 2].map(r => { const m = new THREE.Matrix4().makeRotationY(r); pushButton(kit, m, .125); return walkHead(kit, g, m.clone().setPosition(0, 2.6, 0)); });
  g.add(kit.mesh()); return g;
}
function stopPost(own = '', cross = '', blue = true, giveWay=false) {
  const g = new THREE.Group(), pole = new THREE.Mesh(GEO.pole, POLE); pole.scale.set(.6, 2.4, .6); pole.position.y = 1.2; g.add(pole); collar(g,.145);
  const s = new THREE.Mesh(GEO.sign, giveWay?yieldMat:stopMat); s.position.set(0, 2.25, .06); g.add(s);
  if (own || cross) { pole.scale.y = 3.1; pole.position.y = 1.55; }
  if (cross) { const b = blade(cross, .22, true, blue); b.position.y = 2.88; g.add(b); }                         // faces the approach: the street ahead
  if (own) { const b = blade(own, .22, true, blue); b.position.y = 3.13; b.rotation.y = Math.PI / 2; g.add(b); }  // along the approach: this street
  return g;
}

// Code-built municipal signal models. The County survey fixes support positions and mounting type; height, exact wire sag,
// head arrangement, lamps, cameras and finish remain representative (see signal_detail.mjs).
function surveyedJunction(plan, groundAt, ctl) {
  const g = new THREE.Group(), kit = new Kit(), bulbs = new Kit(), O = plan.site, town = downtown(O.x, O.y), col = town ? FINISH.black : FINISH.steel; g.name = 'County signal ' + plan.site.name; g.userData.sourceId = plan.site.id; g.userData.heads = [];
  const ox = plan.poles[0].x, oy = plan.poles[0].y; g.position.set(ox, 0, -oy);                 // small local numbers, no jitter far from the map's origin
  const at = (x, y, h) => V(x - ox, h, oy - y), anchors = new Map(), tops = new Map(), lampDone = new Set();
  for (const p of plan.poles) {
    const wire = p.type === 'wire', h = wire ? 7.4 : 5.95, ground = groundAt(p.x, p.y), head = plan.heads.find(q => q.pole.id === p.id && q.kind !== 'wire'), lit = !wire && town && head && chance(p.x, p.y, 1) < .75, top = lit ? 8.2 : h + .4, base = at(p.x, p.y, ground), up = v => V(base.x, ground + v, base.z);
    kit.rod(up(0), up(top), wire ? .2 : .14, wire ? .12 : .085, wire ? FINISH.steel : col); kit.rod(up(.04), up(.42), wire ? .28 : .235, wire ? .2 : .16, wire ? FINISH.steel : col); kit.box(base.x, ground + .03, base.z, .5, .06, .5, wire ? FINISH.steel : col);
    for (const dx of [-.19, .19]) for (const dz of [-.19, .19]) kit.box(base.x + dx, ground + .08, base.z + dz, .05, .06, .05, FINISH.plate);
    anchors.set(p.id, up(h)); tops.set(p.id, {lit, top, ground});
  }
  const cableAt = t => { const [a, b] = plan.wire.map(p => anchors.get(p.id)), pt = a.clone().lerp(b, t); pt.y -= .85 * 4 * t * (1 - t); return pt; };
  if (plan.wire.length === 2) for (let i = 0; i < 12; i++) kit.rod(cableAt(i / 12), cableAt((i + 1) / 12), .03, .03, FINISH.plate);
  for (const head of plan.heads) {
    const measured = head.kind === 'wire' ? plan.wire.find(p => p.headInches && (p.heads || 0) > 0) || head.pole : head.pole, scale = (measured.headInches || 12) * .0254 / .24, cross = crossName(head.e), R = new THREE.Matrix4().makeRotationY(head.heading), face = V(0, 0, 1).applyMatrix4(R);
    const add = (pt, src, hang) => { // a head on the arm or under the wire
      const m = R.clone().scale(V(scale, scale, scale)); m.setPosition(pt.x + face.x * (hang ? 0 : .27), pt.y - (hang ? .85 * scale : 0), pt.z + face.z * (hang ? 0 : .27)); headParts(kit, m, measured.backplate !== false);
      if (hang) kit.rod(V(pt.x, pt.y, pt.z), V(pt.x, pt.y - .3, pt.z), .025, .025, FINISH.grey);
      const h = new THREE.Group(); h.userData = {lamps: lampMeshes(g, [m]), edge: head.e, axis: axisOf(ctl, head.e), ped: [], headInches: measured.headInches || 12, poleId: head.pole.id, placement: src.placement, evidenceId: src.evidenceId || null}; g.userData.heads.push(h);
    };
    const sign = (pt, dy) => { if (!cross) return; const b = blade(cross, .4, false, town); b.position.set(pt.x + face.x * .13, pt.y + dy, pt.z + face.z * .13); b.rotation.y = head.heading; g.add(b); };
    if (head.kind === 'wire') {
      const p = cableAt(head.t); add(p, head, true); if (head.repeatPoint) add(cableAt(head.repeatPoint.t), head.repeatPoint, true); continue;
    }
    const a = anchors.get(head.pole.id), e = head.armEnd || head, reach = at(e.x, e.y, a.y + .12), dir = reach.clone().sub(a).normalize(), only = signsFor(head.e, cross), L0 = a.distanceTo(reach), L = L0 + (only.left ? 1.1 : .45), point = s => a.clone().addScaledVector(dir, s);
    kit.box(a.x, a.y, a.z, .27, .3, .27, col); kit.rod(a, point(L), .09, .05, col);
    const along = p => Math.max(.3, Math.min(L0, at(p.x, p.y, a.y).sub(a).dot(dir))), s0 = along(head), s1 = head.repeatPoint ? along(head.repeatPoint) : null; add(point(s0), head); if (s1 !== null) add(point(s1), head.repeatPoint);
    const w = cross ? bladeFace(cross, .4).w : 0, lo = s1 === null ? 0 : Math.min(s0, s1), hi = Math.max(s0, s1 ?? s0), room = hi - lo - .95; // name sign between the signals when it fits, else between pole and signal, else above
    if (w && w < room) sign(point((lo + hi) / 2), 0); else if (w && w < lo - .7) sign(point(lo / 2 + .1), 0); else if (w) { const s = Math.max(w / 2 + .15, Math.min(hi, L - w / 2 + .3)), p = point(s); sign(p, 1.02); kit.rod(p, V(p.x, p.y + 1.1, p.z), .025, .025, FINISH.grey); }
    if (only.left) { const p = point(L0 + .75); plate(g, PLATE.only, onlyMat('left'), R.clone().setPosition(p.x + face.x * .12, p.y + .1, p.z + face.z * .12), kit); }
    if (only.right) plate(g, PLATE.only, onlyMat('right'), R.clone().setPosition(a.x + face.x * .2, a.y - 2.7, a.z + face.z * .2), kit);
    const c = point(Math.min(1.1, L0 * .3)); camera(kit, new THREE.Matrix4().makeRotationY(Math.atan2(-dir.z, dir.x)).setPosition(c.x, c.y - .06, c.z));
    const route = routePlate(head.e, cross); if (route) plate(g, PLATE.route, routeMat(route.route), R.clone().setPosition(a.x + face.x * .17, a.y - 2.75, a.z + face.z * .17), null);
    const top = tops.get(head.pole.id); if (top.lit && !lampDone.has(head.pole.id)) { lampDone.add(head.pole.id); davit(kit, bulbs, new THREE.Matrix4().makeRotationY(Math.atan2(dir.z, -dir.x)).setPosition(a.x, top.ground, a.z), top.top); if (chance(head.pole.x, head.pole.y, 2) < .35) { kit.box(a.x, top.ground + 7.1, a.z + .17, .16, .2, .16, FINISH.white); kit.box(a.x, top.ground + 6.85, a.z + .19, .12, .16, .12, FINISH.white); } }
  }
  // Walk signals also use the actual mapped support base. Associate their game phases with the nearest compatible incoming edge.
  for (const p of plan.poles) {
    if (!(p.pedestrians > 0)) continue;
    const possible = plan.heads.filter(h => h.pole.id === p.id || h.kind === 'wire' && p.type === 'wire').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    const head = possible.find(h => g.userData.heads.some(v => v.userData.edge === h.e && !v.userData.ped.length)); if (!head) continue;
    const target = g.userData.heads.find(h => h.userData.edge === head.e && !h.userData.ped.length); if (!target) continue;
    const q = at(p.x, p.y, groundAt(p.x, p.y)), r = p.type === 'wire' ? .19 : .13, one = turn => { const m = new THREE.Matrix4().makeRotationY(head.heading + turn); pushButton(kit, m.clone().setPosition(q.x, q.y, q.z), r); return walkHead(kit, g, m.clone().setPosition(q.x, q.y + 2.6, q.z)); };
    target.userData.ped = [one(Math.PI)]; if (p.pedestrians > 1) target.userData.ped.push(one(-Math.PI / 2));
  }
  g.add(kit.mesh()); if (bulbs.p.length) g.add(bulbMesh(bulbs)); return g;
}
const release = o => o.traverse(m => { if (m.userData.own) m.geometry.dispose(); });


// Original US-style local wayfinding as two small batches (metal + atlas).
// Neither the chosen post position nor the individual plate appearance is a
// surveyed sign. Only the map's street names and explicit road tags supply text.
const LOCAL_SIGN_ATLAS_WIDTH=512,LOCAL_SIGN_PIXELS_PER_METRE=136;
function buildLocalSignBatch(posts){
 const group=new THREE.Group();group.name='mapped-local-signage';group.userData.posts=posts;
 if(!posts.length)return group;
 const boards=[];
 const kit=new Kit(),metal=0x969d9b,back=0xb1b6b5;
 const plate=(p,heading,y,w,h,kind,text,double=false,index=0)=>{
  const m=localSignMount(double,index),nx=Math.sin(heading),nz=Math.cos(heading),cx=p.x+nx*m.offset,cz=-p.y+nz*m.offset;
  const R=new THREE.Matrix4().makeRotationY(heading).setPosition(cx,p.z+y,cz);
  kit.box(0,0,0,w,h,LOCAL_SIGN_MOUNT.bodyHalf*2,back,R);
  // Double-faced signs mount below the lettering. Single-faced plates sit ahead of the pole.
  kit.box(0,m.bracketY,double?0:-.055,.11,m.bracketH,.1,metal,R);
  boards.push({p,heading,y,w,h,kind,text,double,cx,cz});
 };
 for(const p of posts){
  const street=p.kind==='street-name',height=street?LOCAL_SIGN_MOUNT.bladeBottom:p.mph&&p.noParking?3.59:3.28;
  kit.rod(V(p.x,p.z,-p.y),V(p.x,p.z+height,-p.y),.042,.038,metal);
  kit.box(p.x,p.z+.025,-p.y,.20,.05,.20,0x97938b);
  if(street){
   for(let i=0;i<p.names.length;i++){
    const q=p.names[i],text=bladeText(q.name).slice(0,42),w=Math.max(.68,Math.min(1.78,(.8+.42*text.length)*.24));
    plate(p,q.heading,2.88+i*.25,w,LOCAL_SIGN_MOUNT.bladeHeight,downtown(p.x,p.y)?'name-blue':'name-green',text,true,i);
   }
  }else{
   if(p.mph)plate(p,p.heading,p.noParking?3.18:2.86,.61,.76,'speed',String(p.mph));
   if(p.noParking)plate(p,p.heading,p.mph?2.47:2.71,.46,.59,'no-parking','');
  }
 }
 const metalMesh=kit.mesh();metalMesh.name='local-sign-metal';metalMesh.castShadow=false;group.add(metalMesh);
 // Pack close-size text and hardware cards without wasting a tall grid
 // cell on every narrow street blade. This keeps the new atlas small.
 const W=LOCAL_SIGN_ATLAS_WIDTH,ppm=LOCAL_SIGN_PIXELS_PER_METRE,rects=new Array(boards.length);
 let ax=4,ay=4,row=0;
 for(const q of boards.map((b,i)=>({i,w:Math.max(20,Math.ceil(b.w*ppm)),h:Math.max(20,Math.ceil(b.h*ppm))})).sort((a,b)=>b.h-a.h||a.i-b.i)){
  if(ax+q.w+4>W){ax=4;ay+=row+6;row=0;}
  rects[q.i]={x:ax,y:ay,w:q.w,h:q.h};ax+=q.w+6;row=Math.max(row,q.h);
 }
 const H=2**Math.ceil(Math.log2(ay+row+4));
 group.userData.atlasPixels=W*H;
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d'),pos=[],nor=[],uv=[],index=[];
 const face=(b,r,heading)=>{
  const co=Math.cos(heading),si=Math.sin(heading),n=[si,0,co],start=pos.length/3;
  for(const [a,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   pos.push(b.cx+co*a*b.w/2+n[0]*LOCAL_SIGN_MOUNT.faceDepth,b.p.z+b.y+d*b.h/2,b.cz-si*a*b.w/2+n[2]*LOCAL_SIGN_MOUNT.faceDepth);nor.push(...n);
   uv.push((r.x+(a+1)*r.w/2)/W,1-(r.y+(1-d)*r.h/2)/H);
  }
  index.push(start,start+1,start+2,start,start+2,start+3);
 };
 boards.forEach((b,i)=>{
  const r=rects[i];
  c.save();c.translate(r.x,r.y);c.scale(r.w,r.h);
  c.fillStyle=b.kind==='name-blue'?'#1b4e9b':b.kind==='name-green'?'#0c6b45':'#f4f4ed';c.fillRect(0,0,1,1);
  c.lineWidth=.018;c.strokeStyle=b.kind.startsWith('name')?'#f2f5f0':b.kind==='no-parking'?'#b5232d':'#151515';
  c.strokeRect(.025,.025,.95,.95);c.textAlign='center';c.textBaseline='middle';
  // Use world-height aware lettering; Canvas x-axis scaling can bias width
  // for long narrow signs, so fit text in pixel coordinates separately.
  const txt=(word,x,y,h,color,weight=700)=>{
   c.save();c.setTransform(1,0,0,1,r.x,r.y);c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
   let px=Math.floor(h*r.h);do{c.font=weight+' '+px+'px Arial, sans-serif';if(c.measureText(word).width<=r.w*.87||px<=8)break;px--;}while(true);
   c.fillText(word,x*r.w,y*r.h);c.restore();
  };
  if(b.kind.startsWith('name'))txt(b.text,.5,.53,.69,'#ffffff');
  else if(b.kind==='speed'){txt('SPEED',.5,.23,.20,'#111111');txt('LIMIT',.5,.42,.20,'#111111');txt(b.text,.5,.72,.43,'#111111',800);}
  else{txt('NO',.5,.34,.26,'#ae1523',800);txt('PARKING',.5,.64,.19,'#ae1523',800);}
  // Fill screws / fasteners, at representative plate dimensions.
  c.fillStyle='#aeb3b5';for(const y of [.09,.91]){c.beginPath();c.ellipse(.5,y,.018,.018,0,0,Math.PI*2);c.fill();}
  c.restore();
  face(b,r,b.heading);if(b.double)face(b,r,b.heading+Math.PI);
 });
 group.userData.boards=boards.map(({p,...b})=>({...b,z:p.z}));
 const geo=new THREE.BufferGeometry();
 for(const [name,data,size] of [['position',pos,3],['normal',nor,3],['uv',uv,2]])geo.setAttribute(name,new THREE.Float32BufferAttribute(data,size));
 geo.setIndex(index);geo.computeBoundingSphere();
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
 const mat=new THREE.MeshStandardMaterial({map:tex,roughness:.54,metalness:.05});
 const faceMesh=new THREE.Mesh(geo,mat);faceMesh.name='local-sign-faces';faceMesh.receiveShadow=true;faceMesh.userData.own=true;group.add(faceMesh);
 group.userData.dispose=()=>{mat.dispose();tex.dispose();canvas.width=canvas.height=0;};
 return group;
}

export class Junctions3D {
  constructor(root, {groundAt, low = false, signSupport=()=>null} = {}) { this.root = root; this.groundAt = groundAt; this.low = low; this.pool = new Map(); this.t = 0; this.graph = null; this.signSupport=signSupport;this.signAt=null;this.signBatch=null;this.signSignature='';this.signStats={};this.signRetry=0; }
  // graph: the traffic road graph; clock: Traffic.t (seconds); at: {x, y} of the player.
  update(dt, graph, clock, at) {
    this.t -= dt;this.signRetry-=dt;
    if (this.t <= 0) { // rebuild the set near the player twice a second
      this.t = .5;
      // Tiny static batch is rebuilt only after a meaningful position or
      // graph revision, never every frame. Revalidate source collision.
      if(this.graph!==graph||!this.signAt||Math.hypot(this.signAt.x-at.x,this.signAt.y-at.y)>8||!this.signBatch||(!this.signBatch.userData.posts.length&&this.signRetry<=0)){
        this.signRetry=2.5;
        const sourceExisting=(x,y,r)=>PROPS.some(p=>p.kind==='street_sign'&&Math.hypot(p.x-x,p.y-y)<r)||observedAt(x,y,r).some(p=>p.k==='stop_sign'||r<=4&&['meter','power_pole','lamp','utility_box'].includes(p.k));
        const {posts,stats}=planLocalSigns({graph,at,low:this.low,support:this.signSupport,existing:sourceExisting});
        this.signStats=stats;this.signAt={x:at.x,y:at.y};
        const signature=posts.map(p=>p.key+':'+p.x.toFixed(2)+':'+p.y.toFixed(2)+':'+p.z.toFixed(2)+':'+(p.names?.map(n=>n.name+'@'+n.heading.toFixed(3)).join('|')||p.mph+':'+p.noParking)).join(';');
        if(!this.signBatch||signature!==this.signSignature){
          if(this.signBatch){this.root.remove(this.signBatch);release(this.signBatch);this.signBatch.userData.dispose?.();}
          this.signSignature=signature;this.signBatch=buildLocalSignBatch(posts);this.root.add(this.signBatch);
        }
      }
      if(this.graph!==graph){this.graph=graph;
        for(const p of this.pool.values()){this.root.remove(p);release(p);}this.pool.clear();}
      const R = this.low ? 70 : 130, live = new Set();
      for (const n of graph.nodes.values()) {
        if (Math.abs(n.x - at.x) > R || Math.abs(n.y - at.y) > R) continue;
        const ctl = junction(n);
        onewaySigns(n).forEach((sg, i) => { if (nearPlaced(sg)) return; const key = n.k + '|ow' + i + sg.kind; live.add(key); if (!this.pool.has(key)) { const g = regSign(sg, this.groundAt); this.root.add(g); this.pool.set(key, g); } });
        if (!ctl||ctl.kind==='priority') continue;
        const plan=ctl.kind==='signal'?(n.signalPlan||null):null;
        if(plan){const key=n.k+'|survey';live.add(key);if(!this.pool.has(key)){const g=surveyedJunction(plan,this.groundAt,ctl);this.root.add(g);this.pool.set(key,g);}continue;}
        for (const e of n.in) {
          if(ctl.kind==='stop'&&!stopsApproach(ctl,e))continue;
          const key = n.k + '|' + e.id; live.add(key); if (this.pool.has(key)) continue;
          const a = e.pts.at(-2), b = e.pts.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, fx = (b[0] - a[0]) / L, fy = (b[1] - a[1]) / L;
          const back = Math.max(...n.out.map(o => o.half), e.half) + .8, side = e.oneway ? e.half + .6 : e.half + .6; // right-hand corner, before the crossing
          const x = b[0] - fx * back + fy * side, y = b[1] - fy * back - fx * side;
          if(approachControl(ctl,e)==='stop'&&observedAt(x,y,7,'stop_sign').length)continue;
          const cross = crossName(e), own = bladeText(e.name);
          const post = ctl.kind === 'signal' ? signalPost(Math.min(6.2, e.oneway ? e.half : e.half * .6 + 1.6), cross, e, {x, y}) : stopPost(own, cross, downtown(x, y),approachControl(ctl,e)==='yield');
          post.position.set(x, this.groundAt(x, y), -y); post.rotation.y = Math.atan2(-fx, fy); // lamps (local +z) face oncoming traffic; the arm (local -x) reaches over the lane
          post.userData.edge = e; post.userData.axis = axisOf(ctl, e); this.root.add(post); this.pool.set(key, post);
        }
      }
      for (const [k, p] of this.pool) if (!live.has(k)) { this.root.remove(p); release(p); this.pool.delete(k); }
    }
    BULB.emissiveIntensity = 3.4 * NIGHT.value;
    const blink = (clock % 1) < .55;
    for (const group of this.pool.values()) for (const p of group.userData.heads || [group]) {
      const lamps = p.userData.lamps; if (!lamps) continue;
      p.userData.ped.forEach((face, i) => {
        const w = walkSignal(p.userData.edge.to, i ? 1 - p.userData.axis : p.userData.axis, clock);
        const key = !w ? 'off' : w.state === 'flash' ? String(blink ? w.count : -w.count) : w.state; // the hand blinks, the count stays
        if (face.userData.key !== key) { face.userData.key = key; face.material = pedFace(key); }
      });
      const st = signalFor(p.userData.edge, clock); if (st === p.userData.st) continue; p.userData.st = st;
      for (const k of ['red', 'yellow', 'green']) for (const l of lamps[k]) l.material = lampMat[k + (k === st ? 'On' : 'Off')];
    }
  }
}
