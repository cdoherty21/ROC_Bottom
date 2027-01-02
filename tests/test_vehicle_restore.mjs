// Execute the actual open-world pending restoration and enterCar lifecycle,
// with scene/stream adapters but real capsule/prism/footprint geometry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {capsuleHitsPrism,vehiclePrism,hullRing,polygonHitsPrism} from '../collision_core.mjs';
import {CLASSES,footprint,vehicleGroundContact} from '../vehicle_physics.js';
import {normalizedFuel} from '../vehicle_fuel.mjs';
import {readSave,makeSave} from '../world_sim.js';
import {readGarage} from '../personal_garage.mjs';
const source=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8');
const slice=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a,start);return source.slice(a,b);};
const pc={x:100,y:25,z:116.5,heading:0,kind:'sedan',variant:2,color:0x334455,health:63,fuelLitres:17.5};
const dims={len:4.5,width:1.85,height:1.53};
let blocked=false,streaming=true,liveBlock=false;
const car={kind:'hatch',variant:0,placed:false},me={x:pc.x,y:pc.y,z:116.8,heading:0,speed:0};
const hero={root:{visible:true}},carMesh={visible:false},resets=[],trailBreaks=[];
const c=vm.createContext({tireFX:{breakTrail:()=>trailBreaks.push(true)},readGarage,garage:readGarage(null),car,me,hero,carMesh,carBody:{userData:{setDoor:()=>{}}},carColor:0,pendingCar:null,driving:false,coast:null,boarding:null,entering:null,occupant:null,graph:{edges:[]},seatOccupant:(look,source)=>{c.occupant={look,source}},equipMotion:0,ow:{},
 loaded:()=>!streaming,vehicleGroundAt:()=>116.5,bodyDims:()=>dims,CLASSES,footprint,vehicleGroundContact,capsuleHitsPrism,vehiclePrism,hullRing,polygonHitsPrism,normalizedFuel,
 contactEnv:{loaded:()=>!streaming,vehicleGroundAt:()=>116.5,railBlocks:()=>false,waterAt:()=>null,colliderHit:()=>blocked},
 vehicleHullHit:()=>false,vehicleCollisionShapes:()=>liveBlock?[vehiclePrism({...pc},dims,116.5)]:[],
 setCarBody:(kind,color,variant)=>Object.assign(car,{kind,variant}),playerDrive:{reset:(v,z)=>resets.push({v,z})},initializeFuel:()=>{},ignition:0,carAudio:{crank(){}},ringo:{x:10000,y:10000},cam:{},chasePitch:.3,toast:()=>{},police:{health:100}});
vm.runInContext(slice('  function enterCar()','  function stopCar()')+slice('  function restorePendingVehicle()','  const storyLayer=createStory('),c);
const restoreMethod=slice('    restore(sv) {','    }, drawMap:').replace('    restore(sv) {','function restore(sv){')+'}';
vm.runInContext(restoreMethod,c);
const save=makeSave({me,car:{...pc,placed:true},driving:true,health:77});
c.save=readSave(JSON.stringify(save),{x:0,y:0});
vm.runInContext('restore(save)',c);
assert.equal(c.pendingCar.resumeDriving,true);
assert.equal(vm.runInContext('restorePendingVehicle()',c),false);
assert.equal(carMesh.visible,false,'wait for loaded chunks');
streaming=false;liveBlock=true;
assert.equal(vm.runInContext('restorePendingVehicle()',c),false,'wait for a neighbouring live vehicle to clear');
liveBlock=false;blocked=true;
assert.equal(vm.runInContext('restorePendingVehicle()',c),false,'never restore into static obstruction');
blocked=false;
assert.equal(vm.runInContext('restorePendingVehicle()',c),true);
assert.equal(c.driving,true,'saved seated player resumes in the vehicle, not inside a parked collider');
assert.equal(hero.root.visible,false);
assert.equal(carMesh.visible,true);assert.equal(c.pendingCar,null);
assert.equal(car.kind,pc.kind);assert.equal(car.variant,pc.variant);assert.equal(car.health,63);assert.equal(car.fuelLitres,17.5);
assert.deepEqual([me.x,me.y,me.z,me.speed],[100,25,116.8,0]);
assert.equal(resets.length,1);assert.equal(trailBreaks.length,1);
console.log('Saved occupied vehicle resumes atomically, exact grade/health/fuel preserved and chassis reinitialised.');
// If loading was delayed and the player walked away, no forced seating upon
// returning to the vicinity. A parked restore cannot enclose that player.
c.driving=false;c.pendingCar=null;c.save={...save,driving:true};Object.assign(me,{x:pc.x+5,y:pc.y,z:116.8});streaming=true;
vm.runInContext('restore(save)',c);assert.equal(vm.runInContext('restorePendingVehicle()',c),false);
assert.equal(c.pendingCar.resumeDriving,false);
Object.assign(me,{x:pc.x,y:pc.y});streaming=false;
assert.equal(vm.runInContext('restorePendingVehicle()',c),false,'cannot create invisible/solid overlap with a walking player');
Object.assign(me,{x:pc.x+3,y:pc.y});
assert.equal(vm.runInContext('restorePendingVehicle()',c),true);
assert.equal(c.driving,false);
assert.equal(resets.length,1,'parked restore is not forced seating');
assert.equal(c.pendingCar,null);
assert.equal(readSave(JSON.stringify({...save,car:null}),{x:0,y:0}).driving,false,'no car cannot be saved as seated');
console.log('Delayed restore, blocked parked overlap, walking clearance and malformed driving flag passed.');

// Canceled occupied transfer persists without ever auto-seating on reload.
c.driving=false;c.pendingCar=null;c.save={...save,driving:false,car:{...save.car,occupantLook:43}};
Object.assign(me,{x:pc.x+3,y:pc.y});vm.runInContext('restore(save)',c);assert.equal(vm.runInContext('restorePendingVehicle()',c),true);
assert.equal(c.occupant.look,43);assert.equal(c.driving,false);assert.equal(car.fuelLitres,17.5);assert.equal(resets.length,1);
console.log('Canceled occupied transfer restores without seating player.');
