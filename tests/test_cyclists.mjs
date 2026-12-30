import assert from 'node:assert/strict';
import {bikeRoutes,bikeAt,bikeDemand,BikeTraffic} from '../cyclist_core.mjs';
import {makeBike,poseBike} from '../cyclist3d.js';
const f=(id,highway,pts,t={})=>({kind:'road',id,points:pts,tags:{highway,...t}});
const roads=[
 f('path','cycleway',[[-80,0],[80,0]],{width:'3'}),
 f('lane','secondary',[[-80,30],[80,30]],{width:'10','cycleway:right':'lane'}),
 f('neg','footway',[[-80,10],[80,10]]),f('high','motorway',[[-80,50],[80,50]],{cycleway:'lane'}),
 f('private','cycleway',[[-80,20],[80,20]],{access:'private'}),
 f('bridge','cycleway',[[-80,60],[80,60]],{bridge:'yes'}),
 f('allowed','path',[[-80,-10],[80,-10]],{bicycle:'designated'}),
 f('one','residential',[[-80,80],[80,80]],{oneway:'yes',cycleway:'lane',width:'9'})
];
const routes=bikeRoutes(roads);
assert.deepEqual(routes.map(r=>r.id).sort(),['allowed:f','allowed:r','lane:right','one:right','path:f','path:r']);
assert.equal(bikeAt(routes.find(r=>r.id==='lane:right'),80).y,26);
assert.equal(bikeDemand(2,3,false,false,50),0);
assert.equal(bikeDemand(2,8,false,false,50),2);
assert.ok(bikeDemand(4,21,false,false,50)<bikeDemand(4,16,false,false,50));
assert.equal(bikeDemand(2,12,false,true,50),0);
const t=new BikeTraffic({seed:18});t.setRoutes(routes.filter(r=>r.id.startsWith('path')));
const ctx={player:{x:0,y:5},viewer:{x:1,y:0},cap:2,hour:8,rain:false,hidden:(x,y)=>Math.abs(x)>12,allowed:(x,y,kind)=>kind==='path'&&Math.abs(y)<1.4,clear:(x,y)=>Math.abs(x-9)>1.3};
let moved=0,steps=0,stop=0,minGap=Infinity;
for(let i=0;i<1200;i++){
 const before=new Map(t.actors.map(b=>[b.id,{x:b.x,y:b.y}]));
 t.update(.1,ctx);
 assert.ok(t.actors.length<=2);
 for(const b of t.actors){
   assert.ok(Math.abs(b.y)<1.4&&Math.abs(b.x-9)>1.3,'no path departure or blocked movement');
   const old=before.get(b.id);if(old){const d=Math.hypot(b.x-old.x,b.y-old.y);assert.ok(d<.5,'no teleport');moved+=d;steps++;if(b.speed<.1)stop++;}
   else assert.ok(ctx.hidden(b.x,b.y),'spawn out of view');
   for(const c of t.actors)if(c!==b)minGap=Math.min(minGap,Math.hypot(b.x-c.x,b.y-c.y));
 }
}
assert.ok(moved>40&&steps>100&&stop>0,'moving and yielding');
assert.ok(minGap>=1.49);
const model=makeBike(1);
const b=t.actors[0]||{travel:10,speed:2};
poseBike(model,b);let triangles=0,meshes=0;model.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;meshes++;}});
assert.ok(triangles<7500&&meshes<25);
assert.equal(model.userData.wheels.length,2);
console.log({roads:routes.map(r=>r.id),moved,steps,stop,minGap,triangles,meshes});

// Keep a short tagged connector for route continuity, but never spawn on it.
const links=bikeRoutes([f('long','cycleway',[[0,0],[30,0]]),f('short','cycleway',[[30,0],[35,0]]),f('next','cycleway',[[35,0],[65,0]])]);
assert.ok(links.some(r=>r.id==='short:f'));
const c=new BikeTraffic({seed:2});c.setRoutes(links);
c.actors=[{...bikeAt(links[0],29),r:links[0],s:29,id:'probe',speed:1,cruise:3,travel:0,wait:0}];
const e={player:{x:1,y:6},viewer:{x:1,y:0},cap:0,hour:12,hidden:()=>false,allowed:(x,y)=>Math.abs(y)<.1,clear:()=>true};
let through=false;
for(let i=0;i<250;i++){c.update(.1,e);if(c.actors[0].r.id==='next:f')through=true;}
assert.ok(through,'continuous connection through a short mapped segment');

// Same tagged lane may taper continuously into a narrower continuation;
// unsupported road endpoints stop short of the junction instead of blocking it.
const taper=bikeRoutes([f('wide-lane','secondary',[[0,0],[30,0]],{name:'Main',width:'10','cycleway:right':'lane'}),f('narrow-lane','secondary',[[30,0],[60,0]],{name:'Main',width:'6.6','cycleway:right':'lane'})]);
const bt=new BikeTraffic({seed:3});bt.setRoutes(taper);const wide=taper.find(r=>r.id==='wide-lane:right');assert.ok(wide.links.some(o=>o.r.id==='narrow-lane:right'));
bt.actors=[{...bikeAt(wide,22),r:wide,s:22,id:'bike1',speed:2,cruise:3,travel:0,wait:0}];
const tc={...e,hour:12,allowed:(x,y)=>y>-5&&y<0,clear:()=>true};
for(let i=0;i<240;i++)bt.update(.1,tc);
assert.equal(bt.actors[0].r.id,'narrow-lane:right');
assert.ok(bt.actors[0].r.len-bt.actors[0].s>=3.75);
