// Execute the real interaction functions without WebGL, matching the case
// where a player starts outside the home-car area and borrows traffic.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync('open_world.js','utf8');
function fn(name,next) {
  const begin=source.indexOf('  function '+name+'('),end=source.indexOf('  function '+next+'(',begin);
  assert(begin>=0&&end>begin); return source.slice(begin,end);
}
const borrowed={id:'17',x:2010,y:3050,z:4,heading:1,kind:'sedan',color:0};
const car={placed:false,x:5,y:5,z:90,health:100};
const carMesh={visible:false,userData:{name:'Sedan'}};
const me={x:borrowed.x,y:borrowed.y,z:4};
const hero={root:{visible:true}},traffic={cars:[borrowed]};
const ctx=vm.createContext({car,carMesh,me,hero,traffic,driving:false,entering:null,pendingCar:{x:5,y:5},carColor:0,carColors:[0x112233],wreckSaid:false,
  setCarBody:()=>{},TRAFFIC_MIX:['sedan'],idNum:Number,fleetVariant:()=>0,say:()=>{},vehicleGroundAt:(_x,_y,z)=>z-.6,
  ignition:0,carAudio:{crank:()=>{},horn:()=>{},stop:()=>{}},ringo:{x:0,y:0},toast:()=>{},cam:{},
  nav:{nearestWalkable:(x,y)=>({x,y})},walkGroundAt:()=>4,keys:new Set()});
vm.runInContext(fn('interact','command')+fn('enterCar','exitCar')+fn('exitCar','fire'),ctx);
assert.equal(vm.runInContext('interact()',ctx),true);
assert.equal(traffic.cars.length,0,'borrowed traffic mesh is removed');
assert.equal(ctx.driving,true); assert.equal(hero.root.visible,false);
assert.equal(carMesh.visible,true,'replacement holder is visible before the home car has spawned');
assert.ok(Math.abs(car.z-borrowed.z)<1e-6,'borrowed vehicle preserves the new road grade, not old vehicle elevation');
assert.equal(ctx.pendingCar,null,'a remote pending restore must not overwrite the new vehicle');
vm.runInContext('exitCar()',ctx);
assert.equal(ctx.driving,false);assert.equal(hero.root.visible,true);
assert.equal(carMesh.visible,true,'the parked borrowed car stays visible after exit');
console.log('Car adoption, grade handoff and exit visibility passed');
