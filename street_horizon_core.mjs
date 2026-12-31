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
// Global budget is applied once to the actual active cells. Tall outlines
// are prioritized by apparent prominence; small houses nearest first.
export function chooseHorizonBuildings(tiles,plan,profile){
  const small=[],tall=[],trees=[];
  for(const [key,t] of tiles){
    for(const o of t.data?.trees||[])if(plan.active.has(o.cell))trees.push({key,o,d:Math.hypot(o.x-plan.cx,o.y-plan.cy)});
    for(const o of t.data?.small||[])if(plan.active.has(o.cell)){
      const d=Math.hypot(o.x-plan.cx,o.y-plan.cy);if(d<=profile.smallRange+CELL*.72)small.push({key,o,d});
    }
    for(const o of t.data?.tall||[])if(plan.active.has(o.cell)){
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
