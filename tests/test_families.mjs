// Building families and forms: rules, parity table, deterministic looks, geometry inside sensible limits.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FAMILIES, RULES, classify, lookOf} from '../city_families.mjs';
import {buildForm, entrance, wall, FORM_PALETTE} from '../city_forms.mjs';
import {MeshBuilder, countTris, insideRing, offsetRing} from '../kit_core.mjs';
import {LOOKS, AUTO_BLANK, FITTED} from '../reference_looks.js';

for (const c of JSON.parse(fs.readFileSync(new URL('./city_cases.json', import.meta.url))).cases) assert.equal(classify(c.in).family, c.family, JSON.stringify(c.in));
assert.equal(Object.keys(RULES.at(-1).when).length, 0, 'the last rule must catch everything');
for (const r of RULES) assert.ok(FAMILIES[r.family] && r.confidence > 0 && r.confidence < 1 && r.why, 'an estimate is never certain');
for (const [k, f] of Object.entries(FAMILIES)) for (const l of f.looks) assert.ok(LOOKS[l] || ['glass', 'concrete', 'stone', 'brick', 'house'].includes(l), `${k}: ${l}`);
for (const [k, v] of Object.entries(AUTO_BLANK)) assert.ok(FITTED.has(k) && LOOKS[v]);
const ids = Array.from({length: 400}, (_, i) => 'osm-way-' + i), looks = ids.map(i => lookOf(i, 'commercial_historic'));
assert.deepEqual(looks, ids.map(i => lookOf(i, 'commercial_historic')));
for (const l of FAMILIES.commercial_historic.looks) assert.ok(looks.filter(x => x === l).length > 40, 'every look gets used');

const box = (w, d) => [[100, 50], [100 + w, 50], [100 + w, 50 + d], [100, 50 + d]], limits = {church: 9000, garage: 6000, canopy: 1500, shopbox: 9000, barn: 2500};
for (const [form, w, d, h] of [['church', 17, 38, 14], ['garage', 46, 32, 15.5], ['canopy', 18, 11, 5.4], ['shopbox', 62, 20, 6], ['barn', 12, 20, 8]]) {
  const spec = {id: 'osm-way-77', ring: box(w, d), base: 4, height: h, front: [0, -1], tags: {amenity: 'fuel'}, family: 'strip_mall'}, a = buildForm(form, spec), b = buildForm(form, spec), lo = buildForm(form, {...spec, lo: true});
  const f = a.mesh.finish(); assert.deepEqual(f.position, b.mesh.finish().position, form + ' is deterministic');
  assert.ok(f.position.every(Number.isFinite) && f.normal.every(Number.isFinite), form); assert.ok(f.groups.every(g => FORM_PALETTE[g.mat]), form + ' uses shared materials');
  assert.ok(f.triangles < limits[form], `${form} ${f.triangles} triangles`); assert.ok(countTris(lo.mesh) <= f.triangles);
  const grown = offsetRing(box(w, d), 2.6); let top = 0; for (let i = 0; i < f.position.length; i += 3) { assert.ok(insideRing(f.position[i], f.position[i + 1], grown), form + ' stays on its footprint'); top = Math.max(top, f.position[i + 2]); }
  assert.ok(top >= 4 + h - .8 && top < 4 + h + 16, `${form} top ${top}`);
}
assert.equal(buildForm('canopy', {id: 'a', ring: box(18, 11), base: 0, height: 5}).solids.length > 1, true, 'only the columns of a canopy are solid');
assert.equal(buildForm('church', {id: 'a', ring: [[0, 0], [40, 0], [40, 5], [5, 5], [5, 40], [0, 40]], base: 0, height: 10}), null, 'an L plan keeps the caller\'s building');
assert.equal(buildForm('church', {id: 'a', ring: box(17, 30), base: NaN, height: 10}), null);
assert.equal(buildForm('garage', {id: 'a', ring: [[0, 0], [1, 0], [1, 1]], base: 0, height: 10}), null);
const mall = {id: 'osm-way-77', ring: box(62, 20), base: 0, height: 6, front: [0, -1], family: 'strip_mall'};
assert.equal(buildForm('shopbox', mall).rooms.length, 0); assert.equal(buildForm('shopbox', {...mall, rooms: true}).rooms.length, 11, 'one shop room per window bay');
// Fuel pumps appear only with evidence.
const plain = buildForm('canopy', {id: 'a', ring: box(18, 11), base: 0, height: 5, tags: {}}), fuel = buildForm('canopy', {id: 'a', ring: box(18, 11), base: 0, height: 5, tags: {amenity: 'fuel'}});
assert.ok(countTris(fuel.mesh) > countTris(plain.mesh));
// Openings are really cut: the wall face area equals the wall minus the holes.
const area = (g, m) => { const p = g.parts.get(m); let s = 0; for (let i = 0; i < p.pos.length; i += 9) if (Math.abs(p.nrm[i + 1] + 1) < 1e-6) s += Math.abs((p.pos[i + 3] - p.pos[i]) * (p.pos[i + 8] - p.pos[i + 2]) - (p.pos[i + 6] - p.pos[i]) * (p.pos[i + 5] - p.pos[i + 2])) / 2; return s; };
const g = new MeshBuilder(); wall(g, 'stone', [0, 0], [10, 0], 0, () => 5, [{u0: 2, u1: 4, z0: 1, z1: 3}, {u0: 6, u1: 7, z0: 1, z1: 3}]); assert.ok(Math.abs(area(g, 'stone') - 44) < 1e-6);
for (const kind of new Set(Object.values(FAMILIES).map(f => f.entry).filter(Boolean))) { const e = new MeshBuilder(); assert.ok(entrance(e, kind, {id: 'a', a: [0, 0], b: [30, 0], base: 0, top: 14}), kind); assert.ok(countTris(e) < 900); }
console.log('Building families and forms passed');
