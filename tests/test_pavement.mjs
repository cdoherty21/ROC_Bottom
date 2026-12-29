// Measured pavement tone, browser side: decoding, atlas size, and that the streets use no tiled photo with cracks in it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {N, M, REST, PAINT_REST, split, slotsFor} from '../pavement_core.mjs';
const raw = new Uint8Array(N * N + 2 * M * M).fill(REST);
raw[5 * N + 7] = 90; raw[N * N + 3] = 140; raw[N * N + M * M + 3] = 25;
const {tone, coarse} = split(raw.buffer);
assert.equal(tone.length, N * N); assert.equal(tone[5 * N + 7], 90);
assert.equal(coarse[6], 140); assert.equal(coarse[7], 25); assert.equal(coarse.length, 2 * M * M);
assert.throws(() => split(new ArrayBuffer(10)));
for (const low of [true, false]) assert.ok(slotsFor(low) * N <= 8192, 'fits the texture size every WebGL 2 laptop has');
assert.ok(slotsFor(true) ** 2 >= 9 && slotsFor(false) ** 2 >= 25, 'a slot for every loaded chunk');
const py = readFileSync(new URL('../world_pavement.py', import.meta.url), 'utf8');
assert.equal(Math.round(Number(py.match(/^PAINT_REST = ([\d.]+)/m)[1]) * 255), PAINT_REST); assert.equal(Number(py.match(/^SCALE = ([\d.]+)/m)[1]), 160);
const game = readFileSync(new URL('../play3d.js', import.meta.url), 'utf8');
assert.ok(!/\['road',\s*ROAD\]/.test(game), 'the asphalt_02 scan has cracks in it: tiled, they repeat every few metres');
console.log('pavement core tests passed');

// The public-domain web fallback expands real 4m measurements into the
// existing API byte layout. Unknown cells and unmeasured paint remain neutral.
const naip = JSON.parse(readFileSync(new URL('../cloud/naip-pavement.json',import.meta.url),'utf8'));
assert.equal(naip.cellMetres,4);assert.ok(naip.samples > 10000);
const keys=Object.keys(naip.chunks);
assert.equal(keys.length,64);
for(const chunk of Object.values(naip.chunks))assert.equal(Buffer.from(chunk,'base64').length,4096);
const vm=await import('node:vm'),requests=[];
const web={fetch:async u=>{requests.push(String(u));return new Response(String(u).includes('naip-pavement.json')?JSON.stringify(naip):'{}')}};
const ctx=vm.createContext({window:web,document:{currentScript:{src:'https://example.test/ROC_Bottom/static_api.js?v=pave-test'}},URL,Response,Blob,Uint8Array,DecompressionStream,atob,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia(){return{matches:false}}});
vm.runInContext(readFileSync(new URL('../cloud/static_api.js',import.meta.url),'utf8'),ctx);
const r=await web.fetch('/api/detail/pavement?id=256:-3:2');
assert.equal(r.status,200);
const bytes=await r.arrayBuffer(),decoded=split(bytes);
assert.equal(bytes.byteLength,N*N+2*M*M);
assert.ok(decoded.tone.some(v=>v<REST-10)&&decoded.tone.some(v=>v>REST+10));
assert.ok(decoded.coarse.every((v,i)=>v===(i%2?PAINT_REST:REST)));
const invalid=await web.fetch('/api/detail/pavement?id=256:25:25');assert.equal(invalid.status,404);
assert.equal(requests.filter(v=>v.includes('naip-pavement.json')).length,1);
assert.ok(requests.some(v=>v.includes('naip-pavement.json?v=pave-test')));
console.log('NAIP pavement fallback tests passed');
