// Crop categories from the optional USDA CDL sidecar. Geometry and seasonal
// cycle are illustrative; no claim of surveyed plant or planting dates.
export const CROP={corn:1,soy:2,hay:3,grain:4,pasture:5};
export const cropBudget=low=>({near:low?480:960,mid:low?780:1600,nearReach:low?29:42,midReach:low?120:180});
export const cropRow=kind=>kind===1?.76:kind===2?.50:kind===4?.36:0;
export const cropAngle=axis=>(axis&15)*Math.PI/16;
export function cropHash(x,y,s=0){let n=Math.imul(x|0,0x9e3779b1)^Math.imul(y|0,0x85ebca6b)^Math.imul(s|0,0xc2b2ae35);n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;return (n>>>0)/4294967296;}
export function cropSeason(kind,season){
 const full=kind===1?2.15:kind===2?.67:kind===3?.47:kind===4?.93:.29;
 if(season==='winter')return {height:kind===1?.18:.075,ground:3,colour:kind===1?0x9c7b43:0xad9364};
 if(season==='spring')return {height:full*.29,ground:1,colour:kind===1?0x6d913d:0x729148};
 if(season==='fall')return {height:kind===1?full*.91:kind===2?full*.75:full*.64,ground:2,colour:kind===1?0xa4a35b:kind===2?0xa2a458:0xb2a163};
 return {height:full,ground:0,colour:kind===1?0x507d37:kind===2?0x467a3b:kind===3?0x7f9d52:kind===4?0xb9ae64:0x79964a};
}
export const cellKey=(x,y)=>`${Math.floor(x/256)}:${Math.floor(y/256)}`;
export function readCropTile(q,x0,y0){
 if(q?.schema!==1||q.year!==2025||q.n!==64||q.step!==4)return null;
 try{const raw=Uint8Array.from(atob(q.cells),c=>c.charCodeAt(0));if(raw.length!==8192)return null;const cells=[];for(let j=0;j<64;j++)for(let i=0;i<64;i++){const k=(j*64+i)*2,kind=raw[k],axis=raw[k+1];if(kind>5||axis>15)return null;if(kind)cells.push({x:x0+i*4+2,y:y0+j*4+2,kind,axis});}return cells.length?{raw,cells,x0,y0}:null;}catch{return null;}
}
export function cropAt(tiles,x,y){const t=tiles.get(cellKey(x,y));if(!t)return null;const i=Math.floor((x-t.x0)/4),j=Math.floor((y-t.y0)/4),k=(j*64+i)*2;return t.raw[k]?{kind:t.raw[k],axis:t.raw[k+1],tile:t}:null;}
// All four corners of the actual visual footprint must remain inside a mapped
// crop cell of the same class. No plants on excluded roads, tree crowns or water.
export function safeCrop(tiles,x,y,kind,axis,halfL,halfW){const a=cropAngle(axis),c=Math.cos(a),s=Math.sin(a);for(const u of [-halfL,halfL])for(const v of [-halfW,halfW])if(cropAt(tiles,x+c*u-s*v,y+s*u+c*v)?.kind!==kind)return false;return cropAt(tiles,x,y)?.kind===kind;}
export function cropClusters(tiles,cx,cy,low=true){
 const budget=cropBudget(low),near=[],mid=[],cells=[];
 for(const t of tiles.values()){
  if(Math.hypot(Math.max(t.x0-cx,0,cx-t.x0-256),Math.max(t.y0-cy,0,cy-t.y0-256))>budget.midReach)continue;
  for(const v of t.cells){const d=Math.hypot(v.x-cx,v.y-cy);if(d<=budget.midReach)cells.push({...v,d});}
 }
 cells.sort((a,b)=>a.d-b.d||a.x-b.x||a.y-b.y);
 for(const cell of cells){const {x,y,kind,axis,d}=cell,a=cropAngle(axis),c=Math.cos(a),s=Math.sin(a);let placed=false;
  if(d<=budget.nearReach&&near.length<budget.near){
   const row=cropRow(kind)||1.15,span=1.45,along=x*c+y*s,across=-x*s+y*c,R=2*(Math.abs(c)+Math.abs(s)),candidates=[];
   for(let j=Math.floor((across-R)/row);j<=Math.ceil((across+R)/row);j++)for(let i=Math.floor((along-R)/span);i<=Math.ceil((along+R)/span);i++){
    // World-anchored row lattice, consistent across tile borders.
    const q=(i+.5)*span+(cropHash(i,j,kind)-.5)*.17,t=(j+.5)*row+(cropHash(i,j,kind+6)-.5)*Math.min(.09,row*.12),xx=c*q-s*t,yy=s*q+c*t;
    if(Math.abs(xx-x)>=2||Math.abs(yy-y)>=2||!safeCrop(tiles,xx,yy,kind,axis,kind===1?.86:kind===2?.72:.72,kind===1?.40:kind===2?.34:.32))continue;
    candidates.push({x:xx,y:yy,kind,axis,detail:true,scale:1});
   }
   if(candidates.length&&near.length+candidates.length<=budget.near){near.push(...candidates);placed=true;}
  }
  if(!placed&&mid.length<budget.mid){
   // Snap mid canopy to the same row phase as detailed crops and ground shader.
   const row=cropRow(kind),across=-x*s+y*c,phase=kind===1?0:.5,delta=row&&(kind===1||kind===2)?(Math.round(across/row-phase)+phase)*row-across:0,mx=x-s*delta,my=y+c*delta;
   const scale=safeCrop(tiles,mx,my,kind,axis,1.54,1.54)?1:safeCrop(tiles,mx,my,kind,axis,.87,.87)?.55:0;if(scale)mid.push({x:mx,y:my,kind,axis,detail:false,scale});
  }
  if(near.length>=budget.near&&mid.length>=budget.mid)break;
 }
 return {near,mid};
}
