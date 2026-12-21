import assert from 'node:assert/strict';
import {facadeLayout, mappedWall, streetEntrance, mappedColour, powersBands, powersTower, finishEvidence} from '../facade_layout.mjs';

assert.equal(mappedWall({'building:material':' Brick '}), 'brick');
assert.equal(mappedWall({'building:material':'sandstone'}), 'stone');
assert.equal(mappedWall({'building:material':'unknown'}), undefined);
assert.equal(mappedWall({}), undefined);
for (const length of [.2, 1, 2.6, 5.6, 8.2, 18, 103.15]) {
  for (const phase of [0, 3, 21]) {
    const f = facadeLayout(length, 11, 3.4, 3.6, 4, phase);
    assert.equal(f.storey, 11 / 3);
    if (length < 1.87) {
      assert.equal(f.columns, 0);
      assert.ok(f.u1 * 4 - phase % 4 < .1);
    } else {
      assert.ok(Math.abs(f.bay * f.columns - length) < 1e-8);
      assert.equal((f.u1 - f.u0) * 4, f.columns);
      assert.equal(f.u0 * 4, phase % 4);
    }
  }
}

const apartment = [[0, 0], [30, 0], [30, 14], [0, 14]];
assert.equal(streetEntrance(apartment, []), -1);
assert.equal(streetEntrance(apartment, [[[3, 7], [27, 7]]]), -1);
assert.equal(streetEntrance(apartment, [[[-12, -40], [-12, 40]]]), 3);
assert.equal(streetEntrance(apartment, [[[40, 26], [-30, 26]]]), 2);
assert.equal(streetEntrance(apartment, [[[0, -50], [30, -50]]]), -1);
assert.equal(streetEntrance([[0, 0], [3, 0], [3, 3], [0, 3]], [[[0, -10], [3, -10]]]), -1);

assert.equal(mappedColour(' Light_Gray ', {lightgray: 1}), 'lightgray');
assert.equal(mappedColour('black', {black: 0}), 'black');
assert.equal(mappedColour('#CEc8B1', {}), '#cec8b1');
assert.equal(mappedColour('not-a-colour', {}), null);
assert.equal(mappedColour('constructor', {}), null);
const bands = powersBands(-4, 0, 27);
assert.equal(bands.reduce((n, b) => n + b[4], 0), 9);
assert.equal(bands.at(-1)[2], 27);
const tower = [];
powersTower(-1385.5, 354.5, 27, b => tower.push(b));
assert.ok(tower.length > 80);
for (const b of tower) {
  assert.ok(Object.values(b).every(Number.isFinite));
  assert.ok(b.z >= 27 && b.w > 0 && b.h > 0 && b.dep > 0);
}

assert.deepEqual(finishEvidence({roof_swatch: '#777777'}), ['Wall records · unknown', 'Roof color · aerial estimate #777777']);
assert.deepEqual(finishEvidence({tags: {'building:material': 'brick', 'building:colour': 'tan', 'roof:colour': 'red'}, roof_swatch: '#777777'}),
  ['Wall records · brick · tan', 'Roof color · mapped red']);
