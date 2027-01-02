// Wanted level and police pursuit (police.js).
import {Wanted, roadRoute, pursue, routeTarget, CRIMES, wantedHUD, healthHUD, patrolAppearance} from '../police.js';
import {createVehicle, stepVehicle} from '../vehicle_physics.js';
import assert from 'node:assert/strict';
const P = (x = 0, y = 0, speed = 3, driving = false) => ({x, y, speed, driving});
const run = (w, secs, ctx, dt = 1 / 30) => { for (let t = 0; t < secs; t += dt) w.update(dt, typeof ctx === 'function' ? ctx(t) : ctx); };

// Appearance variants cycle independently of the wanted/pursuit logic.
assert.deepEqual(Array.from({length:8},(_,i)=>patrolAppearance(i)), [0,1,2,3,0,1,2,3].map(variant=>({variant,agency:variant<2?'city':'state'})));
assert.deepEqual(patrolAppearance(NaN),{variant:0,agency:'city'});
// Unwitnessed crime costs nothing.
let w = new Wanted();
assert.equal(w.crime('assault', 0, 0, {witnesses: [{id: 1, x: 5, y: 0, sees: false}]}), false);
run(w, 10, {player: P(), seen: false, nearestCop: 999}); assert.equal(w.stars, 0, 'no witness, no stars');
// A witness phones it in after a delay.
assert.ok(w.crime('assault', 0, 0, {witnesses: [{id: 1, x: 5, y: 0, sees: true}]}));
run(w, 1, {player: P(), seen: false, nearestCop: 999}); assert.equal(w.stars, 0, 'not yet');
run(w, 6, {player: P(), seen: false, nearestCop: 999}); assert.equal(w.stars, 1, 'reported');
assert.ok(w.events.some(e => e.type === 'reported' && e.up));
// A knocked-out witness never calls.
w = new Wanted(); w.crime('assault', 0, 0, {witnesses: [{id: 7, x: 2, y: 0, sees: true}]}); w.cancel(7);
run(w, 8, {player: P(), seen: false, nearestCop: 999}); assert.equal(w.stars, 0, 'cancelled report');
// Police witnesses report at once; assaulting police is at least 2 stars.
w = new Wanted(); w.crime('assault_police', 0, 0, {police: [{id: 'c', x: 1, y: 0, sees: true}]}); assert.ok(w.stars >= 2);
// Heat accumulates to more stars, capped at 5.
for (let i = 0; i < 10; i++) w.report('hit_pedestrian', 0, 0); assert.equal(w.stars, 5);
// Escape: out of sight and outside the search circle long enough clears stars.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 30, t => ({player: P(400, 0), seen: false, nearestCop: 999})); assert.equal(w.stars, 0, 'escaped');
assert.ok(w.events.some(e => e.type === 'escaped'));
// Hiding inside the search circle does not clear it (the circle keeps growing over the last sighting).
w = new Wanted(); w.report('assault', 0, 0);
run(w, 30, {player: P(20, 0), seen: false, nearestCop: 999}); assert.equal(w.stars, 1, 'still searched');
// Being seen resets the timer and moves the last sighting.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 14, {player: P(300, 0), seen: false, nearestCop: 999}); run(w, .2, {player: P(300, 0), seen: true, nearestCop: 60});
assert.equal(w.stars, 1); assert.deepEqual(w.lastSeen, {x: 300, y: 0}); assert.equal(w.unseenT, 0);
// Busted: a cop next to a slow player.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 2, {player: P(0, 0, .5), seen: true, nearestCop: 1.5}); assert.equal(w.stars, 0); assert.ok(w.events.some(e => e.type === 'busted'));
// Running past a cop is not a bust.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 3, {player: P(0, 0, 6), seen: true, nearestCop: 1.5}); assert.equal(w.stars, 1, 'running is not busted');
// Surrender: hands up, still, police nearby.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 3, {player: P(0, 0, 0), seen: true, nearestCop: 10, handsUp: true}); assert.ok(w.events.some(e => e.type === 'surrendered'));
// A long visible chase escalates.
w = new Wanted(); w.report('assault', 0, 0);
run(w, 50, {player: P(0, 0, 6), seen: true, nearestCop: 30}, .1); assert.equal(w.stars, 2, 'escalated');
assert.ok(Object.values(CRIMES).every(c => c.heat > 0 && c.min >= 1));

// The HUD reflects existing earned levels; it never invents or sets heat.
w = new Wanted();
assert.deepEqual(wantedHUD(w), {level: 0, next: 0});
w.report('hit_pedestrian', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 1, next: 0});
w.report('vandalism', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 2, next: 0});
w.report('vandalism', 0, 0);
w.report('reckless', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 3, next: 0});
w.report('reckless', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 3, next: 0});
w.report('reckless', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 4, next: 0});
w.report('reckless', 0, 0);
w.report('vandalism', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 5, next: 0});
w.clear('escaped');
assert.deepEqual(wantedHUD(w), {level: 0, next: 0});
w.report('vandalism', 0, 0); w.report('vandalism', 0, 0); w.report('vandalism', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 1, next: 2}, 'only next star flashes when heat is close');
w.report('reckless', 0, 0);
assert.deepEqual(wantedHUD(w), {level: 2, next: 0}, 'next star is now solid');
w.clear('escaped'); w.report('assault', 0, 0);
run(w, 37, {player: P(0, 0, 6), seen: true, nearestCop: 30});
assert.deepEqual(wantedHUD(w), {level: 1, next: 2}, 'visible chase is close to escalation');
run(w, 1, {player: P(0, 0, 6), seen: false, nearestCop: 30});
assert.deepEqual(wantedHUD(w), {level: 1, next: 0}, 'no chase-time flash while hidden');
run(w, 9, {player: P(0, 0, 6), seen: true, nearestCop: 30});
assert.deepEqual(wantedHUD(w), {level: 2, next: 0}, 'actual escalation fills star');

