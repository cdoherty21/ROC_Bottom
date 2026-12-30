// The low-detail county copy (tools/far_pack.mjs): scan fill, footprint boxes, and a missing map is skipped, not an error.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import {fill, stroke, box, packFar} from '../tools/far_pack.mjs';
const img = new Uint8Array(100); fill(img, [[[2, 2], [8, 2], [8, 8], [2, 8]], [[4, 4], [6, 4], [6, 6], [4, 6]]], 9, 10, 1);
assert.equal(img.reduce((n, v) => n + (v === 9), 0), 32); assert.equal(img[5 * 10 + 5], 0); assert.equal(img[3 * 10 + 3], 9); // the hole stays open
const road = new Uint8Array(100); stroke(road, [[1, 5], [9, 5]], 2, 1, 10, 1); assert(road[5 * 10 + 5] && !road[8 * 10 + 5]);
const a = .4, c = Math.cos(a), s = Math.sin(a), R = [[-10, -4], [10, -4], [10, 4], [-10, 4]].map(([x, y]) => [50 + x * c - y * s, 30 + x * s + y * c]), b = box(R);
assert(Math.abs(b.x - 50) < .01 && Math.abs(b.y - 30) < .01 && Math.abs(b.w - 20) < .01 && Math.abs(b.d - 8) < .01 && Math.abs(b.a - a) < .01);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-far-')); try { fs.mkdirSync(path.join(tmp, 'chunks')); assert.equal(packFar(tmp).skipped, 'no chunks'); } finally { fs.rmSync(tmp, {recursive: true, force: true}); }
console.log('far landscape packing ok');
