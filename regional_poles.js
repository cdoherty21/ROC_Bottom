// Small spatially indexed visual layer of ordinary public roadside pole points.
// Their real service/owner/connection is unknown. Coordinates are immutable.
import {OSM_VISIBLE_POLES, OSM_POLE_SOURCE} from './osm_visible_poles.js?v=5abae64f22';
const SIZE=256;
export const REGIONAL_POLE_BUDGET=Object.freeze({low:32,auto:64});
const tile=(x,y)=>[Math.floor(x/SIZE),Math.floor(y/SIZE)];
const index=new Map();
for(const p of OSM_VISIBLE_POLES){
 const k=tile(p.x,p.y).join(':');
 if(!index.has(k))index.set(k,[]);
 index.get(k).push(p);
}
export const ordinaryRoadType=type=>['residential','living_street','unclassified','tertiary','secondary','primary'].includes(type);
export function regionalPoleCandidates(bounds,existing,{low=true,accept=()=>false}={}){
 const [x0,y0,x1,y1]=bounds,out=[];
 for(let i=Math.floor(x0/SIZE);i<=Math.floor((x1-1e-6)/SIZE);i++)for(let j=Math.floor(y0/SIZE);j<=Math.floor((y1-1e-6)/SIZE);j++){
   const eligible=[];
   for(const p of index.get(i+':'+j)||[]){
     if(p.x<x0||p.x>=x1||p.y<y0||p.y>=y1)continue;
     if(existing.some(q=>q.id===p.id||Math.hypot(p.x-q.x,p.y-q.y)<(q.k==='power_pole'?3:.6)))continue;
     if(accept(p))eligible.push(p);
   }
   out.push(...eligible.slice(0,low?REGIONAL_POLE_BUDGET.low:REGIONAL_POLE_BUDGET.auto));
 }
 return out;
}
export function regionalPoleSourceStats(){return {source:OSM_POLE_SOURCE,sourcePoints:OSM_VISIBLE_POLES.length,tileCount:index.size};}
