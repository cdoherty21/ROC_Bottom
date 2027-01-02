// North Clinton Avenue public road underpass.  Public OSM geometry identifies two
// carriageways (1533889413, 367890751), and sidewalks (1236660477, 1236660480)
// as tunnel=yes / layer=-1. Existing native 2m ground measures the rail top,
// while both ends have measured roadway samples. The floor is an estimate
// between those samples, not a survey of the underground surface.
// Input source is never mutated; only the mapped corridor is cut in the render mesh.
const W0=[-1021.260,1165.903],W1=[-1038.932,1232.554],E0=[-1006.091,1173.223],E1=[-1024.689,1243.071];
const C0=[-1012.413,1167.6505],C1=[-1033.0205,1242.2195];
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
const U0=unit(A,B0),U1=unit(C,D);
const wallWest0=offset(A,U0,-.9),wallWest1=offset(C,U1,-.9),wallEast0=offset(B0,U0,.9),wallEast1=offset(D,U1,.9);
const walkWest0=offset(A,U0,.9),walkWest1=offset(C,U1,.9),walkEast0=offset(B0,U0,-.9),walkEast1=offset(D,U1,-.9);
// Public west approach footway 1236660478 is a direct continuation. Its
// centreline at six metres south has a measured 3.12m value; the final ~4m
// jumps to 5.99m as the LiDAR catches the adjacent elevated bank. Correct
// only its original 1.8m strip, retaining the rest of the measured slope.
const approachEnd=offset(W0,unit(W1,W0),6),approachRing=[offset(approachEnd,U0,-.9),offset(approachEnd,U0,.9),walkWest0,wallWest0];
export const NORTH_CLINTON={ring:[wallWest0,wallEast0,wallEast1,wallWest1],approach:approachRing,bands:[
 {kind:'sidewalk',ring:[wallWest0,walkWest0,walkWest1,wallWest1],lift:.28},
 {kind:'road',ring:[walkWest0,walkEast0,walkEast1,walkWest1],lift:.16},
 {kind:'sidewalk',ring:[walkEast0,wallEast0,wallEast1,walkEast1],lift:.28},
 {kind:'sidewalk',ring:approachRing,lift:.28}
]};
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const contains=(ring,p)=>ring.every((a,i)=>cross(a,ring[(i+1)%ring.length],p)>=-1e-7);
const bounds=R=>[Math.min(...R.map(p=>p[0])),Math.min(...R.map(p=>p[1])),Math.max(...R.map(p=>p[0])),Math.max(...R.map(p=>p[1]))];
// Five public source railway tracks cross the tunnel; the outer pair of
// locally straight source lines bound their covered envelope. Use just this
// envelope with a small rail-bed shoulder. The original rail network stays
// unchanged; bridge architecture within the envelope is representative.
const crossVec=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const crossing=(a,b,c,d)=>{const r=sub(b,a),v=sub(d,c),u=crossVec(sub(c,a),v)/crossVec(r,v);return offset(a,r,u);};
const south=[[-1032.85,1181.18],[-1008.72,1198.05]],north=[[-1040.97,1228.95],[-1017.98,1245.03]];
const westDir=unit(wallWest0,wallWest1),eastDir=unit(wallEast0,wallEast1);
const roofRing=[
 offset(crossing(wallWest0,wallWest1,...south),westDir,-2),
 offset(crossing(wallEast0,wallEast1,...south),eastDir,-2),
 offset(crossing(wallEast0,wallEast1,...north),eastDir,2),
 offset(crossing(wallWest0,wallWest1,...north),westDir,2)
];
NORTH_CLINTON.roof=roofRing;
const B=bounds([...NORTH_CLINTON.ring,...approachRing]);
export function underpassIntersects(a,b,c,d){return a<=B[2]&&c>=B[0]&&b<=B[3]&&d>=B[1];}
// Measured native approaches: west south 2.66m / north 2.65m;
// east south 2.93m / north 2.72m. Use a shallow linear grade/crossfall
// between the measured portal sections, without lowering the rail deck.
function mainFloor(x,y){
 const t=Math.max(0,Math.min(1,((x-C0[0])*axis[0]+(y-C0[1])*axis[1])/L));
 const w=[W0[0]+(W1[0]-W0[0])*t,W0[1]+(W1[1]-W0[1])*t],e=[E0[0]+(E1[0]-E0[0])*t,E0[1]+(E1[1]-E0[1])*t];
 const dx=e[0]-w[0],dy=e[1]-w[1],s=Math.max(0,Math.min(1,((x-w[0])*dx+(y-w[1])*dy)/(dx*dx+dy*dy)));
 const left=2.66-.01*t,right=2.93-.21*t;return left+(right-left)*s;
}
export function underpassFloor(x,y){const base=mainFloor(x,y);if(!contains(approachRing,[x,y]))return base;const p=[x,y],n=cross(approachRing[2],approachRing[3],p)/Math.hypot(approachRing[2][0]-approachRing[3][0],approachRing[2][1]-approachRing[3][1]),s=cross(approachRing[0],approachRing[1],p)/Math.hypot(approachRing[0][0]-approachRing[1][0],approachRing[0][1]-approachRing[1][1]);const t=Math.max(0,Math.min(1,n/Math.max(1e-9,n+s)));return base+(3.12-base)*t;}
export function underpassAt(x,y){if(!underpassIntersects(x,y,x,y))return null;const band=NORTH_CLINTON.bands.find(b=>contains(b.ring,[x,y]));return band?{z:underpassFloor(x,y)+band.lift,kind:band.kind}:null;}
// The envelope has a continuous soffit under the existing five-track span.
// Preserve every higher native top sample; bridge small unsupported gaps
// only inside the source rail-bed envelope. No gap filling elsewhere.
const clear=4.05;
export function underpassRoof(z,x,y){return contains(roofRing,[x,y])&&z-underpassFloor(x,y)>=clear-1e-7;}
export function underpassRoofTop(x,y,z){return contains(roofRing,[x,y])?Math.max(z,underpassFloor(x,y)+clear):null;}
export function underpassRoofEdge(a,b){for(const i of [0,2]){const p=roofRing[i],q=roofRing[(i+1)%4],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(Math.abs(cross(p,q,a))/L<1e-5&&Math.abs(cross(p,q,b))/L<1e-5)return true;}return false;}
export function underpassSupport(x,y,top,reference=NaN){const road=underpassAt(x,y);if(!road)return null;const roof=Number.isFinite(top)?underpassRoofTop(x,y,top):null;return roof!==null&&Number.isFinite(reference)&&reference>=roof-.65?roof:road.z;}
function clip(poly,fn){const out=[];for(let i=0;i<poly.length;i++){
 const a=poly[i],b=poly[(i+1)%poly.length],u=fn(a),v=fn(b),inA=u>=-1e-9,inB=v>=-1e-9;
 if(inA)out.push(a);if(inA!==inB){const t=u/(u-v);out.push(a.map((x,j)=>x+(b[j]-x)*t));}
 }return out;
}
const area=p=>Math.abs(p.reduce((s,a,i)=>s+a[0]*p[(i+1)%p.length][1]-a[1]*p[(i+1)%p.length][0],0))*.5;
const valid=p=>p.length>=3&&area(p)>1e-6;
const tris=p=>{const out=[];for(let i=1;i<p.length-1;i++)if(Math.abs(cross(p[0],p[i],p[i+1]))>1e-7)out.push([p[0],p[i],p[i+1]]);return out;};
function splitRegion(tri,ring){
 const out=[];let inside=tri;
 for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length],fn=v=>cross(p,q,v);
  const rest=clip(inside,v=>-fn(v));if(valid(rest))out.push(...tris(rest));
  inside=clip(inside,fn);if(!valid(inside))return {outside:[tri],inside:[]};
 }
 return {outside:out,inside};
}
function sideEdges(inside,ring){
 const walls=[];
 for(let k=0;k<inside.length;k++){
  const p=inside[k],q=inside[(k+1)%inside.length];if(Math.hypot(q[0]-p[0],q[1]-p[1])<1e-6)continue;
  for(const i of [1,3]){const a=ring[i],b=ring[(i+1)%4],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.abs(cross(a,b,p))/d<1e-5&&Math.abs(cross(a,b,q))/d<1e-5)walls.push([p,q]);}
 }
 return walls;
}
export function underpassClip(tri){
 if(!underpassIntersects(...bounds(tri)))return {outside:[tri],roof:[],walls:[]};
 const main=splitRegion(tri,NORTH_CLINTON.ring),outside=[],walls=[],roof=[];
 for(const t of main.outside){const a=splitRegion(t,approachRing);outside.push(...a.outside);if(tri[0].length===3)walls.push(...sideEdges(a.inside,approachRing));}
 if(tri[0].length===3){
  walls.push(...sideEdges(main.inside,NORTH_CLINTON.ring));
  let p=main.inside;
  for(let i=0;i<4;i++){const a=roofRing[i],b=roofRing[(i+1)%4];p=clip(p,v=>cross(a,b,v));if(!valid(p))break;}
  if(valid(p))roof.push(...tris(p.map(([x,y,z])=>[x,y,underpassRoofTop(x,y,z)??z])));
 }
 return {outside,roof,walls};
}
function bandTriangles(b,x0,y0,x1,y1){const [a,d,e,f]=b.ring,triangles=[],steps=Math.max(1,Math.ceil(Math.max(Math.hypot(f[0]-a[0],f[1]-a[1]),Math.hypot(e[0]-d[0],e[1]-d[1]))/2)),lerp=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
 for(let i=0;i<steps;i++){
   const s=i/steps,t=(i+1)/steps;let p=[lerp(a,f,s),lerp(d,e,s),lerp(d,e,t),lerp(a,f,t)];
   for(const side of [a=>a[0]-x0,a=>x1-a[0],a=>a[1]-y0,a=>y1-a[1]])p=clip(p,side);
   triangles.push(...tris(p));
 }return {...b,triangles};
}
export function underpassBands(x0,y0,x1,y1){if(!underpassIntersects(x0,y0,x1,y1))return [];
 return NORTH_CLINTON.bands.map(b=>bandTriangles(b,x0,y0,x1,y1)).filter(b=>b.triangles.length);
}
// The two mapped carriageways imply opposing lanes. Representative paint
// separates them without inventing an unverified structural divider.
export function underpassPaint(x0,y0,x1,y1){
 const a=atStation(C0,C1,start),b=atStation(C0,C1,end),N=[axis[1],-axis[0]];
 return [-.12,.12].flatMap(d=>bandTriangles({ring:[offset(a,N,d-.045),offset(a,N,d+.045),offset(b,N,d+.045),offset(b,N,d-.045)]},x0,y0,x1,y1).triangles);
}
export function underpassCurbs(x0,y0,x1,y1){
 const result=[],edges=[[walkWest0,walkWest1],[walkEast1,walkEast0],[approachRing[1],walkWest0]];
 for(const [a,b] of edges){
  const d=sub(b,a),L=Math.hypot(...d),n=Math.ceil(L/2);
  for(let i=0;i<n;i++){
   let lo=i/n,hi=(i+1)/n;
   for(const [v,z0,z1] of [[0,x0,x1],[1,y0,y1]]){
    if(Math.abs(d[v])<1e-9){if(a[v]<z0||a[v]>z1){lo=1;hi=0;break;}}
    else{const p=(z0-a[v])/d[v],q=(z1-a[v])/d[v];lo=Math.max(lo,Math.min(p,q));hi=Math.min(hi,Math.max(p,q));}
   }
   if(hi-lo>1e-7)result.push([offset(a,d,lo),offset(a,d,hi)]);
  }
 }return result;
}
export function underpassUnderside(x,y){return underpassFloor(x,y)+clear-.25;}
