// Flight physics: every type takes off, cruises, stalls, recovers, turns and lands like an aircraft of its size.
import assert from 'node:assert/strict';
import * as F from '../flight_core.mjs';
const env = {ground: () => 0}, dt = 1 / 60, ids = Object.keys(F.TYPES);
const fly = (a, s, inp) => { let ev = {}; for (let i = 0; i < s * 60 && !a.crashed; i++) { const r = F.stepAircraft(a, typeof inp === 'function' ? inp(a, i / 60) : inp, dt, env); if (r.touchdown > (ev.touchdown || 0)) ev.touchdown = r.touchdown; if (r.crash) ev.crash = r.crash; } return ev; };
const deg = 57.2958;
assert.ok(ids.length >= 10, 'ten or more types');
// Sources give stall speeds near these (knots, landing flaps): 172 about 43-48, King Air 350 about 81, 737-800 about 108-115.
assert.ok(Math.abs(F.TYPES.skylark.vs0 * F.KT - 45) < 5); assert.ok(Math.abs(F.TYPES.narrow738.vs0 * F.KT - 109) < 8);
for (const id of ids) {
  const T = F.TYPES[id];
  { // stands still on its wheels
    const a = F.createAircraft(id, 0, 0, 0, 1); fly(a, 5, {}); assert.ok(a.onGround && !a.crashed && Math.hypot(...a.v) < .3, id + ' parked'); assert.ok(Math.hypot(a.x, a.y) < 1, id + ' rolls away'); }
  { // takes off within the longest runway, and not before it has the speed
    const a = F.createAircraft(id, 0, 0, 0, 0, {flaps: T.noFlaps ? 0 : .45}); let off = null, vOff = 0;
    fly(a, 70, p => { if (off == null && !p.onGround && p.z > T.h + 3) { off = p.x; vOff = p.airspeed; } return {throttle: 1, flaps: .45, gear: p.z < 40, pitch: p.airspeed > T.vr || off != null ? (F.angles(p.q).pitch < .16 ? .5 : 0) : 0}; });
    assert.ok(!a.crashed && off > 60 && off < 2100, `${id} takeoff run ${off}`); assert.ok(vOff > T.vs0, id + ' flew too slowly'); assert.ok(a.z > 180, id + ' climbs: ' + a.z); assert.ok(Math.abs(a.y) < off * .1, id + ' tracks straight'); }
  { // holds height on the wing, hands off stays level
    const a = F.createAircraft(id, 0, 0, 600, 0, {speed: T.vs * 1.7, throttle: .6, gear: 0}); fly(a, 60, p => ({throttle: .6, gear: false, ...F.holdStick(p, {z: 600, heading: 0})})); assert.ok(Math.abs(a.z - 600) < 15, id + ' height ' + a.z);
    fly(a, 15, {throttle: .6, gear: false}); const e = F.angles(a.q); assert.ok(Math.abs(e.bank) < .1 && Math.abs(a.z - 600) < 120, `${id} hands off ${a.z} ${e.bank}`); }
  { // turning radius obeys r = v² / (g tan bank)
    const a = F.createAircraft(id, 0, 0, 900, 0, {speed: T.vs * 1.9, throttle: .7, gear: 0}), hold = p => { const e = F.angles(p.q); return {throttle: .7, gear: false, roll: Math.max(-1, Math.min(1, (.6 - e.bank) * 2 - p.w[0] * .4)), pitch: Math.max(-.4, Math.min(.6, -p.v[2] * .08 + p.w[1]))}; };
    fly(a, 8, hold); let h0 = F.angles(a.q), sum = 0, last = h0.heading, v = 0; for (let i = 0; i < 360; i++) { F.stepAircraft(a, hold(a), dt, env); const h = F.angles(a.q).heading; sum += Math.atan2(Math.sin(h - last), Math.cos(h - last)); last = h; v += Math.hypot(a.v[0], a.v[1]) / 360; }
    const rate = -sum / 6, want = F.G * Math.tan(.6) / v; assert.ok(rate > want * .6 && rate < want * 1.4, `${id} turn ${rate} want ${want}`); }
  { // stalls when slow, sinks, and flies again when the nose goes down
    const a = F.createAircraft(id, 0, 0, 2500, 0, {speed: T.vs * 1.4, throttle: 0, gear: 0}); let st = 0, vStall = 0; fly(a, 30, p => { if (p.stall > .5 && !vStall) vStall = p.airspeed; st = Math.max(st, p.stall); return {throttle: 0, gear: false, pitch: st > .9 ? 1 : .8}; });
    assert.ok(st > .8, id + ' never stalled'); assert.ok(vStall < T.vs * 1.45, id + ' stalled fast'); assert.ok(a.z < 2400, id + ' sinks'); fly(a, 14, p => { const e = F.angles(p.q); return {throttle: 1, gear: false, pitch: p.airspeed < T.vs * 1.35 ? -.5 : .25, roll: Math.max(-1, Math.min(1, -e.bank * 2))}; }); assert.ok(!a.crashed && a.stall < .3, id + ' recovers'); }
  { // lands: down a 3 degree path, flare, wheels, brakes
    const v = T.vapp, a = F.createAircraft(id, 0, 0, 120, 0, {speed: v, throttle: .35, flaps: 1, gear: 1}); let down = null, thr = .3; a.v[2] = -v * .052;
    const ev = fly(a, 110, p => { if (p.wheels[1] + p.wheels[2] > 0 && down == null) down = p.x; if (down != null) return {throttle: 0, brake: .8, flaps: 1, gear: true, pitch: T.tail && p.airspeed < T.vs * .8 ? .3 : 0};
      const agl = p.z - T.h, flare = agl < T.h * 2.4 + 5, e = F.angles(p.q), sink = flare ? -.6 - agl * .1 : -v * .055; thr = Math.max(0, Math.min(1, thr + (v - p.airspeed) * .01 * dt * 6 - (p.airspeed - v) * .002)); return {throttle: flare ? 0 : thr, flaps: 1, gear: true, pitch: Math.max(-.6, Math.min(.8, (sink - p.v[2]) * .22 + p.w[1] * .8)), roll: Math.max(-1, Math.min(1, -e.bank * 2))}; });
    assert.ok(down != null && !a.crashed, `${id} landed: ${ev.crash} z ${a.z}`); assert.ok(ev.touchdown < 3.5, `${id} touchdown ${ev.touchdown}`); assert.ok(Math.hypot(...a.v) < 3, id + ' stops'); assert.ok(a.x - down < 1900, `${id} landing roll ${a.x - down}`); assert.ok(a.health > 95); }
}
{ // the aerobatic one loops and rolls; the airliner does not
  const a = F.createAircraft('comet', 0, 0, 900, 0, {speed: 85, throttle: 1}); let inv = false; fly(a, 14, p => { if (F.rotate(p.q, [0, 0, 1])[2] < -.8) inv = true; return {throttle: 1, pitch: .7}; }); assert.ok(inv && !a.crashed, 'loop');
  const b = F.createAircraft('comet', 0, 0, 900, 0, {speed: 80, throttle: 1}); let roll = 0; fly(b, 2, p => { roll += p.w[0] * dt; return {throttle: 1, roll: 1}; }); assert.ok(roll > 2 * Math.PI, 'fast roll');
  const c = F.createAircraft('narrow738', 0, 0, 900, 0, {speed: 120, throttle: .6, gear: 0}); roll = 0; fly(c, 2, p => { roll += p.w[0] * dt; return {throttle: .6, roll: 1, gear: false}; }); assert.ok(roll < 1.6, 'an airliner rolls slowly'); }
{ // hitting things
  const a = F.createAircraft('skylark', 0, 0, 120, 0, {speed: 50, throttle: 1}); assert.ok(fly(a, 20, {pitch: -1, throttle: 1}).crash, 'dive into the ground');
  const w = F.createAircraft('skylark', 0, 0, 20, 0, {speed: 35}); let why; for (let i = 0; i < 3000 && !why; i++) why = F.stepAircraft(w, {throttle: 0}, dt, {ground: () => 0, water: () => true}).crash; assert.ok(why, 'water');
  const s = F.createAircraft('envoy', 0, 0, 60, 0, {speed: 90, throttle: .6}); why = null; for (let i = 0; i < 600 && !why; i++) why = F.stepAircraft(s, {throttle: .6}, dt, {ground: () => 0, solid: x => x > 200}).crash; assert.match(why, /solid/);
  const e = F.createAircraft('skylark', 0, 0, 500, 0, {speed: 50, engine: false}); fly(e, 25, p => ({throttle: 1, pitch: p.airspeed < 34 ? -.15 : 0})); assert.ok(!e.crashed && e.z > 180 && e.z < 495, 'glides without an engine: ' + e.z); }
{ // step size does not change the flight much
  const r = [1 / 120, 1 / 20].map(h => { const a = F.createAircraft('regent', 0, 0, 600, 0, {speed: 90, throttle: .7, gear: 0}); for (let t = 0; t < 20; t += h) F.stepAircraft(a, {throttle: .7, gear: false, roll: t < 1 ? .5 : 0}, h, env); return a; }); assert.ok(Math.hypot(r[0].x - r[1].x, r[0].y - r[1].y) < 60, 'frame rate'); }
