// The Rochester airport: measured layout, ground, taxi routes, and a day of traffic without stops or collisions.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../airport_core.mjs';
import {TYPES, createAircraft, groundPower, stepAircraft} from '../flight_core.mjs';
import {capsuleHitsPrism} from '../collision_core.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../shared_world/airport_roc.json', import.meta.url))), A = C.createAirport(data);
for(const [type,,x,y,h,reg] of C.PARKED){
 const a=createAircraft(type,x,y,A.top(x,y),h,{gear:1});
 const env={ground:A.top,solid:(x,y)=>data.buildings.some(b=>C.inRing(x,y,b.ring)),rough:(x,y)=>A.surface(x,y)==='grass'};
 for(let i=0;i<150;i++)stepAircraft(a,groundPower(a,{backward:1},1/30),1/30,env);
 assert.ok((x-a.x)*Math.cos(h)+(y-a.y)*Math.sin(h)>7.5&&a.pushback&&a.health===100,reg+' has clear pushback space');
}
// Every compatible gate/airframe must have clear low-speed pushback space.
// Boarding deletes the AI aircraft immediately, not one simulation tick later:
{
  const t=C.createTraffic(A), p=t.planes.find(p=>p.state==='parked');
  assert.ok(p,'a parked AI aircraft exists');
  t.remove(p);
  assert.equal(p.state,'gone');
  assert.equal(p.gone,true,'removed aircraft cannot still collide with the boarder');
  t.step(.5,12);
  assert.ok(!t.planes.includes(p),'deferred traffic bookkeeping cleans the removed aircraft');
}
const gateTraffic=C.createTraffic(A);
let gateCases=0;
for(const stand of A.stands.filter(s=>s.kind==='gate')){
  for(const [type,T] of Object.entries(TYPES)){
    if(T.kind!=='jet'||T.mass<=10000||T.cargo||T.b>stand.big)continue;
    const {x,y,h}=gateTraffic.parkPose(stand,T),a=createAircraft(type,x,y,A.top(x,y),h);
    const env={ground:A.top,solid:(px,py)=>data.buildings.some(b=>C.inRing(px,py,b.ring)),rough:(px,py)=>A.surface(px,py)==='grass'};
    for(let i=0;i<60;i++)stepAircraft(a,groundPower(a,{},1/60),1/60,env);
    for(let i=0;i<240;i++)stepAircraft(a,groundPower(a,{backward:1},1/60),1/60,env);
    const back=-(a.x-x)*Math.cos(h)-(a.y-y)*Math.sin(h);
    assert.ok(back>4&&a.pushback&&!a.pushbackBlocked&&a.health===100&&a.onGround,stand.id+' '+type+' gate pushback '+back);
    gateCases++;
  }
}
assert.ok(gateCases>=36,'all compatible terminal combinations exercised');
console.log('Terminal pushback: '+gateCases+' gate/airframe pairs clear');
for(const stand of A.stands.filter(s=>s.kind==='gate')){
 const [c,s]=stand.out, plane={state:'parked',T:TYPES.narrow738};
 const start=C.stepBaggageCart(stand,null,null,0,A.top);
 const blocker={x:start.x+8.75*c,y:start.y+8.75*s,z:start.base,radius:.45};
 assert.equal(C.stepBaggageCart(stand,start,plane,.1,A.top,blocker),start,'yield to player');
 let cart=start;
 for(const p of [plane,null]){
  for(let i=0;i<90;i++){
   const prev=cart;
   cart=C.stepBaggageCart(stand,prev,p,.1,A.top);
   assert.ok(Math.hypot(cart.x-prev.x,cart.y-prev.y)<.161,'no teleport');
   assert.ok(Math.abs((cart.x-start.x)*s-(cart.y-start.y)*c)<1e-6,'no lateral sliding');
   for(const [x,y] of cart.body.rings[0])assert.ok(!data.buildings.some(b=>C.inRing(x,y,b.ring)),stand.id+' clear of terminal');
   for(const u of [-5.6,-2,1.6,6])assert.ok(capsuleHitsPrism(cart.x+u*c,cart.y+u*s,cart.base,cart.body));
  }
  assert.equal(cart.distance,p?12.6+p.T.len*.2:9);
  assert.equal(cart.body.id,start.body.id);
 }
}
{ // published lengths (FAA: 8001, 6402, 4000 ft) and directions
  for (const [id, ft] of [['04/22', 8001], ['10/28', 6402], ['07/25', 4000]]) { const r = A.runways.find(q => q.id === id); assert.ok(Math.abs(r.length * 3.28084 - ft) < 25, id + ' ' + r.length * 3.28084); }
  for (const n of ['04', '22', '07', '25', '10', '28']) { const D = A.direction(n), c = ((90 - D.heading * 57.2958) % 360 + 360) % 360, off = Math.abs(((c - (+n) * 10 + 540) % 360) - 180); assert.ok(off < 20, n + ' points ' + c); assert.equal(A.surface(D.p[0] + D.dir[0] * 50, D.p[1] + D.dir[1] * 50), 'runway'); assert.ok(Math.abs(A.ground(...D.p) - D.runway.ends.find(e => e.name === n).z) < 1.2, 'threshold height ' + n); }
  assert.ok(A.stands.length >= 12 && new Set(A.stands.map(s => s.id)).size === A.stands.length); assert.equal(A.surface(-6900, -3500), 'grass'); }
{ // the ground is smooth enough to roll on: no step in 1 m on any runway
  for (const r of A.runways) for (let s = 0; s < r.length; s++) { const z = d => A.ground(r.a[0] + r.dir[0] * d, r.a[1] + r.dir[1] * d); assert.ok(Math.abs(z(s + 1) - z(s)) < .06, r.id); } }
