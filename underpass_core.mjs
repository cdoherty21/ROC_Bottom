// North Clinton Avenue public road underpass.  Public OSM geometry identifies two
// carriageways (1533889413, 367890751), and sidewalks (1236660477, 1236660480)
// as tunnel=yes / layer=-1. Existing native 2m ground measures the rail top,
// while both ends have measured roadway samples. The floor is an estimate
// between those samples, not a survey of the underground surface.
// Input source is never mutated; only the mapped corridor is cut in the render mesh.
const W0=[-1021.260,1165.903],W1=[-1038.932,1232.554],E0=[-1006.091,1173.223],E1=[-1024.689,1243.071];
const C0=[-1012.413,1167.6505],C1=[-1033.0205,1242.2195];
const mid=(w,e)=>[(w[0]+e[0])/2,(w[1]+e[1])/2];
const unit=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/d,(b[1]-a[1])/d];};
const U=unit(W0,E0),V=unit(W1,E1),axis=unit(C0,C1),L=Math.hypot(C1[0]-C0[0],C1[1]-C0[1]);
const offset=(p,u,d)=>[p[0]+u[0]*d,p[1]+u[1]*d];
// Both sidewalk and road source ways enter the same oblique span at
// different endpoint stations. Project the source side lines to the minimum
// and maximum public portal stations so no lane is cut short.
const station=p=>(p[0]-C0[0])*axis[0]+(p[1]-C0[1])*axis[1];
const start=Math.min(...[W0,E0,[-1008.080,1169.461],[-1016.746,1165.840]].map(station))-.35;
const end=Math.max(...[W1,E1,[-1029.289,1243.804],[-1036.752,1240.635]].map(station))+.35;
const atStation=(a,b,s)=>{const t=(s-station(a))/(station(b)-station(a));return a.map((v,k)=>v+(b[k]-v)*t);};
const A=atStation(W0,W1,start),B0=atStation(E0,E1,start),C=atStation(W0,W1,end),D=atStation(E0,E1,end);
const wallWest0=offset(A,U,-.9),wallWest1=offset(C,V,-.9),wallEast0=offset(B0,U,.9),wallEast1=offset(D,V,.9);
const walkWest0=offset(A,U,.9),walkWest1=offset(C,V,.9),walkEast0=offset(B0,U,-.9),walkEast1=offset(D,V,-.9);
export const NORTH_CLINTON={ring:[wallWest0,wallEast0,wallEast1,wallWest1],bands:[
 {kind:'sidewalk',ring:[wallWest0,walkWest0,walkWest1,wallWest1],lift:.28},
 {kind:'road',ring:[walkWest0,walkEast0,walkEast1,walkWest1],lift:.16},
 {kind:'sidewalk',ring:[walkEast0,wallEast0,wallEast1,walkEast1],lift:.28}
]};
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const contains=(ring,p)=>ring.every((a,i)=>cross(a,ring[(i+1)%ring.length],p)>=-1e-7);
const bounds=R=>[Math.min(...R.map(p=>p[0])),Math.min(...R.map(p=>p[1])),Math.max(...R.map(p=>p[0])),Math.max(...R.map(p=>p[1]))];
const B=bounds(NORTH_CLINTON.ring);
export function underpassIntersects(a,b,c,d){return a<=B[2]&&c>=B[0]&&b<=B[3]&&d>=B[1];}
// Measured native approaches: west south 2.66m / north 2.65m;
// east south 2.93m / north 2.72m. Use a shallow linear grade/crossfall
// between the measured portal sections, without lowering the rail deck.
export function underpassFloor(x,y){
 const t=Math.max(0,Math.min(1,((x-C0[0])*axis[0]+(y-C0[1])*axis[1])/L));
 const w=[W0[0]+(W1[0]-W0[0])*t,W0[1]+(W1[1]-W0[1])*t],e=[E0[0]+(E1[0]-E0[0])*t,E0[1]+(E1[1]-E0[1])*t];
 const dx=e[0]-w[0],dy=e[1]-w[1],s=Math.max(0,Math.min(1,((x-w[0])*dx+(y-w[1])*dy)/(dx*dx+dy*dy)));
 const left=2.66-.01*t,right=2.93-.21*t;return left+(right-left)*s;
}
export function underpassAt(x,y){if(!underpassIntersects(x,y,x,y)||!contains(NORTH_CLINTON.ring,[x,y]))return null;const band=NORTH_CLINTON.bands.find(b=>contains(b.ring,[x,y]))||NORTH_CLINTON.bands[1];return {z:underpassFloor(x,y)+band.lift,kind:band.kind};}
// Preserve original roof/rail top where the native mesh is clearly elevated
// over the mapped passage. A conservative visual underside is separate.
const clear=4.05;
export function underpassRoof(z,x,y){return z-underpassFloor(x,y)>=clear-1e-7;}
export function underpassSupport(x,y,top,reference=NaN){const road=underpassAt(x,y);if(!road)return null;return Number.isFinite(reference)&&Number.isFinite(top)&&underpassRoof(top,x,y)&&reference>=top-.65?top:road.z;}
function clip(poly,fn){const out=[];for(let i=0;i<poly.length;i++){
 const a=poly[i],b=poly[(i+1)%poly.length],u=fn(a),v=fn(b),inA=u>=-1e-9,inB=v>=-1e-9;
 if(inA)out.push(a);if(inA!==inB){const t=u/(u-v);out.push(a.map((x,j)=>x+(b[j]-x)*t));}
 }return out;
}
const area=p=>Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0))*.5;
const valid=p=>p.length>=3&&area(p)>1e-6;
const tris=p=>{const out=[];for(let i=1;i<p.length-1;i++)if(Math.abs(cross(p[0],p[i],p[i+1]))>1e-7)out.push([p[0],p[i],p[i+1]]);return out;};
export function underpassClip(tri){
 const a=bounds(tri);if(!underpassIntersects(...a))return {outside:[tri],roof:[],walls:[]};
 const ring=NORTH_CLINTON.ring,out=[];let inside=tri;
 for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length],fn=v=>cross(p,q,v);
  const rest=clip(inside,v=>-fn(v));if(valid(rest))out.push(...tris(rest));
  inside=clip(inside,fn);if(!valid(inside))return {outside:[tri],roof:[],walls:[]};
 }
 const roof=tri[0].length===3?tris(clip(inside,p=>p[2]-underpassFloor(p[0],p[1])-clear)):[];
 const walls=[];
 // Only longitudinal sides, not the two vehicle/pedestrian portals.
 if(tri[0].length===3)for(let k=0;k<inside.length;k++){
  const p=inside[k],q=inside[(k+1)%inside.length];if(Math.hypot(q[0]-p[0],q[1]-p[1])<1e-6)continue;
  for(const i of [1,3]){const a=ring[i],b=ring[(i+1)%4],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.abs(cross(a,b,p))/d<1e-5&&Math.abs(cross(a,b,q))/d<1e-5)walls.push([p,q]);}
 }
 return {outside:out,roof,walls};
}
export function underpassBands(x0,y0,x1,y1){if(!underpassIntersects(x0,y0,x1,y1))return [];
 return NORTH_CLINTON.bands.map(b=>{const [a,d,e,f]=b.ring,triangles=[],steps=Math.ceil(L/2),lerp=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
  for(let i=0;i<steps;i++){
   const s=i/steps,t=(i+1)/steps;let p=[lerp(a,f,s),lerp(d,e,s),lerp(d,e,t),lerp(a,f,t)];
   for(const side of [a=>a[0]-x0,a=>x1-a[0],a=>a[1]-y0,a=>y1-a[1]])p=clip(p,side);
   triangles.push(...tris(p));
  }return {...b,triangles};
 }).filter(b=>b.triangles.length);
}
export function underpassUnderside(x,y){return underpassFloor(x,y)+clear-.25;}