console.log(`flight ok: ${ids.length} types take off, turn, stall, recover and land`);
// Fully integrated aircraft pose: visible suspension uses current strut
// projection rather than the previous substep's penetration.
for(const id of ids){
 const a=F.createAircraft(id,0,0,0,.5);fly(a,4,{});
 const u=F.rotate(a.q,[0,0,1])[2],travel=F.wheelTravel(a,env.ground);
 for(const [i,r] of F.wheelPoints(F.TYPES[id]).entries()){
  const w=F.rotate(a.q,r),before=a.z+w[2],after=before+travel[i]*u;
  assert.ok(after>=-1e-7,id+' visual gear cannot penetrate support');
  if(before<0)assert.ok(Math.abs(after)<1e-7,id+' compresses to actual contact plane');
 }
}
// All 11 civilian game airframes: ordinary ground inputs, braking and
// stationary assisted pushback. Aircraft-model weights and air mechanics unchanged.
for(const id of ids){
 const a=F.createAircraft(id,0,0,0,0),run=(seconds,controls,yaw=0,world=env)=>{
   for(let i=0;i<seconds*60;i++){
      const c=F.groundPower(a,{...controls,steer:yaw},dt);
      F.stepAircraft(a,{...c,yaw},dt,world);
      if(a.pushback)assert.ok(a.onGround&&Math.abs(F.signedGroundSpeed(a))<2.6,id+' pushback grounded and bounded');
   }
 };
 const reverse=F.createAircraft(id,0,0,0,0);
 for(let i=0;i<60;i++)F.stepAircraft(reverse,F.groundPower(reverse,{reverse:true},dt),dt,env);
 assert.ok(reverse.pushback&&reverse.x<-.4,id+' R immediately after boarding');
 assert.equal(F.groundPower(reverse,{reverse:true,brake:1},dt).pushback,false,id+' brake overrides R');
 reverse.v=[5,0,0];reverse.throttle=1;reverse.pushback=false;
 const stopping=F.groundPower(reverse,{reverse:true},dt);
 assert.ok(!stopping.pushback&&stopping.brake&&stopping.throttle===0,id+' brake before reversing');
 run(3,{});
 const start=a.x;run(5,{backward:1});
 assert.ok(a.pushback&&a.x<start-6,id+' backs up');assert.ok(a.health===100,id+' backing safely');
 run(3,{brake:1});assert.ok(!a.pushback&&Math.abs(F.signedGroundSpeed(a))<.07,id+' reverse brakes');
 const h=F.angles(a.q).heading,x=a.x,y=a.y;
 run(5,{forward:1},.5);assert.ok(Math.hypot(a.x-x,a.y-y)>3&&F.signedGroundSpeed(a)>1,id+' taxi forward');
 assert.ok(Math.abs(F.angles(a.q).heading-h)>.13&&!a.crashed&&a.health===100,id+' ground steering');
 run(8,{brake:1});assert.ok(Math.hypot(a.v[0],a.v[1])<.25,id+' taxi brakes');
 const forward=F.createAircraft(id,0,0,200,0,{speed:45,gear:1,throttle:0});
 for(let i=0;i<60;i++){const c=F.groundPower(forward,{backward:1},dt);assert.ok(!c.pushback);F.stepAircraft(forward,{...c,pushback:true},dt,env);assert.ok(!forward.pushback,id+' no airborne pushback');}
 const blocked=F.createAircraft(id,0,0,0,0);fly(blocked,3,{});
 const wall=-F.TYPES[id].len*.5-.6,obstacle={ground:()=>0,solid:x=>x<wall};
 for(let i=0;i<360;i++)F.stepAircraft(blocked,{...F.groundPower(blocked,{backward:1},dt)},dt,obstacle);
 assert.ok(blocked.x>-.65&&blocked.onGround&&blocked.health===100,id+' obstacle-safe reverse '+blocked.x);
}
console.log('Taxi, brake, steering, stationary pushback, obstacle inhibition and airborne rejection passed for all 11 types.');

