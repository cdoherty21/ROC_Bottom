'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
global.window={};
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
