import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as THREE from '../vendor/three.module.min.js';
import {planHighwayVisuals,routeShield,exitLabel,bridgeVisualJoints,roadVisualIndex,HIGHWAY_VISUAL_LIMITS} from '../highway_visual_core.mjs';
assert.deepEqual(routeShield('I 490'),{system:'I',number:'490',direction:''});
assert.deepEqual(routeShield('NY 590 North'),{system:'NY',number:'590',direction:'NORTH'});
assert.equal(routeShield('IL'),null);assert.equal(routeShield('something 123'),null);
assert.equal(exitLabel({'junction:ref':'25'}),null);
assert.deepEqual(exitLabel({'junction:ref':'25','destination:ref':'NY 31F',destination:'Fairport;East Rochester'}),{exit:'25',refs:['NY 31F'],names:['Fairport','East Rochester']});
assert.equal(exitLabel({'junction:ref':'<script>',destination:'Fairport'}),null);
assert.deepEqual(bridgeVisualJoints([[0,0,5,0],[40,0,5,40]]),[.85,39.15]);
assert.deepEqual(bridgeVisualJoints([[0,0,5,0],[1,0,5,1]]),[]);
const main={id:'main',kind:'road',points:[[-200,0],[0,0],[140,0],[340,0]],tags:{highway:'motorway',oneway:'yes',ref:'I 490',lanes:'3'}};
const ramp={id:'ramp',kind:'road',points:[[140,0],[165,-10],[200,-40]],tags:{highway:'motorway_link',oneway:'yes',lanes:'1','junction:ref':'25','destination:ref':'NY 31F',destination:'Fairport;East Rochester'}};
const bounds=[0,-128,256,128],onRoad=(x,y)=>Math.abs(y)<5,clear=(x,y)=>!onRoad(x,y);
const options={onRoad,safeSupport:clear,low:true};
const plan=planHighwayVisuals([main,ramp],bounds,options);
assert(plan.wear.length>0&&plan.rumble.length>0);assert(plan.signs.some(x=>x.kind==='portal'&&x.label.exit==='25'));
assert(plan.wear.length<=HIGHWAY_VISUAL_LIMITS.low.wear);assert(plan.rumble.length<=HIGHWAY_VISUAL_LIMITS.low.rumble);assert(plan.signs.length<=HIGHWAY_VISUAL_LIMITS.low.signs);
assert.deepEqual(plan,planHighwayVisuals([main,ramp],bounds,options),'deterministic rebuild');
assert(planHighwayVisuals([main,ramp],bounds,{...options,safeSupport:(x,y)=>y< -5}).signs.some(s=>s.kind==='cantilever'));
assert(!planHighwayVisuals([main,ramp],bounds,{...options,safeSupport:()=>false}).signs.length);
assert(!planHighwayVisuals([{...main,tags:{...main.tags,bridge:'yes'}}],bounds,options).wear.length);
assert(!planHighwayVisuals([{...main,tags:{...main.tags,tunnel:'yes'}}],bounds,options).wear.length);
assert(!planHighwayVisuals([{...main,tags:{...main.tags,highway:'residential'}}],bounds,options).wear.length);
assert(!planHighwayVisuals([main],bounds,{...options,onRoad:()=>false}).wear.length);
for(const row of [...plan.wear,...plan.rumble])assert(row.pts.every(([x,y])=>x>=bounds[0]&&x<=bounds[2]&&y>=bounds[1]&&y<=bounds[3]));
// Check the indexed containment against simple source polygon ray tests.
const square=[[0,0],[100,0],[100,100],[0,100]],hole=[[20,20],[40,20],[40,40],[20,40]],inside=roadVisualIndex([[square,hole]]);
assert(inside(5,5));assert(!inside(30,30));assert(!inside(-5,50));assert(inside(90,90));
// Reduced actual public source tile has the I-490 ramp's tagged destinations;
// verify representative panel can be generated with non-paved supports.
const d=JSON.parse(fs.readFileSync(new URL('highway_source_fixture.json',import.meta.url)));
const toWorld=rows=>rows.map(s=>s.rings.map(r=>r.map(([x,y])=>[x+d.bounds[0],y+d.bounds[1]])));
const sourceRoad=roadVisualIndex(toWorld(d.streets.filter(s=>s.kind==='road'))),sourcePavement=roadVisualIndex(toWorld(d.streets));
const sourcePlan=planHighwayVisuals(d.features,d.bounds,{onRoad:sourceRoad,safeSupport:(x,y)=>!sourcePavement(x,y),low:true});
const exit=sourcePlan.signs.find(s=>s.label.exit==='25');assert(exit,'mapped I-490 exit 25 can have representative tagged panel');assert.deepEqual(exit.label.names,['Fairport','East Rochester']);assert(!sourcePavement(...exit.right));if(exit.left)assert(!sourcePavement(...exit.left));
assert(sourcePlan.rumble.length>0&&sourcePlan.wear.some(x=>x.kind==='salt'));
// Load the actual render module with its normal bundled Three.js; only canvas
// raster APIs are emulated here. Real browser shader/visual QA is separate.
const modulePath=new URL('../highway_visuals3d.js',import.meta.url);
const js=fs.readFileSync(modulePath,'utf8').replace("import {FX} from '/facade_fx.js';",'const FX={skyHorizon:new THREE.Color()};').replace(/from '([^']+)'/g,(full,p)=>p.startsWith('/')?"from '"+new URL('..'+p,import.meta.url).href+"'":full);
const g=new Proxy({measureText:t=>({width:t.length*20})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>g})};
const {buildHighwayVisuals}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const render=buildHighwayVisuals({features:d.features,bounds:d.bounds,onRoad:sourceRoad,safeSupport:(x,y)=>!sourcePavement(x,y),ground:()=>0,low:true});
assert(render.group.children.length>=4);
const optical=render.group.children.filter(o=>o.renderOrder===-4&&o.material.transparent);assert.equal(optical.length,2);
assert(sourcePlan.markings.some(x=>x.kind==='yellow'));assert(sourcePlan.markings.some(x=>x.kind==='white'));
assert(sourcePlan.markings.length<=HIGHWAY_VISUAL_LIMITS.low.markings);assert(render.group.children.filter(o=>o.renderOrder===-2&&o.material.transparent).length===1);
assert(optical.every(o=>o.material.transparent&&!o.material.depthWrite&&!o.castShadow&&o.geometry.getAttribute('position').count>0));
assert(render.group.children.filter(o=>o.isInstancedMesh).length<=5,'members, footings, lenses and route plates batched');
assert(render.disposables.every(x=>typeof x.dispose==='function'));
console.log('Highway render planning: source tags, exact map tile, non-paved support gates, deterministic bounded wear, bridge end joints and two batched optical meshes passed.');

