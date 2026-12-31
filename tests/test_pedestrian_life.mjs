// Continuous pedestrian movement, independent sidewalks on motor-vehicle one-way
// streets, destinations, mapped collision checks and activity recovery.
import assert from 'node:assert/strict';
import {Traffic,roadGraph,along,greenLeft} from '../gameplay.js';
const g=roadGraph([
  {id:'Main',highway:'primary',oneway:true,points:[[-80,0],[0,0],[80,0]]},
  {id:'Cross',highway:'primary',points:[[0,-80],[0,0],[0,80]]},
],{controlPoints:[{x:0,y:0,kind:'signal'}]});
const east=g.edges.find(e=>e.from.x===-80),west=g.edges.find(e=>e.from.x===0&&e.to.x===-80);
assert.equal(west,undefined,'one-way still applies to cars');
const t=new Traffic(g,{maxPeds:1,maxCars:0,seed:14});
const s=east.len-9, p=t.person({id:'ped1',e:east,s,side:9,state:'wait',look:0,...along(east,s,9)});
t.peds.push(p); t.cars=[]; t.maxCars=0;
assert.ok(t.pedOut(east).some(e=>e.to.x===-80),'people can walk both ways on a one-way street');
assert.ok(p.journey.length>=2&&p.destination,'stable trip destination');
const ctx={player:{x:-8,y:-10},obstacles:[],hidden:()=>false,blocked:()=>false,commotion:[]};
// Cross on a legal phase: continuity and bounded actual animation speed.
t.t=Array.from({length:400},(_,i)=>i*.1).find(now=>greenLeft(east,now)>9);
let began=false,ended=false,max=0;
for(let i=0;i<400;i++){
  const x=p.x,y=p.y;t.update(.05,ctx);
  max=Math.max(max,Math.hypot(p.x-x,p.y-y));
  assert.ok(Math.hypot(p.x-x,p.y-y)<.24,'no crossing teleport');
  began ||= !!p.cross;ended ||= began&&!p.cross;
}
assert.ok(began&&ended,'crossed to a connected sidewalk');
assert.ok(max>0,'actually moved');
// A sidewalk offset is accepted only when mapped pavement and clearance agree.
const side=t.pedPoint(east,35,9,{sidewalk:(x,y)=>y<-7.5&&y>-8.2,blocked:(x,y)=>false});
assert.ok(side&&side.y<-7.5&&side.y>-8.2,'offset adjusted to the mapped sidewalk');
assert.equal(t.pedPoint(east,35,9,{sidewalk:()=>false},true),null,'does not spawn on asphalt with no sidewalk');
assert.equal(t.pedPoint(east,35,9,{sidewalk:()=>true,blocked:()=>true},true),null,'obstacle prevents placement');
// Obstruction is never entered. Pace and actual movement are separate for animation.
const q={x:p.x+1,y:p.y};
assert.equal(t.pedMove(p,q,1.3,.1,{blocked:()=>true}),false);
assert.equal(t.pedMove(p,q,1.3,.1,{}),false,'partial step does not complete the target');
assert.ok(p.motion>0&&p.motion<=1.30001);
const before=[p.x,p.y];p.state='walk';p.cross=null;p.act='phone';p.actT=.1;
t.update(.1,ctx);assert.deepEqual([p.x,p.y],before,'no snap when phone activity ends');
console.log('pedestrian life: connected journeys, one-way sidewalks, safe offsets, continuous crossing, actual motion, activity recovery');
// Neighborhood crowd coverage scales with real graph density, not arbitrary
// districts. A quiet road is lower than a connected downtown/transit network.
const single=roadGraph([{id:'single',highway:'residential',points:[[-250,0],[250,0]]}]);
const sparse=new Traffic(single,{maxCars:0,maxPeds:12}), downtown=new Traffic(g,{maxCars:0,maxPeds:12,busHub:{x:5,y:5}});
const cityCtx={...ctx,sidewalk:()=>true};
assert.ok(sparse.pedActivity({x:0,y:0},cityCtx)<.7);
assert.equal(downtown.pedActivity({x:0,y:0},cityCtx),1);
assert.ok(sparse.pedActivity({x:350,y:0},cityCtx)<sparse.pedActivity({x:0,y:0},cityCtx),'activity is sampled where the player is');
let rush=0,lunch=0;
for(let i=0;i<400;i++){
  if(sparse.pedestrianPersona({hour:8})==='commuter')rush++;
  if(downtown.pedestrianPersona({hour:13})==='commuter')lunch++;
}
assert.ok(rush>lunch+40,'morning commute vs lunch activity');
console.log('pedestrian density: mapped neighborhood footprint and time-dependent activity estimates');

// One-way roads remain one-way for cars, while walking approaches can originate
// from both ends. A stopped occupied car is still a physical crossing obstacle.
const slots=t.localPedSlots({x:-20,y:0}).filter(q=>q.e.road==='Main'&&q.e.from.x===0&&q.e.to.x===-80);
assert.ok(slots.length,'reverse approach slots for pedestrians only');
assert.ok(!g.edges.some(q=>q.road==='Main'&&q.from.x===0&&q.to.x===-80));
const crossing={x:0,y:0,heading:0,cross:{x:5,y:0},motion:0};
t.cars=[{x:2.5,y:0,speed:0,heading:0}];
assert.equal(t.pedMove(crossing,crossing.cross,1.3,.1,{}),false);
assert.equal(crossing.x,0);
t.cars=[];t.pedMove(crossing,crossing.cross,1.3,.1,{});assert.ok(crossing.x>0);
console.log('pedestrian-only opposite approaches, crossing checks against stopped cars');
