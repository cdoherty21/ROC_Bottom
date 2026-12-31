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

// Surface decals use EXACT rendered triangle heights, no altered ground,
// collision, network link or raised mesh. Synthetic sloped tiled road and
// raised walk prove that a visual cover cannot float across the curb.
import {makeSurfaceSampler,planSurfaceDetails,conformSurfaceDetails,SURFACE_EPSILON,conformPaintTriangles,PAINT_EPSILON,settleRoadPaint,roadPatchDecal} from '../road_surface_core.mjs';
{
const quad=(x0,y0,x1,y1,z)=>[x0,z(x0,y0),-y0,x1,z(x1,y0),-y0,x1,z(x1,y1),-y1,
 x0,z(x0,y0),-y0,x1,z(x1,y1),-y1,x0,z(x0,y1),-y1];
const roadZ=(x,y)=>3+x*.055+y*.04,walkZ=(x,y)=>roadZ(x,y)+.12;
const slope=makeSurfaceSampler([{kind:'road',positions:quad(0,-4,240,4,roadZ)},
 {kind:'walk',positions:quad(0,4,240,6,walkZ)},{kind:'walk',positions:quad(0,-6,240,-4,walkZ)}]);
assert.ok(Math.abs(slope.at(30,2).z-roadZ(30,2))<1e-8);
assert.equal(slope.at(30,5).kind,'walk');
assert.equal(slope.at(30,7),null);
const observed=[{id:'cover-observed',x:31,y:1,k:'manhole',src:'mapillary'},
 {id:'drain-observed',x:37,y:3.5,k:'drain',src:'mapillary'},
 {id:'misplaced',x:39,y:7,k:'manhole',src:'mapillary'},
 {id:'cross-curb',x:39,y:3.98,k:'drain',src:'mapillary'},
 {id:'duplicate',x:31.07,y:1,k:'manhole',src:'mapillary'}];
const f={kind:'road',tags:{highway:'residential'},points:[[0,0],[120,0],[240,0]]};
const args={mapped:observed,features:[f],bounds:[0,-7,240,7],sampler:slope,low:true};
const plan=planSurfaceDetails(args);
assert.ok(plan.some(f=>f.k==='manhole'&&!f.representative&&f.x===31&&f.y===1));
assert.ok(plan.some(f=>f.k==='drain'&&!f.representative&&f.x===37&&f.y===3.5));
assert.ok(!plan.some(f=>['misplaced','cross-curb','duplicate'].includes(f.id)));
assert.ok(plan.some(f=>f.k==='drain'&&f.representative&&f.support==='road'),'representative grate near actual road/walk edge');
assert.ok(plan.some(f=>f.k==='stain'&&f.representative));
assert.deepEqual(plan,planSurfaceDetails(args),'stable cosmetic placements');
assert.ok(plan.filter(f=>f.representative&&f.k==='manhole').length<=6);
assert.ok(plan.filter(f=>f.representative&&f.k==='drain').length<=6);
assert.ok(plan.filter(f=>f.k==='stain').length<=8);
const blocked=planSurfaceDetails({...args,blocked:()=>true});assert.equal(blocked.length,0);
assert.ok(planSurfaceDetails({...args,paint:()=>true}).every(f=>!f.representative),'never infer grime or cover on paint');
assert.ok(planSurfaceDetails({...args,mapped:[],features:[{...f,tags:{highway:'motorway'}}]}).length===0);
assert.ok(planSurfaceDetails({...args,mapped:[],features:[{...f,tags:{highway:'residential',bridge:'yes'}}]}).length===0);
const geom=conformSurfaceDetails(plan,slope);
assert.ok(geom.triangles>0&&geom.drawn.length===plan.length);
assert.equal(conformSurfaceDetails(plan,slope,{maxTriangles:0}).triangles,0,'hard tile triangle cap');
assert.ok(geom.uv.every(v=>v>=0&&v<=1));
for(let i=0;i<geom.pos.length;i+=3){
 const x=geom.pos[i],y=-geom.pos[i+2],z=geom.pos[i+1],ground=slope.at(x,y);
 assert.ok(ground&&Math.abs(z-ground.z-SURFACE_EPSILON)<1e-6,'every vertex rides exact sloped pavement triangle');
}
for(const p of geom.drawn)assert.equal(fixturePrism({...p,k:p.k}),null);
console.log('Flush photographed road decals: source positions, curb support, slope conformance, paint and bridge exclusion, deterministic visual caps, no collisions passed');

}

