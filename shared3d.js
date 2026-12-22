// ROC Bottom shared world, browser renderer: landmarks, props, street lamps, interactions and search
// from a browser build (browser_build.py -> /api/browser-build/world). The SAME world document feeds the
// Unreal export (world_shared.py); this file only decides how the browser draws each asset ID, with
// cheap shared materials, instancing for repeated items and distance culling.
//
// Frames: game metres x east / y north; Three.js x east, y up, z = -north. A prop's heading h points its
// reading direction (+x) along game (cos h, sin h); its front faces game (sin h, -cos h).
import * as THREE from '/vendor/three.module.min.js';
import {search, words} from '/shared_search.js';

export {search, words};

const STORE_FOUND = 'roc.found.v1', STORE_VOTE = 'roc.plateVote.v1', STORE_POTHOLE = 'roc.potholeVisits.v1';
const mats = new Map();
function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({color, roughness: o.roughness ?? .8, metalness: o.metalness ?? 0, transparent: !!o.opacity, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide}));
  return mats.get(key);
}
const textMats = new Map();
function textMat(lines, o = {}) {
  const key = JSON.stringify([lines, o]);
  if (textMats.has(key)) return textMats.get(key);
  const w = o.w || 512, h = o.h || 256, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = o.bg || '#f4f1e8'; g.fillRect(0, 0, w, h);
  if (o.band) { g.fillStyle = o.band; g.fillRect(0, 0, w, h * .26); }
  if (o.border) { g.strokeStyle = o.border; g.lineWidth = Math.max(4, w / 80); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length, lh = h / (n + .6);
  lines.forEach((line, i) => {
    let size = Math.floor(lh * .72);
    do { g.font = `800 ${size}px "Arial Narrow", Arial, sans-serif`; size -= 2; } while (g.measureText(line).width > w * .92 && size > 10);
    g.fillStyle = o.band && i === 0 ? (o.bandText || '#ffffff') : (o.fg || '#1d1d1b');
    g.fillText(line, w / 2, lh * (i + .8));
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({map: t, roughness: .6});
  textMats.set(key, m); return m;
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const cyl = (r0, r1, h, m, y = 0, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.y = y; return o; };

// ---------------------------------------------------------------------------
// Recipes: one small group per asset, local +x = reading direction, front = +z, y up, origin at ground.

function clockFace() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#f2efe6'; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a2622'; g.lineWidth = 8; g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.lineWidth = i % 3 ? 4 : 9; g.beginPath(); g.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86); g.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.stroke(); }
  g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 48, 128 - 30); g.stroke(); // ten to two: Rochester time
  g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 - 64, 128 - 40); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({map: t, roughness: .5});
}
function clockTower(b) {
  // Sibley clock tower (matched to the 2019 Parcel 5 photo): a wider brick stage with an arched window on
  // the wing roof, a tall brick shaft with stone quoins and a tall arched panel per face with the clock at
  // its head, a stone cornice, a short drum and a verdigris copper dome with a lantern and finial.
  const g = new THREE.Group(), brick = mat(b.brick || '#b98560', {roughness: .92}), stone = mat(b.stone || '#ddd2bc');
  const copper = mat(b.copper || '#5f9b86', {roughness: .55, metalness: .25}), dark = mat('#2a2622'), recess = mat(b.recess || '#8f6448', {roughness: .95});
  const [sw, sh] = b.stage || [10.5, 6], [w, , h] = b.shaft || [8, 8, 11], base = -2; // starts a little below the wing roof
  const face = clockFace();
  const onFaces = (half, fn) => { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; fn(a, (dx, y, w0, h0, m, depth = .12) => { const o = box(w0, h0, depth, m, Math.sin(a) * half + Math.cos(a) * dx, y, Math.cos(a) * half - Math.sin(a) * dx); o.rotation.y = a; g.add(o); return o; }); } };
  // Stage
  g.add(box(sw, sh - base, sw, brick, 0, (sh + base) / 2, 0));
  g.add(box(sw + .5, .6, sw + .5, stone, 0, sh - .3, 0));
  onFaces(sw / 2 + .02, (a, add) => { add(0, sh * .45, sw * .22, sh * .5, dark); add(0, sh * .72, sw * .3, .35, stone); });
  // Shaft
  const s0 = sh, s1 = sh + h;
  g.add(box(w, h, w, brick, 0, (s0 + s1) / 2, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(.75, h, .75, stone, sx * (w / 2 - .25), (s0 + s1) / 2, sz * (w / 2 - .25)));
  onFaces(w / 2 + .02, (a, add) => {
    add(0, s0 + h * .5, w * .5, h * .86, recess, .1);                     // tall recessed arched panel
    add(0, s0 + h * .3, w * .16, h * .42, dark, .14);                     // slit window low in the panel
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * .44, w * .44), face);
    p.position.set(Math.sin(a) * (w / 2 + .09), s0 + h * .76, Math.cos(a) * (w / 2 + .09)); p.rotation.y = a; g.add(p);
  });
  g.add(box(w + .8, .8, w + .8, stone, 0, s1 + .4, 0));
  // Drum, dome, lantern, finial
  const dw = w * .72, drum = b.drum ?? 2, dh = b.dome || 4.4, d0 = s1 + .8;
  g.add(box(dw, drum, dw, brick, 0, d0 + drum / 2, 0));
  onFaces(dw / 2 + .01, (a, add) => add(0, d0 + drum * .5, dw * .3, drum * .6, dark));
  g.add(box(dw + .4, .35, dw + .4, stone, 0, d0 + drum + .17, 0));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(dw * .56, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), copper);
  dome.scale.y = dh / (dw * .56); dome.position.y = d0 + drum + .35; g.add(dome);
  const top = d0 + drum + .35 + dh;
  g.add(cyl(.5, .6, 1.4, copper, top + .5)); g.add(cyl(.06, .1, 2.4, dark, top + 2.3, 6));
  return g;
}
function hydrant(b) {
  const g = new THREE.Group(), body = mat(b.body || '#b3261e', {roughness: .5}), cap = mat(b.cap || '#c9ccce', {metalness: .4, roughness: .4});
  g.add(cyl(.2, .22, .12, cap, .06)); g.add(cyl(.15, .16, .62, body, .43)); g.add(cyl(.17, .17, .08, cap, .76));
  const top = new THREE.Mesh(new THREE.SphereGeometry(.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap); top.position.y = .8; g.add(top);
  for (const s of [-1, 1]) { const n = cyl(.06, .06, .14, cap, .55, 8); n.rotation.z = Math.PI / 2; n.position.x = s * .2; g.add(n); }
  const front = cyl(.08, .08, .14, cap, .5, 8); front.rotation.x = Math.PI / 2; front.position.z = .2; g.add(front);
  return g;
}
function bench(b) {
  const g = new THREE.Group(), m = mat(b.color || '#1e2124', {metalness: .5, roughness: .45});
  for (let i = 0; i < 4; i++) g.add(box(1.8, .04, .1, m, 0, .46, .2 - i * .12));
  for (let i = 0; i < 3; i++) { const s = box(1.8, .1, .04, m, 0, .62 + i * .13, -.24); s.rotation.x = -.15; g.add(s); }
  for (const x of [-.8, .8]) { g.add(box(.05, .46, .5, m, x, .23, 0)); g.add(box(.05, .5, .05, m, x, .7, -.24)); }
  return g;
}
function bin(b) {
  const g = new THREE.Group(), m = mat(b.color || '#23292d', {metalness: .4, roughness: .5});
  g.add(cyl(.3, .27, .95, m, .48, 12)); g.add(cyl(.33, .33, .06, m, .98, 12)); return g;
}
function shelter(b, p) {
  const g = new THREE.Group(), frame = mat(b.frame || '#2b3136', {metalness: .5, roughness: .4}), glass = mat(b.glass || '#a9c2cc', {opacity: .35, roughness: .1, side: THREE.DoubleSide});
  g.add(box(4.2, .12, 1.7, frame, 0, 2.55, 0));
  g.add(box(4.0, 2.2, .03, glass, 0, 1.35, -.78));
  for (const x of [-2, 2]) { g.add(box(.08, 2.5, .08, frame, x, 1.25, -.78)); g.add(box(.03, 2.2, 1.5, glass, x, 1.35, 0)); }
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.9), textMat(['ROC TRANSIT', 'STOP 585', 'NEXT BUS:', 'EVENTUALLY'], {w: 256, h: 384, bg: '#0f3b5c', fg: '#f3efe4', band: '#f2c230', bandText: '#0f3b5c'}));
  ad.position.set(1.3, 1.3, -.75); g.add(ad);
  g.add(box(2.2, .05, .4, frame, -.6, .48, -.55));
  return g;
}
function umbrellaMat(cols) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 2]; g.fillRect(i * 32, 0, 32, 32); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({map: t, roughness: .8, side: THREE.DoubleSide});
}
function cart(b) {
  const g = new THREE.Group(), body = mat(b.body || '#eeeae0', {roughness: .5}), trim = mat(b.trim || '#c0392b');
  g.add(box(2.0, .95, 1.0, body, 0, .85, 0)); g.add(box(2.06, .1, 1.06, trim, 0, 1.36, 0)); g.add(box(2.06, .1, 1.06, trim, 0, .4, 0));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .62), textMat(['HOT TAKES', 'WHITE HOTS'], {w: 512, h: 168, bg: '#eeeae0', fg: '#b3261e'}));
  sign.position.set(0, .88, .51); g.add(sign);
  for (const x of [-.7, .7]) { const w = cyl(.32, .32, .1, mat('#222'), .32, 14); w.rotation.x = Math.PI / 2; w.position.set(x, .32, .52); g.add(w); }
  g.add(cyl(.03, .03, 1.9, mat('#8a8a8a', {metalness: .6}), 2.3, 6));
  const um = new THREE.Mesh(new THREE.ConeGeometry(1.45, .55, 8, 1, true), umbrellaMat(b.umbrella || ['#f1f1ec', '#d23b2e'])); um.position.y = 3.1; g.add(um);
  for (let i = 0; i < 3; i++) { const d = cyl(.035, .035, .22, mat('#c98b4a'), 1.46, 6); d.rotation.z = Math.PI / 2; d.position.set(-.5 + i * .3, 1.46, 0); g.add(d); } // white hots on the griddle
  return g;
}
function aframe(b, p) {
  const g = new THREE.Group(), m = textMat(p.text || ['SIGN'], {w: 256, h: 384, bg: b.board || '#2a2f33', fg: b.text || '#f3efe4', border: '#8a8a8a'});
  for (const s of [1, -1]) { const panel = new THREE.Mesh(new THREE.PlaneGeometry(.62, .95), m); panel.position.set(0, .48, s * .18); panel.rotation.set(-s * .2, s > 0 ? 0 : Math.PI, 0); g.add(panel); }
  return g;
}
function postSign(b, p) {
  const g = new THREE.Group(), pole = mat('#8d9094', {metalness: .6, roughness: .45});
  g.add(cyl(.04, .04, 2.7, pole, 1.35, 8));
  const m = textMat(p.text || ['NOTICE'], {w: 256, h: 340, bg: b.plate || '#f4f1e8', fg: b.text || '#1d1d1b', band: b.band || '#c0392b', border: '#1d1d1b'});
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.55, .73), m); plate.position.set(0, 2.25, .05); g.add(plate);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(.55, .73), mat('#a9adb1', {metalness: .5})); back.position.set(0, 2.25, .04); back.rotation.y = Math.PI; g.add(back);
  return g;
}
function marker(b, p) {
  const g = new THREE.Group(), blue = mat(b.plate || '#1f4e8c', {roughness: .5});
  g.add(cyl(.05, .06, 2.0, blue, 1.0, 8));
  const m = textMat(p.text || ['HISTORIC', 'MARKER'], {w: 512, h: 360, bg: b.plate || '#1f4e8c', fg: b.text || '#f2c230', border: b.text || '#f2c230'});
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .74), m); plate.position.set(0, 2.25, .03); g.add(plate);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .74), blue); back.position.set(0, 2.25, .02); back.rotation.y = Math.PI; g.add(back);
  g.add(box(1.12, .06, .08, mat(b.text || '#f2c230', {metalness: .3}), 0, 2.64, .02));
  return g;
}
function pothole(b) {
  const g = new THREE.Group(), r = b.radius || .9;
  const rim = new THREE.Mesh(new THREE.CircleGeometry(r * 1.12, 18), mat('#6d6a64', {roughness: 1})); rim.rotation.x = -Math.PI / 2; rim.position.y = .2; rim.scale.y = .75; g.add(rim);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(r, 18), mat('#1b1a18', {roughness: 1})); hole.rotation.x = -Math.PI / 2; hole.position.y = .205; hole.scale.y = .72; g.add(hole);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(r * .55, 14), mat('#3b4a52', {roughness: .1, metalness: .2})); puddle.rotation.x = -Math.PI / 2; puddle.position.set(.1, .21, 0); puddle.scale.y = .6; g.add(puddle);
  return g;
}
function muralMat() {
  // Original "Flower City" artwork: lilacs and sunflowers over a sunset, hand-lettered title.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 600; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 600); sky.addColorStop(0, '#f6a04d'); sky.addColorStop(.55, '#f7d27a'); sky.addColorStop(1, '#7fb6c9'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 600);
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++) { // lilac clusters
    const x = 40 + r() * 940, y = 330 + r() * 230, h = 80 + r() * 90;
    g.fillStyle = '#3f7a3a'; g.fillRect(x - 3, y, 6, 600 - y);
    for (let k = 0; k < 70; k++) { const t = k / 70; g.fillStyle = ['#a67fc8', '#8a5bb0', '#c7a6e0', '#7a4ba3'][k % 4]; g.beginPath(); g.arc(x + (r() - .5) * 46 * (1 - t * .6), y - t * h, 7, 0, Math.PI * 2); g.fill(); }
  }
  for (let i = 0; i < 5; i++) { // sunflowers
    const x = 110 + i * 200 + r() * 40, y = 300 + r() * 80;
    g.fillStyle = '#3f7a3a'; g.fillRect(x - 4, y, 8, 600 - y);
    g.fillStyle = '#f2b818'; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 20, 9, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#5a3a1a'; g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 2); g.fill();
  }
  g.font = '900 138px Georgia, serif'; g.textAlign = 'center'; g.lineWidth = 14; g.strokeStyle = '#2b1d3d'; g.strokeText('FLOWER CITY', 512, 170);
  g.fillStyle = '#fff4dc'; g.fillText('FLOWER CITY', 512, 170);
  g.font = 'italic 700 38px Georgia, serif'; g.fillStyle = '#2b1d3d'; g.fillText('bloom where you\'re parked', 512, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({map: t, roughness: .9});
}
let MURAL = null;
function mural(b, p) {
  const [w, h] = p.size || [12, 7], g = new THREE.Group();
  MURAL ||= muralMat();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MURAL); m.position.set(0, (p.elevation || 4.5), .06); g.add(m);
  return g;
}
function cat(b) {
  // Ringo: orange-and-white cat, sitting. Head turns toward a nearby player, tail sways.
  const g = new THREE.Group(), fur = mat(b.fur || '#e08a3a', {roughness: .95}), white = mat(b.white || '#f5efe4', {roughness: .95}), dark = mat('#2a2018');
  const body = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 10), fur); body.scale.set(1, 1.25, 1.3); body.position.set(0, .2, -.04); g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), white); chest.position.set(0, .24, .1); g.add(chest);
  for (const x of [-.06, .06]) { const paw = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), white); paw.position.set(x, .04, .13); g.add(paw); }
  const head = new THREE.Group(); head.position.set(0, .44, .05); g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 10), fur); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), white); muzzle.position.set(0, -.03, .08); muzzle.scale.set(1.2, .8, .8); head.add(muzzle);
  for (const x of [-.06, .06]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.04, .08, 4), fur); ear.position.set(x, .1, 0); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.016, 6, 4), dark); eye.position.set(x * .6, .02, .1); head.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, .34, 6), fur); tail.geometry.translate(0, .17, 0); tail.position.set(0, .06, -.22); tail.rotation.x = -1.1; g.add(tail);
  g.userData.anim = (t, look) => { tail.rotation.z = Math.sin(t * 1.7) * .5; head.rotation.y = look ?? Math.sin(t * .3) * .4; };
  g.userData.head = head;
  return g;
}
const FLYERS = ['LOST: INNER LOOP', 'BAND PRACTICE', 'FREE COUCH', 'ROOMMATE WANTED', 'LILAC VOLUNTEERS', 'PLATE OPINIONS $$', 'LOST CAT? (NO)'];
function kiosk(b, p) {
  const g = new THREE.Group(), body = mat(b.body || '#22302a', {roughness: .6, metalness: .3});
  g.add(cyl(.36, .38, 2.4, body, 1.2, 14)); g.add(cyl(.46, .4, .18, body, 2.5, 14));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), body); ball.position.y = 2.7; g.add(ball);
  const cols = ['#f6d65b', '#f3efe4', '#f2a6a6', '#a6d7f2', '#c9f2a6', '#f2c29a', '#e2c7f2'];
  FLYERS.forEach((t, i) => {
    const a = i / FLYERS.length * Math.PI * 2, f = new THREE.Mesh(new THREE.PlaneGeometry(.26, .34), textMat(t.split(' ').reduce((l, w) => { if ((l.at(-1) || '').length + w.length > 9) l.push(w); else l[l.length - 1] = ((l.at(-1) || '') + ' ' + w).trim(); return l; }, ['']), {w: 128, h: 168, bg: cols[i], fg: '#1d1d1b'}));
    f.position.set(Math.sin(a) * .39, 1.1 + (i % 3) * .38, Math.cos(a) * .39); f.rotation.y = a; f.rotation.z = (i % 2 ? .08 : -.06); g.add(f);
  });
  return g;
}
function streetSign(b, p) {
  const g = new THREE.Group(), pole = mat('#8d9094', {metalness: .6, roughness: .45});
  g.add(cyl(.04, .04, 3.1, pole, 1.55, 8));
  const text = p.text || ['STREET'], cols = p.colors || [b.plate || '#1d5aa6', b.text || '#ffffff'];
  const L = Math.max(1.2, Math.min(3.2, text[0].length * .085));
  const m = textMat(text, {w: 1024, h: 150, bg: cols[0], fg: cols[1], border: cols[1]});
  for (const s of [1, -1]) { const blade = new THREE.Mesh(new THREE.PlaneGeometry(L, .26), m); blade.position.set(0, 2.95, s * .02); if (s < 0) blade.rotation.y = Math.PI; g.add(blade); }
  return g;
}
function fascia(b, p) {
  const g = new THREE.Group(), cols = p.colors || ['#2d2a26', '#f3efe4'], text = p.text || ['SHOP'];
  const L = Math.max(3, Math.min(6.5, text[0].length * .2));
  const m = textMat(text, {w: 1024, h: 150, bg: cols[0], fg: cols[1]});
  const front = new THREE.Mesh(new THREE.PlaneGeometry(L, .6), m); front.position.set(0, p.elevation || 3.75, .14); g.add(front);
  g.add(box(L + .1, .66, .12, mat(cols[0]), 0, p.elevation || 3.75, .07));
  return g;
}
const RECIPES = {clock_tower: clockTower, hydrant, bench, bin, shelter, cart, aframe, post_sign: postSign, marker, pothole, mural, cat, kiosk, street_sign: streetSign, fascia};
// Circle colliders for solid street furniture (radius m, top above ground m).
const SOLID = {hydrant: [.25, .85], bench: [.6, .9], bin: [.35, 1], cart: [1.1, 2.5], kiosk: [.45, 2.6], post_sign: [.08, 2.6], marker: [.1, 2.6], street_sign: [.08, 3], shelter: [.2, 2.6], aframe: [.35, 1]};

