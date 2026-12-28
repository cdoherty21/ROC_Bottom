import assert from 'node:assert/strict';
import {entrance, canWalk} from '../interiors.js';

const suite={center:[5,5],front:[5,1],width:10,depth:8,
  parts:[['floor',0,0,10,8],['desk',1,4,2,5],['wall',0,3,4,3.12]]};
const b={rings:[[[0,0],[10,0],[10,10],[0,10]]]};
const inside=(x,y)=>x>0&&x<10&&y>0&&y<10;
const door=entrance(suite,b,inside,()=>true);
assert.deepEqual([door.px,door.py,door.ny],[5,0,-1]);
assert.equal(entrance(suite,b,inside,()=>false),null);
assert.equal(entrance(suite,{...b,parked:true},inside,()=>true),null);
assert.equal(canWalk(suite,5,3),true);
assert.equal(canWalk(suite,4.2,3),false);
assert.equal(canWalk(suite,2.2,4.5),false);
assert.equal(canWalk(suite,5,.1),false);

// A blocked lobby can use the opposite facade or a clear side entrance.
const rear=entrance(suite,b,inside,(x,y)=>y>10);
assert.deepEqual([rear.px,rear.py],[5,10]);
const side=entrance(suite,b,inside,(x,y)=>x>10 && y===5);
assert.deepEqual([side.px,side.py],[10,5]);
assert.equal(entrance(suite,b,inside,()=>true).py,0);
assert.equal(entrance(suite,{rings:[...b.rings,...b.rings]},inside,()=>true),null);

// Use the actual scene builder to test the clear central route and collision layout.
import * as T from '../vendor/three.module.min.js';
import {mercantileDoor,furnishSibley} from '../sibley.js';
const portal=mercantileDoor();
assert.ok(Math.abs(portal.px+816.25)<.02 && Math.abs(portal.py-509.96)<.02);
assert.ok(portal.ny<-.95);
const ctx=new Proxy({}, {get:()=>()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const hall=new T.Scene();
const update=furnishSibley(T,hall,portal.s);
update();
delete globalThis.document;
for(let y=1;y<39;y+=.1) assert.ok(canWalk(portal.s,16,y));
for(const [x,y] of [[4,7],[12.9,5],[10.3,19],[5,32],[28,19]])
  assert.equal(canWalk(portal.s,x,y),false);
assert.ok(hall.children.some(m=>m.isInstancedMesh));
