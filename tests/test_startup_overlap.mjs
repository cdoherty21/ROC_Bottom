// Exercise actual browser entry code in a deterministic asynchronous environment.
// Delayed requests demonstrate ordering, not a measured device FPS/load duration.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
const src=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const turn=()=>new Promise(r=>setImmediate(r));
const select=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
for(const fixture of [
  {label:'fresh spawn',fresh:true,allowed:true,expected:[-692,499]},
  {label:'valid saved spawn',fresh:false,allowed:true,expected:[1200,800]},
  {label:'invalid saved spawn',fresh:false,allowed:false,expected:[-692,499]}
])test(fixture.label+': title and real initial chunk requests precede asset barrier',async()=>{
  const snapshot=deferred(),region=deferred(),assets=deferred(),optionalArt=deferred(),events=[],nodes={};let artCalls=0;
  const c=vm.createContext({
    SHELL:null,window:{ROC:{web:true},RegionMap:class{contains(){return fixture.allowed;}describe(){return 'Rochester';}}},
    $:id=>nodes[id]||=( {} ),me:{ready:false},respawn(){},sewers:{enter(){return false}},toast(){},OW:null,RADIO:null,CLOCK:null,
    storyPreview:false,rsfHall:{ready:()=>false},storyInterior:{active:false,clearPending(){},restore(){}},keys:new Set(),controlsLocked:()=>false,gps:{opened:false},chunks:new Map(),
    nearestRoad:()=>'',regionMap:null,applySettings(){events.push('settings')},
    fetch:u=>{if(u==='/api/snapshot')return snapshot.promise;if(u==='/api/world-regions')return region.promise;if(u==='/gameplay.json')return Promise.resolve({ok:true,json:async()=>({})});return Promise.resolve({ok:true,json:async()=>({})});},
    createShell:api=>{events.push('menu');c.shellApi=api;return {settings:{time:'day'},playing:true};},
    world:null,detail:null,reliefInfo:null,defectsInfo:null,detailSet:new Set(),spawnPoint:null,sibleyTour:false,REVIEW:null,driveDemo:null,qs:new URLSearchParams(fixture.fresh?'fresh=1':''),readSave:()=>({player:{x:1200,y:800},car:{x:1200,y:800},driving:true}),
    SAVE:null,localStorage:{getItem(){return null}},SAVE_KEY:'save',fallbackGround:0,
    loadHumanoid:async()=>true,loadNativeHumanoids:async()=>true,actorStartup:{ready:false,complete(){}},upgradeHero(){},humanoidReady:()=>true,LOW:true,HOLD:false,
    initPhotoreal:()=>assets.promise,scene:{},renderer:{extensions:{}},viewDistance:1,streetViewDistance:1152,streetHorizon:null,profileName:'Laptop',createStreetHorizon:()=>({}),SHARED:null,placeCrowns(){},
    loadBuild:()=>assets.promise,initPavement:()=>assets.promise,loader:{},anisotropy:1,
    loadPhotographicMaterials:()=>assets.promise,loadUrbanLighting:()=>assets.promise,loadPhotoLooks:()=>assets.promise,loadSibley:()=>assets.promise,loadLibertyPhotos:()=>assets.promise,loadProps:()=>assets.promise,loadSurveyArt:()=>{artCalls++;return optionalArt.promise;},
    MASSING:{},stream:null,QUALITY:{radius:1,max_chunks:9,ram_mb:96},
    ChunkStream:class{constructor(){events.push('stream')}tick(...p){events.push(['tiles',...p]);}},
    PARK_CLEAR:[],listReconstructions:async()=>{events.push('asset-barrier')},loadReconstructions:async()=>{},
    rail:{warnings:[]},
    camera:{},physics:{},RapierDriveAdapter:class{},preparePhysics(){},cam:{},input:{},colliderHit(){},characterSolid(){},vehicleHullHit(){},walkGroundAt(){},vehicleGroundAt(){},groundAt(){},loaded(){},Water:{},hero:{},rig:{},reviewStorage:null,inspector:{},failure:{},heroAnim:{},impactBody:null,physicalKnock(){},respawnAt(){},storyTransit(){},NIGHT:{value:0},density(){},
    writeSave(){return true;},actorWardrobeSettled:false,createOpenWorld:api=>{assert.equal(api.rail,c.rail,'traffic receives rail crossing warnings');assert.equal(api.storyInterior,c.storyInterior,'interior runtime supplied without startup blocking');assert.equal(api.physicalInterior,c.rsfHall,'physical depot adapter supplied without blocking startup');assert.equal(api.knock,c.physicalKnock,'actual impact handler supplied at startup');assert.equal(api.storyTransit,c.storyTransit,'story transit callback supplied without blocking startup');events.push('world');return {story:{enable:v=>events.push(['mode',v])}};},
    WEATHER:null,Weather:class{},sun:{},SUN_DIR:{},probe:{},air:{},sky:{},HAZE:{},FX:{},CROWN:{},ROAD:{},WALK:{},GRASS:{},PARK:{},GROUND_PLAIN:{},PLAZA:{},ROOF_PLAIN:{},LOBBY_FLOOR:{},CURB:{},CENTER_LINE:{},EDGE_LINE:{},BIKE_LANE:{},
    coat(){},setupPost(){},LIFE:null,Life:class{},Radio:class{},GameClock:class{},START_HOUR:{day:12},resize(){},
    requestAnimationFrame:()=>events.push('play-loop'),loop(){},setTimeout(){},console:{warn(){},error(){}}
  });
  vm.runInContext(select('async function start() {','// No LiDAR/photo detail yet:'),c);
  const task=vm.runInContext('start()',c);
  assert.deepEqual(events,['menu']);
  c.shellApi.onPause(true);c.shellApi.onPause(false);assert.equal(c.shellApi.canPause(),false);
  c.shellApi.onStart('free');assert.equal(events.includes('world'),false);
  snapshot.resolve({json:async()=>({world:{id:'actual',spawn:[-692,499]},spawn3d:[-692,499]})});await turn();
  if(fixture.fresh){assert.equal(events[1],'stream');assert.equal(events[2][0],'tiles');}
  else assert.deepEqual(events,['menu'],'saved location waits for region validation');
  assert.equal(events.includes('world'),false);
  region.resolve({ok:true,json:async()=>({})});await turn();assert.equal(events.includes('world'),false);
  assert.deepEqual([...events.find(e=>Array.isArray(e)&&e[0]==='tiles').slice(1)],fixture.expected);
  if(!fixture.allowed){assert.equal(c.SAVE.car,null);assert.equal(c.SAVE.driving,false);}
  assets.resolve();await task;
  assert.equal(artCalls,1,'optional art fetch starts once but never blocks startup');optionalArt.resolve();
  assert.equal(events.filter(e=>e==='stream').length,1);
  assert.ok(events.indexOf('asset-barrier')<events.indexOf('world'));
  assert.ok(events.indexOf('world')<events.indexOf('play-loop'));
  assert.equal(events.filter(e=>Array.isArray(e)&&e[0]==='mode').length,1);
});

