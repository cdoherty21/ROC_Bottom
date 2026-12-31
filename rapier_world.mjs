// Actual Rapier 3D WASM, in metres (ROC x east, y north, z altitude => x,+Y up,-Z north).
// Query/collider lifecycle stays tied to loaded chunk objects and nearby live geometry.
import {CHARACTER,hullRing,polygonHitsPrism} from './collision_core.mjs';
import {CLASSES} from './vehicle_physics.js';
import {initializeFuel,consumeFuel} from './vehicle_fuel.mjs';
const DT=1/60, SKIN=CHARACTER.skin+.002, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), finite=Number.isFinite;
const WORLD=1, VEHICLE=2, CHARACTER_GROUP=4, GROUND=8, PROP=16;
const interact=(member,mask)=>(member<<16)|mask;
const worldGroup=interact(WORLD,VEHICLE|CHARACTER_GROUP|PROP);
const groundGroup=interact(GROUND,VEHICLE|CHARACTER_GROUP|PROP);
const carGroup=interact(VEHICLE,WORLD|GROUND|VEHICLE|CHARACTER_GROUP|PROP);
const characterGroup=interact(CHARACTER_GROUP,WORLD|GROUND|VEHICLE|PROP);
const characterObjects=interact(CHARACTER_GROUP,WORLD|VEHICLE|PROP);
const wheelGroup=interact(VEHICLE,GROUND);
const propGroup=interact(PROP,WORLD|GROUND|VEHICLE|CHARACTER_GROUP|PROP);
const vec=(x,y,z)=>({x,y,z});
export const toPhysics=(x,y,z)=>vec(x,z,-y);
export const fromPhysics=p=>({x:p.x,y:-p.z,z:p.y});
const yawRotation=h=>({x:0,y:Math.sin((h+Math.PI/2)/2),z:0,w:Math.cos((h+Math.PI/2)/2)});
const direction=q=>({x:2*(q.x*q.z+q.w*q.y),y:2*(q.y*q.z-q.w*q.x),z:1-2*(q.x*q.x+q.y*q.y)});
function cleanRing(r){let out=r.filter((p,i)=>!i||p[0]!==r[i-1][0]||p[1]!==r[i-1][1]);if(out.length>2&&out[0][0]===out.at(-1)[0]&&out[0][1]===out.at(-1)[1])out=out.slice(0,-1);return out;}
function insideBox(b,x,y,r){return !b||x>=b[0]-r&&x<=b[2]+r&&y>=b[1]-r&&y<=b[3]+r;}
function prismMesh(b,triangulate){
 const rings=b.rings.map(cleanRing).filter(r=>r.length>=3);if(!rings.length)return null;
 const flat=rings.flat(),origin=flat[0],vertices=[],ids=[],n=flat.length;
 for(const h of [b.base,b.top])for(const [x,y] of flat)vertices.push(x-origin[0],h-b.base,-(y-origin[1]));
 for(const t of triangulate(rings))ids.push(...t.slice().reverse(),...t.map(i=>i+n));
 let off=0;for(const r of rings){for(let j=0;j<r.length;j++){const a=off+j,c=off+(j+1)%r.length;ids.push(a,c,a+n,c,c+n,a+n);}off+=r.length;}
 return {vertices:new Float32Array(vertices),indices:new Uint32Array(ids),origin:toPhysics(origin[0],origin[1],b.base)};
}
// Semantic limits (unloaded cells, deck edges and unsupported grade) supplement
// physical Rapier contacts. They must never trap a car whose footprint already
// overlaps a limit after a restore or a streamed terrain revision.
function surfacePoints(x,y,heading,dims){return [[x,y],...hullRing(x,y,heading,dims)];}
function surfaceMotionAllowed(p,heading,dx,dy,dh,dims,blocked){
 const distance=Math.hypot(dx,dy),turn=Math.abs(dh)*dims.len*.5,steps=Math.max(1,Math.ceil((distance+turn)/.35));
 const pointAt=t=>surfacePoints(p.x+dx*t,p.y+dy*t,heading+dh*t,dims);
 let old=null,cleared=null,unresolved=false;
 for(let i=1;i<=steps;i++){
   const states=pointAt(i/steps).map(q=>blocked(...q));
   unresolved=states.some(Boolean);
   if(!old&&unresolved){
     old=pointAt(0).map(q=>blocked(...q));
     // Before the first invalid sample, all earlier sampled poses were clear.
     cleared=i>1?old.map(()=>true):old.map(x=>!x);
   }
   if(!old)continue;
   for(let j=0;j<states.length;j++){
     if(states[j]&&cleared[j])return false; // no new blocked point or re-entry
     if(!states[j])cleared[j]=true;
   }
 }
 if(!unresolved)return true;
 // Some pre-existing overlap remains. Only permit a small retreat that has a
 // provable clear continuation; do not allow driving along or deeper into the
 // invalid area just because the old footprint was already overlapping it.
 if(distance<1e-7)return false;
 const ux=dx/distance,uy=dy/distance,end=pointAt(1);
 for(let j=0;j<end.length;j++)if(!blocked(...end[j]))cleared[j]=true;
 for(let extra=.25;extra<=1.5+1e-6;extra+=.25){
  for(let j=0;j<end.length;j++){
   const hit=blocked(end[j][0]+ux*extra,end[j][1]+uy*extra);
   if(hit&&cleared[j])return false;
   if(!hit)cleared[j]=true;
  }
  if(cleared.every(Boolean))return true;
 }
 return false;
}
function projectSurfaceVelocity(p,heading,velocity,angular,dims,env){
 const dx=velocity.x*DT,dy=-velocity.z*DT,dh=angular.y*DT;
 const blocked=(x,y)=>!env.loaded(x,y)||!!env.blocked?.(x,y,p);
 const allowed=(a,b,h)=>surfaceMotionAllowed(p,heading,a,b,h,dims,blocked);
 if(allowed(dx,dy,dh))return null; // ordinary driving stays exactly Rapier's
 // Preserve a tangential component at a semantic limit when the full motion
 // is rejected. Prefer the component with the greater original speed, never
 // fabricate acceleration or bypass a physical collider.
 const candidates=[[dx,0],[0,dy]].sort((a,b)=>Math.hypot(...b)-Math.hypot(...a));
 for(const [a,b] of candidates)if(Math.hypot(a,b)>1e-7&&allowed(a,b,dh))return {x:a/DT,z:-b/DT,stopYaw:false};
 if(Math.abs(dh)>1e-7){
  if(allowed(dx,dy,0))return {x:velocity.x,z:velocity.z,stopYaw:true};
  for(const [a,b] of candidates)if(Math.hypot(a,b)>1e-7&&allowed(a,b,0))return {x:a/DT,z:-b/DT,stopYaw:true};
 }
 return {x:0,z:0,stopYaw:Math.abs(dh)>1e-7&&!allowed(0,0,dh)};
}
// Immutable spatial index of the actual rendered support geometries, built only
// when a streamed tile is queried. Coordinates are Three.js world coordinates;
// no resampling the narrow pavement lip into metre-wide ramps.
export class RenderedGround {
 constructor(layers,cellSize=8){
  this.layers=layers.filter(l=>l.mesh?.geometry).map(l=>({kind:l.kind,pos:l.mesh.geometry.getAttribute('position').array,index:l.mesh.geometry.index?.array}));
  this.cellSize=cellSize;this.cells=new Map();
  this.layers.forEach((l,i)=>{
   const n=l.index?.length??l.pos.length/3;
   for(let k=0;k+2<n;k+=3){
    const t=this.triangle(l,k);
    const xs=t.map(v=>v[0]),ys=t.map(v=>v[1]);
    const x0=Math.floor(Math.min(...xs)/cellSize),x1=Math.floor(Math.max(...xs)/cellSize),y0=Math.floor(Math.min(...ys)/cellSize),y1=Math.floor(Math.max(...ys)/cellSize);
    for(let a=x0;a<=x1;a++)for(let b=y0;b<=y1;b++){const key=a+':'+b;let c=this.cells.get(key);if(!c)this.cells.set(key,c=[]);c.push(i,k);}
   }
  });
 }
 triangle(l,k){return [k,k+1,k+2].map(j=>{const p=(l.index?l.index[j]:j)*3;return [l.pos[p],-l.pos[p+2],l.pos[p+1]];});}
 height(x,y){
  const c=this.cells.get(Math.floor(x/this.cellSize)+':'+Math.floor(y/this.cellSize))||[];let best=null;
  for(let i=0;i<c.length;i+=2){
   const l=this.layers[c[i]],k=c[i+1],p=l.pos,I=l.index;
   const ai=(I?I[k]:k)*3,bi=(I?I[k+1]:k+1)*3,di=(I?I[k+2]:k+2)*3;
   const ax=p[ai],ay=-p[ai+2],az=p[ai+1],u=p[bi]-ax,v=-p[bi+2]-ay,w=p[di]-ax,q=-p[di+2]-ay,det=u*q-v*w;
   if(Math.abs(det)<1e-9)continue;
   const m=((x-ax)*q-(y-ay)*w)/det,n=(u*(y-ay)-v*(x-ax))/det;
   if(m< -1e-7||n< -1e-7||m+n>1+1e-7)continue;
   const z=az+m*(p[bi+1]-az)+n*(p[di+1]-az);if(!best||z>best.z)best={z,kind:l.kind};
  }
  return best;
 }
 // Clip support faces to the collider cell, avoiding duplicate triangles on
 // adjacent cells. Vertical curb faces are included when they have area in 3D.
 faces(i,j){
  const s=this.cellSize,x=i*s,y=j*s,c=this.cells.get(i+':'+j)||[],out=[];
  for(let k=0;k<c.length;k+=2){
   let p=this.triangle(this.layers[c[k]],c[k+1]);
   for(const [axis,b,sign] of [[0,x,1],[0,x+s,-1],[1,y,1],[1,y+s,-1]]){
    const next=[];for(let q=0;q<p.length;q++){const a=p[q],d=p[(q+p.length-1)%p.length],inA=(a[axis]-b)*sign>=0,inD=(d[axis]-b)*sign>=0;
     if(inA!==inD){const t=(b-d[axis])/(a[axis]-d[axis]);next.push(d.map((v,h)=>v+(a[h]-v)*t));}
     if(inA)next.push(a);
    }p=next;if(!p.length)break;
   }
   for(let q=1;q+1<p.length;q++){
    const a=p[0],b=p[q],d=p[q+1],u=b.map((v,h)=>v-a[h]),v=d.map((v,h)=>v-a[h]);
    if(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8)out.push([a,b,d]);
   }
  }
  return out;
 }
}
export class RapierWorld{
 constructor(R,triangulate){
  this.R=R;this.triangulate=triangulate;this.world=new R.World(vec(0,-9.81,0));this.world.timestep=DT;
  this.static=new Map();this.breakable=new Map();this.broken=new Map();this.mobile=new Map();this.ground=new Map();this.groundFaceIdentity=new Map();this.groundStats={created:0,reused:0,removed:0};this.props=new Map();this.propMemory=new Map();this.stepCount=0;this.car=null;
  this.controller=this.world.createCharacterController(SKIN);
  this.controller.setUp(vec(0,1,0));this.controller.setSlideEnabled(true);this.controller.setApplyImpulsesToDynamicBodies(true);this.controller.setCharacterMass(75);
  this.controller.enableAutostep(CHARACTER.stepHeight+SKIN,CHARACTER.stepWidth,false);
  this.controller.setMaxSlopeClimbAngle(CHARACTER.maxSlope);this.controller.setMinSlopeSlideAngle(CHARACTER.maxSlope);
  this.controller.enableSnapToGround(.35);
  this.characterBody=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
  this.character=this.world.createCollider(R.ColliderDesc.capsule(CHARACTER.height/2-CHARACTER.radius,CHARACTER.radius).setCollisionGroups(characterGroup).setFriction(0),this.characterBody);
  this.character.setEnabled(false);this.dirty=true;this.walkAccumulator=0;
 }
 addPrism(b,group=worldGroup){
   const R=this.R;
   if(!finite(b.base)||!finite(b.top)||b.top-b.base<.015)return null;
   let desc;
   if(finite(b.r)&&b.r>0)desc=R.ColliderDesc.cylinder((b.top-b.base)/2,b.r).setTranslation(b.x,(b.base+b.top)/2,-b.y);
   else if(b.rings?.length){
     const mesh=prismMesh(b,this.triangulate);if(!mesh?.indices.length)return null;
     desc=R.ColliderDesc.trimesh(mesh.vertices,mesh.indices).setTranslation(mesh.origin.x,mesh.origin.y,mesh.origin.z);
   }
   if(!desc)return null;
   return this.world.createCollider(desc.setCollisionGroups(group).setFriction(0).setRestitution(.03));
 }
 syncStatics(list,x,y,r=38){
   const live=new Set();for(const b of list){if(!insideBox(b.box||[b.x-b.r,b.y-b.r,b.x+b.r,b.y+b.r],x,y,r))continue;
     if(this.isBroken(b))continue;live.add(b);if(!this.static.has(b)){const c=this.addPrism(b,b.group===VEHICLE?carGroup:worldGroup);if(c){this.static.set(b,c);if(b.breakaway)this.breakable.set(b,c);this.dirty=true;}}
   }
   for(const [b,c] of this.static)if(!live.has(b)){this.world.removeCollider(c,false);this.static.delete(b);this.breakable.delete(b);this.dirty=true;}
 }
 isBroken(b){return !!b.breakaway&&this.broken.has(b.breakaway);}
 // Only explicitly tagged lightweight game scenery; no utility supports or
 // traffic-control assets. Test the actual next chassis sweep and its grade.
 breakawayStep(p,heading,vel,dims,body){
   const speed=Math.hypot(vel.x,vel.z);if(speed<2.5||!this.breakable.size)return 0;
   const dx=vel.x*DT,dy=-vel.z*DT,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.15));
   const reach=Math.hypot(dims.len,dims.width)*.5+Math.hypot(dx,dy)+.4;
   let hits=0;for(const [b,c] of this.breakable){
     if(Math.hypot(b.x-p.x,b.y-p.y)>reach||this.isBroken(b))continue;
     if((b.x-p.x)*dx+(b.y-p.y)*dy<=0)continue;
     let hit=false;for(let i=1;i<=steps&&!hit;i++)hit=polygonHitsPrism(hullRing(p.x+dx*i/steps,p.y+dy*i/steps,heading,dims),p.z-this.car.offset+.18,p.z-this.car.offset+(dims.height||1.53),b);
     if(!hit)continue;
     const angle=Math.atan2(dy,dx);this.broken.set(b.breakaway,angle);
     for(const [same,collider] of this.breakable)if(same.breakaway===b.breakaway){this.world.removeCollider(collider,false);this.static.delete(same);this.breakable.delete(same);}
     this.dirty=true;this.onBreakaway?.(b,angle);hits++;
   }
   if(hits){const v=body.linvel(),factor=Math.max(.85,1-.27*hits/speed);
     body.setLinvel(vec(v.x*factor,v.y,v.z*factor),true);}
   return hits;
 }
 removeMobile(entry){
   if(entry.body)this.world.removeRigidBody(entry.body);
   else this.world.removeCollider(entry.c,false);
 }
 syncMobile(list){
   const live=new Set();for(const [i,b] of list.entries()){
     const key=String(b.physicsKey??b.id??('mobile-'+i));live.add(key);const old=this.mobile.get(key),pose=b.physicsPose;
     if(pose){ // Route-following traffic is kinematic, not a second uncontrolled AI solver.
       const {x,y,heading,dims}=pose,height=b.top-b.base,offset=height*.52;
       const sig=JSON.stringify([dims.len,dims.width,height]),position=toPhysics(x,y,b.base+offset),rotation=yawRotation(heading);
       if(old?.body&&old.sig===sig){
         old.body.setNextKinematicTranslation(position);old.body.setNextKinematicRotation(rotation);
         // Carry route velocity into Rapier contacts at the next physics tick.
         continue;
       }
       if(old)this.removeMobile(old);
       const points=[];for(const h of [-offset,height-offset])for(const [a,c] of hullRing(0,0,Math.PI/2,dims))points.push(a,h,c);
       const shape=this.R.ColliderDesc.convexHull(new Float32Array(points));
       if(shape){
         const body=this.world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(position.x,position.y,position.z).setRotation(rotation));
         const c=this.world.createCollider(shape.setCollisionGroups(carGroup).setFriction(0).setRestitution(.03),body);
         this.mobile.set(key,{body,c,sig});this.dirty=true;
       }else this.mobile.delete(key);
     }else{ // Static proxy fallback for isolated geometry tests and authored shapes.
       const sig=JSON.stringify([b.rings,b.base,b.top]);
       if(old?.sig===sig)continue;
       if(old)this.removeMobile(old);
       const c=this.addPrism(b,carGroup);if(c)this.mobile.set(key,{c,sig});else this.mobile.delete(key);this.dirty=true;
     }
   }
   for(const [key,v] of this.mobile)if(!live.has(key)){this.removeMobile(v);this.mobile.delete(key);this.dirty=true;}
 }
 // Fine active terrain mesh, built from authoritative grade-aware map samples.
 // Distinct height levels remain separate. Samples only where the game has a real loaded chunk.
 syncGround(x,y,z,groundAt,loaded,mode='walk',radius=32,revision=null,renderedFaces=null){
   const size=8,res=1,n=size/res+1,cx=Math.floor(x/size),cy=Math.floor(y/size),range=Math.ceil(radius/size),layer=Math.round(z/1.5),keys=new Set();
   // Build the same tile set during all substeps within a cell, not 60 full
   // ground reconciliations per second. Revision covers loaded-chunk changes.
   const signature=mode+':'+layer+':'+cx+':'+cy+':'+radius+':'+revision;
   if(revision!==null&&this.groundSignature===signature)return;
   this.groundSignature=signature;
   x=(cx+.5)*size;y=(cy+.5)*size;
   for(let i=cx-range;i<=cx+range;i++)for(let j=cy-range;j<=cy+range;j++){
     if(Math.hypot((i+.5)*size-x,(j+.5)*size-y)>radius+size)continue;
     // Sampled levels stay keyed to the same legacy height band and scene
     // revision. Exact ordinary rendered geometry opts in using the live
     // built-chunk support index (not its evictable clipping-cache arrays).
     const legacyKey=mode+':'+layer+':'+i+':'+j+':'+revision;
     if(!loaded((i+.5)*size,(j+.5)*size))continue;
     if(this.ground.has(legacyKey)){keys.add(legacyKey);continue;}
     const stableKey=mode+':rendered:'+i+':'+j,prior=this.groundFaceIdentity.get(stableKey);
     // Match the old fast path for overlapping cells in the same revision
     // and height band; no redundant callback or triangle clipping.
     if(prior&&revision!==null&&prior.stamp===legacyKey&&this.ground.has(stableKey)){
       keys.add(stableKey);this.groundStats.reused++;continue;
     }
     const sourceToken=renderedFaces?.identity?.(i,j,z,mode);
     if(sourceToken&&prior?.token===sourceToken&&this.ground.has(stableKey)){
       prior.stamp=legacyKey;keys.add(stableKey);this.groundStats.reused++;continue;
     }
     const faces=renderedFaces?.(i,j,z,mode);
     // A frozen complete triangle array is an additional explicit opt-in
     // for callers that do not supply a stable source identity.
     const token=faces?.length>0?(sourceToken||(Object.isFrozen(faces)?faces:null)):null;
     const key=token?stableKey:legacyKey;keys.add(key);
     if(token&&prior?.token===token&&this.ground.has(key)){
       prior.stamp=legacyKey;this.groundStats.reused++;continue;
     }
     if(this.ground.has(key)){
       this.world.removeCollider(this.ground.get(key),false);this.ground.delete(key);
       this.groundFaceIdentity.delete(key);this.groundStats.removed++;this.dirty=true;
     }
     const vertices=[],indices=[],heights=[];
     if(faces?.length){
       for(const t of faces)for(const [a,b,h] of t){indices.push(vertices.length/3);vertices.push(a-i*size,h-z,-(b-j*size));}
     }else{
     for(let b=0;b<n;b++)for(let a=0;a<n;a++){
       const xx=i*size+a*res,yy=j*size+b*res,h=loaded(xx,yy)?groundAt(xx,yy,z+.6):NaN;heights.push(h);
       vertices.push(a*res,finite(h)?h-z:0,-b*res);
     }
     for(let b=0;b<n-1;b++)for(let a=0;a<n-1;a++){
       const k=b*n+a,m=k+n;
       for(const t of [[k,k+1,m],[m,k+1,m+1]])if(t.every(p=>finite(heights[p]))&&Math.max(...t.map(p=>heights[p]))-Math.min(...t.map(p=>heights[p]))<2.2)indices.push(...t);
     }
     }
     if(!indices.length)continue;
     const desc=this.R.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices)).setTranslation(i*size,z,-j*size).setCollisionGroups(groundGroup).setFriction(.8);
     this.ground.set(key,this.world.createCollider(desc));this.groundStats.created++;
     if(token)this.groundFaceIdentity.set(key,{token,stamp:legacyKey});
     this.dirty=true;
   }
   for(const [key,c] of this.ground)if(!keys.has(key)){
     this.world.removeCollider(c,false);this.ground.delete(key);this.groundFaceIdentity.delete(key);
     this.groundStats.removed++;this.dirty=true;
   }
 }
 // Only explicitly moveable scene objects receive dynamic bodies. Anchored
 // city fixtures stay where the survey placed them. Unload and retain the last pose.
 syncProp(id,desc,active){
   let item=this.props.get(id);
   if(!active){
     if(item){const pos=item.body.translation(),rot=item.body.rotation();this.propMemory.set(id,{pos,rot});this.world.removeRigidBody(item.body);this.props.delete(id);this.dirty=true;}
     return null;
   }
   if(!item){
     if(this.props.size>=16)return null;
     const {x,y,z,radius,height,mass}=desc,base=this.propMemory.get(id),pos=base?.pos||toPhysics(x,y,z+height/2),rotation=base?.rot||{x:0,y:0,z:0,w:1};
     const R=this.R,body=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setRotation(rotation).setCcdEnabled(true).setLinearDamping(.12).setAngularDamping(.4));
     const c=this.world.createCollider(R.ColliderDesc.cylinder(height/2,radius).setMass(mass).setCollisionGroups(propGroup).setFriction(.65).setRestitution(.12),body);
     item={body,c};this.props.set(id,item);this.dirty=true;
   }
   return {position:item.body.translation(),rotation:item.body.rotation()};
 }
 tipProp(id){
   const item=this.props.get(id);if(!item)return false;
   item.body.applyImpulse(vec(4,1.2,0),true);item.body.applyTorqueImpulse(vec(0,0,-7),true);return true;
 }
 propSolid(x,y,z){
   if(!this.props.size)return false;
   const R=this.R,shape=new R.Capsule(CHARACTER.height/2-CHARACTER.radius,CHARACTER.radius+CHARACTER.skin),handles=new Set([...this.props.values()].map(p=>p.c.handle));
   let hit=false;this.world.intersectionsWithShape(toPhysics(x,y,z+CHARACTER.height/2),{x:0,y:0,z:0,w:1},shape,()=>{hit=true;return false;},undefined,characterGroup,undefined,undefined,c=>handles.has(c.handle));return hit;
 }
 syncCharacter(m,active=true){
   this.character.setEnabled(active);
   this.characterBody.setTranslation(toPhysics(m.x,m.y,m.z+CHARACTER.height/2+SKIN),false);
   this.characterBody.setNextKinematicTranslation(this.characterBody.translation());
   this.world.propagateModifiedBodyPositionsToColliders();
 }
 moveCharacter(m,dx,dy,dz,grounded=m.grounded,exactGround=false){
   this.syncCharacter(m,true);
   if(this.dirty&&!this.car)this.step();
   // Snap only while walking support, not throughout a rising jump.
   if(!exactGround&&grounded&&dz<=0)this.controller.enableSnapToGround(.35);else this.controller.disableSnapToGround();
   this.controller.computeColliderMovement(this.character,toPhysics(dx,dy,dz),undefined,exactGround?characterObjects:characterGroup);
   const d=fromPhysics(this.controller.computedMovement());
   const out={x:m.x+d.x,y:m.y+d.y,z:m.z+d.z,dx:d.x,dy:d.y,dz:d.z,blocked:Math.hypot(d.x-dx,d.y-dy)>1e-4||Math.abs(d.z-dz)>1e-4,grounded:this.controller.computedGrounded()};
   this.syncCharacter(out,true);return out;
 }
 step(){this.world.step();this.stepCount++;this.dirty=false;}
 stepWalking(dt){this.walkAccumulator+=clamp(dt,0,.25);while(this.walkAccumulator+1e-9>=DT){this.walkAccumulator=Math.max(0,this.walkAccumulator-DT);this.step();}}
 disposeCar(){if(!this.car)return;this.world.removeVehicleController(this.car.controller);this.world.removeRigidBody(this.car.body);this.car=null;this.dirty=true;}
 bindCar(v,dims,wheels){
   this.disposeCar();const R=this.R,tune=dims.tune||CLASSES[v.kind]||CLASSES.sedan,h=dims.height||1.53,offset=h*.52,z=finite(v.z)?v.z:0;
   const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(v.x,z+offset,-v.y).setRotation(yawRotation(v.heading)).setCcdEnabled(true).setLinearDamping(.035).setAngularDamping(.85).setCanSleep(false));
   // The game vehicle's true chamfered footprint, contracted only vertically for wheel clearance.
   const ring=hullRing(0,0,Math.PI/2,dims),points=[];
   for(const y of [.20-offset,h-offset])for(const [x,z] of ring)points.push(x,y,z);
   const hull=R.ColliderDesc.convexHull(new Float32Array(points));if(!hull){this.world.removeRigidBody(body);throw Error('Rapier could not construct chassis hull');}
   this.world.createCollider(hull.setMass(tune.mass).setCollisionGroups(carGroup).setFriction(0).setRestitution(.08),body);
   const ctl=this.world.createVehicleController(body);ctl.indexUpAxis=1;ctl.setIndexForwardAxis=2;
   const wheelList=wheels.length?wheels:[tune.wheelbase/2,-tune.wheelbase/2].flatMap(z=>[(dims.width||1.8)/2-.18,-(dims.width||1.8)/2+.18].map(x=>({x,z,y:dims.wheelR||.34})));
   const soft=tune.soft||1,rest=.32,sag=.10*soft,maxForce=tune.mass*9.81*3.5/wheelList.length;
   for(const [i,w] of wheelList.entries()){
     const rad=w.y||dims.wheelR||.34;
     ctl.addWheel(vec(w.x,rad+rest-sag-offset,w.z),vec(0,-1,0),vec(-1,0,0),rest,rad);
     ctl.setWheelSuspensionStiffness(i,Math.max(12,9.81/sag));
     ctl.setWheelSuspensionCompression(i,4.4/Math.sqrt(soft));ctl.setWheelSuspensionRelaxation(i,4.8/Math.sqrt(soft));
     ctl.setWheelMaxSuspensionTravel(i,.24);ctl.setWheelMaxSuspensionForce(i,maxForce);
     ctl.setWheelFrictionSlip(i,Math.max(1,3*tune.grip));
   }
   this.car={body,controller:ctl,dims,tune,offset,wheels:wheelList,acc:0,owner:v,lastX:v.x,lastY:v.y};
   return this.car;
 }
 advanceCar(v,input,dt,dims,wheels,env){
   let c=this.car;
   const trailReset=!c||c.owner!==v||c.dims!==dims||Math.hypot(v.x-c.lastX,v.y-c.lastY)>2;
   if(trailReset)c=this.bindCar(v,dims,wheels);
   const {body,controller:ctl,tune}=c;let impact=0,steps=0,tireContacts=[],broken=0;
   initializeFuel(v,'player:'+v.x+':'+v.y);
   c.acc+=clamp(dt,0,.25);
   while(c.acc+1e-9>=DT){
     c.acc=Math.max(0,c.acc-DT);steps++;
     const pos=body.translation(),rot=body.rotation(),dir=direction(rot),vel=body.linvel(),sp=vel.x*dir.x+vel.y*dir.y+vel.z*dir.z;
     const throttle=v.engine&&v.health>0&&v.fuelLitres>0?clamp(input.throttle||0,0,1):0, brake=clamp(input.brake||0,0,1),hb=!!input.handbrake,desired=clamp(input.steer||0,-1,1);
     const speed=Math.hypot(vel.x,vel.z),fast=clamp(speed/28,0,1);
     const upY=1-2*(rot.x*rot.x+rot.z*rot.z);
     // Explicit steering applies bounded physical roll impulse only when the
     // chassis is already overturned, slow and close to a loaded surface.
     // No pose reset, translation, collision disable or automatic righting.
     const tipped=upY<.38,recoveryGround=tipped&&speed<2.4&&Math.abs(desired)>.15?env.ground(pos.x,-pos.z,pos.y+.5):NaN;
     if(tipped&&speed<2.4&&finite(recoveryGround)&&Math.abs(pos.y-recoveryGround)<Math.max(dims.width,dims.height||1.55)*.8&&env.loaded(pos.x,-pos.z)&&Math.abs(desired)>.15){
       const a=body.angvel(),rate=a.x*dir.x+a.y*dir.y+a.z*dir.z;
       if(Math.abs(rate)<2.6||rate*desired<0){
         const j=desired*tune.mass*17*DT;
         body.applyTorqueImpulse(vec(dir.x*j,dir.y*j,dir.z*j),true);
       }
     }
     // Progressive steering around the centre at speed; fast recenter and
     // countersteer, rather than holding the old direction through a turn.
     const steering=desired*(1-.28*fast*(1-Math.abs(desired)));
     const catching=steering*v.steer<0||Math.abs(steering)<Math.abs(v.steer);
     v.steer+=(steering-v.steer)*(1-Math.exp(-DT*(catching?15:10-4*fast)));
     v.wheelAngle=v.steer*tune.steerMax*(1-.48*fast);
     const reverse=!tipped&&brake>.02&&sp<.35&&v.engine&&v.fuelLitres>0,braking=(brake>.02&&!reverse)||(throttle>.02&&sp<-.4);
     const thrust=reverse?-Math.min(tune.mass*2.4,tune.power/8)*brake:(sp>tune.maxSpeed||sp<-.4?0:Math.min(tune.mass*4.2,tune.power/Math.max(4,speed))*throttle);
     const rearCount=c.wheels.filter(w=>w.z<0).length||c.wheels.length;
     for(const [i,w] of c.wheels.entries()){
       ctl.setWheelSteering(i,w.z>0?v.wheelAngle:0);
       ctl.setWheelEngineForce(i,!tipped&&w.z<0?thrust/rearCount:0);
       const service=braking?tune.mass*tune.brake*Math.max(brake,throttle)*DT/c.wheels.length:0;
       ctl.setWheelBrake(i,service+(hb&&w.z<0?tune.mass*.8:0)+(throttle<.02&&!reverse?tune.mass*.012:0));
       ctl.setWheelFrictionSlip(i,Math.max(.7,3*tune.grip*(input.rain?.8:1)*(hb&&w.z<0?.35:1)));
     }
     ctl.updateVehicle(DT,undefined,wheelGroup);
     // A loaded-boundary/closed bridge remains a semantic safety constraint.
     // Rapier owns movement/contacts; do not let a high-speed body leave the loaded simulation.
     const p=fromPhysics(pos),heading=Math.atan2(-dir.z,dir.x);
     // Wheel controller applies impulses before this check. Preserve its
     // current vertical/suspension velocity even when horizontal motion clips.
     const wheelVelocity=body.linvel(),wheelAngular=body.angvel();
     const projection=projectSurfaceVelocity(p,heading,wheelVelocity,wheelAngular,dims,env);
     if(projection){
       body.setLinvel(vec(projection.x,wheelVelocity.y,projection.z),true);
       if(projection.stopYaw)body.setAngvel(vec(wheelAngular.x,0,wheelAngular.z),true);
     }
     broken+=this.breakawayStep(p,heading,body.linvel(),dims,body);
     const before=body.linvel();this.step();
     const now=body.translation(),after=body.linvel(),q=body.rotation(),f=direction(q),p1=fromPhysics(now);
     const dv=Math.hypot(after.x-before.x,after.z-before.z);impact=Math.max(impact,dv>2?dv:0);
     // Fixed-step wheel samples for visual effects. Contact queries use the
     // same raycast suspension and actual response that moved the chassis.
     const deceleration=(speed-Math.hypot(after.x,after.z))/DT, angular=body.angvel();
     for(const [i,w] of c.wheels.entries()){
       if(!ctl.wheelIsInContact(i)){tireContacts.push({i,contact:false});continue;}
       const point=ctl.wheelContactPoint(i),normal=ctl.wheelContactNormal(i);
       if(!point||!normal||normal.y<.65){tireContacts.push({i,contact:false});continue;}
       const steer=ctl.wheelSteering(i)||0,fx=dir.x*Math.cos(steer)+dir.z*Math.sin(steer),fz=dir.z*Math.cos(steer)-dir.x*Math.sin(steer);
       const wx=vel.x+angular.y*(point.z-pos.z),wz=vel.z-angular.y*(point.x-pos.x);
       tireContacts.push({i,contact:true,x:point.x,y:-point.z,z:point.y,rear:w.z<0,speed,lateral:wx*(-fz)+wz*fx,
         load:ctl.wheelSuspensionForce(i)||0,forwardImpulse:ctl.wheelForwardImpulse(i)||0,sideImpulse:ctl.wheelSideImpulse(i)||0,
         driveForce:ctl.wheelEngineForce(i)||0,brakeImpulse:ctl.wheelBrake(i)||0,brakeDemand:brake,
         braking,handbrake:hb,deceleration,projected:!!projection,
         // Particles disperse outward from the actual left/right wheel and trail the chassis.
         driftX:dir.z*Math.sign(w.x)*.9-dir.x*.45,driftY:dir.x*Math.sign(w.x)*.9+dir.z*.45});
     }
     const traveled=Math.hypot(now.x-pos.x,now.z-pos.z);
     consumeFuel(v,{dt:DT,distance:traveled,speed:Math.hypot(after.x,after.y,after.z),load:Math.max(throttle,reverse?brake:0),engine:v.engine,rain:input.rain});
     if(v.fuelLitres<=0)v.engine=false;
     const newHeading=Math.atan2(-f.z,f.x);
     v.x=p1.x;v.y=p1.y;v.heading=newHeading;v.chassisZ=now.y-c.offset;
     const grade=env.ground(v.x,v.y,v.chassisZ+.6);if(finite(grade)&&grade<=v.chassisZ+.6)v.z=grade;
     v.vx=after.x*Math.cos(newHeading)-after.z*Math.sin(newHeading);
     v.vy=-after.x*Math.sin(newHeading)-after.z*Math.cos(newHeading);
     v.vz=after.y;v.speed=v.vx;v.r=body.angvel().y;v.ax=(v.vx-sp)/DT;v.ay=v.vx*v.r;
     v.braking=braking;v.reversing=reverse;v.gear=clamp(Math.floor(Math.abs(v.vx)/9)+1,1,5);v.rpm=clamp(.15+(Math.abs(v.vx)%9)/9,.15,1);v.slip=clamp(Math.abs(v.vy)/Math.max(1,Math.abs(v.vx)),0,1);
     v.pitch=Math.asin(clamp(-f.y,-1,1));
     const rightY=2*(q.x*q.y+q.w*q.z),newUpY=1-2*(q.x*q.x+q.z*q.z);v.roll=Math.atan2(rightY,newUpY);
     c.lastX=v.x;c.lastY=v.y;
   }
   if(broken)v.health=Math.max(0,v.health-Math.min(2,broken*.5));
   if(impact>6)v.health=Math.max(0,v.health-(impact-6)**2*.12*1500/tune.mass);
   return {impact,steps,tireContacts,trailReset,broken};
 }
 pose(v){
  const c=this.car;if(!c)return null;const q=c.body.rotation(),p=c.body.translation(),yaw=yawRotation(v.heading);
  // Remove the mesh parent's yaw from the physical orientation. Its local
  // root is ground-centred rather than the rigid body's centre of mass.
  const local={x:yaw.w*q.x-yaw.y*q.z,y:yaw.w*q.y-yaw.y*q.w,z:yaw.w*q.z+yaw.y*q.x,w:yaw.w*q.w+yaw.y*q.y};
  const upOf=r=>vec(2*(r.x*r.y-r.w*r.z),1-2*(r.x*r.x+r.z*r.z),2*(r.y*r.z+r.w*r.x));
  const up=upOf(q),U=upOf(local),right=vec(1-2*(q.y*q.y+q.z*q.z),2*(q.x*q.y+q.w*q.z),2*(q.x*q.z-q.w*q.y)),f=direction(q);
  const rest=.32,sag=.10*(c.tune.soft||1);
  const wheelHeights=c.wheels.map((w,i)=>{
   const h=w.y+rest-sag-c.offset,origin=vec(p.x+right.x*w.x+up.x*h+f.x*w.z,p.y+right.y*w.x+up.y*h+f.y*w.z,p.z+right.z*w.x+up.z*h+f.z*w.z);
   // Refresh contact at the integrated pose, not the previous fixed tick's
   // ray. A tire reaching a curb seats on the physical support immediately.
   const hit=this.world.castRay(new this.R.Ray(origin,vec(-up.x,-up.y,-up.z)),w.y+rest+.24,true,undefined,wheelGroup);
   const len=hit?Math.max(0,hit.timeOfImpact-w.y):c.controller.wheelSuspensionLength(i)??rest;
   return w.y+rest-sag-len;
  });
  return {heave:(v.chassisZ??v.z)-v.z,pitch:v.pitch,roll:v.roll,localRotation:local,localPosition:vec(-c.offset*U.x,p.y-v.z-c.offset*U.y,-c.offset*U.z),wheelHeights};
 }
 stats(){return {engine:'Rapier '+this.R.version(),steps:this.stepCount,static:this.static.size,liveVehicles:this.mobile.size,ground:this.ground.size,groundCreated:this.groundStats.created,groundReused:this.groundStats.reused,groundRemoved:this.groundStats.removed,dynamicProps:this.props.size,activeChassis:!!this.car,brokenScenery:this.broken.size,characterController:true};}
}

// Interface matches the existing player driving lifecycle; game data stays owned by its save.
export class RapierDriveAdapter{
 constructor(physics,prepare){this.physics=physics;this.prepare=prepare;this.wheels=[];this._initialized=false;}
 configure(wheels){this.wheels=wheels||[];this.initialized=false;}
 get initialized(){return this._initialized;}
 set initialized(on){this._initialized=!!on;if(!on)this.physics.disposeCar();}
 reset(v,z){this.physics.disposeCar();v.z=z;v.chassisZ=z;v.vz=0;this._initialized=true;}
 advance(v,input,dt,solid,dims,ground,loaded){
   this.prepare(v,true);this.physics.syncCharacter(v,false);
   return this.physics.advanceCar(v,input,dt,dims,this.wheels,{ground,loaded,blocked:(x,y)=>solid.surface?.(x,y)});
 }
 pose(v){return this.physics.pose(v);}
}
