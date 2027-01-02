// Facade shading for the browser build: deep window reveals, rooms behind the glass and sky/skyline
// reflections, drawn per pixel from a window mask painted alongside each facade texture (no extra geometry).
// Everything here is a stylised estimate: the rooms are invented ("interior mapping"), the windows are the
// painted look's windows, not surveyed ones.
//
// applyFacadeFx(material, {mask, cell:[w,h], tile, f0, reflect}) patches a MeshStandardMaterial in place:
//   mask    texture: white = glass, mid grey = glass with a lowered blind, black = wall
//   cell    metres of one window bay (width) and one storey (height)
//   tile    bays/storeys per texture repeat (the map's UV 0..1 spans tile x tile cells)
//   f0      glass reflectance at normal incidence (punched windows ~0.05, curtain walls ~0.12)
//   reflect strength of the sky/skyline reflection
import {NIGHT} from './weather.js?v=5abae64f22';
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';

export const FX = {
  // Sky colours used by reflections; kept in step with the scene's sky dome and haze.
  skyTop: new THREE.Color(0x7fa6d3), skyHorizon: new THREE.Color(0xd3dde6), ground: new THREE.Color(0x2d2c2a),
  fadeNear: 140, fadeFar: 320, // beyond this the painted windows alone are shown (no moiré in the distance)
};

// Shared with street_detail.js shop windows: the same sky, skyline and pavement in every reflection.
export const FX_SKY = `
uniform vec3 fxSkyTop, fxSkyHorizon, fxGround;
float fxHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 fxSky(vec3 R) {
  // Sky above the horizon; a band of darker "buildings across the street" just above it; pavement below.
  float up = R.y;
  vec3 sky = mix(fxSkyHorizon, fxSkyTop, pow(clamp(up, 0., 1.), .55));
  float az = atan(R.z, R.x);
  float skyline = .08 + .3 * fxHash(vec2(floor(az * 18.), 3.)) * fxHash(vec2(floor(az * 7.), 9.));
  float bld = step(up, skyline) * step(0., up);
  vec3 facade = mix(vec3(.30, .30, .31), vec3(.52, .44, .37), fxHash(vec2(floor(az * 18.), 1.)));
  facade *= .75 + .25 * step(.5, fract(up * 26.)); // storeys of the reflected buildings
  sky = mix(sky, facade, bld * .85);
  return up < 0. ? mix(fxGround, fxSkyHorizon * .6, exp(up * 6.)) : sky;
}
`;

const PARS = `
uniform sampler2D fxMask; uniform vec2 fxCell; uniform float fxTile, fxF0, fxReflect, fxOn, fxFadeNear, fxFadeFar;
uniform float fxNight;
varying vec3 vFxPos; varying vec3 vFxN;
${FX_SKY}
// Ray-box interior mapping: one invented room per window bay, D metres deep.
vec3 fxRoom(vec2 o, vec3 r, vec2 cell, vec2 id) {
  const float D = 4.5;
  float h = fxHash(id), h2 = fxHash(id + 17.3), h3 = fxHash(id * 1.7 + 3.1);
  float tx = ((r.x > 0. ? cell.x : 0.) - o.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x);
  float ty = ((r.y > 0. ? cell.y : 0.) - o.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y);
  float tz = -D / r.z;
  float t = min(tx, min(ty, tz));
  vec3 p = vec3(o, 0.) + r * t;
  vec3 wall = mix(vec3(.80, .77, .71), vec3(.66, .70, .72), h2);
  vec3 col;
  if (t == tz) { // back wall, with a shelf or desk silhouette and sometimes a doorway
    col = wall * .9;
    float fx = p.x / cell.x;
    if (p.y < .95 && fx > .15 + .3 * h3 && fx < .55 + .3 * h3) col *= .45;
    if (h3 > .7 && fx > .7 && fx < .85 && p.y < 2.2) col = vec3(.25, .22, .2);
  } else if (t == ty) {
    col = r.y > 0. ? vec3(.86, .86, .84) * (.75 + .25 * step(.5, fract(p.z * .8))) // ceiling tiles
                   : mix(vec3(.30, .27, .24), vec3(.36, .37, .38), h3);           // carpet or wood
  } else col = wall;
  // In daylight a room seen through tinted glass is much darker than the sunlit wall outside.
  float lit = step(.38, h);                                  // about 60% of rooms have lights on
  float light = mix(.025, .085, lit) * (1. - .5 * smoothstep(0., D, -p.z));
  if (lit > .5 && t == ty && r.y > 0.) light += .22 * step(.72, fract(p.z * .45 + h));  // ceiling light panels
  // At night the lit rooms glow warm (about half of them), the others go dark.
  float on = step(.52, h);
  vec3 warm = mix(vec3(1., .82, .55), vec3(.85, .9, 1.), step(.8, h2));
  vec3 night = col * warm * on * (.55 + .5 * h3) * (1. - .45 * smoothstep(0., D, -p.z));
  return mix(col * light * vec3(.86, .93, .95), night, fxNight);
}
`;

