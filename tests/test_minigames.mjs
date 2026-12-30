import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedSideActivities, createSideActivity, advanceSideActivity, performSideAction, viewSideActivity } from '../minigames.mjs';
import { supportedSideActivities as uiSupported, openSideActivity } from '../minigame_ui.mjs';

const start=(id,seed=31)=>performSideAction(createSideActivity(id,seed),'start');
function until(s, ms) {
  while(!s.result&&s.elapsed<ms)advanceSideActivity(s,Math.min(100,ms-s.elapsed));
  return s;
}
test('registered activities stay separate from world/main story and reject unsupported ids',()=>{
  assert.deepEqual([...supportedSideActivities],['SM06','SM08','SM10','SM11','SM13']);
  assert.equal(uiSupported,supportedSideActivities);
  assert.throws(()=>createSideActivity('SM07'),RangeError);
  const s=createSideActivity('SM06');advanceSideActivity(s,20000);
  assert.equal(s.elapsed,0);performSideAction(s,'hook');assert.equal(s.phase,'ready');
  performSideAction(s,'start');advanceSideActivity(s,999999);
  assert.equal(s.elapsed,120,'bounded catch-up must not skip whole challenge');
});
test('fishing requires hook timing, controlled reeling and earns a single result',()=>{
  const s=start('SM06');
  until(s,s.biteAt);
  assert.equal(s.phase,'bite');performSideAction(s,'hook');
  assert.equal(s.phase,'fight');
  for(let i=0;i<500&&!s.result;i++){
    if(s.tension<.30&&!s.reel||s.tension>.77&&s.reel)performSideAction(s,'reel');
    advanceSideActivity(s,100);
  }
  assert.equal(s.result?.success,true);assert.equal(s.result.score,100);
  assert.match(s.result.details,/catch-and-release/);
  const before=s.result;advanceSideActivity(s,120);performSideAction(s,'reel');
  assert.equal(s.result,before);
});
test('fishing missed hook and uncontrolled tension fail without completing objective',()=>{
  const missed=start('SM06');until(missed,missed.biteAt+missed.hookWindow+1);
  assert.equal(missed.result.success,false);
  const slack=start('SM06');until(slack,slack.biteAt);performSideAction(slack,'hook');
  until(slack,slack.elapsed+6000);assert.equal(slack.result.success,false);assert.match(slack.result.details,/slack/);
  const snap=start('SM06');until(snap,snap.biteAt);performSideAction(snap,'hook');
  performSideAction(snap,'reel');until(snap,snap.elapsed+7000);
  assert.equal(snap.result.success,false);assert.match(snap.result.details,/snapped/);
});
test('visual rhythm accepts measured beats and misses; spam is not free score',()=>{
  const perfect=start('SM08');
  for(const b of perfect.beats){until(perfect,b.at);performSideAction(perfect,'tap');}
  assert.equal(perfect.result.success,true);assert.equal(perfect.result.score,12);
  const miss=start('SM08');until(miss,miss.beats.at(-1).at+221);
  assert.equal(miss.result.success,false);assert.equal(miss.result.score,0);
  const spam=start('SM08');until(spam,spam.beats[0].at-500);performSideAction(spam,'tap');
  assert.equal(spam.index,1);assert.equal(spam.score,0);performSideAction(spam,'tap');
  assert.equal(spam.index,1,'between-beat click ignored');
});
test('batting and target practice require correct direction and timing',()=>{
  const s=start('SM10');
  assert.deepEqual(s.attempts.map(a=>a.kind),['bat','bat','bat','target','target','target']);
  for(const a of s.attempts){until(s,a.at);assert.equal(viewSideActivity(s).lane,a.lane);performSideAction(s,a.lane);}
  assert.equal(s.result.success,true);assert.equal(s.result.score,18);
  const wrong=start('SM10');
  for(const a of wrong.attempts){until(wrong,a.at);performSideAction(wrong,a.lane==='left'?'right':'left');}
  assert.equal(wrong.result.success,false);assert.equal(wrong.result.score,0);
  const timed=start('SM10');until(timed,timed.attempts.at(-1).at+351);
  assert.equal(timed.result.success,false);
});
function solve(board) {
  for(let mask=0;mask<512;mask++){
    const b=[...board],moves=[];
    for(let i=0;i<9;i++)if(mask&(1<<i)){
      moves.push(i);
      for(let j=0;j<9;j++)if(Math.abs(Math.floor(i/3)-Math.floor(j/3))+Math.abs(i%3-j%3)<=1)b[j]=!b[j];
    }
    if(b.every(Boolean))return moves;
  }
}
test('arcade circuits are nontrivial, seeded, solvable and immutable after result',()=>{
  for(let seed=1;seed<100;seed++){
    const s=start('SM11',seed),again=start('SM11',seed);
    assert.deepEqual(s.board,again.board);assert.equal(s.board.every(Boolean),false);
    const moves=solve(s.board);
    assert.ok(moves.length>0&&moves.length<=9);
    for(const i of moves)performSideAction(s,'tile:'+i);
    assert.equal(s.result.success,true);assert.equal(s.board.every(Boolean),true);
    assert.equal(s.result.score,16-moves.length);assert.ok(s.result.score>0);
    const snapshot=[...s.board];performSideAction(s,'tile:0');assert.deepEqual(s.board,snapshot);
  }
});
test('arcade rejects invalid tiles and a move-limit loss costs no score',()=>{
  const s=start('SM11',31);performSideAction(s,'tile:99');assert.equal(s.moves,0);
  // Back-and-forth toggles cannot solve this four-toggle scramble.
  for(let i=0;i<15;i++)performSideAction(s,'tile:0');
  assert.equal(s.result.success,false);assert.equal(s.result.score,0);
});

