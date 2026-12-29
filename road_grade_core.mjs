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
export function conformTerrainTriangle(tri,x0,y0,grid){
 const out=[],ix0=Math.floor((Math.min(...tri.map(p=>p[0]))-x0)/grid),ix1=Math.floor((Math.max(...tri.map(p=>p[0]))-x0-1e-8)/grid);
 const iy0=Math.floor((Math.min(...tri.map(p=>p[1]))-y0)/grid),iy1=Math.floor((Math.max(...tri.map(p=>p[1]))-y0-1e-8)/grid);
 for(let i=ix0;i<=ix1;i++)for(let j=iy0;j<=iy1;j++){
  const x=x0+i*grid,y=y0+j*grid;
  let cell=tri;for(const side of [p=>p[0]-x,p=>x+grid-p[0],p=>p[1]-y,p=>y+grid-p[1]]){cell=cut(cell,side);if(cell.length<3)break;}
  if(cell.length<3)continue;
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
 const {n,grid:sourceGrid,h:H,x0,y0}=terrain,grid=sourceGrid*step;
 const last=Math.floor((n-1)/step)-1;
 if(last<0)return H[0];
 const i=Math.min(last,Math.max(0,Math.floor((x-x0)/grid))),j=Math.min(last,Math.max(0,Math.floor((y-y0)/grid)));
 const u=Math.max(0,Math.min(1,(x-x0)/grid-i)),v=Math.max(0,Math.min(1,(y-y0)/grid-j));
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
