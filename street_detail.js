import {shopKinds} from '/architecture_core.mjs';
import {roadJunctions} from '/curb_layout.mjs';
import {initialFuel} from '/vehicle_fuel.mjs';
// Street-level detail for the browser build, aimed at the owner's reference pictures (dusk brick streets,
// glowing lamps, wet reflective asphalt, colourful storefronts with fire escapes and signs):
//  - lamp glow: lit lanterns, soft halos, warm light pools on the pavement and long reflection streaks on wet roads;
//  - storefronts: framed glazing (mullions, transom, a glazed door with a push bar, panelled bulkheads) in front of
//    invented shop rooms drawn per pixel with depth, reflections of the street, fabric awnings, projecting neon blade signs;
//  - fire escapes on brick mid-rises.
// Everything is generated (original art, no photos); positions are estimates and the businesses are parody.
import * as THREE from '/vendor/three.module.min.js';
import {coatScene} from '/surface.js';
import {distantCar} from '/car3d.js';
import {NIGHT, WET} from '/weather.js';
import {FX_SKY, fxUniforms} from '/facade_fx.js';
import {vehicleModel, bodyDims} from '/vehicles.js';
import {parkingOccupancy} from '/parking_layout.mjs';
import {PAINTS, PARK_MIX, bodyFor, BODIES} from '/car_core.mjs';
import {mergeGeometries} from '/vendor/three_addons.js';

const WARM = new THREE.Color(1, .78, .48);
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const rng = seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x6d2b79f5 >>> 0) / 4294967296);
const W = (x, y, h) => new THREE.Vector3(x, h, -y); // game metres (x east, y north, h up) -> three.js

// ---------------------------------------------------------------------------------------------
// Box/quad accumulator: many small parts merged into one geometry per material (one draw call).
class Parts {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  quad(a, b, c, d, n, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], col = [1, 1, 1]) {
    for (const [v, t] of [[a, uv[0]], [b, uv[1]], [c, uv[2]], [a, uv[0]], [c, uv[2]], [d, uv[3]]]) {
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.uv.push(t[0], t[1]); this.c.push(...col);
    }
  }
  // Oriented box: centre (game x, y, h), along = unit game vector for the box's local x, sizes [sx along, sy outward, sz up].
  box(x, y, h, along, sx, sy, sz, col, uvFace) {
    const ax = along[0], ay = along[1], ox = ay, oy = -ax; // outward = right of along (same as wall normals)
    const P = (u, v, w) => W(x + ax * u + ox * v, y + ay * u + oy * v, h + w);
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const c = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]].map(v => P(...v));
    const nA = new THREE.Vector3(ax, 0, -ay), nO = new THREE.Vector3(ox, 0, -oy), up = new THREE.Vector3(0, 1, 0);
    const face = (i, n, uv) => this.quad(c[i[0]], c[i[1]], c[i[2]], c[i[3]], n, uv, col);
    face([3, 2, 6, 7], nO, uvFace?.out); face([1, 0, 4, 5], nO.clone().negate(), uvFace?.in);
    face([0, 3, 7, 4], nA.clone().negate(), uvFace?.left); face([2, 1, 5, 6], nA, uvFace?.right);
    face([4, 7, 6, 5], up); face([0, 1, 2, 3], up.clone().negate());
  }
  geometry() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); return g;
  }
}

// ---------------------------------------------------------------------------------------------
// Textures painted once: shop interiors (8 kinds) and neon blade signs (16 parody names).
const SHOPS = ['bakery', 'diner', 'bar', 'books', 'barber', 'pizza', 'records', 'florist'];
const SIGNS = [['PLATES', '#ff5a3c'], ['GARBAGE PLATE', '#ffd23f'], ['WHITE HOTS', '#fff1c1'], ['BAR', '#ff3f8e'], ['PIZZA', '#ff7a1a'],
  ['TATTOO', '#5cf2ff'], ['RECORDS', '#c77dff'], ['LAUNDRY', '#7dd3fc'], ['LILAC', '#d6a5ff'], ['DINER', '#ff4d4d'], ['BOOKS', '#ffe08a'],
  ['FLOUR', '#fff6df'], ['KODA-ISH', '#ffcc00'], ['TACOS', '#9bff7a'], ['LAKE FX', '#59a5ff'], ['OPEN', '#ff2d55']];
function shopAtlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const g = cv.getContext('2d');
  SHOPS.forEach((kind, i) => {
    const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 256, r = rng(hash(kind));
    const wall = g.createLinearGradient(0, y0, 0, y0 + 256);
    const tones = {bakery: ['#f6d7a6', '#b9824d'], diner: ['#f5f0e6', '#b8b2a6'], bar: ['#7a3b1c', '#2a140a'], books: ['#e9cf9a', '#7b5532'],
      barber: ['#eef4f2', '#9fb3b0'], pizza: ['#f0c27a', '#9b4b1f'], records: ['#4a2a5c', '#1c1024'], florist: ['#e8f2da', '#8ba872']}[kind];
    wall.addColorStop(0, tones[0]); wall.addColorStop(1, tones[1]); g.fillStyle = wall; g.fillRect(x0, y0, 256, 256);
    // ceiling lights
    for (let k = 0; k < 3; k++) { const lx = x0 + 40 + k * 88, gl = g.createRadialGradient(lx, y0 + 18, 2, lx, y0 + 18, 60); gl.addColorStop(0, 'rgba(255,240,200,.95)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gl; g.fillRect(lx - 60, y0, 120, 90); }
    // shelves / counters / stools / racks, kind-specific silhouettes
    g.fillStyle = 'rgba(0,0,0,.35)';
    if (kind === 'books' || kind === 'records') for (let s = 0; s < 4; s++) { g.fillRect(x0 + 10, y0 + 70 + s * 40, 236, 6); for (let b = 0; b < 30; b++) { g.fillStyle = `hsl(${r() * 360},45%,${25 + r() * 35}%)`; g.fillRect(x0 + 12 + b * 8, y0 + 44 + s * 40, 6, 26); } g.fillStyle = 'rgba(0,0,0,.35)'; }
    if (kind === 'diner' || kind === 'bar') { g.fillRect(x0, y0 + 170, 256, 50); for (let s = 0; s < 6; s++) { g.fillStyle = kind === 'diner' ? '#c0262d' : '#1a0d05'; g.fillRect(x0 + 18 + s * 40, y0 + 150, 18, 22); } g.fillStyle = kind === 'bar' ? 'rgba(255,190,90,.8)' : 'rgba(0,0,0,.3)'; for (let b = 0; b < 16; b++) g.fillRect(x0 + 12 + b * 15, y0 + 90, 6, 30); }
    if (kind === 'bakery' || kind === 'pizza') { g.fillRect(x0 + 20, y0 + 150, 216, 70); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x0 + 24, y0 + 152, 208, 30); for (let b = 0; b < 9; b++) { g.fillStyle = kind === 'pizza' ? '#e0a040' : '#d8a060'; g.beginPath(); g.arc(x0 + 40 + b * 22, y0 + 168, 8, 0, 7); g.fill(); } }
    if (kind === 'barber') { for (let s = 0; s < 3; s++) { g.fillStyle = '#8a1c1c'; g.fillRect(x0 + 30 + s * 75, y0 + 150, 40, 50); g.fillStyle = 'rgba(200,230,255,.6)'; g.fillRect(x0 + 26 + s * 75, y0 + 50, 48, 80); } }
    if (kind === 'florist') for (let b = 0; b < 26; b++) { g.fillStyle = `hsl(${[330, 280, 50, 10, 120][b % 5]},70%,60%)`; g.beginPath(); g.arc(x0 + 14 + r() * 228, y0 + 150 + r() * 80, 8 + r() * 8, 0, 7); g.fill(); }
    // A darker floor band (the room's floor and skirting are read from the bottom rows) and a little grime.
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x0, y0 + 236, 256, 20);
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function signAtlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d');
  SIGNS.forEach(([text, color], i) => {
    const x0 = (i % 4) * 256, y0 = Math.floor(i / 4) * 256;
    g.fillStyle = '#16120f'; g.fillRect(x0, y0, 256, 256); g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(x0 + 12, y0 + 12, 232, 232);
    g.save(); g.translate(x0 + 128, y0 + 128); g.rotate(-Math.PI / 2); // vertical blade sign: read top to bottom
    const size = Math.min(64, 220 / Math.max(3, text.length) * 1.7); g.font = `bold ${size}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 18; g.fillStyle = color; g.fillText(text, 0, 0); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(text, 0, 0); g.restore(); g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function shopGlass(atlas) {
  const m = new THREE.MeshStandardMaterial({color: 0x050505, roughness: .05, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, fxUniforms(), {shopAtlas: {value: atlas}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SHOP_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShopPos = (modelMatrix * vec4(position, 1.)).xyz; vShopN = normalize(mat3(modelMatrix) * objectNormal); vShop = shop; vShopUv = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + SHOP_FRAG + '\nvec3 shopEmit = vec3(0.);')
      .replace('#include <map_fragment>', '#include <map_fragment>' + SHOP_MAIN)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += shopEmit;');
  };
  m.customProgramCacheKey = () => 'roc-shop-glass-v1';
  return m;
}

// Shop windows: the glass is one quad per pane; behind it the shader ray-casts an invented shop room (back wall =
// the atlas cell, side walls, floor and lit ceiling) so it has real depth and parallax as you walk past, and the
// glass reflects the street (the same sky/skyline as the facade windows), strongest at grazing angles.
// Attribute `shop` = [atlas cell / 8, room width / 10, random]; uv = metres across the room and above the sill.
const SHOP_PARS = `
attribute vec3 shop;
varying vec3 vShopPos; varying vec3 vShopN; varying vec3 vShop; varying vec2 vShopUv;`;
const SHOP_FRAG = `
uniform sampler2D shopAtlas; uniform float fxNight;
varying vec3 vShopPos; varying vec3 vShopN; varying vec3 vShop; varying vec2 vShopUv;
${FX_SKY}
vec3 shopCell(float k, vec2 q) { // q 0..1 within the cell, 0 = bottom
  vec2 base = vec2(mod(k, 4.) * .25, 1. - (floor(k / 4.) + 1.) * .5);
  return texture2D(shopAtlas, base + clamp(q, .01, .99) * vec2(.25, .5)).rgb;
}
vec3 shopRoom(vec2 o, vec3 r, float w, float k, float h) {
  const float D = 3.8, FL = .45, CE = 3.1;
  float tx = ((r.x > 0. ? w : 0.) - o.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x);
  float ty = ((r.y > 0. ? CE : -FL) - o.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y);
  float tz = -D / min(r.z, -1e-4);
  float t = min(tx, min(ty, tz));
  vec3 p = vec3(o, 0.) + r * t;
  float depth = clamp(-p.z / D, 0., 1.), vy = (p.y + FL) / (CE + FL);
  vec3 col;
  if (t == tz) col = shopCell(k, vec2(p.x / w, vy));                                    // back wall: shelves, counter
  else if (t == tx) col = shopCell(k, vec2(r.x > 0. ? .97 : .03, vy)) * (.8 - .25 * depth); // side walls
  else if (r.y > 0.) {                                                                  // ceiling with light panels
    col = vec3(.82, .8, .76) * .55;
    col += vec3(1., .93, .8) * step(.8, fract(p.z * .6 + h)) * step(.25, fract(p.x * .5)) * 1.6;
  } else {                                                                              // floor: tiles or boards
    vec3 f = shopCell(k, vec2(.5, .02)) * .55;
    col = f * (.82 + .18 * step(.5, fract(floor(p.x * 2.) * .5 + floor(p.z * 2.) * .5)));
  }
  // light falls off toward the back and the room is lit from the ceiling
  return col * (1. - .35 * depth) * (.75 + .25 * vy);
}`;
const SHOP_MAIN = `
{
  vec3 N = normalize(vShopN), V = normalize(cameraPosition - vShopPos), B = vec3(0., 1., 0.), T = normalize(cross(B, N));
  vec3 vt = vec3(dot(V, T), dot(V, B), max(dot(V, N), .04));
  float k = floor(vShop.x * 8. + .5), w = vShop.y * 10.;
  vec3 room = shopRoom(vShopUv, -vt, w, k, vShop.z);
  float open = step(.12, vShop.z);                                   // about one shop in eight is closed after dark
  // Shop lights are on whatever the sky does: by day the street outshines them, from dusk they read clearly.
  float bright = mix(.5, 1.7 * open + .07, smoothstep(0., .55, fxNight));
  float F = .04 + .96 * pow(1. - vt.z, 5.);
  vec3 refl = fxSky(reflect(-V, N)) * (1. - .72 * fxNight);
  shopEmit = room * bright * (1. - F) + refl * F * .9;
  diffuseColor.rgb = vec3(.012);
}`;

// ---------------------------------------------------------------------------------------------
let M = null;
function materials() {
  if (M) return M;
  const shop = shopAtlas(), sign = signAtlas();
  M = {
    shop: shopGlass(shop),
    frame: new THREE.MeshStandardMaterial({vertexColors: true, roughness: .42, metalness: .55}),     // anodised / painted storefront frames
    sign: new THREE.MeshStandardMaterial({map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: .3, roughness: .5, side: THREE.DoubleSide}),
    awning: new THREE.MeshStandardMaterial({vertexColors: true, roughness: .85, side: THREE.DoubleSide}),
    iron: new THREE.MeshStandardMaterial({color: 0x1b1c1e, roughness: .55, metalness: .7, side: THREE.DoubleSide}),
    lantern: new THREE.MeshStandardMaterial({color: 0xfff1cf, emissive: WARM, emissiveIntensity: 0, roughness: .3}),
    halo: new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {night: NIGHT, wet: WET, color: {value: WARM}, scale: {value: 600}},
      // A luminous lamp has a compact bright lens, not a 2.6 m yellow
      // sunball. Wet weather adds a small optical halo; the separately
      // grounded pavement illumination and lamp geometry remain unchanged.
      vertexShader: `uniform float scale, wet; varying float vFade; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(2., scale * (1.05 + .32 * wet) / max(1., -mv.z)); vFade = 1. - smoothstep(160., 320., -mv.z); }`,
      fragmentShader: `uniform float night, wet; uniform vec3 color; varying float vFade; void main(){ vec2 d = gl_PointCoord - .5; float r = length(d) * 2.; float a = exp(-r * r * 18.) * 1.1 + exp(-r * r * 4.) * .085; gl_FragColor = vec4(color * a * night * (1. + .4 * wet) * vFade, 1.); }`}),

  };
  return M;
}
const lanternGeo = new THREE.SphereGeometry(.17, 10, 8);

// Lanterns share a draw per map batch. On Low there is no mirror or
// shadow pass, so submit just the bulbs intersecting the street camera.
// Keep the separate glow sprites and pavement lighting independent: their
// contribution can extend onto the screen even when the bulb is outside.
const bulbBatches = new Set(), bulbView = new THREE.Frustum(), bulbProjection = new THREE.Matrix4();
const bulb = new THREE.Sphere(new THREE.Vector3(), .18), translation = new THREE.Matrix4();
export function frameLanterns(camera) {
  if (!bulbBatches.size) return;
  camera.updateWorldMatrix(true, false);
  bulbView.setFromProjectionMatrix(bulbProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const batch of bulbBatches) {
    const {mesh, lamps, ids} = batch;
    let count = 0, changed = false;
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      bulb.center.set(l.x, l.ground + l.head - .12, -l.y);
      if (!bulbView.intersectsSphere(bulb)) continue;
      if (ids[count] !== i) {
        mesh.setMatrixAt(count, translation.makeTranslation(bulb.center.x, bulb.center.y, bulb.center.z));
        ids[count] = i;
        changed = true;
      }
      count++;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  }
}

// Lamps: [{x, y, ground, head}] in game metres (head = height of the lantern above the ground).
export function lampGlow(lamps, {low = false} = {}) {
  const m = materials(), group = new THREE.Group(), disposables = [];
  if (!lamps.length) return {group, disposables};
  group.name='street-lamp-glow';group.userData.lightSources=lamps;
  const pos = new Float32Array(lamps.length * 3); lamps.forEach((l, i) => pos.set([l.x, l.ground + l.head, -l.y], i * 3));
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); hg.computeBoundingSphere(); disposables.push(hg);
  const halo = new THREE.Points(hg, m.halo); halo.renderOrder = 3; group.add(halo);
  const mx = new THREE.Matrix4(),lan = new THREE.InstancedMesh(lanternGeo, m.lantern, lamps.length);
  lamps.forEach((l, i) => lan.setMatrixAt(i,l.cobra?mx.makeScale(.25,.06,.25).setPosition(l.x,l.ground+l.head-.02,-l.y):mx.makeTranslation(l.x,l.ground+l.head-.12,-l.y)));
  lan.computeBoundingSphere();group.add(lan);
  if (low) {
    const batch = {mesh:lan, lamps, ids:lamps.map((_, i) => i)};
    bulbBatches.add(batch);
    lan.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    lan.addEventListener('dispose', () => bulbBatches.delete(batch));
  }
  // Pavement illumination is painted on actual opaque receiver materials via
  // GroundLightLayer. A transparent plane at lamp ground +.32m cut through
  // feet, poles and parked vehicle tyres. No floating pool or streak here.
  return {group, disposables};
}

// ---------------------------------------------------------------------------------------------
// Storefronts and fire escapes. Call edge() for each street-facing ground-floor wall, then build().
// Storefront frame colours: black and dark bronze anodised aluminium, painted green, oxblood and cream wood.
const FRAMES = [[.05, .05, .055], [.05, .05, .055], [.16, .12, .08], [.16, .12, .08], [.07, .16, .11], [.3, .07, .06], [.62, .58, .5]];
const AWNINGS = [[.55, .08, .08], [.08, .32, .16], [.08, .12, .35], [.38, .05, .12], [.78, .55, .1], [.05, .38, .4], [.12, .12, .12], [.6, .25, .05]];
export class Dressing {
  constructor() { this.shop = new Parts(); this.frame = new Parts(); this.sign = new Parts(); this.awn = new Parts(); this.iron = new Parts(); this.shopLights = []; }
  // a, b: wall ends (game metres, counter-clockwise ring so outward is to the right of a->b); base: ground height.
  storefront(a, b, base, id, {signs = true, theme = null} = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 4.5) return;
    const t = [dx / L, dy / L], o = [t[1], -t[0]], r = rng(hash(id)), bays = Math.max(1, Math.floor(L / 5.2)), bw = L / bays;
    const pool=shopKinds(theme), select=()=>pool?pool[Math.floor(r()*pool.length)]:Math.floor(r()*SHOPS.length);
    const shopKind = select(), frameCol = FRAMES[Math.floor(r() * FRAMES.length)];
    const doorAt = Math.floor(r() * bays); // the shop's entrance is in this bay (the next shown bay when it is a pier)
    let doorDone = false;
    for (let k = 0; k < bays; k++) {
      if (r() < .18) continue; // a plain pier (an entrance planned here moves to the next shop bay)
      const s0 = k * bw + .45, s1 = (k + 1) * bw - .45, P = (s, out) => [a[0] + t[0] * s + o[0] * out, a[1] + t[1] * s + o[1] * out];
      const kind = r() < .7 ? shopKind : select(), seed = r();
      const lo = base + .45, hi = base + 3.05, tr = base + 2.4, n = new THREE.Vector3(o[0], 0, -o[1]);
      // Door: a 1 m glazed leaf, off-centre, in the entrance bay; the glass around it is split so nothing overlaps.
      const door = !doorDone && k >= doorAt ? (doorDone = true, s0 + (s1 - s0) * (.25 + .5 * r())) : null, d0 = door && door - .5, d1 = door && door + .5;
      const pane = (u0, u1, h0, h1) => { // glass quad from u0..u1 along the wall, h0..h1 above ground; room coordinates in metres
        const p0 = P(u0, .05), p1 = P(u1, .05), c = [kind / 8, (s1 - s0) / 10, seed];
        this.shop.quad(W(p0[0], p0[1], h0), W(p1[0], p1[1], h0), W(p1[0], p1[1], h1), W(p0[0], p0[1], h1), n,
          [[u0 - s0, h0 - lo], [u1 - s0, h0 - lo], [u1 - s0, h1 - lo], [u0 - s0, h1 - lo]], c);
      };
      if (door) { pane(s0, d0, lo, hi); pane(d1, s1, lo, hi); pane(d0, d1, tr + .06, hi); pane(d0, d1, base + .12, tr - .1); }
      else pane(s0, s1, lo, hi);
      // Frame (proud of the glass so it catches light and shadow): head, transom, sill, jambs, mullions.
      const bar = (u0, u1, h, size = .09) => { const c = P((u0 + u1) / 2, .1); this.frame.box(c[0], c[1], h, t, u1 - u0, .1, size, frameCol); };
      const post = (u, h0, h1, size = .08) => { const c = P(u, .1); this.frame.box(c[0], c[1], (h0 + h1) / 2, t, size, .11, h1 - h0, frameCol); };
      bar(s0 - .06, s1 + .06, hi, .14); bar(s0, s1, tr, .07);
      if (door) { bar(s0, d0, lo); bar(d1, s1, lo); } else bar(s0, s1, lo);
      post(s0, base, hi, .12); post(s1, base, hi, .12);
      const mullions = Math.max(1, Math.round((s1 - s0) / 1.7));
      for (let i = 1; i < mullions; i++) { const u = s0 + (s1 - s0) * i / mullions; if (!door || u < d0 - .25 || u > d1 + .25) post(u, lo, hi, .06); }
      if (door) { // stiles, rails, a brass push bar, and the threshold
        post(d0, base, hi, .1); post(d1, base, hi, .1); bar(d0, d1, tr - .04, .12); bar(d0, d1, base + .08, .16);
        const pb = P(door, .2); this.frame.box(pb[0], pb[1], base + 1.05, t, .7, .04, .04, [.72, .58, .3]);
      }
      // Bulkhead under the glass: panelled, in the frame colour or stone.
      const bh = (u0, u1) => { const c = P((u0 + u1) / 2, .09); this.frame.box(c[0], c[1], (base - .2 + lo) / 2, t, u1 - u0, .12, lo - base + .2, frameCol.map(v => v * .8)); };
      if (door) { if (d0 - s0 > .2) bh(s0, d0); if (s1 - d1 > .2) bh(d1, s1); } else bh(s0, s1);
      // fabric awning: sloped panel + front valance, in one of the shop colours
      if (r() < .62) {
        const c = AWNINGS[Math.floor(r() * AWNINGS.length)], w0 = P(s0 - .15, 0), w1 = P(s1 + .15, 0), f0 = P(s0 - .15, 1.35), f1 = P(s1 + .15, 1.35);
        const top = base + 3.55, front = base + 3.0, nUp = new THREE.Vector3(o[0] * .4, .92, -o[1] * .4).normalize();
        this.awn.quad(W(f0[0], f0[1], front), W(f1[0], f1[1], front), W(w1[0], w1[1], top), W(w0[0], w0[1], top), nUp, undefined, c);
        this.awn.quad(W(f0[0], f0[1], front - .32), W(f1[0], f1[1], front - .32), W(f1[0], f1[1], front), W(f0[0], f0[1], front), n, undefined, c.map(v => v * .8));
        for (const [e0, e1, nn] of [[w0, f0, -1], [w1, f1, 1]]) this.awn.quad(W(e0[0], e0[1], top), W(e1[0], e1[1], front), W(e1[0], e1[1], front - .32), W(e0[0], e0[1], top - .02), new THREE.Vector3(t[0] * nn, 0, -t[1] * nn), undefined, c.map(v => v * .7));
      }
      this.shopLights.push(P((s0 + s1) / 2, 1.2).concat(base));
      // projecting neon blade sign, readable from up and down the street
      if (signs && k === 0 && r() < .55) {
        const sIdx = Math.floor(r() * SIGNS.length), su = (sIdx % 4) / 4, sv = 1 - Math.floor(sIdx / 4) / 4, uvS = [[su, sv - .25], [su + .25, sv - .25], [su + .25, sv], [su, sv]];
        const c = P(s0 - .2, .65); // blade perpendicular to the wall: its "along" axis is the outward normal
        this.sign.box(c[0], c[1], base + 4.6, o, 1.0, .1, 1.9, [1, 1, 1], {out: uvS, in: [uvS[1], uvS[0], uvS[3], uvS[2]], left: [[0, 0], [.001, 0], [.001, .001], [0, .001]], right: [[0, 0], [.001, 0], [.001, .001], [0, .001]]});
        this.iron.box(...P(s0 - .2, .2), base + 5.6, o, .5, .05, .05);
        this.iron.box(...P(s0 - .2, .2), base + 3.6, o, .5, .05, .05);
      }
    }
  }
  // One glazed pane with a furnished shop room behind it, for storefronts whose frames are drawn elsewhere (city_forms.mjs).
  room(a, b, lo, hi, id) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .4 || hi - lo < .4) return;
    const r = rng(hash(id)), c = [Math.floor(r() * SHOPS.length) / 8, L / 10, r()];
    this.shop.quad(W(a[0], a[1], lo), W(b[0], b[1], lo), W(b[0], b[1], hi), W(a[0], a[1], hi), new THREE.Vector3(dy / L, 0, dx / L), [[0, 0], [L, 0], [L, hi - lo], [0, hi - lo]], c);
    this.shopLights.push([(a[0] + b[0]) / 2 + dy / L * 1.2, (a[1] + b[1]) / 2 - dx / L * 1.2, lo - .4]);
  }
  // Black steel fire escape: landings every storey, railings, stairs between landings and a drop ladder.
  fireEscape(a, b, base, top, id) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 7) return;
    const t = [dx / L, dy / L], o = [t[1], -t[0]], r = rng(hash(id + 'fe')), mid = L * (.3 + r() * .4), w = 3.6, d = 1.15;
    const P = (s, out) => [a[0] + t[0] * (mid + s) + o[0] * out, a[1] + t[1] * (mid + s) + o[1] * out];
    let floors = 0;
    for (let h = base + 4.6; h < top - 1.8; h += 3.5, floors++) {
      const c = P(0, d / 2 + .05);
      this.iron.box(c[0], c[1], h, t, w, d, .06);                                              // grated landing
      const rail = P(0, d + .05); this.iron.box(rail[0], rail[1], h + 1.0, t, w, .05, .05); this.iron.box(rail[0], rail[1], h + .5, t, w, .04, .04);
      for (const s of [-w / 2, -w / 4, 0, w / 4, w / 2]) { const p = P(s, d + .05); this.iron.box(p[0], p[1], h + .5, t, .04, .04, 1.0); }
      for (const s of [-w / 2, w / 2]) { const p = P(s, d / 2 + .05); this.iron.box(p[0], p[1], h + 1.0, o, d, .05, .05); this.iron.box(p[0], p[1], h + .5, o, d, .04, .04); }
      for (const s of [-w / 2 + .3, w / 2 - .3]) { const p = P(s, .1); this.iron.box(p[0], p[1], h - .25, o, .25, .06, .5); } // brackets
      if (h + 3.5 < top - 1.8) { // stair up to the next landing, alternating direction
        const dir = floors % 2 ? 1 : -1, run = 2.2, rise = 3.5, len = Math.hypot(run, rise), c2 = P(dir * .1, d * .55);
        const ang = Math.atan2(rise, run), g = new THREE.BoxGeometry(len, .06, .7); g.rotateZ(dir * ang);
        const m4 = new THREE.Matrix4().makeRotationY(Math.atan2(t[1], t[0])).setPosition(W(c2[0], c2[1], h + rise / 2));
        g.applyMatrix4(m4); const pa = g.attributes.position, na = g.attributes.normal, idx = g.index.array;
        for (let i = 0; i < idx.length; i++) { const j = idx[i]; this.iron.p.push(pa.getX(j), pa.getY(j), pa.getZ(j)); this.iron.n.push(na.getX(j), na.getY(j), na.getZ(j)); this.iron.uv.push(0, 0); this.iron.c.push(1, 1, 1); }
        g.dispose();
      }
    }
    if (floors) { const p = P(w / 2 - .4, d * .7); this.iron.box(p[0], p[1], base + 3.3, t, .45, .04, 2.4); } // drop ladder, pulled up
  }
  build(group, disposables) {
    const m = materials();
    for (const [parts, mat, shadow] of [[this.shop, m.shop, false], [this.frame, m.frame, true], [this.sign, m.sign, true], [this.awn, m.awning, true], [this.iron, m.iron, true]]) {
      const g = parts.geometry(); if (!g) continue;
      if (parts === this.shop) g.setAttribute('shop', g.getAttribute('color'));
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = shadow; mesh.receiveShadow = true; group.add(mesh); disposables.push(g);
    }
    // shop light spilling onto the pavement at night
    if (this.shopLights.length) {
      (group.userData.groundLightSources??=[]).push(...this.shopLights.map(([x,y,g])=>({x,y,ground:g,radius:2.5,reflect:false})));
    }
  }
}

// Per frame: night drives lanterns, shop windows and neon (cheap: a few uniforms).
export function tickStreet() {
  if (!M) return; const n = NIGHT.value;
  M.halo.visible = n > 0; // zero additive contribution in full daylight
  M.lantern.emissiveIntensity = n * 3.2;
  M.sign.emissiveIntensity = .25 + n * 2.4;
}

// ---------------------------------------------------------------------------
// Parked cars along the curb (estimated: OSM rarely says where people park). Side streets and collectors
// get a parking lane unless tagged otherwise; arterials and intersections stay clear. Each car body is
// merged per material once per kind and drawn instanced per chunk, with the paint colour per instance.
const PARK_PROTO = new Map();
function parkProto(kind, variant, far) {
  const key = bodyFor(kind, variant) + ':' + far; if (PARK_PROTO.has(key)) return PARK_PROTO.get(key);
  const car = far==='ultra'?distantCar(bodyFor(kind,variant),0xfefefe,true):vehicleModel(kind, 0xfefefe, variant, {parked: true, far}), byMat = new Map(); car.updateMatrixWorld(true);
  car.traverse(o => { if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && o.material.vertexColors) && !(k === 'uv' && o.material.map)) g.deleteAttribute(k);
    const gi = g.index ? g.toNonIndexed() : g; (byMat.get(o.material) || byMat.set(o.material, []).get(o.material)).push(gi); });
  const parts = [];
  for (const [m, list] of byMat) {
    const geometry = mergeGeometries(list); if (!geometry) continue;
    const paint = m.color?.getHex() === 0xfefefe;
    parts.push({geometry, material: paint ? m.userData.kitPaint?.(0xffffff) || new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .3, metalness: .45}) : m, paint});
  }
  PARK_PROTO.set(key, parts); return parts;
}
const PARKED = new Set(), PARK_NEAR = 34, PARK_EXIT = 40, lastPark = new THREE.Vector3(1e9, 0, 0);
function sortParked(group, eye) {
  for (const set of group.userData.sets) {
    // Retain the detailed mesh through a short transition zone to avoid popping in traffic.
    const near = set.list.map((it,i) => !!eye && it.pos.distanceToSquared(eye) <
      (set.state[i] === '1' ? PARK_EXIT ** 2 : PARK_NEAR ** 2));
    const state = near.map(Number).join(''); if (state === set.state) continue; set.state = state;
    for (const [meshes, want] of [[set.near, true], [set.far, false]]) for (const mesh of meshes) {
      let n = 0; set.list.forEach((it, i) => { if (near[i] !== want) return; mesh.setMatrixAt(n, it.matrix); if (mesh.userData.paint) mesh.setColorAt(n, it.paint); n++; });
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
// Every frame, but only does anything once the camera has moved 2 m or new cars have streamed in.
let parkedSeen = 0;
export function tickParked(eye,camera=null) {
  tickLotBatches(eye,camera);
  if (eye.distanceTo(lastPark) < 2 && parkedSeen === PARKED.size) return;
  lastPark.copy(eye); for (const g of PARKED) if (g.userData.placed && !g.parent?.parent) PARKED.delete(g); else { if (g.parent?.parent) g.userData.placed = true; sortParked(g, eye); } parkedSeen = PARKED.size;
}
// Same rule as world_trees.py road_width (tests/test_streets.py compares them).
export const CORE = {center: [-692.5, 499.5], radius: 900, width: 10};
export function carriageway(t, points) {
  const w = Number(t.width), lanes = Number(t.lanes), mid = points[points.length >> 1], oneway = ['yes', '1', '-1', 'true'].includes(t.oneway);
  if (w > 0 && w <= 20) return w; if (lanes > 0 && lanes <= 10) return lanes * 3.3;
  return ['secondary', 'tertiary'].includes(t.highway) && !oneway && Math.hypot(mid[0] - CORE.center[0], mid[1] - CORE.center[1]) < CORE.radius ? CORE.width : 6.6;
}
const NO_PARK = /^(no|no_parking|no_stopping|separate|fire_lane)$/;
// roads: [{points, tags}] (OSM ways); returns {group, colliders: [{x, y, heading}]} for the cars inside the chunk.
export function parkedCars(roads, [x0, y0, x1, y1], groundAt, seed = 1, clear = []) {
  const r = rng(seed * 7919 + 13), items = [];
  // Junctions: nodes shared by two or more roads (OSM ways run straight through intersections).
  const junctions = roadJunctions(roads);
  for (const f of roads) {
    const t = f.tags || {}, hw = t.highway;
    if (!['residential', 'tertiary', 'secondary', 'unclassified', 'living_street'].includes(hw) || t.bridge === 'yes' || t.tunnel === 'yes') continue;
    const half = carriageway(t, f.points) / 2; // the drawn kerb-to-kerb width
    const both = t['parking:both'] ?? t['parking:lane:both'], sideTag = s => t['parking:' + s] ?? t['parking:lane:' + s] ?? both;
    const oneway = t.oneway === 'yes' || t.oneway === '-1';
    // Traffic drives 1.45 m off the centre line (LANE in gameplay.js) and the player's car is left near it, also on
    // one-way streets: only park where that lane stays clear.
    if (half < 4.7) continue;
    const bike = s => (t['cycleway:' + s] ?? t['cycleway:both'] ?? t.cycleway) === 'lane' && !sideTag(s); // never park in a painted bike lane
    const sides = [[1, 'left'], [-1, 'right']].filter(([, s]) => !bike(s) && !NO_PARK.test(sideTag(s) || '') && (!oneway || s === 'right' || sideTag(s)));
    if (!sides.length || (hw === 'secondary' && !both && !t['parking:right'] && !t['parking:lane:right'] && r() < .5)) continue;
    let total = 0; const segs = [];
    for (let i = 1; i < f.points.length; i++) { const [ax, ay] = f.points[i - 1], [bx, by] = f.points[i], L = Math.hypot(bx - ax, by - ay); if (L > .01) { segs.push([ax, ay, bx, by, L, total]); total += L; } }
    for (const [ax, ay, bx, by, L, start] of segs) {
      const dx = (bx - ax) / L, dy = (by - ay) / L;
      for (const [side] of sides) {
        for (let s = 6 - (start % 6.4); s < L; s += 6.4) {
          const along = start + s; if (along < 14 || along > total - 14) continue; // keep corners clear
          if (r() < .32) continue; // gaps: driveways, hydrants, empty spaces
          const kind = PARK_MIX[Math.floor(r() * PARK_MIX.length)], color = PAINTS[Math.floor(r() * PAINTS.length)], variant = Math.floor(r() * 0x40000000);
          const off = side * (half - bodyDims(kind, variant).width / 2 - .08), x = ax + dx * s - dy * off, y = ay + dy * s + dx * off; // tyres just off the kerb
          if (x < x0 || x >= x1 || y < y0 || y >= y1 || clear.some(([cx, cy, cr]) => Math.hypot(x - cx, y - cy) < cr) || junctions.some(([jx, jy]) => Math.hypot(x - jx, y - jy) < 13)) continue;
          const heading = Math.atan2(dy, dx) + (side > 0 && !oneway ? Math.PI : 0) + (r() - .5) * .04;
          items.push({x,y,heading,kind,color,variant,fuelLitres:initialFuel(kind,'park:'+seed+':'+f.id+':'+side+':'+Math.round(along*10))});
        }
      }
    }
  }
  return makeParkedBatch(items,groundAt);
}
// Cars within PARK_NEAR of the camera use the detailed body, the rest a lighter one.
function makeParkedBatch(items,groundAt){
  const group = new THREE.Group(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), byBody = new Map(), sets = [];
  for (const it of items) {
    it.pos = new THREE.Vector3(it.x, it.support?.z??groundAt(it.x, it.y), -it.y); it.matrix = new THREE.Matrix4().compose(it.pos, it.support?.rotation??q.setFromAxisAngle(up, it.heading + Math.PI / 2), one); it.paint = new THREE.Color(it.color);
    const k = bodyFor(it.kind, it.variant); (byBody.get(k) || byBody.set(k, []).get(k)).push(it);
  }
  for (const list of byBody.values()) {
    const sphere = new THREE.Box3().setFromPoints(list.map(it => it.pos)).expandByScalar(4).getBoundingSphere(new THREE.Sphere());
    const build = far => parkProto(list[0].kind, list[0].variant, far).map(part => {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, list.length); mesh.userData.paint = part.paint;
      if (part.paint) mesh.setColorAt(0, list[0].paint);
      mesh.castShadow = !part.material.transparent; mesh.receiveShadow = true; mesh.boundingSphere = sphere; mesh.count = 0; mesh.visible = false; group.add(mesh); return mesh;
    });
    sets.push({list, near: build(false), far: build(true), state: ''});
  }
  group.userData.sets = sets; if (items.length) PARKED.add(group); sortParked(group, null);
  return {group, colliders: items.map(({x,y,heading,kind,variant,fuelLitres,support,source,id})=>{const d=bodyDims(kind,variant);return {id,x,y,heading,kind,variant,fuelLitres,source,z:support?.z,contacts:support?.contacts,len:d.len,width:d.width,height:d.height};})};
}

// All loaded lot cars share global near/far body/material instancing. A lot
// crossing tiles never causes duplicate draw groups. Only clearly offscreen
// distant instances are withheld; close cars remain to cast nearby shadows.
// Physics colliders remain with their owning tile and never depend on visibility.
const LOT_GROUPS=new Set(),LOT_BATCHES=new Map(),lotRoot=new THREE.Group();
lotRoot.name='global-parking-lot-batches';
const lotFrustum=new THREE.Frustum(),lotView=new THREE.Matrix4(),lotSphere=new THREE.Sphere();
const lotNear=new Set(),lotMid=new Set();
function lotMatrix(it){
  it.pos=new THREE.Vector3(it.x,it.support.z,-it.y);
  it.matrix=new THREE.Matrix4().compose(it.pos,it.support.rotation,new THREE.Vector3(1,1,1));
  it.paint=new THREE.Color(it.color);
}
function lotColliders(items){
  return items.map(({id,x,y,heading,kind,variant,fuelLitres,support,source})=>{
    const d=bodyDims(kind,variant);return {id,x,y,heading,kind,variant,fuelLitres,source,z:support.z,contacts:support.contacts,len:d.len,width:d.width,height:d.height};
  });
}
function tickLotBatches(eye,camera){
  let scene=null,low=false;
  const active=[];
  for(const g of LOT_GROUPS){
    if(!g.parent?.parent){if(g.userData.placed)LOT_GROUPS.delete(g);continue;}
    g.userData.placed=true;scene=g.parent.parent;low=g.userData.low;active.push(...g.userData.lotItems);
  }
  if(!scene){lotRoot.removeFromParent();for(const b of LOT_BATCHES.values())for(const m of b.meshes){m.removeFromParent();m.dispose();}LOT_BATCHES.clear();lotNear.clear();lotMid.clear();return;}
  if(lotRoot.parent!==scene)scene.add(lotRoot);
  if(camera){camera.updateMatrixWorld();lotView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);lotFrustum.setFromProjectionMatrix(lotView);}
  const visible=new Map(),live=new Set();
  for(const it of active){
    live.add(it.id);
    const d2=it.pos.distanceToSquared(eye),nearLimit=low?(lotNear.has(it.id)?26:22):(lotNear.has(it.id)?PARK_EXIT:PARK_NEAR),near=d2<nearLimit**2;
    if(near)lotNear.add(it.id);else lotNear.delete(it.id);
    // Existing road-traffic shell only beyond normal traffic detail distance.
    const midLimit=(low?36:68)+(lotMid.has(it.id)?(low?5:6):0),mid=!near&&d2<midLimit*midLimit;
    if(mid)lotMid.add(it.id);else lotMid.delete(it.id);
    // Keep near instances and a conservative shadow halo even outside the
    // image. Frustum rejection is only beyond the detailed-model range.
    if(camera&&d2>(low?40:48)**2){lotSphere.center.copy(it.pos);lotSphere.radius=12;
      if(!lotFrustum.intersectsSphere(lotSphere))continue;}
    const key=bodyFor(it.kind,it.variant)+':'+(near?'near':mid?'mid':'ultra');
    (visible.get(key)||visible.set(key,[]).get(key)).push(it);
  }
  for(const id of lotNear)if(!live.has(id))lotNear.delete(id);
  for(const id of lotMid)if(!live.has(id))lotMid.delete(id);
  for(const [key,b] of LOT_BATCHES)if(!visible.has(key)){for(const m of b.meshes){m.count=0;m.visible=false;}b.signature='';}
  for(const [key,list] of visible){
    list.sort((a,b)=>a.id.localeCompare(b.id));
    const sig=list.map(it=>it.id+':'+it.support.z.toFixed(3)).join('|');
    let b=LOT_BATCHES.get(key);
    if(!b||b.capacity<list.length){
      if(b)for(const m of b.meshes){m.removeFromParent();m.dispose();}
      const capacity=2**Math.ceil(Math.log2(Math.max(8,list.length))),ultra=key.endsWith(':ultra'),far=ultra?'ultra':key.endsWith(':mid');
      const meshes=parkProto(list[0].kind,list[0].variant,far).map(part=>{
        const m=new THREE.InstancedMesh(part.geometry,part.material,capacity);
        m.userData.paint=part.paint;m.castShadow=!ultra&&!part.material.transparent;m.receiveShadow=true;
        m.frustumCulled=false;lotRoot.add(m);return m;
      });
      b={capacity,meshes,signature:''};LOT_BATCHES.set(key,b);
      coatScene(lotRoot,low,true);
    }
    if(b.signature===sig)continue;b.signature=sig;
    for(const m of b.meshes){list.forEach((it,i)=>{m.setMatrixAt(i,it.matrix);if(m.userData.paint)m.setColorAt(i,it.paint);});
      m.count=list.length;m.visible=true;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  lotRoot.userData.parkedStats={active:active.length,visible:[...visible.values()].reduce((n,a)=>n+a.length,0),groups:[...visible.keys()].length,drawMeshes:[...LOT_BATCHES.values()].reduce((n,b)=>n+b.meshes.filter(m=>m.visible).length,0),near:[...visible].filter(([k])=>k.endsWith(':near')).reduce((n,[,v])=>n+v.length,0),mid:[...visible].filter(([k])=>k.endsWith(':mid')).reduce((n,[,v])=>n+v.length,0),ultra:[...visible].filter(([k])=>k.endsWith(':ultra')).reduce((n,[,v])=>n+v.length,0)};
}

// Lot occupancy is a deterministic snapshot when a region streams in. We never
// delete or teleport a car to follow the clock while a player can see it.
// Reuse the same actual vehicle body geometry and near/far batching as curb cars.
export function lotParkedCars(stalls,{hour=12,low=false,supportAt,clear=[],allow=()=>true}={}){
  const items=[],cap=low?42:80,choices=[['sedan',1],['suv',2],['hatch',3],['sedan',9]];
  for(const s of parkingOccupancy(stalls,hour,cap*2)){
    if(items.length>=cap||clear.some(([x,y,r])=>Math.hypot(x-s.x,y-s.y)<r+2.6))continue;
    const rnd=rng(hash(s.id)),offset=Math.floor(rnd()*choices.length),heading=s.heading+(rnd()<.6?Math.PI:0);
    let selected=null;
    for(let k=0;k<choices.length;k++){
      const [kind,variant]=choices[(offset+k)%choices.length],spec=BODIES[bodyFor(kind,variant)],dims=bodyDims(kind,variant);
      if(!spec||dims.width+.30>s.width||dims.len+.30>s.depth)continue;
      selected={kind,variant,spec,dims};break;
    }
    if(!selected)continue;
    const {kind,variant,spec,dims}=selected,cs=Math.cos(heading),sn=Math.sin(heading);
    const lx=dims.width/2-spec.tyre/2-.022,lz=[dims.len/2-spec.over,dims.len/2-spec.over-spec.wb],wheelPoints=lz.flatMap(z=>[-lx,lx].map(x=>({x,z})));
    if(wheelPoints.some(w=>!Number.isFinite(w.x)||!Number.isFinite(w.z)))continue;
    const at=(x,z)=>supportAt(s.x+z*cs-x*sn,s.y+z*sn+x*cs);
    // Reject even one contact outside a parking triangle: no grass/road, curb,
    // bridge, wall, or unsupported portion of a tile may hold a parked car.
    const samples=wheelPoints.map(w=>({...w,h:at(w.x,w.z)})),support=samples.map(w=>w.h);
    const hullSamples=[-1,0,1].flatMap(a=>[-1,0,1].map(b=>at(a*dims.width/2,b*dims.len/2)));
    if([...support,...hullSamples].some(h=>!h||h.kind!=='parking'||!Number.isFinite(h.z)))continue;
    const mean=(a,k)=>a.reduce((sum,w)=>sum+(k==='h'?w.h.z:w[k]),0)/a.length;
    const sides=[samples.filter(w=>w.x>0),samples.filter(w=>w.x<0)],ends=[samples.filter(w=>w.z>0),samples.filter(w=>w.z<0)];
    if([...sides,...ends].some(a=>!a.length))continue;
    const tx=(mean(sides[0],'h')-mean(sides[1],'h'))/(mean(sides[0],'x')-mean(sides[1],'x'));
    const tz=(mean(ends[0],'h')-mean(ends[1],'h'))/(mean(ends[0],'z')-mean(ends[1],'z'));
    const z=samples.reduce((n,w)=>n+w.h.z-tx*w.x-tz*w.z,0)/4;
    const contacts=samples.map(w=>w.h.z-z-tx*w.x-tz*w.z);
    if(Math.hypot(tx,tz)>.13||contacts.some(e=>Math.abs(e)>.09))continue;
    const right=new THREE.Vector3(-sn,tx,-cs).normalize(),forward=new THREE.Vector3(cs,tz,-sn).normalize(),up=forward.clone().cross(right).normalize();
    right.copy(up).cross(forward).normalize();
    const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,forward));
    const it={id:s.id,x:s.x,y:s.y,heading,kind,variant,source:s.source,color:PAINTS[Math.floor(rnd()*PAINTS.length)],fuelLitres:initialFuel(kind,'lot:'+s.id),support:{z,rotation,contacts}};
    if(!allow(it,dims))continue;
    items.push(it);
  }
  for(const it of items)lotMatrix(it);
  const group=new THREE.Group();group.name='parking-lot-cars';group.userData.lotItems=items;group.userData.low=low;
  if(items.length)LOT_GROUPS.add(group);
  return {group,colliders:lotColliders(items)};
}
