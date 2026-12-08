// Car models from Kenney's "Car Kit" (CC0 1.0, www.kenney.nl), downloaded by ROC Studio (world_props.py).
// The kit's cars are toy-proportioned (short and wide) and share one palette texture, so on load each body
// is split by the palette colour under every triangle into paint, glass, head/tail lights and trim. Paint
// takes any colour (keeping the kit's shading gradient), glass becomes dark and reflective, lights glow.
// The body is then stretched to the real length, width and height of the game's vehicle kind; the wheels
// stay round and are placed on the stretched axles. Kinds the kit has no model for (bus, plow) and any
// failure to load keep the game's own procedural vehicles (vehicles.js).
import * as THREE from '/vendor/three.module.min.js';
import {GLTFLoader} from '/vendor/three_addons.js';

// Game kind -> kit models (variants picked per car). Target height in metres per kind.
const MODELS = {hatch: ['hatchback-sports'], sedan: ['sedan', 'sedan-sports'], suv: ['suv', 'suv-luxury'], pickup: ['truck'],
  taxi: ['taxi'], van: ['van', 'delivery'], police: ['police']};
const KEEP = new Set(['police']); // keep the kit's own livery (no repaint); the roof light bar flashes
const HEIGHT = {police: 1.62, hatch: 1.45, sedan: 1.45, suv: 1.75, pickup: 1.85, taxi: 1.55, van: 2.15};
const kit = new Map(); // model name -> {parts: [{geometry, role}], wheels: [{geometry, pos}], size, base, map, paintLum}

export async function loadCarKit() {
  try {
    const m = await (await fetch('/api/props')).json();
    if (!m.cars) return false;
    const loader = new GLTFLoader(), names = [...new Set(Object.values(MODELS).flat())];
    const loaded = await Promise.all(names.map(n => loader.loadAsync(m.cars[n + '.glb']).then(g => [n, g]).catch(() => null)));
    let pixels = null;
    for (const entry of loaded) {
      if (!entry) continue; const [name, gltf] = entry;
      pixels ||= readPixels(findMap(gltf.scene));
      if (!pixels) return false;
      kit.set(name, prepare(gltf.scene, pixels, KEEP.has(name)));
    }
    return kit.size > 0;
  } catch (e) { console.warn('Car kit unavailable, using the procedural cars', e); return false; }
}
export const carKitReady = kind => !!MODELS[kind] && MODELS[kind].some(n => kit.has(n));

function findMap(scene) { let map = null; scene.traverse(o => { if (o.isMesh && o.material.map) map ||= o.material.map; }); return map; }
function readPixels(tex) {
  if (!tex?.image) return null;
  const img = tex.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0);
  return {data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, tex};
}
const hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d > 1e-6) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, mx ? d / mx : 0, mx]; };
const hueDist = (a, b) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

function prepare(scene, px, keep = false) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), wheels = [], tris = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    const name = (o.parent?.name && o.parent !== scene ? o.parent.name : o.name) || '';
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld); g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('tangent');
    if (/^wheel-(front|back)-(left|right)/.test(name) || /^wheel-(front|back)-(left|right)/.test(o.name)) {
      const c = new THREE.Box3().setFromBufferAttribute(g.attributes.position).getCenter(new THREE.Vector3());
      g.translate(-c.x, -c.y, -c.z); wheels.push({geometry: g, pos: c}); return;
    }
    if (/^wheel/.test(name) || /^wheel/.test(o.name)) return; // spare wheel on the tailgate: drop it
    tris.push(g);
  });
  // Classify every body triangle by the palette colour under it.
  const sample = (u, v) => { const x = Math.min(px.w - 1, Math.max(0, Math.floor((u % 1) * px.w))), y = Math.min(px.h - 1, Math.max(0, Math.floor((v % 1) * px.h))), i = (y * px.w + x) * 4;
    return [px.data[i] / 255, px.data[i + 1] / 255, px.data[i + 2] / 255]; };
  const list = [];
  for (const g of tris) {
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let t = 0; t < p.count; t += 3) {
      const col = sample((uv.getX(t) + uv.getX(t + 1) + uv.getX(t + 2)) / 3, (uv.getY(t) + uv.getY(t + 1) + uv.getY(t + 2)) / 3);
      const a = new THREE.Vector3().fromBufferAttribute(p, t), b = new THREE.Vector3().fromBufferAttribute(p, t + 1), c = new THREE.Vector3().fromBufferAttribute(p, t + 2);
      const area = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, cen = a.add(b).add(c).divideScalar(3);
      list.push({g, t, col, hsv: hsv(...col), area, cen});
    }
  }
  // Paint: the hue with the most saturated area.
  const hues = new Map();
  for (const x of list) if (x.hsv[1] > .35 && x.hsv[2] > .3) { const k = Math.round(x.hsv[0] * 40); hues.set(k, (hues.get(k) || 0) + x.area); }
  const paintHue = ([...hues].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0) / 40;
  let lumSum = 0, lumA = 0;
  const front = box.max.z, back = box.min.z, top = box.max.y;
  for (const x of list) {
    const [h, s, v] = x.hsv, lum = x.col[0] * .3 + x.col[1] * .59 + x.col[2] * .11;
    const atFront = x.cen.z > front - size.z * .12, atBack = x.cen.z < back + size.z * .1;
    if (keep && s > .4 && v > .35 && x.cen.y > top - size.y * .16 && (hueDist(h, 0) < .06 || hueDist(h, .62) < .1)) x.role = hueDist(h, 0) < .06 ? 'barRed' : 'barBlue';
    else if (!keep && s > .35 && v > .3 && hueDist(h, paintHue) < .035) { x.role = 'paint'; lumSum += lum * x.area; lumA += x.area; }
    else if (s > .45 && v > .5 && atBack && hueDist(h, 0) < .04) x.role = 'tail';
    else if (v > .75 && atFront && (s < .2 || hueDist(h, .14) < .05) && x.cen.y < top - size.y * .3) x.role = 'head';
    else if (v > .82 && s < .15 && x.cen.y < top - size.y * .08 && !atFront && !atBack || (v > .82 && s < .15 && (atFront || atBack) && x.cen.y > box.min.y + size.y * .5)) x.role = 'glass';
    else x.role = 'trim';
  }
  const parts = [];
  for (const role of ['paint', 'glass', 'head', 'tail', 'trim', 'barRed', 'barBlue']) {
    const mine = list.filter(x => x.role === role); if (!mine.length) continue;
    const pos = new Float32Array(mine.length * 9), nor = new Float32Array(mine.length * 9), uvs = new Float32Array(mine.length * 6);
    mine.forEach((x, i) => { for (let k = 0; k < 3; k++) {
      pos.set([x.g.attributes.position.getX(x.t + k), x.g.attributes.position.getY(x.t + k), x.g.attributes.position.getZ(x.t + k)], i * 9 + k * 3);
      nor.set([x.g.attributes.normal.getX(x.t + k), x.g.attributes.normal.getY(x.t + k), x.g.attributes.normal.getZ(x.t + k)], i * 9 + k * 3);
      uvs.set([x.g.attributes.uv.getX(x.t + k), x.g.attributes.uv.getY(x.t + k)], i * 6 + k * 2); } });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    parts.push({geometry, role});
  }
  return {parts, wheels, size, base: box.min.y, centerZ: (front + back) / 2, map: px.tex, paintLum: lumA ? lumSum / lumA : .5};
}

