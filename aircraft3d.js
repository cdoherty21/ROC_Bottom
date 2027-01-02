// Draws the aircraft of aircraft_core.mjs: painted hull texture with windows, doors and airline colours, moving control
// surfaces, flaps, landing gear, turning propellers and fans, cabin light at night, and the lamps every aircraft carries.
// Airlines are parodies (airport_core.mjs AIRLINES); shapes are generic versions of the real types, without real badges.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {TYPES} from './flight_core.js?v=5abae64f22';
import {LOOKS, Mesh, fuselage, section, wings, tailplane, fin, finAt, engines, wingAt, lathe, eyePoint, hullV, noseX, tailX} from './aircraft_core.js?v=5abae64f22';
import {AIRLINES} from './airport_core.js?v=5abae64f22';
import {FX} from './facade_fx.js?v=5abae64f22';
import {NIGHT} from './weather.js?v=5abae64f22';
import {createWheelContact} from './wheel_contact3d.js?v=5abae64f22';
import {aircraftDetail,airArtEnabled,pylonArt} from './aircraft_art.js?v=5abae64f22';

const cache = new Map(), once = (k, f) => cache.get(k) || (cache.set(k, f()), cache.get(k));
const V = (x, y, z) => new THREE.Vector3(x, z, -y); // body axes → three.js
// Right-hand and mirrored parts come out inside out: turn the triangles so the enclosed volume is positive.
function outward(m) { if (m.done) return; m.done = true; let v = 0; const p = m.p, o = [0, 1, 2].map(k => { let a = 0; for (let i = k; i < p.length; i += 3) a += p[i]; return a / (p.length / 3); }); for (let i = 0; i < m.i.length; i += 3) { const [a, b, c] = [0, 1, 2].map(k => [0, 1, 2].map(j => p[m.i[i + k] * 3 + j] - o[j])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } if (v < 0) for (let i = 0; i < m.i.length; i += 3) { const t = m.i[i + 1]; m.i[i + 1] = m.i[i + 2]; m.i[i + 2] = t; } }
function geo(m, sharp = false) { outward(m); const g = new THREE.BufferGeometry(), p = new Float32Array(m.p.length); for (let i = 0; i < p.length; i += 3) { p[i] = m.p[i]; p[i + 1] = m.p[i + 2]; p[i + 2] = -m.p[i + 1]; } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.uv), 2)); g.setIndex(m.i); if (sharp) { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; } g.computeVertexNormals(); return g; }
// A light sky reflection on paint and bare metal: the scene has no environment map.
function sheen(m, k = 1, lit = false) { m.userData.clean = true; m.onBeforeCompile = s => { Object.assign(s.uniforms, {acSky: {value: FX.skyTop}, acHaze: {value: FX.skyHorizon}, acGround: {value: FX.ground}, acNight: NIGHT}); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 acSky, acHaze, acGround; uniform float acNight;')
  .replace('#include <opaque_fragment>', `{ vec3 e = normalize(vViewPosition), r = (vec4(reflect(-e, normal), 0.) * viewMatrix).xyz; float f = .04 + .96 * pow(1. - clamp(dot(e, normal), 0., 1.), 5.);
    vec3 c = mix(acGround * .5, mix(acHaze, acSky, smoothstep(0., .7, r.y)), smoothstep(-.12, .06, r.y)); outgoingLight = mix(outgoingLight, c, min(.8, f * ${k.toFixed(2)})); }\n#include <opaque_fragment>`)
  ; if (lit) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(.12, .6, acNight);'); }; m.customProgramCacheKey = () => 'roc-aircraft-1:' + k + lit; return m; }
const STACK = () => once('stack', () => new THREE.CylinderGeometry(.09, .1, .5, 8).rotateZ(1.1));
const std = o => new THREE.MeshStandardMaterial(o);
const MAT = {
  metal: () => once('m-metal', () => sheen(std({color: 0xb9bfc4, roughness: .38, metalness: .25}), 1)), grey: () => once('m-grey', () => sheen(std({color: 0x9aa1a7, roughness: .5}), .8)),
  dark: () => once('m-dark', () => sheen(std({color: 0x17191c, roughness: .6}), .5)), tyre: () => once('m-tyre', () => sheen(std({color: 0x323337, vertexColors:true, roughness: .88}), .32)), lip: () => once('m-lip', () => sheen(std({color: 0xd5dade, roughness: .22, metalness: .5}), 1.6)),
  glass: () => once('m-glass', () => sheen(std({color: 0x22313a, roughness: .08, transparent: true, opacity: .36, depthWrite: false, side: THREE.DoubleSide}), 1.8)), hot: () => once('m-hot', () => sheen(std({color: 0x3a3633, roughness: .55, metalness: .4}), .5)),
  paint: c => once('p' + c, () => sheen(std({color: c, roughness: .3}), 1.1)),
  blur: () => once('m-blur', () => new THREE.MeshBasicMaterial({map: propBlur(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .5, fog: true})), fan: () => once('m-fan', () => std({map: fanTexture(), roughness: .5, metalness: .2})),
};
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapT = THREE.RepeatWrapping; return t; }
function propBlur() { const [c, g] = canvas(256, 256), r = g.createRadialGradient(128, 128, 8, 128, 128, 126); r.addColorStop(0, 'rgba(30,30,32,.9)'); r.addColorStop(.15, 'rgba(40,40,44,.35)'); r.addColorStop(.8, 'rgba(60,60,64,.24)'); r.addColorStop(.9, 'rgba(230,200,60,.3)'); r.addColorStop(.97, 'rgba(230,200,60,.3)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return tex(c); }
function fanTexture() { const [c, g] = canvas(256, 256); g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); for (let i = 0; i < 22; i++) { g.save(); g.rotate(i / 22 * Math.PI * 2); const q = g.createLinearGradient(-9, 0, 12, 0); q.addColorStop(0, '#2b2f34'); q.addColorStop(1, '#6b737b'); g.fillStyle = q; g.beginPath(); g.moveTo(-3, 34); g.quadraticCurveTo(-13, 78, -4, 124); g.lineTo(11, 124); g.quadraticCurveTo(4, 78, 5, 34); g.fill(); g.restore(); } g.fillStyle = '#23262a'; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill(); g.strokeStyle = '#e8e8e8'; g.lineWidth = 6; g.beginPath(); for (let a = 0; a < 5.5; a += .1) g.lineTo(Math.cos(a) * (4 + a * 5), Math.sin(a) * (4 + a * 5)); g.stroke(); return tex(c); }

// The warbird and the aerobatic aircraft of the flying club wear their own colours.
const paintOf = (type, airline) => type === 'warbird' ? {...AIRLINES[airline], body: '#b9bfc3', tail: '#c9a227', accent: '#1d2a22'} : type === 'comet' ? {...AIRLINES[airline], body: '#f3c321', tail: '#1c1d20', accent: '#d8362a'} : AIRLINES[airline];
// ---- Hull paint. The canvas runs nose → tail left to right, and once round the hull top to bottom (0 = spine, .25 = left side, .5 = belly, .75 = right side). ----
const HI = {w: 2048, h: 1024}, LO = {w: 1024, h: 512};
function hullTexture(type, airline, reg, low) {
  const L = LOOKS[type], T = TYPES[type], A = paintOf(type, airline), S = low ? LO : HI, [c, g] = canvas(S.w, S.h), [cn, gn] = canvas(S.w / (low ? 1 : 2), S.h / (low ? 1 : 2)), X = t => t * S.w, Y = v => v * S.h, k = S.w / 2048, len = T.len, mx = m => m / (len * .98) * S.w; // metres to pixels along the hull
  const f = L.fus, at = t => section(type, t), around = t => { const s = at(t); return 2 * Math.PI * Math.sqrt((s.w ** 2 + s.hh ** 2) / 2); }, my = m => m / around(.4) * S.h; // metres to pixels round the hull
  gn.scale(cn.width / S.w, cn.height / S.h); gn.fillStyle = '#000'; gn.fillRect(0, 0, S.w, S.h);
  const line = dz => Math.acos(clamp(dz / f.hh, -1, 1)) / (2 * Math.PI);
  g.fillStyle = A.body; g.fillRect(0, 0, S.w, S.h);
  // Both sides are drawn by the same strokes: y counts down from the spine; the right side is the picture turned round.
  const half = () => { for (const q of [g, gn]) { q.beginPath(); q.rect(0, 0, S.w, S.h / 2); q.clip(); } };
  const both = fn => { g.save(); gn.save(); half(); fn(g, gn, 1); g.restore(); gn.restore(); g.save(); gn.save(); for (const q of [g, gn]) { q.translate(0, S.h); q.scale(1, -1); } half(); fn(g, gn, -1); g.restore(); gn.restore(); };
  const big = T.mass > 10000, style = airline;
  both((q, n, side) => {
    const belly = Y(line(-f.hh * .55)), wl = Y(line(L.windows ? f.hh * .22 : f.hh * .1));
    if (style === 'southbest') { q.fillStyle = A.tail; q.beginPath(); q.moveTo(X(.66), Y(.5)); q.bezierCurveTo(X(.74), Y(.3), X(.78), Y(.1), X(.8), 0); q.lineTo(S.w, 0); q.lineTo(S.w, Y(.5)); q.fill(); q.fillStyle = A.accent; q.beginPath(); q.moveTo(X(.62), Y(.5)); q.bezierCurveTo(X(.71), Y(.3), X(.745), Y(.1), X(.765), 0); q.lineTo(X(.805), 0); q.bezierCurveTo(X(.785), Y(.1), X(.75), Y(.3), X(.67), Y(.5)); q.fill(); }
    else if (style === 'fredex') { q.fillStyle = A.tail; q.beginPath(); q.moveTo(X(.60), 0); q.lineTo(X(.72), Y(.5)); q.lineTo(S.w, Y(.5)); q.lineTo(S.w, 0); q.fill(); }
    else if (style === 'bluejay' || style === 'delto' || style === 'unity') { q.fillStyle = A.tail; q.fillRect(0, Y(line(-f.hh * .62)), S.w, Y(.5)); if (style !== 'delto') { q.fillStyle = A.accent; q.fillRect(0, Y(line(-f.hh * .62)) - 9 * k, S.w, 7 * k); } q.fillStyle = A.tail; q.beginPath(); q.moveTo(X(.8), 0); q.quadraticCurveTo(X(.84), Y(.25), X(.92), Y(.5)); q.lineTo(S.w, Y(.5)); q.lineTo(S.w, 0); q.fill(); }
    else if (style === 'amerigo') { q.fillStyle = '#c9ced4'; q.fillRect(0, belly, S.w, S.h); q.fillStyle = A.tail; q.fillRect(X(.02), wl + my(.62), X(.95), 5 * k); q.fillStyle = A.accent; q.fillRect(X(.02), wl + my(.62) + 8 * k, X(.95), 4 * k); }
    else if (style === 'spirited') { q.fillStyle = '#1b1b1b'; for (let i = 0; i < 90; i++) { const r = (i * 7919 % 97) / 97, u = (i * 104729 % 101) / 101; q.fillRect(X(.72 + .26 * r), Y(.5 * u), 13 * k, 7 * k); } }
    else { q.fillStyle = A.tail; q.beginPath(); q.moveTo(X(.03), wl + my(.18)); q.lineTo(X(.55), wl + my(.12)); q.lineTo(X(1), Y(.06)); q.lineTo(X(1), Y(.2)); q.lineTo(X(.55), wl + my(big ? .5 : .32)); q.lineTo(X(.03), wl + my(.3)); q.fill(); q.fillStyle = A.accent; q.beginPath(); q.moveTo(X(.03), wl + my(.33)); q.lineTo(X(.55), wl + my(big ? .55 : .36)); q.lineTo(X(1), Y(.21)); q.lineTo(X(1), Y(.25)); q.lineTo(X(.55), wl + my(big ? .68 : .44)); q.lineTo(X(.03), wl + my(.38)); q.fill(); if (A.club) { q.fillStyle = 'rgba(30,34,38,.9)'; } }
    // Panel lines and grime under the wing: faint.
    q.strokeStyle = 'rgba(40,50,60,.14)'; q.lineWidth = Math.max(1, k); for (let x = .06; x < .96; x += big ? .045 : .09) { q.beginPath(); q.moveTo(X(x), 0); q.lineTo(X(x), Y(.5)); q.stroke(); } for (const v of [.12, .33]) { q.beginPath(); q.moveTo(0, Y(v)); q.lineTo(S.w, Y(v)); q.stroke(); }
    // Cabin windows, doors.
    const a = f.nose + (big ? .035 : .06), b = 1 - f.tail * (big ? .78 : .95), door = (x, w, h, glow) => { q.strokeStyle = 'rgba(35,45,55,.6)'; q.lineWidth = 2.2 * k; round(q, X(x) - mx(w) / 2, wl - my(h * .42), mx(w), my(h), 6 * k); q.stroke(); if (glow) { q.fillStyle = '#1a232b'; round(q, X(x) - mx(.09), wl - my(.1), mx(.18), my(.26), 4 * k); q.fill(); } };
    if (L.windows) { const r = L.winR, gap = (b - a) / L.windows; for (let i = 0; i < L.windows; i++) { const x = X(a + gap * (i + .5)); q.fillStyle = 'rgba(70,80,90,.55)'; round(q, x - mx(r * .85), wl - my(r * 1.28), mx(r * 1.7), my(r * 2.56), mx(r * .7)); q.fill(); q.fillStyle = '#141c23'; round(q, x - mx(r * .62), wl - my(r * 1.02), mx(r * 1.24), my(r * 2.04), mx(r * .55)); q.fill(); if ((i * 31 + type.length * 7) % 7) { n.fillStyle = (i * 13 + 5) % 5 ? '#ffe2ae' : '#cfe0f2'; round(n, x - mx(r * .62), wl - my(r * 1.02), mx(r * 1.24), my(r * 2.04), mx(r * .55)); n.fill(); } } if (big) { door(a - .012, .85, 1.85, 1); door(b + .014, .8, 1.8, 1); door((a + b) / 2, .5, .95, 0); } else door(type === 'regent' ? b - .02 : a - .03, .7, 1.35, 0); }
    if (T.cargo) { q.strokeStyle = 'rgba(35,45,55,.55)'; q.lineWidth = 2.5 * k; round(q, X(.2), Y(.13), mx(3.4), my(2.2), 6 * k); q.stroke(); door(.125, .85, 1.85, 1); }
    // Flight deck glass.
    if (!L.bubble && type !== 'skylark') { const t0 = f.nose * (T.kind === 'jet' && big ? .30 : .42), t1 = f.nose * (big ? .74 : .82), hz = (t, z) => Y(Math.acos(clamp(z, -1, 1)) / (2 * Math.PI)); void t0; const pane = (xa, xb, za, zb, zc, zd) => { q.beginPath(); q.moveTo(X(xa), hz(xa, za)); q.lineTo(X(xb), hz(xb, zb)); q.lineTo(X(xb), hz(xb, zc)); q.lineTo(X(xa), hz(xa, zd)); q.closePath(); q.fillStyle = '#10171d'; q.fill(); q.strokeStyle = 'rgba(200,205,210,.85)'; q.lineWidth = 2.5 * k; q.stroke(); n.fillStyle = '#3a4a3a'; n.beginPath(); n.moveTo(X(xa), hz(xa, za)); n.lineTo(X(xb), hz(xb, zb)); n.lineTo(X(xb), hz(xb, zc)); n.lineTo(X(xa), hz(xa, zd)); n.fill(); };
      const p = t => mix(t0, t1, t); pane(p(0), p(.42), .999, .999, .66, .42); pane(p(.45), p(.74), .93, .9, .42, .4); pane(p(.77), p(1), .88, .8, .46, .42); }
    if (type === 'skylark') { const xt = x => (noseX(type) - x) / (len * .98), poly = pts => { q.beginPath(); for (const [x, z] of pts) q.lineTo(X(xt(x)), Y(hullV(type, xt(x), z))); q.closePath(); q.fillStyle = '#18232c'; q.fill(); q.strokeStyle = 'rgba(210,214,216,.9)'; q.lineWidth = 4 * k; q.stroke(); };
      poly([[1.34, .5], [1.3, .4], [.95, .3], [.66, .32], [.62, .74], [.72, 2], [1.34, 2]]); poly([[.56, .28], [-.2, .3], [-.2, .7], [.5, .72]]); poly([[-.3, .3], [-.95, .34], [-.9, .66], [-.3, .7]]); poly([[-1.05, .72], [-1.12, .42], [-1.8, .44], [-1.85, 2], [-1.05, 2]]); q.strokeStyle = 'rgba(40,50,60,.5)'; q.lineWidth = 3 * k; q.strokeRect(X(xt(.6)), Y(hullV(type, xt(.6), .72)), X(xt(-.25)) - X(xt(.6)), Y(hullV(type, xt(0), -.42)) - Y(hullV(type, xt(.6), .72))); }
    // Names.
    const name = A.club ? '' : A.name.toUpperCase(), tx = X(big ? a + .05 : .3), up = big ? Y(line(f.hh * .72)) + my(.05) : wl - my(.62), dark = style === 'southbest' ? '#fff' : style === 'spirited' ? '#1b1b1b' : A.tail; const turn = side < 0; // letters must read forward on both sides
    text(q, name, tx, up, my(big ? (T.cargo ? 2.1 : 1.05) : .42), turn, dark, big ? '900' : '700'); if (T.cargo) { /* big billboard name */ }
    text(q, reg, X(big ? .8 : .6), Y(line(big ? -f.hh * .2 : L.windows ? -.3 * f.hh : -f.hh * .35)), my(big ? .42 : .3), turn, style === 'fredex' || style === 'southbest' ? '#fff' : big && style !== 'amerigo' && style !== 'spirited' ? '#fff' : '#20262c', '700');
  });
  const up = t => { t.flipY = false; return t; }; return {map: up(tex(c)), glow: L.windows ? up(tex(cn)) : null};
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)) : g.rect(x, y, w, h); }
function text(g, s, x, y, size, mirrored, color, weight) { if (!s) return; g.save(); g.fillStyle = color; g.font = `italic ${weight} ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textBaseline = 'middle'; const w = g.measureText(s).width; g.translate(x, y); if (mirrored) { g.translate(w, 0); g.scale(-1, 1); } g.fillText(s, 0, 0); g.restore(); }
function tailTexture(type, airline, low) { return once('tail' + type + airline + low, () => { const A = paintOf(type, airline), [c, g] = canvas(256, 256); g.fillStyle = A.tail; g.fillRect(0, 0, 256, 256); g.fillStyle = A.accent; const mid = () => { g.beginPath(); };
  if (airline === 'delto') { mid(); g.moveTo(70, 190); g.lineTo(125, 60); g.lineTo(180, 190); g.lineTo(125, 150); g.fill(); g.fillStyle = '#8d1024'; mid(); g.moveTo(125, 60); g.lineTo(180, 190); g.lineTo(125, 150); g.fill(); }
  else if (airline === 'amerigo') { for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#e8ecef' : i < 4 ? '#1f5fa8' : '#b5202c'; g.fillRect(0, i * 29, 256, 24); } }
  else if (airline === 'unity') { g.strokeStyle = A.accent; g.lineWidth = 5; for (let i = 1; i < 7; i++) { mid(); g.ellipse(250, 120, i * 38, i * 26, 0, 0, 7); g.stroke(); } }
  else if (airline === 'bluejay') { for (let i = 0; i < 64; i++) { g.fillStyle = ['#58a6e0', '#2f62b0', '#0d2c78', '#9fd0f0'][(i * 5 + (i >> 3)) % 4]; g.fillRect(i % 8 * 32, (i >> 3) * 32, 28, 28); } }
  else if (airline === 'southbest') { g.fillStyle = A.accent; g.beginPath(); g.moveTo(0, 256); g.lineTo(256, 90); g.lineTo(256, 160); g.lineTo(90, 256); g.fill(); }
  else if (airline === 'spirited') { g.fillStyle = '#1b1b1b'; for (let i = 0; i < 40; i++) g.fillRect((i * 67) % 256, (i * 41) % 256, 26, 9); }
  else if (airline === 'fredex') { g.beginPath(); g.moveTo(60, 200); g.lineTo(150, 70); g.lineTo(256, 70); g.lineTo(256, 110); g.lineTo(170, 110); g.lineTo(110, 200); g.fill(); }
  else { g.fillRect(0, 150, 256, 26); g.fillRect(0, 190, 256, 10); }
  const t = tex(c); t.wrapS = THREE.RepeatWrapping; return t; }); }

// A real rounded tyre cross-section with reinforced sidewalls and two
// shallow circumferential grooves. Maximum rolling radius remains exactly 1.
function aircraftTyre(){
 const profile=[[.45,-.46],[.57,-.50],[.75,-.48],[.85,-.46],[.94,-.39],[.985,-.30],[1,-.24],[1,-.18],[.98,-.16],[.98,-.13],[1,-.11],[1,.11],[.98,.13],[.98,.16],[1,.18],[1,.24],[.985,.30],[.94,.39],[.85,.46],[.75,.48],[.57,.50],[.45,.46]];
 const g=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),32).rotateX(Math.PI/2),p=g.attributes.position,colors=[];
 for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i)),z=Math.abs(p.getZ(i)),c=r<.58?.42:r<.87?.78:r>.97&&z<.26?.61:.86;colors.push(c,c,c);}
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return g;
}
export function updateAircraftContact(obj,ground,onGround,low=true){
 if(!onGround){obj.userData.contactShadow?.hide();return;}
 if(!obj.userData.contactShadow){const specs=obj.userData.legs.flatMap(l=>l.userData.wheels.map(w=>({wheel:w,radius:l.userData.r,halfWidth:l.userData.width/2,axis:'z'})));const T=TYPES[obj.userData.type];obj.userData.contactShadow=createWheelContact(obj,specs,{axis:'x',len:T.len*.75,width:Math.max(.8,T.b*.13),opacity:low?.27:.12});}
 obj.userData.contactShadow.update(ground,true,low);
}
export function clearAircraftContact(obj){obj.userData.contactShadow?.dispose();delete obj.userData.contactShadow;}
function gearLeg(type, x, y, main) { // the leg hangs from its hinge; wheels stand at -h
  const T = TYPES[type], big = T.mass > 10000, r = main ? big ? (T.mass > 80000 ? .5 : T.mass > 50000 ? .57 : .42) : T.fixedGear ? .2 : type === 'warbird' ? .34 : .28 : big ? .34 : T.tail ? .11 : T.fixedGear ? .17 : .22, w = r * (big ? .55 : .42), g = new THREE.Group(), up = T.tail && !main ? .34 : Math.min(T.h - r, big ? T.h * .62 : T.h * .55), top = -T.h + r + up;
  g.position.copy(V(x, y, top)); const strut = new THREE.Mesh(once('strut', () => new THREE.CylinderGeometry(1, 1, 1, 8)), MAT.lip()); strut.scale.set(r * .2, up, r * .2); strut.position.y = -up / 2; g.add(strut); const drag = strut.clone(); drag.scale.set(r * .1, up * .85, r * .1); drag.rotation.z = main ? .45 : -.5; drag.position.set(main ? up * .18 : -up * .2, -up * .42, 0); g.add(drag);
  const tyre = once('tyre-rounded', aircraftTyre), hub = once('hub', () => new THREE.CylinderGeometry(.55, .55, 1.04, 12).rotateX(Math.PI / 2)), wheels = []; const twin = big || type === 'regent' ? [-1, 1] : [0], axles = T.mass > 80000 && main ? [.62, -.62] : [0];
  for (const ax of axles) for (const s of twin) { const q = new THREE.Group(); q.position.set(ax, -up, s * (w * .9)); const a = new THREE.Mesh(tyre, MAT.tyre()), b = new THREE.Mesh(hub, MAT.lip()); a.scale.set(r, r, w); b.scale.set(r, r, w); q.add(a, b); g.add(q); wheels.push(q); a.castShadow = true; }
  if (T.fixedGear && main) { strut.rotation.x = 0; strut.visible = drag.visible = false; const leg = new THREE.Mesh(once('strut', () => new THREE.CylinderGeometry(1, 1, 1, 8)), MAT.paint('#f2f2ee')); const dy = Math.abs(y) - .35, L = Math.hypot(dy, up); leg.scale.set(.07, L, .045); leg.position.set(0, -up + up / 2, Math.sign(y) * dy / 2); leg.rotation.x = Math.sign(y) * Math.atan2(dy, up); g.add(leg); if (type === 'comet') { const spat = new THREE.Mesh(once('spat', () => new THREE.SphereGeometry(1, 14, 10)), MAT.paint('#1c1d20')); spat.scale.set(.42, .22, .15); spat.position.y = -up + .06; g.add(spat); } }
  if(type==='skylark'&&airArtEnabled(type)){const spat=new THREE.Mesh(once('skylark-pant',()=>new THREE.SphereGeometry(1,24,14)),MAT.paint('#eeeef0'));spat.scale.set(r*1.48,r*.84,r*.69);spat.position.set(.045,-up+r*.39,0);g.add(spat);}
  if (big && !main) for (const s of [-1, 1]) { const d = new THREE.Mesh(once('door', () => new THREE.BoxGeometry(1, 1, .03)), MAT.paint('#e6e8ea')); d.scale.set(r * 4, r * 1.9, 1); d.position.set(0, -.1, s * r * 1.5); g.add(d); }
  g.userData = {wheels, r, main, up, width:w}; return g; }

// One aircraft, ready to place: root faces +x. `pose(state)` moves everything that moves.
export function buildAircraft(type, airline = 'club', {reg = 'N585RB', low = false, cockpit = false} = {}) {
  const L = LOOKS[type], T = TYPES[type], A = paintOf(type, airline), root = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(), lod = new THREE.LOD(), interior = new THREE.Group(), moving = {flap: [], aileron: [], elevator: [], rudder: [], spoiler: []}, props = [], fans = [], legs = [];
  const mesh = (g, m, parent = near, cast = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast && !low; q.receiveShadow = !low; parent.add(q); return q; }, G = (k, f) => once(type + ':' + k, f);
  const skin = once('hull' + type + airline + low, () => { const t = hullTexture(type, airline, reg, low); return sheen(std({map: t.map, roughness: .3, ...(t.glow ? {emissive: 0xffffff, emissiveMap: t.glow, emissiveIntensity: 1.5} : {})}), 1.1, true); }), tail = once('tailm' + type + airline + low, () => sheen(std({map: tailTexture(type, airline, low), roughness: .32}), 1.1)), big = T.mass > 10000, wingMat = big ? MAT.grey() : T.kind === 'jet' || type === 'regent' ? MAT.paint('#e9ebec') : type === 'warbird' ? MAT.metal() : MAT.paint(A.body), tailMat = big && airline !== 'southbest' ? MAT.grey() : wingMat;
  const detailed=airArtEnabled(type);
  const hull = mesh(G('fus:'+low+':'+detailed, () => geo(fuselage(type, detailed?(low?40:56):(low?26:44), detailed?(low?24:36):(low?16:28)))), skin); hull.name = 'hull';
  if(detailed){
    const d=once('air-detail:'+type+':'+low,()=>aircraftDetail(type,low));
    const paint=MAT.paint(A.body),trim=once('airart-trim',()=>sheen(std({color:0x4e555a,roughness:.44,metalness:.24,side:THREE.DoubleSide}),.8)),glass=once('airart-glass',()=>sheen(std({color:0x557789,roughness:.12,metalness:.05,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide}),1.4));
    const mats={trim,glass,cabinGlass:MAT.glass(),paint,dark:MAT.dark(),metal:MAT.lip(),panel:once('airart-panel',()=>std({color:0x303235,roughness:.76,side:THREE.DoubleSide})),seat:once('airart-seat',()=>std({color:0x737d82,roughness:.72,side:THREE.DoubleSide})),bubbleSeats:once('airart-bubble-seat',()=>std({color:0x3b4547,roughness:.72,side:THREE.DoubleSide})),interiorGlass:once('airart-interior-glass',()=>std({color:0xa0becb,roughness:.32,transparent:true,opacity:.10,depthWrite:false,side:THREE.DoubleSide})),instruments:once('airart-instrument',()=>std({color:0xb9c0bf,roughness:.48,side:THREE.DoubleSide})),screen:once('airart-display',()=>std({color:0x24495c,roughness:.36,emissive:0x163648,emissiveIntensity:.24,side:THREE.DoubleSide}))};
    for(const [k,a] of Object.entries(d))if(a.i.length){const child=mesh(G('air-detail:'+k+':'+low,()=>geo(a)),mats[k],['panel','seat','screen','instruments','interiorGlass'].includes(k)?interior:near,false);child.name='airframe-detail-'+k;if(k==='glass'||k==='cabinGlass'||k==='interiorGlass')child.renderOrder=3;}
    interior.visible=!!cockpit;interior.name='original-flight-deck-art';near.add(interior);
  }
  const place = (set, mat, side) => { mesh(G(set.key, () => geo(set.fixed, false)), mat); for (const p of set.parts) { const g = new THREE.Group(), m = mesh(G(set.key + p.name + p.a[1].toFixed(2), () => geo(p.mesh)), mat, g); g.position.copy(V(...p.a)); g.userData.axis = V(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]).normalize().multiplyScalar(side); near.add(g); (moving[p.name] ||= []).push({g, side, m, home: g.position.clone(), chord: p}); } };
  for (const side of [1, -1]) { const w = once(type + 'wing' + side, () => Object.assign(wings(type, side), {key: 'w' + side})), h = once(type + 'tp' + side, () => Object.assign(tailplane(type, side), {key: 't' + side})); place(w, wingMat, side); place(h, tailMat, side); }
  place(once(type + 'fin', () => Object.assign(fin(type), {key: 'fin'})), tail, 1); if (moving.rudder[0]) moving.rudder[0].g.userData.axis = V(moving.rudder[0].chord.b[0] - moving.rudder[0].chord.a[0], 0, moving.rudder[0].chord.b[2] - moving.rudder[0].chord.a[2]).normalize();
  // Engines.
  for (const e of engines(type)) { const paint = e.kind === 'prop' ? MAT.paint(A.body) : airline === 'southbest' ? MAT.paint('#2d4bb0') : airline === 'bluejay' ? MAT.paint('#16357f') : airline === 'fredex' ? MAT.paint('#f1f1f1') : airline === 'spirited' ? MAT.paint('#1d1d1d') : MAT.paint(e.kind === 'rear' ? A.body : '#e3e6e8');
    if (e.kind === 'prop') { mesh(G('nac', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[0, .16], [-.12, .34], [-.5, .46], [-e.len * .55, .46], [-e.len, .1]].map(([x, r]) => [x, r * e.r / .46]), detailed?28:16, 1.25); return geo(m); }), paint).position.copy(V(e.x, e.y, e.z)); props.push(prop(L.prop, V(e.x + .12, e.y, e.z), e.side)); for (const s of [-1, 1]) { const p = mesh(STACK(), MAT.hot()); p.position.copy(V(e.x - .7, e.y + s * .44, e.z + .02)); } continue; }
    const g = new THREE.Group(), sq = e.flat ? .88 : 1, R = e.r; g.position.copy(V(e.x, e.y, e.z)); near.add(g);
    mesh(G('nac', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[0, R * .9], [-.05 * e.len, R], [-.3 * e.len, R * 1.03], [-.62 * e.len, R * .95], [-.74 * e.len, R * .8]], detailed?(low?24:40):(low?14:26), sq); return geo(m); }), paint, g); mesh(G('lip', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[-.16 * e.len, R * .78], [-.05 * e.len, R * .8], [0, R * .86], [.012 * e.len, R * .9], [0, R * .93], [-.05 * e.len, R * 1.005]], low ? 14 : 26, sq); const q = geo(m); return q; }), MAT.lip(), g);
    mesh(G('core', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[-.7 * e.len, R * .62], [-.9 * e.len, R * .46], [-e.len, R * .4], [-.98 * e.len, R * .3], [-1.12 * e.len, .04]], 16); return geo(m); }), MAT.hot(), g); mesh(G('duct', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[-.74 * e.len, R * .79], [-.7 * e.len, R * .5]], 20, sq); return geo(m); }), MAT.dark(), g, false);
    const fan = mesh(G('fan', () => new THREE.CircleGeometry(R * .79, 26).rotateY(Math.PI / 2)), MAT.fan(), g, false); fan.position.x = -.15 * e.len; fan.scale.y = 1; fans.push(fan);
    if(detailed){const py=mesh(G('sculpted-pylon:'+e.side+':'+low,()=>geo(pylonArt(e,low))),e.kind==='rear'?paint:MAT.grey(),g);py.name='contoured-engine-pylon';}else{const py = mesh(once('pyl' + type, () => new THREE.BoxGeometry(1, 1, 1)), e.kind === 'rear' ? paint : MAT.grey(), g); if (e.kind === 'rear') { py.scale.set(e.len * .5, .22, 1.1); py.position.set(-.45 * e.len, 0, e.side * (R * .95 + .25) * 1); } else { py.scale.set(e.len * .82, R * .75, .3); py.position.set(-.62 * e.len, R * .98, 0); py.rotation.z = -.1; }} }
  if (L.prop && !L.eng) { const nx = noseX(type); props.push(prop(L.prop, V(nx + .06, 0, section(type, .01).z), 1)); }
  function prop(p, at, side) { const g = new THREE.Group(), blades = new THREE.Group(); g.position.copy(at); const spin = mesh(once('spin' + p.r, () => { const m = new Mesh(), s = p.r > 1.5 ? .3 : .17; lathe(m, 0, 0, 0, [[.28 * s / .17, .005], [.2 * s / .17, s * .5], [.08 * s / .17, s * .85], [-.06, s]], 14); return geo(m); }), type === 'warbird' ? MAT.paint('#c8322a') : MAT.lip(), g, false); void spin;
    const bg = once('blade' + p.r, () => { const m = new Mesh(), rows = [.1, .3, .55, .8, 1].map((t, i) => { const c = p.r * [.075, .1, .105, .085, .04][i] * (p.blades > 2 ? 1.25 : 1), a = mix(1.05, .35, t); return [-1, 1].map(s => m.v(Math.sin(a) * c * s * .9, Math.cos(a) * c * s, t * p.r)); }); m.grid(rows); m.grid(rows.map(r => [...r].reverse())); return geo(m); }); for (let i = 0; i < p.blades; i++) { const b = mesh(bg, MAT.dark(), blades, false); b.rotation.x = i / p.blades * Math.PI * 2; } g.add(blades); const disc = new THREE.Mesh(once('disc' + p.r, () => new THREE.CircleGeometry(p.r, 36).rotateY(Math.PI / 2)), MAT.blur()); disc.visible = false; g.add(disc); near.add(g); return {g, blades, disc, side, a: Math.random() * 6}; }
  // Cabins of the small ones.
  if (type === 'skylark') for (const s of [1, -1]) { const st = mesh(once('strut', () => new THREE.CylinderGeometry(1, 1, 1, 8)), MAT.paint(A.body)), a = V(-.05, s * .5, -.42), b = V(.0, s * 2.7, .92), d = b.clone().sub(a); st.scale.set(.06, d.length(), .03); st.position.copy(a).addScaledVector(d, .5); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
  if (L.bubble) { const [x, half, r, top] = L.bubble, sill = section(type, (noseX(type) - x) / (T.len * .98)), z = sill.z + sill.hh * .72, b = mesh(G('bub', () => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), MAT.glass(), near, false); b.scale.set(half, top - z + .06, r); b.position.copy(V(x, 0, z)); b.renderOrder = 2; for (const q of detailed?[]:(type === 'comet' ? [.45, -.45] : [-.1])) { const s = mesh(once('seat', () => new THREE.BoxGeometry(.12, .5, .4)), MAT.dark()); s.position.copy(V(x + q - .25, 0, z + .08)); s.rotation.z = .2; } const fr = mesh(once('frame', () => new THREE.TorusGeometry(1, .035, 6, 16, Math.PI).rotateY(Math.PI / 2)), MAT.dark(), near, false); fr.scale.set(1, (top - z) * .93, r * .95); fr.position.copy(V(x + half * .35, 0, z)); }
  if (L.scoop) { const s = mesh(G('scoop', () => { const m = new Mesh(); lathe(m, 0, 0, 0, [[.05, .2], [0, .3], [-.8, .36], [-2.2, .08]], 14); return geo(m); }), MAT.metal()); s.position.copy(V(-.3, 0, -.62)); for (const e of [1, -1]) for (let i = 0; i < 6; i++) { const x = mesh(STACK(), MAT.hot(), near, false); x.scale.setScalar(.55); x.position.copy(V(3.55 - i * .24, e * .46, .32)); } }
  if (cockpit) { /* dash is built by flight3d.js */ }
  // Landing gear.
  const noseLeg = gearLeg(type, T.nose, 0, false); legs.push(noseLeg); for (const s of [1, -1]) legs.push(gearLeg(type, T.main[0], s * T.main[1], true)); if (T.tail) { const g = legs[0]; g.position.y = -T.h * .38 + g.userData.r + g.userData.up; } for (const l of legs) { near.add(l); l.userData.home = l.position.clone(); }
  // From far off: one simple shape.
  { const m = new THREE.Mesh(G('lowhull', () => geo(fuselage(type, 12, 10))), skin); far.add(m); for (const s of [1, -1]) { far.add(new THREE.Mesh(G('lw' + s, () => geo(wings(type, s, true).fixed)), wingMat)); far.add(new THREE.Mesh(G('lt' + s, () => geo(tailplane(type, s, true).fixed)), tailMat)); } far.add(new THREE.Mesh(G('lf', () => geo(fin(type, true).fixed)), tail)); for (const e of engines(type)) { const q = new THREE.Mesh(once('ln' + type, () => new THREE.CylinderGeometry(e.r * .9, e.r * .7, e.len * .8, 8).rotateZ(-Math.PI / 2)), MAT.dark()); q.position.copy(V(e.x - e.len * .4, e.y, e.z)); far.add(q); } }
  lod.addLevel(near, 0); lod.addLevel(far, (low ? 170 : 330) * Math.max(.5, T.b / 30)); root.add(lod);
  // Lamps: where they are and what they do (drawn by the glow field in airport3d.js).
  const tip = wingAt(type)(1, 1), fx = finAt(type), lamps = [{at: V(tip.x, tip.y, tip.z), c: [1, .06, .04], k: 'nav', s: .8}, {at: V(tip.x, -tip.y, tip.z), c: [.05, 1, .25], k: 'nav', s: .8}, {at: V(tailX(type), 0, section(type, .99).z), c: [1, 1, .95], k: 'nav', s: .6}, {at: V(-.5, 0, L.fus.zc + L.fus.hh + .15), c: [1, .05, .02], k: 'beacon', s: 1.6}, {at: V(-.5, 0, L.fus.zc - L.fus.hh - .12), c: [1, .05, .02], k: 'beacon', s: 1.4}, {at: V(tip.x - tip.c, tip.y, tip.z), c: [1, 1, 1], k: 'strobe', s: 2.6}, {at: V(tip.x - tip.c, -tip.y, tip.z), c: [1, 1, 1], k: 'strobe', s: 2.6}, ...[1, -1].map(s => { const w = wingAt(type)(.13, s); return {at: V(w.x + .1, w.y, w.z), c: [1, .96, .86], k: 'land', s: T.mass > 10000 ? 3.4 : 2}; }), {at: V(T.nose + .2, 0, -T.h * .55), c: [1, .95, .85], k: 'taxi', s: 1.6}];
  if (big) for (const s of [1, -1]) lamps.push({at: V(fx.tipLE - 1.5, s * 1.4, fx.base + 1.5), c: [1, .95, .85], k: 'logo', s: .01});
  const q = new THREE.Quaternion();
  root.userData = {type, airline, lamps, legs, props, fans, lod, near, far, moving, hull, eye: V(...eyePoint(type)), eyeBody: eyePoint(type), pose(s, dt) { // s: {roll, pitch, yaw (stick), flaps, gear, spoiler, spool, v, onGround}
    if(detailed){interior.visible=!!s.cockpitView;if(!L.bubble&&type!=='skylark'){for(const child of near.children)if(['airframe-detail-trim','airframe-detail-glass','airframe-detail-cabinGlass'].includes(child.name))child.visible=!s.cockpitView;}}
    if (lod.getCurrentLevel() > 0 && !s.near) { return; }
    const flap = (s.flaps || 0) * .72; for (const p of moving.flap) { p.g.quaternion.setFromAxisAngle(p.g.userData.axis, flap); p.g.position.copy(p.home); p.g.position.x -= flap * (big ? .55 : .12); p.g.position.y -= flap * (big ? .22 : .04); }
    for (const p of moving.aileron) p.g.quaternion.setFromAxisAngle(p.g.userData.axis, -(s.roll || 0) * .38 * p.side * -1); for (const p of moving.elevator) p.g.quaternion.setFromAxisAngle(p.g.userData.axis, -(s.pitch || 0) * .42); for (const p of moving.rudder) p.g.quaternion.setFromAxisAngle(p.g.userData.axis, (s.yaw || 0) * .42); for (const p of moving.spoiler) p.g.visible = Math.max(s.spoiler || 0, (s.roll || 0) * p.side < -.3 ? .25 : 0) > .02, p.g.quaternion.setFromAxisAngle(p.g.userData.axis, -Math.max(s.spoiler || 0, (s.roll || 0) * p.side < -.3 ? .25 : 0) * .9);
    const gear = T.fixedGear ? 1 : s.gear ?? 1; for (const l of legs) { l.visible = gear > .04; const u = l.userData, fold = (1 - gear) * 1.5; if (T.fixedGear) l.rotation.set(0, 0, 0); else if (u.main) l.rotation.set(T.mass > 10000 || type === 'warbird' ? Math.sign(-u.home.z) * -fold : 0, 0, T.mass > 10000 || type === 'warbird' ? 0 : -fold); else l.rotation.set(0, 0, fold * (T.tail ? -1 : 1)); if (gear < .5) l.position.y = u.home.y + (.5 - gear) * .7; else l.position.y = u.home.y + (s.squash?.[legs.indexOf(l)] || 0); if (s.onGround && s.v) for (const w of u.wheels) w.rotation.z -= s.v / u.r * dt; if (!u.main && !T.tail && gear > .9 && s.onGround) l.rotation.y = -(s.steer || 0) * .9; }
    const rpm = s.engine === 0 || s.engine === false ? 0 : .25 + .75 * (s.spool || 0); for (const p of props) { p.rpm = (p.rpm || 0) + (rpm - (p.rpm || 0)) * Math.min(1, dt * 1.2); p.a += p.rpm * 95 * dt; p.blades.rotation.x = p.a; const fast = p.rpm > .22; p.disc.visible = fast; p.blades.visible = !fast || p.rpm < .5; } for (const f of fans) f.rotation.x += (.6 + 26 * (s.spool || 0)) * dt * (s.engine === 0 || s.engine === false ? .1 : 1); void q; }};
  return root;
}

// ---- Glow: lamps as points with a smallest size on screen, so an approach light or a strobe carries for miles. ----
export function glowField(max) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max), dir = new Float32Array(max * 4);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('dir', new THREE.BufferAttribute(dir, 4)); g.setDrawRange(0, 0);
  const u = {scale: {value: 600}, day: {value: .25}, night: NIGHT, minPx: {value: 1.6}, haze: {value: 14000}};
  const m = new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 color; attribute float size; attribute vec4 dir; varying vec3 vC; uniform float scale, day, night, minPx, haze;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); float d = max(.1, -mv.z), px = size * scale / d; vec3 to = normalize(cameraPosition - (modelMatrix * vec4(position, 1.)).xyz);
      float beam = dir.w > 0. ? smoothstep(dir.w - .25, min(1., dir.w + .1), dot(to, dir.xyz)) : 1., k = mix(day, 1., night) * beam * exp(-d / haze); float s = clamp(px, minPx, 90.); vC = color * k * clamp(px / minPx * 1.6 + .25, .0, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = k < .004 ? 0. : s;
      #include <logdepthbuf_vertex>
    }`, fragmentShader: `varying vec3 vC;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float a = pow(1. - r, 2.) * .55 + smoothstep(.16, .0, r); gl_FragColor = vec4(vC * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; let n = 0; const A = g.attributes;
  return {object: o, uniforms: u, begin() { n = 0; }, add(x, y, z, c, s, k = 1, d = null, cone = 0) { if (n >= max) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; col[n * 3] = c[0] * k; col[n * 3 + 1] = c[1] * k; col[n * 3 + 2] = c[2] * k; size[n] = s; dir[n * 4 + 3] = d ? cone : 0; if (d) { dir[n * 4] = d[0]; dir[n * 4 + 1] = d[1]; dir[n * 4 + 2] = d[2]; } n++; }, end() { g.setDrawRange(0, n); for (const k of ['position', 'color', 'size', 'dir']) A[k].needsUpdate = true; }, get count() { return n; }};
}
const P = new THREE.Vector3();
export function addLamps(field, obj, s, t) { // s: {nav, beacon, strobe, land, taxi}
  obj.updateMatrixWorld(); const h = (obj.id * .37) % 1; for (const l of obj.userData.lamps) { let k = 0, d = null, cone = 0; if (l.k === 'nav') k = s.nav ? 1 : 0; else if (l.k === 'beacon') k = s.beacon && (t * .95 + h) % 1 < .12 ? 1.6 : 0; else if (l.k === 'strobe') { const f = (t * .83 + h) % 1; k = s.strobe && (f < .035 || f > .09 && f < .125) ? 2.4 : 0; } else if (l.k === 'land') { k = s.land ? 2.2 : 0; } else if (l.k === 'taxi') k = s.taxi ? 1.3 : 0; if (!k) continue;
    if (l.k === 'land' || l.k === 'taxi') { P.set(1, -.05, 0).applyQuaternion(obj.quaternion); d = [P.x, P.y, P.z]; cone = .45; } P.copy(l.at).applyMatrix4(obj.matrixWorld); field.add(P.x, P.y, P.z, l.c, l.s, k, d, cone); } }
const Q = new THREE.Quaternion(), E = new THREE.Euler();
export function orient(obj, heading, pitch, bank) { E.set(bank, heading, pitch, 'YZX'); obj.quaternion.setFromEuler(E); }
export function orientQuat(obj, q) { obj.quaternion.set(q[1], q[3], -q[2], q[0]); void Q; }
