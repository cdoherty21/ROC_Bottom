import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import R from '../vendor/rapier.mjs';
import {RapierWorld,RapierDriveAdapter,toPhysics,fromPhysics} from '../rapier_world.mjs';
import {createMover,stepMover} from '../locomotion.js';
import {CHARACTER,capsuleHitsPrism,vehiclePrism} from '../collision_core.mjs';
import {createVehicle,CLASSES} from '../vehicle_physics.js';
await R.init();
assert.equal(R.version(),'0.21.0');assert.deepEqual(fromPhysics(toPhysics(12,34,56)),{x:12,y:34,z:56});
const tri=r=>[[0,1,2],[0,2,3]], rect=(x,y,w,h,base=0,top=3)=>({rings:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]],base,top,box:[x,y,x+w,y+h]});
const p=new RapierWorld(R,tri), loaded=()=>true, flat=()=>0;
const wall=rect(3,-5,.05,10),car=vehiclePrism({x:6,y:4,heading:0,kind:'sedan',id:'parked'},{len:4.5,width:1.85,height:1.53},0);
p.syncGround(0,0,0,flat,loaded);
p.syncStatics([wall],0,0);p.syncMobile([car]);let m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
for(let i=0;i<120;i++){const q=p.moveCharacter(m,.06,.02,0,true);Object.assign(m,q);p.step();}
assert.ok(m.x<2.65 && m.x>2.4,'capsule must stop at 5cm wall: '+m.x);
assert.ok(m.y>2,'glancing wall slides instead of freezing: '+m.y);
p.syncStatics([],0,0);p.syncMobile([car]);m=createMover(0,4,0,0);p.syncCharacter(m);p.step();
for(let i=0;i<120;i++){Object.assign(m,p.moveCharacter(m,.06,0,0,true));p.step();}
assert.ok(m.x>2.8&&m.x<3.45,'parked vehicle stopped capsule: '+m.x);
assert.equal(capsuleHitsPrism(m.x,m.y,m.z,car,{skin:.015}),false,'no penetration');
p.syncMobile([]);p.step();const q=p.moveCharacter(m,.5,0,0,true);assert.ok(q.dx>.45,'unloaded car collider removed');
const ceiling=rect(-1,-1,2,2,2.02,2.14);p.syncStatics([ceiling],0,0);m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
const jumped=p.moveCharacter(m,0,0,2,false);assert.ok(jumped.z<.23&&jumped.z>.10,'head stops under ceiling '+jumped.z);
p.syncStatics([],0,0);p.syncCharacter(m,false);p.step();
for(const h of [.35,.42]){
 const curb=rect(1,-2,3,4,0,h);p.syncStatics([curb],0,0);m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
 for(let i=0;i<110;i++){Object.assign(m,p.moveCharacter(m,.05,0,-.02,true));p.step();}
 if(h===.35)assert.ok(m.x>2&&m.z>.30,'35cm curb climbs with skin allowance '+m.x+'/'+m.z);
 else assert.ok(m.x<.7,'42cm curb blocks '+m.x);
}
p.syncStatics([],0,0);p.syncCharacter(m,false);p.step();
const started=performance.now();
let v=createVehicle('sedan',0,0,0);v.z=0;v.fuelLitres=50;const dims={len:4.5,width:1.85,height:1.53,tune:CLASSES.sedan,wheelR:.34};
const drive=new RapierDriveAdapter(p,(v)=>p.syncGround(v.x,v.y,v.z,flat,loaded,'drive',24));drive.reset(v,0);
const solid=()=>false;solid.surface=()=>false;
let hits=0;for(let i=0;i<240;i++){drive.advance(v,{throttle:1,brake:0,steer:0},1/60,solid,dims,flat,loaded);if(p.car.controller.wheelIsInContact(0))hits++;}
assert.ok(v.x>25&&v.vx>12,'actual wheel motor accelerates vehicle '+v.x+' / '+v.vx);
assert.ok(Math.abs(v.y)<.1&&Math.abs(v.chassisZ)<.2,'stable suspension '+v.y+' / '+v.chassisZ);
assert.ok(hits>200,'Rapier wheel raycasts contact ground');assert.ok(v.fuelLitres<50,'preserves fuel usage');
assert.equal(p.car.body.isCcdEnabled(),true);
for(let i=0;i<100;i++)drive.advance(v,{throttle:0,brake:1,steer:0},1/60,solid,dims,flat,loaded);
assert.ok(v.vx<3,'brake slowed vehicle '+v.vx);
for(let i=0;i<80;i++)drive.advance(v,{throttle:0,brake:1,steer:0},1/60,solid,dims,flat,loaded);
assert.ok(v.vx<-.5,'brake/reverse controls '+v.vx);
drive.initialized=false;assert.equal(p.stats().activeChassis,false);
v=createVehicle('sedan',0,0,0);v.z=0;v.fuelLitres=50;drive.reset(v,0);p.syncGround(0,0,0,flat,loaded,'drive',24);
const hitwall=rect(7,-10,.08,20);p.syncStatics([hitwall],0,0);
let peak=0;for(let i=0;i<300;i++){const r=drive.advance(v,{throttle:1,steer:0,brake:0},1/60,solid,dims,flat,loaded);peak=Math.max(peak,r.impact);}
assert.ok(v.x<5,'CCD chassis cannot cross thin wall '+v.x);assert.ok(peak>2,'wall collision measures impact '+peak);
console.log('Actual Rapier '+R.version()+' capsule, slide, parked vehicle, unload, head clearance, wheel raycasts, acceleration, braking, reverse, CCD crash, fuel and disposal passed; '+(performance.now()-started).toFixed(1)+'ms for 720 real WASM vehicle ticks incl. terrain sync.',p.stats());
