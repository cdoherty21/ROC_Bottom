// Pure checks of the car bodies (car_core.mjs): sizes, clean meshes at both detail levels, wheels in their
// arches, trim lying on the body, and the traffic mix against the NY DMV counts it is taken from.
import assert from 'node:assert/strict';
import {BODIES, STYLES, DMV, PAINTS, TRAFFIC_MIX, PARK_MIX, bodyFor, buildCar, buildWheel, buildDriver, curve} from '../car_core.mjs';
import {LANE} from '../gameplay.js';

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
for (const [kind, list] of Object.entries(STYLES)) { const seen = {}; for (let v = 0; v < 4000; v++) { const b = bodyFor(kind, v); assert.equal(b, bodyFor(kind, v)); seen[b] = (seen[b] || 0) + 1; }
  for (const [b, w] of list) assert.ok(Math.abs(seen[b] / 4000 - w / 20) < .06, `${kind}: ${b} ${seen[b]}`); }
assert.equal(bodyFor('bus'), null); assert.equal(bodyFor('plow'), null);
const c = curve([[0, 0], [1, 1], [2, 1]]); assert.ok(c(1.5) <= 1 + 1e-9 && c(-5) === 0 && c(9) === 1);
console.log('Car tests passed: 12 bodies at two detail levels, sizes, wheels, plates, DMV mix and paints');
