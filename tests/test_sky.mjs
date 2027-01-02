// Low and Auto have a bounded, weather-driven cloud field with four/six
// texture lookups and no raymarch loops. The separate one-shot WebGL harness
// compiles and captures the actual game renderer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const code=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
const sky=code.slice(code.indexOf('// Sky dome:'),code.indexOf('sky.renderOrder'));
const source=sky.match(/fragmentShader: `([\s\S]*?)`/)[1];
test('Low receives clouds; only extra octaves are quality gated',()=>{
  assert.ok(sky.includes('detail: {value: LOW ? 0 : 1}'));
  assert.match(source,/if\(d\.y>-.025\)/);
  assert.ok(!/detail\s*>\s*\.5\s*&&/.test(source),'the whole cloud field cannot be gated to Auto');
  assert.equal((source.match(/if\(detail>\.5\)/g)||[]).length,4);
  assert.match(source,/nSlope\(q\)/);
  assert.ok(!/\bfor\s*\(|\bwhile\s*\(/.test(source),'fixed cost, no ray marches');
  assert.match(source,/texture2D\(cloudField,q\/16\.\)/);
  assert.match(source,/if\(cloudReady>\.5\)/);
  assert.match(code,/cloudFieldFallback/);
  assert.match(code,/uniforms.cloudReady.value=1/);
  const manifest=JSON.parse(fs.readFileSync(new URL('../cloud/game_files.json',import.meta.url),'utf8'));
  assert.equal(manifest['/vendor/sky-cloudfield.png'],'vendor/sky-cloudfield.png');
  const png=fs.readFileSync(new URL('../vendor/sky-cloudfield.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),512);assert.ok(png.length<600000);
});
test('preserve actual sun, stars, weather and fog-uniform inputs',()=>{
  for(const u of ['top','bottom','sunDir','sunCol','cover','cloudDark','night','time'])assert.ok(source.includes(u),u);
  assert.match(source,/threshold=mix\(.725,.235,cover\)/);
  assert.match(source,/cloud=mix\(bottom,cloud,lightAir\)/);
  assert.match(source,/cloud=mix\(cloud,nightCloud,nightBlend\)/);
  assert.match(source,/#include <tonemapping_fragment>/);
  assert.match(source,/#include <colorspace_fragment>/);
});
test('horizon and dark sky are weather-matched, no solar disc at night',()=>{
  assert.match(source,/float t=pow\(clamp\(e\*1\.38,0\.,1\.\),\.78\)/);
  assert.match(source,/daylight=1\.-smoothstep\(\.40,\.98,night\)/);
  assert.match(source,/disc=.*\*daylight\*/);
  assert.match(source,/moon=.*visibleNight/);
  assert.match(source,/vec3 secondary=nSlope\(q2\)/);
  assert.match(source,/fine=n\(q3\)/);
  assert.match(source,/nightCloud\+=vec3\(\.020,\.012,\.006\)/);
});
