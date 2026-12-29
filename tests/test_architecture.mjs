import assert from 'node:assert/strict';
import {assessedHouseFamily,assessedCommercialTheme,interiorTheme,shopKinds} from '../architecture_core.mjs';
import {planHouse} from '../houses3d.js';
import {applyArchitectureOverlay,zoningFingerprint} from '../tools/dataroc/pack_overlays.mjs';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import zlib from 'node:zlib';
const f={kind:'building',id:'fixture',tags:{building:'house'},architecture:{style:'ranch',group:'residential',date:'2012',storeys:1,era:1960}};
assert.equal(assessedHouseFamily(f,5.5,100),'ranch');
assert.equal(assessedHouseFamily(f,10,100),null);
assert.equal(assessedHouseFamily({...f,tags:{...f.tags,'roof:shape':'gabled'}},5.5,100),null);
assert.equal(assessedHouseFamily({...f,architecture:{...f.architecture,style:'bungalow'}},5.5,100),'bungalow');
assert.equal(planHouse({id:'test',ring:[[0,0],[10,0],[10,10],[0,10]],base:0,height:6,front:[0,-1],family:'bungalow',key:'fixture'}).family,'bungalow');
const retail={tags:{shop:'clothes'},architecture:{date:'2012',group:'retail',era:1920}};
assert.equal(assessedCommercialTheme(retail),'retail');assert.equal(interiorTheme(retail).old,true);
assert.equal(interiorTheme({...retail,tags:{amenity:'school'}}),null);
assert.deepEqual(shopKinds('dining'),[0,1,2,5]);
assert.equal(shopKinds('office'),null);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arch-test-'));try{
 fs.mkdirSync(path.join(dir,'chunks'));fs.writeFileSync(path.join(dir,'about.json'),'{}');
 const geo={type:'Polygon',coordinates:[[[0,0],[1,0],[1,1],[0,0]]]};
 const p=path.join(dir,'chunks','256_0_0.json.gz'), write=(f)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify({features:[f]}))), read=()=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p))).features[0];
 const feature={id:'fixture',kind:'building',geometry:geo,tags:{building:'house'}};
 const doc={version:1,source_date:'2012',source:'test',records:{fixture:[zoningFingerprint(geo),'ranch','residential',1960,1]}};
 write(feature);assert.equal(applyArchitectureOverlay(dir,doc).buildings,1);assert.deepEqual(read().geometry,geo);assert.equal(read().architecture.style,'ranch');
 write({...feature,geometry:{...geo,coordinates:[[[0,0],[2,0],[2,1],[0,0]]]}});assert.equal(applyArchitectureOverlay(dir,doc).skipped,1);assert.equal(read().architecture,undefined);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('Architecture evidence guards and fictional material profiles passed.');
