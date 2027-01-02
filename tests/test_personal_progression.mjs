import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import {Wallet,WALLET,readWallet,PALETTES,canPaintKind,serviceReason,repairQuote,renderPersonalGarage} from '../personal_progression.mjs';
const fixture=(value)=>{const m=new Map();if(value!==undefined)m.set(WALLET,JSON.stringify(value));return {m,store:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}};
test('legacy wallet cash stays intact and transaction receipt IDs persist across old cash operations',()=>{
  const {m,store}=fixture({cash:125}),w=new Wallet(store);
  assert.equal(w.cash,125);
  assert.deepEqual(w.claimReward('side:SM01',50),{ok:true,already:false,cash:175});
  w.adjust(-20);w.adjust(10);
  assert.equal(new Wallet(store).cash,165);
  const reloaded=new Wallet(store);
  assert.deepEqual(reloaded.claimReward('side:SM01',50),{ok:true,already:true,cash:165});
  assert.equal(w.claimReward('side:SM02',25).cash,190);
  assert.deepEqual(readWallet(m.get(WALLET)).rewards,['side:SM01','side:SM02']);
});
test('sequential wallet instances retain latest receipts, spend and unlock exactly once',()=>{
  const {store}=fixture({cash:100}),a=new Wallet(store),b=new Wallet(store);
  assert.equal(a.claimReward('side:SM01',20).cash,120);
  assert.deepEqual(b.claimReward('side:SM01',20),{ok:true,already:true,cash:120});
  assert.equal(b.unlockPersonal('paint:forest',0).cash,120);
  assert.deepEqual(a.unlockPersonal('paint:forest',40),{ok:true,already:true,cash:120});
  assert.equal(a.unlockPersonal('paint:slate',28).cash,92);
  assert.equal(a.unlockPersonal('paint:slate',28).cash,92);
  assert.equal(a.unlockPersonal('paint:blue',200).reason,'cash');
  assert.equal(a.cash,92);
  assert.equal(a.spend(33),true);
  assert.equal(a.refund(33),true);
  assert.deepEqual(new Wallet(store).state.personal,['paint:forest','paint:slate']);
});
test('invalid inputs and failed persistent updates cannot grant rewards or purchases',()=>{
  const w=new Wallet({getItem:()=>JSON.stringify({cash:60}),setItem(){throw Error('quota')}});
  for(const [id,n] of [['side:SM01',20],['bad id',20],['negative',-2],['zero',0],['poison',NaN]]) {
    assert.equal(w.claimReward(id,n).ok,false);
  }
  assert.equal(w.unlockPersonal('paint:forest',0).ok,false);
  assert.equal(w.hasPersonal('paint:forest'),false);
  assert.equal(w.spend(1),false);
  assert.equal(w.cash,60);
  assert.equal(readWallet('garbage').cash,60);
  assert.equal(readWallet('{"cash":0}').cash,0);
});
test('garage quotes, gates and view correctly handle no vehicle, damaged car and unlocks',()=>{
  const c={enabled:true,blocked:false,placed:true,driving:false,busy:false,speed:0,loaded:true,distance:2,heightDelta:0,cash:50,name:'<van>',kind:'hatch',color:0,health:50,hasPersonal:id=>id==='paint:forest'};
  assert.equal(serviceReason(c),'');
  for(const patch of [{enabled:false},{blocked:true},{placed:false},{driving:true},{busy:true},{speed:1},{loaded:false},{distance:6},{heightDelta:2}])assert(serviceReason({...c,...patch}));
  assert.deepEqual(repairQuote(50,'patch'),{price:29,health:70});
  assert.deepEqual(repairQuote(95,'patch'),{price:12,health:100});
  assert.equal(repairQuote(100),null);
  assert.equal(repairQuote(NaN),null);
  assert(canPaintKind('hatch'));assert(!canPaintKind('police'));
  const html=renderPersonalGarage(c);
  assert.match(html,/\$50/);assert.match(html,/&lt;van&gt;/);assert.match(html,/Forest|Highland Green/);
  assert.match(html,/Unlocked for future compatible rides/);
  assert.doesNotMatch(html,/<van>/);
  assert.match(renderPersonalGarage({...c,kind:'police'}),/existing livery/);
  assert.match(renderPersonalGarage({...c,driving:true}),/Park safely/);
});
test('actual open-world hooks charge once, repaint shared shell by replacement, repair and rollback failed save',()=>{
  const source=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8'),from=source.indexOf('  function personalContext()'),to=source.indexOf('  const storyLayer=createStory(',from);
  assert(from>=0&&to>from);
  const {store}=fixture({cash:150}),w=new Wallet(store),messages=[];
  const shared={userData:{kitPaint:c=>({userData:shared.userData,color:c})},color:123},mesh={isMesh:true,material:shared};
  const inner={isMesh:true,userData:{doorInnerPaint:true},material:{color:{copy(c){this.applied=c.value}}}};
  class Color {constructor(value){this.value=value}multiplyScalar(n){this.value*=n;return this}}
  let saveOk=true,calls=0;
  const o={restoreWardrobe:()=>false,api:{saveNow:()=>{calls++;return saveOk}},sideLayer:{core:{mission:null}},job:null,storyLayer:{enabled:false,working:false,story:{state:{}}},police:{wanted:{stars:0},get cash(){return w.cash},hasPersonal:id=>w.hasPersonal(id),unlockPersonal:(id,p)=>w.unlockPersonal(id,p),spendPersonal:p=>w.spend(p),refundPersonal:p=>w.refund(p)},
    car:{placed:true,x:10,y:10,z:2,health:40,kind:'hatch'},
    carColor:123,carMesh:{userData:{name:'Test hatch'}},wreckSaid:true,me:{x:11,y:12,z:2,swimming:false},driving:false,coast:null,boarding:null,entering:null,loaded:()=>true,chassisSpeed:()=>0,
    PALETTES,canPaintKind,serviceReason,repairQuote,renderPersonalGarage,
    carBody:{traverse:f=>[mesh,inner].forEach(f)},THREE:{Color},toast:t=>messages.push(t),uiSound(){}};
  const ctx=vm.createContext(o);
  vm.runInContext(source.slice(from,to),ctx);
  const act=(name,arg)=>vm.runInContext('personalProgression.act('+JSON.stringify(name)+','+JSON.stringify(arg)+')',ctx);
  assert.equal(act('personal-paint','forest'),true);assert.equal(w.cash,110);assert.equal(mesh.material.color,PALETTES[2].color);
  assert.equal(shared.color,123,'never mutate shared paint on other cars');
  assert.equal(o.carColor,PALETTES[2].color);
  assert.equal(act('personal-paint','forest'),false);assert.equal(w.cash,110);
  assert.equal(act('personal-paint','slate'),true);assert.equal(w.cash,82);
  assert.equal(act('personal-paint','forest'),true);assert.equal(w.cash,82);
  assert.equal(act('personal-repair','patch'),true);assert.equal(o.car.health,60);assert.equal(w.cash,53);
  saveOk=false;
  assert.equal(act('personal-repair','patch'),false);assert.equal(o.car.health,60);assert.equal(w.cash,53);assert.match(messages.at(-1),/refunded/);
  o.driving=true;assert.equal(act('personal-repair','patch'),false);
  o.driving=false;o.coast={t:1};assert.equal(act('personal-repair','patch'),false);o.coast=null;o.sideLayer.core.mission={id:'SM01'};assert.equal(act('personal-repair','patch'),false);o.sideLayer.core.mission=null;o.api.storyPreview=true;
  assert.equal(act('personal-repair','patch'),false);
  assert.equal(calls,5);
});