const box = p => { const c = Math.cos(p.h), s = Math.sin(p.h), L = p.T.len / 2, W = Math.min(3, p.T.len * .1); return [-.9, -.3, .3, .9].map(k => [p.x + c * L * k, p.y + s * L * k, W]); };
function run(seed, start, hours) { // fuselages must not meet; something must land or leave in every ten minutes
  const T = C.createTraffic(A, {seed, hour: start}); let last = 0, count = 0, overlap = 0; const types = new Set(), states = new Set();
  for (let t = 0; t < hours * 3600; t += .5) { T.step(.5, (start + t / 3600) % 24); const n = T.stats.landings + T.stats.takeoffs; if (n > count) { count = n; last = t; } assert.ok(t - last < 600, `seed ${seed}: nothing moved for ten minutes at ${(start + t / 3600) % 24}`);
    if (t % 2) continue; const g = T.planes.filter(p => p.z - A.ground(p.x, p.y) < 12); for (const p of T.planes) { types.add(p.type); states.add(p.state); assert.ok(Number.isFinite(p.x + p.y + p.z + p.h + p.bank + p.pitch), p.state); assert.ok(p.z >= A.ground(p.x, p.y) + p.rest - .05 || !A.inside(p.x, p.y), p.state + ' under ground'); assert.ok(Math.abs(p.bank) < .7); }
    for (let i = 0; i < g.length; i++) for (let j = 0; j < i; j++) { if (Math.hypot(g[i].x - g[j].x, g[i].y - g[j].y) > 45) continue; const a = box(g[i]), b = box(g[j]); if (a.some(p => b.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2] + q[2]))) overlap += 2; } }
  assert.ok(overlap < 40 * hours, `seed ${seed}: aircraft overlap for ${overlap} s`); return {T, types, states, overlap}; }
