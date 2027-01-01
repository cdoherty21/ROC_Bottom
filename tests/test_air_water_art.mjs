import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {TYPES} from '../flight_core.mjs';
import {engines} from '../aircraft_core.mjs';
import {AIR_ART,aircraftDetail,pylonArt} from '../aircraft_art.mjs';
import {buildRunabout,RUNABOUT_STATIONS} from '../watercraft_art.mjs';
assert.deepEqual(Object.keys(AIR_ART).sort(),Object.keys(TYPES).sort());
const family=new Set(Object.values(AIR_ART).map(a=>a.family));assert.equal(family.size,11);
for(const [id,t] of Object.entries(TYPES)){
 for(const low of [true,false]){
  const meshes=aircraftDetail(id,low),count=Object.values(meshes).reduce((s,m)=>s+m.i.length/3,0);
  assert(count>200&&count<15000,[id,low,count]);
  for(const [k,m] of Object.entries(meshes)){assert(m.p.every(Number.isFinite),id+k);assert.equal(m.p.length/3,m.uv.length/2);assert(m.i.every(i=>Number.isInteger(i)&&i>=0&&i<m.p.length/3),id+k);}
  for(const engine of engines(id)){const mesh=pylonArt(engine,low);assert(mesh.p.every(Number.isFinite));assert(mesh.i.length>60&&mesh.i.length<2000);}
 }
}
const boat=buildRunabout(),bound=new THREE.Box3().setFromObject(boat);
assert(boat.userData.visualOnly);assert(boat.children.length<=12&&boat.userData.triangles<10000&&boat.userData.triangles>3000);
assert(bound.max.x<=1.1&&bound.min.x>=-1.1&&bound.min.z>=-2.6&&bound.max.z<=2.6&&bound.min.y>-.4&&bound.max.y<1.3,bound);
assert(RUNABOUT_STATIONS.length>9);console.log('All 11 individual airframe art profiles finite; runabout bounds inside fixed capsule and art budget:',boat.userData.triangles,boat.children.length,bound);
