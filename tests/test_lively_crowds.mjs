import assert from 'node:assert/strict';
import {Traffic,roadGraph,footGraph,crowdDemand,CrowdBudget} from '../gameplay.js';
import {density} from '../world_sim.js';
const foot=footGraph([{id:'parkpath',points:[[-80,0],[0,0],[80,0]]},{id:'sidepath',points:[[0,0],[0,35]]}]);
assert.equal(foot.edges.length,6);
assert.ok(foot.edges.every(e=>e.walkway&&e.from.k.startsWith('walk:')));
assert.equal(roadGraph([{id:'parkpath',highway:'footway',points:[[-80,0],[80,0]]}]).edges.length,0,'footpaths never enter drivable graph');
const empty=roadGraph([]),t=new Traffic(empty,{regional:true,maxPeds:16,maxCars:0,seed:19});t.footPaths=foot;
const sidewalk=(x,y)=>Math.abs(y)<=1&&(x>=-81&&x<=81)||Math.abs(x)<=1&&y>=-1&&y<=36;
const context={player:{x:0,y:4},density:density(21.18),hour:21.18,day:3,obstacles:[],blocked:()=>false,sidewalk,hidden:()=>true,pedCap:16,carCap:0,viewer:{x:1,y:0}};
let moving=0,paths=0,overlap=Infinity;
for(let i=0;i<900;i++){
 t.update(.1,context);
 for(const p of t.peds){assert.ok(sidewalk(p.x,p.y),'never step onto park grass');assert.ok(p.e.walkway);paths++;if(p.motion>.3)moving++;for(const q of t.peds)if(q!==p)overlap=Math.min(overlap,Math.hypot(p.x-q.x,p.y-q.y));}
 assert.ok(t.peds.length<=16);
}
assert.ok(paths>100 && moving>100,'mapped paths actually populated and moving');
assert.ok(overlap>.45,'no pedestrians pile together');
const c={cap:16,activity:.7,network:.9,park:1,commerce:.5,homes:.7};
const evening=crowdDemand({...c,density:density(21.18).peds,hour:21.18}),late=crowdDemand({...c,density:density(3).peds,hour:3}),peak=crowdDemand({...c,density:density(12.5).peds,hour:12.5});
assert.ok(evening>=7&&peak>evening&&late<evening/2);
assert.ok(crowdDemand({...c,density:density(21.18).peds,hour:21.18,rain:true})<evening);
const b=new CrowdBudget();for(let i=0;i<1000;i++)b.sample(.08);assert.equal(b.reduction,4);
for(let i=0;i<1000;i++)b.sample(.016);assert.equal(b.reduction,0);
console.log({evening,late,peak,paths,moving,minGap:overlap});
