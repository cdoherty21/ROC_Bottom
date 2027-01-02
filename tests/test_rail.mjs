import assert from 'node:assert/strict';
import {network} from '../rail_data.mjs';
import {CAR_LENGTH,carPose,createRailTraffic,sample,trackSegments} from '../rail_core.mjs';
import {capsuleHitsPrism,polygonHitsPrism,hullRing} from '../collision_core.mjs';

const rail=createRailTraffic(), passenger=rail.trains[0], freight=rail.trains.find(t=>t.id==='rail-1-0');
const actor={x:network.station[0],y:network.station[1],z:8,radius:.45};
assert.equal(new Set(network.tracks.map(t=>t.id)).size,network.tracks.length);
assert.ok(network.tracks.length>450&&network.crossings.length>100);
assert.ok(network.tracks.some(t=>t.name==='Belt Line'));
assert.ok(network.tracks.some(t=>t.name==='Livonia, Avon & Lakeville Railroad'));
assert.ok(network.paths[0].includes(605760896),'uses island platform');
const main=new Set(network.paths[0].map(Math.abs));
assert.ok(network.paths[1].every(id=>!main.has(Math.abs(id))),'separate through track');
for(const path of new Set(rail.trains.map(t=>t.path))){
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i],d=path.offset[i]-path.offset[i-1];
    assert.ok(d>0&&d<10.1,'continuous surveyed line');
    assert.ok(Math.abs(b[2]-a[2])<=.04*d+.011,'grade bounded across bridge joint');
    assert.ok(trackSegments((a[0]+b[0])/2,(a[1]+b[1])/2)?.length);
  }
}
const run=(seconds,player=actor)=>{for(let i=0;i<seconds*20;i++)rail.tick(.05,player);};
run(2);
assert.equal(passenger.s,passenger.station);
assert.equal(rail.bodies.filter(b=>b.id.startsWith('rail-0-0-')).length,6);
const first=carPose(passenger.path,passenger.s);
assert.ok(rail.bodies.some(b=>capsuleHitsPrism(first.x,first.y,first.z,b)));
run(40);
assert.ok(passenger.s>passenger.station+3,'depart after dwell');
const station=passenger.station;
passenger.s=station-400;passenger.stop=station;passenger.speed=22;
run(34);
assert.ok(passenger.wait>0&&passenger.s===station&&passenger.speed===0,'brake at station');

const [cross,s]=[...freight.path.crossings].find(([c])=>c.name==='North Main Street');
const [x,y,z]=sample(freight.path,s);
const driver={x,y,z,radius:3.6}, sidewalk={x:x+8,y:y+30,z,radius:.45};
freight.s=s-85;freight.speed=16;
run(.5,driver);
assert.ok(rail.warnings.includes(cross),'warn before reaching road');
run(7,driver);
assert.ok(freight.s<s-10&&freight.speed===0,'do not sweep through player');
run(12,sidewalk);
const poly=hullRing(x,y,cross.heading,{len:4.6,width:1.8});
assert.ok(rail.bodies.some(b=>polygonHitsPrism(poly,z,z+1.8,b)),'occupied crossing');
assert.ok(!rail.bodies.some(b=>polygonHitsPrism(poly,z-7,z-4,b)),'grade separated');
for(let i=0;i<freight.count-1;i++){
  const a=carPose(freight.path,freight.s-i*CAR_LENGTH), b=carPose(freight.path,freight.s-(i+1)*CAR_LENGTH);
  assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-CAR_LENGTH)<.15);
}
run(21,sidewalk);
assert.ok(!rail.warnings.includes(cross)&&!rail.bodies.some(b=>polygonHitsPrism(poly,z,z+1.8,b)),'crossing reopens');
run(.1,{x:100000,y:100000,z:0,radius:.5});
assert.equal(rail.nearby.length+rail.bodies.length+rail.warnings.length,0,'no distant models or bodies');
for(const local of rail.trains.filter(t=>t.local)){
  local.s=local.path.length-180.05;
  local.speed=1;
  const end=local.s;
  run(14);
  assert.ok(local.dir===-1&&local.s<end,'local returns without wrapping at '+local.name);
}
console.log('Rail topology, platform, grade, train spacing, crossing warnings, obstruction and clearance passed');
