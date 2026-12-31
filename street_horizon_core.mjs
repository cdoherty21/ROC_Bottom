// Street-level horizon reuses the existing roc-far/1 data, not invented map
// records. Only real region cells outside the detailed-loaded set are eligible.
export const CELL=256,TILE=2048,HN=65,CN=512,MAGIC=0x46415231;
export const cellId=(i,j)=>CELL+':'+i+':'+j;
export const tileKey=(i,j)=>i+'_'+j;
export function streetHorizonProfile(low,workstation=false){
  return low?{range:1152,smallRange:900,maxCells:72,maxTiles:6,cacheTiles:8,maxSmall:3000,maxTrees:850,maxTallTriangles:18000,groundStep:64,cover:256}:
    workstation?{range:2304,smallRange:1800,maxCells:250,maxTiles:16,cacheTiles:18,maxSmall:9000,maxTrees:2200,maxTallTriangles:55000,groundStep:32,cover:512}:
    {range:1664,smallRange:1350,maxCells:140,maxTiles:10,cacheTiles:12,maxSmall:6000,maxTrees:2200,maxTallTriangles:35000,groundStep:32,cover:512};
}
export function streetHorizonPlan(x,y,valid,loaded,profile){
  const i=Math.floor(x/CELL),j=Math.floor(y/CELL),cx=(i+.5)*CELL,cy=(j+.5)*CELL,n=Math.ceil(profile.range/CELL),cells=[];
  for(let a=i-n;a<=i+n;a++)for(let b=j-n;b<=j+n;b++){
    const id=cellId(a,b);if(!valid.has(id)||loaded.has(id))continue;
    const d=Math.hypot((a+.5)*CELL-cx,(b+.5)*CELL-cy);
    if(d>profile.range)continue;
    cells.push({id,i:a,j:b,d,tile:tileKey(Math.floor(a/8),Math.floor(b/8))});
  }
  cells.sort((a,b)=>a.d-b.d||a.i-b.i||a.j-b.j);
  const tiles=new Set(),chosen=[];
  for(const c of cells){
    if(chosen.length>=profile.maxCells)break;
    if(!tiles.has(c.tile)&&tiles.size>=profile.maxTiles)continue;
    tiles.add(c.tile);chosen.push(c);
  }
  return {cx,cy,cells:chosen,tiles:[...tiles],active:new Set(chosen.map(c=>c.id))};
}
// Decode exactly the published far bundle. Keep only terrain/footprints and a
// small cover map; never retain the flight tree data or full decompressed bin.
export function decodeStreetFar(buffer,i,j,coverSize=256){
  const v=new DataView(buffer),nb=v.getInt32(4,true),nt=v.getInt32(8,true),nj=v.getInt32(12,true);
  if(v.getInt32(0,true)!==MAGIC||nb<0||nt<0||nj<0||nb>100000||nt>500000||nj>16000000||![256,512].includes(coverSize))throw Error('Invalid street horizon tile');
  const hAt=16,bAt=hAt+HN*HN*2,tAt=bAt+nb*14,cAt=tAt+nt*8,jsonAt=cAt+3*CN*CN;
  const extra=jsonAt+nj,hasCrops=buffer.byteLength===extra+CN*CN;
  if(extra!==buffer.byteLength&&!hasCrops)throw Error('Truncated street horizon tile');
  const heights=new Int16Array(buffer,hAt,HN*HN).slice(),rows=new Int16Array(buffer,bAt,nb*7),raw=new Uint8Array(buffer,cAt,3*CN*CN),x0=i*TILE,y0=j*TILE;
  const crops=hasCrops?new Uint8Array(buffer,extra,CN*CN):null;
  const cover=new Uint8Array(coverSize*coverSize*4),scale=CN/coverSize;
  for(let y=0;y<coverSize;y++)for(let x=0;x<coverSize;x++){
    const q=(y*coverSize+x)*4;
    for(let c=0;c<4;c++){let total=0;for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++)total+=c===3?(crops?.[(y*scale+dy)*CN+x*scale+dx]||0):raw[c*CN*CN+(y*scale+dy)*CN+x*scale+dx];cover[q+c]=Math.round(total/(scale*scale));}
  }
  const small=[],tall=[],trees=[],tr=new Int16Array(buffer,tAt,nt*4);
  for(let k=0;k<nt;k++){const [px,py,h,r]=tr.subarray(k*4,k*4+4);if(h<=0||r<=0)continue;const x=x0+px/10,y=y0+py/10;trees.push({x,y,h:h/10,r:r/10,cell:cellId(Math.floor(x/CELL),Math.floor(y/CELL))});}
  for(let k=0;k<nb;k++){
    const [px,py,w,d,a,h,s]=rows.subarray(k*7,k*7+7);
    if(w<=0||d<=0||h<=0)continue;
    const x=x0+px/10,y=y0+py/10;
    small.push({x,y,w:w/10,d:d/10,angle:a/32000*Math.PI,h:h/10,seed:s&255,roof:!!(s&256),cell:cellId(Math.floor(x/CELL),Math.floor(y/CELL))});
  }
  for(const q of JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,jsonAt,nj)))){
    const [h,seed,pts]=q;if(!(h>0)||!Array.isArray(pts)||pts.length<3||pts.length>2000)continue;
    const ring=pts.map(p=>[x0+p[0]/10,y0+p[1]/10]);if(ring.some(p=>!p.every(Number.isFinite)))continue;
    let x=0,y=0;for(const p of ring){x+=p[0]/ring.length;y+=p[1]/ring.length;}
    tall.push({x,y,h:h/10,seed,ring,cell:cellId(Math.floor(x/CELL),Math.floor(y/CELL)),cost:ring.length*3-2});
  }
  return {i,j,x0,y0,heights,cover,coverSize,small,tall,trees};
}
export function horizonHeight(t,x,y){
  const u=Math.max(0,Math.min(64,(x-t.x0)/32)),v=Math.max(0,Math.min(64,(y-t.y0)/32)),i=Math.min(63,Math.floor(u)),j=Math.min(63,Math.floor(v)),p=u-i,q=v-j,k=j*HN+i,H=t.heights;
  return (p>q?H[k]+(H[k+1]-H[k])*p+(H[k+HN+1]-H[k+1])*q:H[k]+(H[k+HN]-H[k])*q+(H[k+HN+1]-H[k+HN])*p)/100;
}
// Match the actual rendered horizon mesh (64m Low, 32m Auto) instead of
// the finer far height interpolation, which can float crowns on hills.
export function horizonMeshHeight(t,x,y,step=32){
 if(step===32)return horizonHeight(t,x,y);
 const a=Math.floor(x/step)*step,b=Math.floor(y/step)*step,u=(x-a)/step,v=(y-b)/step;
 const h0=horizonHeight(t,a,b),h1=horizonHeight(t,a+step,b),h2=horizonHeight(t,a,b+step),h3=horizonHeight(t,a+step,b+step);
 return u>v?h0+(h1-h0)*u+(h3-h1)*v:h0+(h3-h2)*u+(h2-h0)*v;
}
// A visual-only transition strip: retain the coarse far grid in the interior,
// but give perimeter quads the exact vertices of any loaded near terrain edge.
// Adjacent far cells share their corrected corner even on a diagonal handoff.
// No interpolated or augmented near terrain, physics, or new source data.
export function stitchHorizonCell(t,c,step,near){
 const x0=c.i*CELL,y0=c.j*CELL,N=CELL/step+1,verts=[],indices=[],quads=[];
 const sides={s:near(c.i,c.j-1),e:near(c.i+1,c.j),n:near(c.i,c.j+1),w:near(c.i-1,c.j)};
 const raw=(g,x,y)=>{if(!g)return null;const a=Math.round((x-g.x0)/g.grid),b=Math.round((y-g.y0)/g.grid);return a>=0&&b>=0&&a<g.n&&b<g.n?g.h[b*g.n+a]:null;};
 const corner=(x,y)=>{const i=Math.floor(x/CELL),j=Math.floor(y/CELL);for(const u of [i-1,i])for(const v of [j-1,j]){const g=near(u,v);const z=raw(g,x,y);if(Number.isFinite(z))return z;}return null;};
 const at=(x,y)=>{let h=null;const vx=x===x0||x===x0+CELL,vy=y===y0||y===y0+CELL;if(vx&&vy)h=corner(x,y);else if(vx)h=raw(x===x0?sides.w:sides.e,x,y);else if(vy)h=raw(y===y0?sides.s:sides.n,x,y);return Number.isFinite(h)?h:horizonHeight(t,x,y)-.22;};
 const put=(x,y,h)=>{verts.push([x,y,h]);return verts.length-1;};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=x0+i*step,y=y0+j*step;put(x,y,at(x,y));}
 const between=(a,b,g)=>{if(!g)return [];const A=verts[a],B=verts[b],s=g.grid*g.meshStep,m=[];for(let u=s;u<step;u+=s){const x=A[0]+(B[0]-A[0])*u/step,y=A[1]+(B[1]-A[1])*u/step;m.push(put(x,y,raw(g,x,y)));}return m;};
 let adjusted=false;
 for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){
  const a=j*N+i,b=a+1,d=a+N,e=d+1;
  const ring=[a,...between(a,b,j===0?sides.s:null),b,...between(b,e,i===N-2?sides.e:null),e,...between(e,d,j===N-2?sides.n:null),d,...between(d,a,i===0?sides.w:null)];
  const tri=[];if(ring.length===4)tri.push(a,b,e,a,e,d);else {const x=x0+(i+.5)*step,y=y0+(j+.5)*step,k=put(x,y,horizonMeshHeight(t,x,y,step)-.22);for(let q=0;q<ring.length;q++)tri.push(ring[q],ring[(q+1)%ring.length],k);}
  const changed=ring.length!==4||ring.some(k=>{const [x,y,z]=verts[k];return Math.abs(z-(horizonHeight(t,x,y)-.22))>1e-6;});adjusted||=changed;
  quads.push(changed?tri:null);indices.push(...tri);
 }
 // Interpolate the exact displayed triangles for trees/building bases in the
 // transition strip; ordinary far cells retain their existing placement path.
 function heightAt(x,y){const i=Math.min(N-2,Math.max(0,Math.floor((x-x0)/step))),j=Math.min(N-2,Math.max(0,Math.floor((y-y0)/step))),q=quads[j*(N-1)+i];if(!q)return null;
  for(let k=0;k<q.length;k+=3){const [a,b,c]=[verts[q[k]],verts[q[k+1]],verts[q[k+2]]],D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]),u=((x-a[0])*(c[1]-a[1])-(y-a[1])*(c[0]-a[0]))/D,v=((b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]))/D;if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7)return a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);}
  return null;}
 return {verts,indices,adjusted,heightAt};
}

