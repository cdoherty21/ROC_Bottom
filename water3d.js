// ROC Bottom water and bridges for the 3D street test (play3d.js).
// Data: per detail chunk 'hydro' from world_water.py (LiDAR + OSM estimates, not surveyed):
// water level / riverbed / flow / foam grids, falls with plunge points and bridge decks.
// Rendering: flow-mapped animated water, falling-water curtain, plunge-pool foam and spray,
// a low rumble near the falls. Physics: swimming with buoyancy, drag and river current
// (strong enough on falling water to carry you over High Falls), walkable bridge decks with
// railings. Bridge looks keyed in world_water.BRIDGE_LOOKS are approximations from photos.
import {spanProjection, reachableDeck, bridgeNormal, densifyBridge as densify, BridgeSpatialIndex, levelDeck, joinDecks, insideOtherDeck, railStops, deckBank} from './road_grade_core.js?v=5abae64f22';
import {bridgeVisualJoints} from './highway_visual_core.js?v=5abae64f22';
import * as THREE from './vendor/three.module.min.js?v=5abae64f22';
import {FX} from './facade_fx.js?v=5abae64f22';
import {skyFill} from './highway_visuals3d.js?v=5abae64f22';
import {waterAudio,soundCue} from './sfx.js?v=5abae64f22';

import {calmUnderBridges} from './river_levels.js?v=5abae64f22';
const NONE = -32768;
const V = (x, y, h) => [x, h, -y];
function bytes(s) { const bin = atob(s), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; }

export function decodeHydro(h) {
  if (!h) return null;
  const out = {x0: h.origin[0], y0: h.origin[1], grid: h.grid, n: h.n, falls: h.falls || [], plunges: h.plunges || [], bridges: h.bridges || [], wet: false};
  if (!h.water) return out;
  const n = h.n, lv = new Int16Array(bytes(h.water.level_cm).buffer), bd = new Int16Array(bytes(h.water.bed_cm).buffer);
  const fl = new Int8Array(bytes(h.water.flow).buffer), fo = bytes(h.water.foam), st = bytes(h.water.steep);
  out.level = new Float32Array(n * n); out.bed = new Float32Array(n * n); out.u = new Float32Array(n * n); out.v = new Float32Array(n * n);
  out.foam = new Float32Array(n * n); out.steep = st;
  for (let k = 0; k < n * n; k++) {
    out.level[k] = lv[k] === NONE ? NaN : lv[k] / 100; out.bed[k] = bd[k] === NONE ? NaN : bd[k] / 100;
    out.u[k] = fl[2 * k] / 10; out.v[k] = fl[2 * k + 1] / 10; out.foam[k] = fo[k] / 255;
  }
  out.wet = true;
  return calmUnderBridges(out);
}

// Lower the LiDAR terrain (which is the water surface) to the estimated riverbed so the river has depth.
export function carveBed(terrain, hydro) {
  if (!terrain || !hydro?.wet || terrain.n !== hydro.n) return;
  for (let k = 0; k < hydro.n * hydro.n; k++) if (hydro.bed[k] === hydro.bed[k]) terrain.h[k] = Math.min(terrain.h[k], hydro.bed[k]);
}

// ---------------------------------------------------------------------------
// Procedural textures (original, tileable): ripple normals and foam/streak noise.
function rippleNormals(size = 256) {
  const h = new Float32Array(size * size), r = (a, b) => Math.sin(a * 12.9898 + b * 78.233) * 43758.5453 % 1;
  const waves = [];
  for (let i = 0; i < 24; i++) { const fx = Math.round((r(i, 1) - .5) * 14), fy = Math.round((r(i, 2) - .5) * 14) || 1; waves.push([fx, fy, r(i, 3) * 6.28, 1 / Math.hypot(fx, fy)]); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0; for (const [fx, fy, ph, a] of waves) s += a * Math.sin((fx * x + fy * y) / size * 6.2832 + ph);
    h[y * size + x] = s;
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size], dy = h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x];
    const nx = -dx * 1.6, ny = -dy * 1.6, L = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    data[k] = (nx / L * .5 + .5) * 255; data[k + 1] = (ny / L * .5 + .5) * 255; data[k + 2] = (1 / L * .5 + .5) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
