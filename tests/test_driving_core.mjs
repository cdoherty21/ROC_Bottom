import assert from 'node:assert/strict';
import {createVehicle,CLASSES} from '../vehicle_physics.js';
import {PlayerVehicleController,DRIVE_STEP,GRAVITY,MPS_TO_MPH,chassisSpeed,speedValue,drivingFov,chaseBoom,chasePitch,suspensionTuning,wheelWorld} from '../driving_core.mjs';
import {SPEED_HUD_CSS,createSpeedometer} from '../drive_hud.mjs';
const clear=()=>false,flat=()=>0,dims={len:4.5,width:1.85};
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b}`);
function run(rate){
  const v=createVehicle('sedan'),c=new PlayerVehicleController();c.reset(v,0);
  for(let i=0;i<rate*6;i++)c.advance(v,{throttle:1,steer:.13},1/rate,clear,dims,flat);
  assert.equal(c.steps,360); assert.equal(c.probes,1800); return v;
}
const a=run(60);
for(const hz of [20,144]){const b=run(hz);for(const k of ['x','y','vx','vy','heading','vz','chassisZ','pitch','roll'])near(a[k],b[k],1e-7);}
const v=createVehicle('sedan'),c=new PlayerVehicleController();c.reset(v,0);
c.advance(v,{},DRIVE_STEP,clear,dims,flat);
const tune=suspensionTuning(CLASSES.sedan);
near(c.contacts.reduce((sum,w)=>sum+w.force,0),tune.mass*(-GRAVITY));
near(v.chassisZ,0); near(v.vz,0);
assert.equal(c.contacts.length,4);assert.ok(c.contacts.every(w=>w.hit));
const ref=suspensionTuning({mass:1500,soft:1},4);
near(ref.springNPerM,36787.5);
assert.ok(ref.dampingNsPerM>4500&&ref.dampingNsPerM<5500);
assert.deepEqual(wheelWorld({x:1,y:2,heading:0},{x:3,z:4}),{x:5,y:5});
// Cross a kerb, climb a grade, and lose an outboard contact at a separate deck.
const ramp=(x,y)=>x*.04+(y>0?.12:0);
for(let i=0;i<360;i++)c.advance(v,{throttle:.35},DRIVE_STEP,clear,dims,ramp);
assert.ok(v.x>0);assert.ok(c.contacts.every(w=>w.hit));
assert.ok(Number.isFinite(v.vz)&&Math.abs(v.chassisZ-v.z)<=.32);
assert.ok(c.pose(v).wheelHeights.every(Number.isFinite));
let refs=[];const layer=(x,y,refZ)=>{refs.push(refZ);return y<-.3?-10:5;};
const d=createVehicle('sedan'),q=new PlayerVehicleController();q.reset(d,5);
for(let i=0;i<120;i++)q.advance(d,{},DRIVE_STEP,clear,dims,layer);
assert.ok(refs.every(x=>Math.abs(x-5.6)<1e-8));assert.equal(q.contacts.filter(w=>w.hit).length,2);assert.ok(d.chassisZ>=4.78);
q.advance(d,{},DRIVE_STEP,clear,dims,layer,()=>false);assert.equal(q.contacts.filter(w=>w.hit).length,0);assert.ok(Number.isFinite(d.chassisZ));
const blocked=createVehicle('sedan'),b=new PlayerVehicleController();b.reset(blocked,0);let impact=0;
for(let i=0;i<240;i++)impact=Math.max(impact,b.advance(blocked,{throttle:1},DRIVE_STEP,(x)=>x>8,dims,flat).impact);
assert.ok(impact>0&&blocked.x<8);
near(chassisSpeed({vx:-3,vy:4,vz:12}),13); assert.equal(speedValue(60/MPS_TO_MPH),60);assert.equal(speedValue(10,'kmh'),36);
near(drivingFov(0),60);near(drivingFov(60/MPS_TO_MPH),64.5);near(drivingFov(120/MPS_TO_MPH),78);near(drivingFov(999),78);
near(Math.cos(chasePitch)*chaseBoom(),5);near(Math.sin(chasePitch)*chaseBoom(),1.8);
const nodes=[],fields=new Map(),element=()=>({style:{},dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},querySelector(k){if(!fields.has(k))fields.set(k,element());return fields.get(k);}});
const doc={head:{append:x=>nodes.push(x)},body:{append:x=>nodes.push(x)},createElement:element};
const hud=createSpeedometer(doc);
hud.update({kind:'sedan',vx:26.8224,vy:0,vz:0,health:82,fuelLitres:27},true);
assert.equal(fields.get('.roc-speed-number').textContent,'60');assert.equal(hud.element.hidden,false);
assert.equal(fields.get('.roc-health-fill').style.width,'82%');assert.equal(fields.get('.roc-health-fill').dataset.level,'good');
assert.equal(fields.get('.roc-fuel-fill').style.width,'45%');assert.equal(fields.get('.roc-fuel').attrs['aria-valuenow'],'45');
hud.update({kind:'sedan',vx:0,health:18,fuelLitres:3},true);assert.equal(fields.get('.roc-health-fill').dataset.level,'bad');assert.equal(hud.element.dataset.lowFuel,'true');
assert.equal(fields.get('.roc-fuel-reading').textContent,'LOW 5%');hud.update({kind:'sedan',health:0,fuelLitres:0},true);assert.equal(fields.get('.roc-fuel-reading').textContent,'EMPTY');
hud.update({},false);assert.equal(hud.element.hidden,true);assert.match(SPEED_HUD_CSS,/bottom:28px;right:32px/);assert.match(SPEED_HUD_CSS,/pointer-events:none/);
console.log('Driving: deterministic 20/60/144 Hz, suspension equilibrium, curb/grade/deck/seam/collision, speed, FOV, camera dimensions and HUD passed');

// Same road, grade and weather at different render rates.
function roadRun(rate,slope,rain,brake){
 const car=createVehicle('sedan'),controller=new PlayerVehicleController();
 car.vx=25;
 for(let i=0;i<rate*4&&car.vx>0;i++)
  controller.advance(car,{rain,brake},1/rate,clear,dims,x=>x*slope);
 return car;
}
const dryStop=roadRun(60,0,false,1),wetStop=roadRun(60,0,true,1);
assert.equal(dryStop.vx,0);
assert.equal(wetStop.vx,0);
assert.ok(wetStop.x>dryStop.x*1.15&&wetStop.x<dryStop.x*1.35);
const downhill=roadRun(60,-.08,false,0),uphill=roadRun(60,.08,false,0);
assert.ok(downhill.vx>26&&uphill.vx<22);
for(const rate of [20,144]){
 near(roadRun(rate,.08,false,0).vx,uphill.vx);
 near(roadRun(rate,0,true,1).x,wetStop.x);
}
console.log('90 km/h stopping distances (dry, wet)',dryStop.x,wetStop.x);
