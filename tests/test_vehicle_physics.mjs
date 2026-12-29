// Vehicle handling (vehicle_physics.js): acceleration, top speed, braking, steering direction, weight
// transfer, handbrake drift, stability, classes, collisions and damage, frame-rate independence.
import {createVehicle, stepVehicle, CLASSES, bump} from '../vehicle_physics.js';
import assert from 'node:assert/strict';
const DT = 1 / 60, open = () => false;
const drive = (v, inp, secs, solid = open, dt = DT) => { let imp = 0; for (let t = 0; t < secs; t += dt) imp = Math.max(imp, stepVehicle(v, inp, dt, solid).impact); return imp; };
const kmh = v => Math.abs(v.vx) * 3.6;

// 0-100 km/h: a sedan in roughly 7-12 s, a hatch slower than... a van slower than a sedan, a bus much slower.
const t100 = kind => { const v = createVehicle(kind); let t = 0; while (kmh(v) < 100 && t < 60) { stepVehicle(v, {throttle: 1}, DT, open); t += DT; } return t; };
const sedan = t100('sedan'), van = t100('van'), bus = t100('bus');
assert.ok(sedan > 6 && sedan < 13, 'sedan 0-100 ' + sedan.toFixed(1)); assert.ok(van > sedan, 'van slower'); assert.ok(bus >= 60 || bus > van * 1.5, 'bus much slower');
// Top speed is capped.
let v = createVehicle('sedan'); drive(v, {throttle: 1}, 60); assert.ok(v.vx <= CLASSES.sedan.maxSpeed + .5, 'top speed ' + v.vx);
// Braking from 50 km/h stops in 9-16 m (real cars ~12 m on dry asphalt incl. no reaction time).
v = createVehicle('sedan'); v.vx = 50 / 3.6; const x0 = v.x; let t = 0; while (v.vx > .01 && t < 10) { stepVehicle(v, {brake: 1}, DT, open); t += DT; }
assert.ok(v.x - x0 > 8 && v.x - x0 < 17, 'braking distance ' + (v.x - x0).toFixed(1)); assert.ok(Math.abs(v.vx) < .05, 'stops');
// Holding brake when stopped reverses; reverse is slow.
drive(v, {brake: 1}, 4); assert.ok(v.vx < -2 && v.vx > -9.5, 'reverse ' + v.vx); assert.ok(v.reversing);
// Braking moves weight forward: the nose dips (pitch < 0 means nose down in our convention? ax < 0 -> pitch > 0).
v = createVehicle('suv'); v.vx = 20; drive(v, {brake: 1}, .4); assert.ok(v.pitch > .01, 'nose dives under braking: ' + v.pitch);
// Steering: positive steer turns left (heading increases) and the body rolls toward the outside.
v = createVehicle('sedan'); v.vx = 12; drive(v, {throttle: .3, steer: 1}, 1); assert.ok(v.heading > .3, 'turns left ' + v.heading); assert.ok(v.roll !== 0);
// Steady fast cornering stays stable (does not spin): yaw rate bounded, slide small.
v = createVehicle('sedan'); v.vx = 22; drive(v, {throttle: .5, steer: .3}, 4); assert.ok(Math.abs(v.r) < 1.2 && Math.abs(v.vy) < 3, 'stable corner r=' + v.r.toFixed(2) + ' vy=' + v.vy.toFixed(2));
// Handbrake at speed with steering kicks the tail out: big slide and yaw (a drift).
v = createVehicle('sedan'); v.vx = 18; drive(v, {steer: 1, handbrake: true}, .8); assert.ok(Math.abs(v.vy) > 1.5 && v.slip > .15, 'handbrake drift vy=' + v.vy.toFixed(2) + ' slip=' + v.slip.toFixed(2));
// Classes differ: a van rolls more than a hatch in the same corner.
const rollOf = kind => { const q = createVehicle(kind); q.vx = 14; drive(q, {throttle: .3, steer: .6}, 1.5); return Math.abs(q.roll); };
assert.ok(rollOf('van') > rollOf('hatch'), 'van rolls more');
// Collisions: driving into a wall stops the car, bounces back, damages it; a wrecked car will not drive.
v = createVehicle('sedan'); v.vx = 15; const wall = (x) => x > 10; const imp = drive(v, {throttle: 1}, 2, (x) => wall(x));
assert.ok(imp > 10 && v.health < 100 && v.x < 10, 'crash: impact ' + imp.toFixed(1) + ' health ' + v.health.toFixed(0));
assert.ok(v.health > 80, 'a ~34 mph wall hit is a dent, not a wreck: health ' + v.health.toFixed(0));
v = createVehicle('sedan'); v.vx = 25; drive(v, {throttle: 1}, 2, (x) => x > 10 && 'soft');
assert.ok(v.health === 100 && v.x < 10.5, 'a kerb stops the car without damage: health ' + v.health.toFixed(0));
v = createVehicle('sedan'); v.health = 0; drive(v, {throttle: 1}, 3); assert.equal(v.vx, 0, 'wrecked car does not drive');
v = createVehicle('sedan'); bump(v, -2, 0, 10); assert.ok(v.vx > 0 && v.health < 100, 'bumped');
// A car whose corner already touches a parked car can drive clear of it, but not through a wall in front.
const parkedBox = (x, y) => x > -3 && x < -1.5 && y < -.8; v = createVehicle('pickup'); drive(v, {throttle: 1}, 2, parkedBox);
assert.ok(v.x > 5 && v.health === 100, 'drives clear of a parked car it touches: x ' + v.x.toFixed(1));
v = createVehicle('pickup'); drive(v, {throttle: 1}, 3, (x, y) => parkedBox(x, y) || x > 6); assert.ok(v.x < 6, 'still stopped by a wall');
// Gears and revs climb with speed for the engine sound.
v = createVehicle('sedan'); drive(v, {throttle: 1}, 15); assert.ok(v.gear >= 3 && v.rpm > .2 && v.rpm <= 1, 'gear ' + v.gear + ' rpm ' + v.rpm);
// Frame-rate independence (internal 120 Hz sub-steps): distance after 6 s differs < 2% between 20 and 60 fps.
const dist = dt => { const q = createVehicle('sedan'); drive(q, {throttle: 1, steer: .2}, 6, open, dt); return Math.hypot(q.x, q.y); };
assert.ok(Math.abs(dist(1 / 20) - dist(1 / 60)) / dist(1 / 60) < .02, 'frame rate independent');
console.log(`Vehicle physics tests passed (sedan 0-100 ${sedan.toFixed(1)} s, van ${van.toFixed(1)} s): accel, top speed, braking, reverse, pitch, steering, stable cornering, handbrake drift, class roll, crashes/damage, gears, frame rate`);

