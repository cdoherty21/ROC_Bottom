import assert from 'node:assert/strict';
import R from '../vendor/rapier.mjs';
import {RapierWorld,RapierDriveAdapter} from '../rapier_world.mjs';
import {ShapeUtils,Vector2} from '../vendor/three.module.min.js';
import {CLASSES,createVehicle} from '../vehicle_physics.js';
import {breakawayKey,lightTreeBreakaway} from '../collision_core.mjs';
await R.init();
const tri=r=>ShapeUtils.triangulateShape(r[0].map(p=>new Vector2(...p)),r.slice(1).map(v=>v.map(p=>new Vector2(...p))));
const dims={len:4.5,width:1.85,height:1.53,tune:CLASSES.sedan,wheelR:.34};
const ground=()=>0, loaded=()=>true, solid=()=>false;
function world(){
 const p=new RapierWorld(R,tri), drive=new RapierDriveAdapter(p,v=>p.syncGround(v.x,v.y,0,ground,loaded,'drive',24,1));
 const v=createVehicle('sedan',0,0,0);v.z=0;v.fuelLitres=50;drive.reset(v,0);
 return {p,drive,v,advance:input=>drive.advance(v,input,1/60,solid,dims,ground,loaded)};
}
function pole(x,y,r,light=false){
 return {x,y,r,box:[x-r,y-r,x+r,y+r],base:0,top:1.42,...(light?{breakaway:breakawayKey('meter',x,y),breakawayKind:'meter'}:{})};
}
assert.equal(lightTreeBreakaway(1,2,8,.14),null);assert.equal(lightTreeBreakaway(1,2,4.2,.08),breakawayKey('sapling',1,2));
let {p,drive,v,advance}=world();
const meter=pole(6,0,.10,true),offside=pole(4,3,.1,true),big=pole(13,0,.32,false);let events=[];
p.onBreakaway=(b,angle)=>events.push([b.breakaway,angle]);
p.syncStatics([meter,offside,big],0,0);let peak=0,healthAtBreak=100;
for(let i=0;i<250;i++){const r=advance({throttle:1});if(r.broken)healthAtBreak=v.health;peak=Math.max(peak,r.impact);}
assert.equal(events.length,1);assert.equal(events[0][0],meter.breakaway);assert.ok(Math.abs(events[0][1])<.2);
assert.ok(v.x>6&&v.x<11.2,'passes light pole, remains blocked by heavy obstacle '+v.x);
assert.ok(healthAtBreak>=98,'light impact damage '+healthAtBreak);assert.ok(peak>2,'solid still reports impact');
p.syncStatics([],0,0);p.syncStatics([{...meter},offside,big],0,0);assert.ok(p.isBroken({...meter}));assert.equal(p.static.size,2);
console.log('Light game prop removed once, graded damage',healthAtBreak,'heavy pole blocked at',v.x,'peak',peak);
drive.initialized=false;
({p,drive,v,advance}=world());for(let i=0;i<90;i++)advance({});
const q=p.car.body.rotation();const ry=Math.SQRT1_2;
p.car.body.setRotation({x:ry,y:0,z:ry,w:0},true);p.car.body.setTranslation({x:0,y:dims.height*.48+.03,z:0},true);
p.car.body.setLinvel({x:0,y:0,z:0},true);p.car.body.setAngvel({x:0,y:0,z:0},true);
const up=()=>{const q=p.car.body.rotation();return 1-2*(q.x*q.x+q.z*q.z);};
for(let i=0;i<90;i++)advance({});
assert.ok(up()<-.9,'roof-rested car is not auto flipped');
let best=up(),ticks=0,minY=Infinity,maxY=0;for(let i=0;i<600;i++){
 const input=(Math.floor(i/75)%2===0?1:-1);advance({steer:input});const h=p.car.body.translation().y;
 minY=Math.min(minY,h);maxY=Math.max(maxY,h);best=Math.max(best,up());ticks=i+1;
 if(up()>.85)break;
}
console.log('Rocked real body',ticks,'steps',best,'height range',minY,maxY,'roll',v.roll);
assert.ok(best>.85,'steering should physically roll car upright, not teleport');
assert.ok(minY>.2&&maxY<2.3,'reasonable real physical height');
for(let i=0;i<180;i++)advance({});
assert.ok(up()>.8,'settles upright');let start=v.x;for(let i=0;i<150;i++)advance({throttle:1});assert.ok(Math.hypot(v.x-start,v.y)>4,'regained driven motion');
console.log('Breakaway and rollover tests passed on actual Rapier.');
