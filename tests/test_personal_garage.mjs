import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import * as garageFns from '../personal_garage.mjs';
import {Wallet} from '../personal_progression.mjs';
import {makeSave,readSave} from '../world_sim.js';
import {createVehicle,footprint,vehicleGroundContact} from '../vehicle_physics.js';
import {hullRing,vehiclePrism,polygonHitsPrism,capsuleHitsPrism} from '../collision_core.mjs';
import {BODIES,bodyFor} from '../car_core.mjs';
const {readGarage,garageWithCurrent,garagePlan,validGarageId,renderGarageCollection,GARAGE_STOCK}=garageFns;
const starter={kind:'hatch',variant:0,color:0xb79ad8,health:63,fuelLitres:12.75,placed:true,x:0,y:0,z:4,heading:0};
test('legacy saves remain readable; current and stored rides save together with stable identity',()=>{
  const me={x:1,y:3,heading:0,z:4},s=makeSave({me,car:starter,driving:false});
  assert.equal(s.garage,undefined);assert.equal(readSave(JSON.stringify(s)).car.kind,'hatch');
  let g=garagePlan(readGarage(null),starter,'register','starter',()=>false).garage;
  const ride={...starter,garageId:'starter',health:55,fuelLitres:9.25};
  const plan=garagePlan(g,ride,'buy','sedan',()=>true);
  assert.equal(plan.price,115);assert.equal(plan.garage.slots.starter.health,55);assert.equal(plan.garage.slots.starter.fuelLitres,9.25);
  const selected={...ride,...plan.vehicle,garageId:'sedan',health:78,fuelLitres:15.25};
  const state=readSave(JSON.stringify(makeSave({me,car:selected,garage:plan.garage,driving:false})));
  assert.equal(state.car.garageId,'sedan');
  assert.equal(state.garage.slots.sedan.health,78);assert.equal(state.garage.slots.sedan.fuelLitres,15.25);
  assert.equal(state.garage.slots.starter.health,55);
  assert.equal(garagePlan(state.garage,selected,'buy','sedan',()=>true),null,'no second copy');
  assert.equal(garagePlan(state.garage,selected,'select','starter',()=>false),null,'missing title is not a free spawn');
  assert.equal(garagePlan(state.garage,selected,'select','starter',()=>true).vehicle.fuelLitres,9.25);
  assert.equal(validGarageId('sedan',state.garage,{...selected,kind:'pickup'}),null);
  const poisoned=readGarage({v:1,slots:{starter:{...starter,color:NaN},sedan:{...starter},extra:starter,pickup:{...GARAGE_STOCK[2],health:300,fuelLitres:-99}}});
  assert.deepEqual(Object.keys(poisoned.slots),['pickup']);assert.equal(poisoned.slots.pickup.health,100);assert.equal(poisoned.slots.pickup.fuelLitres,0);
  assert.match(renderGarageCollection(state.garage,{current:selected,cash:50,hasTitle:()=>true},false),/1|2 \/ 4/);
});
test('actual garage actions gate physical parking, preserve damage/fuel, charge once and roll back failed save',()=>{
 const src=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8'),from=src.indexOf('  function garageCurrent()'),to=src.indexOf('  function personalContext()',from);
 assert(from>=0&&to>from);
 const storeMap=new Map([['roc.wallet.v1','{"cash":500}']]),wallet=new Wallet({getItem:k=>storeMap.get(k),setItem:(k,v)=>storeMap.set(k,v)}),messages=[];
 const car={...starter},me={x:0,y:3.3,z:4};let collision=false,blockedRoad=false,save=true;
 const dims=(k,v)=>{const b=BODIES[bodyFor(k,v)];return {len:b.len,width:b.width,height:b.height}};
 const c=vm.createContext({...garageFns,garage:readGarage(null),car,carColor:starter.color,pendingCar:null,me,readGarage,createVehicle,footprint,vehicleGroundContact,hullRing,vehiclePrism,polygonHitsPrism,capsuleHitsPrism,bodyDims:dims,
  roadAt:()=>blockedRoad?{r:{highway:'motorway'}}:null,vehicleGroundAt:()=>4,vehicleHullHit:()=>collision,vehicleCollisionShapes:()=>[],
  contactEnv:{loaded:()=>true,vehicleGroundAt:()=>4,railBlocks:()=>false,waterAt:()=>null,colliderHit:()=>false},
  police:{hasPersonal:id=>wallet.hasPersonal(id),unlockPersonal:(id,price)=>wallet.unlockPersonal(id,price)},api:{saveNow:()=>save},
  stopCar(){},setCarBody:(kind,color,variant)=>Object.assign(car,{kind,variant}),carMesh:{visible:true},wreckSaid:false,uiSound(){},toast:s=>messages.push(s)});
 vm.runInContext(src.slice(from,to),c);
 const act=(action,id)=>vm.runInContext('garageAction('+JSON.stringify(action)+','+JSON.stringify(id)+')',c);
 car.occupantLook=43;assert.equal(act('register','starter'),false,'cannot register a still occupied traffic ride');assert.equal(wallet.cash,500);delete car.occupantLook;
 blockedRoad=true;assert.equal(act('register','starter'),false);assert.equal(wallet.cash,500);
 blockedRoad=false;assert.equal(act('register','starter'),true);assert.equal(car.garageId,'starter');assert.equal(wallet.cash,500);
 collision=true;assert.equal(act('buy','sedan'),false);assert.equal(wallet.cash,500,'no payment before safe hull');
 collision=false;me.y=.2;assert.equal(act('buy','sedan'),false,'player cannot be embedded by a wider ride');me.y=3.3;
 car.health=42;car.fuelLitres=6.75;
 assert.equal(act('buy','sedan'),true);assert.equal(car.garageId,'sedan');assert.equal(wallet.cash,385);
 assert.equal(c.garage.slots.starter.health,42);assert.equal(c.garage.slots.starter.fuelLitres,6.75);
 assert.equal(act('buy','sedan'),false);assert.equal(wallet.cash,385);
 car.health=51;car.fuelLitres=11.5;
 assert.equal(act('select','starter'),true);assert.equal(car.garageId,'starter');assert.equal(car.health,42);assert.equal(car.fuelLitres,6.75);assert.equal(wallet.cash,385);
 assert.equal(act('select','sedan'),true);assert.equal(car.health,51);assert.equal(car.fuelLitres,11.5);
 save=false;assert.equal(act('buy','crossover'),false);assert.equal(wallet.cash,215);assert.equal(car.garageId,'sedan');assert.equal(car.health,51);assert(!c.garage.slots.crossover);
 save=true;assert.equal(act('buy','crossover'),true);assert.equal(wallet.cash,215,'saved title is used on retry with no second charge');
 assert.equal(car.garageId,'crossover');assert.equal(Object.keys(c.garage.slots).length,3);
 car.health=27;car.fuelLitres=5.5;vm.runInContext('archiveOwnedRide()',c);assert.equal(car.garageId,null);assert.equal(c.garage.slots.crossover.health,27);assert.equal(c.garage.slots.crossover.fuelLitres,5.5);
 assert.equal(act('select','sedan'),true);assert.equal(car.health,51);assert.equal(car.fuelLitres,11.5);
 assert.equal(wallet.cash,215);
});
