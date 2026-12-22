// Photo-found cracks, browser side (defects_core.mjs): line records -> ribbons on the walk surface.
import assert from 'node:assert/strict';
import {ribbons, halfWidth, KINDS, LIFT} from '../defects_core.mjs';

const V = (x, y, h) => [x, h, -y];
const flat = () => 10;

// One crack, 3 points (cm from the chunk's SW corner), 8 mm wide.
const r = ribbons([{k: 'crack', w: 8, p: [100, 100, 200, 100, 300, 150]}], 512, 768, flat, V);
assert.deepEqual(Object.keys(r), ['crack']);
const c = r.crack;
assert.equal(c.pos.length, 3 * 6, 'two vertices per point');
assert.equal(c.idx.length, 12, 'two triangles per segment');
assert.deepEqual(c.edge, [-1, 1, -1, 1, -1, 1]);
// first point: world (513, 769); ribbon across the line (along y), half width 4 mm, at the surface + LIFT
assert.ok(Math.abs(c.pos[0] - 513) < 1e-9 && Math.abs(c.pos[3] - 513) < 1e-9);
assert.ok(Math.abs(-c.pos[2] - 769 + .004) < 1e-9 && Math.abs(-c.pos[5] - 769 - .004) < 1e-9);
assert.ok(Math.abs(c.pos[1] - (10 + LIFT)) < 1e-9);
// height follows the surface at each point
const slope = (x, y) => x * .1;
const s = ribbons([{k: 'joint', w: 5, p: [0, 0, 1000, 0]}], 0, 0, slope, V).joint;
assert.ok(Math.abs(s.pos[1] - LIFT) < 1e-9 && Math.abs(s.pos[7] - (1 + LIFT)) < 1e-9);

// widths: photos at ~3 cm per pixel cannot show a crack narrower than their blur, so ribbons are capped per kind
assert.equal(halfWidth({k: 'crack', w: 95}), KINDS.crack.max / 2);
assert.equal(halfWidth({k: 'crack', w: 1}), KINDS.crack.min / 2);
assert.equal(halfWidth({k: 'seal', w: 60}), .03);
// unknown kinds draw as cracks; one-point lines draw nothing
const u = ribbons([{k: 'pothole', w: 10, p: [0, 0, 50, 0]}, {k: 'crack', p: [0, 0]}], 0, 0, flat, V);
assert.deepEqual(Object.keys(u), ['crack']);
assert.equal(u.crack.pos.length, 12);
assert.deepEqual(ribbons(null, 0, 0, flat, V), {});
console.log('defects_core ribbon tests passed');
