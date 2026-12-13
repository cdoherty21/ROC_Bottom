// Checks the hand-matched building look table used by play3d.js.
import assert from 'node:assert/strict';
import {LOOKS, PICKABLE, BUILDINGS, PROPS, TILE, paintTile, lookKey, pierSpots} from '../reference_looks.js';
for (const [name, look] of Object.entries(LOOKS)) {
  assert.equal(typeof look.paint, 'function', name);
  assert.ok(look.bay.length === 2 && look.bay.every(v => v > 0), name + ' bay');
  if (look.base) assert.ok(LOOKS[look.base.style] && look.base.h > 0, name + ' base');
  if (look.base?.recess !== undefined) assert.ok(look.base.recess > 0 && look.base.recess < look.base.h && (look.base.columns ?? 1) > 1, name + ' recess');
  if (look.top) assert.ok(LOOKS[look.top.style] && look.top.h > 0, name + ' top');
  if (look.tiers) assert.ok(look.tiers.length && look.tiers.every(k => LOOKS[k]), name + ' tiers');
  if (look.photo) assert.match(look.photo, /^[a-z0-9_]{1,60}$/, name + ' photo tile name');
  if (look.photoCells) assert.ok(look.photo && look.photoCells.length === 2 && look.photoCells.every(v => Number.isInteger(v) && v > 0), name + ' photoCells');
  // Every look paints a full tile without throwing, on a stub 2D context that records draw calls.
  let calls = 0, rnd = 1;
  const g = new Proxy({}, {get: (t, k) => k in t ? t[k] : (k === 'createLinearGradient' ? () => ({addColorStop() {}}) : () => { calls++; }),
    set: (t, k, v) => { t[k] = v; return true; }});
  paintTile(name, g, () => (rnd = (rnd * 16807) % 2147483647) / 2147483647);
  assert.ok(calls > TILE * TILE, name + ' paints');
}
assert.ok(TILE >= 1 && PICKABLE.length <= 9 && PICKABLE.every(k => LOOKS[k]));
for (const [key, look] of Object.entries(BUILDINGS)) { assert.match(key, /^osm-/); assert.ok(LOOKS[look], key); }
for (const p of PROPS) {
  assert.ok(['i_love_roc', 'street_sign', 'liberty_pole'].includes(p.kind) && Number.isFinite(p.x) && Number.isFinite(p.y), JSON.stringify(p));
  if (p.kind === 'liberty_pole') assert.ok(p.height > 20 && p.radius > 0 && p.cables > 0);
  if (p.kind === 'street_sign') assert.ok(typeof p.name === 'string' && p.name.length && Number.isFinite(p.heading));
}
assert.equal(lookKey({id: 'osm-way-12@256:1:0:3', source_id: 'osm-way-12'}), 'osm-way-12');
assert.equal(lookKey({id: 'osm-way-12-part-2@256:1:0:0'}), 'osm-way-12');
assert.equal(lookKey({asset_key: 'osm-relation-9', id: 'x'}), 'osm-relation-9');
console.log('Reference look table checks passed');
// D&C piers: the measured north wall (59.8 m, gap bay centred at 29.4 m) gets piers at 25.69 and 33.11 m in the gap and at its uncovered far corner
// between its two photo stretches, and none under the photos; a plain wall gets its corners and the rhythm.
{
  const P = LOOKS.dc_pier_glass.piers, near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < .01);
  assert.equal(LOOKS.dc_pier_glass.base.h, 3.5);
  assert.ok(!/brick/.test('dc_pier_glass') && /glass/.test('dc_pier_glass'), 'no fire escapes or storefront awnings on the curtain wall');
  assert.ok(near(pierSpots(59.8, 29.4, P, [[1, 25.14], [33.66, 57.68]]), [25.69, 33.11, 59.25]), pierSpots(59.8, 29.4, P, [[1, 25.14], [33.66, 57.68]]).join());
  const plain = pierSpots(30, 0, P);
  assert.ok(near(plain, [0.55, 7.775, 15, 22.225, 29.45]), plain.join()); // no photo: corners and even bays, none bunched
  for (let i = 1; i < plain.length; i++) assert.ok(plain[i] - plain[i - 1] > P.every * .75, 'piers bunch together');
  assert.deepEqual(pierSpots(1, 0, P), []);
}
