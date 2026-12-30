// A paint-only map update may keep the regional extension; any other change must not.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import {mapContentSha, extensionBase} from '../tools/region_extension.mjs';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roc-pin-')), put = (f, d) => fs.writeFileSync(path.join(tmp, f), zlib.gzipSync(JSON.stringify(d)));
fs.mkdirSync(path.join(tmp, 'chunks'));
const chunk = {id: '256:0:0', features: [{id: 'a', kind: 'building'}], streets: [{kind: 'road'}]};
put('chunks/256_0_0.json.gz', chunk); put('snapshot.json.gz', {world: {id: 'w'}, detail: {created_at: '1', chunks: []}}); put('roads.json.gz', {roads: [1]});
fs.writeFileSync(path.join(tmp, 'about.json'), '{"commit":"aaaaaaa"}');
const A = 'a'.repeat(40), B = 'b'.repeat(40), want = mapContentSha(tmp), pin = {map_data_sha: A, extension_base: {map_data_sha: B, commit: 'bbbbbbb', content_sha256: want}};
put('chunks/256_0_0.json.gz', {...chunk, streets: [{kind: 'yellow'}]}); put('snapshot.json.gz', {world: {id: 'w'}, detail: {created_at: '2', chunks: []}}); fs.writeFileSync(path.join(tmp, 'about.json'), '{"commit":"ccccccc"}');
assert.deepEqual(extensionBase(pin, tmp), {sha: B, commit: 'bbbbbbb'}, 'new paint and dates keep the extension');
assert.deepEqual(extensionBase({map_data_sha: A}, tmp), {sha: A}, 'without extension_base the exact map is still required');
assert.throws(() => extensionBase({...pin, extension_base: {...pin.extension_base, content_sha256: 'x'}}, tmp), /Invalid/);
put('chunks/256_0_0.json.gz', {...chunk, features: [{id: 'a', kind: 'building', height: 9}]});
assert.throws(() => extensionBase(pin, tmp), /content changed/, 'a changed building is refused');
put('chunks/256_0_0.json.gz', chunk); put('roads.json.gz', {roads: [1, 2]});
assert.throws(() => extensionBase(pin, tmp), /content changed/, 'a changed road is refused');
fs.rmSync(tmp, {recursive: true}); console.log('Regional pin checks passed.');
