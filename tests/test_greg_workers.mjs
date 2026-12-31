import test from 'node:test';import assert from 'node:assert/strict';
import {gregSnowActive,gregDrivewayCandidates,gregPosition,gregAdvance,gregDriveDims} from '../greg_worker_core.mjs';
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

test('The fictional depot apron uses existing service context and clear authored pavement only',()=>{
 const e={road:'osm-way-779492677',highway:'service',driveTags:{},half:3,pts:[[11326,-5278],[11326,-5328]]};
 const jobs=gregDrivewayCandidates({edges:[e]},{x:11230,y:-5330},(x,y)=>x>=11255&&x<=11318&&y>=-5343&&y<=-5335);
 assert.equal(jobs.length,2);assert.ok(jobs.every(j=>j.authored&&j.e===e&&j.len===54));
});

test('Source-drive workers use a realistically narrower pickup blade and full collision envelope',()=>{
 const edge={road:'mapped-test-drive',highway:'service',driveTags:{service:'driveway'},half:3,pts:[[30,0],[80,0]]};
 const jobs=gregDrivewayCandidates({edges:[edge]},{x:0,y:0},(x,y,h,small)=>gregDriveDims(small).width<=2.5);
 assert.ok(jobs.length&&jobs[0].compact);assert.ok(gregDriveDims(false).width>3&&gregDriveDims(true).width<=2.5);
});
