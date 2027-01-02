'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
global.window={ROCUnits:require('../units.js'),addEventListener(){}};
global.RegionMap=require('../region_map.js');
global.MapViewport=class {};
global.ResizeObserver=class {observe(){}};
require('../gps.js');

test('zoom keeps the selected street, dragging pans, clearing cancels pending guidance',async()=>{
  const listeners={};
  const canvas={
    clientWidth:800,clientHeight:600,getContext(){},setPointerCapture(){},
    getBoundingClientRect:()=>({left:10,top:50}),
    addEventListener(type,listener){listeners[type]=listener;}
  };
  const buttons=new Map(),legend=[{},{},{}],storage=new Map();
  global.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
  global.document={
    body:{append(){}},
    createElement:()=>({querySelector(){},querySelectorAll(){return legend;},setAttribute(){},addEventListener(){}}),
    getElementById:id=>{if(id==='gps-canvas')return canvas;if(!buttons.has(id))buttons.set(id,{style:{},classList:{toggle(){}},setAttribute(k,v){this[k]=v;}});return buttons.get(id);}
  };
  const gps=new window.GPS(()=>({x:0,y:0}),()=>null);
  gps.scale=1;
  gps.draw=()=>{};
  assert.equal(gps.railLayerButton['aria-pressed'],'false');assert(legend.every(k=>k.hidden));
  gps.railLayerButton.onclick();assert.equal(RegionMap.railVisible,true);assert(legend.every(k=>!k.hidden));assert.equal(storage.get('roc-map-rail-visible'),'true');assert.equal(gps.subwayStopsVisible,false);
  gps.subwayLayerButton.onclick();assert.equal(gps.subwayStopsVisible,true);assert.equal(RegionMap.railVisible,true);
  gps.railLayerButton.onclick();assert.equal(RegionMap.railVisible,false);assert(legend.every(k=>k.hidden));assert.equal(gps.subwayStopsVisible,true);assert.equal(storage.get('roc-map-rail-visible'),'false');
  let finish;
  gps.api=()=>new Promise(resolve=>{finish=resolve;});
  const fire=(type,x=510)=>listeners[type]({
    clientX:x,clientY:300,isPrimary:true,button:0,pointerId:1,deltaY:-400,preventDefault(){}
  });
  fire('wheel');
  assert.ok(gps.scale>1);
  fire('pointerdown');fire('pointerup');
  assert.ok(Math.hypot(gps.pin[0]-100,gps.pin[1]-50)<1e-6);
  fire('pointerdown');fire('pointerup');
  finish({destination:[101,52]});
  await Promise.resolve();
  assert.equal(gps.pin,null);
  assert.equal(gps.route,null);
  assert.equal(gps.target,null);
  const before=gps.center[0];
  fire('pointerdown');fire('pointermove',600);fire('pointerup',600);
  assert.ok(gps.center[0]<before);
  assert.equal(gps.pin,null);
});

test('fast travel is offered only for routed waypoints and clears route only after accepted',()=>{
  const accepted=[];
  const gps=Object.create(window.GPS.prototype);
  Object.assign(gps,{onFastTravel:(target,name)=>{accepted.push([target,name]);return true;},pin:[2,3],target:null,route:null,map:{contains:(x,y)=>x>=0&&y>=0},status:{},clear(){this.pin=this.route=this.target=null;},close(){this.closed=true;}});
  assert.equal(gps.canFastTravel(),false);assert.equal(gps.fastTravel(),false);
  gps.route={points:[[0,0],[2,3]]};gps.target=[-1,3];assert.equal(gps.fastTravel(),false);
  gps.target=[4,5];gps.name='Main St';assert.equal(gps.canFastTravel(),true);
  gps.onFastTravel=()=>false;assert.equal(gps.fastTravel(),false);assert.deepEqual(gps.pin,[2,3]);assert.match(gps.status.textContent,/unavailable/);
  gps.onFastTravel=(target,name)=>{accepted.push([target,name]);return true;};
  assert.equal(gps.fastTravel(),true);assert.deepEqual(accepted,[[[4,5],'Main St']]);assert.equal(gps.pin,null);assert.equal(gps.closed,true);
});

