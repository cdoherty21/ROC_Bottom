import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offers, quote, routeLength, Delivery, TIERS, clock} from '../jobs.js';

const data = JSON.parse(readFileSync(new URL('../shared_world/gameplay_liberty_pole.json', import.meta.url)));
const depot = data.courier, drops = data.dropoffs;
assert.ok(drops.length >= 40, 'enough real addresses to deliver to');
for (const d of drops) { assert.match(d.address, /^\S+ \S/); assert.ok(Number.isFinite(d.x) && Number.isFinite(d.y)); }
assert.equal(new Set(drops.map(d => d.id)).size, drops.length, 'drop ids are unique');

// Pay and time scale with distance; rush pays more per km on a tighter clock.
const a = quote('standard', 500), b = quote('standard', 1000), r = quote('rush', 1000);
assert.ok(b.pay > a.pay && b.limit > a.limit); assert.ok(r.pay > b.pay && r.limit < b.limit);
assert.equal(routeLength({x: 0, y: 0}, {x: 300, y: 400}), 625);

// A board: three tiers, three different addresses, all in range, reproducible from the seed.
const board = offers(drops, depot, {seed: 5});
assert.deepEqual(board.map(o => o.tier), ['standard', 'rush', 'fragile']);
assert.equal(new Set(board.map(o => o.to.id)).size, 3);
for (const o of board) { const m = Math.hypot(o.to.x - depot.x, o.to.y - depot.y); assert.ok(m >= 180 && m <= 1500, o.id); assert.ok(o.pay >= 10 && o.limit > 30); }
assert.deepEqual(offers(drops, depot, {seed: 5}).map(o => o.id), board.map(o => o.id));
assert.notDeepEqual(offers(drops, depot, {seed: 6}).map(o => o.id), board.map(o => o.id));
assert.ok(!offers(drops, depot, {seed: 5, exclude: [board[0].to.id]}).some(o => o.to.id === board[0].to.id));

// On time: full pay at the door (within 4 m), not before.
const o = board[0], d = new Delivery(o);
assert.equal(d.update(1, {x: o.to.x + 10, y: o.to.y}), null);
assert.equal(d.update(1, {x: o.to.x + 2, y: o.to.y}), 'delivered'); assert.equal(d.paid, o.pay); assert.equal(d.update(1, o.to), null);
// Late: warned once, pay shrinks but never below 30 %, then the customer gives up at twice the limit.
const L = new Delivery(o); assert.equal(L.update(o.limit + 1, {x: 1e5, y: 0}), 'late'); assert.equal(L.update(1, {x: 1e5, y: 0}), null);
L.update(o.limit / 2, {x: 1e5, y: 0}); assert.ok(L.value < o.pay && L.value >= Math.round(o.pay * .3), String(L.value));
assert.equal(L.update(o.limit / 2, {x: 1e5, y: 0}), 'expired'); assert.equal(L.state, 'failed');
// Fragile: each hard knock costs 25 %, the fourth breaks it; soft bumps and other tiers don't count.
const f = new Delivery(board[2]);
assert.equal(f.hit(.3), null); assert.equal(f.hit(1), 'damaged'); assert.equal(f.value, Math.round(board[2].pay * .75));
f.hit(1); f.hit(1); assert.equal(f.hit(1), 'broken'); assert.equal(f.state, 'failed');
assert.equal(new Delivery(board[0]).hit(1), null);
assert.equal(TIERS.fragile.hit, .25);
assert.equal(clock(61.2), '1:02'); assert.equal(clock(-3), '0:00');
console.log('jobs ok');
