import assert from 'node:assert/strict'; import {findWalls, findBanks} from '../tools/wall_fit.mjs'; import {wallIndex, wallAt, wallGround, wallSplit, WALL_BACK} from '../wall_core.mjs'; import {terrainMeshHeight} from '../road_grade_core.mjs'; import {highwayLayout} from '../highway_visual_core.mjs';
const road = {id: 'loop', kind: 'road', tags: {highway: 'motorway', lanes: '2', oneway: 'yes'}, points: [[0, 0], [0, 120]]}, edge = highwayLayout(road.tags).edge;
const trench = (x, y) => ({z: Math.max(0, Math.min(6, (Math.abs(x) - 7) * 3)), river: false}), bank = (x, y) => ({z: Math.max(0, Math.min(6, (Math.abs(x) - 7) * .6)), river: false});
const walls = findWalls([road], trench); assert.equal(walls.length, 2, 'both sides of a trench'); assert.equal(findWalls([road], bank).length, 0, 'a grass bank stays a bank');
for (const w of walls) for (const p of w.points) { assert.ok(Math.abs(p[0]) > edge + .4, 'never in a lane'); assert.ok(p[2] < .6 && p[3] > 5.4); }
const index = wallIndex(walls.map(w => w.points)); for (const s of [-1, 1]) { assert.ok(wallAt(index, s * 12, 60).d > 0, 'high ground is behind the face'); assert.equal(wallAt(index, s * 5, 60), null); assert.ok(wallGround(index, s * 10, 60) > 5.4); }
const n = 129, h = new Float32Array(n * n), t = {h, n, grid: 2, x0: -128, y0: 0, walls: index}; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = trench(-128 + i * 2, 0).z;
const face = -walls.flatMap(w => w.points).filter(p => p[0] < 0 && Math.abs(p[1] - 60) < 3)[0][0]; assert.ok(terrainMeshHeight(t, face + .05, 60, 1) > 5.4 && terrainMeshHeight(t, face - 1.5, 60, 1) < 1.5, 'an upright step');
const ease = [0, 2.5, 6, 20].map(y => terrainMeshHeight(t, face + 1, y, 1)); assert.ok(ease.every((v, i) => !i || v >= ease[i - 1]) && ease[0] < ease[3] - .5, 'the end eases into the bank');
// a street along the top keeps its width
const top = findWalls([road], trench, () => null, [{id: 'st', tags: {highway: 'primary'}, points: [[11, 0], [11, 120]]}]).find(w => w.points[0][0] > 0); assert.ok(top.points.every(p => p[0] < 11 - 3.3));
// paving is cut at the face, nothing is lost
const tri = [[6, 58], [14, 58], [10, 62]], parts = wallSplit(index, tri), area = q => Math.abs((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0])) / 2;
assert.ok(parts.length > 1); assert.ok(Math.abs(parts.reduce((s, q) => s + area(q), 0) - area(tri)) < .05); assert.equal(wallSplit(null, tri).length, 1); assert.ok(WALL_BACK > 4);
// the river: a bank that drops in one step is a wall standing in the water's edge, a sloping bank is not
const shore = [[[0, 0], [0, 60]], [[0, 60], [0, 120]]], wet = x => x > -.5 ? -2 : null, cliff = x => ({z: x > 0 ? -2.2 : Math.min(5, -2.2 + -x * 4)}), beach = x => ({z: x > 0 ? -2.2 : Math.min(5, -2.2 - x * .5)});
const quay = findBanks(shore, cliff, wet); assert.equal(quay.length, 1, 'the two pieces of the bank make one wall'); assert.ok(quay[0].points.every(p => p[0] > 0 && p[0] < 2.5 && p[2] < -3 && p[3] > 4.5)); assert.equal(findBanks(shore, beach, wet).length, 0);
console.log('retaining walls OK');
