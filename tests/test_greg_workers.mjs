import test from 'node:test';import assert from 'node:assert/strict';
import {gregSnowActive,gregDrivewayCandidates,gregPosition,gregAdvance} from '../greg_worker_core.mjs';
test('Winter worker jobs require snow, mapped clear drives and no restrictive access',()=>{
 const edge={road:'fictional-map-fixture',highway:'service',driveTags:{service:'driveway'},half:3,pts:[[30,0],[70,0]]};
 assert.equal(gregSnowActive({season:'summer',weather:'snow',snow:1}),false);
 assert.equal(gregSnowActive({season:'winter',weather:'sun',snow:1}),false);
 assert.equal(gregSnowActive({season:'winter',weather:'snow',snow:.5}),true);
 assert.equal(gregDrivewayCandidates({edges:[{...edge,driveTags:{service:'driveway',access:'private'}}]},{x:0,y:0},()=>true).length,0);
 assert.equal(gregDrivewayCandidates({edges:[edge]},{x:0,y:0},()=>false).length,0);
 const [j]=gregDrivewayCandidates({edges:[edge]},{x:0,y:0},()=>true),car={...gregPosition(j,0),speed:0,gregJob:{...j,s:0,phase:'forward'}};
 assert.equal(gregAdvance(car,1,()=>false),null);assert.equal(car.x,j.start[0]);
 let forward=0;for(let i=0;i<1000;i++){if(gregAdvance(car,.1,()=>true))forward++;if(car.gregJob.phase==='done')break;}
 assert.ok(forward>10);assert.equal(car.gregJob.phase,'done');assert.equal(car.x,j.start[0]);assert.equal(car.heading,j.heading);
});
