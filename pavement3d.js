// Asphalt: real tone, real cracks, no repeating pattern.
//
// Three layers, coarse to fine:
// - tone and warmth of each street, patch and lot, measured from the state aerial photos (world_pavement.py,
//   25 cm cells, one map per chunk in an atlas);
// - cracks and seams found in street photos (defects3d.js), drawn on top of this surface;
// - stone grain: a CC0 scan with everything wider than a few stones removed (tools/make_asphalt_grain.py),
//   sampled at two shifted places and blended, so not even single stones line up in a grid.
// Where aerial data is absent, modest generic binder tone varies at metres scale;
// measured tone, markings and survey points always take priority.
// Lane paint is see-through where worn; how much is left is measured from the same photos, the flakes' shapes are generated.
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {TAB, tabIndex, SlotTable} from './relief_core.js?v=5abae64f22';
import {WET} from './weather.js?v=5abae64f22';
import {N, M, CHUNK, REST, PAINT_REST, split, slotsFor} from './pavement_core.js?v=5abae64f22';

const white = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); white.needsUpdate = true;
const uniforms = {rocPaveWet: WET, rocPaveTex: {value: white}, rocPaveLow: {value: white}, rocPaveTab: {value: null}, rocPaveSlots: {value: 1}, rocGrainTex: {value: white}};
export const GRAIN = uniforms.rocGrainTex;
export const PAVE = {uniforms, ready: false, slots: null, where: new Map()};
let atlas = null, coarse = null, table = null;
const linear = (data, side, format) => { const t = new THREE.DataTexture(data, side, side, format, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };

export async function initPavement(loader, low, anisotropy = 4) {
  const slots = slotsFor(low), rest = new Uint8Array(slots * slots * M * M * 2); for (let k = 0; k < rest.length; k += 2) { rest[k] = REST; rest[k + 1] = PAINT_REST; }
  atlas = linear(new Uint8Array(slots * slots * N * N).fill(REST), slots * N, THREE.RedFormat); coarse = linear(rest, slots * M, THREE.RGFormat);
  table = new THREE.DataTexture(new Uint8Array(TAB * TAB), TAB, TAB, THREE.RedFormat, THREE.UnsignedByteType);
  table.minFilter = table.magFilter = THREE.NearestFilter; table.generateMipmaps = false; table.needsUpdate = true;
  Object.assign(PAVE, {slots: new SlotTable(slots * slots), side: slots}); uniforms.rocPaveTex.value = atlas; uniforms.rocPaveLow.value = coarse; uniforms.rocPaveTab.value = table; uniforms.rocPaveSlots.value = slots;
  // Grain and bumps in one texture (red: the nearly grey stones, green and blue: slope), so a pixel reads it once, not twice.
  const image = name => loader.loadAsync(name).then(t => t.image);
  try {
    const [grain, slope] = await Promise.all([image('./vendor/asphalt-grain.jpg'), image('./vendor/asphalt-normal.jpg').catch(()=>null)]), side = grain.width;
    const pixels = img => { const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext('2d', {willReadFrequently: true}); g.translate(0, side); g.scale(1, -1); g.drawImage(img, 0, 0, side, side); return g.getImageData(0, 0, side, side).data; };
    const data = pixels(grain), n = slope && pixels(slope);
    for (let k = 0; k < data.length; k += 4) { data[k] = data[k + 1]; data[k + 1] = n ? n[k] : 128; data[k + 2] = n ? n[k + 1] : 128; }
    const t = new THREE.DataTexture(new Uint8Array(data.buffer), side, side); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true; uniforms.rocGrainTex.value = t;
  } catch (e) { console.warn('Asphalt grain unavailable', e); }
}

export function attachPavement(renderer, id, buffer, dist) {
  if (!atlas) return false;
  const [, cx, cy] = id.split(':').map(Number);
  let maps; try { maps = split(buffer); } catch { return false; }
  const got = PAVE.slots.claim(id, dist); if (!got) return false;
  if (got.evicted) { table.image.data[tabIndex(...PAVE.where.get(got.evicted))] = 0; PAVE.where.delete(got.evicted); }
  if (!PAVE.ready) { renderer.initTexture(atlas); renderer.initTexture(coarse); PAVE.ready = true; }
  for (const [data, size, format, to] of [[maps.tone, N, THREE.RedFormat, atlas], [maps.coarse, M, THREE.RGFormat, coarse]]) {
    const src = linear(data, size, format);
    renderer.copyTextureToTexture(src, to, null, new THREE.Vector2((got.slot % PAVE.side) * size, Math.floor(got.slot / PAVE.side) * size)); src.dispose();
  }
  table.image.data[tabIndex(cx, cy)] = got.slot + 1; table.needsUpdate = true; PAVE.where.set(id, [cx, cy]);
  return true;
}
export function detachPavement(id) {
  if (!PAVE.slots || PAVE.slots.release(id) === null) return;
  table.image.data[tabIndex(...PAVE.where.get(id))] = 0; table.needsUpdate = true; PAVE.where.delete(id);
}

const GLSL = `
  varying vec3 vPaveW;
  uniform float rocPaveWet; uniform sampler2D rocPaveTex, rocPaveLow, rocPaveTab, rocGrainTex; uniform float rocPaveSlots;
  float rocPaveNoise(vec2 p); float gPaveKnown = 0.; // 1 where the street's own tone was measured
  vec3 rocPave(vec2 xy) { // ln tone, ln warmth (0 where nothing was measured), share of lane paint left
    vec2 c = floor(xy / ${CHUNK}.);
    float s = floor(texture2D(rocPaveTab, (mod(c, ${TAB}.) + .5) / ${TAB}.).r * 255. + .5) - 1.;
    gPaveKnown = step(0., s); if (s < 0.) return vec3(.16*(rocPaveNoise(xy*.18)-.5), .035*(rocPaveNoise(xy*.066+8.)-.5), .7);
    vec2 l = (xy - c * ${CHUNK}.) / ${CHUNK}., o = vec2(mod(s, rocPaveSlots), floor(s / rocPaveSlots));
    vec2 q = texture2D(rocPaveLow, (o + clamp(l, .5 / ${M}., 1. - .5 / ${M}.)) / rocPaveSlots).rg;
    return vec3((vec2(texture2D(rocPaveTex, (o + clamp(l, .5 / ${N}., 1. - .5 / ${N}.)) / rocPaveSlots).r, q.r) * 255. - ${REST}.) / 160., q.g);
  }
  float rocPaveHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float rocPaveNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(rocPaveHash(i), rocPaveHash(i + vec2(1., 0.)), f.x), mix(rocPaveHash(i + vec2(0., 1.)), rocPaveHash(i + 1.), f.x), f.y); }
  // Untiled lookup: slow noise picks one of eight shifts per place and cross-fades to the next. The second sample is only
  // read inside a cross-fade, and none far away, where the stones have blurred to the mean anyway.
  vec4 rocUntile(sampler2D t, vec2 xy) {
    float k = rocPaveNoise(xy * .9) * 8., a = floor(k), f = smoothstep(.35, .65, k - a); vec2 uv = xy * .5, dx = dFdx(uv), dy = dFdy(uv);
    if (max(dot(dx, dx), dot(dy, dy)) > .25) return vec4(.5);
    if (f <= 0.) return textureGrad(t, uv + sin(vec2(3., 7.) * a), dx, dy);
    vec4 next = textureGrad(t, uv + sin(vec2(3., 7.) * (a + 1.)), dx, dy);
    return f >= 1. ? next : mix(textureGrad(t, uv + sin(vec2(3., 7.) * a), dx, dy), next, f);
  }
  // Representative additional binder age where geographic survey is sparse:
  // irregular soft patches and rare fine seams, never black cartoon lines.
  vec3 rocWearSurface(vec2 xy){
    float coarse=rocPaveNoise(xy*.085+19.),fine=rocPaveNoise(xy*.43+81.);
    float repairMask=smoothstep(.53,.77,coarse*.70+fine*.30);
    float seam=abs(rocPaveNoise(xy*.71+31.)-.51);
    float aa=max(.004,fwidth(seam)*1.1);
    float crack=(1.-smoothstep(.004,.014+aa,seam))*smoothstep(.49,.71,coarse)* (1.-smoothstep(.02,.14,length(dFdx(xy))+length(dFdy(xy))));
    float binder=1.+.12*(fine-.5)-.23*repairMask-.19*crack;
    return vec3(binder, binder*(1.+.014*(coarse-.5)),binder*(1.-.028*repairMask));
  }
  vec3 gGrain, gPave; vec2 gSlope;`;

// kind: 'asphalt' (the surface itself), 'paint' (white and yellow markings) or 'lane' (green bike lanes, whose wear is not measured).
export function pave(m, kind = 'asphalt', low = false) {
  if (m.userData.pave) return; m.userData.pave = kind;
  if (kind !== 'asphalt') { m.transparent = true; m.depthWrite = false; }
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey?.bind(m), paint = kind !== 'asphalt';
  m.onBeforeCompile = (shader, r) => {
    prev?.call(m, shader, r); Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaveW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaveW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 xy = vec2(vPaveW.x, -vPaveW.z); gPave = rocPave(xy);
          vec3 grain = ${low ? 'texture2D(rocGrainTex, xy * .5 + (vec2(rocPaveNoise(xy*.11+5.),rocPaveNoise(xy*.13+47.))-.5)*.45)' : 'rocUntile(rocGrainTex, xy)'}.rgb; gGrain = grain.r * vec3(1.97, 1.985, 2.004); gSlope = grain.gb * 2. - 1.;
          // Asphalt aggregate becomes exposed as the binder ages. Use the
          // measured tone as a weak age proxy, not a claim about pavement age.
          // Unknown cells retain the neutral, photographed aggregate material.
          float exposed = clamp(.78 + .24 * gPave.x, .68, .94);
          vec3 stone = mix(vec3(1.), gGrain, mix(exposed, .96, rocPaveWet)), tone = exp(gPave.x + gPave.y * vec3(.5, 0., -.5));
          ${paint ? `float lum = dot(gGrain, vec3(.2126, .7152, .0722));
          // How much is left is measured (world_pavement.py); it wears off in flakes, stone tops first. None left: no marking there.
          float left = ${kind === 'lane' ? '.86' : 'smoothstep(.08, .24, gPave.z) * mix(.42, 1., gPave.z)'}, flake = ${low ? 'clamp(.5 + (lum - 1.) * .63, 0., 1.)' : 'rocPaveNoise(xy * 9.) * .45 + rocPaveNoise(xy * 31.) * .3 + rocPaveNoise(xy * 83.) * .25'};
          // Worn-off paint is see-through, so the real road (its tone, puddles and wetness) shows there.
          float bare = max(1. - smoothstep(0., .16, left * 1.12 - .06 - (flake - .5) * 1.5 - ${low ? '.42' : '.36'} + .12 * (1. - lum)), 1. - smoothstep(0., .05, left));
          diffuseColor.rgb *= mix(1., lum, .2) * mix(.74, .95, left); diffuseColor.a *= 1. - bare;`
          : `diffuseColor.rgb *= tone * stone * mix(rocWearSurface(xy),vec3(1.),gPaveKnown*.58);
          // Rain fills the pores: asphalt goes much darker (with weather.js about half as bright as dry), a new dark overlay less so.
          diffuseColor.rgb *= mix(1., .62 - .12 * clamp(gPave.x, -.5, .5), rocPaveWet);`} }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + .15 * clamp(gPave.x, -.5, .5) - .12 * (gGrain.g - 1.), .3, 1.);`);
    if (!low || !paint) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(gSlope.x, 0., -gSlope.y, 0.)).xyz * ${paint ? '.5' : low ? '.72' : '1.0'});`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey() : '') + '|pave12' + kind + low; m.needsUpdate = true;
}
