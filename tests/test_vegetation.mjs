import assert from 'node:assert/strict';
import {trunkScale,treeKey,vegetationHash,treeLook,grassSample,grassBudget,nearTreeBudget,natureBudget,patchNoise,growthPatch,barkRadius,natureSample,natureKind,turfNeedsConform} from '../vegetation_core.mjs';
import {TREE_INVENTORY} from '../tree_inventory.mjs';
const choices=new Set(),ids=new Set();
for(const [key,record] of Object.entries(TREE_INVENTORY)){
  assert.match(key,/^-?\d+,-?\d+$/);
  assert.ok(record[0]>=0&&record[0]<=4&&record[3]>=0&&record[3]<=3.5);
  assert.ok(record[1].startsWith('roc-'));assert.ok(!ids.has(record[1]));ids.add(record[1]);choices.add(record[0]);
  const [x,y]=key.split(',').map(v=>Number(v)/10);assert.equal(treeKey(x,y),key);
  assert.equal(treeLook(x,y,9,3,record).k,record[0]);
}
assert.equal(choices.size,5);assert.ok(ids.size>10000);
for(let i=-50;i<50;i++)for(let j=-10;j<10;j++){
  const l=treeLook(i,j,8,3),m=treeLook(i,j,8,3);
  assert.deepEqual(l,m);assert.ok(l.k>=0&&l.k<4);assert.ok(l.color.every(c=>c>=.65&&c<=1.1));
  assert.ok(vegetationHash(i,j)>=0&&vegetationHash(i,j)<1);
  const a=grassSample(i,j),b=grassSample(i,j);
  assert.deepEqual(a,b);if(a){
    assert.ok(a.x>i*.32&&a.x<(i+1)*.32);assert.ok(a.y>j*.32&&a.y<(j+1)*.32);
    assert.ok(a.height>=.04&&a.height<.19);assert.ok(a.hue>=0&&a.hue<=1);
  }
}
assert.equal(grassBudget(true),2200);assert.equal(grassBudget(false),5500);
console.log('Foliage data, stable species keys, varied grass and fixed instance budgets passed:',ids.size);

assert.equal(nearTreeBudget(true),12);assert.equal(nearTreeBudget(false),36);
assert.deepEqual(natureBudget(true),{broadleaf:105,sedge:55,stone:32});
assert.deepEqual(natureBudget(false),{broadleaf:230,sedge:110,stone:75});
let count=0,spread=new Set();
for(let i=-24;i<24;i++)for(let j=-24;j<24;j++){
  const x=i*.31,y=j*.31,v=growthPatch(x,y);
  assert.ok(v>=0&&v<=1);assert.equal(v,growthPatch(x,y));
  assert.ok(Math.abs(patchNoise(x,y,5.7,83)-patchNoise(x+.001,y,5.7,83))<.002);
  const n=natureSample(i,j);assert.deepEqual(n,natureSample(i,j));if(!n)continue;
  count++;assert.ok(n.x>i*1.12&&n.x<(i+1)*1.12&&n.y>j*1.12&&n.y<(j+1)*1.12);
  assert.equal(natureKind(n,.81,false),null);
  const lawn=natureKind(n,0,false,'summer');if(lawn){assert.equal(lawn.kind,'broadleaf');assert.ok(lawn.height<.13);spread.add(lawn.spread.toFixed(3));}
  const bank=natureKind(n,.24,true);if(bank&&bank.kind==='stone')assert.ok(bank.height<=.2);
}
assert.ok(count>300&&spread.size>30);
const shape={r:.4,shape:.5,patch:.55};assert.equal(natureKind(shape,0,true).kind,'sedge');assert.equal(natureKind(shape,0,false).kind,'broadleaf');
assert.equal(natureKind({...shape,r:.07},.22,true).kind,'stone');assert.equal(natureKind({...shape,r:.07},0,false,'fall').litter,true);
for(let i=0;i<100;i++){const a=i/100*2*Math.PI;const radius=barkRadius(.02,a,.04,23,1);assert.ok(radius>=.015&&radius<=.04);assert.ok(Math.abs(barkRadius(.02,a,.04,23,0)-barkRadius(.02,a+2*Math.PI,.04,23,0))<1e-10);}
assert.ok(barkRadius(.02,0,0,23,1)>barkRadius(.02,0,0,23,0));
console.log('Organic bark radius, nonperiodic growth patches, deterministic nature accents, shore/slope gates and LOD caps passed');

