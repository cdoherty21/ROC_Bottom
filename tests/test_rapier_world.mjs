import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import R from '../vendor/rapier.mjs';
import {RapierWorld,RapierDriveAdapter,toPhysics,fromPhysics} from '../rapier_world.mjs';
import {createMover,stepMover} from '../locomotion.js';
import {CHARACTER,capsuleHitsPrism,vehiclePrism} from '../collision_core.mjs';
import {createVehicle,CLASSES} from '../vehicle_physics.js';
import {ShapeUtils,Vector2} from '../vendor/three.module.min.js';
await R.init();
assert.equal(R.version(),'0.21.0');assert.deepEqual(fromPhysics(toPhysics(12,34,56)),{x:12,y:34,z:56});
const tri=r=>ShapeUtils.triangulateShape(r[0].map(p=>new Vector2(...p)),r.slice(1).map(v=>v.map(p=>new Vector2(...p)))), rect=(x,y,w,h,base=0,top=3)=>({rings:[[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]],base,top,box:[x,y,x+w,y+h]});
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
assert.equal(capsuleHitsPrism(m.x,m.y,m.z,car),false,'exact analytic 2cm skin remains clear');
const moving={...car,physicsKey:'traffic:12',physicsPose:{x:6,y:4,heading:0,dims:{len:4.5,width:1.85,height:1.53}}};
p.syncMobile([moving]);p.step();assert.equal(p.mobile.get('traffic:12').body.isKinematic(),true,'near traffic is actual Rapier kinematic body');
m=createMover(0,4,0,0);p.syncCharacter(m);p.step();for(let i=0;i<120;i++){Object.assign(m,p.moveCharacter(m,.06,0,0,true));p.step();assert.equal(capsuleHitsPrism(m.x,m.y,m.z,car),false,'actual kinematic convex car preserves exact analytic skin');}
p.syncMobile([{...moving,physicsPose:{...moving.physicsPose,x:7}}]);p.step();assert.ok(Math.abs(p.mobile.get('traffic:12').body.translation().x-7)<.01,'route advances kinematic body');
p.syncMobile([]);p.step();const q=p.moveCharacter(m,.5,0,0,true);assert.ok(q.dx>.45,'unloaded car collider removed');
const ceiling=rect(-1,-1,2,2,2.02,2.14);p.syncStatics([ceiling],0,0);m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
const jumped=p.moveCharacter(m,0,0,2,false);assert.ok(jumped.z<.23&&jumped.z>.10,'head stops under ceiling '+jumped.z);
p.syncStatics([],0,0);p.syncCharacter(m,false);p.step();
for(const h of [.35,.42]){
 const curb=rect(1,-2,3,4,0,h);p.syncStatics([curb],0,0);m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
 let crossed=false,maxZ=0;for(let i=0;i<130;i++){Object.assign(m,p.moveCharacter(m,.05,0,-.02,true));p.step();maxZ=Math.max(maxZ,m.z);if(m.x>2&&m.z>.30)crossed=true;}
 if(h===.35)assert.ok(crossed&&maxZ>.34,'35cm curb climbs and traverses platform with skin allowance '+m.x+'/'+maxZ);
 else assert.ok(m.x<.7,'42cm curb blocks '+m.x);
}
p.syncStatics([],0,0);p.syncCharacter(m,false);p.step();
const desc={x:1,y:2,z:0,radius:.30,height:.8,mass:10};
p.syncProp('bin',desc,true);for(let i=0;i<60;i++)p.step();
assert.equal(p.propSolid(1,2,0),true,'movable prop is physically solid');
assert.ok(p.tipProp('bin'));for(let i=0;i<90;i++)p.step();
const tipped=p.syncProp('bin',desc,true);
assert.ok(Math.abs(tipped.rotation.z)>.30||Math.abs(tipped.rotation.x)>.30,'dynamic prop topples');
p.syncProp('bin',desc,false);assert.equal(p.stats().dynamicProps,0);assert.equal(p.propSolid(1,2,0),false);
const restored=p.syncProp('bin',desc,true);assert.ok(Math.abs(restored.position.y-tipped.position.y)<.001,'restore pose without moving surveyed original');
p.syncProp('bin',desc,false);
// A real courtyard hole is not a filled convex-box collision approximation.
const court={rings:[[[-4,-4],[4,-4],[4,4],[-4,4]],[[-2,-2],[-2,2],[2,2],[2,-2]]],box:[-4,-4,4,4],base:0,top:5};
p.syncStatics([court],0,0);m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
for(let i=0;i<80;i++){Object.assign(m,p.moveCharacter(m,.05,0,0,true));p.step();}
assert.ok(m.x>1.5&&m.x<1.65,'courtyard remains open but wall blocks '+m.x);
p.syncStatics([],0,0);
const lower=vehiclePrism({x:2,y:0,heading:0,kind:'sedan'},{len:4.5,width:1.85,height:1.53},0);
p.syncMobile([lower]);p.syncGround(0,0,5,()=>5,loaded,'walk');m=createMover(-2,0,5,0);p.syncCharacter(m);p.step();
for(let i=0;i<100;i++){Object.assign(m,p.moveCharacter(m,.05,0,0,true));p.step();}
assert.ok(m.x>2.8&&m.z>4.9,'vehicle below bridge does not block upper grade');
p.syncMobile([]);
p.syncGround(0,0,0,(x)=>Math.max(0,x-1)*1.8,loaded,'walk-slope');m=createMover(0,0,0,0);p.syncCharacter(m);p.step();
for(let i=0;i<100;i++){Object.assign(m,p.moveCharacter(m,.05,0,-.02,true));p.step();}
assert.ok(m.z<.7&&m.x<1.8,'60-degree grade is not climbable '+m.x+'/'+m.z);
p.syncGround(0,0,0,flat,loaded,'walk');p.syncCharacter(m,false);p.step();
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
console.log('Actual Rapier '+R.version()+' capsule, slide, parked/kinematic vehicles, unload, head clearance, curb/slope/grade/courtyard, dynamic prop, wheel raycasts, acceleration, braking, reverse, CCD crash, fuel and disposal passed; '+(performance.now()-started).toFixed(1)+'ms for 720 real WASM vehicle ticks incl. terrain sync.',p.stats());
