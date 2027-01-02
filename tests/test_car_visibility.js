// Execute the real interaction functions without WebGL, matching the case
// where a player starts outside the home-car area and borrows traffic.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync('open_world.js','utf8');
function fn(name,next) {
  const begin=source.indexOf('  function '+name+'('),end=source.indexOf('  function '+next+'(',begin);
  assert(begin>=0&&end>begin); return source.slice(begin,end);
}
const borrowed={id:'17',x:2010,y:3050,z:4,heading:1,kind:'sedan',color:0,fuelLitres:17.25};
const car={placed:false,x:5,y:5,z:90,health:100};
const carMesh={visible:false,userData:{name:'Sedan'}};
const me={x:borrowed.x,y:borrowed.y,z:4};
const hero={root:{visible:true}},traffic={cars:[borrowed],peds:[],nextId:1,knock:p=>p.state='down'},crimes=[],pedPool=new Map();
const actor={position:{copy(v){[this.x,this.y,this.z]=v;}},updateMatrixWorld(){},rotation:{},userData:{anim:{update(){}}}};
const storyLayer={interact:()=>false},sideLayer={interact:()=>false},explorer={interact:()=>false};const sounds=[];let trailBreaks=0;
const ctx=vm.createContext({api:{gregEntry:()=>false},tireFX:{breakTrail:()=>{trailBreaks++;}},soundCue:n=>sounds.push(n),archiveOwnedRide:()=>{},storyLayer,sideLayer,explorer,car,carMesh,me,hero,traffic,driving:false,movingExit:null,coast:null,entering:null,boarding:null,occupant:null,pedPool,police:{crime:k=>crimes.push(k)},root:{add(){}},pedModel:()=>actor,V3:(...v)=>v,pendingCar:{x:5,y:5},carColor:0,carColors:[0x112233],wreckSaid:false,
  setCarBody:()=>{},carBody:{userData:{setDoor:()=>{}}},carDims:{len:4.6,width:1.8},ow:{},equipMotion:0,hornHeld:false,TRAFFIC_MIX:['sedan'],idNum:Number,fleetVariant:()=>0,say:()=>{},vehicleGroundAt:(_x,_y,z)=>z-.6,
  normalizedFuel:(_kind,v)=>v,initializeFuel:()=>{},playerDrive:{reset:()=>{},initialized:false},speedHud:{update:()=>{}},chasePitch:.3455,ignition:0,carAudio:{crank:()=>{},horn:()=>{},stop:()=>{}},ringo:{x:0,y:0},toast:()=>{},cam:{},
  nav:{nearestWalkable:(x,y)=>({x,y})},walkGroundAt:()=>4,keys:new Set(),rideZ:()=>4,loaded:()=>true,colliderHit:()=>false,Water:{waterAt:()=>null},vehiclePoint:(car,s,f)=>({x:car.x-Math.sin(car.heading)*s+Math.cos(car.heading)*f,y:car.y+Math.cos(car.heading)*s+Math.sin(car.heading)*f}),});
