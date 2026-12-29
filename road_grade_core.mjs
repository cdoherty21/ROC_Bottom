// Pure bridge geometry and grade selection, shared by visual and collision code.
export function spanProjection(sp,x,y){
 let best=null;
 for(let i=1;i<sp.pts.length;i++){
  const [ax,ay,az]=sp.pts[i-1],[bx,by,bz]=sp.pts[i],dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy||1;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L2)),d=Math.hypot(x-ax-dx*t,y-ay-dy*t);
  if(!best||d<best.d)best={d,z:az+(bz-az)*t,end:(i===1&&t===0)||(i===sp.pts.length-1&&t===1)};
 }
 return best;
}
// A barrier/rail/covered skyway is not another drivable road. Do not teleport up
// to a deck just because its XY footprint overlaps the player's lower road.
export function reachableDeck(spans,x,y,z,kinds,sourceId=null){
 let top=null;
 for(const sp of spans){
  if(!kinds.includes(sp.kind)||sourceId&&!sp.ids?.includes(sourceId))continue;
  const s=spanProjection(sp,x,y);
  if(s&&s.d<=sp.half&&z>s.z-2.2&&(top===null||s.z>top))top=s.z;
 }
 return top;
}
// Same joined deck boundary at a turn for adjacent strip faces (clamped miter).
export function bridgeNormal(points,i){
 const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return [-dy/L,dx/L]};
 const a=normal(points[Math.max(0,i-1)],points[i]===points[0]?points[1]:points[i]);
 if(i===0)return a;
 if(i===points.length-1)return a;
 const b=normal(points[i],points[i+1]),sx=a[0]+b[0],sy=a[1]+b[1],n=Math.hypot(sx,sy);
 if(n<1e-6)return b;
 const nx=sx/n,ny=sy/n,scale=1/Math.max(.5,nx*b[0]+ny*b[1]);
 return [nx*scale,ny*scale];
}
