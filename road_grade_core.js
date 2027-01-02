import {wallGround} from './wall_core.js?v=5abae64f22';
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
  const s=deckStripHeight(sp,x,y);
  if(s!==null&&z>s-2.2&&(top===null||s>top))top=s;
 }
 return top;
}
// Same joined deck boundary at a turn for adjacent strip faces (clamped miter).
export function bridgeNormal(points,i){
 const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;return [-dy/L,dx/L]};
 const p=points[i],same=q=>q[0]===p[0]&&q[1]===p[1];
 let prev=i-1,next=i+1;
 while(prev>=0&&same(points[prev]))prev--;
 while(next<points.length&&same(points[next]))next++;
 if(prev<0)return next<points.length?normal(p,points[next]):[0,0];
 const a=normal(points[prev],p);
 if(next===points.length)return a;
 const b=normal(p,points[next]),sx=a[0]+b[0],sy=a[1]+b[1],n=Math.hypot(sx,sy);
 if(n<1e-6)return b;
 const nx=sx/n,ny=sy/n,scale=1/Math.max(.5,nx*b[0]+ny*b[1]);
 return [nx*scale,ny*scale];
}

// Shared profile subdivision for the visible bridge strip and its collision surface.
// Preserve source vertices, including irregular turns and changing deck heights.
export function densifyBridge(points,step=3){
 const out=[];let run=0;
 for(let i=1;i<points.length;i++){
  const [ax,ay,az]=points[i-1],[bx,by,bz]=points[i],L=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(L/step));
  for(let k=i===1?0:1;k<=n;k++){const t=k/n;out.push([ax+(bx-ax)*t,ay+(by-ay)*t,az+(bz-az)*t,run+L*t]);}
  run+=L;
 }
 return out;
}
// Banking (superelevation) of an expressway deck in a curve, in metres of height per metre to the left: a left turn lowers the left side. Up to 6 %, the most
// New York State uses where roads ice over; eased in over 30 m and gone at both ends, where the deck meets the next road. Takes densified points.
export function deckBank(pts,curved=true){
 const n=pts.length,out=new Array(n).fill(0);if(!curved||n<8)return out;
 const run=pts.map((p,i)=>p[3]??i*3),total=run[n-1];if(total<36)return out;
 const at=s=>{let i=1;while(i<n-1&&run[i]<s)i++;const t=(s-run[i-1])/((run[i]-run[i-1])||1);return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*t,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*t];};
 for(let i=0;i<n;i++){const s=run[i],a=at(Math.max(0,s-15)),b=at(s),c=at(Math.min(total,s+15)),h1=Math.atan2(b[1]-a[1],b[0]-a[0]),h2=Math.atan2(c[1]-b[1],c[0]-b[0]);if(s<2||s>total-2)continue;
  const k=Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1))/Math.max(8,(Math.min(total,s+15)-Math.max(0,s-15))/2);out[i]=-Math.sign(k)*Math.min(.06,Math.max(0,Math.abs(k)-.0008)*9);}
 for(let pass=0;pass<6;pass++){const q=out.slice();for(let i=1;i<n-1;i++)out[i]=(q[i-1]+q[i]*2+q[i+1])/4;}
 return out.map((e,i)=>e*Math.min(1,run[i]/30,(total-run[i])/30));
}
const strips=new WeakMap(), bounds=new WeakMap();
function spanBounds(sp){
 let box=bounds.get(sp);if(!box){
  box=[Infinity,Infinity,-Infinity,-Infinity];const margin=2*sp.half+1e-6;
  for(const p of sp.pts){box[0]=Math.min(box[0],p[0]-margin);box[1]=Math.min(box[1],p[1]-margin);box[2]=Math.max(box[2],p[0]+margin);box[3]=Math.max(box[3],p[1]+margin);}
  bounds.set(sp,box);
 }return box;
}
const contains=(box,x,y)=>x>=box[0]-1e-7&&x<=box[2]+1e-7&&y>=box[1]-1e-7&&y<=box[3]+1e-7;
function stripTriangles(sp){
 let mesh=strips.get(sp);if(mesh)return mesh;
 const pts=densifyBridge(sp.pts),tilt=deckBank(pts,!!sp.bank),edges=pts.map((p,i)=>{
  const [nx,ny]=bridgeNormal(pts,i),h=sp.half,e=tilt[i]*h;
  return [[p[0]+nx*h,p[1]+ny*h,p[2]+e],[p[0]-nx*h,p[1]-ny*h,p[2]-e]];
 });
 const triangles=[];
 function add(a,b,c){
  const minX=Math.min(a[0],b[0],c[0]),maxX=Math.max(a[0],b[0],c[0]),minY=Math.min(a[1],b[1],c[1]),maxY=Math.max(a[1],b[1],c[1]);
  triangles.push({a,b,c,box:[minX,minY,maxX,maxY]});
 }
 for(let i=1;i<edges.length;i++){
  const [a,b]=edges[i-1],[d,c]=edges[i];add(a,b,c);add(a,c,d);
 }
 // Bounded spatial lookup, computed once per stable registered bridge profile.
 const box=[Math.min(...triangles.map(t=>t.box[0])),Math.min(...triangles.map(t=>t.box[1])),Math.max(...triangles.map(t=>t.box[2])),Math.max(...triangles.map(t=>t.box[3]))];
 mesh={box,cells:spatialCells(triangles,t=>t.box,16,1e-6)};
 strips.set(sp,mesh);return mesh;
}
// Unlike a distance-to-centreline capsule, the rendered deck has flat ends
// and mitered corners. Match its exact two triangles per subdivided strip.
export function deckStripHeight(sp,x,y){
 if(!contains(spanBounds(sp),x,y))return null;
 const {box,cells}=stripTriangles(sp);
 if(!contains(box,x,y))return null;
 let result=null;
 for(const {a,b,c} of cellItems(cells,x,y)){
  const abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1],det=abx*acy-aby*acx;
  if(Math.abs(det)<1e-10)continue;
  const dx=x-a[0],dy=y-a[1],u=(dx*acy-dy*acx)/det,v=(abx*dy-aby*dx)/det;
  if(u< -1e-7||v< -1e-7||u+v>1+1e-7)continue;
  const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
  if(result===null||z>result)result=z;
 }
 return result;
}