function foamNoise(size = 256) {
  const g = 16, grid = new Float32Array(g * g).map((_, i) => (Math.sin(i * 91.7 + 3.1) * 43758.5) % 1 * .5 + .5);
  const data = new Uint8Array(size * size * 4);
  const at = (x, y) => grid[((y % g + g) % g) * g + ((x % g + g) % g)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, amp = .55;
    for (let o = 0; o < 4; o++) {
      const f = (1 << o), fx = x / size * g * f, fy = y / size * g * f, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, w = fy - iy;
      const s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w);
      v += amp * ((at(ix, iy) * (1 - s) + at(ix + 1, iy) * s) * (1 - t) + (at(ix, iy + 1) * (1 - s) + at(ix + 1, iy + 1) * s) * t); amp *= .5;
    }
    const k = (y * size + x) * 4; data[k] = data[k + 1] = data[k + 2] = Math.min(255, v * 255); data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

// uSun: how much of the daylight is direct sun (0 under cloud or at night), set by play3d.js. Sky colours are the weather's own.
export const SUNNY = {value: 0};
const uniforms = {uTime: {value: 0}, uRipples: {value: null}, uFoamTex: {value: null}, uSun: SUNNY, uSkyTop: {value: FX.skyTop}, uSkyLow: {value: FX.skyHorizon}};
export const WATER = new THREE.MeshStandardMaterial({color: 0x4f5a3c, roughness: .08, metalness: 0, transparent: true, envMapIntensity: 1.1, side: THREE.DoubleSide});
WATER.userData.clean = true; // surface.js: haze only, no street grime on moving water
WATER.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec2 aFlow; attribute float aFoam; attribute float aSteep; attribute float aDepth;
      varying vec2 vFlow; varying float vFoam; varying float vSteep; varying float vDepth; varying vec3 vWPos; varying vec3 vWNormal;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFlow = aFlow; vFoam = aFoam; vSteep = aSteep; vDepth = aDepth;
      vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vWNormal = normalize(mat3(modelMatrix) * normal);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform float uTime, uSun; uniform vec3 uSkyTop, uSkyLow; uniform sampler2D uRipples; uniform sampler2D uFoamTex;
      varying vec2 vFlow; varying float vFoam; varying float vSteep; varying float vDepth; varying vec3 vWPos; varying vec3 vWNormal;
      vec3 gWaterN; float gWhite, gRuffle;
      // Two-phase flow map: ripples advected downstream without stretching.
      vec3 flowNormal(vec2 p, vec2 flow, float scale) {
        float t = uTime * .35, p0 = fract(t), p1 = fract(t + .5), w = abs(p0 - .5) * 2.;
        vec2 f = vec2(flow.x, -flow.y) * .9;
        vec3 a = texture2D(uRipples, p / scale - f * p0 / scale * 6.).xyz * 2. - 1.;
        vec3 b = texture2D(uRipples, p / scale - f * p1 / scale * 6. + .37).xyz * 2. - 1.;
        return mix(a, b, w);
      }
      float foamAt(vec2 p, vec2 flow, float scale) {
        float t = uTime * .35, p0 = fract(t), p1 = fract(t + .5), w = abs(p0 - .5) * 2.;
        vec2 f = vec2(flow.x, -flow.y) * .9;
        return mix(texture2D(uFoamTex, p / scale - f * p0 / scale * 6.).r, texture2D(uFoamTex, p / scale - f * p1 / scale * 6. + .21).r, w);
      }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 p = vWPos.xz;
        vec3 n1 = flowNormal(p, vFlow, 7.), n2 = flowNormal(p * 1.7 + 3.1, vFlow * 1.3, 3.);
        // Long swells and wind lanes carry the surface where the small ripples are too far away to see. Smooth glassy lanes lie between ruffled ones.
        float away = length(cameraPosition - vWPos), farK = smoothstep(25., 180., away);
        vec3 n3 = flowNormal(p * .9 + 11., vFlow * .8, 19.), n4 = flowNormal(p.yx * .8 + 5., vFlow.yx * .5, 61.);
        float lane = texture2D(uFoamTex, vec2(p.x * .0061 + p.y * .0017, p.y * .0038) - uTime * .0015).r * .65 + texture2D(uFoamTex, p * .017 + uTime * .002).r * .35;
        gRuffle = smoothstep(.36, .62, lane);
        vec2 d = (n1.xy + n2.xy * .6) * mix(mix(.12, .42, gRuffle), .9, vFoam) + n3.xy * mix(.06, .2, gRuffle) * (1. + farK) + n4.xy * .09 * (1. + farK);
        d *= 1. - vSteep * .6;
        vec3 wn = normalize(vWNormal + vec3(d.x, 0., d.y));
        gWaterN = wn;
        normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 p = vWPos.xz;
        // Falling water: fast streaks down the curtain.
        float streak = texture2D(uFoamTex, vec2(p.x * .09 + p.y * .09, vWPos.y * .045 + uTime * 1.4)).r;
        float churn = foamAt(p, vFlow, 9.);
        float foam = clamp(vFoam * (.55 + churn * .9) - (1. - vFoam) * .2, 0., 1.);
        // Existing depth field supplies shore proximity. Small, irregular
        // shoal streaks only in moving water; calm canals do not turn white.
        float shore=(1.-smoothstep(.10,.85,vDepth))*(1.-vSteep);
        float lip=shore*smoothstep(.18,.70,length(vFlow))*smoothstep(.62,.91,churn);
        foam=max(foam,lip*.11);
        // Curtain: tea-brown sheets with white streaks (High Falls in the Commons photos).
        float curtain = vSteep * (.35 + .65 * smoothstep(.4, .8, streak));
        foam = max(foam * (1. - vSteep), curtain);
        float depth = clamp(vDepth / 2.5, 0., 1.);
        vec3 shallow = vec3(.17, .14, .078), deep = vec3(.042, .040, .024);   // Genesee: silty tea-brown (Commons photos)
        // Falling water reads tan-brown with white streaks; churned pool water is tan-white.
        vec3 white = mix(vec3(.86, .80, .68), vec3(.95, .94, .90), smoothstep(.55, .95, churn + streak * vSteep));
        vec3 body = mix(shallow, deep, depth);
        float edgeRipple=sin(vDepth*17.-uTime*.9+churn*3.);
        body*=mix(1.,.83+.11*churn+.045*edgeRipple,shore*.58);
        // Caustics: ripples focus the sun into a moving net of light on the bed. The Genesee is silty, so the net is
        // gone below about half a metre; this is an estimate from the river's colour, not a measured clarity.
        float clear = exp(-vDepth / .38) * smoothstep(.02, .1, vDepth) * uSun * (1. - foam);
        if (clear > .01) {
          vec2 a = flowNormal(p, vFlow * .5, 4.3).xy, b = flowNormal(p.yx + 5.7, vFlow.yx * .5, 3.1).xy;
          float net = 1. - smoothstep(0., .34, abs(a.x + b.y)), fine = 1. - smoothstep(0., .3, abs(a.y - b.x));
          body *= 1. + clear * (.42 * net * net + .8 * fine * net + .22 * fine - .16);
        }
        diffuseColor.rgb = mix(body, white, foam);
        gWhite = foam;
        diffuseColor.a = mix(mix(.72, .96, depth), 1., foam) * smoothstep(0., .12, vDepth + vSteep);
      }`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(mix(.07, .2, gRuffle), .55, clamp(vFoam + vSteep, 0., 1.));`)
    .replace('#include <opaque_fragment>', `
      {
        // Sky reflection with Fresnel (there may be no environment map): calm reaches mirror the
        // sky and the far bank darkly; white water stays matte.
        vec3 V = normalize(cameraPosition - vWPos);
        vec3 R = reflect(-V, gWaterN);
        float fr = .02 + .98 * pow(1. - clamp(dot(gWaterN, V), 0., 1.), 5.);
        // Ruffled water tilts most facets toward the viewer, so it mirrors a higher, darker part of the sky than a glassy lane does.
        float look = clamp(R.y + gRuffle * .16 + .02, 0., 1.);
        vec3 sky = mix(uSkyLow, uSkyTop, sqrt(look));
        // Soft cloud light, broken up by the waves.
        float cloud = texture2D(uFoamTex, R.xz / max(.16, R.y + .1) * .045 + uTime * .0004).r;
        sky *= .82 + .36 * smoothstep(.4, .75, cloud);
        // Low down the river mirrors its banks: trees and walls, longest beside the shore.
        float lum = dot(uSkyLow, vec3(.2126, .7152, .0722)), bankTop = .10 + .16 * (1. - smoothstep(.2, 2.2, vDepth)) + .05 * (texture2D(uFoamTex, vec2(atan(R.x, R.z) * 1.9, .3)).r - .5);
        sky = mix(vec3(.17, .18, .11) * lum, sky, smoothstep(bankTop * .35, bankTop + .05, R.y + gWaterN.x * .05));
        fr = mix(fr, fr * .72, gRuffle * smoothstep(.1, .5, fr)); // wave slopes soften the mirror at low angles
        outgoingLight = mix(outgoingLight, sky, fr * (1. - gWhite) * .94);
      }
      #include <opaque_fragment>`);
};
WATER.customProgramCacheKey = () => 'roc-water-v6';

