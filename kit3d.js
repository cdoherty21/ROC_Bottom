// Landmark kit buildings in the browser game (kit_core.mjs geometry, kit_specs.mjs specs). Not on Low.
// A listed building with LiDAR massing is drawn from the four kit modules instead of a flat extrusion; its
// collision stays the footprint prism play3d already uses. Each building is a THREE.LOD: full modules
// (window reveals, frames, sills) up close, a light far set (glass enlarged behind the openings, no jambs)
// from NEAR metres. Repeated modules are InstancedMesh (one draw per material); cornices, roofs, crowns and
// curb aprons are merged per building. Materials carry four procedural PBR channels (albedo, normal,
// roughness, AO) plus baked cavity AO, a 1.5 m dirt and splash gradient at the foot of every wall and water
// streaks under sills (shader, world space). Estimated architecture: see docs/LANDMARK_KIT.md.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {planBuilding, textureSet, ALBEDO_GAIN, KIT_DEFAULTS} from './kit_core.js?v=5abae64f22';
import {KIT_SPECS} from './kit_specs.js?v=5abae64f22';

export {KIT_SPECS};
export {MAIN_STREET, mainStreetSpec, streetHeight} from './kit_specs.js?v=5abae64f22';
export const KIT = {night: {value:0}, built: new Map(), group: null, near: 280, stats: {buildings: 0, triangles: 0, draws: 0}};

