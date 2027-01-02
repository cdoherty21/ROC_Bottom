// Measured street relief (world_relief.py): the real dips, gutters, crowns and low spots of downtown
// pavement from Monroe County's spring 2017 LiDAR (1 ft bare-earth model), per 256 m chunk on a 0.5 m grid.
// Street materials (wet_reflect.addPuddles) read it to tilt their shading and to hold rain only where the
// survey found a dip; nothing here is random. Chunks without a measurement get no puddles and flat shading.
// Atlas: SLOTS x SLOTS chunk maps in one RG8 texture (R = relief mm + 128, G = standing-water depth mm);
// a 64 x 64 table texture maps a chunk (cx, cy mod 64) to its slot + 1 (0 = none).
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';

import {N, CELL, CHUNK, SLOTS, TAB, tabIndex, SlotTable, interleave, sample} from './relief_core.js?v=5abae64f22';
export {N, CELL, CHUNK, SLOTS, TAB, tabIndex, SlotTable, interleave, sample};

const atlasData = new Uint8Array(SLOTS * N * SLOTS * N * 2); atlasData.fill(128);
for (let k = 1; k < atlasData.length; k += 2) atlasData[k] = 0;
const atlas = new THREE.DataTexture(atlasData, SLOTS * N, SLOTS * N, THREE.RGFormat, THREE.UnsignedByteType);
atlas.minFilter = atlas.magFilter = THREE.LinearFilter; atlas.generateMipmaps = false; atlas.colorSpace = THREE.NoColorSpace; atlas.needsUpdate = true;
const table = new THREE.DataTexture(new Uint8Array(TAB * TAB), TAB, TAB, THREE.RedFormat, THREE.UnsignedByteType);
table.minFilter = table.magFilter = THREE.NearestFilter; table.generateMipmaps = false; table.needsUpdate = true;

export const RELIEF = {atlas: {value: atlas}, table: {value: table}, slots: new SlotTable(), chunks: new Map(), ready: false};
const where = new Map(); // id -> [cx, cy]

export function attach(renderer, id, buffer, dist) {
  const [, cx, cy] = id.split(':').map(Number);
  let rg; try { rg = interleave(buffer); } catch { return false; }
  const got = RELIEF.slots.claim(id, dist); if (!got) return false;
  if (got.evicted) { table.image.data[tabIndex(...where.get(got.evicted))] = 0; where.delete(got.evicted); RELIEF.chunks.delete(got.evicted); }
  if (!RELIEF.ready) { renderer.initTexture(atlas); RELIEF.ready = true; }
  const src = new THREE.DataTexture(rg, N, N, THREE.RGFormat, THREE.UnsignedByteType);
  src.generateMipmaps = false; src.colorSpace = THREE.NoColorSpace; src.needsUpdate = true;
  renderer.copyTextureToTexture(src, atlas, null, new THREE.Vector2((got.slot % SLOTS) * N, Math.floor(got.slot / SLOTS) * N));
  src.dispose();
  table.image.data[tabIndex(cx, cy)] = got.slot + 1; table.needsUpdate = true;
  where.set(id, [cx, cy]); RELIEF.chunks.set(id, {rg, x0: cx * CHUNK, y0: cy * CHUNK});
  return true;
}
export function detach(id) {
  if (RELIEF.slots.release(id) === null) return;
  table.image.data[tabIndex(...where.get(id))] = 0; table.needsUpdate = true; where.delete(id); RELIEF.chunks.delete(id);
}
// CPU lookup for tests and QA (null where nothing was measured).
export function reliefAt(x, y) {
  const c = RELIEF.chunks.get(`${CHUNK}:${Math.floor(x / CHUNK)}:${Math.floor(y / CHUNK)}`);
  return c ? sample(c.rg, c.x0, c.y0, x, y) : null;
}

// GLSL: rocRelief(xy) -> (relief m, standing water m, 1 if measured). xy = game metres (x east, y north).
export const RELIEF_GLSL = `
  uniform sampler2D rocReliefTex, rocReliefTab;
  vec3 rocRelief(vec2 xy) {
    vec2 c = floor(xy / ${CHUNK}.);
    float s = floor(texture2D(rocReliefTab, (mod(c, ${TAB}.) + .5) / ${TAB}.).r * 255. + .5) - 1.;
    if (s < 0.) return vec3(0.);
    vec2 l = clamp((xy - c * ${CHUNK}.) / ${CHUNK}., .5 / ${N}., (${N}. - .5) / ${N}.);
    vec2 v = texture2D(rocReliefTex, (vec2(mod(s, ${SLOTS}.), floor(s / ${SLOTS}.)) + l) / ${SLOTS}.).rg;
    return vec3((v.r * 255. - 128.) * .001, v.g * .255, 1.);
  }`;
