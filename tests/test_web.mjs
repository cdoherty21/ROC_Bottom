// The static browser version: files present, mesh matches its index, shared car code in step.
import fs from 'fs'; import zlib from 'zlib'; import assert from 'assert';
const W = new URL('../web/', import.meta.url), read = f => fs.readFileSync(new URL(f, W));
const m = JSON.parse(read('sibley/scene.json')), mesh = zlib.gunzipSync(read('sibley/mesh.bin.gz'));
assert.equal(mesh.length, m.quads*4*m.stride, 'mesh size'); let at = 0;
for (const g of m.groups) { assert.equal(g.start, at, g.mat); at += g.count; } assert.equal(at, m.quads);
assert.equal(read('car_core.js').toString(), fs.readFileSync(new URL('../car_core.mjs', import.meta.url)).toString(), 'copy car_core.mjs to web/car_core.js');
assert.equal(read('car_art_profiles.mjs').toString(),fs.readFileSync(new URL('../car_art_profiles.mjs',import.meta.url)).toString(),'shared profile module unchanged');
for (const f of ['light.png', 'vis.png', 'sky.jpg', 'macro.png', 'dial_c.jpg', 'flag_c.jpg', ...['brick', 'stone', 'concrete', 'asphalt', 'copper', 'plain'].flatMap(n => [n+'_c.jpg', n+'_n.jpg'])]) assert(read('sibley/'+f).length > 1000, f);
const {CARF, FRAG} = await import(new URL('shaders.js', W)); assert(CARF.includes('void main') && FRAG.includes('#ifdef GLASS')); console.log('web version ok');
