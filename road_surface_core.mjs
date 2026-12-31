// Cosmetic surface rendering only: no sewer topology, access points,
// routing, collision or persistent inferred coordinates. The exact triangles
// already drawn as asphalt or concrete are the only supported surfaces.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=Number.isFinite;
const key=(x,y)=>Math.floor(x/8)+':'+Math.floor(y/8);
const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
export function makeSurfaceSampler(layers){
 const cells=new Map();let count=0;
 for(const {kind,positions,indices=null} of layers){
  if(!positions?.length)continue;
  const n=indices?.length??positions.length/3;
  const p=i=>{const j=(indices?indices[i]:i)*3;return {x:positions[j],y:-positions[j+2],z:positions[j+1]};};
  for(let i=0;i+2<n;i+=3){
   const a=p(i),b=p(i+1),c=p(i+2),den=cross(b.x-a.x,b.y-a.y,c.x-a.x,c.y-a.y);
   if(![a,b,c].every(v=>finite(v.x)&&finite(v.y)&&finite(v.z))||Math.abs(den)<1e-7)continue;
   const box=[Math.min(a.x,b.x,c.x),Math.min(a.y,b.y,c.y),Math.max(a.x,b.x,c.x),Math.max(a.y,b.y,c.y)];
   const t={a,b,c,den,box,kind};count++;
   for(let x=Math.floor(box[0]/8);x<=Math.floor(box[2]/8);x++)for(let y=Math.floor(box[1]/8);y<=Math.floor(box[3]/8);y++){
    const k=x+':'+y;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(t);
   }
  }
 }
 function at(x,y){
  let hit=null;
  for(const t of cells.get(key(x,y))||[]){
   const {a,b,c,den,box}=t;if(x<box[0]-1e-6||x>box[2]+1e-6||y<box[1]-1e-6||y>box[3]+1e-6)continue;
   const u=cross(x-a.x,y-a.y,c.x-a.x,c.y-a.y)/den,v=cross(b.x-a.x,b.y-a.y,x-a.x,y-a.y)/den;
   if(u<-.00001||v<-.00001||u+v>1.00001)continue;
   const z=a.z+(b.z-a.z)*u+(c.z-a.z)*v;
   if(!hit||z>hit.z+1e-6)hit={z,kind:t.kind,t};
  }
  return hit;
 }
 function query(box,kind){const out=new Set();
  for(let x=Math.floor(box[0]/8);x<=Math.floor(box[2]/8);x++)for(let y=Math.floor(box[1]/8);y<=Math.floor(box[3]/8);y++)
   for(const t of cells.get(x+':'+y)||[])if(t.kind===kind&&t.box[0]<=box[2]&&t.box[2]>=box[0]&&t.box[1]<=box[3]&&t.box[3]>=box[1])out.add(t);
  return [...out];
 }
 return {at,query,count};
}
const hash=(x,y,s=0)=>{let a=Math.imul(Math.round(x*100),374761393)^Math.imul(Math.round(y*100),668265263)^Math.imul(s,2246822519);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967296;};
const nearby=(p,q,r)=>Math.hypot(p.x-q.x,p.y-q.y)<r;
export const surfaceRoadEligible=f=>f.kind==='road'&&['primary','secondary','tertiary','residential','living_street','unclassified'].includes(f.tags?.highway)
 && !['private','no'].includes(f.tags?.access)&&!['private','no'].includes(f.tags?.vehicle)&&!(f.tags?.bridge&&f.tags.bridge!=='no')&&!(f.tags?.tunnel&&f.tags.tunnel!=='no')&&Number(f.tags?.layer||0)===0;
