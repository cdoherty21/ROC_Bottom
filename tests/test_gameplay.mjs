// Gameplay rules (gameplay.js) on a synthetic street block: Ringo follow / stay / recall, an obstructed route,
// unreachable targets, catch-up, riding in the car, the full scout + fetch mission and reload without
// duplicate rewards; car handling, traffic stopping, weapons and the wheel.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Nav, Companion, Missions, stepCar, roadGraph, Traffic, Arsenal, wheelPick, Loadout, WHEEL, WEAPONS, along} from '../gameplay.js';

const data = JSON.parse(fs.readFileSync(new URL('../shared_world/gameplay_liberty_pole.json', import.meta.url)));
const memory = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m}; };

// A 60 x 60 m world with a long wall (x = 0, y from -20 to 20) and a closed box (10..14, 10..14).
const wall = (x, y) => Math.abs(x) < .6 && y > -20 && y < 20;
const box = (x, y) => x > 10 && x < 14 && y > 10 && y < 14;
const blocked = (x, y) => Math.abs(x) > 30 || Math.abs(y) > 30 || wall(x, y) || box(x, y);
const nav = new Nav(blocked);
const run = (c, w, seconds) => { for (let t = 0; t < seconds; t += 1 / 30) { c.update(1 / 30, w); if (w.move) w.move(1 / 30); } };

// Follow: the player remains walkable (does not phase through the synthetic wall); Ringo keeps up without a visible teleport.
let store = memory();
let ringo = new Companion(store, {x: -5, y: 0});
const player = {x: -5, y: -10, heading: 0, speed: 1.4};
const world = {player, nav, viewer: {x: -5, y: -16, dirX: 0, dirY: 1}, move: dt => { const nx=player.x+1.4*dt;if(nav.walkable(nx,player.y))player.x=nx;else{player.y-=1.4*dt;player.heading=-Math.PI/2;} }};
run(ringo, world, 6);
let d = Math.hypot(ringo.x - player.x, ringo.y - player.y);
assert.ok(d < 4 && d > .5, 'follow keeps Ringo near the player: ' + d.toFixed(2));
assert.equal(ringo.status, 'following you');

// Stay: Ringo sits and does not move while the player walks away; the preference is saved.
assert.ok(ringo.command('stay').ok);
const stayAt = {x: ringo.x, y: ringo.y};
run(ringo, world, 8);
assert.ok(Math.hypot(ringo.x - stayAt.x, ringo.y - stayAt.y) < .01, 'stay holds position');
assert.ok(['sit', 'lick'].includes(ringo.anim), 'stay sits (and licks a paw now and then): ' + ringo.anim);
assert.equal(JSON.parse(store.getItem('roc.ringo.v1')).mode, 'stay');
assert.equal(new Companion(store).mode, 'stay', 'stay preference survives a reload');

// Recall (Come Here) from the other side of the wall: walks around the wall's end, never through it.
world.move = null; Object.assign(player, {x: 6, y: 0, speed: 0});
ringo.x = -6; ringo.y = 0;
ringo.command('come');
let crossed = false, prevX = ringo.x;
for (let t = 0; t < 40 && ringo.mode === 'come'; t += 1 / 30) {
  ringo.update(1 / 30, world);
  if (Math.sign(ringo.x) !== Math.sign(prevX) && Math.abs(ringo.y) < 19.4) crossed = true; // the wall ends at |y| = 20
  assert.ok(!blocked(ringo.x, ringo.y), 'never inside the wall');
  prevX = ringo.x;
}
assert.equal(crossed, false, 'went around the wall, not through it');
assert.equal(ringo.mode, 'follow', 'Come Here ends in follow');
assert.ok(Math.hypot(ringo.x - player.x, ringo.y - player.y) < 2.5);
assert.ok(ringo.events.some(e => e.type === 'arrived' && e.task === 'come'));

