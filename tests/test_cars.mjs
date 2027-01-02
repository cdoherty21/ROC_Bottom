// Pure checks of the car bodies (car_core.mjs): sizes, clean meshes at both detail levels, wheels in their
// arches, trim lying on the body, and the traffic mix against the NY DMV counts it is taken from.
import assert from 'node:assert/strict';
import {BODIES, STYLES, DMV, PAINTS, TRAFFIC_MIX, PARK_MIX, bodyFor, demoCar, fleetVariant, trafficVariant, roadShell, buildCar, buildWheel, buildDriver, curve, VEHICLE_ART, HAND_CAR_ART} from '../car_core.mjs';
import {LANE} from '../gameplay.js';

assert.deepEqual(Object.keys(VEHICLE_ART).sort(),Object.keys(BODIES).sort(),'all existing road catalog IDs hand-directed');
assert.equal(Object.keys(HAND_CAR_ART).length,4,'four intensive hand-directed review bodies');
assert.equal(new Set(Object.entries(VEHICLE_ART).map(([,p])=>JSON.stringify(p))).size,Object.keys(BODIES).length,'distinct original authored profiles');
assert.ok(!VEHICLE_ART.bus&&!VEHICLE_ART.plow,'separate municipal vehicle art unaffected');
const count = g => Object.values(g).reduce((n, o) => n + o.position.length / 9, 0);
for (const [name, S] of Object.entries(BODIES)) for (const detail of [1, 0]) {
  const car = buildCar(name, {detail}), tag = `${name}/${detail}`, box = [9, 9, 9, -9, -9, -9];
  for (const role of ['paint', 'glass', 'gloss', 'trim', 'metal', 'head', 'tail', 'plate']) assert.ok(car.groups[role]?.position.length, `${tag}: has ${role}`);
  for (const [role, g] of Object.entries(car.groups)) {
    assert.ok(g.position.every(Number.isFinite) && g.normal.every(Number.isFinite), `${tag}/${role}: finite`);
    assert.equal(g.position.length, g.normal.length); assert.equal(g.position.length, g.color.length); assert.equal(g.position.length / 3, g.uv.length / 2);
    for (let i = 0; i < g.normal.length; i += 3) assert.ok(Math.abs(Math.hypot(g.normal[i], g.normal[i + 1], g.normal[i + 2]) - 1) < 1e-3, `${tag}/${role}: unit normals`);
    if (role === 'paint') g.position.forEach((v, i) => { box[i % 3] = Math.min(box[i % 3], v); box[3 + i % 3] = Math.max(box[3 + i % 3], v); });
  }
  // published class size: length and height within 5 cm, width including mirrors; nothing drags on the road
  assert.ok(Math.abs(box[5] - box[2] - S.len) < .05, `${tag}: length ${box[5] - box[2]} vs ${S.len}`);
  assert.ok(box[4] < S.height + .09 && box[4] > S.height - .06, `${tag}: height ${box[4]} vs ${S.height}`);
  assert.ok(box[1] > .15 && box[4 - 1] > S.width / 2 && box[3] < S.width / 2 + .25, `${tag}: width and ground clearance`);
  // wheels: right wheelbase, on the road, inside the body, clear of the arches
  assert.equal(car.wheels.length, 4); assert.ok(Math.abs(car.axles[0] - car.axles[1] - S.wb) < 1e-9);
  for (const w of car.wheels) { assert.equal(w.y, S.wheelR); assert.ok(Math.abs(w.x) + S.tyre / 2 <= S.width / 2 + 1e-9, `${tag}: tyres inside the wings`); }
  const paint = car.groups.paint.position;
  for (let i = 0; i < paint.length; i += 3) for (const a of car.axles) if (Math.abs(paint[i]) > S.width / 2 - .1) assert.ok(Math.hypot(paint[i + 1] - S.wheelR, paint[i + 2] - a) > S.wheelR + .02, `${tag}: paint clear of the tyre`);
  assert.ok(car.plates[0].z > S.len / 2 - .25 && car.plates[1].z < -S.len / 2 + .25, `${tag}: a plate at each end`);
  assert.ok(car.eye[0] > 0 && car.eye[1] < S.height && car.eye[1] > .9, `${tag}: driver's eye on the left, under the roof`);
  assert.ok(car.panel(car.doorPanel[0], car.doorPanel[1], .5, 1).flat(2).every(Number.isFinite));
  const n = count(car.groups), wheel = count(buildWheel(name, {detail}));
  assert.ok(detail ? n < 22000 : n < 3600, `${tag}: ${n} triangles`); assert.ok(detail ? wheel < 3000 : wheel < 420, `${tag}: wheel ${wheel}`);
  // painted faces below the belt (and so below the mirrors) point outwards
  const nor = car.groups.paint.normal; let out = 0, all = 0;
  for (let i = 0; i < paint.length; i += 3) if (paint[i + 1] < car.belt(paint[i + 2]) - .06 && Math.abs(paint[i]) > S.width / 2 - .04 && Math.abs(paint[i]) <= S.width / 2 + .001) { all++; if (nor[i] * Math.sign(paint[i]) > -1e-3) out++; }
  assert.ok(out / all > .97, `${tag}: outward normals ${out}/${all}`);
}
// Every body is used by some kind, so nothing modelled is never seen; the bus and the plow build at both levels too.
const used = new Set(Object.values(STYLES).flat().map(([b]) => b)); for (const b of Object.keys(BODIES)) assert.ok(used.has(b)||BODIES[b].weight>0, b + ' is on the road');
for (const [name, len, width] of [['bus', 12.2, 2.55], ['plow', 6.6, 2.36]]) for (const detail of [1, 0]) {
  const v = buildCar(name, {detail}), n = count(v.groups); assert.ok(Math.abs(v.dims.len - len) < .01 && v.dims.width === width && v.wheels.length === 4 && v.plates.length === 2);
  for (const [role, g] of Object.entries(v.groups)) assert.ok(g.position.every(Number.isFinite) && g.normal.every(Number.isFinite), `${name}/${role}: finite`);
  for (const role of ['glass', 'gloss', 'head', 'tail', 'plate']) assert.ok(v.groups[role]?.position.length, `${name}/${detail}: has ${role}`);
  assert.ok(detail ? n < 24000 : n < 5000, `${name}/${detail}: ${n} triangles`); assert.ok(count(buildWheel(name, {detail})) > 100);
}
{ // passenger doors are on the kerb side (-x) only: glass reaches the floor there and not on the driver's side
  const g = buildCar('bus').groups.privacy.position; let kerb = 9, road = 9; for (let i = 0; i < g.length; i += 3) g[i] < 0 ? kerb = Math.min(kerb, g[i + 1]) : road = Math.min(road, g[i + 1]); assert.ok(kerb < .5 && road > 1.2, `bus doors: ${kerb} ${road}`); }
