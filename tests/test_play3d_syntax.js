'use strict';
// play3d.js is an ES module (imports the bundled three.js); `node --check` needs an .mjs name to parse it as one.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roc3d-'));
try{
  for(const name of ['failure_state.mjs','failure_body.mjs','action_core.mjs','play3d.js','photoreal3d.js','shafts.js','surface.js','water3d.js','road_grade_core.mjs','facade_fx.js','open_world.js','story_campaign.mjs','story_core.mjs','story_menu.mjs','story_sites.mjs','story3d.js','phone_ui.mjs','gameplay.js','street_detail.js','curb_layout.mjs','relief3d.js','pavement3d.js','defects3d.js','kit3d.js','connor.js','vehicles.js','game_shell.js','weather.js','radio.js','life.js','props3d.js','humanoid.js','tree3d.js','foliage3d.js','tree_inventory.mjs','vegetation_core.mjs','sidewalk.js','photoreal_decode.js','signs3d.js','landmarks3d.js','recon3d.js','houses3d.js','forms3d.js','city_forms.mjs','city_families.mjs','pistol3d.js','wet_reflect.js','car3d.js','car_core.mjs','locomotion.js','camera_rig.js','sfx.js','vehicle_physics.js','police.js','police_world.js','junctions3d.js','street_asset_core.mjs','county_signals.mjs','survey_objects3d.js','world_sim.js','shops.js','jobs.js','wardrobe.js','studio_update.js','vendor/three.module.min.js']){const out=path.join(dir,path.basename(name).replace(/\.js$/,'.mjs'));fs.copyFileSync(name,out);execFileSync(process.execPath,['--check',out]);}
  const src=fs.readFileSync('play3d.js','utf8');
  if(!src.includes("from '/vendor/three.module.min.js'"))throw Error('play3d.js must import the locally bundled three.js');
  if(/https?:\/\//.test(src.replace(/\/\/.*$/gm,'')))throw Error('play3d.js must not reference external URLs (offline play)');
  console.log('3D module syntax and offline-import checks passed');
}finally{fs.rmSync(dir,{recursive:true,force:true});}

 // Execute the real streaming coordinator with deferred loads, without WebGL.
 const vm=require('node:vm'),assert=require('node:assert/strict');
 const source=fs.readFileSync('play3d.js','utf8');
 const begin=source.indexOf('let building = 0;');
 const end=source.indexOf('// ---------------------------------------------------------------------------',begin);
 assert(begin>=0&&end>begin);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 (async()=>{
   for(const failOld of [false,true]){
     const chunks=new Map(),cache=new Map(),requests=[],built=[],errors=[];
     let disposed=0;
     const context=vm.createContext({
       chunks,stream:{cache},console:{error:e=>errors.push(e)},
       disposeChunk:id=>chunks.delete(id),photorealUnmapped:()=>[],
       detailFor:()=>new Promise((resolve,reject)=>requests.push({resolve,reject})),
       buildChunk:(id,features)=>{built.push(features);return {group:true};}
     });
     vm.runInContext(source.slice(begin,end),context);
     const tick=()=>vm.runInContext('syncChunks()',context);
     cache.set('c',{features:['old']});tick();
     cache.delete('c');tick();
     cache.set('c',{features:['new']});tick();
     assert.equal(requests.length,2);
     const latest=chunks.get('c');
     if(failOld)requests[0].reject(Error('old request failed'));
     else requests[0].resolve({texture:{dispose:()=>disposed++},reviewed:[null,{texture:{dispose:()=>disposed++}}],game:{materials:[{photo:{dispose:()=>disposed++}}]}});
     await settle();
     assert.equal(chunks.get('c'),latest);
     assert.deepEqual(built,[]);
     assert.equal(disposed,failOld?0:3);
     requests[1].resolve({});await settle();
     assert.deepEqual(built,[['new']]);
     assert.equal(chunks.get('c').group,true);
   }
   console.log('3D stale chunk completion and rejection regression tests passed');
 })().catch(e=>{console.error(e);process.exitCode=1;});


// Test the real spawn and teleport entry points without changing the running world.
{
 const bounds={contains:(x,y)=>x>=0&&x<=100&&y>=0&&y<=100}, messages=[];
 const context=vm.createContext({regionMap:bounds,stream:{cache:new Map([['test',{features:[
   {kind:'road',tags:{},points:[[-2,10],[-1,10]]},
   {kind:'road',tags:{},points:[[10,10],[20,10]]}
 ]}]])},spawnPoint:[10,10],colliderHit:()=>false,toast:t=>messages.push(t)});
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function findSpawn(', 'const hydroFx'),context);
 vm.runInContext(select('function gotoTarget(', 'function bearing('),context);
 assert.equal(vm.runInContext('findSpawn([-1,10]).x',context),10);
 assert.equal(vm.runInContext('gotoTarget({x:-1,y:10})',context),false);
 assert.match(messages[0],/Outside the ROC Bottom story region/);
 console.log('Story-region spawn and teleport boundaries passed');
}
