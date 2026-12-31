import test from 'node:test';
import assert from 'node:assert/strict';
import {GREG_DEPOT,contains,depotCleared,gregDoorNear} from '../greg_depot.mjs';
import {STORY_INTERIORS,interiorCanStand,moveInterior,safeInteriorSave} from '../story_interior_core.mjs';
test('Greg’s yard stays south of Whitney and north of the rail corridor',()=>{
 const p=GREG_DEPOT;
 for(const [x,y] of [...p.rigs,...p.bins,...p.attachments,p.entrance])assert.ok(contains(p.bounds,x,y));
 assert.ok(!depotCleared(...p.road));assert.ok(gregDoorNear(...p.entrance));assert.ok(!gregDoorNear(...p.road));
});
test('Workshop has walkable foyer, colliding wall and supported saved positions',()=>{
 const r=STORY_INTERIORS.greg,p=r.entry;assert.ok(interiorCanStand(r,p.x,p.z,p.y));
 const moved=moveInterior(r,p,0,10);assert.ok(moved.z>10);
 assert.ok(moveInterior(r,p,0,-4).contacts>0);
 assert.ok(safeInteriorSave({id:'greg',v:1,...moved,yaw:0},r));
});

test('Dressed service bays leave a free six-metre central passage and accessible workstations',()=>{
 const r=STORY_INTERIORS.greg;
 for(let z=1.4;z<=25.8;z+=.15)for(const x of [15.5,18,20.5])assert.ok(interiorCanStand(r,x,z,0),[x,z]);
 for(const [x,z] of [[7,10.8],[28,10.8],[12,11],[24,11],[8,21],[29,21],[18,20]])assert.ok(interiorCanStand(r,x,z,0),[x,z]);
});