for (let look = 0; look < 6; look++) assert.ok(count(buildDriver('sedanM', look)) > 100);

// The mix follows the DMV counts.
const total = Object.values(DMV.body).reduce((a, b) => a + b), cars = TRAFFIC_MIX.filter(k => k !== 'taxi'), share = f => cars.filter(f).length / cars.length;
assert.ok(Math.abs(share(k => k === 'suv') - DMV.body.suburban / total) < .05); assert.ok(Math.abs(share(k => k === 'pickup') - DMV.body.pickup / total) < .05);
assert.ok(Math.abs(share(k => k === 'sedan' || k === 'hatch') - (DMV.body.sedan + DMV.body.coupe) / total) < .05); assert.ok(Math.abs(share(k => k === 'van') - DMV.body.van / total) < .05);
assert.ok(!PARK_MIX.includes('taxi'));
const lum = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255], sat = c => { const [r, g, b] = lum(c); return Math.max(r, g, b) - Math.min(r, g, b); }, colours = Object.values(DMV.color).reduce((a, b) => a + b);
assert.equal(PAINTS.length, 20); assert.ok(Math.abs(PAINTS.filter(c => sat(c) < 14).length / 20 - (DMV.color.grey + DMV.color.black + DMV.color.white) / colours) < .06, 'grey, black and white share');

// On a 10 m downtown street the widest traffic clears the widest parked car, also with the 0.35 m collision margin.
const widest = l => Math.max(...l.flatMap(k => (STYLES[k] || [[k]]).map(([b]) => BODIES[b].width)));
assert.ok(5 - .08 - widest(PARK_MIX) - .35 > LANE + widest(TRAFFIC_MIX.filter(k => k !== 'taxi')) / 2, 'traffic lane clear of parked cars');

// Variants are stable, use every body, and roughly keep their weights.
for(const [kind,list] of Object.entries(STYLES)){
  const seen={},total=list.reduce((sum,[,w])=>sum+w,0);
  for(let id=1;id<=100000;id++){
    const v=trafficVariant(id),name=bodyFor(kind,v);
    assert.equal(name,bodyFor(kind,v));
    seen[name]=(seen[name]||0)+1;
  }
  for(const [name,w] of list){
    const expected=100000*w/total;
    assert.ok(seen[name]>0 && Math.abs(seen[name]-expected)<5*Math.sqrt(expected),name+' frequency '+seen[name]);
  }
}
const rolls={};
for(let id=0;id<250000;id++){
  const name=bodyFor(TRAFFIC_MIX[id%TRAFFIC_MIX.length],trafficVariant(id));
  rolls[name]=(rolls[name]||0)+1;
}
for(const [base,rare] of [['regent','regentS'],['summit','summitR'],['seneca','senecaRS'],['strada','stradaSV']])
  assert.ok(rolls[base]>rolls[rare] && rolls[rare]>0,base+' more common than '+rare);
