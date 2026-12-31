import assert from 'node:assert/strict';
import {rooftopUnits, rooftopMesh, rooftopKind, ringArea, longestEdge} from '../rooftop_core.mjs';
const turn = (r, a, x = 0, y = 0) => r.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
const inside = (x, y, r) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
const box = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
let pieces = 0;
for (const a of [0, .4, 1.9]) for (const [w, d, h, b] of [[40, 18, 5, 'retail'], [70, 45, 8, 'warehouse'], [30, 22, 24, 'office'], [55, 16, 12, 'apartments'], [20, 12, 4, 'yes'], [260, 180, 9, 'industrial'], [150, 80, 7, 'retail']]) {
  const ring = turn(box(w, d), a, 1200, -4000), hole = turn([[w * .4, d * .4], [w * .5, d * .4], [w * .5, d * .6], [w * .4, d * .6]], a, 1200, -4000), tower = turn([[0, 0], [6, 0], [6, 6], [0, 6]], a, 1200, -4000);
  const o = {id: 'osm-way-' + w + b, rings: [ring, hole], blocked: [tower], tags: {building: b}, height: h}, list = rooftopUnits(o);
  assert.ok(list.length > 0, b + ' has equipment'); assert.deepEqual(rooftopUnits(o), list, 'same building, same roof'); assert.ok(rooftopUnits({...o, low: true}).length <= list.length); assert.ok(list.length <= 90, 'capped'); pieces += list.length;
  for (const p of list) {
    const c = Math.cos(p.a), s = Math.sin(p.a);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = p.x + i * p.w / 2 * c - j * p.d / 2 * s, y = p.y + i * p.w / 2 * s + j * p.d / 2 * c; assert.ok(inside(x, y, ring) && !inside(x, y, hole) && !inside(x, y, tower), b + ' ' + p.kind + ' stays on the roof'); }
    assert.ok(Math.abs(Math.sin(p.a - longestEdge(ring))) < 1e-9, 'square to the building');
  }
  const m = rooftopMesh(list.map(p => ({...p, top: 20}))); assert.equal(m.position.length, m.normal.length); assert.equal(m.color.length, m.position.length); assert.ok(m.position.every(Number.isFinite)); assert.ok(m.triangles < list.length * 75, 'light');
  for (let i = 1; i < m.position.length; i += 3) assert.ok(m.position[i] >= 19.99 && m.position[i] < 24, 'stands on the roof');
  // every face looks away from its piece: up or outward
  for (const p of list) { const q = rooftopMesh([{...p, top: 0}]); for (let t = 0; t < q.position.length; t += 9) { const cx = (q.position[t] + q.position[t + 3] + q.position[t + 6]) / 3 - p.x, cz = -(q.position[t + 2] + q.position[t + 5] + q.position[t + 8]) / 3 - p.y, n = [q.normal[t], q.normal[t + 1], -q.normal[t + 2]]; assert.ok(n[1] > .1 || n[0] * cx + n[2] * cz > 0, p.kind + ' face points outward'); } }
}
assert.equal(rooftopUnits({id: 'shed', rings: [box(8, 8)], tags: {}, height: 3}).length, 0, 'small roofs stay bare');
assert.equal(rooftopKind({building: 'industrial'}), 'industrial'); assert.equal(ringArea(box(4, 5)), 20);
console.log('rooftop equipment ok', pieces, 'pieces');
