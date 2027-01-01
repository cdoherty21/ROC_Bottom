import assert from 'node:assert/strict';
import {roadGraph,Traffic,along,serviceRoleAt,serviceStopAt,CITY_SERVICE,serviceOnDuty,serviceRoadEligible,serviceWalkClear,serviceConePoint} from '../gameplay.js';
import {lanePoint,serviceVisualPose} from '../traffic_motion.mjs';
import {fixturePrism,capsuleHitsPrism} from '../collision_core.mjs';
const g=roadGraph([{id:'r',points:[[0,0],[240,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}}]),e=g.edges[0];
const sites=[{kind:'school',x:80,y:8},{kind:'home',x:60,y:20}];
assert.equal(serviceRoleAt(e,{x:65,y:0},8,sites),'school');
assert.equal(serviceRoleAt(e,{x:65,y:0},12,sites),'mail');
assert.equal(serviceRoleAt(e,{x:65,y:0},15,sites),'school');
assert.equal(serviceRoleAt(e,{x:65,y:0},2,sites),null);
assert.equal(serviceRoleAt(e,{x:65,y:0},12,sites,['mail']),null);
assert.equal(serviceRoleAt({...e,driveTags:{access:'private'}},{x:65,y:0},12,sites),null);
assert.equal(serviceRoleAt(e,{x:1000,y:0},12,sites),null);
assert.equal(serviceStopAt(e,70),88);
const t=new Traffic(g,{maxCars:1,maxPeds:3,regional:true,seed:19});
t.serviceSites=sites;t.cars=[{...lanePoint(e,30,0,along),id:'car1',kind:'van',service:'mail',serviceNext:0,e,s:30,speed:5,pace:1,fuelLitres:30,wait:0}];
const ctx={player:{x:40,y:8},density:{cars:1,peds:1},hour:12,day:1,hidden:()=>false,obstacles:[],blocked:()=>false,sidewalk:(x,y)=>Math.abs(y)>e.half+.6,carMotionAllowed:()=>true,carPathAllowed:()=>true};
let stopped=false,walked=false,returned=false,resumed=false,maxPeds=0,maxCars=0;
for(let i=0;i<1000;i++){
  t.update(.05,ctx);const c=t.cars[0];maxPeds=Math.max(maxPeds,t.peds.length);maxCars=Math.max(maxCars,t.cars.length);
  if(c?.serviceDwell>0)stopped=true;
  if(t.peds.some(p=>p.state==='service'&&p.motion>0))walked=true;
  if(walked&&t.peds.every(p=>p.state!=='service'))returned=true;
  if(returned&&c?.speed>1&&c.serviceDwell<=0){resumed=true;break;}
}
assert.ok(stopped&&walked&&returned&&resumed,JSON.stringify({stopped,walked,returned,resumed,cars:t.cars,peds:t.peds.length},(k,v)=>k==='e'?undefined:v));
assert.ok(maxPeds<=3&&maxCars<=1);
console.log({stopped,walked,returned,resumed,maxPeds,maxCars});

// Role variety is proven over deterministic fictional arrival serials and
// seasons, not real municipal routes. All share the original ambient cap.
const seen=new Set(),seasons=['spring','summer','fall','winter'];
for(const season of seasons)for(let serial=3;serial<300;serial+=3){
 const role=serviceRoleAt(e,{x:65,y:0},11,[...sites,{kind:'commerce',x:65,y:9},{kind:'park',x:66,y:10}],['mail'],{serial,season,weather:season==='winter'?'snow':'sun'});
 if(role)seen.add(role);
}
for(const role of ['refuse','parcel','supply','construction','utility','landscaping','parks','tow','ambulance','fire','sweeper','leaf','salt'])assert.ok(seen.has(role),'Missing role '+role);
assert.equal(serviceRoleAt(e,{x:65,y:0},11,sites,['mail','school'],{serial:3,season:'summer'}),null);
console.log('Fictional service role variety', [...seen].sort().join(', '));

const roleRuns={};
for(const [role,config] of Object.entries(CITY_SERVICE)){
 const season=role==='salt'?'winter':role==='sweeper'?'spring':role==='leaf'?'fall':'summer',hour=role==='school'?8:11,weather=role==='salt'?'snow':'sun';
 const tt=new Traffic(g,{maxCars:1,maxPeds:3,regional:true,seed:19});
 tt.serviceSites=sites;const c={...lanePoint(e,30,0,along),id:'car1',kind:config.kind,service:role,serviceIncident:['ambulance','fire'].includes(role),serviceNext:0,e,s:30,speed:5,pace:1,fuelLitres:30,wait:0};
 tt.cars=[c];const cctx={...ctx,hour,season,weather};let dwell=false,walk=false,returned=false,resumed=false,workers=0,max=0,greeted=false;
 for(let i=0;i<1000;i++){
  tt.update(.05,cctx);workers=Math.max(workers,tt.peds.filter(p=>p.state==='service').length);max=Math.max(max,tt.peds.length);
  if(c.serviceDwell>0)dwell=true;
  const activeWorker=tt.peds.find(p=>p.state==='service'&&p.motion>0);if(activeWorker)walk=true;
  if(role==='mail'&&activeWorker&&!greeted){assert(tt.talkTo(activeWorker,{x:activeWorker.x+.5,y:activeWorker.y}));assert(!tt.talkTo(activeWorker,{x:activeWorker.x+.5,y:activeWorker.y}));greeted=true;}
  if(walk&&tt.peds.every(p=>p.state!=='service'))returned=true;
  if(dwell&&c.serviceDwell<=0&&c.speed>1){resumed=true;break;}
  if(!config.dwell&&c.s>60){resumed=true;break;}
 }
 assert.ok(resumed,role+' vehicle did not travel');
 if(config.dwell)assert.ok(dwell,role+' did not stop');
 if(config.worker)assert.ok(walk&&returned,role+' worker did not finish');if(role==='mail')assert.ok(greeted,'Greeting and cooldown must not strand worker');
 assert.ok(max<=3&&workers<=1,role+' actor cap exceeded');roleRuns[role]={dwell,walk,returned,resumed,max,workers};
 assert.ok(serviceOnDuty(role,hour,season,weather));
}
assert.ok(!serviceOnDuty('school',12,'summer','sun'));assert.ok(!serviceOnDuty('salt',11,'summer','snow'));assert.ok(!serviceOnDuty('leaf',11,'winter','snow'));
console.log('All service role motion/duty tests',JSON.stringify(roleRuns));

// Greg's existing fictional winter driveway worker and the new ordinary
// service fleet share the same car population, with distinct role/mesh state.
const wg=roadGraph([{id:'street',points:[[0,0],[240,0]],highway:'residential',oneway:true,driveTags:{lanes:'1'}},
 {id:'mapped-drive',points:[[65,10],[65,50]],highway:'service',oneway:false,driveTags:{service:'driveway'}}]);
const winter=new Traffic(wg,{maxCars:2,maxPeds:3,regional:true,seed:19});
winter.serviceSites=sites;const we=wg.edges[0];winter.cars=[{...lanePoint(we,30,0,along),id:'car1',kind:'van',service:'mail',serviceNext:0,e:we,s:30,speed:5,pace:1,fuelLitres:30,wait:0}];
const winterCtx={...ctx,player:{x:40,y:8},hidden:()=>true,season:'winter',weather:'snow',snow:1,gregCap:1,carCap:2,gregDriveAllowed:()=>true};
winter.update(.05,winterCtx);
assert.ok(winter.cars.some(c=>c.gregJob),'Greg source driveway worker must coexist');
assert.ok(winter.cars.some(c=>c.service==='mail'),'postal role must coexist');
assert.ok(winter.cars.every(c=>!(c.gregJob&&c.service)));
assert.ok(winter.cars.length<=2);
console.log('Combined distinct Greg and postal workers remain within the same two-car cap.');

assert.ok(serviceRoadEligible(e));assert.ok(!serviceRoadEligible({...e,driveTags:{access:'permit'}}));assert.ok(!serviceRoadEligible({...e,highway:'service'}));
assert.ok(serviceWalkClear({x:0,y:8},{x:5,y:8},{sidewalk:()=>true,blocked:()=>false}));
assert.ok(!serviceWalkClear({x:0,y:8},{x:5,y:8},{sidewalk:(x)=>x<2||x>3,blocked:()=>false}));
assert.ok(serviceConePoint({x:0,y:8},{x:5,y:8},{serviceConeClear:(x,y)=>y>9}));assert.equal(serviceConePoint({x:0,y:8},{x:5,y:8},{serviceConeClear:()=>false}),null);
const postalPlan=t.serviceStopPlan({service:'mail',e,s:30,x:30,y:0},{...ctx,serviceFixtures:()=>[{x:53,y:-(e.half+2.2),k:'mailbox_home'}]});
assert.ok(postalPlan&&postalPlan.fixture?.k==='mailbox_home','Prefer compatible estimated curb fixture');
assert.equal(t.serviceStopPlan({service:'mail',e:{...e,driveTags:{access:'private'}},s:30,x:30,y:0},ctx),null);
assert.equal(serviceRoleAt(e,{x:40,y:0},12,sites,[],{serial:4,incident:{x:30,y:0}}),'tow');
console.log('Verified strict public sidewalk stop path, compatible source fixture preference, safe off-path cone and fictional stalled-traffic assistance trigger.');

let open=0;for(let i=0;i<60;i++)open=serviceVisualPose('school',{speed:0,serviceDwell:5},open,.05,i*.05).open;assert.ok(open>.99);
let closing=open;for(let i=0;i<20;i++)closing=serviceVisualPose('school',{speed:0,serviceDwell:.3},closing,.05,i*.05).open;assert.ok(closing<.01);
assert.equal(serviceVisualPose('school',{speed:4,serviceDwell:5},1,.05,0).open,0);
assert.ok(serviceVisualPose('school',{speed:2,serviceStop:{},serviceDwell:0},0,.05,0).amber);
assert.ok(serviceVisualPose('school',{speed:0,serviceDwell:5},0,.05,1).red);
assert.equal(serviceVisualPose('ambulance',{speed:2,serviceIncident:false},0,.05,1).work,0);
assert.ok(serviceVisualPose('ambulance',{speed:2,serviceIncident:true},0,.05,1).work);
console.log('Animated door opens only stationary and closes before movement; fictional safety/work lights and brake state verified.');

const coneCollider=fixturePrism({k:'service_cone',x:5,y:9,z:2});assert.ok(coneCollider&&coneCollider.top===2.43);assert.ok(capsuleHitsPrism(5,9,2,coneCollider));assert.ok(!capsuleHitsPrism(5,10.5,2,coneCollider));console.log('Temporary off-path cone uses the real solid fixture prism and does not obstruct the adjacent walk.');
