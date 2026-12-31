import assert from 'node:assert/strict';
import {ACT_ONE,ACT_ONE_KEY,ACT_ONE_SITES,ACT_ONE_CINEMATICS,actOneBalance} from '../story_act_one.mjs';
import {Story,STORY_KEY,stageTarget} from '../story_core.mjs';
import {makeSave,readSave} from '../world_sim.js';
const legacy=JSON.stringify({v:1,index:4,active:true,step:3}),memory=new Map([[STORY_KEY,legacy]]),store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const read=()=>new Story(store,ACT_ONE,{key:ACT_ONE_KEY,sites:ACT_ONE_SITES});let s=read();
assert.deepEqual(ACT_ONE.map(m=>m.id),[1,2,3,4,5]);assert.deepEqual(ACT_ONE.map(m=>m.day),[1,1,2,3,3]);assert.equal(s.state.index,0);assert(!s.state.active);
let total=0,drives=0,fights=0,scenes=0;
for(const m of ACT_ONE){assert.equal(s.mission,m);assert.equal(s.accept().kind,'accepted');assert(!s.accept());
 for(const q of m.steps){assert.equal(s.stage,q);const t=s.target;let ctx={...t,ready:true,driving:false,z:0,kind:s.state.vehicle||'sedan',vehicleToken:s.state.vehicleToken,speed:0,health:100};
  assert(!s.interact({...ctx,x:ctx.x+1000}));
  if(q.type==='drive'){drives++;assert(!s.tick(ctx,.1));if(s.state.vehicleToken)assert(!s.tick({...ctx,driving:true,vehicleToken:'wrong'},.1));assert(!s.tick({...ctx,driving:true,speed:4},.1));assert(s.tick({...ctx,driving:true},.1));}
  else if(q.type==='vehicle'){assert.equal(s.interact(ctx,t).kind,'vehicle');assert.equal(s.interact(ctx,t,{vehicleReady:true}).kind,'advanced');assert.equal(s.state.vehicleToken,q.token);}
  else if(q.type==='work'){for(let i=0;i<q.count;i++){const t=stageTarget(q,i,ACT_ONE_SITES);assert(s.interact({...t,ready:true,driving:false},t));s=read();}}
  else if(q.type==='call'){assert.equal(s.interact(ctx,t).kind,'phone');assert(s.interact(ctx,t,{phone:true}));}
  else if(q.type==='scene'){scenes++;assert.equal(s.interact(ctx,t).kind,'scene');assert(s.interact(ctx,t,{confirmScene:true}));}
  else if(q.type==='fight'){fights++;assert(!s.finishFight(ctx));assert(!s.interact(ctx,t));assert(!s.strikeFight(ctx,{x:ctx.x+4,y:ctx.y},t));for(let i=0;i<q.count;i++){const opponent={x:ctx.x+1,y:ctx.y,z:0};assert.equal(s.strikeFight(ctx,opponent,t).kind,'fight-hit');s=read();assert.equal(s.state.fightHits,1);assert.equal(s.strikeFight(ctx,opponent,t).kind,i===q.count-1?'fight-cleared':'fight-opponent');s=read();assert.equal(s.state.work,i+1);}assert(s.finishFight(ctx,t));}
  else assert(s.interact(ctx,t));
  s=read();assert.equal(memory.get(STORY_KEY),legacy);
 }
 total+=m.reward;assert.equal(s.state.earned,total);assert.equal(s.state.index,m.id);assert(!s.state.active);assert(!s.stage);
 if(m.id===3)assert.equal(actOneBalance(s.state).storyCash,250000);
 if(m.id===4)assert(actOneBalance(s.state).identified);
}
assert(s.finished);assert(!s.accept());assert.deepEqual(actOneBalance(s.state),{discovered:true,identified:true,lost:true,ledger:true,storyCash:0,debt:250000});
assert.equal(drives,15);assert.equal(scenes,2);assert.equal(fights,3);assert.equal(ACT_ONE_CINEMATICS.casino.at(-1).title,'$250,000 owed');
const isolated=new Story(null,[{...ACT_ONE[4],reward:0}],{sites:ACT_ONE_SITES});isolated.accept();isolated.restart();assert.equal(isolated.state.step,0);assert.equal(memory.get(STORY_KEY),legacy);
const saved=makeSave({me:{x:2,y:3,heading:0},car:{placed:true,x:4,y:5,heading:0,kind:'sedan',health:90,storyToken:'act1:4:recoveredA'},driving:false,clock:null});assert.equal(readSave(JSON.stringify(saved)).car.storyToken,'act1:4:recoveredA');assert.equal(readSave(JSON.stringify({...saved,car:{...saved.car,storyToken:'wrong'}})).car.storyToken,undefined);
console.log('Act I: five sequential missions, every drive/work/fight/scene/phone/talk objective, save reload, designated car identity and fixed debt passed.',{drives,fights,scenes,total});