const TEX = new Map();
export function textures(kind) {
  if (TEX.has(kind)) return TEX.get(kind);
  const s = textureSet(kind, 256), make = (data, srgb) => {
    const t = new THREE.DataTexture(data, s.size, s.size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / s.metres, 1 / s.metres);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  const set = {map: make(s.albedo, true), normalMap: make(s.normal), roughnessMap: make(s.roughness), aoMap: make(s.ao)};
  TEX.set(kind, set);
  return set;
}

// Weathering and baked AO, added to the standard material (shared GLSL for every kit material).
const NOISE = `
float kitHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float kitNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kitHash(i), kitHash(i + vec2(1, 0)), f.x), mix(kitHash(i + vec2(0, 1)), kitHash(i + vec2(1, 1)), f.x), f.y); }`;
function weather(material, base, {dirt = true, streaks = true, evening = false} = {}) {
  material.userData.kitBase = {value: base};
  material.onBeforeCompile = shader => {
    shader.uniforms.uKitBase = material.userData.kitBase;
    if (evening) {
      shader.uniforms.uKitNight = KIT.night;
      shader.fragmentShader = 'uniform float uKitNight;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance *= smoothstep(0.03, 0.8, uKitNight) * vKitAo;`);
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao;\nattribute vec2 kit;\nvarying float vKitAo;\nvarying vec2 vKit;\nvarying vec3 vKitWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 kitW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          kitW = instanceMatrix * kitW;
        #endif
        vKitWorld = (modelMatrix * kitW).xyz; vKitAo = ao; vKit = kit;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uKitBase;\nvarying float vKitAo;\nvarying vec2 vKit;\nvarying vec3 vKitWorld;${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float kitH = vKitWorld.y - uKitBase;
        float kitDirt = ${dirt ? '(1.0 - smoothstep(0.0, 1.5, kitH)) * (0.55 + 0.45 * kitNoise(vKitWorld.xz * 1.3 + vKitWorld.y * 2.0))' : '0.0'};
        float kitStreak = 0.0;
        ${streaks ? `if (vKit.y >= 0.0) {
          float across = vKit.x, edge = smoothstep(0.0, 0.12, across) * (1.0 - smoothstep(0.88, 1.0, across));
          float lines = smoothstep(0.55, 0.95, kitNoise(vec2(across * 9.0 + floor(vKitWorld.y * 0.25) * 3.1, 0.5)));
          kitStreak = exp(-vKit.y / 1.3) * lines * (0.35 + 0.65 * (1.0 - edge));
        }` : ''}
        diffuseColor.rgb *= vKitAo * (1.0 - 0.22 * kitStreak);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.57, 0.5), kitDirt);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + 0.12 * kitDirt + 0.08 * kitStreak, 0.02, 1.0);`);
  };
  material.customProgramCacheKey = () => `kit:${dirt}:${streaks}:${evening}`;
  return material;
}

function materialsFor(spec, base) {
  const out = {};
  const make = key => {
    const p = spec.palette[key] || KIT_DEFAULTS[key] || spec.palette.wall, t = textures(p.tex || 'concrete');
    const glassy = (p.tex || '') === 'glass';
    const c = new THREE.Color(p.color || '#999999').multiplyScalar(ALBEDO_GAIN);
    // Glass panes are flat: no normal map, and roughness at least .1, or a pixel-sized normal wobble catches the
    // sun as scattered white specks on dark glass at skyline distance (specular aliasing seen in QA).
    const m = new THREE.MeshStandardMaterial({color: c, roughness: glassy ? Math.max(.1, p.rough ?? .1) : p.rough ?? .7,
      metalness: p.metal ?? 0, ...t, ...(glassy ? {normalMap: null} : {}), envMapIntensity: glassy ? 1.6 : 1});
    if(p.opacity!=null){ m.transparent=true; m.opacity=p.opacity; m.depthWrite=false; }
    if(p.emit) m.emissive.fromArray(p.emit);
    m.name = `kit:${spec.id}:${key}`;
    return weather(m, base, {dirt: !glassy, streaks: !glassy, evening: key === 'evening'});
  };
  return key => out[key] || (out[key] = make(key));
}

function geometryOf(mesh) {
  const g = new THREE.BufferGeometry(), f = mesh.finish();
  g.setAttribute('position', new THREE.BufferAttribute(f.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(f.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2));
  g.setAttribute('ao', new THREE.BufferAttribute(f.ao, 1));
  g.setAttribute('kit', new THREE.BufferAttribute(f.kit, 2));
  f.groups.forEach((gr, i) => g.addGroup(gr.start, gr.count, i));
  g.computeBoundingSphere();
  return {geometry: g, keys: f.groups.map(gr => gr.mat), triangles: f.triangles};
}

function level(plan, mat, castShadow) {
  const root = new THREE.Group(); let triangles = 0, draws = 0;
  for (const [name, mesh] of Object.entries(plan.modules)) {
    const list = plan.instances[name] || [];
    if (!list.length) continue;
    const {geometry, keys, triangles: t} = geometryOf(mesh);
    if (!keys.length) continue;
    const im = new THREE.InstancedMesh(geometry, keys.map(mat), list.length);
    const m = new THREE.Matrix4();
    list.forEach((e, i) => { m.fromArray(e); im.setMatrixAt(i, m); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    im.name = `${plan.id}:${name}`; im.castShadow = castShadow; im.receiveShadow = true;
    root.add(im); triangles += t * list.length; draws += keys.length;
  }
  const merged = geometryOf(plan.merged);
  if (merged.keys.length) {
    const mm = new THREE.Mesh(merged.geometry, merged.keys.map(mat));
    mm.name = `${plan.id}:merged`; mm.castShadow = castShadow; mm.receiveShadow = true;
    root.add(mm); triangles += merged.triangles; draws += merged.keys.length;
  }
  return {root, triangles, draws};
}

// Build one listed building (once). mass = LiDAR massing {base, tiers}; heightAt(x, y) = walkable ground.
export function buildKit(scene, id, mass, heightAt = null, spec = KIT_SPECS[id]) {
  if (KIT.built.has(id)) return KIT.built.get(id);

  if (!spec || !mass?.tiers?.length) return null;
  if (!KIT.group) { KIT.group = new THREE.Group(); KIT.group.name = 'landmark-kit'; KIT.group.rotation.x = -Math.PI / 2; scene.add(KIT.group); }
  let near, far;
  try {
    near = planBuilding(spec, mass, {heightAt});
    far = planBuilding(spec, mass, {lo: true, heightAt});
  } catch (e) { console.warn('Landmark kit could not plan', id, e); KIT.built.set(id, null); return null; }
  const three = THREE, base = mass.base, mat = materialsFor(spec, base);
  const a = level(near, mat, true), b = level(far, mat, true);
  // The LOD measures distance from its own origin: put it at the footprint centre, levels shifted back.
  const r0 = near.tiers[0]?.ring || [[0, 0]], cx = r0.reduce((s, p) => s + p[0], 0) / r0.length, cy = r0.reduce((s, p) => s + p[1], 0) / r0.length;
  const lod = new three.LOD(); lod.name = 'kit:' + id; lod.position.set(cx, cy, base);
  for (const r of [a.root, b.root]) r.position.set(-cx, -cy, -base);
  lod.addLevel(a.root, 0); lod.addLevel(b.root, spec.tiers[0]?.front ? 145 : KIT.near, .09);
  KIT.group.add(lod);
  const rec = {id, name: spec.name, lod, triangles: [a.triangles, b.triangles], draws: [a.draws, b.draws], top: near.top, base};
  KIT.built.set(id, rec);
  KIT.stats.buildings++; KIT.stats.triangles += a.triangles; KIT.stats.draws += a.draws;
  return rec;
}
