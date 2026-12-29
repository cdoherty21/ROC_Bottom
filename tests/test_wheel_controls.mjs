import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {Arsenal,Loadout,WHEEL,wheelPick} from '../gameplay.js';
const source=fs.readFileSync('open_world.js','utf8');
const region=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
assert.match(source,/#ow-wheel,body.game #ow-wheel[^}]+pointer-events:auto/);
const events={},wheelEvents={},docEvents={};
const wheel={hidden:true,children:WHEEL.map(()=>({})),style:{setProperty(){}},setAttribute(){},addEventListener:(event,cb)=>wheelEvents[event]=cb},css={textContent:''};
let now=1000,pad=null;const sounds=[];
const ctx=vm.createContext({uiSound:n=>sounds.push(n),soundCue:n=>sounds.push(n),Arsenal,Loadout,WHEEL,wheelPick,weaponIcon:()=>'<svg/>',weaponPhoto:()=>null,esc:String,wheel,css,el:()=>({hidden:true,setAttribute(){}}),store:{getItem:()=>null,setItem(){}},document:{pointerLockElement:null,addEventListener:(event,cb)=>docEvents[event]=cb},addEventListener:(event,cb)=>{(events[event]??=[]).push(cb)},innerWidth:1280,innerHeight:720,performance:{now:()=>now},rawPad:()=>pad,
  arsenal:new Arsenal(),driving:false,boarding:null,entering:null,storyLayer:{phoneOpen:false},gps:{opened:false,toggle(){this.opened=!this.opened}},shopOpen:null,menu:{hidden:true},me:{ready:true},api:{busy:()=>false,playing:()=>true},keys:new Set(['w']),pistol:{models:new Map()},hero:{rig:{skinned:false}},equipMotion:0,toast(){},car:{},interact:()=>false,shopOpen:null,COMMANDS:[],input:{settings:{bindings:{global:{map:'b4'}}}},punchT:0,punch(){},fire(){},storyPadHeld:false});
vm.runInContext(region("  const SLOWKEY","  // E: the car"),ctx);
function event(type,props={}){
 const e={target:{tagName:'BODY',closest:()=>null},repeat:false,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},stopPropagation(){this.stopped=true},...props};for(const fn of events[type]||[]){fn(e);if(e.stopped)break;}return e;
}
const state=()=>vm.runInContext('({wheelOpen,wheelSel,weapon:arsenal.current,indices:[...loadout.indices]})',ctx);
function key(k){return event('keydown',{key:k})}
function up(k){return event('keyup',{key:k})}
function click(dataset){wheelEvents.click({target:{closest:()=>({dataset})},preventDefault(){},stopPropagation(){}})}
key('Tab');assert.deepEqual(sounds,['ui-open'],'one open cue per accepted wheel opening');assert.equal(state().wheelOpen,true);assert.equal(ctx.keys.size,0);assert.ok(!wheel.hidden);
now+=80;up('Tab');assert.deepEqual(sounds,['ui-open'],'tap release keeps wheel open without an extra cue');assert.equal(state().wheelOpen,true,'tap keeps wheel open');assert.match(wheel.innerHTML,/data-slot="0"/);assert.match(wheel.innerHTML,/Enter equip/);
key('1');assert.equal(state().wheelSel,0);assert.equal(ctx.arsenal.current,'unarmed');key('ArrowRight');key('Enter');assert.equal(ctx.arsenal.current,WHEEL[0].weapons[1].id);assert.equal(state().wheelOpen,false);assert.deepEqual(sounds,['ui-open','ui-select','ui-select','ui-close'],'select/cycle/confirm emit only their transition cues');
key('Tab');now+=350;event('mousemove',{clientX:640,clientY:50});up('Tab');assert.equal(state().wheelOpen,false);
key('Tab');now+=50;up('Tab');click({slot:'4'});assert.equal(ctx.arsenal.current,'unarmed');
key('Tab');now+=50;up('Tab');click({slot:'2'});assert.equal(ctx.arsenal.current,WHEEL[2].weapons[0].id);
key('Tab');now+=70;up('Tab');key('8');const before=state().indices[7];key('ArrowRight');key('Escape');assert.equal(state().indices[7],before,'cancel restores tentative item cycles');assert.equal(ctx.arsenal.current,WHEEL[2].weapons[0].id,'cancel never equips');
key('Tab');now+=50;up('Tab');assert.ok(key('m').stopped);assert.ok(key('w').stopped);assert.ok(key('p').stopped);assert.ok(key('k').stopped);key('Tab');assert.equal(state().wheelOpen,false);
key('Tab');now+=50;up('Tab');click({wheel:'next'});click({wheel:'equip'});assert.equal(ctx.arsenal.current,WHEEL[2].weapons[1].id);
ctx.document.pointerLockElement={};key('Tab');now+=25;up('Tab');event('mousemove',{movementX:90,movementY:0});assert.equal(state().wheelSel,2);assert.ok(event('mousedown',{button:0}).stopped);assert.equal(state().wheelOpen,false);
key('Tab');now+=50;up('Tab');event('mousedown',{button:2});assert.equal(state().wheelOpen,false);
ctx.storyLayer.phoneOpen=true;key('Tab');assert.equal(state().wheelOpen,false);ctx.storyLayer.phoneOpen=false;
ctx.gps.opened=true;key('Tab');assert.equal(state().wheelOpen,false);ctx.gps.opened=false;
ctx.driving=true;key('Tab');assert.equal(state().wheelOpen,false);ctx.driving=false;
// Execute the exact controller-selection input logic, disconnect before release.
const padLogic=region('      const lb = !!gp?.buttons[4]?.pressed;', '      punchT = Math.max');
function gpTick(g){pad=g;ctx.gp=g;vm.runInContext('(function(){'+padLogic+'})()',ctx)}
function makePad(){return {axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}}
let g=makePad();g.buttons[4].pressed=true;gpTick(g);now+=240;gpTick(g);assert.equal(state().wheelOpen,true);g.axes[2]=0;g.axes[3]=-1;gpTick(g);const old=ctx.arsenal.current;gpTick(null);assert.equal(ctx.arsenal.current,old);assert.equal(state().wheelOpen,false);
g=makePad();g.buttons[4].pressed=true;gpTick(g);now+=240;gpTick(g);g.axes[2]=0;g.axes[3]=-1;gpTick(g);g.buttons[0].pressed=true;gpTick(g);assert.equal(ctx.arsenal.current,WHEEL[0].weapons[state().indices[0]].id);assert.equal(state().wheelOpen,false);gpTick(g);assert.equal(state().wheelOpen,false,'held shoulder does not reopen after confirm');
g.buttons[4].pressed=false;g.buttons[0].pressed=false;gpTick(g);
console.log('Equipment wheel: tap/hold Tab, numeric slots, scroll/cycle, clickable slots, confirm/cancel, locked pointer, modal isolation, gamepad confirm/disconnect passed.');