test('parts counter requires the matching silhouette in three distinct model-category orders and an explicit token exchange',()=>{
  for(let seed=1;seed<80;seed++){
    const s=start('SM13',seed),same=start('SM13',seed);
    assert.deepEqual(s.orders,same.orders);
    assert.equal(new Set(s.orders.map(x=>x.answer)).size,3);
    performSideAction(s,'exchange');assert.equal(s.tokens,0);assert.equal(s.result,null);
    advanceSideActivity(s,800000);assert.equal(s.elapsed,0);
    const models=new Set();
    for(let r=0;r<3;r++){
      const v=viewSideActivity(s);
      models.add(v.reference.model);
      assert.equal(v.options.length,3);assert.equal(new Set(v.options.map(x=>x.path)).size,3);
      assert(v.options.every(x=>x.part===v.reference.part),'same panel category');
      const i=v.options.findIndex(x=>x.path===v.reference.path);
      assert(i>=0);performSideAction(s,'panel:'+((i+1)%3));
      assert.equal(s.index,r);assert.equal(s.tokens,r);
      performSideAction(s,'panel:99');assert.equal(s.tokens,r);
      performSideAction(s,'panel:'+i);assert.equal(s.tokens,r+1);
      assert.equal(s.result,null,'no reward before exchanging');
    }
    assert.equal(models.size,3);assert.equal(s.phase,'exchange');
    performSideAction(s,'panel:0');assert.equal(s.tokens,3);assert.equal(s.result,null);
    performSideAction(s,'exchange');
    assert.equal(s.result.success,true);assert.equal(s.result.score,3);assert.match(s.result.details,/Three match tokens exchanged/);
    const result=s.result;performSideAction(s,'exchange');assert.equal(s.result,result);
  }
});

