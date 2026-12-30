import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import zlib from 'node:zlib';import {createHash} from 'node:crypto';
import {fitHeight,estimatedRoof,roofPhotoTone,materialRole,frontageDetails,MEDIUM_SOURCE,regionalHouseFamily,representativeHouseWall} from '../medium_building_core.mjs';
import {planHouse,houseBays} from '../houses3d.js';
import {FAMILIES} from '../city_families.mjs';
import {packMediumRoof,toneKey} from '../tools/medium_roof_pack.mjs';
const ring=[[0,0],[12,0],[12,8],[0,8]],base=22;
for(const h of [1.2,2.9,3.2,4.3,6.1,8.2,11]){
  for(const family of ['ranch','cape','colonial','victorian','garage']){
    const p=planHouse({id:'placeholder',ring,base,height:h,front:[0,-1],family,key:'block',garage:family==='garage',roofColour:'#7c786f',roofSource:MEDIUM_SOURCE,preserveHeight:true,heightEvidence:'Microsoft ML height estimate; not measured'});
    const mean=p.roof==='hip'?.5-Math.min(1,p.box.hs/p.box.hl)/6:.5;
    assert(p&&Math.abs(p.eave+p.rise*mean-base-h)<1e-8);
    const measured=planHouse({id:'measured',ring,base,height:h,front:[0,-1],family,key:'block',garage:family==='garage',preserveHeight:true,heightEvidence:'USGS 3DEP LiDAR height'});
    assert(Math.abs(measured.eave+measured.rise-base-h)<1e-8);
    assert(p.eave>=base&&p.rise>0);
    assert.equal(p.evidence.height,'Microsoft ML height estimate; not measured');assert.equal(p.evidence.roof_colour,MEDIUM_SOURCE);
    assert.equal(p.ring,ring,'footprint object unchanged');
    const details=frontageDetails(p,houseBays(p.frontEdge.L,true),5);assert(details.length<=5);
    for(const d of details)assert(d.z>=base&&d.z+d.h<p.eave);
  }
}
const unmapped=planHouse({id:'shed',ring,base,height:3,front:null,family:'garage',key:'unknown',garage:true,preserveHeight:true});
assert(unmapped.frontEdge.estimated);assert.equal(roofPhotoTone({roof_photo_swatch:'#777777'}),'#777777');assert.equal(roofPhotoTone({roof_photo_swatch:'bad'}),null);
assert.equal(estimatedRoof({id:'x',tags:{building:'house'}}),estimatedRoof({id:'x',tags:{building:'house'}}));
assert.equal(materialRole('fam_mill_red'),'brick');assert.equal(materialRole('auto_glass_blue'),null);assert.equal(materialRole('fam_metal_panel'),'metal');
for(const fam of Object.values(FAMILIES))for(const style of fam.looks)assert(materialRole(style)||style.includes('glass'),style);
assert.equal(regionalHouseFamily({id:'x',tags:{}},{height:4.2,area:110,blockFamily:'colonial'}),'ranch');
assert.equal(regionalHouseFamily({id:'x',tags:{'roof:shape':'hipped'}},{height:5.7,area:110,blockFamily:'colonial'}),'ranch');
assert.equal(representativeHouseWall({id:'x'},9,110,16000,12000),null);
const atlas=fs.readFileSync(new URL('../cloud/medium/building-detail.webp',import.meta.url)),attribution=JSON.parse(fs.readFileSync(new URL('../cloud/medium/material-sources.json',import.meta.url)));
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(sha(atlas),attribution.atlas_sha256);assert(atlas.length<300000);assert.equal(attribution.sources.length,8);assert(attribution.sources.every(s=>s.license==='CC0 1.0'));
const root=fs.mkdtempSync(path.join(os.tmpdir(),'roc-medium-roof-')),map=path.join(root,'map'),source=path.join(root,'source');
const put=(p,d)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(d))),read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
try{
  fs.mkdirSync(path.join(map,'chunks'),{recursive:true});fs.mkdirSync(source);
  const features=[{id:'a',kind:'building',height_m:6,geometry:{type:'Polygon',coordinates:[ring]}},{id:'b',kind:'building',roof_swatch:'#555555'},{id:'road',kind:'road'}];
  fs.writeFileSync(path.join(map,'about.json'),JSON.stringify({commit:'a'}));
  const snapshot={world:{id:'world',chunks:[{id:'256:0:0',hash:'before'}]}};
  put(path.join(map,'snapshot.json.gz'),snapshot);const tile=path.join(map,'chunks','256_0_0.json.gz');put(tile,{id:'256:0:0',features,streets:[]});
  const raw=zlib.gzipSync(Buffer.concat(['a','b'].map(id=>Buffer.from(toneKey(id)+'667078','hex'))));
  fs.writeFileSync(path.join(source,'roof-0.bin.gz'),raw);
  fs.writeFileSync(path.join(source,'roof-tones.json'),JSON.stringify({schema:'roc-roof-tone/1',base_map_commit:'a',world_id:'world',files:[{file:'roof-0.bin.gz',records:2,sha256:sha(raw)}],counts:{sampled:2}}));
  fs.writeFileSync(path.join(map,'about.json'),JSON.stringify({commit:'new-paint'}));
  assert.match(packMediumRoof(map,source).skipped,/not derived/);
  const result=packMediumRoof(map,source,{verifiedExtensionBaseCommit:'a'});assert.equal(result.applied_ids,1);assert.equal(result.preserved_prior_roofs,1);assert.equal(result.base_map_commit,'a');assert.equal(result.published_map_commit,'new-paint');
  const newFeatures=read(tile).features;assert.equal(newFeatures[0].roof_photo_swatch,'#667078');
  assert.deepEqual({...newFeatures[0],roof_photo_swatch:undefined},{...features[0],roof_photo_swatch:undefined});
  assert.deepEqual(newFeatures.slice(1),features.slice(1));assert.notEqual(read(path.join(map,'snapshot.json.gz')).world.chunks[0].hash,'before');
  const repeat=packMediumRoof(map,source,{verifiedExtensionBaseCommit:'a'});assert.equal(repeat.changed_chunks,0);
}finally{fs.rmSync(root,{recursive:true,force:true});}
console.log('Medium-building: source heights, stable footprints, bounded trim, licensed atlas, immutable roof evidence merge passed.');
