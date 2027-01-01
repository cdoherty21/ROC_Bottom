import assert from 'node:assert/strict';
import {AmbientStops,pavementClear,shopStop} from '../ambient_stops.mjs';
import {greeting} from '../world_sim.js';
const shop={id:'bodega',x:0,y:1};
const ctx={player:{x:40,y:40},ambientShops:[shop],sidewalk:(x,y)=>Math.abs(y-1)<4,blocked:()=>false};
const p={id:1,x:12,y:2,heading:0,state:'walk',persona:'stroller',pace:1.2,motion:0}, p2={...p,id:2,x:15};
assert.ok(shopStop(shop,p,ctx));
assert.equal(shopStop(shop,p,{...ctx,sidewalk:()=>false}),null);
assert.equal(shopStop(shop,p,{...ctx,sidewalk:(x,y)=>x<6||x>8}),null);
assert.equal(pavementClear(p,{x:0,y:1},{...ctx,blocked:x=>Math.abs(x-6)<.5}),false);
const life=new AmbientStops();
life.schedule(0,[p,p2],ctx);
assert.ok(p.visit);
assert.ok(!p2.visit);
const move=(p,q,speed,dt)=>{const dist=Math.hypot(q.x-p.x,q.y-p.y),step=Math.min(dist,speed*dt); if(dist){p.x+=(q.x-p.x)*step/dist;p.y+=(q.y-p.y)*step/dist;}return step>=dist;};
let returns=0;
const rejoin=()=>{returns++;return true;};
for(let t=0;t<40;t+=.1)if(p.visit)life.tick(p,t,.1,ctx,move,rejoin);
assert.equal(life.arrivals,1);
assert.equal(life.completed,1);
assert.equal(returns,1);
assert.ok(!p.visit);
life.schedule(20,[p],ctx);assert.ok(!p.visit,'cooldown prevents immediate revisit');
life.schedule(80,[p],ctx);assert.ok(p.visit);
life.tick(p,81,.1,{...ctx,ambientShops:[]},move,rejoin);assert.ok(!p.visit);assert.equal(life.cancelled,1);
assert.match(greeting({...p,state:'wait'}),/light/);
assert.match(greeting({...p,state:'walk',visit:{phase:'browse'}}),/break/);
console.log('ambient visits: verified sidewalk, no blocked path, bounded actors, gradual visit, rejoin, closure/cooldown and relevant greetings');
const {birdStep}=await import('../ambient_stops.mjs');
const bird={x:0,y:0,home:[0,0],alt:0};
const deterministic=()=>.5;
assert.ok(birdStep(bird,.1,{x:-2,y:0},false,deterministic));
for(let t=0;t<20;t+=.1){
  const before={x:bird.x,y:bird.y,alt:bird.alt};
  birdStep(bird,.1,{x:100,y:100},false,deterministic);
  assert.ok(Math.hypot(bird.x-before.x,bird.y-before.y)<.41,'no horizontal teleport');
  assert.ok(Math.abs(bird.alt-before.alt)<.27,'no vertical teleport');
}
assert.equal(bird.flight,null);assert.equal(bird.alt,0);assert.equal(bird.x,0);
const occupied={x:0,y:0,home:[0,0],alt:0};
for(let t=0;t<20;t+=.1)birdStep(occupied,.1,{x:-1,y:0},false,deterministic);
assert.ok(occupied.flight,'avoid landing while the player stands on the landing area');
console.log('flock continuous takeoff/return and occupied landing behavior passed');
const {Traffic,roadGraph}=await import('../gameplay.js');
const graph=roadGraph([{id:'street',name:'Test street',highway:'residential',points:[[-100,0],[100,0]]}]);
const traffic=new Traffic(graph,{maxCars:0,maxPeds:4,seed:9});
const routeCtx={...ctx,player:{x:0,y:20},obstacles:[],sidewalk:(x,y)=>y<-5&&y>-12,hidden:()=>true,
  ambientShops:[{id:'shop',x:20,y:-8}]};
for(let t=0;t<50;t+=.1)traffic.update(.1,routeCtx);
assert.ok(traffic.peds.length<=4);
assert.ok(traffic.ambientStops.arrivals>0,'existing pool naturally visits open stall');
const noSpawn=new Traffic(graph,{maxCars:0,maxPeds:4,seed:9});
for(let t=0;t<10;t+=.1)noSpawn.update(.1,{...routeCtx,hidden:()=>false});
assert.equal(noSpawn.peds.length,0,'no visible arrival');
console.log('integrated normal pool visits kiosk with no new population or visible spawning');