// Same input and road, but with each trim's actual tuning and wheelbase.
import {BODIES} from '../car_core.mjs';
function trial(name,dt){
  const s=BODIES[name],c=createVehicle('sedan');
  const dims={len:s.len,width:s.width,tune:{...CLASSES.sedan,...s.tune,wheelbase:s.wb,h:s.height*.35}};
  let time=0;
  while(c.speed<27.78 && time<12){stepVehicle(c,{throttle:1},dt,open,dims);time+=dt;}
  assert.ok(time<12);
  for(let i=0;i<55/dt;i++)stepVehicle(c,{throttle:1,steer:Math.sin(i*dt)*.018},dt,open,dims);
  assert.ok(c.speed>45 && c.speed<s.tune.maxSpeed+1 && Number.isFinite(c.heading));
  return time;
}
for(const [street,sport] of [['summit','summitR'],['regent','regentS'],['seneca','senecaRS'],['strada','stradaSV']]){
  const t=trial(sport,1/60);
  assert.ok(t<trial(street,1/60));
  assert.ok(Math.abs(trial(sport,1/30)-t)<.05);
}
import {highwayHalf} from '../vehicle_physics.js';
assert.equal(highwayHalf({highway:'motorway',lanes:'2'}),3.3);
assert.equal(highwayHalf({highway:'motorway_link',lanes:'1'}),1.65);
assert.equal(highwayHalf({highway:'trunk',bridge:'yes',width:'10'}),5);
assert.equal(highwayHalf({highway:'motorway',tunnel:'yes'}),0);
assert.equal(highwayHalf({highway:'footway'}),0);

