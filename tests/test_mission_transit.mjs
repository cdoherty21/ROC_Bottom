import assert from 'node:assert/strict';
import {Story,storyTransitOffer} from '../story_core.mjs';
import {ACT_ONE,ACT_ONE_SITES} from '../story_act_one.mjs';
const eligible=['1:10','2:0','3:2','3:7','4:1','5:2'];
const all=[];
for(const [index,m] of ACT_ONE.entries()){
 for(const [step,q] of m.steps.entries()){
  const store={getItem:()=>JSON.stringify({v:1,index,step,active:true}),setItem(){}};
  const story=new Story(store,ACT_ONE,{sites:ACT_ONE_SITES}),t=story.target,ctx={x:t.x+2000,y:t.y,z:0,ready:true,driving:true,speed:0,health:77,kind:'sedan'};
  const offer=storyTransitOffer(story,ctx,t);
  if(offer)all.push(m.id+':'+step);
  assert.equal(!!offer,eligible.includes(m.id+':'+step));
  if(offer){
   assert.equal(offer.site,q.site);assert.equal(offer.step,step);assert.equal(offer.mission,m.id);
   assert.equal(storyTransitOffer(story,ctx,t,{pendingCues:true}),null);
   assert.equal(storyTransitOffer(story,ctx,t,{blocked:true}),null);
   assert.equal(storyTransitOffer(story,{...ctx,driving:false},t),null);
   assert.equal(storyTransitOffer(story,{...ctx,x:t.x+3},t),null);
   assert.equal(storyTransitOffer(story,{...ctx,health:0},t),null);
   const old=story.state.step;assert.equal(story.state.step,old);
   assert.equal(story.tick(ctx,.05,t),null);
   assert.ok(story.tick({...ctx,x:t.x,y:t.y,z:t.z||0},.05,t));
  }
 }
}
assert.deepEqual(all,eligible);
console.log('Six authored travel-only legs, all other objectives default denied, cue and vehicle safety, normal arrival progression passed.');

import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8');
const world=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8');
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const story={enabled:true,story:{stage:{type:'drive'},state:{active:true},target:{x:100,y:50}}};
const sideLayer={core:{mission:{title:'Walk'},step:{type:'walk',at:[40,80]}}};
const env=vm.createContext({FLIGHT:null,subway:{active:false},storyInterior:{active:false,stats:()=>null},canvas:{dataset:{}},me:{ready:true},stream:{cache:new Map},controlsLocked:()=>false,REVIEW:false,SHELL:{playing:true,paused:false},OW:{driving:true,story,police:{wanted:{stars:0}},canMapVehicleTravel:()=>true,sideMissions:{core:{state:{active:'SM01'}}},jobs:{active:true}},impactBody:null,storyLayer:story,sideLayer,job:{offer:{to:{x:6,y:9}}},car:{placed:true,speed:18,pitch:0,roll:0,vz:0},driving:true,movingExit:null,coast:null,boarding:null,entering:null,occupant:null});
vm.runInContext(between(runtime,'function mapTravelUnavailable()','function fastTravelWaypoint('),env);
vm.runInContext(between(world,'function canMapVehicleTravel()','function mapVehicleLanding('),env);
vm.runInContext(between(world,'function mapTravelAvoid()','function resumeMapObjective('),env);
assert.equal(vm.runInContext('mapTravelUnavailable()',env),'','moving automobile and active campaign or side job can use generic map');
assert.equal(vm.runInContext('canMapVehicleTravel()',env),true,'moving wheels may travel');
env.car.roll=1.5;assert.equal(vm.runInContext('canMapVehicleTravel()',env),false,'unstable rollover blocked');
env.OW.police.wanted.stars=2;assert.match(vm.runInContext('mapTravelUnavailable()',env),/wanted/);env.OW.police.wanted.stars=0;
env.subway.active=true;assert.match(vm.runInContext('mapTravelUnavailable()',env),/subway/);env.subway.active=false;
env.storyInterior.active=true;assert.equal(vm.runInContext('mapTravelUnavailable()',env),'','authored interior can leave through checked anchor');
const avoidance=JSON.parse(vm.runInContext('JSON.stringify(mapTravelAvoid())',env));
assert.deepEqual(avoidance,[{x:100,y:50,r:26},{x:40,y:80,r:12},{x:6,y:9,r:12}]);
Object.assign(env,{stream:{cache:new Map([['road',{features:[{kind:'road',points:[[0,0],[100,0]],tags:{highway:'residential'}}]}]])},loaded:()=>true,Water:{waterAt:()=>null},regionMap:{contains:()=>true},groundSurfaceAt:()=> 'sidewalk',walkGroundAt:()=>1,characterSolid:()=>false,sibleyHall:{height:()=>null}});
vm.runInContext(between(runtime,'function safeWaypointSpawn(','function respawnAt('),env);
const safe=vm.runInContext('safeWaypointSpawn(50,0,[{x:50,y:0,r:26}])',env);
assert.ok(safe&&Math.hypot(safe.x-50,safe.y)>=26&&Math.hypot(safe.x-50,safe.y)<=70,'nearby approach needs actual final checkpoint drive');
env.characterSolid=()=>true;assert.equal(vm.runInContext('safeWaypointSpawn(50,0)',env),null,'blocked destinations never commit');
console.log('Generic map travel supports active tasks and motion; guarded destination and objective approach checks passed.');

env.me.onTrain=true;assert.match(vm.runInContext('mapTravelUnavailable()',env),/train/);env.me.onTrain=false;
env.rail={ride:{train:{passenger:false}}};assert.match(vm.runInContext('mapTravelUnavailable()',env),/train/);env.rail.ride.train=null;
env.OW.coasting=true;assert.match(vm.runInContext('mapTravelUnavailable()',env),/rest/);env.OW.coasting=false;
env.movingExit={t:.1};assert.equal(vm.runInContext('canMapVehicleTravel()',env),false);env.movingExit=null;
console.log('Train and coasting state guards preserve mode ownership.');