// Player comfort layer: commands remain forces through the same native sim.
for(const id of ['skylark','envoy','narrow738']){
 const T=F.TYPES[id],a=F.createAircraft(id,0,0,600,0,{speed:T.vs*1.7,throttle:.62,gear:0});
 const assisted=(seconds,inp,plane=a,rec)=>{
   let impact=0;for(let t=0;t<seconds;t+=dt){const cmd=typeof inp==='function'?inp(plane):inp;
     const o=F.stepAircraft(plane,F.gameFlightAssist(plane,cmd,{agl:plane.z-T.h}),dt,env);
     impact=Math.max(impact,o.touchdown||0);assert.ok(!o.crash,id+' assisted crash: '+o.crash);if(rec)rec(plane);
   }return impact;
 };
 assisted(4,{roll:1,throttle:.62,gear:false});const bank=F.angles(a.q).bank;
 assert.ok(bank>.40&&bank<.67,id+' bounded bank');
 assisted(5,{throttle:.62,gear:false});assert.ok(Math.abs(F.angles(a.q).bank)<.08&&Math.abs(a.z-600)<25,id+' released bank and climb level');
 const l=F.createAircraft(id,0,0,18+T.h,0,{speed:T.vapp*1.1,throttle:.24,flaps:1,gear:1});l.v[2]=-2;
 const impact=assisted(30,p=>p.onGround?{throttle:0,brake:1,gear:true,flaps:1}:{throttle:.24,pitch:-1,gear:true,flaps:1},l);
 assert.ok(l.onGround&&!l.crashed&&l.health===100&&impact>0&&impact<2.4,id+' bounded assisted touchdown '+impact);
 const direct={pitch:1,roll:1,assist:false};assert.equal(F.gameFlightAssist(a,direct),direct,'raw controls remain unchanged');
}
{const T=F.TYPES.comet,a=F.createAircraft('comet',0,0,700,0,{speed:T.vapp,throttle:.5});const cmd={pitch:1,roll:1,assist:true};assert.equal(F.gameFlightAssist(a,cmd),cmd,'aerobatic response unchanged');}
{const a=F.createAircraft('skylark',0,0,0,0);for(let t=0;t<20;t+=dt){const c=F.groundPower(a,{forward:1,taxiLimit:true},dt);F.stepAircraft(a,c,dt,env);}
 assert.ok(F.signedGroundSpeed(a)>3&&F.signedGroundSpeed(a)<10&&a.health===100&&a.onGround,'taxi governor');}
