// Ground-light decals use the *rendered receiver triangles*, not a plane above
// the lamp base. Input vertices are Three's world coordinates (x, height, -y).
// Clip in XZ; interpolated heights remain on the original triangle even across
// steep slopes. Curbs/roads are separate receivers, never bridged by a plane.
const CELL=16, LIMIT_PER_LIGHT=4096, LIMIT_BATCH=65536;
function clip(poly,axis,bound,sign){
  if(!poly.length)return poly;
  const out=[];let a=poly[poly.length-1],da=(a[axis]-bound)*sign;
  for(const b of poly){
    const db=(b[axis]-bound)*sign;
    if((da>=0)!==(db>=0)){
      const t=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);
    }
    if(db>=0)out.push(b);
    a=b;da=db;
  }
  return out;
}
export function projectGroundLights(receivers,lights,radius){
  if(!(radius>0))throw Error('Ground light radius must be positive');
  const cells=new Map(),entries=lights.filter(l=>Number.isFinite(l.x)&&Number.isFinite(l.y)).map(l=>({x:l.x,z:-l.y,n:0}));
  const cellKey=(x,z)=>x+','+z;
  if(!entries.length)return {position:new Float32Array(),uv:new Float32Array(),origin:new Float32Array(),triangles:0,clipped:0,capped:false};
  const lightsMinX=Math.min(...entries.map(l=>l.x))-radius, lightsMaxX=Math.max(...entries.map(l=>l.x))+radius,
    lightsMinZ=Math.min(...entries.map(l=>l.z))-radius, lightsMaxZ=Math.max(...entries.map(l=>l.z))+radius;
  for(const l of entries){
    for(let x=Math.floor((l.x-radius)/CELL);x<=Math.floor((l.x+radius)/CELL);x++)
      for(let z=Math.floor((l.z-radius)/CELL);z<=Math.floor((l.z+radius)/CELL);z++){
        const key=cellKey(x,z);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(l);
      }
  }
  const position=[],uv=[],origin=[];let triangles=0,clipped=0,capped=false;
  const push=(p,l)=>{position.push(...p);uv.push(.5+(p[0]-l.x)/(radius*2),.5-(p[2]-l.z)/(radius*2));origin.push(l.x,l.z);};
  outer:for(const {positions,index} of receivers){
    if(!positions)continue;
    const n=index?index.length:positions.length/3;
    for(let t=0;t+2<n;t+=3){
      const a=3*(index?index[t]:t),b=3*(index?index[t+1]:t+1),c=3*(index?index[t+2]:t+2);
      const ax=positions[a],bx=positions[b],cx=positions[c],az=positions[a+2],bz=positions[b+2],cz=positions[c+2];
      const minX=Math.min(ax,bx,cx),maxX=Math.max(ax,bx,cx),minZ=Math.min(az,bz,cz),maxZ=Math.max(az,bz,cz);
      if(maxX<lightsMinX||minX>lightsMaxX||maxZ<lightsMinZ||minZ>lightsMaxZ||!Number.isFinite(minX+maxX+minZ+maxZ))continue;
      // Gather just lamps touching this triangle. Receiver geometry remains static.
      const candidates=new Set();
      for(let x=Math.floor(minX/CELL);x<=Math.floor(maxX/CELL);x++)
        for(let z=Math.floor(minZ/CELL);z<=Math.floor(maxZ/CELL);z++)
          for(const l of cells.get(cellKey(x,z))||[])candidates.add(l);
      if(!candidates.size)continue;
      const v=[[ax,positions[a+1],az],[bx,positions[b+1],bz],[cx,positions[c+1],cz]];
      if(v.some(p=>!Number.isFinite(p[1])))continue;
      for(const l of candidates){
        if(maxX<l.x-radius||minX>l.x+radius||maxZ<l.z-radius||minZ>l.z+radius)continue;
        let p=v;
        if(minX<l.x-radius)p=clip(p,0,l.x-radius,1);
        if(maxX>l.x+radius)p=clip(p,0,l.x+radius,-1);
        if(minZ<l.z-radius)p=clip(p,2,l.z-radius,1);
        if(maxZ>l.z+radius)p=clip(p,2,l.z+radius,-1);
        for(let i=1;i+1<p.length;i++){
          if(l.n>=LIMIT_PER_LIGHT){capped=true;break}
          if(triangles>=LIMIT_BATCH){capped=true;break outer}
          push(p[0],l);push(p[i],l);push(p[i+1],l);
          l.n++;triangles++;if(p!==v)clipped++;
        }
      }
    }
  }
  return {position:new Float32Array(position),uv:new Float32Array(uv),origin:new Float32Array(origin),triangles,clipped,capped};
}