// Exercise actual UI event wiring using the same stub-DOM strategy as the
// repository's phone integration test. Browser visuals and a real controller
// still need testing in the combined game build.
test('modal wiring: explicit start, focus navigation, controller bindings, cancel and completion exactly once',()=>{
  const saved=new Map(['document','requestAnimationFrame','cancelAnimationFrame','ROCControls','localStorage'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const frameCallbacks=new Map(),documentListeners=new Map(),controller=new Set();let frameId=0;
  const event=key=>({key,shiftKey:false,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}});
  class El {
    constructor(tag){this.tagName=tag;this.children=[];this.style={};this.dataset={};this.attrs={};this.listeners={};this.hidden=false;this.disabled=false;this.className='';this.textContent='';this.parentNode=null;}
    get isConnected(){return this===doc.body||!!this.parentNode?.isConnected;}
    get firstElementChild(){return this.children[0]||null;}
    append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}
    remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.parentNode=null;}}
    setAttribute(k,v){this.attrs[k]=v;}
    addEventListener(k,fn){this.listeners[k]=fn;}
    querySelectorAll(sel){const out=[];for(const kid of this.children){if(sel===kid.tagName||sel==='*')out.push(kid);out.push(...kid.querySelectorAll(sel));}return out;}
    closest(sel){if(sel==='[hidden]')return this.hidden?this:this.parentNode?.closest(sel)||null;return null;}
    focus(){doc.activeElement=this;}
    contains(el){return el===this||this.children.some(k=>k.contains(el));}
    click(){if(!this.disabled&&!this.hidden)this.listeners.click?.(event());}
  }
  const doc={body:new El('body'),activeElement:null,visibilityState:'visible',createElement:t=>new El(t),
    querySelector(sel){return doc.body.querySelectorAll('*').find(e=>'.'+e.className===sel)||null;},
    addEventListener:(key,fn)=>documentListeners.set(key,fn),removeEventListener:(key,fn)=>{if(documentListeners.get(key)===fn)documentListeners.delete(key);}};
  class InputMock{poll(){}takePressed(group,action){assert.equal(group,'menu');return controller.delete(action);}end(){}}
  const raf=fn=>{frameCallbacks.set(++frameId,fn);return frameId;},caf=id=>frameCallbacks.delete(id);
  for(const [k,v] of Object.entries({document:doc,requestAnimationFrame:raf,cancelAnimationFrame:caf,ROCControls:{Input:InputMock},localStorage:{getItem:()=>null}}))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  const launch=new El('button');doc.body.append(launch);launch.focus();
  let done=[],cancellations=0;
  const modal=()=>doc.querySelector('.roc-activity-shade');
  const button=label=>modal().querySelectorAll('button').find(b=>b.textContent===label);
  const frame=(t,cmd)=>{if(cmd)controller.add(cmd);const pending=[...frameCallbacks];frameCallbacks.clear();for(const [,fn] of pending)fn(t);};
  try{
    assert.equal(modal(),null);
    const handle=openSideActivity('SM11',{seed:31,onFinish:r=>done.push(r),onCancel:()=>cancellations++});
    assert.ok(handle);assert.equal(doc.activeElement,button('Start challenge'));
    assert.equal(openSideActivity('SM08'),null,'duplicate overlay rejected');
    frame(0,'confirm'); // remapped menu confirm goes through the same button
    const tiles=modal().querySelectorAll('button').filter(x=>x.dataset.lit!==undefined);
    assert.equal(doc.activeElement,tiles[0]);
    frame(16,'right');assert.equal(doc.activeElement,tiles[1]);
    modal().listeners.keydown(event('ArrowDown'));assert.equal(doc.activeElement,tiles[4]);
    const tabbables=modal().querySelectorAll('button').filter(b=>!b.disabled&&!b.hidden&&!b.closest('[hidden]'));
    tabbables.at(-1).focus();const tab=event('Tab');modal().listeners.keydown(tab);
    assert.equal(doc.activeElement,tabbables[0]);assert.equal(tab.prevented,true);
    frame(32,'back');assert.equal(modal(),null);assert.equal(cancellations,1);assert.equal(doc.activeElement,launch);assert.equal(frameCallbacks.size,0);
    handle.close();assert.equal(cancellations,1); // already closed
    const second=openSideActivity('SM11',{seed:31,onFinish:r=>done.push(r),onCancel:()=>cancellations++});
    button('Start challenge').click();
    const board=modal().querySelectorAll('button').filter(x=>x.dataset.lit!==undefined);
    const moves=solve(board.map(t=>t.dataset.lit==='true'));assert.ok(moves.length);
    for(const i of moves)board[i].click();
    assert.equal(done.length,0,'no completion before explicit Continue');
    const success=button('Continue');assert.equal(doc.activeElement,success);
    success.click();second.close();assert.equal(done.length,1);assert.equal(done[0].success,true);assert.equal(cancellations,1);
    assert.equal(modal(),null);assert.equal(doc.activeElement,launch);assert.equal(frameCallbacks.size,0);assert.equal(documentListeners.size,0);
  }finally{
    for(const [k,descriptor] of saved){if(descriptor)Object.defineProperty(globalThis,k,descriptor);else delete globalThis[k];}
  }
});
