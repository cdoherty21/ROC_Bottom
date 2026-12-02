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
const texts=[];const ctx=new Proxy({measureText:t=>({width:t.length*7}),fillText:t=>texts.push(t)},{get:(o,k)=>k in o?o[k]:()=>{},set:()=>true});
m.draw(ctx,400,400,p=>[200+p[0]*0.4,200-p[1]*0.4],0.4,{countyLabels:true,centerLabels:true,player:{x:0,y:0,heading:0}});
assert(texts.includes('MONROE')&&texts.includes('Pittsford'),texts.join(','));
assert.equal(texts.filter(t=>t==='Pittsford').length,2); // village and town both placed by nudging, not overlapping
console.log('Region map tests passed: lookup, holes, place names, label placement');
