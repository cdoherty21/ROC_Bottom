import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import {ROSSMAN_HOUSES,ROSSMAN_ROADS,ROSSMAN_SURFACES,rossmanHouseProfile,rossmanSurfaceDigest,applyRossmanSurfaces,reviewedRossmanNoSidewalk} from '../rossman_evidence.mjs';
import {packRossmanEvidence} from '../tools/neighborhood_pack.mjs';
import {planHouse} from '../houses3d.js';
const read=p=>JSON.parse(zlib.gunzipSync(fs.readFileSync(p)));
assert.equal(Object.keys(ROSSMAN_HOUSES).length,46);
assert.equal(Object.values(ROSSMAN_HOUSES).filter(p=>p.family!=='garage').length,41);
assert.equal(Object.keys(ROSSMAN_SURFACES).length,4);
assert.equal(Object.values(ROSSMAN_SURFACES).reduce((n,p)=>n+p.driveways.length,0),28);
const mario=ROSSMAN_HOUSES['msft-global-6083fb436a5d35d46cb1'];
assert.equal(mario.family,'cape');assert.equal(mario.roofShape,'gabled');assert.equal(mario.sidingKind,'vinyl');
for(const p of Object.values(ROSSMAN_HOUSES)){
 assert(Math.abs(Math.hypot(...p.front)-1)<1e-5);assert(['cape','colonial','ranch','garage'].includes(p.family));
 assert(!p.roofColour||/^#[a-f0-9]{6}$/.test(p.roofColour));assert(!p.roofShape||['gabled','hipped'].includes(p.roofShape));
}
for(const p of Object.values(ROSSMAN_SURFACES)){
 assert(p.removedM2>0);assert(p.driveways.every(q=>q.kind==='parking'&&q.reviewedDriveway===true));
 for(const q of [...p.walks,...p.driveways])for(const r of q.rings)for(const v of r)assert(v.every(x=>Number.isFinite(x)&&x>=-.001&&x<=256.001));
}
const dummy=[{kind:'road',rings:[[[0,0],[1,0],[1,1]]]}];
assert.equal(applyRossmanSurfaces('256:27:12',dummy,[]),dummy);
assert.equal(applyRossmanSurfaces('256:0:0',dummy,[]),dummy);
assert.equal(rossmanHouseProfile({id:Object.keys(ROSSMAN_HOUSES)[0],kind:'building',points:[],tags:{building:'house'}}),null);
const map=process.argv[2];if(map){
 const ids=new Set();const roads=new Set();const root=fs.mkdtempSync(path.join(os.tmpdir(),'roc-rossman-test-'));
 try{
  fs.mkdirSync(path.join(root,'chunks'));
  for(const [id,p] of Object.entries(ROSSMAN_SURFACES)){
   const f=id.replaceAll(':','_')+'.json.gz',src=path.join(map,'chunks',f);const c=read(src);
   assert.equal(rossmanSurfaceDigest(c.streets),p.before,'published input exact');
   const changed=applyRossmanSurfaces(id,c.streets,c.features);assert.notEqual(changed,c.streets);
   assert.equal(rossmanSurfaceDigest(changed),p.after);
   assert.deepEqual(changed.filter(s=>s.kind!=='sidewalk'&&!s.reviewedDriveway),c.streets.filter(s=>s.kind!=='sidewalk'));
   assert.equal(applyRossmanSurfaces(id,changed,c.features),changed);
   assert.equal(applyRossmanSurfaces(id,c.streets,c.features.filter(f=>!reviewedRossmanNoSidewalk(f))),c.streets);
   c.features.filter(reviewedRossmanNoSidewalk).forEach(f=>{roads.add(f.id);assert(!reviewedRossmanNoSidewalk({...f,tags:{...f.tags,sidewalk:'both'}}))});
   fs.copyFileSync(src,path.join(root,'chunks',f));
  }
  const stats=packRossmanEvidence(root);assert.deepEqual(stats,{tiles:4,driveways:28,removedWalkM2:2606.45});
  assert.deepEqual(packRossmanEvidence(root),{tiles:0,driveways:0,removedWalkM2:0});
  // Four corrected road tiles plus nearby map tiles: exact matched profile guards.
  for(const i of [26,27,28])for(const j of [11,12,13]){
   const src=path.join(map,'chunks',`256_${i}_${j}.json.gz`);if(!fs.existsSync(src))continue;
   for(const f of read(src).features){const p=rossmanHouseProfile(f);if(!p)continue;ids.add(f.id);
    assert.equal(rossmanHouseProfile({...f,points:f.points.map((a,i)=>i===0?[a[0]+.2,a[1]]:a)}),null);
    assert.equal(rossmanHouseProfile({...f,tags:{...f.tags,shop:'yes'}}),null);
    const ring=f.points.slice(0,-1);const q=planHouse({id:f.id,ring,base:0,height:f.height_m,front:p.front,family:p.family,key:'Rossman',garage:p.family==='garage',roofShape:p.roofShape,roofColour:p.roofColour,sourceSiding:p.sidingKind,preserveHeight:true,heightEvidence:f.height_status});
    assert(q&&q.frontEdge&&q.ring===ring&&q.eave>=0&&q.rise>0);
    if(/Microsoft ML height estimate/i.test(f.height_status)){const mean=q.roof==='hip'?.5-Math.min(1,q.box.hs/q.box.hl)/6:.5;assert(Math.abs(q.eave+mean*q.rise-f.height_m)<1e-8)}
   }
  }
  assert.equal(ids.size,46);assert.equal(roads.size,Object.keys(ROSSMAN_ROADS).length);
  console.log('46 matched structures, original road/footprint source rows unchanged, 28 pavement pieces, idempotent exact map guard PASS',stats);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
}
console.log('Rossman scoped evidence tests PASS');