assert.ok(rolls.strada+rolls.stradaSV<100);
assert.equal(demoCar('bogus'),null);
// Stable save and demo keys are independent of the display name.
const families = {regent:'Merceden-Benz',summit:'BMV',seneca:'Porsen',strada:'Lambardini'};
const labels=new Set();
for(const [key,spec] of Object.entries(BODIES))if(spec.tune){
  const family=Object.keys(families).find(id=>key.startsWith(id));
  if(!family) continue;
  assert.ok(spec.label.startsWith(families[family]+' '));
  labels.add(spec.label);
}
assert.equal(labels.size,8);
for(const [name,spec] of Object.entries(BODIES)){
  if(spec.tune)assert.equal(bodyFor(spec.kind,demoCar(name).variant),name);
  const shell=roadShell(name);
  assert.equal(Object.keys(shell).length,4);
  assert.ok(count(shell)<400,name+' highway budget');
  for(const g of Object.values(shell))assert.ok(g.position.every(Number.isFinite)&&g.normal.every(Number.isFinite));
}
assert.equal(bodyFor('bus'), null); assert.equal(bodyFor('plow'), null);
const c = curve([[0, 0], [1, 1], [2, 1]]); assert.ok(c(1.5) <= 1 + 1e-9 && c(-5) === 0 && c(9) === 1);
console.log('Car tests passed: ' + Object.keys(BODIES).length + ' bodies, bus and plow at two detail levels, sizes, wheels, plates, DMV mix and paints');

const catalog=Object.keys(BODIES).filter(id=>BODIES[id].make);
assert.ok(new Set(catalog.map(id=>BODIES[id].make)).size>=42);
assert.equal(new Set(catalog.map(id=>BODIES[id].label)).size,catalog.length);
const encountered=new Set();
for(let i=0;i<500000;i++){
  const kind=TRAFFIC_MIX[i%TRAFFIC_MIX.length],v=fleetVariant(kind,i);
  encountered.add(bodyFor(kind,v));
}
for(const id of catalog){
  assert.ok(encountered.has(id),id+' missing from moving traffic');
  const {kind,variant}=JSON.parse(JSON.stringify(demoCar(id)));
  assert.equal(bodyFor(kind,variant),id);
}
for(const [old,key] of [[10,'regent'],[76,'regentS'],[12,'summit'],[60,'summitR'],[92,'seneca'],[108,'senecaRS'],[3697,'strada'],[830,'stradaSV']])
  assert.equal(bodyFor('sedan',old),key);

// The photo atlas exclusively belongs to the source-traced pilot. Curved UV
// triangles never sample outside the three padded, verified optical details.
for(const detail of [0,1]){
  const c=buildCar('sedanM',{detail}),g=c.groups.photoOptic;
  assert.ok(g.position.length>0);
  assert.deepEqual(c.dims,{len:4.89,width:1.84,height:1.445,wheelR:.343});
  assert.deepEqual(c.eye,[.37,1.225,.15500000000000003]);
  assert.deepEqual(c.wheels.map(({x,y,z})=>[x,y,z]),[[.7805,.343,1.4749999999999999],[-.7805,.343,1.4749999999999999],[.7805,.343,-1.35],[-.7805,.343,-1.35]]);
  assert.deepEqual(c.doorProfile,{width:1.84,bottom:.26,belt:.9411633661010625,top:1.4078228369596244,front:.9949999999999999,rear:.014999999999999875,frontTop:.2157032571519388,rearTop:-.25705949937265915});
  const rect=[[8,8,384,96],[8,120,384,96],[8,232,128,128]],seen=new Set();
  for(let i=0;i<g.uv.length;i+=2){
    const u=g.uv[i]*512,v=(1-g.uv[i+1])*512,j=rect.findIndex(([x,y,w,h])=>u>=x&&u<=x+w&&v>=y&&v<=y+h);
    assert.ok(j>=0,'source material atlas rect only');seen.add(j);
  }
  assert.equal(seen.size,3);
}
assert.ok(!buildCar('sedanC',{detail:0}).groups.photoOptic);

// Legacy standalone Sibley WebGL does not have UV-mapped car materials.
const fallback=buildCar('sedanM',{detail:1,photoAppearance:false});
assert.ok(!fallback.groups.photoOptic&&fallback.groups.head&&fallback.groups.tail);

// Explicit visual patrol variants preserve the established single physics class.
for(const [variant,body] of [[0,'police'],[1,'policeSedan'],[2,'police'],[3,'policeSedan']]){
  assert.equal(bodyFor('police',variant),body);
  const a=buildCar(body,{detail:0}),b=buildCar('police',{detail:0});
  for(const k of ['len','width','wheelR'])assert.equal(a.dims[k],b.dims[k]);
  assert.deepEqual(a.wheels,b.wheels);
  assert.deepEqual(a.axles,b.axles);
  assert.equal(a.dims.height,variant&1?1.53:1.78);
}
