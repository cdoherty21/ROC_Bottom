// Exercise the actual runtime adapters in source, independently of WebGL rendering.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {CHARACTER,COLLISION_GROUPS,insideRing,capsuleHitsPrism,pointHitsPrism,polygonHitsPrism,ringBounds,vehiclePrism,hullRing} from '../collision_core.mjs';
const play=fs.readFileSync(new URL('../play3d.js',import.meta.url),'utf8'),props=fs.readFileSync(new URL('../props3d.js',import.meta.url),'utf8'),world=fs.readFileSync(new URL('../open_world.js',import.meta.url),'utf8');
const between=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start,a);return s.slice(start,end);};
const building={f:{id:'building'},rings:[[[3,-1],[5,-1],[5,1],[3,1]]],box:[3,-1,5,1],base:0,top:8};
const post={x:1.1,y:0,r:.3,box:[.8,-.3,1.4,.3],base:0,top:2,group:COLLISION_GROUPS.WORLD};
const c={colliders:[post,building],group:{userData:{runtimeColliders:[]}}};
const car=vehiclePrism({x:8,y:0,heading:0,kind:'sedan'},{len:4.5,width:1.8,height:1.53},0);
let occupiedFlag=null;
class Vector3{constructor(){this.x=this.y=this.z=0;}}
const env=vm.createContext({physics:{isBroken:b=>!!b.broken,propSolid:()=>false},chunks:new Map([['one',c]]),SHARED:null,OW:{vehicleCollisionShapes:(_x,_y,_z,_ignore,include)=>{occupiedFlag=include;return [car];}},
 subwayPortalSolid:null,subwayPortalPointSolid:null,rail:{bodies:[]}, FLIGHT:{near:()=>true,airport:{cartBodies:[]}}, CHARACTER,COLLISION_GROUPS,capsuleHitsPrism,pointHitsPrism,polygonHitsPrism,ringBounds,insideRing,cellItems:()=>[],sibleyHall:{hit:()=>null,local:()=>[0,0]},riversideHall:{hit:()=>null},
 THREE:{Vector3},camera:{getWorldDirection(v){v.x=1;v.z=0;}},me:{x:0,y:0}});
vm.runInContext(between(play,'function* collisionCandidates(','function ringDistance('),env);
vm.runInContext(between(play,'function pickBuilding()','function inspectorText()'),env);
assert.equal(vm.runInContext('pickBuilding().f.id',env),'building','inspector skips circular props when selecting building');
assert.equal(vm.runInContext('characterSolid(8,0,0,{includeOccupied:true})',env),true,'actual walking/exit adapter includes car');
assert.equal(occupiedFlag,true);
env.subwayPortalSolid=(x,y,z)=>x===22&&y===3&&z<4;
assert.equal(vm.runInContext('characterSolid(22,3,0)',env),true,'subway pavilion blocks walking through walls');
assert.equal(vm.runInContext('characterSolid(22,3,5)',env),false,'subway pavilion does not block above roof');
env.subwayPortalSolid=null;
env.riversideHall.hit=()=>false;building.civic='osm-way-108282591';
assert.equal(vm.runInContext('characterSolid(4,0,0)',env),false,'open public hall admits capsule');
env.riversideHall.hit=()=>true;assert.equal(vm.runInContext('characterSolid(4,0,0)',env),true,'public hall wall blocks capsule');
env.riversideHall.hit=()=>null;assert.equal(vm.runInContext('characterSolid(4,0,0)',env),true,'unready public hall keeps facade closed');delete building.civic;
assert.equal(vm.runInContext('characterSolid(8,0,6)',env),false,'grade-separated live car');
const asyncPost={x:12,y:0,r:.2,box:[11.8,-.2,12.2,.2],base:0,top:2};c.group.userData.runtimeColliders.push(asyncPost);
assert.equal(vm.runInContext('characterSolid(12,0,0)',env),true,'loaded runtime prop queried by capsule');
env.poly=hullRing(12,0,0,{len:4.5,width:1.8});assert.equal(vm.runInContext('vehicleHullHit(poly,0,1.5)',env),true,'loaded runtime prop queried by chassis');
asyncPost.broken=true;
assert.equal(vm.runInContext('characterSolid(12,0,0)',env),false,'broken lightweight prop no longer blocks capsule');
assert.equal(vm.runInContext('vehicleHullHit(poly,0,1.5)',env),false,'broken lightweight prop no longer blocks hull');
env.FLIGHT.airport.cartBodies.push(vehiclePrism({x:12,y:0,heading:Math.PI/2},{len:15.35,width:1.6,height:2.2},0));
assert.equal(vm.runInContext('characterSolid(12,6,0)',env),true,'last baggage cart blocks walking');
assert.equal(vm.runInContext('vehicleHullHit(poly,0,1.5)',env),true,'cart blocks chassis');
env.FLIGHT.airport.cartBodies.length=0;
assert.equal(vm.runInContext('characterSolid(12,6,0)',env),false,'no stale collider after departure');
env.rail.bodies.push(vehiclePrism({x:12,y:0,heading:Math.PI/2},{len:20,width:3,height:4.6},0));
assert.equal(vm.runInContext('characterSolid(12,8,0)',env),true,'coach blocks walking');
assert.equal(vm.runInContext('vehicleHullHit(poly,0,1.5)',env),true,'freight car blocks driving');
assert.equal(vm.runInContext('vehicleHullHit(poly,-5,-2)',env),false,'clear beneath rail bridge');
env.rail.bodies.length=0;
assert.equal(vm.runInContext('characterSolid(12,8,0)',env),false,'train cleared crossing');
let partCount=0,placed=0;
class Matrix4{compose(){return this;}clone(){return this;}}
class Quaternion{setFromAxisAngle(){return this;}}
class Vec{set(){return this;}}
class Mesh{constructor(){this.userData={};}setMatrixAt(){}computeBoundingSphere(){}}
const sandbox=vm.createContext({roles:{lamp:true},proto:async()=>null,THREE:{Matrix4,Quaternion,Vector3:Vec,InstancedMesh:Mesh},isKit:()=>false,FIT:{lamp:1},sets:new Set(),split(){},
 group:{add(){partCount++;}},items:[{x:0,y:0,z:0}],onPlaced:()=>placed++});
const fn=props.slice(props.indexOf('export function placeProps(')).replace('export function','function');
vm.runInContext(fn,sandbox);
assert.equal(vm.runInContext("placeProps('lamp',items,group,{onPlaced})",sandbox),true);
await Promise.resolve();await Promise.resolve();assert.equal(placed,0,'missing asynchronous asset must not register invisible collider');
sandbox.proto=async()=>[{geometry:{},material:{},light:false}];
vm.runInContext("placeProps('lamp',items,group,{onPlaced})",sandbox);
await Promise.resolve();await Promise.resolve();assert.equal(partCount,1);assert.equal(placed,1,'collider callback only after visual mesh is added');
assert.match(world,/characterSolid\(q\.x,q\.y,z,\{includeOccupied:true\}\)/,'outside candidates do not ignore occupied vehicle');
assert.match(world,/carMotionAllowed:trafficMotionAllowed/,'road AI uses player collision guard');
console.log('Actual collision adapter/inspector, async prop loading, exit mask and traffic runtime integration checks passed');
