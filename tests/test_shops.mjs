import assert from 'node:assert/strict';
import {shopState, buy, shopAt, hoursLabel, Pickups} from '../shops.js';

const stand = {id: 'stand', x: 0, y: 0, hours: '10-23', needs: 'whitehot-token', locked: 'No token, no permit.', items: [{id: 'hot', label: 'White hot', price: 6, heal: 30}]};
const store = {id: 'outfit', x: 20, y: 0, hours: '9-21', items: [{id: 'puffer', label: 'Puffer', price: 45, armor: 100}, {id: 'scarf', label: 'Scarf', price: 15, armor: 35}]};
const late = {id: 'late', x: 40, y: 0, hours: '18-4', items: []};

assert.equal(hoursLabel('10-23'), '10 am to 11 pm'); assert.equal(hoursLabel('18-4'), '6 pm to 4 am'); assert.equal(hoursLabel('24h'), 'open 24 hours');
// Locked until the mission is done; then business hours apply.
assert.equal(shopState(stand, {hour: 12}).open, false); assert.match(shopState(stand, {hour: 12}).why, /permit/);
assert.equal(shopState(stand, {hour: 12, done: ['whitehot-token']}).open, true);
assert.equal(shopState(stand, {hour: 23.5, done: ['whitehot-token']}).open, false);
assert.equal(shopState(late, {hour: 2}).open, true); assert.equal(shopState(late, {hour: 12}).open, false);
// Buying: cash, caps, refusals leave everything unchanged.
let r = buy(stand, 'hot', {cash: 10, health: 50, armor: 0, hour: 12, done: ['whitehot-token']});
assert.deepEqual([r.ok, r.cash, r.health], [true, 4, 80]);
r = buy(stand, 'hot', {cash: 4, health: 50, armor: 0, hour: 12, done: ['whitehot-token']}); assert.equal(r.ok, false); assert.equal(r.cash, 4); assert.match(r.message, /Not enough/);
r = buy(stand, 'hot', {cash: 40, health: 100, armor: 0, hour: 12, done: ['whitehot-token']}); assert.equal(r.ok, false);
r = buy(store, 'scarf', {cash: 100, health: 100, armor: 80, hour: 12}); assert.deepEqual([r.ok, r.armor, r.cash], [true, 100, 85]);
r = buy(store, 'puffer', {cash: 100, health: 100, armor: 100, hour: 12}); assert.equal(r.ok, false);
r = buy(store, 'puffer', {cash: 100, health: 100, armor: 0, hour: 22}); assert.equal(r.ok, false); assert.match(r.message, /Closed/);
assert.equal(shopAt([stand, store], 19, 1).id, 'outfit'); assert.equal(shopAt([stand, store], 10, 0), null);
// Pickups: useful only, respawn later.
const P = new Pickups([{id: 'c1', kind: 'heal', amount: 25, x: 0, y: 0}, {id: 'v1', kind: 'armor', amount: 50, x: 5, y: 0}], 60);
assert.equal(P.take(0, 0, {health: 100}), null);
assert.equal(P.take(0, .5, {health: 70}).id, 'c1'); assert.equal(P.take(0, 0, {health: 70}), null);
P.update(59); assert.equal(P.take(0, 0, {health: 70}), null); P.update(2); assert.equal(P.take(0, 0, {health: 70}).id, 'c1');
assert.equal(P.take(5, 0, {armor: 20}).id, 'v1');
console.log('shops ok');
