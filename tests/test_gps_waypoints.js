'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
global.window={ROCUnits:require('../units.js')};
global.RegionMap=require('../region_map.js');
global.MapViewport=class {};
global.ResizeObserver=class {observe(){}};
require('../gps.js');

test('zoom keeps the selected street, dragging pans, clearing cancels pending guidance',async()=>{
  const listeners={};
  const canvas={
    clientWidth:800,clientHeight:600,getContext(){},setPointerCapture(){},
    getBoundingClientRect:()=>({left:10,top:50}),
    addEventListener(type,listener){listeners[type]=listener;}
  };
  global.document={
    body:{append(){}},
    createElement:()=>({querySelector(){},addEventListener(){}}),
    getElementById:id=>id==='gps-canvas'?canvas:{style:{},classList:{toggle(){}}}
  };
  const gps=new window.GPS(()=>({x:0,y:0}),()=>null);
  gps.scale=1;
  gps.draw=()=>{};
  let finish;
  gps.api=()=>new Promise(resolve=>{finish=resolve;});
  const fire=(type,x=510)=>listeners[type]({
    clientX:x,clientY:300,isPrimary:true,button:0,pointerId:1,deltaY:-400,preventDefault(){}
  });
  fire('wheel');
  assert.ok(gps.scale>1);
  fire('pointerdown');fire('pointerup');
  assert.ok(Math.hypot(gps.pin[0]-100,gps.pin[1]-50)<1e-6);
  fire('pointerdown');fire('pointerup');
  finish({destination:[101,52]});
  await Promise.resolve();
  assert.equal(gps.pin,null);
  assert.equal(gps.route,null);
  assert.equal(gps.target,null);
  const before=gps.center[0];
  fire('pointerdown');fire('pointermove',600);fire('pointerup',600);
  assert.ok(gps.center[0]<before);
  assert.equal(gps.pin,null);
});

test('fast travel is offered only for routed waypoints and clears route only after accepted',()=>{
  const accepted=[];
  const gps=Object.create(window.GPS.prototype);
  Object.assign(gps,{onFastTravel:(target,name)=>{accepted.push([target,name]);return true;},pin:[2,3],target:null,route:null,map:{contains:(x,y)=>x>=0&&y>=0},status:{},clear(){this.pin=this.route=this.target=null;},close(){this.closed=true;}});
  assert.equal(gps.canFastTravel(),false);assert.equal(gps.fastTravel(),false);
  gps.route={points:[[0,0],[2,3]]};gps.target=[-1,3];assert.equal(gps.fastTravel(),false);
  gps.target=[4,5];gps.name='Main St';assert.equal(gps.canFastTravel(),true);
  gps.onFastTravel=()=>false;assert.equal(gps.fastTravel(),false);assert.deepEqual(gps.pin,[2,3]);assert.match(gps.status.textContent,/unavailable/);
  gps.onFastTravel=(target,name)=>{accepted.push([target,name]);return true;};
  assert.equal(gps.fastTravel(),true);assert.deepEqual(accepted,[[[4,5],'Main St']]);assert.equal(gps.pin,null);assert.equal(gps.closed,true);
});

test('GPS guidance converts metres to miles, feet and yards but keeps route data unchanged',()=>{
 const gps=Object.create(window.GPS.prototype),route={points:[[0,0],[160,0],[160,1450]],destination:[160,1450]};
 const status={},hud={querySelector:()=>({}),hidden:true};
 Object.assign(gps,{position:()=>({x:0,y:0,driving:false}),route,target:route.destination,name:'Test road',status,hud,mini:{},showMini:false,lastReroute:0});
 gps.guide();assert.match(status.textContent,/1 mi remaining/);assert.match(status.textContent,/Left in 175 yd/);assert.deepEqual(route.points,[[0,0],[160,0],[160,1450]]);
});
