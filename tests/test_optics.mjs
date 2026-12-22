import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,LightProbe} from '../vendor/three.module.min.js';
import {verticalFov,DAYLIGHT,meter,illuminate} from '../optics.mjs';

test('street lens on 36 mm gate stays within the supported focal range',()=>{
  const aspect=16/9;
  for(const mm of [10,35,38,50,90]){
    const f=verticalFov(mm,aspect);
    assert.ok(Math.abs(18/(aspect*Math.tan(f*Math.PI/360))-Math.min(50,Math.max(35,mm)))<1e-6);
  }
});

test('daylight ratios survive exposure and dark presets stay finite',()=>{
  const noon=meter('sun',.8,1,1);
  assert.equal(noon.sunLux,100000);
  assert.equal(meter('gloom',.8,1,1).skyLux,10000);
  assert.ok(Math.abs(noon.direct/noon.sky-100000/21500)<1e-6);
  for(const key of Object.keys(DAYLIGHT))for(const k of [0,.000008,.028,1])
    assert.ok(Object.values(meter(key,.6,k,k)).every(Number.isFinite));
});

test('actual Three SH vectors receive finite sky and reflected irradiance',()=>{
  const api={sun:{color:new Color(1,1,1)},probe:new LightProbe(),sunDir:{y:.8},scene:{},renderer:{},air:{}};
  for(const environment of [null,{}]){
    api.scene.environment=environment;
    illuminate(api,'sun',1,1,new Color(1,1,1),1);
    const [c0,c1]=api.probe.sh.coefficients;
    for(const v of [c0,c1])assert.ok(v.toArray().every(Number.isFinite));
    const upper=c0.x*.886227+c1.x*1.023328;
    assert.ok(Math.abs(upper-api.probe.userData.meter.sky*(environment?.68:1))<1e-6);
    assert.ok(c0.x*.886227-c1.x*1.023328>0);
  }
});
