import assert from 'node:assert/strict';
import {facadeLayout, mappedWall} from '../facade_layout.mjs';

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
