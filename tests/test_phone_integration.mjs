// Exercise the actual story3d phone event wiring with stub DOM and Three.js.
// The full scene/rendering is covered by the browser QA pass when available.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {Story,canReach,STORY_KEY} from '../story_core.mjs';
import {CAST,STORY_SITES,CAMPAIGN} from '../story_campaign.mjs';
import {STORY_CATALOG,missionMenu,selectableMission} from '../story_menu.mjs';
import {ACT_ONE,ACT_ONE_KEY,ACT_ONE_SITES,ACT_ONE_CINEMATICS,actOneBalance} from '../story_act_one.mjs';
import {SocialWorld,SOCIAL_CONTACTS,socialAvailable,SOCIAL_KEY} from '../social_world.mjs';
import {PhoneApps,PHONE_SHELL,PHONE_CSS,phoneTitle} from '../phone_ui.mjs';
import {createInlineDialogue} from '../inline_dialogue.js';
import {driveCues} from '../act_one_voice_runtime.mjs';
const events={},all={};
function el(){
 const callbacks={};return {innerHTML:'',hidden:false,scrollTop:0,attributes:{},classList:{toggle(){},remove(){}},focus(){},blur(){},
  setAttribute(k,v){this.attributes[k]=v},append(){},querySelector(sel){return all[sel]??=el()},querySelectorAll(){return []},
  addEventListener(k,cb){callbacks[k]=cb},emit(k,e){callbacks[k](e)}};
}
const appended=[];
const document={createElement:el,head:el(),body:{...el(),append(node){appended.push(node)}},exitPointerLock(){},activeElement:null};
class Mesh {constructor(){this.rotation={};this.position={set(){}};this.userData={};}add(){}remove(){} }
class Group extends Mesh {}
class Geo {rotateX(){return this}}
const THREE={Group,Mesh,RingGeometry:Geo,ConeGeometry:Geo,CylinderGeometry:Geo,MeshBasicMaterial:Geo,MeshStandardMaterial:Geo};
const createStoryCinematics=()=>({active:false,start:()=>false,stop(){},action:()=>false});
const cinematicMarkup=()=>'',CUTSCENE_CSS='';
const ctx=vm.createContext({createStoryCinematics,createInlineDialogue,driveCues,cinematicMarkup,CUTSCENE_CSS,Story,canReach,CAST,STORY_SITES,ACT_ONE,ACT_ONE_KEY,ACT_ONE_SITES,ACT_ONE_CINEMATICS,actOneBalance,STORY_CATALOG,missionMenu,selectableMission,PhoneApps,PHONE_SHELL,PHONE_CSS,phoneTitle,SocialWorld,SOCIAL_CONTACTS,socialAvailable,THREE,document,
 addEventListener:(n,cb)=>events[n]=cb,console,Math,Date});