// Global budget is applied once to the actual active cells. Tall outlines
// are prioritized by apparent prominence; small houses nearest first.
export function chooseHorizonBuildings(tiles,plan,profile,covered=()=>false){ // covered: a finished model already stands there
  const small=[],tall=[],trees=[];
  for(const [key,t] of tiles){
    for(const o of t.data?.trees||[])if(plan.active.has(o.cell))trees.push({key,o,d:Math.hypot(o.x-plan.cx,o.y-plan.cy)});
    for(const o of t.data?.small||[])if(plan.active.has(o.cell)&&!covered(o.x,o.y)){
      const d=Math.hypot(o.x-plan.cx,o.y-plan.cy);if(d<=profile.smallRange+CELL*.72)small.push({key,o,d});
    }
    for(const o of t.data?.tall||[])if(plan.active.has(o.cell)&&!covered(o.x,o.y)){
      const d=Math.hypot(o.x-plan.cx,o.y-plan.cy);tall.push({key,o,d:d-Math.min(o.h,150)*1.6});
    }
  }
  small.sort((a,b)=>a.d-b.d||a.o.x-b.o.x||a.o.y-b.o.y);tall.sort((a,b)=>a.d-b.d||a.o.x-b.o.x||a.o.y-b.o.y);
  const groups=new Map();const add=(key,kind,o)=>{if(!groups.has(key))groups.set(key,{small:[],tall:[],trees:[]});groups.get(key)[kind].push(o);};
  for(const {key,o} of small.slice(0,profile.maxSmall))add(key,'small',o);
  trees.sort((a,b)=>a.d-b.d||a.o.x-b.o.x||a.o.y-b.o.y);for(const {key,o} of trees.slice(0,profile.maxTrees))add(key,'trees',o);
  let cost=0;for(const {key,o} of tall){if(cost+o.cost>profile.maxTallTriangles)continue;cost+=o.cost;add(key,'tall',o);}
  return {groups,small:Math.min(small.length,profile.maxSmall),tallTriangles:cost};
}
