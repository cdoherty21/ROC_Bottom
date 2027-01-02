import test from 'node:test';import assert from 'node:assert/strict';
import {DEPOT_LAYOUT,toDepotWorld,toDepotLocal,depotBlocked,depotFloor,RSF,depotTarget,exactDepotDuplicate} from './rsf_physical_core.mjs';
const polygon=[[0,0],[37.21,0],[37.21,-4.88],[43.05,-4.88],[43.05,-9.85],[55.74,-9.43],[42.51,23.64],[40.73,23.05],[38.97,27.41],[40.55,27.99],[37.76,34.78],[10.22,22.92],[11.39,19.71],[0,19.71]];
const inside=(x,y)=>{let v=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])v=!v;}return v};
test('all fictional room corners fit source building; opening and walls use one physical support',()=>{
 for(let x of [0,18])for(let z of [0,DEPOT_LAYOUT.depth])assert.equal(inside(x+9.9,z+1.3),true);
 for(let z=-2.2;z<6;z+=.1){const p=toDepotWorld(9,z);assert.ok(Math.abs(toDepotLocal(...p)[1]-z)<1e-8);assert.equal(depotBlocked(...p,RSF.floor+1),false);assert.ok(depotFloor(...p,RSF.floor)!==null);}
 let q=toDepotWorld(2,0);assert.equal(depotBlocked(...q,RSF.floor+1),true);assert.equal(depotFloor(...q,RSF.floor,false),null);
});
test('mission objectives transform from original local coordinates into real world; doorway target cannot advance them',()=>{
 const plan={id:'depot',target:{x:6.1,z:4,y:0,actor:{x:7.5,z:4.6,y:0}}};
 const outside=toDepotWorld(9,-3),insidePoint=toDepotWorld(9,2);
 assert.equal(depotTarget(plan,{x:outside[0],y:outside[1]},true).physicalEntrance,true);
 assert.equal(depotTarget(plan,{x:insidePoint[0],y:insidePoint[1]},false).physicalEntrance,true);
 const t=depotTarget(plan,{x:insidePoint[0],y:insidePoint[1]},true);assert.equal(t.physical,true);assert.equal(t.z,RSF.floor);assert.equal(t.actor.y,RSF.floor);
});

test('only exact proven duplicate identity accepted; updated source stays untouched',()=>{
 const model={meta:{id:RSF.id,v:RSF.version}},f={id:'msft-global-57bfbe742ba207561d00',points:[[-82.995,1999.133],[-81.266,2028.717],[-69.076,2028.007],[-68.861,2031.695],[-61.459,2031.264],[-60.813,2042.326],[-94.119,2044.265],[-94.187,2043.095],[-105.507,2043.753],[-106.483,2027.051],[-104.866,2026.957],[-105.562,2015.027],[-105.656,2015.033],[-106.505,2000.5],[-82.995,1999.133]]};
 assert.equal(exactDepotDuplicate(f,model),true);
 assert.equal(exactDepotDuplicate({...f,id:'other'},model),false);
 assert.equal(exactDepotDuplicate(f,{meta:{...model.meta,v:'changed'}}),false);
 f.points[1][0]+=.1;assert.equal(exactDepotDuplicate(f,model),false);
});
