// Exact rendered-face identity reuse and grade fallback on pinned real Rapier WASM.
import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {RapierWorld} from '../rapier_world.mjs';
await R.init();
const world=()=>new RapierWorld(R,()=>[]);
const frozen=height=>Object.freeze([
 [[0,0,height],[8,0,height],[0,8,height]],
 [[8,0,height],[8,8,height],[0,8,height]]
].map(t=>Object.freeze(t.map(v=>Object.freeze(v)))));
const loaded=(x,y)=>x>=0&&x<8&&y>=0&&y<8;
const shallow=(faces)=>faces.map(t=>t.map(v=>[...v]));
function ray(p){
 p.step();const hit=p.world.castRay(new R.Ray({x:3,y:30,z:-3},{x:0,y:-1,z:0}),60,true);
 return hit?30-hit.timeOfImpact:null;
}
const p=world(),a=frozen(1.6),b=frozen(3.25),callback=()=>a;
const ground=()=>7.5;
p.syncGround(3,3,1.6,ground,loaded,'drive',8,1,callback);
assert.equal(p.ground.size,1);assert.equal(p.groundFaceIdentity.size,1);
const first=[...p.ground.values()][0];assert.ok(Math.abs(ray(p)-1.6)<1e-5);
for(let rev=2;rev<=90;rev++){
 p.syncGround(3,3,1.6+(rev%3)*1.7,ground,loaded,'drive',8,rev,callback);
 assert.equal([...p.ground.values()][0],first);assert.ok(Math.abs(ray(p)-1.6)<1e-5);
}
assert.equal(p.groundStats.created,1);assert.equal(p.groundStats.reused,89);
// Rebuilt source chunk with different frozen geometry cannot keep old collider.
p.syncGround(3,3,3.25,ground,loaded,'drive',8,91,()=>b);
assert.notEqual([...p.ground.values()][0],first);assert.ok(Math.abs(ray(p)-3.25)<1e-5);
assert.equal(p.ground.size,1);assert.equal(p.groundFaceIdentity.size,1);
// Bridge/airport/Sibley selectors return null, triggering original sampled
// grade path. Distinct height/revision must never retain the rendered surface.
p.syncGround(3,3,7.5,ground,loaded,'drive',8,92,()=>null);
assert.equal(p.groundFaceIdentity.size,0);assert.ok(Math.abs(ray(p)-7.5)<1e-5);
p.syncGround(3,3,11.2,()=>11.2,loaded,'drive',8,93,()=>null);
assert.ok(Math.abs(ray(p)-11.2)<1e-5);
p.syncGround(3,3,3.25,ground,loaded,'drive',8,94,()=>b);
assert.equal(p.groundFaceIdentity.size,1);assert.ok(Math.abs(ray(p)-3.25)<1e-5);
// Unloaded cell removes geometry and identity even if callback supplies old data.
p.syncGround(3,3,3.25,ground,()=>false,'drive',8,95,()=>b);
assert.equal(p.ground.size,0);assert.equal(p.groundFaceIdentity.size,0);assert.equal(ray(p),null);
p.syncGround(3,3,3.25,ground,loaded,'walk',8,96,()=>b);
assert.equal(p.ground.size,1);assert.ok(Math.abs(ray(p)-3.25)<1e-5);
// Non-opted-in callers keep legacy rebuild behavior, even when faces happen
// to be equal. Compare both versions at each exact sample.
const ref=world(),candidate=world();let baselineMs=0,cachedMs=0;
for(let rev=1;rev<=100;rev++){
 const z=rev%2?1.6:4.2;
 let t=performance.now();ref.syncGround(3,3,z,ground,loaded,'drive',8,rev,()=>shallow(a));baselineMs+=performance.now()-t;
 t=performance.now();candidate.syncGround(3,3,z,ground,loaded,'drive',8,rev,()=>a);cachedMs+=performance.now()-t;
 assert.ok(Math.abs(ray(ref)-ray(candidate))<1e-5);
}
assert.equal(ref.groundStats.created,100);assert.equal(candidate.groundStats.created,1);
console.log('Exact rendered identity, raycast, changed geometry, fallback grades, unload and walk regression PASS',JSON.stringify({old:ref.groundStats,new:candidate.groundStats,baselineMs,cachedMs}));

// Source-index tokens survive clipping LRU eviction and skip all overlap in
// the same legacy revision/height band, even when face arrays are mutable.
const stable=world(),tokenA={},tokenB={};let token=tokenA,selected=a,faceCalls=0,tokenCalls=0;
const sourceFaces=(i,j,z)=>{faceCalls++;return selected?shallow(selected):null;};
sourceFaces.identity=(i,j,z)=>{tokenCalls++;return selected?token:null;};
stable.syncGround(3,3,1.6,ground,loaded,'drive',8,1,sourceFaces);
const original=[...stable.ground.values()][0];
for(let rev=2;rev<=101;rev++){
 stable.syncGround(3,3,rev%2?1.6:4.1,ground,loaded,'drive',8,rev,sourceFaces);
 assert.equal([...stable.ground.values()][0],original);assert.ok(Math.abs(ray(stable)-1.6)<1e-5);
}
assert.equal(faceCalls,1);assert.equal(tokenCalls,101);
token=tokenB;selected=b;
stable.syncGround(3,3,3.25,ground,loaded,'drive',8,102,sourceFaces);
assert.notEqual([...stable.ground.values()][0],original);assert.equal(faceCalls,2);assert.ok(Math.abs(ray(stable)-3.25)<1e-5);
selected=null;stable.syncGround(3,3,7.5,ground,loaded,'drive',8,103,sourceFaces);
assert.equal(stable.groundFaceIdentity.size,0);assert.ok(Math.abs(ray(stable)-7.5)<1e-5);
stable.syncGround(3,3,7.5,ground,()=>false,'drive',8,104,sourceFaces);assert.equal(ray(stable),null);assert.equal(stable.groundFaceIdentity.size,0);
console.log('Stable built-chunk token survives 100 revisions without clipping; rebuild/fallback/unload PASS.');
