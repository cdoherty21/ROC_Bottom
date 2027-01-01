import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import zlib from 'node:zlib';
import {NEIGHBORHOOD_EVIDENCE,applyNeighborhoodEvidence,reviewedNoSidewalk,sidewalkDigest} from '../neighborhood_evidence.mjs';
import {packNeighborhoodEvidence} from '../tools/neighborhood_pack.mjs';
const map=process.argv[2];
assert.equal(Object.keys(NEIGHBORHOOD_EVIDENCE).length,3);
assert.equal(Object.values(NEIGHBORHOOD_EVIDENCE).reduce((n,q)=>n+q.trees.length,0),11);
assert.equal(Object.values(NEIGHBORHOOD_EVIDENCE).reduce((n,q)=>n+q.trees.reduce((m,g)=>m+g.remove.length,0),0),31);
const dummy=[{kind:'sidewalk',rings:[[[0,0],[2,0],[2,2]]]}];const trees=[[0,0,5,2,'lidar']];
assert.equal(applyNeighborhoodEvidence('256:0:0',dummy,trees).streets,dummy);
assert.equal(applyNeighborhoodEvidence('256:36:-24',dummy,trees,[]).streets,dummy);
for(const [id,plan] of Object.entries(NEIGHBORHOOD_EVIDENCE)){
  assert.equal(sidewalkDigest(plan.walk.rings),plan.walk.after);
  const g=plan.trees[0];const input=[...g.remove, ...trees];
  const a=applyNeighborhoodEvidence(id,dummy,input);
  assert.equal(a.streets,dummy);assert.equal(a.treeGroups,1);assert.deepEqual(a.trees,[g.add,...trees]);
  assert.equal(applyNeighborhoodEvidence(id,dummy,input.slice(1)).treeGroups,0);
  assert.equal(applyNeighborhoodEvidence(id,dummy,a.trees).trees,a.trees);
  assert.equal(applyNeighborhoodEvidence(id,dummy,input,[]).trees,input);
}
if(map){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'crescent-pack-'));try{
  for(const sub of ['chunks','detail'])fs.mkdirSync(path.join(tmp,sub));
  const rd=(dir,sub,file)=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,sub,file))));
  for(const id of Object.keys(NEIGHBORHOOD_EVIDENCE))for(const sub of ['chunks','detail']){
    const f=id.replaceAll(':','_')+'.json.gz';fs.copyFileSync(path.join(map,sub,f),path.join(tmp,sub,f));
  }
  const totals=packNeighborhoodEvidence(tmp);assert.deepEqual(totals,{tiles:3,sidewalkTiles:3,treeGroups:11,removedTreeDuplicates:20});
  for(const id of Object.keys(NEIGHBORHOOD_EVIDENCE)){
    const f=id.replaceAll(':','_')+'.json.gz',o=rd(map,'chunks',f),n=rd(tmp,'chunks',f),d=rd(map,'detail',f),e=rd(tmp,'detail',f);
    assert(o.features.some(reviewedNoSidewalk));assert.deepEqual(o.features,n.features);assert.deepEqual(o.streets.filter(s=>s.kind!=='sidewalk'),n.streets.filter(s=>s.kind!=='sidewalk'));
    assert.equal(sidewalkDigest(n.streets),NEIGHBORHOOD_EVIDENCE[id].walk.after);
    for(const g of NEIGHBORHOOD_EVIDENCE[id].trees){assert(e.trees.some(t=>JSON.stringify(t)===JSON.stringify(g.add)));assert(g.remove.every(o=>!e.trees.some(t=>JSON.stringify(t)===JSON.stringify(o))))}
    assert.deepEqual({...d,trees:[]},{...e,trees:[]});assert.deepEqual({...o,streets:[]},{...n,streets:[]});
  }
  assert.deepEqual(packNeighborhoodEvidence(tmp),{tiles:0,sidewalkTiles:0,treeGroups:0,removedTreeDuplicates:0});
  console.log('Actual pinned map pack exact unchanged geometry/source/terrain and duplicate crown guards PASS',totals);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
console.log('Scoped neighborhood identity, stale-map fail-closed, tree row grouping, idempotence and unaffected region tests passed');