// Obstructed route: the planner returns a path around the wall; every leg is clear.
const path = nav.path(-6, 0, 6, 0);
assert.ok(path && path.length >= 2, 'route around the wall');
let px = -6, py = 0; for (const p of path) { assert.ok(nav.clear(px, py, p.x, p.y), 'leg is clear'); px = p.x; py = p.y; }

// Unreachable: a target inside the closed box is reported, and Ringo goes back to following.
ringo.events.length = 0;
const r = ringo.command('scout', {x: 12, y: 12}, world);
assert.equal(r.ok, false); assert.match(r.message, /can't find a way/);
assert.equal(ringo.mode, 'follow'); assert.ok(ringo.events.some(e => e.type === 'unreachable'));

// Stranded far away: catches up at a spot behind the camera.
ringo.x = -28; ringo.y = -28; Object.assign(player, {x: 20, y: 20}); world.viewer = {x: 20, y: 14, dirX: 0, dirY: 1};
ringo.update(1 / 30, world);
assert.ok(Math.hypot(ringo.x - player.x, ringo.y - player.y) < 7, 'caught up');
assert.ok(ringo.y < player.y + .01, 'reappeared behind the camera, out of view');

// Car: Ringo rides along and hops out safely beside the car.
ringo.enterCar(); assert.equal(ringo.mode, 'riding');
assert.equal(ringo.command('stay').ok, false, 'no commands while riding');
ringo.exitCar({x: -20, y: -5, heading: 0}, nav);
assert.equal(ringo.mode, 'follow'); assert.ok(nav.walkable(ringo.x, ringo.y));

// Full mission: start at the stand, scout, fetch the token, return; reward once, even after a reload.
const spots = data.spots;
const open = () => false, missionNav = new Nav(open);
store = memory();
let missions = new Missions(data, store);
ringo = new Companion(store, {x: spots.stand.x + 2, y: spots.stand.y});
Object.assign(player, {x: spots.stand.x, y: spots.stand.y, heading: 0, speed: 0});
const mw = {player, nav: missionNav, viewer: null};
const pump = seconds => { const lines = []; for (let t = 0; t < seconds; t += 1 / 30) { ringo.update(1 / 30, mw); for (const ev of ringo.events.splice(0)) lines.push(...missions.onCompanion(ev)); } return lines; };
assert.ok(missions.atStand().some(l => /token/i.test(l)));
assert.equal(missions.wh.stage, 'scout');
assert.ok(missions.objective().text.includes('scout'));
assert.ok(ringo.command('scout', spots.scout_point, mw).ok);
let lines = pump(30);
assert.equal(missions.wh.stage, 'fetch', 'scouting the Sibley corner pins the clue');
assert.ok(lines.some(l => /mustard/i.test(l)));
assert.ok(missions.available('token'));
// Save and reload mid-mission: the stage survives and nothing is rewarded yet.
missions = new Missions(data, store);
assert.equal(missions.wh.stage, 'fetch'); assert.deepEqual(missions.state.rewards, []);
assert.ok(ringo.command('fetch', spots.token, mw).ok);
lines = pump(40);
assert.equal(ringo.carrying, null); assert.equal(missions.wh.stage, 'return', 'token delivered to the player');
assert.equal(missions.available('token'), false, 'the token is gone from the world once delivered');
const payoff = missions.atStand();
assert.ok(payoff.some(l => /pigeons/i.test(l)) && payoff.some(l => /^Reward:/.test(l)));
assert.equal(missions.wh.stage, 'done');
// Reload: no duplicate reward, no second payoff reward line.
missions = new Missions(data, store);
assert.deepEqual(missions.state.rewards, ['whitehot-token']);
assert.equal(missions.award('whitehot-token', 'x'), false);
assert.ok(!missions.atStand().some(l => /^Reward:/.test(l)));
// Fetch outside a mission: a collectible counts once, on return only.
ringo.command('fetch', {id: 'cap-2', x: player.x + 8, y: player.y});
pump(1); assert.ok(!missions.state.collected.includes('cap-2'), 'not awarded on pickup');
pump(30); assert.ok(missions.state.collected.includes('cap-2'), 'awarded when Ringo brings it back');
missions = new Missions(data, store); assert.equal(missions.available('cap-2'), false);

// Plate Runner: hot delivery rewards once; a cold plate fails.
const pr = new Missions(data, memory());
pr.pickUpPlate(0); assert.equal(pr.state.plate.stage, 'carrying');
assert.equal(pr.tickPlate(10, {x: 0, y: 0}), null);
const done = pr.tickPlate(.1, spots.plate_dropoff);
assert.ok(done.done && done.lines.some(l => /Reward/.test(l)));
pr.pickUpPlate(0); const cold = pr.tickPlate(data.missions.plate.seconds + 1, {x: 0, y: 0});
assert.equal(cold.done, false); assert.equal(pr.state.rewards.filter(x => x === 'plate-runner').length, 1);

// Car: accelerates, brakes, reverses, and a wall stops it.
const car = {x: 0, y: -10, heading: 0, speed: 0, steer: 0}, solid = (x, y) => x > 20;
for (let t = 0; t < 3; t += 1 / 30) stepCar(car, {throttle: 1, brake: 0, steer: 0}, 1 / 30, solid);
assert.ok(car.speed > 8, 'accelerates: ' + car.speed);
let hit = 0; for (let t = 0; t < 4; t += 1 / 30) hit = Math.max(hit, stepCar(car, {throttle: 1, brake: 0, steer: 0}, 1 / 30, solid).impact);
assert.ok(hit > 0 && car.x < 20 - 2, 'wall stops the car');
for (let t = 0; t < 4; t += 1 / 30) stepCar(car, {throttle: 0, brake: 1, steer: 0}, 1 / 30, solid);
assert.ok(car.speed < -1, 'reverses after stopping: ' + car.speed);
const turn = {x: 0, y: 0, heading: 0, speed: 8, steer: 0};
for (let t = 0; t < 1; t += 1 / 30) stepCar(turn, {throttle: .5, brake: 0, steer: 1}, 1 / 30, () => false);
assert.ok(turn.heading > .3, 'steers left');

// Traffic: cars follow lanes and stop for an obstacle ahead; populations are capped.
const graph = roadGraph([{id: 'a', highway: 'residential', points: [[-200, 0], [0, 0], [200, 0]]}, {id: 'b', highway: 'residential', points: [[0, -200], [0, 0], [0, 200]]}]);
assert.equal(graph.edges.length, 8, 'ways split at the shared intersection vertex');
assert.equal(graph.nodes.get('0:0').out.length, 4);
const tr = new Traffic(graph, {maxCars: 3, maxPeds: 4});
const ctx = {player: {x: 0, y: 0}, obstacles: [], hidden: () => true, commotion: []};
for (let i = 0; i < 60; i++) tr.update(1 / 10, ctx);
assert.ok(tr.cars.length <= 3 && tr.peds.length <= 4, 'capped');
const c0 = tr.cars[0]; c0.e = graph.edges[0]; c0.s = 100; c0.speed = 8; Object.assign(c0, along(c0.e, c0.s, 1.8));
ctx.obstacles = [along(c0.e, 108, 1.8)];
for (let i = 0; i < 40; i++) tr.update(1 / 10, ctx);
const gap = Math.hypot(c0.x - ctx.obstacles[0].x, c0.y - ctx.obstacles[0].y);
assert.ok(c0.speed < .5 && gap > 1.5, 'stops before the obstacle, gap ' + gap.toFixed(1));
ctx.commotion = [{x: tr.peds[0].x, y: tr.peds[0].y}]; tr.update(.1, ctx); assert.equal(tr.peds[0].state, 'flee', 'pedestrians react to commotion');

// Buses: start at the hub, stop, let riders off, and waiting pedestrians walk to the door and board.
{
  const g2 = roadGraph([{id: 'm', highway: 'primary', points: [[-600, 0], [-300, 0], [0, 0], [300, 0], [600, 0]]}, {id: 'n', highway: 'primary', points: [[0, -600], [0, -300], [0, 0], [0, 300], [0, 600]]}]);
  const bt = new Traffic(g2, {maxCars: 0, maxPeds: 10, busHub: {x: 0, y: 0}, maxBuses: 1, seed: 3});
  const bctx = {player: {x: 0, y: 0}, obstacles: [], hidden: () => true, commotion: []};
  let stops = 0, wasStop = false;
  for (let i = 0; i < 2400; i++) {
    bt.update(1 / 10, bctx);
    const b = bt.buses[0];
    if (b && b.state === 'stop' && !wasStop) {
      stops++;
      // Put a pedestrian on the sidewalk by the door, as if waiting at the stop.
      bt.peds.push({id: 'wait' + i, e: b.e, s: b.s + 4, side: b.e.half + 2.2, speed: 1.3, state: 'walk', flee: 0, look: 0, ...along(b.e, b.s + 4, b.e.half + 2.2)});
      bt.update(0, bctx);
    }
    wasStop = !!b && b.state === 'stop';
  }
  assert.equal(bt.buses.length, 1, 'one bus runs near the hub');
  assert.ok(stops >= 2, 'the bus stops more than once, stops ' + stops);
  assert.ok(bt.alighted >= 1, 'riders get off');
  assert.ok(bt.boarded >= 1, 'waiting pedestrians board, boarded ' + bt.boarded);
  assert.ok(Math.hypot(bt.buses[0].x, bt.buses[0].y) < 450, 'the bus stays around the hub');
}
// Weapons: fire, empty, reload; the wheel picks slots clockwise from the top.
const ar = new Arsenal();
assert.equal(ar.fire(), null, 'unarmed fires nothing');
ar.equip('flash'); ar.cool = 0;
let shots = 0; for (let t = 0; t < 3; t += .1) { ar.update(.1); if (ar.fire()) shots++; }
assert.equal(shots, 3); assert.ok(ar.reloading > 0 || ar.ammo.flash === 3);
for (let t = 0; t < 3; t += .1) ar.update(.1); assert.equal(ar.ammo.flash, 3, 'reloaded');
assert.equal(wheelPick(0, -1, 3), 0); assert.equal(wheelPick(1, .6, 3), 1); assert.equal(wheelPick(-1, .6, 3), 2); assert.equal(wheelPick(.1, .1), -1);
const loadout = new Loadout();
assert.deepEqual(WHEEL.map(c=>c.weapons[0].id), ['g17','uzi','ak','m24','unarmed','m590','m79','grenade']);
assert.deepEqual(WHEEL.flatMap(c=>c.weapons.map(w=>w.id)).sort(), WEAPONS.map(w=>w.id).sort());
WHEEL.forEach(({weapons},i)=>{
  const a = 2*Math.PI*i/WHEEL.length;
  assert.equal(wheelPick(Math.sin(a), -Math.cos(a)), i);
  assert.equal(loadout.cycle(i,-1),weapons.at(-1));
  assert.equal(loadout.cycle(i,1),weapons[0]);
  for(const w of weapons) { assert.equal(loadout.focus(w),i); assert.equal(loadout.selected(i),w); }
});
WEAPONS.forEach(w => {
  if (!w.length) return;
  ar.equip(w.id); ar.update(1); assert.equal(ar.fire(), w); assert.equal(ar.fire(), null);
  assert.ok(ar.reloading || ar.reload()); ar.update(w.reload); assert.equal(ar.ammo[w.id], w.mag);
});
ar.equip('dart'); ar.cool = 0; assert.ok(ar.fire()); assert.equal(ar.ammo.dart, 11);
console.log('Gameplay tests passed: buses, follow, stay, recall around a wall, obstructed and unreachable routes, catch-up, riding, scout+fetch mission, reload without duplicate rewards, plate runner, car, traffic, weapons, wheel');
