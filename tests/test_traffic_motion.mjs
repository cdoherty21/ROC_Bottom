import assert from 'node:assert/strict';
import {roadGraph,Traffic,along} from '../gameplay.js';
import {trafficLaneOffsets,lanePoint,makeTrafficTurn,trafficTurnPoint,approachSpeed,angleDelta} from '../traffic_motion.mjs';
const road=(id,points,t={})=>({id,points,highway:'residential',oneway:true,driveTags:{lanes:'1',...t}});
const g=roadGraph([road('in',[[-60,0],[0,0]]),road('out',[[0,0],[0,60]])]),a=g.edges[0],b=g.edges[1];
const curve=makeTrafficTurn(a,b,0,0,along);
assert.ok(curve.len>8&&curve.maxSpeed<a.speed);
assert.ok(curve.maxK>0&&curve.maxK<1);
assert.ok(approachSpeed(20,curve.maxSpeed)>curve.maxSpeed);
assert.equal(makeTrafficTurn(a,b,0,0,along,false,()=>false),null);
let angle=0,maxDistance=0;
for(let d=.05;d<curve.len;d+=.05){const old=trafficTurnPoint(curve,d-.05),q=trafficTurnPoint(curve,d);angle+=Math.abs(angleDelta(q.heading,old.heading));maxDistance=Math.max(maxDistance,Math.hypot(q.x-old.x,q.y-old.y));}
assert.ok(angle>1.45&&angle<1.7&&maxDistance<.051);
const multiple=roadGraph([road('wide',[[-60,0],[0,0]],{lanes:'3',width:'11','cycleway:right':'lane'})]).edges[0];
assert.equal(trafficLaneOffsets(multiple).length,3);assert.ok(trafficLaneOffsets(multiple).at(-1)<5.5-1.5);
const unknown=roadGraph([{id:'old',points:[[-60,0],[0,0]],highway:'residential',oneway:true}]).edges[0];
assert.deepEqual(trafficLaneOffsets(unknown),[0]);
const t=new Traffic(g,{maxCars:1,maxPeds:0,seed:9});
const car={...lanePoint(a,41,0,along),id:'car1',kind:'sedan',e:a,s:41,speed:7,pace:1,fuelLitres:30,wait:0};
t.cars=[car];
const ctx={player:{x:0,y:-13},density:{cars:1,peds:0},hour:13,hidden:()=>false,obstacles:[],carPathAllowed:(x,y)=>x<3&&y<63&&y>-3&&(x<0&&Math.abs(y)<3||Math.abs(x)<3&&y>=0),carMotionAllowed:()=>true};
let turns=0,maxYaw=0,maxJump=0,maxLat=0,braking=false,entered=false;
for(let i=0;i<250;i++){
 const old={...car};t.update(.05,ctx);
 maxJump=Math.max(maxJump,Math.hypot(car.x-old.x,car.y-old.y));
 maxYaw=Math.max(maxYaw,Math.abs(angleDelta(car.heading,old.heading)));
 if(car.turning){turns++;maxLat=Math.max(maxLat,car.speed*Math.abs(car.yawRate||0));}
 if(car.speed<6&&car.e===a)braking=true;
 if(car.e===b)entered=true;
 if(entered&&car.s>12)break;
}
assert.ok(turns>10&&entered&&braking);
assert.ok(maxJump<.45&&maxYaw<.2);
assert.ok(maxLat<4.5);
assert.ok(Math.abs(car.x)<.2);
const before={x:car.x,y:car.y,s:car.s};
t.update(.05,{...ctx,carMotionAllowed:()=>false});
assert.equal(car.x,before.x);assert.equal(car.y,before.y);assert.equal(car.s,before.s);assert.equal(car.speed,0);
console.log({curveLength:curve.len,curveSpeed:curve.maxSpeed,curvature:curve.maxK,angle,turns,maxJump,maxYaw,maxLat,lanes:trafficLaneOffsets(multiple)});
// Invalid preferred turn must not hold a visible queue when a verified
// straight continuation exists on the same actual graph.
const alt=roadGraph([road('incoming',[[-60,0],[0,0]]),road('blocked-turn',[[0,0],[0,60]]),road('straight',[[0,0],[60,0]])]);
const at=new Traffic(alt,{maxCars:1,maxPeds:0,seed:4}),incoming=alt.edges[0],bad=alt.edges.find(e=>e.road==='blocked-turn');
at.nextCarEdge=()=>bad;
const ac={...lanePoint(incoming,42,0,along),id:'car1',kind:'sedan',e:incoming,s:42,speed:5,pace:1,fuelLitres:30,wait:0};
at.cars=[ac];
const onlyStraight={...ctx,carPathAllowed:(x,y)=>Math.abs(y)<.3};
at.update(.1,onlyStraight);
assert.equal(ac.plan.next.road,'straight');assert.ok(ac.plan.curve);
const laneGraph=roadGraph([road('parallel-bike',[[0,0],[100,0]])]),near=new Traffic(laneGraph,{maxCars:1,maxPeds:0,seed:3});
const nc={...lanePoint(laneGraph.edges[0],30,0,along),id:'car1',kind:'sedan',e:laneGraph.edges[0],s:30,speed:3,pace:1,fuelLitres:30,wait:0};
near.cars=[nc];
near.update(.1,{...ctx,obstacles:[{x:36,y:-1.8,r:1,bike:true,heading:0}],carPathAllowed:()=>true});
assert.ok(nc.speed>3,'bike riding in a separated parallel lane should not stop motor traffic');
near.update(.1,{...ctx,obstacles:[{x:nc.x+3,y:nc.y,r:1,bike:true,heading:0}],carPathAllowed:()=>true});
assert.ok(nc.speed<3.25,'bike directly ahead still requires yielding');
// Two competing arrivals cannot enter the same mapped connector at once.
// The active owner retains continuous travel and the second remains outside.
const queue=new Traffic(g,{maxCars:2,maxPeds:0,seed:5});
const first={...trafficTurnPoint(curve,2),id:'car1',kind:'sedan',e:a,s:curve.startS,speed:2,pace:1,fuelLitres:30,wait:0,plan:{next:b,curve},turning:true,turnS:2};
const second={...lanePoint(a,curve.startS-.1,0,along),id:'car2',kind:'sedan',e:a,s:curve.startS-.1,speed:2,pace:1,fuelLitres:30,wait:0,plan:{next:b,curve}};
queue.cars=[first,second];
queue.update(.1,{...ctx,carPathAllowed:()=>true});
assert.equal(first.turning,true);assert.notEqual(second.turning,true);assert.ok(second.s<=curve.startS);

// A hidden feeder's real connected outgoing road can enter view even if
// its current edge ending is still outside the camera. Pure ranking; no
// NPC is inserted in the view or moved to an unconnected road.
const feederGraph=roadGraph([road('feeder-a',[[-65,0],[0,0]]),road('feeder-b',[[0,0],[0,65]])]);
const ft=new Traffic(feederGraph,{maxCars:4,maxPeds:0,seed:3,regional:true});
const fe=feederGraph.edges.find(e=>e.road==='feeder-a'),fs={e:fe,s:50,laneIndex:0,p:lanePoint(fe,50,0,along)};
const fc={player:{x:0,y:20},viewer:{x:0,y:1},hidden:(x,y)=>x<-1||y<8,carPathAllowed:()=>true,obstacles:[]};
assert.ok(ft.carFeederScore(fs,fc.player,fc)>0,'connected continuation reveals safe traffic');
assert.equal(ft.carFeederScore(fs,fc.player,{...fc,carPathAllowed:()=>false}),0);
assert.equal(ft.pickCarSpot(fc.player,{...fc,hidden:()=>false}),null,'never spawn in view');
console.log('Connected lane feeder ranking respects hidden spawn and validated continuation.');
