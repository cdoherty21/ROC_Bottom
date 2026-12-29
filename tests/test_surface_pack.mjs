import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import zlib from 'node:zlib';
import {packSurfaces} from '../tools/surface_pack.mjs';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'roc-surface-test-')),map=path.join(tmp,'map'),src=path.join(tmp,'source');
try{
 fs.mkdirSync(map);fs.mkdirSync(src);fs.mkdirSync(path.join(src,'relief'));fs.mkdirSync(path.join(src,'defects'));
 const id='256:-3:2',stem='256_-3_2',write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v));
 write(path.join(map,'about.json'),{commit:'real'});const snap=path.join(map,'snapshot.json.gz');
 fs.writeFileSync(snap,zlib.gzipSync(JSON.stringify({world:{chunks:[{id}]},defects:null,relief:null})));
 write(path.join(src,'relief','manifest.json'),{map_commit:'wrong',source:'test',chunks:{[id]:{}}});
 assert.deepEqual(packSurfaces(map,src),{},'different map revision must never use old geological data');
 write(path.join(src,'relief','manifest.json'),{map_commit:'real',source:'test',chunks:{[id]:{}}});
 fs.writeFileSync(path.join(src,'relief',stem+'.bin.gz'),zlib.gzipSync(Buffer.alloc(2*512*512)));
 write(path.join(src,'defects','manifest.json'),{map_commit:'real',source:'test',chunks:{[id]:{}}});
 const data={chunk:id,lines:[{k:'crack',w:8,p:[4,5,30,56],img:['123','456']}],images:{123:{creator:'test'},456:{creator:'test'}}};
 write(path.join(src,'defects',stem+'.json'),data);
 assert.deepEqual(packSurfaces(map,src),{relief:1,defects:1});
 const s=JSON.parse(zlib.gunzipSync(fs.readFileSync(snap)));
 assert.deepEqual(s.relief.chunks,[id]);assert.deepEqual(s.defects.chunks,[id]);
 const d=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(map,'defects',stem+'.json.gz'))));assert.deepEqual(d,data);
 // A reviewed copy is still subject to the exact current revision gate.
 const refreshed=path.join(tmp,'reviewed');fs.mkdirSync(refreshed);
 write(path.join(refreshed,'manifest.json'),{map_commit:'real',survey_map_commit:'old',source:'test',chunks:{[id]:{}}});
 write(path.join(refreshed,stem+'.json'),data);
 write(path.join(src,'defects','manifest.json'),{map_commit:'old',source:'test',chunks:{[id]:{}}});
 assert.deepEqual(packSurfaces(map,src,refreshed),{relief:1,defects:1});
 write(path.join(refreshed,'manifest.json'),{map_commit:'wrong',source:'test',chunks:{[id]:{}}});
 assert.deepEqual(packSurfaces(map,src,refreshed),{relief:1});
 write(path.join(src,'defects','manifest.json'),{map_commit:'real',source:'test',chunks:{[id]:{}}});
 assert.deepEqual(packSurfaces(map,src,path.join(tmp,'incompatible-review')),{relief:1},'explicit incompatible review cannot fall back to original coordinates');
 // No fabricated/unattributed single-view data can become a published line.
 data.lines[0].img=['123'];write(path.join(src,'defects',stem+'.json'),data);
 assert.throws(()=>packSurfaces(map,src),/Invalid photo-derived line/);
 console.log('Surface data provenance, map revision, raster bytes and multi-view gate verified');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