const code=fs.readFileSync(new URL('../story3d.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'').replace('export function createStory','function createStory');
const socialCode=fs.readFileSync(new URL('../social_world_ui.mjs',import.meta.url),'utf8').replace(/^import .*;$/gm,'').replace('export function createSocialLayer','function createSocialLayer');
vm.runInContext('const createSocialLayer = (()=>{'+socialCode+'; return createSocialLayer;})()',ctx);
vm.runInContext(code,ctx);
const memory=new Map(),store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
let playing=true,routes=[];
const layer=ctx.createStory({root:new Group(),store,player:()=>({ready:true,x:0,y:0,driving:false}),gps:{navigate:(p,name)=>routes.push({p,name}),clear(){}},say(){},toast(){},loaded:()=>false,groundAt:()=>0,keys:new Set(),canOpen:()=>true,isPlaying:()=>playing,phoneHour:()=>16.5});
const content=all['#story-content'];
assert(!appended.some(node=>node.id==='story-phone-btn'),'no persistent desktop launcher');
let shortcutBlocked=false;
const shortcut=()=>events.keydown({key:'k',repeat:false,target:{matches:()=>false},preventDefault(){shortcutBlocked=true},stopImmediatePropagation(){}});
assert.equal(layer.phoneOpen,false);shortcut();assert.equal(layer.phoneOpen,true);assert(shortcutBlocked);
shortcut();assert.equal(layer.phoneOpen,false,'K closes the phone as well as opens it');
assert(layer.open());assert.match(content.innerHTML,/Messages/);assert.match(content.innerHTML,/16:30/);assert.match(content.innerHTML,/My Garage/);
const trigger=(action,arg='',tab='')=>layer.phone.emit('click',{target:{closest:()=>({dataset:{tab,action,arg}})}});
trigger('tab','mission');assert.match(content.innerHTML,/Start or resume Act I/);trigger('accept');assert.equal(memory.has(STORY_KEY),false);
trigger('home');trigger('tab','inbox');trigger('thread','nico');assert.match(content.innerHTML,/Text message/);
let prevented=false,stopped=false;events.keydown({key:'k',repeat:false,target:{matches:()=>true},preventDefault(){prevented=true},stopImmediatePropagation(){stopped=true}});
assert.equal(layer.phoneOpen,true);assert.equal(prevented,false);assert.equal(stopped,true);
events.keydown({key:'Escape',repeat:false,target:{matches:()=>true},preventDefault(){},stopImmediatePropagation(){}});assert.equal(layer.phoneOpen,false);
layer.enable(true);assert.equal(layer.enabled,true);assert.match(content.innerHTML,/Morning Shift/);assert.equal(memory.has(STORY_KEY),false);
layer.open();trigger('tab','maps');trigger('place-route','dispatch');assert.equal(layer.phoneOpen,false);assert.equal(routes.at(-1).name,STORY_SITES.dispatch.label);
layer.enable(false);assert(layer.open());assert.match(content.innerHTML,/Browser/);assert.equal(layer.story.state.active,false);
playing=false;layer.close();assert(!layer.open());console.log('Story phone event wiring: free roam, mission accept, keypad typing, GPS, close and title guard passed.');

// One selected mission uses the same live story event wiring without writing
// the normal checkpoint or awarding its campaign reward.
playing=true;const oldSave=JSON.stringify({v:1,index:2,step:1,active:true,work:0});memory.set(STORY_KEY,oldSave);const normalSave=memory.get(STORY_KEY);
const hiddenLegacy=ctx.createStory({root:new Group(),store,player:()=>({ready:true,x:0,y:0,driving:false}),gps:{navigate(){},clear(){}},say(){},toast(){},loaded:()=>false,groundAt:()=>0,keys:new Set(),canOpen:()=>true,isPlaying:()=>playing});
hiddenLegacy.enable(true);assert.equal(hiddenLegacy.enabled,true);hiddenLegacy.save();assert.equal(memory.get(STORY_KEY),normalSave);assert.equal(hiddenLegacy.story.mission.id,1);assert.equal(hiddenLegacy.story.state.index,0);assert(memory.has(ACT_ONE_KEY));
const replay=ctx.createStory({root:new Group(),store,previewMission:CAMPAIGN[2],player:()=>({ready:true,x:0,y:0,driving:false}),gps:{navigate(){},clear(){}},say(){},toast(){},loaded:()=>false,groundAt:()=>0,keys:new Set(),canOpen:()=>true,isPlaying:()=>playing});
replay.enable(true);assert.match(content.innerHTML,/The Irondequoit Estate/);
assert.match(content.innerHTML,/Progress and rewards are not saved/);assert.match(content.innerHTML,/staging preview/i);
replay.phone.emit('click',{target:{closest:()=>({dataset:{action:'accept'}})}});
assert.equal(replay.story.mission.id,3);assert.equal(replay.story.missions.length,1);assert.equal(replay.story.mission.reward,0);
assert.equal(memory.get(STORY_KEY),normalSave);
while(replay.story.stage)replay.story.advance();
assert(replay.story.finished);assert.equal(replay.story.state.earned,0);assert.equal(memory.get(STORY_KEY),normalSave);
console.log('Selected prototype uses isolated single-mission runtime and preserves campaign checkpoint.');


// Touch-only players use the same K shortcut through the existing touch panel.
function touchFixture(coarse){
 const added=[],keyEvents=[];
 function node(){
  const handlers={};return {children:[],dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=v},
   append(x){this.children.push(x)},addEventListener(k,fn){handlers[k]=fn},fire(k,event){handlers[k]?.(event)}};
 }
 const view=node();
 const touch=vm.createContext({document:{createElement:node,head:node(),body:{append(n){added.push(n)}},getElementById:()=>view},
  matchMedia:()=>({matches:coarse}),location:{search:''},URLSearchParams,window:{},addEventListener(){},setInterval(){},
  dispatchEvent:e=>keyEvents.push({type:e.type,key:e.key}),KeyboardEvent:class{constructor(type,opts){this.type=type;this.key=opts.key;}}});
 vm.runInContext(fs.readFileSync(new URL('../cloud/touch.js',import.meta.url),'utf8'),touch);
 return {added,keyEvents};
}
assert.deepEqual(touchFixture(false).added,[],'desktop does not get a touch launcher');
const mobile=touchFixture(true),phoneButton=mobile.added.find(n=>n.id==='tc-top').children.find(n=>n.textContent==='Phone');
assert(phoneButton,'touch users have a phone control inside the existing panel');
const tap={preventDefault(){},stopPropagation(){}};
phoneButton.fire('pointerdown',tap);phoneButton.fire('pointerup',tap);
assert.deepEqual(mobile.keyEvents,[{type:'keydown',key:'k'},{type:'keyup',key:'k'}]);
mobile.keyEvents.length=0;phoneButton.fire('click',{detail:0,preventDefault(){}});
assert.deepEqual(mobile.keyEvents,[{type:'keydown',key:'k'},{type:'keyup',key:'k'}],'keyboard or assistive click on touch control works');
console.log('Persistent launcher absent; K and touch phone shortcut remain accessible.');

// The actual optional social layer, same phone DOM dispatch, an authored mapped walk point.
playing=true;const [sx,sy]=STORY_SITES.estate.walk;
const socialSave=new Map(),socialStore={getItem:k=>socialSave.get(k),setItem:(k,v)=>socialSave.set(k,v)};
let socialPlayer={ready:true,x:sx,y:sy,z:0,driving:false},socialLines=[];
const online=ctx.createStory({root:new Group(),store:socialStore,player:()=>socialPlayer,gps:{navigate(){},clear(){}},say:l=>socialLines.push(l),toast(){},loaded:()=>true,resolveWalk:(x,y)=>({x,y}),groundAt:()=>0,makeActor:()=>new Group(),keys:new Set(),canOpen:()=>true,isPlaying:()=>playing,phoneWorld:()=>({hour:12})});
for(let i=0;i<4;i++)online.tick(.25);
assert(online.interact());assert.match(content.innerHTML,/A little fresh air/);
const socialTrigger=(action,arg='')=>online.phone.emit('click',{target:{closest:()=>({dataset:{action,arg}})}});
socialTrigger('social-accept','lauren-walk');assert.match(content.innerHTML,/Spend a few minutes together/);
socialTrigger('social-choose','lauren-walk:0');assert.equal(online.phoneOpen,false);assert.match(socialLines.at(-1)[0],/lovely/);
assert.equal(JSON.parse(socialSave.get(SOCIAL_KEY)).trust.lena,2);assert.equal(socialSave.has(STORY_KEY),false);
console.log('Social discovery, physical meeting, phone accept/choice and persistent relationship passed.');

playing=true;
const calls=[];let viewClose=0;
const optional=ctx.createStory({root:new Group(),store,player:()=>({ready:true,x:0,y:0,driving:false}),gps:{navigate(){},clear(){}},say(){},toast(){},loaded:()=>false,groundAt:()=>0,keys:new Set(),canOpen:()=>true,isPlaying:()=>playing,
  sideMissions:{closeView(){viewClose++},render:()=>'<h3>Side fixture</h3>',act:(name,arg)=>{if(!name?.startsWith('side-'))return false;calls.push([name,arg]);return true;}},
  personalProgression:{render:()=>'<h3>Garage fixture</h3>',renderWardrobe:()=>'<h3>Wardrobe fixture</h3>',act:(name,arg)=>calls.push([name,arg])},
  explorer:{journal:()=>'<h3>Explorer fixture</h3>',action:(name,arg)=>{if(!name?.startsWith('explorer-'))return false;calls.push([name,arg]);return true;}}
});
const click=(action,arg='',tab)=>optional.phone.emit('click',{target:{closest:()=>({dataset:{action,arg,tab}})}});
assert(optional.open());for(const k of ['My Garage','Wardrobe','Side Missions','Social','Journal'])assert.match(content.innerHTML,new RegExp(k));
click(null,'','side-missions');assert.match(content.innerHTML,/Side fixture/);click('side-detail','SM01');
click(null,'','personal');assert.match(content.innerHTML,/Garage fixture/);click('personal-paint','forest');
click(null,'','journal');assert.match(content.innerHTML,/Explorer fixture/);click('explorer-hint','postcard');
assert.deepEqual(calls,[['side-detail','SM01'],['personal-paint','forest'],['explorer-hint','postcard']]);
assert(viewClose>=3);optional.close();assert(!optional.phoneOpen);
assert.equal(memory.get(STORY_KEY),normalSave,'optional tabs never overwrite legacy story progress');
console.log('Combined phone app routing and modal cleanup preserve all optional systems and legacy saves.');
