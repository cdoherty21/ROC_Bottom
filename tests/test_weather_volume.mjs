import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
const source=fs.readFileSync(new URL('../weather_volume.js',import.meta.url),'utf8');
const weather=fs.readFileSync(new URL('../weather.js',import.meta.url),'utf8');
const play=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
const manifest=JSON.parse(fs.readFileSync(new URL('../cloud/game_files.json',import.meta.url),'utf8'));
test('bounded GPU precipitation and quarter sized volume',()=>{
  assert.match(source,/low:1500,auto:4000/);assert.match(source,/STEPS=8, SCALE=4, REACH=85/);
  assert.match(source,/Math.ceil\(w\/SCALE\)/);assert.match(source,/new THREE.Points/);
  assert.match(source,/geo.setAttribute\('position'/);assert.doesNotMatch(source,/position\.needsUpdate/);
  assert.match(source,/p=mod|rel=mod/);assert.match(source,/windOffset/);
});
test('volume reconstructs rays from actual depth and blends across depth-matched samples',()=>{
  assert.match(source,/reach=min\(z\*length\(ray\),range.z\)/);
  assert.match(source,/for\(int i=0;i<STEPS;i\+\+\)/);assert.match(source,/noise3\(adv/);
  assert.match(source,/smoothstep\(\.025,\.10,dz\)/);
  assert.match(source,/base.rgb\*\(1.-a.a\)\+a.rgb/);
  assert.match(source,/kind==='snow'&&wanted&&!blocked&&nearGround/);
});
test('Low retains direct renderer; Auto may shed optional volume before lowering existing effects',()=>{
  assert.match(play,/if \(LOW \|\| composer\) return/);
  assert.match(play,/snowVolume\?\.enabled&&shafts\?\.enabled\)snowVolume.enabled=false/);
  assert.match(play,/if\(slow&&snowVolume\?\.wanted&&snowVolume.enabled\)/);
  assert.match(weather,/blocked=!!a.blocked\?\.\(\)/);
  assert.equal(manifest['/weather_volume.js'],'weather_volume.js');
});