// ---------------------------------------------------------------------------

export class SharedWorld {
  constructor({scene, doc, groundAt, walkGroundAt, loaded, lowQuality = false, onToast = () => {}, storage = localStorage}) {
    this.scene = scene; this.doc = doc; this.groundAt = groundAt; this.walkGroundAt = walkGroundAt; this.loaded = loaded;
    this.low = lowQuality; this.toast = onToast;
    this.group = new THREE.Group(); this.group.name = 'shared-world'; scene.add(this.group);
    this.items = []; this.lampChunks = new Map(); this.colliders = [];
    this.storage=storage;
    this.found = new Set(JSON.parse(this.storage.getItem(STORE_FOUND) || '[]'));
    this.card = null; this.target = null; this.time = 0; this.lastCull = 0; this.inPothole = false;
    const props = (doc.props || []).map(p => ({...p, kind: 'prop'}));
    const landmarks = Object.values(doc.buildings || {}).flatMap(b => (b.landmarks || []).map(l => ({...l, kind: 'landmark'})));
    for (const p of [...props, ...landmarks]) this.items.push({p, obj: null});
    for (const l of doc.lamps || []) {
      const cid = `${doc.area.size}:${Math.floor(l.x / doc.area.size)}:${Math.floor(l.y / doc.area.size)}`;
      if (!this.lampChunks.has(cid)) this.lampChunks.set(cid, {lamps: [], mesh: null});
      this.lampChunks.get(cid).lamps.push(l);
    }
    this.lampGeo = (() => { // pole + arm + lantern merged into one geometry for instancing
      const parts = [new THREE.CylinderGeometry(.06, .11, 4.6, 8).translate(0, 2.3, 0), new THREE.BoxGeometry(.9, .06, .06).translate(.42, 4.55, 0),
        new THREE.CylinderGeometry(.22, .12, .45, 8).translate(.85, 4.35, 0), new THREE.CylinderGeometry(.2, .24, .25, 8).translate(0, .12, 0)];
      return mergeSimple(parts);
    })();
    this.footGeo = new THREE.CylinderGeometry(.255,.315,.12,12);
    this.footMat = mat('#888479',{roughness:.86});
    this.lampMat = mat('#17191b', {metalness: .6, roughness: .45});
    this.areaChunks = new Set(doc.area?.chunks || []);
    this.buildingLooks = Object.fromEntries(Object.entries(doc.buildings || {}).filter(([, b]) => b.look).map(([k, b]) => [k, b.look]));
  }
  ownsLamps(cid) { return this.areaChunks.has(cid) && (this.doc.lamps || []).length > 0; }
  building(id) { return this.doc.buildings?.[id] || null; }
  heightFor(id) { const b = this.doc.buildings?.[id]; return b && b.height_source === 'catalog correction' ? b.height_m : null; }
  asset(id) { return this.doc.assets?.[id] || {}; }

