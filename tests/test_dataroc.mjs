import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import zlib from 'node:zlib';import {createHash} from 'node:crypto';
import {applyTreeOverlay,applyRoadOverlay,treeFingerprint,roadSignature,applyZoningOverlay,zoningFingerprint} from '../tools/dataroc/pack_overlays.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const put=(p,d)=>fs.writeFileSync(p,zlib.gzipSync(JSON.stringify(d)));
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roc-data-'));fs.mkdirSync(path.join(dir,'detail'));fs.mkdirSync(path.join(dir,'chunks'));
 fs.writeFileSync(path.join(dir,'about.json'),JSON.stringify({commit:'test'}));
 const k='256_0_0',detail=path.join(dir,'detail',k+'.json.gz'),chunk=path.join(dir,'chunks',k+'.json.gz'),gps=path.join(dir,'roads.json.gz');
 const trees=[[10,10,9,3,'lidar'],[40,40,8,2,'osm']];put(detail,{trees,terrain_cm:'original'});
 const points=[[3,0],[3,60]],geometry={type:'LineString',coordinates:points};
 put(chunk,{features:[{id:'osm-way-9',kind:'road',name:null,tags:{highway:'residential'},geometry}]});
 put(gps,{roads:[{name:null,points,tags:{highway:'residential'}}]});
 return {dir,k,detail,chunk,gps,trees,points};
}
test('municipal trunk edits retain measured dimensions, terrain and the original map geometry',()=>{
 const f=fixture();try{
  const doc={version:1,map_commit:'test',fixture_reference_sha256:'fixture',chunks:{[f.k]:{geometry_sha256:sha(fs.readFileSync(f.chunk)),tree_fingerprint:treeFingerprint(f.trees),moves:[[0,f.trees[0],[11,11,9,3,'dataroc_lidar',[0,'roc-1','Acer',1.41,15]]]],adds:[[80,80,5,2,'dataroc_estimated_size',[3,'roc-2','Malus',0,4]]]}}};
  assert.deepEqual(applyTreeOverlay(f.dir,doc,'fixture'),{moved:1,enriched:0,added:1,chunks:1,skipped:0});
  const out=read(f.detail);assert.equal(out.terrain_cm,'original');assert.deepEqual(out.trees[0].slice(0,4),[11,11,9,3]);assert.deepEqual(out.trees[1],f.trees[1]);assert.equal(out.trees.length,3);
  assert.equal(sha(fs.readFileSync(f.chunk)),doc.chunks[f.k].geometry_sha256);
  assert.equal(applyTreeOverlay(f.dir,doc,'fixture').skipped,1); // never apply twice
 }finally{fs.rmSync(f.dir,{recursive:true,force:true});}
});
test('changed fixture source or changed terrain/geometry never silently applies stale coordinates',()=>{
 const f=fixture();try{
  const doc={version:1,map_commit:'test',fixture_reference_sha256:'fixture',chunks:{[f.k]:{geometry_sha256:'wrong',tree_fingerprint:treeFingerprint(f.trees),moves:[],adds:[]}}};
  assert.match(applyTreeOverlay(f.dir,doc,'new').reason,/fixture/);
  assert.equal(applyTreeOverlay(f.dir,doc,'fixture').skipped,1);
  assert.deepEqual(read(f.detail).trees,f.trees);
 }finally{fs.rmSync(f.dir,{recursive:true,force:true});}
});
test('road reconciliation fills only missing official road names; geometry and routing attributes remain identical',()=>{
 const f=fixture();try{
  const doc={version:1,map_commit:'test',roads_sha256:sha(fs.readFileSync(f.gps)),changes:{'osm-way-9':{name:'Test Avenue',signature:roadSignature(f.points)}},chunks:{[f.k]:{sha256:sha(fs.readFileSync(f.chunk)),names:{'osm-way-9':'Test Avenue'}}}};
  const r=applyRoadOverlay(f.dir,doc);assert.equal(r.named,1);assert.equal(r.gpsSegments,1);
  const g=read(f.chunk).features[0];assert.equal(g.name,'Test Avenue');assert.deepEqual(g.geometry.coordinates,f.points);assert.equal(g.tags.highway,'residential');assert.equal(read(f.gps).roads[0].name,'Test Avenue');
 }finally{fs.rmSync(f.dir,{recursive:true,force:true});}
});

test('zoning only applies to exact footprints across map revisions and never changes geometry or tags',()=>{
 const f=fixture();try {
  const g={type:'Polygon',coordinates:[[[1,1],[10,1],[10,10],[1,10],[1,1]]]};
  const b={kind:'building',id:'osm-way-12',geometry:g,tags:{building:'yes'},height_m:7};
  const changed={...b,id:'osm-way-13'};
  const second=path.join(f.dir,'chunks','256_1_0.json.gz');
  put(f.chunk,{features:[b,changed]});put(second,{features:[b,{...changed,geometry:{...g,coordinates:[[[1,1],[12,1],[10,10],[1,10],[1,1]]]}}]});
  const data={version:1,map_commit:'older',source:'test',source_date:'2020-11-11',records:{
    'osm-way-12':[zoningFingerprint(g),'Rochester','R-1','Residential - Low Density','residential_low',1],
    'osm-way-13':[zoningFingerprint(g),'Rochester','R-1','Residential - Low Density','residential_low',1]}};
  const r=applyZoningOverlay(f.dir,data);
  assert.equal(r.buildings,1);assert.equal(r.skipped,1);assert.equal(r.chunks,2);
  for(const p of [f.chunk,second]){
   const [a,c]=read(p).features;assert.equal(a.zoning.date,'2020-11-11');assert.deepEqual(a.tags,b.tags);assert.deepEqual(a.geometry,g);assert.equal(a.height_m,7);assert.equal(c.zoning,undefined);
  }
 }finally{fs.rmSync(f.dir,{recursive:true,force:true});}
});
