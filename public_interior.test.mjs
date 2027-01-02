import test from 'node:test';
import assert from 'node:assert/strict';
import {worldRiverside,localRiverside,cutRiversidePane,riversideBlocked} from './public_interior.mjs';
test('public door width, clear aisle, physical walls and fixtures',()=>{
 for(const v of [122,121,119.34,118,115,112,110,100,80]) assert.equal(riversideBlocked(27.4,v),false);
 for(const p of [[27.4,123],[29,120],[8.99,98],[12.1,83],[39,82],[27,76]])assert.equal(riversideBlocked(...p),true);
 const v=[27.4,119.34];const w=localRiverside(...worldRiverside(...v));assert.ok(w.every((x,i)=>Math.abs(x-v[i])<1e-10));
});
test('cut only exact lower source-matched glass; retain upper glass',()=>{
 const p=Float32Array.from([26.48,.1,-119.34,28.34,.1,-119.34,28.34,3.35,-119.34,26.48,3.35,-119.34,26.48,3.35,-119.34,28.34,3.35,-119.34,28.34,6.6,-119.34,26.48,6.6,-119.34]);
 const upper=Array.from(p.slice(12));assert.equal(cutRiversidePane(p),1);assert.deepEqual(Array.from(p.slice(12)),upper);assert.equal(cutRiversidePane(p),0);
});