(async()=>{
  const {vehiclePrism,capsuleHitsPrism,vehicleContactEnabled}=await import('../collision_core.mjs');
  let externalBlock=false;
  ctx.characterSolid=(x,y,z,{ignoreVehicle=null,includeOccupied=false}={})=>externalBlock||car.placed&&vehicleContactEnabled({own:true,seated:ctx.driving,boarding:!!ctx.boarding,ignore:ignoreVehicle===car,includeOccupied})&&capsuleHitsPrism(x,y,z,vehiclePrism(car,ctx.carDims,car.z));
  Object.assign(ctx,await import('../action_core.mjs'));
  vm.runInContext(fn('interact','command')+fn('enterCar','stopCar')+fn('stopCar','fire'),ctx);
// A marked campaign interaction must get first refusal before borrowing a
// nearby vehicle; free roam still uses exactly the original car path.
storyLayer.interact=()=>true;
assert.equal(vm.runInContext('interact()',ctx),true);
assert.equal(traffic.cars.length,1,'campaign interaction does not borrow the nearby car');
assert.equal(ctx.entering,null);
storyLayer.interact=()=>false;
ctx.api.gregEntry=()=>true;
assert.equal(vm.runInContext('interact()',ctx),true);assert.equal(traffic.cars.length,1);
ctx.api.gregEntry=()=>false;
sideLayer.interact=()=>true;explorer.interact=()=>{throw Error('side objective must be first')};
assert.equal(vm.runInContext('interact()',ctx),true);assert.equal(traffic.cars.length,1);
sideLayer.interact=()=>false;explorer.interact=()=>true;
assert.equal(vm.runInContext('interact()',ctx),true);assert.equal(traffic.cars.length,1);
explorer.interact=()=>false;
assert.equal(vm.runInContext('interact()',ctx),true);
assert.equal(traffic.cars.length,0,'borrowed traffic mesh is removed');
assert.equal(ctx.driving,false,'a borrowed car first walks to the door');assert.ok(ctx.entering);assert.equal(hero.root.visible,true);
assert.equal(carMesh.visible,true,'replacement holder is visible before the home car has spawned');
assert.ok(Math.abs(car.z-borrowed.z)<1e-6,'borrowed vehicle preserves the new road grade, not old vehicle elevation');
assert.equal(car.fuelLitres,17.25,'adopted car keeps its existing tank');
assert.equal(ctx.pendingCar,null,'a remote pending restore must not overwrite the new vehicle');
assert.equal(ctx.occupant.model,actor);assert.equal(traffic.peds.length,0);
  let door=0; ctx.carBody.userData.setDoor=x=>door=x;
  // Complete the collision-aware approach, then exercise the actual timed
  // player transfer (not just the direct emergency/test helper).
  vm.runInContext('Object.assign(me,entering.stand.p); beginBoarding("enter",entering.stand)',ctx);
  for(let i=0;i<18;i++)vm.runInContext('advanceBoarding(1/30)',ctx);
  assert.equal(ctx.driving,false);assert.equal(hero.root.visible,true);
  assert.ok(door>.8,'the animated door swings before entry');
  assert.ok(carMesh.visible,'the vehicle remains visible throughout the transfer');
  assert.ok(ctx.occupant,'driver remains seated during initial door motion');
  assert.equal(crimes.length,0);
  for(let i=0;i<110;i++)if(ctx.boarding)vm.runInContext('advanceBoarding(1/30)',ctx);
  assert.equal(ctx.driving,true);assert.equal(hero.root.visible,false);
  assert.equal(ctx.occupant,null);assert.equal(traffic.peds.length,1);assert.equal(traffic.peds[0].state,'down');assert.equal(pedPool.values().next().value,actor);assert.deepEqual(crimes,['assault']);
  assert.equal(door,0,'the actual hinge closes');
  assert.deepEqual(sounds,['door-open','seat','door-close'],'timed entry plays one cue at each actual door phase');
  // A moving blocked exit must retain seating and damage nothing. Stopped,
  // reverse the same original choreography with car and character visible.
  car.speed=8;car.vx=8;externalBlock=true;vm.runInContext('startExit()',ctx);assert.equal(ctx.driving,true);assert.equal(ctx.movingExit,null);
  car.speed=0;car.vx=0;externalBlock=true;vm.runInContext('startExit()',ctx);assert.equal(ctx.driving,true,'blocked exterior keeps player seated');assert.equal(ctx.boarding,null);externalBlock=false;
  vm.runInContext('startExit()',ctx);assert.equal(ctx.driving,false);
  assert.ok(ctx.boarding);
  for(let i=0;i<24;i++)vm.runInContext('advanceBoarding(1/30)',ctx);
  assert.ok(door>.8);assert.equal(hero.root.visible,true);assert.equal(carMesh.visible,true);
  // Check the configured exit duration rather than an old hardcoded
  // 1.73-second choreography. It must still be active one tick before
  // the authored end, and complete on the first tick at/after it.
  const exitTicks=Math.ceil(ctx.CAR_ACTION_SECONDS*30);
  for(let i=24;i<exitTicks-1;i++)vm.runInContext('advanceBoarding(1/30)',ctx);
  assert.ok(ctx.boarding,'exit cannot finish before its authored duration');
  vm.runInContext('advanceBoarding(1/30)',ctx);
  assert.equal(ctx.boarding,null);assert.equal(door,0);assert.equal(hero.root.visible,true);
  assert.ok(Math.hypot(me.x-car.x,me.y-car.y)>1);
  assert.equal(carMesh.visible,true,'the parked borrowed car stays visible after exit');
  assert.deepEqual(sounds,['door-open','seat','door-close','door-open','seat','door-close'],'blocked exit silent; successful exit emits only one cue per phase');
  assert.ok(trailBreaks>=2,'enter and exit break the visual tire trails');
  // A clear moving exit owns a short transfer, leaves the live chassis
  // speed unmodified, and requests physical ragdoll and health loss once.
  let knockCount=0,hurt=0;
  ctx.api.knock=()=>{knockCount++;return true;};ctx.police.hurt=v=>{hurt+=v;};ctx.api.shake=()=>{};
  vm.runInContext('enterCar()',ctx);car.vx=8;car.speed=8;
  vm.runInContext('startExit()',ctx);assert.ok(ctx.movingExit&&ctx.driving);
  for(let i=0;i<30&&ctx.movingExit;i++)vm.runInContext('advanceMovingExit(1/60)',ctx);
  assert.ok(!ctx.driving&&ctx.coast&&car.vx===8&&car.placed);
  assert.equal(knockCount,1);assert.ok(hurt>=3&&hurt<=18);
  console.log('Car adoption, grade handoff, timed entry, blocked/stationary/moving exit and visibility passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