import {terrainMeshHeight,conformTerrainTriangle} from '../road_grade_core.mjs';
const tr=[[0,0],[4,0],[0,4]],terrain={x0:0,y0:0,n:2,grid:4,h:[0,0,0,2]};
const hh=(x,y)=>terrainMeshHeight(terrain,x,y,1);
assert.equal(turfNeedsConform(tr,(x,y)=>x*.12+y*.04),false);
assert.ok(turfNeedsConform(tr,hh),'ridge through diagonal needs alignment');
const pieces=conformTerrainTriangle(tr,0,0,4);assert.ok(pieces.length>1);
for(const p of pieces){const [x,y]=[0,1].map(i=>p.reduce((sum,q)=>sum+q[i],0)/3);assert.ok(Math.abs(p.reduce((sum,q)=>sum+hh(...q),0)/3-hh(x,y))<1e-8);}
console.log('Grass overlay follows terrain diagonal only where needed.');

// Actual atlas upgrade preserves the existing lower (evergreen) texture and
// all its mip levels, while writing the photographed broadleaf rows bottom-up.
import fs from 'node:fs';
const treeSource=fs.readFileSync(new URL('../tree3d.js',import.meta.url),'utf8');
const helpers=treeSource.slice(treeSource.indexOf('function coverageMips('),treeSource.indexOf('// Keep the exact existing texture'));
const {coverageMips,applyPhotoBroadleaf}=new Function(helpers+'return {coverageMips,applyPhotoBroadleaf}')();
const w=1024,old=new Uint8Array(w*w*4);
for(let j=0;j<old.length;j+=4){old[j]=15;old[j+1]=81;old[j+2]=19;old[j+3]=(j/4)%3?255:0;}
const original=coverageMips(old,w,w),map={image:{data:old},mipmaps:original,userData:{}};
const photo=new Uint8ClampedArray(w*512*4);photo.set([80,115,45,255],0);
assert.equal(applyPhotoBroadleaf(map,new Uint8Array(5)),false);
assert.equal(applyPhotoBroadleaf(map,photo),true);
assert.equal(map.userData.rocPhotoBroadleaf,true);
assert.equal(map.image.data[(1023*w)*4],80);
assert.equal(map.image.data[(1023*w)*4+3],255);
for(let k=0;k<map.mipmaps.length-1;k++){const d=map.mipmaps[k].data;assert.deepEqual(d.subarray(0,d.length/2),original[k].data.subarray(0,d.length/2));}
assert.ok(treeSource.includes('setTimeout(load,3000)'));
const manifest=JSON.parse(fs.readFileSync(new URL('../cloud/game_files.json',import.meta.url),'utf8'));
assert.equal(manifest['/models/trees/broadleaf-photo.webp'],'models/trees/broadleaf-photo.webp');
assert.ok(fs.statSync(new URL('../models/trees/broadleaf-photo.webp',import.meta.url)).size<180000);
console.log('Optional 135KB photographic foliage atlas: orientation, fallback, exact evergreen mip preservation and route passed.');

