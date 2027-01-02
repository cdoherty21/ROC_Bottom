// Light and air: shaft strength, haze glow toward the sun, and which materials count as people.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-light-'));
const files = {'vendor/three.module.min.js': 'three', 'vendor/three_addons.js': 'addons', 'weather.js': 'weather', 'weather_volume.js': 'weather_volume', 'optics.mjs': 'optics', 'facade_fx.js': 'facade', 'surface.js': 'surface', 'shafts.js': 'shafts'};
for (const [src, dst] of Object.entries(files)) {
  let s = fs.readFileSync(src, 'utf8');
  for (const [a, b] of Object.entries(files)) s = s.replace(new RegExp(`(['"])/${a.replaceAll('.', '\\.')}\\1`, 'g'), `'./${b}.mjs'`);
  fs.writeFileSync(path.join(dir, dst + '.mjs'), s);
}
const load = n => import(pathToFileURL(path.join(dir, n + '.mjs')).href);
const THREE = await load('three'), {phase, strongest, VISIBLE} = await load('shafts'), {coat, setSunlight, sunlight} = await load('surface'), {meter} = await load('optics');
test.after(() => fs.rmSync(dir, {recursive: true, force: true}));

test('scattering conserves energy: the phase function integrates to one over the sphere', () => {
  let sum = 0; const n = 4000;
  for (let i = 0; i < n; i++) sum += phase(-1 + 2 * (i + .5) / n) * 2 * Math.PI * 2 / n;
  assert.ok(Math.abs(sum - 1) < .01, String(sum));
});
test('shafts are visible toward a low sun and skipped under rain clouds and at night', () => {
  const at = (kind, up, sunK, skyK) => { const m = meter(kind, up, sunK, skyK); return strongest(m.direct, m.extinction, 110); };
  assert.ok(at('wet', .28, .34, .46) > VISIBLE * 3);
  assert.ok(at('wet', .1, .002, .028) > VISIBLE, 'the default look: dusk after rain');
  for (const kind of ['rain', 'gloom', 'snow']) for (const [up, sun, sky] of [[.8, 1, 1], [.28, .34, .46]]) assert.ok(at(kind, up, sun, sky) < VISIBLE, kind);
  assert.ok(at('sun', .75, .000001, .000008) < VISIBLE);
});
test('haze glows toward the sun only while the sun is up and not clouded over', () => {
  const white = new THREE.Color(1, 1, 1), glow = (y, o) => { setSunlight(new THREE.Vector3(.6, y, 0), white, o); return sunlight.glow.value.r; };
  assert.equal(glow(.4, {}), 1);
  assert.equal(glow(-.2, {}), 0);
  assert.ok(glow(.4, {night: 1}) < .21 && glow(.4, {cover: 1}) < .41);
});
const compiled = (userData, kind = 'solid', low = false) => {
  const m = new THREE.MeshStandardMaterial(); Object.assign(m.userData, userData); coat(m, kind, low);
  const s = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(s, null); return {...s, key: m.customProgramCacheKey()};
};
test('people get rim light and no street grime; only skin gets the soft shadow edge', () => {
  const cloth = compiled({person: 'cloth'}), skin = compiled({person: 'skin'}), wall = compiled({});
  assert.match(cloth.fragmentShader, /#define ROC_PERSON/); assert.match(cloth.fragmentShader, /vec3 rocSunLit=directLight\.color/);
  assert.doesNotMatch(cloth.fragmentShader, /float rocDirt/); assert.doesNotMatch(cloth.fragmentShader, /#define ROC_SKIN/);
  assert.match(skin.fragmentShader, /#define ROC_SKIN/); assert.match(wall.fragmentShader, /float rocDirt/);
  assert.doesNotMatch(wall.fragmentShader, /rocSunLit=/);
  assert.equal(new Set([cloth.key, skin.key, wall.key]).size, 3); // different shaders must not share a compiled program
});

test('only people take the light of the shop they stand in', () => {
  const person = compiled({person: 'cloth'}), wall = compiled({});
  assert.ok(person.uniforms.rocRoomSize && /uniform vec4 rocRoom, rocRoomSize/.test(person.fragmentShader)); assert.ok(!wall.uniforms.rocRoomSize && !/uniform vec4 rocRoom/.test(wall.fragmentShader));
});
// Exercise the real weather preset application, without needing a WebGL renderer.
const {Weather,WET_SKY_TOP,WET_SKY_HORIZON} = await load('weather');
function weatherLook(kind, time, sky = null) {
  const color = () => new THREE.Color(), value = () => ({value: color()});
  const api = { sky: {uniforms:{top:value(), bottom:value()}}, haze:color(),
    fog:{color:color()}, fx:{skyTop:color(),skyHorizon:color()}, sunDir:new THREE.Vector3(),
    sun:{color:color()}, renderer:{}, air:{value:0}, scene:{environment:null},
    probe:new THREE.LightProbe(), viewDistance:1000 };
  const w = {api,kind,time,sky,season:'fall',crownMat:{},rain:{},snow:{}};
  Weather.prototype.apply.call(w);
  assert.deepEqual(WET_SKY_TOP.value.toArray(),api.sky.uniforms.top.value.toArray());
  assert.deepEqual(WET_SKY_HORIZON.value.toArray(),api.sky.uniforms.bottom.value.toArray());
  return {m:api.probe.userData.meter, elevation:api.sunDir.y, dark:w.targetNight,
    exposure:api.renderer.toneMappingExposure, sky:api.sky.uniforms.top.value};
}
test('urban night skyglow remains below dusk, while the original daytime meter is unchanged', () => {
  for (const kind of ['sun','wet','gloom','rain','snow']) {
    const day = weatherLook(kind,'day'), dusk = weatherLook(kind,'dusk'), night = weatherLook(kind,'night');
    const originalNight = meter(kind,night.elevation,.000001,.000008);
    assert.deepEqual(day.m, meter(kind,day.elevation,1,1), kind);
    assert.equal(day.exposure,1.02);
    assert.equal(night.dark,1);
    assert.equal(night.exposure,.88); // don't brighten emissives or alter overall tone mapping
    assert.equal(night.m.sunLux, originalNight.sunLux); // no additional direct moon/sun illumination
    assert.ok(night.m.sky > originalNight.sky * 5, kind+' night legibility');
    assert.ok(night.m.sky < dusk.m.sky * .5, kind+' remains noticeably darker than dusk');
    assert.ok(night.sky.r < dusk.sky.r && night.sky.g < dusk.sky.g && night.sky.b < dusk.sky.b);
    const twilight = weatherLook(kind,'dusk',{a:'dusk',b:'night',t:.5});
    for(const k of ['skyLux','sunLux']) assert.ok(Math.abs(twilight.m[k]-(dusk.m[k]+night.m[k])*.5)<1e-9, kind+' continuous '+k);
  }
});

test('Low filters bulbs on turns without moving the light sources or clipping halos', () => {
  const src = fs.readFileSync('street_detail.js', 'utf8');
  const glow = src.slice(src.indexOf('const lanternGeo'), src.indexOf('// Storefronts and fire escapes.'));
  const tick = src.slice(src.indexOf('export function tickStreet'), src.indexOf('// Parked cars along the curb'));
  const M = {halo:new THREE.ShaderMaterial(),lantern:new THREE.MeshStandardMaterial(),sign:{}};
  const night = {value:0};
  const {lampGlow,frameLanterns,tickStreet} = new Function('THREE','materials','M','NIGHT',
    (glow+tick).replaceAll('export function','function')+'return {lampGlow,frameLanterns,tickStreet};')(THREE,()=>M,M,night);
  const lamps = [20,-20,24].map(y=>({x:0,y,ground:0,head:4}));
  const camera = new THREE.PerspectiveCamera(60,1,.1,100);
  const {group} = lampGlow(lamps,{low:true}), [halo,mesh] = group.children;
  const auto = lampGlow(lamps).group.children[1];
  tickStreet(); frameLanterns(camera);
  assert.equal(mesh.count,2);
  assert.equal(mesh.instanceMatrix.array[30],-24);
  assert.equal(auto.count,3);
  assert.equal(halo.material.visible,false);
  const version = mesh.instanceMatrix.version;
  frameLanterns(camera);
  assert.equal(mesh.instanceMatrix.version,version);
  night.value = .6; camera.rotation.y = Math.PI;
  tickStreet(); frameLanterns(camera);
  assert.equal(mesh.count,1);
  assert.equal(mesh.instanceMatrix.array[14],20);
  assert.equal(halo.material.visible,true);
  assert.equal(halo.geometry.attributes.position.count,3);
  assert.equal(group.userData.lightSources,lamps);
  mesh.dispose(); camera.rotation.y = 0;
  frameLanterns(camera);
  assert.equal(mesh.count,1,'released batch no longer updated');
});