// Every production profile should be plausible and able to reach city speeds.
for(const [id,s] of Object.entries(BODIES))if(s.make){
  const car=createVehicle(s.kind),dims={...s,tune:{...CLASSES[s.kind],...s.tune,wheelbase:s.wb,h:s.height*.35}};
  assert.ok(s.tune.mass>850&&s.tune.mass<3400,id+' curb mass '+s.tune.mass);
  for(let i=0;i<300;i++)stepVehicle(car,{throttle:1},1/30,open,dims);
  assert.ok(car.speed>20&&car.speed<100,id+' launch '+car.speed);
  car.vx=40;car.vy=car.r=car.steer=0;
  let slide=0;
  for(let i=0;i<180;i++){
    stepVehicle(car,{throttle:.25,steer:i<30?1:0},1/60,open,dims);
    slide=Math.max(slide,Math.abs(car.vy));
  }
  assert.ok(car.heading>.045&&car.heading<.45&&slide<3&&Math.abs(car.r)<.02,id+' highway release '+[car.heading,slide,car.r]);
}

// The old roadAt() gate treated everything beyond an AI centreline as a
// wall, even a painted parking lot or a 12 cm curb. Exercise the same
// production contact predicate throughout a real driving simulation.
import {vehicleGroundContact,vehicleContains} from '../vehicle_physics.js';
const env={
 loaded:(x,y)=>x<50,
 vehicleGroundAt:(x,y,z)=>x>=5&&x<9?.28:x>=9&&x<22?.12:0.16,
 railBlocks:()=>false,waterAt:(x,y)=>x>=35?{level:1.2}:null,
 colliderHit:(x,y,z,r)=>x>=28&&x<29, // actual wall
};
v=createVehicle('sedan');v.z=env.vehicleGroundAt(0,0);
const contact=(x,y)=>vehicleGroundContact(x,y,v,env);
for(let i=0;i<250;i++){stepVehicle(v,{throttle:.45},DT,contact);v.z=env.vehicleGroundAt(v.x,v.y);}
assert.ok(v.x>12&&v.health===100,'drive across curb into parking lot '+v.x);
for(let i=0;i<600;i++){stepVehicle(v,{throttle:.6},DT,contact);v.z=env.vehicleGroundAt(v.x,v.y);}
assert.ok(v.x<28,'actual wall still blocks');
const origin={x:0,y:0,z:.16};
assert.equal(vehicleGroundContact(8,2,origin,env),false);
assert.equal(vehicleGroundContact(15,2,origin,env),false);
assert.equal(vehicleGroundContact(36,2,origin,env),'soft');
assert.equal(vehicleGroundContact(51,2,origin,env),true);
assert.equal(vehicleGroundContact(28,0,origin,env),true);
assert.equal(vehicleGroundContact(3,0,origin,{...env,railBlocks:()=>true}),true);
assert.equal(vehicleGroundContact(3,0,origin,{...env,vehicleGroundAt:()=>5}),true);
assert.equal(vehicleGroundContact(36,0,{...origin,z:6},{...env,vehicleGroundAt:()=>6}),false,'road deck above river remains passable');
assert.equal(vehicleContains({x:0,y:0,heading:0},{len:4.8,width:1.8},0,1.3),false,'no phantom circle in adjacent lane');
assert.equal(vehicleContains({x:0,y:0,heading:0},{len:12.2,width:2.55},5.8,0),true,'bus actually blocks along its full visible length');
console.log('Parking, sidewalk, obstacle, water, grade and actual traffic-footprint regression tests passed');

// Handbrake must keep braking through the last half metre per second.
for(const hz of [20,60,144])for(const sign of [-1,1]){
 const parked=createVehicle('sedan');
 parked.vx=sign*.45;
 drive(parked,{handbrake:true},2,open,1/hz);
 assert.ok(Math.abs(parked.x)<.06 && parked.vx===0,'parking creep '+hz+' '+parked.x);
 drive(parked,{throttle:1},1,open,1/hz);
 assert.ok(parked.vx>1,'brake releases');
}

const stop=createVehicle('sedan');
stop.vx=10;
for(let i=0;i<120&&stop.vx>0;i++)stepVehicle(stop,{brake:1},DT,open);
assert.equal(stop.vx,0);
drive(stop,{brake:1},.15);
assert.equal(stop.vx,0);
drive(stop,{brake:1},.25);
assert.ok(stop.vx<0);
const shift=createVehicle('sedan');
for(const speed of [14.1,13.99,14.02,13.9]){
 shift.vx=speed;
 stepVehicle(shift,{},DT,open);
 assert.equal(shift.gear,3);
}
shift.vx=13;
stepVehicle(shift,{},DT,open);
assert.equal(shift.gear,2);
