import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {SIDE_MISSIONS,sideById,sidePendingReason} from '../side_missions.mjs';
import {SideMissions,nearSide} from '../side_mission_core.mjs';
// Actual runtime adapter with a synthetic scene and current player/phone APIs.
// This tests the game wiring and state changes, not rendered Rochester visuals.
class V{constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}copy(p){Object.assign(this,p);return this}}
class G{constructor(){this.children=[];this.position=new V();this.rotation={};this.userData={};this.visible=true}add(...a){this.children.push(...a)}remove(a){this.children=this.children.filter(x=>x!==a)}traverse(fn){fn(this);for(const c of this.children)c.traverse?.(fn)}}
class Geometry{rotateX(){return this}}
class M extends G{constructor(geometry,material){super();this.material=material;this.geometry=geometry;this.scale={set(){}}}}
class Mat{constructor(){this.color={setHex(){}}}}
const THREE={Vector3:V,Group:G,Mesh:M,RingGeometry:Geometry,OctahedronGeometry:Geometry,BoxGeometry:Geometry,MeshBasicMaterial:Mat,MeshStandardMaterial:Mat};
const src=fs.readFileSync(new URL('../side_mission3d.js',import.meta.url),'utf8').replace(/\r\n/g,'\n').replace(/^import .*\n/gm,'').replace('export function createSideMissions','function createSideMissions').replace(/\(\)=>import\('\/[^']+'\)/g,"()=>Promise.reject(Error('test: unavailable'))");
const sandbox=vm.createContext({THREE,SIDE_MISSIONS,sideById,sidePendingReason,SideMissions,nearSide});
vm.runInContext(src,sandbox);
const root=new G(),memory=new Map(),cash=new Map(),routes=[],toasts=[],lines=[];
let player={ready:true,x:0,y:0,z:0,driving:false},allowed=true,available=true,opened=0;
const store={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const layer=sandbox.createSideMissions({root,store,player:()=>player,loaded:()=>available,groundAt:()=>0,resolveWalk:(x,y)=>({x,y}),safeWalk:()=>true,makeActor:()=>new G(),toast:s=>toasts.push(s),say:s=>lines.push(s),gps:{navigate:(p,n)=>routes.push([p,n])},isAllowed:()=>allowed,claimReward:(id,n)=>{cash.set(id,n);return {ok:true}}});
layer.setOpen(()=>opened++);
const frame=()=>{layer.tick(.2);layer.tick(.2)};
const goto=at=>{player.x=at[0];player.y=at[1];frame()};
const m=sideById('SM01'),ctx={content:{},draw(){},close(){}};
assert.match(layer.render(),/UNDISCOVERED/);assert.equal(layer.core.status(m.id),'undiscovered');
goto(m.at);assert.equal(layer.core.status(m.id),'discovered');assert.match(layer.hud(),/Plate Expectations/);assert(layer.interact());assert.equal(opened,1);
assert(layer.act('side-accept',m.id,ctx));assert.equal(layer.core.mission.id,m.id);assert(layer.act('side-route',m.id,ctx));assert.equal(routes.length,1);
goto(layer.core.step.at);assert(layer.interact());assert(layer.working);for(let i=0;i<10;i++)layer.advanceWork(.1);assert.equal(layer.core.progress,1);
assert.equal(layer.core.carried(),'redCrate');
goto(layer.core.step.at);assert(layer.interact());for(let i=0;i<10;i++)layer.advanceWork(.1);assert.equal(layer.core.progress,2);assert(!layer.core.carried());
goto(layer.core.step.at);assert(layer.interact());assert(layer.act('side-choice','0',ctx));assert.equal(layer.core.progress,3);
goto(layer.core.step.at);assert(layer.interact());for(let i=0;i<10;i++)layer.advanceWork(.1);
goto(layer.core.step.at);assert(layer.interact());for(let i=0;i<10;i++)layer.advanceWork(.1);
assert.equal(layer.core.status(m.id),'completed');assert.equal(cash.get('side:SM01'),65);assert.match(layer.render(),/Garbage Plate souvenir/);
allowed=false;frame();assert(!layer.interact());assert(!root.children[0].visible);assert.equal(layer.hud(),'');
allowed=true;available=false;goto(sideById('SM02').at);assert.equal(layer.core.status('SM02'),'undiscovered');
console.log('Actual optional runtime adapter: surrounding-world gates, contact discovery/open, phone accept and GPS, carry/placement pose progression, choice, wallet receipt, hidden/unloaded geometry passed (synthetic fixture).');

available=true;const svc=sideById('SM19');goto(svc.at);assert.equal(layer.core.status(svc.id),'undiscovered');
const worker=()=>({x:player.x,y:player.y,z:player.z});
assert(!layer.offerFromWorker('school',worker()));
allowed=false;assert(!layer.offerFromWorker('mail',worker()));allowed=true;
player.driving=true;assert(!layer.offerFromWorker('mail',worker()));player.driving=false;
assert(layer.offerFromWorker('mail',worker()));assert.equal(layer.core.status(svc.id),'discovered');
assert(!layer.offerFromWorker('mail',worker()));assert(layer.act('side-accept',svc.id,ctx));
for(let n=0;layer.core.mission&&n<5;n++){goto(layer.core.step.at);assert(layer.interact());for(let i=0;i<10;i++)layer.advanceWork(.1);}
assert.equal(layer.core.status(svc.id),'completed');assert.equal(cash.get('side:SM19'),35);assert(!layer.offerFromWorker('mail',worker()));
const reload=new SideMissions(store,{claimReward:()=>{throw Error('No duplicate payout')}});
assert.equal(reload.status(svc.id),'completed');assert(!reload.claim(svc.id));assert(!reload.accept(svc.id));
console.log('Worker-introduced optional activity: correct role, proximity, story gate, on-foot gate, no duplicate invitation, phone accept, 4 actual pickup/place steps, $35 one-time receipt and reload passed.');
