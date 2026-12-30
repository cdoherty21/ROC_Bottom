import assert from 'node:assert/strict';
import {streetFixtureStyle,fixtureLampHeads,closeFixtureSelection,STREET_FIXTURE_BUDGET} from '../street_fixture_style.mjs';
import {treeDiameter,trunkScale,treeTrunkRadius} from '../vegetation_core.mjs';
import {fixturePrism} from '../collision_core.mjs';
const f={id:'mapillary-1',k:'bench',src:'mapillary',x:-801,y:513};
const main={name:'East Main Street',highway:'primary',distance:8};
assert.equal(streetFixtureStyle(f,main),'bench_stone');
assert.equal(streetFixtureStyle({...f,k:'bin'},main),'bin_aggregate');
assert.equal(streetFixtureStyle({...f,k:'lamp'},main),'lamp_main');
assert.equal(streetFixtureStyle({...f,src:'estimated'},main),'bench');
assert.equal(streetFixtureStyle({...f,x:-900},main),'bench');
assert.equal(streetFixtureStyle(f,{...main,distance:40}),'bench');
assert.equal(streetFixtureStyle({...f,k:'lamp',x:500},{name:'Other',highway:'primary',distance:9}),'lamp_road');
assert.equal(streetFixtureStyle({...f,k:'lamp',x:500},{name:'Other',highway:'residential',distance:9}),'lamp_residential');
assert.equal(streetFixtureStyle({...f,k:'lamp',x:500},null),'lamp');
for(const a of [0,Math.PI/2,Math.PI]){
 const q=fixtureLampHeads('lamp_road',a)[0];
 assert.ok(Math.abs(Math.hypot(q.dx,q.dy)-1.55)<1e-8);assert.equal(q.head,6.91);
}
assert.equal(fixtureLampHeads('lamp',0).length,2);
const items=Array.from({length:100},(_,i)=>({id:String(i),x:i*.1,y:0}));
assert.equal(closeFixtureSelection(items,0,0,true).length,STREET_FIXTURE_BUDGET.low);
assert.equal(closeFixtureSelection(items,0,0,false).length,STREET_FIXTURE_BUDGET.auto);
assert.equal(closeFixtureSelection(items,500,0,true).length,0);
assert.equal(closeFixtureSelection(items,0,0,true)[0].id,'0');
assert.equal(treeDiameter([0,'roc-1','Acer',1]),null);
assert.equal(treeDiameter([0,'roc-1','Acer',1,20]),.508);
assert.equal(treeDiameter([0,'roc-1','Acer',1,999]),null);
assert.equal(treeTrunkRadius(12,[0,'roc-1','Acer',1,20]),.254);
assert.ok(trunkScale(12,12,[0,'roc-1','Acer',1,6])<trunkScale(12,12,[0,'roc-1','Acer',1,36]));
assert.equal(trunkScale(12,12,[0,'roc-1','Acer',1]),1);
const p=fixturePrism({k:'lamp',x:1,y:2,z:3,lampHeight:7.02});assert.ok(Math.abs(p.top-10.02)<1e-8);
console.log('Photo-context styles, exact retained placements, lens alignment, close LOD caps and municipal DBH/collision passed.');
// Selected free street art remains tiny, self-contained and optional: no new
// Meshopt runtime dependency or changed collision/placement scheme.
const {readFileSync}=await import('node:fs');
const {createHash}=await import('node:crypto');
const fixtures={bench:[1592,71608,'bcf83769f160a35690769cff4b55bd6912481a64298cdd8b57b674a667a07ea0'],hydrant:[1654,74556,'8ada5bb059f48b94694a1fa0bcaaaffaf6115eb27e0c0f8ff261724c640de40c'],'stop-sign':[480,54780,'e64f4d8fe9ef948b3e1cdb5670455cf23d3252083fd7ba5ce0206278e8c5272c']};
const route=JSON.parse(readFileSync('cloud/game_files.json','utf8'));
for(const [kind,[tris,bytes,sha]] of Object.entries(fixtures)){
 const f=`models/street/${kind}.glb`,b=readFileSync(f);assert.equal(b.length,bytes);assert.equal(createHash('sha256').update(b).digest('hex'),sha);
 assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(8),b.length);
 const doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));assert.ok(!doc.extensionsRequired.includes('EXT_meshopt_compression'));
 assert.equal(doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0),tris);
 assert.ok(doc.images.every(i=>Number.isInteger(i.bufferView)&&!i.uri));assert.ok(doc.materials.length<=2);
 assert.equal(route['/'+f],f);
}
const survey=readFileSync('survey_objects3d.js','utf8'),startup=readFileSync('play3d.js','utf8');
assert.ok(startup.includes('void loadSurveyArt();'));assert.ok(!/const assetsReady=.*loadSurveyArt\(\)/.test(startup));
assert.ok(survey.includes('if(s.farMeshes)fill(s.farMeshes,s.items.filter(f=>!wanted.has(f)))'));
assert.ok(survey.includes('for(const set of detailSets)'));assert.ok(survey.includes('art.get(kind),parts=imported||closeShapes.get(kind)'));
console.log('Three CC0 PBR GLBs, source-hash pinning, triangle/byte caps, self-contained textures, static routes and nonblocking fallback passed.');