let line = []; for (const [seed, start, hours] of [[7, 10, 3], [11, 21, 3], [23, 2, 3], [5, 6, 3]]) { const {T, types, states, overlap} = run(seed, start, hours), n = (T.stats.landings + T.stats.takeoffs) / hours; assert.ok(n > 28, 'movements an hour ' + n); assert.ok(T.stats.goArounds < T.stats.landings * .35); if (start === 10) { assert.ok(types.size >= 7, [...types].join()); for (const s of ['approach', 'landed', 'parked', 'push', 'taxi', 'takeoff', 'climb', 'pattern']) assert.ok(states.has(s), s); } line.push(`${n | 0}/h${overlap ? ' (overlap ' + overlap + ' s)' : ''}`); }
{ // a player sitting on the runway: nobody lands on them
  const T = C.createTraffic(A, {seed: 3, hour: 12}); T.step(1, 12); const D = A.direction(T.config.arr), b = {x: D.p[0] + D.dir[0] * 900, y: D.p[1] + D.dir[1] * 900}; b.z = A.ground(b.x, b.y); const env = {blockers: [b]}; for (let t = 0; t < 1500; t += .5) { T.step(.5, 12, env); for (const p of T.planes) if (p.onGround) assert.ok(Math.hypot(p.x - b.x, p.y - b.y) > 25, p.state + ' ran into the player'); } assert.ok(T.stats.goArounds > 0); }
for (const k in C.AIRLINES) for (const t of C.AIRLINES[k].types) assert.ok(TYPES[t]);
for (const n of ['American', 'Delta', 'JetBlue', 'Southwest', 'United', 'FedEx', 'Spirit']) assert.ok(!Object.values(C.AIRLINES).some(a => a.name.toLowerCase() === n.toLowerCase()), 'parody names only');
console.log('airport ok: movements ' + line.join(', '));
{ // Wheels stand on the drawn paving: every wheel of every type within 3 cm of the surface it is drawn on, on ramps, taxiways and runways.
  const {createAirport} = await import('../airport_core.mjs'), {TYPES} = await import('../flight_core.mjs'), {readFileSync} = await import('node:fs');
  const A = createAirport(JSON.parse(readFileSync(new URL('../shared_world/airport_roc.json', import.meta.url)))); let n = 0, off = 0;
  for (const T of Object.values(TYPES)) for (const r of A.runways) for (let s = 60; s < r.length - 60; s += 97) { const x = r.a[0] + r.dir[0] * s, y = r.a[1] + r.dir[1] * s, h = Math.atan2(r.dir[1], r.dir[0]), q = A.stand(T, x, y, h), c = Math.cos(h), k = Math.sin(h);
    for (const [u, v] of [[T.nose, 0], [T.main[0], T.main[1]], [T.main[0], -T.main[1]]]) { const z = q.z + u * Math.tan(q.pitch) + v * Math.tan(q.bank), g = A.top(x + c * u - k * v, y + k * u + c * v); off = Math.max(off, Math.abs(z - g)); n++; } }
  if (!n || off > .03) throw Error(`wheels off the paving by ${off} m in ${n} checks`); console.log(`wheels on the paving: ${n} checks, worst ${(off * 100).toFixed(1)} cm`);
}

// Drawn asphalt extends beyond nominal runway classification: the real
// tire contact surface is the uppermost visible paving, not bare ground.
for(const r of A.runways)for(const sign of [-1,1]){const s=r.length*.42,o=sign*(r.width/2+C.RUNWAY_RENDER_MARGIN*.5),x=r.a[0]+r.dir[0]*s-r.dir[1]*o,y=r.a[1]+r.dir[1]*s+r.dir[0]*o;assert.equal(A.lift(x,y),C.LIFT.runway,'visible edge supports tires');}
{const x=data.helipad.reduce((a,p)=>a+p[0],0)/data.helipad.length,y=data.helipad.reduce((a,p)=>a+p[1],0)/data.helipad.length;assert.ok(A.lift(x,y)>=C.HELIPAD_LIFT,'drawn pad supports wheels');}