// Execute actual near/far/dist archetype construction against repository
// Three.js, with the simple merge adapter restricted to identical geometry
// attributes used by this generator. No browser/DOM or network dependency.
const THREE=await import('data:text/javascript;base64,'+fs.readFileSync(new URL('../vendor/three.module.min.js',import.meta.url)).toString('base64'));
function mergeForTreeTest(gs){
 const out=new THREE.BufferGeometry(),keys=Object.keys(gs[0].attributes),indices=[];let off=0;
 for(const key of keys){const a=gs[0].attributes[key],n=gs.reduce((s,g)=>s+g.attributes[key].array.length,0),v=new a.array.constructor(n);let at=0;for(const g of gs){v.set(g.attributes[key].array,at);at+=g.attributes[key].array.length;}out.setAttribute(key,new THREE.BufferAttribute(v,a.itemSize,a.normalized));}
 for(const g of gs){for(const v of g.index.array)indices.push(v+off);off+=g.attributes.position.count;}out.setIndex(indices);return out;
}
const woodSource=treeSource.slice(treeSource.indexOf('function rng'),treeSource.indexOf('// LiDAR crowns')).replace('export function treeArchetypes','function treeArchetypes');
const archetypes=new Function('THREE','mergeGeometries','barkRadius',woodSource+'return treeArchetypes();')(THREE,mergeForTreeTest,barkRadius);
const baseline=[[3008,336,3042,142,146,12,26],[2740,336,2772,136,132,12,22],[3544,336,3580,154,172,12,30],[2740,336,2772,136,132,12,22],[3300,312,2960,184,148,12,26]];
const ratios=[.5712624770109713,.4818192004765574,.4428146017979183,.6440260959809277,.5613664269553439];
const heights=[1.0800524423230458,1.1806357619924939,1.031901850380585,1.0329605179843508,1.0322796272302266];
for(let i=0;i<archetypes.length;i++){
 const a=archetypes[i];
 for (const {leaves} of [a.near,a.far,a.dist]) {
   const {rocSeason,position} = leaves.attributes;
   assert.equal(rocSeason.count,position.count);
   assert.equal(rocSeason.getX(0),i===4?1:0);
   const tones = new Set();
   for(let j=0;j<leaves.index.count;j+=3) {
     const tone=rocSeason.getZ(leaves.index.getX(j));
     tones.add(tone);
     for(let k=1;k<=2;k++) assert.equal(rocSeason.getZ(leaves.index.getX(j+k)),tone);
   }
   assert.ok(tones.size>5,'different sprays carry their own stable hue');
 }
 const g=[a.near.wood,a.near.stem,a.near.leaves,a.far.wood,a.far.leaves,a.dist.wood,a.dist.leaves],n=g.map(g=>g.index.count/3),old=baseline[i];
 assert.equal(n[2],old[2],'unchanged near canopy triangles');
 assert.equal(n[3],old[3],'unchanged far wood triangles');
 assert.equal(n[5],old[5],'unchanged distant wood triangles');
 if(i===4) assert.deepEqual(n.slice(2),old.slice(2),'unchanged evergreen LOD');
 else {
   assert.ok(n[4]>old[4]&&n[4]<=old[4]*1.30,'bounded denser broadleaf far cards');
   assert.ok(n[6]>old[6]&&n[6]<=old[6]*1.65,'bounded denser broadleaf distant cards');
 }
 assert.ok(Math.abs(a.ratio-ratios[i])<1e-8&&Math.abs(a.normalizer-heights[i])<1e-8,'same source-driven crown dimensions');
 assert.ok(n[0]>old[0]&&n[1]>old[1]);assert.ok(n.slice(0,3).reduce((a,b)=>a+b,0)<1.10*old.slice(0,3).reduce((a,b)=>a+b,0));
 for(const mesh of g){assert.ok(mesh.attributes.position.array.every(Number.isFinite));assert.ok(mesh.attributes.normal.array.every(Number.isFinite));}
}
const {treeBarkTint}=await import('../vegetation_core.mjs');
for(const rec of [[0,'roc-test','Acer saccharum'],[0,'roc-test','Quercus rubra'],[2,'roc-test','Betula papyrifera'],[4,'roc-test','Pinus strobus'],null]){
 const a=treeBarkTint(1,2,rec);assert.deepEqual(a,treeBarkTint(1,2,rec));assert.ok(a.every(v=>v>.8&&v<1.25));
}
assert.notDeepEqual(treeBarkTint(1,2,[0,'','Acer saccharum']),treeBarkTint(1,2,[0,'','Quercus rubra']));
console.log('Continuous bark lofts, fine winter forks, bounded near triangle growth, unchanged crown dimensions and evergreen LOD, bounded broadleaf LOD and stable bark tints passed.');

// Two identical trees in one batch, one behind the player. Turn between
// streaming ticks so a stale visibility decision would be obvious.
{
  const time = {value: 1000, now() { return this.value; }};
  const source = treeSource.slice(treeSource.indexOf('const planted ='), treeSource.indexOf('// Leaf atlas')).replaceAll('export function', 'function');
  const {plantTrees, tickTrees} = new Function('THREE','treeArchetypes','treeLook','treeBarkTint','trunkScale','nearTreeBudget','breakawayKey','performance',
    'const V3=(...v)=>new THREE.Vector3(...v), UP=V3(0,1,0);'+source+'return {plantTrees,tickTrees};')(
      THREE,()=>archetypes,treeLook,treeBarkTint,trunkScale,nearTreeBudget,(_,x,y)=>x+','+y,time);
  const scene = new THREE.Scene(), chunk = new THREE.Group(), camera = new THREE.PerspectiveCamera(62,16/9,.1,1500);
  const options = {woodMat:new THREE.MeshBasicMaterial(),leafMat:new THREE.MeshBasicMaterial(),groundAt:()=>0,low:true,shadows:false};
  const record = [0,'roc-test','Acer saccharum',1];
  scene.add(chunk);
  plantTrees([20,-20].map(y=>[0,y,8,3,'test',record]),chunk,options);
  camera.position.y = 2;
  const tick = () => tickTrees(scene,camera,options);
  tick();
  const [wood, stem, leaves] = scene.children.find(o=>o.name==='near trees').children;
  for (const mesh of [wood,stem,leaves]) {
    assert.equal(mesh.count,1);
    assert.equal(mesh.instanceMatrix.array[14],-20);
  }
  const version = wood.instanceMatrix.version;
  tick();
  assert.equal(wood.instanceMatrix.version,version,'stationary camera reuses instance buffers');
  camera.rotation.y = Math.PI;
  tick();
  assert.equal(wood.instanceMatrix.array[14],20,'turn restores tree immediately');
  camera.rotation.y = Math.PI/2;
  tick();
  assert.equal(wood.count,0);
  options.low=false; options.shadows=true; options.winter=true; time.value+=400;
  tick();
  assert.equal(wood.count,2,'retain offscreen shadow casters');
  assert.equal(leaves.visible,false);
  scene.remove(chunk); time.value+=400; tick();
  assert.equal(wood.count,0,'unloaded trees leave the shared pool');
}
