// Small, renderer-independent animation curves and clipping for a player's
// driver door. No extra traffic geometry or per-frame mesh editing.
export const ease = t => (t=Math.max(0,Math.min(1,t)), t*t*(3-2*t));
const mix=(a,b,t)=>a+(b-a)*t;
export const CAR_ACTION_SECONDS=2.05;
// Reverse the door and body choreography for getting out. Time remains bounded
// and independent of frame rate. seat = fraction of translation into cabin.
export function carActionPose(kind, progress){
  const p=Math.max(0,Math.min(1,kind==='exit'?1-progress:progress));
  return {
    door:ease((p-.12)/.23)*(1-ease((p-.72)/.28)),
    reach:ease(p/.12)*(1-ease((p-.28)/.24)),
    seat:ease((p-.32)/.42),
    bend:ease((p-.27)/.22)*(1-ease((p-.69)/.22)),
    step:ease((p-.34)/.15)*(1-ease((p-.62)/.12)),
    pull:ease((p-.72)/.1)*(1-ease((p-.92)/.08)),
  };
}
// Feet while getting in: the right one swings over the sill first, the left one carries the weight and follows once the driver sits. Getting out is the
// same backwards. into: 0 on the ground, 1 in the footwell; arc: lift over the sill; hold: how firmly the foot is set there.
export function carFeet(kind,progress){
  const p=Math.max(0,Math.min(1,kind==='exit'?1-progress:progress)),hold=ease((p-.13)/.09)*(1-ease((p-.90)/.10)),leg=(a,b)=>{const u=Math.max(0,Math.min(1,(p-a)/(b-a)));return {into:ease(u),arc:Math.sin(Math.PI*u),hold};};
  return [leg(.60,.78),leg(.32,.52)]; // left, right
}
// Fictional two-character cinematic prelude, before normal empty-seat boarding.
export const OCCUPIED_ACTION_SECONDS=1.16;
export const OCCUPIED_REACTION_SECONDS=.85;
export function occupiedActionPose(progress){
  const p=Math.max(0,Math.min(1,progress));
  const door=ease(p/.25), emerge=ease((p-.30)/.54), react=ease((p-.12)/.23)*(1-ease((p-.86)/.14));
  return {door,emerge,actor:{door,reach:react,seat:0,bend:.38*react,step:0,pull:.65*react},
    driver:{door,reach:0,seat:1-ease(emerge/.60),bend:.38*Math.sin(Math.PI*emerge),step:.30*Math.sin(Math.PI*emerge),pull:0}};
}
export function vehiclePoint(car, side, forward){
  const c=Math.cos(car.heading),s=Math.sin(car.heading);
  return {x:car.x-s*side+c*forward,y:car.y+c*side+s*forward};
}
// Game-only moving exit: bounded damage/impulse and a short sampled door
// transfer. Not a simulation or instruction for real vehicle exits.
export const MOVING_EXIT_SECONDS=.34;
export const movingExitSpeed=car=>Math.hypot(car.vx||0,car.vy||0);
export function movingExitEffect(car,side=1){
 const speed=movingExitSpeed(car),c=Math.cos(car.heading),s=Math.sin(car.heading);
 const x=(car.vx||0)*c-(car.vy||0)*s-s*side*2.0,y=(car.vx||0)*s+(car.vy||0)*c+c*side*2.0;
 return {speed,damage:Math.min(18,Math.max(3,Math.round(2+(speed-2.5)*.70))),strength:Math.max(3.5,Math.min(8,speed*.60+1.1)),impulse:{x,y:.6,z:-y}};
}
export function movingExitPose(stand,p){
 const u=ease((p-.16)/.84),seat=1-u,door=ease(p/.30);
 const a=stand.seat,b=stand.p;
 return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u+.11*Math.sin(Math.PI*u),
   heading:a.heading+Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading))*u,
   pose:{door,seat,bend:.55*Math.sin(Math.PI*u),reach:door*(1-u),pull:door*(1-u),step:Math.sin(Math.PI*u),boardingKind:'exit',boardingProgress:p}};
}
export function movingExitClear(stand,clear){
 if(!stand||!clear)return false;
 for(let i=0;i<=12;i++){
   const p=movingExitPose(stand,i/12);
   if(!clear(p))return false;
 }
 return true;
}
// Idle coasting followed by a gentle game-only unattended brake. Engine is
// disabled on release, so service braking can never select reverse gear.
export function unattendedDrive(t,rain=false){return {throttle:0,brake:Math.min(.75,Math.max(0,(t-.60)*.50)),steer:0,handbrake:false,rain:!!rain};}
// Convex clip against planes in XYZ (a*x + b*y+c*z+d >=0).
// Preserve all interpolated render channels and exactly partition the original
// triangles; the fixed remainder plus movable door is the original surface
// when at rest. No artificial exterior panel over an intact body.
export function partitionPanel(channels, volumes, eligibility=null){
  const pos=channels.position, count=pos.length/3;
  const sizes=Object.fromEntries(Object.entries(channels).map(([name,arr])=>[name,arr.length/count]));
  const keys=Object.keys(channels), result=()=>Object.fromEntries(keys.map(k=>[k,[]])), fixed=result(), moving=result();
  const dist=(p,pl)=>p[0]*pl[0]+p[1]*pl[1]+p[2]*pl[2]+pl[3];
  const clip=(poly,pl,inside)=>{
    const result=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length],da=dist(a,pl),db=dist(b,pl), ia=inside?da>=0:da<0, ib=inside?db>=0:db<0;
      if(ia)result.push(a);
      if(ia!==ib){const t=da/(da-db);result.push(a.map((v,j)=>mix(v,b[j],t)));}
    }
    return result;
  };
  const triangulate=(poly,dst)=>{
    for(let i=1;i+1<poly.length;i++){
      const [a,b,c]=[poly[0],poly[i],poly[i+1]];
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-10)continue;
      for(const vv of [a,b,c]){let off=0;for(const k of keys){const s=sizes[k];
        if(k==='normal'){const n=Math.hypot(vv[off],vv[off+1],vv[off+2])||1;for(let j=0;j<s;j++)dst[k].push(vv[off+j]/n);}
        else for(let j=0;j<s;j++)dst[k].push(vv[off+j]);
        off+=s;
      }}
    }
  };
  const direct=(i,dst)=>{for(const k of keys){const s=sizes[k],arr=channels[k];for(let j=i*s;j<(i+3)*s;j++)dst[k].push(arr[j]);}};
  const classify=(i,volume)=>{
    let inside=true;
    for(const [a,b,c,d] of volume){
      const q=i*3, u=pos[q]*a+pos[q+1]*b+pos[q+2]*c+d, v=pos[q+3]*a+pos[q+4]*b+pos[q+5]*c+d,w=pos[q+6]*a+pos[q+7]*b+pos[q+8]*c+d;
      if(u<0&&v<0&&w<0)return -1;
      if(u<0||v<0||w<0)inside=false;
    }
    return inside?1:0;
  };
  for(let i=0;i<count;i+=3){
    // Most vehicle triangles are nowhere near the driver's door. Copy
    // them unchanged, with no per-vertex objects or normal recomputation.
    const zone=eligibility?.[i/3];
    const relevant=volumes.map((v,k)=>eligibility&&zone!==k+1 ? -1 : classify(i,v));
    if(relevant.every(c=>c<0)){direct(i,fixed);continue;}
    if(relevant.includes(1)){direct(i,moving);continue;}
    let remaining=[Array.from({length:3},(_,j)=>keys.flatMap(k=>Array.from(channels[k].subarray((i+j)*sizes[k],(i+j+1)*sizes[k]))))];
    for(let vi=0;vi<volumes.length;vi++){
      if(relevant[vi]<0)continue;
      const outside=[];
      for(let poly of remaining){
        for(const pl of volumes[vi]){
          if(poly.length<3)break;
          const out=clip(poly,pl,false);if(out.length>=3)outside.push(out);
          poly=clip(poly,pl,true);
        }
        if(poly.length>=3)triangulate(poly,moving);
      }
      remaining=outside;
    }
    for(const poly of remaining)triangulate(poly,fixed);
  }
  const typed=o=>Object.fromEntries(keys.map(k=>[k,new Float32Array(o[k])]));
  return {fixed:typed(fixed),moving:typed(moving)};
}
// Door lower portion is bounded by the body shut lines, upper portion by the
// first side window's rake. Both use the same belt transition. Plane coordinates
// are local to the car (+x left, +z forward).
export function doorVolumes({width,bottom,belt,top,front,rear,frontTop,rearTop}){
  const half=width/2, height=Math.max(.1,top-belt);
  const xFloor=half-.27;
  const base=[[1,0,0,-xFloor],[0,1,0,-bottom],[0,-1,0,belt+.065],[0,0,-1,front],[0,0,1,-rear]];
  const fs=(frontTop-front)/height,rs=(rearTop-rear)/height;
  const upper=[[1,.25,0,-xFloor-.25*belt],[0,1,0,-belt+.055],[0,-1,0,top],
    [0,fs,-1,front-fs*belt],[0,-rs,1,-rear+rs*belt]];
  return [base,upper];
}
