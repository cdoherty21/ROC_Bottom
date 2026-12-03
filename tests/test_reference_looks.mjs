// Checks the hand-matched building look table used by play3d.js.
import assert from 'node:assert/strict';
import {LOOKS, PICKABLE, BUILDINGS, PROPS, lookKey} from '../reference_looks.js';
for (const [name, look] of Object.entries(LOOKS)) {
  assert.equal(typeof look.paint, 'function', name);
  assert.ok(look.bay.length === 2 && look.bay.every(v => v > 0), name + ' bay');
  if (look.base) assert.ok(LOOKS[look.base.style] && look.base.h > 0, name + ' base');
}
assert.ok(PICKABLE.length <= 9 && PICKABLE.every(k => LOOKS[k]));
for (const [key, look] of Object.entries(BUILDINGS)) { assert.match(key, /^osm-/); assert.ok(LOOKS[look], key); }
for (const p of PROPS) {
  assert.ok(['i_love_roc', 'street_sign'].includes(p.kind) && Number.isFinite(p.x) && Number.isFinite(p.y), JSON.stringify(p));
  if (p.kind === 'street_sign') assert.ok(typeof p.name === 'string' && p.name.length && Number.isFinite(p.heading));
}
assert.equal(lookKey({id: 'osm-way-12@256:1:0:3', source_id: 'osm-way-12'}), 'osm-way-12');
assert.equal(lookKey({id: 'osm-way-12-part-2@256:1:0:0'}), 'osm-way-12');
assert.equal(lookKey({asset_key: 'osm-relation-9', id: 'x'}), 'osm-relation-9');
console.log('Reference look table checks passed');