test('GPS guidance converts metres to miles, feet and yards but keeps route data unchanged',()=>{
 const gps=Object.create(window.GPS.prototype),route={points:[[0,0],[160,0],[160,1450]],destination:[160,1450]};
 const status={},hud={querySelector:()=>({}),hidden:true};
 Object.assign(gps,{position:()=>({x:0,y:0,driving:false}),route,target:route.destination,name:'Test road',status,hud,mini:{},showMini:false,lastReroute:0});
 gps.guide();assert.match(status.textContent,/1 mi remaining/);assert.match(status.textContent,/Left in 175 yd/);assert.deepEqual(route.points,[[0,0],[160,0],[160,1450]]);
});

test('world guidance is a slim elevated preview of the current route, not a new route',async()=>{
  const {ROUTE_VISUAL,routeRibbonData}=await import('../route_visual.mjs');
  const points=[[0,0],[100,0],[100,500]],snapshot=JSON.stringify(points),calls=[];
  const mesh=routeRibbonData(points,0,{x:30,y:12},(x,y,z)=>{calls.push([x,y,z]);return 4;},0);
  assert.equal(JSON.stringify(points),snapshot,'GPS path is untouched');
  assert.equal(mesh.distance,ROUTE_VISUAL.maxDistance);
  assert.equal(mesh.marker,null,'arrival ring never appears at a truncated preview');
  assert.ok(mesh.position.length/3<400,'bounded geometry independent of full route length');
  assert.ok(mesh.color.every(Number.isFinite)&&mesh.position.every(Number.isFinite));
  assert.equal(calls[0][0],30);
  assert.equal(calls[0][1],0,'start projects to road segment, never behind the player');
  assert.equal(calls[1][2],4.65,'keep the previous surface/deck when sampling terrain');
  for(let i=0;i<mesh.position.length;i+=12){
    const width=Math.hypot(mesh.position[i]-mesh.position[i+9],mesh.position[i+2]-mesh.position[i+11]);
    assert.ok(width<=.67&&width>=.42,'guidance is less than half the old 1.4m width');
    assert.ok(Math.abs(mesh.position[i+1]-4-ROUTE_VISUAL.groundOffset)<1e-8);
  }
  for(let i=0;i<mesh.color.length;i+=16){
    assert.equal(mesh.color[i+3],0,'feathered left edge');
    assert.equal(mesh.color[i+15],0,'feathered right edge');
    assert.ok(mesh.color[i+7]<=ROUTE_VISUAL.maxOpacity);
  }
  assert.equal(mesh.color.at(-9),0,'long-distance ribbon fades completely rather than ending abruptly');
});

test('world guidance fades around the player and supplies a subtle marker only at the actual end',async()=>{
  const {routeRibbonData}=await import('../route_visual.mjs');
  const route=[[0,0],[25,0],[25,0],[25,20]];
  const mesh=routeRibbonData(route,0,{x:0,y:0},()=>3,3);
  assert.equal(mesh.color[7],0,'fade immediately around the player');
  assert.ok(mesh.color.some((v,i)=>i%4===3&&v>.4));
  assert.deepEqual([mesh.marker.x,mesh.marker.y],[25,20]);
  assert.equal(mesh.marker.z,3.075);
  assert.ok(mesh.marker.opacity<.6);
  assert.ok(mesh.position.every(Number.isFinite),'duplicate route points do not corrupt geometry');
  assert.equal(routeRibbonData([[0,0],[0,0]],0,{x:0,y:0},()=>0,0),null);
  assert.equal(routeRibbonData(route,0,{x:0,y:0},()=>NaN,0),null);
});

