import assert from 'node:assert/strict';
import {BLOCKS} from '../street_activity.mjs';
import {streetLife, hourlyShare, vehicleLoad, roadGraph, Traffic} from '../gameplay.js';
import {density} from '../world_sim.js';

assert.deepEqual(Object.values(BLOCKS).reduce(([p,j],[a,b])=>[p+a,j+b],[0,0]),[759443,400602]);
const park = {x:-410,y:-1710}, lot = {x:-210,y:-1430};
const activity = (p,h,rain=false) => streetLife(p.x,p.y,h,rain);
assert.ok(activity(lot,12).lot);
assert.ok(activity(park,12).activity > activity(lot,12).activity * 4);
assert.ok(activity(park,12).activity > activity(park,12,true).activity);
assert.ok(activity(park,12).activity > activity(park,2).activity);
assert.ok(hourlyShare(8,0) > 2*hourlyShare(8,5));
assert.ok(hourlyShare(17) > hourlyShare(3)*30);
const total = d => Array.from({length:24},(_,h)=>hourlyShare(h,d)).reduce((a,b)=>a+b);
assert.ok(Math.abs(261*total(0)+104*total(5)-365)<1e-6);
const road = {aadt:12000,speed:10};
assert.equal(vehicleLoad(road,150,.06)*2,vehicleLoad({...road,oneway:true},150,.06));
assert.equal(vehicleLoad(road,150,.06),2);
function simulate(player) {
  const {x,y}=player;
  const graph=roadGraph([-50,0,50].map((d,i)=>({id:String(i),highway:'residential',points:[[x-160,y+d],[x,y+d],[x+160,y+d]]})));
  const t=new Traffic(graph,{regional:true,maxPeds:26,maxCars:9});
  const ctx={player,hour:12,day:0,density:density(12),obstacles:[],hidden:()=>true,sidewalk:()=>true,blocked:()=>false,commotion:[]};
  for(let i=0;i<150;i++) t.update(.1,ctx);
  assert.ok(t.cars.length<=9 && t.peds.length<=26);
  return t.peds.length;
}
assert.ok(simulate(park)>simulate(lot));
