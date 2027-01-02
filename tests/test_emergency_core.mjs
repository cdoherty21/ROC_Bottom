import assert from 'node:assert/strict';
import {EmergencyCalls,sprayContacts} from '../emergency_core.mjs';
const c=new EmergencyCalls(),at={x:5,y:3};
assert(!c.call('911',at));assert(c.call('fire',at));assert(!c.call('police-assist',at));assert.equal(c.status().state,'call queued');
const unit={id:'fictional-unit',serviceDwell:0};assert(c.start(unit,{x:10,y:12}));assert.equal(c.active.state,'responding');
for(let i=0;i<50;i++)c.tick(.2,[unit],at,false);assert.equal(c.active.remaining,9);
unit.serviceDwell=11;for(let i=0;i<46;i++)c.tick(.2,[unit],at,false);assert.equal(c.active,null);assert(!c.call('police-assist',at));
for(let i=0;i<105;i++)c.tick(.2,[],at,false);assert(c.call('police-assist',at));
const p={x:6,y:0,state:'walk',persona:'commuter'},child={...p,persona:'student'},behind={...p,x:-6},occluded={...p,y:1};
assert.deepEqual(sprayContacts({x:0,y:0,heading:0},[p,child,behind,occluded],(x,y)=>y===1),[p]);
console.log('fictional emergency state and bounded spray overlap ok');
import {roadGraph,Traffic} from '../gameplay.js';
const g=roadGraph([{id:'fictional-fixture',points:[[0,0],[400,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}}]),e=g.edges[0];
for(const role of ['fire','police-assist']){
 const traffic=new Traffic(g,{maxCars:2,maxPeds:2,regional:true,seed:19}),calls=new EmergencyCalls(),start={x:55,y:8};
 assert(calls.call(role,start));
 const ctx={player:start,density:{cars:1,peds:1},hour:12,day:1,hidden:()=>true,obstacles:[],blocked:()=>false,sidewalk:(x,y)=>Math.abs(y)>e.half+.6,carMotionAllowed:()=>true,carPathAllowed:()=>true,carSpawnAllowed:()=>true};
 let arrival=false,dwell=false,complete=false,crew=false,peak=0;
 for(let i=0;i<1800;i++){calls.tick(.05,traffic.cars,start,false);traffic.update(.05,{...ctx,emergencyRequest:calls.pending,onEmergencySpawn:(unit,where)=>calls.start(unit,where)});arrival||=!!calls.active;dwell||=calls.active?.state==='on scene';peak=Math.max(peak,traffic.cars.length);crew||=traffic.peds.some(p=>p.serviceRole===role&&p.state==='service');if(arrival&&dwell&&!calls.active){complete=true;break;}}
 assert(arrival&&dwell&&complete&&crew&&peak<=3,JSON.stringify({role,arrival,dwell,complete,crew,peak}));console.log('Fictional traffic response completed:',role,peak);
}
