// Living-world rules (world_sim.js): clock, sky blending, street density, business hours, personas, saves.
import assert from 'node:assert/strict';
import {GameClock, skyAt, density, openAt, PERSONAS, personaFor, paceFor, greeting, makeSave, readSave, START_HOUR, DAY_MINUTES} from '../world_sim.js';

// The clock runs at DAY_MINUTES real minutes per day, wraps at midnight, counts days, can be frozen.
const c = new GameClock(23.5);
c.tick(DAY_MINUTES * 60 / 24); assert.ok(Math.abs(c.hour - .5) < 1e-6 && c.day === 1, 'one game hour later: ' + c.hour);
assert.equal(new GameClock(13.25).label, '1:15 pm'); assert.equal(new GameClock(0).label, '12:00 am');
const frozen = new GameClock(19, {running: false}); frozen.tick(600); assert.equal(frozen.hour, 19);
// Sky: night at 2 am, day at noon, dusk at the dusk start hour, smooth blends between.
assert.deepEqual([skyAt(2).a, skyAt(2).b], ['night', 'night']);
assert.equal(skyAt(12).a, 'day'); assert.equal(skyAt(12).b, 'day');
const d = skyAt(START_HOUR.dusk); assert.ok((d.a === 'dusk' && d.t < .05) || (d.b === 'dusk' && d.t > .95), JSON.stringify(d));
let prev = null; for (let h = 0; h < 24; h += .05) { const s = skyAt(h); assert.ok(s.t >= 0 && s.t <= 1); if (prev && prev.a === s.a && prev.b === s.b) assert.ok(Math.abs(s.t - prev.t) < .2, 'no jumps at ' + h); prev = s; }
// Streets: rush hour busier than 3 am; lunch busier on foot than late night.
assert.ok(density(8).cars > .9 && density(17.3).cars > .9 && density(3).cars < .3, JSON.stringify([density(8), density(3)]));
assert.ok(density(12.5).peds > density(23.5).peds * 2);
for (let h = 0; h < 24; h += .5) { const q = density(h); assert.ok(q.cars > 0 && q.cars <= 1 && q.peds > 0 && q.peds <= 1); }
// Business hours, including past midnight.
assert.ok(openAt('7-22', 12) && !openAt('7-22', 23) && openAt('18-2', 1) && !openAt('18-2', 10) && openAt('24h', 4) && !openAt('closed', 12));
// Personas: all five appear, joggers fastest, rain hurries strollers most.
const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(personaFor(i / 200)); assert.equal(seen.size, Object.keys(PERSONAS).length);
assert.ok(paceFor('jogger') > paceFor('commuter') && paceFor('commuter') > paceFor('stroller'));
assert.ok(paceFor('stroller', {rain: true}) / paceFor('stroller') > paceFor('commuter', {rain: true}) / paceFor('commuter'));
assert.match(greeting({persona: 'talker', wary: 0}, {seed: 1}), /"/); assert.ok(greeting({persona: 'talker', wary: 5}).length > 3);
assert.notEqual(greeting({persona: 'talker', wary: 5}, {seed: 0}), greeting({persona: 'talker', wary: 0}, {seed: 0}));
// Saves round-trip; bad or far-away saves are ignored.
const save = makeSave({me: {x: 10.123, y: -4, heading: 1}, car: {placed: true, x: 12, y: -3, heading: .5, kind: 'sedan', health: 77.4}, driving: false, clock: new GameClock(21), health: 80});
const back = readSave(JSON.stringify(save), {x: 0, y: 0}); assert.equal(back.player.x, 10.12); assert.equal(back.car.kind, 'sedan'); assert.equal(back.hour, 21); assert.equal(back.car.health, 77);
assert.equal(readSave('{nope', null), null); assert.equal(readSave(JSON.stringify({...save, v: 2}), null), null);
assert.equal(readSave(JSON.stringify(save), {x: 9000, y: 0}), null, 'outside the playable area');
assert.equal(readSave(JSON.stringify({...save, hour: 30}), null).hour, null);
console.log('world sim ok: clock, sky blend, density, business hours, personas, saves');