// ---------------------------------------------------------------------------
// Water surface mesh for one chunk: wet nodes at their level; dry nodes next to water at the
// mean neighbouring level so the surface meets the bank.
export function buildWater(hydro) {
  if (!hydro?.wet) return null;
  const {n, grid, x0, y0, level, bed, u, v, foam, steep} = hydro;
  const H = new Float32Array(n * n).fill(NaN), D = new Float32Array(n * n), F = new Float32Array(n * n * 2), Fo = new Float32Array(n * n), S = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    if (level[k] === level[k]) { H[k] = level[k]; D[k] = Math.max(0, level[k] - bed[k]); F[2 * k] = u[k]; F[2 * k + 1] = v[k]; Fo[k] = foam[k]; S[k] = steep[k]; continue; }
    let sum = 0, cnt = 0, fu = 0, fv = 0, fo = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const q = jj * n + ii; if (level[q] === level[q] && !steep[q]) { sum += level[q]; cnt++; fu += u[q]; fv += v[q]; fo += foam[q]; }
    }
    if (cnt) { H[k] = sum / cnt; F[2 * k] = fu / cnt; F[2 * k + 1] = fv / cnt; Fo[k] = fo / cnt; }
  }
  const pos = [], flow = [], fo = [], st = [], dp = [], idx = [], map = new Int32Array(n * n).fill(-1);
  const vert = k => {
    if (map[k] >= 0) return map[k];
    const i = k % n, j = (k - i) / n;
    map[k] = pos.length / 3; pos.push(...V(x0 + i * grid, y0 + j * grid, H[k] + .03));
    flow.push(F[2 * k], F[2 * k + 1]); fo.push(Fo[k]); st.push(S[k]); dp.push(D[k]);
    return map[k];
  };
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    if (!(H[a] === H[a] && H[b] === H[b] && H[c] === H[c] && H[d] === H[d])) continue;
    if (!(level[a] === level[a] || level[b] === level[b] || level[c] === level[c] || level[d] === level[d])) continue;
    idx.push(vert(a), vert(b), vert(d), vert(a), vert(d), vert(c));
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2));
  g.setAttribute('aFoam', new THREE.Float32BufferAttribute(fo, 1));
  g.setAttribute('aSteep', new THREE.Float32BufferAttribute(st, 1));
  g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dp, 1));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, WATER); mesh.receiveShadow = true; mesh.renderOrder = 2; mesh.name = 'water';
  return mesh;
}