// Bridge records survive chunk unloads so re-entering a tile uses the same
// physical height/profile. Index the stable records once: after a long drive,
// deck, rail, and foliage queries must not traverse every bridge visited.
export class BridgeSpatialIndex{
 constructor(cell=128){this.cell=cell;this.cells=new Map();}
 add(sp){
  const pts=sp.pts,half=sp.half;
  if(!Array.isArray(pts)||pts.length<2||!Number.isFinite(half)||half<0)return;
  // Miter joins in bridgeNormal extend at most 2*half; include conservative
  // bounds for both the exact deck triangles and round centreline queries.
  const pad=2*half+1e-6,keys=new Set(),c=this.cell;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];if(!a.slice(0,2).every(Number.isFinite)||!b.slice(0,2).every(Number.isFinite))continue;
   const x0=Math.floor((Math.min(a[0],b[0])-pad)/c),x1=Math.floor((Math.max(a[0],b[0])+pad)/c);
   const y0=Math.floor((Math.min(a[1],b[1])-pad)/c),y1=Math.floor((Math.max(a[1],b[1])+pad)/c);
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)keys.add(x+':'+y);
  }
  for(const key of keys){if(!this.cells.has(key))this.cells.set(key,[]);this.cells.get(key).push(sp);}
 }
 around(x,y,margin=0){
  if(!Number.isFinite(x)||!Number.isFinite(y))return [];
  const c=this.cell,m=Math.max(0,Number.isFinite(margin)?margin:0);
  const x0=Math.floor((x-m)/c),x1=Math.floor((x+m)/c),y0=Math.floor((y-m)/c),y1=Math.floor((y+m)/c);
  if(x0===x1&&y0===y1)return this.cells.get(x0+':'+y0)||[];
  const hits=new Set();for(let i=x0;i<=x1;i++)for(let j=y0;j<=y1;j++)for(const sp of this.cells.get(i+':'+j)||[])hits.add(sp);
  return hits;
 }
}

