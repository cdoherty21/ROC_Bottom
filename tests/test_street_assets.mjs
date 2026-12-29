import assert from 'node:assert/strict';
import {COUNTY_SIGNALS} from '../county_signals.mjs';
import {polePlan,matchCountySignals,approach,mergedPoints,observedAt} from '../street_asset_core.mjs';
assert(COUNTY_SIGNALS.length>500);
assert(COUNTY_SIGNALS.every(s=>s.id.startsWith('mcdot-signal-')&&s.poles.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&['mast','wire'].includes(p.type))));
const site=COUNTY_SIGNALS.find(s=>s.name==='MAIN @ STILLSON');
assert(site&&site.poles.length===4&&site.poles.every(p=>p.type==='mast'));
const e=(x,y)=>({pts:[[x,y],[0,0]]}),n={x:0,y:0,in:[e(-20,0),e(20,0)]};
const wire={poles:[{id:'a',type:'wire',dirs:['EB','WB'],x:0,y:-10},{id:'b',type:'wire',dirs:['EB','WB'],x:0,y:10}]};
const plan=polePlan(wire,n);assert(plan);assert.equal(plan.wire.length,2);assert.equal(plan.heads.length,2);
assert(plan.heads.every(h=>h.kind==='wire'&&h.x===0&&Math.abs(h.y)<=10));
assert.equal(polePlan({poles:wire.poles.slice(0,1)},n),null);
assert.equal(polePlan({poles:[...wire.poles,{...wire.poles[0],id:'c'}]},n),null);
assert.equal(approach(e(-20,0)).dir,'EB');
const node={k:'real',x:site.x,y:site.y};
assert.equal(matchCountySignals({nodes:new Map([['real',node]])},()=>({kind:'signal'})).get('real')?.id,site.id);
assert.equal(matchCountySignals({nodes:new Map([['real',node]])},()=>({kind:'stop'})).size,0);
console.log('Mapped signal source, actual coordinates, span-wire pairing, ambiguity and fallback tests passed');

import {MAPILLARY_STREET_POINTS} from '../mapillary_street_points.mjs';
assert.equal(MAPILLARY_STREET_POINTS.length,4208);
assert.equal(new Set(MAPILLARY_STREET_POINTS.map(p=>p.id)).size,4208);
const first=MAPILLARY_STREET_POINTS[0], bb=[first.x-3,first.y-3,first.x+3,first.y+3];
assert(observedAt(first.x,first.y,1,first.k).some(p=>p.id===first.id));
const both=mergedPoints([{...first,id:'osm-example',src:'osm'}],bb);
assert(both.some(p=>p.id===first.id)&&!both.some(p=>p.id==='osm-example'));
assert(mergedPoints([],bb).every(p=>p.x>=bb[0]&&p.y>=bb[1]&&p.x<bb[2]&&p.y<bb[3]));

const municipal={...first,x:first.x+.1,id:'dataroc-review-fixture',src:'dataroc'};
const priority=mergedPoints([municipal,{...first,id:'osm-example',src:'osm'}],bb);
assert(priority.some(p=>p.id===municipal.id&&p.x===municipal.x));
assert(!priority.some(p=>p.id===first.id||p.id==='osm-example'));
const seam=mergedPoints([municipal], [first.x-1,first.y-1,first.x+.05,first.y+1]);
assert(!seam.some(p=>p.id===first.id||p.id===municipal.id),'municipal halo deduplicates across boundary');

// True mounted positions come from the county inventory. Individual head
// positions are geometrically estimated and remain on the selected support.
import {wireLanePoint,verifiedVehicleSite} from '../street_asset_core.mjs';
import {roadGraph,junction,signalFor} from '../gameplay.js';
const diagonal={p:{x:-10,y:-10},q:{x:10,y:10}};
const a=approach(e(-20,0));
const cross=wireLanePoint(diagonal.p,diagonal.q,n,a);
assert.equal(cross.placement,'lane-intersection');
assert(Math.abs(cross.y+1.45)<1e-9 && Math.abs(cross.x-cross.y)<1e-9);
assert(cross.t>=.08&&cross.t<=.92);
assert(COUNTY_SIGNALS.flatMap(s=>s.poles).filter(p=>p.headInches===8||p.headInches===12).length>1800);
const real=COUNTY_SIGNALS.find(s=>s.name==='CLINTON @ AVE A');
const centre=[real.x,real.y];
const street=(dir,i)=>({id:'test-real-'+i,highway:'residential',points:[[centre[0]+dir[0]*50,centre[1]+dir[1]*50],centre]});
const realGraph=roadGraph([[1,0],[-1,0],[0,1],[0,-1]].map(street));
const centreNode=[...realGraph.nodes.values()].find(n=>n.x===real.x&&n.y===real.y);
assert.equal(junction(centreNode).kind,'signal','survey-backed intersection supersedes road-class stop guess');
assert.equal(centreNode.signalPlan.site.id,real.id);
assert(verifiedVehicleSite(centreNode.signalPlan));
assert(centreNode.signalPlan.poles.every(p=>real.poles.some(q=>p===q)));
for(const h of centreNode.signalPlan.heads){
 const d=approach(h.e);
 if(h.placement==='lane-perpendicular')assert(Math.abs((h.x-h.pole.x)*d.dx+(h.y-h.pole.y)*d.dy)<1e-8);
 assert(['red','yellow','green'].includes(signalFor(h.e,3)));
 if(h.repeatPoint)assert(Math.hypot(h.repeatPoint.x-h.x,h.repeatPoint.y-h.y)>1);
}
assert.equal(verifiedVehicleSite({...centreNode.signalPlan,site:{name:'CROSSING (PED)'}}),false);
console.log('Signal lane intersections, surveyed mount preservation, lens diameter and game traffic agreement passed');

import {MAPILLARY_SIGNAL_HEADS} from '../mapillary_signal_heads.mjs';
import {fitObservedHeads} from '../street_asset_core.mjs';
assert.equal(MAPILLARY_SIGNAL_HEADS.length,139);
assert.equal(new Set(MAPILLARY_SIGNAL_HEADS.map(p=>p.id)).size,139);
const pair=[{x:-10,y:0,id:'p',type:'wire'},{x:10,y:0,id:'q',type:'wire'}];
const evidencePlan=()=>({site:{id:'synthetic',x:0,y:0},poles:pair,wire:pair,heads:[{kind:'wire',x:-3,y:0,t:.35},{kind:'wire',x:3,y:0,t:.65}]});
let exact=evidencePlan();fitObservedHeads(exact,[{id:'observed',x:-2.4,y:.15}]);
assert.equal(exact.heads[0].evidenceId,'observed');
assert(Math.abs(exact.heads[0].x+2.4)<1e-9);
assert.equal(exact.heads[0].y,0);
assert(Math.abs(exact.heads[0].t-.38)<1e-9);
assert.deepEqual(exact.wire,pair);
let rejected=evidencePlan();fitObservedHeads(rejected,[{id:'ambiguous',x:0,y:0},{id:'wrong-support',x:3,y:1}]);
assert(rejected.heads.every(h=>!h.evidenceId));
assert.equal(rejected.heads[1].x,3);
let contested=evidencePlan();fitObservedHeads(contested,[{id:'one',x:-2.9,y:0},{id:'two',x:-3.15,y:0}]);
assert(contested.heads.every(h=>!h.evidenceId));
console.log('Mapillary signal observation gates, support projection and ambiguity tests passed');
