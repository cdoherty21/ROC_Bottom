import assert from 'node:assert/strict';
import {entrance, canWalk} from '../interiors.js';

const suite={center:[5,5],front:[5,1],width:10,depth:8,
  parts:[['floor',0,0,10,8],['desk',1,4,2,5],['wall',0,3,4,3.12]]};
const b={rings:[[[0,0],[10,0],[10,10],[0,10]]]};
const inside=(x,y)=>x>0&&x<10&&y>0&&y<10;
const door=entrance(suite,b,inside,()=>true);
assert.deepEqual([door.px,door.py,door.ny],[5,0,-1]);
assert.equal(entrance(suite,b,inside,()=>false),null);
assert.equal(entrance(suite,{...b,parked:true},inside,()=>true),null);
assert.equal(canWalk(suite,5,3),true);
assert.equal(canWalk(suite,4.2,3),false);
assert.equal(canWalk(suite,2.2,4.5),false);
assert.equal(canWalk(suite,5,.1),false);

// A blocked lobby can use the opposite facade or a clear side entrance.
const rear=entrance(suite,b,inside,(x,y)=>y>10);
assert.deepEqual([rear.px,rear.py],[5,10]);
const side=entrance(suite,b,inside,(x,y)=>x>10 && y===5);
assert.deepEqual([side.px,side.py],[10,5]);
assert.equal(entrance(suite,b,inside,()=>true).py,0);
assert.equal(entrance(suite,{rings:[...b.rings,...b.rings]},inside,()=>true),null);

