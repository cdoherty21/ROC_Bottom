import {STORY_INTERIORS,interiorFloor,interiorBlocked} from './story_interior_core.mjs';
// Source registration: existing fictional RSF exterior, NYS building footprint,
// source-authored public front door (not a staff entrance or loading-door plan).
export const RSF=Object.freeze({id:'nys-building-6580751',origin:[-90.31,1996.07],angle:64.6194*Math.PI/180,offset:[9.9,1.3],floor:2.96,door:18.9});
const c=Math.cos(RSF.angle),s=Math.sin(RSF.angle),scale=.73,base=STORY_INTERIORS.depot;
const rect=r=>({...r,z:r.z*scale,d:r.d*scale,...(r.h?{h:Math.min(4.12,r.h)}:{}),...(r.ceilingHeight?{ceilingHeight:4.12}:{})});
const point=t=>({...t,z:t.z*scale,...(t.actor?{actor:{...t.actor,z:t.actor.z*scale}}:{}),...(t.item?{item:{...t.item,z:t.item.z*scale}}:{})});
const side=(x,w)=>({x,z:0,w,d:.2,y:0,h:4.12,type:'wall'});
// The old authored set is compressed only along depth to fit wholly within the
// documented exterior polygon. Original arrangement/mission IDs are retained.
export const DEPOT_LAYOUT={...base,depth:base.depth*scale,height:4.12,
 entry:point(base.entry),floors:base.floors.map(rect),walls:[side(3.925,7.85),side(14.075,7.85),...base.walls.slice(1).map(rect)],
 obstacles:base.obstacles.map(rect),targets:Object.fromEntries(Object.entries(base.targets).map(([k,v])=>[k,point(v)]))};
export const toDepotWorld=(x,z)=>{const u=x+RSF.offset[0],v=z+RSF.offset[1];return[RSF.origin[0]+u*c-v*s,RSF.origin[1]+u*s+v*c];};
export const toDepotLocal=(x,y)=>{const a=x-RSF.origin[0],b=y-RSF.origin[1];return[a*c+b*s-RSF.offset[0],-a*s+b*c-RSF.offset[1]];};
export const depotEntry=toDepotWorld(9,-2.30);
export const depotRoom=(x,z)=>x>=0&&x<=18&&z>=0&&z<=DEPOT_LAYOUT.depth;
export const depotVestibule=(x,z)=>Math.abs(x-9)<=1.15&&z>=-2.3&&z<=.25;
export function depotFloor(x,y,z,ready=true){
 if(!ready||z<RSF.floor-1.4||z>RSF.floor+4.2)return null;
 const [u,v]=toDepotLocal(x,y);if(depotRoom(u,v))return RSF.floor;
 if(depotVestibule(u,v))return RSF.floor+.18*Math.min(0,v)/2.3;
 return null;
}
export function depotBlocked(x,y,z,hidden=[]){
 const [u,v]=toDepotLocal(x,y);if(u<-.5||u>18.5||v< -2.7||v>DEPOT_LAYOUT.depth+.5||z<RSF.floor-.35||z>RSF.floor+4.15)return null;
 if(depotVestibule(u,v))return Math.abs(u-9)>.80||z>RSF.floor+2.2;
 if(!depotRoom(u,v))return true;
 return interiorBlocked(DEPOT_LAYOUT,u,v,z-.05-RSF.floor,{radius:.36,height:.15,hidden});
}
export function depotTarget(plan,ctx,ready){
 if(plan?.id!=='depot')return null;
 const [u,v]=toDepotLocal(ctx.x,ctx.y);
 if(!ready||!depotRoom(u,v))return{x:depotEntry[0],y:depotEntry[1],site:{label:'RSF public entrance',heading:RSF.angle+Math.PI/2},interiorEntrance:'depot',physicalEntrance:true};
 const t=point(plan.target),w=toDepotWorld(t.x,t.z),map=q=>{if(!q)return null;const [x,y]=toDepotWorld(q.x,q.z);return{...q,x,z:-y,y:RSF.floor+q.y};};
 return{x:w[0],y:w[1],z:RSF.floor+t.y,site:{label:'RSF equipment staging',heading:RSF.angle+Math.PI/2},inside:true,physical:true,actor:map(t.actor),item:map(t.item)};
}
// Public double-leaf geometry: 18 source far pane/frame quads, 12 handle
// quads in near LOD. Match counts and bounds fail closed before mutation.
export function cutDepotDoor(p,part){
 const matches=[];for(let i=0;i<p.length;i+=12){let b=[];for(let k=0;k<3;k++){const v=[p[i+k],p[i+3+k],p[i+6+k],p[i+9+k]];b.push(Math.min(...v),Math.max(...v));}
 if(part==='far'&&b[0]>=17.65&&b[1]<=20.15&&b[2]>=.72&&b[3]<=2.95&&b[4]>=-1.45&&b[5]<=-1.12)matches.push(i);
 if(part==='near'&&b[0]>=18.75&&b[1]<=19.05&&b[2]>=1.54&&b[3]<=1.96&&b[4]>=-1.225&&b[5]<=-1.175)matches.push(i);}
 if(matches.length!==(part==='far'?18:12))return false;
 for(const i of matches)for(let j=3;j<12;j++)p[i+j]=p[i+j%3];return true;
}
export function completedDepotItems(story){
 const done=new Set(),m=story?.story?.mission,s=story?.story?.state;if(!s)return done;const current=m?.id??6;
 for(const [key,t] of Object.entries(DEPOT_LAYOUT.targets)){const a=key.split(':').map(Number);if(a.length===3&&t.item?.id&&(current>a[0]||current===a[0]&&s.active&&(s.step>a[1]||s.step===a[1]&&s.work>a[2])))done.add(t.item.id);}
 return done;
}
