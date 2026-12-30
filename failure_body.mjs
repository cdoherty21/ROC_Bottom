// Lightweight articulated particle ragdoll. Uses the live rig in place, no
// external library or mesh clone. Fixed-step gravity, distance constraints,
// friction and sampled floor contact; never moves gameplay collision state.
const STEP=1/120;
const V=(T,x=0,y=0,z=0)=>new T.Vector3(x,y,z);
function joints(r){
  if(!r.skinned)return {pelvis:r.pelvis,head:r.head,lShoulder:r.armL.upper,lElbow:r.armL.fore,lHand:r.armL.hand,rShoulder:r.armR.upper,rElbow:r.armR.fore,rHand:r.armR.hand,lHip:r.legL.thigh,lKnee:r.legL.shin,lFoot:r.legL.foot,rHip:r.legR.thigh,rKnee:r.legR.shin,rFoot:r.legR.foot};
  const map={};r.model.traverse(n=>{if(n.isBone)map[n.name.toLowerCase()]=n;});
  const find=(...names)=>names.map(n=>map[n]).find(Boolean);
  const j={pelvis:find('pelvis','hips','def-spine'),head:find('head','def-head')};
  for(const [k,s] of [['l','l'],['r','r']]){
    j[k+'Shoulder']=find('upperarm_'+s,'def-upper_arm.'+s);j[k+'Elbow']=find('lowerarm_'+s,'def-forearm.'+s);
    j[k+'Hand']=find('hand_'+s,'def-hand.'+s);j[k+'Hip']=find('thigh_'+s,'def-thigh.'+s);j[k+'Knee']=find('calf_'+s,'def-shin.'+s);j[k+'Foot']=find('foot_'+s,'def-foot.'+s);
  }
  return j;
}
const core=['pelvis','lShoulder','rShoulder','lHip','rHip','head'];
const limbs=['l','r'].flatMap(s=>[[s+'Shoulder',s+'Elbow'],[s+'Elbow',s+'Hand'],[s+'Hip',s+'Knee'],[s+'Knee',s+'Foot']]);
function frame(T,p){
  const up=p.lShoulder.clone().add(p.rShoulder).multiplyScalar(.5).sub(p.pelvis).normalize();
  const right=p.rShoulder.clone().sub(p.lShoulder).normalize();
  const forward=right.clone().cross(up).normalize();
  if(forward.lengthSq()<.1)return null;
  right.copy(up).cross(forward).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,forward));
}
function swing(T,bone,child,target){
  const a=bone.getWorldPosition(V(T)),from=child.getWorldPosition(V(T)).sub(a),to=target.clone().sub(a);
  if(from.lengthSq()<1e-9||to.lengthSq()<1e-9)return;
  const delta=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
  const q=bone.getWorldQuaternion(new T.Quaternion());
  bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(delta.multiply(q)));
  bone.updateMatrixWorld(true);
}
export function createFailureBody(T,hero,kind,ground,heading,velocity={x:0,y:0,z:0},options={}){
  const root=hero.root, rig=hero.rig,j=joints(rig);
  root.updateMatrixWorld(true);
  const nodes=[...new Set([root,rig.root,...Object.values(j).filter(Boolean)])].map(n=>[n,n.position.clone(),n.quaternion.clone()]);
  const restore=()=>{for(const [n,p,q] of nodes){n.position.copy(p);n.quaternion.copy(q);}root.updateMatrixWorld(true);};
  const snapshot=()=>nodes.map(([n])=>[n,n.position.clone(),n.quaternion.clone()]);
  const blendFrom=(pose,a)=>{for(const [n,p,q] of pose){n.position.lerp(p,1-a);n.quaternion.slerp(q,1-a);}root.updateMatrixWorld(true);};
  if(kind==='cuffed'){
    const armPairs=['l','r'].map(s=>[j[s+'Shoulder'],j[s+'Elbow'],j[s+'Hand']]).filter(a=>a.every(Boolean));
    let time=0;
    return {tick(dt){time+=dt;const a=Math.min(1,time/.14);restore();for(const [upper,fore,hand] of armPairs){
      const shoulder=upper.getWorldPosition(V(T)),elbow=fore.getWorldPosition(V(T)),wrist=hand.getWorldPosition(V(T));
      const side=shoulder.clone().sub(j.pelvis?.getWorldPosition(V(T))||root.position).setY(0).normalize();
      swing(T,upper,fore,shoulder.clone().addScaledVector(side,shoulder.distanceTo(elbow)).add(V(T,0,.045,0)));
      swing(T,fore,hand,fore.getWorldPosition(V(T)).add(V(T,0,elbow.distanceTo(wrist),0)));
    }for(const [n,,q] of nodes)if(n!==root&&n!==rig.root)n.quaternion.slerp(q,1-a);root.updateMatrixWorld(true);},restore};
  }
  if(Object.values(j).some(n=>!n)||!j.pelvis||Object.keys(j).length!==14){
    // A defensive, visibly falling fallback for unsupported custom rigs.
    let t=0;const base=root.quaternion.clone(),p=root.position.clone();
    return {tick(dt){t+=dt;const a=Math.min(Math.PI*.48,t*3);root.quaternion.copy(base).multiply(new T.Quaternion().setFromAxisAngle(V(T,1,0,0),a));root.position.y=p.y+Math.sin(a)*.16;},restore};
  }
  const p={},prev={},initial={};
  for(const [k,n] of Object.entries(j)){
    p[k]=n.getWorldPosition(V(T));initial[k]=p[k].clone();prev[k]=p[k].clone();
    // A small off-centre impulse starts the tumble instead of a perfectly vertical stack.
    const lever=k==='head'?1.45:k.includes('Shoulder')?1.1:k.includes('Elbow')?.8:k.includes('Hand')?.7:k==='pelvis'?.35:k.includes('Hip')?.3:.04;
    const side=heading+.35,impact=options.impact;
    if(impact){
      const vx=impact.x||0,vz=impact.z||0,sp=Math.hypot(vx,vz),scale=Math.min(1,9/Math.max(sp,.001));
      const lower=k.includes('Hip')||k.includes('Knee')||k.includes('Foot');
      prev[k].addScaledVector(V(T,vx*scale,(impact.y||0)*(lower?.85:.5),vz*scale),-STEP*(lower?1.05:.58));
      prev[k].addScaledVector(V(T,-vz*scale,0,vx*scale),STEP*((k[0]==='l'?-.1:k[0]==='r'?.1:0)));
    }else prev[k].addScaledVector(V(T,Math.cos(side)*3.2,0,-Math.sin(side)*3.2),STEP*lever);
    prev[k].addScaledVector(V(T,velocity.x||0,velocity.y||0,velocity.z||0),-STEP*.25);
  }
  const links=[];
  for(let a=0;a<core.length;a++)for(let b=a+1;b<core.length;b++)links.push([core[a],core[b]]);
  links.push(...limbs);
  const distances=links.map(([a,b])=>[a,b,p[a].distanceTo(p[b])]);
  const basis=frame(T,initial),baseQ=root.quaternion.clone(),baseP=root.position.clone();
  const offset=initial.pelvis.clone().sub(baseP);
  const radius=k=>k==='head'?.16:k==='pelvis'?.17:k.includes('Shoulder')?.11:k.includes('Hip')?.12:k.includes('Foot')?.09:.065;
  let remainder=0;
  const flex=['l','r'].flatMap(s=>[[s+'Shoulder',s+'Hand'],[s+'Hip',s+'Foot']]).map(([a,b])=>[a,b,p[a].distanceTo(p[b])*.25]);
  function tick(dt,anchor=null){
    remainder+=Math.min(.15,dt);
    while(remainder>=STEP){
      remainder-=STEP;
      for(const k of Object.keys(p)){const v=p[k].clone().sub(prev[k]).multiplyScalar(.985);prev[k].copy(p[k]);p[k].add(v);p[k].y-=9.81*STEP*STEP;}
      for(let pass=0;pass<7;pass++){
        for(const [a,b,len] of distances){const d=p[b].clone().sub(p[a]),n=d.length();if(n>1e-7){d.multiplyScalar((n-len)/n*.5);p[a].add(d);p[b].sub(d);}}
        for(const [a,b,min] of flex){const d=p[b].clone().sub(p[a]),n=d.length();if(n>1e-7&&n<min){d.multiplyScalar((min-n)/n*.5);p[a].sub(d);p[b].add(d);}}
        for(const k of Object.keys(p)){
          const v=p[k];if(options.solid?.(v.x,-v.z,v.y,radius(k))){v.x=prev[k].x;v.z=prev[k].z;}
          const floor=ground(v.x,-v.z,v.y)+radius(k);
          if(Number.isFinite(floor)&&v.y<floor){v.y=floor;prev[k].x+=(v.x-prev[k].x)*.28;prev[k].z+=(v.z-prev[k].z)*.28;prev[k].y=v.y;}
        }
      }
    }
    // The gameplay capsule remains collision authoritative. Keep the visual
    // tumble within a short reach of its physical slide for safe recovery.
    if(anchor){const dx=p.pelvis.x-anchor.x,dz=p.pelvis.z+anchor.y,d=Math.hypot(dx,dz);if(d>.72){const f=(d-.72)/d;for(const k of Object.keys(p)){p[k].x-=dx*f;p[k].z-=dz*f;prev[k].x-=dx*f;prev[k].z-=dz*f;}}}
    const current=frame(T,p);if(!current||!basis)return;
    const delta=current.multiply(basis.clone().invert());
    restore();root.quaternion.copy(delta.clone().multiply(baseQ));
    root.position.copy(p.pelvis).sub(offset.clone().applyQuaternion(delta));root.updateMatrixWorld(true);
    for(const [a,b] of limbs)swing(T,j[a],j[b],p[b]);
  }
  return {tick,restore,snapshot,blendFrom,particles:()=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,v.clone()]))};
}