// Use the actual scene builder to test the clear central route and collision layout.
import * as T from '../vendor/three.module.min.js';
import {mercantileDoor,furnishSibley} from '../sibley.js';
const portal=mercantileDoor();
assert.ok(Math.abs(portal.px+816.25)<.02 && Math.abs(portal.py-509.96)<.02);
assert.ok(portal.ny<-.95);
const ctx=new Proxy({}, {get:()=>()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const hall=new T.Scene();
const update=furnishSibley(T,hall,portal.s);
update();
delete globalThis.document;
for(let y=1;y<39;y+=.1) assert.ok(canWalk(portal.s,16,y));
for(const [x,y] of [[4,7],[12.9,5],[10.3,19],[5,32],[28,19]])
  assert.equal(canWalk(portal.s,x,y),false);
assert.ok(hall.children.some(m=>m.isInstancedMesh));

import {mountSibley} from '../sibley.js';
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const street=new T.Scene(), building=mountSibley(T,street);
delete globalThis.document;
const at=(u,v)=>[portal.px-u*portal.ny-v*portal.nx,portal.py+u*portal.nx-v*portal.ny];
for(let i=.01;i<=15;i+=.05){
  const point=at(0,i);
  assert.equal(building.hit(...point),false,'centreline blocked at '+i);
  assert.equal(building.floor(...point),true);
}
assert.equal(building.hit(...at(1.65,4.2)),true);
assert.equal(building.hit(...at(3,2)),true);
assert.equal(building.hit(...at(0,-8)),null);
assert.equal(building.hit(...at(0,51)),null);
const group=street.children[0], cam=new T.PerspectiveCamera();
const leaf=group.children.find(o=>o.isGroup && o.children.some(m=>m.material?.transparent));
for(const [depth,open] of [[-2,false],[4,true],[9,false],[4,true],[-2,false]]){
  const [x,y]=at(0,depth);cam.position.set(x,13.6,-y);building.tick(cam,{x,y});
  assert.equal(Math.abs(leaf.position.x-10)>1.5,open);
  assert.equal(street.children[0],group);
}

// Low retains the full layout and door mechanics with a much smaller mesh.
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const liteScene=new T.Scene(), lite=mountSibley(T,liteScene,true);
delete globalThis.document;
const triangles=root=>{
  let count=0;
  root.traverseVisible(o=>{if(o.geometry) count+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count||1)/3;});
  return count;
};
assert.ok(triangles(liteScene)<80000);
for(let u=-9;u<=21;u+=.5)for(let v=0;v<44;v+=.5)
  assert.equal(lite.hit(...at(u,v)),building.hit(...at(u,v)));
const [cx,cy]=at(0,-18);
cam.position.set(cx,13.6,-cy);
cam.lookAt(portal.px,13.6,-portal.py);
lite.tick(cam,{x:cx,y:cy});
assert.equal(liteScene.children[0].visible,true);
cam.rotateY(Math.PI);
lite.tick(cam,{x:cx,y:cy});
assert.equal(liteScene.children[0].visible,false);

// Sample whole public routes, including the three thresholds and gallery turn.
const roomPoint=(x,y)=>at(x-10,y+4.2);
for(const model of [building,lite]){
  for(const route of [
    [[10,-4.1],[10,2],[16,2],[16,42.075],[34.6,42.075],[34.6,-4.1]],
    [[-1,42.075],[16,42.075]],
    [[25.25,42.075],[25.25,28]]
  ])for(let i=1;i<route.length;i++){
    const [x,y]=route[i-1], [dx,dy]=route[i].map((v,k)=>v-route[i-1][k]);
    const steps=Math.ceil(Math.hypot(dx,dy)*10);
    for(let j=0;j<=steps;j++){
      const p=roomPoint(x+dx*j/steps,y+dy*j/steps);
      assert.equal(model.hit(...p),false,'blocked at '+model.local(...p));
      assert.equal(model.floor(...p),true);
    }
  }
  for(const p of [[16,.3],[32,19],[28,33],[35,44.8],[-.6,43.5]])
    assert.equal(model.hit(...roomPoint(...p)),true);
}
const frames=['EAST MAIN','N CLINTON'].map(name=>group.getObjectByName(name));
for(const [i,frame] of frames.entries()){
  const [x,y]=roomPoint(frame.position.x,-frame.position.z);
  cam.position.set(x,13.6,-y);building.tick(cam,{x,y});
  assert.ok(frame.children.every(o=>Math.abs(o.position.x)>1.5));
  assert.ok(frames[1-i].children.every(o=>Math.abs(o.position.x)<1));
  assert.ok(Math.abs(leaf.position.x-10)<1);
}

// Climb all five flights and walk back down. Follow each tread with the
// previous foot height just as locomotion.js does. Check the elevator in transit.
import {decks} from '../sibley_levels.js';
for(const model of [lite,building]){
  let z=11.98;
  const leg=(a,b,c,d)=>{
    const n=Math.ceil(Math.hypot(c-a,d-b)*12);
    for(let j=0;j<=n;j++){
      const x=a+(c-a)*j/n,y=b+(d-b)*j/n,p=roomPoint(x,y);
      const h=model.height(...p,z);
      assert.ok(h!==null&&Math.abs(h-z)<.12,'step '+[x,y,z,h]);
      assert.equal(model.hit(...p,h+.35),false,'barrier '+[x,y,h]);
      z=h;
    }
  };
  leg(34.6,42.5,75.5,42.5);
  for(const dir of [1,-1]){
    const a=77-dir*1.5,b=77+dir*1.5;
    for(let k=1;k<=5;k++){
      leg(a,42.5,a,53.5);leg(a,53.5,b,53.5);leg(b,53.5,b,42.5);
      assert.ok(Math.abs(z-11.98-decks[dir===1?k:5-k])<1e-5);
      if(k<5)leg(b,42.5,a,42.5);
    }
  }
  leg(75.5,42.5,84,42.5);leg(84,42.5,84,47);
  const [x,y]=roomPoint(84,47), me={x,y,z,grounded:true};
  assert.equal(model.select(3),false);
  model.advance(me,1/30);
  for(const i of [5,1,4,2,3,0]){
    assert.ok(model.select(i));
    assert.equal(model.select(0),false);
    for(let j=0;j<340;j++){
      const previous=me.z;
      model.advance(me,1/30);
      assert.ok(Math.abs(me.z-previous)<.16);
      assert.ok(Math.abs(model.height(x,y,me.z)-me.z)<1e-5);
    }
    assert.ok(Math.abs(me.z-11.98-decks[i])<1e-5);
    const p=roomPoint(84,42.5);
    assert.equal(model.hit(...p,me.z+.35),false);
    assert.equal(model.height(...p,me.z),me.z);
    if(model===lite){
      cam.position.set(x,me.z+1.6,-y);model.tick(cam,me);
      assert.ok(liteScene.getObjectByName('Sibley '+(i+1)).visible);
      assert.ok(triangles(liteScene)<80000);
    }
  }
}