const MAT = new Map();
function material(role, model, color) {
  const key = role + '|' + (role === 'paint' ? model.map.uuid + model.paintLum.toFixed(3) + '|' + color : ''); if (MAT.has(key)) return MAT.get(key);
  let m;
  if (role === 'paint') m = paintMaterial(model, color);
  else if (role === 'glass') m = new THREE.MeshStandardMaterial({color: 0x121a22, roughness: .06, metalness: .7});
  else if (role === 'head') m = new THREE.MeshStandardMaterial({color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: .8, roughness: .2});
  else if (role === 'tail') m = new THREE.MeshStandardMaterial({color: 0xb3121b, emissive: 0x8a0a10, emissiveIntensity: .7, roughness: .3});
  else if (role === 'wheel') m = new THREE.MeshStandardMaterial({map: model.map, roughness: .85, metalness: .1});
  else m = new THREE.MeshStandardMaterial({map: model.map, roughness: .6, metalness: .15});
  MAT.set(key, m); return m;
}
// Car paint in any colour: the kit's palette gradient survives as brightness only.
function paintMaterial(model, color) {
  const m = new THREE.MeshStandardMaterial({color, map: model.map, roughness: .26, metalness: .45});
  m.userData.kitPaint = c => paintMaterial(model, c);
  m.onBeforeCompile = s => {
    s.uniforms.rocPaintLum = {value: model.paintLum};
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rocPaintLum;')
      .replace('#include <map_fragment>', `{ vec4 tc = texture2D(map, vMapUv); diffuseColor.rgb *= clamp(dot(tc.rgb, vec3(.3, .59, .11)) / rocPaintLum, .55, 1.35); }`);
  };
  m.customProgramCacheKey = () => 'roc-kit-paint-v1';
  return m;
}

// A kit car for the game kind (null when the kit has none). Same contract as vehicles.js vehicleModel:
// faces local +z, wheels in userData.wheels (spin about x), real-world size from `dims` {len, width, wheelR}.
export function kitCar(kind, color, dims, variant = 0) {
  const names = (MODELS[kind] || []).filter(n => kit.has(n)); if (!names.length) return null;
  const name = names[Math.abs(variant) % names.length], model = kit.get(name);
  const sx = dims.width / model.size.x, sy = (HEIGHT[kind] || 1.5) / model.size.y, sz = dims.len / model.size.z;
  const g = new THREE.Group(), body = new THREE.Group(); body.scale.set(sx, sy, sz); body.position.set(0, -model.base * sy, -model.centerZ * sz); g.add(body);
  const bar = {red: [], blue: []};
  for (const p of model.parts) {
    let m;
    if (p.role === 'barRed' || p.role === 'barBlue') { // per car, so each light bar flashes on its own
      const c = p.role === 'barRed' ? 0xff1a1a : 0x1a4dff; m = new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: .2, roughness: .3}); bar[p.role === 'barRed' ? 'red' : 'blue'].push(m);
    } else m = material(p.role, model, color);
    const o = new THREE.Mesh(p.geometry, m); o.castShadow = p.role !== 'glass'; o.receiveShadow = true; body.add(o);
  }
  if (bar.red.length || bar.blue.length) g.userData.lightbar = bar;
  const r = dims.wheelR || .34, wheels = [];
  for (const w of model.wheels) {
    const h = new THREE.Box3().setFromBufferAttribute(w.geometry.attributes.position).getSize(new THREE.Vector3()).y, s = 2 * r / h;
    const o = new THREE.Mesh(w.geometry, material('wheel', model)); o.scale.setScalar(s); o.castShadow = true;
    o.position.set(w.pos.x * sx, r, (w.pos.z - model.centerZ) * sz); g.add(o); wheels.push(o);
  }
  g.userData.wheels = wheels; g.userData.kit = name;
  return g;
}
