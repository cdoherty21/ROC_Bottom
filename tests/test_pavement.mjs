// Measured pavement tone, browser side: decoding, atlas size, and that the streets use no tiled photo with cracks in it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {N, M, REST, PAINT_REST, split, slotsFor} from '../pavement_core.mjs';
const raw = new Uint8Array(N * N + 2 * M * M).fill(REST);
raw[5 * N + 7] = 90; raw[N * N + 3] = 140; raw[N * N + M * M + 3] = 25;
const {tone, coarse} = split(raw.buffer);
assert.equal(tone.length, N * N); assert.equal(tone[5 * N + 7], 90);
assert.equal(coarse[6], 140); assert.equal(coarse[7], 25); assert.equal(coarse.length, 2 * M * M);
assert.throws(() => split(new ArrayBuffer(10)));
for (const low of [true, false]) assert.ok(slotsFor(low) * N <= 8192, 'fits the texture size every WebGL 2 laptop has');
assert.ok(slotsFor(true) ** 2 >= 9 && slotsFor(false) ** 2 >= 25, 'a slot for every loaded chunk');
const py = readFileSync(new URL('../world_pavement.py', import.meta.url), 'utf8');
assert.equal(Math.round(Number(py.match(/^PAINT_REST = ([\d.]+)/m)[1]) * 255), PAINT_REST); assert.equal(Number(py.match(/^SCALE = ([\d.]+)/m)[1]), 160);
const game = readFileSync(new URL('../play3d.js', import.meta.url), 'utf8');
assert.ok(!/\['road',\s*ROAD\]/.test(game), 'the asphalt_02 scan has cracks in it: tiled, they repeat every few metres');
console.log('pavement core tests passed');
