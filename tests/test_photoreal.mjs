// Photographic buildings: files complete, meshes match their index, sizes safe for phones, collision outlines closed.
import fs from 'fs'; import zlib from 'zlib'; import assert from 'assert/strict'; const D = new URL('../photoreal/', import.meta.url), read = f => fs.readFileSync(new URL(f, D));
const index = JSON.parse(read('index.json')); assert(index.length >= 2);
for (const {key, id} of index) { const m = JSON.parse(read(key+'/meta.json')); assert.equal(m.id, id); assert.equal(zlib.gunzipSync(read(key+'/mesh.bin.gz')).length, m.quads*4*32); let at = 0; for (const g of m.groups) { assert.equal(g.start, at); at += g.count; } assert.equal(at, m.quads); assert(m.quads < 80000, key+' is too heavy');
  const p = read(key+'/ao.png'); assert(p.readUInt32BE(16) <= 2048 && p.readUInt32BE(20) <= 2048); for (const s of m.solids) { assert.deepEqual(s.ring[0], s.ring.at(-1)); assert(s.top > 5); } }
for (const n of ['brick', 'stone', 'pale', 'buff', 'copper', 'plain']) for (const k of ['c', 'n']) assert(read(`tex/${n}_${k}.jpg`).length > 1000); console.log('photographic buildings ok:', index.map(e => e.key).join(', '));
