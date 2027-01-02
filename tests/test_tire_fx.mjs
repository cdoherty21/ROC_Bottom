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
function reset(){v=createVehicle('sedan',0,0,0);v.fuelLitres=50;drive.reset(v,0);}
reset();const turn=run(100,{throttle:.45,brake:0,steer:.11});assert.equal(turn.marks,0);
reset();const backing=run(120,{throttle:0,brake:1,steer:0});assert.equal(backing.marks,0);assert(v.vx<0);
reset();const parkedBurn=run(30,{throttle:1,brake:0,handbrake:true});assert(parkedBurn.smoke>20);
const pos=p.car.body.translation();p.car.body.setTranslation({x:pos.x,y:pos.y+4,z:pos.z},true);
const air=run(10,{throttle:1,brake:0,handbrake:true});assert.equal(air.marks,0);
console.log({normal,gentle,hard,burn,turn,backing,parkedBurn,air});

// Real THREE batch geometry with a minimal canvas provider (no browser GL).
// Verify marks stay on contact surface, not through a steep curb/solid,
// and wet/grass only emit particles. All buffers cap and clear on unload.
import fs from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
globalThis.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
const root=new THREE.Group();
let source=fs.readFileSync(new URL('../tire_fx3d.js',import.meta.url),'utf8');
source=source.replace("'/vendor/three.module.min.js'",JSON.stringify(new URL('../vendor/three.module.min.js',import.meta.url).href)).replace("'/tire_fx_core.mjs'",JSON.stringify(new URL('../tire_fx_core.mjs',import.meta.url).href));
const {TireFX}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
let mode='asphalt',unloaded=false,wall=false,curb=false,view={x:0,y:0};
const fx=new TireFX(root,{low:true,ground:x=>curb&&x>.4?.28:0,loaded:()=>!unloaded,surface:()=>mode,blocked:x=>wall&&x>.4,viewer:()=>view});
const sample=x=>({contact:true,i:0,load:4500,lateral:0,speed:5,handbrake:true,rear:true,driveForce:3000,brakeImpulse:1100,forwardImpulse:50,x,y:0,z:0});
fx.ingest([sample(0),sample(.2)]);fx.update(.1,640);assert.equal(fx.stats().marks,1);assert.equal(fx.stats().puffs,1);
const a=fx.markBuffer.a.position;for(let i=0;i<6;i++)assert(Math.abs(a[3*i+1]-.012)<1e-6);
curb=true;fx.ingest([sample(.6)]);assert.equal(fx.stats().marks,1);
curb=false;wall=true;fx.ingest([sample(.2),sample(.6)]);assert.equal(fx.stats().marks,1);
wall=false;fx.breakTrail();mode='grass';fx.ingest([sample(.2),sample(.4)]);fx.update(.2);assert.equal(fx.stats().marks,1);
mode='asphalt-wet';fx.ingest([sample(.2),sample(.4)]);fx.update(.2);assert.equal(fx.stats().marks,1);
mode='asphalt';fx.breakTrail();fx.ingest([sample(.0)]);for(let i=0;i<1000;i++){fx.ingest([sample(i%2?.2:0)]);fx.update(.11,640);}
assert(fx.stats().marks<=384);assert(fx.stats().puffs<=32);assert(fx.stats().draws<=2);
unloaded=true;fx.update(.1);assert.equal(fx.stats().marks,0);assert.equal(fx.stats().puffs,0);assert.equal(fx.stats().draws,0);
console.log('Bounded THREE vertex buffers, curb/solid rejection, surface gating, stream cleanup passed.');

import {footprintQuad,footprintSurface,footprintOpacity} from '../tire_fx_core.mjs';
assert.equal(footprintSurface('asphalt'),null);assert.equal(footprintSurface('water'),null);assert.equal(footprintSurface('grass'),null);
const {FootprintFX}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
unloaded=false;mode='snow';wall=false;curb=false;
const fp=new FootprintFX(root,{low:true,ground:()=>0,loaded:()=>!unloaded,surface:()=>mode,blocked:()=>wall,viewer:()=>view});
assert(fp.emit(0,0,0,0));assert(!fp.emit(.01,0,0,0));assert(fp.emit(.4,0,0,0));fp.update(.1);
assert.equal(fp.stats().marks,2);assert.equal(fp.stats().draws,1);assert.equal(fp.marks[0].side,-fp.marks[1].side);
assert(fp.marks.every(v=>v.verts.every(q=>Math.abs(q[1]-.014)<1e-6)));
wall=true;assert(!fp.emit(.8,0,0,0));wall=false;mode='asphalt';assert(!fp.emit(1.2,0,0,0));
assert.equal(footprintQuad({x:0,y:0,z:0,heading:0,side:1},x=>x>0?.2:0,()=>true,()=> 'snow',()=>false),null);
assert(footprintOpacity({...fp.marks[0],born:0},40)<fp.marks[0].opacity);assert.equal(footprintOpacity({...fp.marks[0],born:0},42),0);
unloaded=true;fp.update(.25);assert.equal(fp.stats().draws,0);assert.equal(fp.stats().marks,0);
console.log('Transient boot decal surface, support, alternating striped tread, fade and unload checks passed.');