test('navigation mini canvas stays hidden unless explicitly enabled',()=>{
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../gps.css'),'utf8');
 assert.match(css,/#gps-hud\[hidden\],#gps-mini\[hidden\]\{display:none!important\}/);
 assert.match(css,/#gps-map:not\(\[hidden\]\)~#gps-hud\{display:none\}/);
 assert.match(css,/#gps-hud\{[^}]*pointer-events:none/);
});


test('waypoint ribbon floats exactly 1.5 ft above every sampled surface while the arrival ring stays grounded',async()=>{
  const {ROUTE_VISUAL,routeRibbonData}=await import('../route_visual.mjs');
  assert.equal(ROUTE_VISUAL.groundOffset,.4572);
  assert.equal(ROUTE_VISUAL.markerOffset,.075);
  // Different sampled elevations stand in for sloping roads and the bridge
  // deck already selected by the game's layer-aware ground resolver.
  const surface=(x,y)=>12+x*.02+y*.03;
  const points=[[0,0],[40,0],[40,20]];
  const mesh=routeRibbonData(points,0,{x:0,y:0},surface,12);
  for(let i=0;i<mesh.position.length;i+=12){
    const x=(mesh.position[i]+mesh.position[i+9])/2;
    const y=-(mesh.position[i+2]+mesh.position[i+11])/2;
    for(let v=0;v<4;v++)assert.ok(Math.abs(mesh.position[i+v*3+1]-surface(x,y)-.4572)<1e-8);
  }
  assert.equal(mesh.marker.z,surface(40,20)+.075);
  assert.ok(ROUTE_VISUAL.maxOpacity>.60&&ROUTE_VISUAL.maxOpacity<=.70);
  assert.ok(mesh.color.some((v,i)=>i%4===3&&v>.60));
  for(let i=0;i<mesh.color.length;i+=16){
    assert.equal(mesh.color[i+3],0);assert.equal(mesh.color[i+15],0);
  }
  assert.ok((ROUTE_VISUAL.color>>16)>(ROUTE_VISUAL.markerColor>>16));
  assert.equal(ROUTE_VISUAL.fadeDistance,140);
  assert.equal(ROUTE_VISUAL.maxDistance,220);
});

test('arrival retires the route and hides the arrival guidance after a brief confirmation',()=>{
  const gps=Object.create(window.GPS.prototype),route={points:[[0,0],[100,0]],destination:[100,0]};
  const status={},message={},hud={hidden:true,querySelector:()=>message};
  Object.assign(gps,{position:()=>({x:100,y:0,driving:false}),route,target:route.destination,pin:[100,0],name:'Destination',status,hud,mini:{},showMini:false,lastReroute:0,request:1,draw(){}});
  gps.guide(1000);
  assert.equal(status.textContent,'Destination reached');assert.equal(hud.hidden,false,'show arrival briefly');
  assert.equal(gps.route,null);assert.equal(gps.target,null);assert.equal(gps.pin,null);
  gps.guide(5000);assert.equal(hud.hidden,true,'the arrival HUD must not remain on screen indefinitely');
});

test('a reroute calculation cannot restore a completed waypoint after the player leaves its destination',async()=>{
  const gps=Object.create(window.GPS.prototype),route={points:[[0,0],[100,0]],destination:[100,0]};
  let p={x:0,y:100,driving:false},resolve;
  const status={},hud={hidden:true,querySelector:()=>({})};
  Object.assign(gps,{position:()=>p,route,target:route.destination,pin:[100,0],name:'Destination',status,hud,mini:{},showMini:false,lastReroute:performance.now()-4000,request:0,box:{hidden:true},draw(){},api:()=>new Promise(r=>{resolve=r;})});
  gps.guide();assert.equal(typeof resolve,'function','off-route player should trigger actual asynchronous reroute');
  p={x:100,y:0,driving:false};gps.guide();assert.equal(gps.route,null);
  p={x:145,y:0,driving:false};resolve({points:[[0,100],[100,0]],destination:[100,0],destination_name:'Destination'});
  await Promise.resolve();await Promise.resolve();
  assert.equal(gps.route,null,'late response must not resurrect the arrived route');
  assert.equal(gps.target,null);assert.equal(gps.pin,null);
});
test('an active reroute is still accepted and a newer waypoint supersedes the old arrival confirmation',async()=>{
  const gps=Object.create(window.GPS.prototype),route={points:[[0,0],[100,0]],destination:[100,0]};
  const p={x:0,y:100,driving:false},requests=[];
  const status={},hud={hidden:true,querySelector:()=>({})};
  Object.assign(gps,{position:()=>p,route,target:route.destination,pin:[100,0],name:'Original',status,hud,mini:{},showMini:false,lastReroute:performance.now()-4000,request:0,box:{hidden:true},draw(){},api:()=>new Promise(r=>requests.push(r))});
  gps.guide();assert.equal(requests.length,1);
  const reroute={points:[[0,100],[100,0]],destination:[100,0],destination_name:'Original'};
  requests.shift()(reroute);await Promise.resolve();await Promise.resolve();assert.equal(gps.route,reroute);
  p.x=100;p.y=0;gps.guide(1000);assert.equal(gps.route,null);
  const pending=gps.navigate([150,0],'Next');assert.equal(gps.arrivalUntil,0);
  const next={points:[[100,0],[150,0]],destination:[150,0],destination_name:'Next'};
  requests.shift()(next);await pending;
  gps.guide(5000);
  assert.equal(gps.route,next);assert.equal(gps.hud.hidden,false);assert.match(status.textContent,/Next/);
});

test('mode-aware approaches route around geometry through connected mapped paths only',async()=>{
  await import('../cloud/gps_core.js');
  const road=(points,highway='residential',name='',tags={})=>({points,name,tags:{highway,...tags}});
  const roads=[road([[0,0],[100,0],[100,100],[200,100]]),road([[100,100],[100,150],[200,150]],'footway'),road([[200,100],[200,150]],'footway','',{access:'private'}),road([[100,100],[200,150]],'corridor','',{indoor:'yes'})];
  const g=new window.ROCGps.RoadGraph(roads,()=>true,{mode:'walk'});
  const r=g.approach([10,0],[194,152]);assert.equal(r.mode,'walk');assert.equal(r.fast_travel,false);
  assert.deepEqual(r.points,[[10,0],[100,0],[100,100],[100,150],[194,150]]);
  assert.deepEqual(r.pin,[194,152]);assert.equal(r.offset_m,2);
  const driving=new window.ROCGps.RoadGraph(roads);assert.equal(driving.approach([10,0],[194,152]).fast_travel,true);
  assert.throws(()=>g.approach([10,0],[9000,9000]),/No playable/);
});
test('airport pin never routes into unmapped/restricted interior, only public approach',async()=>{
  await import('../cloud/gps_core.js');
  const airport={bounds:[0,0,1000,1000],perimeter:[[200,200],[800,200],[800,800],[200,800]]};
  const roads=[{points:[[-50,0],[100,0],[100,190]],name:'Brooks Avenue',tags:{highway:'residential'}},
    {points:[[100,190],[500,500]],name:'Private service',tags:{highway:'service'}},
    {points:[[100,190],[300,190]],name:'Airport Road',tags:{highway:'unclassified'}}];
  for(const mode of ['drive','walk']){const g=new window.ROCGps.RoadGraph(roads,()=>true,{mode,airport});const r=g.approach([-20,0],[500,500]);
    assert.equal(r.approach,'airport-public');assert.equal(r.destination_name,'Airport public approach');
    assert.deepEqual(r.pin,[500,500]);assert.notDeepEqual(r.destination,r.pin);assert.ok(r.points.every(p=>p[1]<200));}
});
test('arrival at snapped approach does not claim that inaccessible pin was reached',()=>{
  const gps=Object.create(window.GPS.prototype),status={},hud={hidden:true,querySelector:()=>({})},route={points:[[0,0],[100,0]],destination:[100,0],offset_m:350,mode:'walk',approach:'airport-public',fast_travel:false};
  Object.assign(gps,{position:()=>({x:100,y:0,driving:false}),route,target:route.destination,pin:[100,350],name:'Airport public approach',status,hud,mini:{},showMini:false,request:1,draw(){}});
  assert.equal(gps.canFastTravel(),false);gps.guide(1000);assert.match(status.textContent,/Mapped approach reached.*not airfield/);assert.equal(gps.route,null);
});

test('regional route corridor retains mapped connectivity and excludes distant graph memory',async()=>{
 await import('../cloud/gps_core.js');
 const {RoadGraph,approachBounds}=window.ROCGps, a=[0,0],b=[100,100],bounds=approachBounds(a,b);
 const r=[{points:[[0,0],[100,0],[100,100]],tags:{highway:'residential'}},{points:[[10000,10000],[10200,10000]],tags:{highway:'residential'}}];
 const local=new RoadGraph(r,()=>true,{mode:'walk',bounds}),full=new RoadGraph(r,()=>true,{mode:'walk'});
 assert.equal(local.edges.length,2);assert.equal(full.edges.length,3);
 assert.deepEqual(local.approach(a,b),full.approach(a,b));
});

test('selected waypoint targeting remains lavender, not a separate yellow cursor',()=>{
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../gps.css'),'utf8');
 assert.match(css,/#gps-reticle\.on-pin\{color:#c6a5ff/);
});

// A visible map gets first refusal on Escape regardless of the focused element.
// It closes once, keeps the selected route, and never forwards to Pause.
test('Escape closes visible map from focused search without leaking to gameplay or pause',()=>{
 const gps=Object.create(window.GPS.prototype),search={blur(){this.blurred=true;}};
 const pin=[10,20];let dismissed=0,closed=0;
 global.document={activeElement:search};
 Object.assign(gps,{box:{hidden:false,contains:e=>e===search},pin,dismissSearch(){dismissed++},drag:{},close(silent){closed++;window.GPS.prototype.close.call(this,silent);}});
 const event={key:'Escape',target:search,repeat:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.consumed=true;}};
 const ordinary={...event,key:'a'};assert.equal(gps.handleEscape(ordinary),false);assert(!ordinary.consumed);
 const repeat={...event,repeat:true};assert.equal(gps.handleEscape(repeat),true);assert(repeat.consumed);assert.equal(closed,0);
 assert.equal(gps.handleEscape(event),true);assert(event.prevented&&event.consumed);assert.equal(gps.opened,false);assert(search.blurred);assert.equal(closed,1);assert.equal(dismissed,1);assert.equal(gps.drag,null);assert.deepEqual(gps.pin,pin);
 const hidden={...event,consumed:false,prevented:false};assert.equal(gps.handleEscape(hidden),false);assert(!hidden.consumed);
});

test('walking route stays pedestrian while a separately verified nearby road enables fast travel',async()=>{
 await import('../cloud/gps_core.js');
 const road=(points,highway='residential',name='',tags={})=>({points,name,tags:{highway,...tags}});
 const publicRoad=road([[0,0],[100,0],[200,0]],'residential','Public Road');
 const walk=road([[0,0],[100,10],[200,10]],'footway');
 const r=new window.ROCGps.RoadGraph([publicRoad,walk],()=>true,{mode:'walk'}).approach([0,0],[194,10]);
 assert.equal(r.fast_travel,false);assert.deepEqual(r.destination,[194,10]);assert.deepEqual(r.fast_travel_destination,[194,0]);assert.equal(r.fast_travel_name,'Public Road');
 const gps=Object.create(window.GPS.prototype),original=structuredClone(r.points),called=[];
 Object.assign(gps,{onFastTravel:(point,name)=>{called.push([point,name]);return true;},map:{contains:()=>true},route:r,pin:r.pin,target:r.destination,clear(){this.route=null;},close(){this.closed=true;}});
 assert(gps.canFastTravel());assert.deepEqual(r.points,original);assert(gps.fastTravel());assert.deepEqual(called,[[[194,0],'Public Road']]);assert(gps.closed);
 for(const tags of [{motor_vehicle:'private'},{access:'permit'},{bridge:'yes'},{tunnel:'yes'},{layer:'1'}]){
  const candidate=road([[0,0],[100,0],[200,0]],'residential','Restricted',tags);
  const q=new window.ROCGps.RoadGraph([candidate,walk],()=>true,{mode:'walk'}).approach([0,0],[194,10]);assert.equal(q.fast_travel,false);assert.equal(q.fast_travel_destination,undefined,JSON.stringify(tags));
 }
 const highway=road([[0,0],[200,0]],'motorway');assert.equal(new window.ROCGps.RoadGraph([highway,walk],()=>true,{mode:'walk'}).approach([0,0],[194,10]).fast_travel_destination,undefined);
 const far=road([[0,0],[200,-40]],'residential');assert.equal(new window.ROCGps.RoadGraph([far,walk],()=>true,{mode:'walk'}).approach([0,0],[194,10]).fast_travel_destination,undefined);
 Object.assign(gps,{route:{...r,fast_travel_destination:[194,-20]},pin:r.pin,target:r.destination});assert.equal(gps.canFastTravel(),false);
 gps.route={...r,approach:'airport-public'};assert.equal(gps.canFastTravel(),false);
});

test('unresolved source bridge stays visible but cannot be routed or snapped across',()=>{
 require('../cloud/gps_core.js');
 const road=(points,tags={})=>({points,tags:{highway:'residential',...tags}});
 const features=[road([[0,0],[100,0]]),road([[100,0],[200,0]],{bridge:'yes',roc_deck_unresolved:'yes'}),road([[200,0],[300,0]])];
 const g=new window.ROCGps.RoadGraph(features);
 assert.equal(g.edges.length,3);
 assert.equal(g.map([-20,-20,320,20],false).length,3);
 assert.throws(()=>g.route([0,0],[300,0]),/No connected/);
 assert.notEqual(g.snap([150,0])[1],1);
 const detour=new window.ROCGps.RoadGraph([...features,road([[100,0],[100,50],[200,50],[200,0]])]);
 assert.equal(detour.route([0,0],[300,0]).distance_m,400);
});

test('map fast-travel action remains visible and explains pending, blocked and valid states',()=>{
 const gps=Object.create(window.GPS.prototype),calls=[];
 Object.assign(gps,{onFastTravel:(point,name)=>{calls.push([point,name]);return true;},travelButton:{},travelReason:{},status:{},map:{contains:(x,y)=>x>=0&&y>=0},clear(){this.pin=this.target=this.route=null;},close(){this.closed=true;}});
 gps.refreshTravel();assert.equal(gps.travelButton.disabled,true);assert.match(gps.travelReason.textContent,/Select a waypoint/);
 gps.pin=[4,5];gps.routing=1;gps.refreshTravel();assert.match(gps.travelReason.textContent,/Finding/);
 gps.routing=null;gps.refreshTravel();assert.match(gps.travelReason.textContent,/No mapped route/);
 gps.target=[6,7];gps.route={points:[[0,0],[6,7]]};gps.name='Main St';gps.refreshTravel();assert.equal(gps.travelButton.disabled,false);assert.match(gps.travelReason.textContent,/Ready.*Main St/);
 gps.fastTravelUnavailable=()=> 'Finish the active story mission first.';
 gps.refreshTravel();assert.equal(gps.travelButton.disabled,true);assert.match(gps.travelReason.textContent,/story mission/);
 assert.equal(gps.fastTravel(),false);assert.equal(calls.length,0);
 gps.fastTravelUnavailable=()=>'';assert.equal(gps.fastTravel(),true);assert.equal(calls.length,1);
});

test('favorite map markers snap to their existing public approach and can be clicked, while other pins still route normally',()=>{
 const gps=Object.create(window.GPS.prototype),calls=[];
 Object.assign(gps,{destinations:[{id:'home',name:'The Crescent Compound',point:[100,100]},{id:'casino',name:'The House Always Wins',point:[400,400]}],scale:.5,map:{contains:()=>true},pin:null,navigate:(p,n)=>calls.push([p,n]),changed(){}});
 assert.equal(gps.destinationAt([102,101]).id,'home');
 gps.togglePin([103,104]);gps.togglePin([270,270]);gps.selectDestination(gps.destinations[1],true);
 assert.deepEqual(calls,[[[100,100],'The Crescent Compound'],[[270,270],undefined],[[400,400],'The House Always Wins']]);
 assert.deepEqual(gps.center,[400,400]);
});

test('atlas categories declutter at overview, keep an active objective and never hide player waypoint',()=>{
 const g=Object.create(window.GPS.prototype);
 Object.assign(g,{destinations:[
  {id:'liberty',name:'Liberty Pole',point:[100,100]},
  {id:'highfalls',name:'High Falls',point:[105,101]},
  {id:'crescent',name:'The Crescent Compound',point:[250,250]},
  {id:'amtrak',name:'Amtrak',point:[310,310]}
 ],transitStops:[{id:'heritage:1',name:'Heritage',point:[390,390],kind:'subway'}],subwayStopsVisible:false,markerFilter:'all',map:{contains:()=>true},contextProvider:()=>({title:'Active delivery',point:[180,180]})});
 const project=p=>p, low=g.mapMarkerLayout(project,500,500,.02,{x:40,y:40});
 assert.equal(low.some(m=>m.items.length===2),true);
 assert.equal(low.some(m=>m.items.some(q=>q.kind==='mission')),true);
 assert.equal(low.some(m=>m.items.some(q=>q.kind==='subway')),false);
 g.markerFilter='transit';g.subwayStopsVisible=true;
 assert.deepEqual(g.mapMarkerLayout(project,500,500,.2,null).flatMap(m=>m.items.map(q=>q.kind)),['transit','subway']);
 g.markerFilter='all';g.pin=[250,250];const zoomed=g.mapMarkerLayout(project,500,500,.2,null);
 assert(!zoomed.some(m=>m.items.some(q=>q.id==='crescent')),'selected waypoint is drawn separately, no overlapping icon');
 assert(zoomed.every(m=>m.items.length===1),'expanded zoom gives individually clickable markers');
});
test('grouped atlas markers zoom without setting a waypoint; a single marker routes normally',()=>{
 const g=Object.create(window.GPS.prototype),events=[];
 Object.assign(g,{markerHit:[{x:10,y:10,point:[100,100],hit:15,items:[{name:'A',point:[98,100]},{name:'B',point:[102,100]}]}],scale:1,pin:null,navigate:(p,n)=>events.push([p,n]),zoom:n=>events.push(n),cursor(){}});
 g.togglePin([100,100]);assert.deepEqual(events,[2.1]);assert.deepEqual(g.center,[100,100]);assert.equal(g.pin,null);
 g.markerHit=[{point:[100,100],hit:12,items:[{name:'A',point:[100,100]}]}];
 g.togglePin([100,100]);assert.deepEqual(events,[2.1,[[100,100],'A']]);
});
