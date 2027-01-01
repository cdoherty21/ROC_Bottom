// Shared metre-scale collision geometry and swept kinematic translation. No render mesh or paid dependency.
// Game coordinates: x east, y north, z up. Capsule z is the feet, not its centre.
export const COLLISION_GROUPS=Object.freeze({WORLD:1,VEHICLE:2,CHARACTER:4});
export const CHARACTER=Object.freeze({radius:.35,height:1.8,skin:.02,stepHeight:.35,stepWidth:.25,maxSlope:Math.PI/4,substep:.10});
const EPS=1e-7,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function ringBounds(r){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const [x,y] of r){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}return [x0,y0,x1,y1];}
export function insideRing(x,y,r){let inRing=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inRing=!inRing;}return inRing;}
export const insideSolid=(x,y,rings)=>!!rings?.length&&insideRing(x,y,rings[0])&&!rings.slice(1).some(r=>insideRing(x,y,r));
export function segmentDistance(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t);}
export function diskHitsRings(x,y,r,rings){if(insideSolid(x,y,rings))return true;if(r<=0||!rings?.length)return false;for(const line of rings)for(let i=0;i<line.length;i++)if(segmentDistance(x,y,line[i],line[(i+1)%line.length])<r-EPS)return true;return false;}
export function capsuleSection(feet,base,top,r=CHARACTER.radius,height=CHARACTER.height,skin=CHARACTER.skin){
  // Vertical capsule = swept sphere along the axis [feet+r, feet+height-r].
  // Ignore support surfaces beneath the feet so the skin doesn't collide with the floor.
  if(!Number.isFinite(feet)||top<=feet+EPS||base>=feet+height+skin)return -1;
  const gap=Math.max(0,feet+r-top,base-(feet+height-r));
  if(gap>r+skin)return -1;
  return Math.sqrt(Math.max(0,(r+skin)*(r+skin)-gap*gap));
}
export function capsuleHitsPrism(x,y,feet,shape,opts={}){
  const r=capsuleSection(feet,shape.base,shape.top,opts.radius??CHARACTER.radius,opts.height??CHARACTER.height,opts.skin??CHARACTER.skin);
  if(r<0)return false;
  if(Number.isFinite(shape.r))return Math.hypot(x-shape.x,y-shape.y)<shape.r+r-EPS;
  const b=shape.box;if(b&&(x<b[0]-r||y<b[1]-r||x>b[2]+r||y>b[3]+r))return false;
  return diskHitsRings(x,y,r,shape.rings);
}
export function pointHitsPrism(x,y,z,shape,r=0){
  if(z>=shape.top||z<shape.base)return false;
  if(Number.isFinite(shape.r))return Math.hypot(x-shape.x,y-shape.y)<shape.r+r;
  return diskHitsRings(x,y,r,shape.rings);
}
export function rotatedRing(x,y,h,points){const c=Math.cos(h),s=Math.sin(h);return points.map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);}
// Eight-sided chassis footprint. Small chamfers remove false square bumper-corner contact.
export function hullRing(x,y,h,dims,pad=0){const l=Math.max(.1,dims.len/2+pad),w=Math.max(.1,dims.width/2+pad),ch=Math.min(.24,l*.18,w*.26);
  return rotatedRing(x,y,h,[[l,w-ch],[l-ch,w],[-l+ch,w],[-l,w-ch],[-l,-w+ch],[-l+ch,-w],[l-ch,-w],[l,-w+ch]]);
}
export function vehiclePrism(v,dims,base){const ring=hullRing(v.x,v.y,v.heading||0,dims);return {group:COLLISION_GROUPS.VEHICLE,id:v.id??null,rings:[ring],box:ringBounds(ring),base,top:base+(dims.height??(v.kind==='bus'||v.kind==='plow'?3.1:v.kind==='van'?2.45:v.kind==='suv'||v.kind==='pickup'?1.95:1.53))};}
// General character contacts include every external vehicle. The driver's
// vehicle is ignored only for the seated mode, or the narrowly scoped scripted
// own-door transfer probe. Exit candidates explicitly include it.
export function vehicleContactEnabled({own=false,seated=false,boarding=false,ignore=false,includeOccupied=false}={}){
 return !ignore&&(includeOccupied||!own||!seated||boarding);
}
// Closing velocity normal to the contact; parallel or receding motion cannot
// produce a new knockdown. A small tangential component preserves glancing
// direction rather than pushing every character down the vehicle centreline.
export function vehicleImpactVector(carV,playerV,from,feet){
 const dx=feet.x-from.x,dy=feet.y-from.y,d=Math.hypot(dx,dy);if(d<1e-5)return null;
 const nx=dx/d,ny=dy/d,rvx=(carV.x||0)-(playerV.vx||0),rvy=(carV.y||0)-(playerV.vy||0),closing=rvx*nx+rvy*ny;
 if(!Number.isFinite(closing)||closing<3.5)return null;
 return {speed:closing,x:nx*closing+(rvx-nx*closing)*.25,y:ny*closing+(rvy-ny*closing)*.25};
}
export function sweepVehiclePlayer(from,to,dims,feet,gradeAt,onContact=null){
 if(Math.min(Math.hypot(to.x-feet.x,to.y-feet.y),Math.hypot(from.x-feet.x,from.y-feet.y))>14)return true;
 const oldBase=gradeAt(from.x,from.y,from.z);
 if(!Number.isFinite(oldBase))return false;
 const oldHit=capsuleHitsPrism(feet.x,feet.y,feet.z,vehiclePrism(from,dims,oldBase));
 const delta=Math.atan2(Math.sin(to.heading-from.heading),Math.cos(to.heading-from.heading));
 const n=Math.max(1,Math.ceil((Math.hypot(to.x-from.x,to.y-from.y)+Math.abs(delta)*dims.len*.5)/.15));
 for(let i=1;i<=n;i++){
  const t=i/n,x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t,heading=from.heading+delta*t,base=gradeAt(x,y,oldBase);
  if(!Number.isFinite(base))return false;
  if(capsuleHitsPrism(feet.x,feet.y,feet.z,vehiclePrism({x,y,heading,kind:to.kind},dims,base))){
   if(!oldHit||Math.hypot(x-feet.x,y-feet.y)<=Math.hypot(from.x-feet.x,from.y-feet.y)+.001){if(!oldHit)onContact?.({x,y,heading,base});return false;}
  }
 }
 return true;
}
// Stable game-world identifiers, independent of a streamed tile's object identity.
export const breakawayKey=(kind,x,y)=>kind+':'+x.toFixed(3)+':'+y.toFixed(3);
export function lightTreeBreakaway(x,y,h,r){
 return h<=4.8&&h>=1&&r<=.11?breakawayKey('sapling',x,y):null;
}
export function fixturePrism(f){
 const specs={lamp:[.14,4.2],power_pole:[.18,9.8],stop_sign:[.04,2.72],meter:[.10,1.41],hydrant:[.19,.73],bin:[.265,.74],curb_tree:[.14,2.5],curb_planter:[.38,.62],service_cone:[.30,.30,.43],mailbox_home:[.28,.48,1.18],post_box:[.56,.58,1.25],utility_box:[.67,.46,1.12],bench:[1.55,.46,.88],bike_rack:[.72,.09,.78]};
 let p=specs[f.k];if(!p||!Number.isFinite(f.z))return null;p=p.map(v=>v*(Number.isFinite(f.scale)?clamp(f.scale,.5,2):1));
 if(f.k==='power_pole'&&Number.isFinite(f.poleHeight))p[1]=f.poleHeight;
 if(f.k==='lamp'&&Number.isFinite(f.lampHeight))p[1]=f.lampHeight;
 if(p.length===2)return {group:COLLISION_GROUPS.WORLD,x:f.x,y:f.y,r:p[0],base:f.z,top:f.z+p[1],box:[f.x-p[0],f.y-p[0],f.x+p[0],f.y+p[0]]};
 const [w,d,h]=p,ring=rotatedRing(f.x,f.y,f.rot||0,[[w/2,d/2],[-w/2,d/2],[-w/2,-d/2],[w/2,-d/2]]);
 return {group:COLLISION_GROUPS.WORLD,rings:[ring],box:ringBounds(ring),base:f.z,top:f.z+h};
}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function intersects(a,b,c,d){const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
 if(o1*o2<0&&o3*o4<0)return true;
 return (Math.abs(o1)<EPS&&segmentDistance(c[0],c[1],a,b)<EPS)||(Math.abs(o2)<EPS&&segmentDistance(d[0],d[1],a,b)<EPS)||(Math.abs(o3)<EPS&&segmentDistance(a[0],a[1],c,d)<EPS)||(Math.abs(o4)<EPS&&segmentDistance(b[0],b[1],c,d)<EPS);}
