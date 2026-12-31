// Living-world rules (world_sim.js): clock, sky blending, street density, business hours, personas, saves.
import assert from 'node:assert/strict';
import {respawnSite, wakeLines, GameClock, skyAt, density, openAt, PERSONAS, personaFor, paceFor, greeting, makeSave, readSave, START_HOUR, DAY_MINUTES} from '../world_sim.js';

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
assert.equal(readSave(JSON.stringify(save), {x: 90000, y: 0}), null, 'outside the planning area');
assert.equal(readSave(JSON.stringify(save), {x: 4000, y: 0}).player.x, 10.12, 'a hospital across town is still in the world');
assert.equal(readSave(JSON.stringify({...save, hour: 30}), null).hour, null);
const occupiedSave=makeSave({me:{x:2,y:3,heading:0},car:{placed:true,x:4,y:5,heading:1,kind:'sedan',health:78,fuelLitres:19.25,occupantLook:43},driving:false,clock:new GameClock(12)});
const occupiedBack=readSave(JSON.stringify(occupiedSave),null);
assert.equal(occupiedBack.car.occupantLook,43);assert.equal(occupiedBack.car.fuelLitres,19.25);assert.equal(occupiedBack.driving,false);
assert.equal(readSave(JSON.stringify({...occupiedSave,driving:true}),null).driving,false,'a saved occupant never auto-seats player');
assert.equal(readSave(JSON.stringify({...occupiedSave,car:{...occupiedSave.car,occupantLook:999}}),null).car.occupantLook,undefined);
assert.equal(back.car.occupantLook,undefined,'old saves remain ordinary empty vehicles');
console.log('world sim ok: clock, sky blend, density, business hours, personas, saves');

// Respawn sites: jail for arrests, nearest hospital for knockouts.
const FAC = {jail: {name: 'Monroe County Jail', x: -1454, y: -14}, hospitals: [{name: 'Highland Hospital', x: -923, y: -1905}, {name: 'Strong Memorial Hospital', x: -2411, y: -3284}, {name: 'Rochester General Hospital', x: 708, y: 4251}]};
assert.equal(respawnSite('busted', {x: 5000, y: 5000}, FAC).name, 'Monroe County Jail');
assert.equal(respawnSite('surrendered', {x: 0, y: 0}, FAC).kind, 'jail');
assert.equal(respawnSite('outcold', {x: -690, y: 512}, FAC).name, 'Highland Hospital', 'downtown: Highland is nearest');
assert.equal(respawnSite('outcold', {x: -2600, y: -3000}, FAC).name, 'Strong Memorial Hospital');
assert.equal(respawnSite('outcold', {x: 500, y: 3500}, FAC).name, 'Rochester General Hospital');
assert.equal(respawnSite('escaped', {x: 0, y: 0}, FAC), null);
assert.match(wakeLines(respawnSite('outcold', {x: 0, y: 0}, FAC), 'outcold', 85)[1], /\$85/);
assert.match(wakeLines(FAC.jail && {...FAC.jail, kind: 'jail'}, 'busted', 0)[1], /waived/);
console.log('respawn sites ok');


// Fully opaque menus keep streaming, allowing one ready-scene warmup.
// Active play always renders. Paused backdrops redraw on enter/resize/settings
// and once per second, without altering geometry, materials or resolution.
const {worldFrameMode} = await import('../game_shell.js');
assert.equal(worldFrameMode({opaque:true,ready:false}), 'hidden');
assert.equal(worldFrameMode({opaque:true,ready:true,warmed:false}), 'warmup');
assert.equal(worldFrameMode({opaque:true,ready:true,warmed:true,dirty:true}), 'hidden');
assert.equal(worldFrameMode({paused:true,previous:'play'}), 'paused');
assert.equal(worldFrameMode({paused:true,previous:'paused',elapsed:999}), 'held');
assert.equal(worldFrameMode({paused:true,previous:'paused',elapsed:1000}), 'paused');
assert.equal(worldFrameMode({paused:true,previous:'paused',elapsed:0,dirty:true}), 'paused');
assert.equal(worldFrameMode({paused:false,previous:'hidden',elapsed:0}), 'play');
assert.equal(worldFrameMode({paused:false,previous:'paused',elapsed:0}), 'play');
console.log('world frame gate ok');