// Intersect a road triangle with the actual terrain-grid triangles. Densifying
// alone still lets road faces cut through the terrain on sharp embankments.
function cut(poly, side){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],u=side(a),v=side(b),inA=u>=-1e-8,inB=v>=-1e-8;
  if(inA)out.push(a);
  if(inA!==inB){const t=u/(u-v);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
 }
 return out;
}
const area2=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
// Fine LiDAR vertices along a neighbouring coarse tile's boundary are
// measured source values, not interpolated replacement elevations. Split
// only the touched outer cells; their interiors use the original two
// triangle planes. The visual terrain, ground query and pavement use one
// exact triangle partition.
// Keep native 2m samples where the 4m Low/Auto terrain would hide a
// measured grade break. Flat/planar cells keep their original two faces.
// Bounded by the highest native-sample residuals, not camera movement.
export function prepareAdaptiveTerrain(terrain, limit=384) {
 const {n,grid,h:H,meshStep:step}=terrain||{};
 if(!H||grid!==2||step!==2||terrain.coarse||!Number.isInteger((n-1)/step))return 0;
 const count=(n-1)/step,candidates=[];
 for(let j=0;j<count;j++)for(let i=0;i<count;i++){
  const k=j*2*n+i*2,a=H[k],b=H[k+2],c=H[k+2*n],d=H[k+2*n+2];
  const actual=[H[k+1],H[k+n+2],H[k+2*n+1],H[k+n],H[k+n+1]];
  const coarse=[(a+b)/2,(b+d)/2,(c+d)/2,(a+c)/2,(a+d)/2];
  const residual=Math.max(...actual.map((v,m)=>Math.abs(v-coarse[m]))),range=Math.max(a,b,c,d,...actual)-Math.min(a,b,c,d,...actual);
  if(residual>=.28&&range>=.85)candidates.push([j*count+i,residual]);
 }
 candidates.sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
 terrain.adaptiveCells=new Set(candidates.slice(0,Math.max(0,Math.min(384,limit))).map(x=>x[0]));
 terrain.adaptiveCount=count;
 return terrain.adaptiveCells.size;
}
function adaptiveCellAt(terrain,i,j){
 const n=terrain?.adaptiveCount,A=terrain?.adaptiveCells;
 if(!A||i<0||j<0||i>=n||j>=n)return false;
 return A.has(j*n+i);
}
function adaptiveTouched(terrain,i,j){
 return adaptiveCellAt(terrain,i,j)||adaptiveCellAt(terrain,i-1,j)||adaptiveCellAt(terrain,i+1,j)||adaptiveCellAt(terrain,i,j-1)||adaptiveCellAt(terrain,i,j+1);
}
function adaptiveCellTriangles(terrain,i,j){
 if(!adaptiveTouched(terrain,i,j))return null;
 const {n,grid,h:H,x0,y0}=terrain,count=terrain.adaptiveCount,k=j*2*n+i*2,x=x0+i*grid*2,y=y0+j*grid*2,active=adaptiveCellAt(terrain,i,j);
 if(i<0||j<0||i>=count||j>=count)return null;
 const at=(u,v)=>[x+u*grid,y+v*grid,H[k+v*n+u]];
 const a=at(0,0),b=at(2,0),c=at(0,2),d=at(2,2),q=at(1,1);
 if(!active){
  // Split only the measured side(s) of each old pair of triangles; their
  // diagonal is untouched. Keep every shared midpoint without a centre fan.
  const m=at(1,0),r=at(2,1),t=at(1,2),l=at(0,1);
  const B=j>0&&adaptiveCellAt(terrain,i,j-1),R=i<count-1&&adaptiveCellAt(terrain,i+1,j),T=j<count-1&&adaptiveCellAt(terrain,i,j+1),L=i>0&&adaptiveCellAt(terrain,i-1,j);
  const lower=B&&R?[[a,m,d],[m,b,r],[m,r,d]]:B?[[a,m,d],[m,b,d]]:R?[[a,b,r],[a,r,d]]:[[a,b,d]];
  const upper=T&&L?[[a,d,t],[a,t,l],[t,c,l]]:T?[[a,d,t],[a,t,c]]:L?[[a,d,l],[d,c,l]]:[[a,d,c]];
  return [...lower,...upper];
 }
 const path=[a];
 // Only interior tile sides may add measured midpoint vertices. A coarse
 // neighbour receives the same vertex through its transition cell; tile
 // edges remain the original shared two endpoints on both quality tiers.
 if(j>0&&(active||adaptiveCellAt(terrain,i,j-1)))path.push(at(1,0));
 path.push(b);if(i<count-1&&(active||adaptiveCellAt(terrain,i+1,j)))path.push(at(2,1));
 path.push(d);if(j<count-1&&(active||adaptiveCellAt(terrain,i,j+1)))path.push(at(1,2));
 path.push(c);if(i>0&&(active||adaptiveCellAt(terrain,i-1,j)))path.push(at(0,1));
 return path.map((p,m)=>[q,p,path[(m+1)%path.length]]);
}