  place(item) {
    const p = item.p, a = this.asset(p.asset), b = a.browser || {}, recipe = RECIPES[b.recipe];
    if (!recipe) return null; // e.g. existing:* recipes drawn by play3d itself
    const obj = batchByMaterial(recipe(b, p));
    const z = p.kind === 'landmark' && p.roof_z != null ? p.roof_z : p.snap === 'road' ? this.groundAt(p.x, p.y) : this.walkGroundAt(p.x, p.y);
    obj.position.set(p.x, z, -p.y); obj.rotation.y = p.heading || 0;
    obj.userData.id = p.id; obj.userData.recipe = b.recipe;
    obj.traverse(o => { if (o.isMesh) { o.castShadow = !this.low && b.recipe !== 'pothole' && b.recipe !== 'mural'; o.receiveShadow = !this.low; } });
    this.group.add(obj);
    const solid = SOLID[b.recipe];
    if (solid && p.kind === 'prop') this.colliders.push({id: p.id, x: p.x, y: p.y, r: solid[0] + (b.recipe === 'bench' ? 0 : 0), top: z + solid[1], base: z - .5});
    return obj;
  }
  placeLamps(cid) {
    const c = this.lampChunks.get(cid); if (!c || c.mesh) return;
    const feet=new THREE.InstancedMesh(this.footGeo,this.footMat,c.lamps.length);
    c.lamps.forEach((l,i)=>feet.setMatrixAt(i,new THREE.Matrix4().makeTranslation(l.x,this.walkGroundAt(l.x,l.y),-l.y)));
    feet.receiveShadow=true;
    this.group.add(feet);
    // Photo-scanned lamp (props3d.js) when downloaded; the same positions and collision either way.
    if (this.scanned && this.scanned('lamp', c.lamps.map(l => ({x: l.x, y: l.y, z: this.walkGroundAt(l.x, l.y), rot: l.heading})), this.group)) {
      c.mesh = true;
      if (this.lampFx) this.group.add(this.lampFx(c.lamps.map(l => ({x: l.x, y: l.y, ground: this.walkGroundAt(l.x, l.y), head: 4.15}))).group); // lantern of the 1.25x post lamp
      for (const l of c.lamps) this.colliders.push({id: l.id, x: l.x, y: l.y, r: .16, top: 99, base: -99});
      return;
    }
    const mesh = new THREE.InstancedMesh(this.lampGeo, this.lampMat, c.lamps.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
    c.lamps.forEach((l, i) => { m.compose(new THREE.Vector3(l.x, this.walkGroundAt(l.x, l.y), -l.y), q.setFromAxisAngle(up, l.heading), one); mesh.setMatrixAt(i, m); });
    mesh.castShadow = !this.low; mesh.computeBoundingSphere(); mesh.userData.lamps = c.lamps.map(l => l.id);
    this.group.add(mesh); c.mesh = mesh;
    if (this.lampFx) this.group.add(this.lampFx(c.lamps.map(l => ({x: l.x + Math.cos(l.heading) * .85, y: l.y + Math.sin(l.heading) * .85, ground: this.walkGroundAt(l.x, l.y), head: 4.2}))).group);
    for (const l of c.lamps) this.colliders.push({id: l.id, x: l.x, y: l.y, r: .14, top: 99, base: -99});
  }
  // Collision test for props (circles).
  hit(x, y, z) {
    for (const c of this.colliders) if (z < c.top - .3 && z > c.base - 2 && Math.hypot(x - c.x, y - c.y) < c.r + .3) return true;
    return false;
  }
  tick(me, dt, now) {
    this.time += dt;
    // Build anything whose chunk has arrived; cull small props by distance (cheap, every 0.4 s).
    if (now - this.lastCull > 400) {
      this.lastCull = now;
      const far = this.low ? 90 : 160;
      for (const it of this.items) {
        if (!it.obj && this.loaded(it.p.x, it.p.y)) it.obj = this.place(it) || false;
        if (it.obj) it.obj.visible = it.p.kind === 'landmark' || Math.hypot(it.p.x - me.x, it.p.y - me.y) < far;
      }
      for (const cid of this.lampChunks.keys()) { const [, i, j] = cid.split(':').map(Number), s = this.doc.area.size; if (this.loaded(i * s + 1, j * s + 1)) this.placeLamps(cid); }
    }
    // Ringo looks at you when you are close.
    for (const it of this.items) if (it.obj?.userData.anim) {
      const d = Math.hypot(me.x - it.p.x, me.y - it.p.y), look = d < 5 ? Math.atan2(me.x - it.p.x, -(me.y - it.p.y)) - it.obj.rotation.y : null;
      it.obj.userData.anim(this.time, look == null ? null : Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(look), Math.cos(look)))));
    }
    // Stepping into the historic pothole.
    const hole = this.items.find(it => it.p.interact?.on_step && Math.hypot(me.x - it.p.x, me.y - it.p.y) < (this.asset(it.p.asset).browser?.radius || .9));
    if (hole && !this.inPothole && me.grounded) {
      this.inPothole = true; me.vz = 2.4; me.grounded = false;
      const n = Number(this.storage.getItem(STORE_POTHOLE) || 0) + 1; this.storage.setItem(STORE_POTHOLE, String(n));
      this.discover(hole.p.id); this.toast(`${hole.p.interact.title} · visit #${n}. ${hole.p.interact.lines[(n - 1) % hole.p.interact.lines.length]}`);
    } else if (!hole) this.inPothole = false;
    // Nearest interactive object within reach.
    let best = null;
    for (const it of this.items) {
      const ia = it.p.interact; if (!ia || ia.on_step) continue;
      const d = Math.hypot(me.x - it.p.x, me.y - it.p.y); if (d < 3.2 && (!best || d < best.d)) best = {it, d};
    }
    this.near = best?.it || null;
    return this.near;
  }
  discover(id) { if (!this.found.has(id)) { this.found.add(id); this.storage.setItem(STORE_FOUND, JSON.stringify([...this.found])); } }
  get discoverable() { return this.items.filter(it => it.p.interact).length; }
  interact() {
    const it = this.near; if (!it) return null;
    const ia = it.p.interact; this.discover(it.p.id);
    if (this.card?.id === it.p.id) this.card.page = (this.card.page + 1) % ia.lines.length;
    else this.card = {id: it.p.id, page: 0};
    return this.cardText();
  }
  cardText() {
    if (!this.card) return null;
    const it = this.items.find(i => i.p.id === this.card.id), ia = it.p.interact;
    const lines = ia.cycle ? [ia.lines[this.card.page]] : ia.lines;
    let vote = '';
    if (ia.vote) {
      const v = this.storage.getItem(STORE_VOTE);
      vote = v != null ? `Your vote: ${ia.vote[Number(v)]}. The argument continues regardless.` : '';
    }
    return {title: ia.title, lines, vote, choices: ia.vote || null, id: it.p.id, more: ia.cycle && ia.lines.length > 1};
  }
  vote(i) {
    const it = this.card && this.items.find(x => x.p.id === this.card.id);
    if (!it?.p.interact?.vote || !(i in it.p.interact.vote)) return null;
    this.storage.setItem(STORE_VOTE, String(i)); return this.cardText();
  }
  closeCard() { this.card = null; }
  search(q, limit) { return search(this.doc, q, limit); }
  dispose() { this.scene.remove(this.group); }
}

// One draw call per material per placed prop: bake every part's transform into merged geometry
// (position, normal, uv). Animated recipes (Ringo) keep their parts so they can move.
function batchByMaterial(obj) {
  if (obj.userData.anim) return obj;
  obj.updateMatrixWorld(true);
  const groups = new Map();
  obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh) { if (!groups.has(o.material)) groups.set(o.material, []); groups.get(o.material).push(o); } });
  if ([...groups.values()].every(list => list.length < 2)) return obj;
  const out = new THREE.Group();
  for (const [material, list] of groups) {
    const pos = [], nor = [], uv = [], nm = new THREE.Matrix3(), v = new THREE.Vector3();
    for (const o of list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeBoundingSphere();
    out.add(new THREE.Mesh(geo, material));
  }
  out.userData = obj.userData;
  return out;
}

// Merge non-indexed copies of simple geometries (position + normal) into one BufferGeometry.
function mergeSimple(list) {
  const pos = [], nor = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.computeBoundingSphere(); return out;
}