function nearestAngle(roads,x,y){
 let best=625,angle=0;
 for(const f of roads)for(let i=1;i<f.points.length;i++){
  const [ax,ay]=f.points[i-1],[bx,by]=f.points[i],dx=bx-ax,dy=by-ay,L2=dx*dx+dy*dy;if(L2<.01)continue;
  const t=clamp(((x-ax)*dx+(y-ay)*dy)/L2,0,1),d=(ax+dx*t-x)**2+(ay+dy*t-y)**2;
  if(d<best){best=d;angle=Math.atan2(dy,dx);}
 }
 return angle;
}
const dimensions=k=>k==='manhole'?[.98,.98]:k==='drain'?[.90,.79]:[1.65,.86];
function localToWorld(f,u,v){
 const c=Math.cos(f.angle),s=Math.sin(f.angle),a=(u-.5)*f.w,b=(v-.5)*f.h;
 return [f.x+c*a-s*b,f.y+s*a+c*b];
}
function choose(sampler,record,{blocked=()=>false,paint=()=>false,representative=false}={}){
 const [w,h]=dimensions(record.k),f={...record,w,h};
 const center=sampler.at(f.x,f.y);
 if(!center||blocked(f.x,f.y)||(representative&&center.kind!=='road'))return null;
 if(f.k==='drain'&&center.kind==='walk')return null;
 const core=f.k==='stain'?.19:.31;
 const samples=[[.5,.5],[.5-core,.5],[.5+core,.5],[.5,.5-core],[.5,.5+core],
  [.5-core,.5-core],[.5+core,.5+core],[.5-core,.5+core],[.5+core,.5-core]];
 for(const [u,v] of samples){
  const [x,y]=localToWorld(f,u,v),p=sampler.at(x,y);
  if(!p||p.kind!==center.kind||Math.abs(p.z-center.z)>.24||blocked(x,y)||(representative&&paint(x,y)))return null;
 }
 return {...f,z:center.z,support:center.kind,painted:samples.some(([u,v])=>paint(...localToWorld(f,u,v))),cell:f.k==='manhole'?Math.floor(hash(f.x,f.y,5)*2):f.k==='drain'?2:3};
}
function gutterCandidate(sampler,x,y,nx,ny,side){
 let wasRoad=false;
 for(let d=.6;d<=12;d+=.20){
  const p=sampler.at(x+nx*d*side,y+ny*d*side);
  if(p?.kind==='road'){wasRoad=true;continue;}
  if(!wasRoad)return null;
  // A curb inlet belongs on the road side of an actual adjacent walk,
  // never on a guessed utility line or highway shoulder.
  if(p?.kind!=='walk'&&!([.2,.4,.6].some(o=>sampler.at(x+nx*(d+o)*side,y+ny*(d+o)*side)?.kind==='walk')))return null;
  const a=d-.47;return {x:x+nx*a*side,y:y+ny*a*side};
 }
 return null;
}
export function planSurfaceDetails({mapped=[],features=[],bounds,sampler,low=false,blocked=()=>false,paint=()=>false,junctions=[]}){
 const [x0,y0,x1,y1]=bounds,roads=features.filter(f=>surfaceRoadEligible(f)&&f.points?.length>1),out=[];
 const observed=mapped.filter(f=>['manhole','drain'].includes(f.k)&&finite(f.x)&&finite(f.y));
 const inside=(x,y,m=0)=>x>=x0+m&&x<x1-m&&y>=y0+m&&y<y1-m;
 const keep=(f,representative)=>{
  if(!inside(f.x,f.y,representative?1.3:0))return false;
  if(out.some(p=>nearby(p,f,f.k==='stain'?1.35:.65)))return false;
  const got=choose(sampler,f,{blocked,paint,representative});
  if(!got)return false;out.push(got);return true;
 };
 // Source priority: never relocate a photographed point. Only render it
 // where the actual current pavement supports the visible surface.
 for(const f of [...observed].sort((a,b)=>String(a.id||'').localeCompare(String(b.id||'')))){
  if(out.length>=(low?28:48))break;
  keep({...f,angle:f.k==='drain'?nearestAngle(roads,f.x,f.y):hash(f.x,f.y,3)*6.283,representative:false},false);
 }
 let covers=0,drains=0,stains=0;
 const free=(f,r)=>!observed.some(p=>nearby(p,f,r))&&!junctions.some(([x,y])=>Math.hypot(f.x-x,f.y-y)<7);
 for(const road of roads){
  if(covers>=(low?6:11)&&drains>=(low?6:11)&&stains>=(low?8:14))break;
  const start=road.points[0];let travel=0,next=14+hash(start[0],start[1],19)*42;
  const total=road.points.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-road.points[i][0],p[1]-road.points[i][1]),0);
  for(let i=1;i<road.points.length;i++){
   const [ax,ay]=road.points[i-1],[bx,by]=road.points[i],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);if(L<.01)continue;
   const nx=-dy/L,ny=dx/L,angle=Math.atan2(dy,dx);
   while(next<=travel+L){
    const f=clamp((next-travel)/L,0,1),x=ax+dx*f,y=ay+dy*f,side=hash(x,y,7)<.5?-1:1;
    const usable=next>10&&next<total-10&&inside(x,y,1.3);
    next+=54+hash(x,y,41)*35;
    if(!usable)continue;
    const p={x:x+nx*side*(.95+.48*hash(x,y,9)),y:y+ny*side*(.95+.48*hash(x,y,9)),k:'manhole',angle:hash(x,y,13)*6.283,representative:true};
    if(covers<(low?6:11)&&free(p,12)&&keep(p,true))covers++;
    if(drains<(low?6:11)){
     const g=gutterCandidate(sampler,x+dx/L*2.4,y+dy/L*2.4,nx,ny,side);
     const q=g?{...g,k:'drain',angle,representative:true}:null;
     if(q&&free(q,12)&&keep(q,true))drains++;
    }
    if(stains<(low?8:14)){
     const q={x:x-dx/L*3+nx*side*1.8,y:y-dy/L*3+ny*side*1.8,k:'stain',angle:angle+.32*(hash(x,y,18)-.5),representative:true};
     if(free(q,2)&&keep(q,true))stains++;
    }
   }
   travel+=L;
  }
 }
 return out;
}
// Clip the visual decal to the actual source pavement triangles, carrying
// their interpolated world heights into every vertex. No horizontal floating
// plane, raised cover mesh, or physical opening.
function clip(poly,axis,limit,greater){
 const out=[],inside=p=>greater?p[axis]>=limit-1e-8:p[axis]<=limit+1e-8;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],aIn=inside(a),bIn=inside(b);
  if(aIn)out.push(a);
  if(aIn!==bIn){const f=(limit-a[axis])/(b[axis]-a[axis]);
   out.push(Object.fromEntries(['x','y','z','u','v'].map(k=>[k,a[k]+(b[k]-a[k])*f])));
  }
 }
 return out;
}
export const SURFACE_EPSILON=.003;
// Paint is a film, not a raised roadway. Clip each source paint triangle
// against the exact rendered paved receiver; keep its original UV mapping.
export const PAINT_EPSILON=.0015;
// Road markings already have a fixed streamed-world triangle budget.
// Settle only verified planar pieces without splitting or deleting a single
// source triangle. When a neighboring triangle is not safe to settle,
// retain the shared vertex so the original continuous paint mesh has no crack.
export function settleRoadPaint(positions,sampler,kinds=['road','parking']){
 const out=new Float32Array(positions),cache=new Map(),refs=[];
 const safe=(hit,z)=>hit&&kinds.includes(hit.kind)&&z-hit.z>.004&&z-hit.z<.055;
 const read=i=>{const x=positions[i],y=positions[i+1],z=positions[i+2],key=x+':'+y+':'+z;let v=cache.get(key);if(!v){const hit=sampler.at(x,-z);v={x,y,z,hit,ok:safe(hit,y),retain:false};cache.set(key,v);}return v;};
 for(let i=0;i+8<positions.length;i+=9){
  const a=read(i),b=read(i+3),c=read(i+6);refs.push(a,b,c);
  let valid=a.ok&&b.ok&&c.ok;
  if(valid&&!(a.hit.t===b.hit.t&&a.hit.t===c.hit.t)){
   for(const [u,v,w] of [[.5,.5,0],[.5,0,.5],[0,.5,.5],[1/3,1/3,1/3]]){
    const x=a.x*u+b.x*v+c.x*w,y=a.y*u+b.y*v+c.y*w,z=a.z*u+b.z*v+c.z*w,h=a.hit.z*u+b.hit.z*v+c.hit.z*w,hit=sampler.at(x,-z);
    if(!safe(hit,y)||Math.abs(hit.z-h)>.0006){valid=false;break;}
   }
  }
  if(!valid)for(const q of [a,b,c])q.retain=true;
 }
 let settled=0;for(let i=0;i<refs.length;i++){const v=refs[i];if(v.ok&&!v.retain){out[i*3+1]=v.hit.z+PAINT_EPSILON;settled++;}}
 return{positions:out,settled,total:refs.length};
}
export function conformPaintTriangles(positions,uv,sampler,kinds=['road','parking']){
 const pos=[],tex=[],normal=[];
 const point=i=>({x:positions[i*3],y:-positions[i*3+2],u:uv[i*2],v:uv[i*2+1]});
 for(let i=0;i+2<positions.length/3;i+=3){
  const tri=[point(i),point(i+1),point(i+2)],a=tri[0],b=tri[1],c=tri[2],den=cross(b.x-a.x,b.y-a.y,c.x-a.x,c.y-a.y);
  if(Math.abs(den)<1e-9)continue;
  const box=[Math.min(a.x,b.x,c.x),Math.min(a.y,b.y,c.y),Math.max(a.x,b.x,c.x),Math.max(a.y,b.y,c.y)];
  const start=pos.length;let coverage=0;
  const toUV=p=>{const u=cross(p.x-a.x,p.y-a.y,c.x-a.x,c.y-a.y)/den,v=cross(b.x-a.x,b.y-a.y,p.x-a.x,p.y-a.y)/den;return{...p,u:a.u+(b.u-a.u)*u+(c.u-a.u)*v,v:a.v+(b.v-a.v)*u+(c.v-a.v)*v};};
  for(const kind of kinds)for(const t of sampler.query(box,kind)){
   let poly=[t.a,t.b,t.c];
   for(let j=0;j<3&&poly.length>=3;j++){
    const q=tri[j],r=tri[(j+1)%3],side=p=>cross(r.x-q.x,r.y-q.y,p.x-q.x,p.y-q.y)*Math.sign(den),out=[];
    for(let k=0;k<poly.length;k++){const p=poly[k],n=poly[(k+1)%poly.length],d=side(p),e=side(n);if(d>=-1e-9)out.push(p);if((d>=-1e-9)!==(e>=-1e-9)){const f=d/(d-e);out.push({x:p.x+(n.x-p.x)*f,y:p.y+(n.y-p.y)*f,z:p.z+(n.z-p.z)*f});}}
    poly=out;
   }
   if(poly.length<3)continue;
   const avg=k=>poly.reduce((a,p)=>a+p[k],0)/poly.length,top=sampler.at(avg('x'),avg('y'));if(!top||top.z>avg('z')+PAINT_EPSILON)continue;
   for(let j=1;j+1<poly.length;j++){let p=poly[0],q=poly[j],r=poly[j+1],area=cross(q.x-p.x,q.y-p.y,r.x-p.x,r.y-p.y);if(Math.abs(area)<1e-8)continue;coverage+=Math.abs(area)*.5;if(area<0)[q,r]=[r,q];for(const e of [p,q,r].map(toUV)){pos.push(e.x,e.z+PAINT_EPSILON,-e.y);tex.push(e.u,e.v);normal.push(0,1,0);}}
  }
  // The airport and city pavement are tessellated; most adjacent receiver
  // triangles share the same plane. If their exact clipped coverage equals
  // the whole original paint triangle and all projected points lie on that
  // same plane, retain it as one triangle instead of dozens of fragments.
  if(pos.length-start>9&&coverage>=Math.abs(den)*.5-Math.max(1e-7,Math.abs(den)*1e-6)){
   const heights=tri.map(p=>sampler.at(p.x,p.y)?.z);
   if(heights.every(finite)){
    const plane=(x,y)=>{const u=cross(x-a.x,y-a.y,c.x-a.x,c.y-a.y)/den,v=cross(b.x-a.x,b.y-a.y,x-a.x,y-a.y)/den;return heights[0]+(heights[1]-heights[0])*u+(heights[2]-heights[0])*v+PAINT_EPSILON;};
    let coplanar=true;for(let j=start;j<pos.length;j+=3)if(Math.abs(plane(pos[j],-pos[j+2])-pos[j+1])>.0006){coplanar=false;break;}
    // Some equal-height road/runway polygons overlap. Coalesce their repeated
    // coverage only when every edge midpoint and the interior also have real
    // support on the same plane. Keep genuine slope changes and holes clipped.
    for(const p of [[(a.x+b.x)/2,(a.y+b.y)/2],[(b.x+c.x)/2,(b.y+c.y)/2],[(c.x+a.x)/2,(c.y+a.y)/2],[(a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3]]){const g=sampler.at(...p);if(!g||Math.abs(g.z+PAINT_EPSILON-plane(...p))>.0006){coplanar=false;break;}}
    if(coplanar){pos.length=start;tex.length=start/3*2;normal.length=start;for(const p of den<0?[a,c,b]:tri){pos.push(p.x,plane(p.x,p.y),-p.y);tex.push(p.u,p.v);normal.push(0,1,0);}}
   }
  }
 }
 return{pos,uv:tex,normal,triangles:pos.length/9};
}
// An authored fictional oddity can use the same actual pavement receiver as
// lane paint. It is only an asphalt surface decal, never a physical crater.
export function roadPatchDecal(x,y,radius,heading,sampler){
 if(!sampler?.count||!['road','parking'].includes(sampler.at(x,y)?.kind)||!(radius>0))return null;
 const c=Math.cos(heading),s=Math.sin(heading),r=radius*1.35;
 const pt=(u,v)=>{const a=(u-.5)*2*r,b=(v-.5)*2*r;return [x+c*a-s*b,0,-(y+s*a+c*b)];};
 const tex=[0,0,1,0,1,1,0,0,1,1,0,1];
 const pos=[];for(let k=0;k<tex.length;k+=2)pos.push(...pt(tex[k],tex[k+1]));
 const out=conformPaintTriangles(pos,tex,sampler,['road','parking']);
 return out.triangles?out:null;
}
export function conformSurfaceDetails(items,sampler,{maxTriangles=1600,maxPerDetail=96}={}){
 const pos=[],uv=[],normal=[],drawn=[];
 for(const f of items){
  const corners=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>localToWorld(f,u,v));
  const box=[Math.min(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[1]))];
  const c=Math.cos(f.angle),s=Math.sin(f.angle),start=pos.length;
  const toUV=p=>({...p,u:.5+((p.x-f.x)*c+(p.y-f.y)*s)/f.w,v:.5+(-(p.x-f.x)*s+(p.y-f.y)*c)/f.h});
  for(const t of sampler.query(box,f.support)){
   let poly=[t.a,t.b,t.c].map(toUV);
   for(const [axis,b,g] of [['u',0,true],['u',1,false],['v',0,true],['v',1,false]]){poly=clip(poly,axis,b,g);if(poly.length<3)break;}
   if(poly.length<3)continue;
   const avg=key=>poly.reduce((sum,p)=>sum+p[key],0)/poly.length,top=sampler.at(avg('x'),avg('y'));
   if(!top||top.kind!==f.support||top.z>avg('z')+.012)continue;
   for(let i=1;i+1<poly.length;i++){
    let [a,b,d]=[poly[0],poly[i],poly[i+1]];
    const area=cross(b.x-a.x,b.y-a.y,d.x-a.x,d.y-a.y);
    if(Math.abs(area)<1e-8)continue;if(area<0)[b,d]=[d,b];
    for(const p of [a,b,d]){
     pos.push(p.x,p.z+SURFACE_EPSILON,-p.y);normal.push(0,1,0);
     uv.push((f.cell%2+clamp(p.u,0,1))/2,1-(Math.floor(f.cell/2)+clamp(p.v,0,1))/2);
    }
   }
  }
  if(pos.length>start){
   const count=(pos.length-start)/9;
   if(count>maxPerDetail||pos.length/9>maxTriangles){pos.length=start;normal.length=start;uv.length=start/3*2;}
   else drawn.push(f);
  }
 }
 return {pos,uv,normal,drawn,triangles:pos.length/9};
}