const MAIN = `
float fxGlass = 0.; vec3 fxEmit = vec3(0.);
if (fxOn > .5) {
  vec3 N = normalize(vFxN), V = normalize(cameraPosition - vFxPos);
  float fade = 1. - smoothstep(fxFadeNear, fxFadeFar, length(cameraPosition - vFxPos));
  vec2 uv = vMapUv;
  float m0 = texture2D(fxMask, uv).r;
  if (fade > 0. && m0 > .3 && abs(N.y) < .5) {
    // Wall frame: B up, T horizontal along increasing u (sign from screen-space derivatives).
    vec3 B = vec3(0., 1., 0.), T0 = normalize(cross(B, N));
    float s = dot(dFdx(vFxPos), T0) * dFdx(uv.x) + dot(dFdy(vFxPos), T0) * dFdy(uv.x);
    vec3 T = s < 0. ? -T0 : T0;
    vec3 vt = vec3(dot(V, T), dot(V, B), max(dot(V, N), .05));
    vec2 span = fxCell * fxTile;                     // metres per UV unit
    const float REVEAL = .28;                        // window set back into the wall
    vec2 shift = -vt.xy / vt.z * REVEAL;             // metres
    vec2 uvP = uv + shift / span;
    float mP = texture2D(fxMask, uvP).r;
    if (mP > .3) {
      vec2 cellUv = uvP * fxTile, id = floor(cellUv) + floor(vFxPos.xz * .01) * 31.;
      vec2 o = fract(cellUv) * fxCell;
      vec3 r = normalize(vec3(-vt.x, -vt.y, -vt.z));
      vec3 room = fxRoom(o, r, fxCell, id);
      float F = fxF0 + (1. - fxF0) * pow(1. - vt.z, 5.);
      vec3 refl = fxSky(reflect(-V, N)) * fxReflect * (1. - .7 * fxNight);
      // Shadow of the head of the reveal on the glass when the sun is high (simple, not sun-accurate).
      float head = texture2D(fxMask, uvP + vec2(0., .2 / span.y)).r < .3 ? .55 : 1.;
      vec3 sheen = texture2D(map, uvP).rgb;
      float blind = (mP < .75) ? 1. : 0.;                     // painted blind: keep the painting, add reflection
      vec3 inside = blind > .5 ? sheen * .55 : room;
      fxGlass = fade;
      fxEmit = (inside * head * (1. - F) + refl * F) * fade;
      diffuseColor.rgb = mix(diffuseColor.rgb, blind > .5 ? sheen * .25 : vec3(.015), fade);
    } else {
      // Looking into the reveal: the wall return beside/above the glass, in shade.
      vec3 side = texture2D(map, uv + (shift * .5 + sign(shift) * .05) / span).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, side * vec3(.55, .54, .52), fade);
    }
  }
}
`;

let shared = null;
export function fxUniforms() { return uniforms(); }
function uniforms() {
  if (!shared) shared = {fxSkyTop: {value: FX.skyTop}, fxSkyHorizon: {value: FX.skyHorizon}, fxGround: {value: FX.ground},
    fxFadeNear: {value: FX.fadeNear}, fxFadeFar: {value: FX.fadeFar}, fxNight: NIGHT};
  return shared;
}

export function applyFacadeFx(material, {mask, cell, tile = 1, f0 = .05, reflect = 1}) {
  const u = {fxMask: {value: mask}, fxCell: {value: new THREE.Vector2(cell[0], cell[1])}, fxTile: {value: tile},
    fxF0: {value: f0}, fxReflect: {value: reflect}, fxOn: {value: mask ? 1 : 0}};
  material.userData.fx = u;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms(), u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFxPos; varying vec3 vFxN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFxPos = (modelMatrix * vec4(position, 1.)).xyz; vFxN = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + MAIN)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, fxGlass);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += fxEmit;');
  };
  material.customProgramCacheKey = () => 'roc-facade-fx-v2';
  material.needsUpdate = true;
  return material;
}
// A photo tile replaced the painting: its windows are not where the painted mask says.
export function disableFacadeFx(material) { if (material.userData.fx) material.userData.fx.fxOn.value = 0; }

// Every ordinary wall, on Low too: edges sharpened from the painting's own smaller copy, and fine grain close by, so walls stay crisp when you walk up to them.
const grain = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grain.needsUpdate = true; const crisp = {crGrain: {value: grain}}; let asked = false;
export function crispWall(material) {
  if (!asked) { asked = true; new THREE.TextureLoader().load(new URL('./photoreal/tex/detail.webp', import.meta.url).href, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; crisp.crGrain.value = t; }, undefined, () => {}); }
  const before = material.onBeforeCompile, key = material.customProgramCacheKey?.() || '';
  material.onBeforeCompile = function (shader, r) {
    before?.call(this, shader, r); Object.assign(shader.uniforms, crisp);
    shader.vertexShader = 'varying vec3 vCrP, vCrN;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrP = (modelMatrix * vec4(position, 1.)).xyz; vCrN = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = 'uniform sampler2D crGrain; varying vec3 vCrP, vCrN;\n'+shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
{ vec4 c = texture2D(map, vMapUv, -.6); float crNear = 1. - smoothstep(18., 70., length(vViewPosition)); vec3 soft = texture2D(map, vMapUv, 1.6).rgb; c.rgb = max(vec3(0.), c.rgb + (c.rgb - soft) * .55 * crNear);
  float solid = smoothstep(.02, .10, dot(c.rgb, vec3(.33))), g = 1. - smoothstep(4., 26., length(vViewPosition)); // glass is painted dark and stays smooth
  if (g > .001) { vec2 q = (abs(vCrN.x) > abs(vCrN.z) ? vCrP.zy : vCrP.xy) * 2.38; if (abs(vCrN.y) > .7) q = vCrP.xz * 2.38; c.rgb *= 1. + (mix(texture2D(crGrain, q * .55).r, texture2D(crGrain, q * 2.1).r, .55) - .5) * .7 * g * solid; }
  diffuseColor *= c; }
#endif`); };
  material.customProgramCacheKey = () => key+'crisp1'; material.needsUpdate = true; return material;
}
