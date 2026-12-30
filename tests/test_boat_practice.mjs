import assert from 'node:assert/strict';
import {BoatPractice,supportedBoatActivities} from '../boat_practice.mjs';
const sim=new BoatPractice();
assert(supportedBoatActivities.has('SM07'));
for(let i=0;i<60*6;i++)sim.tick(1/60,{forward:1});
assert(sim.speed>4&&sim.speed<7);assert(sim.y>20);assert.equal(sim.stage,1);
for(let i=0;i<60*4;i++)sim.tick(1/60,{brake:true});
assert(sim.speed<.2);
const drive=rate=>{
 const b=new BoatPractice();
 for(let i=0;i<rate*140&&!b.finished;i++){
  const target=b.target,dx=target.x-b.x,dy=target.y+(b.stage<b.course.gates.length?3:0)-b.y,dist=Math.hypot(dx,dy);
  const turn=Math.atan2(Math.sin(Math.atan2(dy,dx)-b.heading),Math.cos(Math.atan2(dy,dx)-b.heading));
  b.tick(1/rate,{forward:b.stage===b.course.gates.length&&dist<4?0:Math.abs(turn)>.65?.45:dist<10?.55:1,
   steer:Math.abs(turn*2.8)>.13?Math.max(-1,Math.min(1,turn*2.8)):0,brake:b.stage===b.course.gates.length&&dist<3.5});
 }return b;
};
const b=drive(60);assert(b.finished?.success,JSON.stringify(b));assert.equal(b.stage,5);assert.equal(b.contacts,0);assert(b.finished.score>700);
const slow=drive(10);assert(slow.finished?.success&&slow.contacts===0,'slow render cadence still completes via actual analog input');
const blocked=new BoatPractice();blocked.x=-6;blocked.y=17;
for(let i=0;i<60*6;i++)blocked.tick(1/60,{forward:1});
assert(blocked.contacts>0);assert.equal(blocked.stage,0);
const quit=new BoatPractice();for(let i=0;i<60*151;i++)quit.tick(1/60,{});assert.equal(quit.finished.success,false);
const stepA=new BoatPractice(),stepB=new BoatPractice();
for(let i=0;i<20*6;i++)stepA.tick(1/20,{forward:.7,steer:.2});
for(let i=0;i<144*6;i++)stepB.tick(1/144,{forward:.7,steer:.2});
assert(Math.hypot(stepA.x-stepB.x,stepA.y-stepB.y)<1e-7);
console.log('Boat practice: ordered buoy gates, continuous pilot trace, no-contact score, hull stop, damping and fixed timestep passed',b.finished);
