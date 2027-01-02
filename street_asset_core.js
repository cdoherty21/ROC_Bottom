// Pure visual placement: no changes to traffic routing, signal phases or building generation.
import {COUNTY_SIGNALS} from './county_signals.js?v=5abae64f22';
import {MAPILLARY_STREET_POINTS} from './mapillary_street_points.js?v=5abae64f22';
import {MAPILLARY_SIGNAL_HEADS} from './mapillary_signal_heads.js?v=5abae64f22';
const hypot=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cells=new Map(), key=(x,y)=>Math.floor(x/64)+':'+Math.floor(y/64);
for(const s of COUNTY_SIGNALS){const k=key(s.x,s.y);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(s);}
export function candidates(x,y){
 const out=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)out.push(...(cells.get(key(x+i*64,y+j*64))||[]));
 return out;
}
// Only unambiguous nearby inventory records, one record per graph node and vice versa.
// A missing or ambiguous record never removes working game controls.
export function matchCountySignals(graph,control){
 const nodes=[...graph.nodes.values()].filter(n=>control(n)?.kind==='signal');
 const matches=new Map(), claims=new Map();
 for(const n of nodes){
  const choices=candidates(n.x,n.y).map(s=>[hypot(n,s),s]).filter(([d])=>d<=24).sort((a,b)=>a[0]-b[0]);
  if(!choices.length||choices[1]&&choices[1][0]-choices[0][0]<5)continue;
  const [d,s]=choices[0];const previous=claims.get(s.id);
  if(!previous||d<previous.d)claims.set(s.id,{d,n,s});
 }
 const usedPoles=new Set();
 for(const {n,s} of [...claims.values()].sort((a,b)=>a.d-b.d)){
  if(s.poles.some(p=>usedPoles.has(p.id)))continue;
  matches.set(n.k,s);for(const p of s.poles)usedPoles.add(p.id);
 }
 return matches;
}
export function approach(e){
 const a=e.pts.at(-2),b=e.pts.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
 const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;
 return {dx,dy,dir:Math.abs(dx)>Math.abs(dy)?dx>0?'EB':'WB':dy>0?'NB':'SB',heading:Math.atan2(-dx,dy)};
}
// Public inventory gives pole bases and support type, not individual head coordinates.
// Align inferred heads to the actual mapped lane and support geometry. Never move
// source poles, invent a second wire pair, or claim measured cable height.
const LANE_OFFSET=1.45;
const lanePoint=(n,a,offset=LANE_OFFSET)=>({x:n.x+a.dy*offset,y:n.y-a.dx*offset});
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
const wirePoint=(p,q,t)=>({x:p.x+t*(q.x-p.x),y:p.y+t*(q.y-p.y),t});
export function wireLanePoint(p,q,n,a,offset=LANE_OFFSET){
 const lane=lanePoint(n,a,offset),vx=q.x-p.x,vy=q.y-p.y,L2=vx*vx+vy*vy;
 if(L2<25||L2>65**2)return null;
 const den=cross(vx,vy,a.dx,a.dy);
 // Prefer the intersection of the cable and lane line to orthogonal projection
 // of the junction centre. This puts the head over the correct travelling lane.
 if(Math.abs(den)>Math.sqrt(L2)*.18){
  const t=cross(lane.x-p.x,lane.y-p.y,a.dx,a.dy)/den;
  if(t>=.08&&t<=.92){
   const h=wirePoint(p,q,t);
   if(hypot(h,lane)<=22)return {...h,placement:'lane-intersection'};
  }
 }
 // Uncertain/near-parallel geometry: retain bounded prior visual approximation.
 const t=Math.max(.12,Math.min(.88,((lane.x-p.x)*vx+(lane.y-p.y)*vy)/L2));
 const h=wirePoint(p,q,t);
 return hypot(h,lane)<=16?{...h,placement:'estimated-projection'}:null;
}
function mastLanePoint(p,n,a,offset=LANE_OFFSET){
 const lane=lanePoint(n,a,offset),along=(p.x-lane.x)*a.dx+(p.y-lane.y)*a.dy;
 const h={x:lane.x+a.dx*along,y:lane.y+a.dy*along};
 const L=hypot(p,h);
 // Normally the mast crosses the approach at the longitudinal position of
 // its actual base; very unusual alignments retain the old bounded estimate.
 if(Math.abs(along)<=26 && L>=1&&L<=24)return {...h,placement:'lane-perpendicular'};
 const prior={x:lane.x+a.dx*5,y:lane.y+a.dy*5};
 return hypot(p,prior)>=1&&hypot(p,prior)<=24?{...prior,placement:'estimated-diagonal'}:null;
}
export function polePlan(site,n){
 if(!site)return null;
 const poles=site.poles.filter(p=>hypot(p,n)<55);
 const wire=poles.filter(p=>p.type==='wire'),mast=poles.filter(p=>p.type==='mast');
 if(wire.length!==0&&wire.length!==2)return null;
 const plans=[],used=new Set();
 for(const e of n.in){
  const a=approach(e);
  const eligible=mast.filter(p=>p.dirs.includes(a.dir)).sort((p,q)=>hypot(p,n)-hypot(q,n));
  if(eligible.length){
   const p=eligible[0],h=mastLanePoint(p,n,a);
   if(!h)return null;
   // Two heads serving this direction: place the extra toward the other
   // lane centre, not arbitrarily near the sidewalk/pole.
   const repeat=p.heads>=2*Math.max(1,p.dirs.length);
   const extra=repeat?mastLanePoint(p,n,a,-LANE_OFFSET):null;
   const repeatPoint=extra&&hypot(h,extra)>1?extra:null;
   const armEnd=repeatPoint&&hypot(p,repeatPoint)>hypot(p,h)?repeatPoint:h;
   plans.push({kind:'mast',pole:p,...h,e,heading:a.heading,repeat:!!repeatPoint,repeatPoint,armEnd});used.add(p.id);
  }else if(wire.length===2&&wire.some(p=>p.dirs.includes(a.dir))){
   const [p,q]=wire,h=wireLanePoint(p,q,n,a);
   if(!h)return null;
   plans.push({kind:'wire',pole:p,...h,e,heading:a.heading});used.add(p.id);used.add(q.id);
  }else return null;
 }
 const wireHeads=plans.filter(p=>p.kind==='wire');
 // Counts may be duplicated at both supports; don't sum them. Only add an
 // estimated second head where it fits the recorded count and does not overlap.
 if(wireHeads.length&&Math.max(...wire.map(p=>p.heads||0))>=wireHeads.length*2){
  const [p,q]=wire,L=hypot(p,q);
  for(const h of wireHeads){
   const a=approach(h.e),half=h.e.half||4.5;
   const present=[...wireHeads,...wireHeads.map(v=>v.repeatPoint).filter(Boolean)];
   // A second head may serve a different lane. Pick a non-overlapping
   // candidate over the carriageway, with documented estimated placement.
   const candidates=[Math.min(half-.5,3.15),0,-LANE_OFFSET,-Math.min(half-.5,3.15)]
    .map(offset=>wireLanePoint(p,q,n,a,offset))
    .filter(pt=>pt&&pt.placement==='lane-intersection'&&Math.abs(pt.t-h.t)*L<=5&&present.every(v=>Math.abs(v.t-pt.t)*L>=.72));
   const extra=candidates[0];
   if(extra){h.repeatPoint=extra;h.repeat=true;}
  }
 }
 return plans.length?fitObservedHeads({site,poles:poles.filter(p=>used.has(p.id)),wire:wireHeads.length?wire:[],heads:plans}):null;
}
// Triangulated observations support the horizontal head location only if a
// unique predicted head is close AND the point agrees with the actual support
// line. Don't transfer ambiguous or far-away observations across intersections.
const headEvidenceCells=new Map();
for(const pt of MAPILLARY_SIGNAL_HEADS){
 const q=key(pt.x,pt.y);if(!headEvidenceCells.has(q))headEvidenceCells.set(q,[]);headEvidenceCells.get(q).push(pt);
}
function evidenceNear(site){
 const out=[];
 for(let i=Math.floor((site.x-35)/64);i<=Math.floor((site.x+35)/64);i++)
  for(let j=Math.floor((site.y-35)/64);j<=Math.floor((site.y+35)/64);j++)
   for(const p of headEvidenceCells.get(i+':'+j)||[]){
    const sites=candidates(p.x,p.y).map(s=>[hypot(s,p),s]).filter(([d])=>d<=35).sort((a,b)=>a[0]-b[0]);
    if(sites[0]?.[1].id===site.id&&(!sites[1]||sites[1][0]-sites[0][0]>=5))out.push(p);
   }
 return out;
}
export function fitObservedHeads(plan,observations=evidenceNear(plan.site)){
 const slots=plan.heads.flatMap(h=>[{h,point:h},...(h.repeatPoint?[{h,point:h.repeatPoint}]:[])]);
 const proposals=[];
 for(const pt of observations){
  if(!Number.isFinite(pt.x)||!Number.isFinite(pt.y))continue;
  const choices=slots.map(slot=>({slot,d:hypot(slot.point,pt)})).sort((a,b)=>a.d-b.d);
  if(!choices.length||choices[0].d>1.8||choices[1]&&choices[1].d-choices[0].d<.7)continue;
  const {slot,d}=choices[0],h=slot.h,[p,q]=h.kind==='wire'?plan.wire:[h.pole,h.armEnd];
  if(!p||!q)continue;
  const vx=q.x-p.x,vy=q.y-p.y,L2=vx*vx+vy*vy;
  if(L2<1)continue;
  const t=((pt.x-p.x)*vx+(pt.y-p.y)*vy)/L2;
  if(t<.08||t>(h.kind==='wire'?.92:1))continue;
  const pos={x:p.x+t*vx,y:p.y+t*vy};
  if(hypot(pos,pt)>.55)continue;
  if(slots.some(s=>s!==slot&&hypot(s.point,pos)<.65))continue;
  proposals.push({slot,pt,pos,t,d});
 }
 const seen=new Set();
 for(const v of proposals.sort((a,b)=>a.d-b.d)){
  if(seen.has(v.slot)||proposals.some(q=>q!==v&&q.slot===v.slot&&Math.abs(q.d-v.d)<.5))continue;
  if(slots.some(s=>s!==v.slot&&hypot(s.point,v.pos)<.65))continue;
  Object.assign(v.slot.point,v.pos,{placement:'mapillary-supported',evidenceId:v.pt.id});
  if(v.slot.h.kind==='wire')v.slot.point.t=v.t;
  seen.add(v.slot);
 }
 return plan;
}
// A road-class heuristic used to label some real signalized intersections as
// STOP junctions. Only promote a complete, unambiguous multi-axis municipal
// match with physical vehicle heads. Pedestrian-only and unknown sites keep
// their existing simulation. This remains fictional game signal timing.
export function verifiedVehicleSite(plan){
 if(!plan||/\b(PED|SCHOOL|RRFB|FLASHER)\b/i.test(plan.site.name||''))return false;
 const headings=plan.heads.map(h=>approach(h.e));
 return plan.poles.some(p=>Number(p.heads)>0)&&headings.some(a=>headings.some(b=>Math.abs(cross(a.dx,a.dy,b.dx,b.dy))>.6));
}

