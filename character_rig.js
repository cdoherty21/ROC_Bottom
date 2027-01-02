// Shared browser humanoid contract. Animation clips must be baked onto the loaded rig;
// name aliases identify equivalent joints, not retarget incompatible rest poses.
export const CLIP_SPEED = Object.freeze({Walk_Loop:1.45,Jog_Fwd_Loop:3.5,Sprint_Loop:6.2});
export const LOCO_NAMES = Object.freeze(['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop']);
const key=s=>String(s??'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^mixamorig\d*/,'');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,d,min,max)=>Number.isFinite(x)?clamp(x,min,max):d;
const aliases={
  hips:['pelvis','Hips','DEF-hips','DEF-spine'], spine:['spine_02','Spine1','DEF-spine.002','Spine','spine_01'],
  chest:['spine_03','Spine2','Chest','DEF-spine.003'],neck:['neck_01','Neck','DEF-neck'],
  head:['Head','DEF-head'], leftEye:['eye_l','LeftEye','Eye.L'],rightEye:['eye_r','RightEye','Eye.R']
};
for(const [side,short] of [['left','l'],['right','r']]){
  const cap=side[0].toUpperCase()+side.slice(1);
  Object.assign(aliases,{
    [side+'Clavicle']:[`clavicle_${short}`,cap+'Shoulder',`DEF-shoulder.${short.toUpperCase()}`],[side+'Arm']:[`upperarm_${short}`,cap+'Arm',`DEF-upper_arm.${short.toUpperCase()}`],
    [side+'Forearm']:[`lowerarm_${short}`,cap+'ForeArm',`DEF-forearm.${short.toUpperCase()}`],[side+'Hand']:[`hand_${short}`,cap+'Hand',`DEF-hand.${short.toUpperCase()}`],
    [side+'Thigh']:[`thigh_${short}`,cap+'UpLeg',`DEF-thigh.${short.toUpperCase()}`],[side+'Calf']:[`calf_${short}`,cap+'Leg',`DEF-shin.${short.toUpperCase()}`],
    [side+'Foot']:[`foot_${short}`,cap+'Foot',`DEF-foot.${short.toUpperCase()}`],[side+'Toe']:[`ball_${short}`,cap+'ToeBase',cap+'Toe',`DEF-toe.${short.toUpperCase()}`],
  });
}
export function resolveBones(root){
  const index=new Map();root?.traverse?.(o=>{if(o.isBone&&!index.has(key(o.name)))index.set(key(o.name),o);});
  return Object.fromEntries(Object.entries(aliases).map(([slot,names])=>[slot,names.map(n=>index.get(key(n))).find(Boolean)||null]));
}
const clipAliases={Idle_Loop:['Idle','StandingIdle','IdleLoop','BreathingIdle'],Walk_Loop:['Walk','Walking','WalkForward','WalkingForward','WalkFwdLoop'],
  Jog_Fwd_Loop:['Jog','Jogging','JogForward','JogFwdLoop','Run','Running'],Sprint_Loop:['Sprint','Sprinting','FastRun'],
  Driving_Loop:['Driving','Drive','DrivingLoop'],Sitting_Idle_Loop:['SittingIdle','SitIdle','SeatedIdle','Sitting'],
  Jump_Loop:['Jump','JumpLoop'],Crouch_Idle_Loop:['CrouchIdle','CrouchingIdle'],Crouch_Fwd_Loop:['CrouchWalk','CrouchWalking']};
export function resolveClips(clips,explicit={}){
  const result=Object.fromEntries(clips.map(c=>[c.name,c]));
  const index=new Map(clips.map(c=>[key(c.name),c]));
  for(const [slot,opts] of Object.entries(clipAliases)){
    const wanted=explicit[slot];
    if(wanted&&result[wanted])result[slot]=result[wanted];
    else if(!result[slot]){const clip=[slot,...opts].map(n=>index.get(key(n))).find(Boolean);if(clip)result[slot]=clip;}
  }
  for(const [slot,name] of Object.entries(explicit))if(result[name])result[slot]=result[name];
  return result;
}
export const DEFAULT_MOTION=Object.freeze({walkMps:1.45,jogMps:3.5,sprintMps:6.2,leanDegrees:12.6,blinkSeconds:{min:2.8,max:6.5},lookAtRadiusM:25});
export function motionProfile(registry,look){
  const id=key(look?.characterId||look?.name);
  const e=id&&registry?.schemaVersion===1&&Array.isArray(registry.characters)?registry.characters.find(c=>(!c.kind||c.kind==='human')&&[c.id,c.name,...(Array.isArray(c.aliases)?c.aliases:[])].some(n=>key(n)===id)):null;
  const p=e?.motion||{}, walk=finite(p.walkMps,DEFAULT_MOTION.walkMps,.6,2.2),jog=finite(p.jogMps,DEFAULT_MOTION.jogMps,walk+.25,5);
  return {walkMps:walk,jogMps:jog,sprintMps:finite(p.sprintMps,DEFAULT_MOTION.sprintMps,jog+.25,8),
    leanDegrees:finite(p.leanDegrees,DEFAULT_MOTION.leanDegrees,0,18),lookAtRadiusM:finite(p.lookAtRadiusM,DEFAULT_MOTION.lookAtRadiusM,1,40),
    blinkSeconds:{min:finite(p.blinkSeconds?.min,2.8,1.5,12),max:finite(p.blinkSeconds?.max,6.5,1.5,15)}};
}
// Renormalize available motion clips, prefer nearest existing gait when a clip is absent.
export function motionBlend(speed,available,profile=DEFAULT_MOTION){
  const all=[['Idle_Loop',0],['Walk_Loop',profile.walkMps],['Jog_Fwd_Loop',profile.jogMps],['Sprint_Loop',profile.sprintMps]];
  const bands=all.filter(([n])=>available(n));const weights={};if(!bands.length)return {weights,lead:null,rate:1};
  let lead=null;
  if(speed<=.15||speed<=bands[0][1]){weights[bands[0][0]]=1;lead=bands[0][0];}
  else {let i=1;while(i<bands.length&&speed>bands[i][1])i++;
    if(i===bands.length){lead=bands.at(-1)[0];weights[lead]=1;}
    else {const [loName,lo]=bands[i-1],[hiName,hi]=bands[i],floor=loName==='Walk_Loop'?Math.max(lo,Math.min(1.8,hi-.15)):lo,t=clamp((speed-floor)/(hi-floor),0,1);weights[loName]=1-t;weights[hiName]=t;lead=(t>=.5||loName==='Idle_Loop')?hiName:loName;}
  }
  if(lead==='Idle_Loop')lead=null;
  return {weights,lead,rate:lead?clamp(speed/CLIP_SPEED[lead],.55,1.7):1};
}
// Quaternius UAL1 (stock CC0) neutral male rig: measured low toe stance
// backwards travel per full cycle on baked source pose, not guessed game speed.
// Different imported/private packs continue using their supplied clip cadence.
export const STOCK_STRIDE_M=Object.freeze({Walk_Loop:1.38,Jog_Fwd_Loop:2.62,Sprint_Loop:4.47});
// Retiming preserves source poses and foot travel while giving each support
// phase a sensible share of the cycle. The mirrored half repeats for the
// other foot; smooth slope transitions avoid discontinuous limb velocity.
export function stockGaitPhase(name,phase){
  const kind=name==='Jog_Fwd_Loop'?'jog':name==='Sprint_Loop'?'sprint':null;
  if(!kind||phase<=0||phase>=1)return phase;
  const a=kind==='jog'?[0,.03,.37,.5]:[0,.03,.31,.5];
  const b=kind==='jog'?[0,.06,.22,.5]:[0,.06,.27,.5];
  const half=Math.floor(phase*2)/2,x=phase-half,w=.012;
  for(let i=1;i<3;i++)if(Math.abs(x-a[i])<w){
    const L=(b[i]-b[i-1])/(a[i]-a[i-1]),R=(b[i+1]-b[i])/(a[i+1]-a[i]),u=(x-a[i]+w)/(2*w);
    return half+b[i]-L*w+2*w*(L*u+(R-L)*(u**3-.5*u**4));
  }
  let i=1;while(i<3&&x>a[i])i++;
  return half+b[i-1]+(x-a[i-1])*(b[i]-b[i-1])/(a[i]-a[i-1]);
}
export function crossedGaitContact(phase,advance){
  return advance>0&&Math.floor((phase+advance-.04)*2)>Math.floor((phase-.04)*2);
}
export function gaitCyclesPerSecond(speed,weights,durations,stockScale=0){
  let total=0,weight=0;
  for(const name of ['Walk_Loop','Jog_Fwd_Loop','Sprint_Loop']){
    const w=weights[name]||0,d=durations[name];if(!(w>0&&d>0))continue;
    const stride=stockScale>0?STOCK_STRIDE_M[name]*stockScale:CLIP_SPEED[name]*d;
    total+=w*stride;weight+=w;
  }
  if(weight<1e-5||!(total>0)||speed<.12)return 0;
  // Distance travelled advances a shared cycle continuously, including
  // across animation-band boundaries. Limit runaway playback at low speed.
  return Math.min(2.6,Math.max(0,speed*weight/total));
}
// Time-scaled envelopes use the requested wall-clock duration, not the
// source clip duration. Equal duration, compressed gestures, and stretched
// hit reactions all begin/end at zero and remain in [0,1].
const smooth01=t=>(t=clamp(t,0,1),t*t*(3-2*t));
export function shotEnvelope(elapsed,duration){
  const d=Math.max(.1,Number.isFinite(duration)?duration:.1),t=clamp(elapsed,0,d);
  return {phase:t/d,weight:Math.min(smooth01(t/Math.min(.085,d*.28)),smooth01((d-t)/Math.min(.14,d*.35))),done:t>=d-1e-9};
}
// During very slow turns/settling the collider remains authoritative. Real
// contacts alternate in world coordinates: one foot supports the body while
// the other steps to the rotated stance. No full forward-walk cycle in place.
export class PivotFootwork{
  constructor(){this.reset();}
  reset(){this.feet=null;this.step=null;this.previous=null;this.lead=0;this.active=false;}
  update(dt,{feet,speed,turnRate=0}){
    if(!feet||feet.length!==2||feet.some(f=>!Number.isFinite(f.x)||!Number.isFinite(f.z)||!Number.isFinite(f.h))||speed>.65){this.reset();return null;}
    const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    if(this.previous&&(d(feet[0],this.previous[0])>.4||d(feet[1],this.previous[1])>.4)){this.reset();}
    const turning=Math.abs(turnRate)>.28, prior=this.previous;this.previous=feet.map(f=>({...f}));
    if(!this.feet){
      if(!turning||!prior)return null;
      this.active=true;this.feet=prior.map((f,i)=>Math.abs(f.h-feet[i].h)<.10?{...f}:{...feet[i]});
    }
    if(this.feet.some((f,i)=>Math.abs(f.h-feet[i].h)>.10||d(f,feet[i])>.34)){this.reset();return null;}
    const elapsed=Math.max(0,Math.min(.1,dt));
    if(!this.step){
      const errors=this.feet.map((f,i)=>d(f,feet[i])),choice=errors[0]>errors[1]+.025?0:errors[1]>errors[0]+.025?1:this.lead;
      if(errors[choice]>.036||!turning&&errors[1-choice]>.023){const i=errors[choice]>.023?choice:1-choice;this.step={i,from:{...this.feet[i]},t:0};this.lead=1-i;}
      else if(!turning&&Math.max(...errors)<.027){this.reset();return null;}
    }
    let lift=[0,0];
    if(this.step){
      const a=this.step,i=a.i;a.t+=elapsed;const p=clamp(a.t/.22,0,1),u=smooth01(p);
      this.feet[i]={x:a.from.x+(feet[i].x-a.from.x)*u,z:a.from.z+(feet[i].z-a.from.z)*u,h:feet[i].h};
      lift[i]=Math.sin(Math.PI*p)*.05;
      if(p>=1){this.feet[i]={...feet[i]};this.step=null;}
    }
    return this.feet.map((p,i)=>{let dx=p.x-feet[i].x,dz=p.z-feet[i].z,n=Math.hypot(dx,dz);if(n>.16){dx*=.16/n;dz*=.16/n;}return {dx,dz,lift:lift[i],support:lift[i]<.001};});
  }
}
// Body pitch is visual only. Clamp acceleration to avoid launch/stop lurches.
export function naturalBodyPitch(accel,speed){
  return clamp(accel*.008,-.055,.07)*clamp(speed/.8,0,1);
}
// Stock seated head/eyes sit higher than the authored cockpit reference
// (1.10m above actor origin). Lower only the render child, never the capsule.
export function stockSeatDrop(seat){
  const t=clamp(((seat||0)-.15)/.75,0,1);return .14*t*t*(3-2*t);
}
export function supportedBlinkTargets(model){
  const list=[];
  model?.traverse?.(mesh=>{
    const d=mesh.morphTargetDictionary,v=mesh.morphTargetInfluences;
    if(!d||!v)return;
    for(const [name,index] of Object.entries(d))if(/^(eyeblink(left|right|l|r)?|blink(left|right|l|r)?|eyesclosed)$/.test(key(name))&&Number.isInteger(index)&&index>=0&&index<v.length)
      list.push({mesh,index});
  });return list;
}
// The timer is deterministic per actor, so crowds don't blink in lockstep.
export class BlinkClock{
  constructor(seed=0,interval={min:2.8,max:6.5}){this.state=(Math.floor(seed*100003)>>>0)||1;this.min=interval.min;this.max=Math.max(this.min,interval.max);this.delay=this.next();this.elapsed=-1;}
  next(){this.state=(Math.imul(this.state,1664525)+1013904223)>>>0;return this.min+(this.max-this.min)*this.state/4294967296;}
  update(dt){
    dt=clamp(Number.isFinite(dt)?dt:0,0,.25);
    if(this.elapsed<0){this.delay-=dt;if(this.delay<=0)this.elapsed=-this.delay;else return 0;}
    else this.elapsed+=dt;
    const x=this.elapsed/.16;
    if(x>=1){this.elapsed=-1;this.delay=this.next();return 0;}
    return Math.sin(Math.PI*x)**2;
  }
}

// Validate all clips before altering any game rig.
export function validateAnimationPack(pack,targetSha256,known){
  if (pack?.schemaVersion!==1 || !targetSha256 || pack.targetSha256!==targetSha256 || !Array.isArray(pack.clips) || pack.clips.length>64) throw Error('Animation pack does not match this exact rig');
  const allowed=new Set(['Idle_Loop','Walk_Loop','Jog_Fwd_Loop','Sprint_Loop','Idle_Looking_Around']);
  const clipNames=new Set();
  for(const c of pack.clips){
    if(clipNames.has(c.name)||!allowed.has(c.name)||!Array.isArray(c.tracks)||!c.tracks.length||c.tracks.length>128||!Number.isFinite(c.duration)||c.duration<=0||c.duration>120) throw Error('Invalid private animation clip');
    clipNames.add(c.name);const seen=new Set();
    for(const t of c.tracks){
      const [bone,property,...extra]=String(t.name).split('.'),q=property==='quaternion',dim=q?4:3;
      if(extra.length||!known.has(bone)||bone==='root'||(!q&&(bone!=='pelvis'||property!=='position'))||t.type!==(q?'quaternion':'vector')||seen.has(t.name)||!Array.isArray(t.times)||!Array.isArray(t.values)||t.times.length<2||t.times.length>3601||t.values.length!==dim*t.times.length||t.times[0]!==0||Math.abs(t.times.at(-1)-c.duration)>1e-5||t.times.some((x,i)=>!Number.isFinite(x)||(i>0&&x<=t.times[i-1]))||t.values.some(x=>!Number.isFinite(x))) throw Error('Invalid private animation track');
      if(q)for(let i=0;i<t.values.length;i+=4)if(Math.abs(Math.hypot(...t.values.slice(i,i+4))-1)>1e-4)throw Error('Non-unit private animation quaternion');
      seen.add(t.name);
    }
  }
  return pack.clips;
}

// Personal licensed motion stays in this browser. No source files are uploaded,
// committed or served. The exact pinned rigs are checked again at actual load.
export const PERSONAL_ANIMATION_KEY='roc.personalAnimations.v1';
export const PERSONAL_ANIMATION_LIMIT=2*1024*1024;
const PERSONAL_TARGETS=Object.freeze({
  male:'238caabab0ef8a752293b871c79f339437701bd9bffbb7df70cba0b7e469b5a1',
  female:'ef043794a197425f21c7e2fbb048117ab5380a0c8b4781026f021db26bde6506'
});
const PERSONAL_BONES=new Set(['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head']);
for(const side of ['l','r']){
  for(const bone of ['clavicle','upperarm','lowerarm','hand','thigh','calf','foot','ball','ball_leaf'])PERSONAL_BONES.add(bone+'_'+side);
  for(const finger of ['index','middle','pinky','ring','thumb']){
    for(const segment of ['01','02','03','04_leaf'])PERSONAL_BONES.add(finger+'_'+segment+'_'+side);
  }
}
export function parsePersonalAnimations(raw){
  if(typeof raw!=='string'||!raw.length||raw.length>PERSONAL_ANIMATION_LIMIT)throw Error('Animation pack exceeds the 2 MB limit');
  let data;try{data=JSON.parse(raw);}catch{throw Error('Choose a valid ROC Bottom animation JSON file');}
  if(data?.schemaVersion!==1)throw Error('Unsupported animation pack version');
  for(const sex of ['male','female']){
    if(!data[sex]?.clips?.length)throw Error('Animation pack needs both character rigs');
    validateAnimationPack(data[sex],PERSONAL_TARGETS[sex],PERSONAL_BONES);
  }
  return {schemaVersion:1,male:data.male,female:data.female};
}
export function readPersonalAnimations(store){
  try{return parsePersonalAnimations(store.getItem(PERSONAL_ANIMATION_KEY));}catch{return null;}
}
export function installPersonalAnimations(raw,store){
  const pack=parsePersonalAnimations(raw);
  store.setItem(PERSONAL_ANIMATION_KEY,JSON.stringify(pack));
  return pack.male.clips.length+pack.female.clips.length;
}
export function removePersonalAnimations(store){store.removeItem(PERSONAL_ANIMATION_KEY);}

// Connor-only art direction for the existing CC0 native-male bind mesh.
// Metres in its original +Z forward frame; all changes are soft, bounded,
// and leave the neck/body, skinning, UVs and all other people untouched.
// This is an artist's approximation, not a scanned face or a photo texture.
const faceSmooth=(a,b,t)=>{const q=clamp((t-a)/(b-a),0,1);return q*q*(3-2*q);};
const faceBell=(t,c,r)=>{const q=(t-c)/r;return Math.exp(-q*q);};
export function connorFacePoint(role,x,y,z){
  if(!['skin','brows','hair'].includes(role)||y<=1.552||y>1.86)return [x,y,z];
  const ax=Math.abs(x),front=faceSmooth(-.01,.068,z),fade=faceSmooth(1.552,1.577,y);
  if(role==='hair'){
    // Lower the overly high front hairline gently and break the blocky
    // silhouette with a small asymmetrical swept tuft; leave the nape alone.
    const hairline=faceSmooth(.016,.065,z)*faceBell(y,1.755,.038);
    const sweep=faceSmooth(1.787,1.83,y)*faceSmooth(-.04,.05,z);
    return [x+.004*sweep,y-.008*hairline+.003*sweep*(.5+x/.17),z];
  }
  // A gentler oval lower face, less protruding mouth and shorter chin.
  let X=x,Y=y,Z=z;
  const cheek=faceBell(y,1.622,.051)*front*fade;
  X*=1+.09*cheek;
  Y+=.007*faceBell(y,1.590,.032)*front*fade;
  Z-=.008*faceBell(y,1.624,.026)*faceBell(ax,0,.047)*front*fade;
  // A smaller nose tip/alar width, keeping the straight bridge and nostrils.
  X*=1-.13*faceBell(y,1.657,.022)*faceBell(ax,0,.027)*front;
  Z-=.0045*faceBell(y,1.654,.016)*faceBell(ax,0,.022)*front;
  // Relax the mouth corners without opening a hole in the closed lips.
  const mouth=faceBell(y,1.625,.014)*faceBell(ax,.024,.018)*front;
  X*=1+.045*mouth; Y+=.0024*mouth;
  // Ease the tight eyelid opening along the original socket, not the eyeball.
  const eye=faceBell(ax,.032,.020)*faceBell(y,1.6965,.013)*faceSmooth(.061,.082,z);
  Y+=(y-1.6965)*.31*eye;
  // The inner brow sits a little higher (not a permanent scowl).
  const ridge=faceBell(y,1.709,.019)*faceSmooth(.061,.089,z);
  Y+=.0028*ridge*(1-faceSmooth(.021,.060,ax));
  if(role==='brows'){
    // A fuller natural eyebrow, following the revised orbital ridge.
    Y+=(y-1.7072)*.18;
  }else Z-=.0025*ridge*faceBell(ax,.030,.028);
  return [X,Y,Z];
}
// Transport each original smooth normal by the local deformation's cofactor
// (inverse transpose up to scale), preserving UV-seam shading. Applied once.
export function connorFaceNormal(role,x,y,z,nx,ny,nz){
  const h=.0001,p=[x,y,z],t=[];
  for(let k=0;k<3;k++){const a=p.slice(),b=p.slice();a[k]+=h;b[k]-=h;
    const u=connorFacePoint(role,...a),v=connorFacePoint(role,...b);t.push(u.map((c,i)=>(c-v[i])/(2*h)));}
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const a=cross(t[1],t[2]),b=cross(t[2],t[0]),c=cross(t[0],t[1]);
  const q=a.map((v,i)=>v*nx+b[i]*ny+c[i]*nz),len=Math.hypot(...q);
  return len>1e-8?q.map(v=>v/len):[nx,ny,nz];
}
