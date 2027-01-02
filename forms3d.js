// Draws city_forms.mjs geometry in the game: one merged mesh per chunk, on one small shared material set (FORM_PALETTE), so a
// block of churches, garages and shops costs at most one draw call per material. Baked occlusion goes into vertex colours.
import * as THREE from '/vendor/three.module.min.js';
import {MeshBuilder, ALBEDO_GAIN} from '/kit_core.mjs';
import {textures} from '/kit3d.js';
import {buildForm, entrance, FORM_PALETTE} from '/city_forms.mjs';
import {mediumPhotoSurface} from '/medium_building_photo.js';
import {faceWeather,wearVertex} from '/facade_weathering_core.mjs';

export const FORM_NIGHT = {value: 0};
const cache = new Map(), glowing = [];
function material(key, low) {
  const id = key + low; if (cache.has(id)) return cache.get(id);
  const p = FORM_PALETTE[key], maps = low ? {} : textures(p.tex);
  const m = new THREE.MeshStandardMaterial({color: new THREE.Color(p.color).multiplyScalar(low ? 1 : ALBEDO_GAIN), roughness: p.rough ?? .8, metalness: p.metal ?? 0, vertexColors: true,
    ...(low ? {} : {map: maps.map, roughnessMap: maps.roughnessMap, normalMap: p.tex === 'glass' ? null : maps.normalMap})});
  m.name = 'form:' + key;
  const weather=!!['brickRed','brickBuff','stucco','block','stone','concrete','wood','metal','white'].includes(key);
  if(!p.emit&&p.tex!=='glass'&&(low||weather))mediumPhotoSurface(m,key==='wood'?'clapboard':key==='slate'?'aggregate':p.tex,{gain:low?.9:.1,low,weather});
  else if(low&&key==='glass')mediumPhotoSurface(m,'glass',{mode:'glass',low});
  if (p.emit) { m.emissive.fromArray(p.emit); m.emissiveIntensity = .12; glowing.push(m); }
  cache.set(id, m); return m;
}
export function tickForms(night) { if (FORM_NIGHT.value === night) return; FORM_NIGHT.value = night; for (const m of glowing) m.emissiveIntensity = .12 + 1.1 * night; }

export class FormBatch {
  constructor(low) { this.low = low; this.mesh = new MeshBuilder(); this.count = 0; this.roofTints=new Map();this.weatherRanges=new Map(); }
  /** Returns {solids} when drawn, null when the caller should keep its own box. draw=false: only test and return the solids. */
  add(form, spec, draw = true) {
    let r = null; try { r = buildForm(form, {...spec, lo: this.low}); } catch (e) { console.warn('Building form failed', spec.id, e); }
    if (!r) return null;
    if (draw) {
      // Per-building roof color is a vertex tint in the existing merged material
      // group, never a new material/texture. Walls, trim and glass are untouched.
      if(/^#[0-9a-f]{6}$/i.test(spec.roofColour||''))for(const mat of ['roof','slate']){
        const q=r.mesh.parts.get(mat);if(!q?.ao.length)continue;
        const start=this.mesh.parts.get(mat)?.ao.length||0, color=new THREE.Color(spec.roofColour), reference=new THREE.Color(FORM_PALETTE[mat].color);
        const scale=['r','g','b'].map(k=>Math.min(1.5,Math.max(.45,color[k]/Math.max(.01,reference[k]))));
        if(!this.roofTints.has(mat))this.roofTints.set(mat,[]);
        this.roofTints.get(mat).push({start,count:q.ao.length,scale});
      }
      // Built form wall/trim groups already have their own glass and roof
      // materials. Store compact additive weather inputs only for opaque walls.
      for(const [mat,q] of r.mesh.parts){
        if(!['brickRed','brickBuff','stucco','block','stone','concrete','wood','metal','white'].includes(mat))continue;
        const a=spec.ring?.[0],b=spec.ring?.[1];if(!a||!b)continue;
        const weather=faceWeather(spec,{family:spec.family,style:FORM_PALETTE[mat].tex,a,b,base:spec.base,height:spec.height,allowIvy:false});
        if(!weather)continue;
        if(!this.weatherRanges.has(mat))this.weatherRanges.set(mat,[]);
        this.weatherRanges.get(mat).push({start:this.mesh.parts.get(mat)?.ao.length||0,count:q.ao.length,weather});
      }
      this.mesh.append(r.mesh); this.count++;
    }
    return {solids: r.solids, rooms: draw ? r.rooms : []};
  }
  entrance(kind, spec) { if (entrance(this.mesh, kind, {...spec, lo: this.low})) this.count++; }
  build(group, disposables) {
    const f = this.mesh.finish(); if (!f.groups.length) return;
    const g = new THREE.BufferGeometry(), rgb = new Float32Array(f.vertices * 3); for (let i = 0; i < f.vertices; i++) rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = f.ao[i];
    for(const group of f.groups)for(const tint of this.roofTints.get(group.mat)||[])for(let v=group.start+tint.start;v<group.start+tint.start+tint.count;v++){if(f.normal[v*3+2]<.15)continue;for(let k=0;k<3;k++)rgb[v*3+k]*=tint.scale[k];}
    if(this.weatherRanges.size){const wear=new Int16Array(f.vertices*4);
      for(const group of f.groups)for(const range of this.weatherRanges.get(group.mat)||[])for(let v=group.start+range.start;v<group.start+range.start+range.count;v++){
        // MeshBuilder is x east, y north, z up; weather uses Three world orientation.
        wear.set(wearVertex(range.weather,[f.position[v*3],f.position[v*3+2],-f.position[v*3+1]]),v*4);
      }
      g.setAttribute('rocWear',new THREE.BufferAttribute(wear,4));
    }
    g.setAttribute('position', new THREE.BufferAttribute(f.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(f.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(f.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    f.groups.forEach((r, i) => g.addGroup(r.start, r.count, i)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, f.groups.map(r => material(r.mat, this.low))); m.name = 'building-forms'; m.rotation.x = -Math.PI / 2; m.castShadow = !this.low; m.receiveShadow = true;
    group.add(m); disposables.push(g); this.mesh = null;
  }
}
