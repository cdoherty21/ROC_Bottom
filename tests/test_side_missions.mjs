import assert from 'node:assert/strict';
import {SIDE_MISSIONS,sideById,sideAvailable} from '../side_missions.mjs';
import {SIDE_KEY,SideMissions,readSide,nearSide,frameAligned} from '../side_mission_core.mjs';
const memory=new Map([['roc.story.v1','story-save'],['roc.save.v1','player-save']]);
const store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const transactions=new Map();
const wallet=(id,cash)=>{const already=transactions.has(id);if(!already)transactions.set(id,cash);return {ok:true,already}};
const activities=new Set(['SM06','SM07','SM08','SM10','SM11','SM12','SM13','SM14']);
let core=new SideMissions(store,{activities,claimReward:wallet});
assert.equal(SIDE_MISSIONS.length,23);
assert.equal(new Set(SIDE_MISSIONS.map(x=>x.id)).size,23);
const verifiedPoints=new Set(SIDE_MISSIONS.slice(0,18).flatMap(m=>[m.at,...m.steps.map(s=>s.at)]).map(p=>p.join(',')));
for(const m of SIDE_MISSIONS.filter(m=>m.workerRoles))for(const p of [m.at,...m.steps.map(s=>s.at)])assert.ok(verifiedPoints.has(p.join(',')),m.id+' must reuse a validated public point');
assert.deepEqual(SIDE_MISSIONS.filter(m=>!sideAvailable(m,activities)).map(m=>m.id),[]);
assert(!sideAvailable(sideById('SM12')));
assert(!sideAvailable(sideById('SM06')));
assert(!sideAvailable(sideById('SM13')));
assert(sideAvailable(sideById('SM13'),activities));
assert(!sideAvailable(sideById('SM07')));
assert(sideAvailable(sideById('SM07'),activities));
const context=(at,extra={})=>({x:at[0],y:at[1],z:0,ready:true,...extra});
const pos=(at)=>({x:at[0],y:at[1],z:0});
let m=sideById('SM01'),t=pos(m.at);
assert.equal(core.status(m.id),'undiscovered');assert(!core.accept(m.id));
assert(!core.discover(m.id,context([0,0]),t));assert(!core.discover(m.id,context(m.at,{driving:true}),t));
assert(core.discover(m.id,context(m.at),t));assert(!core.discover(m.id,context(m.at),t));
assert(core.defer(m.id,true));assert(core.accept(m.id));assert(!core.accept(m.id));
let s=core.step;assert(!core.advance(context([0,0]),pos(s.at),{id:m.id,step:0}));
assert(!core.advance(context(s.at),pos(s.at),{id:m.id,step:1}));
assert.equal(core.advance(context(s.at),pos(s.at),{id:m.id,step:0}).kind,'advanced');
assert.equal(core.carried(),'redCrate');
core=new SideMissions(store,{activities,claimReward:wallet});assert.equal(core.carried(),'redCrate');
s=core.step;core.advance(context(s.at),pos(s.at),{id:m.id,step:1});assert.equal(core.carried(),null);
s=core.step;assert.equal(core.advance(context(s.at),pos(s.at),{id:m.id,step:2,choice:1}).kind,'incorrect');assert.equal(core.progress,2);
assert.equal(core.advance(context(s.at),pos(s.at),{id:m.id,step:2,choice:0}).kind,'advanced');
for(;core.mission;){s=core.step;core.advance(context(s.at),pos(s.at),{id:m.id,step:core.progress});}
assert.equal(core.status(m.id),'completed');assert.equal(transactions.get('side:SM01'),65);assert(!core.accept(m.id));assert(!core.claim(m.id));
assert.equal(core.totals().cash,65);
m=sideById('SM02');assert(core.discover(m.id,context(m.at),pos(m.at)));assert(core.accept(m.id));
s=core.step;assert.equal(core.advance(context(s.at,{view:{x:1,y:0}}),pos(s.at),{id:m.id,step:0}).kind,'align');
function proofFor(s){return s.type==='choice'?{choice:s.correct??0}:s.type==='activity'?{success:true}:{}}
function runSteps(){let n=0;while(core.mission&&n++<50){const s=core.step,m=core.mission,view=s.look?{x:s.look[0]-s.at[0],y:s.look[1]-s.at[1]}:{x:1,y:0};assert(core.advance(context(s.at,{view}),pos(s.at),{id:m.id,step:core.progress,...proofFor(s)}));}assert(!core.mission,'run must terminate');}
runSteps();
for(const m of SIDE_MISSIONS.filter(m=>sideAvailable(m,activities)&&core.status(m.id)==='undiscovered')){
 if(m.workerRoles){assert(!core.discoverFromWorker(m.id,context(m.at),pos(m.at),'school'));assert(!core.discoverFromWorker(m.id,context(m.at,{driving:true}),pos(m.at),m.workerRoles[0]));assert(core.discoverFromWorker(m.id,context(m.at),pos(m.at),m.workerRoles[0]));}else assert(core.discover(m.id,context(m.at),pos(m.at)));
 assert(core.defer(m.id));assert(core.accept(m.id));
 if(m.id==='SM06'){s=core.step;assert.equal(core.advance(context(s.at),pos(s.at),{id:m.id,step:0,success:false}).kind,'failedActivity');assert(core.fail());assert(!core.advance(context(s.at),pos(s.at),{id:m.id,step:0,success:true}));assert(core.retry());}
 runSteps();
}
assert.equal(core.totals().completed,23);assert.equal(transactions.size,23);
assert.equal(memory.get('roc.story.v1'),'story-save');assert.equal(memory.get('roc.save.v1'),'player-save');
assert.equal(new SideMissions(store,{activities,claimReward:wallet}).totals().completed,23);
assert.deepEqual(readSide('{bad'),{v:1,active:null,records:{}});
assert(!nearSide({ready:true,x:0,y:0,z:10},{x:0,y:0,z:0}));
assert(!frameAligned({x:0,y:0,view:{x:0,y:0}},{look:[1,0]}));
const failedStore=new Map(), fs={getItem:k=>failedStore.get(k),setItem:(k,v)=>failedStore.set(k,v)};
m=sideById('SM06');core=new SideMissions(fs,{activities,claimReward:()=>({ok:false})});core.discover(m.id,context(m.at),pos(m.at));core.accept(m.id);runSteps();assert.equal(core.status(m.id),'completed');assert.equal(core.totals().cash,0);
core=new SideMissions(fs,{activities,claimReward:wallet});assert(core.claim(m.id));assert(!core.claim(m.id));assert.equal(core.totals().cash,m.reward);
console.log('23 authored missions, 23 progression paths with supplied supported-activity registry, save separation, discovery, decline/reaccept, carried items, camera direction, minigame retry, idempotent wallet transaction and post-reload persistence passed.');