const edgeMeshes=new WeakMap();
export function seamCellTriangles(terrain,i,j){
 const edges=terrain?.fineEdges;
 if(terrain?.adaptiveCells?.size){
  let cache=edgeMeshes.get(terrain);if(!cache){cache=new Map();edgeMeshes.set(terrain,cache);}const key=i+':'+j;
  if(cache.has(key))return cache.get(key);const mesh=adaptiveCellTriangles(terrain,i,j);if(mesh){cache.set(key,mesh);return mesh;}
 }
 if(!edges)return null;
 const {n,grid:sourceGrid,h:H,x0,y0}=terrain,step=terrain.meshStep||1,grid=sourceGrid*step,last=(n-1)/step-1;
 if(i<0||j<0||i>last||j>last)return null;
 const sides={bottom:j===0&&edges.bottom,right:i===last&&edges.right,top:j===last&&edges.top,left:i===0&&edges.left};
 if(!(sides.bottom||sides.right||sides.top||sides.left))return null;
 let cache=edgeMeshes.get(terrain);if(!cache){cache=new Map();edgeMeshes.set(terrain,cache);}const key=i+':'+j;if(cache.has(key))return cache.get(key);
 const k=j*step*n+i*step,x=x0+i*grid,y=y0+j*grid,a=[x,y,H[k]],b=[x+grid,y,H[k+step]],c=[x,y+grid,H[k+step*n]],d=[x+grid,y+grid,H[k+step*n+step]];
 const between=(A,B,side,axis)=>{
  const edge=sides[side];if(!edge)return [];
  const origin=axis===0?x0:y0,sign=Math.sign(B[axis]-A[axis]),fineStep=edge.grid*edges.stride;
  const out=[];
  for(let u=A[axis]+sign*fineStep;sign*(B[axis]-u)>1e-7;u+=sign*fineStep){
   const idx=Math.round((u-origin)/edge.grid),z=edge.h[idx];if(!Number.isFinite(z))continue;
   const t=(u-A[axis])/(B[axis]-A[axis]),p=[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,z];out.push(p);
  }
  return out;
 };
 const mesh=[];
 function add(A,B,C,path){
  if(path.length===3){mesh.push([A,B,C]);return;}
  // A centroid sampled from the original plane avoids degenerate fans when
  // two different fine boundary sides meet at the same tile corner.
  const q=A.map((v,k)=>(v+B[k]+C[k])/3);
  for(let n=0;n<path.length;n++)mesh.push([q,path[n],path[(n+1)%path.length]]);
 }
 add(a,b,d,[a,...between(a,b,'bottom',0),b,...between(b,d,'right',1),d]);
 add(a,d,c,[a,d,...between(d,c,'top',0),c,...between(c,a,'left',1)]);
 cache.set(key,mesh);return mesh;
}
export function terrainNeedsSeamConform(terrain,tri){
 if(!terrain?.fineEdges&&!terrain?.adaptiveCells?.size)return false;
 const {x0,y0,grid,meshStep,n,fineEdges}=terrain,g=grid*meshStep,L=(n-1)*grid;
 const xs=tri.map(p=>p[0]),ys=tri.map(p=>p[1]);
 if(terrain.adaptiveCells?.size){
  // Broad but thin mapped triangles often have large bounding boxes.
  // Only actual overlap with a changed plane triggers draping, rather than
  // splitting unrelated sidewalks/parking across every underlying cell.
  for(let i=Math.floor((Math.min(...xs)-x0)/g);i<=Math.floor((Math.max(...xs)-x0)/g);i++)
   for(let j=Math.floor((Math.min(...ys)-y0)/g);j<=Math.floor((Math.max(...ys)-y0)/g);j++)if(adaptiveTouched(terrain,i,j)){
    const X=x0+i*g,Y=y0+j*g;
    if(tri.every(p=>p[0]===tri[0][0]&&p[1]===tri[0][1]))return true;
    let poly=tri;for(const side of [p=>p[0]-X,p=>X+g-p[0],p=>p[1]-Y,p=>Y+g-p[1]]){poly=cut(poly,side);if(poly.length<3)break;}
    if(poly.length>=3&&poly.some((p,k)=>k>0&&k<poly.length-1&&Math.abs(area2(poly[0],p,poly[k+1]))>1e-7))return true;
   }
 }
 if(!fineEdges)return false;
 return !!(fineEdges.left&&Math.min(...xs)<=x0+g||fineEdges.right&&Math.max(...xs)>=x0+L-g||fineEdges.bottom&&Math.min(...ys)<=y0+g||fineEdges.top&&Math.max(...ys)>=y0+L-g);
}
export function conformTerrainTriangle(tri,x0,y0,grid,terrain=null){
 const out=[],ix0=Math.floor((Math.min(...tri.map(p=>p[0]))-x0)/grid),ix1=Math.floor((Math.max(...tri.map(p=>p[0]))-x0-1e-8)/grid);
 const iy0=Math.floor((Math.min(...tri.map(p=>p[1]))-y0)/grid),iy1=Math.floor((Math.max(...tri.map(p=>p[1]))-y0-1e-8)/grid);
 for(let i=ix0;i<=ix1;i++)for(let j=iy0;j<=iy1;j++){
  const x=x0+i*grid,y=y0+j*grid;
  let cell=tri;for(const side of [p=>p[0]-x,p=>x+grid-p[0],p=>p[1]-y,p=>y+grid-p[1]]){cell=cut(cell,side);if(cell.length<3)break;}
  if(cell.length<3)continue;
  const seam=seamCellTriangles(terrain,i,j);
  if(seam){
   for(const triangle of seam){
    let poly=cell;for(let k=0;k<3;k++){const a=triangle[k],b=triangle[(k+1)%3];poly=cut(poly,p=>area2(a,b,p));if(poly.length<3)break;}
    for(let k=1;k<poly.length-1;k++)if(Math.abs(area2(poly[0],poly[k],poly[k+1]))>1e-7)out.push([poly[0],poly[k],poly[k+1]]);
   }
   continue;
  }
  for(const sign of [-1,1]){
   const half=cut(cell,p=>sign*((p[0]-x)-(p[1]-y)));
   for(let k=1;k<half.length-1;k++)if(Math.abs(area2(half[0],half[k],half[k+1]))>1e-7)out.push([half[0],half[k],half[k+1]]);
  }
 }
 return out.length?out:[tri];
}

