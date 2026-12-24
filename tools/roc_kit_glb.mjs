#!/usr/bin/env node
// Export landmark kit buildings (kit_core.mjs + kit_specs.mjs) as glTF binary for Blender and Unreal Engine 5.
//
//   node tools/roc_kit_glb.mjs                 every listed building -> ROOT/exports/kit/<slug>.glb + kit.json
//   node tools/roc_kit_glb.mjs --id osm-way-108282592 [--lo] [--out DIR] [--massing FILE]
//
// Each module (Ground_Plinth_Storefront, Repeatable_Mid_Bay:<style>, Roof_Crown_HVAC...) is ONE glTF mesh;
// every placement is a node pointing at it, so Blender imports linked duplicates (edit one bay, all follow)
// and Unreal's glTF importer can keep them as instances. Cornices, roofs, crowns and aprons are one merged
// mesh. Materials: metallic-roughness PBR with four embedded PNG maps (albedo, normal, roughness/metal,
// occlusion) from the same procedural sets the game uses; baked cavity AO is COLOR_0; the weathering mask
// (window x, metres below sill) is the custom attribute _KIT. Y-up, metres; the root node carries the
// building's game position (x east, -y north) and extras with the source, evidence and estimate labels.
// Output stays local (ROOT/exports is never committed).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {planBuilding, textureSet, ALBEDO_GAIN, KIT_DEFAULTS} from '../kit_core.mjs';
import {KIT_SPECS, MAIN_STREET, mainStreetSpec} from '../kit_specs.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.dirname(HERE);
const ROOT = process.env.ROC_WORLD_ROOT || path.join(REPO, 'data', 'world');

// --- PNG (RGBA8, no filter) -------------------------------------------------------------------------------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]), crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function png(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}

// --- glTF builder -----------------------------------------------------------------------------------------
class Gltf {
  constructor() {
    this.json = {asset: {version: '2.0', generator: 'ROC Bottom landmark kit (kit_core.mjs)'}, scene: 0, scenes: [{nodes: []}], nodes: [], meshes: [],
      materials: [], textures: [], images: [], samplers: [{magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497}], accessors: [], bufferViews: [], buffers: [{byteLength: 0}]};
    this.bins = []; this.length = 0;
  }
  view(buf, target) {
    const pad = (4 - this.length % 4) % 4; if (pad) { this.bins.push(Buffer.alloc(pad)); this.length += pad; }
    const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
    this.bins.push(b); const v = {buffer: 0, byteOffset: this.length, byteLength: b.length}; if (target) v.target = target;
    this.length += b.length; this.json.bufferViews.push(v); return this.json.bufferViews.length - 1;
  }
  accessor(arr, type, comps, {minmax = false} = {}) {
    const a = {bufferView: this.view(arr, 34962), componentType: 5126, count: arr.length / comps, type};
    if (minmax) {
      a.min = Array(comps).fill(Infinity); a.max = Array(comps).fill(-Infinity);
      for (let i = 0; i < arr.length; i++) { const c = i % comps; a.min[c] = Math.min(a.min[c], arr[i]); a.max[c] = Math.max(a.max[c], arr[i]); }
    }
    this.json.accessors.push(a); return this.json.accessors.length - 1;
  }
  image(bytes, name) { this.json.images.push({bufferView: this.view(bytes), mimeType: 'image/png', name}); this.json.textures.push({sampler: 0, source: this.json.images.length - 1}); return this.json.textures.length - 1; }
  finish() {
    this.json.buffers[0].byteLength = this.length;
    const pad = (4 - this.length % 4) % 4, bin = Buffer.concat([...this.bins, Buffer.alloc(pad)]);
    let js = Buffer.from(JSON.stringify(this.json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
    const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
    const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
    const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([head, jh, js, bh, bin]);
  }
}

const srgbToLinear = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const hex = s => [1, 3, 5].map(i => srgbToLinear(parseInt(s.slice(i, i + 2), 16) / 255));

// plan -> GLB bytes. The plan is in world metres, z up; the root node turns it y-up and moves it to the origin.
export function toGLB(plan, spec, {textureSize = 256} = {}) {
  const g = new Gltf(), texCache = new Map(), matIndex = new Map();
  const texturesFor = kind => {
    if (!texCache.has(kind)) {
      const t = textureSet(kind, textureSize);
      texCache.set(kind, {metres: t.metres, base: g.image(png(t.albedo, t.size, t.size), kind + '_albedo'), normal: g.image(png(t.normal, t.size, t.size), kind + '_normal'),
        mr: g.image(png(t.roughness, t.size, t.size), kind + '_roughness'), ao: g.image(png(t.ao, t.size, t.size), kind + '_ao')});
    }
    return texCache.get(kind);
  };
  const material = key => {
    if (matIndex.has(key)) return matIndex.get(key);
    const p = spec.palette[key] || KIT_DEFAULTS[key] || spec.palette.wall, t = texturesFor(p.tex || 'concrete');
    const c = hex(p.color || '#999999').map(v => Math.min(1, v * ALBEDO_GAIN));
    g.json.materials.push({name: `${key}`, ...(p.opacity!=null?{alphaMode:'BLEND'}:{}),
      ...(p.emit?{emissiveFactor:p.emit}:{}), pbrMetallicRoughness: {baseColorFactor: [...c, p.opacity??1], baseColorTexture: {index: t.base},
      metallicFactor: p.metal ?? 0, roughnessFactor: p.rough ?? .7, metallicRoughnessTexture: {index: t.mr}},
      normalTexture: {index: t.normal}, occlusionTexture: {index: t.ao}, extras: {texture: p.tex, metres_per_tile: t.metres}});
    matIndex.set(key, {index: g.json.materials.length - 1, metres: t.metres});
    return matIndex.get(key);
  };
  const meshOf = (name, mb) => {
    const f = mb.finish(), prims = [];
    for (const gr of f.groups) {
      const m = material(gr.mat), s = gr.start, n = gr.count;
      const uv = f.uv.slice(s * 2, (s + n) * 2).map(v => v / m.metres);
      const col = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const a = f.ao[s + i]; col.set([a, a, a, 1], i * 4); }
      prims.push({attributes: {POSITION: g.accessor(f.position.slice(s * 3, (s + n) * 3), 'VEC3', 3, {minmax: true}), NORMAL: g.accessor(f.normal.slice(s * 3, (s + n) * 3), 'VEC3', 3),
        TEXCOORD_0: g.accessor(uv, 'VEC2', 2), COLOR_0: g.accessor(col, 'VEC4', 4), _KIT: g.accessor(f.kit.slice(s * 2, (s + n) * 2), 'VEC2', 2)}, material: m.index});
    }
    if (!prims.length) return null;
    g.json.meshes.push({name, primitives: prims}); return g.json.meshes.length - 1;
  };
  const r0 = plan.tiers[0]?.ring || [[0, 0]], cx = r0.reduce((s, p) => s + p[0], 0) / r0.length, cy = r0.reduce((s, p) => s + p[1], 0) / r0.length;
  // Root: game position in y-up (x, elevation, -y) and the z-up -> y-up turn; children are shifted to the centroid.
  const root = {name: spec.name, translation: [cx, plan.base, -cy], rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], children: [],
    extras: {osm_id: spec.id, zone: spec.zone, evidence: spec.evidence, estimate: MAIN_STREET[spec.id] ? spec.evidence : 'Approximate architecture from LiDAR tiers and street photos; not a survey.',
      game_xy: [cx, cy], base: plan.base, top: plan.top, modules: plan.stats.instances, triangles: plan.stats.triangles}};
  g.json.nodes.push(root); g.json.scenes[0].nodes.push(0);
  const child = node => { g.json.nodes.push(node); root.children.push(g.json.nodes.length - 1); };
  for (const [name, mb] of Object.entries(plan.modules)) {
    const list = plan.instances[name] || []; if (!list.length) continue;
    const mesh = meshOf(name, mb); if (mesh == null) continue;
    const group = {name, children: []}; g.json.nodes.push(group); root.children.push(g.json.nodes.length - 1);
    list.forEach((m, i) => { const mm = m.slice(); mm[12] -= cx; mm[13] -= cy; mm[14] -= plan.base; g.json.nodes.push({name: `${name}.${i}`, mesh, matrix: mm}); group.children.push(g.json.nodes.length - 1); });
  }
  const merged = meshOf('Merged_Cornices_Roofs_Crowns', plan.merged);
  if (merged != null) child({name: 'Merged_Cornices_Roofs_Crowns', mesh: merged, translation: [-cx, -cy, -plan.base]});
  return g.finish();
}