// ---------------------------------------------------------------------------
// Bridges: deck slab, railings or parapets, deck truss and trestle bents / piers.
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const BRIDGE_MATS = new Map();
function mat(color, rough = .6, metal = 0) {
  const k = `${color}:${rough}:${metal}`;
  if (!BRIDGE_MATS.has(k)) BRIDGE_MATS.set(k, new THREE.MeshStandardMaterial({color, roughness: rough, metalness: metal, side: THREE.DoubleSide}));
  return BRIDGE_MATS.get(k);
}
// Deck surfaces reuse the street materials, drawn from both sides (seen from the gorge below).
function double(m) { if (!m.userData.doubleSided) { m.userData.doubleSided = m.clone(); m.userData.doubleSided.side = THREE.DoubleSide; } return m.userData.doubleSided; }
// Interstate 490 over the Genesee hangs from its arches (tools/photoreal/sites/dsbridge.py): no piers in the river there.
const underArches = (x, y) => { const dx = x + 1140.27, dy = y + 170.27, u = dx * .99521 - dy * .09774, v = dx * .09774 + dy * .99521; return u > -6 && u < 148 && Math.abs(v) < 26; };
// Broad Street stands on the seven stone arches of the canal aqueduct (tools/photoreal/sites/aqueductbridge.py), not on concrete piers.
const onAqueduct = (x, y) => x > -1182 && x < -1026 && y > 196 && y < 233;
class Members { // instanced boxes between two points
  constructor() { this.list = []; }
  add(a, b, w, h = w, along = null) { this.list.push([a, b, w, h, along]); } // w across, h upright; for a pier: w along the bridge (direction `along`), h across it
  mesh(material) {
    if (!this.list.length) return null;
    const m = new THREE.InstancedMesh(unitBox, material, this.list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3();
    const X = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Matrix4();
    this.list.forEach(([a, b, w, h, along], i) => {
      A.set(...a); B.set(...b); D.subVectors(B, A); const L = D.length() || .01;
      D.multiplyScalar(1 / L); if (along) { X.set(along[0], 0, -along[1]).normalize(); D.copy(up); q.setFromRotationMatrix(N.makeBasis(X, D, Z.crossVectors(X, D))); } else if (Math.abs(D.y) < .96 && w !== h) { X.crossVectors(up, D).normalize(); q.setFromRotationMatrix(N.makeBasis(X, D, Z.crossVectors(X, D))); } else q.setFromUnitVectors(up, D); S.set(w, L, h);
      M.compose(A.clone().add(B).multiplyScalar(.5), q, S); m.setMatrixAt(i, M);
    });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere();
    return m;
  }
}

const ROAD_JOINT = new THREE.MeshStandardMaterial({color:0x393937,roughness:.88,metalness:.06,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const JOINT_EDGE = new THREE.MeshStandardMaterial({color:0x8b877b,roughness:.88,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
const GIRDER = skyFill(new THREE.MeshStandardMaterial({color: 0x6a7068, roughness: .7, metalness: .1}), .22); // grey-green bridge paint, dulled
const YELLOW_PAINT = new THREE.MeshStandardMaterial({color: 0xd9a92f, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide});
const LINE_PAINT = new THREE.MeshStandardMaterial({color: 0xe8e6df, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide});
export function buildBridges(hydro, chunkBox, deckMaterials) {
  const group = new THREE.Group(); group.name = 'bridges';
  const [cx0, cy0, cx1, cy1] = chunkBox, owns = (x, y) => x >= cx0 && x < cx1 && y >= cy0 && y < cy1;
  for (const b of hydro?.bridges || []) {
    const look = b.look || {}, w = b.width, half = w / 2, path = b.kind === 'path', skyway=b.kind==='skyway';
    const steel = mat(look.steel || (b.kind === 'rail' ? '#5b5047' : '#8d8a83'), .55, look.steel ? .45 : 0);
    const railMat = mat(look.rail || (path ? '#2d3033' : '#a19d95'), .5, look.rail ? .5 : 0);
    const deckTop = double(look.top ? mat(look.top, .8) : skyway ? mat('#8f8d83',.76) : path ? deckMaterials.walk : b.kind === 'rail' ? mat('#4d4842', .95) : deckMaterials.road);
    const slab = mat(look.deck || '#9d988e', .85); if (!slab.userData.fill) { slab.userData.fill = true; skyFill(slab, .28); }
    // One profile per bridge: the one collision uses (registerBridges), so every chunk draws the same deck.
    const pts = densify(spans.get(b.id)?.pts || b.points, 3), top = [], sides = [], lines = [], windows=[], metal=[], roof=[], joints=[], jointEdges=[];
    const tilt = deckBank(pts, !!spans.get(b.id)?.bank); pts.forEach((p, i) => { p[4] = tilt[i]; });
    const posts = new Members(), rails = new Members(), truss = new Members(), bents = new Members();
    // A road on steel girders: a 23 cm slab on I-beams 2.4 m apart, about a metre deep (typical for the expressway bridges here; sizes are estimates).
    const girders = b.kind === 'road' && b.style === 'beam' && !look.bare && !look.steel && w > 6 && !b.points.some(p => underArches(p[0], p[1])) && !b.points.some(p => onAqueduct(p[0], p[1])), beams = new Members(), caps = new Members();
    const thick = path || skyway ? .45 : girders ? .34 : .9, wayTags = deckMaterials.tags?.(b.id.split('#')[0].split('+')[0]) || {}, oneway = ['yes', '-1'].includes(wayTags.oneway), express = /^(motorway|trunk)/.test(wayTags.highway || '');
    // Interstate 490 is one way on each deck: dashed lane lines, 3 m long every 12 m.
    const lanes = b.kind === 'road' && w > 10 && (b.name === 'Eastern Expressway' || b.points.some(p => underArches(p[0], p[1]))) ? Math.round((w - 1.6) / 3.8) : b.kind === 'road' && oneway ? Math.max(1, Math.min(6, Number(wayTags.lanes) || Math.round((w - 3.6) / 3.3))) : 0;
    const laneW = lanes ? Math.min(3.7, (w - 1.6) / lanes) : 0, edgeO = lanes && express ? Math.min(half - .4, lanes * laneW / 2 + (lanes === 1 ? .4 : 0)) : half - .46, yellow = [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay, az] = pts[i - 1], [bx, by, bz] = pts[i];
      if (!owns((ax + bx) / 2, (ay + by) / 2)) continue;
      const L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L;
      const na=bridgeNormal(pts,i-1),nb=bridgeNormal(pts,i);
      const edge=(p,n,off,dz=0)=>V(p[0]+n[0]*off,p[1]+n[1]*off,p[2]+dz+(p[4]||0)*off);
      const c = (x,y,z,sgn,dz=0)=>edge([x,y,z,0,x===ax&&y===ay?pts[i-1][4]:pts[i][4]],x===ax&&y===ay?na:nb,half*sgn,dz);
      top.push([c(ax, ay, az, 1), c(ax, ay, az, -1), c(bx, by, bz, -1), c(bx, by, bz, 1)]);
      if(skyway){
        // Real mapped building-to-building pedestrian corridor. Its exact glazing/height
        // is a representative authored enclosure rather than a street or open footbridge.
        const H=3.2, w0=half-.06;
        roof.push([edge(pts[i-1],na,half,H),edge(pts[i-1],na,-half,H),edge(pts[i],nb,-half,H),edge(pts[i],nb,half,H)]);
        for(const sign of [-1,1]){
          const A=h=>edge(pts[i-1],na,w0*sign,h), B=h=>edge(pts[i],nb,w0*sign,h);
          metal.push([A(0),B(0),B(.65),A(.65)],[A(2.85),B(2.85),B(H),A(H)]);
          windows.push([A(.65),B(.65),B(2.85),A(2.85)]);
          posts.add(A(.60),A(2.90),.11,.11);
          rails.add(A(1.72),B(1.72),.055,.055);
          if(i===pts.length-1)posts.add(B(.60),B(2.90),.11,.11);
        }
        continue; // no road paint, barriers or faux street-light fixtures inside an enclosed skyway
      }

      const merged = sgn => (b.kind === 'road' || path) && [.15, .85].every(t => { const x = ax + (bx - ax) * t + nx * (half - .3) * sgn, y = ay + (by - ay) * t + ny * (half - .3) * sgn; return insideOtherDeck(spans.get(b.id), spanIndex.around(x, y), x, y, az + (bz - az) * t); });
      if (lanes > 1 && Math.floor((pts[i - 1][3] + .01) / 3) % 4 === 0) for (let k = 1; k < lanes; k++) {
        const o = -lanes * laneW / 2 + laneW * k; lines.push([edge(pts[i-1],na,o+.06,.025),edge(pts[i-1],na,o-.06,.025),edge(pts[i],nb,o-.06,.025),edge(pts[i],nb,o+.06,.025)]);
      }
      if (b.kind === 'road' && w > 6) { // painted edge lines, 0.12 m wide, 0.4 m in from each parapet
        for (const sgn of [1, -1]) {
          if (merged(sgn)) continue;
          const lift = .025;
          (express && oneway && sgn > 0 !== (wayTags.oneway === '-1') ? yellow : lines).push([edge(pts[i-1],na,(edgeO+.075)*sgn,lift),edge(pts[i-1],na,(edgeO-.075)*sgn,lift),edge(pts[i],nb,(edgeO-.075)*sgn,lift),edge(pts[i],nb,(edgeO+.075)*sgn,lift)].map((q,j,a)=>sgn>0?q:a[[1,0,3,2][j]]));
        }
      }
      if (girders) { const n = Math.max(2, Math.round((w - 1.4) / 2.4) + 1); for (let k = 0; k < n; k++) { const o = -half + .7 + (w - 1.4) * k / (n - 1), P = dz => edge(pts[i - 1], na, o, dz), Q = dz => edge(pts[i], nb, o, dz); beams.add(P(-thick - .5), Q(-thick - .5), .05, .96); beams.add(P(-thick - .99), Q(-thick - .99), .36, .05); } }
      for (const sgn of [1, -1]) {
        sides.push([c(ax, ay, az, sgn), c(bx, by, bz, sgn), c(bx, by, bz, sgn, -thick), c(ax, ay, az, sgn, -thick)]);
        const r = half - .08;
        const pa = [ax + nx * r * sgn, az + tilt[i - 1] * r * sgn, -(ay + ny * r * sgn)], pb = [bx + nx * r * sgn, bz + tilt[i] * r * sgn, -(by + ny * r * sgn)];
        const ox = (ax + bx) / 2 + nx * (half + .9) * sgn, oy = (ay + by) / 2 + ny * (half + .9) * sgn, out = railGround ? railGround(ox, oy) : null;
        if (merged(sgn)) { /* another deck carries on here: the road is one surface */ }
        else if (out !== null && Math.abs(out - (az + bz) / 2) < .55) { /* level ground beside the deck: nothing to fall off */ }
        else if (look.bare) { /* a hand-made model brings its own railings (tools/photoreal/sites); walkers are still kept on the deck */ }
        else if (path || look.rail) {
          posts.add(pa, [pa[0], pa[1] + 1.12, pa[2]], .07);
          rails.add([pa[0], pa[1] + 1.1, pa[2]], [pb[0], pb[1] + 1.1, pb[2]], .07);
          rails.add([pa[0], pa[1] + .55, pa[2]], [pb[0], pb[1] + .55, pb[2]], .04);
          rails.add([pa[0], pa[1] + .1, pa[2]], [pb[0], pb[1] + .1, pb[2]], .05);
        } else rails.add([pa[0], pa[1] + .45, pa[2]], [pb[0], pb[1] + .45, pb[2]], .3, .9); // concrete parapet
      }
      if (b.style === 'truss_trestle') { // deck truss under the slab: Pratt panels 6 m long, 3.6 m deep
        const depth = 3.6;
        for (const sgn of [1, -1]) {
          const r = half - .4, A = [ax + nx * r * sgn, ay + ny * r * sgn], B = [bx + nx * r * sgn, by + ny * r * sgn];
          truss.add(V(A[0], A[1], az - thick - .2), V(B[0], B[1], bz - thick - .2), .35);
          truss.add(V(A[0], A[1], az - thick - depth), V(B[0], B[1], bz - thick - depth), .35);
          if (Math.round(pts[i - 1][3] / 3) % 2 === 0) {
            truss.add(V(A[0], A[1], az - thick - .2), V(A[0], A[1], az - thick - depth), .22);
            truss.add(V(A[0], A[1], az - thick - .2), V(B[0], B[1], bz - thick - depth), .18);
          } else truss.add(V(A[0], A[1], az - thick - depth), V(B[0], B[1], bz - thick - .2), .18);
        }
        const mid = [(ax + bx) / 2, (ay + by) / 2];
        truss.add(V(mid[0] + nx * (half - .4), mid[1] + ny * (half - .4), (az + bz) / 2 - thick - depth), V(mid[0] - nx * (half - .4), mid[1] - ny * (half - .4), (az + bz) / 2 - thick - depth), .2);
      }
      if (look.lamps && Math.floor(pts[i - 1][3] / look.lamps) !== Math.floor(pts[i][3] / look.lamps)) {
        for (const sgn of [1, -1]) {
          const px = ax + nx * (half - .1) * sgn, py = ay + ny * (half - .1) * sgn;
          posts.add(V(px, py, az), V(px, py, az + 4.2), .12);
          rails.add(V(px, py, az + 4.2), V(px - nx * .5 * sgn, py - ny * .5 * sgn, az + 4.35), .12);
        }
      }
    }
    // Visual representation of transverse deck end joints only. Uses the
    // exact same bridge profile already drawn; does not cut the travel surface.
    // No marker/joint on walking skyways, rail, or hand-modelled bare spans.
    if(b.kind==='road'&&w>6&&!look.bare){
      const atDistance=s=>{let i=1;while(i<pts.length-1&&pts[i][3]<s)i++;const a=pts[i-1],q=pts[i],f=Math.max(0,Math.min(1,(s-a[3])/(q[3]-a[3]||1))),n0=bridgeNormal(pts,i-1),n1=bridgeNormal(pts,i);
        return {x:a[0]+(q[0]-a[0])*f,y:a[1]+(q[1]-a[1])*f,z:a[2]+(q[2]-a[2])*f,n:[n0[0]+(n1[0]-n0[0])*f,n0[1]+(n1[1]-n0[1])*f]};};
      const band=(s,width,target)=>{const a=atDistance(s-width/2),q=atDistance(s+width/2),J=(p,sign)=>V(p.x+p.n[0]*(half-.54)*sign,p.y+p.n[1]*(half-.54)*sign,p.z+.017);target.push([J(a,1),J(a,-1),J(q,-1),J(q,1)]);};
      for(const s of bridgeVisualJoints(pts)){const p=atDistance(s);if(!owns(p.x,p.y))continue;band(s,.13,joints);band(s-.085,.024,jointEdges);band(s+.085,.024,jointEdges);}
    }
    // Piers / trestle bents owned by the chunk that contains them.
    for (const [px, py, ground, s] of b.piers || []) {
      if (!owns(px, py) || underArches(px, py) || onAqueduct(px, py)) continue;
      const at = pts.reduce((best, p) => Math.abs(p[3] - s) < Math.abs(best[3] - s) ? p : best, pts[0]);
      const i = Math.max(1, pts.indexOf(at)), [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay) || 1;
      const tx = (bx - ax) / L, ty = (by - ay) / L, nx = -ty, ny = tx, deck = at[2] - thick - (b.style === 'truss_trestle' ? 3.6 : girders ? 1.02 : 0) - Math.abs(at[4] || 0) * half;
      if (b.style === 'truss_trestle' || b.style === 'trestle') {
        const spread = (deck - ground) / 7, legs = [];
        for (const sn of [1, -1]) for (const st of [1, -1]) {
          const topP = [px + nx * (half - .4) * sn + tx * 1.5 * st, py + ny * (half - .4) * sn + ty * 1.5 * st];
          const foot = [topP[0] + nx * spread * sn + tx * spread * .4 * st, topP[1] + ny * spread * sn + ty * spread * .4 * st];
          bents.add(V(...foot, ground - 1), V(...topP, deck), .45); legs.push([topP, foot]);
        }
        for (let z = deck; z > ground + 2; z -= 6) { // horizontal struts and X bracing per 6 m storey
          const f = (deck - z) / (deck - ground), f2 = Math.min(1, (deck - z + 6) / (deck - ground));
          const lerp = (leg, t) => [leg[0][0] + (leg[1][0] - leg[0][0]) * t, leg[0][1] + (leg[1][1] - leg[0][1]) * t];
          for (const [a, c] of [[0, 2], [1, 3], [0, 1], [2, 3]]) {
            bents.add(V(...lerp(legs[a], f), z), V(...lerp(legs[c], f), z), .2);
            bents.add(V(...lerp(legs[a], f), z), V(...lerp(legs[c], f2), Math.max(ground, z - 6)), .12);
          }
        }
      } else { bents.add(V(px, py, ground - 1), V(px, py, deck), girders ? 1.15 : Math.min(2.2, w * .25), Math.min(3, w * .6), [tx, ty]); if (girders) caps.add(V(px - nx * (half - .55), py - ny * (half - .55), deck - .5), V(px + nx * (half - .55), py + ny * (half - .55), deck - .5), 1.25, 1.0); } // hammerhead pier: one stem, a cap under every girder
    }
    const quads = (list, material, flip) => {
      if (!list.length) return;
      const p = [], uv = [];
      for (const [a, b, c, d] of list) { for (const q of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) { p.push(...q); uv.push(q[0] / 4, -q[2] / 4); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; group.add(m);
      return m;
    };
    quads(lines, LINE_PAINT, false); quads(yellow, YELLOW_PAINT, false);
    for(const [list,material] of [[joints,ROAD_JOINT],[jointEdges,JOINT_EDGE]]){const m=quads(list,material,false);if(m)m.castShadow=false;}
    if(skyway){
      const panel=mat(look.variant==='sibley'?'#b7aea0':'#b8c1c3',.56,.25);
      const glazing=mat('#536e79',.26,.32);
      quads(windows,glazing,false);quads(metal,panel,false);quads(roof,panel,false);
    }
    quads(top, deckTop, false); quads(top.map(([a, b, c, d]) => [a, b, c, d].map(q => [q[0], q[1] - thick, q[2]])), slab, true);
    const sm = quads(sides, slab, false); if (sm) sm.material = slab;
    for (const [mem, m] of [[posts, skyway ? mat('#6d7476',.42,.4) : railMat], [rails, skyway||path||look.rail ? railMat : slab], [truss, steel], [bents, b.style === 'beam' ? slab : steel], [beams, GIRDER], [caps, slab]]) { const x = mem.mesh(m); if (x) group.add(x); }
  }
  return group.children.length ? group : null;
}

// ---------------------------------------------------------------------------
// Queries over loaded chunks (registered by play3d as chunks build / dispose).
const hydros = new Map(); // chunk id -> decoded hydro
export function register(id, hydro) { if (hydro) hydros.set(id, hydro); }
export function unregister(id) { hydros.delete(id); }

export function waterAt(x, y) {
  for (const h of hydros.values()) {
    if (!h.wet) continue;
    const fx = (x - h.x0) / h.grid, fy = (y - h.y0) / h.grid;
    if (fx < 0 || fy < 0 || fx > h.n - 1 || fy > h.n - 1) continue;
    const i = Math.min(h.n - 2, Math.floor(fx)), j = Math.min(h.n - 2, Math.floor(fy)), u = fx - i, v = fy - j, n = h.n;
    let L = 0, U = 0, Vv = 0, Fo = 0, S = 0, W = 0;
    for (const [k, wt] of [[j * n + i, (1 - u) * (1 - v)], [j * n + i + 1, u * (1 - v)], [(j + 1) * n + i, (1 - u) * v], [(j + 1) * n + i + 1, u * v]]) {
      if (h.level[k] !== h.level[k] || wt <= 0) continue;
      L += h.level[k] * wt; U += h.u[k] * wt; Vv += h.v[k] * wt; Fo += h.foam[k] * wt; S += h.steep[k] * wt; W += wt;
    }
    if (W < .35) return null;
    return {level: L / W, u: U / W, v: Vv / W, foam: Fo / W, steep: S / W};
  }
  return null;
}

// Bridge deck height near (x, y) (within the deck plus a margin) or null; used to drop LiDAR
// "trees" that are really the porous steel of a bridge.
export function nearDeck(x, y, margin = 2) {
  let top = null;
  for (const sp of spanIndex.around(x,y,margin)) { const s = onSpan(sp, x, y); if (s && s.d <= sp.half + margin && (top === null || s.z > top)) top = s.z; }
  return top;
}
// Highest bridge deck under (x, y) reachable from height z (walking onto it, not from far below).
const spans = new Map(),spanIndex=new BridgeSpatialIndex(); // stable physical bridge profiles + local query index
// Expressway decks without a cross street name, a hand-made model or an arch: those are the ramps and flyovers that tilt in a curve.
const banked = b => b.kind === 'road' && b.style === 'beam' && !b.look?.bare && (!b.name || /Expressway|Inner Loop|Outer Loop|Parkway/.test(b.name)) && !b.points.some(p => underArches(p[0], p[1]) || onAqueduct(p[0], p[1]));
export function registerBridges(hydro) {
 const added=[];
 for(const b of hydro?.bridges||[])if(!spans.has(b.id)){
  const level=b.kind==='road'?levelDeck(b.points):b.points;
  const sp={half:b.width/2,pts:level,level,kind:b.kind,ids:b.id.split('+'),rail:b.kind==='path'||!!b.look?.rail,bank:banked(b)};
  spans.set(b.id,sp);spanIndex.add(sp);added.push(sp);
 }
 for(const sp of added)if(sp.kind==='road')for(const end of [0,1]){ // decks that meet in mid-air share one height
  const q=sp.level[end?sp.level.length-1:0],group=[];
  for(const o of spanIndex.around(q[0],q[1],1))if(o.kind==='road')for(const e of [0,1]){const p=o.level[e?o.level.length-1:0];if(Math.hypot(p[0]-q[0],p[1]-q[1])<.6)group.push({sp:o,end:e});}
  if(group.length>1)joinDecks(group);
 }
}
const onSpan=spanProjection;
export function deckAt(x,y,z){return reachableDeck(spanIndex.around(x,y),x,y,z,['road','path']);}
export function roadDeckAt(x,y,z,sourceId=null){return reachableDeck(spanIndex.around(x,y),x,y,z,['road'],sourceId);}
// Railings: a walker on a deck cannot step off its sides (a jump of ~1 m can clear them).
let railGround = null; // the street or lawn height at a point, null over water (set by the game)
export function setRailGround(f) { railGround = f; }
export function railBlocks(x, y, nx, ny, z) { return railStops(spanIndex.around(x, y), x, y, nx, ny, z, railGround); }

// ---------------------------------------------------------------------------
// Spray at the foot of falls and splashes, as soft additive points.
const SPRAY_MAX = 1400;
function sprayTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
export class Hydro {
  constructor(scene) {
    uniforms.uRipples.value = rippleNormals(); uniforms.uFoamTex.value = foamNoise();
    this.p = new Float32Array(SPRAY_MAX * 3); this.vel = new Float32Array(SPRAY_MAX * 3); this.life = new Float32Array(SPRAY_MAX).fill(1); this.size = new Float32Array(SPRAY_MAX);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: {uTex: {value: sprayTexture()}, uScale: {value: 600}}, transparent: true, depthWrite: false,
      vertexShader: `attribute float aLife; attribute float aSize; varying float vA; uniform float uScale;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
          vA = aLife < 1. ? (1. - aLife) * smoothstep(0., .15, aLife) : 0.; gl_PointSize = aSize * (1. + aLife * 2.) * uScale / -mv.z; }`,
      fragmentShader: `uniform sampler2D uTex; varying float vA; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vec3(.95,.96,.95), t.a * vA * .42); if(gl_FragColor.a < .01) discard; }`}));
    this.points.frustumCulled = false; this.points.renderOrder = 3; scene.add(this.points);
    this.next = 0; this.audio = null;
  }
  emit(x, y, z, vx, vy, vz, size) {
    const k = this.next = (this.next + 1) % SPRAY_MAX;
    this.p.set([x, z, -y], k * 3); this.vel.set([vx, vz, -vy], k * 3); this.life[k] = 0; this.size[k] = size;
  }
  splash(x, y, z, strength = 1) {
    for (let i = 0; i < 40 * strength; i++) { const a = Math.random() * 6.28, r = Math.random() * 2; this.emit(x, y, z, Math.cos(a) * r, Math.sin(a) * r, 2 + Math.random() * 3 * strength, .5 + Math.random() * .6); }
    this.sound(.5 * strength);
  }
  nearestFall(x, y) {
    let best = null;
    for (const h of hydros.values()) for (const f of h.falls) { const d = Math.hypot(f.x - x, f.y - y) / Math.max(1, (f.top - f.bottom) / 6); if (!best || d < best.d) best = {d, f}; }
    return best;
  }
  tick(dt, me, camera) {
    uniforms.uTime.value += dt;
    // Spray from plunge points near the player (falls further than ~500 m are not simulated).
    const plunges = [];
    for (const h of hydros.values()) for (const p of h.plunges) if (Math.hypot(p[0] - me.x, p[1] - me.y) < 500) plunges.push(p);
    if (plunges.length) for (let i = 0; i < Math.min(60, 900 * dt); i++) {
      const [x, y, z] = plunges[Math.random() * plunges.length | 0], a = Math.random() * 6.28, r = 1 + Math.random() * 3, mist = Math.random() < .45;
      // Droplets thrown up and out; mist billows (large, slow) rising to ~15 m like the photos.
      this.emit(x + Math.cos(a) * 1.5, y + Math.sin(a) * 1.5, z + .3, Math.cos(a) * r, Math.sin(a) * r, mist ? 2 + Math.random() * 3 : 3 + Math.random() * 6, mist ? 5 + Math.random() * 6 : 1 + Math.random() * 1.2);
    }
    for (let k = 0; k < SPRAY_MAX; k++) {
      if (this.life[k] >= 1) continue;
      this.life[k] = Math.min(1, this.life[k] + dt / (this.size[k] > 1.5 ? 3.2 : 1.1));
      this.vel[k * 3 + 1] -= (this.size[k] > 1.5 ? 1.2 : 9.8) * dt; // mist hangs, droplets fall
      this.vel[k * 3] *= 1 - dt * .6; this.vel[k * 3 + 2] *= 1 - dt * .6;
      for (let c = 0; c < 3; c++) this.p[k * 3 + c] += this.vel[k * 3 + c] * dt;
    }
    const g = this.points.geometry; g.attributes.position.needsUpdate = g.attributes.aLife.needsUpdate = g.attributes.aSize.needsUpdate = true;
    if(this.audio){
      const f=this.nearestFall(me.x,me.y),w=waterAt(me.x,me.y)||waterAt(camera.position.x,-camera.position.z);
      const fall=f?1/(1+(f.d/60)**2):0;
      waterAudio(fall,w?.8:0);
    }
  }
  sound(burst=0){if(this.audio)soundCue('water-entry',{gain:Math.min(1,burst),cooldown:.3});}
  quietAudio(){if(this.audio)waterAudio(0,0);}
  enableAudio(){this.audio=true;}

}

// Swimming: buoyancy toward a floating height, drag, river current, and no support on falling water.
export const SWIM = {float: 1.25, enter: 1.05, leave: .75, speed: 1.3, sprint: 2.3};
export function swimStep(me, water, dt, wantUp) {
  const depth = water.level - me.z;
  if (water.steep > .5) { // falling water: carried down the curtain
    me.vz -= 9.81 * dt; me.vz = Math.max(me.vz, -18);
    return {dx: water.u * dt, dy: water.v * dt};
  }
  const target = water.level - SWIM.float + Math.sin(performance.now() / 600) * .05;
  me.vz += ((target - me.z) * 7 - me.vz * 3.2 - (depth < SWIM.float ? 9.81 * .4 : 0)) * dt;
  if (wantUp) me.vz = Math.max(me.vz, 1.4);
  return {dx: water.u * dt, dy: water.v * dt};
}
