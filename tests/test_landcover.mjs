import assert from 'node:assert/strict';
import {classifyTile,landcoverMask,cropClass,sourceReader} from '../tools/landcover_pack.mjs';
import fs from 'node:fs';import zlib from 'node:zlib';
const shape=(kind,ring)=>({kind,tags:{},geometry:{type:'Polygon',coordinates:[ring]}});
const ring=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
const c={streets:[{kind:'road',rings:[ring(0,122,256,135)]}],features:[shape('building',ring(50,50,80,80)),shape('water',ring(180,180,230,230))]};
const d={origin:[0,0],coarseTerrain:true,trees:[[100,100,12,4]]},dense=()=>[41,95],sparse=()=>[41,25],field=()=>[82,0];
const a=classifyTile(c,d,dense),b=classifyTile(c,d,sparse),f=classifyTile(c,d,field);
assert.deepEqual(a,classifyTile(c,d,dense));assert(a.trees.length>b.trees.length);assert.equal(f.trees.length,0);
const mask=landcoverMask(c,0,0);assert(mask(60,60));assert(mask(200,200));assert(mask(120,127));assert(!mask(100,100));
for(const t of a.trees){assert(!mask(t[0],t[1],t[3]+2));assert(Math.hypot(t[0]-100,t[1]-100)>=t[3]+4);}
const bytes=Buffer.from(f.landcover.cells,'base64');const at=(x,y)=>bytes[(Math.floor(y/4)*64+Math.floor(x/4))*2];
assert.equal(at(60,60),0);assert.equal(at(200,200),0);assert.equal(at(120,127),0);assert.equal(at(100,100),6);
const crowns=Buffer.from([60,60,15,30,100,100,12,40,200,200,12,40,10,127,15,30,44,100,19,43,48,100,10,40]);
const p=classifyTile(c,d,dense,crowns);assert.equal(p.trees.length,2);assert.deepEqual(p.trees.map(x=>x.slice(0,4)),[[44.5,100.5,19,4.3],[48.5,100.5,10,4]]);
assert.equal(cropClass(21),0);assert.equal(cropClass(82),6);assert.equal(classifyTile(c,d,()=>[255,255]),null);
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../cloud/landcover/rochester-2025.json.gz',import.meta.url))));assert.doesNotThrow(()=>sourceReader(source));assert.throws(()=>sourceReader({...source,dataSha256:'bad'}),/Invalid/);
console.log('Land cover: actual source hash, class masking, raw peak rejection, deterministic density and positional deduplication passed.');
