// Street furniture models, loaded once and drawn as instanced meshes per chunk. Two sources:
// - the Rochester street kit (tools/roc_street, built by world_street_kit.py): role URLs are 'props.glb#node'
//   and name one prop in a shared file; the kit is metric with its origin on the support surface;
// - photo-scanned CC0 Poly Haven furniture (world_props.py), one glTF per role, nudged by FIT.
// Roles that are not available return false so the caller keeps its own simple fallback.
import * as THREE from '/vendor/three.module.min.js';
import {GLTFLoader} from '/vendor/three_addons.js';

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

// items: [{x, y, z, rot, scale}] in game coordinates (x east, y north, z up). Adds instanced meshes to
// ``group`` when the model is ready. Returns false at once when the role is not available.
export function placeProps(role, items, group, {shadows = true} = {}) {
  if (!roles[role] || !items.length) return false;
  proto(role).then(parts => {
    if (!parts) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, items.length);
      items.forEach((it, i) => {
        const k = (it.scale || 1) * (isKit(role) ? 1 : FIT[role] || 1);
        m.compose(p.set(it.x, it.z, -it.y), q.setFromAxisAngle(up, it.rot || 0), s.set(k, k, k)); mesh.setMatrixAt(i, m);
      });
      mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.computeBoundingSphere();
      group.add(mesh);
    }
  });
  return true;
}
