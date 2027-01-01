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
