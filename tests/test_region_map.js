'use strict';
// Planning-area map: point lookup, place naming and label collision avoidance.
const assert=require('node:assert/strict');const RegionMap=require('../region_map.js');
const sq=(a,b,c,d)=>[[[a,b],[c,b],[c,d],[a,d],[a,b]]];
const data={bounds:[-500,-500,500,500],towns:[{name:'Pittsford',label:'Pittsford town',kind:'town',county:'Monroe',area_km2:60,label_at:[-250,0],polygons:[sq(-500,-500,0,500)]},{name:'Rochester',label:'Rochester city',kind:'city',county:'Monroe',area_km2:93,label_at:[250,0],polygons:[sq(0,-500,500,500)]}],
  centers:[{name:'Pittsford',label:'Pittsford village',kind:'village',label_at:[-250,0],polygons:[[sq(-400,-100,-100,100)[0],[[-300,-50],[-200,-50],[-200,50],[-300,50],[-300,-50]]]]}],
  water:[{name:'Lake Ontario',polygons:[sq(-500,500,500,900)]}],counties:[{name:'Monroe',polygons:[sq(-500,-500,500,500)]}]};
const m=new RegionMap(data);
assert.deepEqual(m.locate(-350,0),{town:'Pittsford town',center:'Pittsford village',county:'Monroe'});
assert.equal(m.locate(-250,0).center,null); // inside the village's hole
assert.equal(m.describe(-350,0),'Village of Pittsford · Town of Pittsford');
assert.equal(m.describe(250,0),'City of Rochester');
assert.equal(m.describe(0,800),'Outside the planning area');
const texts=[],strokes=[],fills=[];
const ctx=new Proxy({measureText:t=>({width:t.length*7}),fillText:t=>texts.push(t),stroke(){strokes.push([this.strokeStyle,this.lineWidth]);},fill(){fills.push(this.fillStyle);}},{get:(o,k)=>k in o?o[k]:()=>{}});
const road=(highway)=>({points:[[-250,60],[250,60]],name:'Main St',tags:{highway}});
const project=p=>[200+p[0]*.4,200-p[1]*.4];
const options={centerLabels:true,townLabels:true,roads:[road('residential'),road('primary'),road('motorway')],buildings:[sq(-20,-20,20,20)]};
const colors=RegionMap.colors;
m.draw(ctx,400,400,project,.02,options);
assert(texts.includes('Pittsford'),texts.join(','));
assert(strokes.some(([color])=>color===colors.highway));
assert(!strokes.some(([color])=>color===colors.local));
assert(!strokes.some(([color])=>color==='#151515'));
assert(!fills.includes(colors.roof));
strokes.length=0;fills.length=0;
m.draw(ctx,400,400,project,.6,options);
assert(fills.includes(colors.roof));
const byColor=Object.fromEntries(strokes);
assert(byColor[colors.highway]>byColor[colors.main]&&byColor[colors.main]>byColor[colors.local]);
assert.deepEqual([.03,.06,.15,.30,.459,.46].map(RegionMap.MapViewport.level),[0,1,2,3,3,4]);
strokes.length=0; m.draw(ctx,220,220,project,.2,{...options,minimap:true,labels:false});
assert(strokes.some(([color,width])=>color==='#dec58b'&&width===2.65));
assert(strokes.some(([color,width])=>color==='#bfcdc6'&&width===1.05));
assert.deepEqual(RegionMap.fit([-500,-500,500,500],1000,500,20),{center:[0,0],scale:.46});
const actual=require('../cloud/roc_region.json'), planned=new RegionMap(actual);
assert.equal(actual.towns.length,12);
assert.equal(actual.centers.filter(t=>t.kind==='village').length,4);
assert(planned.contains(0,0)&&planned.contains(12166,-6557)&&planned.contains(13749,6290));
assert(!planned.contains(-15497,15734)&&!planned.contains(-13352,-14385)&&!planned.contains(-175,-21867));
assert(!planned.contains(-17000,-11500),'southwest Chili clipped');
strokes.length=0;fills.length=0;const f=RegionMap.fit(actual.bounds,1000,760,20);
planned.draw(ctx,1000,760,([x,y])=>[500+(x-f.center[0])*f.scale,380-(y-f.center[1])*f.scale],f.scale,{townLabels:true,centerLabels:true});
assert(Object.values(RegionMap.townColors).every(c=>fills.includes(c)),'all district colors drawn');
assert(strokes.some(([c])=>c===colors.villageEdge),'incorporated village edge');
assert(strokes.some(([c])=>c===colors.boundary),'playable boundary edge');
texts.length=0;RegionMap.chrome(ctx,1000,760,.02);assert(texts.some(t=>/ mi$/.test(t)));
texts.length=0;RegionMap.chrome(ctx,1000,760,.6);assert(texts.some(t=>/ (ft|yd)$/.test(t)));
console.log('Region map tests passed: lookup, holes, centered fit, all-zoom highways, stroke hierarchy and close-up footprints');

