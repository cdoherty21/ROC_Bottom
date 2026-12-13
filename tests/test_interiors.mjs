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