const leftOnly=planHighwayVisuals([main,ramp],bounds,{...options,safeSupport:(x,y)=>y>5}).signs.find(s=>s.label.exit==='25');
assert(leftOnly&&leftOnly.kind==='cantilever'&&leftOnly.left&&!leftOnly.right,'median-only sign may use clear left support');
for(const s of sourcePlan.signs.filter(s=>s.kind!=='route'))for(const p of [s.left,s.right].filter(Boolean))for(const f of [0,.28,1.18])assert(!sourcePavement(p[0]+s.dx*f,p[1]+s.dy*f),'each gantry footing clear of mapped pavement');
assert(sourcePlan.delineators.length>0&&sourcePlan.delineators.length<=HIGHWAY_VISUAL_LIMITS.low.delineators);
assert(sourcePlan.delineators.every(p=>!sourcePavement(p.x,p.y)&&p.side!==0));
assert.equal(render.group.getObjectByName('highway-ramp-reflectors').count,sourcePlan.delineators.length);
const leftRender=buildHighwayVisuals({features:[main,ramp],bounds,onRoad,safeSupport:(x,y)=>y>5,ground:()=>0,low:true});
assert(leftRender.group.userData.rocHighway.signs.some(s=>s.left&&!s.right&&s.kind==='cantilever'));
for(const r of [render,leftRender]){r.group.traverse(o=>{if(o.isInstancedMesh)o.dispose()});for(const x of r.disposables)x.dispose();}
delete globalThis.document;
