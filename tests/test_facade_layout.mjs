import assert from 'node:assert/strict';
import {facadeLayout, mappedWall, streetEntrance} from '../facade_layout.mjs';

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
