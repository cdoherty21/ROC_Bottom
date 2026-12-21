// Measured street relief, browser side (relief_core.mjs): slot bookkeeping, chunk table, decoding, lookup.
import assert from 'node:assert/strict';
import {N, CELL, SLOTS, TAB, tabIndex, SlotTable, interleave, sample} from '../relief_core.mjs';

// Chunk table: negative chunk coordinates wrap like GLSL mod(); neighbours never share an entry.
assert.equal(tabIndex(0, 0), 0);
assert.equal(tabIndex(-1, 0), TAB - 1);
assert.equal(tabIndex(-3, 2), 2 * TAB + TAB - 3);
const seen = new Set(); for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) seen.add(tabIndex(x, y));
assert.equal(seen.size, 81);

// Slots: free ones first; when full, the farthest chunk gives its slot to a nearer one, never to a farther one.
const t = new SlotTable(3), dist = {a: 10, b: 50, c: 30, d: 20, e: 99};
const d = id => dist[id];
assert.deepEqual([t.claim('a', d).slot, t.claim('b', d).slot, t.claim('c', d).slot].sort(), [0, 1, 2]);
assert.deepEqual(t.claim('a', d), {slot: t.used.get('a'), evicted: null});      // already placed
const slotB = t.used.get('b'), got = t.claim('d', d);
assert.deepEqual(got, {slot: slotB, evicted: 'b'});
assert.equal(t.claim('e', d), null);                                               // farther than all: no slot
const slotC = t.used.get('c');
assert.equal(t.release('c'), slotC); assert.equal(t.release('zz'), null); assert.equal(t.free.at(-1), slotC);
assert.equal(t.claim('e', d).evicted, null);
assert.equal(SLOTS * SLOTS, new SlotTable().free.length);

// Decoding: int8 relief (mm) + uint8 water depth (mm), rows south to north; R = relief + 128.
const raw = new Uint8Array(2 * N * N);
const k = 7 * N + 300;                       // row 7 (3.5..4 m north of the chunk edge), column 300 (150..150.5 m east)
raw[k] = 256 - 12;                           // -12 mm
raw[N * N + k] = 9;                          // 9 mm of standing water
const rg = interleave(raw.buffer);
assert.equal(rg[2 * k], 116); assert.equal(rg[2 * k + 1], 9); assert.equal(rg[0], 128);
const x0 = -768, y0 = 512, at = sample(rg, x0, y0, x0 + 300 * CELL + .2, y0 + 7 * CELL + .1);
assert.equal(at.relief, -.012); assert.equal(at.pond, .009);
assert.deepEqual(sample(rg, x0, y0, x0 + 1, y0 + 1), {relief: 0, pond: 0});
assert.throws(() => interleave(new ArrayBuffer(10)));
console.log('relief core tests passed');