// Exact height of the rendered terrain triangle, including the Low mesh stride.
// A bilinear height on the finer source grid can make a vehicle hit a slope
// that does not exist in the visible road or float above the visible curb.
export function terrainMeshHeight(terrain,x,y,step=1){
 if(terrain.walls){const top=wallGround(terrain.walls,x,y,()=>bankHeight(terrain,x,y,step));if(top!==null)return top;}
 return bankHeight(terrain,x,y,step);
}
// The survey's own ground; the upper level begins right at a retaining wall.
function bankHeight(terrain,x,y,step){
 const {n,grid:sourceGrid,h:H,x0,y0}=terrain,grid=sourceGrid*step;
 const last=Math.floor((n-1)/step)-1;
 if(last<0)return H[0];
 const i=Math.min(last,Math.max(0,Math.floor((x-x0)/grid))),j=Math.min(last,Math.max(0,Math.floor((y-y0)/grid)));
 const u=Math.max(0,Math.min(1,(x-x0)/grid-i)),v=Math.max(0,Math.min(1,(y-y0)/grid-j));
 const seam=seamCellTriangles(terrain,i,j);
 if(seam)for(const [a,b,c] of seam){
  const area=area2(a,b,c),p=[x,y],f=area2(a,p,c)/area,g=area2(a,b,p)/area;
  if(f>=-1e-7&&g>=-1e-7&&f+g<=1+1e-7)return a[2]+(b[2]-a[2])*f+(c[2]-a[2])*g;
 }
 const k=j*step*n+i*step,a=H[k],b=H[k+step],c=H[k+step*n],d=H[k+step*n+step];
 return u>=v?a+(b-a)*u+(d-b)*v:a+(d-c)*u+(c-a)*v;
}

