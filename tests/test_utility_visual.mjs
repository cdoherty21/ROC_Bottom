import assert from 'node:assert/strict';
import {poleProfile,decorativeSpans,decorativeCablePoint,decorativeStrands,decorativeFacadeCable} from '../utility_visual_core.mjs';
import {fixturePrism} from '../collision_core.mjs';
const p=(id,x,y,rot=0)=>({id,x,y,z:4,streetNormal:rot,k:'power_pole',src:'synthetic'});
const a=p('a',0,0),b=p('b',21,0),c=p('c',42,0),d=p('d',21,14,Math.PI),unseen={...p('unknown',50,0),streetNormal:null};
const spans=decorativeSpans([a,b,c,d,unseen,a],{clear:()=>true});
assert.equal(spans.length,2,'same curb chain only, no duplicates/unknown/opposite sides');
assert.ok(spans.every(s=>s.kind.includes('not verified')));
const s=spans[0],head=decorativeCablePoint(s,0),tail=decorativeCablePoint(s,1),mid=decorativeCablePoint(s,.5);
assert.equal(head.z,a.z+poleProfile(a).attachment);assert.equal(tail.z,b.z+poleProfile(b).attachment);
assert.ok(mid.z<(head.z+tail.z)/2,'gentle decorative sag');
assert.equal(decorativeSpans([a,b],{clear:x=>x<9||x>13}).length,0,'no visual span across carriageway/unknown');
assert.equal(decorativeSpans([p('far1',0,0),p('far2',48,0)],{clear:x=>x<22.2||x>24.2}).length,0,'dense samples catch narrow crossing');
assert.equal(decorativeSpans([a,{...b,z:30}],{clear:()=>true}).length,0,'no unsupported tall grade change');
assert.equal(decorativeSpans([a,p('corner',12,12,Math.PI/2)],{clear:()=>true}).length,0,'no unsupported corner wiring');
assert.equal(decorativeSpans([a,{...b,streetNormal:Math.PI}],{clear:()=>true}).length,0,'no opposite side cable');
assert.equal(fixturePrism({...a,poleHeight:poleProfile(a).height}).top,4+poleProfile(a).height);
assert.equal(fixturePrism({k:'manhole',x:0,y:0,z:0}),null,'flush surface cover never blocks walking');
assert.equal(fixturePrism({k:'drain',x:0,y:0,z:0}),null,'flush grate never blocks walking');
console.log('Decorative utility scenery checks passed: source-visible poles, same side, sag, no seam duplicates, no road-crossing guess, correct pole collision and flush surface grates');

const low=decorativeStrands(s,{low:true,clear:()=>true}),high=decorativeStrands(s,{clear:()=>true});
assert.equal(low.length,2);assert.equal(high.length,3);
assert.ok(decorativeCablePoint(s,.5,low[1]).z>decorativeCablePoint(s,.5,low[0]).z);
for(const style of [...low,...high]){
 const start=decorativeCablePoint(s,0,style),end=decorativeCablePoint(s,1,style),m=decorativeCablePoint(s,.5,style);
 assert.ok(Math.hypot(start.x-s.a.x,start.y-s.a.y)<1e-8);
 assert.ok(Math.hypot(end.x-s.b.x,end.y-s.b.y)<1e-8);
 assert.ok(m.z<(start.z+end.z)/2);
}
let calledZ=false;const onlyLower=decorativeStrands(s,{low:true,clear:(x,y,z)=>{calledZ=true;return z<12;}});
assert.ok(calledZ&&onlyLower.length===1&&onlyLower[0].tier===0,'upper rendered height checked independently');
assert.equal(decorativeSpans([a,b],{clear:(x,y,z)=>Number.isFinite(z)&&z>20}).length,0,'actual curve height checked');
const frontage={frontEdge:{ax:0,ay:0,bx:8,by:0,L:8,nx:0,ny:-1},base:3,eave:9,garage:false};
const motifs=Array.from({length:30},(_,i)=>decorativeFacadeCable({...frontage,id:'example-'+i})).filter(Boolean);
assert.ok(motifs.length>0&&motifs.length<30);
for(const m of motifs){
 assert.ok(m.evidence.includes('no service connection'));
 assert.ok(m.points.every(([x,y,z])=>x>0&&x<8&&y<0&&y>=-.12&&z>=8&&z<=9));
}
assert.equal(decorativeFacadeCable({...frontage,garage:true,id:'test'}),null);
assert.equal(decorativeFacadeCable({...frontage,frontEdge:null,id:'test'}),null);
console.log('Layered decorative curve, per-strand rendered-height clearance, and facade-local motif tests passed.');

import {OSM_VISIBLE_POLES,OSM_POLE_SOURCE} from '../osm_visible_poles.mjs';
import {regionalPoleCandidates,regionalPoleSourceStats,ordinaryRoadType,REGIONAL_POLE_BUDGET} from '../regional_poles.mjs';
assert.equal(OSM_VISIBLE_POLES.length,OSM_POLE_SOURCE.counts.accepted);
assert.ok(OSM_VISIBLE_POLES.length>3900&&OSM_VISIBLE_POLES.length<7410);
assert.equal(new Set(OSM_VISIBLE_POLES.map(p=>p.id)).size,OSM_VISIBLE_POLES.length);
assert.ok(OSM_VISIBLE_POLES.every(p=>/^osm-node-\d+$/.test(p.id)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.regionalPole&&p.k==='power_pole'&&p.src==='osm'));
assert.ok(OSM_POLE_SOURCE.max_in_one_tile<=REGIONAL_POLE_BUDGET.low);
assert.equal(regionalPoleSourceStats().tileCount,OSM_POLE_SOURCE.region_tiles_with_accepted);
assert.ok(ordinaryRoadType('residential')&&!ordinaryRoadType('motorway')&&!ordinaryRoadType('service'));
const observed=OSM_VISIBLE_POLES[0],cx=Math.floor(observed.x/256)*256,cy=Math.floor(observed.y/256)*256;
const rect=[cx,cy,cx+256,cy+256];
const accepted=regionalPoleCandidates(rect,[],{accept:()=>true});
assert.ok(accepted.includes(observed),'retain canonical immutable source record and coordinates');
assert.equal(regionalPoleCandidates(rect,[],{accept:()=>false}).length,0,'geometry rejection does not nudge');
assert.ok(!regionalPoleCandidates(rect,[{id:'photo',k:'power_pole',x:observed.x+.75,y:observed.y}],{accept:()=>true}).some(p=>p.id===observed.id),'existing visible photo pole takes precedence');
assert.ok(!regionalPoleCandidates(rect,[observed],{accept:()=>true}).some(p=>p.id===observed.id),'existing source ID is not repeated');
assert.ok(!regionalPoleCandidates([cx-256,cy,cx,cy+256],[],{accept:()=>true}).includes(observed),'neighbor tile cannot claim same source point');
console.log('Regional visual pole source IDs, dedup, tile ownership and geometry rejection passed.');
