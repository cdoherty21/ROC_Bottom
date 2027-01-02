import assert from 'node:assert/strict';
import {streetFixtureStyle,fixtureLampHeads,closeFixtureSelection,STREET_FIXTURE_BUDGET,publicTransitRole,planTransitFurniture,transitLocal,TRANSIT_FURNITURE_CAP} from '../street_fixture_style.mjs';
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


// Existing public-transit shelter/stop source records only. The representative
// built envelope is validated against actual walk, source footprint and grade.
const roads=[{id:'source-road',kind:'road',tags:{highway:'residential'},points:[[0,15],[80,15]]}];
const point={id:'source-shelter-point',kind:'poi',geometry:{type:'Point'},points:[[20,20]],tags:{highway:'bus_stop',shelter:'yes'}};
const polyRing=[[29,19.3],[33,19.3],[33,20.9],[29,20.9],[29,19.3]];
const shelter={id:'source-shelter-polygon',kind:'building',geometry:{type:'Polygon',coordinates:[polyRing]},points:polyRing,tags:{amenity:'shelter',shelter_type:'public_transport',height:'2.65 m'}};
const stop={id:'source-stop',kind:'point',geometry:{type:'Point'},points:[[45,20]],tags:{highway:'bus_stop'}};
const generic={...point,id:'generic-shelter',tags:{amenity:'shelter'}};
const bounds=[0,0,80,40],ground=(x,y)=>({z:5,kind:y<16.9?'road':'walk'});
assert.equal(publicTransitRole(point),'shelter');assert.equal(publicTransitRole(shelter),'shelter');assert.equal(publicTransitRole(stop),'stop');assert.equal(publicTransitRole(generic),null);
assert.equal(publicTransitRole({...shelter,tags:{...shelter.tags,access:'private'}}),null);
const plan=planTransitFurniture({features:[generic,stop,point,shelter],roads,bounds,ground});
assert.equal(plan.length,3);
const mappedPoly=plan.find(p=>p.id===shelter.id),mappedPoint=plan.find(p=>p.id===point.id);
assert.ok(mappedPoly.replaceBuilding&&!mappedPoint.replaceBuilding);
assert.equal(mappedPoly.heightSource,'osm-height');assert.equal(mappedPoly.h,2.65);
assert.equal(mappedPoly.source,'osm-public-transit-footprint');assert.equal(mappedPoint.source,'osm-public-transit-point');
assert.deepEqual([mappedPoint.x,mappedPoint.y],[20,20],'source point immovable');
assert.ok(mappedPoint.ny<0,'open shelter faces the mapped public road');
assert.ok(mappedPoly.w<4&&mappedPoly.d<1.6&&mappedPoly.bench,'fits inside mapped shelter outline');
for(const p of plan)assert.ok(Math.abs(p.z-5)<=.0081);
assert.deepEqual(planTransitFurniture({features:[generic,stop,point,shelter],roads,bounds,ground}),plan,'stable source placement');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:()=>({z:5,kind:'road'})}).length,0,'never in a vehicle lane');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:(x,y)=>({z:5,kind:y<19?'road':'walk'})}).length,0,'withhold if opening/bypass constricted');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:(x,y)=>({z:x*.3,kind:'walk'})}).length,0,'unsafe terrain grade');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground,blocked:()=>true}).length,0,'withhold occupied footprints');
assert.equal(planTransitFurniture({features:[shelter],roads,bounds,ground,protectedBuilding:()=>true}).length,0,'preserve protected mapped structures');
assert.equal(planTransitFurniture({features:[point],roads,bounds:[20,0,80,40],ground}).length,0,'no clipped boundary');
const many=Array.from({length:9},(_,i)=>({...point,id:'s'+i,points:[[10+i*6,20]]}));
for(const low of [true,false])assert.equal(planTransitFurniture({features:many,roads,bounds,ground,low}).length,TRANSIT_FURNITURE_CAP[low?'low':'auto']);
console.log('public transit source-preservation, footprint and walk-clearance checks passed');

const gapGround=(x,y)=>({z:y<18.55?5.10:5,kind:y<18.55?'walk':'terrain'});
const connector=planTransitFurniture({features:[point],roads,bounds,ground:gapGround})[0];
assert.ok(connector?.apron,'short absent apron is bridged only to a measured walk');
assert.deepEqual(connector.apron.ends,[5.108,5.108,5.108,5.108,5.108]);
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:()=>({z:5,kind:'terrain'})}).length,0,'no invented standalone sidewalk');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:(x,y)=>({z:5,kind:x<20?'terrain':y<18.55?'walk':'terrain'})}).length,0,'all lateral lanes must connect');
assert.equal(planTransitFurniture({features:[point],roads,bounds,ground:gapGround,blocked:(x,y)=>y<19&&y>18.6}).length,0,'no apron across a physical obstruction');