// Same cross section as the rendered barrier; never use an arbitrary
// centreline width as an invisible collision fence.
export function barrierRing(a,b,nx,ny,half,profile){
 const lo=half+Math.min(...profile.map(p=>p[0])),hi=half+Math.max(...profile.map(p=>p[0]));
 const w=Math.max(.06,hi-lo),m=(lo+hi)/2;
 return [[a,m-w/2],[b,m-w/2],[b,m+w/2],[a,m+w/2]].map(([p,o])=>[p[0]+nx*o,p[1]+ny*o]);
}

// Index actual bounds once when a tile is built. The hot physics loops
// sample many footprint points per frame, and should not scan every wall
// and every road/paint polygon in every loaded tile at each point.
export function spatialCells(items,boxOf,cell=16,margin=0){
 const bins=new Map();
 for(const item of items){
  const box=boxOf(item);if(!box||box.some(n=>!Number.isFinite(n)))continue;
  for(let i=Math.floor((box[0]-margin)/cell);i<=Math.floor((box[2]+margin)/cell);i++)
   for(let j=Math.floor((box[1]-margin)/cell);j<=Math.floor((box[3]+margin)/cell);j++){
    const k=i+':'+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item);
   }
 }
 return bins;
}
export function cellItems(bins,x,y,cell=16){return bins?.get(Math.floor(x/cell)+':'+Math.floor(y/cell))||[];}

// Road decks are measured from LiDAR one mapped piece at a time. Two flaws follow, both repaired from the same
// measurements: a narrow hump where the survey caught a sign gantry or a ramp overhead, and a dip where one piece
// ends and the next begins in mid-air (the outer cells there mix deck and water).
export function levelDeck(points,reach=4){
 const z=points.map(p=>p[2]),pick=(a,i,f)=>f(...a.slice(Math.max(0,i-reach),i+reach+1));
 const low=z.map((_,i)=>pick(z,i,Math.min)),open=z.map((_,i)=>pick(low,i,Math.max)); // opening: keeps slopes and wide crests
 return points.map((p,i)=>z[i]-open[i]>.35?[p[0],p[1],open[i]]:p);
}
// Where a ramp runs into the main road the two decks overlap: no barrier or edge line belongs inside the other deck.
export function insideOtherDeck(sp,others,x,y,z){
 for(const o of others){if(o===sp||o.kind!=='road')continue;const h=deckStripHeight(o,x,y);if(h!==null&&Math.abs(h-z)<1.3)return true;}
 return false;
}
export function joinDecks(group,reach=3){ // [{sp, end: 0 or 1}] whose ends share one point
 const inner=({sp,end})=>{const p=sp.level;return p[end?Math.max(0,p.length-1-reach):Math.min(p.length-1,reach)][2];};
 const z=group.reduce((t,g)=>t+inner(g),0)/group.length,changed=[];
 for(const g of group){
  const n=g.sp.pts.length,at=k=>g.end?n-1-k:k,m=Math.min(reach,n-1),far=inner(g);
  if(g.sp.level[at(0)][2]>z-.15)continue; // no dip here
  g.sp.pts=g.sp.pts.slice();for(let k=0;k<m;k++){const p=g.sp.pts[at(k)];g.sp.pts[at(k)]=[p[0],p[1],z+(far-z)*k/m];}
  strips.delete(g.sp);changed.push(g.sp);
 }
 return changed;
}

// Does a railing stop a step from (x, y) to (nx, ny) at height z? Only where there is something to fall off: never where another deck carries on,
// and never where the ground outside lies level with the deck (ground(x, y) is the street or lawn there, null over water or unknown).
export function railStops(spans,x,y,nx,ny,z,ground=null){
 for(const sp of spans){
  if(!['road','path'].includes(sp.kind))continue;
  const a=spanProjection(sp,x,y);if(!a||a.d>sp.half||Math.abs(z-a.z)>1)continue;
  const b=spanProjection(sp,nx,ny);if(!b||b.end||b.d<=sp.half-.3||b.d<=a.d)continue;
  const L=Math.hypot(nx-x,ny-y)||1,ox=nx+(nx-x)/L*.9,oy=ny+(ny-y)/L*.9;let free=false;
  for(const o of spans)if(o!==sp&&['road','path'].includes(o.kind)){const h=deckStripHeight(o,ox,oy)??deckStripHeight(o,nx,ny);if(h!==null&&Math.abs(h-z)<1.3){free=true;break;}}
  if(!free&&ground){const g=ground(ox,oy);free=g!==null&&Math.abs(g-z)<.7;}
  if(!free)return true;
 }
 return false;
}
