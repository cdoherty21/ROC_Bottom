import assert from 'node:assert/strict';
import {Story,STORY_KEY,stageTarget,readStory} from '../story_core.mjs';
import {CAMPAIGN,ACTS,STORY_SITES,CAST} from '../story_campaign.mjs';
assert.equal(CAMPAIGN.length,25);assert.equal(ACTS.length,5);
let storage=new Map();const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
let s=new Story(store);let expected=0,total=0;
for(const mission of CAMPAIGN){
  assert.equal(s.mission.id,mission.id);assert.equal(mission.id,total+1);
  assert(CAST[mission.contact]&&mission.steps.length>=3);assert.equal(s.accept().kind,'accepted');
  assert(!s.accept());
  for(const step of mission.steps){
    assert.equal(s.stage,step);assert(STORY_SITES[step.site]);const p=stageTarget(step,s.state.work);
    const ctx={...p,ready:true,driving:step.type==='drive',kind:s.state.vehicle||'sedan',speed:0,health:100};
    assert.equal(s.interact({...ctx,x:ctx.x+1000}),null);
    if(step.type==='drive'){
      assert.equal(s.tick({...ctx,driving:false},.1),null);assert.equal(s.tick({...ctx,x:ctx.x+90},.1),null);
      if(s.state.vehicle)assert.equal(s.tick({...ctx,kind:'bus'},.1),null);
      s.tick({...ctx,speed:10},.1);assert.equal(s.stage,step);
      s.tick(ctx,.1);
    } else if(step.type==='work'){
      for(let i=0;i<step.count;i++){const q=stageTarget(step,i);s.interact({...q,ready:true,driving:false},q);if(i<step.count-1){assert.equal(s.stage,step);assert.equal(s.state.work,i+1);s=new Story(store);assert.equal(s.stage,step);}}
    } else {
      const before=s.state.step;if(step.type==='vehicle'){assert.equal(s.interact(ctx,p).kind,'vehicle');assert.equal(s.state.step,before);}
      if(step.type==='choice'){assert.equal(s.interact(ctx,p).kind,'choice');assert.equal(s.state.step,before);}
      if(step.type==='call'){assert.equal(s.interact(ctx,p).kind,'phone');assert.equal(s.state.step,before);}
      s.interact(ctx,p,{vehicleReady:true,phone:true,choice:0});
    }
    s=new Story(store);
  }
  total++;expected+=mission.reward;assert.equal(s.state.index,total);assert.equal(s.state.earned,expected);assert(!s.state.active);
}
assert(s.finished);assert(!s.accept());assert.equal(readStory(storage.get(STORY_KEY)).earned,expected);
const custom=[{id:1,reward:12,steps:[{type:'drive',site:'dispatch',limit:1,minHealth:50}]}];
const t=new Story({getItem:()=>null,setItem:()=>{}},custom);t.accept();
const q=t.target,ctx={x:q.x+99,y:q.y,ready:true,driving:true,kind:'sedan',speed:0,health:100};
for(let i=0;i<5;i++)t.tick(ctx,.25);
assert.equal(t.state.failed,'deadline');assert.equal(t.retry().kind,'retried');
t.tick({...ctx,health:20},.1);assert.equal(t.state.failed,'vehicle damage');
assert.equal(t.restart().kind,'restarted');assert.equal(t.state.step,0);
assert.equal(readStory('{"v":1,"index":99999,"earned":999999}').index,25);
console.log('All 25 campaign missions and 116 objectives exercised, checkpoints, failure/retry, persistence and rewards passed.');
