// Checks the hand-matched building look table used by play3d.js.
import assert from 'node:assert/strict';
import {LOOKS, PICKABLE, BUILDINGS, PROPS, TILE, paintTile, lookKey} from '../reference_looks.js';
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
// D&C: the brick ground floor must end exactly where the saved photo slice starts (--above 3.5).
assert.equal(LOOKS.dc_concrete_bands.base.h, 3.5);
assert.equal(LOOKS.dc_pier_glass.base.h, 3.5, 'keep the owner-reviewed photo seam at grade + 3.5 m');
assert.equal(LOOKS.dc_pier_glass.base.style, 'dc_street_glass');
assert.ok(LOOKS.dc_pier_glass.piers.cornerClearance > LOOKS.dc_pier_glass.piers.width);
