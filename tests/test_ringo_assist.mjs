import assert from 'node:assert/strict';
import {Companion,Nav} from '../gameplay.js';
import {CAT_ASSIST} from '../ringo_assist.mjs';
const memory=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const nav=new Nav((x,y)=>Math.abs(x)>20||Math.abs(y)>20);
let target={id:'rival:2:0',kind:'scripted-rival',adult:true,x:2.9,y:0,z:0,faceZ:1.62};
const world={player:{x:2.9,y:-1.5,heading:0,speed:0},nav,ground:()=>0,safeGround:(x,y)=>nav.walkable(x,y),arcClear:()=>true,hostile:()=>target,viewer:{x:0,y:-5,dirX:0,dirY:1}};
const store=memory(),cat=new Companion(store,{x:0,y:0});
for(const bad of [{...target,kind:'ped'},{...target,adult:false}]){
 target=bad;assert.equal(cat.command('pounce',bad,world).ok,false);
}
target={id:'rival:2:0',kind:'scripted-rival',adult:true,x:2.9,y:0,z:0,faceZ:1.62};
assert.equal(cat.command('pounce',{...target,id:'other'},world).ok,false);
assert.equal(cat.command('pounce',target,world).ok,true);
let prev={x:cat.x,y:cat.y},h=0,t=0,steps=0;
for(;cat.assist.action&&t<10;t+=1/60){cat.update(1/60,world);assert(nav.walkable(cat.x,cat.y));h=Math.max(h,cat.visualZ??0);assert(Math.hypot(cat.x-prev.x,cat.y-prev.y)<.16);prev={x:cat.x,y:cat.y};steps++;}
assert(cat.assist.action===null&&cat.mode==='follow'&&cat.visualZ===null);assert(h>1.2&&h<1.7,h);
const count=k=>cat.events.filter(e=>e.type===k).length;
assert.equal(count('pounceLaunch'),1);assert.equal(count('pounceContact'),1);assert.equal(count('pounceLanded'),1);
assert.equal(cat.command('pounce',target,world).ok,false);assert.equal(new Companion(store).mode,'follow','transient pounce must never persist');
for(let i=0;i<CAT_ASSIST.cooldown*60+60;i++)cat.update(1/60,world);
assert.equal(cat.command('pounce',target,world).ok,true);
for(let i=0;i<600&&!cat.assist.airborne;i++)cat.update(1/60,world);
assert(cat.assist.airborne);const before=count('pounceContact');assert(cat.command('cancel',null,world).ok);
target=null;
for(let i=0;i<600&&cat.assist.action;i++)cat.update(1/60,world);
assert.equal(count('pounceContact'),before);assert(!cat.assist.action&&cat.visualZ===null);
target={id:'rival:2:1',kind:'scripted-rival',adult:true,x:2.9,y:0,z:0,faceZ:1.62};
const blocked=new Companion(memory(),{x:0,y:0}),blockWorld={...world,hostile:()=>target,arcClear:()=>false};
assert(blocked.command('pounce',target,blockWorld).ok);
for(let i=0;i<720;i++)blocked.update(1/60,blockWorld);
assert(!blocked.assist.action);assert(!blocked.events.some(e=>e.type==='pounceContact'||e.type==='pounceLaunch'));
const pet=new Companion(memory(),{x:world.player.x+.6,y:world.player.y});
assert(pet.command('pet',null,world).ok);pet.update(.03,world);assert.equal(pet.anim,'pet');
for(let i=0;i<130;i++)pet.update(1/60,world);assert.equal(pet.mode,'follow');
console.log('Ringo assist passed:',steps,'continuous frames, peak',h.toFixed(3),'m, one contact, cooldown, recall, blocked arc, no ordinary/child target, reload, pet.');

const {roomCompanionEligible}=await import('../ringo_assist.mjs');
const outside={x:4,y:5};
assert(roomCompanionEligible({mode:'follow',x:3,y:5},outside));
assert(roomCompanionEligible(null,null,true));
for(const mode of ['stay','riding','scout','fetch','distract','pounce'])assert(!roomCompanionEligible({mode,x:3,y:5},outside),mode);
assert(!roomCompanionEligible({mode:'follow',x:30,y:5},outside));
assert(!roomCompanionEligible({mode:'follow',x:3,y:5,assist:{airborne:true}},outside));
console.log('Room companion copies only an accompanying nearby cat; Stay/riding/tasks/distance remain outside, fresh home supports canonical cat.');
