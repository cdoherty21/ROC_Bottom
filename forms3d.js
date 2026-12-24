// Draws city_forms.mjs geometry in the game: one merged mesh per chunk, on one small shared material set (FORM_PALETTE), so a
// block of churches, garages and shops costs at most one draw call per material. Baked occlusion goes into vertex colours.
import * as THREE from '/vendor/three.module.min.js';
import {MeshBuilder, ALBEDO_GAIN} from '/kit_core.mjs';
import {textures} from '/kit3d.js';
import {buildForm, entrance, FORM_PALETTE} from '/city_forms.mjs';

export const FORM_NIGHT = {value: 0};
const cache = new Map(), glowing = [];
function material(key, low) {
  const id = key + low; if (cache.has(id)) return cache.get(id);
  const p = FORM_PALETTE[key], maps = low ? {} : textures(p.tex);
  const m = new THREE.MeshStandardMaterial({color: new THREE.Color(p.color).multiplyScalar(low ? 1 : ALBEDO_GAIN), roughness: p.rough ?? .8, metalness: p.metal ?? 0, vertexColors: true,
    ...(low ? {} : {map: maps.map, roughnessMap: maps.roughnessMap, normalMap: p.tex === 'glass' ? null : maps.normalMap})});
  m.name = 'form:' + key;
  if (p.emit) { m.emissive.fromArray(p.emit); m.emissiveIntensity = .12; glowing.push(m); }
  cache.set(id, m); return m;
}
export function tickForms(night) { if (FORM_NIGHT.value === night) return; FORM_NIGHT.value = night; for (const m of glowing) m.emissiveIntensity = .12 + 1.1 * night; }

export class FormBatch {
  constructor(low) { this.low = low; this.mesh = new MeshBuilder(); this.count = 0; }
  /** Returns {solids} when drawn, null when the caller should keep its own box. draw=false: only test and return the solids. */
  add(form, spec, draw = true) {
    let r = null; try { r = buildForm(form, {...spec, lo: this.low}); } catch (e) { console.warn('Building form failed', spec.id, e); }
    if (!r) return null;
    if (draw) { this.mesh.append(r.mesh); this.count++; }
    return {solids: r.solids, rooms: draw ? r.rooms : []};
  }
  entrance(kind, spec) { if (entrance(this.mesh, kind, {...spec, lo: this.low})) this.count++; }
  build(group, disposables) {
    const f = this.mesh.finish(); if (!f.groups.length) return;
    const g = new THREE.BufferGeometry(), rgb = new Float32Array(f.vertices * 3); for (let i = 0; i < f.vertices; i++) rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = f.ao[i];
    g.setAttribute('position', new THREE.BufferAttribute(f.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    f.groups.forEach((r, i) => g.addGroup(r.start, r.count, i)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, f.groups.map(r => material(r.mat, this.low))); m.name = 'building-forms'; m.rotation.x = -Math.PI / 2; m.castShadow = !this.low; m.receiveShadow = true;
    group.add(m); disposables.push(g); this.mesh = null;
  }
}