function main() {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const massFile = opt('--massing') || path.join(ROOT, 'detail', 'massing.json');
  if (!fs.existsSync(massFile)) { console.error(`No LiDAR massing at ${massFile}: run the downtown detail job in Studio first.`); process.exit(1); }
  const mass = JSON.parse(fs.readFileSync(massFile, 'utf8')).buildings || {};
  const out = opt('--out') || path.join(ROOT, 'exports', 'kit'); fs.mkdirSync(out, {recursive: true});
  const ids = opt('--id') ? [opt('--id')] : Object.keys(args.includes('--east-main') ? MAIN_STREET : KIT_SPECS), manifest = [];
  for (const id of ids) {
    const spec = KIT_SPECS[id] || mainStreetSpec(id, mass[id]);
    if (!spec && MAIN_STREET[id]) { console.warn('Missing or unsupported East Main massing:', id); continue; }
    if (!spec) { console.error('Not a kit building:', id); process.exitCode = 1; continue; }
    if (!mass[id]) { console.error('No LiDAR massing for', id, '(skipped)'); continue; }
    const plan = planBuilding(spec, mass[id], {lo: args.includes('--lo')});
    const slug = spec.name.split(/[,(]/)[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const file = path.join(out, `${slug}${args.includes('--lo') ? '_lo' : ''}.glb`), bytes = toGLB(plan, spec);
    fs.writeFileSync(file, bytes);
    manifest.push({id, name: spec.name, file: path.basename(file), bytes: bytes.length, triangles: plan.stats.triangles, modules: plan.stats.instances});
    console.log(`${path.basename(file)}  ${(bytes.length / 1e6).toFixed(1)} MB  ${Math.round(plan.stats.triangles / 1000)}k triangles`);
  }
  fs.writeFileSync(path.join(out, 'kit.json'), JSON.stringify({created: new Date().toISOString(), source: 'kit_core.mjs + kit_specs.mjs over supplied building massing',
    note: 'Approximate architecture, not surveyed. Blender: File > Import > glTF 2.0. Unreal: drag the .glb into the Content Browser (Interchange).', buildings: manifest}, null, 1));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
