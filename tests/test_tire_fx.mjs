import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {RapierWorld,RapierDriveAdapter} from '../rapier_world.mjs';
import {createVehicle,CLASSES} from '../vehicle_physics.js';
import {tireEffect,tireSurface} from '../tire_fx_core.mjs';
await R.init();
const p=new RapierWorld(R,()=>[]),flat=()=>0,loaded=()=>true;
const dims={len:4.5,width:1.85,height:1.53,tune:CLASSES.sedan,wheelR:.34};
const drive=new RapierDriveAdapter(p,v=>p.syncGround(v.x,v.y,v.z,flat,loaded,'drive',24));
let v=createVehicle('sedan',0,0,0);v.fuelLitres=50;drive.reset(v,0);
const solid=()=>false;solid.surface=solid;
function run(n,control){
 let marks=0,smoke=0;
 for(let i=0;i<n;i++){
  const {tireContacts}=drive.advance(v,control,1/60,solid,dims,flat,loaded);
  for(const s of tireContacts){const fx=tireEffect(s);if(fx){assert(s.contact);assert(s.load>=160);assert(Math.abs(s.z)<.01);marks++;if(fx.smoke>.2)smoke++;}}
 }
 return {marks,smoke};
}
const normal=run(240,{throttle:.6,brake:0}),gentle=run(20,{throttle:0,brake:.2}),hard=run(36,{throttle:0,brake:1}),burn=run(100,{throttle:1,brake:0,handbrake:true});
assert.equal(normal.marks,0);assert.equal(gentle.marks,0);assert(hard.marks>50);assert(burn.smoke>100);
assert.equal(tireEffect({contact:false,speed:20,load:5000}),null);
assert.equal(tireSurface('water'),null);assert.equal(tireSurface('grass'),'dust');assert.equal(tireSurface('asphalt-wet'),'mist');
console.log({normal,gentle,hard,burn});
