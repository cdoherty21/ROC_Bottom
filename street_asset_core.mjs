// Pure visual placement: no changes to traffic routing, signal phases or building generation.
import {COUNTY_SIGNALS} from './county_signals.mjs';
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
 for(const {n,s} of claims.values())matches.set(n.k,s);
 return matches;
}
export function approach(e){
 const a=e.pts.at(-2),b=e.pts.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
 const dx=(b[0]-a[0])/l,dy=(b[1]-a[1])/l;
 return {dx,dy,dir:Math.abs(dx)>Math.abs(dy)?dx>0?'EB':'WB':dy>0?'NB':'SB',heading:Math.atan2(-dx,dy)};
}
// Pair span-wire supports only when the inventory explicitly says span wire and
// exactly two supports exist; do not invent the connections for multi-span sites.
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
   const p=eligible[0];
   // Arm endpoint is a visual estimate over the approach lane, anchored at surveyed pole.
   const x=n.x+a.dy*1.7+a.dx*5,y=n.y-a.dx*1.7+a.dy*5;
   const length=Math.hypot(x-p.x,y-p.y);
   if(length<1||length>24)return null;
   plans.push({kind:'mast',pole:p,x,y,e,heading:a.heading});used.add(p.id);
  }else if(wire.length===2&&wire.some(p=>p.dirs.includes(a.dir))){
   const [p,q]=wire,L2=(q.x-p.x)**2+(q.y-p.y)**2;
   if(L2<25||L2>65**2)return null;
   // Projection of the travel lane onto the cable. Exact head distances are not in GIS.
   const x=n.x+a.dy*1.7,y=n.y-a.dx*1.7;
   const t=Math.max(.12,Math.min(.88,((x-p.x)*(q.x-p.x)+(y-p.y)*(q.y-p.y))/L2));
   const hx=p.x+t*(q.x-p.x),hy=p.y+t*(q.y-p.y);
   if(Math.hypot(hx-x,hy-y)>16)return null;
   plans.push({kind:'wire',pole:p,x:hx,y:hy,t,e,heading:a.heading});used.add(p.id);used.add(q.id);
  }else return null;
 }
 // Keep actual poles only, avoiding a second generic signal at a surveyed location.
 return plans.length?{site,poles:poles.filter(p=>used.has(p.id)),wire:plans.some(p=>p.kind==='wire')?wire:[],heads:plans}:null;
}