// Reproduce the short landed roll from the actual runway smoke without
// depending on rendering. A player comfort brake remains a loaded-tire
// force, unlike an instant stop. Low-speed taxi/reverse uses native braking.
for(const wind of [[0,0,0],[-2,1,0],[2,-1,0]]){
 const run=comfortBrake=>{
  const T=F.TYPES.skylark,a=F.createAircraft('skylark',0,0,18+T.h,0,{speed:T.vapp*1.1,throttle:.24,flaps:1,gear:1});
  const world={ground:()=>0,wind};a.v[2]=-2;
  for(let n=0;!a.onGround&&n<3000;n++)F.stepAircraft(a,F.gameFlightAssist(a,{...F.groundPower(a,{},dt),pitch:-.85,flaps:1,gear:true},{agl:a.z-T.h}),dt,world);
  assert.ok(a.onGround&&!a.crashed&&a.health===100);
  const start=a.x,speed=F.signedGroundSpeed(a);let low=Infinity;
  for(let n=0;n<480;n++){F.stepAircraft(a,{...F.groundPower(a,{brake:1},dt),comfortBrake,gear:true,flaps:1},dt,world);low=Math.min(low,F.signedGroundSpeed(a));}
  assert.ok(a.onGround&&!a.crashed&&a.health===100&&low>-.35);
  const u=F.rotate(a.q,[0,0,1])[2],travel=F.wheelTravel(a,world.ground);
  F.wheelPoints(T).forEach((r,i)=>assert.ok(a.z+F.rotate(a.q,r)[2]+travel[i]*u>=-1e-7,'visual wheel at/above support'));
  return {speed,final:Math.abs(F.signedGroundSpeed(a)),distance:a.x-start};
 };
 const native=run(false),assisted=run(true);
 assert.equal(native.speed,assisted.speed,'airborne behavior unchanged');
 assert.ok(native.final>10&&assisted.final<.35&&assisted.distance>60&&assisted.distance<native.distance*.85,'progressive loaded-wheel comfort stop');
 console.log('Game landing stop comparison',JSON.stringify({wind,native,assisted}));
}
// Optional brake assist must not change airborne or raw-mode aircraft.
for(const id of ['skylark','narrow738','comet']){
 const a=F.createAircraft(id,0,0,600,0,{speed:55,gear:1}),b=structuredClone(a);
 F.stepAircraft(a,{brake:1,comfortBrake:true,throttle:0},dt,env);
 F.stepAircraft(b,{brake:1,comfortBrake:false,throttle:0},dt,env);
 assert.deepEqual(a,b,id+' no airborne brake force');
 const c=F.createAircraft(id,0,0,0,0,{speed:10}),d=structuredClone(c);
 F.stepAircraft(c,{brake:1,comfortBrake:true,assist:false,throttle:0},dt,env);
 F.stepAircraft(d,{brake:1,comfortBrake:false,assist:false,throttle:0},dt,env);
 assert.deepEqual(c,d,id+' raw brake unchanged');
}
