import assert from 'node:assert/strict';
import {CHARACTER,COLLISION_GROUPS,capsuleHitsPrism,polygonHitsPrism,hullRing,vehiclePrism,fixturePrism,ringBounds,sweepMove,vehicleContactEnabled,sweepVehiclePlayer} from '../collision_core.mjs';
import {createMover,stepMover,sweepCharacter} from '../locomotion.js';
import {createVehicle,stepVehicle} from '../vehicle_physics.js';
const box=(a,b,c,d,base=0,top=3)=>({rings:[[[a,b],[c,b],[c,d],[a,d]]],box:[a,b,c,d],base,top});
const car=vehiclePrism({x:3,y:0,heading:Math.PI/7,kind:'sedan'},{len:4.5,width:1.8,height:1.5},0);
assert.equal(CHARACTER.radius,.35);assert.equal(CHARACTER.height,1.8);assert.equal(CHARACTER.skin,.02);
assert.ok(capsuleHitsPrism(3,0,0,car));assert.ok(!capsuleHitsPrism(3,0,6,car),'car below elevated deck not solid');
assert.ok(!capsuleHitsPrism(3,0,-4,car),'car above lower layer not solid');
const upper=vehiclePrism({x:3,y:0,heading:0},{len:4.5,width:1.8,height:1.5},6);
assert.ok(capsuleHitsPrism(3,0,6,upper)&&!capsuleHitsPrism(3,0,0,upper));
const post={x:1,y:0,r:.025,base:0,top:2,box:[.975,-.025,1.025,.025]};
const probe=(x,y)=>capsuleHitsPrism(x,y,0,post);
let r=sweepMove({x:0,y:0},3,0,probe);assert.ok(r.x<.64&&r.x>.5,'sweep stops at thin post even on long movement: '+r.x);
const wall=box(2,-20,2.08,20);
r=sweepMove({x:0,y:0},5,4,(x,y)=>capsuleHitsPrism(x,y,0,wall));assert.ok(r.x<1.64&&r.y>3.8,'glancing wall slides: '+JSON.stringify(r));
const diagonal={rings:[[[2,-2],[2.08,-2],[8.08,4],[8,4]]],base:0,top:3};diagonal.box=ringBounds(diagonal.rings[0]);
r=sweepMove({x:0,y:0},5,1,(x,y)=>capsuleHitsPrism(x,y,0,diagonal));assert.ok(r.x>2&&r.y>1&&!capsuleHitsPrism(r.x,r.y,0,diagonal),'slide follows diagonal surface: '+JSON.stringify(r));
const hole={...box(-5,-5,5,5),rings:[box(-5,-5,5,5).rings[0],box(-2,-2,2,2).rings[0]]};
assert.ok(!capsuleHitsPrism(0,0,0,hole)&&capsuleHitsPrism(1.8,0,0,hole),'courtyard hole preserved');
assert.ok(!capsuleHitsPrism(0,0,0,box(-1,-1,1,1,-.2,0)),'support below feet does not block');
assert.ok(capsuleHitsPrism(0,0,0,box(-1,-1,1,1,1.6,2.1)),'head/low ceiling collision');
const bench=fixturePrism({k:'bench',x:0,y:0,z:0,rot:0});
assert.ok(capsuleHitsPrism(.7,0,0,bench));assert.equal(fixturePrism({k:'manhole',x:0,y:0,z:0}),null);
assert.equal(vehicleContactEnabled({own:true,seated:true}),false,'seated own collider excluded');
assert.equal(vehicleContactEnabled({own:true,seated:true,includeOccupied:true}),true,'candidate exit includes own collider');
assert.equal(vehicleContactEnabled({own:true,seated:false,boarding:true}),true,'own collider active during ordinary boarding query');
assert.equal(vehicleContactEnabled({own:false,seated:true}),true,'external vehicle remains solid');
const routeFrom={x:-4,y:0,z:0,heading:0,kind:'sedan'},routeTo={x:4,y:0,heading:0,kind:'sedan'},dims={len:4.5,width:1.8,height:1.53};
assert.equal(sweepVehiclePlayer(routeFrom,routeTo,dims,{x:0,y:0,z:0},()=>0),false,'moving car cannot pass through walking capsule');
assert.equal(sweepVehiclePlayer(routeFrom,routeTo,dims,{x:0,y:0,z:6},()=>0),true,'same XY on separated bridge is clear');
const noSolid=()=>false;
const flat={ground:()=>0,solid:noSolid,capsuleSolid:noSolid};
let m=createMover(0,0,0),env={...flat,ground:x=>x>1?.28:0};
for(let i=0;i<100;i++)stepMover(m,{dx:1,dy:0},1/60,env);
assert.ok(m.x>2&&Math.abs(m.z-.28)<.01&&m.grounded,'auto-step solid plateau');
m=createMover(0,0,0);env={...flat,ground:x=>x>1&&x<1.18?.28:0};
for(let i=0;i<100;i++)stepMover(m,{dx:1,dy:0},1/60,env);
assert.ok(m.x<1.05,'narrow unsupported step rejected '+m.x);
m=createMover(0,0,0);env={...flat,ground:x=>x>1?(x-1)*1.3:0};
for(let i=0;i<100;i++)stepMover(m,{dx:1,dy:0},1/60,env);
assert.ok(m.x<1.2,'slope steeper than 45 rejected '+m.x);
m=createMover(0,0,0);env={...flat,capsuleSolid:(x,y,z)=>capsuleHitsPrism(x,y,z,box(1,-5,4,5,1.5,2.2)),solid:(x,y,z)=>false};
for(let i=0;i<80;i++)stepMover(m,{dx:1,dy:0},1/60,env);
assert.ok(m.x<.8,'head collision prevents walking through overhead obstacle');
const lowWall=box(2,-1,2.35,1,0,1),vaultEnv={ground:()=>0,solid:(x,y,z)=>x>=2&&x<=2.35&&Math.abs(y)<1&&z<1,capsuleSolid:(x,y,z)=>capsuleHitsPrism(x,y,z,lowWall)};
m=createMover(0,0,0);
for(let i=0;i<45;i++)stepMover(m,{dx:1,dy:0},1/60,vaultEnv);
let events=[];for(let i=0;i<120;i++)events.push(...stepMover(m,{dx:1,dy:0,jump:i===0},1/60,vaultEnv));
assert.ok(events.includes('vault')&&m.x>2.35,'scripted vault still crosses the actual wall '+m.x);
const chassis=hullRing(0,0,0,{len:4.5,width:1.8});assert.ok(!polygonHitsPrism(chassis,0,1.5,box(2.20,.86,2.27,.91)),'chamfer eliminates false square corner');
assert.ok(polygonHitsPrism(chassis,0,1.5,{x:0,y:.8,r:.03,base:0,top:1,box:[-.03,.77,.03,.83]}),'full hull detects thin object between outline samples');
const solid=()=>false;const strip=box(4,-20,4.04,20,0,2);solid.surface=()=>false;solid.hull=(x,y,h,d)=>polygonHitsPrism(hullRing(x,y,h,d),0,1.5,strip);
let v=createVehicle('sedan',0,0,0);v.vx=45;let maxImpact=0;
for(let i=0;i<16;i++)maxImpact=Math.max(maxImpact,stepVehicle(v,{throttle:0},1/60,solid).impact);
assert.ok(v.x<2&&maxImpact>20,'high speed hull sweep stops before wall');
const barrier=box(-20,1.4,100,1.45,0,2);const scrape=()=>false;scrape.surface=()=>false;scrape.hull=(x,y,h,d)=>polygonHitsPrism(hullRing(x,y,h,d),0,1.5,barrier);
v=createVehicle('sedan',0,0,.12);v.vx=12;
for(let i=0;i<120;i++)stepVehicle(v,{throttle:.2,steer:0},1/60,scrape);
assert.ok(v.x>8&&v.y<1.4&&v.health===100,'glancing chassis slides with forward motion: '+[v.x,v.y,v.health]);
console.log('Swept capsule, exact prism/holes/ceiling, thin obstacles, diagonal slide, steps, slope, bridge grade, shared fixture and high-speed chamfer hull tests passed');

// Rotate the same wall and input together. A compass-dependent normal can
// turn a shallow scrape into a dead stop even on a perfectly straight wall.
for(let deg=0;deg<360;deg++){
 const angle=deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const walk=sweepMove({x:0,y:0},c-s,s+c,(x,y)=>x*c+y*s>1e-9);
 assert.ok(walk.y*c-walk.x*s>.99 && walk.x*c+walk.y*s<=1e-9,'walk '+deg);
 const car=createVehicle('sedan',0,0,angle+.12);
 car.vx=12;
 const edge=()=>false;
 edge.surface=()=>false;
 edge.hull=(x,y)=>y*c-x*s>.25;
 for(let frame=0;frame<120;frame++){
  stepVehicle(car,{throttle:.2,steer:0},1/60,edge);
  assert.ok(!edge.hull(car.x,car.y),'crossed wall '+deg);
 }
 assert.ok(car.x*c+car.y*s>21 && car.health===100,'scrape '+deg);
}