test('required detail reads overlap photoreal cell lookup, but build input waits for every source',async()=>{
  const gate=deferred(),events=[],dummyTex={};
  const c=vm.createContext({
    photorealAround:()=>{events.push('cells');return gate.promise;},world:{id:'test'},
    fetch:u=>{events.push(u);return Promise.resolve({ok:true,json:async()=>u.includes('facades')?[]:u.includes('game-buildings')?{materials:[]}:{map:'input'},arrayBuffer:async()=>new ArrayBuffer(4)});},
    loader:{loadAsync:u=>{events.push(u);return Promise.resolve(dummyTex);}},
    THREE:{SRGBColorSpace:'srgb',ClampToEdgeWrapping:'clamp'},anisotropy:4,
    surfaceAvailable:()=>true,groundSquare:async()=>null,defectsInfo:{},reliefInfo:{},LOW:true,window:{ROC:{web:true}},detailSet:new Set(['256:-3:1'])
  });
  vm.runInContext(select('async function detailFor(id) {','const trimMaterial'),c);
  let settled=false;const task=vm.runInContext("detailFor('256:-3:1')",c).then(v=>{settled=true;return v;});
  await turn();assert.ok(events.some(u=>u.startsWith('/api/detail/chunk')));assert.ok(events.some(u=>u.startsWith('/api/detail/defects')));
  assert.ok(events.some(u=>u.startsWith('/api/detail/ortho')));assert.equal(settled,false);
  gate.resolve();const result=await task;assert.equal(result.data.map,'input');assert.equal(result.texture.colorSpace,'srgb');assert.equal(result.relief.byteLength,4);assert.equal(result.defects.map,'input');
});

