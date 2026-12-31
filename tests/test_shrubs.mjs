import assert from 'node:assert/strict';
import {shrubGeometry} from '../shrub_geometry.mjs';
const a=[-12.4,1.3488,0,.55,1.05,7107,62],b=[-12.4,2.2465,0,.55,1.05,8449,62];
for(const near of [false,true]){
 const s=shrubGeometry([a],near),same=shrubGeometry([a],near),other=shrubGeometry([[...a.slice(0,5),8449,62]],near);
 assert.deepEqual(s,same);assert.notDeepEqual(s.position,other.position);
 assert.equal(s.count,1);assert(s.cards>0&&s.triangles<= (near?340:64));
 assert(s.index.every(x=>x>=0&&x<s.position.length/3));assert(s.position.every(Number.isFinite));
 assert.equal(s.position.length,s.normal.length);assert.equal(s.position.length,s.color.length);
 for(let i=0;i<s.position.length;i+=3){
   assert(Math.hypot(s.position[i]-a[0],s.position[i+2]+a[1]) <= 1.04*a[3]+1e-8);
   assert(s.position[i+1] >= a[2] && s.position[i+1]<=a[2]+1.03*a[4]+1e-8);
   assert(Math.abs(Math.hypot(...s.normal.slice(i,i+3))-1)<1e-8);
 }
 assert(s.uv.every((v,i)=>i%2?(v>=.5&&v<=1):(v>=0&&v<=1)));
 assert.equal(shrubGeometry([a,b],near).triangles,s.triangles*2);
 assert.equal(shrubGeometry([null,[0,0,NaN,1,1,1,1]],near).count,0);
}
assert(shrubGeometry([a],true).cards>shrubGeometry([a],false).cards);
console.log('Authored shrub metric bounds, no camera billboarding, seeded shape variation and LOD caps PASS');
