import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import zlib from 'node:zlib';import {createHash} from 'node:crypto';
import {fitHeight,estimatedRoof,roofPhotoTone,materialRole,frontageDetails,MEDIUM_SOURCE,regionalHouseFamily,representativeHouseWall,houseWindowScale} from '../medium_building_core.mjs';
import {planHouse,houseBays,houseRoofSurface} from '../houses3d.js';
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

// New roof forms follow explicit source tags and keep the pre-existing
// collision envelope, footprint identity and measured height invariant.
const opts={id:'roof-source',ring,base,height:8.2,front:[0,-1],family:'colonial',key:'block',preserveHeight:true,heightEvidence:'USGS 3DEP LiDAR height'};
const legacy=planHouse(opts);
for(const [tag,form] of [['half-hipped','halfhip'],['gambrel','gambrel'],['mansard','mansard'],['skillion','skillion'],['saltbox','saltbox'],['pyramidal','pyramid']]){
 const p=planHouse({...opts,roofShape:tag,roofDirection:'NE'}),R=houseRoofSurface(p);
 assert.equal(p.roof,form);assert.equal(p.ring,legacy.ring);assert.equal(p.base,legacy.base);assert.equal(p.eave+p.rise,legacy.eave+legacy.rise);
 assert(p.evidence.roof_shape.startsWith('OSM'));assert(R.creases.length<=9);
 for(const [x,y] of ring)assert(Number.isFinite(R.z(x,y))&&R.z(x,y)>=p.eave-.5&&R.z(x,y)<=p.eave+p.rise+.0001);
 const protectedPlan=planHouse({...opts,roofShape:tag,roofDirection:'NE',roofOrientation:'across',visualProtected:true});
 assert.equal(protectedPlan.roof,legacy.roof);assert.equal(protectedPlan.roofBox.hl,legacy.box.hl);
}
const across=planHouse({...opts,roofShape:'gabled',roofOrientation:'across'});assert.equal(across.roofBox.hl,legacy.box.hs);assert.equal(across.roofBox.hs,legacy.box.hl);assert.equal(across.eave+across.rise,legacy.eave+legacy.rise);
const skillion=planHouse({...opts,roofShape:'skillion',roofDirection:'90'}),skill=houseRoofSurface(skillion);
assert(skill.z(0,4)>skill.z(12,4),'mapped direction east is downslope');
const gambrel=planHouse({...opts,roofShape:'gambrel'}),g=houseRoofSurface(gambrel);
assert(Math.abs(g.z(gambrel.box.cx,gambrel.box.cy)-gambrel.eave-gambrel.rise)<1e-8);
assert.equal(g.creases.length,3);
assert.equal(houseWindowScale(.1),.86);assert.equal(houseWindowScale(.3),1);assert.equal(houseWindowScale(.6),1.15);assert.equal(houseWindowScale(.9),1.03);assert.equal(houseWindowScale(.1,true),1);
assert.equal(materialRole('fam_school'),'brick');
const packed=fs.readFileSync(new URL('../cloud/medium/building-relief.webp',import.meta.url)),relief=JSON.parse(fs.readFileSync(new URL('../cloud/medium/relief-sources.json',import.meta.url)));
assert.equal(sha(packed),relief.atlas_sha256);assert.equal(relief.source_atlas_sha256,sha(atlas));assert.equal(packed.length,relief.bytes);assert(packed.length<800000);
assert.deepEqual(relief.resolution,[1024,512]);assert.equal(relief.normal_sources.length,8);assert(relief.normal_sources.every(s=>s.license==='CC0 1.0'&&s.physical_width_m>0&&s.normal_sha256.length===64));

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
