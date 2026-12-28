// Light and air: shaft strength, haze glow toward the sun, and which materials count as people.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-light-'));
const files = {'vendor/three.module.min.js': 'three', 'vendor/three_addons.js': 'addons', 'weather.js': 'weather', 'optics.mjs': 'optics', 'facade_fx.js': 'facade', 'surface.js': 'surface', 'shafts.js': 'shafts'};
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
