// Lifecycle test with fake DOM/event/frame adapters. This is not a real browser visual test.
import assert from 'node:assert/strict';
import {openOutdoorActivity} from '../outdoor_activity.mjs';
class Target{
 constructor(){this.listeners=new Map();}
 addEventListener(n,f){const s=this.listeners.get(n)||new Set();s.add(f);this.listeners.set(n,s);}
 removeEventListener(n,f){this.listeners.get(n)?.delete(f);}
 send(n,e={}){for(const f of [...(this.listeners.get(n)||[])])f({preventDefault(){},stopImmediatePropagation(){},...e});}
}
let lastFrame,frames=0,time=0;
const w=new Target();
w.navigator={getGamepads:()=>[]};w.requestAnimationFrame=f=>{lastFrame=f;return ++frames;};w.cancelAnimationFrame=()=>{lastFrame=null;};
const d=new Target();d.defaultView=w;d.hidden=false;
class Node extends Target{
 constructor(tag='DIV'){super();this.tagName=tag;this.ownerDocument=d;this.dataset={};this.isConnected=true;this.value='sedan';this.textContent='';}
 focus(){d.activeElement=this;}
 setAttribute(){}
 getContext(){return null;}
 setPointerCapture(){}
 remove(){this.isConnected=false;d.host.nodes=d.host.nodes.filter(x=>x!==this);}
}
const selectors=['h2','.venue','.detail','canvas','.roc-outdoor-stats','.start','.retry','.claim','.blade','select','.carChoice','.controls','.cancel'];
class Modal extends Node{
 constructor(){super();this.nodes=Object.fromEntries(selectors.map(n=>[n,new Node(n==='select'?'SELECT':n.startsWith('.')?'BUTTON':'DIV')]));this.buttons=['left','forward','backward','right','handbrake'].map(control=>Object.assign(new Node('BUTTON'),{dataset:{control}}));}
 querySelector(s){return this.nodes[s];}
 querySelectorAll(){return this.buttons;}
}
d.createElement=()=>new Modal();d.host={ownerDocument:d,nodes:[],append(x){this.nodes.push(x);}};
const outside=new Node('BUTTON');outside.focus();
const events=[];
const open=id=>openOutdoorActivity(id,{host:d.host,onFinish:r=>events.push(r),onCancel:()=>events.push('cancel')});
const advance=(n)=>{for(let i=0;i<n;i++){if(lastFrame)lastFrame(time+=1000/60);}};
assert.equal(open('SM07'),null);
const race=open('SM14'),modal=d.host.nodes[0],$=s=>modal.querySelector(s);
assert.equal(modal.className,'roc-outdoor');assert.match($('.venue').textContent,/Fictional Henrietta/);
$('.start').onclick();advance(2);
d.send('keydown',{key:'w',target:modal});advance(90);d.send('keyup',{key:'w',target:modal});
assert.match($('.roc-outdoor-stats').textContent,/[1-9]\d* MPH/,'keyboard moves the virtual vehicle');
w.send('blur');const text=$('.roc-outdoor-stats').textContent;advance(180);assert.equal($('.roc-outdoor-stats').textContent,text,'blur pauses simulation/clock');
w.send('focus');advance(6);
d.send('keydown',{key:'Escape',target:modal});assert.equal(d.host.nodes.length,0);assert.deepEqual(events,['cancel']);assert.equal(d.activeElement,outside);
race.close();assert.deepEqual(events,['cancel'],'close is idempotent and silent');
const plow=open('SM12'),m=d.host.nodes[0];
m.querySelector('.start').onclick();d.send('keydown',{key:'p',target:m});assert.equal(m.querySelector('.blade').textContent,'Blade: up');
d.send('keydown',{key:'p',target:m});assert.equal(m.querySelector('.blade').textContent,'Blade: down');
const gas=m.buttons.find(x=>x.dataset.control==='forward');gas.send('pointerdown',{pointerId:1});advance(120);gas.send('pointercancel',{pointerId:1});
assert.equal(gas.dataset.held,undefined);assert.match(m.querySelector('.roc-outdoor-stats').textContent,/[1-9]\d* MPH/,'pointer-held gas controls the practice vehicle');
plow.close();assert.deepEqual(events,['cancel'],'programmatic close silent');
assert.equal(d.host.nodes.length,0);assert.equal(d.activeElement,outside);assert.equal(lastFrame,null);
assert.equal(d.listeners.get('keydown').size,0);assert.equal(w.listeners.get('blur').size,0);
console.log('Optional practice modal lifecycle: keyboard, pointer hold/cancel, blade, blur pause, Escape one-shot, silent close, focus restore, frame/listener disposal passed in fake DOM. Real visual QA separate.');
// Replay a complete independently calculated analog-controller trace through
// the actual modal controls, then verify the persistent-reward boundary callback.
const {OutdoorChallenge}=await import('../outdoor_challenge_core.mjs');
const {chassisSpeed}=await import('../driving_core.mjs');
const trace = new OutdoorChallenge('SM14');
const pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:18},()=>({value:0}))};
w.navigator.getGamepads=()=>[pad];
const complete=open('SM14'),raceModal=d.host.nodes[0];raceModal.querySelector('.start').onclick();advance(1);
for(let i=0;i<60*180&&!trace.finished;i++){
 const t=trace.stage<trace.arena.gates.length?trace.arena.gates[trace.stage]:trace.arena.park;
 const dx=t.x-trace.car.x,dy=t.y-trace.car.y,distance=Math.hypot(dx,dy),diff=Math.atan2(Math.sin(Math.atan2(dy,dx)-trace.car.heading),Math.cos(Math.atan2(dy,dx)-trace.car.heading));
 const target=trace.stage===trace.arena.gates.length?Math.min(4,distance*.8):6,sp=chassisSpeed(trace.car);
 const input={steer:Math.max(-1,Math.min(1,2.5*diff)),throttle:sp<target-.12?.35:0,handbrake:sp>target+.2};
 if(trace.stage===trace.arena.gates.length&&distance<.9){input.steer=0;input.throttle=0;input.handbrake=true;}
 if(Math.abs(input.steer)<=.13)input.steer=0;pad.axes[0]=-input.steer;pad.buttons[7].value=input.throttle;pad.buttons[0].value=input.handbrake?1:0;
 trace.tick(1/60,input);advance(1);
}
assert.ok(trace.finished?.success,'analog controller trace succeeded independently');
assert.equal(raceModal.querySelector('.claim').hidden,false);
assert.deepEqual(events,['cancel'],'completing board alone must not award until explicit confirmation');
raceModal.querySelector('.claim').onclick();raceModal.querySelector('.claim').onclick();complete.close();
assert.equal(events.length,2,'success callback is delivered once');assert.equal(events[1].success,true);assert.ok(events[1].score>0);
assert.equal(d.host.nodes.length,0);assert.equal(d.activeElement,outside);
console.log('Modal analog controller trace completed and explicit claim emitted exactly once.');
