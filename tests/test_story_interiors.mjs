import assert from 'node:assert/strict';
import {STORY_INTERIORS,interiorPlan,interiorFloor,interiorBlocked,interiorCanStand,moveInterior,interiorMotionFrame,safeInteriorSave,homeWakePose,HOME_WAKE_DURATION} from '../story_interior_core.mjs';
import {ACT_ONE} from '../story_act_one.mjs';
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<.62&&Math.abs(a.y-b.y)<.25;
// Deterministic reachability on the exact swept movement/collision system.
function find(layout,from,to){
 const start={...from},step=.30,dirs=[[step,0],[-step,0],[0,step],[0,-step]],q=[start],seen=new Set([key(start)]);
 function key(p){return Math.round((p.x-start.x)/step)+':'+Math.round((p.z-start.z)/step)+':'+Math.round(p.y*100);}
 for(let i=0;i<q.length;i++){const p=q[i];if(near(p,to))return p;for(const [dx,dz] of dirs){const r=moveInterior(layout,p,dx,dz);if(Math.hypot(r.x-p.x,r.z-p.z)<.15)continue;const k=key(r);if(seen.has(k))continue;seen.add(k);q.push(r);}}
 return null;
}
let goals=0;
for(const layout of Object.values(STORY_INTERIORS)){
 assert(interiorCanStand(layout,layout.entry.x,layout.entry.z,layout.entry.y));
 for(const [k,t] of Object.entries(layout.targets)){
  assert(interiorCanStand(layout,t.x,t.z,t.y),layout.id+' '+k);
  assert(find(layout,layout.entry,t),layout.id+' unable to reach '+k);
  assert(find(layout,t,layout.entry),layout.id+' unable to exit '+k);goals++;
  if(t.actor)assert(interiorCanStand(layout,t.actor.x,t.actor.z,t.actor.y),layout.id+' actor '+k);
 }
 const collision=moveInterior(layout,layout.entry,0,-20);
 assert(collision.z>=.44&&collision.contacts>0,layout.id+' exits through solid wall');
 assert(safeInteriorSave({v:1,id:layout.id,...layout.entry,yaw:0},layout));
 assert.equal(safeInteriorSave({v:1,id:layout.id,x:-50,z:20,y:0,yaw:0},layout),null);
}
const stair=STORY_INTERIORS.estate;
let p={x:4,z:6.5,y:0};const descent=[];
for(let i=0;i<84;i++){p=moveInterior(stair,p,0,.08);descent.push(p.y);}
assert(p.y===-2.6&&p.z>12.4,JSON.stringify(p));assert(new Set(descent).size>=15);
for(let i=0;i<84;i++)p=moveInterior(stair,p,0,-.08);
assert(Math.abs(p.y)<.001&&p.z<7.1,JSON.stringify(p));
let indoor=0;
for(const m of ACT_ONE)for(let i=0;i<m.steps.length;i++){const q=m.steps[i];if(interiorPlan(m.id,i,0)){indoor++;assert(!['drive','fight','vehicle','call'].includes(q.type));}}
assert.equal(indoor,13);assert.equal(goals,19);
assert.equal(interiorPlan(4,3),null); // Mario is explicitly outdoors.
const box=STORY_INTERIORS.depot.obstacles.find(o=>o.id==='freight-a');
assert(interiorBlocked(STORY_INTERIORS.depot,box.x,box.z,0));
assert(!interiorBlocked(STORY_INTERIORS.depot,box.x,box.z,0,{hidden:new Set([box.id])}));
console.log('Six interior sets: all authored objectives and exits reachable; 15 stair treads traversed, solid walls, item collision, valid bounded restore and outdoor mission identity', {indoor,goals});

// A fresh story wake uses the original bed pose only for rendering. Its actual
// capsule and serialized checkpoint are on accessible floor beside the bed.
const home=STORY_INTERIORS.home,bedside=home.wake.spawn;
assert(interiorCanStand(home,bedside.x,bedside.z,bedside.y));
assert.deepEqual(safeInteriorSave({v:1,id:'home',...bedside},home),bedside);
assert(moveInterior(home,bedside,-4,0).contacts>0,'bed must remain a solid obstacle');
for(const goal of [home.entry,home.targets['1:0'],home.targets['1:1']]){
 assert(find(home,bedside,goal),'wake handoff must reach every home objective and exit');
}
const sleeping=homeWakePose(home,0),sitting=homeWakePose(home,2.05),standing=homeWakePose(home,HOME_WAKE_DURATION);
assert(sleeping.pitch>1.5&&sleeping.y>0.5&&sitting.seat>.8);
assert.equal(standing.pitch,0);assert.equal(standing.seat,0);
assert.deepEqual([standing.x,standing.y,standing.z],[bedside.x,bedside.y,bedside.z]);
console.log('Fictional bedroom: safe wake checkpoint, collidable bed, complete room reachability, reclining/seated/standing pose transitions');

// Blocked or released movement may still leave requested player speed, but
// animation and footstep cadence must use actual capsule displacement.
const stopped=interiorMotionFrame({x:2,z:3},{x:2,z:3,heading:Math.PI/2,speed:3.5},1/60,0);
assert.equal(stopped.speed,0);assert.equal(stopped.travelled,0);assert(Math.abs(stopped.turnRate-8)<1e-9);
const flow=interiorMotionFrame({x:2,z:3},{x:2.04,z:3,heading:.12},.02,0);
assert(Math.abs(flow.speed-2)<1e-9&&Math.abs(flow.heading-.12)<1e-9);
const pause=interiorMotionFrame({x:2,z:3},{x:8,z:3,heading:2},.1,.1,true);
assert.equal(pause.speed,0);assert.equal(pause.dt,0);assert(Math.abs(pause.heading-.1)<1e-9);
console.log('Measured room footstep speed, bounded render yaw and paused pose passed');
