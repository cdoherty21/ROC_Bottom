import assert from 'node:assert/strict';
import test from 'node:test';
import {SocialWorld,SOCIAL_KEY,SOCIAL_EVENTS,socialAvailable,weatherMatches,readSocial} from '../social_world.mjs';
import {STORY_SITES} from '../story_sites.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}};
const world=(id='lauren-walk')=>{const e=SOCIAL_EVENTS.find(e=>e.id===id),[x,y]=STORY_SITES[e.site].walk;return {e,p:{x,y,ready:true},ctx:{hour:12,season:'summer',weather:'sun'}}};
const discover=(s,p,ctx,ready=()=>true)=>{for(let i=0;i<4;i++)s.tick(.25,p,ctx,ready);};
test('current free roam has established friends but never future cast or Zach',()=>{
 const {ctx}=world();assert.equal(socialAvailable(SOCIAL_EVENTS.find(e=>e.contact==='mick'),ctx),false);
 assert.ok(!SOCIAL_EVENTS.some(e=>e.contact==='zeke'));assert.ok(socialAvailable(SOCIAL_EVENTS[0],ctx));
 assert.equal(socialAvailable(SOCIAL_EVENTS.find(e=>e.contact==='mick'),{...ctx,completed:25}),false);
 assert.ok(socialAvailable(SOCIAL_EVENTS.find(e=>e.contact==='mick'),{...ctx,canonical:true,completed:4}));
 assert.equal(socialAvailable(SOCIAL_EVENTS.find(e=>e.contact==='cal'),{...ctx,canonical:true,completed:25}),false);
 assert.ok(socialAvailable(SOCIAL_EVENTS.find(e=>e.contact==='cal'),{...ctx,canonical:true,completed:25,visitors:true}));
});
test('weather/day/night eligibility reflects simulation, not wall clock',()=>{
 const r=SOCIAL_EVENTS.find(e=>e.id==='local-rain'),w=SOCIAL_EVENTS.find(e=>e.id==='local-winter'),n=SOCIAL_EVENTS.find(e=>e.id==='wilkie-evening');
 assert.equal(weatherMatches(r,{weather:'sun'}),false);assert.ok(weatherMatches(r,{weather:'rain'}));
 assert.equal(weatherMatches(w,{season:'summer'}),false);assert.ok(weatherMatches(w,{season:'winter'}));assert.ok(weatherMatches(w,{weather:'snow'}));
 assert.equal(weatherMatches(n,{hour:10}),false);assert.ok(weatherMatches(n,{hour:20}));
});
test('discover only near a locally reachable, allowed area; no preview or active story interruptions',()=>{
 const {e,p,ctx}=world(),s=new SocialWorld(store(),STORY_SITES);
 discover(s,p,ctx,()=>false);assert.deepEqual(s.state.offers,[]);
 discover(s,p,{...ctx,preview:true});assert.deepEqual(s.state.offers,[]);
 discover(s,p,{...ctx,blocked:true});assert.deepEqual(s.state.offers,[]);
 discover(s,{...p,x:20000},ctx);assert.deepEqual(s.state.offers,[]);
 discover(s,p,ctx);assert.ok(s.state.offers.includes(e.id));
});
test('later, return, reachable choice, persistent trust and cooldown',()=>{
 const {e,p,ctx}=world(),box=store(),s=new SocialWorld(box,STORY_SITES);
 discover(s,p,ctx);assert.ok(s.accept(e.id,ctx));s.later();assert.equal(s.state.active,null);assert.ok(s.state.offers.includes(e.id));
 assert.ok(s.accept(e.id,{...ctx,hour:23}));assert.equal(s.complete(e.id,0,ctx,false),null);
 const result=s.complete(e.id,0,ctx,true);assert.equal(result.relationship,'Warm');assert.equal(s.complete(e.id,0,ctx,true),null);
 const reload=new SocialWorld(box,STORY_SITES);assert.equal(reload.relation('lena'),'Warm');assert.equal(reload.state.history[e.id].count,1);
 discover(reload,p,ctx);assert.ok(!reload.state.offers.includes(e.id));
});
test('malformed data and missing relationship values are safe',()=>{
 assert.equal(readSocial('{"v":1,"offers":["oops"],"trust":{"lena":"no"}}').trust.lena,0);
 assert.deepEqual(readSocial('nonsense').offers,[]);const box=store(),s=new SocialWorld(box,STORY_SITES);
 const sentinel='unchanged';box.setItem('roc.story.v1',sentinel);s.save();assert.equal(box.getItem('roc.story.v1'),sentinel);assert.ok(box.getItem(SOCIAL_KEY));
});