// The HUD's numeric display, fill and exact requested color thresholds agree.
for(const [v,percent,color] of [[100,100,'#45c268'],[75,75,'#45c268'],[74,74,'#e8cf42'],[25,25,'#e8cf42'],[24,24,'#e5484d'],[0,0,'#e5484d'],[74.8,75,'#45c268'],[24.7,25,'#e8cf42'],[-7,0,'#e5484d'],[107,100,'#45c268']]){
  assert.deepEqual(healthHUD(v),{percent,color});
}

// Road routing: a square block with a diagonal shortcut missing; A* takes the shorter way round.
const nodes = new Map(), edges = [];
const N = (k, x, y) => nodes.set(k, {k, x, y, out: []});
N('a', 0, 0); N('b', 100, 0); N('c', 100, 100); N('d', 0, 100); N('e', 200, 0);
const E = (f, t) => { const a = nodes.get(f), b = nodes.get(t); const e = {id: f + t, from: a, to: b, pts: [[a.x, a.y], [b.x, b.y]], len: Math.hypot(b.x - a.x, b.y - a.y)}; a.out.push(e); edges.push(e); };
for (const [f, t] of [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a'], ['b', 'e']]) { E(f, t); E(t, f); }
const g = {nodes, edges};
let r = roadRoute(g, {x: 2, y: 3}, {x: 98, y: 97}); assert.equal(r[1].to.k, 'c'); // two edges to the junction, then the final leg
assert.ok(Math.hypot(r.goal.x - 100, r.goal.y - 97) < .01, 'goal is the street point nearest the target ' + JSON.stringify(r.goal));
// A target in the middle of a block: the route ends on that street, not at the far junction.
r = roadRoute(g, {x: 0, y: 0}, {x: 150, y: 2}); assert.equal(r.at(-1).id, 'be'); assert.ok(Math.abs(r.goal.x - 150) < .01);
const stop = routeTarget(r, {x: 140, y: 0}, 30); assert.ok(stop.end && Math.abs(stop.x - 150) < .01, 'does not overshoot ' + JSON.stringify(stop));
r = roadRoute(g, {x: 0, y: 0}, {x: 199, y: 0}); assert.deepEqual(r.map(e => e.id), ['ab', 'be']);
assert.deepEqual(roadRoute(g, {x: 0, y: 0}, {x: 1, y: 1}), []);
// routeTarget looks ahead along the route and turns the corner.
const tgt = routeTarget(roadRoute(g, {x: 0, y: 0}, {x: 100, y: 100}), {x: 95, y: 0}, 14); assert.ok(tgt.x === 100 && tgt.y > 5, JSON.stringify(tgt));

// Pursuit steering drives a real vehicle around the block's corner to the target.
const v = createVehicle('sedan', 0, 0, 0); const route = roadRoute(g, {x: 0, y: 0}, {x: 100, y: 100});
for (let t = 0; t < 40; t += 1 / 60) { const tt = routeTarget(route, v, 14); stepVehicle(v, pursue(v, tt, 14, Math.hypot(v.x - 100, v.y - 100) < 20 ? 3 : 0), 1 / 60, () => false); }
assert.ok(Math.hypot(v.x - 100, v.y - 100) < 10, 'reached target ' + v.x.toFixed(1) + ',' + v.y.toFixed(1));
// Target behind: it backs up and swings round (no rocking), then reaches it.
const u = createVehicle('police', 0, 0, 0); const inp = pursue(u, {x: -10, y: 0}); assert.ok(inp.brake > 0 && !inp.throttle);
let turned = false, flips = 0, lastGear = null;
for (let t = 0; t < 20; t += 1 / 60) { const i = pursue(u, {x: -40, y: 6}, 14, 3); stepVehicle(u, i, 1 / 60, () => false); const g = u.vx < -.2 ? -1 : u.vx > .2 ? 1 : lastGear; if (lastGear !== null && g !== lastGear) flips++; lastGear = g; if (Math.abs(Math.atan2(Math.sin(u.heading - Math.PI), Math.cos(u.heading - Math.PI))) < .6) turned = true; }
assert.ok(turned, 'turned round'); assert.ok(flips <= 3, 'no rocking: ' + flips); assert.ok(Math.hypot(u.x + 40, u.y - 6) < 8, 'reached ' + u.x.toFixed(1) + ',' + u.y.toFixed(1));
console.log('police ok');
