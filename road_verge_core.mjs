// Representative visible edge wear, not mapped potholes or physical road widening.
// Placement strictly follows source road polygon edges and actual rendered support.
const finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function vergeHash(x,y,s=0){let h=Math.imul(Math.floor(x*37),374761393)^Math.imul(Math.floor(y*37),668265263)^Math.imul(s,1442695041);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
export function roadVergeEligible(f){
 const t=f?.tags||{};
 return f?.kind==='road'&&/^(motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified)(_link)?$/.test(t.highway||'')&&
 !['private','no'].includes(t.access)&&!['private','no'].includes(t.vehicle)&&(!t.bridge||t.bridge==='no')&&(!t.tunnel||t.tunnel==='no')&&t.indoor!=='yes'&&Number(t.layer||0)===0;
}
function closestRoad(roads,x,y){
 let selected=null,dist=Infinity;
 for(const f of roads)for(let i=1;i<(f.points?.length||0);i++){
  const [ax,ay]=f.points[i-1],[bx,by]=f.points[i],dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;if(l<.001)continue;
  const t=clamp(((x-ax)*dx+(y-ay)*dy)/l,0,1),d=(x-ax-dx*t)**2+(y-ay-dy*t)**2;
  if(d<dist){dist=d;selected=f;}
 }
 return dist<=22*22&&roadVergeEligible(selected);
}
const point=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function nearTileBoundary(a,b,bounds){return [0,1].some(k=>[bounds[k],bounds[k+2]].some(v=>Math.abs(a[k]-v)<.015&&Math.abs(b[k]-v)<.015));}
export function planRoadVerges({rings,features,bounds,roadAt,groundAt,naturalAt,blocked=()=>false,low=true}){
 const roads=features.filter(f=>f.kind==='road'&&f.points?.length>1),out=[];
 const margin=.65,inside=(x,y)=>x>bounds[0]+margin&&x<bounds[2]-margin&&y>bounds[1]+margin&&y<bounds[3]-margin;
 const samples=[];
 for(const ring of rings){
  if(ring.length<3)continue;
  for(let k=0;k<ring.length;k++){
   const a=ring[k],b=ring[(k+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);if(L<.4||nearTileBoundary(a,b,bounds))continue;
   const count=Math.ceil(L/(low?2.7:1.9));
   for(let i=0;i<count;i++){
    const p=point(a,b,i/count),q=point(a,b,(i+1)/count),m=point(p,q,.5);
    if(inside(...p)&&inside(...q))samples.push({p,q,m,n:[-dy/L,dx/L]});
   }
  }
 }
 // Coverage is spread by spatial hash rather than first road winning the cap.
 samples.sort((a,b)=>vergeHash(...a.m,7)-vergeHash(...b.m,7));
 for(const {p,q,m,n} of samples){
  if(out.length>=(low?160:300))break;
  if(!closestRoad(roads,...m)||blocked(...m))continue;
  let sign=0;const at=(x,y,d)=>roadAt(x+n[0]*d,y+n[1]*d);
  if(at(...m,.16)?.kind==='road'&&!at(...m,-.22))sign=-1;
  else if(at(...m,-.16)?.kind==='road'&&!at(...m,.22))sign=1;
  if(!sign)continue;
  const nx=n[0]*sign,ny=n[1]*sign;
  // All endpoints, midpoint and both outward bands must be real natural
  // surface. Existing curb, parking, sidewalk, bike lane or bridge wins.
  const pass=[p,m,q].every(([x,y])=>[-.16,-.045].every(d=>roadAt(x+nx*d,y+ny*d)?.kind==='road')&&[.13,.42,.82].every(d=>{
   const X=x+nx*d,Y=y+ny*d;return inside(X,Y)&&!roadAt(X,Y)&&!blocked(X,Y)&&naturalAt(X,Y);
  }));
  if(!pass)continue;
  const g=[p,m,q].map(([x,y])=>groundAt(x+nx*.22,y+ny*.22));if(g.some(v=>!finite(v))||Math.max(...g)-Math.min(...g)>.55)continue;
  const extent=1.1+vergeHash(...m,17)*1.45;
  const art=([x,y])=>({inner:.045+.125*vergeHash(x,y,31),outer:.11+.29*vergeHash(x,y,43),gain:.42+.46*vergeHash(x,y,59)});
  const A=art(p),B=art(q),C=art(m);
  const test=([x,y],v)=>roadAt(x-nx*v.inner,y-ny*v.inner)?.kind==='road'&&!blocked(x+nx*v.outer,y+ny*v.outer)&&naturalAt(x+nx*v.outer,y+ny*v.outer)&&!roadAt(x+nx*v.outer,y+ny*v.outer);
  if(!test(p,A)||!test(m,C)||!test(q,B))continue;
  // Conservative actual-ground check at quad midpoints. The artwork is a
  // millimetre film; do not bridge a terrain diagonal or road height step.
  const conform=(left,right,aa,bb,outer)=>{
   const d0=outer?.016:-.016,d1=outer?aa.outer:-aa.inner,d2=outer?bb.outer:-bb.inner;
   const points=[[left[0]+nx*d0,left[1]+ny*d0],[left[0]+nx*d1,left[1]+ny*d1],[right[0]+nx*d0,right[1]+ny*d0],[right[0]+nx*d2,right[1]+ny*d2]];
   const H=([x,y])=>outer?groundAt(x,y):roadAt(x,y)?.z,z=points.map(H);
   if(z.some(v=>!finite(v)))return false;
   for(const [a,b,c] of [[0,1,2],[1,3,2]])for(const [u,v,w] of [[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]){
    const pos=[points[a][0]*u+points[b][0]*v+points[c][0]*w,points[a][1]*u+points[b][1]*v+points[c][1]*w],h=H(pos);
    if(!finite(h)||Math.abs(h-(z[a]*u+z[b]*v+z[c]*w))>.022)return false;
   }return true;
  };
  if(![true,false].every(outer=>conform(p,m,A,C,outer)&&conform(m,q,C,B,outer)))continue;
  out.push({p,q,m,nx,ny,A,B,C,extent,box:[Math.min(p[0],q[0])-extent,Math.min(p[1],q[1])-extent,Math.max(p[0],q[0])+extent,Math.max(p[1],q[1])+extent]});
 }
 return out;
}
// Near-blade eligibility only on the natural side of a verified edge.
// Explicitly separate footprint check from rendered grade.
export function vergeContains(seg,x,y){
 if(x<seg.box[0]||x>seg.box[2]||y<seg.box[1]||y>seg.box[3])return false;
 const dx=seg.q[0]-seg.p[0],dy=seg.q[1]-seg.p[1],l=dx*dx+dy*dy;if(l<.01)return false;
 const t=((x-seg.p[0])*dx+(y-seg.p[1])*dy)/l,d=(x-seg.p[0])*seg.nx+(y-seg.p[1])*seg.ny;
 return t>=0&&t<=1&&d>.28&&d<seg.extent;
}
