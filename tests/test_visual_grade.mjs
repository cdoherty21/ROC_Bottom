import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {visualGrade,exposureMultiplier} from '../optics.mjs';
test('old saves and neutral visual controls preserve exact exposure',()=>{
  assert.deepEqual(visualGrade(),{exposureEV:0,saturation:1,cinematicDof:true});
  assert.equal(exposureMultiplier(),1);
  assert.equal(exposureMultiplier({exposureEV:.4}),2**.4);
});
test('invalid or extreme settings are safely bounded',()=>{
  assert.deepEqual(visualGrade({exposureEV:100,saturation:-20,cinematicDof:false}),
    {exposureEV:.6,saturation:.8,cinematicDof:false});
  assert.deepEqual(visualGrade({exposureEV:'bad',saturation:NaN}),
    {exposureEV:0,saturation:1,cinematicDof:true});
});
test('cinematic lens is depth bounded, scoped and skips establishing shots',()=>{
  const src=fs.readFileSync(new URL('../lens.js',import.meta.url),'utf8');
  const cinematic=src.slice(src.indexOf('export function createCinematicLens'));
  assert.match(cinematic,/HalfFloatType/);
  assert.match(cinematic,/DepthTexture/);
  assert.match(cinematic,/distanceAt\(q\)/);
  assert.match(cinematic,/low\?3\.1:5\.2/);
  assert.match(cinematic,/renderer\.setRenderTarget\(previous\)/);
  assert.match(cinematic,/#include <tonemapping_fragment>/);
  assert.match(cinematic,/#include <colorspace_fragment>/);
  const story=fs.readFileSync(new URL('../story_cinematics.js',import.meta.url),'utf8');
  assert.match(story,/style!=='establish'/);
  assert.match(story,/focusLens\.dispose\(\)/);
  assert.match(story,/finally\{renderer\.toneMappingExposure=oldExposure;\}/);
});