// Decoded photo uses a new texture identity on both the shared material and
// existing ground-light material clones. A flag on a stale texture is not
// enough to prove that the GPU samples the new art.
{
 const src=(await import('node:fs')).readFileSync(new URL('../road_surface3d.js',import.meta.url),'utf8');
 const f=src.slice(src.indexOf('function finishImage('),src.indexOf('function queueImage('));
 const run=new Function('THREE',f+`
 let disposed=false;let atlas={anisotropy:2,dispose(){disposed=true;}},bump=null,colorDone=false,normalDone=false,requestedNormal=false;
 const old=atlas,shared={map:old},clone={map:old},mesh={material:clone,parent:{parent:{}}};
 const materialMap=new Map([[true,shared]]),loadingMeshes=new Set([mesh]);
 finishImage('road-surface.webp',{naturalWidth:1024,naturalHeight:1024});return {disposed,shared,clone,old,atlas,loadingMeshes};`);
 const r=run({Texture:class{constructor(image){this.image=image;this.userData={};}},SRGBColorSpace:'srgb'});
 assert.ok(r.disposed&&r.shared.map===r.atlas&&r.clone.map===r.atlas&&r.old!==r.atlas&&r.atlas.userData.photo&&r.loadingMeshes.size===0);
 console.log('Decoded photo texture identity reaches existing ground-light clones; fallback disposed.');
}

// The paint follows both sides of the actual paved mesh diagonal, rather
// than the independent old 3cm raised road/crosswalk/airport planes.
{
 const p=new Float32Array([0,0,0,3,0,0,0,0,-3,3,0,0,3,.3,-3,0,0,-3]),sample=makeSurfaceSampler([{kind:'road',positions:p}]);
 const src=[.3,.19,-.3,2.8,.19,-1.5,1.6,.19,-2.8],uv=[0,0,1,0,0,1],o=conformPaintTriangles(src,uv,sample);
 assert.ok(o.triangles>=2,"paint clipped across pavement's actual diagonal");
 for(let i=0;i<o.pos.length;i+=3){const x=o.pos[i],y=-o.pos[i+2],z=o.pos[i+1];assert.ok(Math.abs(z-sample.at(x,y).z-PAINT_EPSILON)<1e-6,'1.5mm paint film, no raised stripe');}
 assert.ok(o.uv.every(v=>v>=-1e-5&&v<=1+1e-5),'original paint UV interpolation');
 assert.equal(conformPaintTriangles([8,0,0,9,0,0,8,0,-1],uv,sample).triangles,0,'no markings hanging outside paved receiver');
}

{ // No increased road paint triangle count or partial edge cracks.
 const road=makeSurfaceSampler([{kind:'road',positions:new Float32Array([0,0,0,4,0,0,0,0,-4,4,0,0,4,0,-4,0,0,-4])}]);
 const p=new Float32Array([1,.03,-1,2,.03,-1,1,.03,-2,2,.03,-1,5,.03,-1,1,.03,-2]);
 const r=settleRoadPaint(p,road);assert.equal(r.positions.length,p.length);assert.ok(Math.abs(r.positions[1]-PAINT_EPSILON)<1e-6);
 assert.equal(r.positions[4],p[4]);assert.equal(r.positions[7],p[7]);assert.equal(r.positions[10],p[10]);assert.equal(r.positions[16],p[16]);
 for(let i=0;i<p.length;i+=3){assert.equal(r.positions[i],p[i]);assert.equal(r.positions[i+2],p[i+2]);}
 assert.equal(r.settled,1,'unsupported neighboring triangle and its shared edge unchanged');
}

// Historic (fictional) oddity remains an exact paint-height decal: it cannot
// become a collision hole or cross a raised sidewalk, even on a sloped road.
{
 const z=(x,y)=>.03*x+.04*y,quad=(x0,y0,x1,y1,add)=>[x0,z(x0,y0)+add,-y0,x1,z(x1,y0)+add,-y0,x1,z(x1,y1)+add,-y1,x0,z(x0,y0)+add,-y0,x1,z(x1,y1)+add,-y1,x0,z(x0,y1)+add,-y1];
 const receiver=makeSurfaceSampler([{kind:'road',positions:quad(0,0,5,5,0)},{kind:'sidewalk',positions:quad(0,5,5,8,.12)}]);
 const patch=roadPatchDecal(2,4.7,.9,.21,receiver);assert.ok(patch.triangles>0&&patch.triangles<40);
 assert.ok(patch.uv.every(u=>u>=-1e-6&&u<=1+1e-6));
 for(let i=0;i<patch.pos.length;i+=3){const [x,h,ny]=patch.pos.slice(i,i+3),y=-ny;assert.ok(y<=5+1e-7);assert.ok(Math.abs(h-z(x,y)-PAINT_EPSILON)<1e-6);}
 assert.equal(roadPatchDecal(2,5.5,.9,.21,receiver),null,'no patch on sidewalk');
 assert.equal(roadPatchDecal(2,9,.9,.21,receiver),null,'no patch beyond existing pavement');
 console.log('Fictional historic pothole: original center on actual slope, millimetre grade, clipped road edge, no unsupported decal.');
}
