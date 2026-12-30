// Actual pinned Rapier WASM, not a substitute vehicle solver.
import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {RapierWorld,RapierDriveAdapter} from '../rapier_world.mjs';
import {ShapeUtils,Vector2} from '../vendor/three.module.min.js';
import {CLASSES,createVehicle} from '../vehicle_physics.js';
import {hullRing} from '../collision_core.mjs';
await R.init();
const tri=r=>ShapeUtils.triangulateShape(r[0].map(p=>new Vector2(...p)),r.slice(1).map(v=>v.map(p=>new Vector2(...p))));
const p=new RapierWorld(R,tri),ground=()=>0,loaded=()=>true,dims={len:4.5,width:1.85,height:1.53,tune:CLASSES.sedan,wheelR:.34};
const drive=new RapierDriveAdapter(p,v=>p.syncGround(v.x,v.y,v.z,ground,loaded,'drive',24,1));const solid=()=>false;
function start(x,y,heading){const v=createVehicle('sedan',x,y,heading);v.z=0;v.fuelLitres=50;drive.reset(v,0);return v;}
const furthestX=v=>Math.max(...hullRing(v.x,v.y,v.heading,dims).map(q=>q[0]));
const advance=(v,input)=>drive.advance(v,input,1/60,solid,dims,ground,loaded);
solid.surface=x=>x>5;
// A car was parked just across a newly streamed surface boundary. Reverse
// should make progress immediately rather than require the entire hull clear
// within one 16.7 ms step. Old code moved <1 cm in two seconds, sank onto hull.
let v=start(2.9,0,0),max=furthestX(v);
for(let i=0;i<120;i++){advance(v,{brake:1});assert.ok(furthestX(v)<=max+.04,'no further outward penetration');}
assert.ok(v.x<.5&&v.vx<-1,'partial overlap can safely retreat: '+v.x);
assert.ok(Math.abs(v.chassisZ)<.15,'suspension impulse survives semantic clipping: '+v.chassisZ);
console.log('Restored boundary retreat: 2.90m to',v.x.toFixed(3),'height',v.chassisZ.toFixed(3));
// From the same overlap, outward throttle must not advance into unloaded space.
v=start(2.9,0,0);max=furthestX(v);
for(let i=0;i<120;i++)advance(v,{throttle:1});
assert.ok(furthestX(v)<max+.05,'cannot exploit retreat to advance farther into a forbidden surface');
assert.ok(Math.abs(v.chassisZ)<.15,'blocked vehicle retains suspension');
// At an oblique approach the semantic boundary rejects the outward component,
// while permitted tangent velocity remains instead of stopping both axes.
v=start(0,0,Math.PI/4);
for(let i=0;i<240;i++){advance(v,{throttle:1});assert.ok(furthestX(v)<5.08,'clear hull does not cross semantic boundary: '+furthestX(v));}
assert.ok(v.y>3.7,'retains tangential progress: '+v.y);
assert.ok(Math.abs(v.chassisZ)<.15);
console.log('Oblique boundary: centre',v.x.toFixed(3),v.y.toFixed(3),'front',furthestX(v).toFixed(3));
// A separate loaded-chunk boundary and high-speed approach, no rail/body
// collider present, ensure the semantic projection still blocks new overlap.
solid.surface=()=>false;
const loadedEdge=(x)=>x<10;
v=start(-4,0,0);drive.advance(v,{throttle:1},1/60,solid,dims,ground,loadedEdge);
p.car.body.setLinvel({x:30,y:0,z:0},true);
for(let i=0;i<100;i++){drive.advance(v,{throttle:1},1/60,solid,dims,ground,loadedEdge);assert.ok(furthestX(v)<=10.08,'fast chassis stays loaded');}
assert.ok(v.x<8,'no loaded-boundary tunnelling: '+v.x);
drive.initialized=false;
console.log('Actual Rapier semantic-edge, directional escape, tangent slide and bounded fast motion passed.');
