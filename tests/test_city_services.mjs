import assert from 'node:assert/strict';
import {roadGraph,Traffic,along,serviceRoleAt,serviceStopAt} from '../gameplay.js';
import {lanePoint} from '../traffic_motion.mjs';
const g=roadGraph([{id:'r',points:[[0,0],[240,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}}]),e=g.edges[0];
const sites=[{kind:'school',x:80,y:8},{kind:'home',x:60,y:20}];
assert.equal(serviceRoleAt(e,{x:65,y:0},8,sites),'school');
assert.equal(serviceRoleAt(e,{x:65,y:0},12,sites),'mail');
assert.equal(serviceRoleAt(e,{x:65,y:0},15,sites),'school');
assert.equal(serviceRoleAt(e,{x:65,y:0},2,sites),null);
assert.equal(serviceRoleAt(e,{x:65,y:0},12,sites,['mail']),null);
assert.equal(serviceRoleAt({...e,driveTags:{access:'private'}},{x:65,y:0},12,sites),null);
assert.equal(serviceRoleAt(e,{x:1000,y:0},12,sites),null);
assert.equal(serviceStopAt(e,70),88);
const t=new Traffic(g,{maxCars:1,maxPeds:3,regional:true,seed:19});
t.serviceSites=sites;t.cars=[{...lanePoint(e,30,0,along),id:'car1',kind:'van',service:'mail',serviceNext:0,e,s:30,speed:5,pace:1,fuelLitres:30,wait:0}];
const ctx={player:{x:40,y:8},density:{cars:1,peds:1},hour:12,day:1,hidden:()=>false,obstacles:[],blocked:()=>false,sidewalk:(x,y)=>Math.abs(y)>e.half+.6,carMotionAllowed:()=>true,carPathAllowed:()=>true};
let stopped=false,walked=false,returned=false,resumed=false,maxPeds=0,maxCars=0;
for(let i=0;i<1000;i++){
  t.update(.05,ctx);const c=t.cars[0];maxPeds=Math.max(maxPeds,t.peds.length);maxCars=Math.max(maxCars,t.cars.length);
  if(c?.serviceDwell>0)stopped=true;
  if(t.peds.some(p=>p.state==='service'&&p.motion>0))walked=true;
  if(walked&&t.peds.every(p=>p.state!=='service'))returned=true;
  if(returned&&c?.speed>1&&c.serviceDwell<=0){resumed=true;break;}
}
assert.ok(stopped&&walked&&returned&&resumed,JSON.stringify({stopped,walked,returned,resumed,cars:t.cars,peds:t.peds.length},(k,v)=>k==='e'?undefined:v));
assert.ok(maxPeds<=3&&maxCars<=1);
console.log({stopped,walked,returned,resumed,maxPeds,maxCars});

// Greg's existing fictional winter driveway worker and the new ordinary
// service fleet share the same car population, with distinct role/mesh state.
const wg=roadGraph([{id:'street',points:[[0,0],[240,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}},
 {id:'mapped-drive',points:[[65,10],[65,50]],highway:'service',oneway:false,driveTags:{service:'driveway'}}]);
const winter=new Traffic(wg,{maxCars:2,maxPeds:3,regional:true,seed:19});
winter.serviceSites=sites;const we=wg.edges[0];winter.cars=[{...lanePoint(we,30,0,along),id:'car1',kind:'van',service:'mail',serviceNext:0,e:we,s:30,speed:5,pace:1,fuelLitres:30,wait:0}];
const winterCtx={...ctx,player:{x:40,y:8},hidden:()=>true,season:'winter',weather:'snow',snow:1,gregCap:1,carCap:2,gregDriveAllowed:()=>true};
winter.update(.05,winterCtx);
assert.ok(winter.cars.some(c=>c.gregJob),'Greg source driveway worker must coexist');
assert.ok(winter.cars.some(c=>c.service==='mail'),'postal role must coexist');
assert.ok(winter.cars.every(c=>!(c.gregJob&&c.service)));
assert.ok(winter.cars.length<=2);
console.log('Combined distinct Greg and postal workers remain within the same two-car cap.');
