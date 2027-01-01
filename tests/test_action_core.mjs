import assert from 'node:assert/strict';
import {carActionPose, occupiedActionPose, vehiclePoint, doorVolumes, partitionPanel} from '../action_core.mjs';
import {buildCar, BODIES} from '../car_core.mjs';

const start=carActionPose('enter',0), end=carActionPose('enter',1);
assert.equal(start.door,0);assert.equal(start.seat,0);assert.equal(end.door,0);assert.equal(end.seat,1);
for(let p=0;p<=1;p+=.01){
  const a=carActionPose('enter',p),b=carActionPose('exit',1-p);
  for(const key of Object.keys(a)){assert.ok(a[key]>=0&&a[key]<=1);assert.ok(Math.abs(a[key]-b[key])<1e-12);}
  if(a.seat>.2&&a.seat<.8)assert.ok(a.door>.95,'door is open before the player crosses the sill');
}
const occupiedStart=occupiedActionPose(0),occupiedEnd=occupiedActionPose(1);
assert.equal(occupiedStart.driver.seat,1);assert.equal(occupiedEnd.driver.seat,0);
assert.equal(occupiedStart.door,0);assert.equal(occupiedEnd.door,1);
for(let i=0;i<=100;i++){const p=occupiedActionPose(i/100);
  assert.equal(p.actor.seat,0,'player never enters occupied seat');
  if(p.emerge>.001)assert.ok(p.door>.99);
  for(const value of [...Object.values(p.actor),...Object.values(p.driver)])assert.ok(value>=0&&value<=1);
}
assert.deepEqual(vehiclePoint({x:2,y:3,heading:0},1,4),{x:6,y:4});
// Every generative passenger body's door spec is finite, nonempty,
// forward-hinged and has roof clearance.
for(const name of Object.keys(BODIES)){
  const car=buildCar(name,{detail:0}),p=car.doorProfile;
  assert.ok(Object.values(p).every(Number.isFinite),name);
  assert.ok(p.front>p.rear&&p.frontTop>p.rearTop&&p.top>p.belt&&p.belt>p.bottom,name);
}
// Actual high detail geometry: cutting a convex door aperture must partition
// surface area exactly and preserve finite unit normals, color and UV arrays.
const area=arr=>{let sum=0;for(let i=0;i<arr.length;i+=9){const [a,b,c,d,e,f,g,h,j]=arr.slice(i,i+9),u=[d-a,e-b,f-c],v=[g-a,h-b,j-c];sum+=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;}return sum;};
for(const name of ['hatch','sedanM','crossover','pickup','van']){
  const car=buildCar(name),p=car.doorProfile,v=doorVolumes(p);
  for(const [role,g] of Object.entries(car.groups)){
    const {doorZones,...channels}=g;
    assert.equal(doorZones.length,g.position.length/9);
    const {fixed,moving}=partitionPanel(channels,v,doorZones),original=area(g.position);
    assert.ok(Math.abs(area(fixed.position)+area(moving.position)-original)<Math.max(1e-7,original*1e-5),name+'/'+role);
    for(const part of [fixed,moving]){
      assert.ok(Object.values(part).every(a=>a.every(Number.isFinite)));
      assert.equal(part.position.length,part.normal.length);
      assert.equal(part.color.length,part.position.length);
      assert.equal(part.uv.length,part.position.length/3*2);
    }
    if(role==='paint'||role==='glass')assert.ok(area(moving.position)>.05,name+'/'+role+' door has actual paint/window triangles');
  }
}
console.log('Reversible boarding timeline, all door profiles and actual high-poly mesh partitions passed.');
// Feet when getting in: the right foot goes first and lands before the left one leaves the ground; getting out mirrors it.
{ const {carFeet}=await import('../action_core.mjs'); let rightIn=null,leftOff=null; for(let i=0;i<=200;i++){const [l,r]=carFeet('enter',i/200);if(rightIn===null&&r.into>=1)rightIn=i;if(leftOff===null&&l.into>0)leftOff=i;for(const f of [l,r]){if(!(f.into>=0&&f.into<=1&&f.arc>=-1e-9&&f.arc<=1&&f.hold>=0&&f.hold<=1))throw Error('feet out of range');}}
  if(!(rightIn<leftOff))throw Error('one foot always stays down'); const a=carFeet('enter',.3),b=carFeet('exit',.7); if(Math.abs(a[1].into-b[1].into)>1e-9)throw Error('exit is not the reverse'); console.log('car entry footwork OK'); }