// Scenic flight may use a bounded lake corridor, but ground routes do not.
const coast=new RegionMap({outline:[sq(0,0,100,100)],flight_outline:[sq(0,0,100,150)]});
assert(coast.contains(50,50));assert(!coast.contains(50,125));assert(coast.containsFlight(50,125));assert(!coast.containsFlight(50,160));
assert.equal(m.containsFlight(250,0),m.contains(250,0));

// Execute the actual aircraft exit routine: the air-only corridor remains
// available for flight, but cannot strand a player parachuting onto trimmed land.
const vm=require('node:vm'),fs=require('node:fs'),flightSource=fs.readFileSync(require('node:path').join(__dirname,'../flight3d.js'),'utf8');
const leaveSource=flightSource.slice(flightSource.indexOf('  function leave()'),flightSource.indexOf('  function done()'));
const exitMessages=[],places=[],craft={a:{x:50,y:125,z:70,v:[0,0,0],q:{},onGround:false},T:{h:2,b:10,len:5},obj:{}};
const leaveVM=vm.createContext({P:craft,angles:()=>({heading:0}),hyp:Math.hypot,ground:()=>0,api:{contains:(x,y)=>coast.contains(x,y)},toast:m=>exitMessages.push(m),touch:false,solid:()=>false,airport:{leave(){}},scene:{remove(){}},clearAircraftContact(){},done(){},place:(x,y)=>places.push([x,y])});
vm.runInContext(leaveSource+'\nleave()',leaveVM);assert.equal(leaveVM.P,craft);assert.match(exitMessages[0],/playable land/);assert.equal(places.length,0);
Object.assign(craft.a,{x:50,y:99,z:2,onGround:true});
vm.runInContext('leave()',leaveVM);assert.equal(leaveVM.P,null);assert.equal(places.length,1);assert(coast.contains(...places[0]),'choose opposite inside door rather than exiting over the new boundary');

// One display preference controls both maps without affecting route/roads.
const railDraws=[];RegionMap.drawRail=(_ctx,_w,_h,_project,_scale,mini)=>railDraws.push(mini);
const passes=visible=>{RegionMap.railVisible=visible;for(const minimap of [false,true]){strokes.length=0;m.draw(ctx,400,400,project,.6,{...options,minimap});assert(strokes.some(([color,width])=>minimap?color==='#dec58b'&&width===2.65:color===colors.highway),'highway remains on both map modes');}};
passes(undefined);assert.deepEqual(railDraws,[],'default off');passes(true);assert.deepEqual(railDraws,[false,true]);passes(false);assert.deepEqual(railDraws,[false,true]);delete RegionMap.railVisible;delete RegionMap.drawRail;

strokes.length=0;fills.length=0;m.draw(ctx,400,400,project,.02,{...options,premium:true,roads:[...options.roads,road('tertiary')]});
assert(strokes.some(([color])=>color==='#e2bd81'),'atlas major highway amber');assert(strokes.some(([color])=>color==='#8e9da5'),'subdued tertiary overview context');
strokes.length=0;m.draw(ctx,400,400,project,.2,{...options,premium:true,minimap:true,labels:false});
assert(strokes.some(([color,width])=>color==='#dec58b'&&width===2.65),'HUD highway unchanged even if premium option given');
