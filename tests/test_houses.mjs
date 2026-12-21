// House kit planning (houses3d.js): footprint fitting, storeys from LiDAR, families per block, labelled guesses.
import assert from 'node:assert/strict';
import {houseBays, orientedBox, planHouse, blockFamily, storeysFor, isHouse, roofColourFrom} from '../houses3d.js';

const rect = (cx, cy, w, d, ang = 0) => { const c = Math.cos(ang), s = Math.sin(ang); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]); };

// Oriented box finds a rotated footprint's long axis and half sizes.
const b = orientedBox(rect(10, 5, 14, 8, .5));
assert.ok(Math.abs(b.hl - 7) < 1e-6 && Math.abs(b.hs - 4) < 1e-6, 'half sizes');
assert.ok(Math.abs(Math.abs(b.ux * Math.cos(.5) + b.uy * Math.sin(.5)) - 1) < 1e-6, 'long axis along the 14 m side');
assert.ok(Math.hypot(b.cx - 10, b.cy - 5) < 1e-6, 'centre');

// Storeys from the measured top-of-roof height.
assert.equal(storeysFor(5.2, 120), 1); assert.equal(storeysFor(7.4, 120), 1.5); assert.equal(storeysFor(9.5, 120), 2);

// Families come from the whole block, not one house at random.
assert.equal(blockFamily([{storeys: 2, area: 120}, {storeys: 2, area: 140}, {storeys: 1, area: 100}]), 'victorian');
assert.equal(blockFamily([{storeys: 1, area: 150}, {storeys: 1, area: 160}]), 'ranch');
assert.equal(blockFamily([{storeys: 2, area: 220}, {storeys: 2, area: 260}]), 'colonial');

// A plan: LiDAR height sets the roof when plausible; the front edge faces the street; guesses are labelled.
const ring = rect(0, 0, 12, 8);
const p = planHouse({id: 'osm-way-1', ring, base: 10, height: 9.6, front: [0, -1], family: 'victorian', key: 'Elm|1', roofColour: '#555555'});
assert.equal(p.storeys, 2);
assert.ok(Math.abs(p.eave + p.rise - 19.6) < 1e-6, 'ridge at the LiDAR top');
assert.equal(p.evidence.height, 'LiDAR roof height');
assert.equal(p.evidence.style.includes('estimated'), true);
assert.ok(p.frontEdge && p.frontEdge.ny < -.9, 'front edge faces the street (south)');
assert.equal(p.porch, 'full');
// Implausible LiDAR (a tree over the roof) falls back to the family pitch.
const q = planHouse({id: 'osm-way-2', ring, base: 10, height: 25, front: null, family: 'ranch', key: 'Elm|1'});
assert.equal(q.evidence.height, 'family pitch (estimated)'); assert.equal(q.roof, 'hip'); assert.equal(q.porch, null);
// Same block, same palette family; different houses can differ but are deterministic.
const again = planHouse({id: 'osm-way-1', ring, base: 10, height: 9.6, front: [0, -1], family: 'victorian', key: 'Elm|1'});
assert.equal(again.siding, p.siding);
// Garages.
assert.equal(planHouse({id: 'g', ring: rect(0, 0, 6, 6), base: 0, height: 4, front: [1, 0], family: 'ranch', key: 'k', garage: true}).family, 'garage');
assert.equal(isHouse({tags: {building: 'house'}}, 9), true); assert.equal(isHouse({tags: {building: 'commercial'}}, 9), false);
assert.equal(isHouse({tags: {building: 'house'}}, 20), false);
// Roof colour from an aerial sample, pulled toward a neutral shingle tone.
assert.match(roofColourFrom(ring, () => [200, 60, 50]), /^#[0-9a-f]{6}$/);
assert.equal(roofColourFrom(ring, () => null), null);
console.log('house kit planning tests passed');

// Never start half a window at a corner. Keep centre entries clear.
assert.equal(houseBays(1.1, false), 0);
assert.equal(houseBays(7.8, false), 3);
for (const width of [4.6, 7.8, 10, 12.5, 14]) {
  const bays = houseBays(width, true);
  assert.equal(bays % 2, 0);
  assert.ok(width / bays >= 1.9);
}

const mapped = planHouse({id:'mapped', ring, base:0, height:8, family:'victorian', key:'test',
  wallColour:'#cec8b1', wallMaterial:'brick', roofColour:'tan', roofSource:'OSM roof:colour', roofShape:'hipped'});
assert.equal(mapped.siding, '#cec8b1');
assert.equal(mapped.sidingKind, 'brick');
assert.equal(mapped.roofColour, 'tan');
assert.equal(mapped.evidence.roof_colour, 'OSM roof:colour');
assert.equal(mapped.roof, 'hip');
assert.equal(isHouse({tags:{building:'house','roof:shape':'flat'}}, 7), false);