export function polygonHitsPrism(poly,base,top,shape,skin=.02){
 if(top<shape.base+EPS||base>shape.top-EPS)return false;
 const bounds=ringBounds(poly),b=shape.box;if(b&&(bounds[2]+skin<b[0]||bounds[3]+skin<b[1]||bounds[0]-skin>b[2]||bounds[1]-skin>b[3]))return false;
 if(Number.isFinite(shape.r))return diskHitsRings(shape.x,shape.y,shape.r+skin,[poly]);
 if(poly.some(([x,y])=>diskHitsRings(x,y,skin,shape.rings)))return true;
 for(const r of shape.rings) {
   if(r.some(([x,y])=>diskHitsRings(x,y,skin,[poly])))return true;
   for(let i=0;i<r.length;i++)for(let j=0;j<poly.length;j++)if(intersects(r[i],r[(i+1)%r.length],poly[j],poly[(j+1)%poly.length]))return true;
 }
 return false;
}
// Integrate the occupied arcs on a small circle. Refine the two edges of
// a single contact so shallow scrapes don't depend on compass direction.
export function contactNormal(hit){
 const step=Math.PI/4, sample=a=>!!hit(Math.cos(a),Math.sin(a));
 let mask=0,nx=0,ny=0;
 for(let i=0;i<8;i++){
  const a=i*step;
  if(sample(a)){mask|=1<<i;nx-=Math.cos(a);ny-=Math.sin(a);}
 }
 let enter,exit;
 for(let i=0;i<8;i++){
  const before=(mask>>i)&1,after=(mask>>((i+1)%8))&1;
  if(before===after)continue;
  if(after?enter!==undefined:exit!==undefined)return [nx,ny];
  let lo=i*step,hi=lo+step;
  for(let j=0;j<8;j++){
   const mid=(lo+hi)/2;
   if(sample(mid)===!!before)lo=mid;else hi=mid;
  }
  if(after)enter=(lo+hi)/2;else exit=(lo+hi)/2;
 }
 if(enter===undefined)return [nx,ny];
 return [Math.sin(enter)-Math.sin(exit),Math.cos(exit)-Math.cos(enter)];
}
// Conservative bounded micro-sweep and contact-normal projection. The probe supplies actual geometry.
// Return the last free position; never teleport through a blocked endpoint or snap away from obstacles.
export function sweepMove(start,dx,dy,probe,{step=CHARACTER.substep,iterations=3}={}){
 let x=start.x,y=start.y,blocked=false;const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/step)),sx=dx/count,sy=dy/count;
 const free=(a,b,ox,oy)=>!probe(a,b,ox,oy);
 for(let n=0;n<count;n++){
  let rx=sx,ry=sy;
  for(let i=0;i<iterations&&Math.hypot(rx,ry)>1e-5;i++){
   const ox=x,oy=y;if(free(x+rx,y+ry,ox,oy)){x+=rx;y+=ry;break;}
   blocked=true;let lo=0,hi=1;
   for(let j=0;j<8;j++){const t=(lo+hi)/2;if(free(x+rx*t,y+ry*t,ox,oy))lo=t;else hi=t;}
   x+=rx*lo;y+=ry*lo;rx*=1-lo;ry*=1-lo;
   let [nx,ny]=contactNormal((ux,uy)=>!free(x+ux*.045,y+uy*.045,x,y));
   const d=Math.hypot(nx,ny);if(d<.01)break;nx/=d;ny/=d;
   const into=rx*nx+ry*ny;if(into>=-1e-6)break;rx-=into*nx;ry-=into*ny;
   // Clear the angular sampling uncertainty without adding forward speed.
   const margin=.002*Math.hypot(rx,ry);rx+=margin*nx;ry+=margin*ny;
  }
 }
 return {x,y,blocked,dx:x-start.x,dy:y-start.y};
}
