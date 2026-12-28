// Photographic landmark buildings: modelled facades with baked sky occlusion (tools/photoreal/gamepack.py).
// Everything that depends on the hour or the weather comes from the game: sun, sky probe, night, haze.
// Shapes are read from photographs and LiDAR; the rooms behind the glass are invented.
import * as THREE from '/vendor/three.module.min.js';
import {FX, FX_SKY} from '/facade_fx.js';
import {NIGHT} from '/weather.js';
const BASE = new URL('./photoreal/', import.meta.url).href, V = new URL(import.meta.url).search /* the web build's version */, state = new Map(); // osm id -> {key, meta, root, failed}
const shared = {}; let low = false;
const night = {get value() { return NIGHT.value; }};
async function gunzip(url) { const r = await fetch(url); if (!r.ok) throw Error(url+' '+r.status); const b = new Uint8Array(await r.arrayBuffer()); return b[0] === 31 && b[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer; }
const texLoader = new THREE.TextureLoader();
async function tex(name, srgb, repeat = true) { const t = await texLoader.loadAsync(BASE+name+V); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = low ? 2 : 8; return t; }

// surface: texture, size of one tile in metres, roughness, weathering
const SURFACE = {brick: ['brick', 4.88, 3.2, .88, 1, [1.22, 1.20, 1.16]], orange: ['brick', 4.88, 3.2, .88, 1, [1.58, 1.27, .86]], stone: ['stone', 4.8, 3.2, .85, 1, [1.2, 1.2, 1.2]], pale: ['pale', 4.8, 3.3, .72, 1, [1.3, 1.29, 1.28]], buff: ['buff', 4.88, 3.2, .88, 1, [1.62, 1.60, 1.52]], copper: ['copper', 3, 3, .7, 0], dial: ['dial', 1, 1, .5, 0], flag: ['flag', 1, 1, .8, 0],
  brown: ['pale', 4.8, 3.3, .92, .7, [.62, .40, .30]], lime: ['stone', 4.8, 3.2, .85, .45, [1.7, 1.72, 1.75]], flaked: ['flaked', 4.88, 3.25, .86, 1, [1.3, 1.28, 1.26]], osb: ['osb', 1.22, 1.22, .8, 0, [1.35, 1.35, 1.35]], rust: ['rust', 3, 3, .8, 0, [1.3, 1.3, 1.3]], rbrick: ['painted', 2.44, 1.625, .75, 1, 4.6], ...Object.fromEntries(['cbrick', 'ybrick', 'cobrick', 'crbrick'].map(k => [k, ['common', 2.44, 1.625, .88, 1, 4.6]]))};
const OLD = new Set(['tan', 'terra', 'wood', 'stucco', 'wpaint', 'trim', 'teal', 'pink']), far = () => low ? 55 : 130; // weathered paint and stone; metres beyond which small parts are left out
const ROUGH = {marble: .28, marblew: .4, cornice: .6, frame: .55, black: .5, steel: .4, bronze: .45, yellow: .4, terra: .82};
const WALL_PARS = `uniform sampler2D prMacro; uniform vec2 prTile; uniform float prWeather;\n`;
const WALL = `
#include <map_fragment>
{ vec2 m = vMapUv * prTile; float sky = texture2D(aoMap, vAoMapUv).r; vec3 a = texture2D(prMacro, m * .043).rgb, b = texture2D(prMacro, m * .0113 + .37).rgb;
  diffuseColor.rgb *= .80 + .26 * a.r + .14 * b.r;
  if (prWeather > .1) { // soot where the sky cannot reach, rain streaks, and the paler and darker patches of an old wall
    float streak = texture2D(prMacro, vec2(m.x * .16, m.y * .012)).g, soot = 1. - smoothstep(.20, .80, sky);
    diffuseColor.rgb *= mix(1., .50 + .30 * streak, soot * .8 * prWeather); diffuseColor.rgb *= 1. - .16 * smoothstep(.55, .85, streak);
    float pale = smoothstep(.60, .74, texture2D(prMacro, m * .019 + .11).r), dark = prWeather * smoothstep(.62, .78, texture2D(prMacro, m * vec2(.031, .024) + .6).r);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + .018, pale * .7) * (1. - .16 * dark); } }`;
const BOUNCE = `
#include <aomap_fragment>
{ float sunny = smoothstep(.0, .5, dot(reflectedLight.directDiffuse, vec3(.33)) / max(.02, dot(diffuseColor.rgb, vec3(.33))));
  reflectedLight.indirectDiffuse *= 1. + prBounce * (1. - prNight) * mix(1., .25, sunny) * vec3(1.0, .93, .82); }`; // sunlit pavement and the buildings opposite light the shaded side; the game's sky probe does not know about them
const SHADE = `
{ float open = texture2D(aoMap, vAoMapUv).r; reflectedLight.directDiffuse *= smoothstep(.12, .50, open); reflectedLight.directSpecular *= smoothstep(.12, .50, open); }`; // Low has no sun shadows: deep corners still go dark
function wallMaterial(kind, tint, ao) {
  const s = SURFACE[kind] || ['plain', 2.5, 2.5, ROUGH[kind] ?? .8, OLD.has(kind) ? 1 : 0], [name, w, h, roughness, weather, mul] = s, map = shared[name], c = Array.isArray(mul) ? mul : mul ? tint.map(v => v*mul) : (SURFACE[kind] ? [1, 1, 1] : tint.map(v => v*4.4));
  const m = new THREE.MeshStandardMaterial({map: map[0], normalMap: low && name === 'plain' ? null : map[1], aoMap: ao, roughness, metalness: kind === 'steel' ? .5 : kind === 'bronze' ? .35 : 0, side: kind === 'flag' ? THREE.DoubleSide : THREE.FrontSide}); m.color.setRGB(...c); m.userData.clean = true;
  if (map[1]) m.normalScale.setScalar(name === 'plain' ? .5 : 1);
  m.onBeforeCompile = p => { p.uniforms.prMacro = {value: shared.macro}; p.uniforms.prTile = {value: new THREE.Vector2(w, h)}; p.uniforms.prWeather = {value: weather}; p.fragmentShader = WALL_PARS+p.fragmentShader.replace('#include <map_fragment>', WALL); p.uniforms.prBounce = {value: 2.3}; p.uniforms.prNight = night; p.fragmentShader = 'uniform float prBounce, prNight;\n'+p.fragmentShader.replace('#include <aomap_fragment>', BOUNCE+(low ? SHADE : '')); };
  m.customProgramCacheKey = () => 'roc-photoreal-4'+low; return m;
}
const GLASS = `
#include <emissivemap_fragment>
{ vec3 Nw = normalize(prN), V = normalize(prP - cameraPosition), T = normalize(cross(vec3(0., 1., 0.), Nw)); float id = floor(prX.x + .5), kind = floor(prX.y + .5); bool shop = kind > 1.5; float lit = mod(kind, 2.);
  float h0 = prH(id), h2 = prH(id + 5.); lit = max(lit, prNight * step(h2, shop ? .85 : .42)) * prLived;
  vec2 q = prUv + id * 3.1; vec2 b = vec2(sin(q.x * 2.3 + 1.7 * sin(q.y * 1.1 + id)), sin(q.y * 2.7 + 1.5 * sin(q.x * 1.4 + id * 2.))) * .0009; vec3 n = normalize(Nw + T * (b.x + (h0 - .5) * .007) + vec3(0., b.y + (prH(id + 7.) - .5) * .007, 0.));
  vec3 R = reflect(V, n); float c = clamp(-dot(V, n), 0., 1.), F = .20 + .80 * pow(1. - c, 5.); vec3 sky = fxSky(R); float day = clamp(dot(fxSkyHorizon, vec3(.33)), 0., 1.2);
  // the room: a box behind each window, ceiling lights, a back wall, dark furniture
  vec3 W = shop ? vec3(7.2, 5.3, 9.) : vec3(5.6, 3.5, 7.), r = vec3(dot(V, T), V.y, -dot(V, Nw)), p = vec3(clamp(prUv.x, .02, W.x - .02), clamp(prUv.y, .02, W.y - .02), 0.), far = mix(vec3(0.), W, step(0., r)), t3 = (far - p) / (abs(r) + 1e-5) * sign(r + 1e-9);
  float t = min(min(t3.x, t3.y), t3.z); vec3 h = p + r * t; vec3 lamp = mix(vec3(1., .93, .82), vec3(1., .74, .46), shop ? .7 : step(.6, prH(id * 1.7))), wall = mix(vec3(.60, .58, .53), vec3(.50, .45, .38), h0), col, em = vec3(0.);
  if (t == t3.y) { if (r.y > 0.) { col = vec3(.6); vec2 g = fract(vec2(h.x / 1.85, h.z / 2.6)); em = lamp * smoothstep(.42, .44, g.x) * smoothstep(.58, .56, g.x) * smoothstep(.12, .14, g.y) * smoothstep(.88, .86, g.y) * lit * 1.4; } else col = vec3(.22, .19, .16); }
  else if (t == t3.z) { float x = fract(h.x / W.x + h0); col = mix(wall, vec3(.1, .08, .07), step(.3, x) * step(x, .47) * step(h.y, 2.2)); } else col = wall * .9;
  vec3 room = col * ((.012 + lit * .15) + day * .09 * exp(-h.z / 2.)) * mix(vec3(1.), lamp, lit * .7) + em;
  for (int i = 0; i < 2; i++) { float z = i == 0 ? 1.25 + h0 : 3.4 + h0, tt = z / max(r.z, 1e-4); if (tt > 0. && tt < t) { vec3 k = p + r * tt; float s = k.x / (shop ? .8 : 1.1) + float(i) * 3.7, cell = floor(s), top = (shop ? .9 : .72) + prH(cell + id) * (shop ? 1. : .55); if (k.y < top && fract(s) > .12 && prH(cell * 3.1 + id) > .3) { room = mix(vec3(.07), vec3(.32, .26, .2), prH(cell + 9.) * .8) * (.012 + lit * .15 + day * .1 * exp(-z / 2.)); t = tt; } } }
  float cover = prX.z / 255.; vec3 cloth = vec3(.60, .57, .50) * (day * .62 + lit * prNight * .22) * (.9 + .2 * h2); room = mix(room, cloth, cover > .01 ? smoothstep(-.004, .004, prX.w / 255. - 1. + cover) * .96 : 0.);
  totalEmissiveRadiance += room * vec3(.86, .93, .90) * (1. - F) + sky * F * mix(1., .55, smoothstep(0., .25, .25 - R.y) * .5); }`;
function glassMaterial(ao, dark) {
  const m = new THREE.MeshStandardMaterial({color: 0x050607, roughness: .06, metalness: 0, emissive: 0xffffff, envMapIntensity: 0, aoMap: ao}); m.userData.clean = true;
  m.onBeforeCompile = p => { Object.assign(p.uniforms, {fxSkyTop: {value: FX.skyTop}, fxSkyHorizon: {value: FX.skyHorizon}, fxGround: {value: FX.ground}, prNight: night, prLived: {value: dark ? 0 : 1}});
    p.vertexShader = 'attribute vec4 extra; varying vec3 prP, prN; varying vec4 prX; varying vec2 prUv;\n'+p.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nprP = (modelMatrix * vec4(position, 1.)).xyz; prN = mat3(modelMatrix) * normal; prX = extra; prUv = uv;');
    p.fragmentShader = 'varying vec3 prP, prN; varying vec4 prX; varying vec2 prUv; uniform float prNight, prLived; float prH(float n) { return fract(sin(n * 127.1) * 43758.5453); }\n'+FX_SKY+p.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vec3(0.);').replace('#include <emissivemap_fragment>', GLASS); };
  m.customProgramCacheKey = () => 'roc-photoreal-glass-2'; return m;
}
// Surfaces are fetched when the first building needs them. Ordinary, painted and flaking brick share one set of joints.
const NORMAL = {painted: 'common', flaked: 'common', dial: null, flag: null}, loads = new Map();
function surface(name) {
  if (!loads.has(name)) loads.set(name, (async () => {
    if (name === 'macro') { shared.macro = await tex('tex/macro.png', false); return; }
    const n = name in NORMAL ? NORMAL[name] : name; let nor = n ? await (n === name ? tex(`tex/${n}_n.jpg`, false) : surface(n).then(() => shared[n][1])) : null;
    if (name === 'flaked') { nor = nor.clone(); nor.repeat.set(2, 2); nor.needsUpdate = true; }
    shared[name] = [await tex(`tex/${name}_c.jpg`, true), nor]; })());
  return loads.get(name);
}
async function loadOne(entry) {
  const meta = entry.meta, dir = entry.key+'/', names = new Set(['macro', ...meta.groups.filter(g => g.mat !== 'glass').map(g => SURFACE[g.mat]?.[0] || 'plain')]), [buf, ao] = await Promise.all([gunzip(BASE+dir+'mesh.bin.gz'+V), tex(dir+'ao.png', false, false), ...[...names].map(surface)]); ao.flipY = false; ao.generateMipmaps = false; ao.minFilter = THREE.LinearFilter; ao.channel = 1; ao.needsUpdate = true;
  const n = meta.quads*4, f = new Float32Array(buf), b = new Uint8Array(buf), pos = new Float32Array(n*3), uv = new Float32Array(n*2), nor = new Int8Array(n*4), luv = new Uint16Array(n*2), ex = new Uint8Array(n*4), u16 = new Uint16Array(buf);
  for (let i = 0; i < n; i++) { const w = i*8, o = i*32; pos[i*3] = f[w]; pos[i*3+1] = f[w+1]; pos[i*3+2] = f[w+2]; uv[i*2] = f[w+3]; uv[i*2+1] = f[w+4]; for (let k = 0; k < 4; k++) { nor[i*4+k] = b[o+20+k]; ex[i*4+k] = b[o+28+k]; } luv[i*2] = u16[i*16+12]; luv[i*2+1] = u16[i*16+13]; }
  const root = new THREE.Group(), at = {normal: new THREE.BufferAttribute(nor, 4, true), uv1: new THREE.BufferAttribute(luv, 2, true), extra: new THREE.BufferAttribute(ex, 4)}, position = new THREE.BufferAttribute(pos, 3);
  const ring = meta.solids.flatMap(q => q.ring), mid = k => (Math.min(...ring.map(p => p[k]))+Math.max(...ring.map(p => p[k])))/2, centre = new THREE.Vector3(mid(0), meta.base+Math.max(...meta.solids.map(q => q.top))/2, -mid(1)), reach = Math.max(...ring.map(p => Math.hypot(p[0]-mid(0), p[1]-mid(1))));
  for (const g of meta.groups) {
    const s = SURFACE[g.mat], glass = g.mat === 'glass', tile = s ? [s[1], s[2]] : [2.5, 2.5], geo = new THREE.BufferGeometry(), a = g.start*4, c = g.count*4, own = uv.slice(a*2, (a+c)*2); if (!glass) for (let i = 0; i < own.length; i += 2) { own[i] /= tile[0]; own[i+1] /= tile[1]; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(a*3, (a+c)*3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor.slice(a*4, (a+c)*4), 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(own, 2)); geo.setAttribute('uv1', new THREE.BufferAttribute(luv.slice(a*2, (a+c)*2), 2, true)); if (glass) geo.setAttribute('extra', new THREE.BufferAttribute(ex.slice(a*4, (a+c)*4), 4));
    const ix = new (c > 65535 ? Uint32Array : Uint16Array)(g.count*6); for (let i = 0; i < g.count; i++) { const k = i*4; ix.set([k, k+1, k+2, k, k+2, k+3], i*6); } geo.setIndex(new THREE.BufferAttribute(ix, 1));
    const o = new THREE.Mesh(geo, glass ? glassMaterial(ao, meta.dark) : wallMaterial(g.mat, meta.tint[g.mat] || [.5, .5, .5], ao)); o.name = g.mat; o.castShadow = !low && !glass; o.receiveShadow = true; o.matrixAutoUpdate = false; root.add(o);
    if (g.far < g.count) { o.onBeforeRender = (r, s, cam) => geo.setDrawRange(0, 6*(cam.position.distanceTo(centre) > far()+reach ? g.far : g.count)); o.onBeforeShadow = () => geo.setDrawRange(0, 6*g.far); }
  }
  root.position.set(meta.origin[0], meta.base, -meta.origin[1]); root.rotation.y = meta.deg*Math.PI/180; root.name = 'photoreal '+meta.name; entry.root = root;
}
// Reads the small index first (so chunks know which buildings to leave out), then streams the models in.
export async function initPhotoreal(scene, {low: l = false, changed = () => {}} = {}) {
  low = l; let index; try { const r = await fetch(BASE+'index.json'+V); if (!r.ok) return; index = await r.json(); } catch { return; }
  await Promise.all(index.map(async e => { try { state.set(e.id, {key: e.key, meta: await (await fetch(BASE+e.key+'/meta.json'+V)).json(), root: null, failed: false}); for (const o of state.get(e.id).meta.also || []) state.set(o, state.get(e.id)); /* one model can replace several outlines */ } catch { /* the ordinary building stays */ } }));
  (async () => { for (const e of new Set(state.values())) { try { await loadOne(e); scene.add(e.root); } catch (err) { console.warn('Photographic building unavailable', e.key, err); e.failed = true; } changed(e); } })();
}
export const photoreal = id => { const e = state.get(id); return e && !e.failed ? e : null; };
export const photorealModels = () => [...state.entries()];
