import assert from 'node:assert/strict';
import {OutdoorChallenge,ARENAS,parked,supportedOutdoorActivities} from '../outdoor_challenge_core.mjs';
import {chassisSpeed} from '../driving_core.mjs';
assert.deepEqual([...supportedOutdoorActivities].sort(),['SM12','SM14']);
assert.throws(()=>new OutdoorChallenge('SM07'),/unavailable/);
assert.throws(()=>new OutdoorChallenge('SM18'),/unavailable/);
const angle=(a)=>Math.atan2(Math.sin(a),Math.cos(a));
const steer=(a)=>Math.max(-1,Math.min(1,a));
const dt=1/60;
let finishes=0;
const race=new OutdoorChallenge('SM14',{onComplete:()=>finishes++});
assert.equal(race.car.kind,'sedan');
assert.equal(race.stage,0);
assert.ok(!parked({x:ARENAS.SM14.park.x,y:ARENAS.SM14.park.y,heading:0,vx:3},ARENAS.SM14.park),'a moving car cannot finish');
assert.ok(!parked({x:ARENAS.SM14.park.x,y:ARENAS.SM14.park.y,heading:Math.PI/2,vx:0},ARENAS.SM14.park),'crosswise parking fails');
for(let i=0;i<60*180&&!race.finished;i++){
 const t=race.stage<race.arena.gates.length?race.arena.gates[race.stage]:race.arena.park;
 const dx=t.x-race.car.x,dy=t.y-race.car.y,d=Math.hypot(dx,dy);
 const diff=angle(Math.atan2(dy,dx)-race.car.heading),sp=chassisSpeed(race.car);
 const targetSpeed=race.stage===race.arena.gates.length?Math.min(4,d*.8):6;
 const input={steer:steer(2.5*diff),throttle:sp<targetSpeed-.12?.35:0,handbrake:sp>targetSpeed+.2};
 if(race.stage===race.arena.gates.length&&d<.9){input.steer=0;input.throttle=0;input.handbrake=true;}
 race.tick(dt,input);
}
assert.ok(race.finished?.success,'genuine continuous driving can finish');
assert.equal(race.stage,5);
assert.ok(parked(race.car,race.arena.park));
assert.equal(race.collisions,0);
assert.ok(race.finished.score>800);
assert.equal(finishes,1);
race.tick(10,{throttle:1});assert.equal(finishes,1,'finish callback is one-shot');
race.restart();assert.equal(race.stage,0);assert.equal(race.finished,null);
const plow=new OutdoorChallenge('SM12',{onComplete:()=>finishes++});
plow.setBlade(false);
for(let i=0;i<600;i++)plow.tick(dt,{throttle:.2});
assert.equal(plow.coverage,0,'raised blade clears nothing');
plow.restart();
assert.equal(plow.car.kind,'plow');
const route=[{x:23,y:-4.5},{x:-28,y:-1.5,reverse:true},{x:23,y:-1.5},{x:-28,y:1.5,reverse:true},{x:23,y:1.5},{x:-28,y:4.5,reverse:true},{x:23,y:4.5}];
let stage=0;
for(let i=0;i<60*300&&!plow.finished;i++){
 const t=route[Math.min(stage,route.length-1)],dx=t.x-plow.car.x,dy=t.y-plow.car.y,d=Math.hypot(dx,dy),reverse=!!t.reverse;
 const heading=Math.atan2(dy,dx)+(reverse?Math.PI:0),diff=angle(heading-plow.car.heading),sp=chassisSpeed(plow.car),targetSpeed=Math.min(4,d*.9);
 const input={steer:steer((reverse?-1:1)*2.5*diff),throttle:!reverse&&sp<targetSpeed-.12?.5:0,brake:reverse&&sp<targetSpeed-.12?.65:0,handbrake:sp>targetSpeed+.2};
 if(d<.35){input.throttle=0;input.brake=0;input.handbrake=true;if(sp<.3&&stage<route.length-1)stage++;}
 const previous=plow.coverage,backing=plow.car.vx<-.1;
 plow.tick(dt,input);
 if(backing&&plow.car.vx<.2)assert.equal(plow.coverage,previous,'reversing cannot erase snow');
}
assert.ok(plow.finished?.success,'actual driving and blade coverage complete');
assert.ok(plow.coverage>=.85);
assert.equal(plow.collisions,0);assert.ok(chassisSpeed(plow.car)<.5);
assert.equal(finishes,2);
const wall=new OutdoorChallenge('SM14');
for(let i=0;i<300;i++)wall.tick(dt,{throttle:1,steer:1});
for(let i=0;i<1600&&wall.collisions===0;i++)wall.tick(dt,{throttle:1});
assert.ok(wall.collisions>0,'colliding with arena wall counts');
assert.ok(wall.car.x<wall.arena.limits.maxX&&wall.car.x>wall.arena.limits.minX&&wall.car.y<wall.arena.limits.maxY&&wall.car.y>wall.arena.limits.minY,'arena boundary holds');
const frameResult=rate=>{const a=new OutdoorChallenge('SM14');for(let i=0;i<rate*3;i++)a.tick(1/rate,{throttle:.3,steer:.05});return a};
const a=frameResult(20),b=frameResult(144);
assert.ok(Math.abs(a.car.x-b.car.x)<1e-6&&Math.abs(a.car.y-b.car.y)<1e-6);
assert.equal(a.controller.steps,180);assert.equal(b.controller.steps,180);
console.log('Outdoor activities: actual shared solver demonstrated both complete courses, isolated state, single success callback, blade and reverse logic, boundary collision, deterministic frame rates and safe parking.');
console.log('SM14 result',race.finished??'first result delivered; reset checked');console.log('SM12 result',plow.finished);
