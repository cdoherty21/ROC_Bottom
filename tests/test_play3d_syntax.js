'use strict';
// play3d.js is an ES module (imports the bundled three.js); `node --check` needs an .mjs name to parse it as one.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roc3d-'));
try{
  for(const name of ['story_cinematic_core.mjs','story_cinematics.js','signal_detail.mjs','river_levels.mjs','rooftop_core.mjs','boat_practice.mjs','watercraft_art.mjs','boat_activity.mjs','flight_core.mjs','airport_core.mjs','aircraft_core.mjs','aircraft_art.mjs','aircraft3d.js','airport3d.js','far3d.js','street_horizon3d.js','street_horizon_core.mjs','flight3d.js','street_activity.mjs','utility_visual_core.mjs','regional_poles.mjs','osm_visible_poles.mjs','utility3d.js','sewer_layout.mjs','sewer_scene.js','rapier_world.mjs','vehicle_fuel.mjs','driving_core.mjs','drive_hud.mjs','failure_state.mjs','failure_body.mjs','action_core.mjs','play3d.js','photoreal3d.js','shrub3d.js','shrub_geometry.mjs','shafts.js','surface.js','water3d.js','road_grade_core.mjs','facade_fx.js','open_world.js','story_act_one.mjs','story_interior_core.mjs','story_interior_art.mjs','story_interior_runtime.js','story_campaign.mjs','story_core.mjs','story_menu.mjs','story_sites.mjs','story3d.js','social_world.mjs','social_world_ui.mjs','side_mission3d.js','side_missions.mjs','side_mission_core.mjs','personal_progression.mjs','personal_garage.mjs','collectibles_core.mjs','collectibles_data.mjs','collectibles3d.js','minigames.mjs','minigame_ui.mjs','outdoor_activity.mjs','outdoor_challenge_core.mjs','phone_ui.mjs','gameplay.js','street_detail.js','ground_light3d.js','lamp_receiver_core.mjs','curb_layout.mjs','relief3d.js','pavement3d.js','defects3d.js','kit3d.js','connor.js','vehicles.js','game_shell.js','weather.js','weather_volume.js','radio.js','life.js','props3d.js','humanoid.js','character_rig.mjs','cast_face.mjs','cast_face_profiles.mjs','human_cast.mjs','tree3d.js','foliage3d.js','groundcover3d.js','ground_far.js','tree_inventory.mjs','vegetation_core.mjs','sidewalk.js','photoreal_decode.js','signs3d.js','landmarks3d.js','recon3d.js','houses3d.js','forms3d.js','city_forms.mjs','city_families.mjs','pistol3d.js','wet_reflect.js','car3d.js','car_core.mjs','car_photo_optics.mjs','locomotion.js','collision_core.mjs','camera_rig.js','sfx.js','vehicle_physics.js','police.js','police_world.js','junctions3d.js','street_asset_core.mjs','neighborhood_evidence.mjs','rossman_evidence.mjs','county_signals.mjs','survey_objects3d.js','world_sim.js','shops.js','jobs.js','wardrobe.js','studio_update.js','vendor/three.module.min.js']){const out=path.join(dir,path.basename(name).replace(/\.js$/,'.mjs'));fs.copyFileSync(name,out);execFileSync(process.execPath,['--check',out]);}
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
 const groundStart=source.indexOf('const sharedGroundLightSources=[];'),groundEnd=source.indexOf('function buildChunk(',groundStart);
 assert(groundStart>=0&&groundEnd>groundStart);
 const groundSource=source.slice(groundStart,groundEnd);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 (async()=>{
   const {applyNeighborhoodEvidence}=await import('../neighborhood_evidence.mjs');
   const {applyRossmanSurfaces}=await import('../rossman_evidence.mjs');
   const {applyMarketHardstand}=await import('../market_hardstand.mjs');
   for(const failOld of [false,true]){
     const chunks=new Map(),cache=new Map(),requests=[],built=[],errors=[];
     let disposed=0,utilityUpdates=0;
     const context=vm.createContext({
       chunks,stream:{cache},console:{error:e=>errors.push(e)},physicsSceneRevision:0,utilityRevision:-1,utilityStreetscape:{sync:()=>utilityUpdates++},detailSet:new Set(),placeProps:()=>{},
       disposeChunk:id=>{chunks.delete(id);context.physicsSceneRevision++;},photorealUnmapped:()=>[],applyNeighborhoodEvidence,applyRossmanSurfaces,applyMarketHardstand,
       detailFor:()=>new Promise((resolve,reject)=>requests.push({resolve,reject})),
       buildChunk:(id,features)=>{built.push(features);return {group:{userData:{groundLightSources:[]}},lampReceivers:[]};}
     });
     vm.runInContext(groundSource,context);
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
     assert.equal(chunks.get('c').group.userData.groundLightSources.length,0);
     tick();const settledUpdates=utilityUpdates;tick();assert.equal(utilityUpdates,settledUpdates,'utility scenery only updates on stream revision');
     assert.equal(errors.length,failOld?1:0,'latest valid chunk and utility sync complete without errors');
   }
   console.log('3D stale chunk completion and rejection regression tests passed');
 })().catch(e=>{console.error(e);process.exitCode=1;});


// A neighboring source tile may arrive after its receiver. Exercise the real
// coordinator and disposal contract with a small fake GPU texture layer.
(async()=>{
  const {touchesLight,POOL_RADIUS}=await import('../lamp_receiver_core.mjs');
  const made=[];
  class Layer {
    constructor(bounds,receivers){this.bounds=bounds;this.receivers=receivers;this.disposed=false;made.push(this);}
    update(lights){this.lights=lights;}
    dispose(){this.disposed=true;}
  }
  const chunks=new Map(),ctx=vm.createContext({chunks,LOW:true,touchesLight,POOL_RADIUS,GroundLightLayer:Layer});
  vm.runInContext(groundSource,ctx);
  const sourceLight={x:-.2,y:8,radius:POOL_RADIUS,reflect:true};
  const a={group:{userData:{groundLightSources:[sourceLight]}},lampReceivers:[{}],disposables:[]},
        b={group:{userData:{groundLightSources:[]}},lampReceivers:[{}],disposables:[]};
  chunks.set('16:0:0',b);
  vm.runInContext("refreshGroundLightTile('16:0:0',chunks.get('16:0:0'))",ctx);
  assert.equal(b.groundLight,undefined);
  chunks.set('16:-1:0',a);
  vm.runInContext("refreshGroundLightTile('16:-1:0',chunks.get('16:-1:0'));refreshGroundLightTiles(chunks.get('16:-1:0').group.userData.groundLightSources,'16:-1:0')",ctx);
  assert.equal(a.groundLight.lights.length,1);assert.equal(b.groundLight.lights.length,1);
  const previous=b.groundLight;
  chunks.delete('16:-1:0');
  Object.assign(ctx,{removed:[sourceLight]});
  vm.runInContext('refreshGroundLightTiles(removed)',ctx);
  assert.equal(b.groundLight,null);assert(previous.disposed);assert(!b.disposables.includes(previous));
  vm.runInContext('sharedGroundLightSources.push(removed[0]);refreshGroundLightTiles(removed)',ctx);
  assert.equal(b.groundLight.lights[0],sourceLight);assert.equal(b.disposables.length,1);
  console.log('Receiver lighting follows late source tiles, shared lamps, and eviction/disposal.');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Test the real spawn and teleport entry points without changing the running world.
{
 const bounds={contains:(x,y)=>x>=0&&x<=100&&y>=0&&y<=100}, messages=[];
 const context=vm.createContext({regionMap:bounds,stream:{cache:new Map([['test',{features:[
   {kind:'road',tags:{},points:[[-2,10],[-1,10]]},
   {kind:'road',tags:{},points:[[10,10],[20,10]]}
 ]}]])},spawnPoint:[10,10],colliderHit:()=>false,loaded:()=>true,walkGroundAt:()=>125,Water:{waterAt:()=>null},characterSolid:()=>false,toast:t=>messages.push(t)});
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function clearSpawnHeight(', 'const hydroFx'),context);
 vm.runInContext(select('function gotoTarget(', 'function bearing('),context);
 assert.equal(vm.runInContext('findSpawn([-1,10]).x',context),10);
 assert.equal(vm.runInContext('gotoTarget({x:-1,y:10})',context),false);
 assert.match(messages[0],/Outside the ROC Bottom story region/);
 console.log('Story-region spawn and teleport boundaries passed');
}

// A fast-travel landing must be in a developed outdoor street and avoid water,
 // highways, tunnels, bridges, building collisions and raw waypoint fallback.
{
 const context=vm.createContext({
   me:{x:11,y:12,z:2,heading:0,ready:true},
   stream:{id:()=> 'a',cache:new Map([['a',{features:[
     {kind:'road',tags:{highway:'motorway'},points:[[-60,0],[60,0]]},
     {kind:'road',tags:{highway:'residential',bridge:'yes'},points:[[-60,1],[60,1]]},
     {kind:'road',tags:{highway:'residential'},points:[[-60,20],[60,20]]}
   ]}]])},
   world:{chunks:[{id:'a'}]},regionMap:{contains:(x,y)=>x>=-100&&x<=100&&y>=-100&&y<=100},
   controlsLocked:()=>false,REVIEW:null,SHELL:{playing:true},loaded:()=>true,storyInterior:{active:false,stats:()=>null},canvas:{dataset:{}},writeSave:()=>true,toast:()=>{},FLIGHT:null,subway:{active:false},OW:null,impactBody:null,
   Water:{waterAt:(x,y)=>y<17},groundSurfaceAt:(x,y)=>y===26?'sidewalk':'other',walkGroundAt:()=>2,
   colliderHit:(x,y,z)=>y===24,respawnAt:(site,lines,done,options)=>options.strict&&site.x===0&&site.y===20
 });
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function mapTravelUnavailable(', 'function respawnAt('),context);
 assert.equal(vm.runInContext('fastTravelWaypoint([0,20],"Main")',context),true);
 context.storyInterior.active=true;assert.equal(vm.runInContext('fastTravelWaypoint([0,20],\"Main\")',context),false);context.storyInterior.active=false;
 assert.equal(vm.runInContext('fastTravelWaypoint([101,20],"Outside")',context),false);
 assert.equal(vm.runInContext('fastTravelWaypoint([NaN,20],"Invalid")',context),false);
 context.OW={story:{enabled:true,story:{state:{active:true}}}};assert.equal(vm.runInContext('mapTravelUnavailable()',context),'');assert.equal(vm.runInContext('fastTravelWaypoint([0,20],"Main",{fromMap:true})',context),true);
 context.OW={sideMissions:{core:{state:{active:'SM01'}}}};assert.equal(vm.runInContext('mapTravelUnavailable()',context),'');
 context.OW={driving:true,canMapVehicleTravel:()=>true};assert.equal(vm.runInContext('mapTravelUnavailable()',context),'');
 context.OW.canMapVehicleTravel=()=>false;assert.match(vm.runInContext('mapTravelUnavailable()',context),/vehicle to settle/);
 context.OW=null;assert.equal(vm.runInContext('fastTravelWaypoint([0,20],"Main",{fromMap:true})',context),true);
 assert.equal(vm.runInContext('safeWaypointSpawn(0,20).y',context),26);
 vm.runInContext('colliderHit=()=>true',context);assert.equal(vm.runInContext('safeWaypointSpawn(0,20)',context),null);
 console.log('Fast travel location eligibility and safe street landing tests passed');
}

// Explicit mission cancellation retains original seated location and never
// invokes the success callback; the actual pointer interaction is covered by
// mission-transit-smoke.yml in the real game.
{
 const origin={x:4,y:5,z:3,heading:1},me={...origin,ready:false},removed=[];
 const context=vm.createContext({TRAVEL:{mission:{mission:1,step:10},x:80,y:90,t:2,origin,done:()=>{throw Error('cancel cannot complete trip');}},travelEl:{querySelector:()=>({remove:()=>removed.push(true)})}});
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function cancelMissionTravel(', 'function safeWaypointSpawn('),context);
 assert.equal(vm.runInContext('cancelMissionTravel()',context),true);
 assert.equal(context.TRAVEL.returning,true);assert.equal(context.TRAVEL.x,4);assert.equal(context.TRAVEL.y,5);
 assert.equal(context.TRAVEL.done,null);assert.equal(context.TRAVEL.t,0);assert.equal(removed.length,1);
 assert.equal(me.ready,false);assert.equal(vm.runInContext('cancelMissionTravel()',context),false);
 console.log('Explicit mission cancellation preserves original transfer and leaves arrival callback unset');
}

// On a failed strict landing, re-stream original location; never use the raw target.
{
 const origin={x:4,y:5,z:3,heading:1},me={...origin,ready:false},fades=[],saved=[];
 const context=vm.createContext({
   TRAVEL:{strict:true,x:80,y:80,origin,t:25,serial:1,lines:[],done:()=>saved.push('write')},travelSerial:1,
   me,stream:{id:(x,y)=>x===4?'origin':'target'},chunks:new Map([['origin',{group:true}],['target',{group:true}]]),
   safeWaypointSpawn:()=>null,walkGroundAt:()=>99,window:{rocLoading:{stop(){}}},travelEl:{style:{},classList:{remove(){}}},failure:{active:false},
   esc:String,setTimeout:fn=>fades.push(fn)
 });
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function travelTick(', '// ---------------------------------------------------------------------------'),context);
 vm.runInContext('travelTick(0.1)',context);
 assert.equal(context.TRAVEL.returning,true);assert.equal(me.ready,false);assert.equal(me.x,4);
 vm.runInContext('travelTick(2)',context);
 assert.equal(context.TRAVEL,null);assert.equal(me.ready,true);assert.equal(me.x,4);assert.equal(me.y,5);assert.equal(me.z,3);assert.equal(saved.length,0);
 console.log('Strict fast travel cancellation returned to original location');
}


// Actual elevated-geometry spawn regression. Old code asked colliderHit at
// z=0 and selected the blocked road; the new function must query real feet
// and capsule geometry, skip unbuilt tiles, and keep low-overhead/deck spawns.
(async()=>{
 const {capsuleHitsPrism,pointHitsPrism}=await import('../collision_core.mjs');
 const raised={rings:[[[9,9],[11,9],[11,11],[9,11]]],box:[9,9,11,11],base:125,top:128};
 const ceiling={rings:[[[19,9],[21,9],[21,11],[19,11]]],box:[19,9,21,11],base:127,top:128};
 let shapes=[raised],isLoaded=()=>true,waterAt=()=>null;
 const env=vm.createContext({regionMap:{contains:()=>true},stream:{cache:new Map([['road',{features:[{kind:'road',tags:{},points:[[10,10],[20,10],[30,10]]}]}]])},
   spawnPoint:[10,10],colliderHit:(x,y,z)=>shapes.some(s=>pointHitsPrism(x,y,z,s)),loaded:(x,y)=>isLoaded(x,y),
   Water:{waterAt:(x,y)=>waterAt(x,y)},walkGroundAt:()=>125,
   characterSolid:(x,y,z,opts)=>{assert.equal(opts.includeOccupied,true,'spawn checks occupied car too');return shapes.some(s=>capsuleHitsPrism(x,y,z,s));}});
 const select=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
 vm.runInContext(select('function clearSpawnHeight(', 'const hydroFx'),env);
 let p=vm.runInContext('findSpawn()',env);
 assert.equal(p.x,20,'skip road point inside elevated collider, even though z=0 misses it');
 assert.equal(p.z,125.5);
 shapes=[];isLoaded=x=>x!==10;
 assert.equal(vm.runInContext('findSpawn().x',env),20,'must not spawn on downloaded but unbuilt tile');
 isLoaded=()=>true;shapes=[ceiling];
 p=vm.runInContext('findSpawn([20,10])',env);
 assert.equal(p.x,20,'legitimate low overhead stays usable');assert.equal(p.z,125.05,'prefer feet to colliding drop');
 shapes=[];waterAt=()=>({level:120});
 assert.equal(vm.runInContext('findSpawn([20,10]).x',env),20,'real deck over lower water stays valid');
 waterAt=x=>x===10?{level:126}:null;
 assert.equal(vm.runInContext('findSpawn().x',env),20,'reject deeply submerged raw road spawn');
 // A blocked driver's door may leave the driver in the old car; the normal
 // respawn must use the proven destination and release instead of snapping back.
 const me={x:90,y:90,z:125,heading:.2};let release=null,impactRestored=0;
 Object.assign(env,{me,finishImpact(){impactRestored++;},OW:{driving:true,cancelInteraction(){},releaseAt(p){release=p;this.driving=false;return true;}},SAVE:null,REVIEW:false,sibleyTour:false,storyInterior:{active:false}});
 vm.runInContext(select('function respawn(home = true)', '// Waking up somewhere else'),env);
 assert.equal(vm.runInContext('respawn()',env),true);
 assert.equal(impactRestored,1,'respawn restores active physical reaction');assert.equal(release.x,20);assert.equal(me.x,20);assert.equal(me.ready,true);assert.equal(env.OW.driving,false);
 console.log('Elevated spawn capsule, streamed readiness, low overhead and deck clearance, submerged road rejection and blocked-door respawn passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Physical reactions cannot take ownership from scripted mission/boarding poses.
{
 const start=source.indexOf('function physicalKnock('),end=source.indexOf('const failure=new FailureStateManager',start);
 let attempts=0;const env=vm.createContext({failure:{active:false},OW:{carAction:{seat:0.5}},impactBody:null,me:{ready:true},TRAVEL:null,SHELL:{playing:true},gps:{opened:false},knockDown(){attempts++;return false;}});
 vm.runInContext(source.slice(start,end),env);
 assert.equal(vm.runInContext('physicalKnock(0,0,5,{x:5,z:0})',env),false);assert.equal(attempts,0);
 env.OW.carAction=null;env.OW.story={working:true};assert.equal(vm.runInContext('physicalKnock(0,0,5,{x:5,z:0})',env),false);assert.equal(attempts,0);
 env.OW.story.working=false;assert.equal(vm.runInContext('physicalKnock(0,0,5,{x:5,z:0})',env),false);assert.equal(attempts,1);
}

// The parked car's measured grade is retained when its terrain chunk evicts.
{
 const vm=require('node:vm'),assert=require('node:assert/strict');
 const source=fs.readFileSync(path.join(__dirname,'..','open_world.js'),'utf8');
 const a=source.indexOf('const rideZ = o => {'),b=source.indexOf('};',a)+2;
 let on=false,calls=0;
 const ctx=vm.createContext({Number,loaded:()=>on,groundAt:()=>2,vehicleGroundAt:()=>{calls++;return on?12.63:2;},car:{x:4,y:7,z:12.63}});
 vm.runInContext(source.slice(a,b),ctx);
 assert.equal(vm.runInContext('rideZ(car)',ctx),12.63);assert.equal(calls,0);
 on=true;assert.equal(vm.runInContext('rideZ(car)',ctx),12.63);assert.equal(calls,1);
 on=false;assert.equal(vm.runInContext('rideZ(car)',ctx),12.63);assert.equal(calls,1);
 console.log('Parked car world height preserved while terrain tile is unloaded');
}