const pointCells=new Map();
for(const f of MAPILLARY_STREET_POINTS){
 const k=key(f.x,f.y);if(!pointCells.has(k))pointCells.set(k,[]);pointCells.get(k).push(f);
}
export function observedAt(x,y,r=8,kind=null){
 const found=[];
 for(let i=Math.floor((x-r)/64);i<=Math.floor((x+r)/64);i++)for(let j=Math.floor((y-r)/64);j<=Math.floor((y+r)/64);j++)
  for(const p of pointCells.get(i+':'+j)||[])if((!kind||kind===p.k)&&Math.hypot(p.x-x,p.y-y)<=r)found.push(p);
 return found;
}
export function mergedPoints(existing,bounds){
 const [x0,y0,x1,y1]=bounds,inside=p=>p.x>=x0&&p.x<x1&&p.y>=y0&&p.y<y1;
 const near=observedAt((x0+x1)/2,(y0+y1)/2,Math.hypot(x1-x0,y1-y0)/2+3);
 // Official municipal exterior records, when supplied by a verified importer,
 // take priority over nearby triangulated sighting/OSM duplicates. Include
 // sources just outside the cell for seam deduplication; never reposition them.
 const official=existing.filter(p=>p.src==='dataroc'),nearOfficial=(p,q)=>q.k===p.k&&Math.hypot(p.x-q.x,p.y-q.y)<(['lamp','power_pole'].includes(p.k)?1.25:.85);
 const matches=(p,q)=>q.k===p.k&&Math.hypot(p.x-q.x,p.y-q.y)<(['manhole','drain'].includes(p.k)?.8:2);
 const observed=near.filter(p=>!official.some(q=>nearOfficial(p,q)));
 const seen=observed.filter(inside);
 return [...official.filter(inside),...seen,...existing.filter(p=>p.src!=='dataroc'&&inside(p)&&!official.some(q=>nearOfficial(p,q))&&!observed.some(q=>matches(p,q)))];
}
