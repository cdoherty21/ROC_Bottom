// Street furniture models, loaded once and drawn as instanced meshes per chunk. Two sources:
// - the Rochester street kit (tools/roc_street, built by world_street_kit.py): role URLs are 'props.glb#node'
//   and name one prop in a shared file; the kit is metric with its origin on the support surface;
// - photo-scanned CC0 Poly Haven furniture (world_props.py), one glTF per role, nudged by FIT.
// Roles that are not available return false so the caller keeps its own simple fallback.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {GLTFLoader} from './vendor/three_addons.js?v=5abae64f22';

const loader = new GLTFLoader();
let roles = {};
const protos = new Map();
// Scale and lift per role (Poly Haven sizes are real-world metres; a few need a nudge for our streets).
const FIT = {lamp: 1.25, lamp_wall: 1, rat: 5, bench: 1, bin: 1, hydrant: 1, planter: 1.2, trashbag: 1, utility_box: 1, manhole: 1, power_pole: 1.25, shutter: 1, fire_escape: 1};

export async function loadProps() {
  try { roles = (await (await fetch('/api/props')).json()).roles || {}; } catch { roles = {}; }
  return Object.keys(roles);
}
export const hasProp = role => !!roles[role];

export const isKit = role => String(roles[role] || '').includes('#');
const files = new Map();
const loadFile = url => {
  if (!files.has(url)) files.set(url, new Promise(resolve => loader.load(url, resolve, undefined, () => resolve(null))));
  return files.get(url);
};
function proto(role) {
  if (!protos.has(role)) protos.set(role, new Promise(resolve => {
    const [url, node] = String(roles[role]).split('#');
    loadFile(url).then(gltf => {
      if (!gltf) return resolve(null);
      let root = gltf.scene;
      if (node) { // one prop of the kit file, moved from its display-grid spot to the origin
        root = gltf.scene.getObjectByName(node);
        if (!root) return resolve(null);
        root = root.clone(); root.position.set(0, 0, 0);
      }
      const parts = []; root.updateMatrixWorld(true);
      root.traverse(o => { if (o.isMesh) {
        const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
        const m = o.material; if (m.map) m.map.anisotropy = 4;
        parts.push({geometry: g, material: m});
      } });
      resolve(parts);
    });
  }));
  return protos.get(role);
}

// A light copy for everything beyond a few steps: corners closer than a cell melt together. The scanned street lamp has 30,000 triangles and stands in
// hundreds on every avenue; its light copy has about a thousand.
export function lighter(g, want = 900) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count; if (n/3 <= want*2) return null; g.computeBoundingBox(); const b = g.boundingBox, size = b.max.clone().sub(b.min).length(); let best = null;
  for (let cell = size/260; cell < size/10; cell *= 1.35) { const id = new Map(), rep = new Int32Array(P.count); for (let i = 0; i < P.count; i++) { const k = Math.round((P.getX(i)-b.min.x)/cell)+','+Math.round((P.getY(i)-b.min.y)/cell)+','+Math.round((P.getZ(i)-b.min.z)/cell); if (!id.has(k)) id.set(k, i); rep[i] = id.get(k); } const out = [], seen = new Set(); for (let t = 0; t < n; t += 3) { const [x, y, z] = [0, 1, 2].map(q => rep[I ? I.getX(t+q) : t+q]); if (x === y || y === z || x === z) continue; const k = [x, y, z].sort((p, q) => p-q).join(); if (seen.has(k)) continue; seen.add(k); out.push(x, y, z); } best = out; if (out.length/3 <= want) break; }
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(best); return o;
}
const sets = new Set(), eye = new THREE.Vector3(1e9, 0, 0), NEAR = 26;
export function tickProps(camera, force = false) { if (!force && camera.position.distanceTo(eye) < 3) return; eye.copy(camera.position); for (const s of sets) { if (!s.fine.parent) { if (s.seen) sets.delete(s); continue; } s.seen = true; split(s); } }
function split(s) { let a = 0, b = 0; for (const m of s.at) { if (Math.hypot(m.elements[12]-eye.x, m.elements[13]-eye.y, m.elements[14]-eye.z) < NEAR) s.fine.setMatrixAt(a++, m); else s.plain.setMatrixAt(b++, m); } s.fine.count = a; s.plain.count = b; s.fine.visible = a > 0; s.plain.visible = b > 0; s.fine.instanceMatrix.needsUpdate = s.plain.instanceMatrix.needsUpdate = true; }

// items: [{x, y, z, rot, scale}] in game coordinates (x east, y north, z up). Adds instanced meshes to
// ``group`` when the model is ready. Returns false at once when the role is not available.
export function placeProps(role, items, group, {shadows = true,onPlaced=null} = {}) {
  if (!roles[role] || !items.length) return false;
  proto(role).then(parts => {
    if (!parts) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const part of parts) {
      if (part.light === undefined) part.light = lighter(part.geometry); const at = [], mesh = new THREE.InstancedMesh(part.geometry, part.material, items.length);
      items.forEach((it, i) => {
        const k = (it.scale || 1) * (isKit(role) ? 1 : FIT[role] || 1);
        m.compose(p.set(it.x, it.z, -it.y), q.setFromAxisAngle(up, it.rot || 0), s.set(k, k, k)); mesh.setMatrixAt(i, m); at.push(m.clone());
      });
      mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.computeBoundingSphere();
      group.add(mesh); if (!part.light) continue;
      const plain = new THREE.InstancedMesh(part.light, part.material, items.length); at.forEach((q, i) => plain.setMatrixAt(i, q)); plain.castShadow = shadows; plain.receiveShadow = true; plain.computeBoundingSphere(); group.add(plain); const set = {fine: mesh, plain, at}; sets.add(set); split(set);
    }
    if(parts.length)onPlaced?.();
  });
  return true;
}