test('static API starts independent world/region metadata early and does not download a second copy',async()=>{
  const script=fs.readFileSync(new URL('../cloud/static_api.js',import.meta.url),'utf8'),requests=[];
  const w={fetch:async u=>{requests.push(String(u));return new Response('{}')}};
  const c=vm.createContext({window:w,document:{currentScript:{src:'https://example.test/game/static_api.js?v=abc123'}},URL,Response,Blob,Uint8Array,DecompressionStream,addEventListener(){},localStorage:{setItem(){},getItem(){return null;}},matchMedia:()=>({matches:false})});
  vm.runInContext(script,c);
  assert.ok(requests.some(u=>u.includes('world.json.gz')));assert.ok(requests.some(u=>u.includes('regions.json.gz')));
  await (await w.fetch('/api/browser-build/world?id=build')).json();
  await (await w.fetch('/api/world-regions')).json();await (await w.fetch('/api/world-regions')).json();
  assert.equal(requests.filter(u=>u.includes('world.json.gz')).length,1);
  assert.equal(requests.filter(u=>u.includes('regions.json.gz')).length,1);
});

test('identical logical and physical sizes do not reallocate the renderer or effect targets',()=>{
  const calls=[],canvas={clientWidth:960,clientHeight:600,width:960,height:600};let w=960,h=600,pr=1;
  const renderer={getPixelRatio:()=>pr,getSize:v=>Object.assign(v,{x:w,y:h}),setSize:(x,y)=>{calls.push(['size',x,y]);w=x;h=y;canvas.width=Math.floor(w*pr);canvas.height=Math.floor(h*pr);},setPixelRatio:v=>{calls.push(['ratio',v]);pr=v;renderer.setSize(w,h);}};
  const camera={aspect:1,updateProjectionMatrix:()=>calls.push(['camera'])};
  const composer={setPixelRatio:v=>calls.push(['composerRatio',v]),setSize:(x,y)=>calls.push(['composerSize',x,y])};
  const c=vm.createContext({renderDirty:false,canvas,renderer,camera,composer:null,THREE:{Vector2:class{}},LOW:false,HOLD:false});
  vm.runInContext(select('const rendererSize = new THREE.Vector2();','new ResizeObserver(resize)'),c);
  const resize=()=>vm.runInContext('resize()',c);
  resize();resize();assert.equal(c.renderDirty,true);assert.deepEqual(calls,[['camera'],['camera']]);assert.equal(camera.aspect,1.6);
  canvas.clientWidth=1100;resize();assert.deepEqual(calls.filter(x=>x[0]==='size'),[['size',1100,600]]);resize();assert.equal(calls.filter(x=>x[0]==='size').length,1);
  renderer.setPixelRatio(1.25);resize();assert.equal(canvas.width,1375);assert.equal(canvas.height,750);assert.equal(calls.filter(x=>x[0]==='size').length,2,'Three already resized internally when ratio changed');
  canvas.width=1;resize();assert.equal(canvas.width,1375);assert.equal(calls.filter(x=>x[0]==='size').length,3,'repair an externally reset buffer even when logical size is unchanged');
  c.composer=composer;resize();resize();assert.deepEqual(calls.filter(x=>x[0].startsWith('composer')),[['composerRatio',1.25],['composerSize',1100,600]]);
  renderer.setPixelRatio(1);resize();assert.deepEqual(calls.filter(x=>x[0].startsWith('composer')).at(-1),['composerRatio',1]);
  canvas.clientHeight=650;resize();assert.deepEqual(calls.filter(x=>x[0].startsWith('composer')).at(-1),['composerSize',1100,650]);assert.equal(camera.aspect,1100/650);
});