// A new flock reuses only existing birds inside mapped, safe, hidden public parks.
const {parkFlockSite}=await import('../ambient_stops.mjs');
const park={id:'public-park',tags:{leisure:'park'},points:[[18,-12],[65,-12],[65,12],[18,12],[18,-12]]};
const site=parkFlockSite([park],{x:0,y:0},5,()=>true,()=>true);
assert.equal(site.homes.length,5);assert.equal(site.id,'public-park');assert.ok(site.homes.every(([x,y])=>x>18&&x<65&&y>-12&&y<12));
assert.equal(parkFlockSite([park],{x:0,y:0},5,()=>false,()=>true),null);
assert.equal(parkFlockSite([{...park,tags:{leisure:'park',access:'private'}}],{x:0,y:0},5,()=>true,()=>true),null);
assert.equal(parkFlockSite([park],{x:0,y:0},5,()=>true,()=>false),null);
console.log('mapped park flock placements reuse fixed bird cap, hidden safe homes only');

const {publicRoutineStops,visitDwell,parkDogLoop}=await import('../ambient_stops.mjs');
const places={'0:0':3,'1:0':2,'2:0':1,'3:0':3,'-1:0':1};
const daytime=publicRoutineStops(places,{x:0,y:0},13,false);
assert.ok(daytime.some(q=>q.routine==='park')&&daytime.some(q=>q.routine==='frontage'));
assert.ok(daytime.every(q=>q.approximate&&q.id.startsWith('routine:')));
assert.deepEqual(publicRoutineStops(places,{x:0,y:0},2,false),[]);
assert.ok(publicRoutineStops(places,{x:0,y:0},13,true).every(q=>q.routine==='frontage'));
assert.ok(visitDwell({routine:'park'},{persona:'stroller'})>visitDwell({routine:'frontage'},{persona:'commuter'}));
assert.match(greeting({...p,visit:{phase:'browse',routine:'park'}}),/walk/);
const dogLoop=parkDogLoop([park],{x:0,y:0},()=>true,()=>true);
assert.ok(dogLoop&&dogLoop.radius>=4);
assert.equal(parkDogLoop([park],{x:0,y:0},()=>false,()=>true),null);
assert.equal(parkDogLoop([park],{x:0,y:0},()=>true,()=>false),null);
assert.equal(parkDogLoop([{...park,tags:{leisure:'park',access:'private'}}],{x:0,y:0},()=>true,()=>true),null);
console.log('source-derived public routines: estimated day/night/rain schedules; one verified safe park-dog loop');

const {parseWeeklyHours,weeklyOpen,mappedAmbientVenue,activeAmbientVenues}=await import('../ambient_stops.mjs');
const hours=parseWeeklyHours('Mo-Tu 06:00-12:00 "coffee and case sandwiches only"; We-Fr 06:00-14:00; Sa-Su 08:00-14:00');
assert.equal(weeklyOpen(hours,0,11.5),true);assert.equal(weeklyOpen(hours,0,13),false);assert.equal(weeklyOpen(hours,6,13),true);
const late=parseWeeklyHours('Mo-Th 16:30-02:00; Fr,Sa 16:30-01:30; Su off');
assert.equal(weeklyOpen(late,1,1.5),true);assert.equal(weeklyOpen(late,1,2),false);assert.equal(weeklyOpen(late,6,18),false);
assert.equal(weeklyOpen(parseWeeklyHours('24/7'),6,2),true);
assert.equal(parseWeeklyHours('food trucks come and go'),null);assert.equal(parseWeeklyHours('Mo-Fr sunrise-sunset'),null);
const venue=mappedAmbientVenue({id:'mapped1',geometry:{type:'Point'},points:[[3,11]],tags:{amenity:'cafe',opening_hours:'Mo-Fr 08:00-14:00'}});
assert.ok(venue&&venue.recorded);assert.equal(activeAmbientVenues([venue],{x:0,y:0},0,9).length,1);assert.equal(activeAmbientVenues([venue],{x:0,y:0},6,9).length,0);
assert.equal(mappedAmbientVenue({id:'private',geometry:{type:'Point'},points:[[0,0]],tags:{amenity:'cafe',access:'private',opening_hours:'24/7'}}),null);
console.log('recorded OSM weekly hours: daytime, weekend, overnight, off-days; unknown syntax rejected');

// Prioritize a real visible, clear public frontage when it is comparably
// accessible; never select a paved endpoint across blocked land.
const publicShop={id:'public',routine:'frontage',x:0,y:0};
const publicPed={id:'walker',x:8,y:1,state:'walk',persona:'stroller'};
const visibleCtx={player:{x:35,y:25},sidewalk:(x,y)=>Math.abs(y)<12,blocked:()=>false,hidden:(x,y)=>y>0};
const publicStop=shopStop(publicShop,publicPed,visibleCtx);
assert.ok(publicStop&&!visibleCtx.hidden(publicStop.x,publicStop.y));
assert.equal(shopStop(publicShop,publicPed,{...visibleCtx,sidewalk:()=>false}),null);
assert.ok(visitDwell(publicShop,publicPed,false,19)>visitDwell(publicShop,publicPed,false,13));
console.log('Public outdoor stop preference retains clear pavement, with modest evening dwell.');
